import test from "node:test";
import assert from "node:assert/strict";
import { PLACES, CAMPUS, MAPS, AERIAL, toPixels } from "../public/game/places.js";
import { geometry } from "../public/game/board.js";

const WANT = {
  S: { coffee: 3, spirit: 4, swipes: 4, books: 4, research: 3, construction: 1 },
  M: { coffee: 5, spirit: 6, swipes: 6, books: 6, research: 5, construction: 2 },
  L: { coffee: 8, spirit: 9, swipes: 9, books: 9, research: 7, construction: 2 },
  XL: { coffee: 11, spirit: 13, swipes: 12, books: 13, research: 10, construction: 2 },
};

test("campus boards: right number of each resource, no place twice, each near its real spot", () => {
  for (const z in CAMPUS) {
    const geo = geometry(z), ids = CAMPUS[z], n = {}, [cx, cy] = toPixels(MAPS[z].at);
    assert.equal(ids.length, geo.hexes.length);
    assert.equal(new Set(ids).size, ids.length);
    ids.forEach((id, i) => {
      assert.ok(PLACES[id], `${id} exists`);
      n[PLACES[id].res] = (n[PLACES[id].res] || 0) + 1;
      const [x, y] = toPixels(PLACES[id].at), h = geo.hexes[i];
      const off = Math.hypot(x - cx - h.x * MAPS[z].unit, y - cy - h.y * MAPS[z].unit) / MAPS[z].unit;
      assert.ok(off < (z === "XL" ? 2.7 : 1.45), // the biggest board has to spread the crowded middle of campus
         `${z} ${id} is ${off.toFixed(2)} hexes from where it belongs`);
      if (off > 1 && z !== "XL") console.log(`  ${z} ${id} ${off.toFixed(2)}`);
    });
    assert.deepEqual(n, WANT[z]);
  }
});

test("every place has a photo area inside the sharp aerial, and enough places to shuffle", () => {
  const { x, y, w, h } = AERIAL.core, by = {};
  for (const [id, p] of Object.entries(PLACES)) {
    by[p.res] = (by[p.res] || 0) + 1;
    const [px, py] = toPixels(p.at);
    assert.ok(px - 180 > x && px + 180 < x + w && py - 180 > y && py + 180 < y + h, `${id} is off the photo`);
    assert.ok(p.note.length < 75 && !/[·•—]/.test(p.name + p.note), id);
  }
  for (const r in WANT.XL) assert.ok(by[r] >= WANT.XL[r], `${r}: ${by[r]}`);
});
