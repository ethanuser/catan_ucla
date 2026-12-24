// The rules. A game is one plain JSON object; apply(g, seat, action) changes it or throws with a
// message fit to show the player. No DOM, no network, so the server, bots, tests and page share it.
import { geometry, sizeFor } from "./board.js";
import { PLACES, CAMPUS } from "./places.js";

export const RES = ["coffee", "spirit", "swipes", "books", "research"];
export const COST = {
  walk: { coffee: 1, spirit: 1 },
  dorm: { coffee: 1, spirit: 1, swipes: 1, books: 1 },
  landmark: { research: 3, books: 2 },
  card: { research: 1, swipes: 1, books: 1 },
};
export const LIMIT = { walk: 15, dorm: 5, landmark: 4 };
export const HONORS = ["natty", "nobel", "spring", "pyramid", "bear"]; // the five one-point cards

const TOKENS = {
  S: { 2: 1, 3: 2, 4: 2, 5: 2, 6: 2, 8: 2, 9: 2, 10: 2, 11: 2, 12: 1 },
  M: { 2: 2, 3: 3, 4: 3, 5: 3, 6: 3, 8: 3, 9: 3, 10: 3, 11: 3, 12: 2 },
  L: { 2: 2, 3: 4, 4: 5, 5: 5, 6: 5, 8: 5, 9: 5, 10: 5, 11: 4, 12: 2 },
};
const TILES = {
  S: { coffee: 3, spirit: 4, swipes: 4, books: 4, research: 3, construction: 1 },
  M: { coffee: 5, spirit: 6, swipes: 6, books: 6, research: 5, construction: 2 },
  L: { coffee: 8, spirit: 9, swipes: 9, books: 9, research: 7, construction: 2 },
};
const STOPS = {
  S: ["any", "any", "any", "any", ...RES],
  M: ["any", "any", "any", "any", "any", "swipes", ...RES],
  L: ["any", "any", "any", "any", "any", "any", "swipes", "spirit", ...RES],
};
const DECK = {
  S: { joe: 14, bus: 2, fair: 2, pass: 2 },
  M: { joe: 20, bus: 3, fair: 3, pass: 3 },
  L: { joe: 26, bus: 4, fair: 4, pass: 4 },
};
const BANK = { S: 19, M: 24, L: 30 };

export const DEFAULTS = { map: "campus", points: 10, clap: true, friendly: false, passing: false };

/* ---------- small helpers ---------- */

const fail = (msg) => { throw new Error(msg); };
export const total = (hand) => RES.reduce((n, r) => n + (hand[r] || 0), 0);
export const has = (hand, cost) => RES.every((r) => (hand[r] || 0) >= (cost[r] || 0));
export const pips = (num) => (num ? 6 - Math.abs(7 - num) : 0);
const empty = () => Object.fromEntries(RES.map((r) => [r, 0]));

function rand(g) { // mulberry32, state kept in the game so a seed replays exactly
  g.rng = (g.rng + 0x6d2b79f5) >>> 0;
  let t = g.rng;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const pick = (g, n) => Math.floor(rand(g) * n);
function shuffle(g, a) {
  for (let i = a.length - 1; i > 0; i--) {
    const j = pick(g, i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
const spread = (counts) => Object.entries(counts).flatMap(([k, n]) => Array(n).fill(k));

// Cards only ever come from input as {res: count}; keep whole, positive, known entries.
function clean(cards) {
  const out = empty();
  for (const r of RES) {
    const n = Number(cards?.[r] || 0);
    if (!Number.isInteger(n) || n < 0 || n > 99) fail("That is not a valid number of cards.");
    out[r] = n;
  }
  return out;
}

function log(g, t, data = {}) {
  g.events.push({ id: ++g.eventId, t, ...data });
  if (g.events.length > 80) g.events.splice(0, g.events.length - 80);
}

function move(g, from, to, cards) {
  for (const r of RES) {
    const n = cards[r] || 0;
    from[r] -= n;
    to[r] += n;
  }
}

/* ---------- setting up ---------- */

export function create({ players, opts = {}, seed }) {
  const n = players.length;
  if (n < 2 || n > 8) fail("The game needs 2 to 8 seats.");
  const size = sizeFor(n);
  const geo = geometry(size);
  const g = {
    size, opts: { ...DEFAULTS, ...opts }, rng: seed >>> 0, eventId: 0, events: [],
    hexes: [], stops: [], robber: 0, buildings: {}, walks: {},
    bank: Object.fromEntries(RES.map((r) => [r, BANK[size]])),
    deck: [], phase: "setup", turn: 0, round: 1, dice: null, rolls: Array(13).fill(0),
    players: players.map((p) => ({
      name: p.name, color: p.color, hand: empty(),
      cards: { joe: 0, bus: 0, fair: 0, pass: 0 }, fresh: { joe: 0, bus: 0, fair: 0, pass: 0 },
      honors: [], joes: 0, walk: 0, raised: false,
    })),
    den: -1, longest: -1, played: false, freeWalks: 0, back: "main",
    discard: {}, victims: [], offers: [], offerId: 0, offered: 0, passing: null, winner: -1,
  };

  // Hexes: either the real campus, or a random draw of places in random spots.
  let ids = CAMPUS[size];
  if (g.opts.map === "shuffle") {
    ids = [];
    for (const [res, count] of Object.entries(TILES[size])) {
      ids.push(...shuffle(g, Object.keys(PLACES).filter((id) => PLACES[id].res === res)).slice(0, count));
    }
    shuffle(g, ids);
  }
  g.hexes = ids.map((place) => ({ place, res: PLACES[place].res, num: 0 }));
  placeNumbers(g, geo, TOKENS[size]);
  g.robber = g.hexes.findIndex((h) => h.res === "construction");

  g.stops = shuffle(g, [...STOPS[size]]);
  g.deck = shuffle(g, [...spread(DECK[size]), ...HONORS]);

  g.first = pick(g, n);
  g.turn = g.first;
  g.setup = { i: 0, step: "dorm", node: -1 };
  log(g, "start", { seat: g.first });
  return g;
}

// 6 and 8 never touch, and equal numbers are kept apart when the draw allows it.
function placeNumbers(g, geo, counts) {
  const open = g.hexes.map((h, i) => i).filter((i) => g.hexes[i].res !== "construction");
  const hot = [...Array(counts[6]).fill(6), ...Array(counts[8]).fill(8)];
  const rest = spread(counts).map(Number).filter((n) => n !== 6 && n !== 8);
  for (let tries = 0; ; tries++) {
    for (const i of open) g.hexes[i].num = 0;
    const spots = shuffle(g, [...open]);
    const reds = [];
    for (const i of spots) {
      if (reds.length < hot.length && !geo.hexes[i].near.some((j) => reds.includes(j))) reds.push(i);
    }
    if (reds.length < hot.length) continue;
    shuffle(g, hot).forEach((n, k) => (g.hexes[reds[k]].num = n));
    shuffle(g, rest);
    let k = 0;
    for (const i of spots) if (!g.hexes[i].num) g.hexes[i].num = rest[k++];
    const twins = open.some((i) => geo.hexes[i].near.some((j) => g.hexes[j].num === g.hexes[i].num));
    if (!twins || tries > 300) return;
  }
}

/* ---------- reading the board ---------- */

export const geoOf = (g) => geometry(g.size);

export function count(g, seat) {
  let dorm = 0, landmark = 0, walk = 0;
  for (const b of Object.values(g.buildings)) if (b.s === seat) b.l === 2 ? landmark++ : dorm++;
  for (const s of Object.values(g.walks)) if (s === seat) walk++;
  return { dorm, landmark, walk };
}

export function openPoints(g, seat) {
  const c = count(g, seat);
  return c.dorm + 2 * c.landmark + (g.den === seat ? 2 : 0) + (g.longest === seat ? 2 : 0);
}
export const points = (g, seat) => openPoints(g, seat) + (g.players[seat].honors?.length || 0);

export function canDorm(g, node, seat) { // seat undefined: setup, no walk needed
  const n = geoOf(g).nodes[node];
  if (!n || g.buildings[node] || n.near.some((m) => g.buildings[m])) return false;
  return seat === undefined || n.edges.some((e) => g.walks[e] === seat);
}

export function canWalk(g, edge, seat) {
  const geo = geoOf(g), e = geo.edges[edge];
  if (!e || g.walks[edge] !== undefined) return false;
  if (g.phase === "setup") return e.a === g.setup.node || e.b === g.setup.node;
  return [e.a, e.b].some((n) => {
    const b = g.buildings[n];
    if (b) return b.s === seat;
    return geo.nodes[n].edges.some((f) => f !== edge && g.walks[f] === seat);
  });
}

export const spots = {
  dorm: (g, seat) => geoOf(g).nodes.map((_, i) => i).filter((i) => canDorm(g, i, g.phase === "setup" ? undefined : seat)),
  walk: (g, seat) => geoOf(g).edges.map((_, i) => i).filter((i) => canWalk(g, i, seat)),
  landmark: (g, seat) => Object.keys(g.buildings).map(Number).filter((i) => g.buildings[i].s === seat && g.buildings[i].l === 1),
};

export function rate(g, seat, res) {
  let best = 4;
  const geo = geoOf(g);
  for (const [n, b] of Object.entries(g.buildings)) {
    if (b.s !== seat || geo.nodes[n].port < 0) continue;
    const kind = g.stops[geo.nodes[n].port];
    if (kind === res) return 2;
    if (kind === "any") best = 3;
  }
  return best;
}

export function longestWalk(g, seat) {
  const geo = geoOf(g);
  const mine = Object.keys(g.walks).map(Number).filter((e) => g.walks[e] === seat);
  const used = new Set();
  let best = 0;
  const go = (node, len) => {
    if (len > best) best = len;
    const b = g.buildings[node];
    if (len && b && b.s !== seat) return; // someone else's building cuts the walk
    for (const e of geo.nodes[node].edges) {
      if (g.walks[e] !== seat || used.has(e)) continue;
      used.add(e);
      go(geo.edges[e].a === node ? geo.edges[e].b : geo.edges[e].a, len + 1);
      used.delete(e);
    }
  };
  for (const e of mine) { go(geo.edges[e].a, 0); go(geo.edges[e].b, 0); }
  return best;
}

// Friendly Trojan: hexes that would hurt someone still on their two starting points are off limits.
export function canRob(g, hex, seat) {
  if (hex === g.robber || !g.hexes[hex]) return false;
  if (!g.opts.friendly) return true;
  const safe = (h) => h !== g.robber && geoOf(g).hexes[h].nodes.every((n) => {
    const b = g.buildings[n];
    return !b || b.s === seat || openPoints(g, b.s) > 2;
  });
  return safe(hex) || !g.hexes.some((_, h) => safe(h));
}

export function victimsAt(g, hex, seat) {
  const out = new Set();
  for (const n of geoOf(g).hexes[hex].nodes) {
    const b = g.buildings[n];
    if (b && b.s !== seat && handSize(g.players[b.s]) > 0) out.add(b.s);
  }
  return [...out];
}
export const handSize = (p) => p.handN ?? total(p.hand);

// Whose move is the game waiting on?
export function waiting(g) {
  if (g.phase === "over") return [];
  if (g.phase === "discard") return Object.keys(g.discard).map(Number);
  if (g.phase === "passing") return [g.passing.seat];
  return [g.turn];
}

export function canAfford(g, seat, what) {
  return has(g.players[seat].hand, COST[what]);
}

// Could this seat build anything at all right now? Used to skip empty passing periods.
export function canBuildSomething(g, seat) {
  const c = count(g, seat);
  return (canAfford(g, seat, "card") && g.deck.length > 0)
    || (canAfford(g, seat, "landmark") && c.landmark < LIMIT.landmark && c.dorm > 0)
    || (canAfford(g, seat, "dorm") && c.dorm < LIMIT.dorm && spots.dorm(g, seat).length > 0)
    || (canAfford(g, seat, "walk") && c.walk < LIMIT.walk && spots.walk(g, seat).length > 0);
}

/* ---------- actions ---------- */

const mustTurn = (g, seat) => { if (g.turn !== seat) fail("It is not your turn."); };
const mustPhase = (g, ...ok) => { if (!ok.includes(g.phase)) fail("You can't do that right now."); };

// Building happens on your turn, or in a passing period that is yours.
function mustBuild(g, seat) {
  if (g.phase === "passing") { if (g.passing.seat !== seat) fail("It is someone else's passing period."); return; }
  mustPhase(g, "main");
  mustTurn(g, seat);
}

function pay(g, seat, cost) {
  const p = g.players[seat];
  if (!has(p.hand, cost)) fail("You don't have the cards for that.");
  move(g, p.hand, g.bank, cost);
}

const ACTIONS = {
  walk(g, seat, { edge }) {
    if (g.phase === "setup") {
      mustTurn(g, seat);
      if (g.setup.step !== "walk") fail("Place your dorm first.");
      if (!canWalk(g, edge, seat)) fail("The walk has to touch the dorm you just placed.");
      g.walks[edge] = seat;
      log(g, "walk", { seat, edge });
      return nextSetup(g);
    }
    mustBuild(g, seat);
    if (count(g, seat).walk >= LIMIT.walk) fail("You have used all 15 of your walks.");
    if (!canWalk(g, edge, seat)) fail("A walk has to connect to your own.");
    const free = g.freeWalks > 0 && g.phase === "main";
    if (free) g.freeWalks--;
    else pay(g, seat, COST.walk);
    g.walks[edge] = seat;
    log(g, "walk", { seat, edge, free });
    if (g.freeWalks && (count(g, seat).walk >= LIMIT.walk || !spots.walk(g, seat).length)) g.freeWalks = 0;
    updateLongest(g);
  },

  dorm(g, seat, { node }) {
    if (g.phase === "setup") {
      mustTurn(g, seat);
      if (g.setup.step !== "dorm") fail("Now place a walk.");
      if (!canDorm(g, node)) fail("Too close to another building. Leave a gap of two.");
      g.buildings[node] = { s: seat, l: 1 };
      g.setup.node = node;
      g.setup.step = "walk";
      log(g, "dorm", { seat, node });
      if (g.setup.i >= g.players.length) { // the second dorm pays out its places
        const list = [];
        for (const h of geoOf(g).nodes[node].hexes) {
          const { res } = g.hexes[h];
          if (res === "construction") continue;
          move(g, g.bank, g.players[seat].hand, { [res]: 1 });
          list.push({ hex: h, seat, res, n: 1 });
        }
        if (list.length) log(g, "yield", { list, setup: true });
      }
      return;
    }
    mustBuild(g, seat);
    if (count(g, seat).dorm >= LIMIT.dorm) fail("All 5 dorms are on the board. Upgrade one to a landmark first.");
    if (!canDorm(g, node, seat)) fail("A dorm needs your walk beside it and a gap of two from other buildings.");
    pay(g, seat, COST.dorm);
    g.buildings[node] = { s: seat, l: 1 };
    log(g, "dorm", { seat, node });
    updateLongest(g);
  },

  landmark(g, seat, { node }) {
    mustBuild(g, seat);
    if (count(g, seat).landmark >= LIMIT.landmark) fail("All 4 of your landmarks are built.");
    const b = g.buildings[node];
    if (!b || b.s !== seat || b.l !== 1) fail("A landmark replaces one of your dorms.");
    pay(g, seat, COST.landmark);
    b.l = 2;
    log(g, "landmark", { seat, node });
  },

  buy(g, seat) {
    mustBuild(g, seat);
    if (!g.deck.length) fail("The BruinCard deck is empty.");
    pay(g, seat, COST.card);
    const p = g.players[seat], card = g.deck.pop();
    if (HONORS.includes(card)) p.honors.push(card);
    else { p.cards[card]++; p.fresh[card]++; }
    log(g, "buy", { seat, secret: { seats: [seat], card } });
  },

  roll(g, seat) {
    mustTurn(g, seat);
    mustPhase(g, "roll");
    const d = [1 + pick(g, 6), 1 + pick(g, 6)], sum = d[0] + d[1];
    g.dice = d;
    g.rolls[sum]++;
    log(g, "roll", { seat, d });
    g.phase = "main";
    if (sum === 7) {
      g.discard = {};
      g.players.forEach((p, i) => { const n = total(p.hand); if (n > 7) g.discard[i] = Math.floor(n / 2); });
      g.back = "main";
      g.phase = Object.keys(g.discard).length ? "discard" : "robber";
      return;
    }
    payOut(g, sum);
    if (sum === 8 && g.opts.clap && g.bank.spirit > 0) {
      move(g, g.bank, g.players[seat].hand, { spirit: 1 });
      log(g, "clap", { seat });
    }
  },

  discard(g, seat, { cards }) {
    mustPhase(g, "discard");
    const need = g.discard[seat];
    if (!need) fail("You don't need to discard.");
    cards = clean(cards);
    if (total(cards) !== need) fail(`Choose exactly ${need} cards.`);
    if (!has(g.players[seat].hand, cards)) fail("You don't have those cards.");
    move(g, g.players[seat].hand, g.bank, cards);
    delete g.discard[seat];
    log(g, "discard", { seat, n: need });
    if (!Object.keys(g.discard).length) g.phase = "robber";
  },

  robber(g, seat, { hex }) {
    mustTurn(g, seat);
    mustPhase(g, "robber");
    if (hex === g.robber) fail("The Trojan has to move somewhere new.");
    if (!canRob(g, hex, seat)) fail("Friendly Trojan is on: that would hit someone with only 2 points.");
    g.robber = hex;
    log(g, "robber", { seat, hex });
    const v = victimsAt(g, hex, seat);
    if (v.length > 1) { g.victims = v; g.phase = "steal"; return; }
    if (v.length) steal(g, seat, v[0]);
    g.phase = g.back;
  },

  steal(g, seat, { from }) {
    mustTurn(g, seat);
    mustPhase(g, "steal");
    if (!g.victims.includes(from)) fail("You can't take from them.");
    steal(g, seat, from);
    g.victims = [];
    g.phase = g.back;
  },

  play(g, seat, { card, res, take }) {
    mustTurn(g, seat);
    const p = g.players[seat];
    if (card === "joe") mustPhase(g, "roll", "main");
    else mustPhase(g, "main");
    if (g.played) fail("Only one BruinCard per turn.");
    if (!(p.cards[card] > 0)) fail("You don't have that card.");
    if (p.cards[card] - p.fresh[card] < 1) fail("You bought that this turn. Play it next turn.");
    if (card === "pass" && !RES.includes(res)) fail("Name a resource.");
    if (card === "fair") {
      take = clean(take);
      if (total(take) !== Math.min(2, total(g.bank))) fail("Take exactly 2 cards.");
      if (!has(g.bank, take)) fail("The bank is out of that.");
    }
    if (card === "bus" && (count(g, seat).walk >= LIMIT.walk || !spots.walk(g, seat).length)) fail("You have nowhere to put a walk.");
    p.cards[card]--;
    g.played = true;
    log(g, "play", { seat, card, res: card === "pass" ? res : undefined });

    if (card === "joe") {
      p.joes++;
      if (p.joes >= 3 && (g.den < 0 || p.joes > g.players[g.den].joes) && g.den !== seat) {
        g.den = seat;
        log(g, "den", { seat });
      }
      g.back = g.phase;
      g.phase = "robber";
    } else if (card === "bus") {
      g.freeWalks = Math.min(2, LIMIT.walk - count(g, seat).walk);
    } else if (card === "fair") {
      move(g, g.bank, p.hand, take);
      log(g, "took", { seat, cards: take });
    } else {
      let n = 0;
      g.players.forEach((q, i) => {
        if (i === seat) return;
        const k = q.hand[res];
        n += k;
        move(g, q.hand, p.hand, { [res]: k });
      });
      log(g, "took", { seat, cards: { [res]: n }, all: true });
    }
  },

  bank(g, seat, { give, get }) {
    mustTurn(g, seat);
    mustPhase(g, "main");
    if (!RES.includes(give) || !RES.includes(get) || give === get) fail("Pick two different resources.");
    const r = rate(g, seat, give), p = g.players[seat];
    if (p.hand[give] < r) fail(`You need ${r} of those to swap.`);
    if (!g.bank[get]) fail("The bank is out of that.");
    move(g, p.hand, g.bank, { [give]: r });
    move(g, g.bank, p.hand, { [get]: 1 });
    log(g, "bank", { seat, give, get, n: r });
  },

  offer(g, seat, { give, want }) {
    mustPhase(g, "main");
    give = clean(give);
    want = clean(want);
    if (!total(give) || !total(want)) fail("Both sides have to put something in.");
    if (RES.some((r) => give[r] && want[r])) fail("You can't trade a card for the same card.");
    if (!has(g.players[seat].hand, give)) fail("You don't have those cards.");
    g.offers = g.offers.filter((o) => o.from !== seat);
    const to = {};
    if (seat === g.turn) g.players.forEach((_, i) => { if (i !== seat) to[i] = "wait"; });
    else to[g.turn] = "wait"; // off turn you can only deal with whoever's turn it is
    g.offers.push({ id: ++g.offerId, from: seat, give, want, to });
    if (seat === g.turn) g.offered++;
    log(g, "offer", { seat, give, want });
  },

  answer(g, seat, { id, yes }) {
    mustPhase(g, "main");
    const o = g.offers.find((x) => x.id === id);
    if (!o || !(seat in o.to)) fail("That offer is gone.");
    if (yes && !has(g.players[seat].hand, o.want)) fail("You don't have those cards.");
    o.to[seat] = yes ? "yes" : "no";
    if (yes && o.from !== g.turn) return swap(g, o, seat);
    if (!yes && o.from !== g.turn) g.offers = g.offers.filter((x) => x !== o);
  },

  deal(g, seat, { id, with: other }) {
    mustPhase(g, "main");
    mustTurn(g, seat);
    const o = g.offers.find((x) => x.id === id && x.from === seat);
    if (!o || o.to[other] !== "yes") fail("They haven't said yes to that.");
    swap(g, o, other);
  },

  cancel(g, seat, { id }) {
    g.offers = g.offers.filter((o) => !(o.id === id && o.from === seat));
  },

  raise(g, seat, { on }) {
    if (!g.opts.passing) fail("Passing periods are turned off for this game.");
    if (g.players.length < 5) fail("Passing periods are for games of 5 or more.");
    if (g.turn === seat && g.phase !== "passing") fail("It's already your turn.");
    g.players[seat].raised = !!on;
  },

  end(g, seat) {
    if (g.phase === "passing") {
      if (g.passing.seat !== seat) fail("It is someone else's passing period.");
      return nextPassing(g);
    }
    mustTurn(g, seat);
    mustPhase(g, "main");
    g.offers = [];
    g.freeWalks = 0;
    const n = g.players.length, queue = [];
    if (n >= 5) {
      for (let k = 1; k < n; k++) {
        const s = (seat + k) % n;
        if (g.players[s].raised && canBuildSomething(g, s)) queue.push(s);
      }
    }
    g.passing = { seat: -1, queue };
    nextPassing(g);
  },
};

function nextPassing(g) {
  const { queue, seat } = g.passing;
  if (seat >= 0) g.players[seat].raised = false;
  while (queue.length) {
    const s = queue.shift();
    if (!canBuildSomething(g, s)) { g.players[s].raised = false; continue; }
    g.phase = "passing";
    g.passing = { seat: s, queue };
    log(g, "passing", { seat: s });
    return;
  }
  g.passing = null;
  nextTurn(g);
}

function nextTurn(g) {
  g.turn = (g.turn + 1) % g.players.length;
  if (g.turn === g.first) g.round++;
  const p = g.players[g.turn];
  p.fresh = { joe: 0, bus: 0, fair: 0, pass: 0 };
  p.raised = false;
  g.phase = "roll";
  g.played = false;
  g.offered = 0;
  g.dice = null;
  log(g, "turn", { seat: g.turn });
}

function nextSetup(g) {
  const n = g.players.length;
  g.setup.i++;
  g.setup.step = "dorm";
  g.setup.node = -1;
  if (g.setup.i === 2 * n) {
    g.setup = null;
    g.phase = "roll";
    g.turn = g.first;
    log(g, "turn", { seat: g.turn });
    return;
  }
  const k = g.setup.i < n ? g.setup.i : 2 * n - 1 - g.setup.i; // out, then back again
  g.turn = (g.first + k) % n;
}

function payOut(g, sum) {
  const geo = geoOf(g), list = [];
  g.hexes.forEach((h, i) => {
    if (h.num !== sum || i === g.robber) return;
    const by = {};
    for (const n of geo.hexes[i].nodes) {
      const b = g.buildings[n];
      if (b) by[b.s] = (by[b.s] || 0) + b.l;
    }
    for (const [s, n] of Object.entries(by)) list.push({ hex: i, seat: Number(s), res: h.res, n });
  });
  // If the bank can't cover a resource, nobody gets it, unless only one player is owed.
  for (const r of RES) {
    const owed = list.filter((x) => x.res === r);
    let sumOwed = owed.reduce((n, x) => n + x.n, 0);
    if (sumOwed <= g.bank[r]) continue;
    const one = new Set(owed.map((x) => x.seat)).size === 1;
    log(g, "short", { res: r });
    for (const x of owed.reverse()) {
      const cut = one ? Math.min(x.n, sumOwed - g.bank[r]) : x.n;
      x.n -= cut;
      sumOwed -= cut;
    }
  }
  const paid = list.filter((x) => x.n > 0);
  for (const x of paid) move(g, g.bank, g.players[x.seat].hand, { [x.res]: x.n });
  log(g, "yield", { list: paid });
}

function steal(g, seat, from) {
  const deck = spread(g.players[from].hand);
  const res = deck[pick(g, deck.length)];
  move(g, g.players[from].hand, g.players[seat].hand, { [res]: 1 });
  log(g, "steal", { seat, from, secret: { seats: [seat, from], res } });
}

function swap(g, o, other) {
  const a = g.players[o.from].hand, b = g.players[other].hand;
  if (!has(a, o.give) || !has(b, o.want)) {
    g.offers = g.offers.filter((x) => x !== o);
    fail("One side no longer has the cards.");
  }
  move(g, a, b, o.give);
  move(g, b, a, o.want);
  g.offers = [];
  log(g, "trade", { seat: o.from, with: other, give: o.give, want: o.want });
}

function updateLongest(g) {
  const lens = g.players.map((p, i) => (p.walk = longestWalk(g, i)));
  const max = Math.max(...lens), was = g.longest;
  if (max < 5) g.longest = -1;
  else if (was < 0 || lens[was] < max) {
    const top = lens.flatMap((n, i) => (n === max ? [i] : []));
    g.longest = top.length === 1 ? top[0] : -1;
  }
  if (g.longest !== was && g.longest >= 0) log(g, "longest", { seat: g.longest, n: max });
}

export function apply(g, seat, action) {
  if (g.phase === "over") fail("The game is over.");
  const run = Object.hasOwn(ACTIONS, action?.type) && ACTIONS[action.type];
  if (!run) fail("Unknown move.");
  if (!g.players[seat]) fail("You don't have a seat.");
  run(g, seat, action);
  if (g.phase !== "setup" && g.phase !== "passing" && points(g, g.turn) >= g.opts.points) {
    g.winner = g.turn;
    g.phase = "over";
    g.offers = [];
    log(g, "win", { seat: g.turn });
  }
  return g;
}

/* ---------- what one seat is allowed to see ---------- */

export function view(g, seat) {
  const over = g.phase === "over";
  const { rng, deck, ...open } = g;
  return {
    ...open,
    deckN: deck.length,
    events: g.events.map(({ secret, ...e }) =>
      (secret && (over || secret.seats.includes(seat)) ? { ...e, ...secret, seats: undefined } : e)),
    players: g.players.map((p, i) => {
      const cardsN = Object.values(p.cards).reduce((a, b) => a + b, 0) + p.honors.length;
      const base = { name: p.name, color: p.color, joes: p.joes, walk: p.walk, raised: p.raised, handN: total(p.hand), cardsN, points: openPoints(g, i) };
      return i === seat || over
        ? { ...base, hand: p.hand, cards: p.cards, fresh: p.fresh, honors: p.honors, points: points(g, i) }
        : base;
    }),
  };
}
