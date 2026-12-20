# Apple-3D home page: design

**Status:** design for review. Nothing is built in `Apple-3D/` until approved.

## Purpose
A front door for the Apple collection, in the same pattern as the Components and MicroController home pages: one live 3D scene, one card per explorer, a few key facts. Today it holds one explorer (M1-3D); new ones are added as one entry in a list.

## Look: light silver
Its own theme, unlike the dark Components (blue) and MicroController (charcoal) pages.

| Role | Colour |
|---|---|
| Page | #f5f5f7 (soft silver-white) |
| Bars, cards | #ffffff |
| Hairlines | #e3e3e8 |
| Quiet text | #6e6e73 |
| Text | #1d1d1f |
| Accent (buttons, active) | graphite #3a3a3c |
| Hero | radial white → #e6e6ea |

Sans-serif headings (system font), soft shadows, no coloured accent. The package substrate is drawn in soft silver-grey (not the real green) so the scene sits calmly on the page; the card picture is toned the same way. No Apple logo or trademark styling; the page says it is a study project, not affiliated with Apple.

## Layout (top to bottom)
1. **Top bar:** "‹ VISUALS·3D" pill (back to the front page) · Apple-3D · a pill per explorer.
2. **Hero (live 3D, Illustrative proportions):** the M1 package taken apart over a silver tray: lid (top), M1 die, two LPDDR4X packages, green substrate, solder balls. Labels follow the parts; hover lights the card; click opens M1-3D. Exploded / Assembled switch (E key). Drag to turn, scroll to zoom. Renders only when something moves.
3. **The explorers:** one wide card per explorer (picture left, text right): status, question, levels, journeys, "Open explorer ›". Key 1 opens it.
4. **Foot:** "M1 at a glance" (Apple's announced figures: 5 nm, 16 bn transistors, 4P+4E, up to 8 GPU cores / 2.6 TFLOPS, 16-core Neural Engine / 11 TOPS, marked Standard; LPDDR4X-4266, 128-bit, 68.3 GB/s marked Typical) · accuracy key · how to run it.

## Files (only new files; M1-3D is not touched)
```
Apple-3D/
  index.html
  hub/ hub.css  hub.js  still.jpg  thumbs/m1.jpg  run.sh  docs/
```
Three.js is borrowed from `M1-3D/vendor/three` (no second copy).

## Running
`./hub/run.sh` from `Apple-3D/` serves **localhost:8180** and starts M1-3D on 8100 (skips busy ports, stops everything on Ctrl+C, `--phone` for Wi-Fi).

## Front page
The Apple collection on the VISUALS-3D front page will open `Apple-3D/` (this page) instead of M1-3D directly; caption "1 explorer · M1". Its launcher gains port 8180.

Update 2026-12-18: second explorer APL0098-3D (port 8101) added: a card, a small package-on-package stack on its own coaster in front of the tray, the "Two chips at a glance" table; front-page caption now "2 explorers · M1, APL0098".
