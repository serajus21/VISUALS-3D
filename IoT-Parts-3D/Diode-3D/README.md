# Diode-3D

An interactive 3D explorer of the **diode**, beginning with the **light-emitting diode**: from the
circuit on your breadboard, through the 5 mm package and the chip, down to the PN junction, the
quantum wells and the crystal's atoms. Part of **IoT-Parts-3D**; same controls and accuracy badges
as ArduinoUno-3D and M1-3D. Zener, laser and other diodes will join later.

## Run it (Fedora)

```bash
cd ~/Documents/IoT-Parts-3D/Diode-3D
./run.sh            # then open http://localhost:8500
./run.sh --phone    # also reachable from a phone on the same Wi-Fi
```

`run.sh` starts Python's built-in web server (`python3 -m http.server`). The page needs a server
rather than a double-click because browsers refuse to load JavaScript modules from `file://`
addresses. Everything (three.js included) is in this folder: no internet needed.

## Build status

| Step | Content | Status |
|---|---|---|
| 1 | Shell, engine, diode registry; Level 0: the circuit (Uno, resistor, LED, breadboard and its clips), live current solver, I-V curve and load line | **built** 11 Dec 2026 |
| 2 | Level 1: the 5 mm package (lens, cup, wires, light rays, clear vs diffused); Level 2: the die (true layer stacks, one wire vs two, current spreading, escape cone) | **built** 11 Dec 2026 |
| 3 | Level 3: the junction: live band diagram, I-V, bias slider, homo / double hetero / quantum wells, five acts | **built** 11 Dec 2026 |
| 4 | Level 4: the quantum well (allowed levels, indium and width, droop); Level 5: the crystal (wurtzite GaN, zincblende AlGaInP, dopants, hydrogen, recombination) | **built** 11 Dec 2026 |
| 5 | Two journeys, Tour, History, Space notes on every level, Slow motion, five bench sketches (`sketches/`), phone check | **built** 11 Dec 2026 |
| + | RAM-3D improvements: sound effects, draggable panel divider, full screen, slow spin, filled sliders, opening animation, icon toolbar that tightens as the view narrows | **added** 16 Dec 2026 |

## The circuit level (step 1)

Your bench as you described it: Uno pin 13, a 220 Ω resistor, the LED and ground, on a 400-point
breadboard. The panel at the top left of the view is live:

- **Pin 13** HIGH or LOW.
- **Resistor**: none, 100 Ω to 10 kΩ. The current, the voltages, the power and the LED's glow are
  solved from the LED's real I-V curve. The small graph shows the curve, the "load line" of the pin
  and resistor, and the operating point where they cross.
- **LED**: forward or turned round (a diode is a one-way valve).
- **Show**: conventional current (red dots) or the electrons themselves (blue, the other way).

X-ray (X) or Explode (E) the breadboard to see the metal clips; the ones carrying your current turn
red. The chip switch at the top right changes the LED: red AlGaInP, blue InGaN, white, or the older
GaAsP red.

## The 5 mm package (step 2)

The LED opened: lens and flange (with the flat), the cathode's anvil and reflector cup, the anode's
post, the die glued in the cup and its 25 µm gold wire (two wires for a blue chip on sapphire; the
switch offers the one-wire SiC chip too). The panel at the top left traces light rays out of the die,
off the cup and through the dome, for a clear or a diffused lens. White shows the yellow phosphor.

## The die (step 2)

The chip in micrometres, layer by layer, for the chosen colour. Thin layers are drawn stretched by
default ("True scale" shows the honest proportions); every label gives the true thickness. Show the
**current** (how it spreads from the pad) or the **escape cone** (how little light can leave a flat
chip). Double-click a layer near the middle to go to the junction.

## The junction (step 3, the centrepiece)

The die's stack on the left; on the right a live energy-band diagram, the I-V curve and a bias
slider from −5 V to the chip's rated current. Electrons (blue dots) and holes (red rings) travel,
meet and release photons. Compare homojunction, double heterostructure and quantum wells (✦ marks
the chip's real structure), and add defects to see heat win over light. The side panel's five
buttons play the acts: the junction forms, zero bias, forward bias, reverse bias, heat versus light.
The current is computed from the datasheet-anchored model; the band shapes are Illustrative.

## The quantum well (step 4)

Three InGaN wells between GaN barriers, drawn monolayer by monolayer, with the electron-blocking
layer above. The panel solves the finite well for the electron and the hole: drag the indium share
and the width and watch the levels, the wavefunctions and the colour. The lower chart is the ABC
model of efficiency, showing "droop" as the current rises.

## The crystal (step 4)

About two thousand atoms of wurtzite GaN (blue) or zincblende AlGaInP (red), built from the real
lattice constants, with indium in the well, one silicon donor and one magnesium (or zinc) acceptor.
An electron meets a hole and a photon leaves. "As grown (H)" shows the hydrogen that made p-type GaN
impossible until 1989.

## Journeys, tour, history, bench (step 5)

- **➜ Electron journey**: one electron from the ground rail to a photon in your eye, ten stops.
- **◐ Why this colour?**: atoms, band gap, E = hc/λ, the colour you see; red, blue, then white.
- **◎ Tour** of every level, **❦ History** from 1907 to the 2014 Nobel Prize.
- **✦ Space notes** (key P) on every level; **◔ Slow** runs the animations at a quarter speed.
- **Try it on your bench**: a box on each level, and five sketches in `sketches/` (see its README).

## Controls

Left-drag turns the view, right-drag pans, wheel zooms. Click a part to read about it; double-click
to go inside. Keys: E explode, F flip, X X-ray, S section, L labels, P space notes, R reset,
I / M / T inspect / move / rotate, O spin, Z full screen (Esc leaves), V sound on or off,
Backspace up a level.

Drag the thin divider between the model and the panel to make the panel wider or narrower; your width
is remembered, and a double-click on the divider restores the default. The model turns slowly by
itself; it pauses while you handle it or while a card is open, and resumes 3 s after you let go.

See DESIGN.md for the plan and SOURCES.md for where every number comes from.
