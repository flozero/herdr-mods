import { View, div } from "gpui-kit";
import { props, closeOverlay, run, panes, focused, exec, home } from "herdr";

export default class CodePane extends View {
  init(_props, cx) {
    cx.spawn(async () => {
      try {
        await this.open();
      } finally {
        closeOverlay(props().overlay);
      }
    });
  }

  async open() {
    const here = panes().find((pane) => pane.focused);
    if (here?.mod === "code") return;
    const open = panes().find((pane) => pane.mod === "code" && pane.tab === here?.tab);
    if (open) {
      run("pane.focus", { pane: open.pane });
      return;
    }
    const folder = focused()?.cwd ?? home();
    const top = await exec("git", ["-C", folder, "rev-parse", "--show-toplevel"]);
    const root = top.code === 0 ? top.stdout.trim() : folder;
    run("pane.split", { direction: "right", ...(here ? { pane: here.pane } : {}), mod: "code", props: { root } });
  }

  render() {
    return div();
  }
}
