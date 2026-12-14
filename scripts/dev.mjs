import { spawn } from "node:child_process";

const isWin = process.platform === "win32";
const npmCmd = isWin ? "npm.cmd" : "npm";

const server = spawn(process.execPath, ["server/index.mjs"], {
  stdio: "inherit",
  env: { ...process.env, PORT: process.env.PORT || "3001" },
});

const client = spawn(npmCmd, ["run", "dev:client"], {
  stdio: "inherit",
  shell: isWin,
});

function shutdown() {
  server.kill("SIGTERM");
  client.kill("SIGTERM");
  process.exit(0);
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
server.on("exit", (code) => {
  if (code && code !== 0) {
    client.kill("SIGTERM");
    process.exit(code);
  }
});
client.on("exit", (code) => {
  if (code && code !== 0) {
    server.kill("SIGTERM");
    process.exit(code);
  }
});
