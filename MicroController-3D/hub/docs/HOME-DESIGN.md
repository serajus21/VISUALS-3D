# MicroController-3D home page: design

Status: **revision 2 (soft charcoal), awaiting approval**. Mockup: `home-mockup.png` (rendered from a working prototype, 1600 px wide; the ESP32 is shown hovered).
It follows the same pattern as the Components-3D home page, but in its **own colours**: a soft, clean, neutral charcoal with no blue cast (page #131416, panels #1a1b1e, hairlines #26282c), quiet grey text, and one gentle mint accent (#b9d7cc). The bench mat is a matte graphite, and the card pictures have their blue backdrop turned to neutral grey.

## Layout
1. **Top bar**: a small **‹ VISUALS·3D** pill that leads back to the central front page, then the brand "MicroController-3D", then pills for the three explorers.
2. **Hero, live 3D scene**: a dark cutting mat with a 10 mm grid, and the three boards on it at their **true relative sizes**: the Uno (68.6 × 53.4 mm), the ESP32-DevKitC (54.4 × 27.9 mm) and the Blue Pill (53 × 22.9 mm). Each main chip is lifted off its board in an exploded view (the ATmega328P out of its socket, the WROOM-32 module off the DevKitC, the LQFP-48 STM32 off the Blue Pill), with dashed lines down to where it sits.
   - You can drag to turn and scroll to zoom. Hovering a board lights it and its card; clicking opens its explorer.
   - An Exploded / Assembled switch (or the E key) seats the chips and lifts them again.
3. **The three explorers**: three cards, each with a picture from the explorer, its status, one guiding question, its levels, its journeys and "Open explorer ›". Keys 1 to 3 open them.
4. **Foot**: a **side-by-side table** (core, clock, program memory, RAM, logic level, radio; figures from the makers' datasheets), the accuracy key, and how to run it.

## Files (all new; the three explorer folders are not touched)
```
MicroController-3D/
  index.html
  hub/  hub.css, hub.js, still.jpg, thumbs/, run.sh, docs/
  ArduinoUno-3D/  ESP32-3D/  STM32-3D/
```
Three.js is borrowed from `ArduinoUno-3D/vendor` (no second copy). The page reuses the Components hub's code, including its phone layout, with a new scene.

## Launcher and ports
- `./hub/run.sh` serves the page at **http://localhost:8280** (the 82xx range belongs to microcontrollers). It also starts the Uno on 8200, the ESP32 on 8201 and the STM32 on 8202, so the links between them keep working.

## Changes to the central front page (VISUALS-3D)
- The MicroController collection will open this page (`MicroController-3D/`) instead of the Uno directly, with the caption "3 explorers · Uno, ESP32, STM32".
- `_unified-data/run.sh` will also start ports 8201 and 8202.
- Its 3D model stays the same: the Uno.

## A question
Components-3D's home page has no link back to the front page yet. Should I add the same small "‹ VISUALS·3D" pill there, so the two collection pages match? It is one line in its `index.html` and a few lines of CSS.
