# Diode-3D: Design (the light-emitting diode first; zener, laser and others later)

Status: **approved 11 December 2026** with all three recommendations (red and blue from the start with white as a phosphor switch; the junction level as centrepiece; the bench sketches). Build step 1 (shell, engine, registry, circuit level) done the same day; steps 2 (package, die), 3 (junction), 4 (quantum well, crystal) and 5 (journeys, tour, history, bench sketches) also on 11 December 2026. Port changed to 8500 at your request. Not built from section 5.8: a separate "Band view" button (the band diagram lives on the junction level instead).
Date: 11 December 2026
Family: the first model in **IoT-Parts-3D**. Same look, controls, accuracy badges,
Tour, History and optional Space notes as ArduinoUno-3D and M1-3D, so that
everything you learnt there carries straight over.

Mockups: `design/mockup-package-level.png` (Level 1, the 5 mm LED exploded, red
AlGaInP) and `design/mockup-junction-level.png` (Level 3, the blue InGaN die stack
beside a live energy-band diagram, I-V curve and bias control).

---

## 1. Purpose, and three gentle corrections

You place an LED on the breadboard, run one leg through a resistor to pin 13 and the
other to ground, and it lights. This model opens that small plastic bullet layer by
layer until you can see the single event that makes the light: **an electron falling
into a hole inside a crystal layer a few nanometres thick, and giving its lost energy
away as one particle of light (a photon)**.

> **An LED is a one-way valve for current, made of two kinds of crystal pressed
> together. Where they meet, electrons and holes cancel one another, and the energy
> each pair releases leaves as light whose colour is fixed by the crystal itself.**

If I may offer three corrections at the outset, since the model is built to make them
visible:

1. **An LED does not descend into millions of repeated cells, as RAM does.** RAM is a
   *repetition* (billions of identical one-bit cells). An LED is a *single device*: one
   junction, stretched across the whole chip. Its depth is therefore not "more cells"
   but **thinner layers and then atoms**: package, chip, layer stack, quantum wells a
   few nanometres thick, and finally the crystal lattice and the individual dopant
   atoms. The descent is just as deep; it is simply a different shape.
2. **The light does not come from the whole chip.** The chip is about 0.25 mm across,
   but light is born only in an **active layer well under 1 micrometre thick**
   (Typical). Everything else is there to carry current to it and to let the light out.
3. **"The big flag inside is the cathode" is a habit, not a rule.** Most 5 mm LEDs put
   the die in a cup on the cathode lead, but some makers reverse it. The datasheet, the
   **shorter leg** and the **flat on the rim** are the reliable marks; the model says so
   wherever polarity appears.

And one engineering truth that the circuit level makes vivid: **the resistor is not a
decoration**. An LED's current rises *exponentially* with voltage, so without
something to limit it, a small change of voltage gives a very large change of current.

---

## 2. Facts the model is built on

Badges, as before:

- **Standard**: a manufacturer's datasheet, a published specification, or established
  textbook physics (for example E = hc/λ).
- **Typical**: measured, photographed or reported for typical devices by independent
  sources (research papers, teardowns, textbooks describing common practice).
- **Illustrative**: not published, or simplified; drawn plausibly and labelled so.

The proper sources for each line are gathered in SOURCES.md during the build; the ones
already consulted for this proposal are listed in section 10.

### 2.1 The 5 mm ("T-1¾") package (Typical; exact dimensions Standard per datasheet)

| Part | What it is | Why it is there |
|---|---|---|
| **Epoxy lens** | clear or tinted (diffused) epoxy, 5.0 mm diameter, cast around everything | holds the parts, protects the die from moisture, and its domed top **focuses** the light into a beam (the "viewing angle" in the datasheet, often 20 to 35°) |
| **Flange (rim)** | 5.8 mm ring at the base, with a **flat** on the cathode side | a polarity mark and a stop when pushed into a panel |
| **Cathode lead + anvil** | the shorter leg; its top is a broad plate pressed into a **reflector cup** | the die sits in the cup; the cup's polished walls turn sideways light upwards |
| **Anode lead + post** | the longer leg; its top is a small post | receives the bond wire |
| **Die attach** | silver-filled conductive epoxy under the die | holds the die and makes the cathode contact (Vishay: "the cathode contact is made through the conductive adhesive") |
| **Bond wire** | gold, about 25 µm (a third of a hair) | carries current from the post to the top contact of the die |
| **Die (chip)** | roughly 0.2 to 0.3 mm square for indicator LEDs | where the light is made |
| Leads | about 0.5 mm square, 2.54 mm apart (breadboard pitch), about 25 mm long | |

A detail the model shows with the colour switch: a **blue (InGaN) die on sapphire needs
two bond wires**, because sapphire does not conduct, so both contacts must be on the top
of the chip. A **red (AlGaInP) die on a conducting substrate needs only one**, because
current can leave through its underside into the cup.

### 2.2 Electrical facts (Standard: datasheets of real parts)

| Property | Red, GaAsP on GaP (Kingbright L-7113ID) | Red, AlInGaP (American Opto Plus L-5V3MET) | Blue, InGaN (reference part chosen at build) |
|---|---|---|---|
| Peak wavelength | 627 nm | 630 nm | about 465 nm |
| Forward voltage at 20 mA | 2.0 V typ, 2.5 V max | about 2.2 V typ, 2.6 V max | about 3.0 to 3.4 V |
| Max continuous current | 30 mA | 30 mA | typically 30 mA |
| Peak current | 160 mA (1/10 duty, 0.1 ms) | 120 mA (1/10 duty) | |
| Reverse voltage limit | 5 V | 5 V | typically 5 V |
| Viewing angle | 20 to 30° (lens dependent) | 35° | |

Note how the two red parts differ in material: "a red LED" is not one thing. Which chip
your own kit LED holds is **not printed on it**; that is decision 1 below.

### 2.3 The circuit you build (Standard arithmetic; pin voltage Typical)

- Uno pin 13 at 5 V, a 220 Ω resistor, a red LED with Vf about 2.0 V:
  I = (5.0 − 2.0) / 220 ≈ **13.6 mA**, well under the 20 mA recommended and 40 mA
  absolute maximum per pin (ATmega328P, as in ArduinoUno-3D).
- In truth the pin itself sags slightly under load (its output transistor has
  resistance), so the real current is a little lower. The model shows both.
- **Every 20 mA is 1.25 × 10¹⁷ electrons per second** (20 × 10⁻³ / 1.602 × 10⁻¹⁹).
  At best, each electron gives one photon.

### 2.4 Inside the die: two families (Typical, research literature and textbooks)

**Red / orange / yellow: AlGaInP on GaAs**
- (Al_x Ga_1−x)_0.5 In_0.5 P, grown on a gallium arsenide (GaAs) substrate whose atoms
  are spaced exactly right for it ("lattice matched"). Changing the aluminium fraction
  x tunes the colour from red to yellow-green.
- Stack: GaAs substrate, often a **Bragg mirror** (alternating layers that reflect light
  that would otherwise be absorbed by the dark GaAs), n-cladding, **active region**
  (quantum wells), p-cladding, a thick transparent **GaP window** that spreads current
  sideways and lets light out of the sides. Exact layer thicknesses for a given kit LED
  are not published: Illustrative within published ranges.
- Older, cheaper reds use **GaAsP on GaP** (the Kingbright part above): a simpler
  junction, lower efficiency. The model offers it as the historical comparison.

**Blue / green / white: InGaN on sapphire** (a published example, Wang et al., 2017)
- Sapphire substrate (Al₂O₃), undoped GaN buffer, **n-GaN** (silicon-doped, 10¹⁹ per cm³),
  a strain-relief superlattice, **8 quantum wells** of In₀.₂Ga₀.₈N 2.5 nm thick between
  GaN barriers 8 nm thick, a **p-AlGaN electron-blocking layer** (Al₀.₁₆Ga₀.₈₄N, 20 nm),
  **p-GaN** (magnesium-doped, about 100 nm), a transparent **ITO** contact, and metal pads.
- The n-contact sits on a step etched down through the p-layers: the reason for two wires.
- **White** LEDs are blue LEDs coated with a yellow **phosphor** (cerium-doped YAG): part
  of the blue is absorbed and re-emitted as yellow, and blue plus yellow look white to
  the eye (Standard, Nobel Committee background).

### 2.5 The physics (Standard, textbook)

| Idea | In one line | Real-world meaning |
|---|---|---|
| Band gap E_g | the energy an electron must gain to leave its bond and move freely | the "height of the step"; set by the material |
| Photon energy | E = hc / λ, so **λ (nm) ≈ 1240 / E (eV)** | a 2.0 eV gap gives about 620 nm (red); 2.7 eV gives about 460 nm (blue) |
| Doping | a few foreign atoms per million replace host atoms | silicon on a gallium site gives a spare electron (n-type); magnesium gives a missing one, a hole (p-type) |
| Depletion region | where n meets p, electrons and holes cancel, leaving fixed charged atoms and an electric field | the "valve": it opposes current until enough voltage is applied |
| Forward voltage | roughly E_g / e plus losses in resistance | why blue LEDs need about 3 V and red about 2 V |
| Quantum well | a layer thinner than an electron's wavelength, with a smaller band gap | traps electrons and holes together so they meet and recombine |
| Escape cone | light inside the chip leaves only if it strikes the surface steeply enough: sin θ_c = n_outside / n_chip | GaN (n ≈ 2.4) into epoxy (n ≈ 1.5): θ_c ≈ 39°; most light is trapped unless the chip is shaped (derived) |

### 2.6 The crystals (Standard: Ioffe Institute semiconductor database)

- **GaN: wurtzite** (hexagonal) crystal, a = 3.189 Å, c = 5.185 Å; band gap 3.4 eV.
- **GaAs and AlGaInP: zincblende** (cubic), GaAs a = 5.653 Å.
- A 2.5 nm InGaN well is therefore only about **ten atomic layers** thick
  (2.5 nm ÷ 0.26 nm per Ga–N layer; derived). The model lets you count them.

---

## 3. The levels (drill-down path)

Double-click descends; the breadcrumb returns:
`Circuit > 5 mm package > Die > Junction > Quantum well > Crystal`

### Level 0: The circuit on the breadboard
- Your bench as you described it: Uno pin 13, a 220 Ω resistor, the LED, ground, on a
  breadboard, all to true size.
- **Inside the breadboard** (exploded): the spring-metal clips under each row of five
  holes and the long power rails, so you see why a leg in a row is "connected".
- **Live numbers**: a resistor slider (100 Ω to 1 kΩ) and a pin-voltage readout;
  current, LED voltage, brightness and power are recalculated from the LED's real I-V
  curve. Remove the resistor and the model shows the current racing past the pin's
  limit (shown, not recommended).
- **Current flow** shown both ways: conventional current (anode to cathode) and the
  actual electrons (the opposite direction), a common source of confusion.
- Link: "Open ArduinoUno-3D at pin PB5" for what happens on the other side of the wire.

### Level 1: The 5 mm package (mockup 1)
- Every part in 2.1, modelled to true size; lens transparent in X-ray.
- **Exploded view**: lens lifts off, die and bond wire rise out of the cup, the leads
  separate.
- **Cross-section**: a vertical cut through the lens shows the cup, the die and the
  wire loop as in a microscope section.
- **Light paths**: rays leave the die, reflect from the cup, refract at the dome;
  a switch compares a **clear** lens (narrow beam) with a **diffused** one (wide glow).
- An inset at 40× shows the die and the ball bond to scale.

### Level 2: The die (chip)
- The chip as a 3D block with its real layer stack, for the chosen colour
  (2.4): one bond wire for red, two for blue; the GaP window or ITO on top.
- **Current spreading**: current shown entering the top contact and spreading sideways
  (why the window or ITO exists; why the light is weaker under the opaque pad).
- **Light extraction**: rays inside the chip, the escape cone, total internal
  reflection; why chips are thinned, shaped or roughened.

### Level 3: The junction (centrepiece, mockup 2)
- The layer stack beside a live **energy-band diagram** (2D, drawn to the same
  position axis), the **I-V curve**, and a **bias slider** from reverse to forward.
- **Acts**: (1) the junction forms: electrons diffuse from n to p, holes from p to n,
  the depletion region and its electric field appear; (2) zero bias: balance;
  (3) forward bias: the barrier lowers, carriers flood in, recombine, photons leave;
  (4) reverse bias: the barrier grows, almost no current (this is where the zener will
  later continue the story); (5) **heat versus light**: radiative and non-radiative
  recombination (at a crystal defect, energy goes into vibration, that is, heat).
- A switch compares **homojunction**, **double heterostructure** and **quantum wells**,
  showing why each step trapped carriers better and made LEDs brighter.

### Level 4: The quantum well
- A few nanometres of the active region: wells and barriers as atomic layers.
- The energy levels allowed inside a well (the "particle in a box" idea, explained
  from first principles), and why **more indium means a smaller gap and a longer
  wavelength** (blue to green).
- The electron-blocking layer stopping electrons that overshoot.
- Efficiency in plain terms: of 100 electrons, how many make a photon inside (internal
  efficiency) and how many photons escape (extraction); "droop" at high current
  (Typical).

### Level 5: The crystal
- Ball-and-stick lattice, a few thousand atoms (instanced, light on your laptop):
  **wurtzite GaN** for blue, **zincblende AlGaInP** for red, with a switch.
- **Dopant atoms**: a silicon atom on a gallium site with its spare electron; a
  magnesium atom with its missing one (a hole), and the story of hydrogen blocking
  magnesium, which held back blue LEDs for decades.
- **Recombination at atomic scale**: an electron wandering in the conduction band
  drops into a broken bond (the hole); the bond is repaired and a photon leaves.
- An InGaN well shown as its actual ten or so atomic layers, with indium atoms
  scattered at random among the gallium (alloy; the exact arrangement is Illustrative).

---

## 4. Cross-level tools

### Journey 1: "One electron, from the ground rail to a photon in your eye"
Ground rail > breadboard clip > cathode leg > cup > silver epoxy > substrate (red) or
second bond wire and n-pad (blue) > n-layer > into a quantum well > meets a hole that
came in from the anode side > recombines > photon > escape cone > reflector > lens >
your eye. Each step names the speed, distance and time at that scale.

### Journey 2: "Why this colour?"
The material's atoms > their bonds > the band gap > E = hc/λ > the wavelength > the
colour the eye sees. Run for red, then blue, then white (blue plus phosphor).

### Try it on your bench (Uno and Fedora laptop, all safe)
1. **Measure Vf** of a red and a blue LED with a multimeter (diode mode) and compare
   with 1240 / λ.
2. **Draw your LED's I-V curve** with the Uno: a resistor, the ADC on A0 and A1, a short
   sketch, and the Serial Plotter. The model overlays your numbers on its curve.
3. **Estimate Planck's constant** from the voltage at which several colours just begin
   to glow (a classic experiment; the model explains why it is approximate).
4. **An LED as a light sensor**: reverse-bias it, let it discharge, time it (an LED is
   also a weak photodiode).
5. **PWM brightness** on pin 9, linked to ArduinoUno-3D's timer level.

### Guided tour, History, Space notes
- **Tour**: about ten stops, from the breadboard to the atom.
- **History**: H. J. Round sees light from carborundum (1907); Oleg Losev (1920s);
  infrared GaAs LEDs at Texas Instruments (1961 to 1962); Nick Holonyak's visible red
  (General Electric, 1962); GaP red and green (late 1960s); Akasaki and Amano's
  high-quality GaN with an AlN buffer (1986) and the first p-type GaN (1989);
  Nakamura's annealing (1992) and bright blue InGaN (1993 to 1994); the 2014 Nobel
  Prize; white LEDs and modern lighting.
- **Space notes**: LEDs inside **optocouplers** (light-coupled isolators, common in
  spacecraft power systems) are damaged by protons that knock atoms out of place
  ("displacement damage"), so the light output fades. NASA traced optocoupler failures
  on the **TOPEX/Poseidon** satellite, after about two years in orbit, to exactly this
  (Johnston and Rax); **double-heterostructure** LEDs degraded about ten times less
  than simple diffused ones. So the very structure you study at Level 3 is also a
  radiation-hardening choice. Marked as background knowledge.

---

## 5. Interactions (identical to the sister models)

1. Orbit / zoom / pan with mouse, touchpad or stylus.
2. Grab and move any part; rotate freely; flip to see the underside.
3. Explode slider: assembled to fully exploded, animated.
4. Double-click to dive in; Backspace or breadcrumb to rise.
5. Hover shows a name; click opens the side panel: what it is, why it exists,
   real numbers, badge.
6. Cross-section, X-ray, labels, reset; the same keys as before (E, F, X, S, L, P, R,
   I / M / T).
7. Header switches: **diode type** (LED now; Zener, Laser and others greyed until
   built) and **chip** (Red AlGaInP / Blue InGaN / White; GaAsP as the historical red).
8. New for this model: **Band view** (shows the energy-band diagram beside any level
   where it applies) and **Slow motion** (electrons and photons at a visible speed).

---

## 6. Visual style

- Same dark slate background, lighting, side panel and typography as the samples.
- Real materials: transparent tinted epoxy, silver-plated leads, gold wire, the dark
  GaAs and clear sapphire substrates.
- Shared colour code: **electrons = blue**, **holes = red outline**, **photons = the
  actual colour of the light**, **conventional current = red**, **electric field =
  violet**; n-type layers blue, p-type layers red, active layers cyan.

---

## 7. Technology and performance (8 GB laptop, Fedora)

- Plain HTML + JavaScript, three.js r187 vendored (copied from the samples), no build
  step, no internet.
- One level in memory at a time; instancing for atoms, breadboard clips and particles;
  the band diagram and I-V curve are light 2D SVG.
- Run: `cd ~/Documents/IoT-Parts-3D/Diode-3D && ./run.sh`, then open
  **http://localhost:8500** (a new port range, 85xx, for IoT-Parts-3D, so every earlier
  explorer can run at the same time). `./run.sh --phone` for your phone.

---

## 8. File layout, designed to grow (zener, laser and more)

The physics a zener or laser diode shares with the LED (the circuit bench, the PN
junction, band diagrams, crystals) lives in `js/shared/`; each diode type adds only
what is its own.

```
IoT-Parts-3D/
  Diode-3D/
    DESIGN.md  README.md  SOURCES.md  index.html  run.sh
    design/                        mockups and step screenshots
    css/style.css  css/phone.css
    js/main.js  js/engine.js  js/journey.js  js/phone.js
    js/shared/                     used by every diode
      circuit.js  junction.js  bands.js  iv.js  crystal.js  kit.js  common.js
    js/diodes/
      registry.js                  the list of diode types and their levels
      led/   data.js  package.js  die.js  well.js  acts.js
      (later) zener/  laser/  ...  each with its own data.js and levels
    sketches/                      the Arduino sketches for "Try it on your bench"
    vendor/three/
```

Adding the zener later means: one new folder, one line in `registry.js`, and new acts
for the shared junction level (reverse breakdown, tunnelling). The laser adds a cavity
and mirror level and "stimulated emission" acts on the same junction.

---

## 9. Build plan after approval (I shall ask before each step)

1. Shell, engine and Level 0 (circuit and breadboard, live current).
2. Level 1 (package) and Level 2 (die) for red and blue; white as phosphor.
3. Level 3 (junction, band diagram, I-V, acts): the centrepiece.
4. Level 4 (quantum well) and Level 5 (crystal, dopants, recombination).
5. Journeys, Tour, History, Space notes, bench sketches, phone layout check, SOURCES.md
   complete with every number traced.

Each step ends with a working index.html for you to try.

---

## 10. Sources consulted for this proposal (full SOURCES.md at build)

- Kingbright L-7113ID datasheet (GaAsP/GaP red, 627 nm, 2.0 V typ / 2.5 V max at 20 mA,
  30 mA, 160 mA peak, 5 V reverse).
- American Opto Plus L-5V3MET datasheet (AlInGaP red, 630 nm, 2.2 / 2.6 V, 30 mA, 35°):
  https://led.det.polito.it/datasheet/led.pdf
- Vishay, "LED component construction" (Doc. 80094): reflector tray, conductive adhesive
  as cathode contact, gold wire to the anode: https://www.vishay.com/docs/80094/compnent.pdf
- SparkFun, "How LEDs are made" (moulding, curing, lead cutting, cathode shorter):
  https://learn.sparkfun.com/tutorials/how-leds-are-made
- H.-C. Wang et al., *Nanoscale Research Letters* 12 (2017), DOI 10.1186/s11671-017-2359-3
  (the InGaN/GaN layer stack in 2.4): https://pmc.ncbi.nlm.nih.gov/articles/PMC5680389
- E. F. Schubert, *Light-Emitting Diodes* (Cambridge University Press), chapter 4
  (heterostructures, quantum wells, electron-blocking layer):
  https://sites.ecse.rpi.edu/~schubert/Light-Emitting-Diodes-dot-org/chap04/chap04.htm
- Royal Swedish Academy of Sciences, Scientific Background on the Nobel Prize in
  Physics 2014 (history, AlN buffer 1986, Mg activation 1989 and 1992, InGaN, white
  LEDs): https://www.nobelprize.org/uploads/2018/06/advanced-physicsprize2014-2.pdf
- Ioffe Institute, GaN basic parameters (wurtzite, a = 3.189 Å, c = 5.185 Å):
  https://www.ioffe.ru/SVA/NSM/Semicond/GaN/basic.html
- Wikipedia, "Light-emitting diode" (colour/material table, history overview).
- A. H. Johnston and B. G. Rax, "Proton damage in linear and digital optocouplers"
  (NASA/JPL; TOPEX/Poseidon, DH versus diffused LEDs):
  https://ntrs.nasa.gov/api/citations/20000056254/downloads/20000056254.pdf

**Still to be verified during the build** (I shall not present these as fact until I
have a source): the exact package drawing dimensions of a named reference part; a
blue InGaN reference datasheet; the AlGaInP layer thicknesses (Gessmann and Schubert
2004 is the intended source); M. George Craford's yellow LED date; Nichia's first
white LED date.

---

## 11. Decisions for you

1. **Which LED is the reference**: I recommend building **both red (AlGaInP) and blue
   (InGaN) from the start, with white as a phosphor switch**. Red is the LED in your
   circuit; blue is the Nobel story and the foundation for white LEDs and, later, the
   laser diode. The alternative is red only first, which is quicker but leaves the
   most instructive contrast (one wire versus two, 2 V versus 3 V, cubic versus
   hexagonal crystal) for later. If you know your kit LED's part number, tell me and I
   shall model it exactly.
2. **Centrepiece**: the **junction level** with its live band diagram and I-V curve,
   as in mockup 2 (recommended, as it is where "why does it light?" is answered). The
   alternative is to lead with the atom-level crystal.
3. **Bench sketches**: include the five "Try it on your bench" experiments with ready
   Arduino sketches (recommended). They need only an Uno, a few LEDs and resistors.
