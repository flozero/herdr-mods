// The grammar the editor colours a file with. A language server's language names its own (`syntax`); the others are coloured by the
// file's name, then by its extension, as the editor's grammars name them.

// .env, .env.local, .env.example, production.env, .envrc: shell assignments (KEY=value, # comments, quotes).
const DOTENV = /^(?:\.env(?:\..+)?|.+\.env|\.envrc)$/i;

// Files without a telling extension that are TOML.
const NAMES = { "cargo.lock": "toml", "uv.lock": "toml", "poetry.lock": "toml", pipfile: "toml" };

// Extensions the editor has no grammar of that name for, and the grammar that fits.
const SYNTAXES = { jsonc: "json", json5: "json", webmanifest: "json", envrc: "bash" };

// pip's requirements files (requirements.in, requirements-dev.txt, dev-requirements.in): shell has their # comments and -r options.
const REQUIREMENTS = /requirements[^/]*\.(?:in|txt)$/i;

// Any other .in is a template of the file without it: Makefile.in, config.h.in, setup.py.in.
const extensionOf = (name) => (/\.([^./]+)$/.exec(name)?.[1] ?? "").toLowerCase();

export const syntaxOf = (name, extension, language) => {
  if (language?.syntax) return language.syntax;
  if (DOTENV.test(name) || REQUIREMENTS.test(name)) return "bash";
  if (extension === "in" && name.length > 3) {
    const inner = name.slice(0, -3);
    return /^makefile$/i.test(inner) ? "makefile" : syntaxOf(inner, extensionOf(inner), null);
  }
  return NAMES[name.toLowerCase()] ?? SYNTAXES[extension] ?? extension;
};
