// How to play: a card that floats over the game while you keep playing, or the same pages in a window of their own.
import { COST, PROGRAM_COST, PERKS, PERK_LIMIT } from "../game/engine.js";
import { RESOURCE, PIECE, PROGRAM, PERK, CARDS, AWARD } from "../game/theme.js";
import { h, ico, icon } from "./ui.js";
import { art, chip, resChip, rich } from "./art.js";

const { Kit } = window;
const PAGES = [{ value: "basics", label: "Basics", icon: "dice", text: "Basics" }, { value: "rivalry", label: "Rivalry Week", icon: "shield", text: "Rivalry Week" }, { value: "names", label: "Names", icon: "swap", text: "Names" }];
// These pages are read top to bottom, so nothing may be mentioned before the line that explains it.
// *Stars* mark that line: they become a <dfn>, and test/rules.test.js checks that no page uses the word earlier.
const say = (t) => t.split("*").map((part, i) => (i % 2 ? h("dfn", {}, rich(part, { pieces: true })) : rich(part, { pieces: true })));
const why = (t) => h("span.why", {}, say(t));
const para = (t) => h("p", {}, say(t));
const part = (t) => h("h3.part", {}, t);
const pair = (from, pic, to, text) => h("li", {}, h("span.from", {}, from), h("span.to", {}, typeof pic === "string" ? ico(pic) : pic, h("b", {}, to.split("*").map((x, i) => (i % 2 ? h("dfn", {}, x) : x)))), why(text)); // its picture is already in front
const cost = (k, text) => h("li", {}, h("span.to", {}, k === "card" ? chip("deck", "idcard") : art(k), h("dfn", {}, PIECE[k].name)), h("span.cardsrow", {}, Object.entries(COST[k]).flatMap(([r, n]) => Array.from({ length: n }, () => h("span", { "data-tip": RESOURCE[r].name }, resChip(r))))), why(text));

// The names page: the card you know, then the card that does its job here.
const face = (cls, name, label) => h("span.swap-card", {}, h("i.big-card", { class: cls, "aria-hidden": "true", html: icon(name) }), h("b", {}, label));
const stand = (pic, label) => h("span.swap-card", {}, h("i.big-card.bare", { "aria-hidden": "true" }, pic), h("b", {}, label));
const swap = (was, now, text) => h("li", {}, was, h("span.swap-arrow", { "aria-label": "is" }, ico("next-to")), now, text && why(text));
const res = (cls, name, label, r, text) => swap(face(cls, name, label), face(r, RESOURCE[r].icon, RESOURCE[r].name), text);
const dev = (name, label, c, text) => swap(face("was-dev", name, label), face("deck", c.icon, c.name), text);
const PLAIN = "#c9ced6"; // the familiar pieces, in nobody's color
const old = { road: () => art("walk", PLAIN), settlement: () => art("dorm", PLAIN), city: () => h("span.art-piece", { html: `<svg viewBox="-30 -30 60 60"><path d="M-22 18V-2h18v-10l10-9 10 9v30z" fill="${PLAIN}" stroke="#14171f" stroke-width="2.600" stroke-linejoin="round"/><path d="M-4-2v20M2-6h8v7H2zM-17 5h7v7h-7z" fill="none" stroke="#14171f" stroke-width="2.200"/></svg>` }) };

// The first time these are met, so said in full.
const CARD_TEXT = { [CARDS.joe.name]: "Move the Trojan to another hex and take a card, just like on a 7. The only one you can also play before you roll.", [CARDS.pass.name]: "Name one of the five cards. Everyone gives you all of theirs." };

export const PAGE = {
  basics: () => [
    h("p.lead", {}, "Settle the UCLA campus. The first to reach the points target on their own turn graduates and wins. It's usually 10."),
    h("p.jump", {}, "Played Catan before? ", h("button.link", { "data-go": "names" }, "See what everything is called here")),
    part("The map"),
    para("Every hex is a place on campus with a number on it. When that number is rolled, the hex pays out its card. The more dots under a number, the more often it comes up."),
    h("ul.res-row", {}, Object.keys(COST.dorm).concat("research").map((k) => h("li", {}, resChip(k), h("dfn", {}, RESOURCE[k].name)))),
    para("Gray *construction* hexes pay nothing."),
    part("What you build"),
    para("You pay with the cards the hexes give you."),
    h("ul.costs", {}, cost("walk", "A path along the side of a hex. Your walks have to connect"), cost("dorm", "Goes on a corner your walk reaches. 1 point, and 1 card whenever a hex it touches pays"), cost("landmark", "Replaces one of your dorms. 2 points, and 2 cards instead of 1")),
    para("Always leave at least one empty corner between two buildings, no matter whose they are."),
    part("Setting up"),
    para("Everyone places a dorm with a walk beside it, then a second pair in reverse order. These are free. Your second dorm pays right away: 1 card from each hex it touches."),
    part("Your turn"),
    h("ul.pairs", {},
      pair("First", "dice", "Roll", "Every hex with that number pays everyone who has a building on it, not just you"),
      pair("Then, in any order", "swap", "Trade", "Swap with the other players, or give the bank 4 of one card for 1 of another. They can only trade with you, not with each other"),
      pair("", art("dorm"), "Build", "As much as you can pay for"),
      pair("On the edge of the map", "bus", "*Bus stops*", "Build beside one and the bank gives you a better deal: 3 for 1, or 2 for 1 on the card it shows")),
    part("Rolling a 7"),
    para("Nothing pays on a 7. Instead:"),
    h("ul.pairs", {},
      pair("First", "hand", "Big hands shrink", "Anyone holding more than 7 cards gives up half"),
      pair("Then", art("trojan"), "The *Trojan* moves", "The roller sends him to a different hex and takes a random card from someone with a building there. That hex pays nothing until he leaves")),
    part("BruinCards"),
    h("ul.costs", {}, cost("card", "A surprise card, kept hidden. Play one per turn, but not on the turn you buy it")),
    h("ul.perk-list.flat", {}, Object.values(CARDS).map((c) => h("li", {}, chip("deck", c.icon), h("span", {}, h("dfn", {}, c.name), " ", say(CARD_TEXT[c.name] || c.what)))),
      h("li", {}, chip("honor", "trophy"), h("span", {}, h("dfn", {}, "Honors"), " 1 point each. They count by themselves and stay secret until the end."))),
    part("Awards"),
    para("Worth 2 points each. Someone who beats you takes the award from you."),
    h("ul.perk-list.flat", {}, h("li", {}, chip("honor", AWARD.den.icon), h("span", {}, h("dfn", {}, AWARD.den.name), " ", say("Most Joe Bruins played, at least 3."))),
      h("li", {}, chip("honor", AWARD.longest.icon), h("span", {}, h("dfn", {}, AWARD.longest.name), " ", say("Longest unbroken line of walks, at least 5.")))),
    part("Extra rules"),
    para("The host turns these on or off before the game."),
    h("ul.pairs", {},
      pair("", "clap", "*8-Clap*", "Whoever rolls an 8 also takes 1 Spirit from the bank"),
      pair("", art("trojan"), "*Friendly Trojan*", "He leaves anyone still on 2 points alone"),
      pair("5 or more players", "hand", "*Passing period*", "Raise your hand during someone's turn and you may build when it ends"),
      pair("", "shield", "Rivalry Week", "A bigger expansion with its own page"))],
  names: () => [
    h("div.swap-head", {}, h("b", {}, "Catan"), h("b", {}, "Westwood")),
    h("h3", {}, "Resources"),
    h("ul.swaps", {}, res("was-brick", "brick", "Brick", "coffee"), res("was-lumber", "tree", "Lumber", "spirit"), res("was-wool", "sheep", "Wool", "swipes"), res("was-grain", "wheat", "Grain", "books"), res("was-ore", "rock", "Ore", "research"),
      swap(face("was-desert", "dunes", "Desert"), face("construction", "cone", "Construction"), "Pays nothing")),
    h("h3", {}, "Pieces"),
    h("ul.swaps", {}, swap(stand(old.road(), "Road"), stand(art("walk"), "Walk")), swap(stand(old.settlement(), "Settlement"), stand(art("dorm"), "Dorm"), "1 point"), swap(stand(old.city(), "City"), stand(art("landmark"), "Landmark"), "2 points"),
      swap(face("bare", "pawn", "Robber"), stand(art("trojan"), "The Trojan"), "On a 7, hands over 7 lose half"),
      swap(face("was-harbor", "anchor", "Harbor"), face("stop", "bus", "Bus stop"), "Trade 3:1, or 2:1 for the card shown")),
    h("h3", {}, "Cards"),
    h("ul.swaps", {}, swap(face("was-dev", "cards", "Development card"), face("deck", "idcard", "BruinCard")), dev("sword", "Knight", CARDS.joe, "Move the Trojan and take a card"), dev("road", "Road Building", CARDS.bus, "2 free walks"),
      dev("basket", "Year of Plenty", CARDS.fair, "Any 2 cards from the bank"), dev("coins", "Monopoly", CARDS.pass, "Name a resource, take everyone's"), swap(face("was-dev", "star", "Victory Point"), face("honor", "trophy", "Honors"), "1 point each, hidden until the end")),
    h("h3", {}, "Awards"),
    h("ul.swaps", {}, swap(face("was-award", "army", "Largest Army"), face("honor", AWARD.den.icon, AWARD.den.name), "2 points, at least 3 Joe Bruins"), swap(face("was-award", "road", "Longest Road"), face("honor", AWARD.longest.icon, AWARD.longest.name), "2 points, at least 5 in a row")),
    h("h3", {}, "Rivalry Week"),
    para("From the Cities & Knights expansion. BruinCards stay in the game alongside these."),
    h("ul.swaps", {},
      swap(face("was-barbarian", "ship", "Barbarians"), stand(art("trojan"), "Rivals"), "Come on a set number of turns, not on dice"),
      swap(face("was-barbarian", "army", "Barbarian attack"), face("gameday", "calendar", "Game day")),
      swap(face("was-knight", "sword", "Knight"), stand(art("guard"), "Guard"), "Always ready, no grain needed. Stands at a building"),
      swap(face("was-knight", "sword", "Strong knight"), stand(art("senior"), "Senior guard"), "Counts as 2. There is no third rank"),
      swap(face("was-award", "medal", "Defender of Catan"), face("honor", "shield", "Bear Defender pin"), "1 point"),
      swap(face("was-barbarian", "flame", "Pillaged city"), stand(art("scrub"), "Painted building"), "Keeps its points. Pays nothing until you scrub it"),
      swap(face("was-commodity", "scroll", "Commodities"), face("buzzcard", "bolt", "Buzz"), "One kind instead of three. Can't be traded"),
      swap(face("was-politics", "up", "City improvements"), face("deck", "up", "Programs"), "3 levels instead of 5"),
      ...[["science", "Science", "academics"], ["politics", "Politics", "athletics"], ["trade", "Trade", "arts"]].map(([was, label, k]) => swap(face(`was-${was}`, { science: "flask", politics: "shield", trade: "coins" }[was], label), face(`program-face ${k}`, PROGRAM[k].icon, PROGRAM[k].name))),
      swap(face("was-award", "crown", "Metropolis"), face("honor", "star", "A program at level 3"), "2 points, and nobody can take it"),
      swap(face("was-politics", "brick", "City wall"), face("program-face academics", PROGRAM.academics.icon, "Academics level 1"), "Hold up to 10 cards on a 7"),
      swap(face("was-science", "cards", "Progress cards"), face("perk-back", "cards", "Perk cards"), "Hold up to 4")),
    h("h3", {}, "Closest perk cards"),
    h("ul.swaps", {},
      swap(face("was-trade", "ship", "Merchant Fleet"), face("perk-back", PERK.rush.icon, PERK.rush.name), "2:1 with the bank this turn, on every card"),
      swap(face("was-politics", "people", "Wedding"), face("perk-back", PERK.curve.icon, PERK.curve.name), "1 card from everyone holding more than you"),
      swap(face("was-science", "road", "Road Building"), face("perk-back", PERK.mic.icon, PERK.mic.name), "1 free walk instead of 2")),
    para("The other six are new here.")],
  rivalry: () => [
    h("p.lead", {}, "An expansion that adds two things: rival schools you all fend off together, and your own side of campus to grow. Usually played to 13 points."),
    h("p.jump", {}, "Everything in the basics still applies. ", h("button.link", { "data-go": "basics" }, "Read those first")),
    part("The rivals are coming"),
    para("Rival schools want to throw paint on the Bruin Bear. They come down the track on the left of the table, and the day they arrive is *game day*."),
    h("ul.pairs", {},
      pair("How often", "calendar", "Every 12 turns", "With 5 or more players it's every 3 rounds"),
      pair("How many", art("trojan"), "More each time", "The first time, 1 rival for every 2 players. The track shows how many are on the way")),
    part("Guards"),
    para("To protect the Bear, you post guards at your own buildings."),
    h("ul.costs", {}, cost("guard", "Stands at one of your dorms or landmarks, one per building. Counts as 1 against the rivals"), cost("senior", "An upgrade for a guard you already posted. Counts as 2")),
    para("A guard helps between game days too: the Trojan can't stop that building from being paid, or take your cards through it."),
    part("When game day comes"),
    para("Everyone's guards are added up and compared with the rivals."),
    h("ul.pairs", {},
      pair("Enough guards", "star", "The Bear is safe", "Of everyone, whoever has the most guards gets a *Bear Defender pin*, worth 1 point"),
      pair("Too few", art("scrub"), "You get *painted*", "Nobody gets a pin, not even whoever has the most guards. Whoever has the fewest guards, or everyone tied for it, has one building painted. It pays nothing until it's cleaned"),
      pair("Either way", "door", "Guards go home", "Senior guards stay, as regular guards. Then the next rivals set off")),
    h("ul.costs", {}, cost("scrub", "Cleans one painted building")),
    part("Buzz"),
    para("*Buzz* is what you grow your side of campus with. It isn't a normal card: it can't be traded or stolen, and it doesn't count toward your hand."),
    h("ul.pairs", {},
      pair("Each time a landmark pays", "bolt", "1 Buzz", "On top of its 2 cards"),
      pair("Tied for most guards", "bolt", "2 Buzz each", "When the Bear is safe, instead of the pin")),
    part("Programs"),
    para(`You have three *programs* to grow. On your turn, spend Buzz to raise one by a level: ${PROGRAM_COST[0]} Buzz for the first, ${PROGRAM_COST[1]} for the second, ${PROGRAM_COST[2]} for the third. You keep every level for the rest of the game.`),
    h("div.prog-rules", {}, Object.entries(PROGRAM).map(([k, p]) => h("div", {}, h("b.to", {}, chip("program-chip", p.icon), p.name),
      h("ol", {}, p.levels.map((l, i) => h("li", {}, h("span.buzz-cost", { "data-tip": `Level ${i + 1}\n${PROGRAM_COST[i]} Buzz` }, ico("bolt"), PROGRAM_COST[i]), h("span", {}, rich(l, { pieces: true })))))))),
    part("Perk cards"),
    para("*Perk cards* are one-time bonuses. Each program has its own three. On your turn, after you roll, play as many as you like."),
    h("ul.pairs", {},
      pair("You raise a program", chip("perk", "cards"), "You draw one", "From that program"),
      pair("Anyone rolls doubles", "dice", "Everyone draws one", "From the program they have raised the most. Nothing if they haven't raised any"),
      pair(`You already hold ${PERK_LIMIT}`, "bolt", "1 Buzz instead", "The new card turns into Buzz")),
    h("div.prog-rules", {}, Object.entries(PROGRAM).map(([k, p]) => h("div", {}, h("b.to", {}, chip("program-chip", p.icon), p.name),
      h("ul.perk-list", {}, PERKS[k].map((c) => h("li", {}, chip("perk", PERK[c].icon), h("span", {}, h("b", {}, PERK[c].name), " ", rich(PERK[c].what, { pieces: true }))))))))],
};

// The pages with their tabs. Used by the card and by the window.
const LAST = "westwood.rules.page"; // newcomers start at the basics, and after that you return to the page you were on
export function rulesBody(page = localStorage.getItem(LAST)) {
  if (!Object.hasOwn(PAGE, page ?? "")) page = "basics";
  const body = h("div.rules", { tabindex: 0 }), seg = h("div.rules-tabs");
  const go = (p) => { body.replaceChildren(...PAGE[p]()); body.scrollTop = 0; localStorage.setItem(LAST, p); };
  body.addEventListener("click", (e) => { const to = e.target.closest("[data-go]")?.dataset.go; if (to) { tabs.set(to); go(to); } });
  const tabs = new Kit.Segmented(seg, { options: PAGES, value: page, label: "Rules", onChange: go });
  go(page);
  return { seg, body, get page() { return tabs.value; } };
}

let card = null;
const KEY = "westwood.rules";
export function toggleRules(page) {
  if (card) return card.close();
  const pages = rulesBody(page), { seg, body } = pages;
  const at = JSON.parse(localStorage.getItem(KEY) || "null") || {}, small = innerWidth < 720;
  const el = h("section.rules-card.panel", { role: "dialog", "aria-label": "How to play" },
    h("header.rules-head", {}, ico("rulebook"), h("h2", {}, "How to play"),
      !small && h("button.icon-btn.sm", { title: "Open in its own window", html: icon("popout"), onclick: () => {
        const w = open(`/?rules=${pages.page}`, "westwood-rules", "popup,width=560,height=760");
        if (w) card.close(); else Kit.toast("Your browser blocked the window. Allow pop-ups for this page and try again.", "warn");
      } }),
      h("button.icon-btn.sm", { title: "Close (?)", html: icon("x"), onclick: () => card.close() })), seg, body);
  const keep = () => { if (small) return; const r = el.getBoundingClientRect(); if (r.width) localStorage.setItem(KEY, JSON.stringify({ x: r.left, y: r.top, w: r.width, h: r.height })); };
  const place = (x, y) => Object.assign(el.style, { left: Math.max(4, Math.min(innerWidth - el.offsetWidth - 4, x)) + "px", top: Math.max(4, Math.min(innerHeight - 60, y)) + "px" });
  if (!small && at.w) Object.assign(el.style, { width: at.w + "px", height: at.h + "px" });
  document.body.append(el);
  if (!small) place(at.x ?? 64, at.y ?? 60);
  Kit.init(el);
  const head = el.firstChild;
  head.addEventListener("pointerdown", (e) => { // drag it by its header
    if (small || e.target.closest("button") || e.button) return;
    const r = el.getBoundingClientRect(), dx = e.clientX - r.left, dy = e.clientY - r.top;
    head.setPointerCapture(e.pointerId);
    const go = (m) => place(m.clientX - dx, m.clientY - dy);
    head.addEventListener("pointermove", go);
    head.addEventListener("lostpointercapture", () => { head.removeEventListener("pointermove", go); keep(); }, { once: true });
  });
  const key = (e) => { if (e.key === "Escape" && el.contains(document.activeElement)) { e.stopPropagation(); card.close(); } };
  const fit = () => { if (!small) { const r = el.getBoundingClientRect(); place(r.left, r.top); } };
  document.addEventListener("keydown", key, true);
  addEventListener("resize", fit);
  Kit.play("open");
  card = { close() { keep(); el.remove(); document.removeEventListener("keydown", key, true); removeEventListener("resize", fit); card = null; Kit.play("close"); } };
}

// The same rules as a whole page, for the window.
export function rulesWindow(app, page) {
  document.title = "How to play Westwood";
  const { seg, body } = rulesBody(page || undefined);
  app.replaceChildren(h("main.rules-window", {}, h("header.rules-head", {}, ico("rulebook"), h("h2", {}, "How to play"), h("button.icon-btn.sm", { "data-theme-toggle": true })), seg, body));
  Kit.init(document.body);
}
