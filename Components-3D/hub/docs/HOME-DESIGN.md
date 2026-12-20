# Components-3D home page: design

Status: **awaiting approval**. Nothing is built yet; no component folder has been touched.
Note (2026-12-10): files were later tidied: this document, README.md and design/ now live in `hub/docs/`, and run.sh in `hub/` (run `./hub/run.sh`).
Mockup: `design/home-mockup.png` (rendered from a real Three.js prototype, 1600 px wide).

## 1. Purpose
One page at the root of `Components-3D/` that says, at first glance, *"this is a site of 3D models of computer components"*, and takes you into any of the four explorers in one click.

## 2. Look and feel
- The same theme as the explorers, taken from their `css/style.css`: night-blue background `#0b1220`, bar `#0f172a`, sky accent `#7dd3fc`, Georgia serif headings, system sans body, pill-shaped crumbs, rounded dark panels.
- The same three accuracy colours (green Standard, amber Typical, violet Illustrative), explained once at the foot of the page.
- Large-screen first. Phone layout is left for the phone-friendly thread afterwards.

## 3. Layout (top to bottom)
1. **Top bar**: "Components-3D" brand with the line "Your laptop, taken apart down to the transistor"; four pill links (CPU-3D, RAM-3D, GPU-3D, SSD-3D).
2. **Hero, live 3D scene** (about 600 px tall):
   - Left: a short introduction, the drill-down chain *Board › Component › Package › Die › Unit › Cell / transistor*, and a call to action.
   - Right: a small laptop motherboard corner with the four parts **lifted off their sockets** in an exploded view, dashed lines showing where each one sits. Labels: CPU i5-1135G7, GPU MX330, RAM DDR4 8 GB, SSD 660p 512 GB.
   - You can drag to turn it and scroll to zoom. Hovering a part makes it glow and highlights its card below; clicking it opens that explorer.
   - An **Exploded / Assembled** switch drops the parts into their sockets and lifts them out again (a short animation).
3. **The four explorers**: four cards in a row (CPU, RAM, GPU, SSD). Each has a picture taken from that explorer, a status badge (Complete, or "Being built · step n of 5"), its name and your part, one guiding question, its levels, its journey, and an "Open explorer ›" button. Keys 1 to 4 open them.
4. **Foot**: three boxes: how the four connect (SSD → RAM → CPU ⇄ GPU), the accuracy key, and how to run it.

## 4. How the links work (the important part)
I checked every explorer: all of their own files are loaded by **relative paths** (`./vendor/...`, `css/...`, `js/...`), so each one works unchanged when served from a sub-path such as `http://localhost:8080/RAM-3D/`.

Two cross-links are fixed to ports, by design of the earlier threads: CPU-3D and GPU-3D open RAM-3D at port 8000, and GPU-3D opens CPU-3D at port 8001.

So the plan, without editing any component folder:
- A new **root `run.sh`** serves the whole folder at **http://localhost:8080** (the home page), and *also* starts the four explorers on their usual ports 8000–8003 in the background, so every existing cross-link keeps working. Ctrl+C stops all five. `--phone` is passed through, as in the explorers.
- The home page links to the explorers by relative path (`RAM-3D/`, `CPU-3D/` ...), so it also works if opened from any other simple server.
- Each explorer's own `run.sh` is untouched and still works alone.

## 5. Files (all new, at the root only)
```
Components-3D/
  index.html            the home page
  run.sh                serves the home page on 8080 + explorers on 8000-8003
  HOME-DESIGN.md        this document
  design/home-mockup.png
  hub/hub.css           page style (shares the explorers' colour values)
  hub/hub.js            the small 3D scene and card hover links
  hub/thumbs/*.jpg      four card pictures, about 20-35 KB each
```
Three.js is **not copied again**: the page's import map points to the copy already in `RAM-3D/vendor/three/`. If that folder were ever missing, the hero shows a still picture instead of failing.
Root `README.md`: I would add only one line pointing to the home page and `./run.sh`, and touch nothing else.

## 6. Kept light (8 GB laptop)
- About 60 simple boxes and one 1024 px canvas texture; no shadows, no environment map, no post-processing.
- The scene draws **only when something changes** (drag, hover, the explode animation), not 60 times a second, and stops completely when the tab is hidden.
- Pixel ratio capped at 1.5. Expected cost: a few tens of MB of memory and near-zero CPU at rest.

## 7. Honesty about accuracy
The hero board is **Illustrative**: a simplified stand-in, not the real ASUS X513EP layout, which I have not verified. It carries the violet Illustrative mark. All real detail stays inside the explorers.

## 8. Questions for you
1. **A way back home.** The explorers have no link to this page. I suggest a small "‹ Components-3D" link at the left of each explorer's top bar (one line in each `index.html`). This touches the component folders, so I will only do it if you say yes; it is not needed for the home page to work.
2. **Port 8080** for the home page. Any other free port is just as good, if you prefer.
3. **SSD status** on its card is written by hand ("Being built · steps 1–3 of 5"). When the SSD thread finishes, that one line changes to "Complete".

## 9. Build plan after approval
1. Root files: `index.html`, `hub/`, thumbnails, `run.sh`.
2. Test headless (all four links open, the scene renders, the hover and click links work, memory check), plus a screenshot for you.
3. README line. Then the phone layout is handed to the phone-friendly thread.
