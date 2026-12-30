// "Show me" in the rule book: opens a small board right under the line you're reading and plays that step on it.
import { STEPS, LEVELS, allGuards, rivals } from "../game/rivalry.js";
import { SEAT, PROGRAM } from "../game/theme.js";
import { Board } from "./board.js";
import { h, ico, icon, paint } from "./ui.js";
import { die, eventDie, march, rich } from "./art.js";
import { SCENES, play } from "./scenes.js";

export const showMe = (id) => h("button.show-me", { "data-demo": id, "aria-expanded": "false", "aria-label": `Show me: ${SCENES[id].title}` }, ico("play"), "Show me");

const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const name = (i) => h("b.demo-name", { style: { "--c": SEAT[i].color, "--ink": SEAT[i].ink } }, SEAT[i].name);
const say = (t) => t.split(/(\{\d\})/).map((x) => (/^\{\d\}$/.test(x) ? name(Number(x[1])) : rich(x))); // {0} becomes a player's name in their color
const U = 100, VIEW = { x: 0, y: 0.78, w: 6, h: 3.5 }; // the part of the map that every scene plays on, in hexes

// Zooms in on the scene.
class Stage extends Board {
  fitView() {
    const { clientWidth: w, clientHeight: hh } = this.host, z = Math.max(0.2, Math.min(w / (VIEW.w * U), hh / (VIEW.h * U)));
    return { z, x: w / 2 - VIEW.x * U * z, y: hh / 2 - VIEW.y * U * z };
  }
}

let open = null; // one at a time
export function toggleDemo(btn) {
  const same = open?.btn === btn;
  open?.close();
  if (!same) start(btn);
}
function start(btn) {
  const id = btn.dataset.demo, frames = play(id), last = frames.length - 1;
  let at = -1, timer = 0, playing = !calm();
  const host = h("div.demo-map"), track = h("div.track"), dice = h("div.dice"), levels = h("div.demo-levels");
  const says = frames.map((f) => h("p", {}, say(f.say))); // all in one place, so the box is as tall as the longest and never jumps
  const button = h("button.icon-btn.sm.demo-play", { onclick: () => { if (playing) return pause(); playing = true; go(at === last ? 0 : at); } });
  const dots = frames.map((_, i) => h("button", { "aria-label": `Step ${i + 1} of ${frames.length}`, onclick: () => { playing = false; go(i); } }));
  const el = h("div.demo", { role: "group", "aria-label": SCENES[id].title },
    h("div.demo-stage", {}, host, track, dice, levels),
    h("div.demo-say", { "aria-live": "polite" }, says),
    h("div.demo-bar", {}, button, h("div.demo-dots", {}, dots), h("button.icon-btn.sm", { "aria-label": "Close", html: icon("x"), onclick: () => open?.close() })));
  const board = new Stage(host, { still: true });

  const face = () => { // what the button does next
    const [k, label] = playing ? ["pause", "Pause"] : at === last ? ["reset", "Play again"] : ["play", "Play"];
    button.innerHTML = icon(k); button.setAttribute("aria-label", label);
  };
  const pause = () => { playing = false; clearTimeout(timer); face(); };
  const go = (i) => {
    clearTimeout(timer);
    if (!el.isConnected) return; // the page was turned
    const f = frames[i], R = f.g.rivalry;
    at = i;
    board.update(f.g);
    if (f.flash) board.flash(f.flash);
    track.hidden = !R || !!f.program;
    if (R) {
      const need = rivals(f.g), have = allGuards(f.g);
      track.className = `track ${have >= need ? "safe" : ""}`;
      paint(track, march(f.step ?? R.step, need, have));
    }
    dice.classList.toggle("roll", !!f.dice);
    dice.replaceChildren(...(f.dice ? [R && eventDie(f.dice.event), ...f.dice.d.map((n, k) => die(n, !k && !!R)), h("b", {}, f.dice.d[0] + f.dice.d[1])].filter(Boolean) : []));
    paint(levels, f.program ? f.g.players.map((p, s) => h("span", { class: f.program }, name(s), ico(PROGRAM[f.program].icon), Array.from({ length: LEVELS }, (_, n) => h("i", { class: n < p.programs[f.program] ? "on" : "" })))) : []);
    says.forEach((x, n) => x.classList.toggle("on", n === i));
    dots.forEach((x, n) => x.setAttribute("aria-current", String(n === i)));
    if (i === last) playing = false;
    if (playing) timer = setTimeout(() => go(i + 1), 1500 + f.say.length * 52); // long enough to read it and then look
    face();
  };

  btn.after(el);
  btn.setAttribute("aria-expanded", "true");
  open = { btn, close() { clearTimeout(timer); el.remove(); btn.setAttribute("aria-expanded", "false"); open = null; } };
  board.setup(frames[0].g).then(() => go(0)).catch(() => {}); // photos that can't be loaded leave the captions
  says[0].classList.add("on"); face();
  requestAnimationFrame(() => el.scrollIntoView({ block: "nearest", behavior: calm() ? "auto" : "smooth" }));
}
