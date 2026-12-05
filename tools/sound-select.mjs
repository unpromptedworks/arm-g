// Picks the lights and lighted buoys of Long Island Sound, from The Race west
// to Execution Rocks, out of tools/light-list-extract.mjs output, and writes
// src/sound.json. Not part of the site build.
// Usage: node tools/sound-select.mjs extract.json light-list.txt DATE
import { readFileSync, writeFileSync } from "node:fs";
const recs = JSON.parse(readFileSync(process.argv[2], "utf8"));
const text = readFileSync(process.argv[3], "utf8");
const dm = (s) => { const m = s.match(/(\d+)-(\d+)-([\d.]+)/); return +m[1] + m[2] / 60 + m[3] / 3600; };
// The list writes "Fl (2)W 15s", "FW", "QR"; the site's parser wants "Fl(2) W 15s", "F W", "Q R".
const norm = (c) => c.replace(/^(Fl|Oc|Q|VQ|Mo)\s*(\([^)]*\))\s*([A-Z])/, "$1$2 $3").replace(/^F([WRG])$/, "F $1").replace(/^Q([RG])$/, "Q $1").replace(/^Mo\s*\(A\)\s*W/, "Mo(A) W").trim();
const inSound = (n) => (n >= 19810 && n <= 19830) || (n >= 21065 && n <= 21460);
const out = recs
  .filter((r) => inSound(+r.llnr) && !/Private Aid/.test(r.remarks) && !/\bY\b/.test(r.char) && r.pos[1])
  .map((r) => ({ llnr: r.llnr, name: r.name.replace(/ Bell Buoy 17 0$/, ""), char: norm(r.char), lat: +dm(r.pos[0]).toFixed(4), lon: -dm(r.pos[1]).toFixed(4), kind: r.height ? "light" : "buoy", feet: r.height, range: r.range }));
// Alternating lights with no rhythm word ("Al WR 20s") are not read by the
// extractor's pattern; take them from the text directly.
for (const m of text.matchAll(/^\f?(\d+)\s+(.+?)\s+(\d\d-\d\d-[\d.]+N)\s+(Al [WRG]+ \d+s)\s+(\d+)\s+(\d+)[^\n]*\n\s+(\S.*?)\s+(\d{3}-\d\d-[\d.]+W)/gm)) {
  if (!inSound(+m[1])) continue;
  out.push({ llnr: m[1], name: `${m[2]} ${m[7]}`.replace(/\s+/g, " "), char: m[4], lat: +dm(m[3]).toFixed(4), lon: -dm(m[8]).toFixed(4), kind: "light", feet: +m[5], range: +m[6] });
}
out.sort((a, b) => +a.llnr - +b.llnr);
const doc = { source: `US Coast Guard Light List, Volume I, weekly edition ${process.argv[4]}, entries 19810 to 21460 (Long Island Sound, The Race to Execution Rocks); lighted federal aids only`, date: process.argv[4], url: "https://navcen.uscg.gov/sites/default/files/pdf/lightLists/weeklyUpdates/v1d01WeeklyChanges.pdf", licence: "Public domain (work of the US government)", aids: out };
writeFileSync("src/sound.json", JSON.stringify(doc, null, 1) + "\n");
console.log(out.length, out.filter((a) => a.kind === "light").map((a) => `${a.name}: ${a.char}`).join("\n"));
