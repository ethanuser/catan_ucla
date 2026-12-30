// The end of the game: who won, how the race went, what the dice did, and where every card came from and went.
import { cardsIn, count } from "../game/engine.js";
import { RESOURCE, AWARD, HONOR, PRIZE, PROGRAM } from "../game/theme.js";
import { h, ico, plural } from "./ui.js";
import { art } from "./art.js";

const sum = (o) => Object.values(o).reduce((a, b) => a + b, 0);
const clock = (ms) => { const s = Math.round(ms / 1000), m = Math.floor(s / 60); return m > 59 ? `${Math.floor(m / 60)}h ${m % 60}m` : `${m}:${String(s % 60).padStart(2, "0")}`; };

// Every column looks like the thing it counts: card colors for cards, the real pieces, the Trojan's red.
const LOOK = { cards: "as-back", dice: "as-die", center: "as-die", plus: "as-back", clap: "spirit", idcard: "deck", paw: "deck", ticket: "deck", trophy: "as-honor", star: "as-honor", flag: "as-honor", truck: "as-honor", medal: "as-honor", eye: "perk", hand: "as-raid", trojan: "as-raid", trash: "as-raid", cone: "as-construction" };
const PLAIN = "#c9ced6", PIECES = { dorm: "dorm", landmark: "landmark", walk: "walk", shield: "guard" };
const look = (c) => c.res || c.cls || LOOK[c.icon] || "";
const face = (c) => h("span.col-ico", { class: `${look(c)} ${!c.cls && PIECES[c.icon] ? "piece" : ""}` }, !c.cls && PIECES[c.icon] ? art(PIECES[c.icon], PLAIN) : ico(c.res ? RESOURCE[c.res].icon : c.icon));

// One row per player, one column per number. A bar behind each number shows it against the best in its column.
// cols: { icon or res, name, get(i) -> number, show(i) -> text, tip(i) }
function table(ctx, order, cols) {
  cols = cols.filter(Boolean).map((c) => ({ ...c, all: ctx.g.players.map((_, i) => c.get(i)) }));
  return h("div.stat-scroll", {}, h("table.stat-table", {},
    h("thead", {}, h("tr", {}, h("th", { "aria-label": "Player" }), cols.map((c) => h("th", { scope: "col", "data-tip": c.name, "aria-label": c.name.split("\n")[0] }, face(c))))),
    h("tbody", {}, order.map((i) => h("tr", {}, h("th", { scope: "row" }, h("span.stat-who", {}, ctx.avatar(i), h("span", {}, ctx.name(i)))),
      cols.map((c) => {
        const v = c.all[i], most = Math.max(...c.all.map(Math.abs));
        return h("td", { class: `${look(c)} ${v ? "" : "zero"} ${c.main ? "main" : ""}`, "data-tip": c.tip?.(i), style: { "--v": most ? Math.abs(v) / most : 0 } }, h("span", {}, c.show ? c.show(i) : v));
      }))))));
}

const titled = (title, sub, ...kids) => h("section.stat-part", {}, h("h3", {}, title, sub && h("small.muted", {}, sub)), kids);

/* ---------- points after every round, one line per player ---------- */

function race(ctx) {
  const { g } = ctx, W = 600, H = 170, rows = [g.players.map(() => (g.rivalry ? 3 : 2)), ...g.race], n = rows.length - 1, top = Math.max(g.opts.points, ...rows.flat());
  const x = (k) => (k / Math.max(1, n)) * W, y = (v) => H - (v / top) * H, pct = (v, all) => `${(100 * v) / all}%`;
  const path = (i) => rows.map((r, k) => `${k ? "L" : "M"}${x(k).toFixed(1)} ${y(r[i]).toFixed(1)}`).join("");
  const step = top > 12 ? 5 : 2, ticks = Array.from({ length: Math.floor(top / step) + 1 }, (_, k) => k * step).filter((v) => g.opts.points - v >= step || v > g.opts.points);
  const svg = h("div.race-lines", { html: `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true">
    ${ticks.map((v) => `<path class="grid" d="M0 ${y(v)}H${W}"/>`).join("")}<path class="goal" d="M0 ${y(g.opts.points)}H${W}"/>
    ${g.players.map((_, i) => `<path class="edge" d="${path(i)}"/><path class="line" d="${path(i)}" stroke="${ctx.color(i)}"/>`).join("")}</svg>` });
  const ends = {}; // players level at the end sit side by side
  rows[n].forEach((v, i) => (ends[v] ??= []).push(i));
  const rule = h("i.race-at", { hidden: true }), tip = h("div.race-tip.panel", { hidden: true });
  const at = (k) => {
    rule.hidden = tip.hidden = k === null;
    if (k === null) return;
    rule.style.left = pct(k, Math.max(1, n));
    tip.classList.toggle("flip", k > n / 2);
    tip.style.left = rule.style.left;
    tip.replaceChildren(h("b", {}, k === n ? "The end" : k ? `After round ${k}` : "Start"), ...g.players.map((_, i) => i).sort((a, b) => rows[k][b] - rows[k][a]).map((i) => h("span", {}, ctx.avatar(i), ctx.name(i), h("b", {}, rows[k][i]))));
  };
  let now = null;
  const plot = h("div.race-plot", { tabindex: 0, role: "img", "aria-label": `Points by round. ${ctx.name(g.winner)} finished first with ${rows[n][g.winner]}.`,
    onpointermove: (e) => { const r = plot.getBoundingClientRect(); at((now = Math.max(0, Math.min(n, Math.round(((e.clientX - r.left) / r.width) * n))))); },
    onpointerleave: () => at((now = null)), onblur: () => at((now = null)),
    onkeydown: (e) => { const by = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (by) { e.preventDefault(); at((now = Math.max(0, Math.min(n, (now ?? (by > 0 ? -1 : n + 1)) + by)))); } } },
  svg, h("span.goal-label", { style: { top: pct(top - g.opts.points, top) } }, `${g.opts.points} to win`), rule, tip);
  return h("div.race", {}, h("div.race-ticks", {}, ticks.map((v) => h("span", { style: { top: pct(top - v, top) } }, v))), plot,
    h("div.race-ends", {}, Object.entries(ends).map(([v, seats]) => h("span", { style: { top: pct(top - v, top) } }, seats.map(ctx.avatar)))));
}

/* ---------- how often each number came up, against what two dice usually do ---------- */

function dice(ctx) {
  const { rolls } = ctx.g, total = Math.max(1, sum(rolls)), due = (n) => (total * (6 - Math.abs(7 - n))) / 36, most = Math.max(...rolls, due(7));
  return h("div.dice-chart", {}, rolls.slice(2).map((v, k) => {
    const n = k + 2;
    return h("div.dice-col", { "data-tip": `Rolled ${n}\t${v}\nUsual\t${due(n).toFixed(1)}` },
      h("div.dice-slot", {}, h("i", { class: n === 7 ? "seven" : "", style: { "--v": v / most } }), h("b", { style: { "--v": v / most } }, v), h("u", { style: { "--v": due(n) / most } })), h("small", {}, n));
  }));
}

/* ---------- the four pages ---------- */

export const PAGES = [{ value: "overview", label: "Overview", icon: "trophy", text: "Overview" }, { value: "dice", label: "Dice", icon: "dice", text: "Dice" }, { value: "cards", label: "Cards", icon: "cards", text: "Cards" }, { value: "play", label: "Play", icon: "people", text: "Play" }];

export function page(which, ctx) {
  const { g } = ctx, s = g.stats, c = g.players.map((_, i) => count(g, i));
  const order = g.players.map((_, i) => i).sort((a, b) => g.players[b].points - g.players[a].points || (a === g.winner ? -1 : b === g.winner ? 1 : 0));
  const col = (icon, name, get, more) => ({ icon, name, get, ...more });
  if (which === "dice") {
    const total = sum(g.rolls);
    return [titled("Dice rolls", plural(total, "roll"), dice(ctx), h("p.key", {}, h("u"), "What two dice usually do")),
      titled("Luck", null, table(ctx, order, [
        col("plus", "Cards from the dice", (i) => s[i].in.roll),
        col("center", "Cards the odds promised", (i) => Math.round(s[i].due)),
        col("clap", "Luck\nHow often your hexes came up, against the odds. 100% is average", (i) => (s[i].due ? Math.round((100 * (s[i].in.roll + s[i].blocked)) / s[i].due) : 0), { show: (i) => (s[i].due ? `${Math.round((100 * (s[i].in.roll + s[i].blocked)) / s[i].due)}%` : "0"), main: true }),
        col("trojan", "Sevens rolled", (i) => s[i].sevens),
        col("cone", "Cards lost to the Trojan's roadblocks", (i) => s[i].blocked)]))];
  }
  if (which === "cards") {
    const net = (i) => sum(s[i].in);
    return [titled("Where cards came from", null, table(ctx, order, [
      col("cards", "All cards received", net, { main: true }), col("dice", "From dice rolls", (i) => s[i].in.roll), col(g.rivalry ? "landmark" : "dorm", g.rivalry ? "From the first landmark" : "From the second dorm", (i) => s[i].in.start), g.opts.clap && col("clap", "From the 8-Clap", (i) => s[i].in.clap), col("swap", "From trades", (i) => s[i].in.trade),
      col("bank", "From the bank", (i) => s[i].in.bank), col("hand", "Taken with the Trojan", (i) => s[i].in.steal), g.rivalry ? col("cards", "From perk cards and programs", (i) => s[i].in.card, { cls: "perk" }) : col("idcard", "From BruinCards", (i) => s[i].in.card)])),
    titled("Where they went", null, table(ctx, order, [
      col("cards", "All cards given up", (i) => sum(s[i].out), { main: true }), col("landmark", g.rivalry ? "Spent on building, guards and programs" : "Spent on building", (i) => s[i].out.build), col("trash", g.rivalry ? "Discarded on a 7 or a Pop Quiz" : "Discarded on a 7", (i) => s[i].out.discard), col("swap", "Traded away", (i) => s[i].out.trade),
      col("bank", "Given to the bank", (i) => s[i].out.bank), col("hand", "Lost to the Trojan", (i) => s[i].out.steal), g.rivalry ? col("cards", "Lost to perk cards", (i) => s[i].out.card, { cls: "perk" }) : col("idcard", "Lost to First Pass", (i) => s[i].out.card)])),
    titled(g.rivalry ? "By card" : "By resource", "cards received", table(ctx, order, cardsIn(g).map((r) => ({ res: r, name: RESOURCE[r].name, get: (i) => s[i].res[r] || 0 }))))];
  }
  if (which === "play") {
    return [titled("At the table", null, table(ctx, order, [
      col("megaphone", "Trades offered", (i) => s[i].offers), col("swap", "Trades made", (i) => s[i].trades),
      ...(g.rivalry ? [] : [col("idcard", "BruinCards bought", (i) => sum(s[i].bought), { cls: "deck" }), col("paw", "Joe Bruins played", (i) => s[i].played.joe || 0),
        col("ticket", "Other BruinCards played", (i) => sum(s[i].played) - (s[i].played.joe || 0))]), col("walk", "Walks built", (i) => c[i].walk)])),
    g.rivalry && titled("Rivalry Week", plural(g.rivalry.raids, "game day"), table(ctx, order, [
      col("shield", "Guards posted", (i) => s[i].guards), col("cards", "Perk cards played", (i) => s[i].perks || 0, { cls: "perk" }), col("star", "Bear Defender pins\nThe most guards on a game day the Bear was safe", (i) => g.players[i].pins),
      ...Object.entries(PROGRAM).map(([k, p]) => col(p.icon, `${p.name} level`, (i) => g.players[i].programs[k], { cls: `prog-face ${k}` }))]))];
  }
  const P = g.players;
  return [titled("Points", null, table(ctx, order, [
    col("trophy", "Total points", (i) => P[i].points, { main: true }),
    col("dorm", "Points from dorms", (i) => c[i].dorm), col("landmark", "Points from landmarks", (i) => c[i].landmark * 2),
    !g.rivalry && col("idcard", "Points from hidden BruinCards", (i) => P[i].honors.length, { cls: "deck", tip: (i) => (P[i].honors.length ? P[i].honors.map((x) => HONOR[x].name).join("\n") : null) }),
    !g.rivalry && col("paw", `${AWARD.den.name}\n${AWARD.den.what}`, (i) => (g.den === i ? 2 : 0), { cls: "as-honor" }), col("walk", `${AWARD.longest.name}\n${AWARD.longest.what}`, (i) => (g.longest === i ? 2 : 0), { cls: "as-honor" }),
    ...(g.rivalry ? [col("star", "Points from Bear Defender pins", (i) => P[i].pins), col("flag", "Points from flagships", (i) => 2 * Object.values(g.flags).filter((f) => f.s === i).length),
      col("medal", "Points from the Nobel Prize and the NCAA Title", (i) => P[i].prizes.length, { tip: (i) => P[i].prizes.map((c) => PRIZE[c].name).join("\n") || null }), col("truck", "Point from the Food Truck", (i) => (g.truck?.s === i ? 1 : 0))] : [])])),
  g.race.length > 1 && titled("The race", "points after each round", race(ctx))];
}

export const summary = (ctx) => [ctx.time > 0 && h("span.fact", { "data-tip": "Time played" }, ico("clock"), clock(ctx.time)), h("span.fact", { "data-tip": `${plural(ctx.g.turns + 1, "turn")} in all` }, ico("reset"), plural(ctx.g.round, "round"))];
