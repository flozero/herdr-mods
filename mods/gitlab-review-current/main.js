import { View, div } from "gpui-kit";
import { props, closeOverlay, run, focused, panes, spaces, exec, notify } from "herdr";

const LIST_TAB = "MRs · ";

async function repoRoot(cwd) {
  const r = await exec("git", ["-C", cwd, "rev-parse", "--show-toplevel"]).catch(() => null);
  if (r?.code !== 0) return { error: `No Git repo in ${cwd}` };
  return { root: r.stdout.trim() };
}

export default class GitlabReviewCurrent extends View {
  init(_props, cx) {
    const self = props()?.overlay;
    const f = focused();
    const pane = f?.pane ? panes().find((p) => p.pane === f.pane) : null;
    const tab = spaces().flatMap((s) => s.tabs).find((x) => x.id === f?.tab);
    const isListTab = Boolean(tab?.name?.startsWith(LIST_TAB));
    const open = f?.tab ? panes().find((p) => p.tab === f.tab && p.mod === "gitlab-review") : null;
    const cwd = pane?.cwd ?? panes().find((p) => p.tab === f?.tab && p.cwd)?.cwd ?? f?.cwd ?? null;
    if (!f?.tab || isListTab || open || !cwd) {
      cx.timer.after(0, () => {
        closeOverlay(self);
        if (!open || isListTab) return;
        if (open.pane === f.pane) run("pane.close", { pane: open.pane });
        else run("pane.focus", { pane: open.pane });
      });
      return;
    }
    cx.spawn(async () => {
      let found = null;
      try { found = await repoRoot(cwd); } finally { closeOverlay(self); }
      if (found?.root) run("pane.split", { direction: "right", ...(pane ? { pane: pane.pane } : {}), mod: "gitlab-review", props: { cwd: found.root, local: true } });
      else notify({ title: "GitLab review", body: found?.error ?? "No Git repo here", level: "warning" });
    });
  }

  render() {
    return div();
  }
}
