// Bot-only games, checking after every move that nothing has been created, lost or placed illegally.
//   node test/sim.js [games per size=20] [players=2,3,...] [rivalry,XL,...]   prints one line per player count
import { create, apply, view, points, count, total, handSize, geoOf, RES, ALL, GOODS, LIMIT, BANK, GOODS_BANK, longestWalk, waiting } from "../public/game/engine.js";
import { PERKS, PROGRAMS, PRIZES } from "../public/game/rivalry.js";
import { next } from "../public/game/bots.js";

const DECK = { S: 25, M: 34, L: 43, XL: 43 };

export function check(g, books = false) { // books: also check the end-of-game numbers
  for (const r of ALL) {
    const sum = g.bank[r] + g.players.reduce((n, p) => n + p.hand[r], 0), all = GOODS.includes(r) ? (g.rivalry ? GOODS_BANK[g.size] : 0) : BANK[g.size];
    if (sum !== all) throw new Error(`${r}: ${sum} cards in play, expected ${all}`);
    if (g.bank[r] < 0 || g.players.some((p) => p.hand[r] < 0)) throw new Error(`${r} went negative`);
  }
  const held = g.players.reduce((n, p) => n + p.honors.length + p.joes + Object.values(p.cards).reduce((a, b) => a + b, 0), 0);
  if (held + g.deck.length > DECK[g.size]) throw new Error("extra BruinCards");
  const geo = geoOf(g);
  for (const [n] of Object.entries(g.buildings)) {
    if (geo.nodes[n].near.some((m) => g.buildings[m])) throw new Error("buildings too close");
  }
  g.players.forEach((p, i) => {
    const c = count(g, i);
    if (c.dorm > LIMIT.dorm + (g.rivalry ? 4 : 0) || c.landmark > LIMIT.landmark || c.walk > LIMIT.walk) throw new Error("too many pieces");
  });
  if (books) g.stats.forEach((s, i) => { // every card a player holds is accounted for
    const sum = (o) => Object.values(o).reduce((a, b) => a + b, 0);
    if (sum(s.in) - sum(s.out) !== total(g.players[i].hand)) throw new Error(`stats of seat ${i} don't add up`);
  });
  if (g.rivalry) week(g);
  for (const o of g.offers) for (const [i, a] of Object.entries(o.to)) if (a !== "no" && !RES.every((r) => g.players[i].hand[r] >= o.want[r])) throw new Error("someone is asked for cards they don't have");
  if (g.longest >= 0 && longestWalk(g, g.longest) < 5) throw new Error("longest walk held with under 5");
}

function week(g) {
  const perks = [...PROGRAMS.flatMap((k) => g.decks[k]), ...g.players.flatMap((p) => [...p.perks, ...p.prizes])];
  if (perks.length !== PROGRAMS.reduce((n, k) => n + Object.values(PERKS[k]).reduce((a, b) => a + b, 0), 0)) throw new Error(`${perks.length} perk cards`);
  for (const [n, q] of Object.entries(g.guards)) {
    if (g.buildings[n]) throw new Error("a guard inside a building");
    if (q.rank < 1 || q.rank > 3) throw new Error("bad rank");
  }
  g.players.forEach((p, i) => {
    for (const rank of [1, 2, 3]) if (Object.values(g.guards).filter((q) => q.s === i && q.rank === rank).length > 2) throw new Error("too many guards of a rank");
    if (PROGRAMS.some((k) => p.programs[k] > 5) || p.perks.some((c) => PRIZES.includes(c))) throw new Error("bad programs or perks");
    if (g.phase !== "ask" && i !== g.turn && p.perks.length > 4) throw new Error("too many perk cards");
    if (Object.values(g.buildings).filter((b) => b.s === i && b.locker).length > 3) throw new Error("too many lockers");
  });
  if (Object.values(g.buildings).some((b) => b.locker && b.l < 2)) throw new Error("lockers in a dorm");
  for (const k of PROGRAMS) if (g.flags[k]) { const { s, node } = g.flags[k]; if (g.buildings[node]?.s !== s || g.buildings[node].l !== 2 || g.players[s].programs[k] < 4) throw new Error("a flagship out of place"); }
  if (new Set(Object.values(g.flags).map((f) => f.node)).size !== Object.keys(g.flags).length) throw new Error("two flagships in one landmark");
  if (g.steps.length && g.phase !== "ask") throw new Error("steps left over");
}

export function playOut({ n, seed, opts, skill = "hard", onMove }) {
  const players = Array.from({ length: n }, (_, i) => ({ name: `Bot ${i + 1}`, color: i }));
  const g = create({ players, seed, opts: { points: opts?.rivalry ? 13 : 10, ...opts } });
  let moves = 0;
  while (g.phase !== "over") {
    const m = next(g, () => true, skill);
    if (!m) throw new Error(`stuck in ${g.phase}, waiting on ${waiting(g)}`);
    apply(g, m.seat, m.action);
    check(g, true);
    onMove?.(g, m);
    if (++moves > 12000) throw new Error(`no winner after ${moves} moves, round ${g.round}, points ${g.players.map((_, i) => points(g, i))}`);
  }
  if (points(g, g.winner) < g.opts.points) throw new Error("winner is short of points");
  return { g, moves };
}

if (process.argv[1].endsWith("sim.js")) {
  const games = Number(process.argv[2] || 20), sizes = (process.argv[3] || "2,3,4,5,6,7,8").split(",").map(Number);
  for (const n of sizes) {
    const extra = (process.argv[4] || "").split(","), t = Date.now(), days = { held: 0, lost: 0 }, rounds = [], kinds = {}, win = Array(n).fill(0);
    let moves = 0, slow = 0;
    for (let i = 0; i < games; i++) {
      const map = i % 2 ? "shuffle" : "campus", skill = ["easy", "medium", "hard"][i % 3];
      let last = performance.now(), seen = 0;
      const r = playOut({ n, seed: 1000 * n + i, opts: { map, friendly: i % 3 === 0, passing: i % 2 === 0, rivalry: extra.includes("rivalry"), size: extra.find((x) => ["M", "L", "XL"].includes(x)) || "auto" }, skill, onMove: (g, m) => {
        for (const e of g.events) if (e.t === "gameday" && e.id > seen) days[e.held ? "held" : "lost"]++;
        seen = g.eventId;
        kinds[m.action.type] = (kinds[m.action.type] || 0) + 1;
        const now = performance.now(); slow = Math.max(slow, now - last); last = now;
      } });
      rounds.push(r.g.round); moves += r.moves;
      win[(r.g.winner - r.g.first + n) % n]++;
    }
    rounds.sort((a, b) => a - b);
    console.log(`${n} players: ${games} games ok, rounds median ${rounds[games >> 1]} max ${rounds.at(-1)}, ${Math.round(moves / games)} moves/game, slowest move ${slow.toFixed(0)}ms, wins by turn order ${win}, ${((Date.now() - t) / 1000).toFixed(1)}s`);
    if (extra.includes("rivalry")) console.log(`  game days ${JSON.stringify(days)}`, JSON.stringify(kinds));
    if (extra.includes("moves")) console.log(kinds);
  }
}
