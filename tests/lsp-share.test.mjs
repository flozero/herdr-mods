import test from "node:test";
import assert from "node:assert/strict";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const { Share, frames, frame } = await import(join(dirname(fileURLToPath(import.meta.url)), "../mods/code/lsp-share.mjs"));

const setup = () => {
  const server = [];
  const share = new Share((message) => server.push(message));
  const tab = () => {
    const got = [];
    return { got, client: share.add((message) => got.push(message)) };
  };
  return { server, share, tab };
};

test("the server is initialized once, and every tab gets its answer", () => {
  const { server, share, tab } = setup();
  const a = tab();
  const b = tab();
  share.fromClient(a.client, { jsonrpc: "2.0", id: 1, method: "initialize", params: {} });
  share.fromClient(b.client, { jsonrpc: "2.0", id: 1, method: "initialize", params: {} });
  assert.equal(server.filter((m) => m.method === "initialize").length, 1);
  share.fromServer({ jsonrpc: "2.0", id: server[0].id, result: { capabilities: { hoverProvider: true } } });
  assert.deepEqual(a.got, [{ jsonrpc: "2.0", id: 1, result: { capabilities: { hoverProvider: true } } }]);
  assert.deepEqual(b.got, a.got);
  const c = tab();
  share.fromClient(c.client, { jsonrpc: "2.0", id: 7, method: "initialize", params: {} });
  assert.equal(c.got[0].id, 7);
  share.fromClient(a.client, { jsonrpc: "2.0", method: "initialized", params: {} });
  share.fromClient(b.client, { jsonrpc: "2.0", method: "initialized", params: {} });
  assert.equal(server.filter((m) => m.method === "initialized").length, 1);
});

test("requests with the same id from two tabs each get their own answer", () => {
  const { server, share, tab } = setup();
  const a = tab();
  const b = tab();
  share.fromClient(a.client, { jsonrpc: "2.0", id: 5, method: "textDocument/hover", params: {} });
  share.fromClient(b.client, { jsonrpc: "2.0", id: 5, method: "textDocument/hover", params: {} });
  assert.notEqual(server[0].id, server[1].id);
  share.fromServer({ jsonrpc: "2.0", id: server[1].id, result: "b" });
  share.fromServer({ jsonrpc: "2.0", id: server[0].id, result: "a" });
  assert.deepEqual(a.got, [{ jsonrpc: "2.0", id: 5, result: "a" }]);
  assert.deepEqual(b.got, [{ jsonrpc: "2.0", id: 5, result: "b" }]);
});

test("shutdown and exit from a tab leave the server running", () => {
  const { server, share, tab } = setup();
  const a = tab();
  share.fromClient(a.client, { jsonrpc: "2.0", id: 9, method: "shutdown" });
  share.fromClient(a.client, { jsonrpc: "2.0", method: "exit" });
  assert.deepEqual(server, []);
  assert.deepEqual(a.got, [{ jsonrpc: "2.0", id: 9, result: null }]);
});

test("a file open in two tabs is opened once, with one version, and closed when the last tab closes it", () => {
  const { server, share, tab } = setup();
  const a = tab();
  const b = tab();
  const uri = "file:///r/a.ts";
  share.fromClient(a.client, { jsonrpc: "2.0", method: "textDocument/didOpen", params: { textDocument: { uri, version: 1, text: "x" } } });
  share.fromServer({ jsonrpc: "2.0", method: "textDocument/publishDiagnostics", params: { uri, diagnostics: [{ message: "bad" }] } });
  share.fromClient(b.client, { jsonrpc: "2.0", method: "textDocument/didOpen", params: { textDocument: { uri, version: 1, text: "y" } } });
  assert.deepEqual(server.map((m) => m.method), ["textDocument/didOpen", "textDocument/didChange"]);
  assert.equal(server[1].params.textDocument.version, 2);
  assert.equal(b.got.at(-1).params.diagnostics[0].message, "bad");
  share.fromClient(a.client, { jsonrpc: "2.0", method: "textDocument/didChange", params: { textDocument: { uri, version: 2 }, contentChanges: [{ text: "z" }] } });
  assert.equal(server.at(-1).params.textDocument.version, 3);
  share.fromClient(a.client, { jsonrpc: "2.0", method: "textDocument/didClose", params: { textDocument: { uri } } });
  assert.equal(server.at(-1).method, "textDocument/didChange");
  share.remove(b.client);
  assert.equal(server.at(-1).method, "textDocument/didClose");
});

test("the server's requests go to one tab, and are answered when that tab leaves", () => {
  const { server, share, tab } = setup();
  const a = tab();
  const b = tab();
  share.fromServer({ jsonrpc: "2.0", id: 3, method: "workspace/configuration", params: { items: [] } });
  share.fromServer({ jsonrpc: "2.0", method: "tsserver/request", params: [] });
  assert.equal(a.got.length, 2);
  assert.equal(b.got.length, 0);
  share.remove(a.client);
  assert.deepEqual(server, [{ jsonrpc: "2.0", id: 3, result: null }]);
});

test("frames reads messages split across chunks", () => {
  const got = [];
  const take = frames((message) => got.push(message));
  const bytes = Buffer.from(frame({ a: "é" }) + frame({ b: 2 }));
  take(bytes.subarray(0, 10));
  take(bytes.subarray(10, 30));
  take(bytes.subarray(30));
  assert.deepEqual(got, [{ a: "é" }, { b: 2 }]);
});

test("a tab's ranged change goes as it is, and as the tab's whole text when another tab wrote last", () => {
  const { server, share, tab } = setup();
  const a = tab();
  const b = tab();
  const uri = "file:///r/a.ts";
  const at = (line, character) => ({ line, character });
  share.fromClient(a.client, { jsonrpc: "2.0", method: "textDocument/didOpen", params: { textDocument: { uri, version: 1, text: "ab\ncd" } } });
  share.fromClient(b.client, { jsonrpc: "2.0", method: "textDocument/didOpen", params: { textDocument: { uri, version: 1, text: "ab\ncd" } } });
  const change = { range: { start: at(1, 1), end: at(1, 1) }, text: "X" };
  share.fromClient(b.client, { jsonrpc: "2.0", method: "textDocument/didChange", params: { textDocument: { uri, version: 2 }, contentChanges: [change] } });
  assert.deepEqual(server.at(-1).params.contentChanges, [change]);
  share.fromClient(a.client, { jsonrpc: "2.0", method: "textDocument/didChange", params: { textDocument: { uri, version: 2 }, contentChanges: [{ range: { start: at(0, 0), end: at(0, 1) }, text: "" }] } });
  assert.deepEqual(server.at(-1).params.contentChanges, [{ text: "b\ncd" }]);
  share.fromClient(a.client, { jsonrpc: "2.0", method: "textDocument/didClose", params: { textDocument: { uri } } });
  assert.deepEqual(server.at(-1).params.contentChanges, [{ text: "ab\ncXd" }]);
});
