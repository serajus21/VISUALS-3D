# Electronics-3D

Interactive 3D models for *Practical Electronics for Inventors* (Scherz & Monk).

**Open:** double-click `index.html`, then click a model. No server, no build, no internet.
(Chrome / Firefox / Edge on Fedora all work. Hardware acceleration recommended.)

## Layout
- `index.html` – home page; renders the list from `models/models.js`
- `models/models.js` – registry of models (title, chapter, section, summary, href)
- `models/<section>-<name>.html` – one self-contained page per model (own CSS + JS)
- `vendor/three.min.js` – three.js r187 + OrbitControls bundled as a classic script (works from `file://`); `vendor/entry.js` is the bundle entry, `THREE-LICENSE.txt` its MIT license

## Adding a model
1. Copy `models/2.2-electric-current.html` as a starting point; keep `<script src="../vendor/three.min.js">`.
2. Add an entry to `models/models.js`.

## Model 2.2 – Electric Current (Chapter 2: Theory)
Drag a part to move it · Shift-drag / right-drag a part to rotate · drag empty space to orbit · wheel to zoom ·
Explode slider · Flip buttons · Cut-away · three dive levels (conductor → lattice & free electrons → one copper atom) ·
Example 1, Example 2 (Q(t) = 0.001 sin 1000t) and the 2.2.1 "currents in perspective" list.

To rebuild `vendor/three.min.js`: `npm i three esbuild` then
`npx esbuild vendor/entry.js --bundle --minify --format=iife --outfile=vendor/three.min.js`.
