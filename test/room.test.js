import test from "node:test";
import assert from "node:assert/strict";
import { Room } from "../src/room.js";
import { waiting, points } from "../public/game/engine.js";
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
  assert.deepEqual(r.opts, { map: "campus", points: 10, clap: false, friendly: false, passing: false, timer: 90, bots: "medium" });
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
