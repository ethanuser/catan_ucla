// The how-to-play pages are read top to bottom, so every word has to be explained before it is used.
import test from "node:test";
import assert from "node:assert/strict";

// Just enough of a page to build the text.
class El {
  constructor(tag) { this.tag = tag; this.kids = []; this.className = ""; this.style = { setProperty() {} }; this.dataset = {}; }
  append(...kids) { this.kids.push(...kids); }
  setAttribute(k, v) { if (k === "data-demo") this.demo = v; } addEventListener() {} set innerHTML(_) {}
}
globalThis.Node ??= El;
globalThis.document ??= { createElement: (t) => new El(t), createElementNS: (_, t) => new El(t), createTextNode: String, documentElement: new El("html"), addEventListener() {} };
globalThis.window ??= { Kit: { icon: () => "" } };
const { PAGE } = await import("../public/js/rules.js");

// The page as one string, where each part starts, and where each word is explained.
function read(page) {
  let text = "", part = 0;
  const heads = [], defs = [];
  const walk = (el) => {
    if (typeof el !== "object") return void (text += el);
    const from = text.length;
    if (el.tag === "h3") part = from;
    el.kids.forEach(walk);
    if (el.tag === "h3") heads.push([from, text.length]);
    if (el.tag === "dfn") defs.push({ word: text.slice(from).trim(), at: from, part });
    text += " ";
  };
  PAGE[page]().forEach(walk);
  return { text, heads, defs };
}
const stem = (w) => new RegExp(`\\b${w.trim().replace(/s$/, "")}`, "i");
const early = ({ text, heads, defs }) => defs.filter((d, i) => defs.findIndex((x) => stem(x.word).source === stem(d.word).source) === i).flatMap((d) => { // where it's explained first
  const at = text.search(stem(d.word)), heading = heads.some(([a, b]) => a === d.part && at >= a && at < b); // the title right above it may name it
  return at < d.at && !heading ? [`"${d.word}" is used before it is explained: ...${text.slice(Math.max(0, at - 50), at + 30)}...`] : [];
});

for (const page of ["basics", "rivalry"]) test(`${page}: no word is used before it is explained`, () => assert.deepEqual(early(read(page)), []));

test("the basics never lean on the expansion, and the expansion explains all of its own words", () => {
  const basics = read("basics"), rivalry = read("rivalry"), own = ["Guard", "Guard duty", "Promotion", "Senior guard", "Captain", "Lockers", "Grant", "Pennant", "Ticket", "rivals", "game day", "painted", "Bear Defender pin", "programs", "flagship", "Perk cards"];
  for (const w of own) assert.ok(rivalry.defs.some((d) => d.word.toLowerCase() === w.toLowerCase()), `${w} is explained`);
  for (const w of own) if (w !== "rivals") assert.doesNotMatch(basics.text, stem(w)); // the basics do name Rivalry Week
  for (const w of ["Walk", "Dorm", "Landmark", "Bus stops", "Trojan", "BruinCard", "construction", "Spirit"]) assert.ok(basics.defs.some((d) => d.word === w), `${w} is explained`);
});

test("the scenes in the rule book play on the real rules, and show what their captions say", async () => {
  const { SCENES, play } = await import("../public/js/scenes.js"), { count, points } = await import("../public/game/engine.js");
  const seen = Object.fromEntries(Object.keys(SCENES).map((k) => [k, play(k)])), end = (k) => seen[k].at(-1).g, sum = (g, s) => Object.entries(g.players[s].hand).filter(([, n]) => n).map(([r, n]) => `${n} ${r}`).join(", ");
  for (const [k, frames] of Object.entries(seen)) for (const f of frames) assert.ok(f.say.length < 175 && !/[^ ]  |undefined/.test(f.say), `${k}: ${f.say}`);
  assert.deepEqual([sum(end("pay"), 0), count(end("pay"), 0).landmark], ["3 research", 1]); // 2 from the landmark, 1 from the dorm
  assert.deepEqual([sum(end("seven"), 0), sum(end("seven"), 1), end("seven").robber], ["1 research", "1 research", 14]);
  assert.deepEqual([sum(end("goods"), 0), sum(end("goods"), 1)], ["1 spirit, 1 pennants", "1 spirit"]);
  assert.deepEqual(seen.guard.map((f) => Object.values(f.g.guards).filter((q) => q.s === 0).map((q) => `${q.rank}${q.on ? " on" : ""}`)[0]), ["1", "1 on", "2 on", "2", "2"]);
  assert.deepEqual([sum(end("chase"), 0), end("chase").robber], ["1 coffee", 14]);
  assert.deepEqual([end("safe").players.map((p) => p.pins), Object.values(end("safe").guards).some((q) => q.on)], [[0, 1], false]);
  const [before, , hit, paid, again] = seen.painted.map((f) => f.g), home = Object.keys(before.buildings).find((n) => before.buildings[n].s === 0);
  assert.deepEqual([before, hit, again].map((g) => [g.buildings[home].l, !!g.buildings[home].locker, points(g, 0)]), [[2, true, 2], [1, false, 1], [2, false, 2]]);
  assert.equal(sum(paid, 0), "1 research");
  assert.deepEqual(seen.flag.map((f) => f.g.flags.athletics?.s), [undefined, 0, 0, 1]);
  const { PAGE } = await import("../public/js/rules.js"), used = new Set(), look = (el) => { if (typeof el !== "object") return; if (el.demo) used.add(el.demo); el.kids.forEach(look); };
  for (const k in PAGE) PAGE[k]().forEach(look);
  assert.deepEqual([...used].sort(), Object.keys(SCENES).sort(), "every scene can be opened from the rules");
});
