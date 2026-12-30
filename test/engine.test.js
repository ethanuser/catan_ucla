import test from "node:test";
import assert from "node:assert/strict";
import * as E from "../public/game/engine.js";
import * as W from "../public/game/rivalry.js";
import { next, think, targets, strength } from "../public/game/bots.js";
import { playOut, check } from "./sim.js";

const seats = (n) => Array.from({ length: n }, (_, i) => ({ name: `P${i}`, color: i }));
const fresh = (n = 4, opts = {}, seed = 7) => E.create({ players: seats(n), seed, opts });
const hand = (o) => ({ coffee: 0, spirit: 0, swipes: 0, books: 0, research: 0, ...o });
const RICH = hand({ coffee: 5, spirit: 5, swipes: 5, books: 5, research: 5 });

// Past setup, at the start of the first real turn. Hands are emptied so tests start clean.
function started(n = 4, opts = {}, seed = 7) {
  const g = fresh(n, opts, seed);
  while (g.phase === "setup") { const m = next(g, () => true); E.apply(g, m.seat, m.action); }
  for (const p of g.players) for (const r of E.ALL) { g.bank[r] += p.hand[r]; p.hand[r] = 0; }
  return g;
}
const give = (g, s, cards) => { for (const r in cards) { g.players[s].hand[r] += cards[r]; g.bank[r] -= cards[r]; } };
const main = (g) => { g.phase = "main"; return g; };
const act = (g, s, type, more = {}) => E.apply(g, s, { type, ...more });

test("boards: right tiles, no touching 6 and 8, Trojan starts on construction", () => {
  for (const [n, hexes] of [[4, 19], [6, 30], [8, 44]]) for (const map of ["campus", "shuffle"]) for (let s = 0; s < 40; s++) {
    const g = fresh(n, { map }, s), geo = E.geoOf(g);
    assert.equal(g.hexes.length, hexes);
    assert.equal(new Set(g.hexes.map((h) => h.place)).size, hexes, "each place once");
    assert.equal(g.hexes[g.robber].res, "construction");
    assert.equal(g.stops.length, geo.portEdges.length);
    g.hexes.forEach((h, i) => {
      assert.equal(h.num === 0, h.res === "construction");
      if (h.num === 6 || h.num === 8) for (const j of geo.hexes[i].near) assert.ok(![6, 8].includes(g.hexes[j].num));
    });
  }
});

test("setup goes round and back, and the second dorm pays out", () => {
  const g = fresh(4), order = [];
  while (g.phase === "setup") {
    if (g.setup.step === "dorm") order.push(g.turn);
    const m = next(g, () => true);
    E.apply(g, m.seat, m.action);
  }
  assert.deepEqual(order.slice(4), order.slice(0, 4).reverse());
  assert.equal(g.turn, g.first);
  assert.equal(g.phase, "roll");
  assert.ok(g.players.some((p) => E.total(p.hand) > 0));
  check(g);
});

test("distance rule and connection rule", () => {
  const g = main(started()), s = g.turn, node = E.spots.landmark(g, s)[0];
  give(g, s, RICH);
  assert.throws(() => act(g, s, "dorm", { node: E.geoOf(g).nodes[node].near[0] }), /gap of two/);
  const far = E.geoOf(g).edges.findIndex((_, e) => g.walks[e] === undefined && !E.canWalk(g, e, s));
  assert.throws(() => act(g, s, "walk", { edge: far }), /connect/);
  assert.throws(() => act(g, (s + 1) % 4, "walk", { edge: E.spots.walk(g, (s + 1) % 4)[0] }), /not your turn/);
});

test("costs are paid to the bank and unaffordable builds are refused", () => {
  const g = main(started()), s = g.turn;
  assert.throws(() => act(g, s, "buy"), /don't have the cards/);
  give(g, s, E.COST.landmark);
  act(g, s, "landmark", { node: E.spots.landmark(g, s)[0] });
  assert.equal(E.total(g.players[s].hand), 0);
  assert.equal(E.openPoints(g, s), 3);
  check(g);
});

test("a 7 makes big hands discard half, then moves the Trojan and steals one card", () => {
  const g = started(4, { clap: false }), s = g.turn, o = (s + 1) % 4;
  give(g, o, hand({ coffee: 5, books: 4 }));
  for (let i = 0; g.phase === "roll"; i++) { // wind the dice until a 7 comes up
    const rng = g.rng, copy = structuredClone(g);
    E.apply(copy, s, { type: "roll" });
    if (copy.dice[0] + copy.dice[1] === 7) { E.apply(g, s, { type: "roll" }); break; }
    g.rng = rng + 1 + i;
  }
  assert.equal(g.phase, "discard");
  assert.deepEqual(g.discard, { [o]: 4 });
  assert.throws(() => act(g, o, "discard", { cards: { coffee: 3 } }), /exactly 4/);
  assert.throws(() => act(g, o, "discard", { cards: { spirit: 4 } }), /don't have/);
  assert.throws(() => act(g, o, "discard", { cards: { coffee: 5, books: -1 } }), /valid/);
  act(g, o, "discard", { cards: { coffee: 4 } });
  assert.equal(g.phase, "robber");
  assert.throws(() => act(g, s, "robber", { hex: g.robber }), /somewhere new/);
  const geo = E.geoOf(g), hex = g.hexes.findIndex((_, h) => h !== g.robber && geo.hexes[h].nodes.some((n) => g.buildings[n]?.s === o));
  act(g, s, "robber", { hex });
  assert.equal(g.phase, "main");
  assert.equal(E.total(g.players[s].hand), 1);
  assert.equal(E.total(g.players[o].hand), 4);
  check(g);
});

test("Friendly Trojan protects anyone still on 2 points", () => {
  const g = started(4, { friendly: true }), s = g.turn, geo = E.geoOf(g);
  g.phase = "robber";
  const hex = g.hexes.findIndex((_, h) => h !== g.robber && geo.hexes[h].nodes.some((n) => g.buildings[n] && g.buildings[n].s !== s));
  assert.throws(() => act(g, s, "robber", { hex }), /Friendly Trojan/);
});

test("8-Clap gives the roller one spirit, only when it is on", () => {
  for (const clap of [true, false]) {
    const g = started(4, { clap }), s = g.turn;
    g.robber = -1;
    for (const h of g.hexes) if (h.num === 8) h.num = 0; // leave only the bonus
    for (let i = 0; ; i++) {
      const copy = structuredClone(g);
      copy.rng = i;
      E.apply(copy, s, { type: "roll" });
      if (copy.dice[0] + copy.dice[1] !== 8) continue;
      assert.equal(E.total(copy.players[s].hand), clap ? 1 : 0);
      break;
    }
  }
});

test("bank runs short: two claimants get nothing, one claimant gets what is left", () => {
  for (const two of [true, false]) {
    const g = started(4, { clap: false }), s = g.turn, geo = E.geoOf(g), o = (s + 1) % 4;
    g.buildings = {}; g.walks = {}; g.robber = -1;
    for (const h of g.hexes) h.num = 0;
    g.hexes[0] = { place: "x", res: "coffee", num: 5 };
    g.buildings[geo.hexes[0].nodes[0]] = { s, l: 2 };
    if (two) g.buildings[geo.hexes[0].nodes[2]] = { s: o, l: 1 };
    give(g, (s + 2) % 4, { coffee: g.bank.coffee - 1 });
    for (let i = 0; ; i++) {
      const copy = structuredClone(g);
      copy.rng = i;
      E.apply(copy, s, { type: "roll" });
      if (copy.dice[0] + copy.dice[1] !== 5) continue;
      assert.equal(copy.players[s].hand.coffee, two ? 0 : 1);
      break;
    }
  }
});

test("BruinCards: not the turn you buy, one per turn, and each does its job", () => {
  const g = main(started()), s = g.turn, p = g.players[s], o = (s + 1) % 4;
  g.deck.push("fair");
  give(g, s, E.COST.card);
  act(g, s, "buy");
  assert.throws(() => act(g, s, "play", { card: "fair", take: { books: 2 } }), /next turn/);
  p.fresh.fair = 0;
  assert.throws(() => act(g, s, "play", { card: "fair", take: { books: 3 } }), /exactly 2/);
  act(g, s, "play", { card: "fair", take: { books: 1, coffee: 1 } });
  assert.equal(p.hand.books, 1);
  p.cards.pass = 1;
  assert.throws(() => act(g, s, "play", { card: "pass", res: "books" }), /one BruinCard/i);
  g.played = false;
  give(g, o, { swipes: 3 });
  act(g, s, "play", { card: "pass", res: "swipes" });
  assert.equal(p.hand.swipes, 3);
  assert.equal(g.players[o].hand.swipes, 0);
  g.played = false;
  p.cards.bus = 1;
  const before = E.total(p.hand);
  act(g, s, "play", { card: "bus" });
  act(g, s, "walk", { edge: E.spots.walk(g, s)[0] });
  act(g, s, "walk", { edge: E.spots.walk(g, s)[0] });
  assert.equal(E.total(p.hand), before, "bus walks are free");
  assert.equal(g.freeWalks, 0);
  check(g);
});

test("The Den: first to three Joe Bruins, lost only to a bigger count", () => {
  const g = main(started()), [a, b] = [g.turn, (g.turn + 1) % 4];
  const joe = (s) => {
    g.turn = s; g.played = false; g.phase = "main"; g.players[s].cards.joe++;
    act(g, s, "play", { card: "joe" });
    act(g, s, "robber", { hex: g.hexes.findIndex((_, h) => h !== g.robber && !E.victimsAt(g, h, s).length) });
  };
  joe(a); joe(a); assert.equal(g.den, -1);
  joe(a); assert.equal(g.den, a);
  joe(b); joe(b); joe(b); assert.equal(g.den, a, "a tie keeps the holder");
  joe(b); assert.equal(g.den, b);
});

test("longest walk: loops, cuts by other buildings, and ties", () => {
  const g = started(4), geo = E.geoOf(g);
  g.walks = {}; g.buildings = {};
  const ring = geo.hexes[9].edges;
  ring.forEach((e) => (g.walks[e] = 0));
  assert.equal(E.longestWalk(g, 0), 6, "a full ring counts all six");
  g.buildings[geo.hexes[9].nodes[0]] = { s: 1, l: 1 };
  assert.equal(E.longestWalk(g, 0), 6, "cut at one corner, a ring is a six-long line");
  g.buildings[geo.hexes[9].nodes[3]] = { s: 1, l: 1 };
  assert.equal(E.longestWalk(g, 0), 3, "cut twice, the best half remains");
});

test("trading: both sides need the cards, only yes can be dealt, off-turn offers go to the turn player", () => {
  const g = main(started()), s = g.turn, o = (s + 1) % 4, q = (s + 2) % 4;
  give(g, s, { coffee: 1 }); give(g, o, { books: 1 });
  assert.throws(() => act(g, s, "offer", { give: { coffee: 2 }, want: { books: 1 } }), /don't have/);
  assert.throws(() => act(g, s, "offer", { give: { coffee: 1 }, want: {} }), /Both sides/);
  act(g, s, "offer", { give: { coffee: 1 }, want: { books: 1 } });
  const { id } = g.offers[0];
  assert.deepEqual(g.offers[0].to, { [o]: "wait", [q]: "no", [(s + 3) % 4]: "no" }, "whoever lacks the cards has said no already");
  assert.throws(() => act(g, q, "answer", { id, yes: true }), /don't have/);
  assert.throws(() => act(g, s, "deal", { id, with: o }), /haven't said yes/);
  act(g, o, "answer", { id, yes: true });
  act(g, s, "deal", { id, with: o });
  assert.equal(g.players[s].hand.books, 1);
  assert.equal(g.players[o].hand.coffee, 1);
  act(g, o, "offer", { give: { coffee: 1 }, want: { books: 1 } });
  assert.deepEqual(Object.keys(g.offers[0].to), [String(s)]);
  act(g, s, "answer", { id: g.offers[0].id, yes: true });
  assert.equal(g.players[o].hand.books, 1);
  check(g);
});

test("bus stops change the bank rate", () => {
  const g = main(started()), s = g.turn, geo = E.geoOf(g);
  g.buildings = {};
  assert.equal(E.rate(g, s, "books"), 4);
  const at = (kind) => geo.edges[geo.portEdges[g.stops.indexOf(kind)]].a;
  g.buildings[at("any")] = { s, l: 1 };
  assert.equal(E.rate(g, s, "books"), 3);
  g.buildings[at("books")] = { s, l: 1 };
  assert.equal(E.rate(g, s, "books"), 2);
  give(g, s, { books: 2 });
  act(g, s, "bank", { give: "books", get: "research" });
  assert.deepEqual([g.players[s].hand.books, g.players[s].hand.research, E.total(g.players[s].hand)], [0, 1, 1]);
});

test("passing period: only raised hands that can build, in seat order, no trading, then the next turn", () => {
  assert.throws(() => act(main(started(6)), 1, "raise", { on: true }), /turned off/);
  const g = main(started(6, { passing: true })), s = g.turn, a = (s + 1) % 6, b = (s + 2) % 6, c = (s + 3) % 6;
  give(g, b, E.COST.card); give(g, c, E.COST.card);
  act(g, a, "raise", { on: true }); act(g, b, "raise", { on: true });
  act(g, s, "end");
  assert.equal(g.phase, "passing");
  assert.equal(g.passing.seat, b, "a can't afford anything, so is skipped");
  assert.throws(() => act(g, c, "buy"), /someone else/);
  assert.throws(() => act(g, b, "offer", { give: { books: 1 }, want: { coffee: 1 } }), /right now/);
  act(g, b, "buy");
  act(g, b, "end");
  assert.equal(g.phase, "roll");
  assert.equal(g.turn, a);
  assert.throws(() => act(main(started(4, { passing: true })), 1, "raise", { on: true }), /5 or more/);
});

test("winning: only on your own turn, counting hidden honors", () => {
  const g = main(started(4)), s = g.turn;
  g.players[s].honors = ["natty", "nobel", "spring", "pyramid", "bear"];
  g.opts.points = 8;
  give(g, s, RICH);
  act(g, s, "walk", { edge: E.spots.walk(g, s)[0] });
  assert.equal(g.phase, "main");
  act(g, s, "landmark", { node: E.spots.landmark(g, s)[0] });
  assert.equal(g.phase, "over");
  assert.equal(g.winner, s);
  assert.throws(() => act(g, s, "end"), /over/);
});

test("a player's view hides other hands, the deck, the dice seed and stolen cards", () => {
  const g = main(started()), s = g.turn, o = (s + 1) % 4;
  give(g, o, { books: 2 });
  g.players[o].honors.push("nobel");
  g.events.push({ id: 999, t: "steal", seat: s, from: o, secret: { seats: [s, o], res: "books" } });
  const mine = E.view(g, s), third = E.view(g, (s + 2) % 4), none = E.view(g, -1);
  for (const v of [mine, third, none]) {
    assert.equal(v.rng, undefined);
    assert.equal(v.deck, undefined);
    assert.equal(v.players[o].hand, undefined);
    assert.equal(v.players[o].honors, undefined);
    assert.equal(v.players[o].handN, 2);
    assert.ok(!JSON.stringify(v).includes("secret"));
  }
  assert.equal(mine.events.at(-1).res, "books");
  assert.equal(third.events.at(-1).res, undefined);
  assert.equal(third.players[o].points, 2);
});

test("junk actions are refused and change nothing", () => {
  const g = main(started()), s = g.turn;
  give(g, s, RICH);
  const before = JSON.stringify(g);
  for (const a of [null, {}, { type: "constructor" }, { type: "__proto__" }, { type: "walk", edge: "x" }, { type: "walk" }, { type: "dorm", node: -1 },
    { type: "landmark", node: {} }, { type: "bank", give: "gold", get: "books" }, { type: "bank", give: "books", get: "books" },
    { type: "play", card: "joe" }, { type: "play", card: "toString" }, { type: "offer", give: { books: 1.5 }, want: { coffee: 1 } },
    { type: "deal", id: 1, with: 2 }, { type: "discard", cards: {} }, { type: "robber", hex: 1 }, { type: "steal", from: 1 }]) {
    assert.throws(() => E.apply(g, s, a), undefined, JSON.stringify(a));
  }
  assert.throws(() => E.apply(g, 9, { type: "end" }));
  assert.equal(JSON.stringify(g), before);
});

test("bots finish games at every table size", () => {
  playOut({ n: 2, seed: 11, opts: { rivalry: true } });
  playOut({ n: 8, seed: 12, opts: { rivalry: true, size: "XL" }, skill: "medium" });
  for (let n = 2; n <= 8; n++) playOut({ n, seed: n, opts: {} });
});

test("trading: nobody can ask for what nobody has, and offers keep up with the cards", () => {
  const g = main(started()), s = g.turn, o = (s + 1) % 4;
  give(g, s, { coffee: 2, spirit: 2, swipes: 1, books: 1 }); give(g, o, { research: 1 });
  assert.throws(() => act(g, s, "offer", { give: { coffee: 1 }, want: { books: 1 } }), /No other player/);
  assert.throws(() => act(g, s, "offer", { give: { coffee: 1 }, want: { research: 2 } }), /No other player/);
  assert.throws(() => act(g, o, "offer", { give: { research: 1 }, want: { coffee: 3 } }), /doesn't have that/);
  assert.equal(g.offers.length, 0);
  assert.deepEqual(E.view(g, s).held, { coffee: false, spirit: false, swipes: false, books: false, research: true });
  assert.equal(E.view(g, o).held, undefined, "only the player whose turn it is gets told");
  act(g, s, "offer", { give: { coffee: 1 }, want: { research: 1 } });
  act(g, o, "answer", { id: g.offers[0].id, yes: true });
  give(g, o, { research: -1 });
  act(g, s, "walk", { edge: E.spots.walk(g, s)[0] });
  assert.equal(g.offers[0].to[o], "no", "a yes without the cards is taken back");
  act(g, s, "walk", { edge: E.spots.walk(g, s)[0] });
  assert.equal(g.offers.length, 0, "the offer goes when its coffee is spent");
});

test("map size: the host can go larger than the player count needs, never smaller", () => {
  assert.equal(fresh(2).size, "S");
  assert.equal(fresh(2, { size: "XL" }).hexes.length, 61);
  assert.equal(fresh(8, { size: "S" }).size, "L");
  for (const map of ["campus", "shuffle"]) {
    const g = fresh(8, { size: "XL", map }), geo = E.geoOf(g);
    assert.ok(g.hexes.every((h) => (h.res === "construction") === !h.num));
    g.hexes.forEach((h, i) => { if ([6, 8].includes(h.num)) assert.ok(geo.hexes[i].near.every((j) => ![6, 8].includes(g.hexes[j].num))); });
    assert.equal(geo.portEdges.length, g.stops.length);
  }
});

const mine = (g, s) => Object.keys(g.buildings).map(Number).filter((n) => g.buildings[n].s === s);
const week = (n = 4, opts = {}, seed = 7) => main(started(n, { rivalry: true, points: 18, ...opts }, seed));
const post = (g, s, node, more = {}) => { g.guards[node] = { s, rank: 1, on: true, since: -1, up: -1, ...more }; };
const fixed = (g, d, event) => { g.phase = "roll"; g.fixed = d; for (let k = 0; k < 500; k++) { const t = structuredClone(g); act(t, t.turn, "roll"); if (t.event === event) { for (const x in g) delete g[x]; Object.assign(g, t); return g; } g.rng = (g.rng + 1) >>> 0; } throw new Error("no such roll"); };
const raid = (g) => { g.rivalry.step = W.STEPS - 1; return fixed(g, [1, 6], "rivals"); }; // a 7, so nothing else is paid
const corner = (g, s) => E.spots.guard(g, s)[0];

test("Rivalry Week: everyone starts with a dorm and a landmark, and plays without BruinCards", () => {
  const g = week();
  for (let s = 0; s < 4; s++) { assert.deepEqual([E.count(g, s).dorm, E.count(g, s).landmark], [1, 1]); assert.equal(E.openPoints(g, s), 3); }
  give(g, g.turn, { research: 3, swipes: 3, books: 3 });
  assert.throws(() => act(g, g.turn, "buy"), /without BruinCards/);
  for (const [k, deck] of Object.entries(g.decks)) assert.equal(deck.length, 18, k);
});

test("Rivalry Week: landmarks earn a good on three kinds of hex, and two of the same on the others", () => {
  for (const res of E.RES) {
    const g = week(4, { clap: false }), s = g.turn, big = mine(g, s).find((n) => g.buildings[n].l === 2), h = E.geoOf(g).nodes[big].hexes[0];
    for (const x of g.hexes) x.num = x.num && 3;
    Object.assign(g.hexes[h], { res, num: 9 }); g.robber = g.hexes.findIndex((x, i) => i !== h);
    fixed(g, [3, 6], "rivals");
    const good = W.GOOD_OF[res];
    assert.equal(g.players[s].hand[res], good ? 1 : 2);
    if (good) assert.equal(g.players[s].hand[good], 1);
    assert.equal(E.total(g.players[s].hand), 2);
  }
});

test("Rivalry Week: goods trade like any card, 4:1 at the bank and 2:1 with Arts at level 3", () => {
  const g = week(), s = g.turn, o = (s + 1) % 4;
  for (const n of mine(g, s)) for (const e in g.stops) if (E.geoOf(g).nodes[n].port === Number(e)) g.stops[e] = "coffee";
  give(g, s, { grants: 6 }); give(g, o, { books: 1 });
  act(g, s, "bank", { give: "grants", get: "coffee" });
  assert.equal(g.players[s].hand.grants, 2);
  g.players[s].programs.arts = 3;
  act(g, s, "bank", { give: "grants", get: "tickets" });
  assert.deepEqual([g.players[s].hand.grants, g.players[s].hand.tickets], [0, 1]);
  act(g, s, "offer", { give: { tickets: 1 }, want: { books: 1 } });
  act(g, o, "answer", { id: g.offers[0].id, yes: true }); act(g, s, "deal", { id: g.offers[0].id, with: o });
  assert.equal(g.players[o].hand.tickets, 1);
  const base = main(started()); give(base, base.turn, { coffee: 4 });
  assert.throws(() => act(base, base.turn, "bank", { give: "coffee", get: "grants" }), /different cards/);
});

test("Rivalry Week: a level costs one more good each time, needs a landmark, and level 4 raises a flagship", () => {
  const g = week(), s = g.turn, o = (s + 1) % 4, p = g.players[s], grow = (name) => act(g, s, "program", { name });
  assert.throws(() => grow("arts"), /don't have the cards/);
  assert.throws(() => grow("toString"), /three programs/);
  give(g, s, { tickets: 10 });
  const before = E.points(g, s);
  for (const cost of [1, 2, 3]) { const had = p.hand.tickets; grow("arts"); assert.equal(had - p.hand.tickets, cost); }
  assert.equal(E.points(g, s), before, "the first three levels are worth no points");
  grow("arts");
  assert.deepEqual([g.flags.arts.s, p.hand.tickets, E.points(g, s)], [s, 0, before + 2]);
  give(g, s, { grants: 10 }); grow("academics"); grow("academics"); grow("academics");
  assert.throws(() => grow("academics"), /isn't a flagship/, "one flagship to a landmark");
  // Someone else reaches level 5 first and takes it. Then it can't be taken back.
  g.players[o].programs.arts = 4; give(g, o, { tickets: 5 }); g.turn = o;
  act(g, o, "program", { name: "arts" });
  assert.equal(g.flags.arts.s, o);
  assert.equal(E.points(g, s), before);
  g.turn = s; give(g, s, { tickets: 5 }); grow("arts");
  assert.equal(g.flags.arts.s, o);
  for (const n of mine(g, s)) g.buildings[n].l = 1;
  assert.throws(() => grow("athletics"), /need a landmark/);
});

test("Rivalry Week: guards go on corners your walks reach, two of each rank, and block others", () => {
  const g = week(), s = g.turn, o = (s + 1) % 4, node = corner(g, s);
  assert.throws(() => act(g, s, "guard", { node }), /don't have the cards/);
  give(g, s, { swipes: 6, research: 6, books: 3 });
  act(g, s, "guard", { node });
  assert.deepEqual([g.guards[node].rank, g.guards[node].on, W.dutyOf(g, s)], [1, false, 0]);
  assert.equal(E.canDorm(g, node), false, "nobody builds on a guard");
  const next = E.geoOf(g).nodes[node].edges.find((e) => g.walks[e] === undefined);
  g.walks[next] = o; // even someone who gets there
  for (const e of E.geoOf(g).nodes[node].edges) if (g.walks[e] === undefined) assert.equal(E.canWalk(g, e, o), false);
  delete g.walks[next];
  act(g, s, "guard", { node: E.spots.guard(g, s).at(-1) });
  assert.equal(E.spots.guard(g, s).length, 0, "two of a rank at most");
  act(g, s, "promote", { node });
  assert.throws(() => act(g, s, "promote", { node }), /already promoted/, "once a turn");
  g.turns++;
  assert.throws(() => act(g, s, "promote", { node }), /Captains need Academics/);
  g.players[s].programs.academics = 3;
  act(g, s, "promote", { node }); act(g, s, "duty", { node });
  assert.equal(W.dutyOf(g, s), 3);
  assert.throws(() => act(main(started()), 0, "guard", { node: 1 }), /Rivalry Week/);
});

test("Rivalry Week: a guard acts from the turn after going on duty, walks its own walks and pushes away lower ranks", () => {
  const g = week(), s = g.turn, o = (s + 1) % 4, geo = E.geoOf(g), a = corner(g, s);
  // a straight stretch of walks: a, b, c
  const step = (n, not) => geo.nodes[n].edges.map((e) => ({ e, m: geo.edges[e].a === n ? geo.edges[e].b : geo.edges[e].a })).find((x) => x.m !== not && !g.buildings[x.m] && (g.walks[x.e] === undefined || g.walks[x.e] === s));
  const b = step(a), c = step(b.m, a);
  g.walks[b.e] = s; g.walks[c.e] = s;
  post(g, s, a, { on: false }); give(g, s, { books: 2 });
  act(g, s, "duty", { node: a });
  assert.throws(() => act(g, s, "send", { node: a, to: c.m }), /earlier turn/);
  g.turns++;
  post(g, o, c.m, { rank: 1 });
  assert.throws(() => act(g, s, "send", { node: a, to: c.m }), /lower ranks/);
  g.guards[a].rank = 2;
  act(g, s, "send", { node: a, to: c.m });
  assert.deepEqual([g.guards[c.m].s, g.guards[c.m].on, g.guards[a]], [s, false, undefined]);
  if (g.phase === "ask") { assert.equal(g.asks[0].kind, "retreat"); act(g, o, "pick", { at: W.options(g, g.asks[0])[0] }); }
  assert.equal(g.phase, "main");
  assert.throws(() => act(g, s, "send", { node: c.m, to: a }), /on duty/, "one move, then off duty");
});

test("Rivalry Week: the Trojan stays put until the first game day, and then a guard beside him can chase him off", () => {
  const g = week(), s = g.turn, node = corner(g, s);
  g.robber = E.geoOf(g).nodes[node].hexes[0]; post(g, s, node);
  assert.throws(() => act(g, s, "chase", { node }), /first game day/);
  g.players[s].perks = ["joe"];
  assert.throws(() => act(g, s, "perk", { card: "joe" }), /first game day/);
  fixed(g, [3, 4], "arts");
  assert.equal(g.phase, "main", "a 7 only makes big hands give up half");
  g.rivalry.raids = 1;
  act(g, s, "chase", { node });
  assert.equal(g.phase, "robber");
  assert.equal(g.guards[node].on, false);
  const g2 = week(); g2.rivalry.raids = 1;
  assert.equal(fixed(g2, [3, 4], "arts").phase, "robber");
});

test("Rivalry Week: enough guards on duty and the strongest gets the pin, a tie draws cards", () => {
  const g = week(), s = g.turn, o = (s + 1) % 4;
  post(g, s, corner(g, s), { rank: 3 }); post(g, o, corner(g, o), { rank: 1 });
  assert.equal(W.rivals(g), 4);
  raid(g);
  const day = g.events.findLast((e) => e.t === "gameday");
  assert.deepEqual([day.held, day.guards, day.need, day.top, day.hit], [true, 4, 4, [s], []]);
  assert.deepEqual([g.players[s].pins, g.rivalry.step, g.rivalry.raids, W.allGuards(g)], [1, 0, 1, 0]);
  const t = week(), a = t.turn, b = (a + 1) % 4;
  post(t, a, corner(t, a), { rank: 2 }); post(t, b, corner(t, b), { rank: 2 });
  raid(t);
  assert.equal(t.phase, "ask");
  assert.deepEqual(t.asks.map((x) => [x.seat, x.kind]), [[a, "draw"]], "whoever rolled picks first");
  act(t, a, "pick", { at: "athletics" });
  assert.deepEqual(t.asks.map((x) => [x.seat, x.kind]), [[b, "draw"]]);
  act(t, b, "pick", { at: "arts" });
  assert.deepEqual([t.players[a].pins, t.players[b].pins], [0, 0]);
  assert.ok([a, b].every((i) => t.players[i].perks.length + t.players[i].prizes.length === 1));
  assert.notEqual(t.phase, "ask");
});

test("Rivalry Week: too few guards and whoever did least loses a landmark, unless it is a flagship", () => {
  const g = week(), [a, b, c, d] = [0, 1, 2, 3].map((k) => (g.turn + k) % 4);
  post(g, a, corner(g, a)); // a helped
  const [big] = mine(g, b).filter((n) => g.buildings[n].l === 2), [small] = mine(g, b).filter((n) => g.buildings[n].l === 1);
  g.players[b].programs.arts = 4; g.flags.arts = { s: b, node: big }; // b can't lose anything
  g.buildings[mine(g, c).find((n) => g.buildings[n].l === 1)].l = 2; // c has a choice
  g.buildings[mine(g, d).find((n) => g.buildings[n].l === 2)].locker = true;
  raid(g);
  const day = g.events.findLast((e) => e.t === "gameday");
  assert.deepEqual([day.held, day.need, new Set(day.hit)], [false, 5, new Set([c, d])]);
  assert.equal(E.count(g, d).landmark, 0);
  assert.ok(!Object.values(g.buildings).some((x) => x.locker), "its lockers are gone too");
  assert.deepEqual(g.asks.map((x) => x.kind), ["lose"]);
  assert.throws(() => act(g, c, "pick", { at: big }), /one of the choices/);
  act(g, c, "pick", { at: W.options(g, g.asks[0])[0] });
  assert.deepEqual([a, b, c].map((i) => E.count(g, i).landmark), [1, 1, 1]);
  assert.equal(g.buildings[small].l, 1);
});

test("Rivalry Week: the third die deals perk cards to whoever's program is high enough, four to a hand", () => {
  const g = week(4, { clap: false }), s = g.turn, o = (s + 1) % 4, q = (s + 2) % 4;
  g.players[s].programs.arts = 1; g.players[o].programs.arts = 2; g.players[q].programs.arts = 2;
  g.decks.arts = Array(18).fill("rush"); g.players[q].perks = ["bus", "bus", "bus", "bus"];
  fixed(g, [3, 4], "arts"); // red 3 needs level 2
  assert.deepEqual([g.players[s].perks.length, g.players[o].perks.length, g.players[q].perks.length], [0, 1, 5]);
  assert.deepEqual(g.asks.map((x) => [x.seat, x.kind]), [[q, "toss"]]);
  act(g, q, "pick", { at: "rush" });
  assert.equal(g.players[q].perks.length, 4);
  g.players[s].perks = Array(5).fill("rush");
  assert.throws(() => act(g, s, "end"), /4 perk cards/);
  act(g, s, "toss", { card: "rush" });
  act(g, s, "end");
  const v = week(); v.players[v.turn].programs.academics = 1; v.decks.academics = ["nobel"];
  const had = E.points(v, v.turn); fixed(v, [1, 6], "academics");
  assert.equal(E.points(v, v.turn), had + 1, "a prize counts at once");
});

test("Rivalry Week: Athletics level 3 gives a card on any roll that brings you nothing, but not on a 7", () => {
  const g = week(4, { clap: false }), s = g.turn;
  for (const h of g.hexes) h.num = h.num && 3;
  const o = (s + 1) % 4;
  g.players[s].programs.athletics = 3; g.players[o].programs.athletics = 3;
  fixed(g, [4, 5], "rivals");
  assert.deepEqual(g.asks.map((x) => [x.seat, x.kind]), [[s, "study"], [o, "study"]]);
  act(g, o, "pick", { at: "books" }); act(g, s, "pick", { at: "coffee" });
  assert.deepEqual([g.players[s].hand.coffee, g.players[o].hand.books, g.phase], [1, 1, "main"]);
  fixed(g, [3, 4], "rivals");
  assert.equal(g.asks.length, 0);
});

test("Rivalry Week: lockers hold two more cards each", () => {
  const g = week(), s = g.turn, node = E.spots.locker(g, s)[0];
  give(g, s, { coffee: 4 });
  act(g, s, "locker", { node });
  assert.equal(E.handLimit(g, s), 9);
  assert.throws(() => act(g, s, "locker", { node }), /has none/);
});

test("Rivalry Week: what each perk card does", () => {
  const play = (setup, card, at) => { const g = week(), s = g.turn, o = (s + 1) % 4; g.rivalry.raids = 1; g.players[s].perks = [card]; const now = setup?.(g, s, o); act(g, s, "perk", { card, at: typeof at === "function" ? at(g, s, o) : at }); assert.deepEqual(g.players[s].perks.filter((c) => c === card), []); return [g, s, o, now]; };
  const p = (g, s) => g.players[s].hand;
  { const [g, s] = play((g, s) => { g.players[s].programs.arts = 1; give(g, s, { tickets: 1 }); }, "credit"); act(g, s, "program", { name: "arts" }); assert.equal(p(g, s).tickets, 0); assert.equal(W.programCost(g, s, "arts"), 3); }
  { const [g, s] = play(null, "lockers", (g, s) => E.spots.locker(g, s)[0]); assert.equal(E.handLimit(g, s), 9); }
  { const [g, s, , n] = play((g, s) => { for (const h of g.hexes) if (h.num) h.res = "coffee"; const [x, y] = E.geoOf(g).nodes[mine(g, s)[0]].hexes; g.hexes[x].res = "books"; g.hexes[x].num ||= 4; }, "haul"); assert.ok([2, 4].includes(p(g, s).books)); }
  { const [g, s] = play((g, s) => give(g, s, { research: 2, books: 1 }), "donor", (g, s) => E.spots.landmark(g, s)[0]); assert.equal(E.count(g, s).landmark, 2); assert.equal(E.total(p(g, s)), 0); }
  { const at = (g) => { const c = W.perkFrom(g, g.turn, "rooms"); return [c[0], c.find((x) => g.hexes[x].num !== g.hexes[c[0]].num)]; }; const [g, , , was] = play((g) => g.hexes.map((h) => h.num), "rooms", at); assert.equal(g.hexes.filter((h, i) => h.num !== was[i]).length, 2); assert.deepEqual(g.hexes.map((h) => h.num).sort(), [...was].sort()); }
  { const g = week(), s = g.turn; g.phase = "roll"; g.players[s].perks = ["key"]; act(g, s, "perk", { card: "key", at: [2, 3] }); assert.equal(g.phase, "roll"); act(g, s, "roll"); assert.deepEqual(g.dice, [2, 3]); }
  { const [g, s] = play(null, "bus"); assert.equal(g.freeWalks, 2); act(g, s, "skip"); assert.equal(g.freeWalks, 0); }
  { const [g, s] = play((g, s) => post(g, s, corner(g, s)), "mentor"); const n = Number(Object.keys(g.guards)[0]); act(g, s, "promote", { node: n }); assert.deepEqual([g.guards[n].rank, g.freeUps], [2, 0]); }
  { const [g, s, o] = play((g, s, o) => { for (const q of g.players) if (q !== g.players[s]) { q.hand.coffee = 1; g.bank.coffee--; } }, "joe"); const h = g.hexes.findIndex((_, i) => i !== g.robber && E.victimsAt(g, i, s).length > 0), v = E.victimsAt(g, h, s).length; act(g, s, "robber", { hex: h }); assert.deepEqual([p(g, s).coffee, g.phase], [v, "main"]); }
  { const [g, s, o] = play((g, s, o) => post(g, o, corner(g, o), { rank: 2 }), "transfer", (g, s, o) => o); assert.equal(g.asks[0].kind, "post"); act(g, s, "pick", { at: W.options(g, g.asks[0])[0] }); assert.deepEqual(Object.values(g.guards).map((q) => [q.s, q.rank, q.on]), [[s, 2, true]]); }
  { const [g, s, , e] = play(null, "detour", (g, s) => W.openWalks(g).find((e) => g.walks[e] === s)); assert.equal(g.freeWalks, 1); assert.equal(E.count(g, s).walk, 1); }
  { const [g, s, o] = play((g, s, o) => post(g, o, corner(g, s)), "drill", (g) => Number(Object.keys(g.guards)[0])); assert.equal(Object.keys(g.guards).length, 0, "nowhere to go, so it leaves"); }
  { const [g, s, o] = play((g, s, o) => give(g, o, { coffee: 5 }), "quiz"); assert.deepEqual([g.phase, g.discard], ["discard", { [o]: 2 }]); act(g, o, "discard", { cards: { coffee: 2 } }); assert.equal(g.phase, "main"); }
  { const [g, s, o] = play((g, s, o) => { g.players[o].perks = ["bus", "truck"]; }, "scout", (g, s, o) => o); assert.deepEqual(E.view(g, s).asks[0].perks, ["bus", "truck"]); assert.equal(E.view(g, o).asks[0].perks, undefined); act(g, s, "pick", { at: "truck" }); assert.deepEqual([g.players[s].perks, g.players[o].perks], [["truck"], ["bus"]]); }
  { const [g, s] = play((g, s) => { for (const n of E.spots.guard(g, s).slice(0, 2)) post(g, s, n, { on: false }); }, "bonfire"); assert.ok(W.dutyOf(g, s) >= 1); assert.equal(E.spots.duty(g, s).length, 0); }
  { const [g, s, o] = play((g, s, o) => { g.players[o].pins = 1; give(g, o, { coffee: 2, grants: 1 }); }, "homecoming"); act(g, o, "pick", { cards: { coffee: 1, grants: 1 } }); assert.deepEqual([p(g, s).coffee, p(g, s).grants, p(g, o).coffee], [1, 1, 1]); }
  { const [g, s, o] = play((g, s, o) => { give(g, s, { coffee: 1 }); give(g, o, { grants: 1, tickets: 1 }); }, "meet"); act(g, s, "meet", { to: o, res: "coffee" }); act(g, o, "pick", { at: "tickets" }); assert.deepEqual([p(g, s).tickets, p(g, o).coffee], [1, 1]); }
  { const [g, s, o] = play((g, s, o) => { g.players[o].pins = 1; give(g, o, { coffee: 3 }); }, "backstage", (g, s, o) => o); assert.equal(E.view(g, s).asks[0].hand.coffee, 3); assert.equal(E.view(g, o).asks[0].hand, undefined); act(g, s, "pick", { cards: { coffee: 2 } }); assert.equal(p(g, s).coffee, 2); }
  { const [g, s] = play(null, "truck", (g, s) => W.perkFrom(g, s, "truck")[0]); assert.equal(E.points(g, s), 4); assert.equal(E.rate(g, s, g.hexes[g.truck.hex].res), 2); }
  { const [g, s] = play((g, s) => give(g, s, { grants: 2 }), "rush", "grants"); assert.equal(E.rate(g, s, "grants"), 2); act(g, s, "end"); assert.notEqual(E.rate(g, s, "grants"), 2); }
  { const [g, s, o] = play((g, s, o) => { give(g, o, { books: 3 }); give(g, (s + 2) % 4, { books: 1 }); }, "flyers", "books"); assert.deepEqual([p(g, s).books, p(g, o).books], [3, 1]); }
  { const [g, s, o] = play((g, s, o) => give(g, o, { grants: 3 }), "soldout", "grants"); assert.deepEqual([p(g, s).grants, p(g, o).grants], [1, 2]); }
  const g = week(), s = g.turn;
  assert.throws(() => act(g, s, "perk", { card: "bus" }), /don't have/);
  g.players[s].perks = ["truck"];
  assert.throws(() => act(g, s, "perk", { card: "truck", at: g.robber }), /can't be played there/);
  assert.throws(() => act(g, (s + 1) % 4, "perk", { card: "truck", at: 0 }), /not your turn/);
});

test("Rivalry Week matches the Cities & Knights rulebook where it once didn't", () => {
  assert.deepEqual(W.GOOD_OF, { spirit: "pennants", research: "grants", swipes: "tickets" });
  // Lumber feeds the side with the Alchemist and the Aqueduct, ore the side with the Bishop and the Fortress, wool the side with the Merchant.
  const feeds = (res) => W.PROGRAMS.find((k) => W.PAYS[k] === W.GOOD_OF[res]);
  for (const [res, card] of [["spirit", "key"], ["research", "joe"], ["swipes", "truck"]]) assert.ok(W.PERKS[feeds(res)][card], res);
  assert.deepEqual([feeds("spirit"), feeds("research")], ["athletics", "academics"]);
  // Seven steps and one rival for every landmark, however many play. No 8-Clap unless it is asked for.
  for (let n = 2; n <= 8; n++) {
    const g = week(n); assert.equal(W.rivals(g), n); assert.equal(g.opts.clap, false);
    g.rivalry.step = 5; fixed(g, [1, 6], "rivals"); assert.equal(g.rivalry.raids, 0);
    fixed(g, [1, 6], "rivals"); assert.equal(g.rivalry.raids, 1);
  }
  assert.equal(started(4).opts.clap, true);
  { // you pick the landmark a flagship goes on, when you grow it and when you take it from someone
    const g = week(), s = g.turn, o = (s + 1) % 4;
    for (const i of [s, o]) for (const n of mine(g, i)) g.buildings[n].l = 2;
    g.players[s].programs.arts = 3; give(g, s, { tickets: 4 });
    const at = mine(g, s), had = E.points(g, s);
    act(g, s, "program", { name: "arts" });
    assert.deepEqual([g.phase, g.asks[0].kind, g.flags.arts], ["ask", "flag", undefined]);
    assert.throws(() => act(g, s, "pick", { at: mine(g, o)[0] }), /one of the choices/);
    act(g, s, "pick", { at: at[1] });
    assert.deepEqual([g.flags.arts.node, g.phase, E.points(g, s)], [at[1], "main", had + 2]);
    g.players[o].programs.arts = 4; give(g, o, { tickets: 5 }); g.turn = o;
    act(g, o, "program", { name: "arts" }); act(g, o, "pick", { at: mine(g, o)[0] });
    assert.deepEqual([g.flags.arts, E.points(g, s)], [{ s: o, node: mine(g, o)[0] }, had]);
  }
  { // in someone else's passing period it comes back to the passing period
    const g = week(5, { passing: true, paired: false }), s = (g.turn + 1) % 5;
    for (const n of mine(g, s)) g.buildings[n].l = 2;
    g.players[s].programs.arts = 3; give(g, s, { tickets: 4 });
    act(g, s, "raise", { on: true }); act(g, g.turn, "end");
    act(g, s, "program", { name: "arts" }); act(g, s, "pick", { at: mine(g, s)[0] });
    assert.deepEqual([g.phase, g.passing.seat], ["passing", s]);
    act(g, s, "end"); assert.equal(g.phase, "roll");
  }
  { // Commercial Harbor: once with each player, a different card for each if you like, any time this turn
    const g = week(), s = g.turn, [a, b, c] = [1, 2, 3].map((k) => (s + k) % 4), meet = (to, res) => act(g, s, "meet", { to, res });
    g.players[s].perks = ["meet"]; give(g, s, { coffee: 1, books: 2 }); give(g, a, { grants: 1 }); give(g, b, { pennants: 1, tickets: 1 });
    assert.throws(() => meet(a, "coffee"), /can't swap/);
    act(g, s, "perk", { card: "meet" });
    meet(a, "coffee"); assert.deepEqual([g.players[s].hand.grants, g.players[a].hand.coffee], [1, 1]);
    assert.throws(() => meet(a, "books"), /can't swap/);
    assert.throws(() => meet(b, "grants"), /one of your resources/);
    meet(b, "books"); act(g, b, "pick", { at: "pennants" }); assert.equal(g.players[s].hand.pennants, 1);
    meet(c, "books"); assert.equal(g.players[s].hand.books, 1, "nothing to give, so the card comes back");
    assert.equal(g.meet.length, 0);
    g.players[s].perks = ["meet"]; act(g, s, "perk", { card: "meet" }); act(g, s, "end"); assert.equal(g.meet.length, 0);
  }
  { // two Merchant Fleets in one turn
    const g = week(), s = g.turn; g.players[s].perks = ["rush", "rush"]; give(g, s, { grants: 1, coffee: 1 });
    act(g, s, "perk", { card: "rush", at: "grants" }); act(g, s, "perk", { card: "rush", at: "coffee" });
    assert.deepEqual([E.rate(g, s, "grants"), E.rate(g, s, "coffee")], [2, 2]);
    // a bot with a second one never names the same card again
    const b = week(), i = b.turn; b.players[i].perks = ["rush", "rush"]; give(b, i, { swipes: 8 });
    for (let k = 0; k < 40 && b.turn === i && b.phase !== "over"; k++) { const m = next(b, () => true); E.apply(b, m.seat, m.action); }
    assert.equal(new Set(b.fleet).size, b.fleet.length);
  }
  { // a chased robber goes to a hex with a number, and the merchant may stand on any hex beside you
    const g = week(), s = g.turn, node = corner(g, s), gray = g.hexes.findIndex((h) => !h.num);
    g.rivalry.raids = 1; g.robber = E.geoOf(g).nodes[node].hexes.find((h) => h !== gray); post(g, s, node);
    act(g, s, "chase", { node });
    assert.equal(E.canRob(g, gray, s), false);
    assert.throws(() => act(g, s, "robber", { hex: gray }), /hex with a number/);
    act(g, s, "robber", { hex: g.hexes.findIndex((h, i) => h.num && i !== g.robber && !E.victimsAt(g, i, s).length) });
    assert.equal(E.canRob(g, gray, s), true, "on a 7 the gray hex is allowed");
    g.buildings[E.geoOf(g).hexes[gray].nodes[0]] = { s, l: 1 };
    assert.ok(W.perkFrom(g, s, "truck").includes(gray));
  }
  { // a spy may take nothing
    const g = week(), s = g.turn, o = (s + 1) % 4; g.players[s].perks = ["scout"]; g.players[o].perks = ["bus"];
    act(g, s, "perk", { card: "scout", at: o }); act(g, s, "pick", { skip: true });
    assert.deepEqual([g.players[s].perks, g.players[o].perks, g.phase], [[], ["bus"], "main"]);
  }
});

test("Rivalry Week with 5 or more: a paired turn for the third player down the list", () => {
  for (const n of [5, 6, 7, 8]) {
    const g = week(n), a = g.turn, b = (a + 3) % n, round = g.round;
    give(g, b, { coffee: 4, spirit: 1, books: 2 }); give(g, a, { research: 1, swipes: 1 });
    assert.throws(() => act(g, b, "raise", { on: true }), /turned off/);
    act(g, a, "end");
    assert.deepEqual([g.turn, g.phase, g.pair, g.round], [b, "main", a, round]);
    assert.throws(() => act(g, a, "end"), /not your turn/);
    assert.throws(() => act(g, b, "roll"), /right now/);
    for (const [i, give, want] of [[b, { coffee: 1 }, { research: 1 }], [a, { research: 1 }, { coffee: 1 }]]) assert.throws(() => act(g, i, "offer", { give, want }), /only trade with the bank/);
    act(g, b, "walk", { edge: E.spots.walk(g, b)[0] });
    g.players[b].hand.coffee += 1; g.bank.coffee -= 1;
    act(g, b, "bank", { give: "coffee", get: "research" });
    post(g, b, corner(g, b), { on: false }); const node = Number(Object.keys(g.guards)[0]);
    act(g, b, "duty", { node });
    assert.equal(E.spots.send(g, b).length, 0, "not in the turn it went on duty");
    act(g, b, "end");
    assert.deepEqual([g.turn, g.phase, g.pair], [(a + 1) % n, "roll", null]);
  }
  { // whoever holds enough points wins as soon as their part starts, but the first of the pair goes first
    const g = week(6, { points: 13 }), a = g.turn, b = (a + 3) % 6;
    g.players[b].pins = 12; act(g, a, "end");
    assert.deepEqual([g.phase, g.winner], ["over", b]);
  }
  assert.equal(E.paired(week(4)), false);
  assert.equal(E.paired(main(started(6))), false, "only in Rivalry Week");
  const off = week(5, { paired: false }), s = off.turn; act(off, s, "end"); assert.deepEqual([off.turn, off.phase], [(s + 1) % 5, "roll"]);
});

test("Rivalry Week follows the official answers on single cards", () => {
  { // a guard who was on duty when he changed sides may act at once
    const g = week(), s = g.turn, o = (s + 1) % 4; g.rivalry.raids = 1; g.players[s].perks = ["transfer"];
    post(g, o, corner(g, o)); act(g, s, "perk", { card: "transfer", at: o });
    const at = W.options(g, g.asks[0])[0]; act(g, s, "pick", { at });
    g.robber = E.geoOf(g).nodes[at].hexes[0];
    assert.ok(E.spots.chase(g, s).includes(at));
  }
  { // cards that might still pay off can be played with nothing in hand
    const g = week(), s = g.turn; g.players[s].hand = hand({}); g.players[s].perks = ["meet", "rush"];
    act(g, s, "perk", { card: "meet" }); act(g, s, "perk", { card: "rush", at: "tickets" });
    assert.equal(E.rate(g, s, "tickets"), 2);
    g.players[s].perks = ["bonfire"]; assert.throws(() => act(g, s, "perk", { card: "bonfire" }), /no guard off duty/, "but not one that is sure to do nothing");
  }
});

test("other players see how many perk cards you hold, not which", () => {
  const g = week(3), s = g.turn;
  g.players[s].programs.arts = 1; g.decks.arts = Array(18).fill("rush");
  fixed(g, [1, 6], "arts");
  const other = E.view(g, (s + 1) % 3), own = E.view(g, s), drew = (v) => v.events.findLast((e) => e.t === "perk");
  assert.equal(other.players[s].perksN, 1);
  assert.equal(other.players[s].perks, undefined);
  assert.equal(other.decks, undefined);
  assert.equal(drew(other).card, undefined);
  assert.equal(drew(other).secret, undefined);
  assert.deepEqual(own.players[s].perks, [drew(own).card]);
});

test("a Rivalry Week game saved under its first rules carries on under these", () => {
  const g = started(4);
  g.rivalry = { left: 5, raids: 2 };
  g.opts.rivalry = true; g.opts.points = 13;
  g.players.forEach((p) => { Object.assign(p, { buzz: 3, pins: 1, perks: ["hours", "mic"], programs: { academics: 1, athletics: 3, arts: 0 } }); for (const r of E.GOODS) delete p.hand[r]; });
  for (const r of E.GOODS) delete g.bank[r];
  delete g.guards;
  const b = Object.values(g.buildings); b[0].guard = b[1].paint = true;
  const now = E.upgrade(structuredClone(g));
  assert.deepEqual([now.rivalry.raids, now.players[0].pins, now.players[0].perks.length], [2, 1, 0]);
  check(now);
  for (let k = 0; k < 9000 && now.phase !== "over"; k++) { const m = next(now, () => true); E.apply(now, m.seat, m.action); check(now); }
  assert.equal(now.phase, "over");
});

test("the end-of-game numbers stay hidden until the game is over", () => {
  const { g } = playOut({ n: 3, seed: 4, opts: { rivalry: true } });
  const v = E.view(g, 0);
  assert.equal(v.stats.length, 3);
  assert.deepEqual(v.race.at(-1), g.players.map((_, i) => E.points(g, i)));
  g.phase = "main";
  assert.equal(E.view(g, 0).stats, undefined);
  assert.equal(E.view(g, 0).race, undefined);
});

test("hard bots rob whoever is ahead, wherever they sit, and lean toward cards they need", () => {
  for (let ahead = 0; ahead < 4; ahead++) {
    const g = started(4), seat = (ahead + 1) % 4;
    g.players.forEach((p) => { p.hand = hand({ coffee: 2 }); });
    for (const [n, b] of Object.entries(g.buildings)) if (b.s === ahead) g.buildings[n].l = 2;
    g.players[(ahead + 2) % 4].hand = hand({ coffee: 6 }); // a full hand alone doesn't make a target
    g.turn = seat; g.phase = "steal"; g.victims = [0, 1, 2, 3].filter((i) => i !== seat);
    assert.equal(think(g, seat, "hard").from, ahead);
    g.phase = "robber";
    const { hex } = think(g, seat, "hard");
    assert.ok(E.geoOf(g).hexes[hex].nodes.some((n) => g.buildings[n]?.s === ahead), "the Trojan goes to the leader's hexes");
  }
  const g = started(4), before = strength(g, 1);
  g.players[1].cards.joe = 2;
  assert.ok(strength(g, 1) > before, "bought cards count");
  g.players[1].hand = hand({}); // nothing to take: no extra worth for the cards they make
  const t = targets(g, 0)[1];
  assert.ok(t.take <= t.harm * 1.021);
});

test("in games of equal bots, no seat is robbed much more than another", () => {
  const by = [0, 0, 0, 0];
  for (let k = 0; k < 60; k++) playOut({ n: 4, seed: 900 + k, opts: { map: "shuffle" }, onMove: (g) => { const e = g.events.at(-1); if (e.t === "steal" && e.id !== g.lastSteal) { by[e.from]++; g.lastSteal = e.id; } } });
  const all = by.reduce((a, b) => a + b, 0);
  for (const n of by) assert.ok(Math.abs(n / all - 0.25) < 0.06, `robbed ${by}`);
});
