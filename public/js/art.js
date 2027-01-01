// Pictures for words: any text that names a card or a piece can show that card or piece in front of the name.
import { ALL as KINDS } from "../game/engine.js";
import { STEPS } from "../game/rivalry.js";
import { RESOURCE, PIECE, PROGRAM, PERK, PRIZE, CARDS, HONOR, SEAT } from "../game/theme.js";
import { pieceArt } from "./board.js";
import { h, ico, icon } from "./ui.js";

let mine = SEAT[0].color; // pieces come in your color
export const useColor = (c) => { mine = c; };

export const art = (kind, color = mine) => h("span.art-piece", { html: `<svg viewBox="-30 -30 60 60" aria-hidden="true">${pieceArt[kind](color)}</svg>` });
export const chip = (cls, name) => h("i.tip-card", { class: cls, "aria-hidden": "true", html: icon(name) });
export const resChip = (r) => chip(r, RESOURCE[r].icon);
export const one = (r) => RESOURCE[r].name.replace(/^(Swipe|Grant|Pennant|Ticket)s$/, "$1"); // what a single card is called

const DOTS = { 1: [5], 2: [1, 9], 3: [1, 5, 9], 4: [1, 3, 7, 9], 5: [1, 3, 5, 7, 9], 6: [1, 3, 4, 6, 7, 9] };
export const die = (n, red) => h("span.die", { "aria-label": n, class: red ? "first" : "" }, Array.from({ length: 9 }, (_, i) => h("i", { class: DOTS[n]?.includes(i + 1) ? "on" : "" })));
export const eventDie = (ev) => h("span.die.event", { class: ev, "aria-label": PROGRAM[ev]?.name || "Rivals" }, PROGRAM[ev] ? ico(PROGRAM[ev].icon) : art("trojan"));
// The rivals' way to campus: where they are, how many are coming, and how much the guards on duty add up to.
export const march = (at, need, have) => {
  const versus = () => h("span.versus", {}, h("span.raid", {}, art("trojan"), h("b", {}, need)), h("span.held", {}, ico("shield"), h("b", {}, have)));
  return [...Array.from({ length: STEPS }, (_, i) => h("span.step", { class: i === at ? "at" : i < at ? "past" : "" }, h("i"), i === at && versus())),
    h("span.step.goal", {}, h("i"), at >= STEPS ? versus() : h("b", {}, STEPS - at))];
};

const cards = new Map([
  ...KINDS.flatMap((r) => [RESOURCE[r].name, one(r)].map((x) => [x, () => resChip(r)])),
  ...Object.values(CARDS).map((c) => [c.name, () => chip("deck", c.icon)]),
  ...Object.values(HONOR).map((c) => [c.name, () => chip("honor", "trophy")]),
  ...Object.values(PERK).map((c) => [c.name, () => chip("perk", c.icon)]),
  ...Object.values(PRIZE).map((c) => [c.name, () => chip("honor", c.icon)]),
  ...Object.entries(PROGRAM).map(([k, p]) => [p.name, () => chip(`program-chip ${k}`, p.icon)]),
  ["BruinCard", () => chip("deck", "idcard")], ["BruinCards", () => chip("deck", "idcard")],
  ["perk card", () => chip("perk", "cards")], ["perk cards", () => chip("perk", "cards")],
  ["Trojan", () => art("trojan")],
]);
const pieces = new Map(["walk", "dorm", "landmark", "guard"].flatMap((k) => [k, k + "s"].map((w) => [w, () => art(k)])));
for (const [w, k] of [["senior guard", "senior"], ["captain", "captain"], ["flagship", "flagship"], ["lockers", "locker"]]) for (const x of [w, w + "s", w[0].toUpperCase() + w.slice(1)]) pieces.set(x, () => art(k));
pieces.set("off duty", () => art("asleep"));
const named = new Map([...["walk", "dorm", "landmark", "guard", "locker"].map((k) => [PIECE[k].name, () => art(k)]), ["Senior guard", () => art("senior")], ["Captain", () => art("captain")], ["Flagship", () => art("flagship")]]);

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
