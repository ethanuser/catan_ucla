// Rivalry Week: the expansion. Three goods, three programs with five levels, guards who walk the paths, rivals who
// come on the dice, and perk cards from three decks. Same shape as engine.js, which owns the turn and calls in here.
import {
  RES, GOODS, ALL, COST, LIMIT, geoOf, total, has, count, spots, openPoints, handSize, updateLongest,
  fail, pick, shuffle, log, gain, lose, move, pay, clean, mustTurn, mustPhase, mustBuild, payOut, seven, clap, spread,
} from "./engine.js";

export const PROGRAMS = ["academics", "athletics", "arts"];
export const PAYS = { academics: "grants", athletics: "pennants", arts: "tickets" }; // the good each program is grown with
export const GOOD_OF = { spirit: "pennants", research: "grants", swipes: "tickets" }; // what a landmark there earns instead of a second card
export const LEVELS = 5, PERK_LIMIT = 4, LOCKERS = 3, EACH_RANK = 2; // EACH_RANK: guards of one rank per player
export const STEPS = 7; // how far the rivals have to walk
// Athletics is the science side of Cities & Knights and Academics the politics side.
export const PERKS = {
  athletics: { credit: 2, lockers: 1, haul: 2, donor: 2, labs: 2, rooms: 2, key: 2, title: 1, bus: 2, mentor: 2 },
  academics: { joe: 2, nobel: 1, transfer: 2, detour: 2, drill: 2, quiz: 2, scout: 3, bonfire: 2, homecoming: 2 },
  arts: { meet: 2, backstage: 2, truck: 6, rush: 2, flyers: 4, soldout: 2 },
};
export const PRIZES = ["nobel", "title"]; // worth a point, shown the moment they are drawn
const DECK_OF = Object.fromEntries(PROGRAMS.flatMap((k) => Object.keys(PERKS[k]).map((c) => [c, k])));

/* ---------- setting up ---------- */

export const newSeat = () => ({ pins: 0, prizes: [], perks: [], programs: { academics: 0, athletics: 0, arts: 0 } });
export const newWeek = (g) => ({
  rivalry: { step: 0, raids: 0 }, guards: {}, flags: {}, truck: null, event: null, asks: [], askId: 0, steps: [],
  decks: Object.fromEntries(PROGRAMS.map((k) => [k, shuffle(g, spread(PERKS[k]))])),
  fixed: null, fleet: [], meet: [], drawers: [], credit: false, freeUps: 0, sweep: false, chased: false,
});
// Games saved under the first Rivalry Week rules carry on under these: levels and pins stay, the rest starts fresh.
export function modernize(g) {
  for (const b of Object.values(g.buildings)) { delete b.guard; delete b.senior; delete b.paint; }
  g.players.forEach((p) => Object.assign(p, { ...newSeat(), pins: p.pins || 0, programs: p.programs, cards: { joe: 0, bus: 0, fair: 0, pass: 0 }, fresh: { joe: 0, bus: 0, fair: 0, pass: 0 }, honors: [] }));
  const { raids } = g.rivalry;
  Object.assign(g, newWeek(g), { deck: [], den: -1 });
  g.rivalry.raids = raids;
  return g;
}

/* ---------- reading the board ---------- */

export const level = (g, seat, k) => g.players[seat].programs?.[k] || 0;
const on = (g) => g.rivalry || fail("That is part of Rivalry Week.");
const guardNodes = (g, seat) => Object.keys(g.guards || {}).map(Number).filter((n) => g.guards[n].s === seat);
const ofRank = (g, seat, rank) => guardNodes(g, seat).filter((n) => g.guards[n].rank === rank).length;
export const lockersOf = (g, seat) => Object.values(g.buildings).filter((b) => b.s === seat && b.locker).length;
const flagAt = (g, node) => PROGRAMS.find((k) => g.flags?.[k]?.node === node);
const plain = (g, seat) => Object.keys(g.buildings).map(Number).filter((n) => g.buildings[n].s === seat && g.buildings[n].l === 2 && !flagAt(g, n)); // landmarks without a flagship
export const dutyOf = (g, seat) => guardNodes(g, seat).reduce((t, n) => t + (g.guards[n].on ? g.guards[n].rank : 0), 0); // what someone adds on game day
export const allGuards = (g) => g.players.reduce((t, _, i) => t + dutyOf(g, i), 0);
export const rivals = (g) => Object.values(g.buildings).filter((b) => b.l === 2).length; // one for every landmark on the map, flagships too
export const bonus = (g, seat) => { const p = g.players[seat]; return p.programs ? p.pins + p.prizes.length + 2 * PROGRAMS.filter((k) => g.flags[k]?.s === seat).length + (g.truck?.s === seat ? 1 : 0) : 0; };
export const exposed = (g, seat) => plain(g, seat); // what the rivals could take from someone

export const programCost = (g, seat, k) => Math.max(0, level(g, seat, k) + 1 - (g.credit && g.turn === seat ? 1 : 0));
export function programBlocked(g, seat, k) { // why it can't grow, cards aside
  const at = level(g, seat, k);
  if (at >= LEVELS) return "That program is as good as it gets.";
  if (!count(g, seat).landmark) return "You need a landmark to grow a program.";
  if (at >= 3 && g.flags[k]?.s !== seat && !plain(g, seat).length) return "Past level 3 you need a landmark that isn't a flagship yet.";
  return "";
}
export const canGrow = (g, seat, k) => !programBlocked(g, seat, k) && (g.players[seat].hand[PAYS[k]] || 0) >= programCost(g, seat, k);

// Where a guard can walk to along its owner's walks: empty corners, and corners held by others.
export function reach(g, from, seat) {
  const geo = geoOf(g), seen = new Set([from]), queue = [from], empty = [], held = [];
  while (queue.length) {
    const n = queue.shift();
    for (const e of geo.nodes[n].edges) {
      if (g.walks[e] !== seat) continue;
      const m = geo.edges[e].a === n ? geo.edges[e].b : geo.edges[e].a, b = g.buildings[m], q = g.guards[m];
      if (seen.has(m)) continue;
      seen.add(m);
      if ((b && b.s !== seat)) continue;
      if (q && q.s !== seat) { held.push(m); continue; }
      if (!b && !q) empty.push(m);
      queue.push(m);
    }
  }
  return { empty, held };
}
const ready = (g, n) => g.guards[n].on && g.guards[n].since < g.turns; // on duty since before this turn, and not used yet
export const sendTo = (g, n) => { const q = g.guards[n], r = reach(g, n, q.s); return [...r.empty, ...r.held.filter((m) => g.guards[m].rank < q.rank)]; };

export const guardSpots = {
  guard: (g, seat) => (ofRank(g, seat, 1) >= EACH_RANK ? [] : corners(g, seat)),
  promote: (g, seat) => guardNodes(g, seat).filter((n) => { const q = g.guards[n]; return q.rank < 3 && q.up !== g.turns && ofRank(g, seat, q.rank + 1) < EACH_RANK && (q.rank < 2 || level(g, seat, "academics") >= 3); }),
  duty: (g, seat) => guardNodes(g, seat).filter((n) => !g.guards[n].on),
  send: (g, seat) => guardNodes(g, seat).filter((n) => ready(g, n) && sendTo(g, n).length),
  chase: (g, seat) => (g.rivalry?.raids ? guardNodes(g, seat).filter((n) => ready(g, n) && geoOf(g).nodes[n].hexes.includes(g.robber)) : []),
  locker: (g, seat) => (!g.rivalry || lockersOf(g, seat) >= LOCKERS ? [] : Object.keys(g.buildings).map(Number).filter((n) => g.buildings[n].s === seat && g.buildings[n].l === 2 && !g.buildings[n].locker)),
};
const corners = (g, seat) => (g.rivalry ? geoOf(g).nodes.map((_, i) => i).filter((n) => !g.buildings[n] && !g.guards[n] && geoOf(g).nodes[n].edges.some((e) => g.walks[e] === seat)) : []);

export function promoteBlocked(g, node, seat) {
  const q = g.guards[node];
  if (q?.s !== seat) return "Pick one of your guards.";
  if (q.up === g.turns) return "You already promoted that guard this turn.";
  if (q.rank === 3) return "Captain is the highest rank.";
  if (q.rank === 2 && level(g, seat, "academics") < 3) return "Captains need Academics at level 3.";
  return "You already have two guards of the next rank.";
}

/* ---------- one thing after another ---------- */

// Some moves need answers before the game goes on: which landmark is lost, where a guard retreats to. Those wait in
// g.asks, several people can answer at once, and what comes after them waits in g.steps.
const ask = (g, seat, kind, more = {}) => g.asks.push({ id: ++g.askId, seat, kind, ...more });
export function flow(g) {
  g.phase = g.passing ? "passing" : "main"; // programs can grow in a passing period too
  const moot = (x) => !["gift", "loot"].includes(x.kind) && !options(g, x).length; // someone else's answer took the last choice
  for (;;) {
    g.asks = g.asks.filter((x) => !moot(x));
    if (g.asks.length || !g.steps.length) break;
    STEP[g.steps.shift()](g);
  }
  if (g.asks.length) g.phase = "ask";
}
const from = (g) => g.players.map((_, k) => (g.turn + k) % g.players.length); // everyone, starting with whose turn it is

export function rollWeek(g) { // the two dice are down, so the third one lands: rivals on half its faces, a program on the others
  g.event = pick(g, 2) ? "rivals" : PROGRAMS[pick(g, 3)];
  g.steps = ["event", "pay"];
}
const STEP = {
  event(g) {
    if (g.event === "rivals") {
      if (++g.rivalry.step >= STEPS) gameDay(g); else log(g, "step", { n: g.rivalry.step });
    } else for (const i of from(g)) if (level(g, i, g.event) && g.dice[0] <= level(g, i, g.event) + 1) draw(g, i, g.event);
  },
  pay(g) {
    const sum = g.dice[0] + g.dice[1];
    if (sum === 7) return seven(g);
    const paid = payOut(g, sum);
    if (sum === 8 && clap(g)) paid.add(g.turn);
    for (const i of from(g)) if (level(g, i, "athletics") >= 3 && !paid.has(i)) ask(g, i, "study"); // on everyone's rolls, not only your own
  },
  draws(g) { // a tie for most guards: one after the other, starting with whose turn it is
    const i = g.drawers.shift();
    if (g.drawers.length) g.steps.unshift("draws");
    if (i !== undefined) ask(g, i, "draw");
  },
};

function gameDay(g) {
  const each = g.players.map((_, i) => dutyOf(g, i)), guards = allGuards(g), need = rivals(g), held = guards >= need, most = Math.max(...each);
  let top = [], hit = [];
  if (held) {
    top = each.flatMap((n, i) => (n === most ? [i] : []));
    if (top.length === 1) g.players[top[0]].pins++;
  } else {
    const open = g.players.map((_, i) => i).filter((i) => plain(g, i).length), least = Math.min(...open.map((i) => each[i]));
    hit = open.filter((i) => each[i] === least);
  }
  g.rivalry = { step: 0, raids: g.rivalry.raids + 1 };
  for (const q of Object.values(g.guards)) q.on = false;
  log(g, "gameday", { held, guards, need, each, top, hit });
  if (top.length > 1) { g.drawers = from(g).filter((i) => top.includes(i)); g.steps.unshift("draws"); }
  for (const i of hit) { const at = plain(g, i); at.length > 1 ? ask(g, i, "lose") : wreck(g, i, at[0]); }
}
function wreck(g, seat, node) { // back to a dorm, and what was in it is gone
  g.buildings[node] = { s: seat, l: 1 };
  log(g, "wreck", { seat, node });
}

function raise(g, seat, name, node) {
  log(g, "flag", { seat, name, from: g.flags[name]?.s, node });
  g.flags[name] = { s: seat, node };
}

/* ---------- guards ---------- */

const free = (rank) => ({ rank, on: false, since: -1, up: -1 });
function retreat(g, from, guard) { // someone's guard has to leave its corner
  const to = reach(g, from, guard.s).empty;
  if (to.length > 1) return ask(g, guard.s, "retreat", { from, guard });
  if (to.length) g.guards[to[0]] = guard;
  log(g, "bumped", { seat: guard.s, to: to[0] });
}
function post(g, seat, rank, onDuty) { // a guard that comes for free, of this rank if there is one left
  if (ofRank(g, seat, rank) >= EACH_RANK) rank = 1;
  if (ofRank(g, seat, rank) >= EACH_RANK || !corners(g, seat).length) return;
  ask(g, seat, "post", { rank, on: onDuty });
}

export const WEEK = {
  guard(g, seat, { node }) {
    on(g); mustBuild(g, seat);
    if (ofRank(g, seat, 1) >= EACH_RANK) fail("You have two guards of this rank out. Promote one first.");
    if (!guardSpots.guard(g, seat).includes(node)) fail("Post a guard on an empty corner that one of your walks touches.");
    pay(g, seat, COST.guard);
    g.guards[node] = { s: seat, ...free(1) };
    g.stats[seat].guards++;
    log(g, "guard", { seat, node });
    updateLongest(g);
  },
  promote(g, seat, { node }) {
    on(g); mustBuild(g, seat);
    if (!guardSpots.promote(g, seat).includes(node)) fail(promoteBlocked(g, node, seat));
    const gratis = g.freeUps > 0 && g.phase === "main";
    if (gratis) g.freeUps--; else pay(g, seat, COST.promote);
    g.guards[node].rank++;
    g.guards[node].up = g.turns;
    if (g.freeUps && !guardSpots.promote(g, seat).length) g.freeUps = 0;
    log(g, "promote", { seat, node, rank: g.guards[node].rank });
  },
  duty(g, seat, { node }) {
    on(g); mustBuild(g, seat);
    if (!guardSpots.duty(g, seat).includes(node)) fail("Pick one of your guards who is off duty.");
    pay(g, seat, COST.duty);
    Object.assign(g.guards[node], { on: true, since: g.turns });
    log(g, "duty", { seat, node });
  },
  locker(g, seat, { node }) {
    on(g); mustBuild(g, seat);
    if (!guardSpots.locker(g, seat).includes(node)) fail("Lockers go in a landmark that has none. You can have three.");
    pay(g, seat, COST.locker);
    g.buildings[node].locker = true;
    log(g, "locker", { seat, node });
  },
  send(g, seat, { node, to }) {
    on(g); mustPhase(g, "main"); mustTurn(g, seat);
    const q = g.guards[node];
    if (!q || q.s !== seat || !ready(g, node)) fail("That guard has to be on duty since an earlier turn.");
    if (!sendTo(g, node).includes(to)) fail("Guards walk along your own walks, and only push away lower ranks.");
    const other = g.guards[to];
    delete g.guards[node];
    g.guards[to] = { ...q, on: false };
    log(g, "send", { seat, node, to });
    if (other) retreat(g, to, other);
    updateLongest(g);
    flow(g);
  },
  chase(g, seat, { node }) {
    on(g); mustPhase(g, "main"); mustTurn(g, seat);
    if (!g.rivalry.raids) fail("The Trojan stays put until the first game day.");
    if (!guardSpots.chase(g, seat).includes(node)) fail("That guard has to stand beside the Trojan, on duty since an earlier turn.");
    g.guards[node].on = false;
    g.back = "main"; g.phase = "robber"; g.chased = true;
    log(g, "chase", { seat, node });
  },
  program(g, seat, { name }) {
    on(g); mustBuild(g, seat);
    if (!PROGRAMS.includes(name)) fail("Pick one of the three programs.");
    const why = programBlocked(g, seat, name), p = g.players[seat];
    if (why) fail(why);
    pay(g, seat, { [PAYS[name]]: programCost(g, seat, name) });
    if (g.turn === seat) g.credit = false;
    const at = ++p.programs[name], flag = g.flags[name];
    log(g, "program", { seat, name, level: at });
    if (at < 4 || flag?.s === seat || (flag && (at < 5 || g.players[flag.s].programs[name] >= 5))) return;
    const at4 = plain(g, seat);
    if (at4.length === 1) return raise(g, seat, name, at4[0]);
    ask(g, seat, "flag", { name });
    flow(g);
  },
  meet(g, seat, { to, res }) { // after a Swap Meet card, once with each other player, whenever you like this turn
    on(g); mustPhase(g, "main"); mustTurn(g, seat);
    if (!g.meet?.includes(to)) fail("You can't swap with them this turn.");
    if (!RES.includes(res) || !g.players[seat].hand[res]) fail("Offer one of your resources.");
    g.meet.splice(g.meet.indexOf(to), 1);
    const kinds = GOODS.filter((r) => g.players[to].hand[r]);
    if (!kinds.length) return log(g, "nomeet", { seat, from: to });
    if (kinds.length === 1) return barter(g, seat, to, res, kinds[0]);
    ask(g, to, "barter", { to: seat, res });
    flow(g);
  },
  perk(g, seat, { card, at }) {
    on(g); mustTurn(g, seat);
    const p = g.players[seat], i = p.perks.indexOf(card), x = i >= 0 && DO[card];
    if (!x) fail("You don't have that card.");
    mustPhase(g, card === "key" ? "roll" : "main");
    const why = perkBlocked(g, seat, card);
    if (why) fail(why);
    if (x.pick === "dice" ? !(Array.isArray(at) && at.length === 2 && at.every((n) => Number.isInteger(n) && n >= 1 && n <= 6))
      : x.pick === "hexes" ? !(Array.isArray(at) && at.length === 2 && at[0] !== at[1] && at.every((n) => x.from(g, seat).includes(n)))
      : x.pick && !x.from(g, seat).includes(at)) fail("That card can't be played there.");
    p.perks.splice(i, 1);
    g.decks[DECK_OF[card]].unshift(card);
    g.stats[seat].perks++;
    log(g, "perkplay", { seat, card, ...(["seat", "card"].includes(x.pick) && { at }) });
    x.run(g, seat, at);
    if (g.phase === "main") flow(g);
  },
  toss(g, seat, { card }) { // over four in hand on your own turn: put one back
    on(g); mustPhase(g, "main"); mustTurn(g, seat);
    if (g.players[seat].perks.length <= PERK_LIMIT) fail("You only put a perk card back when you hold more than four.");
    putBack(g, seat, card);
  },
  skip(g, seat) { // leaves free walks or promotions unused
    mustPhase(g, "main"); mustTurn(g, seat);
    g.freeWalks = 0; if (g.rivalry) g.freeUps = 0;
  },
  pick(g, seat, answer) {
    mustPhase(g, "ask");
    const a = g.asks.find((x) => x.seat === seat);
    if (!a) fail("Nobody is waiting for you.");
    ANSWER[a.kind](g, a, answer);
    g.asks = g.asks.filter((x) => x !== a);
    updateLongest(g);
    flow(g);
  },
};

/* ---------- answers ---------- */

export function options(g, a) { // what can be picked. Cards out of a hand are checked by themselves
  switch (a.kind) {
    case "lose": case "flag": return plain(g, a.seat);
    case "retreat": return reach(g, a.from, a.seat).empty;
    case "pull": return guardNodes(g, a.seat);
    case "post": return corners(g, a.seat);
    case "draw": return PROGRAMS.filter((k) => (g.decks ? g.decks[k].length : g.decksN[k]));
    case "toss": return g.players[a.seat].perks;
    case "study": return RES.filter((r) => g.bank[r]);
    case "barter": return GOODS.filter((r) => g.players[a.seat].hand[r]);
    case "scout": return a.perks || g.players[a.from].perks;
    default: return [];
  }
}
const chosen = (g, a, { at }) => (options(g, a).includes(at) ? at : fail("Pick one of the choices."));
function handful(g, a, cards, seat) { // a.n cards out of someone's hand
  cards = clean(cards);
  if (total(cards) !== a.n) fail(`Choose exactly ${a.n} cards.`);
  if (!has(g.players[seat].hand, cards)) fail("Those cards aren't there.");
  return cards;
}
const ANSWER = {
  lose: (g, a, x) => wreck(g, a.seat, chosen(g, a, x)),
  flag: (g, a, x) => raise(g, a.seat, a.name, chosen(g, a, x)),
  retreat: (g, a, x) => { const to = chosen(g, a, x); g.guards[to] = a.guard; log(g, "bumped", { seat: a.seat, to }); },
  pull: (g, a, x) => { const n = chosen(g, a, x); transfer(g, a.by, n); },
  post: (g, a, x) => {
    if (x.skip) return;
    g.guards[chosen(g, a, x)] = { s: a.seat, ...free(a.rank), on: a.on };
    log(g, "guard", { seat: a.seat, node: x.at });
  },
  draw: (g, a, x) => draw(g, a.seat, chosen(g, a, x)),
  toss: (g, a, x) => putBack(g, a.seat, chosen(g, a, x)),
  study: (g, a, x) => { const r = chosen(g, a, x); take(g, a.seat, { [r]: 1 }); },
  gift: (g, a, x) => hand(g, a.seat, a.to, handful(g, a, x.cards, a.seat)),
  loot: (g, a, x) => hand(g, a.from, a.seat, handful(g, a, x.cards, a.from)),
  barter: (g, a, x) => barter(g, a.to, a.seat, a.res, chosen(g, a, x)),
  scout: (g, a, x) => {
    if (x.skip) return; // looking is enough
    const card = chosen(g, a, x), theirs = g.players[a.from].perks;
    theirs.splice(theirs.indexOf(card), 1);
    g.players[a.seat].perks.push(card);
    log(g, "scouted", { seat: a.seat, from: a.from, secret: { seats: [a.seat, a.from], card } });
  },
};

/* ---------- perk cards ---------- */

function draw(g, seat, k) {
  const card = g.decks[k].pop(), p = g.players[seat];
  if (!card) return;
  if (PRIZES.includes(card)) { p.prizes.push(card); return log(g, "prize", { seat, card }); }
  p.perks.push(card);
  log(g, "perk", { seat, program: k, secret: { seats: [seat], card } });
  if (p.perks.length > PERK_LIMIT && seat !== g.turn) ask(g, seat, "toss"); // on your own turn you may play one instead
}
function putBack(g, seat, card) {
  const { perks } = g.players[seat], i = perks.indexOf(card);
  if (i < 0) fail("You don't have that card.");
  perks.splice(i, 1);
  g.decks[DECK_OF[card]].unshift(card);
  log(g, "toss", { seat });
}
function take(g, seat, want) { // from the bank, as much as it still has
  const got = Object.fromEntries(Object.entries(want).map(([r, n]) => [r, Math.min(n, g.bank[r])]));
  move(g, g.bank, g.players[seat].hand, got);
  gain(g, seat, "card", got);
  log(g, "took", { seat, cards: got });
}
function hand(g, from, to, cards) { // cards one player has to give another
  move(g, g.players[from].hand, g.players[to].hand, cards);
  gain(g, to, "card", cards); lose(g, from, "card", cards);
  log(g, "gift", { seat: to, from, n: total(cards), secret: { seats: [from, to], cards } });
}
function barter(g, seat, from, res, good) {
  if (!g.players[seat].hand[res]) return; // ran out before everyone was served
  const give = { [res]: 1 }, want = { [good]: 1 }, a = g.players[seat].hand, b = g.players[from].hand;
  move(g, a, b, give); move(g, b, a, want);
  gain(g, seat, "card", want); lose(g, seat, "card", give); gain(g, from, "card", give); lose(g, from, "card", want);
  log(g, "trade", { seat, with: from, give, want });
}
function transfer(g, to, node) { // a guard changes sides
  const q = g.guards[node];
  delete g.guards[node];
  log(g, "left", { seat: q.s, node });
  post(g, to, q.rank, q.on);
}
const demand = (g, seat, want) => { // the same cards from everyone, as far as they have them
  const got = {};
  g.players.forEach((q, i) => {
    if (i === seat) return;
    for (const r in want) {
      const n = Math.min(want[r], q.hand[r]);
      move(g, q.hand, g.players[seat].hand, { [r]: n });
      lose(g, i, "card", { [r]: n });
      got[r] = (got[r] || 0) + n;
    }
  });
  gain(g, seat, "card", got);
  log(g, "took", { seat, cards: got, all: true });
};

const others = (g, seat, ok) => g.players.map((_, i) => i).filter((i) => i !== seat && ok(i));
const ahead = (g, seat) => others(g, seat, (i) => openPoints(g, i) > openPoints(g, seat) && handSize(g.players[i]) > 0);
const level2 = (g, seat) => others(g, seat, (i) => openPoints(g, i) >= openPoints(g, seat) && handSize(g.players[i]) > 1);
const beside = (g, seat, res) => g.hexes.map((_, i) => i).filter((i) => (!res || g.hexes[i].res === res) && geoOf(g).hexes[i].nodes.some((n) => g.buildings[n]?.s === seat));
const perksOf = (p) => p.perksN ?? p.perks.length;
export function openWalks(g) { // walks that lead nowhere yet: nothing of their owner's at one end
  const geo = geoOf(g);
  return Object.keys(g.walks).map(Number).filter((e) => [geo.edges[e].a, geo.edges[e].b].some((n) => g.buildings[n]?.s !== g.walks[e] && g.guards[n]?.s !== g.walks[e] && !geo.nodes[n].edges.some((f) => f !== e && g.walks[f] === g.walks[e])));
}
const noWalk = (g, seat) => (g.freeWalks || count(g, seat).walk >= LIMIT.walk || !spots.walk(g, seat).length ? "You have nowhere to put a walk." : "");
const early = (g) => (g.rivalry.raids ? "" : "The Trojan stays put until the first game day.");

// pick: what the card needs to know. from: the choices. none: what to say when there are none. why: any other reason it can't be played.
const DO = {
  credit: { why: (g) => (g.credit ? "Your next level is already cheaper." : ""), run: (g) => { g.credit = true; } },
  lockers: { pick: "node", from: (g, s) => guardSpots.locker(g, s), none: "You have no landmark that needs lockers.", run: (g, s, node) => { g.buildings[node].locker = true; log(g, "locker", { seat: s, node }); } },
  haul: { why: (g, s) => (beside(g, s, "books").length ? "" : "You have no building on a Books hex."), run: (g, s) => take(g, s, { books: 2 * beside(g, s, "books").length }) },
  labs: { why: (g, s) => (beside(g, s, "research").length ? "" : "You have no building on a Research hex."), run: (g, s) => take(g, s, { research: 2 * beside(g, s, "research").length }) },
  donor: { pick: "node", from: (g, s) => (count(g, s).landmark < LIMIT.landmark ? spots.landmark(g, s) : []), none: "You have no dorm to turn into a landmark.", why: (g, s) => (has(g.players[s].hand, COST.donor) ? "" : "You need 2 Research and 1 Books."),
    run: (g, s, node) => { pay(g, s, COST.donor); g.buildings[node].l = 2; log(g, "landmark", { seat: s, node }); } },
  rooms: { pick: "hexes", from: (g) => g.hexes.map((_, i) => i).filter((i) => ![0, 2, 6, 8, 12].includes(g.hexes[i].num)), run: (g, s, [a, b]) => { [g.hexes[a].num, g.hexes[b].num] = [g.hexes[b].num, g.hexes[a].num]; log(g, "rooms", { seat: s, a, b }); } },
  key: { pick: "dice", run: (g, s, d) => { g.fixed = d; } },
  bus: { why: noWalk, run: (g, s) => { g.freeWalks = Math.min(2, LIMIT.walk - count(g, s).walk); } },
  mentor: { why: (g, s) => (guardSpots.promote(g, s).length ? "" : "You have no guard to promote."), run: (g, s) => { g.freeUps += 2; } },
  joe: { why: early, run: (g) => { g.sweep = true; g.back = "main"; g.phase = "robber"; } },
  transfer: { pick: "seat", from: (g, s) => others(g, s, (i) => guardNodes(g, i).length), none: "Nobody else has a guard.", run: (g, s, i) => { const at = guardNodes(g, i); at.length > 1 ? ask(g, i, "pull", { by: s }) : transfer(g, s, at[0]); updateLongest(g); } },
  detour: { pick: "edge", from: openWalks, none: "Every walk leads somewhere.", run: (g, s, e) => {
    const owner = g.walks[e];
    delete g.walks[e];
    log(g, "detour", { seat: s, from: owner, edge: e });
    updateLongest(g);
    if (owner === s && spots.walk(g, s).length) g.freeWalks++;
  } },
  drill: { pick: "node", from: (g, s) => Object.keys(g.guards).map(Number).filter((n) => g.guards[n].s !== s && geoOf(g).nodes[n].edges.some((e) => g.walks[e] === s)), none: "No other guard stands on your walks.",
    run: (g, s, n) => { const q = g.guards[n]; delete g.guards[n]; retreat(g, n, q); updateLongest(g); } },
  quiz: { why: (g, s) => (level2(g, s).length ? "" : "Nobody with as many points as you has cards to give up."), run: (g, s) => {
    g.discard = Object.fromEntries(level2(g, s).map((i) => [i, Math.floor(handSize(g.players[i]) / 2)]));
    g.after = "main"; g.phase = "discard";
  } },
  scout: { pick: "seat", from: (g, s) => others(g, s, (i) => perksOf(g.players[i])), none: "Nobody else has a perk card.", run: (g, s, i) => ask(g, s, "scout", { from: i }) },
  bonfire: { why: (g, s) => (guardSpots.duty(g, s).length ? "" : "You have no guard off duty."), run: (g, s) => { for (const n of guardSpots.duty(g, s)) { Object.assign(g.guards[n], { on: true, since: g.turns }); } } },
  homecoming: { why: (g, s) => (ahead(g, s).length ? "" : "Nobody with more points than you has cards."), run: (g, s) => {
    for (const i of ahead(g, s)) { const h = g.players[i].hand, n = total(h); n <= 2 ? hand(g, i, s, { ...h }) : ask(g, i, "gift", { to: s, n: 2 }); }
  } },
  meet: { run: (g, s) => { g.meet = [...(g.meet || []), ...from(g).filter((i) => i !== s)]; } },
  backstage: { pick: "seat", from: ahead, none: "Nobody with more points than you has cards.", run: (g, s, i) => ask(g, s, "loot", { from: i, n: Math.min(2, total(g.players[i].hand)) }) },
  truck: { pick: "hex", from: (g, s) => beside(g, s), none: "You have no building to park beside.", run: (g, s, hex) => { g.truck = { s, hex }; log(g, "truck", { seat: s, hex }); } },
  rush: { pick: "card", from: (g) => ALL.filter((r) => !g.fleet?.includes(r)), run: (g, s, r) => { g.fleet = [].concat(g.fleet || [], r); } },
  flyers: { pick: "card", from: () => RES, run: (g, s, r) => demand(g, s, { [r]: 2 }) },
  soldout: { pick: "card", from: () => GOODS, run: (g, s, r) => demand(g, s, { [r]: 1 }) },
};
export const perkPick = (card) => DO[card]?.pick || null;
export const perkFrom = (g, seat, card) => DO[card].from?.(g, seat) || [];
export function perkBlocked(g, seat, card) { // why it would do nothing right now
  const x = DO[card];
  return x.why?.(g, seat) || (x.none && !x.from(g, seat).length ? x.none : "");
}

// What one seat may know of a choice: everything about its own, and only who is being asked otherwise.
export const seen = (g, a, seat) => (a.seat !== seat ? { id: a.id, seat: a.seat, kind: a.kind }
  : { ...a, ...(a.kind === "scout" && { perks: g.players[a.from].perks }), ...(a.kind === "loot" && { hand: g.players[a.from].hand }) });

// Can this seat still do something this turn without trading first?
export const canAct = (g, seat) => PROGRAMS.some((k) => canGrow(g, seat, k)) || ["guard", "promote", "duty", "locker"].some((k) => has(g.players[seat].hand, COST[k]) && guardSpots[k](g, seat).length > 0);
