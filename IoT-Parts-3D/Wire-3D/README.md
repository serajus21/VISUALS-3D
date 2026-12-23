# Wire-3D

An interactive 3D explorer of the wires on your bench, from the circuit down to the atoms
(see DESIGN.md for the whole plan). "Wire" here covers wires, cables and cords. Built so far:

- **Breadboard jumper wire** ("Dupont", 2.54 mm): ends M–M / M–F / F–F; conductor stranded copper,
  solid copper, copper-clad aluminium (CCA) or copper-clad steel (CCS).
- **USB 2.0 data cable, A to B** (for the Uno R3): shielded data cable or charge-only.

Choose the wire and its variants in the drop-downs at the top right. More wires (micro-B and C
ends, ribbon, servo, magnet wire, coax, Ethernet, mains cord) are listed as "Later".

## Run it (Fedora)

```bash
cd ~/Documents/IoT-Parts-3D/Wire-3D
./run.sh            # then open http://localhost:8502
./run.sh --phone    # also reachable from a phone on the same Wi-Fi
```

`run.sh` starts Python's small built-in web server (`python3 -m http.server`) on port 8502.
A server is needed because browsers refuse to load JavaScript modules straight from files.
Everything (three.js included) is in this folder, so no internet is needed. Ctrl+C stops it.

## Levels (both wires)

Circuit › Assembly › Contact › Cross-section › Conductor › Atoms

- **Jumper**: the LED circuit with live resistance and voltage drop, and the field front in slow
  motion; the jumper taken apart; the crimp (loose / right / over-crimped) and the touch (a-spots,
  force, gold or tin, Holm's formula); four conductors cut square with a bending test; grains in one
  strand with an anneal slider.
- **USB**: one byte of an upload as a live USB packet (SYNC, NRZI, bit stuffing, CRC16, EOP) and
  then as UART; both plugs taken apart with "Plug in slowly" (power pins first); inside the Uno's
  socket and the gold-on-gold touch; the cable cut square (centrepiece) with noise and shield
  overlays, twists and spacing sliders; the pair as a transmission line, and the skin effect.
- **Atoms** (shared): the copper or aluminium crystal with its free electrons, temperature, current
  and magnified drift; and the insulation (PE or PVC) polarising under a field.

Header buttons: **➜ Journey** (one push of current for the jumper; one byte to flash for USB),
**◎ Tour**, **❦ History**, **⚒ Bench** (six experiments), **⇆ Compare** (both wires cut square
side by side). **✦ Space notes** (key P) add notes where space conditions matter.
**sketches/**: three bench sketches (see sketches/README.md).

## Keys

E explode · F flip · X X-ray · S cross-section · L labels · P space notes · R reset ·
I inspect · M move · T rotate · O spin · V sound · Z full screen · Esc deselect · Backspace up a level

Drag the bar at the side panel's left edge to widen it; double-click the bar to reset it.

## Accuracy

Every panel carries a badge: **Standard** (specification, datasheet or textbook physics),
**Typical** (common in real parts), **Illustrative** (simplified, drawn plausibly). SOURCES.md
lists where each figure comes from, and what is still unverified.
