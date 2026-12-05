export class Share {
  constructor(toServer) {
    this.toServer = toServer;
    this.clients = new Set();
    this.nextId = 1;
    this.asked = new Map();
    this.init = null;
    this.waiting = [];
    this.open = new Map();
    this.diagnostics = new Map();
  }

  get primary() {
    return this.clients.values().next().value ?? null;
  }

  add(send) {
    const client = { send, asking: new Set() };
    this.clients.add(client);
    return client;
  }

  remove(client) {
    if (!this.clients.delete(client)) return;
    for (const [id, ask] of this.asked) if (ask.client === client) this.asked.delete(id);
    this.waiting = this.waiting.filter((wait) => wait.client !== client);
    for (const [uri, file] of this.open) this.leave(uri, file, client);
    for (const id of client.asking) this.toServer({ jsonrpc: "2.0", id, result: null });
  }

  sendWhole(uri, file, client) {
    file.writer = client;
    file.version += 1;
    this.toServer({ jsonrpc: "2.0", method: "textDocument/didChange", params: { textDocument: { uri, version: file.version }, contentChanges: [{ text: file.texts.get(client) }] } });
  }

  // The tab closes the file: the server keeps it while another tab has it open, with that tab's text if this one wrote last.
  leave(uri, file, client) {
    if (!file.clients.delete(client)) return;
    const text = file.texts.get(client);
    file.texts.delete(client);
    if (!file.clients.size) this.close(uri);
    else if (file.writer === client) {
      const next = file.clients.values().next().value;
      if (file.texts.get(next) !== text) this.sendWhole(uri, file, next);
      else file.writer = next;
    }
  }

  close(uri) {
    this.open.delete(uri);
    this.diagnostics.delete(uri);
    this.toServer({ jsonrpc: "2.0", method: "textDocument/didClose", params: { textDocument: { uri } } });
  }

  forward(client, message) {
    const id = this.nextId++;
    this.asked.set(id, { client, id: message.id });
    this.toServer({ ...message, id });
    return id;
  }

  fromClient(client, message) {
    const { id, method, params } = message;
    if (method === undefined) {
      client.asking.delete(id);
      this.toServer(message);
      return;
    }
    if (id !== undefined) {
      if (method === "initialize") {
        if (this.init && this.init !== "waiting") client.send({ jsonrpc: "2.0", id, result: this.init });
        else {
          this.waiting.push({ client, id });
          if (!this.init) {
            this.init = "waiting";
            this.initId = this.forward(client, message);
          }
        }
        return;
      }
      if (method === "shutdown") {
        client.send({ jsonrpc: "2.0", id, result: null });
        return;
      }
      this.forward(client, message);
      return;
    }
    if (method === "initialized") {
      if (!this.initializedSent) {
        this.initializedSent = true;
        this.toServer(message);
      }
      return;
    }
    if (method === "exit") return;
    if (method === "$/cancelRequest") {
      for (const [mine, ask] of this.asked) {
        if (ask.client === client && ask.id === params?.id) this.toServer({ ...message, params: { ...params, id: mine } });
      }
      return;
    }
    const uri = params?.textDocument?.uri;
    if (method === "textDocument/didOpen") {
      const file = this.open.get(uri);
      if (!file) {
        this.open.set(uri, { clients: new Set([client]), version: params.textDocument.version ?? 0, texts: new Map([[client, params.textDocument.text]]), writer: client });
        this.toServer(message);
        return;
      }
      file.clients.add(client);
      file.texts.set(client, params.textDocument.text);
      this.sendWhole(uri, file, client);
      const known = this.diagnostics.get(uri);
      if (known) client.send(known);
      return;
    }
    if (method === "textDocument/didChange") {
      const file = this.open.get(uri);
      if (!file) return;
      // Each tab's text is kept: a tab's change is a range of its own text, so the server gets that text whole when the last
      // change came from another tab.
      file.texts.set(client, applyChanges(file.texts.get(client) ?? "", params.contentChanges));
      if (file.writer !== client) return this.sendWhole(uri, file, client);
      file.version += 1;
      this.toServer({ ...message, params: { ...params, textDocument: { ...params.textDocument, version: file.version } } });
      return;
    }
    if (method === "textDocument/didClose") {
      const file = this.open.get(uri);
      if (file) this.leave(uri, file, client);
      return;
    }
    this.toServer(message);
  }

  fromServer(message) {
    const { id, method } = message;
    if (method === undefined) {
      const ask = this.asked.get(id);
      this.asked.delete(id);
      if (id === this.initId) {
        this.initId = null;
        const result = message.result ?? {};
        this.init = message.error ? null : result;
        for (const wait of this.waiting) wait.client.send(message.error ? { jsonrpc: "2.0", id: wait.id, error: message.error } : { jsonrpc: "2.0", id: wait.id, result });
        this.waiting = [];
        return;
      }
      if (!ask) return;
      ask.client.send({ ...message, id: ask.id });
      return;
    }
    if (id !== undefined) {
      const primary = this.primary;
      if (!primary) return this.toServer({ jsonrpc: "2.0", id, result: null });
      primary.asking.add(id);
      primary.send(message);
      return;
    }
    if (method === "textDocument/publishDiagnostics") {
      const uri = message.params?.uri;
      if (this.open.has(uri)) this.diagnostics.set(uri, message);
    }
    if (method === "tsserver/request") {
      this.primary?.send(message);
      return;
    }
    for (const client of this.clients) client.send(message);
  }
}

export function frames(onMessage) {
  let buffer = Buffer.alloc(0);
  return (chunk) => {
    buffer = Buffer.concat([buffer, chunk]);
    for (;;) {
      const headerEnd = buffer.indexOf("\r\n\r\n");
      if (headerEnd < 0) return;
      const length = Number(/content-length:\s*(\d+)/i.exec(buffer.subarray(0, headerEnd).toString("utf8"))?.[1] ?? 0);
      const start = headerEnd + 4;
      if (buffer.length < start + length) return;
      const body = buffer.subarray(start, start + length).toString("utf8");
      buffer = buffer.subarray(start + length);
      try {
        onMessage(JSON.parse(body));
      } catch {}
    }
  };
}

export const frame = (message) => {
  const body = JSON.stringify(message);
  return `Content-Length: ${Buffer.byteLength(body, "utf8")}\r\n\r\n${body}`;
};

// The text once a didChange's contentChanges are applied: a change without a range replaces it all.
function applyChanges(text, changes) {
  const offsetAt = (value, { line, character }) => {
    let at = 0;
    for (let i = 0; i < line; i++) {
      const newline = value.indexOf("\n", at);
      if (newline < 0) return value.length;
      at = newline + 1;
    }
    return Math.min(at + character, value.indexOf("\n", at) < 0 ? value.length : value.indexOf("\n", at));
  };
  for (const change of changes ?? []) {
    if (!change.range) text = change.text;
    else text = text.slice(0, offsetAt(text, change.range.start)) + change.text + text.slice(offsetAt(text, change.range.end));
  }
  return text;
}
