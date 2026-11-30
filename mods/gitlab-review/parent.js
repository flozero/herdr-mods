// The space a new worktree's space nests under in the sidebar (worktree.parents, read by the
// patcher's worktree-parent-space): the main checkouts of its repo on this machine are the choices.
const trim = (f) => String(f ?? "").replace(/\/+$/, "");
export const parentKey = (folder) => JSON.stringify([null, trim(folder)]);

// [{ id, label }] in the sidebar's order, "app · space 2": the number tells apart two spaces of one name.
export function parentChoices(sp, main) {
  return sp.filter((s) => !s.machine && trim(s.folder) === trim(main)).map((s) => ({ id: s.id, label: `${s.name} · space ${sp.indexOf(s) + 1}` }));
}

// The one picked unless another is: the shown space, or the one the shown worktree's space nests
// under, when it is one of the choices; else the first.
export function defaultParent(sp, parents, choices) {
  const shown = sp.find((s) => s.active);
  const ids = shown ? [parents[parentKey(shown.folder)], shown.id] : [];
  return ids.find((id) => id && choices.some((c) => c.id === id)) ?? choices[0]?.id ?? null;
}
