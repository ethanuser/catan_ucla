// Pictures for words: any text that names a card or a piece can show that card or piece in front of the name.
import { RES } from "../game/engine.js";
import { RESOURCE, PIECE, PROGRAM, PERK, CARDS, HONOR, SEAT } from "../game/theme.js";
import { pieceArt } from "./board.js";
import { h, icon, ico } from "./ui.js";

let mine = SEAT[0].color; // pieces come in your color
export const useColor = (c) => { mine = c; };

export const art = (kind, color = mine) => h("span.art-piece", { html: `<svg viewBox="-30 -30 60 60" aria-hidden="true">${pieceArt[kind](color)}</svg>` });
export const chip = (cls, name) => h("i.tip-card", { class: cls, "aria-hidden": "true", html: icon(name) });
export const resChip = (r) => chip(r, RESOURCE[r].icon);
const buzz = () => h("span.buzz-ico", { "aria-hidden": "true" }, ico("bolt"));

const cards = new Map([
  ...RES.map((r) => [RESOURCE[r].name, () => resChip(r)]),
  ...Object.values(CARDS).map((c) => [c.name, () => chip("deck", c.icon)]),
  ...Object.values(HONOR).map((c) => [c.name, () => chip("honor", "trophy")]),
  ...Object.values(PERK).map((c) => [c.name, () => chip("perk", c.icon)]),
  ...Object.values(PROGRAM).map((p) => [p.name, () => chip("program-chip", p.icon)]),
  ["BruinCard", () => chip("deck", "idcard")], ["BruinCards", () => chip("deck", "idcard")],
  ["perk card", () => chip("perk", "cards")], ["perk cards", () => chip("perk", "cards")],
  ["Buzz", buzz], ["Trojan", () => art("trojan")],
]);
const pieces = new Map(["walk", "dorm", "landmark", "guard"].flatMap((k) => [k, k + "s"].map((w) => [w, () => art(k)])));
for (const w of ["senior", "seniors"]) pieces.set(w, () => art("senior"));
const named = new Map(["walk", "dorm", "landmark", "guard", "senior"].map((k) => [PIECE[k].name, () => art(k)]));

const finder = (map) => new RegExp(`\\b(${[...map.keys()].sort((a, b) => b.length - a.length).join("|")})\\b`, "g");
const CARD_WORDS = finder(cards), ALL = new Map([...cards, ...pieces]), ALL_WORDS = finder(ALL);

// The picture for exactly this name, or null.
export const picture = (name) => (cards.get(name) || named.get(name))?.() || null;

// "Take 1 Books" with a Books card before the word. pieces: also lowercase walks, dorms, landmarks and guards.
// A word and its picture stay on one line. Text with nothing to show comes back as it was.
export function rich(text, { pieces: withPieces = false } = {}) {
  if (typeof text !== "string") return text;
  const re = withPieces ? ALL_WORDS : CARD_WORDS, map = withPieces ? ALL : cards, out = [];
  let at = 0;
  for (const m of text.matchAll(re)) {
    out.push(text.slice(at, m.index), h("span.term", {}, map.get(m[1])(), m[1]));
    at = m.index + m[1].length;
  }
  return out.length ? [...out, text.slice(at)] : text;
}
