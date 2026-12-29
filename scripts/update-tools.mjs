// Takes the tools and the guide from the scenemill-mcp that is installed with SceneMill:
//   node scripts/update-tools.mjs "C:\Program Files\SceneMill\bin\scenemill-mcp.exe"
import { spawnSync } from "node:child_process";
import { writeFileSync } from "node:fs";

const program = process.argv[2];
if (!program) {
  console.error("Name the scenemill-mcp of an installed SceneMill.");
  process.exit(1);
}
const questions = [
  { jsonrpc: "2.0", id: 1, method: "initialize", params: {} },
  { jsonrpc: "2.0", id: 2, method: "tools/list" },
];
const input = questions.map((question) => JSON.stringify(question) + "\n").join("");
const run = spawnSync(program, { input, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
if (run.error || run.status !== 0) throw run.error ?? new Error(`${program} ended with ${run.status}: ${run.stderr}`);
const [hello, list] = run.stdout.trim().split("\n").map((line) => JSON.parse(line).result);
writeFileSync(new URL("../server/guide.md", import.meta.url), hello.instructions + "\n");
writeFileSync(new URL("../server/tools.json", import.meta.url), JSON.stringify(list.tools, null, 2) + "\n");
console.log(`${list.tools.length} tools of SceneMill ${hello.serverInfo.version}`);
