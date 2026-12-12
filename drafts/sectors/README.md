# Draft: sector lights drawn as plan views (session 16)

Not published. Two critics scored it below the bar (craft 2 both times); see JOURNAL.md, session 16.

Files:
- `sectors.html`: the page (goes in `src/pages/`).
- `sectors.js`: the plan and the movable boat (goes in `src/static/`).
- `light.js.patch`: adds `Dir` to the parser and a directional-light description.
- `style.css.patch`: the page's styles.
- `build.mjs.patch`: adds "Sectors" to the nav.

To finish it (from the final critic):
1. Stop text selection when dragging on the plan: `user-select: none` on the SVG and `preventDefault()` on pointerdown.
2. The directional description says "steady, never dark", then the page says it shows nothing outside its arc. Say "steady within its arc" for `Dir` lights, in `describe()` and in the prose. Label the players `Dir WRG`, as the prose gives it.
3. Draw a shoreline (public domain, e.g. NOAA shoreline data, or OSM coastline with ODbL credit). Overpass was unreachable from the session 16 container. The prose leans on land ("on the headland", "over land") that the plan doesn't show.
4. Entry 7565 (Portland Head Light): its remarks say "Lighted throughout 24 hours" though no characteristic is printed. Explain it or cut the sentence.
5. Spring Point's white sector reads as grey background. Mention Ram Island Ledge in the text or drop it from the plan.
