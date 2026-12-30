// The connection to a room: one WebSocket that reconnects by itself.
// Your seat is tied to a random token kept in this browser, so a refresh or a dropped line gives it back.

const params = new URLSearchParams(location.search);
// ?as=2 plays a second person from the same browser, handy for trying things out alone.
export const SLOT = "westwood.token" + (params.get("as") ? "." + params.get("as") : "");

export function token() {
  let t = localStorage.getItem(SLOT);
  if (!t) localStorage.setItem(SLOT, (t = crypto.randomUUID()));
  return t;
}

export async function newRoom() {
  const r = await fetch("/api/new", { method: "POST" });
  if (r.status === 401) { location.reload(); return new Promise(() => {}); } // signed out: back to the password page
  const { code, error } = await r.json();
  if (!code) throw new Error(error || "Couldn't make a room.");
  return code;
}

export function connect(code, name, { onState, onError, onStatus, onGone }) {
  let ws, tries = 0, closed = false, beat, timer, heard = 0;
  // A phone that changes networks can hold a socket that looks open but is dead. No pong means start over.
  const check = (wait) => {
    if (closed || ws.readyState !== 1) return;
    const sock = ws, asked = Date.now();
    sock.send("ping");
    setTimeout(() => { if (sock === ws && heard < asked && ws.readyState === 1) { ws.onclose = null; ws.close(); lost(); } }, wait);
  };
  const lost = () => {
    clearInterval(beat);
    if (closed) return;
    onStatus(false);
    clearTimeout(timer);
    timer = setTimeout(open, Math.min(8000, 400 * 2 ** tries++));
  };
  const open = () => {
    if (ws) ws.onclose = null; // an old one still closing must not start a second connection
    ws = new WebSocket(`${location.protocol === "https:" ? "wss" : "ws"}://${location.host}/ws/${code}`);
    ws.onopen = () => {
      tries = 0;
      ws.send(JSON.stringify({ t: "hello", token: token(), name }));
      onStatus(true);
      clearInterval(beat);
      beat = setInterval(() => check(10_000), 25_000);
    };
    ws.onmessage = (e) => {
      heard = Date.now();
      if (e.data === "pong") return;
      const m = JSON.parse(e.data);
      if (m.t === "state") onState(m);
      else if (m.t === "err") onError(m.msg);
      else if (m.t === "gone") { closed = true; onGone(); }
    };
    ws.onclose = lost;
  };
  open();
  // Phones drop sockets in the background; try again the moment the page is back.
  const wake = () => {
    if (document.hidden || closed) return;
    if (ws.readyState > 1) { clearTimeout(timer); tries = 0; open(); } else check(3000);
  };
  document.addEventListener("visibilitychange", wake);
  addEventListener("online", wake);
  const send = (msg) => (ws.readyState === 1 ? (ws.send(JSON.stringify(msg)), true) : (onError("Reconnecting, try again in a second."), false));
  return {
    send,
    act: (type, more = {}) => send({ t: "act", a: { type, ...more } }),
    close: () => { closed = true; clearInterval(beat); clearTimeout(timer); document.removeEventListener("visibilitychange", wake); removeEventListener("online", wake); ws.onmessage = ws.onclose = null; ws.close(); },
  };
}
