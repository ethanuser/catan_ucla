// The board on screen: aerial photo, tinted hexes, pieces, and the spots you can click.
// World units: one hex unit is 100. Two nested divs carry the backdrop photo, one canvas for the ground and
// one SVG for everything that changes. The outer one (world) is a layer the graphics chip slides and stretches
// without repainting anything. The inner one holds the zoom the board was last drawn at, and catches up when a
// zoom comes to rest, so it is sharp again. Avoid CSS filters in here: they are redone on every frame.
import { geometry, RT3 } from "../game/board.js";
import { PLACES, MAPS, AERIAL, toPixels } from "../game/places.js";
import { RESOURCE, SEAT, ICONS } from "../game/theme.js";
import { pips } from "../game/engine.js";

const U = 100, NS = "http://www.w3.org/2000/svg";
const s = (tag, attrs = {}, html) => {
  const el = document.createElementNS(NS, tag);
  for (const k in attrs) if (attrs[k] !== undefined) el.setAttribute(k, attrs[k]);
  if (html !== undefined) el.innerHTML = html;
  return el;
};
const load = (src) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
let photos;
const MIRROR = 2000; // photo pixels of reflected surroundings past each edge, so panning never reaches a blank edge

// The campus surroundings, continued by reflection. A third of the size is enough, and stretching it back up is what makes it soft.
function backdrop(wide) {
  const c = document.createElement("canvas"), w = wide.naturalWidth / 3, h = wide.naturalHeight / 3, m = (MIRROR * w) / AERIAL.w;
  c.className = "backdrop";
  c.width = w + 2 * m; c.height = h + 2 * m;
  const x = c.getContext("2d");
  for (const i of [-1, 0, 1]) for (const j of [-1, 0, 1]) {
    x.setTransform(i ? -1 : 1, 0, 0, j ? -1 : 1, m + (i === 1 ? 2 * w : 0), m + (j === 1 ? 2 * h : 0));
    x.drawImage(wide, 0, 0, w, h);
  }
  x.setTransform(1, 0, 0, 1, 0, 0);
  calm(x, 0, 0, c.width, c.height, { hue: 0.8, wash: 0.62 });
  return c;
}
// Quiets a photo: pulls every color toward one (UCLA blue unless told otherwise), then lays that color flat over it, which lowers the contrast.
const CALM = "#3f78ad";
function calm(x, left, top, w, h, { hue, wash, color = CALM }) {
  x.save();
  x.fillStyle = color;
  x.globalCompositeOperation = "color"; x.globalAlpha = hue; x.fillRect(left, top, w, h);
  x.globalCompositeOperation = "source-over"; x.globalAlpha = wash; x.fillRect(left, top, w, h);
  x.restore();
}
export const loadPhotos = () => (photos ??= Promise.all([load("img/core.webp"), load("img/wide.webp")]));

const corner = (k, r = U) => [Math.cos((Math.PI / 180) * (60 * k - 90)) * r, Math.sin((Math.PI / 180) * (60 * k - 90)) * r];
const hexPath = (r) => "M" + [0, 1, 2, 3, 4, 5].map((k) => corner(k, r).map((v) => v.toFixed(1)).join(",")).join("L") + "Z";

/* ---------- pieces, drawn around 0,0 ---------- */

const EDGE = "#14171f";
export const pieceArt = {
  walk: (c) => `<rect x="-5" y="-23" width="10" height="46" rx="3" fill="${c}" stroke="${EDGE}" stroke-width="2.600"/>`,
  dorm: (c) => `<path class="shade" d="M-15 14V-3L0-17 15-3V14Z" transform="translate(3 4)"/>
    <path d="M-15 14V-3L0-17 15-3V14Z" fill="${c}" stroke="${EDGE}" stroke-width="2.600" stroke-linejoin="round"/>
    <path d="M-15-3 0-17 15-3" fill="none" stroke="#fff" stroke-opacity=".55" stroke-width="2"/>
    <path d="M-4 14V5h8v9M-10-1h4v4h-4zM6-1h4v4H6z" fill="${EDGE}" fill-opacity=".75"/>`,
  // Royce Hall: two towers that don't quite match, and the arch between them.
  landmark: (c) => `<path class="shade" d="M-24 19V-14l6-10 6 10V-6h24v-9l6-10 6 10V19Z" transform="translate(3 5)"/>
    <path d="M-24 19V-14l6-10 6 10V-6h24v-9l6-10 6 10V19Z" fill="${c}" stroke="${EDGE}" stroke-width="2.600" stroke-linejoin="round"/>
    <path d="M-12-6 0-14 12-6" fill="${c}" stroke="${EDGE}" stroke-width="2.600" stroke-linejoin="round"/>
    <path d="M-24-14h12M12-15h12" stroke="${EDGE}" stroke-width="2"/>
    <path d="M-5 19V8a5 5 0 0 1 10 0v11ZM-20-8h4v7h-4zM16-9h4v7h-4zM-20 5h4v6h-4zM16 5h4v6h-4z" fill="${EDGE}" fill-opacity=".78"/>`,
  guard: (c) => `<path class="shade" d="M0 20C-11 15-16 8-16-2v-12L0-20l16 6v12C16 8 11 15 0 20Z" transform="translate(2 3)"/>
    <path d="M0 20C-11 15-16 8-16-2v-12L0-20l16 6v12C16 8 11 15 0 20Z" fill="${c}" stroke="${EDGE}" stroke-width="2.600"/>
    <path d="M0 13C-7 10-10 5-10-1v-8L0-13l10 4v8C10 5 7 10 0 13Z" fill="#fff" fill-opacity=".92"/><g fill="${EDGE}"><circle cx="-5" cy="-3" r="2.300"/><circle cx="0" cy="-5.500" r="2.300"/><circle cx="5" cy="-3" r="2.300"/><path d="M0-1c3 0 5 3 5 5s-2 2.500-5 2.500S-5 6-5 4s2-5 5-5Z"/></g>`,
  senior: (c) => `${pieceArt.guard(c)}<path d="m0-27 3 6.200 6.800.900-5 4.700 1.300 6.700L0-12.800l-6.100 3.300 1.300-6.700-5-4.700 6.800-.900z" transform="translate(13 12) scale(.92)" fill="#ffd100" stroke="${EDGE}" stroke-width="2.200" stroke-linejoin="round"/>`,
  scrub: () => `<g transform="translate(-17 -17) scale(1.42)" fill="none" style="stroke: var(--brush, ${EDGE})" stroke-width="2.200" stroke-linecap="round" stroke-linejoin="round">${ICONS.brush}</g>`,
  paint: () => `<g fill="#990000" stroke="#ffc72c" stroke-width="1.600" stroke-linejoin="round"><path d="M-19-9c6-7 13-3 18-6s13-5 18 2c4 6-1 9 1 13s-1 6-3 5-2-6-5-6-2 10-5 10-1-9-5-9-2 13-5.500 13S-10 0-14 0s-3 4-5.500 3-2-8 .500-12Z"/></g>`,
  trojan: () => `<ellipse cx="2" cy="25" rx="19" ry="6" fill="#000" opacity=".4"/>
    <path d="M-15 24c0-14 5-19 15-19s15 5 15 19Z" fill="#990000" stroke="${EDGE}" stroke-width="2.400"/>
    <path d="M-12-2C-12-15-6-20 1-20s12 6 12 15V7l-6 3V0H3v10h-5V0h-6v9l-4-3Z" fill="#ffc72c" stroke="${EDGE}" stroke-width="2.400" stroke-linejoin="round"/>
    <path d="M-15-12C-12-27 2-32 12-24c-6-1-10 1-11 4-6 0-11 3-16 8Z" fill="#c8102e" stroke="${EDGE}" stroke-width="2.200" stroke-linejoin="round"/>`,
};

export class Board {
  // confirm: () => true when a spot should ask before it counts. onPick runs when that question opens or closes.
  constructor(host, { onSpot, onHex, onPick = () => {}, confirm = () => false }) {
    this.host = host;
    Object.assign(this, { onSpot, onHex, onPick, confirm });
    this.picked = null;
    this.pad = { top: 0, right: 0, bottom: 0, left: 0 };
    this.world = document.createElement("div");
    this.world.className = "world";
    this.inner = document.createElement("div");
    this.inner.className = "inner";
    this.world.append(this.inner);
    host.append(this.world);
    this.view = { x: 0, y: 0, z: 1 };
    this.gestures();
    new ResizeObserver(() => (this.moved ? this.go(this.view) : this.fit(false))).observe(host); // keep your place if you moved the map
  }

  /* ---------- ground: drawn once per game ---------- */

  setup(g) {
    const key = JSON.stringify([g.size, g.opts.map, g.hexes, g.stops]);
    if (key !== this.key) { this.key = key; this.laying = this.lay(g, key); }
    return this.laying; // whoever asks while the photos are still loading waits for them too
  }
  async lay(g, key) {
    this.g = g;
    this.geo = geometry(g.size);
    const [core, wide] = await loadPhotos();
    if (key !== this.key) return;
    const { unit, at } = MAPS[g.size], k = U / unit, [cx, cy] = toPixels(at);

    const ys = this.geo.nodes.map((n) => n.y * U), xs = this.geo.nodes.map((n) => n.x * U);
    this.box = { x: Math.min(...xs), y: Math.min(...ys), w: 2 * Math.max(...xs), h: 2 * Math.max(...ys) };

    this.inner.replaceChildren();
    const back = backdrop(wide), m = MIRROR * k;
    Object.assign(back.style, { left: -cx * k - m + "px", top: -cy * k - m + "px", width: AERIAL.w * k + 2 * m + "px", height: AERIAL.h * k + 2 * m + "px" });
    this.inner.append(back, this.ground(g, core, { unit, cx, cy }), (this.svg = s("svg", { class: "layer" })));
    this.svg.append(
      (this.gPorts = s("g")), (this.gHexes = s("g")), (this.gWalks = s("g", {}, "<g></g><g></g>")), (this.gBuild = s("g")),
      (this.gTrojan = s("g", { class: "trojan" }, `<g class="size">${pieceArt.trojan()}</g>`)), (this.gCorners = s("g", { class: "corners" })), (this.gSpots = s("g", { class: "spots" })), (this.gAsk = s("g")),
    );
    this.built = {}; this.cornerEls = {}; this.tips = {};
    this.trojanPlaced = false;
    this.laid = {};
    this.drawHexes(g);
    this.drawStops(g);
    this.fit(false);
    return true;
  }

  ground(g, core, { unit, cx, cy }) {
    const pad = 60, { box, geo } = this;
    const density = Math.min(2.4, Math.max(1.6, unit / U));
    const c = document.createElement("canvas");
    c.className = "ground";
    c.width = (box.w + 2 * pad) * density;
    c.height = (box.h + 2 * pad) * density;
    Object.assign(c.style, { left: box.x - pad + "px", top: box.y - pad + "px", width: box.w + 2 * pad + "px", height: box.h + 2 * pad + "px" });
    const x = c.getContext("2d");
    x.scale(density, density);
    x.translate(pad - box.x, pad - box.y);
    const whole = new Path2D(), one = new Path2D(hexPath(U)), rim = new Path2D(hexPath(U + 7));
    for (const h of geo.hexes) whole.addPath(rim, new DOMMatrix().translate(h.x * U, h.y * U));
    x.save(); // a pale shore around everything lifts the board off the backdrop
    x.shadowColor = "rgba(0,10,30,.75)"; x.shadowBlur = 34 * density; x.shadowOffsetY = 8 * density;
    x.fillStyle = "#f4ecd8";
    x.fill(whole);
    x.restore();

    const { x: ox, y: oy } = AERIAL.core;
    geo.hexes.forEach((h, i) => {
      const { place, res } = g.hexes[i], tint = RESOURCE[res].color;
      // On the real campus each hex shows what is truly there; shuffled hexes bring their own piece of campus.
      const real = g.opts.map === "campus", px = real ? [cx + h.x * unit, cy + h.y * unit] : toPixels(PLACES[place].at), u = real ? unit : 190;
      x.save();
      x.translate(h.x * U, h.y * U);
      x.clip(one);
      x.drawImage(core, px[0] - ox - u, px[1] - oy - u, 2 * u, 2 * u, -U, -U, 2 * U, 2 * U);
      if (res === "construction") calm(x, -U, -U, 2 * U, 2 * U, { hue: 1, wash: 0.55, color: "#8d8f92" }); // pays nothing, so no color at all
      else {
        calm(x, -U, -U, 2 * U, 2 * U, { hue: 0.6, wash: 0.42 });
        calm(x, -U, -U, 2 * U, 2 * U, { hue: 0.55, wash: 0.36, color: tint }); // what the hex pays
      }
      x.globalAlpha = 1;
      x.strokeStyle = tint; x.lineWidth = 22; x.stroke(one); // only the inner half shows
      if (res === "construction") this.hazard(x, one);
      x.restore();
      x.save();
      x.translate(h.x * U, h.y * U);
      x.strokeStyle = "#f4ecd8"; x.lineWidth = 5; x.stroke(one);
      x.restore();
    });
    return c;
  }

  hazard(x, one) { // yellow and black tape around the edge
    x.save();
    x.globalAlpha = 0.95;
    x.lineWidth = 17; x.strokeStyle = "#ffc400"; x.stroke(one);
    x.setLineDash([11, 11]); x.strokeStyle = "#1b1b1b"; x.stroke(one);
    x.restore();
  }

  /* ---------- the parts of a hex that stay put ---------- */

  drawHexes(g) {
    this.hexEls = this.geo.hexes.map((h, i) => {
      const { place, res, num } = g.hexes[i], r = RESOURCE[res], hot = num === 6 || num === 8;
      const el = s("g", { class: "hex", transform: `translate(${h.x * U} ${h.y * U})` });
      const dots = Array.from({ length: pips(num) }, (_, k) => `<circle class="dot" cx="${(k - (pips(num) - 1) / 2) * 5.4}" cy="13.500" r="1.900"/>`).join("");
      el.innerHTML = `<path class="hit" d="${hexPath(U - 4)}"/><path class="glow" d="${hexPath(U - 9)}"/>
        <g class="badge" transform="translate(0 -48)"><circle class="shade" cy="3" r="20.500"/><circle r="19" fill="${r.color}" stroke="#fff" stroke-width="2.500"/>
          <g transform="translate(-12 -12)" fill="none" stroke="${r.ink}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${ICONS[r.icon]}</g></g>
        ${num ? `<g class="token${hot ? " hot" : ""}"><circle class="shade" cy="4" r="25.500"/><circle class="disc" r="24"/><text y="6">${num}</text>${dots}</g>` : ""}
        <text class="place" y="47" style="--fit:${Math.min(1, 14 / PLACES[place].name.length).toFixed(2)}">${PLACES[place].name}</text>`;
      el.addEventListener("click", () => { if (!this.dragged) this.pick("hex", i) || this.onHex(i, el); });
      el.addEventListener("pointerenter", (e) => { if (e.pointerType === "mouse") this.onHex(i, el, true); });
      el.addEventListener("pointerleave", (e) => { if (e.pointerType === "mouse") this.onHex(-1); });
      this.gHexes.append(el);
      return el;
    });
  }

  drawStops(g) {
    this.geo.portEdges.forEach((e, i) => {
      const { a, b, hexes } = this.geo.edges[e], A = this.geo.nodes[a], B = this.geo.nodes[b], H = this.geo.hexes[hexes[0]];
      const mx = (A.x + B.x) / 2, my = (A.y + B.y) / 2, dx = mx - H.x, dy = my - H.y, len = Math.hypot(dx, dy);
      const x = (mx + (dx / len) * 0.42) * U, y = (my + (dy / len) * 0.42) * U, kind = g.stops[i], r = RESOURCE[kind];
      const arm = (n) => `<line x1="${x}" y1="${y}" x2="${n.x * U + (dx / len) * 6}" y2="${n.y * U + (dy / len) * 6}"/>`;
      const el = s("g", { class: "stop", "data-tip": kind === "any" ? "Bus stop\nTrade any 3 matching cards for 1" : `Bus stop\nTrade 2 ${r.name} for any 1` });
      el.innerHTML = `<g class="arms">${arm(A)}${arm(B)}</g><g transform="translate(${x} ${y})">
        <rect class="shade" x="-22" y="-21" width="44" height="49" rx="9"/><rect x="-21" y="-24" width="42" height="48" rx="8" fill="${r ? r.color : "#003b5c"}" stroke="#fff" stroke-width="2.500"/>
        <g transform="translate(-10 -21) scale(.84)" fill="none" stroke="${r ? r.ink : "#fff"}" stroke-width="2.200" stroke-linecap="round" stroke-linejoin="round">${ICONS[r ? r.icon : "bus"]}</g>
        <text y="17" fill="${r ? r.ink : "#fff"}">${r ? "2:1" : "3:1"}</text></g>`;
      this.gPorts.append(el);
    });
  }

  /* ---------- pieces that change ---------- */

  update(g) {
    this.g = g;
    for (const n in this.built) if (!g.buildings[n]) { this.built[n].el.remove(); delete this.built[n]; } // taken back
    for (const e in this.laid) if (g.walks[e] === undefined) { this.laid[e].els.forEach((el) => el.remove()); delete this.laid[e]; }
    for (const [n, b] of Object.entries(g.buildings)) {
      const key = `${b.s}${b.l}${b.senior ? "s" : b.guard ? "g" : ""}${b.paint ? "p" : ""}`, was = this.built[n]?.key?.slice(0, 2);
      if (this.built[n]?.key === key) continue;
      this.built[n]?.el.remove();
      const p = this.geo.nodes[n], el = s("g", { transform: `translate(${p.x * U} ${p.y * U})`, class: "piece" });
      el.innerHTML = `<g class="size"><g class="${was === `${b.s}${b.l}` ? "" : "pop"}">${pieceArt[b.l === 2 ? "landmark" : "dorm"](SEAT[g.players[b.s].color].color)}</g>${b.paint ? `<g transform="translate(0 ${b.l === 2 ? -5 : -7}) scale(${b.l === 2 ? 0.95 : 0.62})"><g class="splat">${pieceArt.paint()}</g></g>` : ""}${b.guard ? `<g transform="translate(${b.l === 2 ? 22 : 15} -16) scale(.62)"><g class="pop">${pieceArt[b.senior ? "senior" : "guard"](SEAT[g.players[b.s].color].color)}</g></g>` : ""}</g>`;
      this.gBuild.append(el);
      this.built[n] = { key, el };
    }
    // Walks run right into each other where one player's meet. All outlines lie under all colors, so the joins look solid.
    for (const [e, seat] of Object.entries(g.walks)) {
      if (!this.laid[e]) {
        const under = s("line", { class: "walk under" }), over = s("line", { class: "walk over", stroke: SEAT[g.players[seat].color].color });
        this.gWalks.children[0].append(under); this.gWalks.children[1].append(over);
        this.laid[e] = { els: [under, over] };
      }
      const { a, b } = this.geo.edges[e], A = this.geo.nodes[a], B = this.geo.nodes[b];
      const gap = (n) => (g.buildings[n]?.s === seat || this.geo.nodes[n].edges.some((x) => x !== Number(e) && g.walks[x] === seat) ? 0 : 0.15);
      const p = gap(a), q = gap(b), key = `${p} ${q}`;
      if (this.laid[e].key === key) continue;
      this.laid[e].key = key;
      const L = { x1: (A.x + (B.x - A.x) * p) * U, y1: (A.y + (B.y - A.y) * p) * U, x2: (B.x + (A.x - B.x) * q) * U, y2: (B.y + (A.y - B.y) * q) * U };
      for (const el of this.laid[e].els) for (const k in L) el.setAttribute(k, L[k]);
    }
    const r = this.geo.hexes[g.robber];
    if (r) {
      if (!this.trojanPlaced) this.gTrojan.style.transition = "none"; // no slide in from the middle on load
      this.gTrojan.style.transform = `translate(${r.x * U + (g.hexes[g.robber].num ? 54 : 0)}px, ${r.y * U + (g.hexes[g.robber].num ? 2 : -8)}px)`;
      if (!this.trojanPlaced) { this.gTrojan.getBoundingClientRect(); this.gTrojan.style.transition = ""; this.trojanPlaced = true; }
    }
    this.hexEls.forEach((el, i) => el.classList.toggle("blocked", i === g.robber));
  }

  // Light up the hexes a roll paid out on.
  flash(num) {
    this.g.hexes.forEach((h, i) => {
      if (h.num !== num || i === this.g.robber) return;
      const el = this.hexEls[i];
      el.classList.remove("lit");
      el.getBoundingClientRect();
      el.classList.add("lit");
      setTimeout(() => el.classList.remove("lit"), 2200);
    });
  }

  /* ---------- places you can click right now ---------- */

  // What each free corner would earn, shown when you point at it. tips: { node: text }
  corners(tips) {
    for (const n in this.cornerEls) if (!tips[n]) { this.cornerEls[n].remove(); delete this.cornerEls[n]; }
    for (const n in tips) {
      const p = this.geo.nodes[n];
      if (!this.cornerEls[n]) this.gCorners.append((this.cornerEls[n] = s("circle", { cx: p.x * U, cy: p.y * U, r: 17 })));
      if (this.tips[n] !== tips[n]) { this.cornerEls[n].dataset.tip = tips[n]; if (this.spotEls?.["dorm" + n]) this.spotEls["dorm" + n].dataset.tip = tips[n]; }
    }
    this.tips = tips;
  }

  // groups: [["dorm", [ids]], ...] with kinds dorm, walk, landmark (node or edge indexes) or hex. quiet: places you
  // may use without having asked to; they only show under the pointer, and always ask before anything is built.
  spots(groups, color = "#fff", quiet = false) {
    groups = (groups || []).filter(([, ids]) => ids.length);
    const key = JSON.stringify([groups, color, quiet]);
    if (key === this.spotKey) return;
    this.unpick();
    this.spotKey = key;
    this.spotSet = new Set(groups.flatMap(([kind, ids]) => ids.map((id) => kind + id)));
    this.spotColor = color;
    this.quiet = quiet;
    this.spotEls = {};
    this.gSpots.replaceChildren();
    this.host.classList.toggle("choosing", groups.length > 0 && !quiet);
    this.host.classList.toggle("quiet", quiet);
    this.host.classList.toggle("raiding", groups.some(([kind]) => kind === "hex"));
    this.hexEls?.forEach((el, i) => el.classList.toggle("target", this.spotSet.has("hex" + i)));
    for (const [kind, ids] of groups) {
      if (kind === "hex") continue;
      for (const id of ids) {
        const { x, y, line } = this.spotAt(kind, id);
        const el = s("g", { class: `spot at-${kind}` }, `${line ? `<line class="reach" ${line}/>` : ""}<circle class="reach" cx="${x}" cy="${y}" r="27"/><circle class="mark" cx="${x}" cy="${y}" r="${["landmark", "victim", "guard", "senior", "scrub"].includes(kind) ? 30 : 15}"/>`);
        if (kind === "dorm" && this.tips[id]) el.dataset.tip = this.tips[id];
        el.addEventListener("click", () => { if (!this.dragged) this.pick(kind, id); });
        this.spotEls[kind + id] = el;
        this.gSpots.append(el);
      }
    }
  }
  spotAt(kind, id) {
    if (kind === "hex") { const h = this.geo.hexes[id]; return { x: h.x * U, y: h.y * U }; }
    if (kind !== "walk") { const n = this.geo.nodes[id]; return { x: n.x * U, y: n.y * U }; }
    const { a, b } = this.geo.edges[id], A = this.geo.nodes[a], B = this.geo.nodes[b], at = (t) => [(A.x + (B.x - A.x) * t) * U, (A.y + (B.y - A.y) * t) * U];
    const [x, y] = at(0.5), [x1, y1] = at(0.24), [x2, y2] = at(0.76);
    return { x, y, line: `x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"`, turn: (Math.atan2(B.y - A.y, B.x - A.x) * 180) / Math.PI + 90 };
  }
  pick(kind, id) {
    if (!this.spotSet?.has(kind + id)) return false;
    const again = this.picked?.kind === kind && this.picked.id === id;
    if (again || kind === "victim" || (!this.quiet && !this.confirm())) this.commit({ kind, id });
    else this.ask(kind, id);
    return true;
  }
  // A button with the piece on it pops up over the chosen spot. Tap it, or the spot again, to build there.
  ask(kind, id) {
    this.unpick(true);
    this.picked = { kind, id };
    const { x, y, turn } = this.spotAt(kind, id);
    this.spotEls[kind + id]?.classList.add("chosen");
    if (kind === "hex") this.hexEls[id].classList.add("chosen");
    const side = this.view.y + y * this.view.z < this.pad.top + 90 ? 1 : -1; // under the spot when there is no room above it
    const art = kind === "hex" ? pieceArt.trojan() : `<g transform="rotate(${turn || 0})">${pieceArt[kind](this.spotColor)}</g>`;
    const el = s("g", { class: "ask", transform: `translate(${x} ${y})`, role: "button", "aria-label": "Confirm" }, `<g class="inv"><g transform="translate(0 ${side * 54})"><g class="bubble">
      <rect x="-31" y="-31" width="62" height="62" rx="10"/><g transform="translate(0 ${kind === "hex" ? -1 : 1})">${art}</g></g></g></g>`);
    el.addEventListener("click", () => { if (!this.dragged) this.commit({ kind, id }); });
    this.gAsk.replaceChildren(el);
    this.onPick(id);
  }
  unpick(quiet) {
    if (this.picked === null) return false;
    const { kind, id } = this.picked;
    this.spotEls[kind + id]?.classList.remove("chosen");
    if (kind === "hex") this.hexEls[id].classList.remove("chosen");
    this.gAsk.replaceChildren();
    this.picked = null;
    if (!quiet) this.onPick(null);
    return true;
  }
  commit(pick = this.picked) {
    if (!pick) return;
    this.spots(null);
    this.onSpot(pick.kind, pick.id);
  }

  /* ---------- moving around ---------- */

  hexPoint(i) { // where a hex's middle is on screen
    const h = this.geo.hexes[i], r = this.host.getBoundingClientRect();
    return [r.left + this.view.x + h.x * U * this.view.z, r.top + this.view.y + h.y * U * this.view.z];
  }

  fitView() {
    const { clientWidth: w, clientHeight: h } = this.host, p = this.pad;
    const bw = this.box.w + 2 * 68, bh = this.box.h + 2 * 46; // room for the bus stops around the edge
    const z = Math.max(0.2, Math.min((w - p.left - p.right) / bw, (h - p.top - p.bottom) / bh, 1.7));
    return { z, x: p.left + (w - p.left - p.right) / 2, y: p.top + (h - p.top - p.bottom) / 2 };
  }
  fit(smooth = true) {
    if (!this.box) return;
    this.moved = false;
    this.go(this.fitView(), smooth);
  }
  go(v, smooth) {
    const { clientWidth: w, clientHeight: h } = this.host, p = this.pad, rx = (this.box.w / 2) * v.z - 100, ry = (this.box.h / 2) * v.z - 100;
    this.view = { z: v.z, x: Math.min(w - p.right + rx, Math.max(p.left - rx, v.x)), y: Math.min(h - p.bottom + ry, Math.max(p.top - ry, v.y)) }; // some of the board always stays in sight
    clearTimeout(this.rest);
    this.world.classList.toggle("glide", !!smooth);
    const stretch = v.z / (this.base || v.z);
    if (!this.base || (!smooth && (stretch > 1.7 || stretch < 0.6))) return this.settle();
    this.slide();
    if (stretch !== 1) this.rest = setTimeout(() => this.settle(), smooth ? 360 : 140);
  }
  slide() {
    const { x, y, z } = this.view;
    this.world.style.transform = `translate(${x}px, ${y}px) scale(${z / this.base})`;
  }
  settle() { // redraw at the zoom we ended on
    const v = this.view;
    this.base = v.z;
    this.world.classList.remove("glide");
    this.inner.style.transform = `scale(${v.z})`;
    this.slide();
    // Names stay readable at any zoom, and hide when hexes get too small to hold them.
    this.host.style.setProperty("--name", Math.min(19.5, Math.max(10.5, 10.5 / v.z)) + "px");
    this.host.style.setProperty("--piece", Math.min(1.65, Math.max(1.45, 1.1 / v.z))); // buildings grow a little on big boards
    this.host.style.setProperty("--inv", 1 / v.z); // the confirm button is the same size at any zoom
    this.host.classList.toggle("tiny", v.z < 0.5);
  }
  zoom(f, cx, cy) {
    const min = this.fitView().z * 0.8, z = Math.min(3, Math.max(min, this.view.z * f)), k = z / this.view.z;
    this.moved = true;
    this.go({ z, x: cx - (cx - this.view.x) * k, y: cy - (cy - this.view.y) * k });
  }

  gestures() {
    const pts = new Map(), el = this.host;
    let gap = 0, start = null, r = null;
    const measure = () => (r = el.getBoundingClientRect()), local = (e) => [e.clientX - r.left, e.clientY - r.top];
    el.addEventListener("wheel", (e) => {
      if (!this.box) return;
      e.preventDefault();
      measure();
      if (e.ctrlKey || Math.abs(e.deltaY) > Math.abs(e.deltaX)) this.zoom(Math.exp(-e.deltaY * (e.ctrlKey ? 0.012 : 0.0016)), ...local(e));
    }, { passive: false });
    el.addEventListener("pointerdown", (e) => {
      if (!this.box || e.button) return;
      measure();
      pts.set(e.pointerId, local(e));
      this.dragged = false;
      start = local(e);
      if (pts.size === 2) { const [a, b] = [...pts.values()]; gap = Math.hypot(a[0] - b[0], a[1] - b[1]); }
    });
    window.addEventListener("pointermove", (e) => {
      if (!pts.has(e.pointerId)) return;
      const was = pts.get(e.pointerId), now = local(e);
      pts.set(e.pointerId, now);
      const drag = () => { if (!this.dragged) { this.dragged = true; el.setPointerCapture?.(e.pointerId); } }; // hexes passing under the pointer stay quiet
      if (pts.size === 1) {
        if (!this.dragged && Math.hypot(now[0] - start[0], now[1] - start[1]) < 6) return pts.set(e.pointerId, was);
        drag();
        this.moved = true;
        this.go({ ...this.view, x: this.view.x + now[0] - was[0], y: this.view.y + now[1] - was[1] });
      } else if (pts.size === 2) {
        const [a, b] = [...pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]);
        drag();
        this.zoom(d / gap, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
        gap = d;
      }
    });
    const up = (e) => { pts.delete(e.pointerId); if (this.dragged) setTimeout(() => (this.dragged = false), 0); };
    el.addEventListener("click", (e) => { if (!this.dragged && !e.target.closest(".spot, .ask, .hex.target")) this.unpick(); });
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
  }
}

// A small picture of a place, cut from the aerial, for places without a photo.
export async function aerialCrop(place, w, h) {
  const [core] = await loadPhotos(), [x, y] = toPixels(PLACES[place].at), { x: ox, y: oy } = AERIAL.core;
  const c = document.createElement("canvas"), sw = 380, sh = (sw * h) / w;
  c.width = w * 2; c.height = h * 2;
  c.getContext("2d").drawImage(core, x - ox - sw / 2, y - oy - sh / 2, sw, sh, 0, 0, c.width, c.height);
  return c;
}

// The lobby's preview: the real campus with this table's hexes drawn over it.
export function preview(size, places) {
  const geo = geometry(size), { unit, at } = MAPS[size], [cx, cy] = toPixels(at), span = Math.max(...geo.nodes.map((n) => n.y)) + 0.5, wide = span * 1.3;
  const svg = s("svg", { viewBox: `${cx - wide * unit} ${cy - span * unit} ${2 * wide * unit} ${2 * span * unit}`, class: "mini-map", preserveAspectRatio: "xMidYMid meet" }); // the photo spills past the box to fill the panel
  const photo = (t) => s("image", { href: "img/wide.webp", width: AERIAL.w, height: AERIAL.h, preserveAspectRatio: "none", transform: t });
  svg.append(photo(""), photo("scale(-1 1)"), photo(`translate(${2 * AERIAL.w} 0) scale(-1 1)`), // reflected at the sides, so wide panels stay covered
    s("rect", { x: -AERIAL.w, y: 0, width: 3 * AERIAL.w, height: AERIAL.h, fill: "#3f78ad", opacity: 0.58 }));
  geo.hexes.forEach((h, i) => svg.append(s("path", {
    d: hexPath(unit * 0.97), transform: `translate(${cx + h.x * unit} ${cy + h.y * unit})`, "stroke-width": unit * 0.05, stroke: "#f4ecd8",
    fill: RESOURCE[PLACES[places[i]].res].color, "fill-opacity": 0.72,
  })));
  return svg;
}
export { RT3 };
