// Makes src/static/sectors-coast.js, the shoreline under the plan on
// sectors.html, from OpenStreetMap coastline ways (natural=coastline).
// Not part of the site build. Input: a directory of .osm files fetched from
// the OpenStreetMap API's map call (https://api.openstreetmap.org/api/0.6/map
// ?bbox=...) in tiles covering 70.25W to 70.13W, 43.60N to 43.68N.
// The output is derived from OpenStreetMap data, © OpenStreetMap
// contributors, and is available under the Open Database Licence (ODbL 1.0).
// Usage: node tools/sectors-coast.mjs DIR DATE
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
const [dir, date] = process.argv.slice(2);
const nodes = new Map(), ways = [];
for (const f of readdirSync(dir).filter((f) => f.endsWith(".osm"))) {
  const s = readFileSync(`${dir}/${f}`, "utf8");
  for (const m of s.matchAll(/<node id="(\d+)"[^>]*lat="([-\d.]+)" lon="([-\d.]+)"/g)) nodes.set(m[1], [+m[3], +m[2]]);
  for (const m of s.matchAll(/<way id="(\d+)"[^>]*>([\s\S]*?)<\/way>/g)) {
    if (/k="natural" v="coastline"/.test(m[2]) && !ways.some((w) => w.id === m[1])) ways.push({ id: m[1], nd: [...m[2].matchAll(/<nd ref="(\d+)"/g)].map((x) => x[1]) });
  }
}
// Join ways end to end. A coastline way has land on its left.
let lines = ways.map((w) => [...w.nd]);
for (let again = true; again; ) {
  again = false;
  outer: for (let i = 0; i < lines.length; i++) for (let j = 0; j < lines.length; j++) {
    const a = lines[i], b = lines[j];
    if (i !== j && a[0] !== a.at(-1) && a.at(-1) === b[0]) { lines[i] = a.concat(b.slice(1)); lines.splice(j, 1); again = true; break outer; }
  }
}
// Plan coordinates: nautical miles east and north of Portland Head
// Directional Light (Light List 7570, 43-37-23.185N 70-12-27.576W).
const LAT0 = 43 + 37 / 60 + 23.185 / 3600, LON0 = -(70 + 12 / 60 + 27.576 / 3600);
const K = Math.cos((LAT0 * Math.PI) / 180);
const nm = ([lon, lat]) => [(lon - LON0) * 60 * K, (lat - LAT0) * 60];
// The plan's frame, with a margin; points beyond it are pulled onto it.
const B = { x0: -1.8, x1: 3.0, y0: -1.4, y1: 2.8 };
const clamp = ([x, y]) => [Math.min(B.x1, Math.max(B.x0, x)), Math.min(B.y1, Math.max(B.y0, y))];
function simplify(pts, tol) {
  if (pts.length < 3) return pts;
  const [a, b] = [pts[0], pts.at(-1)];
  let best = 0, at = 0;
  for (let i = 1; i < pts.length - 1; i++) {
    const p = pts[i], dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1e-9;
    const d = L < 1e-6 ? Math.hypot(p[0] - a[0], p[1] - a[1]) : Math.abs(dy * (p[0] - a[0]) - dx * (p[1] - a[1])) / L;
    if (d > best) { best = d; at = i; }
  }
  if (best <= tol) return [a, b];
  return simplify(pts.slice(0, at + 1), tol).slice(0, -1).concat(simplify(pts.slice(at), tol));
}
const inside = ([x, y]) => x > B.x0 && x < B.x1 && y > B.y0 && y < B.y1;
const rings = [];
for (const l of lines) {
  let pts = l.map((id) => nodes.get(id)).filter(Boolean).map(nm);
  if (!pts.some(inside)) continue;
  if (l[0] !== l.at(-1)) {
    // The open mainland shore: close it to the west, which is land.
    pts = pts.concat([[-9, pts.at(-1)[1]], [-9, pts[0][1]], pts[0]]);
  }
  pts = simplify(pts.map(clamp), 0.003).map(clamp);
  const dedup = pts.filter((p, i) => i === 0 || p[0] !== pts[i - 1][0] || p[1] !== pts[i - 1][1]);
  if (dedup.length > 3) rings.push(dedup.map(([x, y]) => [+x.toFixed(3), +y.toFixed(3)]));
}
const body = `// Shoreline for the plan on sectors.html, in nautical miles east and north of
// Portland Head Directional Light. Made by tools/sectors-coast.mjs from
// OpenStreetMap coastline data fetched ${date}.
// © OpenStreetMap contributors. Available under the Open Database Licence
// (ODbL 1.0): https://www.openstreetmap.org/copyright
export const COAST = ${JSON.stringify(rings)};
`;
writeFileSync("src/static/sectors-coast.js", body);
console.log(rings.length, "rings,", rings.reduce((n, r) => n + r.length, 0), "points,", body.length, "bytes");
