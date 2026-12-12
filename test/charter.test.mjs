// ha-* charter: no filled button (the expand button a round icon on a see-through face), tiles with a 10 px radius.
import assert from "node:assert/strict";
import { test } from "node:test";
import { sources } from "./source.mjs";

const css = Object.values(sources).join("\n");
// The declarations of a CSS rule of the cards' styles, by its exact selector.
const rule = (sel) => css.match(new RegExp(`(?:^|\\n)[ \\t]*${sel.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")} \\{([^}]*)\\}`))?.[1] ?? "";

test("charter: no filled button", () => {
  assert.ok(rule(".zoom"));
  assert.doesNotMatch(rule(".zoom"), /background/);
  assert.match(rule(".zoom:hover"), /background: color-mix\(in srgb, var\(--secondary-text-color\) \d+%, transparent\)/);
});

test("charter: tiles with a 10 px radius", () => {
  assert.match(rule(".count-tile"), /border-radius: 10px/);
});
