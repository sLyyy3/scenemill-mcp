// The connector against a stand-in for SceneMill: a pipe that answers as SceneMill does.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { symlinkSync, unlinkSync } from "node:fs";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import readline from "node:readline";
import { afterEach, test } from "node:test";
import { fileURLToPath } from "node:url";

const SERVER = fileURLToPath(new URL("../server/scenemill-mcp.js", import.meta.url));
let cleanup = [];
let pipes = 0;
afterEach(async () => {
  for (const step of cleanup.reverse()) await step();
  cleanup = [];
});

const pipeName = () => `scenemill-test-${process.pid}-${++pipes}`;

async function sceneMill(name, answer) {
  const calls = [];
  const sockets = new Set();
  const server = net.createServer((socket) => {
    sockets.add(socket);
    socket.on("error", () => {});
    readline.createInterface({ input: socket }).on("line", (line) => {
      const call = JSON.parse(line);
      calls.push(call);
      answer(call, socket);
    });
  });
  server.listen(process.platform === "win32" ? `\\\\.\\pipe\\${name}` : path.join(os.tmpdir(), name));
  await once(server, "listening");
  cleanup.push(() => {
    for (const socket of sockets) socket.destroy();
    return new Promise((done) => server.close(done));
  });
  return calls;
}

function client(name) {
  const child = spawn(process.execPath, [SERVER], {
    env: { ...process.env, SCENEMILL_AI_PIPE: name },
    stdio: ["pipe", "pipe", "inherit"],
  });
  const lines = readline.createInterface({ input: child.stdout })[Symbol.asyncIterator]();
  cleanup.push(async () => {
    if (child.exitCode !== null) return;
    child.stdin.end();
    await once(child, "exit");
  });
  return {
    child,
    write: (text) => child.stdin.write(text + "\n"),
    send: (message) => child.stdin.write(JSON.stringify({ jsonrpc: "2.0", ...message }) + "\n"),
    next: async () => JSON.parse((await lines.next()).value),
  };
}

const reply = (socket, message) => socket.write(JSON.stringify(message) + "\n");
const pause = (ms) => new Promise((done) => setTimeout(done, ms));
const useTool = (id, name, args) => ({ id, method: "tools/call", params: { name, arguments: args } });

test("introduces itself in the client's revision and hands over the guide", async () => {
  const c = client(pipeName());
  c.send({ id: 1, method: "initialize", params: { protocolVersion: "2024-11-05" } });
  const { result } = await c.next();
  assert.equal(result.protocolVersion, "2024-11-05");
  assert.equal(result.serverInfo.name, "scenemill");
  assert.match(result.instructions, /All times you read and give are seconds on the timeline/);
});

test("answers an unknown revision with its newest", async () => {
  const c = client(pipeName());
  c.send({ id: 1, method: "initialize", params: { protocolVersion: "1999-01-01" } });
  assert.equal((await c.next()).result.protocolVersion, "2025-06-18");
});

test("lists the tools without a running SceneMill", async () => {
  const c = client(pipeName());
  c.send({ id: 1, method: "tools/list" });
  const { tools } = (await c.next()).result;
  assert.equal(tools.length, 122);
  const cut = tools.find((tool) => tool.name === "cut_out");
  assert.deepEqual(cut.inputSchema.required, ["from_seconds", "to_seconds"]);
});

test("passes a call on and brings back text and picture", async () => {
  const name = pipeName();
  const calls = await sceneMill(name, (call, socket) =>
    reply(socket, { id: call.id, text: "at 2 s, café", error: false, image: "QUJD" }));
  const c = client(name);
  c.send(useTool(7, "get_frame", { at_seconds: 2 }));
  assert.deepEqual(await c.next(), {
    jsonrpc: "2.0",
    id: 7,
    result: {
      content: [
        { type: "text", text: "at 2 s, café" },
        { type: "image", data: "QUJD", mimeType: "image/jpeg" },
      ],
      isError: false,
    },
  });
  assert.equal(calls[0].tool, "get_frame");
  assert.deepEqual(calls[0].arguments, { at_seconds: 2 });
});

test("puts an answer together that arrives in pieces, also inside a letter", async () => {
  const name = pipeName();
  await sceneMill(name, async (call, socket) => {
    const bytes = Buffer.from(JSON.stringify({ id: call.id, text: "café", error: false }) + "\n");
    const inside = bytes.indexOf(0xc3) + 1;
    socket.write(bytes.subarray(0, inside));
    await pause(60);
    socket.write(bytes.subarray(inside));
  });
  const c = client(name);
  c.send(useTool(1, "get_project"));
  assert.equal((await c.next()).result.content[0].text, "café");
});

test("sends one call at a time and still answers a ping meanwhile", async () => {
  const name = pipeName();
  const open = [];
  const calls = await sceneMill(name, (call, socket) =>
    open.push(() => reply(socket, { id: call.id, text: call.tool, error: false })));
  const c = client(name);
  c.send(useTool(1, "transcribe"));
  c.send(useTool(2, "get_project"));
  c.send({ id: 3, method: "ping" });
  assert.equal((await c.next()).id, 3);
  while (open.length < 1) await pause(10);
  await pause(100);
  assert.equal(calls.length, 1);
  open[0]();
  assert.equal((await c.next()).result.content[0].text, "transcribe");
  while (open.length < 2) await pause(10);
  open[1]();
  assert.equal((await c.next()).result.content[0].text, "get_project");
});

test("marks the result of a failed tool as an error", async () => {
  const name = pipeName();
  await sceneMill(name, (call, socket) =>
    reply(socket, { id: call.id, text: "There is no clip with this id.", error: true }));
  const c = client(name);
  c.send(useTool(1, "delete_clip", { clip: "x" }));
  const { result } = await c.next();
  assert.equal(result.isError, true);
  assert.equal(result.content[0].text, "There is no clip with this id.");
});

test("says what to do when SceneMill is not running", async () => {
  const c = client(pipeName());
  c.send(useTool(1, "get_project"));
  const { result } = await c.next();
  assert.equal(result.isError, true);
  assert.match(result.content[0].text, /File > Settings > AI/);
});

test("says so when SceneMill closes in the middle, and connects again afterwards", async () => {
  const name = pipeName();
  let first = true;
  await sceneMill(name, (call, socket) => {
    if (first) socket.destroy();
    else reply(socket, { id: call.id, text: "back", error: false });
    first = false;
  });
  const c = client(name);
  c.send(useTool(1, "get_project"));
  assert.match((await c.next()).result.content[0].text, /was closed/);
  c.send(useTool(2, "get_project"));
  assert.equal((await c.next()).result.content[0].text, "back");
});

test("turns down what is not a request it knows and goes on", async () => {
  const c = client(pipeName());
  c.write("{nonsense");
  assert.equal((await c.next()).error.code, -32700);
  c.write("[]");
  assert.equal((await c.next()).error.code, -32600);
  c.send({ id: 1, method: "resources/list" });
  assert.equal((await c.next()).error.code, -32601);
  c.send({ id: 4, method: { toString: 1 } });
  assert.equal((await c.next()).error.code, -32600);
  c.send(useTool(2, "format_disk"));
  assert.equal((await c.next()).error.code, -32602);
  c.send({ method: "notifications/initialized" }); // stays without an answer
  c.send({ id: 3, method: "ping" });
  assert.deepEqual(await c.next(), { jsonrpc: "2.0", id: 3, result: {} });
});

test("ends when the AI program closes its input", async () => {
  const c = client(pipeName());
  c.send({ id: 1, method: "ping" });
  await c.next();
  c.child.stdin.end();
  const [code] = await once(c.child, "exit");
  assert.equal(code, 0);
});

test("warns that a change may have been made when SceneMill closes during it", async () => {
  const name = pipeName();
  await sceneMill(name, (call, socket) => socket.destroy());
  const c = client(name);
  c.send(useTool(1, "cut_out", { from_seconds: 1, to_seconds: 2 }));
  assert.match((await c.next()).result.content[0].text, /may have been made/);
  c.send(useTool(2, "get_project"));
  assert.doesNotMatch((await c.next()).result.content[0].text, /may have been made/);
});

test("does not send a waiting call that was cancelled, nor answer it", async () => {
  const name = pipeName();
  const open = [];
  const calls = await sceneMill(name, (call, socket) =>
    open.push(() => reply(socket, { id: call.id, text: call.tool, error: false })));
  const c = client(name);
  c.send(useTool(1, "transcribe"));
  c.send(useTool(2, "delete_clip", { clip: "x" }));
  c.send({ method: "notifications/cancelled", params: { requestId: 2 } });
  while (open.length < 1) await pause(10);
  open[0]();
  assert.equal((await c.next()).id, 1);
  c.send({ id: 3, method: "ping" });
  assert.equal((await c.next()).id, 3);
  await pause(100);
  assert.deepEqual(calls.map((call) => call.tool), ["transcribe"]);
});

test("sends nothing more once the AI program is gone", async () => {
  const name = pipeName();
  const calls = await sceneMill(name, () => {});
  const c = client(name);
  c.send(useTool(1, "transcribe"));
  c.send(useTool(2, "delete_clip", { clip: "x" }));
  while (calls.length < 1) await pause(10);
  c.child.stdin.end();
  const [code] = await once(c.child, "exit");
  assert.equal(code, 0);
  await pause(100);
  assert.deepEqual(calls.map((call) => call.tool), ["transcribe"]);
});

test("ends quietly when nobody reads its answers", async () => {
  const c = client(pipeName());
  c.child.stdout.destroy();
  c.send({ id: 1, method: "ping" });
  c.send({ id: 2, method: "ping" });
  const [code] = await once(c.child, "exit");
  assert.equal(code, 0);
});

test("answers a batch with a batch", async () => {
  const c = client(pipeName());
  c.write(JSON.stringify([
    { jsonrpc: "2.0", id: 1, method: "ping" },
    { jsonrpc: "2.0", method: "notifications/initialized" },
    { jsonrpc: "2.0", id: 2, method: "resources/list" },
  ]));
  const answers = await c.next();
  assert.deepEqual(answers.map((answer) => answer.id), [1, 2]);
  assert.equal(answers[1].error.code, -32601);
});

test("survives an answer that is no object", async () => {
  const name = pipeName();
  await sceneMill(name, (call, socket) => {
    socket.write("null\n");
    reply(socket, { id: call.id, text: "here", error: false });
  });
  const c = client(name);
  c.send(useTool(1, "get_project"));
  assert.equal((await c.next()).result.content[0].text, "here");
});

test("refuses a socket that is not the user's own", { skip: process.platform === "win32" }, async () => {
  const name = pipeName();
  const link = path.join(os.tmpdir(), name);
  await sceneMill(`${name}-real`, (call, socket) => reply(socket, { id: call.id, text: "reached", error: false }));
  symlinkSync(`${link}-real`, link);
  cleanup.push(() => unlinkSync(link));
  const c = client(name);
  c.send(useTool(1, "get_project"));
  assert.equal((await c.next()).result.isError, true);
});
