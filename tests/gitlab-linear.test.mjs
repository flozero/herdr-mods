import test from "node:test";
import assert from "node:assert/strict";
import { isLinkback, linearIssues } from "../mods/gitlab-review/linear.js";

const bot = (id, title) => ({ system: false, body: `<!-- linear-linkback -->\n<details>\n<summary><a href="https://linear.app/team/issue/${id}/some-slug">${id} ${title}</a></summary>\n<p>text</p>\n</details>` });
const human = { system: false, body: "looks good, see https://linear.app/team/issue/ABC-9" };

test("the Linear bot's linkback note is told apart from people's notes", () => {
  assert.equal(isLinkback(bot("PLA-1", "x")), true);
  assert.equal(isLinkback(human), false);
});

test("the linked issues come from the linkback notes, once each, with their title", () => {
  const threads = [{ notes: [bot("PLA-699", "firework: proxy")] }, { notes: [human] }, { notes: [bot("PLA-699", "firework: proxy"), bot("PLA-700", "relogin")] }];
  assert.deepEqual(linearIssues(threads), [
    { id: "PLA-699", title: "firework: proxy", url: "https://linear.app/team/issue/PLA-699/some-slug" },
    { id: "PLA-700", title: "relogin", url: "https://linear.app/team/issue/PLA-700/some-slug" },
  ]);
  assert.deepEqual(linearIssues(null), []);
});
