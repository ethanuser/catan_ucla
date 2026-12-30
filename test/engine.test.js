import test from "node:test";
import assert from "node:assert/strict";
import * as E from "../public/game/engine.js";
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
  for (const p of g.players) for (const r of E.RES) { g.bank[r] += p.hand[r]; p.hand[r] = 0; }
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
  assert.deepEqual(g.players[s].hand, hand({ research: 1 }));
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
test("Rivalry Week: guards cost cards, stop the Trojan, and go home after game day", () => {
  const g = main(started(4, { rivalry: true, points: 13 })), s = g.turn, [n] = mine(g, s);
  give(g, s, { coffee: 1, swipes: 1, books: 1 });
  act(g, s, "guard", { node: n });
  assert.equal(E.total(g.players[s].hand), 1);
  assert.throws(() => act(g, s, "guard", { node: n }), /has none/);
  const hex = E.geoOf(g).nodes[n].hexes.find((h) => g.hexes[h].num && !E.geoOf(g).hexes[h].nodes.some((m) => m !== n && g.buildings[m]));
  if (hex !== undefined) assert.deepEqual(E.victimsAt(g, hex, (s + 1) % 4), []);
  assert.equal(E.rivals(g), 2);
  give(g, s, { coffee: 1, swipes: 1 });
  act(g, s, "guard", { node: mine(g, s)[1] });
  g.rivalry.left = 1;
  act(g, s, "end");
  const day = g.events.find((e) => e.t === "gameday");
  assert.deepEqual([day.held, day.guards, day.need, day.top], [true, 2, 2, [s]]);
  assert.equal(g.players[s].pins, 1);
  assert.equal(E.openPoints(g, s), 3);
  assert.equal(E.allGuards(g), 0);
  assert.equal(E.rivals(g), 3, "they come back in greater numbers");
  assert.equal(g.rivalry.left, 12);
  check(g);
});

test("Rivalry Week: a lost game day paints one building of whoever posted fewest, until it is scrubbed", () => {
  const g = main(started(4, { rivalry: true })), s = g.turn, o = (s + 1) % 4;
  g.buildings[mine(g, s)[0]].guard = true;
  g.rivalry.left = 1;
  act(g, s, "end");
  const painted = Object.values(g.buildings).filter((b) => b.paint);
  assert.equal(painted.length, 3);
  assert.ok(!painted.some((b) => b.s === s), "the one who posted a guard is spared");
  main(g); g.rivalry.left = 1;
  act(g, o, "end");
  assert.ok([0, 1, 2, 3].every((i) => mine(g, i).filter((n) => g.buildings[n].paint).length <= 1), "never more than one each");
  main(g); g.turn = o;
  const n = E.spots.scrub(g, o)[0];
  assert.throws(() => act(g, o, "scrub", { node: n }), /don't have the cards/);
  give(g, o, { spirit: 1, swipes: 1 });
  act(g, o, "scrub", { node: n });
  assert.equal(E.spots.scrub(g, o).length, 0);
  assert.throws(() => act(main(started()), 0, "guard", { node: 1 }), /Rivalry Week/);
});

test("Rivalry Week: programs are bought with Buzz and change the numbers they say they do", () => {
  const g = main(started(4, { rivalry: true, points: 13 })), s = g.turn, p = g.players[s], grow = (name) => act(g, s, "program", { name });
  assert.throws(() => grow("arts"), /takes 2 Buzz/);
  p.buzz = 27;
  assert.equal(E.handLimit(g, s), 7);
  grow("academics"); assert.equal(E.handLimit(g, s), 10);
  grow("academics"); assert.equal(E.costOf(g, s, "card").swipes, 0);
  const before = E.points(g, s);
  grow("academics"); assert.equal(E.points(g, s), before + 2);
  grow("arts"); assert.ok(E.rate(g, s, "books") <= 3);
  grow("arts"); assert.equal(E.rate(g, s, "books"), 2);
  g.buildings[mine(g, s)[0]].guard = true;
  grow("athletics"); assert.equal(E.costOf(g, s, "guard").swipes, 0); assert.equal(E.guardsOf(g, s), 1);
  grow("athletics"); assert.equal(E.guardsOf(g, s), 2);
  assert.throws(() => grow("academics"), /as good as it gets/);
  assert.throws(() => grow("toString"), /three programs/);
  assert.equal(p.perks.length, E.PERK_LIMIT); // one card for each level, and what doesn't fit becomes Buzz
  assert.equal(p.buzz, 27 - 9 - 5 - 5 + 3);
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

test("Rivalry Week: a senior counts for one more, and stays on as a regular guard after game day", () => {
  const g = main(started(4, { rivalry: true })), s = g.turn, p = g.players[s], [node] = mine(g, s);
  Object.assign(p.hand, { spirit: 1, research: 1 });
  assert.throws(() => act(g, s, "senior", { node }), /already posted/);
  g.buildings[node].guard = true;
  act(g, s, "senior", { node });
  assert.equal(E.guardsOf(g, s), 2);
  assert.throws(() => act(g, s, "senior", { node }), /already posted/);
  g.rivalry.left = 1;
  act(g, s, "end");
  assert.equal(g.rivalry.raids, 1);
  assert.equal(g.buildings[node].guard, true);
  assert.equal(g.buildings[node].senior, undefined);
});

test("Rivalry Week: each perk card does what it says, once, on your turn", () => {
  const fresh = () => { const g = main(started(4, { rivalry: true })); for (const p of g.players) for (const r of E.RES) { g.bank[r] += p.hand[r]; p.hand[r] = 0; } return g; };
  const play = (g, card) => { g.players[g.turn].perks = [card]; act(g, g.turn, "perk", { card }); assert.deepEqual(g.players[g.turn].perks, []); };
  let g = fresh(), s = g.turn;
  assert.throws(() => act(g, s, "perk", { card: "hours" }), /don't have/);
  g.players[s].perks = ["credit"];
  assert.throws(() => act(g, (s + 1) % 4, "perk", { card: "credit" }));
  play(g, "hours"); assert.deepEqual([g.players[s].hand.books, g.players[s].hand.research], [1, 1]);
  play(g, "tailgate"); assert.equal(E.handSize(g.players[s]), 5);
  play(g, "credit"); assert.equal(g.players[s].buzz, 2);
  play(g, "rush"); assert.equal(E.rate(g, s, "books"), 2); assert.ok(E.rate(g, (s + 1) % 4, "books") > 2);
  act(g, s, "end"); assert.equal(g.rush, false); // only for that turn
  g = fresh(); s = g.turn;
  const rich = (s + 1) % 4; g.players[rich].hand.coffee = 3; g.bank.coffee -= 3;
  play(g, "curve"); assert.equal(E.handSize(g.players[s]), 1); assert.equal(g.players[rich].hand.coffee, 2);
  play(g, "walkon"); assert.equal(E.guardsOf(g, s), 1);
  g.buildings[mine(g, s)[0]].paint = true;
  play(g, "mural"); assert.equal(E.spots.scrub(g, s).length, 0); assert.equal(g.players[s].buzz, 1);
  g.robber = g.hexes.findIndex((h) => h.res !== "construction");
  play(g, "crowd"); assert.equal(g.hexes[g.robber].res, "construction");
  g.players[s].perks = ["crowd"];
  assert.throws(() => act(g, s, "perk", { card: "crowd" }), /already stuck/);
  play(g, "mic"); assert.equal(g.freeWalks, 1);
});

test("other players see how many perk cards you hold, not which", () => {
  const g = main(started(3, { rivalry: true })), s = g.turn;
  g.players[s].buzz = 2;
  act(g, s, "program", { name: "arts" });
  const other = E.view(g, (s + 1) % 3), own = E.view(g, s), drew = (v) => v.events.findLast((e) => e.t === "perk");
  assert.equal(other.players[s].perksN, 1);
  assert.equal(other.players[s].perks, undefined);
  assert.equal(drew(other).card, undefined);
  assert.equal(drew(other).secret, undefined);
  assert.deepEqual(own.players[s].perks, [drew(own).card]);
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
