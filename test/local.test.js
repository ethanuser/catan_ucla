// Games against bots only run in the page. These play them with no network there at all.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { waiting } from "../public/game/engine.js";
import { think } from "../public/game/bots.js";

const box = new Map(), listeners = new Set();
globalThis.localStorage = Object.defineProperties({}, {
  getItem: { value: (k) => box.get(k) ?? null }, setItem: { value: (k, v) => { box.set(k, v); localStorage[k] = v; } }, removeItem: { value: (k) => { box.delete(k); delete localStorage[k]; } },
});
globalThis.location = new URL("http://test.local/");
globalThis.addEventListener = (t, f) => t === "storage" && listeners.add(f);
globalThis.removeEventListener = (t, f) => listeners.delete(f);
for (const k of ["fetch", "WebSocket"]) globalThis[k] = () => { throw new Error(`${k} used in a game on this device`); };
const { playHere, kept, unfinished, soloCode, isSolo, drop } = await import("../public/js/local.js");
const pause = (ms) => new Promise((r) => setTimeout(r, ms));

function sit(code, begin) {
  const t = { errors: [] };
  t.net = playHere(code, "Me", { onState: (s) => { t.s = s; }, onError: (m) => t.errors.push(m), onStatus() {} }, begin);
  return t;
}

test("a game against bots starts, survives a refresh and finishes without any network", { timeout: 60_000 }, async () => {
  const code = soloCode();
  assert.ok(isSolo(code));
  let t = sit(code);
  for (let i = 0; i < 3; i++) t.net.send({ t: "bot" });
  t.net.send({ t: "opts", opts: { speed: "instant", points: 6 } });
  t.net.send({ t: "start" });
  await pause(5);
  assert.equal(t.s.game.phase, "setup");
  assert.equal(unfinished(), code);
  const play = async (until) => {
    for (let k = 0; k < 6000 && !until(t.s.game); k++) {
      const full = kept(code).room.game, offer = full.offers.find((o) => o.to[0] === "wait"); // the kept copy has everything a bot needs to think
      if (offer) t.net.act("answer", { id: offer.id, yes: false });
      else if (waiting(full).includes(0)) { const { type, ...more } = think(full, 0); t.net.act(type, more); }
      await pause(4);
    }
  };
  await play((g) => g.phase === "main" && g.round >= 2);
  const before = JSON.stringify(t.s.game.buildings);
  t.net.close();
  await pause(150);
  t = sit(code);
  await pause(5);
  assert.equal(JSON.stringify(t.s.game.buildings), before, "nothing moved while the page was closed");
  assert.equal(t.s.you, 0);
  await play((g) => g.phase === "over");
  assert.equal(t.s.game.phase, "over");
  assert.equal(unfinished(), undefined);
  assert.deepEqual(t.errors, []);
  t.net.close();
  const x = JSON.parse(localStorage.getItem([...box.keys()].find((k) => k.endsWith(code))));
  localStorage.setItem([...box.keys()].find((k) => k.endsWith(code)), JSON.stringify({ ...x, at: x.at - 2 * 3600_000 }));
  assert.equal(kept(code), null, "an old finished game gives the code back to its room");
});

test("a second tab takes the game over from the first", async () => {
  const code = soloCode(), t = sit(code);
  t.net.send({ t: "bot" });
  await pause(5);
  const key = [...box.keys()].find((k) => k.endsWith(code));
  for (const f of [...listeners]) f({ key, newValue: "{}" });
  assert.match(t.errors[0], /another tab/);
  assert.equal(t.net.send({ t: "bot" }), false);
  drop(code);
});

test("the server only ever hears about rooms: the page's own runner never touches the network", () => {
  assert.doesNotMatch(readFileSync(new URL("../public/js/local.js", import.meta.url), "utf8"), /fetch\(|WebSocket|sendBeacon/);
});
