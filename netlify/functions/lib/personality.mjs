import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

/* ------------------------------------------------------------------
 * Vi's personality, loaded from netlify/functions/vi-personality.md.
 *
 * This module only loads the text. Nothing about the database, tools or
 * security lives here or in the markdown file; chat.mjs layers those rules
 * on top and states that they outrank the personality.
 * ------------------------------------------------------------------ */

const FILE = "vi-personality.md";

// Locally the file sits next to lib/. After Netlify bundles the function it is shipped via
// `included_files` (netlify.toml) and lives under the function root, so try both layouts.
function candidatePaths() {
  const here = path.dirname(fileURLToPath(import.meta.url));
  const roots = [process.env.LAMBDA_TASK_ROOT, process.cwd()].filter(Boolean);
  return [
    path.join(here, "..", FILE),
    path.join(here, FILE),
    ...roots.map((r) => path.join(r, "netlify", "functions", FILE)),
    ...roots.map((r) => path.join(r, FILE)),
  ];
}

export function loadViPersonality() {
  for (const p of candidatePaths()) {
    try {
      const text = readFileSync(p, "utf8").trim();
      if (text) return text;
    } catch { /* try the next location */ }
  }
  // Fail loudly: silently falling back to a generic coach would quietly drop the personality.
  throw new Error(`${FILE} could not be loaded`);
}

/** Vi's personality as a reusable system prompt. */
export const VI_PERSONALITY = loadViPersonality();
