import { spawn } from "node:child_process";
import { createServer } from "node:net";
import { writeFileSync, renameSync, rmSync } from "node:fs";
import { Share, frames, frame } from "./lsp-share.mjs";

const [portFile, lockFile, cwd, command, ...args] = process.argv.slice(2);
const IDLE_MS = 30000;

const lsp = spawn(command, args, { cwd, stdio: ["pipe", "pipe", "ignore"] });
const share = new Share((message) => lsp.stdin.write(frame(message)));
lsp.stdout.on("data", frames((message) => share.fromServer(message)));

let idle = null;
const sockets = new Set();
const stop = () => {
  rmSync(portFile, { force: true });
  lsp.kill();
  for (const socket of sockets) socket.destroy();
  process.exit(0);
};
const waitForTabs = () => {
  clearTimeout(idle);
  idle = setTimeout(stop, IDLE_MS);
};
lsp.on("exit", stop);
lsp.on("error", stop);
lsp.stdin.on("error", stop);

const server = createServer((socket) => {
  clearTimeout(idle);
  sockets.add(socket);
  const client = share.add((message) => socket.write(frame(message)));
  socket.on("data", frames((message) => (message.method === "$/herdr/restart" ? stop() : share.fromClient(client, message))));
  const gone = () => {
    if (!sockets.delete(socket)) return;
    share.remove(client);
    socket.destroy();
    if (!sockets.size) waitForTabs();
  };
  socket.on("close", gone);
  socket.on("error", gone);
});

waitForTabs();
server.listen(0, "127.0.0.1", () => {
  writeFileSync(`${portFile}.tmp`, String(server.address().port));
  renameSync(`${portFile}.tmp`, portFile);
  rmSync(lockFile, { recursive: true, force: true });
});
