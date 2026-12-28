// Board shapes and the graph of corners (nodes) and sides (edges).
// Everything is in hex units: one unit is the distance from a hex's centre to its corner.

export const RT3 = Math.sqrt(3);

// rows: hexes per row, top to bottom. ports: how many bus stops sit on the rim.
// cx, cy, s: where the board sits on the real campus, in web mercator metres (s = one hex unit).
export const SIZES = {
  S: { rows: [3, 4, 5, 4, 3], ports: 9, seats: 4 },
  M: { rows: [3, 4, 5, 6, 5, 4, 3], ports: 11, seats: 6 },
  L: { rows: [5, 6, 7, 8, 7, 6, 5], ports: 13, seats: 8 },
  XL: { rows: [5, 6, 7, 8, 9, 8, 7, 6, 5], ports: 15, seats: 8 },
};

// The board for this many players, or a larger one if the host asks for it.
const ORDER = Object.keys(SIZES);
export const sizeFor = (players, want) => ORDER[Math.max(players <= 4 ? 0 : players <= 6 ? 1 : 2, ORDER.indexOf(want))];
export const hexCount = (size) => SIZES[size].rows.reduce((a, b) => a + b, 0);

const cache = {};

export function geometry(size) {
  if (cache[size]) return cache[size];
  const { rows, ports } = SIZES[size];
  const hexes = [], nodes = [], edges = [];
  const nodeAt = new Map(), edgeAt = new Map();
  const key = (x, y) => `${Math.round(x * 100)},${Math.round(y * 100)}`;

  rows.forEach((n, r) => {
    for (let c = 0; c < n; c++) {
      hexes.push({ x: (c - (n - 1) / 2) * RT3, y: (r - (rows.length - 1) / 2) * 1.5, row: r, nodes: [], edges: [], near: [] });
    }
  });

  hexes.forEach((h, hi) => {
    for (let k = 0; k < 6; k++) {
      const a = (Math.PI / 180) * (60 * k - 90);
      const x = h.x + Math.cos(a), y = h.y + Math.sin(a);
      const id = key(x, y);
      if (!nodeAt.has(id)) {
        nodeAt.set(id, nodes.length);
        nodes.push({ x, y, hexes: [], edges: [], near: [], port: -1 });
      }
      const n = nodeAt.get(id);
      h.nodes.push(n);
      nodes[n].hexes.push(hi);
    }
    for (let k = 0; k < 6; k++) {
      const a = h.nodes[k], b = h.nodes[(k + 1) % 6];
      const id = a < b ? `${a}-${b}` : `${b}-${a}`;
      if (!edgeAt.has(id)) {
        edgeAt.set(id, edges.length);
        edges.push({ a, b, hexes: [], x: (nodes[a].x + nodes[b].x) / 2, y: (nodes[a].y + nodes[b].y) / 2 });
        nodes[a].near.push(b);
        nodes[b].near.push(a);
        nodes[a].edges.push(edges.length - 1);
        nodes[b].edges.push(edges.length - 1);
      }
      const e = edgeAt.get(id);
      h.edges.push(e);
      edges[e].hexes.push(hi);
    }
  });
  for (const e of edges) {
    if (e.hexes.length === 2) {
      hexes[e.hexes[0]].near.push(e.hexes[1]);
      hexes[e.hexes[1]].near.push(e.hexes[0]);
    }
  }

  // Walk the rim clockwise from the top, then space the bus stops evenly along it.
  const rim = edges.map((e, i) => i).filter((i) => edges[i].hexes.length === 1)
    .sort((i, j) => angle(edges[i]) - angle(edges[j]));
  const portEdges = Array.from({ length: ports }, (_, i) => rim[Math.floor((i * rim.length) / ports) + 1]);
  portEdges.forEach((e, i) => {
    nodes[edges[e].a].port = i;
    nodes[edges[e].b].port = i;
  });

  return (cache[size] = { size, hexes, nodes, edges, rim, portEdges });
}

function angle(p) {
  return (Math.atan2(p.x, -p.y) + 2 * Math.PI) % (2 * Math.PI);
}

export const edgeBetween = (geo, a, b) => geo.nodes[a].edges.find((e) => geo.edges[e].a === b || geo.edges[e].b === b);
