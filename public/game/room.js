// One room: its lobby, its game and who is connected. Knows nothing about sockets or storage, so it
// runs the same in the Cloudflare worker, in the page (js/local.js, for games against bots only) and in tests. The host passes in the time and random seeds.
import { create, upgrade, apply, takeBack, view, waiting, has, RES } from "./engine.js";
import { PERK_LIMIT } from "./rivalry.js";
import { next, think, SKILL } from "./bots.js";
import { SIZES } from "./board.js";
import { SEAT } from "./theme.js";

export const BOTS = ["Powell Cat", "Josie", "Hill Squirrel", "Night Owl", "Flyer Guy", "Delivery Bot", "Grad TA", "Frosh"];
export const COLORS = SEAT.length;
const AWAY_MS = 45_000;   // how long a missing player is waited for before a bot plays for them
const OFFER_MS = 15_000;  // how long a bot keeps its trade offer open for people to answer
const NO_TAKERS_MS = 1500; // the same, when nobody still thinking has the cards for it
const BOT_MS = 900;
const SPEED = { normal: 1, fast: 0.4, instant: 0.1 }; // how much of their usual pause bots take
const BUILDS = ["walk", "dorm", "landmark", "guard", "promote", "duty", "locker", "program"];
const UNDO_MS = 8000, UNDOS = 3; // how long a build can be taken back, and how often in one turn
const KEEP_CHAT = 60;

const text = (s, max) => String(s ?? "").replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, max);
const fail = (m) => { throw new Error(m); };

export class Room {
  constructor(code, saved) {
    Object.assign(this, {
      code, seats: [], host: null, opts: { map: "campus", points: 10, clap: true, friendly: false, passing: false, paired: true, rivalry: false, size: "auto", timer: 0, bots: "medium", speed: "normal" },
      game: null, chat: [], chatId: 0, since: 0, waitKey: "", nextId: 1, startedAt: 0, endedAt: 0,
    }, saved);
    this.opts = { rivalry: false, size: "auto", speed: "normal", ...this.opts }; // rooms saved before these existed
    this.undo = null; // the last build and the game before it, while it can still be taken back. Never saved
    this.game = upgrade(this.game);
    this.online = new Map(); // seat id -> open connections, never saved
  }

  save() {
    const { online, isBot, undo, ...rest } = this; // plain data only: storage refuses functions
    return rest;
  }

  seatOf(token) {
    return token ? this.seats.findIndex((s) => s.token === token) : -1;
  }
  isBot = (i) => this.seats[i].bot || this.seats[i].away;

  /* ---------- people coming and going ---------- */

  join(token, name, now) {
    let i = this.seatOf(token);
    if (i < 0 && !this.game && this.seats.length < 8) {
      this.seats.push({ id: this.nextId++, token, name: this.freeName(text(name, 16) || "Bruin"), color: this.freeColor(), bot: false, away: false });
      i = this.seats.length - 1;
    }
    if (i >= 0) {
      const s = this.seats[i];
      this.online.set(s.id, (this.online.get(s.id) || 0) + 1);
      s.away = false;
      s.left = 0;
      if (this.host === null) this.host = s.id;
      else if (!this.online.has(this.host)) this.passHost(); // the host closed the page while nobody else was here
    }
    return i;
  }

  leave(token, now) {
    const s = this.seats[this.seatOf(token)];
    if (!s) return;
    const n = (this.online.get(s.id) || 1) - 1;
    if (n > 0) { this.online.set(s.id, n); return; }
    this.online.delete(s.id);
    s.left = now;
    if (s.id === this.host) this.passHost();
  }

  passHost() {
    const heir = this.seats.find((s) => !s.bot && this.online.has(s.id));
    if (heir) this.host = heir.id;
  }
  freeColor() {
    for (let c = 0; c < COLORS; c++) if (!this.seats.some((s) => s.color === c)) return c;
    return 0;
  }
  freeName(name) {
    if (!this.seats.some((s) => s.name === name)) return name;
    for (let k = 2; ; k++) if (!this.seats.some((s) => s.name === `${name} ${k}`)) return `${name} ${k}`;
  }

  /* ---------- messages from people ---------- */

  handle(token, msg, now, seed) {
    const i = this.seatOf(token), me = this.seats[i];
    const hostOnly = () => { if (!me || me.id !== this.host) fail("Only the host can do that."); };
    const lobbyOnly = () => { if (this.game && this.game.phase !== "over") fail("The game has already started."); };
    switch (msg?.t) {
      case "act":
        if (!this.game) fail("The game hasn't started.");
        if (!me) fail("You're watching this one.");
        this.act(i, msg.a, now);
        this.ended(now);
        return;
      case "chat": {
        if (!me) fail("Take a seat to chat.");
        const body = text(msg.text, 200);
        if (body) this.say({ seat: i, text: body });
        return;
      }
      case "me": {
        if (!me) fail("You don't have a seat.");
        if (msg.name !== undefined) {
          const name = text(msg.name, 16);
          if (name && name !== me.name) me.name = this.freeName(name);
        }
        if (msg.color !== undefined) {
          lobbyOnly();
          const c = Number(msg.color);
          if (!Number.isInteger(c) || c < 0 || c >= COLORS) fail("Pick one of the colors.");
          const other = this.seats.find((s) => s.color === c && s !== me);
          if (other && !other.bot) fail(`${other.name} has that color.`);
          if (other) other.color = me.color;
          me.color = c;
        }
        if (this.game) Object.assign(this.game.players[i], { name: me.name });
        return;
      }
      case "bot": {
        hostOnly(); lobbyOnly();
        if (this.seats.length >= 8) fail("All 8 seats are taken.");
        const name = BOTS.find((b) => !this.seats.some((s) => s.name === b)) || this.freeName("Bot");
        this.seats.push({ id: this.nextId++, token: null, name, color: this.freeColor(), bot: true, away: false });
        this.game = null;
        return;
      }
      case "kick": {
        hostOnly(); lobbyOnly();
        const k = this.seats.findIndex((s) => s.id === msg.id);
        if (k < 0) fail("They already left.");
        if (this.seats[k].id === this.host) fail("You can't remove yourself.");
        this.online.delete(this.seats[k].id);
        this.seats.splice(k, 1);
        this.game = null;
        return;
      }
      case "opts": {
        hostOnly();
        const o = msg.opts || {}, cur = this.opts;
        if (Object.keys(o).some((k) => !["bots", "speed"].includes(k))) lobbyOnly(); // how bots play may change during a game too
        if (Object.hasOwn(SKILL, o.bots)) cur.bots = o.bots;
        if (Object.hasOwn(SPEED, o.speed)) cur.speed = o.speed;
        if (["campus", "shuffle"].includes(o.map)) cur.map = o.map;
        if (Number.isInteger(o.points) && o.points >= 6 && o.points <= 18) cur.points = o.points;
        if ([0, 45, 90, 150].includes(o.timer)) cur.timer = o.timer;
        if (["auto", ...Object.keys(SIZES)].includes(o.size)) cur.size = o.size;
        // Rivalry Week hands out more points, so the usual target moves with it.
        if (typeof o.rivalry === "boolean" && o.rivalry !== cur.rivalry) {
          cur.rivalry = o.rivalry;
          cur.clap = !o.rivalry; // Cities & Knights has no such rule, so there it is something to add
          if (cur.points === (o.rivalry ? 10 : 13)) cur.points = o.rivalry ? 13 : 10;
        }
        for (const k of ["clap", "friendly", "passing", "paired"]) if (typeof o[k] === "boolean") cur[k] = o[k];
        return;
      }
      case "start": {
        hostOnly(); lobbyOnly();
        // Anyone who closed the page in the lobby gives up their seat.
        this.seats = this.seats.filter((s) => s.bot || this.online.has(s.id));
        if (this.seats.length < 2) fail("Add a bot or invite someone first.");
        const { timer, bots, speed, ...opts } = this.opts;
        this.undo = this.undos = null;
        this.game = create({ players: this.seats.map(({ name, color }) => ({ name, color })), opts, seed });
        for (const s of this.seats) s.away = false;
        this.startedAt = now;
        this.endedAt = 0;
        this.waitKey = "";
        return;
      }
      case "lobby":
        hostOnly(); lobbyOnly();
        this.game = null;
        return;
      case "claim": { // someone watching takes over a bot's seat
        if (me) fail("You already have a seat.");
        const s = this.seats.find((x) => x.id === msg.id);
        if (!s?.bot) fail("That seat is taken.");
        const k = this.seats.indexOf(s);
        Object.assign(s, { token, bot: false, away: false, left: 0, name: this.freeName(text(msg.name, 16) || "Bruin") });
        this.online.set(s.id, 1);
        if (this.game) this.game.players[k].name = s.name;
        return;
      }
      default: fail("Unknown message.");
    }
  }

  // Every move a person makes. A build can be taken back for a few seconds, as long as nobody has done anything since.
  act(i, a, now) {
    const g = this.game, u = this.undo, turn = `${g.turns} ${g.turn} ${g.phase}`;
    if (a?.type === "undo") {
      if (u?.seat !== i || now > u.until + 700) fail("It's too late to take that back."); // a little grace for a slow line
      this.undo = null;
      this.undos = { turn: u.turn, n: u.nth };
      return takeBack(g, u.was, i, u.kind);
    }
    const mine = () => (g.phase === "passing" ? g.passing.seat : ["main", "setup"].includes(g.phase) ? g.turn : -1) === i;
    const was = BUILDS.includes(a?.type) && mine() ? structuredClone({ ...g, events: [] }) : null, nth = (this.undos?.turn === turn ? this.undos.n : 0) + 1;
    if (!was) this.undo = null;
    apply(g, i, a);
    this.undo = was && nth <= UNDOS && `${g.turns} ${g.turn} ${g.phase}` === turn ? { seat: i, kind: a.type, was, turn, nth, until: now + UNDO_MS } : null;
  }

  ended(now) { if (this.game?.phase === "over") this.endedAt ||= now; }

  say(entry) {
    this.chat.push({ id: ++this.chatId, ...entry });
    if (this.chat.length > KEEP_CHAT) this.chat.shift();
  }

  /* ---------- the clock: bots, absent players and turn timers ---------- */

  // Does everything that is due by now, instant bot replies included, and returns when to call again (0 for never).
  settle(now) {
    let r;
    for (let i = 0; i < 40; i++) {
      r = this.tick(now);
      if (!r.at || r.at > now + 5) break;
      now = Math.max(now, r.at);
    }
    return r;
  }

  // Does whatever is due and returns when to call again (0 for never). changed says whether to broadcast.
  tick(now) {
    const out = this.step(now);
    this.ended(now);
    return out;
  }
  step(now) {
    const g = this.game;
    if (!g || g.phase === "over") return { at: 0, changed: false };
    let changed = false;
    const people = this.seats.some((s) => !s.bot && this.online.has(s.id));
    if (!people) return { at: 0, changed }; // nobody is here, so the game holds still

    // "since" is when the current wait began; it restarts whenever the game moves on.
    const key = `${g.phase}|${waiting(g)}|${g.eventId}`;
    if (key !== this.waitKey) { this.waitKey = key; this.since = now; }

    for (const i of waiting(g)) {
      const s = this.seats[i];
      if (s.bot || s.away || this.online.has(s.id)) continue;
      if (now >= Math.max(this.since, s.left || 0) + AWAY_MS) { s.away = true; changed = true; }
    }

    // Bots answer trades at once; their other moves are paced so people can follow.
    const move = next(g, this.isBot, this.opts.bots || "medium");
    if (move && (["answer", "raise"].includes(move.action.type) || now >= this.since + this.pace(move))) {
      try { this.undo = null; apply(g, move.seat, move.action); } catch { // a bot must never freeze the table: skip the move, and the turn if it is theirs
        if (g.phase === "main" && g.turn === move.seat && move.action.type !== "answer") { this.endFor(move.seat); }
        return { at: now + BOT_MS, changed: true };
      }
      return { at: now + (["answer", "raise"].includes(move.action.type) ? 1 : 0), changed: true };
    }
    if (move) return { at: this.since + this.pace(move), changed };

    // A bot whose offer nobody has answered gives up on it.
    const stale = g.offers.find((o) => o.from === g.turn && this.isBot(o.from));
    const times = [];
    if (stale) {
      const hope = Object.entries(stale.to).some(([i, a]) => a === "wait" && has(g.players[i].hand, stale.want));
      const patience = hope ? OFFER_MS : NO_TAKERS_MS;
      if (now >= this.since + patience) {
        apply(g, stale.from, { type: "cancel", id: stale.id });
        this.since = now;
        return { at: now + BOT_MS, changed: true };
      }
      times.push(this.since + patience);
    }

    // Only bots to wait for, yet none has a move: end the turn rather than sit there.
    if (!times.length && g.phase === "main" && this.isBot(g.turn)) {
      this.endFor(g.turn);
      return { at: now + BOT_MS, changed: true };
    }

    for (const i of waiting(g)) {
      const s = this.seats[i];
      if (s.bot || s.away) continue;
      if (!this.online.has(s.id)) times.push(Math.max(this.since, s.left || 0) + AWAY_MS);
      if (this.opts.timer) {
        const due = this.deadline(i);
        if (now >= due) { this.hurry(i); return { at: now + 1, changed: true }; }
        times.push(due);
      }
    }
    return { at: times.length ? Math.min(...times) : 0, changed };
  }

  pace(move) {
    const t = move.action.type, k = SPEED[this.opts.speed] ?? 1;
    if (this.game.phase === "setup") return 650 * k;
    return k * (t === "end" ? 500 : t === "roll" ? 800 : BOT_MS + (this.game.events.at(-1)?.t === "roll" ? 500 : 0));
  }

  // Turn timer: the whole turn shares one budget, other decisions get a shorter one of their own.
  deadline(i) {
    const g = this.game, ms = this.opts.timer * 1000;
    const key = ["discard", "passing", "ask"].includes(g.phase) ? `${g.phase}${g.turns}${g.turn}${i}` : `t${g.turns}${g.turn}${g.setup?.i ?? ""}`;
    if (this.clockKey !== key) { this.clockKey = key; this.clockAt = this.since; }
    return this.clockAt + (g.phase === "main" || g.phase === "roll" ? ms : Math.max(20_000, ms / 2));
  }

  endFor(i) { // ends a turn for someone, leaving free pieces unused and putting back any perk card over the limit
    const g = this.game;
    g.freeWalks = 0;
    while (g.players[i].perks?.length > PERK_LIMIT) apply(g, i, { type: "toss", card: g.players[i].perks.at(-1) });
    apply(g, i, { type: "end" });
  }

  // Time is up: make the least costly legal move for them.
  hurry(i) {
    const g = this.game;
    this.undo = null;
    if (g.phase === "main") {
      this.endFor(i);
    } else if (g.phase === "passing") apply(g, i, { type: "end" });
    else if (g.phase === "roll") { apply(g, i, { type: "roll" }); }
    else apply(g, i, think(g, i));
  }

  /* ---------- what one person sees ---------- */

  state(token, now) {
    const you = this.seatOf(token);
    let clock = null;
    if (this.opts.timer && this.game && this.game.phase !== "over") {
      const w = waiting(this.game).find((i) => !this.isBot(i));
      if (w !== undefined) clock = Math.max(0, this.deadline(w) - now);
    }
    return {
      t: "state", code: this.code, you, clock, opts: this.opts,
      seats: this.seats.map((s) => ({ id: s.id, name: s.name, color: s.color, bot: s.bot, away: s.away, on: s.bot || this.online.has(s.id), host: s.id === this.host })),
      game: this.game && view(this.game, you),
      time: this.endedAt && this.startedAt ? this.endedAt - this.startedAt : 0,
      chat: this.chat,
      undo: this.undo && this.undo.seat === you && now < this.undo.until ? { kind: this.undo.kind, ms: this.undo.until - now } : null,
    };
  }
}
