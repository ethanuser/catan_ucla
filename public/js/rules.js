// How to play: a card that floats over the game while you keep playing, or the same pages in a window of their own.
import { COST } from "../game/engine.js";
import { PAYS, PERKS, PERK_LIMIT, LEVELS, STEPS } from "../game/rivalry.js";
import { RESOURCE, PIECE, PROGRAM, PERK, PRIZE, CARDS, AWARD, SEAT } from "../game/theme.js";
import { h, ico, icon } from "./ui.js";
import { art, chip, die, one, resChip, rich } from "./art.js";
import { showMe, toggleDemo } from "./demo.js";

const { Kit } = window;
const PAGES = [{ value: "basics", label: "Basics", icon: "dice", text: "Basics" }, { value: "rivalry", label: "Rivalry Week", icon: "shield", text: "Rivalry Week" }, { value: "names", label: "Names", icon: "swap", text: "Names" }];
// These pages are read top to bottom, so nothing may be mentioned before the line that explains it.
// *Stars* mark that line: they become a <dfn>, and test/rules.test.js checks that no page uses the word earlier.
const say = (t) => t.split("*").map((part, i) => (i % 2 ? h("dfn", {}, rich(part, { pieces: true })) : rich(part, { pieces: true })));
const why = (t, demo) => h("span.why", {}, say(t), demo && showMe(demo));
const para = (t) => h("p", {}, say(t));
const part = (t) => h("h3.part", {}, t);
const pair = (from, pic, to, text, demo) => h("li", {}, h("span.from", {}, from), h("span.to", {}, typeof pic === "string" ? ico(pic) : pic, h("b", {}, to.split("*").map((x, i) => (i % 2 ? h("dfn", {}, x) : x)))), text && why(text, demo)); // its picture is already in front
// A new guard is shown the way it arrives: off duty.
const cost = (k, text, demo) => h("li", {}, h("span.to", {}, k === "card" ? chip("deck", "idcard") : art(k === "guard" ? "asleep" : k), h("dfn", {}, PIECE[k].name)), h("span.cardsrow", {}, Object.entries(COST[k]).flatMap(([r, n]) => Array.from({ length: n }, () => h("span", { "data-tip": RESOURCE[r].name }, resChip(r))))), why(text, demo));

// The names page: the card you know, then the card that does its job here.
const face = (cls, name, label) => h("span.swap-card", {}, h("i.big-card", { class: cls, "aria-hidden": "true", html: icon(name) }), h("b", {}, label));
const stand = (pic, label) => h("span.swap-card", {}, h("i.big-card.bare", { "aria-hidden": "true" }, pic), h("b", {}, label));
const swap = (was, now, text) => h("li", {}, was, h("span.swap-arrow", { "aria-label": "is" }, ico("next-to")), now, text && why(text));
const res = (cls, name, label, r, text) => swap(face(cls, name, label), face(r, RESOURCE[r].icon, RESOURCE[r].name), text);
const dev = (name, label, c, text) => swap(face("was-dev", name, label), face("deck", c.icon, c.name), text);
const PLAIN = "#c9ced6"; // the familiar pieces, in nobody's color
const old = { road: () => art("walk", PLAIN), settlement: () => art("dorm", PLAIN), city: () => h("span.art-piece", { html: `<svg viewBox="-30 -30 60 60"><path d="M-22 18V-2h18v-10l10-9 10 9v30z" fill="${PLAIN}" stroke="#14171f" stroke-width="2.600" stroke-linejoin="round"/><path d="M-4-2v20M2-6h8v7H2zM-17 5h7v7h-7z" fill="none" stroke="#14171f" stroke-width="2.200"/></svg>` }) };

const seat = (i) => h("i.pair-seat", { style: { "--c": SEAT[i].color, "--ink": SEAT[i].ink } }, i + 1);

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
      pair("First", "dice", "Roll", "Every hex with that number pays everyone who has a building on it, not just you", "pay"),
      pair("Then, in any order", "swap", "Trade", "Swap with the other players, or give the bank 4 of one card for 1 of another. They can only trade with you, not with each other"),
      pair("", art("dorm"), "Build", "As much as you can pay for"),
      pair("On the edge of the map", "bus", "*Bus stops*", "Build beside one and the bank gives you a better deal: 3 for 1, or 2 for 1 on the card it shows")),
    part("Rolling a 7"),
    para("Nothing pays on a 7. Instead:"),
    h("ul.pairs", {},
      pair("First", "hand", "Big hands shrink", "Anyone holding more than 7 cards gives up half"),
      pair("Then", art("trojan"), "The *Trojan* moves", "The roller sends him to a different hex and takes a random card from someone with a building there. That hex pays nothing until he leaves", "seven")),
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
      pair("5 or more players", "hand", "*Passing period*", "Raise your hand during someone's turn and you may build when it ends. In Rivalry Week something else takes its place"),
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
      swap(face("was-barbarian", "flame", "Pillaged city"), stand(art("dorm"), "Painted landmark"), "Turns back into a dorm"),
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
    h("p.lead", {}, "An expansion with more to build and more to lose. The basics still apply, except where this page says so. Usually played to 13 points."),
    h("p.jump", {}, "New to Westwood? ", h("button.link", { "data-go": "basics" }, "Read the basics first")),
    part("The big picture"),
    h("ul.pairs", {},
      pair("The danger", art("trojan"), "*Rivals*", "Other schools march on campus. When they arrive, everyone defends it together. If that fails, someone's landmark suffers"),
      pair("The defense", art("guard"), "*Guards*", "New pieces you post on the map to hold the rivals off"),
      pair("Your own side", "book", "*Programs*", "Academics, Athletics and Arts. You grow them with new kinds of cards, for bonuses and points"),
      pair("The reward", chip("perk", "cards"), "*Perk cards*", "One-time bonuses that your programs bring in. They take the place of BruinCards, so there is no Den award either")),
    part("Setting up"),
    h("ul.pairs", {},
      pair("Your second building", art("landmark"), "Start with a landmark", "It's a landmark instead of a dorm. It still pays only 1 card from each hex at the start")),
    part("Three new cards"),
    para("On three kinds of hex, a landmark now earns 1 of the usual card and 1 of a new kind, instead of 2 of the same:"),
    h("ul.pairs", {}, [["spirit", "pennants"], ["research", "grants"], ["swipes", "tickets"]].map(([a, b]) => pair(`${RESOURCE[a].name} hex`, h("span.cardsrow", {}, resChip(a), resChip(b)), `1 ${one(a)}, 1 *${one(b)}*`, ""))),
    para("On Coffee and Books hexes it still earns 2 of the same. Dorms never earn the new cards. You hold, trade and lose them like any other card."),
    showMe("goods"),
    part("Rolling the dice"),
    para("You now roll three dice. The red and the white one add up as usual, to say which hexes pay. The third one has pictures, and it goes first:"),
    h("ul.pairs", {},
      pair("Half of its sides", art("trojan"), "The rivals take a step", `They come down the track at the edge of the table. After ${STEPS} steps they arrive, and that is *game day*`),
      pair("The other half", h("span.cardsrow", {}, Object.entries(PROGRAM).map(([k, p]) => chip(`program-chip ${k}`, p.icon))), "A program", "Some players draw a perk card. Part 9 says who")),
    part("New things to build"),
    h("ul.costs", {}, cost("guard", "Goes on an empty corner beside one of your walks. Nobody else can build there or get past it. A new guard is off duty, with a dark shield, and doesn't count yet"),
      cost("duty", "Puts a guard on duty. Its shield turns white, and it counts as 1 on game day"),
      cost("promote", "One rank up, once a turn for each guard. A guard becomes a *Senior guard*, who counts as 2, and then a *Captain*, who counts as 3. Captains have to be unlocked first, with Academics", "guard"),
      cost("locker", "Go in a landmark. Each lets you hold 2 more cards before a 7 makes you give up half")),
    para("You can have two guards of each rank, and lockers in three landmarks."),
    part("Using a guard"),
    para("On a later turn, a guard who is on duty can do one of these for free. That puts it off duty again."),
    h("ul.pairs", {},
      pair("Move", art("send"), "Along your own walks", "To any empty corner that they reach. If someone's guard of a lower rank stands there, it has to make way"),
      pair("Chase", art("chase"), "The Trojan away", "If he is on a hex beside the guard. You move him to any hex with a number and take a card, like on a 7", "chase")),
    para("Until the first game day, the Trojan can't be moved at all. A 7 still makes big hands give up half."),
    part("Game day"),
    para("The rivals have arrived. Everyone's guards stand against them together:"),
    h("ul.pairs", {},
      pair("The rivals", art("trojan"), "1 for every landmark", "Count the landmarks of all players"),
      pair("The guards", art("guard"), "1, 2 or 3 for each one on duty", "Count the guards of all players, by their rank")),
    h("h4", {}, "The guards have as many or more"),
    h("ul.pairs", {},
      pair("The Bear is safe", chip("honor", "shield"), "*Bear Defender pin*", "Goes to whoever added the most. It's worth 1 point. If players tie for most, there is no pin, and each of them draws a perk card instead", "safe")),
    h("h4", {}, "The rivals have more"),
    h("ul.pairs", {},
      pair("Who gets hit", "people", "Whoever added the least", "If players tie for least, all of them. Anyone without a landmark to lose is left out of this"),
      pair("What happens", art("dorm"), "A landmark is *painted*", "It turns back into a dorm: worth 1 point instead of 2, and earning 1 card instead of 2. Lockers in it are gone. You can build it up to a landmark again for the normal price", "painted")),
    h("h4", {}, "Either way"),
    para("All guards go off duty, and the rivals start over at the top of the track."),
    part("Growing programs"),
    para(`Each program has ${LEVELS} levels, and is paid for with its own card. Level 1 costs 1 card, level 2 costs 2, and so on. You need a landmark to grow one.`),
    h("div.prog-rules", {}, Object.entries(PROGRAM).map(([k, p]) => h("div", {}, h("b.to", {}, chip(`program-chip ${k}`, p.icon), p.name, h("span.prog-pays", {}, resChip(PAYS[k]), RESOURCE[PAYS[k]].name)),
      h("ol", {}, p.levels.map((l, i) => h("li", {}, h("span.buzz-cost", {}, i + 1), h("span", {}, l, i === 2 && h("small", {}, rich(p.third, { pieces: true }))))))))),
    h("ul.pairs", {},
      pair("Level 3", "star", "A lasting bonus", "The one written at level 3 above"),
      pair("Level 4", art("flagship"), "A *flagship*", "Only for the first player to get there. One of their landmarks becomes the flagship of that program. It's worth 2 more points and can't be painted"),
      pair("Level 5", "crown", "The flagship for good", "If someone else reaches level 5 before its owner does, the flagship moves to them. After that nobody can take it", "flag")),
    para("A landmark can only be one flagship. So to go past level 3 in another program, you need another landmark."),
    part("Drawing and playing perk cards"),
    para("Each program has its own deck. When the third die shows a program, the red die says who draws a card from it. The higher your level in that program, the more numbers work for you:"),
    h("ul.draws", {}, Array.from({ length: LEVELS }, (_, i) => h("li", {}, h("span.from", {}, `Level ${i + 1}`), h("span.draw-dice", { "aria-label": i + 2 < 6 ? `1 to ${i + 2}` : "Any number" }, [1, 2, 3, 4, 5, 6].map((n) => { const d = die(n, true); d.className += n <= i + 2 ? "" : " no"; return d; }))))),
    h("ul.pairs", {},
      pair("Playing them", chip("perk", "cards"), "On your turn", "As many as you like, after you roll, even right after you draw them"),
      pair("Holding them", "hand", `${PERK_LIMIT} at most`, "Put back any more than that when your turn ends")),
    part("With 5 or more players"),
    para("To keep the wait short, every turn is followed by a small extra turn for someone else, called a *paired turn*. It goes to the player 3 places down the list. Then the next player takes their normal turn. With 5 players:"),
    h("ul.pair-row", { "aria-label": "Player 1, then a paired turn for player 4. Player 2, then player 5. Player 3, then player 1. Player 4, then player 2. Player 5, then player 3." },
      [0, 1, 2, 3, 4].map((i) => h("li", {}, seat(i), h("span.pair-small", {}, seat((i + 3) % 5))))),
    h("p.pair-key", {}, h("span", {}, seat(0), "Normal turn"), h("span", {}, h("span.pair-small", {}, seat(3)), "Paired turn")),
    h("ul.pairs", {},
      pair("In a paired turn you can", "check", "Do almost everything", "Build, trade with the bank, use guards, grow programs and play perk cards"),
      pair("But you can't", "x", "Roll or trade with players", ""),
      pair("Reaching the points target", "trophy", "Still wins", "If you get there during your paired turn, you win right away, just like on a normal turn")),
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
  body.addEventListener("click", (e) => { const demo = e.target.closest("[data-demo]"), to = e.target.closest("[data-go]")?.dataset.go; if (demo) toggleDemo(demo); if (to) { tabs.set(to); go(to); } });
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
