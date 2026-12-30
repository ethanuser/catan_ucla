// Every step of the game has its own sound, and every sound has its file.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { PROGRAMS } from "../public/game/rivalry.js";
import { PERK } from "../public/game/theme.js";

const read = (f) => readFileSync(new URL(`../public/${f}`, import.meta.url), "utf8");
const list = read("js/sound.js").match(/const NAMES = \[([^\]]+)\]/)[1], names = [...list.matchAll(/"(\w+)"/g)].map((m) => m[1]);

test("sounds and files match, one to one", () => {
  const files = readdirSync(new URL("../public/audio", import.meta.url)).filter((f) => f.endsWith(".mp3")).map((f) => f.slice(0, -4));
  assert.deepEqual([...names].sort(), files.sort());
});

test("everything the game reports is heard, and each perk card and program has a sound of its own", () => {
  const app = read("js/app.js"), react = app.slice(app.indexOf("function react(e)"), app.indexOf("function fly("));
  const told = new Set([...read("game/engine.js").matchAll(/log\(g, "(\w+)"/g)].map((m) => m[1]));
  for (const quiet of ["start", "took"]) told.delete(quiet); // "start" plays when the table opens, "took" is part of the card just played
  for (const [, t] of read("game/rivalry.js").matchAll(/log\(g, "(\w+)"/g)) told.add(t);
  told.delete("took");
  for (const t of told) assert.match(react, new RegExp(`case "${t}"`), t);
  for (const n of [...PROGRAMS, ...Object.entries(PERK).map(([k, c]) => c.sound || k)]) assert.ok(names.includes(n), n);
  for (const [, n] of app.matchAll(/(?:sound\.fx|say)\("(\w+)"/g)) assert.ok(names.includes(n), n);
});
