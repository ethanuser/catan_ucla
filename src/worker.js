// Cloudflare Worker: hands out room codes and passes sockets to the room's Durable Object.
// The page itself is served from public/ by the assets binding (see worker.jsonc).
import { DurableObject } from "cloudflare:workers";
import { Room } from "../public/game/room.js";

const WORDS = ["ROYCE", "POWELL", "JANSS", "PAULEY", "DRAKE", "BUNCHE", "BOELTER", "FOWLER", "HAINES", "COVEL", "RIEBER", "HEDRICK", "SPROUL", "DENEVE", "WILSON", "MOORE", "FRANZ", "MURPHY", "PERLOFF", "BRUIN"];
const IDLE_MS = 7 * 24 * 3600 * 1000; // rooms nobody has touched for a week are deleted
const seed = () => crypto.getRandomValues(new Uint32Array(1))[0];

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (url.pathname === "/api/new" && req.method === "POST") {
      for (let i = 0; i < 12; i++) {
        const code = WORDS[seed() % WORDS.length] + (100 + (seed() % 900));
        if (await env.ROOMS.getByName(code).claim(code)) return Response.json({ code });
      }
      return Response.json({ error: "No free rooms right now. Try again." }, { status: 503 });
    }
    const m = url.pathname.match(/^\/ws\/([A-Z]{4,8}\d{3})$/);
    if (m) {
      if (req.headers.get("Upgrade") !== "websocket") return new Response("Expected a WebSocket", { status: 426 });
      const origin = req.headers.get("Origin");
      if (origin && new URL(origin).host !== url.host) return new Response("Wrong origin", { status: 403 });
      return env.ROOMS.getByName(m[1]).fetch(req);
    }
    return env.ASSETS.fetch(req);
  },
};

export class RoomObject extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair("ping", "pong"));
    ctx.blockConcurrencyWhile(async () => {
      const saved = await ctx.storage.get("room");
      if (!saved) return;
      this.room = new Room(saved.code, saved);
      // After sleeping, work out who is still connected from the sockets themselves.
      for (const ws of ctx.getWebSockets()) {
        const s = this.room.seats[this.room.seatOf(ws.deserializeAttachment()?.token)];
        if (s) this.room.online.set(s.id, (this.room.online.get(s.id) || 0) + 1);
      }
    });
  }

  async claim(code) {
    if (this.room) return false;
    this.room = new Room(code);
    await this.settle(false);
    return true;
  }

  async fetch() {
    const { 0: client, 1: server } = new WebSocketPair();
    this.ctx.acceptWebSocket(server);
    if (!this.room) { // tell the page the code is wrong, rather than failing the connection
      server.send(JSON.stringify({ t: "gone" }));
      server.close(4004, "No such room");
    }
    return new Response(null, { status: 101, webSocket: client });
  }

  async webSocketMessage(ws, raw) {
    if (!this.room || typeof raw !== "string" || raw.length > 4000) return;
    let msg;
    try { msg = JSON.parse(raw); } catch { return; }
    const now = Date.now(), at = ws.deserializeAttachment();
    if (msg.t === "hello") {
      const token = String(msg.token || "");
      if (at || !/^[\w-]{16,64}$/.test(token)) return;
      ws.serializeAttachment({ token });
      this.room.join(token, msg.name, now);
      return this.settle();
    }
    if (!at) return;
    try {
      this.room.handle(at.token, msg, now, seed());
    } catch (e) {
      ws.send(JSON.stringify({ t: "err", msg: e.message, re: msg.t }));
      if (msg.t !== "act") return; // a trade that fell through also withdraws the offer, so tell everyone
    }
    return this.settle();
  }

  async webSocketClose(ws) {
    try { ws.close(1000); } catch { /* already gone */ } // finish the goodbye, or the page's side stays half open
    const at = ws.deserializeAttachment();
    if (!this.room || !at) return;
    ws.serializeAttachment(null);
    this.room.leave(at.token, Date.now());
    return this.settle();
  }
  webSocketError(ws) { return this.webSocketClose(ws); }

  async alarm() {
    if (!this.room) return;
    const quiet = !this.ctx.getWebSockets().length;
    if (quiet && Date.now() - (this.room.touched || 0) >= IDLE_MS) {
      await this.ctx.storage.deleteAll();
      this.room = null;
      return;
    }
    return this.settle();
  }

  // Run anything due, save once, set the next alarm and tell everyone.
  async settle(send = true) {
    const r = this.room.settle(Date.now());
    this.room.touched = Date.now();
    await this.ctx.storage.put("room", this.room.save());
    await this.ctx.storage.setAlarm(r.at || Date.now() + IDLE_MS + 1000);
    if (send) this.broadcast();
  }

  broadcast() {
    const now = Date.now(), all = this.ctx.getWebSockets().map((ws) => [ws, ws.deserializeAttachment()]).filter(([, at]) => at);
    const watching = all.filter(([, at]) => this.room.seatOf(at.token) < 0).length; // people here without a seat
    for (const [ws, at] of all) {
      try { ws.send(JSON.stringify({ ...this.room.state(at.token, now), watching })); } catch { /* closing */ }
    }
  }
}
