// Bots. next(g, isBot) returns the next {seat, action} a bot should take, or null when it is
// waiting on people. Bots only use what a player at the table could know, never hidden hands.
import {
  RES, COST, LIMIT, geoOf, total, has, pips, count, spots, canDorm, canRob, victimsAt, rate,
  waiting, handSize, openPoints, canBuildSomething, costOf, handLimit, guardsOf, allGuards, rivals, PROGRAMS, PROGRAM_COST, PERK_LIMIT, perkBlocked,
} from "./engine.js";

// How well bots play. fuzz blurs their judgment of what a corner or a plan is worth. offers: trades they
// propose per turn. lazy: chance of ending the turn without trading. fair: what a trade must gain them, against
// what it costs. Hard plays the plans below as they are.
export const SKILL = {
  easy: { fuzz: 1.5, offers: 1, lazy: 0.55, fair: 0.8, naive: true },
  medium: { fuzz: 0.6, offers: 2, lazy: 0.2, fair: 0.95 },
  hard: { fuzz: 0, offers: 2, lazy: 0, fair: 1 },
};
let S = SKILL.hard; // the level of the bot that is thinking right now

// A steady random number from 0 to 1: the same question gets the same answer all round, so a bot sticks to its plan.
function hunch(g, seat, what) {
  let x = Math.imul(g.round + 1, 73856093) ^ Math.imul(seat + 1, 19349663) ^ Math.imul(what + 1, 83492791) ^ Math.imul(g.hexes[0].num * 13 + g.hexes[5].num + g.first * 7, 2654435);
  x = Math.imul(x ^ (x >>> 15), 2246822507); x = Math.imul(x ^ (x >>> 13), 3266489909);
  return ((x ^ (x >>> 16)) >>> 0) / 4294967296;
}
const blur = (g, seat, what) => (S.fuzz ? Math.max(0.05, 1 + S.fuzz * (hunch(g, seat, what) - 0.5)) : 1);

const WORTH = { coffee: 1, spirit: 1, swipes: 0.95, books: 1.1, research: 1.1 };

// Expected cards per 36 rolls, by resource.
function income(g, seat) {
  const out = Object.fromEntries(RES.map((r) => [r, 0])), geo = geoOf(g);
  for (const [n, b] of Object.entries(g.buildings)) {
    if (b.s !== seat || b.paint) continue;
    for (const h of geo.nodes[n].hexes) {
      const { res, num } = g.hexes[h];
      if (num) out[res] += pips(num) * b.l * (h === g.robber ? 0.5 : 1);
    }
  }
  return out;
}

function nodeValue(g, seat, node, inc) {
  const n = geoOf(g).nodes[node], seen = new Set();
  let v = 0;
  for (const h of n.hexes) {
    const { res, num } = g.hexes[h];
    if (!num) continue;
    const p = pips(num);
    v += p * WORTH[res];
    if (!seen.has(res)) v += inc[res] ? (inc[res] < 3 ? 0.8 : 0) : 2; // a resource we don't make yet
    seen.add(res);
  }
  if (n.port >= 0) {
    const kind = g.stops[n.port];
    v += kind === "any" ? 1 : 0.6 + 0.22 * inc[kind];
  }
  return v * blur(g, seat, node);
}

// Best places to grow: legal dorm corners reachable in up to three new walks.
function expansions(g, seat, inc) {
  const geo = geoOf(g), dist = new Map(), via = new Map(), queue = [];
  const passable = (n) => !g.buildings[n] || g.buildings[n].s === seat;
  for (const [e, s] of Object.entries(g.walks)) {
    if (s !== seat) continue;
    for (const n of [geo.edges[e].a, geo.edges[e].b]) if (!dist.has(n)) { dist.set(n, 0); queue.push(n); }
  }
  for (let i = 0; i < queue.length; i++) {
    const n = queue[i];
    if (dist.get(n) >= 3 || !passable(n)) continue;
    for (const e of geo.nodes[n].edges) {
      if (g.walks[e] !== undefined) continue;
      const m = geo.edges[e].a === n ? geo.edges[e].b : geo.edges[e].a;
      if (dist.has(m)) continue;
      dist.set(m, dist.get(n) + 1);
      via.set(m, via.get(n) ?? e); // the first walk to lay on the way there
      queue.push(m);
    }
  }
  const out = [];
  for (const [n, d] of dist) if (canDorm(g, n)) out.push({ node: n, d, edge: via.get(n), v: nodeValue(g, seat, n, inc) });
  return out;
}

const add = (a, b, k = 1) => Object.fromEntries(RES.map((r) => [r, (a[r] || 0) + k * (b[r] || 0)]));
const lacking = (hand, cost) => Object.fromEntries(RES.map((r) => [r, Math.max(0, (cost[r] || 0) - (hand[r] || 0))]));

// What to build next: the value of each option against how long it should take to pay for.
function plan(g, seat) {
  const p = g.players[seat], inc = income(g, seat), have = count(g, seat), goals = [];
  const all = RES.reduce((n, r) => n + inc[r], 0) || 1;
  const wait = (cost) => {
    const miss = lacking(p.hand, cost);
    return RES.reduce((t, r) => t + miss[r] * Math.min(36 / Math.max(inc[r], 0.5), (36 * rate(g, seat, r)) / all), 0);
  };
  const push = (g2) => goals.push({ ...g2, score: (g2.v / (wait(g2.cost) + 6)) * blur(g, seat, 500 + (g2.edge ?? g2.node ?? 400)) });

  if (have.landmark < LIMIT.landmark) {
    const best = spots.landmark(g, seat).map((n) => ({ n, v: nodeValue(g, seat, n, inc) })).sort((a, b) => b.v - a.v)[0];
    if (best) push({ type: "landmark", node: best.n, cost: COST.landmark, v: 10 + best.v * 0.6 });
  }
  if (have.dorm < LIMIT.dorm) {
    for (const x of expansions(g, seat, inc)) {
      if (x.d === 0) push({ type: "dorm", node: x.node, cost: COST.dorm, v: 11 + x.v * 0.7 });
      else if (have.walk + x.d <= LIMIT.walk) {
        push({ type: "walk", edge: x.edge, cost: COST.walk, v: (11 + x.v * 0.7) / (1.4 + x.d * 0.7), towards: x });
      }
    }
  }
  if (g.deck.length) push({ type: "buy", cost: costOf(g, seat, "card"), v: 7 + (have.dorm === LIMIT.dorm ? 2 : 0) });
  if (g.rivalry) {
    for (const n of spots.scrub(g, seat)) push({ type: "scrub", node: n, cost: COST.scrub, v: 9 + nodeValue(g, seat, n, inc) * 0.5 * g.buildings[n].l });
    // Guards are worth it when game day is near, the campus is short of them, and we would be among those who posted fewest.
    const short = rivals(g) - allGuards(g), post = spots.guard(g, seat).sort((a, b) => g.buildings[b].l - g.buildings[a].l)[0], n = g.players.length;
    const mine = guardsOf(g, seat), fewest = g.players.every((_, i) => i === seat || guardsOf(g, i) >= mine);
    if (post !== undefined && short > 0 && g.rivalry.left <= n * (S.naive ? 1.5 : 3)) push({ type: "guard", node: post, cost: costOf(g, seat, "guard"), v: fewest ? 17 : 11 });
    const vet = spots.senior(g, seat)[0];
    if (vet !== undefined && short > 0 && g.rivalry.left <= n) push({ type: "senior", node: vet, cost: COST.senior, v: 11 });
  }
  // Chasing the longest walk is worth it when it is close.
  const holder = g.longest, toBeat = holder < 0 ? 4 : g.players[holder].walk;
  if (holder !== seat && p.walk >= 3 && toBeat - p.walk <= 1 && have.walk < LIMIT.walk) {
    const e = spots.walk(g, seat)[0];
    if (e !== undefined) push({ type: "walk", edge: longestEdge(g, seat) ?? e, cost: COST.walk, v: 9 });
  }
  return goals.sort((a, b) => b.score - a.score);
}

// The walk that extends our network from a dead end, a cheap stand-in for a full search.
function longestEdge(g, seat) {
  const geo = geoOf(g);
  const mine = (n) => geo.nodes[n].edges.filter((e) => g.walks[e] === seat).length;
  return spots.walk(g, seat).map((e) => ({ e, k: Math.min(...[geo.edges[e].a, geo.edges[e].b].map((n) => mine(n) || 9)) }))
    .sort((a, b) => a.k - b.k)[0]?.e;
}

/* ---------- decisions ---------- */

function setupMove(g, seat) {
  const inc = income(g, seat), geo = geoOf(g);
  if (g.setup.step === "dorm") {
    const node = spots.dorm(g, seat).map((n) => ({ n, v: nodeValue(g, seat, n, inc) })).sort((a, b) => b.v - a.v)[0].n;
    return { type: "dorm", node };
  }
  const from = g.setup.node;
  const best = geo.nodes[from].edges.filter((e) => g.walks[e] === undefined).map((e) => {
    const m = geo.edges[e].a === from ? geo.edges[e].b : geo.edges[e].a;
    const next = geo.nodes[m].near.filter((k) => k !== from && canDorm(g, k)).map((k) => nodeValue(g, seat, k, inc));
    return { e, v: Math.max(0, ...next) };
  }).sort((a, b) => b.v - a.v)[0];
  return { type: "walk", edge: best.e };
}

// How far along someone looks, from what everyone can see: points, what their buildings earn, cards bought and held.
export function strength(g, seat) {
  const p = g.players[seat], inc = income(g, seat);
  return openPoints(g, seat) + RES.reduce((t, r) => t + inc[r], 0) / 12 + bought(p) * 0.3 + handSize(p) * 0.05;
}
const bought = (p) => p.cardsN ?? Object.values(p.cards).reduce((a, b) => a + b, 0) + p.honors.length;

// What it is worth to hit each other player: more the further ahead they are, whoever they are, and more again if they
// probably hold a card we are missing. Beginners go for anyone. Seat order never decides.
export function targets(g, seat) {
  const others = g.players.map((_, i) => i).filter((i) => i !== seat), power = Object.fromEntries(others.map((i) => [i, strength(g, i)]));
  const mean = others.reduce((t, i) => t + power[i], 0) / others.length, goal = S.naive ? null : plan(g, seat)[0], miss = goal ? lacking(g.players[seat].hand, goal.cost) : {};
  return Object.fromEntries(others.map((i) => {
    if (S.naive) return [i, { harm: 1, take: hunch(g, seat, 5000 + i) }];
    const inc = income(g, i), all = RES.reduce((t, r) => t + inc[r], 0) || 1;
    const harm = Math.min(5, 2 ** (power[i] - mean)) * (openPoints(g, i) >= g.opts.points - 2 ? 1.5 : 1) * blur(g, seat, 5000 + i);
    const useful = handSize(g.players[i]) ? RES.reduce((t, r) => t + (miss[r] ? inc[r] / all : 0), 0) : 0;
    return [i, { harm, take: harm * (1 + useful) * (1 + 0.02 * hunch(g, seat, 6000 + i)) }];
  }));
}

function robberMove(g, seat) {
  const geo = geoOf(g), worth = targets(g, seat);
  const best = g.hexes.map((h, i) => {
    if (!canRob(g, i, seat)) return { i, v: -1e9 };
    let v = 4 * Math.max(0, ...victimsAt(g, i, seat).map((s) => worth[s].take));
    for (const n of geo.hexes[i].nodes) {
      const b = g.buildings[n];
      if (!b || b.guard || b.paint) continue;
      const hurt = pips(h.num) * b.l;
      v += b.s === seat ? -3 * hurt : hurt * worth[b.s].harm;
    }
    if (v > 0) v *= blur(g, seat, 2000 + i);
    return { i, v };
  }).sort((a, b) => b.v - a.v)[0];
  return { type: "robber", hex: best.i };
}

function stealMove(g, seat) {
  const worth = targets(g, seat);
  return { type: "steal", from: [...g.victims].sort((a, b) => worth[b].take - worth[a].take)[0] };
}

function discardMove(g, seat) {
  const goal = plan(g, seat)[0], hand = { ...g.players[seat].hand }, cards = {};
  const keep = goal ? goal.cost : {};
  for (let k = g.discard[seat]; k > 0; k--) {
    const r = RES.filter((x) => hand[x] > 0).sort((a, b) =>
      (hand[b] - (keep[b] || 0)) - (hand[a] - (keep[a] || 0)) || WORTH[a] - WORTH[b])[0];
    hand[r]--;
    cards[r] = (cards[r] || 0) + 1;
  }
  return { type: "discard", cards };
}

function cardMove(g, seat, goals) {
  const p = g.players[seat], can = (c) => !g.played && p.cards[c] - p.fresh[c] > 0;
  if (g.played) return null;
  const hurt = geoOf(g).hexes[g.robber].nodes.some((n) => g.buildings[n]?.s === seat);
  const denSoon = g.den !== seat && p.joes + 1 >= Math.max(3, g.den < 0 ? 3 : g.players[g.den].joes + 1);
  if (can("joe") && (hurt || denSoon || p.cards.joe > 1)) return { type: "play", card: "joe" };
  if (g.phase !== "main") return null;
  if (can("bus") && count(g, seat).walk < LIMIT.walk - 1 && goals.some((x) => x.type === "walk")) return { type: "play", card: "bus" };
  const top = goals[0];
  if (!top) return null;
  const miss = lacking(p.hand, top.cost), n = total(miss);
  if (can("fair") && n > 0 && n <= 2 && total(g.bank) >= 2) {
    const take = { ...miss };
    if (n === 1) { const r = RES.filter((x) => g.bank[x] > (take[x] || 0)).sort((a, b) => WORTH[b] - WORTH[a])[0]; take[r] = (take[r] || 0) + 1; }
    if (has(g.bank, take)) return { type: "play", card: "fair", take };
  }
  if (can("pass") && n > 0) {
    const others = g.players.map((q, i) => i).filter((i) => i !== seat);
    const guess = (r) => others.reduce((t, i) => {
      const inc = income(g, i), all = RES.reduce((a, x) => a + inc[x], 0) || 1;
      return t + (handSize(g.players[i]) * inc[r]) / all;
    }, 0);
    const r = RES.filter((x) => miss[x]).sort((a, b) => guess(b) - guess(a))[0];
    if (guess(r) >= 2.5) return { type: "play", card: "pass", res: r };
  }
  return null;
}

function bankMove(g, seat, goal) {
  const p = g.players[seat], miss = lacking(p.hand, goal.cost), need = RES.filter((r) => miss[r] && g.bank[r]);
  if (!need.length) return null;
  const spare = RES.map((r) => ({ r, x: p.hand[r] - (goal.cost[r] || 0), k: rate(g, seat, r) })).filter((s) => s.x >= s.k);
  if (!spare.length) return null;
  const swaps = spare.reduce((n, s) => n + Math.floor(s.x / s.k), 0);
  if (swaps < total(miss) && total(p.hand) <= handLimit(g, seat)) return null; // it wouldn't get us there yet
  spare.sort((a, b) => a.k - b.k || b.x - a.x);
  return { type: "bank", give: spare[0].r, get: need[0] };
}

function offerMove(g, seat, goal) {
  if (g.offered >= S.offers) return null;
  const p = g.players[seat], miss = lacking(p.hand, goal.cost), need = RES.filter((r) => miss[r] && g.players.some((q, i) => i !== seat && q.hand[r])); // asking for what nobody has is refused
  if (!need.length || total(miss) > 2) return null;
  const spare = RES.filter((r) => p.hand[r] > (goal.cost[r] || 0)).sort((a, b) => p.hand[b] - p.hand[a]);
  if (!spare.length) return null;
  const inc = income(g, seat), want = need.sort((a, b) => inc[a] - inc[b])[g.offered % need.length];
  const sweeten = g.offered === 1 && p.hand[spare[0]] - (goal.cost[spare[0]] || 0) >= 2;
  return { type: "offer", give: { [spare[0]]: sweeten ? 2 : 1 }, want: { [want]: 1 } };
}

// How much we would mind losing, or like gaining, these cards.
function feel(g, seat, hand, cards, goal, inc) {
  let v = 0;
  for (const r of RES) {
    for (let k = 0; k < (cards[r] || 0); k++) {
      const spare = hand[r] - k - (goal?.cost[r] || 0);
      v += (spare > 0 ? 0.6 : 1.7) * (1 + 1.5 / (inc[r] + 2)) * WORTH[r];
    }
  }
  return v;
}

export function wouldAccept(g, seat, offer) {
  const p = g.players[seat];
  if (!has(p.hand, offer.want)) return false;
  if (!S.naive && openPoints(g, offer.from) >= g.opts.points - 2) return false; // never feed someone about to win
  const goal = plan(g, seat)[0], inc = income(g, seat);
  const after = add(p.hand, offer.give);
  const gain = feel(g, seat, add(after, {}), offer.give, goal, inc), loss = feel(g, seat, p.hand, offer.want, goal, inc);
  const lead = openPoints(g, offer.from) - openPoints(g, seat);
  return gain > loss * S.fair * (1 + (S.naive ? 0 : Math.max(0, lead) * 0.05));
}

function mainMove(g, seat) {
  if (g.freeWalks) {
    const x = plan(g, seat).find((q) => q.type === "walk");
    return { type: "walk", edge: x?.edge ?? longestEdge(g, seat) ?? spots.walk(g, seat)[0] };
  }
  const mine = g.offers.find((o) => o.from === seat);
  if (mine) {
    const yes = Object.keys(mine.to).map(Number).filter((s) => mine.to[s] === "yes");
    if (yes.length) return { type: "deal", id: mine.id, with: yes.sort((a, b) => strength(g, a) - strength(g, b))[0] };
    if (Object.values(mine.to).includes("wait")) return null; // someone is still thinking
    return { type: "cancel", id: mine.id };
  }
  const p = g.players[seat], grow = programMove(g, seat);
  if (grow) return grow;
  const goals = plan(g, seat), top = goals[0], limit = handLimit(g, seat);
  const card = cardMove(g, seat, goals) || perkMove(g, seat, goals);
  if (card) return card;
  if (top) {
    const build = buildMove(goals, p, limit);
    if (build) return build;
    if (S.lazy && total(p.hand) <= limit && hunch(g, seat, 3000) < S.lazy) return { type: "end" };
    const swap = offerMove(g, seat, top) || bankMove(g, seat, top);
    if (swap) return swap;
    // Holding too many cards invites the Trojan, so settle for a lesser goal.
    if (total(p.hand) > limit) for (const x of goals.slice(1, 4)) { const s = bankMove(g, seat, x); if (s) return s; }
  }
  return { type: "end" };
}

// Buzz has no other use, so spend it: finish the program that is furthest along, starting with the one that suits us.
function programMove(g, seat) {
  const p = g.players[seat];
  if (!g.rivalry) return null;
  const name = PROGRAMS.filter((k) => p.programs[k] < 3).sort((a, b) => p.programs[b] - p.programs[a] || hunch(g, seat, 4000 + PROGRAMS.indexOf(a)) - hunch(g, seat, 4000 + PROGRAMS.indexOf(b)))[0];
  return name && p.buzz >= PROGRAM_COST[p.programs[name]] ? { type: "program", name } : null;
}

// Perk cards: play one as soon as it does some good, and never sit on a full hand.
function perkMove(g, seat, goals) {
  const p = g.players[seat], perks = p.perks || [], full = perks.length >= PERK_LIMIT, miss = goals[0] ? total(lacking(p.hand, goals[0].cost)) : 0;
  const good = {
    hours: () => miss > 0, tailgate: () => miss > 0, credit: () => true, curve: () => true,
    walkon: () => rivals(g) > allGuards(g), mural: () => spots.scrub(g, seat).length > 0, mic: () => goals.some((x) => x.type === "walk"),
    crowd: () => geoOf(g).hexes[g.robber].nodes.some((n) => g.buildings[n]?.s === seat && !g.buildings[n].guard),
    rush: () => miss > 0 && RES.some((r) => p.hand[r] - (goals[0].cost[r] || 0) >= 2),
  };
  const card = perks.find((c) => !perkBlocked(g, seat, c) && (full || good[c]()));
  return card ? { type: "perk", card } : null;
}

// Build the top goal, or something else that doesn't use up what the top goal needs.
function buildMove(goals, p, limit = 7) {
  const top = goals[0];
  for (const x of goals) {
    if (!has(p.hand, x.cost)) continue;
    const clash = x !== top && RES.some((r) => x.cost[r] && top.cost[r] && p.hand[r] - x.cost[r] < top.cost[r]);
    if (clash && total(p.hand) <= limit) continue;
    return x.type === "buy" ? { type: "buy" } : x.type === "walk" ? { type: "walk", edge: x.edge } : { type: x.type, node: x.node };
  }
  return null;
}

export function think(g, seat, skill = "hard") {
  S = SKILL[skill] || SKILL.hard;
  switch (g.phase) {
    case "setup": return setupMove(g, seat);
    case "roll": return cardMove(g, seat, []) || { type: "roll" };
    case "discard": return discardMove(g, seat);
    case "robber": return robberMove(g, seat);
    case "steal": return stealMove(g, seat);
    case "passing": return buildMove(plan(g, seat), g.players[seat]) || { type: "end" };
    default: return mainMove(g, seat);
  }
}

// skill: a level for every bot, or a function giving the level of one seat.
export function next(g, isBot, skill = "hard") {
  const level = (s) => (typeof skill === "function" ? skill(s) : skill), as = (s) => { S = SKILL[level(s)] || SKILL.hard; return s; };
  if (g.phase === "over") return null;
  // Answer trades first, so people are never left hanging.
  for (const o of g.offers) {
    for (const s of Object.keys(o.to).map(Number)) {
      if (o.to[s] === "wait" && isBot(s)) return { seat: s, action: { type: "answer", id: o.id, yes: wouldAccept(g, as(s), o) } };
    }
  }
  // In big games, put a hand up for the passing period when there is something to build.
  if (g.opts.passing && g.players.length >= 5 && g.phase === "main") {
    for (let s = 0; s < g.players.length; s++) {
      const p = g.players[s];
      if (s !== g.turn && !p.raised && isBot(s) && total(p.hand) >= 5 && canBuildSomething(g, s) && buildMove(plan(g, as(s)), p)) {
        return { seat: s, action: { type: "raise", on: true } };
      }
    }
  }
  for (const s of waiting(g)) {
    if (!isBot(s)) continue;
    const action = think(g, s, level(s));
    if (action) return { seat: s, action };
  }
  return null;
}
