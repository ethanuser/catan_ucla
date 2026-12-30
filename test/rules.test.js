// The how-to-play pages are read top to bottom, so every word has to be explained before it is used.
import test from "node:test";
import assert from "node:assert/strict";

// Just enough of a page to build the text.
class El {
  constructor(tag) { this.tag = tag; this.kids = []; this.className = ""; this.style = { setProperty() {} }; this.dataset = {}; }
  append(...kids) { this.kids.push(...kids); }
  setAttribute() {} addEventListener() {} set innerHTML(_) {}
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
const early = ({ text, heads, defs }) => defs.flatMap((d) => {
  const at = text.search(stem(d.word)), heading = heads.some(([a, b]) => a === d.part && at >= a && at < b); // the title right above it may name it
  return at < d.at && !heading ? [`"${d.word}" is used before it is explained: ...${text.slice(Math.max(0, at - 50), at + 30)}...`] : [];
});

for (const page of ["basics", "rivalry"]) test(`${page}: no word is used before it is explained`, () => assert.deepEqual(early(read(page)), []));

test("the basics never lean on the expansion, and the expansion explains all of its own words", () => {
  const basics = read("basics"), rivalry = read("rivalry"), own = ["Guard", "Guard duty", "Promotion", "Senior guard", "Captain", "Lockers", "Grant", "Pennant", "Ticket", "rivals", "game day", "painted", "Bear Defender pin", "programs", "flagship", "Perk cards"];
  for (const w of own) assert.ok(rivalry.defs.some((d) => d.word === w), `${w} is explained`);
  for (const w of own) if (w !== "rivals") assert.doesNotMatch(basics.text, stem(w)); // the basics do name Rivalry Week
  for (const w of ["Walk", "Dorm", "Landmark", "Bus stops", "Trojan", "BruinCard", "construction", "Spirit"]) assert.ok(basics.defs.some((d) => d.word === w), `${w} is explained`);
});
