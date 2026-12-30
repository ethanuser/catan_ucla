import test from "node:test";
import { SEAT } from "../public/game/theme.js";
import assert from "node:assert/strict";
import { Room } from "../public/game/room.js";
import { waiting, points, spots, prospects, geoOf, pips } from "../public/game/engine.js";
import { think } from "../public/game/bots.js";
import { check } from "./sim.js";

const tok = (n) => `token-number-${String(n).padStart(4, "0")}`;
const lobby = (people, bots = 0) => {
  const r = new Room("ROYCE123");
  for (let i = 0; i < people; i++) r.join(tok(i), `Pal ${i}`, 0);
  for (let i = 0; i < bots; i++) r.handle(tok(0), { t: "bot" }, 0, 1);
  return r;
};
// Runs the clock forward the way the worker's alarm does.
function run(r, clock, until) {
  for (let i = 0; i < 20000; i++) {
    const { at } = r.tick(clock.now);
    if (until(r)) return true;
    if (!at) return false;
    clock.now = Math.max(clock.now, at);
  }
  throw new Error("the clock never settled");
}

test("lobby: names and colors stay unique, host rules hold, eight seats at most", () => {
  const r = lobby(2);
  r.join(tok(9), "Pal 0", 0);
  assert.equal(r.seats[2].name, "Pal 0 2");
  assert.throws(() => r.handle(tok(1), { t: "bot" }, 0, 1), /host/);
  assert.throws(() => r.handle(tok(1), { t: "me", color: 0 }, 0, 1), /has that color/);
  for (let i = 0; i < 5; i++) r.handle(tok(0), { t: "bot" }, 0, 1);
  assert.throws(() => r.handle(tok(0), { t: "bot" }, 0, 1), /8 seats/);
  assert.equal(new Set(r.seats.map((s) => s.color)).size, 8);
  assert.equal(new Set(r.seats.map((s) => s.name)).size, 8);
  assert.equal(r.join(tok(50), "Late", 0), -1, "a ninth person watches");
  r.handle(tok(0), { t: "opts", opts: { points: 99, map: "moon", clap: false, timer: 90 } }, 0, 1);
  assert.deepEqual(r.opts, { map: "campus", points: 10, clap: false, friendly: false, passing: false, paired: true, rivalry: false, size: "auto", timer: 90, bots: "medium", speed: "normal" });
});

test("the host can change how well bots play, even during a game", () => {
  const r = lobby(2, 1);
  r.handle(tok(0), { t: "opts", opts: { bots: "genius" } }, 0, 1);
  assert.equal(r.opts.bots, "medium");
  r.handle(tok(0), { t: "start" }, 0, 1);
  r.handle(tok(0), { t: "opts", opts: { bots: "hard" } }, 0, 1);
  assert.equal(r.opts.bots, "hard");
  assert.throws(() => r.handle(tok(1), { t: "opts", opts: { bots: "easy" } }, 0, 1), /host/);
  assert.throws(() => r.handle(tok(0), { t: "opts", opts: { bots: "easy", points: 6 } }, 0, 1), /already started/);
});

test("state never leaks tokens or other hands", () => {
  const r = lobby(2, 2);
  r.handle(tok(0), { t: "start" }, 0, 5);
  const s = JSON.stringify(r.state(tok(0), 0));
  assert.ok(!s.includes("token-number"));
  assert.ok(!s.includes('"rng"'));
  assert.equal(r.state(tok(0), 0).game.players[1].hand, undefined);
  assert.equal(r.state(tok(77), 0).you, -1);
});

test("one person and three bots play a whole game", () => {
  const r = lobby(1, 3), clock = { now: 0 };
  r.handle(tok(0), { t: "start" }, 0, 11);
  for (let i = 0; i < 5000 && r.game.phase !== "over"; i++) {
    run(r, clock, () => waiting(r.game).includes(0) || r.game.phase === "over");
    if (r.game.phase === "over") break;
    const a = think(r.game, 0);
    if (a) r.handle(tok(0), { t: "act", a }, clock.now, 1);
    else { const o = r.game.offers[0]; r.tick(clock.now); if (r.game.offers[0]?.id === o.id) r.handle(tok(0), { t: "act", a: { type: "cancel", id: o.id } }, clock.now, 1); }
    check(r.game);
  }
  assert.equal(r.game.phase, "over");
  assert.ok(points(r.game, r.game.winner) >= 10);
  r.handle(tok(0), { t: "start" }, clock.now, 12);
  assert.equal(r.game.phase, "setup", "rematch");
});

test("someone who drops out is played for after a wait, and gets the seat back", () => {
  const r = lobby(2), clock = { now: 1000 };
  r.handle(tok(0), { t: "start" }, 0, 3);
  const i = r.game.turn;
  r.leave(tok(i), clock.now);
  const { at } = r.tick(clock.now);
  assert.equal(at, clock.now + 45_000);
  assert.equal(r.seats[i].away, false);
  clock.now = at;
  r.tick(clock.now);
  assert.equal(r.seats[i].away, true);
  assert.ok(run(r, clock, () => r.game.turn !== i), "the bot plays on");
  r.join(tok(i), "x", clock.now);
  assert.equal(r.seats[i].away, false);
});

test("when everyone leaves the game waits, and it survives being saved", () => {
  const r = lobby(1, 2);
  r.handle(tok(0), { t: "start" }, 0, 3);
  r.leave(tok(0), 10);
  assert.deepEqual(r.tick(1e9), { at: 0, changed: false });
  const back = new Room("ROYCE123", structuredClone(r.save()));
  assert.equal(back.join(tok(0), "Pal 0", 2e9), 0);
  assert.equal(back.game.phase, "setup");
  assert.equal(typeof back.isBot(1), "boolean");
});

test("the turn timer ends a stalled turn without touching the player's cards", () => {
  const r = lobby(2), clock = { now: 0 };
  r.handle(tok(0), { t: "opts", opts: { timer: 45 } }, 0, 1);
  r.handle(tok(0), { t: "start" }, 0, 3);
  assert.ok(run(r, clock, () => r.game.round >= 4), "nobody touches anything, yet the game moves on");
  check(r.game);
  assert.equal(Object.keys(r.game.buildings).length, 4);
});

test("a watcher can take over a bot's seat mid-game", () => {
  const r = lobby(1, 2);
  r.handle(tok(0), { t: "start" }, 0, 3);
  assert.equal(r.join(tok(5), "Late", 0), -1);
  assert.throws(() => r.handle(tok(5), { t: "act", a: { type: "roll" } }, 0, 1), /watching/);
  assert.throws(() => r.handle(tok(5), { t: "claim", id: r.seats[0].id, name: "Late" }, 0, 1), /taken/);
  r.handle(tok(5), { t: "claim", id: r.seats[1].id, name: "Late" }, 0, 1);
  assert.equal(r.seatOf(tok(5)), 1);
  assert.equal(r.game.players[1].name, "Late");
  assert.equal(r.seats[1].bot, false);
});

test("the host seat passes on when the host leaves", () => {
  const r = lobby(3);
  r.leave(tok(0), 0);
  assert.equal(r.seats.find((s) => s.id === r.host).token, tok(1));
});

test("someone joining after the host closed the page can start the game", () => {
  const r = lobby(1, 1);
  r.leave(tok(0), 0);
  r.join(tok(7), "Friend", 1);
  assert.equal(r.seats.find((s) => s.id === r.host).token, tok(7));
  r.handle(tok(7), { t: "start" }, 2, 1);
  assert.equal(r.game.phase, "setup");
});

test("a bot move that turns out to be illegal doesn't freeze the table", () => {
  const r = lobby(1, 1);
  r.handle(tok(0), { t: "start" }, 0, 3);
  const g = r.game, none = { coffee: 0, spirit: 0, swipes: 0, books: 0, research: 0 };
  Object.assign(g, { phase: "main", turn: 1, setup: null, offered: 2 });
  g.players[0].hand = { ...none }; // no longer has the coffee they offered
  g.players[1].hand = { ...none, books: 1 };
  g.offers = [{ id: 1, from: 0, give: { ...none, coffee: 3 }, want: { ...none, books: 1 }, to: { 1: "wait" } }];
  let now = 1000;
  for (let i = 0; i < 12 && g.turn === 1; i++) now = Math.max(now + 1, r.tick(now).at);
  assert.equal(g.turn, 0);
});

test("a bot waits for a trade answer only while someone could say yes", () => {
  for (const [coffee, wait] of [[1, 15000], [0, 1500]]) {
    const r = lobby(1, 2);
    r.handle(tok(0), { t: "start" }, 0, 3);
    const g = r.game, none = { coffee: 0, spirit: 0, swipes: 0, books: 0, research: 0 };
    Object.assign(g, { phase: "main", turn: 1, setup: null, offered: 2 });
    g.players[0].hand = { ...none, coffee };
    g.players[1].hand = { ...none, books: 1 };
    g.offers = [{ id: 1, from: 1, give: { ...none, books: 1 }, want: { ...none, coffee: 1 }, to: { 0: "wait", 2: "no" } }];
    const start = r.tick(1000).at;
    assert.equal(start - r.since, wait);
    r.tick(start);
    assert.equal(r.game.offers.length, 0);
  }
});

test("a table of bots and one person who never answers anything still moves on", () => {
  for (const opts of [{}, { rivalry: true, size: "XL" }]) {
    const r = lobby(1, 3), clock = { now: 1000 };
    r.handle(tok(0), { t: "opts", opts }, 0, 1);
    r.handle(tok(0), { t: "start" }, 1000, 21);
    let turns = 0;
    for (let i = 0; i < 60000 && r.game.phase !== "over"; i++) {
      const { at } = r.tick(clock.now);
      if (r.game.phase === "over") break;
      if (!at) { // waiting on the person: do the least they can, but never answer an offer
        assert.ok(waiting(r.game).includes(0), `stuck in ${r.game.phase} with nobody to wait for`);
        const m = think(r.game, 0);
        r.handle(tok(0), { t: "act", a: r.game.phase !== "main" ? m : r.game.players[0].perks?.length > 4 ? { type: "toss", card: r.game.players[0].perks[0] } : { type: "end" } }, clock.now, 1);
        turns++;
        clock.now += 1;
      } else clock.now = Math.max(clock.now + 1, at);
    }
    assert.equal(r.game.phase, "over");
    assert.ok(turns > 5 && r.state(tok(0), clock.now).time > 0);
  }
});

test("Rivalry Week moves the usual target to 13 points and back", () => {
  const r = lobby(1, 1), set = (opts) => r.handle(tok(0), { t: "opts", opts }, 0, 1);
  set({ rivalry: true }); assert.equal(r.opts.points, 13);
  set({ rivalry: false }); assert.equal(r.opts.points, 10);
  set({ points: 8 }); set({ rivalry: true }); assert.equal(r.opts.points, 8, "a target the host picked is left alone");
  set({ size: "HUGE" }); assert.equal(r.opts.size, "auto");
  set({ size: "XL" }); assert.equal(r.opts.size, "XL");
});

test("seats take the colors in order, a bot swaps with you, and another person's color stays theirs", () => {
  const r = lobby(2), names = () => r.seats.map((s) => SEAT[s.color].name);
  r.handle(tok(0), { t: "bot" }, 0, 1);
  assert.deepEqual(names(), ["Red", "Blue", "Orange"]);
  r.handle(tok(0), { t: "me", color: 13 }, 0, 1);
  assert.equal(names()[0], "Gold");
  r.handle(tok(0), { t: "me", color: 2 }, 0, 1);
  assert.deepEqual(names(), ["Orange", "Blue", "Gold"]);
  assert.throws(() => r.handle(tok(0), { t: "me", color: 1 }, 0, 1), /has that color/);
  assert.throws(() => r.handle(tok(0), { t: "me", color: SEAT.length }, 0, 1), /Pick one/);
});

test("a game saved before the end-of-game numbers and Rivalry Week existed plays on to the end", () => {
  const r = lobby(1, 2), clock = { now: 0 };
  r.handle(tok(0), { t: "start" }, 0, 5);
  const saved = structuredClone(r.save());
  for (const k of ["turns", "stats", "race", "rivalry"]) delete saved.game[k];
  for (const k of ["rivalry", "size"]) { delete saved.game.opts[k]; delete saved.opts[k]; }
  const again = new Room("ROYCE123", saved);
  again.join(tok(0), "Pal 0", 0);
  for (let i = 0; i < 5000 && again.game.phase !== "over"; i++) {
    run(again, clock, () => waiting(again.game).includes(0) || again.game.phase === "over");
    if (again.game.phase !== "over") { const { type, ...a } = think(again.game, 0) || { type: "end" }; again.handle(tok(0), { t: "act", a: { type, ...a } }, clock.now, 1); }
  }
  assert.equal(again.game.phase, "over");
  assert.ok(again.state(tok(0), clock.now).game.stats);
});

test("a build can be taken back for a few seconds, by whoever built it, until anyone else moves", () => {
  const r = lobby(2), a = (i, x, now) => r.handle(tok(i), { t: "act", a: x }, now, 1), pub = () => { const { events, eventId, ...rest } = r.game; return structuredClone(rest); };
  r.handle(tok(0), { t: "start" }, 0, 5);
  const me = r.game.turn, you = 1 - me, before = pub(), at = spots.dorm(r.game, me)[3];
  a(me, { type: "dorm", node: at }, 1000);
  assert.equal(r.state(tok(me), 2000).undo.kind, "dorm");
  assert.equal(r.state(tok(you), 2000).undo, null, "only the builder is offered it");
  assert.throws(() => a(you, { type: "undo" }, 2000), /too late/);
  a(me, { type: "undo" }, 2000);
  assert.deepEqual(pub(), before, "the game is exactly as it was");
  assert.equal(r.game.events.at(-1).t, "undo");
  assert.throws(() => a(me, { type: "undo" }, 2100), /too late/, "once only");
  a(me, { type: "dorm", node: at }, 3000);
  assert.throws(() => a(me, { type: "undo" }, 12_000), /too late/, "not after the time is up");
  a(me, { type: "walk", edge: spots.walk(r.game, me)[0] }, 12_100); // that hands the turn over
  assert.throws(() => a(me, { type: "undo" }, 12_200), /too late/, "not once the turn has moved on");
  assert.equal(r.save().undo, undefined);
});

test("taking back a paid build returns the cards, three times a turn at most", () => {
  const r = lobby(1, 1), clock = { now: 0 };
  r.handle(tok(0), { t: "start" }, 0, 11);
  const act = (x) => r.handle(tok(0), { t: "act", a: x }, clock.now, 1);
  while (!(r.game.phase === "main" && r.game.turn === 0)) { run(r, clock, () => waiting(r.game).includes(0)); if (r.game.phase === "main" && r.game.turn === 0) break; act(think(r.game, 0)); }
  const p = r.game.players[0];
  for (const [res, n] of [["coffee", 1], ["spirit", 1]]) p.hand[res] += n;
  const hand = { ...p.hand }, edge = spots.walk(r.game, 0)[0];
  for (let k = 0; k < 4; k++) {
    act({ type: "walk", edge });
    assert.equal(r.game.walks[edge], 0);
    if (k === 3) { assert.equal(r.state(tok(0), clock.now).undo, null); break; }
    act({ type: "undo" });
    assert.equal(r.game.walks[edge], undefined);
    assert.deepEqual(r.game.players[0].hand, hand);
  }
});

test("bot speed changes how long bots pause, even during a game", () => {
  const pause = (speed) => { const r = lobby(1, 3); r.handle(tok(0), { t: "opts", opts: { speed } }, 0, 1); r.handle(tok(0), { t: "start" }, 0, 2); let now = 0; while (waiting(r.game).includes(0)) r.handle(tok(0), { t: "act", a: think(r.game, 0) }, now, 1); return r.tick(now).at - now; };
  assert.deepEqual(["normal", "fast", "instant"].map(pause), [650, 260, 65]);
  const r = lobby(1, 1);
  r.handle(tok(0), { t: "start" }, 0, 2);
  r.handle(tok(0), { t: "opts", opts: { speed: "fast" } }, 0, 1);
  r.handle(tok(0), { t: "opts", opts: { speed: "warp" } }, 0, 1);
  assert.equal(r.opts.speed, "fast");
});

test("what a corner would earn matches the hexes around it", () => {
  const r = lobby(1, 3);
  r.handle(tok(0), { t: "start" }, 0, 4);
  const g = r.game, geo = geoOf(g);
  geo.nodes.forEach((n, i) => {
    const p = prospects(g, i), hexes = n.hexes.map((h) => g.hexes[h]).filter((h) => h.num);
    assert.equal(Object.values(p.res).flat().length, hexes.length);
    const open = new Set(n.hexes.filter((h) => h !== g.robber && g.hexes[h].num).map((h) => g.hexes[h].num));
    assert.equal(Math.round(p.share * 36), [...open].reduce((t, x) => t + pips(x), 0));
    assert.equal(p.stop, n.port < 0 ? null : g.stops[n.port]);
  });
});

test("taking back keeps a name changed meanwhile, and a move the timer made ends the chance", () => {
  const r = lobby(2), a = (i, x, now) => r.handle(tok(i), { t: "act", a: x }, now, 1);
  r.handle(tok(0), { t: "opts", opts: { timer: 45 } }, 0, 1);
  r.handle(tok(0), { t: "start" }, 0, 5);
  const me = r.game.turn, at = spots.dorm(r.game, me)[3];
  r.tick(0);
  a(me, { type: "dorm", node: at }, 1000);
  r.handle(tok(1 - me), { t: "me", name: "Renamed" }, 1500, 1);
  a(me, { type: "undo" }, 2000);
  assert.equal(r.game.players[1 - me].name, "Renamed");
  a(me, { type: "dorm", node: at }, 3000);
  assert.ok(r.undo);
  r.hurry(me);
  assert.equal(r.undo, null);
});

test("a paired turn in a hosted room: builds can be taken back, and the timer ends a stalled one", () => {
  const r = lobby(6), clock = { now: 1000 };
  r.handle(tok(0), { t: "opts", opts: { rivalry: true, timer: 45 } }, 0, 1);
  assert.equal(r.opts.clap, false, "the 8-Clap goes off with Rivalry Week");
  r.handle(tok(0), { t: "start" }, 0, 1);
  const g = () => r.game, on = [0, 1, 2, 3, 4, 5].map(tok);
  r.online = new Set(r.seats.map((s) => s.id));
  for (let k = 0; k < 40 && g().phase === "setup"; k++) r.act(g().turn, think(g(), g().turn), 1000);
  const a = g().turn, b = (a + 3) % 6;
  Object.assign(g(), { phase: "main", asks: [], steps: [] });
  r.act(a, { type: "end" }, 2000);
  assert.deepEqual([g().turn, g().pair, r.state(on[b], 2000).game.pair], [b, a, a]);
  for (const x of ["coffee", "spirit"]) { g().players[b].hand[x]++; g().bank[x]--; }
  const had = Object.keys(g().walks).length;
  r.act(b, { type: "walk", edge: spots.walk(g(), b)[0] }, 3000);
  assert.equal(r.state(on[b], 3100).undo.kind, "walk");
  r.act(b, { type: "undo" }, 3200);
  assert.deepEqual([Object.keys(g().walks).length, g().turn, g().pair], [had, b, a]);
  clock.now = 4000;
  assert.ok(run(r, clock, () => g().pair === null), "the timer ends it");
  assert.deepEqual([g().turn, g().phase], [(a + 1) % 6, "roll"]);
});
