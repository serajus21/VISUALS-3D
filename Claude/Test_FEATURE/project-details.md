# ESP32 3D Project: Full Details

*Test-and-trial project, built 8 December 2026 in the Claude Project "TEST_FEATURE | Tasks | Talks | Discussions".*

This file records what was built, how it was built, which tools did the work, and what failed along the way. Hand it to Claude at the start of the main project instead of re-explaining.

---

## 1. Summary

| Item | Result |
|---|---|
| Goal | See whether Claude can make interactive 3D designs that are lively, relatable and useful for study. |
| Subject | A basic ESP32 development board (generic DevKitC-style layout, no brand markings). |
| First attempt | Blender with Blender Lab's official MCP plug-in for Claude Desktop. **Abandoned**: too heavy for an 8 GB laptop. |
| What worked | Everything built and tested in **Claude's cloud workspace**, delivered as **single self-contained HTML files** made with **three.js**. Nothing was installed on the laptop. |
| Where the files are | `~/Documents/Claude/Test_FEATURE/ESP32-3D/` |
| How to open them | Double-click the `.html` file, or `xdg-open <file>.html`. They work offline with no server, and they are also published as Claude artifacts. |

### Deliverables

| File | What it is |
|---|---|
| `index.html` | 3D viewer with an **Explode** slider: shield off, module off, chip opened (die, bond wires, lead frame). Click any part for a note. |
| `esp32-board-turntable.mp4` | 8-second, 1280×720, 30 fps rotating video of the first, simple model. |
| `workbench.html` | Free-play teardown bench, light theme: wooden table, teal silicone mat, tools, sounds, icons. Frozen at the user's request, so it has **no** re-soldering. |
| `workbench-dark.html` | **Main version.** Same bench on a dark anti-static mat, plus **re-seating and re-soldering**. |
| `source/` | All source code, build script and test scripts needed to rebuild or extend everything above. |

Published artifacts, private to the owner until shared:
- ESP32 Board 3D (the viewer): https://claude.ai/artifact/PA9KxEwLauf2f4hbEA4hXj
- ESP32 Teardown Bench (light): https://claude.ai/artifact/9FyemEmUVTfbaGpiK4m9nv
- ESP32 Teardown Bench Dark: https://claude.ai/artifact/CUc91fygkhLBHPaVey17a1

---

## 2. What happened with Blender (and why we stopped)

Recorded so it is not repeated blindly.

### 2.1 How the Blender route works
```
Claude Desktop ⇄ MCP server (Python, run by uv) ⇄ TCP socket ⇄ Blender add-on ⇄ Blender's bpy API
```
The plug-in is only a messenger. **Blender must be installed and running** with the add-on's server started, or nothing happens. There is no shared document in the cloud, as there is with Sheets: Claude drives Blender on the laptop.

### 2.2 Steps taken
1. Installed the **Blender** plug-in (Blender Lab, v1.0.1) from Claude Desktop → Plugins.
2. Installed Blender **5.3.0** (the plug-in needs 5.1 or newer) from the official `.tar.xz` into `~/Applications`, with a link at `~/.local/bin/blender`.
3. **The plug-in failed to start.** The log showed `Failed to build cffi==2.0.0`, `Python.h: No such file`, and `Package 'libffi' not found`.
   - Cause: the plug-in's `uv` picked Fedora's system **Python 3.15**. Ready-made builds (wheels) of `cffi`, `pydantic-core`, `rpds-py` and `pyyaml` did not exist for 3.15, so `uv` tried to compile them, which needed C headers and even Rust.
   - Fix that worked: give `uv` a private Python 3.12:
     ```bash
     ~/.config/Claude/uv-runtime/uv-0.9.7-linux-x64/uv python install 3.12
     mkdir -p ~/.config/environment.d && echo 'UV_PYTHON=3.12' > ~/.config/environment.d/uv.conf
     ```
     The plug-in then started without a log-out.
4. The add-on install step on `lab.blender.org/mcp-server` is "drag the Install link into Blender **twice**": the first drop adds the repository, the second installs the add-on. The fallback is to download the zip and use *Install from Disk*.
5. **Abandoned:** Blender lagged badly on 8 GB of RAM.

### 2.3 Full clean-up (everything was undone)
```bash
pkill -x blender
rm ~/.local/bin/blender
rm -rf ~/Applications/blender-*-linux-x64 && rmdir ~/Applications
rm ~/Downloads/blender-*-linux-x64.tar.xz
rm -rf ~/.config/blender
rm ~/.config/environment.d/uv.conf
~/.config/Claude/uv-runtime/uv-0.9.7-linux-x64/uv python uninstall 3.12
~/.config/Claude/uv-runtime/uv-0.9.7-linux-x64/uv cache clean
```
Plus: Claude Desktop → Plugins → Blender → ⋯ → Uninstall. Nothing was installed with `dnf`.

**Lesson:** on this laptop, do 3D work in the cloud workspace and view the results in the browser. Consider Blender again only with more RAM, or for rendering headless in the cloud (`pip install bpy`; version 5.3.0 is on PyPI, not yet tried).

---

## 3. The approach that worked

```
            CLAUDE'S CLOUD WORKSPACE (Linux)                                YOUR LAPTOP
 ┌──────────────────────────────────────────────────────┐
 │ three.js scene written as code (src/*.js)            │
 │        │ esbuild: bundle + minify into one script    │
 │        ▼                                             │
 │ inlined into an HTML template ─► one .html file ─────┼──► ~/Documents/Claude/Test_FEATURE/ESP32-3D/
 │        │                                             │       (via the device bridge: "commit files")
 │        │ headless Chrome + SwiftShader + Playwright  │
 │        ├─► screenshots → Claude checks them visually │
 │        └─► frames → ffmpeg (H.264) → .mp4 ───────────┼──► same folder
 │                                                      │
 │ same .html published as a Claude artifact ───────────┼──► link that works in any browser and on the phone
 └──────────────────────────────────────────────────────┘
```

Key ideas:
1. **The model is code.** Every part is a box, cylinder or tube at exact millimetre coordinates, so the model can be changed precisely and rebuilt in seconds.
2. **One file, works offline.** three.js is bundled and pasted into the page, so there is no CDN, no server, and no CORS problem with `file://`.
3. **One source, many outputs.** The same scene code gives the interactive page, the screenshots and the video.
4. **Claude checks its own work.** Headless Chrome renders the page, Claude looks at the screenshots, and scripts simulate real mouse use before anything is delivered.

---

## 4. Tools and versions

| Tool | Version | Role |
|---|---|---|
| three.js (npm `three`) | 0.187.0 | 3D engine: scene, meshes, PBR materials, shadows, raycasting. |
| `OrbitControls` (three addon) | same | Rotate, zoom and pan the camera (zoom-to-cursor, damping). |
| `RoomEnvironment` + `PMREMGenerator` | same | Soft studio reflections, so metals look like metal. |
| esbuild | 0.28.2 | Bundles `src/*.js` plus three.js into one minified IIFE script (~550 KB). |
| Node.js | 22 | Runs esbuild and the test scripts. |
| Google Chrome for Testing (headless) | 158 | Renders pages in the cloud. Flags: `--use-angle=swiftshader --enable-unsafe-swiftshader --ignore-gpu-blocklist` (software WebGL, no GPU). |
| Playwright | 1.63 | Drives Chrome: screenshots, frame capture, simulated mouse and keyboard. |
| ffmpeg | 6.1 | `libx264`, `-preset veryfast -crf 20 -pix_fmt yuv420p -movflags +faststart`, 30 fps. |
| Web Audio API (browser) | — | All sound effects synthesised live; no audio files. |
| Canvas 2D (browser) | — | Text labels, wood grain, mat grid and smoke-puff textures drawn at run time. |
| Claude artifacts | — | Hosting and sharing (`publish_files`). |
| Device bridge | — | Copies the finished files into the laptop folder (`device_commit_files`). |

Not used, and why: Blender (too heavy locally), CadQuery (not needed for a visual model), Electron/AppImage/.rpm/.apk (wrapping a viewer as an app adds 100+ MB for nothing; the browser and the artifact link already do the job).

---

## 5. Model specification

**Units: 1 unit = 1 mm. Y is up. The main board's top copper surface is y = 0.** The board is centred on x = 0, z = 0, with its long side along X. The USB end is at −X and the antenna end at +X.

| Part | Size (mm) and position | Notes |
|---|---|---|
| Main PCB | 55 × 28 × 1.6 | Dark (#17202b). |
| ESP32 module PCB | 25.5 × 18 × 0.8, x 9 → 34.5 | Overhangs the +X edge so the antenna has no copper under it. |
| Castellations | 13 per long side + 10 on the inner short side, 1.27 pitch | Gold, on the module edges; matching pads on the main board. |
| Metal shield (RF can) | 17.6 × 16 × 2.4, centred x 18.4 | Five thin walls (open box), "ESP32" printed on top. |
| PCB antenna | Meander, 6 runs × 5.4 mm, 0.5 mm wide | Gold on a lighter module area. |
| ESP32 chip (QFN) | 6 × 6, at (17.5, 1.5) on the module | Base, lead frame (4.4 mm paddle + 48 pads), die 3.6 × 3.6 × 0.22, 48 bond wires (quadratic Bézier tubes, r = 0.035), mould lid 6 × 6 × 0.7. |
| SPI flash | 4 × 4.9 × 1.4, SOIC-8 (8 legs) | |
| 40 MHz crystal | 3.2 × 2.5 × 0.8 | Metal lid. |
| RF matching parts | 4 × (0.6 × 1.0 × 0.4) | Near the antenna feed. |
| Module capacitors | 8 × (1.0 × 0.5 × 0.5) | |
| Micro-USB | 5.6 × 7.6 × 2.6, overhangs −X by 1 | Dark slot face. |
| USB-to-serial chip | 5 × 5 × 0.9 (QFN) | |
| Regulator | 6.5 × 3.5 × 1.6 + copper tab | SOT-223 style. |
| EN / BOOT buttons | 3.6 × 6 × 1.4 + Ø2.5 cap | Labels on the silkscreen. |
| Power LED | 1.6 × 0.8 × 0.6 | Red, emissive. |
| Board passives | 9 × 0603/0402-style blocks | |
| Pin headers | 2 rows × 19 pins, 2.54 pitch, rows 25.4 apart | Plastic strip under the board, 0.64 mm square pins 11.1 long, solder cones on top. |

Accuracy: the parts and their assembly order are real; positions, counts and sizes are simplified. Pin labels were deliberately left out to avoid printing an incorrect pinout.

---

## 6. `index.html`: viewer with exploded view

- Rotates on its own (pause button), with Top view and Reset view.
- **Explode slider**, 0–100 %, with four step buttons. Each stage moves its own group with smoothstep easing:
  - 0 → ⅓: shield lifts 16 mm.
  - ⅓ → ⅔: module lifts 12 mm, and the headers drop 8 mm.
  - ⅔ → 1: the mould lid moves up 6 and back 10, exposing the die.
- **Look inside the chip** flies the camera to the die.
- Click any part for a two-line note (22 entries, including die, bond wires, lead frame, castellations and footprint).
- Responsive layout; on narrow screens the view is shifted with `camera.setViewOffset`.
- Note: it renders continuously while it rotates, which makes the fan work. The bench pages draw on demand.

---

## 7. Teardown workbench (`workbench-dark.html` is the main one)

### 7.1 Controls
| Control | Key | Does |
|---|---|---|
| Hand | 1 | Drag a part, or the whole board, around the bench (held 8 mm up while carried). Click a part for its card. Drag empty space to orbit; right-drag or two fingers to pan; scroll or pinch to zoom. |
| Iron | 2 | Press and hold on a part: 1.0 s to melt its joints. |
| Hot air | 3 | Press and hold: 1.6 s. |
| Acid | 4 | Press and hold on the chip: 2.2 s to dissolve the mould. |
| Turn | R | Rotate the selected part 90° about the vertical axis. |
| Flip over | F | Turn the selected part upside down. |
| My view / Whole table | — | Camera presets. |
| Start over | — | Rebuild a fresh board. |
| Sound | M | Mute or unmute (remembered in localStorage). |

### 7.2 Part states
```
attached ──(right tool, held)──► loose ──(Hand, dropped on its outline)──► seated ──(right tool, held)──► attached
   │                                                                          │
   └──(acid, mould only)──► gone (cannot be undone)                           └──(Hand drag)──► loose
```

### 7.3 Removal rules (35 removable parts)
| Part(s) | Parent | Tools | Must be off first |
|---|---|---|---|
| Pin header × 2 | board | iron | — |
| Micro-USB | board | hot air | — |
| USB-to-serial chip | board | hot air | — |
| Regulator, LED, 9 passives | board | iron or hot air | — |
| EN, BOOT buttons | board | iron | — |
| ESP32 module | board | hot air | — |
| Shield | module | hot air | — |
| ESP32 chip | module | hot air | shield |
| Mould lid | chip | acid | shield |
| Flash, 4 RF parts, 8 capacitors | module | iron or hot air | shield |
| Crystal | module | hot air | shield |

- When a part does not take the chosen tool, the heat passes to the part underneath. For example, hot air on the chip's lid heats the chip.
- The wrong tool, or a part in the way, gives a soft "no" sound and an explanation.
- Every part's card shows what it is, how it is removed in real life, and its current state.

### 7.4 Re-assembly (dark bench only)
- While a part is carried within 24 mm of its home, a **teal outline** of it appears there; within **8 mm** the outline brightens.
- Dropping it there **seats** it, with position and rotation reset to home, relative to the parent's current pose. This works even if the parent board has been moved or turned.
- Holding the correct tool **solders** it back. The order rule applies in reverse: a seated or soldered shield blocks the chip and module internals.
- The counter reads "N of 35 parts off the board · M seated, not soldered".

### 7.5 Engine details worth reusing
- **Items** are three.js `Group`s with `{id, parent, info, tools, needs, state, home, size}`. Each item's pivot is re-centred on its own bounding box, so it turns and flips about itself.
- **Detach** uses `world.attach(group)`, which keeps the world transform. **Seat** re-parents the group to its parent and restores the home position and quaternion.
- **Physics-lite settling:** loose parts are sorted by height, and a 3×3 grid of downward raycasts finds the surface below each one. Parts rest on the mat or on each other, with a short eased drop.
- **Bounds:** every move is clamped so the part's bounding box stays inside the bench (light 420 × 260 mm, dark 360 × 230 mm).
- **Render on demand:** a frame is drawn only while something changes (camera, drag, heat, smoke, settling). When idle it draws **0 frames**, measured; this stopped the loud fan. Pixel ratio is capped at 1.5.
- **Pointer handling:** the page's pointer handler is registered **before** OrbitControls, so a press on a part disables orbiting for that gesture.
- **Tools as 3D objects** follow the cursor: an iron with a glowing tip, a hot-air nozzle, an acid dropper. An orange point light and smoke sprites appear while heating, and an SVG progress ring sits at the cursor.
- **Sounds** (`src/sound.js`) are made from noise buffers plus biquad filters and oscillators:
  - iron hiss with crackles, hot-air rush with fan hum, acid fizz with bubbles;
  - pick click, drop thud, melt "tink", seat click, dissolve bubbles, whoosh, "no".
  - The AudioContext starts on the first user gesture.
- **Theme switch:** `window.BENCH_THEME = 'dark'`, set in the dark HTML template, changes the mat, lighting and bench size. The rest of the code is shared.

### 7.6 Light bench (`workbench.html`)
Frozen as delivered: no re-assembly. Rebuilding it from `source/` now **would** include re-assembly, because the code is shared.

---

## 8. Rebuilding or changing the project

The `source/` folder in `ESP32-3D/` contains:
```
source/
  package.json, package-lock.json   three 0.187.0, esbuild 0.28.2 (pinned)
  build.sh                          builds out/index.html, out/workbench.html, out/workbench-dark.html
  src/app.js                        viewer with exploded view (index.html)
  src/turntable.js                  first simple model with ?record mode (used for the MP4)
  src/bench.js                      teardown workbench
  src/sound.js                      synthesised sound effects
  template.html                     page shell for the viewer
  bench-template.html               page shell for the light bench
  bench-dark-template.html          page shell for the dark bench (sets BENCH_THEME)
  tests/shot.mjs                    screenshots; "record N" captures N video frames (needs turntable build)
  tests/shot2.mjs                   screenshots of each explode stage
  tests/bench-test.mjs              scripted teardown with real mouse events (+ phone size: 390 800)
  tests/resolder-test.mjs           remove → carry away → seat → wrong tool → solder
  tests/idle.mjs                    proves the bench draws 0 frames when idle
  tests/fps.mjs                     frame rate and acid-step check
```

Build anywhere with Node.js 18+ (this works on the laptop too, and is light):
```bash
cd source && bash build.sh         # first run installs three + esbuild (~30 MB)
```
In each template, `/*BUNDLE*/` is replaced with the bundled script.

To remake the MP4 (cloud workspace, or any machine with Chrome, Playwright and ffmpeg):
```bash
npx esbuild src/turntable.js --bundle --minify --format=iife --outfile=dist/bundle.js
# inline into template.html as out/index.html, then:
node tests/shot.mjs record 240
ffmpeg -framerate 30 -i frames/f%04d.png -c:v libx264 -preset veryfast -crf 20 -pix_fmt yuv420p -movflags +faststart out/turntable.mp4
```
The test scripts import Playwright from `/opt/npm-tools/node_modules/playwright` and use Chrome at `/usr/bin/google-chrome` (cloud workspace paths); change both on another machine.

---

## 9. Testing method

1. Build, then open the page in headless Chrome with SwiftShader.
2. Screenshot at 1280×760 and 390×800 (phone); Claude inspects each image.
3. Run scripted real-mouse sessions: hold tools on parts, drag to screen positions projected from 3D coordinates, check states, counters and messages.
4. Fail on any page error or console error.

Caveat: software WebGL runs at about 4 fps, so timings use real elapsed time (capped at 1 s per frame), and smoothness can only be judged on the real laptop. Sound can be checked for errors but not heard.

---

## 10. Problems met and fixes (quick reference)

| Problem | Fix |
|---|---|
| Blender plug-in would not start (`cffi` build failed on Python 3.15) | `uv python install 3.12` plus `UV_PYTHON=3.12` in `~/.config/environment.d/uv.conf` |
| Blender too heavy for 8 GB of RAM | Moved all 3D work to the cloud workspace and the browser |
| Separate model file would not load from `file://` (CORS) | Build geometry in code, and inline three.js into the HTML |
| Phone view cut off or covered by panels | Camera distance scaled by aspect ratio; `setViewOffset`; panels re-laid out under 760 px |
| Chip hidden under its own lid, so it could not be heated | Heat passes to the parent part when the touched part does not take that tool |
| Mat and table flickered (z-fighting) | Table top lowered 0.8 mm below the mat |
| SVG progress ring would not hide (`hidden` is not supported on SVG) | Wrapped it in a `<div>` |
| Laptop fan loud | Render on demand; pixel ratio capped at 1.5 |
| Title unreadable in dark theme | Title placed on a solid panel |
| Toast covered the toolbar | Moved below the second button row |

---

## 11. Starting the main project: what to tell Claude

Copy this, adjusting the bracketed parts:

> Read `project-details.md` (from my ESP32 test project). Use the same approach: build in your cloud workspace with three.js bundled by esbuild into single offline HTML files, check with headless Chrome screenshots and scripted tests, then save the files to [folder] and publish them as artifacts. Do not install anything on my laptop (Fedora, 8 GB RAM). Draw only on demand to keep the fan quiet, and use the dark theme like `workbench-dark.html`. The subject is [what to model], with these interactions: [explode / teardown / re-assembly / animation / video].

Good next steps already discussed:
- A breadboard scene: the board plugged in, an LED wired to a GPIO pin, and the LED blinking. This would join 3D work to embedded study.
- Pin labels from a verified pinout, and signals animated along the SPI flash bus or the USB → UART → ESP32 path.
- Any layer of the board (bond wires and pads, the flash and its bus, the crystal and clocks, the die) studied from first principles, with the model growing alongside.
