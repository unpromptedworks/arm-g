// The sectors page: two sectored lights at the mouth of Portland Harbor,
// Maine, drawn from above at their listed positions, with each sector as a
// wedge. The reader moves a boat (drag, tap, arrow keys or the presets) and
// the page reads the bearing from the boat to each light, the colour that
// bearing falls in, and sets the two players below the plan to that colour.
//
// Positions and sector bearings: US Coast Guard Light List, Volume I,
// entries 7570 and 7610 (public domain). The list gives each bearing from
// the boat toward the light, in degrees true; a wedge is drawn on the other
// side of the light, at the bearing plus 180.
import { COAST } from "./sectors-coast.js";

const NS = "http://www.w3.org/2000/svg";
const dms = (d, m, s) => d + m / 60 + s / 3600;
const LAT0 = dms(43, 37, 23.185), LON0 = -dms(70, 12, 27.576);
const K = Math.cos((LAT0 * Math.PI) / 180);
// x: nautical miles east of Portland Head's directional light; y: north.
const at = (lat, lon) => [(lon - LON0) * 60 * K, (lat - LAT0) * 60];

export const LIGHTS = [
  {
    id: "ph", name: "Portland Head Directional Light", short: "Portland Head", player: "#ph-player",
    pos: at(dms(43, 37, 23.185), -dms(70, 12, 27.576)),
    // [from, to, colour] as the list prints them; anything else is dark.
    sectors: [[271.3, 274.3, "R"], [274.3, 275.8, "W"], [275.8, 279.3, "G"]], dark: true,
  },
  {
    id: "sp", name: "Spring Point Ledge Light", short: "Spring Point Ledge", player: "#sp-player",
    pos: at(dms(43, 39, 7.647), -dms(70, 13, 26.068)),
    // "White from 331° to 337° covers fairway entrance white from 074° to
    // 288°; red in intervening sectors."
    sectors: [[331, 337, "W"], [337, 74, "R"], [74, 288, "W"], [288, 331, "R"]], dark: false,
  },
];
const OTHERS = [{ name: "Ram Island Ledge", pos: at(dms(43, 37, 53.325), -dms(70, 11, 14.573)) }];

const COL = { W: "#fff6dc", R: "#ff4b3e", G: "#34e39a" };
const NAME = { W: "white", R: "red", G: "green" };
const norm = (a) => ((a % 360) + 360) % 360;
const inArc = (b, from, to) => (from <= to ? b >= from && b < to : b >= from || b < to);

const inRing = ([x, y], r) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const [xi, yi] = r[i], [xj, yj] = r[j]; if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c; } return c; };
const onLand = (p) => COAST.reduce((n, r) => n + inRing(p, r), 0) % 2 === 1;

export function bearingTo(boat, light) {
  const dx = light.pos[0] - boat[0], dy = light.pos[1] - boat[1];
  return { brg: norm((Math.atan2(dx, dy) * 180) / Math.PI), dist: Math.hypot(dx, dy) };
}
export function colourAt(boat, light) {
  const { brg, dist } = bearingTo(boat, light);
  const s = light.sectors.find(([a, b]) => inArc(brg, a, b));
  return { brg, dist, col: s ? s[2] : null, sector: s };
}

// The plan's frame, in nautical miles.
const X0 = -1.5, X1 = 2.7, Y0 = -1.1, Y1 = 2.5, S = 160;
const px = ([x, y]) => [(x - X0) * S, (Y1 - y) * S];
const W = (X1 - X0) * S, H = (Y1 - Y0) * S;

function el(name, attrs, parent) {
  const e = document.createElementNS(NS, name);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, String(v));
  if (parent) parent.appendChild(e);
  return e;
}

// A wedge of the water where the light shows one colour: the boat stands at
// bearing+180 from the light, for bearings from a to b, clockwise.
function wedge(light, a, b, r = 8) {
  const [cx, cy] = px(light.pos);
  const from = norm(a + 180), span = norm(b - a) || 360;
  const pt = (deg) => { const t = (deg * Math.PI) / 180; return `${(cx + Math.sin(t) * r * S).toFixed(1)} ${(cy - Math.cos(t) * r * S).toFixed(1)}`; };
  // split long arcs so each piece is under 180 degrees
  let d = `M${cx.toFixed(1)} ${cy.toFixed(1)} L${pt(from)}`;
  let done = 0;
  while (done < span) { const step = Math.min(90, span - done); done += step; d += ` A${r * S} ${r * S} 0 0 1 ${pt(from + done)}`; }
  return d + " Z";
}

function build(root) {
  const svg = el("svg", { viewBox: `0 0 ${W} ${H}`, role: "img", "aria-label": "Plan of the mouth of Portland Harbor: the sectors of Spring Point Ledge Light and Portland Head's directional light, with a boat you can move." });
  el("rect", { x: 0, y: 0, width: W, height: H, class: "sp-sea" }, svg);
  const clip = el("clipPath", { id: "sp-clip" }, el("defs", {}, svg));
  el("rect", { x: 0, y: 0, width: W, height: H }, clip);
  const g = el("g", { "clip-path": "url(#sp-clip)" }, svg);
  // Spring Point first (wide, faint), then the directional light's narrow fan on top.
  for (const L of [LIGHTS[1], LIGHTS[0]]) {
    for (const [a, b, c] of L.sectors) {
      el("path", { d: wedge(L, a, b), fill: COL[c], class: `sp-wedge sp-${L.id} sp-${c}` }, g);
    }
    // edges, labelled with the listed bearing
    const edges = [...new Set(L.sectors.flatMap(([a, b]) => [a, b]))];
    for (const e of edges) {
      const [cx, cy] = px(L.pos), t = (norm(e + 180) * Math.PI) / 180;
      el("line", { x1: cx, y1: cy, x2: cx + Math.sin(t) * 8 * S, y2: cy - Math.cos(t) * 8 * S, class: "sp-edge" }, g);
    }
  }
  // land, from OpenStreetMap's coastline, drawn over the wedges: a sector
  // means nothing over land
  const land = el("g", { class: "sp-land" }, svg);
  for (const ring of COAST) el("path", { d: "M" + ring.map((p) => px(p).map((v) => v.toFixed(1)).join(" ")).join("L") + "Z" }, land);
  el("text", { x: px([-0.75, 0.3])[0], y: px([-0.75, 0.3])[1], "text-anchor": "middle", class: "sp-place" }, svg).textContent = "Cape Elizabeth";
  el("text", { x: px([-0.95, 2.3])[0], y: px([-0.95, 2.3])[1], "text-anchor": "middle", class: "sp-place" }, svg).textContent = "Portland";
  // Bearing labels where they fall inside the frame.
  const lab = (L, e, r, anchor = "middle", dy = 0) => {
    const [cx, cy] = px(L.pos), t = (norm(e + 180) * Math.PI) / 180;
    const tx = el("text", { x: cx + Math.sin(t) * r * S, y: cy - Math.cos(t) * r * S + dy, "text-anchor": anchor, class: "sp-brg" }, svg);
    tx.textContent = `${e.toString().padStart(3, "0")}°`;
  };
  lab(LIGHTS[1], 331, 1.15, "start", 4); lab(LIGHTS[1], 337, 1.15, "end", 4); lab(LIGHTS[1], 74, 1.0, "end", -4); lab(LIGHTS[1], 288, 1.05, "start", 14);
  lab(LIGHTS[0], 271.3, 2.1, "middle", -14); lab(LIGHTS[0], 279.3, 2.1, "middle", 30);
  // north arrow and scale
  const na = el("g", { class: "sp-north", transform: `translate(${W - 34} 40)` }, svg);
  el("path", { d: "M0 -22 L7 0 L0 -5 L-7 0 Z" }, na);
  el("text", { x: 0, y: 16, "text-anchor": "middle" }, na).textContent = "N";
  const sc = el("g", { class: "sp-scale", transform: `translate(24 ${H - 26})` }, svg);
  el("line", { x1: 0, y1: 0, x2: S * 0.5, y2: 0 }, sc);
  el("line", { x1: 0, y1: -5, x2: 0, y2: 5 }, sc); el("line", { x1: S * 0.5, y1: -5, x2: S * 0.5, y2: 5 }, sc);
  el("text", { x: 0, y: -9, "text-anchor": "start" }, sc).textContent = "½ nautical mile";
  // lights
  for (const L of [...LIGHTS, ...OTHERS]) {
    const [x, y] = px(L.pos);
    const lg = el("g", { class: L.sectors ? "sp-light" : "sp-other" }, svg);
    el("circle", { cx: x, cy: y, r: L.sectors ? 6 : 4 }, lg);
    const t = el("text", { x: L.id === "ph" ? x - 12 : x + 12, y: y + (L.id === "ph" ? 26 : L.id === "sp" ? -12 : 6), "text-anchor": L.id === "ph" ? "end" : "start" }, lg);
    t.textContent = L.short || L.name;
  }
  // the boat
  const boatG = el("g", { class: "sp-boat", tabindex: 0, role: "slider", "aria-label": "Boat: arrow keys move it" }, svg);
  const lines = LIGHTS.map(() => el("line", { class: "sp-sight" }, svg));
  svg.appendChild(boatG);
  el("circle", { r: 18, class: "sp-boat-hit" }, boatG);
  el("path", { d: "M0 -9 L6 7 L0 4 L-6 7 Z" }, boatG);
  root.prepend(svg);
  return { svg, boatG, lines };
}

if (typeof document !== "undefined") {
  const root = document.querySelector("#sector-plan");
  if (root) {
    const { svg, boatG, lines } = build(root);
    const out = root.querySelector(".sp-read");
    let boat = [1.195, -0.106];
    const setPlayer = (L, col) => {
      const p = document.querySelector(L.player);
      if (!p) return;
      p.classList.toggle("sp-dark", !col);
      const btn = col && [...p.querySelectorAll(".sectors button")].find((b) => b.textContent === NAME[col]);
      if (btn && btn.getAttribute("aria-pressed") !== "true") btn.click();
    };
    const update = () => {
      const [x, y] = px(boat);
      boatG.setAttribute("transform", `translate(${x.toFixed(1)} ${y.toFixed(1)})`);
      const parts = LIGHTS.map((L, i) => {
        const r = colourAt(boat, L);
        const [lx, ly] = px(L.pos);
        lines[i].setAttribute("x1", x); lines[i].setAttribute("y1", y); lines[i].setAttribute("x2", lx); lines[i].setAttribute("y2", ly);
        lines[i].setAttribute("stroke", r.col ? COL[r.col] : "#4b5a6c");
        setPlayer(L, r.col);
        const b = r.brg.toFixed(1).padStart(5, "0");
        return `<p><span class="sp-chip" style="--c:${r.col ? COL[r.col] : "transparent"}"></span><b>${L.short}</b> bears ${b}° from you, ${r.dist.toFixed(2)} miles: ${r.col ? `<b>${NAME[r.col]}</b>, in the list's ${NAME[r.col]} sector ${r.sector[0].toString().padStart(3, "0")}° to ${r.sector[1].toString().padStart(3, "0")}°` : "<b>nothing</b>. It shines only from 271.3° to 279.3°, and you are outside that arc"}.</p>`;
      });
      out.innerHTML = (onLand(boat) ? `<p class="sp-land-note">The boat is on land here, by the plan's shoreline. The colours below are what you would see from this spot.</p>` : "") + parts.join("");
    };
    const fromEvent = (ev) => {
      const r = svg.getBoundingClientRect();
      const sx = ((ev.clientX - r.left) / r.width) * W, sy = ((ev.clientY - r.top) / r.height) * H;
      boat = [sx / S + X0, Y1 - sy / S];
      update();
    };
    let drag = false;
    svg.addEventListener("pointerdown", (ev) => { ev.preventDefault(); drag = true; svg.setPointerCapture(ev.pointerId); fromEvent(ev); });
    svg.addEventListener("pointermove", (ev) => { if (drag) fromEvent(ev); });
    svg.addEventListener("pointerup", () => { drag = false; });
    svg.addEventListener("pointercancel", () => { drag = false; });
    boatG.addEventListener("keydown", (ev) => {
      const st = ev.shiftKey ? 0.1 : 0.01;
      const d = { ArrowLeft: [-st, 0], ArrowRight: [st, 0], ArrowUp: [0, st], ArrowDown: [0, -st] }[ev.key];
      if (!d) return;
      ev.preventDefault();
      boat = [Math.min(X1, Math.max(X0, boat[0] + d[0])), Math.min(Y1, Math.max(Y0, boat[1] + d[1]))];
      update();
    });
    root.querySelectorAll("[data-boat]").forEach((b) => b.addEventListener("click", () => { boat = b.dataset.boat.split(",").map(Number); update(); }));
    update();
  }
}
