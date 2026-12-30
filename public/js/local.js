// A game against bots only needs no server: the same Room runs right here in the page, and is kept in this
// browser so a refresh picks it up again. It answers to the same calls as connect() in net.js.
import { Room } from "../game/room.js";
import { token, SLOT } from "./net.js";

const PRE = `${SLOT}.here.`, KEEP = 5, HOUR = 3600_000;
export const isSolo = (code) => /^SOLO\d{3}$/.test(code); // never had a room on the server at all
export const drop = (code) => localStorage.removeItem(PRE + code);

const read = (code) => { try { return JSON.parse(localStorage.getItem(PRE + code)); } catch { return null; } };
const all = () => Object.keys(localStorage).filter((k) => k.startsWith(PRE)).map((k) => ({ code: k.slice(PRE.length), ...read(k.slice(PRE.length)) })).filter((x) => x.room).sort((a, b) => b.at - a.at);
const done = (x) => x.room.game?.phase === "over";

// The game kept here for this room, unless it ended a while ago: then the code means the room itself again.
export function kept(code) {
  const x = read(code);
  if (x?.room && done(x) && Date.now() - x.at > HOUR) { drop(code); return null; }
  return x?.room ? x : null;
}
export const unfinished = () => all().find((x) => x.room.game && !done(x))?.code; // the latest one, to go on with
export function soloCode() {
  const used = new Set(all().map((x) => x.code));
  for (;;) { const c = `SOLO${100 + Math.floor(Math.random() * 900)}`; if (!used.has(c)) return c; }
}

export function playHere(code, name, { onState, onError, onStatus }, begin) {
  const me = token(), was = begin ? null : kept(code), room = new Room(code, begin || was?.room), key = PRE + code;
  let timer, closed = false, moved = false, queued = false;
  if (was) for (const k of ["since", "clockAt", "startedAt"]) if (room[k]) room[k] += Date.now() - was.at; // time stood still while the page was closed
  const settle = () => {
    clearTimeout(timer);
    if (closed) return;
    const { at } = room.settle(Date.now());
    try { localStorage.setItem(key, JSON.stringify({ at: Date.now(), room: room.save() })); } catch { /* full or blocked: the game goes on, it just can't be resumed */ }
    if (at) timer = setTimeout(settle, Math.max(0, at - Date.now()));
    if (queued) return;
    queued = true;
    queueMicrotask(() => { queued = false; if (!closed) onState(JSON.parse(JSON.stringify(room.state(me, Date.now())))); }); // a copy, as if it had come over the wire
  };
  // Opened again in another tab: that one takes over, so the two don't play different games.
  const elsewhere = (e) => { if (e.key !== key || !e.newValue || closed) return; stop(); moved = true; onError("This game moved to another tab"); };
  const stop = () => { closed = true; clearTimeout(timer); removeEventListener("storage", elsewhere); };
  addEventListener("storage", elsewhere);
  const send = (msg) => {
    if (closed) { if (moved) onError("This game is open in another tab. Refresh to play it here."); return false; }
    try { room.handle(me, msg, Date.now(), crypto.getRandomValues(new Uint32Array(1))[0]); } catch (e) { onError(e.message); if (msg.t !== "act") return true; }
    settle();
    return true;
  };
  for (const x of all().slice(KEEP)) if (x.code !== code) drop(x.code);
  room.join(me, name, Date.now());
  onStatus(true);
  settle();
  return { local: true, send, act: (type, more = {}) => send({ t: "act", a: { type, ...more } }), close: stop };
}
