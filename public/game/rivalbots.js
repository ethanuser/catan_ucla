// How bots play Rivalry Week: when to grow programs and post guards, which perk card is worth playing, and what to
// answer when the game asks. bots.js does the rest and calls in here.
import { RES, GOODS, ALL, COST, geoOf, total, has, pips, count, spots, handSize, openPoints, handLimit, victimsAt } from "./engine.js";
import { PROGRAMS, PAYS, GOOD_OF, STEPS, PERK_LIMIT, level, dutyOf, allGuards, rivals, exposed, programCost, programBlocked, canGrow, reach, sendTo, perkBlocked, perkFrom, options, openWalks } from "./rivalry.js";
import { S, income, nodeValue, plan, lacking, targets, spareCards, hunch, sum, WORTH } from "./bots.js";
export { GOOD_OF, PAYS, level };

const near = (g) => STEPS - g.rivalry.step; // steps the rivals still have to walk
const earns = (g, n) => geoOf(g).nodes[n].hexes.reduce((t, h) => t + pips(g.hexes[h].num), 0);
export const goodsIn = (g, n) => geoOf(g).nodes[n].hexes.reduce((t, h) => t + (GOOD_OF[g.hexes[h].res] ? pips(g.hexes[h].num) : 0), 0);

/* ---------- what is worth saving up for ---------- */

// How much one more point of guard duty is worth to this seat right now.
function need(g, seat) {
  const n = g.players.length, soon = Math.min(1, (g.rivalry.step + 1.5) / STEPS), short = rivals(g) - allGuards(g), mine = dutyOf(g, seat);
  const others = g.players.map((_, i) => i).filter((i) => i !== seat), open = others.filter((i) => exposed(g, i).length).map((i) => dutyOf(g, i));
  let v = 0;
  if (short > 0 && exposed(g, seat).length) { // we may lose a landmark: always when we stand lowest, less so when someone else would go first
    const lowest = !open.length || mine <= Math.min(...open);
    v += (lowest ? 13 : 4) * Math.min(1, n / (2 * short) + 0.35);
  }
  if (short <= 1) { // the Bear looks safe, so the pin is there to win
    const best = Math.max(...others.map((i) => dutyOf(g, i)));
    if (mine <= best && best - mine <= 1) v += 9;
  }
  return v * soon * soon * (S.naive ? 0.6 : 1);
}

export function weekGoals(g, seat, inc) {
  const goals = [], p = g.players[seat], add = (type, cost, v, more) => v > 0 && goals.push({ type, cost, v, ...more });
  for (const name of PROGRAMS) {
    if (programBlocked(g, seat, name)) continue;
    const to = level(g, seat, name) + 1, flag = g.flags[name], held = flag && flag.s !== seat, theirs = held ? level(g, flag.s, name) : 0;
    const rival = Math.max(0, ...g.players.map((_, i) => (i === seat ? 0 : level(g, i, name))));
    let v = [0, 6, 6.5, name === "athletics" ? 9 : 8.5, 0, 0][to];
    if (to === 4) v = held ? (theirs < 5 ? 11 : 3) : 21; // a flagship, or on the way to taking one
    if (to === 5) v = held ? (theirs < 5 ? 24 : 2.5) : rival >= 4 ? 13 : rival >= 3 ? 7 : 3; // take it, or make sure nobody can
    if (to === 3 && !held) v += 3; // the next one is the flagship
    if (to <= 3 && theirs === 5) v -= 1.5;
    if (name === "athletics") v *= 1.5; // it has the strongest cards: measured, any less and whoever favors it wins too often
    add("program", { [PAYS[name]]: programCost(g, seat, name) }, v * (S.naive ? 0.8 : 1), { name });
  }
  const worth = need(g, seat), off = spots.duty(g, seat).sort((a, b) => g.guards[b].rank - g.guards[a].rank);
  if (off.length) add("duty", COST.duty, worth * g.guards[off[0]].rank, { node: off[0] });
  if (spots.guard(g, seat).length) {
    const few = Object.values(g.guards).filter((q) => q.s === seat).length;
    if (!off.length || few < 2) add("guard", COST.guard, Math.max(worth * 0.9, few ? 0 : 4), { node: guardSpot(g, seat) });
  }
  const up = spots.promote(g, seat)[0];
  if (up !== undefined && !(off.length && worth > 5 && total(lacking(p.hand, COST.duty)))) add("promote", COST.promote, worth * 0.85, { node: up });
  if (!S.naive && spots.locker(g, seat).length && sum(inc) > 22) add("locker", COST.locker, handSize(p) > handLimit(g, seat) - 1 ? 6 : 2.5, { node: lockerSpot(g, seat) });
  return goals;
}
// Beside a building nobody can put a dorm, so a guard there is in nobody's way, us included.
function guardSpot(g, seat, from = spots.guard(g, seat)) {
  const inc = income(g, seat), geo = geoOf(g);
  const cost = (n) => (geo.nodes[n].near.some((m) => g.buildings[m]) ? 0 : 5 + nodeValue(g, seat, n, inc)) - 0.4 * geo.nodes[n].hexes.reduce((t, h) => t + (geo.hexes[h].nodes.some((m) => g.buildings[m]?.s === seat) ? 1 : 0), 0);
  return [...from].sort((a, b) => cost(a) - cost(b))[0];
}
const lockerSpot = (g, seat, from = spots.locker(g, seat)) => { const open = exposed(g, seat); return [...from].sort((a, b) => open.includes(a) - open.includes(b) || earns(g, b) - earns(g, a))[0]; };

/* ---------- moves that aren't builds ---------- */

const top = (g, seat, list, by = "harm") => { const t = targets(g, seat); return [...list].sort((a, b) => t[b][by] - t[a][by])[0]; };
const hurt = (g, seat) => geoOf(g).hexes[g.robber].nodes.some((n) => g.buildings[n]?.s === seat);

export function weekMove(g, seat, goals) {
  const p = g.players[seat], soon = near(g) <= 2;
  const act = meetMove(g, seat, goals[0]) || perkMove(g, seat, goals);
  if (act) return act;
  if (p.perks.length > PERK_LIMIT) return { type: "toss", card: worst(p.perks) };
  if (hurt(g, seat) && (!soon || p.hand.books)) { const n = spots.chase(g, seat)[0]; if (n !== undefined) return { type: "chase", node: n }; }
  if (!S.naive && !soon) for (const n of spots.send(g, seat)) { // push out a guard that has nowhere to go
    const to = sendTo(g, n).find((m) => g.guards[m] && !reach(g, m, g.guards[m].s).empty.length);
    if (to !== undefined) return { type: "send", node: n, to };
  }
  return null;
}

// What we can spare for a Swap Meet: a resource the next build doesn't need.
const spare = (g, seat, goal) => { const { hand } = g.players[seat]; return RES.filter((r) => hand[r] > (goal?.cost[r] || 0)).sort((a, b) => hand[b] - (goal?.cost[b] || 0) - hand[a] + (goal?.cost[a] || 0))[0]; };
function meetMove(g, seat, goal) {
  const res = g.meet?.length && spare(g, seat, goal);
  if (!res) return null;
  const goods = (i) => GOODS.reduce((t, r) => t + (income(g, i)[r] || 0), 0) * handSize(g.players[i]);
  return { type: "meet", to: [...g.meet].sort((a, b) => goods(b) - goods(a))[0], res };
}

// The dice that pay us best. A low first die also brings perk cards.
export function keyMove(g, seat) {
  if (!g.players[seat].perks.includes("key") || g.fixed) return null;
  const pay = Array(13).fill(0), geo = geoOf(g);
  for (const [n, b] of Object.entries(g.buildings)) for (const h of geo.nodes[n].hexes) if (h !== g.robber) pay[g.hexes[h].num] += b.s === seat ? b.l : -0.3 * b.l;
  const best = [2, 3, 4, 5, 6, 8, 9, 10, 11, 12].sort((a, b) => pay[b] - pay[a])[0];
  if (pay[best] < 1.6) return null;
  const first = Math.max(1, best - 6);
  return { type: "perk", card: "key", at: [first, best - first] };
}

const VALUE = ["joe", "donor", "backstage", "key", "soldout", "flyers", "homecoming", "truck", "scout", "labs", "haul", "credit", "bus", "mentor", "bonfire", "transfer", "quiz", "meet", "rush", "rooms", "lockers", "drill", "detour"]; // best first
const worst = (cards) => [...cards].sort((a, b) => VALUE.indexOf(b) - VALUE.indexOf(a))[0];
const guess = (g, seat, r) => g.players.reduce((t, q, i) => { if (i === seat) return t; const inc = income(g, i); return t + (handSize(q) * inc[r]) / sum(inc); }, 0);

function perkMove(g, seat, goals) {
  const p = g.players[seat], full = p.perks.length >= PERK_LIMIT, goal = goals[0], miss = goal ? lacking(p.hand, goal.cost) : {}, short = total(miss), room = handLimit(g, seat) - total(p.hand);
  const wants = goals.slice(0, 4).filter((x) => x.type === "program").map((x) => PAYS[x.name]);
  // Each says how it would be played now: true, a choice, or nothing when it should wait.
  const how = {
    credit: () => PROGRAMS.some((k) => level(g, seat, k) > 0 && !programBlocked(g, seat, k) && p.hand[PAYS[k]] >= level(g, seat, k)),
    lockers: () => lockerSpot(g, seat, perkFrom(g, seat, "lockers")),
    haul: () => room >= 2 || miss.books > 0, labs: () => room >= 2 || miss.research > 0,
    donor: () => { const inc = income(g, seat); return perkFrom(g, seat, "donor").sort((a, b) => nodeValue(g, seat, b, inc) + goodsIn(g, b) - nodeValue(g, seat, a, inc) - goodsIn(g, a))[0]; },
    rooms: () => rooms(g, seat, full), bus: () => goals.some((x) => x.type === "walk"), mentor: () => true,
    joe: () => hurt(g, seat) || full || g.hexes.some((_, h) => victimsAt(g, h, seat).length > 1),
    transfer: () => top(g, seat, perkFrom(g, seat, "transfer")),
    detour: () => { const mine = targets(g, seat), at = openWalks(g).filter((e) => g.walks[e] !== seat).sort((a, b) => (g.walks[b] === g.longest) - (g.walks[a] === g.longest) || mine[g.walks[b]].harm - mine[g.walks[a]].harm)[0]; return at !== undefined && (full || g.walks[at] === g.longest) ? at : undefined; },
    drill: () => (full || near(g) <= 3 ? perkFrom(g, seat, "drill").sort((a, b) => g.guards[b].rank - g.guards[a].rank)[0] : undefined),
    quiz: () => full || g.players.some((q, i) => i !== seat && handSize(q) > 7 && openPoints(g, i) >= openPoints(g, seat)),
    scout: () => top(g, seat, perkFrom(g, seat, "scout")),
    bonfire: () => full || near(g) <= 3 || spots.duty(g, seat).length > 1, homecoming: () => true,
    meet: () => !!spare(g, seat, goal) && (full || GOODS.some((r) => guess(g, seat, r) >= 1)),
    backstage: () => top(g, seat, perkFrom(g, seat, "backstage"), "take"),
    truck: () => { if (g.truck?.s === seat && !full) return undefined; const inc = income(g, seat); return perkFrom(g, seat, "truck").filter((h) => g.hexes[h].num).sort((a, b) => inc[g.hexes[b].res] - inc[g.hexes[a].res])[0]; },
    rush: () => (short || full ? perkFrom(g, seat, "rush").filter((r) => p.hand[r] - (goal?.cost[r] || 0) >= (full ? 1 : 2)).sort((a, b) => p.hand[b] - p.hand[a])[0] : undefined),
    flyers: () => { const r = [...RES].sort((a, b) => guess(g, seat, b) * (miss[b] ? 1.7 : 1) - guess(g, seat, a) * (miss[a] ? 1.7 : 1))[0]; return full || guess(g, seat, r) >= 2 ? r : undefined; },
    soldout: () => { const r = [...GOODS].sort((a, b) => guess(g, seat, b) * (wants.includes(b) ? 2 : 1) - guess(g, seat, a) * (wants.includes(a) ? 2 : 1))[0]; return full || guess(g, seat, r) >= 1 ? r : undefined; },
  };
  for (const card of VALUE) {
    if (!p.perks.includes(card) || !how[card] || perkBlocked(g, seat, card)) continue;
    if (S.naive && !full && hunch(g, seat, 7000 + VALUE.indexOf(card)) < 0.4) continue;
    const at = how[card]();
    if (at === undefined || at === false) continue;
    return at === true ? { type: "perk", card } : { type: "perk", card, at };
  }
  return null;
}
// The swap of two numbers that does the most for us and the least for everyone else.
function rooms(g, seat, full) {
  const can = perkFrom(g, seat, "rooms"), geo = geoOf(g), t = targets(g, seat);
  const mine = Object.fromEntries(can.map((h) => [h, geo.hexes[h].nodes.reduce((v, n) => { const b = g.buildings[n]; return v + (!b ? 0 : b.s === seat ? 1.5 * b.l : -0.35 * b.l * Math.min(2, t[b.s].harm)); }, 0)]));
  let best = { v: full ? 0.1 : 2 };
  for (const a of can) for (const b of can) if (a < b) {
    const v = (pips(g.hexes[b].num) - pips(g.hexes[a].num)) * (mine[a] - mine[b]);
    if (v > best.v) best = { v, at: [a, b] };
  }
  return best.at;
}

/* ---------- answers ---------- */

export function answerMove(g, seat) {
  const a = g.asks.find((x) => x.seat === seat), can = options(g, a), inc = income(g, seat), at = (x) => ({ type: "pick", at: x });
  const wanted = () => { const goal = plan(g, seat)[0], miss = goal ? lacking(g.players[seat].hand, goal.cost) : {}; return (r) => (miss[r] ? 10 : 0) + WORTH[r] + 1 / (inc[r] + 1); };
  switch (a.kind) {
    case "lose": return at(can.sort((x, y) => value(g, seat, x, inc) - value(g, seat, y, inc))[0]);
    case "flag": return at(can.sort((x, y) => value(g, seat, y, inc) - value(g, seat, x, inc))[0]); // the best one, since the rivals can't touch it any more
    case "retreat": return at(guardSpot(g, seat, can));
    case "post": return at(guardSpot(g, seat, can));
    case "pull": return at(can.sort((x, y) => g.guards[x].rank - g.guards[y].rank || g.guards[x].on - g.guards[y].on)[0]);
    case "draw": return at(can.sort((x, y) => level(g, seat, y) - level(g, seat, x))[0]);
    case "toss": return at(worst(can));
    case "scout": return at([...can].sort((x, y) => VALUE.indexOf(x) - VALUE.indexOf(y))[0]);
    case "study": { const w = wanted(); return at(can.sort((x, y) => w(y) - w(x))[0]); }
    case "barter": { const w = wanted(), { hand } = g.players[seat]; return at(can.sort((x, y) => w(x) - w(y) || hand[y] - hand[x])[0]); }
    case "gift": return { type: "pick", cards: spareCards(g, seat, a.n) };
    case "loot": { // what we need first, then goods
      const w = wanted(), theirs = { ...(a.hand || g.players[a.from].hand) }, cards = {};
      for (let k = 0; k < a.n; k++) { const r = ALL.filter((x) => theirs[x]).sort((x, y) => w(y) - (cards[y] || 0) * 6 - w(x) + (cards[x] || 0) * 6)[0]; theirs[r]--; cards[r] = (cards[r] || 0) + 1; }
      return { type: "pick", cards };
    }
  }
}
const value = (g, seat, n, inc) => nodeValue(g, seat, n, inc) + goodsIn(g, n) + (g.buildings[n].locker ? 2 : 0);
