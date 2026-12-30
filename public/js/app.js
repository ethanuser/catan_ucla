// The page: home, lobby and table. It draws whatever state the server sends and sends back moves.
import { geoOf, RES, LIMIT, spots, canRob, canAfford, rate, total, has, pips, count, waiting, costOf, handLimit, prospects, guardsOf, allGuards, rivals, weekOf, PROGRAMS, PROGRAM_COST, perkBlocked } from "../game/engine.js";
import { PLACES, CAMPUS } from "../game/places.js";
import { sizeFor, hexCount, SIZES } from "../game/board.js";
import { RESOURCE, PIECE, PROGRAM, PERK, CARDS, HONOR, AWARD, SEAT, SHOUTS, ICONS } from "../game/theme.js";
import { PHOTOS } from "../game/photos.js";
import { connect, newRoom, token } from "./net.js";
import { playHere, kept, unfinished, soloCode, isSolo, drop } from "./local.js";
import { Board, aerialCrop, preview, loadPhotos, pieceArt } from "./board.js";
import { $, h, paint, ico, icon, dialog, plural } from "./ui.js";
import { art, chip, picture, rich, useColor } from "./art.js";
import { toggleRules, rulesWindow } from "./rules.js";
import { PAGES, page, summary } from "./stats.js";
import * as sound from "./sound.js";

const { Kit } = window;
Object.assign(Kit.ICONS, ICONS);

const app = $("#app");
const store = {
  get name() { return localStorage.getItem("westwood.name") || ""; },
  set name(v) { localStorage.setItem("westwood.name", v); },
  opt: (k, d) => JSON.parse(localStorage.getItem("westwood." + k) ?? JSON.stringify(d)),
  setOpt: (k, v) => localStorage.setItem("westwood." + k, JSON.stringify(v)),
};
const show = { names: store.opt("names", true), cards: store.opt("cards", true), clap: store.opt("clap", true), confirm: store.opt("confirm", true), tips: store.opt("tips", true) };

let S = null;        // latest state from the server
let net = null;      // connection
let board = null, ui = null, lob = null; // the table and the lobby, whichever is on screen
let mode = null;     // what you're placing: "walk", "dorm", "landmark"
let draft = null;    // trade being put together
let sheet = null;    // open dialog, with .kind
let lastEvent = 0, quick = 0;
let offered = null; // the offer you just sent, put back in the trade window if it is refused
let made = false;   // you just made this room, so it takes your settings

const me = () => S.you;
const G = () => S.game;
const myTurn = () => G() && G().turn === me() && me() >= 0;
const canBuild = () => myTurn() ? G().phase === "main" : G().phase === "passing" && G().passing.seat === me();
const act = (type, more) => net.act(type, more);
const photo = (id) => (PHOTOS[id] ? `img/loc/${id}.webp` : null);
const seatColor = (i) => SEAT[S.seats[i].color];
const resIcon = (r, cls = "") => h("span.res", { class: `${r} ${cls}`, html: icon(RESOURCE[r].icon), "data-tip": RESOURCE[r].name });
const cardsRow = (cards) => h("span.cardsrow", {}, RES.filter((r) => cards[r]).map((r) => h("span.rescount", {}, cards[r] > 1 ? `${cards[r]}` : null, resIcon(r))));
const who = (i) => h("b.who", { style: { "--c": seatColor(i).color } }, i === me() ? "You" : S.seats[i].name);
const avatar = (i) => h("span.avatar", { style: { "--c": seatColor(i).color, "--ink": seatColor(i).ink } }, S.seats[i].bot || S.seats[i].away ? ico("bot") : S.seats[i].name[0].toUpperCase());

/* ---------- tooltips show the card they talk about ---------- */

// "Coffee", "4 Coffee", "Dorm" or a player's name gets its card, piece or color in front. Anything else stays plain text.
Kit.tipPart = (t) => {
  const [, , name] = t.match(/^(\d+ )?(.+)$/) || [], pic = picture(name);
  if (pic) return h("span.tip-part", {}, pic, t);
  const i = S ? S.seats.findIndex((x) => t === x.name || t.startsWith(x.name + ":")) : -1;
  if (i >= 0) return h("span.tip-part", {}, h("i.tip-seat", { style: { "--c": seatColor(i).color } }), t);
  const parts = rich(t);
  return parts === t ? null : h("span", {}, parts);
};

/* ---------- everything that pulses keeps one beat ---------- */

// An animation starts when its element appears, so two of them drift apart. Counting both from the page's own start lines them up.
document.addEventListener("animationstart", (e) => {
  for (const a of e.target.getAnimations?.() || []) if (a.startTime && a.effect.getTiming().iterations === Infinity) a.startTime = 0;
}, true);

/* ---------- the menu in the top left corner of every screen ---------- */

const gear = h("button.icon-btn", { title: "Settings", html: icon("gear") });
const LEVELS = [{ value: "easy", label: "Easy" }, { value: "medium", label: "Medium" }, { value: "hard", label: "Hard" }];
const skill = new Kit.Segmented(h("div"), { options: LEVELS, value: store.opt("bots", "medium"), label: "Bot skill", onChange: (v) => setSkill(v) });
const SPEEDS = [{ value: "normal", label: "Normal" }, { value: "fast", label: "Fast" }, { value: "instant", label: "Instant" }];
const speed = new Kit.Segmented(h("div"), { options: SPEEDS, value: store.opt("speed", "normal"), label: "Bot speed", onChange: (v) => setSpeed(v) });
function setSpeed(v) { // the same, for how long bots pause between moves
  store.setOpt("speed", v);
  speed.set(v);
  if (S?.seats[me()]?.host) net.send({ t: "opts", opts: { speed: v } });
}
function setSkill(v) { // remembered for your next rooms, and changes this one if you are its host
  store.setOpt("bots", v);
  skill.set(v);
  if (S?.seats[me()]?.host) net.send({ t: "opts", opts: { bots: v } });
}
const setting = (k, then) => ({ value: show[k], onChange: (v) => { store.setOpt(k, (show[k] = v)); then?.(v); } });
Kit.settings({
  button: gear,
  groups: [{ title: "Table", rows: [
    { icon: "check", label: "Confirm builds", text: true, toggle: setting("confirm", () => board?.unpick()) },
    { icon: "info", label: "Tips", text: true, toggle: setting("tips", (v) => { if (v) store.setOpt("tipsSeen", []); if (ui) drawTip(); }) },
    { icon: "map", label: "Place names", text: true, toggle: setting("names", () => looks()) },
    { icon: "camera", label: "Photo cards", text: true, toggle: setting("cards", (v) => { if (!v && ui) placeCard(-1); }) },
    { icon: "clap", label: "8-Clap sound", text: true, toggle: setting("clap") },
    { icon: "bot", label: "Bot skill", text: true, el: skill.el },
    { icon: "clock", label: "Bot speed", text: true, el: speed.el },
  ] }],
  look: true, sound: true,
});
const looks = () => document.documentElement.toggleAttribute("data-nonames", !show.names);
looks();

const inviteLink = () => `${location.origin}${location.pathname}#${S.code}`;
async function copyInvite(btn) {
  const url = inviteLink();
  if (navigator.share && matchMedia("(pointer: coarse)").matches) { navigator.share({ title: "Westwood", text: `Join my game: ${S.code}`, url }).catch(() => {}); return; }
  try { await navigator.clipboard.writeText(url); Kit.toast("Invite link copied", "good"); } catch { Kit.toast(url, "info"); }
}
function fullscreen() {
  if (document.fullscreenElement) return document.exitFullscreen();
  const no = () => Kit.toast("Full screen isn't available here. Open the game in its own browser tab.", "info");
  const slow = setTimeout(no, 1200); // some built-in browsers never answer at all
  document.documentElement.requestFullscreen().catch(no).finally(() => clearTimeout(slow));
}
const fullButton = () => {
  const on = !!document.fullscreenElement;
  return h("button.icon-btn.full", { title: on ? "Leave full screen (F)" : "Full screen (F)", "aria-label": on ? "Leave full screen" : "Full screen", onclick: fullscreen, html: icon(on ? "shrink" : "fullscreen") });
};
document.addEventListener("fullscreenchange", () => { // the button shows which way it goes
  const old = $(".rail .full");
  if (!old) return;
  const now = fullButton();
  now.dataset.tipSide = "right";
  old.replaceWith(now);
  Kit.init(now.parentElement);
});

function rail(where) {
  const b = (name, title, onclick, more) => h("button.icon-btn", { title, onclick, html: icon(name), ...more });
  const el = h("nav.rail", { "aria-label": "Menu" }, gear,
    b("rulebook", "How to play (?)", showRules),
    document.fullscreenEnabled && fullButton(),
    where === "table" && [b("center", "Center the board (C)", () => board.fit()), net.local ? b("laptop", "Playing on this device", hereDialog) : b("link", `Copy invite link\nRoom\t${S.code}`, (e) => copyInvite(e.currentTarget))],
    h("button.icon-btn", { "data-theme-toggle": true, "data-key": "D" }),
    where !== "home" && h("a.icon-btn", { href: "/", title: net.local ? "Leave\nPick it up again from the home page" : "Leave\nThe invite link brings you back to your seat", html: icon("door"), onclick: (e) => { if (!net?.local) return; e.preventDefault(); history.replaceState(null, "", location.pathname + location.search); home(); } }),
    where === "table" && b("chat", "Log and chat", () => { if (ui.side.classList.toggle("open")) for (const f of ui.side.querySelectorAll(".feed")) f.scrollTop = f.scrollHeight; }, { class: "only-small" }));
  for (const x of el.children) x.dataset.tipSide = "right";
  return el;
}

function mount(cls, ...kids) {
  sheet?.close();
  document.querySelectorAll(".fly").forEach((el) => el.remove());
  app.replaceChildren(h("div.screen", { class: cls }, ...kids));
  Kit.hydrateIcons?.();
  Kit.init(document.body); // wires the kit's toggles, tooltips and segmented controls now that they are on the page
}

/* ---------- home ---------- */

function home(note) {
  net?.close(); net = null; S = null; board = null; ui = null; lob = null;
  const code = location.hash.slice(1).toUpperCase();
  const name = h("input.input", { id: "name", maxlength: 16, placeholder: "Your name", value: store.name, autocomplete: "nickname", "aria-label": "Your name" });
  const room = h("input.input.code", { id: "code", maxlength: 11, placeholder: "ROYCE123", value: code, autocapitalize: "characters", autocomplete: "off", spellcheck: "false", "aria-label": "Room code" });
  const ready = () => {
    const n = name.value.trim();
    if (!n) { name.focus(); Kit.replay(name, "shake"); Kit.toast("Add your name first", "info"); return false; }
    store.name = n;
    return true;
  };
  const make = async (btn, bots) => {
    if (!ready()) return;
    Kit.busy(btn, true);
    if (bots) { quick = bots; made = true; return enter(soloCode(), true); } // no server needed
    try { made = true; enter(await newRoom()); } catch (e) { Kit.toast(e.message || "Couldn't reach the server", "bad"); Kit.busy(btn, false); }
  };
  const join = () => {
    if (!ready()) return;
    const c = room.value.toUpperCase().replace(/[^A-Z0-9]/g, "");
    if (!/^[A-Z]{4,8}\d{3}$/.test(c)) { room.focus(); Kit.replay(room, "shake"); Kit.toast("Codes look like ROYCE123", "info"); return; }
    enter(c);
  };
  room.addEventListener("keydown", (e) => e.key === "Enter" && join());
  name.addEventListener("keydown", (e) => e.key === "Enter" && code && join());
  const last = unfinished();
  mount("home", rail("home"),
    h("main.home-main", {},
      h("div.home-title", {}, h("h1", {}, "Westwood"), h("p", {}, "Settle the campus. Trade swipes for coffee. Blame the Trojan.")),
      h("section.home-card.panel", {},
        name,
        last && h("button.btn.primary", { "data-tip": "Your game against bots, kept on this device", onclick: () => { if (ready()) enter(last); } }, ico("play"), "Continue your game"),
        h("div.home-join", {}, room, h("button.btn" + (code ? ".primary" : ""), { onclick: join }, ico("door"), "Join")),
        h("div.home-or", {}, h("span", {}, "or start one")),
        h("div.home-new", {},
          h("button.btn" + (code || last ? "" : ".primary"), { onclick: (e) => make(e.currentTarget, 0) }, ico("plus"), "New room"),
          h("button.btn", { onclick: (e) => make(e.currentTarget, 3) }, ico("bot"), "Play 3 bots")))),
    h("footer.home-foot", {}, h("button.link", { onclick: credits }, ico("camera"), "Photo credits"), h("span", {}, "A fan project for friends. Not affiliated with UCLA or Catan.")));
  (store.name ? (code ? room : name) : name).focus();
  if (note) Kit.toast(note, "warn");
  loadPhotos();
}

// Rooms live on the server. A game against bots only lives here: a new one (fresh), one kept from before, or one that
// begins from the room you were just in (begin).
function enter(code, fresh, begin) {
  if (isSolo(code) && !fresh && !kept(code)) { history.replaceState(null, "", location.pathname + location.search); return home("That game was only on the device it started on."); }
  history.replaceState(null, "", location.pathname + location.search + "#" + code);
  net?.close();
  if (!begin) S = null;
  lob = null; lastEvent = 0;
  net = (fresh || begin || kept(code) ? playHere : connect)(code, store.name || "Bruin", {
    onState: receive,
    onError: (m) => { Kit.toast(m, "warn"); Kit.play("limit"); if (ui) { if (offered && !draft) openTrade(offered); offered = null; setSpots(); } }, // offer the spots again after a refused move
    onStatus: (on) => document.documentElement.toggleAttribute("data-offline", !on),
    onGone: () => { history.replaceState(null, "", location.pathname + location.search); home("That room doesn't exist or has expired."); },
  }, begin);
}

const alone = () => !S.watching && S.seats.every((s, i) => s.bot || i === me());
function start() {
  if (net.local || !alone() || S.seats.length < 2) return net.send({ t: "start" });
  // Only bots here, so the game runs in this page and the room waits in its lobby.
  if (G()) net.send({ t: "lobby" });
  const seats = S.seats.map((s, i) => ({ id: s.id, token: i === me() ? token() : null, name: s.name, color: s.color, bot: s.bot, away: false }));
  enter(S.code, false, { seats, host: S.seats[me()].id, opts: S.opts, chat: S.chat, chatId: S.chat.at(-1)?.id || 0, nextId: Math.max(...seats.map((s) => s.id)) + 1 });
  net.send({ t: "start" });
}
function toLobby() {
  if (!net.local || isSolo(S.code)) return net.send({ t: "lobby" });
  const { code } = S;
  drop(code); enter(code);
}
let carry = null; // what to set up in a new room, when a game that never had one invites friends
async function inviteFriends(btn) {
  if (!isSolo(S.code)) return toLobby();
  const old = S.code, setup = { bots: S.seats.filter((s) => s.bot).length, opts: S.opts };
  Kit.busy(btn, true);
  try { const code = await newRoom(); drop(old); carry = setup; enter(code); } catch (e) { Kit.toast(e.message || "Couldn't reach the server", "bad"); Kit.busy(btn, false); }
}
function hereDialog() {
  open("here", {
    title: "Playing on this device", body: h("p", {}, "It's just you and bots, so this game runs in your browser, not on the server. Friends can't join it."),
    foot: h("div.row", {}, h("button.btn", { onclick: (e) => inviteFriends(e.currentTarget) }, ico("people"), "End it and invite friends"), h("button.btn.primary", { onclick: () => sheet?.close() }, "Keep playing")),
  });
}

/* ---------- state arrives ---------- */

let colored = null; // the room that already knows your color
function receive(next) {
  const was = S;
  S = next;
  S.at = performance.now();
  watchUndo();
  if (made && S.seats[me()]?.host) { made = false; if (S.opts.bots !== store.opt("bots", "medium")) setSkill(store.opt("bots", "medium")); if ((S.opts.speed || "normal") !== store.opt("speed", "normal")) setSpeed(store.opt("speed", "normal")); }
  if (me() >= 0 && !G() && colored !== S.code) { // your color from last time, unless another person has it
    colored = S.code;
    const c = store.opt("color", null);
    if (c !== null && SEAT[c] && c !== S.seats[me()].color && !S.seats.some((s) => !s.bot && s.color === c)) net.send({ t: "me", color: c });
  }
  if (carry && me() >= 0 && !G() && S.seats[me()].host) {
    const { bots, opts } = carry; carry = null;
    for (let i = 0; i < bots; i++) net.send({ t: "bot" });
    net.send({ t: "opts", opts });
    net.send({ t: "opts", opts: { points: opts.points } }); // turning on Rivalry Week moves the points, so set them last
  }
  if (quick && me() >= 0 && !G() && S.seats[me()].host) {
    const n = quick; quick = 0;
    for (let i = 0; i < n; i++) net.send({ t: "bot" });
    net.send({ t: "start" });
    return;
  }
  if (!G()) { board = null; ui = null; lobby(); return; }
  const fresh = !ui || (was?.game && G().eventId < was.game.eventId);
  if (fresh) table();
  if (fresh && was) sound.fx("start"); // not when a refresh drops you back into a game
  else if (was?.game) cues(was.game);
  update();
}

// Sounds for changes the game log has no line for: answers to your offer, and your turn to place in the opening.
function cues(old) {
  const g = G(), mine = (x) => x.offers.find((o) => o.from === me()), a = mine(old), b = mine(g);
  if (b) {
    const had = a?.id === b.id ? a.to : {}, now = Object.entries(b.to), fresh = now.filter(([i, v]) => v !== "wait" && v !== had[i]).map(([, v]) => v); // bots answer along with the offer itself
    if (fresh.includes("yes")) sound.fx("yes");
    else if (fresh.length && now.every(([, v]) => v === "no")) sound.fx("no"); // once, when nobody is left
  }
  const up = (x) => x.phase === "setup" && x.turn === me() && x.setup.step === "dorm";
  if (up(g) && !up(old)) sound.fx("turn");
  if (old.turn === me() && g.turn !== me() && old.phase === "main" && g.phase !== "over") sound.fx("end");
  const p = g.players[me()], q = old.players[me()];
  if (p?.buzz > q?.buzz && g.events.some((e) => e.id > old.eventId && e.t === "yield")) sound.fx("buzz", { wait: 1.2 }); // a landmark paid
  if (g.rivalry && old.rivalry && g.rivalry.left < old.rivalry.left) { // the rivals come closer
    const near = g.players.length;
    if (g.rivalry.left <= near && old.rivalry.left > near) sound.fx("rivals", { gain: 0.8, wait: 0.5 });
    else if (rivalStep(g) > rivalStep(old)) sound.fx("march", { gain: 0.6, wait: 0.4 });
  }
}

/* ---------- chat, in the lobby and at the table ---------- */

function chatPanel(folds) {
  const feed = h("div.feed", { role: "log", "aria-live": "polite", "aria-label": "Chat" });
  const box = h("input.input", { maxlength: 200, "aria-label": "Message", onkeydown: (e) => { if (e.key === "Enter") say(); } });
  const say = (text = box.value) => { if (text.trim() && net.send({ t: "chat", text })) box.value = ""; };
  const shouts = h("div.shouts", { hidden: true }, SHOUTS.map((x) => h("button.chip", { onclick: () => { say(x); shouts.hidden = true; } }, x)));
  const unread = h("b.unread", { hidden: true });
  const head = folds ? h("button.chat-head", { onclick: () => { fold(!chat.open); store.setOpt("chat", chat.open); if (chat.open) box.focus(); } }, "Chat", unread, ico("chevron-up")) : h("h2.chat-head", {}, "Chat");
  const el = h("section.chat.panel", {}, head, h("div.chat-body", {}, feed, shouts, h("div.say", {},
    h("button.icon-btn", { title: "Quick shouts", onclick: () => (shouts.hidden = !shouts.hidden), html: icon("megaphone") }), box,
    h("button.icon-btn", { title: "Send", onclick: () => say(), html: icon("send") }))));
  let last = 0, missed = 0;
  const fold = (open) => { chat.open = open; el.classList.toggle("shut", !open); if (folds) head.setAttribute("aria-expanded", open); if (open) { missed = 0; unread.hidden = true; feed.scrollTop = feed.scrollHeight; } };
  const chat = {
    el, open: true,
    pour() { // add what is new, and hand it back so the table can react to it
      const first = !last, fresh = S.chat.filter((c) => c.id > last && S.seats[c.seat]);
      for (const c of fresh) feed.append(h("div.log.chat-line", {}, avatar(c.seat), h("span", {}, who(c.seat), " ", c.text)));
      if (S.chat.length) last = S.chat.at(-1).id; else last ||= -1;
      while (feed.childElementCount > 100) feed.firstChild.remove();
      if (fresh.length) feed.scrollTop = feed.scrollHeight;
      if (!chat.open && !first && fresh.length) { unread.textContent = missed += fresh.length; unread.hidden = false; }
      box.disabled = me() < 0;
      box.placeholder = me() < 0 ? "Take a seat to chat" : "Send a message";
      return first ? [] : fresh;
    },
  };
  fold(folds ? store.opt("chat", S.seats.filter((x) => !x.bot).length > 1) : true);
  return chat;
}

/* ---------- lobby ---------- */

function lobby() {
  if (!lob) {
    sound.load();
    lob = { seats: h("section.panel.lobby-seats"), room: h("section.panel.lobby-room"), chat: chatPanel(), maps: {} };
    mount("lobby", rail("lobby"), h("main.lobby-main", {}, lob.seats, lob.room, lob.chat.el));
  }
  if (lob.chat.pour().some((c) => c.seat !== me())) sound.fx("chat");
  const people = S.seats.filter((s) => !s.bot && s.on).length;
  if (people > lob.people) sound.fx("join"); // someone knocks and comes in
  lob.people = people;
  const typing = document.activeElement?.classList.contains("seat-name") && document.activeElement;
  if (!typing) lobbySeats(); // don't pull the box out from under someone changing their name
  else typing.addEventListener("blur", () => lob && lobbySeats(), { once: true });
  lobbyRoom();
}

function redraw(el, ...kids) { // swap an area's contents without losing keyboard focus
  const at = el.contains(document.activeElement) && document.activeElement.dataset.k;
  el.replaceChildren(...kids);
  Kit.init(el);
  if (at) el.querySelector(`[data-k="${at}"]`)?.focus({ preventScroll: true });
}

function lobbySeats() {
  const host = S.seats[me()]?.host, n = S.seats.length;
  const seat = (s, i) => {
    const c = SEAT[s.color], mine = i === me();
    return h("li.seat", { class: s.on ? "" : "off" },
      h("button.seat-color", { style: { "--c": c.color, "--ink": c.ink }, title: mine ? "Change color" : c.name, disabled: !mine, "data-k": mine && "color", onclick: (e) => colors(e.currentTarget) }, s.bot ? ico("bot") : s.name[0].toUpperCase(), mine && h("span.color-edit", {}, ico("palette"))),
      mine ? h("input.seat-name", { value: s.name, maxlength: 16, "aria-label": "Your name", onchange: (e) => { store.name = e.target.value.trim() || store.name; net.send({ t: "me", name: e.target.value }); } })
        : h("span.seat-name", {}, s.name),
      s.host && h("span.seat-tag", { "data-tip": "Host" }, ico("crown")),
      host && !mine && h("button.icon-btn.sm", { title: `Remove ${s.name}`, onclick: () => net.send({ t: "kick", id: s.id }), html: icon("x") }));
  };
  const empty = Array.from({ length: 8 - n }, (_, k) => h("li.seat.empty", {},
    host ? h("button.btn", { "data-k": `bot${k}`, onclick: () => net.send({ t: "bot" }) }, ico("bot"), "Add bot") : "Open seat"));
  redraw(lob.seats, h("h2", {}, "Players ", h("span.muted", {}, `${n}/8`)), h("ul.seats", {}, S.seats.map(seat), empty),
    ...(me() < 0 ? [h("p.muted", {}, "All seats are taken. You'll be watching.")] : []));
}

function lobbyRoom() {
  const host = S.seats[me()]?.host, o = S.opts, n = S.seats.length, size = sizeFor(Math.max(2, n), o.size), least = sizeFor(Math.max(2, n));
  const set = (opts) => net.send({ t: "opts", opts });
  const pic = (places) => h("div.map-pic", {}, preview(size, places));
  const maps = (lob.maps[size] ??= { campus: pic(CAMPUS[size]), shuffle: pic(CAMPUS[size].map((_, i, all) => all[(i * 7 + 3) % all.length])) });
  const tile = (k, on, label, tip, art, fn) => h("button.tile", { class: k, "data-k": k, "aria-pressed": String(on), disabled: !host, "data-tip": tip, onclick: fn }, art, h("span", {}, label));
  const seg = (name, options, value, fn) => {
    const el = h("div.seg", { "aria-label": name });
    new Kit.Segmented(el, { options, value: String(value), onChange: fn });
    if (!host) el.inert = true;
    return el;
  };
  const step = (by, title, off) => h("button.icon-btn.sm", { title, "data-k": title, disabled: !host || off, onclick: () => set({ points: o.points + by }), html: icon(by > 0 ? "plus" : "minus") });
  const row = (i, label, tip, ctl) => h("div.opt", {}, h("span.opt-label", { "data-tip": tip }, ico(i), label), ctl);
  redraw(lob.room,
    h("h2", {}, net.local ? "Against bots" : ["Room ", h("strong", {}, S.code)]),
    net.local ? h("div.invite", {}, h("button.btn", { "data-k": "invite", "data-tip": "Opens a room with these settings and a link to share", onclick: (e) => inviteFriends(e.currentTarget) }, ico("people"), "Invite friends")) : h("div.invite", {}, h("input.input", { readonly: true, "data-k": "link", value: inviteLink(), "aria-label": "Invite link", onfocus: (e) => e.target.select() }),
      h("button.btn.primary", { "data-k": "copy", onclick: (e) => copyInvite(e.currentTarget) }, ico("copy"), "Copy")),
    h("div.lobby-opts", {},
      h("h3", {}, "Map", h("small.muted", {}, `${hexCount(size)} hexes`)),
      h("div.tiles", {},
        tile("campus", o.map === "campus", "Campus", size === "XL" ? "Every place close to where it really is" : "Every place where it really is", maps.campus, () => set({ map: "campus" })),
        tile("shuffle", o.map === "shuffle", "Shuffled", "Places dealt out at random", maps.shuffle, () => set({ map: "shuffle" }))),
      row("map", "Map size", "How many hexes. More room, longer game", seg("Map size", Object.keys(SIZES).filter((k) => hexCount(k) >= hexCount(least)).map((k) => ({ value: k, label: String(hexCount(k)) })), size, (v) => set({ size: v === least ? "auto" : v }))),
      h("h3", {}, "Rules"),
      h("div.tiles", {},
        tile("rivalry", !!o.rivalry, "Rivalry Week", "The expansion: grow campus programs, and guard the Bruin Bear together", ico("shield"), () => set({ rivalry: !o.rivalry })),
        tile("clap", !!o.clap, "8-Clap", "Roll an 8 and you take a bonus Spirit", ico("clap"), () => set({ clap: !o.clap })),
        tile("friendly", !!o.friendly, "Friendly Trojan", "The Trojan can't hit anyone still on 2 points", ico("helmet"), () => set({ friendly: !o.friendly })),
        n >= 5 && tile("passing", !!o.passing, "Passing period", "Ask to build at the end of someone else's turn", ico("hand"), () => set({ passing: !o.passing }))),
      S.seats.some((s) => s.bot) && row("bot", "Bot skill", "The host can change this during the game too, in Settings", seg("Bot skill", LEVELS, o.bots || "medium", setSkill)),
      S.seats.some((s) => s.bot) && row("clock", "Bot speed", "How long bots pause between moves. The host can change this during the game too, in Settings", seg("Bot speed", SPEEDS, o.speed || "normal", setSpeed)),
      row("trophy", "Points to graduate", "First to this many on their own turn wins", h("div.stepper", {}, step(-1, "Fewer", o.points <= 6), h("b", {}, o.points), step(1, "More", o.points >= 18))),
      row("clock", "Turn timer", "When it runs out, the turn ends by itself", seg("Timer", [{ value: "0", label: "Off" }, { value: "45", label: "45s" }, { value: "90", label: "90s" }, { value: "150", label: "150s" }], o.timer, (v) => set({ timer: Number(v) })))),
    h("footer.lobby-start", {}, host
      ? h("button.btn.primary.big", { "data-k": "start", class: n > 1 ? "pulse" : "", disabled: n < 2, onclick: start }, ico("play"), n < 2 ? "Add a bot or a friend" : "Start game")
      : h("p.muted.wait", {}, `Waiting for ${S.seats.find((s) => s.host)?.name || "the host"} to start`)));
}

function colors(at) {
  const pop = h("div.seat-colors.panel", {}, SEAT.map((c, i) => {
    const has = S.seats.find((s) => s.color === i), mine = has === S.seats[me()], taken = has && !has.bot && !mine;
    return h("button.seat-color", { style: { "--c": c.color, "--ink": c.ink }, "aria-pressed": String(mine), "aria-label": c.name, "data-tip": taken ? `${c.name}\n${has.name} has it` : has?.bot ? `${c.name}\n${has.name} swaps with you` : c.name, disabled: taken,
      onclick: () => { pop.remove(); store.setOpt("color", i); net.send({ t: "me", color: i }); } }, mine ? ico("check") : taken ? has.name[0].toUpperCase() : has?.bot ? ico("bot") : null);
  }));
  const r = at.getBoundingClientRect();
  document.body.append(pop);
  Object.assign(pop.style, { left: Math.max(6, Math.min(innerWidth - pop.offsetWidth - 6, r.left)) + "px", top: Math.min(innerHeight - pop.offsetHeight - 6, r.bottom + 6) + "px" });
  setTimeout(() => document.addEventListener("pointerdown", (e) => { if (!pop.contains(e.target)) pop.remove(); }, { once: true }), 0);
}

/* ---------- the table ---------- */

function table() {
  mode = null; draft = null; lastEvent = 0; lob = null;
  sound.load();
  ui = {
    at: {},
    stage: h("div.stage"), offers: h("div.offers"), place: h("div.placecard.panel", { hidden: true, onclick: () => shutPlace() }),
    feed: h("div.feed", { role: "log", "aria-live": "polite", "aria-label": "Game log" }), chat: chatPanel(true), bank: h("div.bank.panel"), track: h("div.track", { hidden: true }), extra: h("div.extra", { hidden: true }), players: h("ul.players"),
    tip: h("div.lesson.panel", { hidden: true }), trade: h("div.trade"), dice: h("button.dice", { onclick: () => act("roll") }), status: h("div.status.panel"), timer: h("div.timer.panel", { "data-tip": "Time left" }),
    hand: h("div.hand.panel"), actions: h("div.actions"),
  };
  ui.side = h("aside.side", {}, h("section.history.panel", {}, ui.feed), ui.chat.el, ui.bank, ui.players);
  mount("table", ui.stage, rail("table"), ui.track, ui.offers, ui.place, ui.side,
    h("footer.dock", {},
      ui.top = h("div.dock-top", {}, h("div.dock-left", {}, ui.tip, ui.trade), h("div.dock-right", {}, ui.dice, h("div.status-row", {}, ui.extra, ui.status, ui.timer))),
      h("div.dock-row", {}, ui.hand, ui.actions)));
  board = new Board(ui.stage, {
    onSpot, confirm: () => show.confirm, onPick: () => drawStatus(),
    onHex: (i, el, hover) => { // hovering waits a moment, so crossing the board doesn't flash a card for every hex
      clearTimeout(ui.placeOn);
      if (!hover) return i === ui.placeShut ? (ui.placeShut = null) : placeCard(i); // tapping the same hex again closes it
      if (show.cards && !ui.stage.classList.contains("choosing")) ui.placeOn = setTimeout(() => placeCard(i, true), ui.place.hidden ? 450 : 80);
    },
  });
}

const STATUS_H = 50; // room for two lines, the same as .status in the stylesheet
function layout() { // keep the board clear of the panels
  const high = (el) => el?.offsetHeight || 0, small = narrow(), list = high(ui.players), top = list + (small && high(ui.track) ? high(ui.track) + 6 : 0), dock = high($(".dock-row")) + high(ui.status);
  document.documentElement.style.setProperty("--list-h", list + "px");
  document.documentElement.style.setProperty("--row-h", high($(".dock-row")) + "px");
  document.documentElement.style.setProperty("--players-h", top + "px");
  document.documentElement.style.setProperty("--dock-h", dock + 28 + "px");
  const rest = high($(".dock-row")) + STATUS_H; // not the status bar's real height: a longer message must never resize the map
  const pad = small ? { top: 62 + top, right: 4, bottom: rest + 18, left: 4 } : { top: 6, right: ui.side.offsetWidth + 16, bottom: rest + 22, left: ui.track.hidden ? 56 : 92 };
  if (JSON.stringify(pad) !== JSON.stringify(board.pad)) { board.pad = pad; if (!board.moved) board.fit(false); }
}

async function update() {
  const g = G(), b = board;
  if (mode && !canBuild()) mode = null;
  if (me() >= 0) useColor(seatColor(me()).color);
  if (ui.phase !== g.phase) { ui.phase = g.phase; ui.phaseAt = performance.now(); } // Roll becomes End turn, so a double click mustn't end it
  if (draft && (g.phase !== "main" || me() < 0)) draft = null;
  if (draft) fitDraft();
  if (offered && g.offers.some((o) => o.from === me())) offered = null;
  drawPlayers(); drawBank(); drawRivalry(); drawStatus(); drawDice(); drawOffers(); drawHand(); drawActions(); drawTrade(); drawTip();
  layout();
  await b.setup(g);
  if (b !== board || g !== G()) return; // a newer state is already on its way
  b.update(g);
  drawCorners();
  setSpots();
  events();
  dialogs();
}

/* ---------- players ---------- */

const mini = (cls, name, n, tip) => h("span.mini", { class: cls, "data-tip": tip }, ico(name), h("b", {}, n));

function drawPlayers() {
  const g = G(), wait = waiting(g), n = g.players.length;
  const order = me() < 0 ? g.players.map((_, i) => i) : g.players.map((_, k) => (me() + 1 + k) % n); // turn order, you at the bottom
  const next = nextUp(g);
  ui.players.classList.toggle("tight", n > 4);
  ui.players.classList.toggle("riv", !!g.rivalry);
  paint(ui.players, ...order.map((i) => {
    const p = g.players[i], s = S.seats[i], c = seatColor(i);
    const stat = (area, name, v, tip, on) => h("span.stat", { class: `${area} ${on ? "on" : v ? "" : "zero"}`, "data-tip": tip }, ico(name), v);
    const rob = g.phase === "steal" && myTurn() && g.victims.includes(i);
    return h("li.player.panel", { onclick: rob ? () => act("steal", { from: i }) : null, "data-tip": rob ? `Take a card from ${s.name}` : null, "data-k": `seat${i}`, "data-seat": i, class: `${rob ? "pulse rob" : g.phase !== "over" && g.turn !== i && !wait.includes(i) ? "rest" : ""} ${g.turn === i && g.phase !== "over" ? "turn" : ""} ${wait.includes(i) ? "wait" : ""} ${i === me() ? "me" : ""} ${s.on ? "" : "off"} ${i === next ? "next" : ""}`, style: { "--c": c.color, "--ink": c.ink } },
      h("span.pname", { "data-clip": true, title: s.name }, s.name),
      h("span.face", {}, avatar(i), h("span.points", { "data-tip": i === me() && p.honors?.length ? `${plural(p.points, "point")}, ${p.honors.length} hidden from others` : plural(p.points, "point") }, p.points)),
      mini(`back at-a ${p.handN > handLimit(g, i) ? "over" : ""}`, "cards", p.handN, `${plural(p.handN, "resource card")}${p.handN > handLimit(g, i) ? `\nOver ${handLimit(g, i)}: loses half on a 7` : ""}`),
      mini("deck at-b", "idcard", p.cardsN, plural(p.cardsN, "BruinCard")),
      g.rivalry && mini("perk at-p", "cards", p.perksN, plural(p.perksN, "perk card")),
      g.rivalry && h("span.at-g", { "data-tip": `${progTip(p)}\nGuards\t${guardsOf(g, i)}\nBear Defender pins\t${p.pins}` }, progGrid(p)),
      stat("at-c", "paw", p.joes, `${plural(p.joes, "Joe Bruin")} played${g.den === i ? "\nHolds The Den, 2 points" : ""}`, g.den === i),
      stat("at-d", "walk", p.walk, `Longest walk: ${p.walk}${g.longest === i ? "\nLongest Bruin Walk, 2 points" : ""}`, g.longest === i),
      i === next && h("span.next-tag", { "data-tip": "Plays next. Turns go down the list, then back to the top" }, "Next"),
      p.raised && h("span.flag", { "data-tip": "Wants to build in the passing period" }, ico("hand")),
      s.away && h("span.flag", { "data-tip": "Disconnected, a bot is playing" }, ico("clock")),
      me() < 0 && s.bot && h("button.btn.sm", { onclick: () => net.send({ t: "claim", id: s.id, name: store.name }) }, "Take seat"));
  }));
}

// Whose turn comes after this one. The opening goes round once and then back.
function nextUp(g) {
  const n = g.players.length;
  if (g.phase === "over") return -1;
  if (g.phase !== "setup") return (g.turn + 1) % n;
  const i = g.setup.i + 1;
  return i >= 2 * n ? g.first : (g.first + (i < n ? i : 2 * n - 1 - i)) % n;
}

/* ---------- Rivalry Week: the countdown to game day, your programs, guards and paint ---------- */

const TOOL_TIP = { guard: "Keeps the Trojan out of one building, and counts on game day", senior: "Promote a guard: counts for 1 more, and stays on after game day", scrub: "Cleans the paint off, so it pays again" };
let menu = null; // which of the two buttons above the action bar is open: "guards" or "programs"
const TOOLS = ["guard", "senior", "scrub"], STEPS = 7;
const rivalStep = (g) => Math.min(STEPS - 1, Math.floor((1 - g.rivalry.left / weekOf(g.players.length)) * STEPS)); // how far down the track they are
const progGrid = (p) => h("span.prog-grid", {}, [2, 1, 0].flatMap((l) => PROGRAMS.map((k) => h("i", { class: `${k} ${p.programs[k] > l ? "on" : ""}` }))));
const progTip = (p) => PROGRAMS.map((k) => `${PROGRAM[k].name}\t${p.programs[k]} of 3`).join("\n");
const growable = (g, p, k) => myTurn() && g.phase === "main" && p.programs[k] < 3 && p.buzz >= PROGRAM_COST[p.programs[k]];
const usable = (g, kind) => canBuild() && !g.freeWalks && canAfford(g, me(), kind) && spots[kind](g, me()).length > 0;

function drawRivalry() {
  const g = G(), R = g.rivalry, p = g.players[me()];
  ui.track.hidden = !R; ui.extra.hidden = !R || !p;
  if (!R) return;
  const have = allGuards(g), need = rivals(g), safe = have >= need, at = rivalStep(g);
  // The rivals walk down the left edge. The last step is game day.
  const each = g.players.map((_, i) => guardsOf(g, i)), most = Math.max(...each), ahead = each.flatMap((n, i) => (n === most ? [S.seats[i].name] : []));
  ui.track.dataset.tip = `Game day in\t${plural(R.left, "turn")}\nRivals coming\t${need}\nGuards, all together\t${have}\n${g.players.map((_, i) => `${S.seats[i].name}\t${each[i]}`).join("\n")}\n${safe ? `The Bear is safe so far. ${ahead.length > 1 ? "Tied for most guards, so 2 Buzz each" : `The pin would go to ${ahead[0]}`}` : `${need - have} more needed between you all, or nobody gets a pin and whoever has the fewest is painted`}`;
  ui.track.className = `track ${safe ? "safe" : ""} ${R.left <= g.players.length ? "soon" : ""}`;
  paint(ui.track, Array.from({ length: STEPS }, (_, i) => h("span.step", { class: i === at ? "at" : i < at ? "past" : "" }, h("i"), i === at && h("span.versus", {}, h("span.raid", {}, art("trojan"), h("b", {}, need)), h("span.held", {}, ico("shield"), h("b", {}, have))))),
    h("span.step.goal", {}, h("i"), h("b", {}, R.left)));
  if (!p) return;
  const placing = TOOLS.includes(mode), painted = spots.scrub(g, me()).length > 0;
  const tool = (kind) => {
    const cost = costOf(g, me(), kind), why = !spots[kind](g, me()).length ? { guard: "All your buildings are guarded", senior: "Post a guard first", scrub: "Nothing of yours is painted" }[kind] : !canAfford(g, me(), kind) ? "Not enough cards" : "", can = usable(g, kind), short = why === "Not enough cards" && myTurn() && g.phase === "main" && !g.freeWalks;
    return h("button.build", { "data-k": kind, class: can ? "can" : "", disabled: !can && !short, "aria-label": PIECE[kind].name,
      "data-tip": `${PIECE[kind].name}\n${costRows(cost)}\n${TOOL_TIP[kind]}${short ? `\n${askFor(cost)}` : why ? `\n${why}` : ""}`,
      onclick: () => { menu = null; if (short) { drawRivalry(); openTrade({ want: missing(cost) }); } else setMode(kind); } }, art(kind), costDots(cost));
  };
  const program = (k) => {
    const x = PROGRAM[k], l = p.programs[k], can = growable(g, p, k);
    return h("button.build", { "data-k": k, class: `prog ${k} ${can ? "can" : ""}`, disabled: !can, "aria-label": `${x.name}, level ${l}`,
      "data-tip": `${x.name}\t${l} of 3\n${x.levels.map((t, i) => `${i < l ? "\u2713 " : `${PROGRAM_COST[i]} Buzz: `}${t}`).join("\n")}`, onclick: () => { menu = null; act("program", { name: k }); drawRivalry(); } },
      ico(x.icon), l < 3 && h("b.left", {}, ico("bolt"), PROGRAM_COST[l]), h("span.levels", {}, [0, 1, 2].map((i) => h("i", { class: i < l ? "on" : "" }))));
  };
  const toggle = (k) => { menu = menu === k ? null : k; Kit.play(menu ? "open" : "close"); drawRivalry(); };
  paint(ui.extra,
    menu && h("div.pop-row", { "data-k": "pop", role: "group", "aria-label": menu === "guards" ? "Guards" : "Programs" }, (menu === "guards" ? TOOLS.map(tool) : PROGRAMS.map(program))),
    h("button.build", { "data-k": "guards", class: placing || TOOLS.some((k) => usable(g, k)) ? "can" : "", "aria-pressed": String(placing || menu === "guards"), "aria-label": "Guards",
      "data-tip": placing ? "Cancel (Esc)" : `Guards (5)\nYours on game day\t${guardsOf(g, me())}${painted ? "\nOne of your buildings is painted" : ""}`, onclick: () => (placing ? setMode(null) : toggle("guards")) },
      placing ? ico("x") : art("guard"), !placing && h("b.left", { class: painted ? "alert" : "" }, painted ? ico("brush") : guardsOf(g, me()))),
    h("button.build", { "data-k": "programs", class: PROGRAMS.some((k) => growable(g, p, k)) ? "can" : "", "aria-pressed": String(menu === "programs"), "aria-label": "Programs",
      "data-tip": `Programs (6)\n${progTip(p)}\nYour Buzz\t${p.buzz}`, onclick: () => toggle("programs") }, progGrid(p)));
}
document.addEventListener("pointerdown", (e) => { if (menu && !e.target.closest?.(".extra")) { menu = null; if (ui && G()) drawRivalry(); } });

function drawBank() {
  const g = G(), mine = (r) => (me() < 0 ? "" : `\nYour rate\t${rate(g, me(), r)}:1`);
  paint(ui.bank, h("span.bank-mark", { "data-tip": "The bank" }, ico("bank")),
    ...RES.map((r) => mini(r, RESOURCE[r].icon, g.bank[r], `${RESOURCE[r].name}\nIn the bank\t${g.bank[r]}${mine(r)}`)),
    mini("deck", "idcard", g.deckN, `${plural(g.deckN, "BruinCard")} left`));
}

/* ---------- what is happening ---------- */

const DOTS = { 1: [5], 2: [1, 9], 3: [1, 5, 9], 4: [1, 3, 7, 9], 5: [1, 3, 5, 7, 9], 6: [1, 3, 4, 6, 7, 9] };
const die = (n) => h("span.die", { "aria-label": n }, Array.from({ length: 9 }, (_, i) => h("i", { class: DOTS[n]?.includes(i + 1) ? "on" : "" })));

function hint() {
  const g = G(), t = g.turn, mine = t === me(), them = (verb) => [who(t), ` ${verb}`];
  switch (g.phase) {
    case "setup": return g.setup.step === "dorm" ? (mine ? "Place a dorm on any corner" : them("is placing a dorm")) : mine ? "Now a walk beside it" : them("is placing a walk");
    case "roll": return mine ? "Your turn. Roll the dice" : them("is up");
    case "discard": return ["Trojan raid! Discarding: ", Object.keys(g.discard).map((i, k) => [k ? ", " : "", who(Number(i))])];
    case "robber": return mine ? "Move the Trojan to any other hex" : them("is moving the Trojan");
    case "steal": return mine ? "Take a card from" : them("is choosing who to rob");
    case "passing": return g.passing.seat === me() ? "Passing period. Build, then tap Done" : ["Passing period: ", who(g.passing.seat)];
    case "over": return [who(g.winner), g.winner === me() ? " graduate!" : " graduates!"];
    default:
      if (!mine) return them("is building and trading");
      if (g.freeWalks) return `Place ${plural(g.freeWalks, "free walk")}`;
      return mode ? { walk: "Pick a side for your walk", dorm: "Pick a corner for your dorm", landmark: "Pick a dorm to turn into a landmark", guard: "Pick a building to guard", senior: "Pick a guard to promote", scrub: "Pick a painted building" }[mode] : "Build, trade, or end your turn";
  }
}

// "Place a dorm" shows the dorm. While you pick a spot the picture is of what you are placing.
const hintArt = (x) => (mode && myTurn() ? [art(mode), " ", x] : rich(x, { pieces: true }));

const takeBack = () => { if (!S.undo) return; S.undo = null; mode = null; act("undo"); drawStatus(); };
let undoEnds, undoFor = {}; // the button goes away by itself when time is up
function watchUndo() {
  clearTimeout(undoEnds);
  if (S.undo && undoFor.id !== G().eventId) undoFor = { id: G().eventId, ms: S.undo.ms }; // later updates must not restart its countdown
  if (S.undo) undoEnds = setTimeout(() => { S.undo = null; if (ui && G()) drawStatus(); }, S.undo.ms);
}

function drawStatus() {
  const g = G(), mine = waiting(g).includes(me()), at = g.phase === "over" ? g.winner : g.phase === "passing" ? g.passing.seat : g.turn;
  const pick = g.phase === "steal" && myTurn() && g.victims.map((i) => h("button.btn.sm.pulse", { onclick: () => act("steal", { from: i }) }, avatar(i), S.seats[i].name, h("span.muted", {}, g.players[i].handN)));
  ui.status.classList.toggle("mine", mine);
  ui.status.classList.toggle("call", mine && (g.phase !== "main" || !!g.freeWalks || !!mode)); // it grows and shrinks while the game can't go on without you
  paint(ui.status, avatar(at),
    h("span.hint", {}, board?.picked != null ? (board.picked.kind === "dorm" ? earns(board.picked.id) : "Tap the button to confirm") : hintArt(hint())), ...(pick || []),
    ...(g.freeWalks && myTurn() ? [h("button.icon-btn.sm", { title: "Skip free walks", onclick: () => act("end"), html: icon("x") })] : []),
    ...(g.phase === "over" ? [h("button.btn.primary.sm.results-btn", { "data-k": "results", "data-tip": "Final standings and stats (E)", onclick: () => over() }, ico("trophy"), "Results")] : []),
    ...(S.undo ? [h("button.icon-btn.sm.undo", { "data-k": `undo${g.eventId}`, title: `Take back the ${PIECE[S.undo.kind].name.toLowerCase()} (Z)`, style: { "--ms": `${undoFor.ms}ms` }, onclick: takeBack, html: icon("reset") })] : []),
    ...(me() < 0 ? [h("span.chip", {}, ico("eye"), "Watching")] : []));
  ui.timer.hidden = S.clock == null;
}
setInterval(() => { // countdown for the turn timer
  if (!S?.game || S.clock == null || !ui) return;
  const left = Math.ceil(Math.max(0, S.clock - (performance.now() - S.at)) / 1000);
  const text = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}`;
  if (ui.timer.textContent !== text) {
    ui.timer.textContent = text;
    if (left > 0 && left < 11 && waiting(G()).includes(me())) sound.fx("tick");
  }
  ui.timer.classList.toggle("low", left < 11);
}, 250);

function drawDice() { // they sit by the buttons, and you roll by tapping them
  const g = G(), ready = myTurn() && g.phase === "roll", d = g.dice || [3, 5];
  ui.dice.hidden = g.phase === "setup" || (!g.dice && !ready);
  ui.dice.className = `dice ${ready ? "ready" : g.phase === "roll" ? "old" : ""} ${ui.rolling ? "roll" : ""}`;
  ui.dice.disabled = !ready;
  ui.dice.setAttribute("aria-label", ready ? "Roll the dice" : `Rolled ${d[0] + d[1]}`);
  paint(ui.dice, ...d.map(die), ...(ready ? [] : [h("b", {}, d[0] + d[1])]));
}

// One short lesson the first time you meet each step. The check puts it away for good.
const TIPS = {
  dorm: ["dorm", "Place your first dorm", "It earns a card from each hex it touches when that hex's number is rolled."],
  walk: ["walk", "Now a walk beside it", "Walks lead to your next dorm, which must be at least 2 walks away from any other."],
  roll: ["dice", "Roll the dice", "Every hex with that number pays the dorms beside it, on anyone's turn."],
  main: ["swap", "Trade and build", "Swap with friends or the bank, build what you can pay for, then tap the hourglass."],
  robber: ["trojan", "Move the Trojan", "Its hex stops paying, and you take a card from someone living beside it."],
};

function drawTip() {
  const g = G(), seen = store.opt("tipsSeen", []), step = g.phase === "setup" ? g.setup.step : g.phase;
  const tip = show.tips && myTurn() && !draft && !seen.includes(step) && TIPS[step];
  ui.tip.hidden = !tip;
  if (!tip || ui.tipAt === step) { if (!tip) ui.tipAt = null; return; }
  ui.tipAt = step;
  const [pic, title, text] = tip;
  ui.tip.replaceChildren(pieceArt[pic] ? art(pic, seatColor(me()).color) : h("span.art-piece", {}, ico(pic)),
    h("div", {}, h("b", {}, title), h("p", {}, rich(text, { pieces: true }))),
    h("button.build.can.lesson-ok", { title: "Got it", onclick: () => { store.setOpt("tipsSeen", [...new Set([...store.opt("tipsSeen", []), step])]); drawTip(); } }, ico("check")));
  Kit.init(ui.tip);
}

// Offers sit at the top right of the board: who is in it, what comes to you, what you give, and square buttons.
function drawOffers() {
  const g = G(), folded = (ui.folded ??= new Set());
  const row = (side, face, arrow, cards) => h("div.trade-row", { class: side }, h("span.trade-who", {}, face, ico(arrow)),
    RES.filter((r) => cards[r]).map((r) => h("span.hcard", { class: `${r} ${fan(cards[r])}`, "data-tip": RESOURCE[r].name }, ico(RESOURCE[r].icon), h("b", {}, cards[r]))));
  const btn = (name, on, tip, onclick, { call, ...more } = {}) => h("button.build", { class: `${on ? "can" : ""} ${call ? "pulse" : ""}`, disabled: !on, "data-tip": tip, "aria-label": tip.split("\n")[0], onclick, ...more }, ico(name));
  const SAYS = { yes: ["check", "yes"], no: ["x", "no, or doesn't have it"], wait: ["hourglass", "thinking"] };
  const reply = (o, i, mine) => { const a = o.to[i], [name, says] = SAYS[a], c = seatColor(i), tip = `${S.seats[i].name}: ${says}${mine && a === "yes" ? "\nTap to trade" : ""}`; // one tile a player, in their color, with their answer on it
    return h("button.reply", { "data-k": `to${i}`, class: `${a} ${mine && a === "yes" ? "pulse" : ""}`, disabled: !mine || a !== "yes", "data-tip": tip, "aria-label": tip.split("\n")[0], style: { "--c": c.color, "--ink": c.ink }, onclick: () => act("deal", { id: o.id, with: i }) }, ico(name)); };
  paint(ui.offers, ...g.offers.filter((o) => o.to[me()] !== "no").map((o) => {
    const asked = o.to[me()], mine = o.from === me(), able = asked && has(g.players[me()].hand, o.want), people = Object.keys(o.to).map(Number);
    const shut = folded.has(o.id), fold = () => { shut ? folded.delete(o.id) : folded.add(o.id); drawOffers(); };
    return h("div.offer", { "data-k": `offer${o.id}`, role: "group", "aria-label": mine ? "Your offer" : `Offer from ${S.seats[o.from].name}` },
      h("header.panel", {}, asked ? [avatar(o.from), h("b", {}, S.seats[o.from].name)] : h("div.replies", {}, people.map((i) => reply(o, i, mine))),
        h("button.icon-btn.sm", { "data-tip": shut ? "Show" : "Fold", "aria-label": shut ? "Show the offer" : "Fold the offer", onclick: fold, html: icon(shut ? "chevron-down" : "chevron-up") })),
      !shut && h("div.offer-body.panel", {},
        asked ? row("want", avatar(o.from), "down", o.give) : row("want", ico("people"), "down", o.want),
        h("div.offer-foot", {}, asked ? row("give", avatar(me()), "up", o.want) : row("give", avatar(o.from), "up", o.give),
        h("div.offer-btns", {}, mine
          ? [btn("pencil", true, "Change it", () => openTrade(o)), btn("x", true, "Withdraw", () => act("cancel", { id: o.id }))]
          : asked && [o.from === g.turn && btn("pencil", true, "Counter", () => openTrade({ give: o.want, want: o.give })),
            btn("x", true, "Decline", () => act("answer", { id: o.id, yes: false }), { call: !able }),
            btn("check", able && asked !== "yes", asked === "yes" ? "You said yes" : able ? "Accept" : "You don't have the cards", () => act("answer", { id: o.id, yes: true }), { call: able && asked === "wait", "aria-pressed": String(asked === "yes") })]))));
  }));
}

/* ---------- your hand and buttons ---------- */

const fan = (n) => (n > 1 ? `s${Math.min(n, 4)}` : ""); // several of a kind peek out from behind each other

function drawHand() {
  const g = G(), p = g.players[me()];
  if (!p) return paint(ui.hand, h("span.muted", {}, "Take a bot's seat to join in."));
  const left = (r) => p.hand[r] - (draft?.give[r] || 0); // cards in your offer leave your hand until you take them back
  for (const el of ui.hand.querySelectorAll("[data-res]")) ui.at[el.dataset.res] = el.getBoundingClientRect(); // where a card was, for when it flies off
  const old = ui.counts || {}, fits = (g.phase === "main" || g.phase === "roll") && myTurn() && !g.played;
  const card = (cls, name, n, more) => h("button.hcard", { "data-k": name, class: cls, ...more }, ico(name), n > 1 || (n && (more["data-res"] || cls === "buzzcard")) ? h("b", {}, n) : null);
  paint(ui.hand,
    ...RES.filter((r) => p.hand[r]).map((r) => card(`${r} ${p.hand[r] > (old[r] ?? p.hand[r]) ? "gain" : ""} ${left(r) ? fan(left(r)) : "none"}`, RESOURCE[r].icon, left(r), {
      "data-res": r, disabled: !left(r), "aria-label": `${RESOURCE[r].name}: ${left(r)}`, "data-tip": `${RESOURCE[r].name}\t${p.hand[r]}\nBank rate\t${rate(g, me(), r)}:1`,
      onclick: () => { if (g.phase === "main") startTrade(r); } })),
    p.buzz > 0 && card("buzzcard", "bolt", p.buzz, { "aria-label": `Buzz: ${p.buzz}`, "data-tip": `Buzz\t${p.buzz}\nEarned each time a landmark pays\nGrows your programs`, onclick: () => { menu = "programs"; drawRivalry(); } }),
    ...Object.keys(CARDS).filter((c) => p.cards[c]).map((c) => {
      const old = p.cards[c] - p.fresh[c], ok = fits && old > 0 && (g.phase === "main" || c === "joe");
      return card(`deck ${ok ? "ok" : "idle"}`, CARDS[c].icon, p.cards[c], { "aria-label": CARDS[c].name, "data-tip": `${CARDS[c].name}\n${CARDS[c].what}${old ? "" : "\nPlayable next turn"}`, onclick: () => cardDialog(c, ok) });
    }),
    ...p.honors.map((x) => card("honor", "trophy", 1, { "data-k": x, "aria-label": HONOR[x].name, "data-tip": `${HONOR[x].name}\nWorth 1 point, hidden until the end`, onclick: () => cardDialog(x, false) })),
    ...Object.keys(PERK).filter((c) => p.perks?.includes(c)).map((c) => {
      const n = p.perks.filter((x) => x === c).length, x = PERK[c], why = myTurn() && g.phase === "main" ? perkBlocked(g, me(), c) : "Playable on your turn, after you roll";
      return card(`perk ${why ? "idle" : "ok"}`, x.icon, n, { "data-k": `perk-${c}`, "aria-label": x.name, "data-tip": `${x.name}\n${x.what}${why ? `\n${why}` : ""}`, onclick: () => perkDialog(c, why) });
    }));
  ui.hand.classList.toggle("heavy", total(p.hand) > handLimit(g, me()));
  ui.counts = { ...p.hand };
}

// What a thing costs next to what you hold: "Research 1 of 3". On the button, squares you can't fill yet are hollow.
const costRows = (cost) => Object.entries(cost).filter(([, n]) => n).map(([r, n]) => { const have = Math.min(n, G().players[me()].hand[r]); return `${RESOURCE[r].name}\t${have < n ? `${have} of ${n}` : `${n} \u2713`}`; }).join("\n");
const costDots = (cost) => h("span.cost", {}, Object.entries(cost).flatMap(([r, n]) => Array.from({ length: n }, (_, i) => h("i", { class: `${r} ${i < G().players[me()].hand[r] ? "" : "need"}` }))));
const askFor = (cost) => { const m = Object.entries(missing(cost)).filter(([, n]) => n); return m.length ? `Tap to trade for ${m.map(([r, n]) => `${n} ${RESOURCE[r].name}`).join(m.length > 2 ? ", " : " and ")}` : ""; };
const missing = (cost) => Object.fromEntries(RES.map((r) => [r, Math.max(0, (cost[r] || 0) - G().players[me()].hand[r])]));

// After a quiet while on your turn the hourglass asks too, even when there is still something you could buy.
let nudge = false, touched = performance.now();
const touch = () => { touched = performance.now(); if (nudge) { nudge = false; if (ui && G()) drawActions(); } };
for (const ev of ["pointerdown", "keydown"]) document.addEventListener(ev, touch, true);
setInterval(() => { if (!nudge && ui && G()?.phase === "main" && myTurn() && performance.now() - Math.max(touched, ui.phaseAt || 0) > 6000) { nudge = true; drawActions(); } }, 1000);

// Trade, BruinCard, walk, dorm, landmark, then whatever moves the game along.
function drawActions() {
  const g = G(), mine = myTurn();
  ui.actions.hidden = me() < 0;
  if (me() < 0) return;
  const have = count(g, me()), build = canBuild(), color = seatColor(me()).color;
  const btn = (kind, key) => {
    const buy = kind === "buy", what = buy ? "card" : kind, cost = costOf(g, me(), what), left = buy ? g.deckN : LIMIT[kind] - have[kind], p = PIECE[what], on = mode === kind;
    const pay = canAfford(g, me(), what), room = buy || !build || spots[kind](g, me()).length > 0;
    const why = !left ? "None left" : !room ? "Nowhere to put one yet" : !pay ? "Not enough cards" : "";
    const short = why === "Not enough cards" && build && g.phase === "main";
    const tip = `${on ? "Cancel (Esc)" : `${p.name} (${key})`}\n${costRows(cost)}\n${p.worth ? `Worth\t${p.worth}\n` : ""}Left\t${left}${why && build && !short ? `\n${why}` : ""}${short ? `\n${askFor(cost)}` : ""}`;
    return h("button.build", { "data-kind": kind, class: on || (build && !why && !g.freeWalks) ? "can" : "", "aria-pressed": String(on), "aria-label": p.name, "data-tip": tip, disabled: !build || !!g.freeWalks || (!!why && !short), onclick: () => (short ? openTrade({ want: missing(cost) }) : buy ? act("buy") : setMode(on ? null : kind)) },
      on ? ico("x") : buy ? ico("idcard") : art(kind, color), !on && h("b.left", {}, left), costDots(cost));
  };
  const last = (name, title, type, cls, more) => h("button.build.go", { class: cls, title, "aria-label": title.replace(/ \(.*|\n.*/s, ""), onclick: () => { if (!type) return over(); if (type !== "end" || performance.now() - ui.phaseAt > 500) act(type, more?.send); }, disabled: more?.off, "aria-pressed": more?.on }, ico(name));
  const raised = !!g.players[me()].raised;
  const left = { walk: LIMIT.walk - have.walk, dorm: LIMIT.dorm - have.dorm, landmark: LIMIT.landmark - have.landmark };
  const idle = !draft && !g.freeWalks && !g.offers.some((o) => o.from === me() && Object.values(o.to).some((a) => a !== "no")) && !(g.deckN && canAfford(g, me(), "card")) // nothing left to pay for, so the hourglass asks
    && !Object.keys(left).some((k) => left[k] && canAfford(g, me(), k) && spots[k](g, me()).length)
    && !(g.rivalry && (TOOLS.some((k) => usable(g, k)) || PROGRAMS.some((k) => growable(g, g.players[me()], k)) || g.players[me()].perks.some((c) => !perkBlocked(g, me(), c))));
  const main = g.phase === "over" ? last("trophy", "Results (E)", null, "can") : g.phase === "passing" && g.passing.seat === me() ? last("check", "Done (E)", "end", "can pulse")
    : mine && g.phase === "roll" ? last("dice", "Roll (R)", "roll", "can pulse")
    : g.opts.passing && g.players.length >= 5 && !mine && !["setup", "over", "passing"].includes(g.phase) ? last("hand", raised ? "You'll build when this turn ends\nTap to take it back" : "Ask to build when this turn ends", "raise", "can", { send: { on: !raised }, on: String(raised) })
    : last("hourglass", "End turn (E)", "end", mine && g.phase === "main" ? `can ${idle || (nudge && !draft && !g.freeWalks && !mode) ? "pulse" : ""}` : "", { off: !(mine && g.phase === "main") });
  paint(ui.actions,
    h("button.build.swap", { class: draft || (mine && g.phase === "main" && !g.freeWalks) ? "can" : "", "data-tip": draft ? "Close (Esc)" : "Trade (T)\nWith players or the bank", "aria-label": draft ? "Close trade" : "Trade", disabled: g.phase !== "main" || !!g.freeWalks, onclick: () => { if (!draft) return startTrade(); Kit.play("close"); endTrade(); } }, ico(draft ? "x" : "swap")),
    btn("buy", "4"), btn("walk", "1"), btn("dorm", "2"), btn("landmark", "3"), main);
  Kit.init(ui.actions);
}

function openTrade(d) {
  if (G().phase !== "main" || G().freeWalks) return;
  if (mode) setMode(null);
  draft = { give: { ...d?.give }, want: { ...d?.want } };
  fitDraft(); redraft(); setSpots(); drawActions(); drawTip();
  Kit.play("open");
}
function startTrade(r) { // tapping a card in your hand starts an offer with it
  if (!draft) openTrade();
  if (draft && r) move("give", r, 1);
}
const endTrade = () => { draft = null; redraft(); setSpots(); drawActions(); drawTip(); };
const fitDraft = () => { const { hand } = G().players[me()]; for (const r of RES) if (draft.give[r] > hand[r]) draft.give[r] = hand[r]; };

function setMode(m) {
  mode = m; draft = null;
  setSpots(); drawStatus(); drawActions(); drawRivalry(); drawTrade(); drawTip();
}

// Point at any corner that can still take a dorm to see what it would earn.
const share = (x) => `${Math.round(x * 100)}% of rolls`;
function drawCorners() {
  const g = G(), tips = {};
  if (g.phase !== "over") geoOf(g).nodes.forEach((n, i) => {
    if (g.buildings[i] || n.near.some((m) => g.buildings[m])) return;
    const p = prospects(g, i), on = Object.entries(p.res);
    if (!on.length) return;
    tips[i] = `A dorm here would earn\n${on.map(([r, nums]) => `${RESOURCE[r].name}\ton ${nums.join(" and ")}`).join("\n")}\nPays on\t${share(p.share)}${p.stop ? `\nBus stop\t${p.stop === "any" ? "3:1 for any card" : `2:1 for ${RESOURCE[p.stop].name}`}` : ""}${p.blocked ? `\nThe Trojan blocks the ${RESOURCE[p.blocked].name} for now` : ""}`;
  });
  board.corners(tips);
}
// The same in the status bar once a corner is picked, for phones, where nothing can be pointed at.
const earns = (id) => { const p = prospects(G(), id); return h("span.earns", {}, "Earns ", Object.entries(p.res).map(([r, nums]) => h("span.rescount", {}, resIcon(r), nums.join(", "))), h("span.muted", {}, share(p.share)), p.stop && h("span.muted", { "data-tip": "Bus stop" }, ico("bus"), p.stop === "any" ? "3:1" : ["2:1", resIcon(p.stop)])); };

function setSpots() {
  const g = G(), c = me() >= 0 ? seatColor(me()).color : "#fff";
  if (me() < 0 || g.phase === "over") return board.spots(null);
  if (g.phase === "setup" && myTurn()) return board.spots([[g.setup.step, spots[g.setup.step](g, me())]], c);
  if (g.phase === "robber" && myTurn()) return board.spots([["hex", g.hexes.map((_, i) => i).filter((i) => canRob(g, i, me()))]]);
  if (g.phase === "steal" && myTurn()) return board.spots([["victim", geoOf(g).hexes[g.robber].nodes.filter((n) => g.victims.includes(g.buildings[n]?.s))]]);
  if (g.freeWalks && myTurn() && g.phase === "main") return board.spots([["walk", spots.walk(g, me())]], c);
  if (mode && canBuild()) return board.spots([[mode, spots[mode](g, me())]], c);
  if (canBuild() && !draft) { // whatever you can pay for can also be built by tapping the map
    const have = count(g, me());
    return board.spots(["walk", "dorm", "landmark"].filter((k) => have[k] < LIMIT[k] && canAfford(g, me(), k)).map((k) => [k, spots[k](g, me())]), c, true);
  }
  board.spots(null);
}

function onSpot(kind, id) {
  if (kind === "hex") return act("robber", { hex: id });
  if (kind === "victim") return act("steal", { from: G().buildings[id].s });
  act(kind, { [kind === "walk" ? "edge" : "node"]: id });
  if (mode) { mode = null; drawActions(); drawRivalry(); }
}

/* ---------- trading ---------- */

// One kind of card as a button. A number shows how many.
const cardBtn = (r, n, { k, tip, label, ...more }) => h("button.hcard", { "data-k": k + r, "data-tip": tip || RESOURCE[r].name, "aria-label": `${label} ${RESOURCE[r].name}`, ...more, class: `${r} ${n === 0 ? "none" : ""} ${more.class || ""}` }, ico(RESOURCE[r].icon), n ? h("b", {}, n) : null);

// Two rows: tap a card above to pick it, tap it below to put it back.
function chooser(cards, { stock, need, counts }, change) {
  const picked = RES.flatMap((r) => Array(cards[r] || 0).fill(r)), move = (r, by) => { cards[r] = (cards[r] || 0) + by; sound.fx("card"); change(); };
  return [
    h("div.choose-row", {}, RES.filter(stock).map((r) => { const left = stock(r) - (cards[r] || 0); return cardBtn(r, counts || !left ? left : null, { k: "from", label: "Pick", disabled: !left || picked.length >= need, onclick: () => move(r, 1) }); })),
    h("div.choose-row.picked", {}, picked.map((r) => h("button.hcard", { class: r, "data-tip": "Put back", "aria-label": `Put back ${RESOURCE[r].name}`, onclick: () => move(r, -1) }, ico(RESOURCE[r].icon))), Array.from({ length: need - picked.length }, () => h("span.slot")))];
}

// What the bank would make of this draft: swaps it can do now, or how many of one card to put in so that it can.
function bankPlan() {
  const g = G(), n = total(draft.want), hand = g.players[me()].hand;
  if (!myTurn() || !n || RES.some((r) => (draft.want[r] || 0) > g.bank[r])) return null;
  const k = (r) => rate(g, me(), r), from = RES.filter((r) => draft.give[r]);
  if (from.length && from.every((r) => draft.give[r] % k(r) === 0)) {
    const give = from.flatMap((r) => Array(draft.give[r] / k(r)).fill(r)), get = RES.flatMap((r) => Array(draft.want[r] || 0).fill(r));
    if (give.length === n) return { swaps: give.map((x, i) => ({ give: x, get: get[i] })) };
  }
  if (from.length > 1) return null;
  const [r] = (from.length ? from : RES).filter((x) => !draft.want[x] && hand[x] >= k(x) * n).sort((a, b) => k(a) - k(b) || hand[b] - hand[a]);
  return r ? { fill: r, n: k(r) * n } : null;
}

const redraft = () => { drawTrade(); drawHand(); };
function move(side, r, by) { // put a card into one side of the draft, or take it back
  const g = G(), cap = side === "give" ? g.players[me()].hand[r] : 9, n = (draft[side][r] || 0) + by;
  if (n < 0 || n > cap) return;
  draft[side][r] = n;
  if (by > 0) draft[side === "give" ? "want" : "give"][r] = 0; // never a card for itself
  sound.fx("card");
  redraft();
}
const ready = () => draft && total(draft.give) > 0 && total(draft.want) > 0;
const sendOffer = () => { const no = nobody(); if (no) return Kit.toast(no, "info"); offered = draft; act("offer", draft); endTrade(); };
// Why this can't be asked of the table: a card in it that no other player holds.
function nobody() {
  const none = myTurn() && G().held && RES.filter((r) => draft?.want[r] && !G().held[r]);
  return none?.length ? `No other player has ${none.map((r) => RESOURCE[r].name).join(" or ")}` : "";
}

function drawTrade() { // what they give you, what you give them, and your hand below as the pile you pick from
  ui.top.classList.toggle("trading", !!draft);
  if (!draft || me() < 0) return paint(ui.trade);
  const g = G(), plan = bankPlan(), rates = (r) => `Bank rate\t${rate(g, me(), r)}:1`;
  const row = (side, who, arrow, tip, empty) => h("div.trade-row", { class: side }, h("span.trade-who", { "data-tip": tip }, who, ico(arrow)),
    RES.filter((r) => draft[side][r]).map((r) => cardBtn(r, draft[side][r], { k: side, label: "Take back", tip: `${RESOURCE[r].name}\nTap to take one back`, onclick: () => move(side, r, -1) })),
    !total(draft[side]) && h("span.muted", { "data-k": "empty" }, empty));
  const btn = (name, on, tip, onclick, badge) => h("button.build", { "data-k": name, class: on ? `can ${name === "people" || plan?.swaps ? "pulse" : ""}` : "", disabled: !on, "data-tip": tip, "aria-label": tip.split("\n")[0], onclick }, ico(name), badge && h("b.left", {}, badge));
  const bank = plan?.swaps ? "Trade with the bank" : plan ? `Bank wants\t${plan.n} ${RESOURCE[plan.fill].name}\nTap to put them in` : `Trade with the bank\n${RES.map((r) => `${RESOURCE[r].name}\t${rate(g, me(), r)}:1`).join("\n")}`;
  paint(ui.trade, h("div.trade-box", { role: "group", "aria-label": "Trade" },
    h("div.trade-main", {},
      h("div.trade-pal.panel", {}, RES.map((r) => cardBtn(r, null, { k: "ask", label: "Ask for", tip: `Ask for\t${RESOURCE[r].name}\n${rates(r)}${g.held && !g.held[r] ? "\nNo other player has it, only the bank" : ""}`, class: g.held && !g.held[r] ? "rare" : null, onclick: () => move("want", r, 1) }))),
      h("div.trade-rows.panel", {}, row("want", myTurn() ? ico("people") : avatar(g.turn), "down", "You get", "Pick from above"), row("give", avatar(me()), "up", "You give", "Pick from your hand"))),
    h("div.trade-side", {},
      myTurn() && btn("bank", !!plan, bank, () => { if (!plan.swaps) { draft.give = { [plan.fill]: plan.n }; return redraft(); } plan.swaps.forEach((x) => act("bank", x)); endTrade(); }, plan && (plan.swaps ? "\u2713" : `+${plan.n - (draft.give[plan.fill] || 0)}`)),
      btn("people", ready() && !nobody(), nobody() ? `${nobody()}\nThe bank may still trade` : myTurn() ? "Ask everyone (Enter)" : `Offer to ${S.seats[g.turn].name} (Enter)`, sendOffer))));
}

/* ---------- dialogs ---------- */

function open(kind, spec) {
  sheet?.close();
  const d = dialog({ ...spec, onClose: () => { if (sheet?.kind === kind) sheet = null; } });
  sheet = { kind, ...d };
  return d;
}

function dialogs() {
  const g = G(), need = me() >= 0 && g.phase === "discard" ? g.discard[me()] : 0;
  if (sheet?.kind === "discard" && !need) sheet.close();
  if (need && sheet?.kind !== "discard") discard(need);
  if (g.phase === "over") { if (sheet?.kind !== "over" && !ui.seenEnd) { ui.seenEnd = true; setTimeout(over, 900); } }
}

function discard(need) {
  const cards = {}, hand = G().players[me()].hand, body = h("div.discard");
  const draw = () => {
    const n = total(cards);
    paint(body, h("p", {}, `You had more than ${handLimit(G(), me())} cards. Give up ${need}.`),
      chooser(cards, { stock: (r) => hand[r], need, counts: true }, draw),
      h("button.btn.primary.big", { disabled: n !== need, onclick: () => act("discard", { cards }) }, n === need ? "Discard" : `${n} of ${need}`));
  };
  draw();
  open("discard", { title: "Trojan raid", body, must: true, cls: "low" });
}

const cardArt = (id, name) => { const p = photo(id); return h("div.art", {}, p ? h("img", { src: p, alt: name }) : null); };

function cardDialog(c, ok) {
  const card = CARDS[c] || { ...HONOR[c], icon: "trophy", what: "Worth 1 point. Nobody else sees it until the game ends." };
  const body = h("div.cardview"), foot = h("div.row");
  const play = (more) => { act("play", { card: c, ...more }); sheet?.close(); };
  body.append(cardArt(card.photo, card.name), h("p", {}, rich(card.what, { pieces: true })));
  const g = G();
  if (c === "fair" && ok) {
    const take = {}, most = Math.min(2, total(g.bank)), box = h("div"), go = h("button.btn.primary", { onclick: () => play({ take }) }, "Take them");
    const draw = () => { paint(box, chooser(take, { stock: (r) => g.bank[r], need: most }, draw)); go.disabled = total(take) !== most; go.classList.toggle("pulse", !go.disabled); };
    draw(); body.append(box); foot.append(go);
  } else if (c === "pass" && ok) {
    body.append(h("div.picker.choose", {}, RES.map((r) => h("button.pick-add.solo.pulse", { class: r, onclick: () => play({ res: r }) }, ico(RESOURCE[r].icon), h("small", {}, RESOURCE[r].name)))));
  } else if (CARDS[c]) foot.append(h("button.btn.primary", { disabled: !ok, onclick: () => play() }, ok ? "Play it" : "Not right now"));
  open("card", { title: card.name, cls: "at-hand", body, foot: foot.childNodes.length ? foot : null });
}

function perkDialog(c, why) {
  const x = PERK[c], p = PROGRAM[x.program];
  open("card", { title: x.name, cls: "at-hand", body: h("div.cardview", {}, h("div.perk-face", {}, ico(x.icon), h("span.chip", {}, ico(p.icon), p.name)), h("p", {}, rich(x.what, { pieces: true })), why && h("p.muted", {}, why)),
    foot: h("div.row", {}, h("button.btn.primary", { disabled: !!why, onclick: () => { act("perk", { card: c }); sheet?.close(); } }, why ? "Not right now" : "Play it")) });
}

// A photo opened by a tap closes with a tap anywhere, itself included.
const shutPlace = () => { clearTimeout(ui.placeOff); ui.place.hidden = true; };
document.addEventListener("pointerdown", (e) => {
  if (!ui?.place) return;
  const open = !ui.place.hidden && ui.place.classList.contains("tapped");
  ui.placeShut = open ? ui.placeAt : null;
  if (open && !ui.place.contains(e.target)) shutPlace();
}, true);

async function placeCard(i, hover) {
  clearTimeout(ui.placeOff);
  if (i < 0) { ui.placeOff = setTimeout(() => (ui.place.hidden = true), 120); return; }
  const x = G().hexes[i], p = PLACES[x.place], r = RESOURCE[x.res], src = photo(x.place), credit = PHOTOS[x.place];
  if (ui.placeAt !== i || ui.place.hidden) {
    ui.placeAt = i;
    const art = h("div.art", { class: r.name.toLowerCase() }, src && h("img", { src, alt: p.name }));
    ui.place.replaceChildren(art, h("button.icon-btn.place-x", { "aria-label": "Close", html: icon("x") }), h("div.place-text", {},
      h("h3", {}, p.name), h("p", {}, p.note),
      h("div.place-row", {}, h("span.chip.tint", { style: { "--c": r.color, "--ink": r.ink } }, ico(r.icon), r.name),
        x.num ? h("span.muted", {}, `Rolls ${x.num}, ${pips(x.num)} in 36`) : h("span.muted", {}, "Pays nothing"),
        i === G().robber && h("span.muted", {}, "Blocked by the Trojan")),
      credit && h("small.credit", {}, `Photo: ${credit.by}, ${credit.lic}`)));
    if (!src) aerialCrop(x.place, 260, 130).then((c) => art.append(c));
  }
  ui.place.hidden = false;
  ui.place.classList.toggle("tapped", !hover);
  if (!hover) ui.placeOff = setTimeout(() => (ui.place.hidden = true), 5000);
}

function over(at = "overview") {
  const g = G();
  if (!g || g.phase !== "over" || !g.stats) return;
  const host = S.seats[me()]?.host, best = [...g.players.keys()].sort((a, b) => g.players[b].points - g.players[a].points || (a === g.winner ? -1 : b === g.winner ? 1 : 0)), place = best.indexOf(me());
  const ctx = { g, time: S.time, avatar, name: (i) => S.seats[i].name, color: (i) => seatColor(i).color };
  const body = h("div.over-page"), tabs = h("div.over-tabs");
  const go = (k) => { body.replaceChildren(...page(k, ctx).filter(Boolean)); body.scrollTop = 0; };
  new Kit.Segmented(tabs, { options: PAGES, value: at, label: "Results", onChange: go });
  go(at);
  open("over", {
    title: g.winner === me() ? "You graduate!" : `${S.seats[g.winner].name} graduates`, cls: "wide results",
    body: h("div.over", {},
      h("div.art.grad", {}, photo("royce") && h("img", { src: photo("royce"), alt: "Royce Hall" }), h("div.gradname", {}, avatar(g.winner), h("strong", {}, S.seats[g.winner].name), place > 0 && h("span.fact", { "data-tip": "Where you finished" }, avatar(me()), `${place + 1}${["", "st", "nd", "rd"][place + 1] || "th"}`), h("span.facts", {}, summary(ctx)))),
      tabs, body),
    foot: h("div.row", {}, h("button.btn", { onclick: () => sheet?.close() }, ico("eye"), "See the board"),
      host && h("button.btn", { onclick: toLobby }, ico("settings"), "Lobby"),
      host ? h("button.btn.primary", { onclick: start }, ico("reset"), "Play again") : h("span.muted", {}, "The host can start another")),
  });
  Kit.init(sheet.box);
}

const showRules = () => toggleRules();

function credits() {
  open("credits", {
    title: "Photo credits", cls: "wide",
    body: h("div.credits", {},
      h("p", {}, "Aerial photo: USDA National Agriculture Imagery Program, May 2024, public domain. Place locations: OpenStreetMap contributors, ODbL. Icons: Lucide, ISC."),
      h("p", {}, "Photos are from Wikimedia Commons, cropped and resized, each under the license shown."),
      h("ul", {}, Object.entries(PHOTOS).map(([id, p]) => h("li", {}, h("img", { src: `img/loc/${id}.webp`, alt: "", loading: "lazy" }),
        h("span", {}, h("a", { href: p.src, target: "_blank", rel: "noopener" }, p.title), h("small", {}, `${p.by}, `, p.licUrl ? h("a", { href: p.licUrl, target: "_blank", rel: "noopener" }, p.lic) : p.lic)))))),
  });
}

/* ---------- events: the log and the little animations ---------- */

function line(e) {
  const w = e.seat !== undefined ? who(e.seat) : null, c = e.seat !== undefined ? seatColor(e.seat).color : undefined;
  switch (e.t) {
    case "start": return ["next", [w, e.seat === me() ? " go first" : " goes first"]];
    case "turn": return null;
    case "roll": return ["dice", [w, ` rolled ${e.d[0] + e.d[1]}`]];
    case "clap": return ["clap", ["8-Clap! ", w, e.seat === me() ? " take a " : " takes a ", resIcon("spirit")]];
    case "yield": {
      if (!e.list.length) return null;
      const by = {};
      for (const x of e.list) ((by[x.seat] ??= {})[x.res] = (by[x.seat][x.res] || 0) + x.n);
      return ["plus", Object.entries(by).map(([s, c]) => h("span.got", {}, who(Number(s)), cardsRow(c)))];
    }
    case "short": return ["info", ["The bank ran out of ", resIcon(e.res)]];
    case "walk": return e.free === undefined ? null : ["walk", [w, " built a ", art("walk", c), "walk"]];
    case "dorm": return ["dorm", [w, " built a ", art("dorm", c), "dorm"]];
    case "landmark": return ["landmark", [w, " built a ", art("landmark", c), "landmark"]];
    case "guard": return ["shield", [w, " posted a ", art("guard", c), "guard"]];
    case "senior": return ["shield", [w, " promoted a ", art("senior", c), "senior guard"]];
    case "perk": return [PROGRAM[e.program].icon, [w, e.card ? [" drew ", chip("perk", PERK[e.card].icon), PERK[e.card].name] : [" drew a ", chip("perk", "cards"), "perk card"]]];
    case "perkplay": return [PERK[e.card].icon, [w, " played ", chip("perk", PERK[e.card].icon), PERK[e.card].name]];
    case "undo": return ["reset", [w, " took back the ", rich(PIECE[e.kind].name.toLowerCase(), { pieces: true })]];
    case "scrub": return ["brush", [w, " scrubbed off the paint"]];
    case "program": return [PROGRAM[e.name].icon, [w, " grew ", chip("program-chip", PROGRAM[e.name].icon), `${PROGRAM[e.name].name} to level ${e.level}`]];
    case "gameday": return e.held
      ? ["star", [`Game day: ${plural(e.guards, "guard")} held off ${plural(e.need, "rival")}. `, e.top.map((i, k) => [k ? ", " : "", who(i)]), e.top.length > 1 ? " get 2 Buzz each" : e.top[0] === me() ? " get a Bear Defender pin" : " gets a Bear Defender pin"]]
      : ["trojan", [`Game day: ${plural(e.need, "rival")} against ${plural(e.guards, "guard")}. Too few, so no pin. `, e.painted.length ? ["Painted: ", e.painted.map((n, k) => [k ? ", " : "", who(G().buildings[n].s)])] : "Nothing left to paint"]];
    case "buy": return ["idcard", [w, " bought a ", e.card ? picture((CARDS[e.card] || HONOR[e.card]).name) : chip("deck", "idcard"), e.card ? (CARDS[e.card] || HONOR[e.card]).name : "BruinCard"]];
    case "play": return [CARDS[e.card].icon, [w, " played ", chip("deck", CARDS[e.card].icon), CARDS[e.card].name, e.res ? [" for ", resIcon(e.res)] : ""]];
    case "took": return ["gift", [w, " took ", total(e.cards) ? cardsRow(e.cards) : "nothing"]];
    case "robber": return ["helmet", [w, " sent the ", art("trojan"), "Trojan to ", chip(G().hexes[e.hex].res, RESOURCE[G().hexes[e.hex].res].icon), PLACES[G().hexes[e.hex].place].name]];
    case "steal": return ["hand", [w, " took ", e.res ? resIcon(e.res) : chip("back", "cards"), " from ", who(e.from)]];
    case "discard": return ["trash", [w, " discarded ", h("span.rescount", {}, `${e.n} `, chip("back", "cards"))]];
    case "bank": return ["landmark", [w, " swapped ", cardsRow({ [e.give]: e.n }), " for ", cardsRow({ [e.get]: 1 })]];
    case "trade": return ["swap", [w, " gave ", who(e.with), " ", cardsRow(e.give), " for ", cardsRow(e.want)]];
    case "den": return ["paw", [w, e.seat === me() ? " hold The Den" : " holds The Den"]];
    case "longest": return ["walk", [w, e.seat === me() ? " have" : " has", ` the Longest Bruin Walk, ${e.n}`]];
    case "passing": return ["hand", ["Passing period: ", w]];
    case "win": return ["trophy", [w, e.seat === me() ? " graduate!" : " graduates!"]];
    default: return null;
  }
}

function events() {
  const g = G(), first = !lastEvent, fresh = g.events.filter((e) => e.id > lastEvent), stick = ui.feed.scrollHeight - ui.feed.scrollTop - ui.feed.clientHeight < 40;
  for (const e of fresh) {
    lastEvent = e.id;
    const l = line(e);
    if (l) ui.feed.append(h("div.log", {}, ico(l[0]), h("span", {}, l[1])));
    if (!first) react(e);
  }
  for (const c of ui.chat.pour()) {
    if (c.seat === me()) continue;
    sound.fx("chat");
    if (!ui.chat.open || (narrow() && !ui.side.classList.contains("open"))) Kit.toast(`${S.seats[c.seat].name}: ${c.text}`, "info");
  }
  while (ui.feed.childElementCount > 160) ui.feed.firstChild.remove();
  if (stick || first) ui.feed.scrollTop = ui.feed.scrollHeight;
}

const narrow = () => innerWidth < 720; // the stacked phone layout, same width as in style.css
const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

// The log tells what happened. On a phone it is folded away, so there a short message says it instead.
const note = (text, tone) => { if (narrow() && !ui.side.classList.contains("open")) { Kit.toast(text, tone); const t = rich(text); if (t !== text) $(".toasts > .toast:last-child > span:last-of-type")?.replaceChildren(...t); } };

let perkAt = 0; // a perk that posts a guard, scrubs or moves the Trojan has that in its own sound already
const perked = () => performance.now() - perkAt < 120;

function react(e) {
  const g = G(), gain = e.seat === me() ? 1 : 0.55, say = (name, wait = 0) => sound.fx(name, { gain, wait }); // other people's moves are quieter
  switch (e.t) {
    case "roll": {
      sound.dice();
      ui.rolling = true;
      drawDice();
      setTimeout(() => { if (ui) { ui.rolling = false; ui.dice.classList.remove("roll"); } }, 1000);
      board.flash(e.d[0] + e.d[1]);
      if (e.d[0] + e.d[1] === 7 && g.phase === "discard") sound.fx("raid", { wait: 0.6 });
      break;
    }
    case "yield":
      [...new Set(e.list.filter((x) => x.seat === me()).map((x) => x.res))].forEach((r, i) => sound.fx(r, { wait: 0.95 + i * 0.16 })); // as your cards land
      e.list.forEach((x, i) => setTimeout(() => board && fly(board.hexPoint(x.hex), x.seat, x.res, x.n), 450 + i * 70));
      break;
    case "clap": if (show.clap) sound.eightClap(); shout("8-Clap!"); fly([innerWidth / 2, 90], e.seat, "spirit", 1); break;
    case "walk": case "dorm": case "landmark": say(e.t); break;
    case "guard": if (!perked()) say("guard"); break;
    case "senior": say("senior"); break;
    case "perk": say("perk", 0.75); /* after the program or the dice that earned it */ if (e.seat === me() && e.card) note(`You drew ${PERK[e.card].name}`, "good"); break;
    case "perkplay": perkAt = performance.now(); say(e.card); if (e.seat !== me()) note(`${S.seats[e.seat].name} played ${PERK[e.card].name}`, "info"); break;
    case "scrub": if (!perked()) say("scrub"); break;
    case "program": say(e.name); break;
    case "undo": say("undo"); break;
    case "gameday": { // everyone's guards count together, so say how it added up and why there is or isn't a pin
      const names = e.top.map((i) => (i === me() ? "you" : S.seats[i].name)).join(" and ");
      shout(e.held ? "The Bear is safe!" : "Paint everywhere!", `${plural(e.guards, "guard")} between you all, ${plural(e.need, "rival")}. ${!e.held ? "Too few, so nobody gets a pin" : e.top.length > 1 ? `A tie for most guards: 2 Buzz each for ${names}` : `Most guards: a pin for ${names}`}`);
      sound.fx(e.held ? "safe" : "painted", { wait: 0.1 });
      if (e.held && e.top.length === 1 && e.top[0] === me()) sound.fx("pin", { wait: 1.7 });
      break;
    }
    case "discard": say("discard"); pass(cardAt(e.seat), cardAt("bank"), null, e.n); break;
    case "bank": say("bank"); pass(cardAt(e.seat, e.give), cardAt("bank", e.give), e.give, e.n); pass(cardAt("bank", e.get), cardAt(e.seat, e.get), e.get, 1, 350); break;
    case "took": for (const r of RES) if (e.cards[r]) { // First Pass takes from everyone, the Activities Fair from the bank
      if (e.all) g.players.forEach((_, i) => i !== e.seat && pass(cardAt(i, r), cardAt(e.seat, r), r, 1));
      else pass(cardAt("bank", r), cardAt(e.seat, r), r, e.cards[r]);
    } break;
    case "robber": sound.fx("trojan", { wait: perked() ? 1 : 0 }); break;
    case "short": sound.fx("no", { wait: 0.9 }); break;
    case "passing": say("passing"); break;
    case "turn": if (e.seat === me()) { sound.fx("turn"); if (document.hidden) document.title = "Your turn! Westwood"; } break;
    case "steal": sound.fx("steal", { gain: [e.seat, e.from].includes(me()) ? 1 : 0.55, wait: 0.35 }); pass(cardAt(e.from, e.res), cardAt(e.seat, e.res), e.res, 1); if (e.from === me()) note(`${S.seats[e.seat].name} took ${e.res ? RESOURCE[e.res].name : "a card"} from you`, "warn"); break;
    case "trade":
      sound.fx("trade", { gain: [e.seat, e.with].includes(me()) ? 1 : 0.55 });
      for (const r of RES) { pass(cardAt(e.seat, r), cardAt(e.with, r), r, e.give[r]); pass(cardAt(e.with, r), cardAt(e.seat, r), r, e.want[r]); }
      break;
    case "play": say(e.card === "joe" ? "bruin" : e.card); if (e.seat !== me()) note(`${S.seats[e.seat].name} played ${CARDS[e.card].name}${e.res ? `: ${RESOURCE[e.res].name}` : ""}`, "info"); break;
    case "buy": say("buy"); if (e.seat === me() && e.card) note(`You drew ${(CARDS[e.card] || HONOR[e.card]).name}`, "good"); break;
    case "den": case "longest": shout(e.t === "den" ? AWARD.den.name : AWARD.longest.name); sound.fx(e.t, { wait: 0.3 }); break;
    case "offer": if (e.seat !== me() && g.offers.some((o) => o.to[me()] === "wait")) sound.fx("offer"); break;
    case "win": sound.fx("win", { wait: 0.5 }); if (show.clap) sound.eightClap(6.3); break;
  }
}
document.addEventListener("visibilitychange", () => { if (!document.hidden && document.title.startsWith("Your turn")) document.title = "Westwood"; });

function fly([x, y], seat, res, n) {
  if (calm() || document.hidden || !ui) return;
  const to = seat === me() ? ui.hand.querySelector(`[data-res=${res}]`) || ui.hand : ui.players.querySelector(`[data-seat="${seat}"]`), r = to?.getBoundingClientRect();
  if (!r) return;
  for (let i = 0; i < n; i++) {
    const el = h("span.fly", { class: res, html: icon(RESOURCE[res].icon) });
    document.body.append(el);
    el.animate([
      { transform: `translate(${x - 15}px, ${y - 15}px) scale(.4)`, opacity: 0 },
      { transform: `translate(${x - 15}px, ${y - 45}px) scale(1.25)`, opacity: 1, offset: 0.25 },
      { transform: `translate(${r.left + Math.min(r.width / 2, 40) - 15}px, ${r.top + r.height / 2 - 15}px) scale(.7)`, opacity: 0.9 },
    ], { duration: 850, delay: i * 110, easing: "cubic-bezier(.4,0,.2,1)", fill: "backwards" }).onfinish = () => el.remove();
  }
}

// Where a player's cards are on screen: your own hand, their count in the side column, or the bank.
function cardAt(seat, res) {
  if (seat === "bank") return $(res ? `.mini.${res}` : ".bank-mark", ui.bank)?.getBoundingClientRect();
  if (seat !== me()) return $(`[data-seat="${seat}"] .back`, ui.players)?.getBoundingClientRect();
  return ui.hand.querySelector(`[data-res=${res}]`)?.getBoundingClientRect() || ui.at[res] || { left: ui.hand.getBoundingClientRect().left + 8, top: ui.hand.getBoundingClientRect().top + 8, width: 40, height: 48 };
}
// Cards travel from one place to another. Without a resource they travel face down.
function pass(from, to, res, n = 0, wait = 0) {
  if (calm() || document.hidden || !from || !to || !to.width) return;
  const at = (r, dy, scale) => `translate(${r.left + r.width / 2 - 19}px, ${r.top + r.height / 2 - 26 + dy}px) scale(${scale})`;
  for (let i = 0; i < Math.min(n, 5); i++) {
    const el = h("span.fly.big", { class: res || "deck", html: icon(res ? RESOURCE[res].icon : "cards") });
    document.body.append(el);
    el.animate([
      { transform: at(from, 0, 1), opacity: 1 },
      { transform: at(from, from.top > innerHeight / 2 ? -46 : 24, 1.2), opacity: 1, offset: 0.3 },
      { transform: at(to, 0, 0.75), opacity: 1, offset: 0.92 },
      { transform: at(to, 0, 0.6), opacity: 0 },
    ], { duration: 1050, delay: wait + i * 110, easing: "cubic-bezier(.45,0,.2,1)", fill: "both" }).onfinish = () => el.remove();
  }
}

function shout(text, more) {
  const el = h("div.shout", { class: more ? "long" : "" }, text, more && h("small", {}, more));
  document.body.append(el);
  setTimeout(() => el.remove(), more ? 5200 : 2100);
}

/* ---------- keys ---------- */

document.addEventListener("keydown", (e) => {
  if (e.target.closest("input, textarea") || e.metaKey || e.ctrlKey || e.altKey) return;
  if (e.key === "?") return showRules();
  if (e.key.toLowerCase() === "f" && document.fullscreenEnabled) return fullscreen();
  if (!ui || !G() || sheet) return;
  const g = G(), k = e.key.toLowerCase(), press = (sel) => { const b = $(sel, ui.actions); if (b && !b.disabled) b.click(); };
  if (k === "escape") { if (board.unpick()) return; if (ui.place.classList.contains("tapped") && !ui.place.hidden) return shutPlace(); if (menu) { menu = null; return drawRivalry(); } if (mode) setMode(null); else if (draft) endTrade(); }
  else if (k === "enter" && ready() && !e.target.closest(".trade-side")) { e.preventDefault(); sendOffer(); }
  else if (k === "enter" && board.picked !== null) { e.preventDefault(); board.commit(); }
  else if (k === "r" && myTurn() && g.phase === "roll") act("roll");
  else if (k === "e" && G().phase === "over") over();
  else if (k === "e" && (canBuild())) act("end");
  else if (k === "z") takeBack();
  else if (k === "t") press(".swap");
  else if (k === "c") board.fit();
  else if ("56".includes(k) && !ui.extra.hidden) $(`[data-k=${k === "5" ? "guards" : "programs"}]`, ui.extra).click();
  else if ("1234".includes(k)) press(`[data-kind=${["walk", "dorm", "landmark", "buy"][k - 1]}]`);
});
let wasNarrow = narrow();
addEventListener("resize", () => { if (!ui) return; layout(); if (wasNarrow !== narrow()) { wasNarrow = narrow(); ui.feed.scrollTop = ui.feed.scrollHeight; } }); // the log was folded away, so show its newest lines
addEventListener("hashchange", () => { const c = location.hash.slice(1); if (c && c !== S?.code) (store.name ? enter(c) : home()); });

/* ---------- go ---------- */

if (new URLSearchParams(location.search).has("rules")) rulesWindow(app, new URLSearchParams(location.search).get("rules"));
else if (location.hash.length > 1 && store.name) enter(location.hash.slice(1).toUpperCase());
else home();
// For poking at a running table from the console or a test.
window.westwood = { get state() { return S; }, get net() { return net; }, get board() { return board; }, heard: sound.heard };
