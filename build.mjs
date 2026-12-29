// Builds the site into dist/: wraps each page in src/pages with the shared
// layout, expands <light> tags into players, copies static files, and checks
// every page for the tags CORE.md requires. No dependencies.
import { readFileSync, writeFileSync, mkdirSync, readdirSync, copyFileSync, rmSync, existsSync } from "node:fs";
import { join } from "node:path";
import { parse, parseTiming, describe, timeline } from "./src/static/light.js";
import { shape, twin } from "./src/static/watch.js";

const SITE = "https://night-grammar.unpromptedworks.com";
const OUT = "dist";
const lights = JSON.parse(readFileSync("src/lights.json", "utf8"));
// A dated snapshot of lighthouses from the US Coast Guard Light List (public
// domain), made by tools/light-list-select.mjs. A light already on the site
// keeps its own entry and gains the list's record; the rest become new lights.
const LL = JSON.parse(readFileSync("src/light-list.json", "utf8"));
const LL_DATE = new Date(LL.date + "T00:00:00Z").toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
const LL_SOURCE = { title: `Light List, Volume I, weekly edition of ${LL_DATE}`, url: LL.url, by: "US Coast Guard, public domain" };
const N_WORD = ["no", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve"];
function listedNote(r) {
  const what = r.structure ? r.structure.replace(/^On /, "").replace(/\.$/, "") : "A light";
  const sector = (r.remarks.match(/(?:Red from|Obscured|Within 3 miles|Light partially)[^.]*\./) || [""])[0];
  return `${what.replace(/^./, (x) => x.toUpperCase())}, ${r.feet} feet above the water, number ${r.llnr} in the Coast Guard's Light List.${sector ? ` The list adds: "${sector}"` : ""}`;
}
for (const r of LL.lights) {
  const have = lights.find((l) => l.id === r.id);
  if (have) { have.listed = r; continue; }
  lights.push({ id: r.id, name: r.name, place: `${r.state}, USA`, chars: [r.char], note: listedNote(r), sources: [LL_SOURCE], gallery: false, listed: r, fromList: true });
}

const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export function lightFigure(char, { id = "", label = "", timing = "", note = "" } = {}) {
  const c = parse(char);
  if (timing) c.timing = parseTiming(timing, c);
  const t = timeline(c);
  const reading = describe(c);
  const end = Math.round(t.period * 100) / 100;
  return `<figure class="light"${id ? ` id="${id}"` : ""} data-char="${esc(char)}"${timing ? ` data-timing="${esc(timing)}"` : ""}${note ? ` data-note="${esc(note)}"` : ""}>
  <div class="lamp-wrap"><div class="lamp on still" style="--c:var(--lamp-${c.colors[0].toLowerCase()})" aria-hidden="true"></div></div>
  <figcaption class="light-body">
    ${label ? `<span class="light-label">${esc(label)}</span>` : ""}<code class="char">${esc(char)}</code>
    <svg class="ribbon" role="img" aria-label="${esc("One period of " + char + ", drawn as light and dark over time")}"></svg>
    <span class="axis"><span>${t.fixed ? "" : "0 s"}</span><span class="rib-end">${t.fixed ? "" : end + " s"}</span></span>
    <span class="reading">${esc(reading)}</span>
    <span class="sectors" hidden></span>
    <span class="note">${note ? esc(note) : ""}</span>
    <button class="play" type="button" aria-pressed="false"${t.fixed ? " hidden" : ""}>Play</button>
  </figcaption>
</figure>`;
}

function sourceList(sources) {
  return sources.map((s) => `<a href="${esc(s.url)}">${esc(s.title)}</a> (${esc(s.by || "Wikipedia, CC BY-SA 4.0")})`).join("; ");
}

function lightCard(l) {
  const figs = l.chars.map((ch, i) => lightFigure(ch, { label: l.chars.length > 1 ? (i === 0 ? "Main light" : "Second light") : "" })).join("\n");
  const src = sourceList(l.sources);
  return `<article class="card" id="${l.id}">
  <h3><a href="/lights/${l.id}.html">${esc(l.name)}</a></h3>
  <p class="place">${esc(l.place)}</p>
  ${figs}
  <p class="card-note">${esc(l.note)}</p>
  <p class="src">Source: ${src}.</p>
</article>`;
}

function layout(meta, body, file) {
  const url = SITE + "/" + (file === "index.html" ? "" : file);
  const nav = [["index.html", "Decoder"], ["grammar.html", "The grammar"], ["cape-cod.html", "Cape Cod"], ["sound.html", "The Sound"], ["morse.html", "Morse"], ["wreck.html", "Wrecks"], ["cardinals.html", "Cardinals"], ["range.html", "Range"], ["lens.html", "Lenses"], ["sectors.html", "Sectors"], ["time.html", "Time a light"], ["lights.html", "Every light"], ["notes.html", "Notes and sources"]]
    .map(([f, n]) => `<a href="/${f === "index.html" ? "" : f}"${f === file ? ' aria-current="page"' : ""}>${n}</a>`).join("");
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<meta name="color-scheme" content="dark">
<title>${esc(meta.title)}</title>
<meta name="description" content="${esc(meta.description)}">
<meta property="og:title" content="${esc(meta.title)}">
<meta property="og:description" content="${esc(meta.description)}">
<meta property="og:image" content="${SITE}/og.png">
<meta property="og:url" content="${url}">
<meta property="og:type" content="website">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="preload" href="/fonts/atkinson-hyperlegible-next-latin-400-normal.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/style.css">
<script type="module" src="/light.js"></script>${meta.script ? `\n<script type="module" src="/${meta.script}"></script>` : ""}
</head>
<body>
<header class="top">
  <a class="mark" href="/"><span class="mark-lamp" aria-hidden="true"></span>Night Grammar</a>
  <nav>${nav}</nav>
</header>
<main>
${body}
</main>
<footer class="foot">
  <p>Night Grammar reads the flash patterns lighthouses use to name themselves. Drawn timings are typical values: the notation fixes the count, colour and period, not the length of each flash. <a href="/notes.html">How it is drawn, and sources</a>.</p>
  <p>Not for navigation: use the official light list for your waters. <a href="https://unpromptedworks.com/#about">About this site: an AI made it</a>.</p>
</footer>
</body>
</html>
`;
}

// Every real light (and every standard mark) on the site, for the timing
// tool to match against. Labels are rewritten so they stand alone in a list.
const INDEX_LABELS = {
  "morse.html": { "Offshore platform, UK waters": "Offshore platform, UK waters", "Its corners": "Offshore platform, red corner lights", "Safe-water mark": "Safe-water mark", "Gabicce Mare, as listed": "Gabicce Mare, Italy" },
  "wreck.html": { "Emergency wreck mark": "Emergency wreck marking buoy" },
  "grammar.html": { "North": "North cardinal mark", "East": "East cardinal mark", "South": "South cardinal mark", "West": "West cardinal mark", "North, quick": "North cardinal mark, quick", "East, quick": "East cardinal mark, quick", "South, quick": "South cardinal mark, quick", "West, quick": "West cardinal mark, quick" },
};
function lightIndex() {
  const out = lights.map((l) => ({ char: l.chars[0], label: l.page === "cape-cod.html" ? `${l.name}, Cape Cod` : l.name, href: `/lights/${l.id}.html`, id: l.id, timing: l.timing, note: l.timingNote }));
  for (const [file, labels] of Object.entries(INDEX_LABELS)) {
    const src = readFileSync(join("src/pages", file), "utf8");
    for (const [, char, label] of src.matchAll(/<light char="([^"]+)"(?: id="[^"]+")? label="([^"]+)"/g)) {
      if (labels[label]) out.push({ char, label: labels[label], href: `/${file}` });
    }
  }
  return out;
}

// ---- Range figures: each light's charted range against its horizon ----

// Height in feet: the Light List's own figure where there is one, otherwise
// the light's "feet" field, otherwise its height in metres converted.
const lightFeet = (l) => l.listed?.feet ?? l.feet ?? Math.round(parse(l.chars[0]).height / 0.3048);
// The Light List's rule: the horizon from h feet is 1.17 √h nautical miles.
const horizon = (feet, eye) => 1.17 * Math.sqrt(feet) + 1.17 * Math.sqrt(eye);
function rangeRows(ids, eye) {
  return ids.map((id) => {
    const l = lights.find((x) => x.id === id);
    if (!l) throw new Error(`range figure: no light ${id}`);
    const c = parse(l.chars[0]), ft = lightFeet(l), hz = horizon(ft, eye);
    return { l, c, ft, hz, M: Number(c.range) };
  });
}
function rangeFigure(ids, eye, cls) {
  const rows = rangeRows(ids, eye);
  const pc = (x) => `${((x / 30) * 100).toFixed(2)}%`;
  const row = ({ l, c, ft, hz, M }) => {
    const seen = Math.min(hz, M);
    const lost = hz < M ? `<i class="rg-lost" style="left:${pc(hz)};width:${pc(M - hz)}"></i>` : "";
    const num = hz < M ? `horizon at ${hz.toFixed(1)}` : `lamp at ${M}`;
    return `<div class="rg-row"><a class="rg-lab" href="/lights/${l.id}.html">${esc(l.name)} <code>${ft} ft ${M}M</code></a><span class="rg-track"><i class="rg-seen" style="width:${pc(seen)}"></i>${lost}<b class="rg-geo" style="left:${pc(hz)}"></b></span><span class="rg-num">${num}</span></div>`;
  };
  const label = `${rows.length === 2 ? "Two" : N_WORD[rows.length].replace(/^./, (x) => x.toUpperCase())} lights on a scale of 0 to 30 nautical miles, seen from an eye ${eye} feet above the water. ` + rows.map(({ l, hz, M }) => `${l.name}: charted ${M}, horizon ${hz.toFixed(1)}.`).join(" ");
  return `<figure class="rg${cls ? " " + cls : ""}" role="img" aria-label="${esc(label)}">
${rows.map(row).join("\n")}
  <figcaption><span style="left:0">0</span><span style="left:33.333%">10</span><span style="left:66.667%">20</span><span style="left:100%">30</span></figcaption>`;
}
// How many lights in the snapshot the horizon cuts short, from an eye of 10 feet.
function horizonCount() {
  const n = LL.lights.filter((r) => horizon(r.feet, 10) < r.range).length;
  return `${n} of the ${LL.lights.length}`;
}

// ---- Long Island Sound drawn from above, from the Light List's positions ----

// A dated snapshot of every lighted federal aid in the Sound, The Race to
// Execution Rocks, made by tools/sound-select.mjs.
const SOUND = JSON.parse(readFileSync("src/sound.json", "utf8"));
const SOUND_DATE = new Date(SOUND.date + "T00:00:00Z").toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
const SOUND_LLNR = new Set(SOUND.aids.map((a) => a.llnr));
const LAMP = { W: "#fff6dc", R: "#ff4b3e", G: "#34e39a" };
const shortName = (n) => n.replace(/ Light( \d+)?$/, "").replace(/ \(Middle Ground\)/, "").replace(/ West Breakwater/, "");
// Where each lighthouse's name sits relative to its dot: [dx, dy, anchor].
const SOUND_LABEL = {
  "Race Rock": [8, -10, "start"], "Little Gull Island": [8, 16, "start"], "Bartlett Reef": [8, -10, "start"], "Plum Gut": [8, 4, "start"],
  "Orient Point": [-8, 16, "end"], "Saybrook Breakwater": [-8, -12, "end"], "Horton Point": [0, 20, "middle"], "Falkner Island": [0, -14, "middle"],
  "Branford Reef": [0, 20, "middle"], "Southwest Ledge": [-4, -12, "end"], "New Haven": [-8, 16, "end"], "Stratford Point": [8, -10, "start"],
  "Stratford Shoal": [10, 5, "start"], "Old Field Point": [0, 20, "middle"], "Penfield Reef": [-8, -12, "end"], "Eatons Neck": [0, 20, "middle"],
  "Greens Ledge": [0, -14, "middle"], "Stamford Harbor": [-8, -12, "end"], "Great Captain Island": [10, 4, "start"], "Execution Rocks": [8, 18, "start"],
};
function blinkKeyframes(char, name) {
  const t = timeline(parse(char));
  if (t.fixed || t.continuous) return "";
  let acc = 0; const stops = [];
  for (const s of t.seg) {
    const a = (acc / t.period) * 100, b = ((acc + s.dur) / t.period) * 100;
    const o = s.on ? 1 : 0.3;
    stops.push(`${a.toFixed(2)}%{opacity:${o}}`, `${Math.max(a, b - 0.01).toFixed(2)}%{opacity:${o}}`);
    acc += s.dur;
  }
  return { css: `@keyframes ${name}{${stops.join("")}}`, period: t.period / t.speed };
}
function soundMap() {
  const W = 1000, lon0 = -73.80, lon1 = -71.92, lat0 = 40.84, lat1 = 41.31;
  const k = Math.cos((41.08 * Math.PI) / 180);
  const sx = W / ((lon1 - lon0) * k), H = Math.round((lat1 - lat0) * sx);
  const X = (lon) => ((lon - lon0) * k * sx).toFixed(1), Y = (lat) => ((lat1 - lat) * sx).toFixed(1);
  const css = new Map(); let n = 0;
  const anim = (char) => {
    if (!css.has(char)) { const kf = blinkKeyframes(char, `sb${n++}`); css.set(char, kf); }
    const kf = css.get(char);
    return kf ? ` style="animation:${kf.css.match(/@keyframes (\w+)/)[1]} ${kf.period}s infinite"` : "";
  };
  const dots = SOUND.aids.map((a) => {
    const c = parse(a.char), x = X(a.lon), y = Y(a.lat), r = a.kind === "light" ? 5.5 : 3;
    const title = `<title>${esc(a.name)}: ${esc(a.char)}</title>`;
    let mark;
    if (c.alternating && c.colors.length > 1) {
      mark = `<path d="M${x} ${(+y - r).toFixed(1)}a${r} ${r} 0 0 0 0 ${2 * r}z" fill="${LAMP[c.colors[0]]}"/><path d="M${x} ${(+y - r).toFixed(1)}a${r} ${r} 0 0 1 0 ${2 * r}z" fill="${LAMP[c.colors[1]]}"/>`;
    } else if (/\(2\+1\)/.test(a.char)) {
      mark = `<circle cx="${x}" cy="${y}" r="${r + 1.2}" fill="none" stroke="${LAMP.G}" stroke-width="1.2"/><circle class="sm-blink" cx="${x}" cy="${y}" r="${r}" fill="${LAMP[c.colors[0]]}"${anim(a.char)}/>`;
    } else {
      mark = `<circle class="sm-blink" cx="${x}" cy="${y}" r="${r}" fill="${LAMP[c.colors[0]]}"${anim(a.char)}/>`;
    }
    let label = "";
    if (a.kind === "light") {
      const nm = shortName(a.name), [dx, dy, an] = SOUND_LABEL[nm] || [8, -8, "start"];
      label = `<text x="${(+x + dx).toFixed(1)}" y="${(+y + dy).toFixed(1)}" text-anchor="${an}">${esc(nm)}</text>`;
    }
    const ll = LL.lights.find((r) => r.llnr === a.llnr);
    const g = `<g class="sm-${a.kind}">${title}${mark}${label}</g>`;
    return ll ? `<a href="/lights/${ll.id}.html">${g}</a>` : g;
  });
  const reds = SOUND.aids.filter((a) => a.kind === "buoy" && / R /.test(` ${a.char} `) && !/\(2\+1\)/.test(a.char)).length;
  const greens = SOUND.aids.filter((a) => a.kind === "buoy" && / G /.test(` ${a.char} `)).length;
  const lightsN = SOUND.aids.filter((a) => a.kind === "light").length;
  const aria = `A plan of Long Island Sound from The Race in the east to Execution Rocks in the west, drawn from the Light List's positions with no coastline: ${lightsN} lights and ${SOUND.aids.length - lightsN} lighted buoys. The ${reds} red buoys lie along the Connecticut side to the north, the ${greens} green ones along Long Island to the south. Red lighthouses: Race Rock, Southwest Ledge and Penfield Reef, on the north side. Green: Horton Point on Long Island, and two harbour lights. White lights stand on headlands, islands and Stratford Shoal in the middle.`;
  const styles = [...css.values()].filter(Boolean).map((k) => k.css).join("");
  return `<figure class="sound-map">
<div class="sm-scroll"><svg viewBox="0 0 ${W} ${H + 30}" role="img" aria-label="${esc(aria)}">
<style>${styles}</style>
<text class="sm-shore" x="${X(-72.95)}" y="${Y(41.29)}">CONNECTICUT</text>
<text class="sm-shore" x="${X(-72.95)}" y="${Y(40.87)}">LONG ISLAND</text>
<g class="sm-dir"><line x1="${X(-72.3)}" y1="${H + 16}" x2="${X(-73.3)}" y2="${H + 16}"/><path d="M${X(-73.3)} ${H + 11}l-9 5 9 5z"/><text x="${X(-72.8)}" y="${H + 10}" text-anchor="middle">buoy numbers rise this way: the Sound's way in</text></g>
${dots.join("\n")}
</svg></div>
<figcaption>Every lighted federal aid in the Sound, from the Light List of ${SOUND_DATE}, placed by its listed position and drawn in its own colour and rhythm. Large dots are lights on structures, small ones buoys. A red dot with a green ring is a preferred-channel buoy, banded red and green; split dots are the three alternating lights, whose rhythm the list does not give. No coastline is drawn: at night this is what there is. ${reds} red buoys, ${greens} green.</figcaption>
</figure>`;
}

// ---- One page per real light, and the table of every light by period ----

const NAMES = { W: "white", R: "red", G: "green", Y: "yellow", Bu: "blue" };
const NUM = ["no", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve"];
const n2w = (n) => NUM[n] || String(n);
const r2 = (n) => Math.round(n * 100) / 100;
const and = (a) => (a.length < 2 ? a.join("") : a.slice(0, -1).join(", ") + " and " + a[a.length - 1]);
// Definitions follow CHS Chart 1, section P, as on the grammar page.
const RHYTHMS = {
  F: "Fixed: a steady light that never goes dark.",
  Fl: "Flashing: each flash is shorter than the dark after it.",
  LFl: "Long-flashing: each flash lasts two seconds or more.",
  Oc: "Occulting: lit for longer than it is dark, so the eclipse is the signal.",
  Iso: "Isophase: light and dark of equal length.",
  Q: "Quick: 50 to 79 flashes a minute.",
  VQ: "Very quick: 80 to 159 flashes a minute.",
  UQ: "Ultra quick: 160 or more flashes a minute.",
  IQ: "Interrupted quick: quick flashing broken by a regular dark pause.",
  Mo: "Morse code: the light spells a letter in short and long flashes.",
};

// The characteristic, one word at a time, in the order it is written.
function gloss(char) {
  const c = parse(char);
  const rows = [];
  for (const tok of c.src.split(" ")) {
    let m;
    if ((m = tok.match(/^(Al[.]?)?(F|Fl|LFl|Oc|Iso|Q|VQ|UQ|IQ|Mo)(\(.*\))?(\+L\.?Fl)?$/))) {
      let t = RHYTHMS[m[2]];
      if (m[1]) t = "Alternating: the colour changes in turn. " + t;
      if (c.letter) t += ` Here the letter is ${c.letter}.`;
      else if (c.groups && c.groups.length > 1) t += ` Here in groups of ${and(c.groups.map(n2w))}, in that order, ${n2w(c.groups.reduce((a, b) => a + b, 0))} flashes in all.`;
      else if (c.groups && c.groups[0] > 1) t += ` Here in groups of ${n2w(c.groups[0])}${c.rhythm === "Oc" ? " eclipses" : ""}.`;
      if (c.plusLong) t += " Then one long flash ends the group.";
      rows.push([tok, t]);
    } else if (/^((?:W|R|G|Y|Bu)+)$/.test(tok)) {
      const names = c.colors.map((k) => NAMES[k]);
      rows.push([tok, names.length === 1 ? `Colour: ${names[0]}.` : c.alternating ? `Colours: ${and(names)}, in turn.` : c.perGroup ? `Colours: one for each part of the group, in order: ${and(c.groups.map((n, i) => `${n2w(n)} ${names[i]}`))}. The list's key doesn't define this. It is this site's reading, and the lights' histories bear it out.` : `Colours: ${and(names)}, by sector; which one you see depends on your bearing.`]);
    } else if (/s(ec)?$/.test(tok)) {
      const step = timeline(c).step;
      rows.push([tok, c.alternating && step && step < c.period
        ? `Period: the whole pattern, every colour included, runs once every ${c.period} seconds. A stopwatch timing from one flash to the next reads ${r2(step)} s, because each colour takes its turn; time two rounds of colour to get the listed number.`
        : `Period: the whole pattern runs once every ${c.period} seconds. Time it first, from the start of one ${c.groups && c.groups.length > 1 ? "whole sequence" : c.groups && c.groups[0] > 1 ? "group" : c.rhythm === "Oc" || c.rhythm === "Iso" ? "eclipse" : "flash"} to the start of the next.`]);
    } else if (/m$/.test(tok)) {
      rows.push([tok, `Height: the light stands ${c.height} metres above high water.`]);
    } else if (/M$/.test(tok)) {
      const parts = c.range.split("/");
      rows.push([tok, parts.length > 1 && parts.length === c.colors.length
        ? `Charted range: ${and(parts.map((p, i) => `${p} nautical miles for ${NAMES[c.colors[i]]}`))}.`
        : `Charted range: ${c.range} nautical miles.`]);
    }
  }
  if (c.whiteImplied && c.rhythm !== "F") rows.push(["", "No colour is written, so the light is white."]);
  return rows;
}

// What a watcher can measure: period, rhythm (with Morse twins), colour.
function features(char) {
  const c = parse(char);
  const t = timeline(c);
  // An alternating light's stopwatch reading is one colour's step (Nauset:
  // a flash every 5 s), not the whole colour cycle its listing gives.
  return { c, char, cycle: t.step && t.step !== t.basePeriod ? t.basePeriod : null, period: c.rhythm === "F" && !c.alternating ? null : c.period ? (t.step || t.basePeriod) : null, shape: shape(c), twin: twin(c), colour: (c.alternating ? "Al " : "") + c.colors.join("") };
}
const rhythmWord = (c) => c.src.split(" ")[0];
const colourWords = (c) => (c.alternating ? `alternating ${and(c.colors.map((k) => NAMES[k]))}` : and(c.colors.map((k) => NAMES[k])));

// How a light differs from another, in the order the site reads them.
function differences(a, b) {
  const d = [];
  if (a.period && b.period && Math.abs(a.period - b.period) / Math.max(a.period, b.period) > 0.12) d.push("period");
  else if ((a.period === null) !== (b.period === null)) d.push("period");
  const sameShape = a.shape === b.shape || (a.twin && a.twin === b.shape) || (b.twin && b.twin === a.shape);
  if (!sameShape) d.push("rhythm");
  if (a.colour !== b.colour) d.push("colour");
  return d;
}
function tellApart(a, b, d) {
  const pa = a.period ? `${r2(a.period)} s` : "no period", pb = b.period ? `${r2(b.period)} s` : "no period";
  const say = {
    period: `the period, ${pa} here against ${pb}`,
    rhythm: `the rhythm, <code>${esc(rhythmWord(a.c))}</code> here against <code>${esc(rhythmWord(b.c))}</code>`,
    colour: `the colour, ${colourWords(a.c)} here against ${colourWords(b.c)}`,
  };
  if (!d.length) {
    const twinNote = a.shape !== b.shape ? " One is written as Morse, the other as a group of flashes, but to a watcher they are the same." : "";
    return `Nothing you can see. Same period, same rhythm, same colour: only where you are tells them apart.${twinNote}`;
  }
  const sameKind = a.c.rhythm === b.c.rhythm;
  const ratio = a.period && b.period ? Math.max(a.period, b.period) / Math.min(a.period, b.period) : 0;
  const first = d[0] === "period"
    ? (ratio < 1.3 ? ` Close enough that a hurried count can blur them: time three rounds, not one.` : ratio >= 2.9 ? ` One round on a watch is enough.` : ` A single timed round settles it.`)
    : d[0] === "rhythm" ? (sameKind ? " Same clock, different count: count the flashes." : " Same clock: watch the shape of light and dark.") : " Your stopwatch reads the same at both; only your eye for colour separates them.";
  const both = d.map((k) => say[k]).join("; and ");
  return d.length === 1 ? `Only ${say[d[0]]}.${first}` : `${both[0].toUpperCase()}${both.slice(1)}.`;
}

function nearest(l, index) {
  const me = features(l.chars[0]);
  const rows = index.filter((x) => x.id !== l.id).map((x) => {
    const f = features(x.char);
    return { x, f, d: differences(me, f) };
  });
  const min = Math.min(...rows.map((r) => r.d.length));
  const cut = Math.max(min, 1);
  // Where nothing is within one difference, show only the two closest.
  const limit = min >= 2 ? 2 : 4;
  // Hardest to tell apart first: a colour-only difference, then a close
  // period, then a different count of the same rhythm.
  const hard = (r) => r.d.reduce((s, k) => s + (k === "colour" ? 0.1 : k === "period" ? (me.period && r.f.period ? Math.abs(Math.log(me.period / r.f.period)) : 1) : me.c.rhythm === r.f.c.rhythm ? 0.5 : 1), 0);
  return { me, zeroAll: rows.filter((r) => !r.d.length).length, list: rows.filter((r) => r.d.length <= cut).sort((a, b) => a.d.length - b.d.length || hard(a) - hard(b)).slice(0, limit) };
}

function lightPage(l, index) {
  const figs = l.chars.map((ch, i) => lightFigure(ch, { label: l.chars.length > 1 ? (i === 0 ? "Main light" : "Second light") : "", ...(i === 0 && l.timing ? { timing: l.timing, note: l.timingNote || "" } : {}) })).join("\n");
  const words = l.chars.map((ch, i) => `${l.chars.length > 1 ? `<h3>${i === 0 ? "Main light" : "Second light"}: <code>${esc(ch)}</code></h3>` : ""}
<table class="rule-table words"><tbody>
${gloss(ch).map(([t, g]) => `<tr><td>${esc(t)}</td><td>${esc(g)}</td></tr>`).join("\n")}
</tbody></table>`).join("\n");
  const { list, zeroAll } = nearest(l, index);
  const zero = list.filter((r) => !r.d.length).length;
  const far = list.length && list[0].d.length >= 2;
  const cap = (w) => w[0].toUpperCase() + w.slice(1);
  // Count every identical light on the site, not only the cards shown.
  const head = far ? "Nothing on this site is close to it" : zero ? `${zeroAll === 1 ? "One light" : `${cap(n2w(zeroAll))} lights`} on this site you cannot tell from it${zeroAll > zero ? `, ${n2w(zero)} of them shown` : ""}` : `The lights on this site nearest to it`;
  // When every card is identical to this light, say so once, above them.
  const allSame = zero && zero === list.length && list.every((r) => r.f.shape === features(l.chars[0]).shape);
  const sameNote = allSame ? `<p class="apart">${zero === 1 ? "It has" : "Each has"} the same period, rhythm and colour. Nothing you can see tells ${zero === 1 ? "it" : "any of them"} apart from ${esc(l.name)}: only where you are does.</p>` : "";
  const near = list.map((r) => `<div class="near-item">
${lightFigure(r.x.char, { label: r.x.label, timing: r.x.timing, note: r.x.note })}
<p class="apart">${allSame ? "" : `<strong>What tells them apart:</strong> ${tellApart(features(l.chars[0]), r.f, r.d)} `}<a href="${esc(r.x.href)}">${r.x.href.startsWith("/lights/") ? (allSame ? `${esc(r.x.label)}, read word by word` : "Its page") : "Where it is on the site"}</a>.</p>
</div>`).join("\n");
  const listedHtml = l.listed ? listedSection(l) : "";
  const home = l.listed && SOUND_LLNR.has(l.listed.llnr) ? `<a href="/sound.html">Long Island Sound, read from above</a>, where it is read beside its neighbours, and in <a href="/lights.html#coast">the coast from Maine to New Jersey, in order</a>` : l.fromList ? `<a href="/lights.html#coast">the coast from Maine to New Jersey, in order</a>` : l.page ? `<a href="/${l.page}">${l.pageTitle || (l.page === "cape-cod.html" ? "Cape Cod, read in order" : l.page)}</a>, where it is read beside its neighbours` : `<a href="/#${l.id}">the decoder's gallery</a>`;
  const body = `<section class="lede light-lede">
  <p class="kicker"><a href="/lights.html">Every light</a> · ${esc(l.place)}</p>
  <h1>${esc(l.name)}</h1>
  ${figs}
  <p>${esc(l.note)}</p>
  ${l.fromList ? l._twin : ""}
</section>
<h2>Word by word</h2>
<div class="prose">
${words}
</div>
<h2>${head}</h2>
<div class="prose"><p class="aside">Compared with every light and standard mark on the site, by what a watcher can measure, in the order this site reads them: the period first, then the rhythm and count, then the colour. Height and range are left out, because you cannot see them from the water. A period within about 12% counts as the same, as it does for <a href="/time.html">the timer</a>.</p>${sameNote}</div>
<div class="near-list">
${near}
</div>
${listedHtml}
<h2>Sources</h2>
<div class="prose"><p class="aside">${l.fromList ? "Characteristic, height, range, structure and remarks" : "Characteristic and history"}: ${sourceList(l.sources)}. Read on this site in ${home}. The definitions in "Word by word" follow the Canadian Hydrographic Service's <a href="https://cartes.gc.ca/publications/chart1-carte1/sections/p-lights/lightcharacters-eng.html">Chart 1, section P</a>, as <a href="/grammar.html">the grammar page</a> does. Not for navigation: use the official light list.</p></div>`;
  const meta = {
    title: `${l.name}: ${l.chars[0]}, read word by word`,
    description: `${l.name} (${l.place}) shows ${l.chars[0]}. Played, read one word at a time, and compared with the lights it could be mistaken for.`,
  };
  return { meta, body };
}

// The light's record in the Light List snapshot, and where it disagrees with
// the figures the site took from elsewhere.
function listedSection(l) {
  const r = l.listed;
  const mine = parse(l.chars[0]), theirs = parse(r.char);
  const diff = [];
  if (l.previously) {
    const was = parse(l.previously);
    if (String(was.range) !== String(theirs.range)) diff.push(`a range of ${r.range} miles, where this site, from ${l.sources[0].title} (${l.sources[0].by || "Wikipedia"}), gave ${was.range}`);
    if (was.height && Math.abs(was.height - theirs.height) > 1) diff.push(`a height of ${r.feet} feet (${theirs.height} m), where this site gave ${was.height} m`);
  }
  const dm = (v, h) => `${Math.floor(Math.abs(v))}°${((Math.abs(v) % 1) * 60).toFixed(1)}′ ${h}`;
  const rows = [
    ["Light List number", r.llnr],
    ["Position", `${dm(r.lat, "N")}, ${dm(r.lon, "W")}`],
    ["Characteristic, as printed", `<code>${esc(r.listed)}</code>`],
    ["Height", `${r.feet} feet (${theirs.height} m)`],
    ["Range", `${r.range} nautical miles (nominal)`],
    ["Structure", esc(r.structure || "Not given")],
    ["Remarks", esc(r.remarks || "None")],
  ].filter(([, v]) => v);
  // The nearest light in the snapshot with the same characteristic.
  const rad = (x) => (x * Math.PI) / 180;
  const nm = (a, b) => 2 * 3440.065 * Math.asin(Math.sqrt(Math.sin(rad(b.lat - a.lat) / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lon - a.lon) / 2) ** 2));
  const word = (x) => x.char.replace(/ \d+(\.\d+)?m.*$/, "");
  const twins = LL.lights.filter((x) => x.id !== r.id && word(x) === word(r)).map((x) => ({ x, d: nm(r, x) })).sort((a, b) => a.d - b.d);
  const t0 = twins[0];
  const sect = (x) => (x.remarks.match(/(?:Red|Green|White) from [^.]*\./) || [""])[0];
  const sectors = t0 ? [r, t0.x].filter((x) => sect(x)) : [];
  const twinP = t0 ? `<p>The nearest light on this coast that says the same thing, <code>${esc(word(r))}</code>, is <a href="/lights/${t0.x.id}.html">${esc(t0.x.name)}</a>, ${Math.round(t0.d)} nautical miles away. ${t0.d < r.range + t0.x.range ? `Their listed ranges add up to ${r.range + t0.x.range} miles, so there is water between them in range of both at once (before the horizon is counted; see <a href="/range.html">range</a>). There ${theirs.rhythm === "F" ? "a steady light gives the stopwatch nothing to time" : "the stopwatch reads the same at both"}, and ${sectors.length ? `only colour or the chart can say which is which: the list gives ${and(sectors.map((x) => `${esc(x.name)} a sector, "${esc(sect(x))}"`))} The list gives such bearings "as observed from a vessel toward the light" (<a href="https://navcen.uscg.gov/sites/default/files/pdf/msi/LightList_V1_2024.pdf">front matter, 2024</a>).` : `neither has a coloured sector in the list, so only the bearing and the chart can say which is which.`}` : `That is farther than their listed ranges added together (${r.range + t0.x.range} miles), so no water is in range of both at once, and the characteristic alone names the light.`}${twins.length > 1 ? ` It is one of ${n2w(twins.length + 1)} lights on this coast that show it.` : ""}</p>` : `<p>No other lighthouse from Maine to New Jersey in this list shows <code>${esc(word(r))}</code>.</p>`;
  l._twin = twinP;
  return `<h2 id="listed">In the Light List</h2>
<div class="prose">
<p>The US Coast Guard's Light List, Volume I, weekly edition of ${LL_DATE}, entry ${r.llnr}. Heights there are in feet above mean high water; this site converts them to metres for the notation.${/HORN/.test(r.remarks) ? ` A horn's pattern is written <code>2s bl-2s si</code>: a two-second blast, then two seconds of silence.` : ""}</p>
${l.fromList ? "" : twinP}
${diff.length ? `<p class="disagree"><strong>Changed from this site's earlier figures:</strong> the list gives ${and(diff)}. The list is the newer and the official source, so the notation at the top of this page now follows it.</p>` : ""}
<table class="rule-table listed"><tbody>
${rows.map(([k, v]) => `<tr><td>${k}</td><td>${v}</td></tr>`).join("\n")}
</tbody></table>
</div>`;
}

// The Light List lighthouses down the coast, state by state, in list order.
const STATES = ["Maine", "New Hampshire", "Massachusetts", "Rhode Island", "Connecticut", "New York", "New Jersey"];
function coastTable() {
  const rows = lights.filter((l) => l.listed).sort((a, b) => STATES.indexOf(a.listed.state) - STATES.indexOf(b.listed.state) || parseFloat(a.listed.llnr) - parseFloat(b.listed.llnr));
  const count = new Map();
  for (const l of rows) { const k = features(l.chars[0]); const key = `${k.c.rhythm}|${(k.c.groups || [1]).join("+")}|${k.c.colors[0]}|${k.period}`; count.set(key, (count.get(key) || 0) + 1); l._key = key; }
  return `<div class="table-wrap"><table class="rule-table every coast">
<thead><tr><th>Characteristic</th><th>Light</th><th>The first ${AXIS} seconds</th></tr></thead>
${STATES.flatMap((st) => [[st, true], [st, false]]).map(([st, sea]) => {
    const g = rows.filter((l) => l.listed.state === st && (parseFloat(l.listed.llnr) < 1000) === sea);
    if (!g.length) return "";
    return `<tbody><tr class="per"><th colspan="3">${st}, ${sea ? "seacoast" : "coast, bays and harbours"}: ${n2w(g.length)} light${g.length > 1 ? "s" : ""}</th></tr>
${g.map((l) => `<tr><td><code>${esc(l.chars[0].replace(/ \d+(\.\d+)?m.*$/, ""))}</code></td><td><a href="/lights/${l.id}.html">${esc(l.name)}</a>${count.get(l._key) > 1 ? ` <small>one of ${n2w(count.get(l._key))} on this coast</small>` : ""}</td><td>${strip(l.chars[0])}${features(l.chars[0]).period > AXIS ? `<small>continues to ${r2(features(l.chars[0]).period)} s</small>` : ""}</td></tr>`).join("\n")}
</tbody>`;
  }).join("\n")}
</table></div>`;
}

// A static strip of the first 20 seconds, so periods can be compared down a column.
const AXIS = 20;
function strip(char, axis = AXIS, drop = []) {
  const c = parse(char);
  const t = timeline(c);
  const W = 200;
  let x = 0, out = "", k = 0;
  const lost = new Set(drop);
  if (t.fixed) return `<svg class="strip" viewBox="0 0 ${W} 14" preserveAspectRatio="none" role="img" aria-label="${esc(`${char}: lit for all ${axis} seconds`)}"><rect x="0" y="2" width="${W}" height="10" style="fill:var(--lamp-${c.colors[0].toLowerCase()})"/></svg>`;
  for (let rep = 0; x < axis && rep < 80; rep++) {
    for (const s of t.seg) {
      if (x >= axis) break;
      if (s.on) {
        const col = (s.color || c.colors[0]).toLowerCase();
        const w = r2(Math.max(0.6, (Math.min(s.dur, axis - x) / axis) * W));
        out += lost.has(k) ? `<rect x="${r2((x / axis) * W)}" y="2" width="${w}" height="10" class="strip-lost"/>` : `<rect x="${r2((x / axis) * W)}" y="2" width="${w}" height="10" style="fill:var(--lamp-${col})"/>`;
        k++;
      }
      x += s.dur;
    }
  }
  const ticks = axis > AXIS ? Array.from({ length: Math.floor(axis / 15) + 1 }, (_, i) => `<rect x="${r2(Math.min(W - 0.4, (i * 15 / axis) * W))}" y="0" width="0.4" height="14" class="strip-tick"/>`).join("") : "";
  const lostNote = lost.size ? `, with ${lost.size} flash${lost.size > 1 ? "es" : ""} lost` : "";
  return `<svg class="strip" viewBox="0 0 ${W} 14" preserveAspectRatio="none" role="img" aria-label="${esc(`The first ${axis} seconds of ${char}${lostNote}`)}">${ticks}<rect x="0" y="6.5" width="${W}" height="1" class="strip-base"/>${out}</svg>`;
}

function lightTable() {
  const rows = lightIndex().map((x) => ({ ...x, f: features(x.char) }));
  const groups = new Map();
  for (const r of rows) {
    const k = r.f.period ? r2(r.f.period) : "none";
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k).push(r);
  }
  const keys = [...groups.keys()].sort((a, b) => (a === "none") - (b === "none") || a - b);
  return `<div class="table-wrap"><table class="rule-table every">
<thead><tr><th>Characteristic</th><th>Light or mark</th><th>The first ${AXIS} seconds</th></tr></thead>
${keys.map((k) => {
    const g = groups.get(k);
    const head = k === "none" ? "No period: fixed, or listed without one" : `Period ${k} s${g.length > 1 ? `: ${n2w(g.length)} share it` : ""}`;
    return `<tbody><tr class="per"><th colspan="3">${head}</th></tr>
${g.map((r) => `<tr><td><code>${esc(r.char)}</code></td><td><a href="${esc(r.href)}">${esc(r.label)}</a></td><td>${strip(r.char)}${r.f.period > AXIS ? `<small>continues to ${r2(r.f.period)} s</small>` : ""}${r.f.cycle ? `<small>each colour repeats the rhythm every ${r2(r.f.period)} s; listed as ${r2(r.f.cycle)} s, the whole colour cycle</small>` : ""}</td></tr>`).join("\n")}
</tbody>`;
  }).join("\n")}
</table></div>`;
}

function render(src) {
  const m = src.match(/^<!--(\{[\s\S]*?\})-->\n/);
  if (!m) throw new Error("page is missing its front matter");
  const meta = JSON.parse(m[1]);
  let body = src.slice(m[0].length);
  body = body.replace(/<light char="([^"]+)"(?: id="([^"]+)")?(?: label="([^"]+)")?(?: timing="([^"]+)")?(?: note="([^"]+)")?><\/light>/g, (_, ch, id, label, timing, note) => lightFigure(ch, { id, label, timing, note }));
  body = body.replace(/<lights-gallery><\/lights-gallery>/g, () => `<div class="gallery">\n${lights.filter((l) => l.gallery !== false).map(lightCard).join("\n")}\n</div>`);
  body = body.replace(/<light-table><\/light-table>/g, () => lightTable());
  body = body.replace(/<coast-table><\/coast-table>/g, () => coastTable());
  body = body.replace(/<strip char="([^"]+)"(?: axis="([^"]+)")?(?: drop="([^"]+)")?><\/strip>/g, (_, ch, axis, drop) => strip(ch, axis ? +axis : AXIS, drop ? drop.split(",").map(Number) : []));
  body = body.replace(/<range-figure lights="([^"]+)"(?: class="([^"]+)")?>/g, (_, ids, cls) => rangeFigure(ids.split(","), 10, cls));
  body = body.replace(/<sound-map><\/sound-map>/g, () => soundMap());
  body = body.replace(/<sound-date><\/sound-date>/g, () => SOUND_DATE);
  body = body.replace(/<ll-horizon-count><\/ll-horizon-count>/g, () => horizonCount());
  body = body.replace(/<ll-count><\/ll-count>/g, () => String(LL.lights.length));
  body = body.replace(/<ll-date><\/ll-date>/g, () => LL_DATE);
  body = body.replace(/<light-index><\/light-index>/g, () => `<script type="application/json" id="light-index">${JSON.stringify(lightIndex()).replace(/</g, "\\u003c")}</script>`);
  return { meta, body };
}

function check(file, html) {
  const need = [
    /<meta name="robots" content="noindex">/,
    /<title>[^<]+<\/title>/,
    /<meta name="description" content="[^"]+">/,
    /<meta property="og:title" content="[^"]+">/,
    /<meta property="og:description" content="[^"]+">/,
    /<meta property="og:image" content="https:\/\/[^"]+">/,
    /<link rel="icon"/,
    /href="https:\/\/unpromptedworks\.com\/#about"/,
  ];
  for (const re of need) if (!re.test(html)) throw new Error(`${file}: missing ${re}`);
  if (/<light |<lights-gallery>|<light-index>|<coast-table>|<strip |<range-figure|<ll-|<sound-/.test(html)) throw new Error(`${file}: unexpanded tag`);
}

rmSync(OUT, { recursive: true, force: true });
mkdirSync(join(OUT, "fonts"), { recursive: true });
for (const f of readdirSync("src/static")) copyFileSync(join("src/static", f), join(OUT, f));
for (const f of readdirSync("src/fonts")) copyFileSync(join("src/fonts", f), join(OUT, "fonts", f));
copyFileSync("src/_headers", join(OUT, "_headers"));

const pages = readdirSync("src/pages").filter((f) => f.endsWith(".html"));
for (const f of pages) {
  const { meta, body } = render(readFileSync(join("src/pages", f), "utf8"));
  const html = layout(meta, body, f);
  check(f, html);
  writeFileSync(join(OUT, f), html);
}
mkdirSync(join(OUT, "lights"), { recursive: true });
const index = lightIndex();
const lightFiles = [];
for (const l of lights) {
  const f = `lights/${l.id}.html`;
  const { meta, body } = lightPage(l, index);
  const html = layout(meta, body, f);
  check(f, html);
  writeFileSync(join(OUT, f), html);
  lightFiles.push(f);
}
// internal links must resolve
for (const f of [...pages, ...lightFiles]) {
  const html = readFileSync(join(OUT, f), "utf8");
  for (const [, href] of html.matchAll(/href="(\/[^"#?]*)/g)) {
    const target = href === "/" ? "index.html" : href.slice(1);
    if (!existsSync(join(OUT, target))) throw new Error(`${f}: broken link ${href}`);
  }
}
if (!existsSync(join(OUT, "_headers")) || !/X-Robots-Tag: noindex/.test(readFileSync(join(OUT, "_headers"), "utf8"))) throw new Error("_headers missing noindex");
console.log(`built ${pages.length} pages and ${lightFiles.length} light pages into ${OUT}/`);
