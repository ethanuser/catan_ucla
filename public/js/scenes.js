// The short scenes in the rule book. Each one is a real game on the real rules: moves go through apply(), so a scene can
// never show something the game wouldn't do. {0} and {1} in a caption are the players' names.
import { create, apply, geoOf, RES } from "../game/engine.js";
import { edgeBetween } from "../game/board.js";
import { STEPS } from "../game/rivalry.js";

const copy = (x) => structuredClone(x);

// Everything a scene can do. Corners are named by a hex and a direction: 0 is its top, then clockwise.
class Scene {
  constructor(rivalry) {
    this.g = create({ players: [{ name: "Red", color: 0 }, { name: "Blue", color: 1 }], seed: 7, opts: { rivalry, points: 18, clap: false } });
    Object.assign(this.g, { phase: "main", turn: 0, turns: 5, setup: null });
    this.geo = geoOf(this.g);
    this.frames = [];
  }
  at(hex, k) { return this.geo.hexes[hex].nodes[k]; }
  put(s, node, l = 1, more = {}) { this.g.buildings[node] = { s, l, ...more }; }
  path(s, ...nodes) { nodes.slice(1).forEach((n, i) => { this.g.walks[edgeBetween(this.geo, nodes[i], n)] = s; }); }
  post(s, node, rank = 1, on = true) { this.g.guards[node] = { s, rank, on, since: -1, up: -1 }; }
  give(s, cards) { for (const r in cards) { this.g.players[s].hand[r] += cards[r]; this.g.bank[r] -= cards[r]; } }
  act(type, more = {}) { apply(this.g, this.g.turn, { type, ...more }); }
  turn(s) { Object.assign(this.g, { turn: s, phase: "main" }); this.g.turns++; }
  // A roll with these two dice. event: what the third die shows.
  roll(dice, event) {
    this.g.phase = "roll";
    for (let k = 0; k < 400; k++) {
      const t = copy(this.g);
      Object.assign(t, { rng: k * 7919, fixed: dice });
      apply(t, t.turn, { type: "roll" });
      if (event && t.event !== event) continue;
      t.fixed = null;
      this.g = t;
      return this.dice = { d: dice, event };
    }
    throw new Error("that roll never came up");
  }
  // One picture with its caption. more.step: where the rivals stand, when that isn't where the rules left them.
  show(say, more = {}) { this.frames.push({ g: copy(this.g), say, dice: this.dice, ...more }); this.dice = null; }
}

// Two landmarks, a walk each, with room for guards between them.
function campus(x) {
  const red = x.at(8, 3), blue = x.at(10, 3), a = x.at(13, 0), b = x.at(14, 0);
  x.put(0, red, 2); x.put(1, blue, 2);
  x.path(0, red, a); x.path(1, blue, b);
  return { red, blue, a, b };
}

export const SCENES = {
  pay: { title: "Getting paid and building", make(x) {
    const home = x.at(8, 3), mid = x.at(13, 0), next = x.at(13, 1), blue = x.at(10, 3);
    x.put(0, home); x.path(0, home, mid); x.put(1, blue); x.path(1, blue, x.at(15, 0));
    x.show("Each corner touches up to three hexes. {0}'s dorm touches the 6, and {1}'s doesn't.");
    x.roll([2, 4]); x.show("A 6 is rolled, so {0} gets 1 Research. {1} gets nothing.", { flash: 6 });
    x.g.phase = "main"; x.give(0, { coffee: 2, spirit: 2, swipes: 1, books: 3, research: 2 });
    x.act("walk", { edge: edgeBetween(x.geo, mid, next) }); x.show("{0} pays for a walk, to reach a new corner.");
    x.act("dorm", { node: next }); x.show("And for a dorm there. One empty corner has to stay between any two buildings.");
    x.act("landmark", { node: home }); x.show("Later, {0} pays to turn the first dorm into a landmark.");
    x.roll([5, 1]); x.show("On the next 6 the landmark gets 2 Research and the dorm gets 1.", { flash: 6 });
  } },
  seven: { title: "Rolling a 7", make(x) {
    const red = x.at(8, 3), blue = x.at(10, 3);
    x.put(0, red); x.path(0, red, x.at(13, 0)); x.put(1, blue); x.path(1, blue, x.at(14, 0)); x.give(1, { research: 2 });
    x.roll([3, 4]); x.show("{0} rolls a 7. Nothing pays, and {0} has to move the Trojan.");
    x.act("robber", { hex: 14 }); x.show("He goes to a hex with {1}'s dorm on it, and {0} takes a random card from {1}.");
    x.turn(1); x.roll([2, 3]); x.show("Now a 5 is rolled. That hex pays nothing, because he is standing on it.");
  } },
  goods: { title: "What a landmark earns now", make(x) {
    const red = x.at(8, 3), blue = x.at(8, 1);
    x.put(0, red, 2); x.path(0, red, x.at(13, 0)); x.put(1, blue); x.path(1, blue, x.at(9, 0));
    x.show("{0}'s landmark and {1}'s dorm are both on this Spirit hex.");
    x.roll([4, 6], "arts"); x.show("Its number is rolled. {1}'s dorm gets 1 Spirit, and {0}'s landmark gets 1 Spirit and 1 Pennant.", { flash: 10 });
  } },
  guard: { title: "How a guard works", make(x) {
    const { red, blue, a, b } = campus(x), mid = x.at(13, 1);
    x.path(0, a, mid, b); x.path(1, blue, x.at(15, 0)); x.post(1, b);
    x.give(0, { swipes: 2, research: 2, books: 1 });
    x.act("guard", { node: a }); x.show("{0} pays for a guard. It starts off duty, with a dark shield.");
    x.act("duty", { node: a }); x.show("{0} pays 1 Books to put it on duty. The shield turns white, and now it counts as 1.");
    x.act("promote", { node: a }); x.show("{0} pays to promote it. One star makes it a senior guard, who counts as 2.");
    x.turn(0); x.act("send", { node: a, to: b }); x.show("On a later turn it walks along {0}'s walks. {1}'s guard has a lower rank, so it has to make way.");
    x.show("Moving used it up: it's off duty again until {0} pays 1 Books again.");
  } },
  chase: { title: "Chasing the Trojan away", make(x) {
    const { a } = campus(x);
    x.post(0, a); x.g.robber = 13; x.g.rivalry.raids = 1; x.give(1, { coffee: 2 });
    x.show("The Trojan is on this hex, so {0}'s landmark gets nothing from it. {0}'s guard stands beside him, on duty.");
    x.act("chase", { node: a }); x.act("robber", { hex: 14 }); x.show("{0} uses the guard to move him to one of {1}'s hexes, and takes a random card from {1}.");
    x.show("The guard is off duty now, and {0}'s hex pays again.");
  } },
  safe: { title: "Enough guards", make(x) {
    const { a, b } = campus(x);
    x.post(0, a); x.post(1, b, 2); x.g.rivalry.step = STEPS - 1;
    x.show("Two landmarks on the map, so 2 rivals are coming. They are one step away.");
    const before = copy(x.g); x.roll([1, 3], "rivals");
    x.show("The third die shows the Trojan, and they arrive. {0}'s guard counts as 1 and {1}'s senior guard as 2. That's 3 against 2: the Bear is safe.", { g: before, step: STEPS });
    x.show("{1} added the most and gets a pin worth 1 point. Then all guards go off duty, and the rivals start over.");
  } },
  painted: { title: "Too few guards", make(x) {
    const { red, b } = campus(x);
    x.g.buildings[red].locker = true; x.post(1, b); x.g.rivalry.step = STEPS - 1;
    x.show("Two landmarks on the map, so 2 rivals are coming. Only {1} has a guard on duty.");
    const before = copy(x.g); x.roll([1, 3], "rivals");
    x.show("They arrive. That's 1 against 2, so the guards lose.", { g: before, step: STEPS });
    x.show("{0} added the fewest guards, none at all. {0}'s landmark is painted: it turns back into a dorm, and the lockers in it are gone.");
    x.turn(0); x.roll([2, 4], "arts"); x.show("It's worth 1 point again instead of 2, and it gets 1 card when its hex pays.", { flash: 6 });
    x.g.phase = "main"; x.give(0, { research: 2, books: 2 });
    x.act("landmark", { node: red }); x.show("{0} can pay the normal price to turn it into a landmark again. Lockers have to be bought again too.");
  } },
  flag: { title: "Winning a flagship", make(x) {
    campus(x);
    x.g.players[0].programs.athletics = 3; x.g.players[1].programs.athletics = 3; x.give(0, { pennants: 4 }); x.give(1, { pennants: 9 });
    const more = { program: "athletics" };
    x.show("Both players have grown Athletics to level 3.", more);
    x.act("program", { name: "athletics" }); x.show("{0} reaches level 4 first, so {0}'s landmark becomes the flagship: 2 more points, and it can't be painted.", more);
    x.turn(1); x.act("program", { name: "athletics" }); x.show("{1} reaches level 4 too, but the flag stays where it is.", more);
    x.turn(1); x.act("program", { name: "athletics" }); x.show("{1} reaches level 5 before {0} does, so the flag moves to {1}, for good.", more);
  } },
};

// Every picture of a scene, in order.
export function play(id) {
  const x = new Scene(!["pay", "seven"].includes(id));
  for (const p of x.g.players) for (const r of RES) p.hand[r] = 0;
  SCENES[id].make(x);
  return x.frames;
}
