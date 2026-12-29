#!/usr/bin/env node
// Lets an AI program (Claude, Codex, Gemini ...) work in a running SceneMill.
// It speaks the Model Context Protocol on standard input and output, one JSON message per line,
// and passes each tool call to SceneMill over a local pipe. It opens no network port.
import { createHash } from "node:crypto";
import { lstatSync, readFileSync } from "node:fs";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import readline from "node:readline";

const read = (file) => readFileSync(new URL(file, import.meta.url), "utf8");
const TOOLS = JSON.parse(read("./tools.json"));
const GUIDE = read("./guide.md").trim();
const { version: VERSION } = JSON.parse(read("../package.json"));

// Newest first.
const REVISIONS = ["2025-06-18", "2025-03-26", "2024-11-05"];
const CONNECT_MS = 1500;
// Some tools work for minutes, such as transcribing an hour of speech.
const ANSWER_MS = 30 * 60 * 1000;
// More than any picture or transcript needs.
const LONGEST_ANSWER = 64 * 1024 * 1024;

const NOT_RUNNING =
  "SceneMill does not answer. It must be running with the AI connection switched on: in SceneMill, " +
  "File > Settings > AI, \"Let an AI program work in the open project\". Ask the user to do that, then try again.";

// SceneMill names its pipe after the user's home folder, so every user of a computer has their own.
function pipePath() {
  const windows = process.platform === "win32";
  const home = windows ? os.userInfo().homedir.replaceAll("\\", "/") : path.posix.normalize(os.homedir());
  const mark = createHash("sha256").update(home, "utf8").digest("hex").slice(0, 12);
  const name = process.env.SCENEMILL_AI_PIPE || `scenemill-ai-${mark}`;
  return windows ? `\\\\.\\pipe\\${name}` : path.join(process.env.TMPDIR || "/tmp", name);
}

// On Linux anybody can put a socket into the temporary folder. Only the user's own is SceneMill's.
function belongsToSomebodyElse(file) {
  if (process.platform === "win32") return false;
  const found = lstatSync(file, { throwIfNoEntry: false });
  return found !== undefined && !(found.isSocket() && found.uid === process.getuid());
}

let pipe = null;
let received = "";
let waiting = null; // the one call SceneMill is working on: { id, tool, resolve, timer }
let lastId = 0;
let ended = false; // the AI program has closed its end

function settle(answer) {
  if (!waiting) return;
  clearTimeout(waiting.timer);
  const { resolve } = waiting;
  waiting = null;
  resolve(answer);
}

const failed = (text) => ({ text, error: true });

const changesNothing = (name) => TOOLS.find((tool) => tool.name === name)?.annotations?.readOnlyHint === true;

function closed(socket) {
  if (pipe !== socket) return;
  pipe = null;
  if (!waiting) return;
  settle(failed(
    "SceneMill was closed, or the AI connection was switched off, before it answered." +
      (changesNothing(waiting.tool) ? "" : " The change may have been made all the same: look with list_clips before you repeat it."),
  ));
}

function onData(chunk) {
  received += chunk;
  if (received.length > LONGEST_ANSWER) {
    received = "";
    pipe?.destroy();
    return;
  }
  for (let end = received.indexOf("\n"); end >= 0; end = received.indexOf("\n")) {
    const line = received.slice(0, end);
    received = received.slice(end + 1);
    let answer;
    try {
      answer = JSON.parse(line);
    } catch {
      settle(failed("SceneMill's answer could not be read. Try again."));
      continue;
    }
    if (waiting && answer?.id === waiting.id) settle(answer);
  }
}

function connect() {
  if (pipe) return Promise.resolve(pipe);
  return new Promise((resolve, reject) => {
    const file = pipePath();
    if (belongsToSomebodyElse(file)) throw new Error(`${file} is not the user's own socket`);
    const socket = net.connect(file);
    socket.setEncoding("utf8");
    socket.setTimeout(CONNECT_MS, () => socket.destroy(new Error("timeout")));
    socket.once("connect", () => {
      socket.setTimeout(0);
      received = "";
      pipe = socket;
      resolve(socket);
    });
    socket.on("data", onData);
    socket.on("error", reject); // no effect once connected; "close" handles that
    socket.on("end", () => closed(socket));
    socket.on("close", () => closed(socket));
  });
}

async function ask(tool, args) {
  let socket;
  try {
    socket = await connect();
  } catch {
    return failed(NOT_RUNNING);
  }
  if (ended) return failed("The AI program is gone.");
  return new Promise((resolve) => {
    const id = ++lastId;
    const timer = setTimeout(() => {
      pipe = null;
      settle(failed("SceneMill has not answered for 30 minutes. Ask the user whether it is still working."));
      socket.destroy();
    }, ANSWER_MS);
    waiting = { id, tool, resolve, timer };
    socket.write(JSON.stringify({ id, tool, arguments: args }) + "\n");
  });
}

// SceneMill does one thing at a time, so calls wait for each other.
let queue = Promise.resolve();
const cancelled = new Set(); // requests the client has taken back
const open = new Set(); // requests that are waiting or at work
async function call(request, tool, args) {
  open.add(request);
  const answer = queue.then(() => (cancelled.has(request) || ended ? null : ask(tool, args)));
  queue = answer;
  const result = await answer;
  open.delete(request);
  return cancelled.delete(request) ? null : result;
}

function toolResult(answer) {
  if (!answer) return undefined;
  const content = [{ type: "text", text: answer.text ?? "" }];
  if (answer.image) content.push({ type: "image", data: answer.image, mimeType: "image/jpeg" });
  return { content, isError: answer.error === true };
}

class RpcError extends Error {
  constructor(code, message) {
    super(message);
    this.code = code;
  }
}

async function handle(id, method, params) {
  switch (method) {
    case "initialize":
      return {
        protocolVersion: REVISIONS.includes(params.protocolVersion) ? params.protocolVersion : REVISIONS[0],
        capabilities: { tools: {} },
        serverInfo: { name: "scenemill", title: "SceneMill", version: VERSION },
        instructions: GUIDE,
      };
    case "ping":
      return {};
    case "tools/list":
      return { tools: TOOLS };
    case "tools/call":
      if (!TOOLS.some((tool) => tool.name === params.name))
        throw new RpcError(-32602, `SceneMill has no tool "${params.name}".`);
      return toolResult(await call(id, params.name, params.arguments ?? {}));
    default:
      throw new RpcError(-32601, `SceneMill's connection does not know "${method}".`);
  }
}

const refusal = (id, code, message) => ({ jsonrpc: "2.0", id, error: { code, message } });

// What to answer, or undefined where the protocol wants no answer.
async function respond(message) {
  if (message === null || typeof message !== "object" || Array.isArray(message))
    return refusal(null, -32600, "A message must be one JSON object.");
  const { id = null, method, params } = message;
  if (typeof method !== "string") return refusal(id, -32600, "A request needs a method.");
  if (id === null) {
    if (method === "notifications/cancelled" && open.has(params?.requestId)) cancelled.add(params.requestId);
    return undefined;
  }
  try {
    const result = await handle(id, method, params ?? {});
    return result && { jsonrpc: "2.0", id, result };
  } catch (problem) {
    if (!(problem instanceof RpcError)) throw problem;
    return refusal(id, problem.code, problem.message);
  }
}

async function answerTo(line) {
  let message;
  try {
    message = JSON.parse(line);
  } catch (problem) {
    return refusal(null, -32700, `This is not JSON: ${problem.message}`);
  }
  if (!Array.isArray(message) || message.length === 0) return respond(message);
  const answers = (await Promise.all(message.map(respond))).filter(Boolean);
  return answers.length > 0 ? answers : undefined;
}

const running = new Set();
process.stdout.on("error", () => process.exit(0)); // nobody reads any more
const input = readline.createInterface({ input: process.stdin });
input.on("line", (line) => {
  if (!line.trim()) return;
  const work = answerTo(line).then((answer) => {
    if (answer) process.stdout.write(JSON.stringify(answer) + "\n");
    running.delete(work);
  });
  running.add(work);
});
input.on("close", async () => {
  ended = true;
  settle(failed("The AI program is gone."));
  await Promise.all(running);
  pipe?.destroy();
});
