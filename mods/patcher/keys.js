// The mods' shortcuts, put back at every start.
//
// Something else can replace Herdr's keys.json: Omarchy's `omarchy-refresh-herdr-app` (run by a migration on
// 2026-11-29) copies its own keymap over it. The installers keep each keys file they merged in
// herdr-mods/keys/ (see lib/common.sh), and the patcher adds back the keys missing from keys.json.
// A key that is there with another action is the person's choice and stays.

export const KEYS_DIR = "herdr-mods/keys";

/** Adds to `mine` (keys.json) the keys of each `wanted` file it lacks; returns the new keymap and what was added. */
export function restoreKeys(mine, wanted) {
  const keys = JSON.parse(JSON.stringify(mine ?? {})); // Herdr's QuickJS has no structuredClone
  const added = [];
  for (const file of wanted) {
    for (const [section, bindings] of Object.entries(file ?? {})) {
      if (!bindings || typeof bindings !== "object") continue;
      const have = (keys[section] ??= {});
      for (const [key, action] of Object.entries(bindings)) {
        if (key in have) continue;
        have[key] = action;
        added.push(`${section} ${key}`);
      }
    }
  }
  return { keys, added };
}

/** keys.json as the installers write it (lib/common.sh: two-space indent and a final newline). */
export const formatKeys = (keys) => `${JSON.stringify(keys, null, 2)}\n`;
