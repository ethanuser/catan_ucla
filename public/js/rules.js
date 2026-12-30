// How to play: a card that floats over the game while you keep playing, or the same pages in a window of their own.
import { COST } from "../game/engine.js";
import { PAYS, PERKS, PERK_LIMIT, LEVELS, STEPS } from "../game/rivalry.js";
import { RESOURCE, PIECE, PROGRAM, PERK, PRIZE, CARDS, AWARD } from "../game/theme.js";
import { h, ico, icon } from "./ui.js";
import { art, chip, resChip, rich } from "./art.js";

const one = (r) => RESOURCE[r].name.replace(/^(Swipe|Grant|Pennant|Ticket)s$/, "$1"); // a single card
const { Kit } = window;
const PAGES = [{ value: "basics", label: "Basics", icon: "dice", text: "Basics" }, { value: "rivalry", label: "Rivalry Week", icon: "shield", text: "Rivalry Week" }, { value: "names", label: "Names", icon: "swap", text: "Names" }];
// These pages are read top to bottom, so nothing may be mentioned before the line that explains it.
// *Stars* mark that line: they become a <dfn>, and test/rules.test.js checks that no page uses the word earlier.
const say = (t) => t.split("*").map((part, i) => (i % 2 ? h("dfn", {}, rich(part, { pieces: true })) : rich(part, { pieces: true })));
const why = (t) => h("span.why", {}, say(t));
const para = (t) => h("p", {}, say(t));
const part = (t) => h("h3.part", {}, t);
const pair = (from, pic, to, text) => h("li", {}, h("span.from", {}, from), h("span.to", {}, typeof pic === "string" ? ico(pic) : pic, h("b", {}, to.split("*").map((x, i) => (i % 2 ? h("dfn", {}, x) : x)))), text && why(text)); // its picture is already in front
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
      pair("5 or more players", "hand", "*Passing period*", "Raise your hand during someone's turn and you may build when it ends. Rivalry Week has paired turns instead"),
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
    para("From the Cities & Knights expansion. The rules are the same. The 8-Clap is off here unless the host turns it on."),
    h("ul.swaps", {},
      swap(face("was-commodity", "scroll", "Paper"), face("pennants", "pennant", "Pennants"), "From Spirit hexes"),
      swap(face("was-commodity", "coins", "Coin"), face("grants", "scroll", "Grants"), "From Research hexes"),
      swap(face("was-commodity", "tag", "Cloth"), face("tickets", "ticket", "Tickets"), "From Swipes hexes"),
      ...[["science", "Science", "athletics"], ["politics", "Politics", "academics"], ["trade", "Trade", "arts"]].map(([was, label, k]) => swap(face(`was-${was}`, { science: "flask", politics: "shield", trade: "coins" }[was], label), face(`program-face ${k}`, PROGRAM[k].icon, PROGRAM[k].name), `Grown with ${RESOURCE[PAYS[k]].name}`)),
      swap(face("was-award", "crown", "Metropolis"), stand(art("flagship"), "Flagship"), "2 points on top of the landmark"),
      swap(face("was-barbarian", "ship", "Barbarians"), stand(art("trojan"), "Rivals")),
      swap(face("was-barbarian", "army", "Barbarian attack"), face("gameday", "calendar", "Game day")),
      swap(face("was-barbarian", "flame", "Pillaged city"), stand(art("dorm"), "Painted landmark"), "It's a dorm again"),
      swap(face("was-award", "medal", "Defender of Catan"), face("honor", "shield", "Bear Defender pin"), "1 point"),
      swap(face("was-knight", "sword", "Basic knight"), stand(art("guard"), "Guard")), swap(face("was-knight", "sword", "Strong knight"), stand(art("senior"), "Senior guard")), swap(face("was-knight", "sword", "Mighty knight"), stand(art("captain"), "Captain")),
      swap(face("was-knight", "wheat", "Activate a knight"), face("books", "clock", "Guard duty"), "1 Books"),
      swap(face("was-politics", "brick", "City wall"), stand(art("locker"), "Lockers"), "2 more cards before a 7 hurts"),
      swap(face("was-science", "cards", "Progress cards"), face("perk-back", "cards", "Perk cards"))),
    ...[["science", "athletics", [["Alchemist", "key"], ["Crane", "credit"], ["Engineer", "lockers"], ["Inventor", "rooms"], ["Irrigation", "haul"], ["Medicine", "donor"], ["Mining", "labs"], ["Printer", "title"], ["Road Building", "bus"], ["Smith", "mentor"]]],
      ["politics", "academics", [["Bishop", "joe"], ["Constitution", "nobel"], ["Deserter", "transfer"], ["Diplomat", "detour"], ["Intrigue", "drill"], ["Saboteur", "quiz"], ["Spy", "scout"], ["Warlord", "bonfire"], ["Wedding", "homecoming"]]],
      ["trade", "arts", [["Commercial Harbor", "meet"], ["Master Merchant", "backstage"], ["Merchant", "truck"], ["Merchant Fleet", "rush"], ["Resource Monopoly", "flyers"], ["Trade Monopoly", "soldout"]]]].flatMap(([was, k, list]) => [
      h("h3", {}, `${PROGRAM[k].name} cards`),
      h("ul.swaps", {}, list.map(([label, c]) => swap(face(`was-${was}`, "cards", label), PRIZE[c] ? face("honor", PRIZE[c].icon, PRIZE[c].name) : face("perk-back", PERK[c].icon, PERK[c].name))))])],
  rivalry: () => [
    h("p.lead", {}, "An expansion with more to build and more to lose. Your landmarks earn new cards that grow your side of campus, while other schools march on all of you together. Usually played to 13 points."),
    h("p.jump", {}, "Everything in the basics still applies, except where this page says so. ", h("button.link", { "data-go": "basics" }, "Read those first")),
    part("What changes"),
    h("ul.pairs", {},
      pair("Setting up", art("landmark"), "Start with a landmark", "Your second building is a landmark instead of a dorm. It still pays 1 card from each hex at the start"),
      pair("Not used", chip("deck", "idcard"), "No BruinCards", "So there is no Den award either")),
    part("Three new cards"),
    para("A landmark used to take 2 of the same card. On three kinds of hex it now takes 1 of that card and 1 of a new kind:"),
    h("ul.pairs", {}, [["spirit", "pennants"], ["research", "grants"], ["swipes", "tickets"]].map(([a, b]) => pair(`${RESOURCE[a].name} hex`, h("span.cardsrow", {}, resChip(a), resChip(b)), `1 ${one(a)}, 1 *${one(b)}*`, ""))),
    para("On Coffee and Books hexes it still takes 2. The new cards are held, traded and lost on a 7 like any other. A dorm never earns them."),
    part("The third die"),
    para("You now roll a third die along with the other two. Half of its sides show the Trojan. The other half show one of three symbols, for something further down."),
    h("ul.pairs", {},
      pair("It shows the Trojan", art("trojan"), "The *rivals* take a step", `They come down the track on the left of the table, to throw paint on the Bruin Bear and on your landmarks. After ${STEPS} steps they arrive, and that is *game day*`),
      pair("How many", art("landmark"), "1 for every landmark", "All players' landmarks count")),
    part("Guards"),
    para("To protect the campus, you post guards on the map. You can have two of each rank."),
    h("ul.costs", {}, cost("guard", "Goes on an empty corner beside one of your walks. Counts as 1 against the rivals"),
      cost("duty", "A new guard is off duty and counts for nothing. Pay this to put it on duty"),
      cost("promote", "One rank up, once a turn for each guard. A guard becomes a *Senior guard*, who counts as 2. After that comes a *Captain*, who counts as 3, but you have to unlock that rank first")),
    para("Nobody else can build on a guard's corner or get past it, so guards also break up someone else's longest walk."),
    para("On a later turn, a guard on duty can do one of these for free, and then it's off duty again:"),
    h("ul.pairs", {},
      pair("Move", art("send"), "Along your own walks", "To any empty corner they reach. If someone's guard of a lower rank stands there, it has to make way"),
      pair("Chase", art("chase"), "The Trojan away", "When he is on a hex beside the guard. You move him to any hex with a number and take a card, like on a 7")),
    part("When game day comes"),
    para("Every guard on duty counts, everyone's together, against the rivals."),
    h("ul.pairs", {},
      pair("Enough guards", "star", "The Bear is safe", "Whoever added the most gets a *Bear Defender pin*, worth 1 point. If players tie for most, there is no pin and they each draw one of the bonus cards further down"),
      pair("Too few", art("dorm"), "A landmark gets *painted*", "Whoever added the least loses one: it's a dorm again. If players tie for least, each of them loses one. Only players with a landmark to lose are counted"),
      pair("Either way", "clock", "All guards go off duty", "Then the rivals start over at the top of the track")),
    para("Until the first game day, the Trojan stays on the gray hex. A 7 still makes big hands give up half. If the host turned on Friendly Trojan, he leaves you alone up to 3 points here, not 2."),
    part("Programs"),
    para(`You have three *programs*, each with ${LEVELS} levels. You need a landmark to grow one. Level 1 costs 1 card, level 2 costs 2, and so on up to ${LEVELS}.`),
    h("div.prog-rules", {}, Object.entries(PROGRAM).map(([k, p]) => h("div", {}, h("b.to", {}, chip(`program-chip ${k}`, p.icon), p.name, h("span.prog-pays", {}, resChip(PAYS[k]), RESOURCE[PAYS[k]].name)),
      h("ol", {}, p.levels.map((l, i) => h("li", {}, h("span.buzz-cost", {}, i + 1), h("span", {}, l, i === 2 && h("small", {}, rich(p.third, { pieces: true }))))))))),
    h("ul.pairs", {},
      pair("Level 3", "star", "A lasting bonus", "The one written under each program above"),
      pair("Level 4", art("flagship"), "A *flagship*", "The first player there picks one of their landmarks to turn into it. It's worth 2 more points and can't be painted. It moves to someone who reaches level 5 first, and then it stays for good"),
      pair("Past level 3", art("landmark"), "Needs its own landmark", "You can't grow that far with only landmarks that are already flagships")),
    part("Perk cards"),
    para("*Perk cards* are one-time bonuses. Each program has its own deck."),
    h("ul.pairs", {},
      pair("The third die shows a program", "dice", "Look at the red die", "Everyone whose level in that program is high enough draws a card from it. Level 1 draws when the red die shows 1 or 2, level 2 up to 3, level 3 up to 4, level 4 up to 5, and level 5 always"),
      pair("Playing them", chip("perk", "cards"), "On your turn", "As many as you like, after you roll, even right after you draw them"),
      pair("Holding them", "hand", `${PERK_LIMIT} at most`, "Put back any more than that when your turn ends")),
    part("With 5 or more players"),
    h("ul.pairs", {},
      pair("After each turn", "people", "A *paired turn*", "The third player down the list gets a turn too. They can build, trade with the bank, use guards, grow programs and play perk cards, but not roll or trade with players. You can win on it")),
    part("Lockers"),
    h("ul.costs", {}, cost("locker", "Go in one of your landmarks, at most three in all. Each lets you hold 2 more cards before a 7 makes you give up half")),
    part("Every perk card"),
    h("div.prog-rules", {}, Object.entries(PROGRAM).map(([k, p]) => h("div", {}, h("b.to", {}, chip(`program-chip ${k}`, p.icon), p.name),
      h("ul.perk-list", {}, Object.entries(PERKS[k]).map(([c, n]) => { const x = PERK[c] || { ...PRIZE[c], what: "Worth 1 point. It counts the moment you draw it." };
        return h("li", {}, chip(PRIZE[c] ? "honor" : "perk", x.icon), h("span", {}, h("b", {}, x.name), " ", rich(x.what, { pieces: true })), h("small.how-many", { "data-tip": `${n} in the deck` }, `x${n}`)); })))))],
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
