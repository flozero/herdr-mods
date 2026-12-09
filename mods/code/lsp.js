import { connect } from "net";
import { Buffer } from "buffer";
import { exec, readTextFile } from "herdr";

const SEPARATOR = [13, 10, 13, 10];
const METHOD_NOT_FOUND = -32601;
const RESTART = "$/herdr/restart";

export const fileUri = (path) => `file://${encodeURI(path)}`;
export const uriPath = (uri) => decodeURIComponent(String(uri).replace(/^file:\/\//, ""));

const separatorAt = (bytes) => {
  for (let i = 0; i + SEPARATOR.length <= bytes.length; i++) {
    if (SEPARATOR.every((byte, j) => bytes[i + j] === byte)) return i;
  }
  return -1;
};

const utf8 = (bytes) => Buffer.from(bytes).toString("utf8");

const keyOf = (text) => {
  let hash = 2166136261;
  for (const char of text) hash = Math.imul(hash ^ char.codePointAt(0), 16777619) >>> 0;
  return hash.toString(36);
};

const STALE_LOCK_MS = 30000;

export async function launch({ bridge, cacheDir, root, command, sleep }) {
  const base = `${cacheDir}/lsp-${keyOf(JSON.stringify([root, ...command]))}`;
  const portFile = `${base}.port`;
  const lockFile = `${base}.lock`;
  await exec("mkdir", ["-p", cacheDir]);
  let started = false;
  for (let waited = 0; waited < 120000; waited += 100) {
    const port = Number((await readTextFile(portFile).catch(() => null)) ?? "");
    if (port > 0) {
      const socket = await connect("127.0.0.1", port).catch(() => null);
      if (socket) return new LspClient(socket);
      await exec("rm", ["-f", portFile]);
    }
    if (!started) {
      if ((await exec("mkdir", [lockFile])).code === 0) {
        const script = 'bridge="$1"; shift; nohup node "$bridge" "$@" </dev/null >/dev/null 2>&1 &';
        await exec("sh", ["-c", script, "sh", bridge, portFile, lockFile, root, ...command]);
        started = true;
      } else if (waited >= STALE_LOCK_MS) {
        await exec("rm", ["-rf", lockFile]);
      }
    }
    await sleep(100);
  }
  throw new Error(`${command[0]} did not start`);
}

export class LspClient {
  constructor(socket) {
    this.socket = socket;
    this.nextId = 1;
    this.pending = new Map();
    this.listeners = new Map();
    this.buffer = new Uint8Array(0);
    this.writing = Promise.resolve();
    this.closed = false;
    this.settings = () => null;
    this.pump();
  }

  on(method, listener) {
    this.listeners.set(method, listener);
  }

  request(method, params) {
    if (this.closed) return Promise.reject(new Error("language server stopped"));
    const id = this.nextId++;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.send({ jsonrpc: "2.0", id, method, params });
    });
  }

  notify(method, params) {
    if (!this.closed) this.send({ jsonrpc: "2.0", method, params });
  }

  async initialize(root, settings, initializationOptions) {
    this.settings = settings;
    const result = await this.request("initialize", {
      processId: null,
      initializationOptions,
      rootUri: fileUri(root),
      workspaceFolders: [{ uri: fileUri(root), name: root.split("/").pop() }],
      capabilities: {
        general: { positionEncodings: ["utf-16"] },
        workspace: { configuration: true, workspaceFolders: true, workspaceEdit: { documentChanges: true }, semanticTokens: { refreshSupport: true } },
        textDocument: {
          synchronization: { didSave: true },
          completion: {
            contextSupport: true,
            // An import a completion needs comes on resolve, once the item is picked (rust-analyzer's flyimport needs this).
            completionItem: { snippetSupport: false, documentationFormat: ["markdown", "plaintext"], resolveSupport: { properties: ["additionalTextEdits"] } },
          },
          codeAction: {
            codeActionLiteralSupport: { codeActionKind: { valueSet: ["", "quickfix", "refactor", "refactor.extract", "refactor.inline", "refactor.rewrite", "source", "source.organizeImports", "source.fixAll"] } },
            resolveSupport: { properties: ["edit"] },
            dataSupport: true,
          },
          hover: { contentFormat: ["markdown", "plaintext"] },
          definition: { linkSupport: true },
          rename: { prepareSupport: false },
          publishDiagnostics: {},
          semanticTokens: {
            requests: { full: true },
            tokenTypes: ["namespace", "type", "class", "enum", "interface", "struct", "typeParameter", "parameter", "variable", "property", "enumMember", "event", "function", "method", "macro", "keyword", "modifier", "comment", "string", "number", "regexp", "operator", "decorator"],
            tokenModifiers: [],
            formats: ["relative"],
          },
        },
      },
    });
    this.notify("initialized", {});
    return result?.capabilities ?? {};
  }

  restart() {
    this.notify(RESTART, null);
  }

  close() {
    if (this.closed) return;
    this.request("shutdown", null)
      .catch(() => null)
      .then(() => {
        this.notify("exit", null);
        this.socket.close();
      });
  }

  send(message) {
    const body = JSON.stringify(message);
    const frame = `Content-Length: ${Buffer.from(body, "utf8").length}\r\n\r\n${body}`;
    this.writing = this.writing.then(() => this.socket.write(frame)).catch(() => this.stop());
  }

  async pump() {
    for (;;) {
      let chunk;
      try {
        chunk = await this.socket.read(65536);
      } catch (error) {
        if (/timed out/i.test(String(error?.message ?? error)) && !this.closed) continue;
        break;
      }
      if (chunk === null) break;
      this.take(chunk);
    }
    this.stop();
  }

  stop() {
    if (this.closed) return;
    this.closed = true;
    for (const { reject } of this.pending.values()) reject(new Error("language server stopped"));
    this.pending.clear();
    this.listeners.get("$/closed")?.();
  }

  take(chunk) {
    const joined = new Uint8Array(this.buffer.length + chunk.length);
    joined.set(this.buffer);
    joined.set(chunk, this.buffer.length);
    this.buffer = joined;
    for (;;) {
      const headerEnd = separatorAt(this.buffer);
      if (headerEnd < 0) return;
      const length = Number(/content-length:\s*(\d+)/i.exec(utf8(this.buffer.subarray(0, headerEnd)))?.[1] ?? 0);
      const start = headerEnd + SEPARATOR.length;
      if (this.buffer.length < start + length) return;
      const body = utf8(this.buffer.subarray(start, start + length));
      this.buffer = this.buffer.slice(start + length);
      try {
        this.receive(JSON.parse(body));
      } catch {}
    }
  }

  receive(message) {
    if (message.method === undefined) {
      const waiting = this.pending.get(message.id);
      if (!waiting) return;
      this.pending.delete(message.id);
      if (message.error) waiting.reject(new Error(message.error.message));
      else waiting.resolve(message.result ?? null);
      return;
    }
    if (message.id === undefined) {
      this.listeners.get(message.method)?.(message.params);
      return;
    }
    this.answer(message);
  }

  answer({ id, method, params }) {
    const reply = (result) => this.send({ jsonrpc: "2.0", id, result });
    if (method === "workspace/configuration") return reply((params?.items ?? []).map((item) => this.settings(item.section) ?? null));
    if (method === "workspace/workspaceFolders") return reply(null);
    if (method === "workspace/semanticTokens/refresh") {
      this.listeners.get(method)?.(params);
      return reply(null);
    }
    if (method === "workspace/applyEdit") {
      const apply = this.listeners.get(method);
      if (!apply) return reply({ applied: false });
      Promise.resolve(apply(params)).then(() => reply({ applied: true }), (error) => reply({ applied: false, failureReason: String(error?.message ?? error) }));
      return;
    }
    if (["client/registerCapability", "client/unregisterCapability", "window/workDoneProgress/create", "window/showMessageRequest"].includes(method)) return reply(null);
    this.send({ jsonrpc: "2.0", id, error: { code: METHOD_NOT_FOUND, message: `${method} is not supported` } });
  }
}
