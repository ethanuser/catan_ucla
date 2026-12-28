// Bot-only games, checking after every move that nothing has been created, lost or placed illegally.
//   node test/sim.js [games per size=20] [players=2,3,...] [rivalry,XL,...]   prints one line per player count
import { create, apply, view, points, count, total, handSize, geoOf, RES, LIMIT, BANK, longestWalk, waiting } from "../public/game/engine.js";
import { next } from "../public/game/bots.js";

const DECK = { S: 25, M: 34, L: 43, XL: 43 };

export function check(g, books = false) { // books: also check the end-of-game numbers
  for (const r of RES) {
    const sum = g.bank[r] + g.players.reduce((n, p) => n + p.hand[r], 0);
    if (sum !== BANK[g.size]) throw new Error(`${r}: ${sum} cards in play, expected ${BANK[g.size]}`);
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
    if (c.dorm > LIMIT.dorm || c.landmark > LIMIT.landmark || c.walk > LIMIT.walk) throw new Error("too many pieces");
  });
  if (books) g.stats.forEach((s, i) => { // every card a player holds is accounted for
    const sum = (o) => Object.values(o).reduce((a, b) => a + b, 0);
    if (sum(s.in) - sum(s.out) !== total(g.players[i].hand)) throw new Error(`stats of seat ${i} don't add up`);
    if (g.rivalry && (g.players[i].buzz < 0 || Object.values(g.players[i].programs).some((x) => x > 3))) throw new Error("bad programs");
  });
  for (const o of g.offers) for (const [i, a] of Object.entries(o.to)) if (a !== "no" && !RES.every((r) => g.players[i].hand[r] >= o.want[r])) throw new Error("someone is asked for cards they don't have");
  if (g.longest >= 0 && longestWalk(g, g.longest) < 5) throw new Error("longest walk held with under 5");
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
      let last = performance.now();
      const r = playOut({ n, seed: 1000 * n + i, opts: { map, friendly: i % 3 === 0, passing: i % 2 === 0, rivalry: extra.includes("rivalry"), size: extra.find((x) => ["M", "L", "XL"].includes(x)) || "auto" }, skill, onMove: (g, m) => {
        if (g.events.at(-2)?.t === "gameday" && m.action.type === "end") days[g.events.at(-2).held ? "held" : "lost"]++;
        kinds[m.action.type] = (kinds[m.action.type] || 0) + 1;
        const now = performance.now(); slow = Math.max(slow, now - last); last = now;
      } });
      rounds.push(r.g.round); moves += r.moves;
      win[(r.g.winner - r.g.first + n) % n]++;
    }
    rounds.sort((a, b) => a - b);
    console.log(`${n} players: ${games} games ok, rounds median ${rounds[games >> 1]} max ${rounds.at(-1)}, ${Math.round(moves / games)} moves/game, slowest move ${slow.toFixed(0)}ms, wins by turn order ${win}, ${((Date.now() - t) / 1000).toFixed(1)}s`);
    if (extra.includes("rivalry")) console.log(`  game days ${JSON.stringify(days)}`, `guards ${kinds.guard}, scrubs ${kinds.scrub}, seniors ${kinds.senior}, perks ${kinds.perk}, programs ${kinds.program}`);
    if (extra.includes("moves")) console.log(kinds);
  }
}
