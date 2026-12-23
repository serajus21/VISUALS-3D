# Wire-3D: Design (breadboard jumper wire and USB data cable first; more wires, cables and cords later)

Status: **approved 16 December 2026 with all recommendations; all five build steps built 16–17
December 2026** (see section 13, Build notes). Proposed 12 December 2026.
Date: 12 December 2026
Family: the third model in **IoT-Parts-3D**, after Diode-3D and Display-3D. Same look,
controls, accuracy badges, Tour, History and Space notes. Port **8502**.

The name says "wire", but the model covers the whole family: a **wire** (one
conductor), a **cable** (several insulated conductors in one jacket, such as the USB
cable) and a **cord** (a flexible cable with plugs, made to be handled, such as a
mains lead). The selector is built to take all three.

Mockups (examples of the look, not final art):
- `design/mockup-jumper.png`: a male-to-male jumper wire exploded (plastic housing,
  crimp terminal, stranded copper, insulation), with the **wire drop-down** open in the
  header.
- `design/mockup-usb-section.png`: the centrepiece of the USB cable: the cable cut
  open layer by layer (jacket, braid, foil, drain wire, the twisted data pair, the
  power pair), with the live D+/D− signal strip beneath it.
- `design/mockup-copper.png`: the shared deepest level: copper grains, then the atom
  lattice, with electrons racing at random but drifting forward only micrometres per
  second.

---

## 1. Purpose, and five gentle corrections

You push a jumper into the breadboard, or plug the USB cable into the Uno, and it
"just works". This model opens both until you can see what a wire really is:

> **A wire does not carry electrons from one end to the other in any useful time.
> It is a tube of metal already full of free electrons. When you connect it, an
> electric field spreads along it at about two thirds of the speed of light and nudges
> all of them at once; each electron creeps forward by only micrometres per second.**
>
> **A cable is a wire made to behave: insulation keeps conductors apart, twisting and
> shielding keep outside noise out, and the geometry is chosen so that fast signals
> travel along it without echoing.**

If I may offer five corrections at the outset, since the model is built to make them
visible:

1. **The code does not travel through the USB cable as code.** The cable is four plain
   wires with no chip inside (Standard: USB 2.0 cable, Chapter 6). Your laptop sends
   USB packets at 12 million bits per second over two of them. On the Uno a second
   microcontroller, the **ATmega16U2**, receives the packets and re-sends the bytes as
   ordinary serial (UART) at 115 200 bits per second to the ATmega328P, whose
   bootloader writes them into flash (Standard: Arduino Uno R3 schematic and
   `boards.txt`). The cable is the road, not the post office.
2. **Not every USB cable is a data cable.** Many cheap "charging" cables contain only
   the red and black power wires; the green and white data pair is simply missing.
   Such a cable powers the Uno but uploading fails with a "port not found" error. The
   model has this as a variant you can cut open (Typical: widely reported; to be
   confirmed with a sourced teardown at build).
3. **"Dupont wire" is a name, not a standard.** It comes from the Berg connector
   family, made by Berg Electronics from the 1950s; du Pont owned Berg from 1972 to
   1993, and the 2.54 mm crimp housings kept the du Pont name after cheap copies
   spread (Typical: M. Millman's history, below). The pins and sockets mate with a
   0.635 mm (0.025 inch) square post, the same as the Uno's header pins (Standard:
   Amphenol PV datasheet).
4. **A wire is not "zero ohms", and not every cheap wire is copper.** A 20 cm jumper
   of 26 AWG copper has about 27 milliohms (Standard: AWG table), harmless for an LED.
   But some cheap leads are **copper-plated steel or aluminium** and measure ten times
   higher (Typical: Hackaday, 2024, measured 260 mΩ in such a lead, with a magnet
   sticking to it). The model shows both, and the bench list gives the magnet test.
5. **Stranded and solid wire are not interchangeable.** Stranded wire (many thin
   strands) bends thousands of times without breaking, so it is used for flying leads.
   Solid wire (one thick conductor) holds its shape and grips a breadboard spring
   cleanly, so it is used for wires laid flat on the board. A bare stranded end pushed
   into a breadboard frays and makes poor contact; that is why jumpers have crimped
   pins.

---

## 2. Facts the model is built on

Badges, as before:
- **Standard**: a manufacturer's datasheet, a published specification (USB-IF, ASTM),
  or established textbook physics.
- **Typical**: measured, photographed or reported for typical parts by independent
  sources.
- **Illustrative**: not published, or simplified; drawn plausibly and labelled so.

### 2.1 Wire sizes: what "26 AWG" means (Standard: AWG definition, ASTM B258)

American Wire Gauge counts **drawing steps**: each larger number is the wire pulled
through one more, smaller die. That is why a *bigger* number is a *thinner* wire. The
rule is d = 0.127 mm × 92^((36 − n)/39): 36 AWG is 0.127 mm, 0000 AWG is 11.68 mm,
and every 6 gauges halves the diameter.

| AWG | Diameter | Area | Resistance (annealed copper, 20 °C) | Where you meet it |
|---|---|---|---|---|
| 20 | 0.812 mm | 0.518 mm² | 33.3 mΩ/m | power pair of a long USB cable |
| 22 | 0.644 mm | 0.326 mm² | 53.0 mΩ/m | solid breadboard hook-up wire |
| 26 | 0.405 mm | 0.129 mm² | 133.9 mΩ/m | good jumper wires (Pololu, SparkFun) |
| 28 | 0.321 mm | 0.081 mm² | 212.9 mΩ/m | USB data pair; cheap jumpers and short USB power pairs |
| 36 | 0.127 mm | 0.0127 mm² | 1.36 Ω/m | one strand of a 7-strand 28 AWG wire (Typical) |

Resistance uses the International Annealed Copper Standard, ρ = 1.7241 × 10⁻⁸ Ω·m
(Standard, IACS 1913). A stranded wire of a given gauge has roughly the same copper
area as the solid wire, split into strands.

### 2.2 The breadboard jumper wire ("Dupont wire")

| Part | What it is | Why it is there | Badge |
|---|---|---|---|
| **Conductor** | 26 or 28 AWG, **stranded**, usually 7 strands, often tin-plated copper | flexes without breaking; tin stops the copper tarnishing and helps the crimp | 26 AWG stranded copper: Standard (Pololu); strand count and plating: Typical |
| **Insulation** | PVC, about 1.2 to 1.4 mm outside diameter, colour-coded | keeps neighbouring wires from touching; colour is only for you | Typical |
| **Crimp terminal (male)** | a stamped strip of brass or phosphor bronze, folded into a 0.635 mm square pin | the pin that enters the breadboard or a female header | Standard (post size); material: Typical |
| **Crimp terminal (female)** | the same strip folded into a small box with a **spring finger** inside | grips a 0.635 mm square post | Standard: PV receptacle = brass body, beryllium-copper spring |
| **Conductor crimp** | two wings pressed round the bare strands in a B-shaped die | squeezes the strands so hard that oxide breaks and metal touches metal ("cold weld"); no solder | Standard (crimp theory); wing shape: Typical |
| **Insulation crimp** | two larger wings round the PVC | takes the pulling and bending, so the strands do not snap at the conductor crimp | Typical |
| **Locking lance** | a tiny barb punched out of the terminal | snaps behind a ledge in the housing so the terminal cannot back out | Typical |
| **Housing** | black nylon (polyamide) shell, 2.54 × 2.54 mm cross-section, about 14 mm long (1-pin) | holds the terminal, gives your fingers something to grip, sets the 2.54 mm pitch for multi-pin housings | pitch: Standard; length: Typical |
| **Plating** | gold (0.38 to 0.91 µm) or tin, over nickel | keeps the touching surfaces free of oxide | Standard (Amphenol PV); cheap clones: Typical tin or thin gold flash |

Contact resistance of a good PV connection: **under 2 mΩ** (Standard, Amphenol PV).
A breadboard contact is far worse and far more variable (tens of milliohms,
Typical: to be sourced at build).

Variants shown by the second drop-down: **male-male, male-female, female-female**;
conductor **stranded copper / solid copper (22 AWG hook-up) / copper-clad aluminium /
copper-plated steel**.

### 2.3 The breadboard contact (where the jumper ends)

Each row of five holes hides one **spring clip**: a strip of metal bent into a row of
V-shaped jaws. The pin pushes the jaws apart and their springiness presses back on it.
Clips are usually phosphor bronze or a similar copper alloy, often nickel-plated, and
accept roughly 20 to 29 AWG (Typical: manufacturer catalogues, to be pinned to one
datasheet at build). Inside the model you can lift the board's backing off and pull a
clip out, exactly as people do with a real board.

### 2.4 The USB data cable (Standard: USB 2.0 Specification, Chapter 6; secondary
sources named in section 11)

**Which cable I model first, and why.** Your Arduino Uno R3 has a **USB Type-B**
socket, so the first cable is **USB 2.0, Type-A plug (laptop) to Type-B plug (Uno)**.
ESP32 development boards use **micro-USB** (older DevKitC) or **USB-C** (newer ones).
The good news: a USB 2.0 cable has **the same four wires inside** whichever plugs are on
its ends, so only the end connectors change. They appear as an "Ends" variant
(A-to-B built first; A-to-micro-B and A-to-C next). A full USB-C cable, with its
extra CC wire and, in some cables, a tiny chip ("e-marker"), is listed for later.

| Part | Fact | Badge |
|---|---|---|
| **Four conductors** | pin 1 VBUS +5 V **red**; pin 2 D− **white**; pin 3 D+ **green**; pin 4 GND **black** | Standard |
| **Data pair** | 28 AWG, **twisted together**, characteristic (differential) impedance **90 Ω ± 15 %** | Standard |
| **Power pair** | 20 to 28 AWG, not twisted; thinner wire is allowed only in shorter cables: 28 AWG ≤ 0.81 m, 26 AWG ≤ 1.31 m, 24 AWG ≤ 2.08 m, 22 AWG ≤ 3.33 m, 20 AWG ≤ 5 m (so the 5 V does not sag too far at 500 mA) | Standard |
| **Strands** | each conductor stranded tinned copper, for example 7 × 36 AWG or 19 × 0.05 mm | Typical (cable datasheets) |
| **Conductor insulation** | polyethylene (PE) or polypropylene, about 0.5 to 1.0 mm diameter; PE is chosen for data wires because it wastes little signal energy | Typical (IEWC, Supra datasheets) |
| **Foil shield** | aluminium on a polyester (Mylar) film, wrapped round all four wires | Standard (shielded cable); material: Typical |
| **Drain wire** | a bare tinned wire touching the foil along its length | Typical; lets the thin foil be connected to the plug shell |
| **Braid** | woven tinned-copper strands over the foil (often 65 % coverage in full-speed cables; cheaper cables omit it) | Typical |
| **Jacket** | PVC, about 3 to 5 mm outside diameter | Typical |
| **Plugs** | moulded plastic over a stamped steel shell (tinned or nickel-plated); contacts of copper alloy, gold-flashed at the touching point | Typical |
| **Make-first pins** | in the Type-A plug, VBUS and GND contacts are longer than D+ and D−, so power connects before data | Standard (USB 2.0, §6.5; to be quoted at build) |
| **Signal speed** | about 0.66 c in PE (velocity factor 0.66; 5.2 ns per metre is a typical maximum) | Typical (Supra, IEWC datasheets) |
| **Inside the Uno** | 22 Ω resistors in series with D+ and D−, a 500 mA self-resetting fuse in VBUS, ESD protection, then the ATmega16U2 | fuse and protection: Standard (All About Circuits on the Uno R3 schematic); 22 Ω value: to be read from the schematic at build |

### 2.5 What travels on the data pair (Standard: USB 2.0 §7.1; Beyond Logic, "USB in a
NutShell")

| Idea | In plain words | Number |
|---|---|---|
| **Differential signal** | a bit is not "D+ high" but "D+ higher than D−"; noise that hits both wires equally is ignored | receiver threshold 200 mV |
| **Speeds** | low speed 1.5 Mbit/s; **full speed 12 Mbit/s (what the Uno's 16U2 uses)**; high speed 480 Mbit/s | Standard |
| **Who is plugged in** | the device puts a 1.5 kΩ resistor from **D+ to 3.3 V** to say "I am full speed" (from D− for low speed); the laptop has 15 kΩ to ground on each line | Standard |
| **J and K** | the two line states. At full speed, J means D+ high and D− low; K is the reverse | Standard |
| **NRZI** | a 0 is sent as a *change* of state, a 1 as *no change* | Standard |
| **Bit stuffing** | after six 1s in a row the sender inserts a 0, so the receiver's clock never goes long without seeing a change | Standard |
| **Packet** | SYNC (KJKJKJKK) → packet ID → data → CRC → end of packet (both lines low for two bits) | Standard |
| **Power** | VBUS 4.40 to 5.25 V at the device; 100 mA until the device asks for more, at most 500 mA | Standard (Beyond Logic) |

### 2.6 The physics inside the copper (Standard textbook: Ashcroft and Mermin, Kittel;
values quoted at build)

| Idea | In one line | Real-world meaning |
|---|---|---|
| **Crystal** | copper atoms sit on a face-centred cubic lattice, cube edge 0.3615 nm | the wire is a solid, orderly stack of atoms |
| **Grains** | a real wire is a jumble of small crystals (grains), typically tens of micrometres, stretched along the wire when it is drawn, re-formed when it is annealed (heated) | Typical; size varies with the maker's process |
| **Free electrons** | each copper atom lends about one electron to a shared "sea": n ≈ 8.5 × 10²⁸ per m³ | a 20 cm, 26 AWG jumper holds about 2 × 10²¹ of them |
| **Random speed** | the free electrons already race about at the Fermi speed, about 1.6 × 10⁶ m/s, in all directions | no current, because the directions cancel |
| **Drift** | a field adds a tiny average push: at 15 mA in 26 AWG, v = I/(n e A) ≈ **9 µm/s** (derived) | one electron would take about **6.5 hours** to cross a 20 cm jumper |
| **Resistance** | electrons scatter off vibrating atoms and defects about every 40 nm (mean free path, Gall 2016) | hotter wire → more vibration → more resistance (+0.39 % per °C) |
| **The signal** | the field, guided by the wire, travels at a large fraction of c; in a cable, mostly *through the insulation* around the conductors | why the LED lights instantly |
| **Skin effect** | fast-changing current crowds towards the surface; skin depth in copper is 27.0 µm at 6 MHz and 19.1 µm at 12 MHz (derived from ρ = 1.7241 × 10⁻⁸ Ω·m) | the USB strands (radius about 64 µm) are only partly used at the edges of each bit: one reason fine strands are fine |
| **Aluminium and steel** | Al ρ ≈ 2.65 × 10⁻⁸ Ω·m (1.6 × copper); steel 6 to 10 × copper and magnetic | the cheap-wire variants |

---

## 3. The selector

A **drop-down in the header**, always visible, on every level (native `<select>`
with groups, as in Display-3D):

```
Wire: [ Breadboard jumper wire (Dupont, 2.54 mm) ▾ ]
        ── Built ──
        Breadboard jumper wire (Dupont, 2.54 mm)
        USB data cable (USB 2.0, A to B)
        ── Later ──
        Solid-core hook-up / pre-formed jumpers      (greyed)
        USB-C cable (USB 2.0 and 3.x, CC, e-marker)  (greyed)
        Ribbon cable and IDC connector              (greyed)
        Servo and sensor leads (JST, 3-pin)         (greyed)
        Enamelled magnet wire (motors, coils)       (greyed)
        Coaxial cable                               (greyed)
        Ethernet Cat 5e / Cat 6                     (greyed)
        Mains power cord (220 V, 50 Hz)             (greyed)
```

A second, smaller drop-down appears for the current wire's **variants**:
- Jumper: Ends (M-M, M-F, F-F); Conductor (stranded copper, solid copper, copper-clad
  aluminium, copper-plated steel).
- USB: Ends (A-to-B built first; A-to-micro-B, A-to-C next); Build (shielded data
  cable, charge-only cable with no data pair).

Changing the wire keeps you at the matching level, so you can flip between a jumper
strand and a USB strand at the same depth.

---

## 4. The levels (drill-down path)

Double-click descends; the breadcrumb returns. Both wires share one six-step shape:

`Circuit > Assembly > Contact > Cross-section > Conductor > Atoms`

### 4A. Breadboard jumper wire

**L0 Circuit.** The circuit you know from Diode-3D: Uno pin 13 → jumper → breadboard
row → 220 Ω → LED → jumper → GND. Each jumper is drawn at true size and labelled with
its resistance and the voltage it drops (about 0.4 mV at 15 mA for 26 AWG copper,
about 4 mV for a copper-plated-steel lead). A "current" toggle shows the field filling
the wire at once while one tagged electron barely moves.

**L1 Assembly (mockup 1).** Exploded: housing slides off, locking lance springs out,
terminal separates, insulation strips back, strands fan out. Variant drop-down swaps
male/female ends; cross-section and X-ray as in the sister models.

**L2 Contact.** Two stations:
- *The crimp*: the terminal before and after crimping, as a cut slice. The strands are
  squashed from round to packed polygons; the gaps close; the oxide skin cracks and
  bare metal meets bare metal. Slider "crimp height": too loose (air gaps, high
  resistance), correct, too tight (strands cut).
- *The touch*: a male pin entering a breadboard clip, and a female socket gripping a
  header post. Zoom to the surface: even polished metal touches only at a few
  microscopic peaks ("a-spots"); current squeezes through them ("constriction
  resistance", Holm's theory). Why gold or tin plating matters, and why a contact that
  has been wiggled thousands of times wears ("fretting").

**L3 Cross-section.** The wire cut square: 7 strands in PVC; beside it solid 22 AWG,
copper-clad aluminium and copper-plated steel at the same scale. A bending slider shows
why the thin strands survive bending (strain in a bent wire grows with its thickness)
and why a solid wire cracks after a few dozen sharp bends.

**L4 Conductor.** One strand, etched as a metallurgist would: grains appear, stretched
along the wire; the thin tin plating on the surface; an anneal slider lets the grains
re-form. Copper-clad aluminium shows its copper skin over an aluminium core.

**L5 Atoms (mockup 3, shared with the USB cable).** The face-centred cubic lattice,
vibrating with temperature; the free-electron sea racing at random; switch on the field
and watch the tiny drift appear in the average; temperature slider raises vibration
and resistance. Readouts: drift speed, random speed, mean free path, electrons per
jumper.

### 4B. USB data cable (A to B)

**L0 Circuit.** Your Fedora laptop → cable → Uno USB-B socket → 22 Ω resistors →
ATmega16U2 → serial wires → ATmega328P. A **live strip** shows one upload byte
twice: first as USB on D+ and D− (SYNC, NRZI, a stuffed bit, end of packet) at 12
Mbit/s, then as UART on the Uno's TX/RX at 115 200 bit/s, slowed so you can read both.
Plug the "charge-only" variant and the data lines stay silent.

**L1 Assembly.** Overmould, plug shells, contact carriers, contacts, strain relief,
cable; optional ferrite bead (the lump on some cables). Plugging animation shows VBUS
and GND touching before D+ and D−.

**L2 Contact.** Inside the Type-A plug and the Type-B socket on the Uno: the four
spring contacts, the gold-flashed touch points, the shell springs that ground the
braid. Same a-spot zoom as the jumper.

**L3 Cross-section (mockup 2, the USB centrepiece).** The cable cut open layer by
layer: jacket, braid, foil, drain wire, the twisted green/white pair, the red/black
power pair, each conductor's PE insulation and strands. Three teaching overlays:
- *Why twisted*: a noise field from outside crosses the pair; each half-twist reverses
  the loop, so the induced voltages cancel. Untwist slider shows the cancellation fail.
- *Why shielded*: field lines stop at the foil and braid; the drain wire carries the
  collected noise current to the shell.
- *Why 90 Ω*: the pair's spacing and insulation set its inductance and capacitance per
  metre; Z = √(L/C). For 90 Ω at 0.66 c that is about 450 nH/m and 56 pF/m
  (derived). Change the spacing and watch Z move.

**L4 Conductor.** The pair as a transmission line: a voltage step travels along it at
about 2 × 10⁸ m/s; mismatch the far end and watch the echo come back. Skin-effect
view of a strand at 6 and 12 MHz. Charge-only variant: the green and white simply
are not there.

**L5 Atoms.** The shared copper lattice of 4A, plus a second station for the
insulation: polyethylene molecules whose electrons are pulled slightly by the passing
field ("polarisation"), which is why the signal travels at 0.66 c rather than c.

---

## 5. Cross-level tools

- **Journey (jumper): "One push of current, from `digitalWrite(13, HIGH)` to the
  LED."** Pin driver → header post → female socket spring → crimp → strands → field
  along the wire → breadboard clip → resistor → LED (with a link to Diode-3D).
- **Journey (USB): "One byte of your sketch, from avrdude to flash."** avrdude on
  Fedora → Linux `cdc_acm` driver → USB packet → D+/D− on the twisted pair → 16U2 →
  UART → bootloader → flash page.
- **Compare mode**: jumper versus USB pair side by side at the same scale: one
  conductor versus a balanced pair; DC current versus fast signal; why a long jumper is
  fine for an LED but would be a poor data line.
- **Try it on your bench** (all safe, Uno and Fedora laptop; sketches included where
  code helps):
  1. **Magnet test** of your jumpers and USB cable (is it copper?).
  2. **Measure resistance** of ten jumpers chained in series with your multimeter
     (first touch the probes together and subtract that reading).
  3. **Strip and count**: count strands, measure with a ruler or calipers, find the
     AWG from the table.
  4. **Watch Linux meet your Uno**: `sudo dmesg -w` and `lsusb -v -d 2341:` while
     plugging in; see the full-speed connection, the `cdc_acm` driver and
     `/dev/ttyACM0` (clones with CH340 show `ch341` and `/dev/ttyUSB0`).
  5. **Find a charge-only cable** among yours: does the port appear?
  6. **A wire is an antenna** (sketch): `analogRead` a pin with a long loose jumper
     attached and nothing else; plot it in the Serial Plotter and see the 50 Hz hum of
     the mains wiring around you. Twist it with a ground jumper and watch the hum fall.
- **Tour** (about ten stops per wire), **History** (Brown and Sharpe's wire gauge,
  1857; Bell's twisted pair patent, 1881; Heaviside's transmission-line equations,
  1880s; the IACS copper standard, 1913; Holm's *Electric Contacts*; Berg's PV
  connectors, 1950s, and the du Pont years; the solderless breadboard, early 1970s;
  USB 1.0 at Intel and partners, 1996, and USB 2.0, 2000; dates to be confirmed against
  primary sources at build), and **Space notes** (why spacecraft avoid PVC (it
  releases vapours in vacuum, "outgassing") and use fluoropolymer insulation such as
  PTFE or ETFE; silver-plated copper conductors; why pure tin plating is banned
  (tin "whiskers" that grow and short circuits); crimping preferred to soldering
  under vibration; SpaceWire, the European spacecraft data link, as USB's cousin in
  orbit; marked as background knowledge, each claim with a source or omitted).

---

## 6. Interactions (identical to the sister models)

1. Orbit / zoom / pan with mouse, touchpad or stylus.
2. Grab and move any part; rotate; flip to see the underside.
3. Explode slider; double-click to dive; Backspace or breadcrumb to rise.
4. Hover shows a name; click opens the side panel: what it is, why it exists, real
   numbers, badge.
5. Cross-section, X-ray, labels, reset; the same keys (E, F, X, S, L, P, R).
6. **Wire drop-down** (section 3) and the variant drop-down.
7. **Slow motion** for USB bits, the field front, electron drift and echoes.

## 7. Visual style

Same dark slate theme. Colour code shared with the sister models: **electrons blue**;
new for this model: **electric field front = pale yellow**, **D+ green, D− white**
(the real wire colours), **VBUS red, GND black/grey**, **noise = magenta**, copper in
its true colour, tin and aluminium silver-grey.

## 8. Technology and performance (8 GB laptop, Fedora)

- Plain HTML + JavaScript, three.js r187 vendored (copied from Display-3D), no build
  step, no internet.
- One wire and one level in memory at a time; instancing for strands, braid wires,
  atoms and electrons.
- Run: `cd ~/Documents/IoT-Parts-3D/Wire-3D && ./run.sh`, then open
  **http://localhost:8502**. `./run.sh --phone` for your phone.

## 9. File layout, designed to grow

```
IoT-Parts-3D/Wire-3D/
  DESIGN.md  README.md  SOURCES.md  index.html  run.sh
  design/                       mockups and step screenshots
  css/style.css  css/phone.css
  js/main.js  js/engine.js  js/journey.js  js/phone.js
  js/shared/                    used by every wire
    awg.js        (gauge table and formula)    contact.js  (a-spot zoom)
    strand.js     (stranded bundles, bending)  copper.js   (grains, lattice, electrons)
    signal.js     (bit strip, field front)     circuit.js  kit.js  common.js
  js/wires/
    registry.js                 the drop-down list, variants and each wire's levels
    jumper-dupont/  data.js circuit.js assembly.js crimp.js section.js conductor.js info.js
    usb2-a-b/       data.js circuit.js assembly.js connector.js section.js line.js info.js
    (later) usb-c/  ribbon-idc/  servo-lead/  magnet-wire/  coax/  ethernet/  mains-cord/
  sketches/                     the bench sketches
  vendor/three/
```

Adding a wire later means one folder and one line in `registry.js`.

## 10. Build plan after approval (I shall ask before each step)

1. Shell, engine, both drop-downs, registry, L0 circuits for both wires, the USB/UART
   bit strip.
2. Jumper L1 to L4 (assembly, crimp and contact, cross-section, conductor).
3. USB L1 to L4 (assembly, connectors, cross-section centrepiece, transmission line).
4. Shared L5 atoms (lattice, electrons, drift, insulation polarisation).
5. Journeys, Compare, Tour, History, Space notes, bench sketches, phone check,
   SOURCES.md complete with every number traced.

## 11. Sources consulted for this proposal (full SOURCES.md at build)

- USB 2.0 Specification (USB-IF), Chapters 6 and 7 (cable, connectors, signalling).
  Values above taken through the secondary sources below; to be quoted from the
  specification itself at build.
- Beyond Logic, "USB in a NutShell", Chapter 2, Hardware (wire colours, 90 Ω ± 15 %,
  J/K, 1.5 kΩ, speeds, VBUS limits): https://www.beyondlogic.org/usbnutshell/usb2.shtml
- ePanorama / Hardware Book, USB technical (28 AWG twisted data, 20 to 28 AWG power,
  length limits by gauge): https://www.epanorama.net/hwbooks/connector/bus/usb_tech.html
- IEWC USB 2.0 cable specification 32099035 (90 ± 13.5 Ω, 5.2 ns/m, PE insulation,
  Al-Mylar foil): https://media.iewc.com/SpecificationSheets/32099035.pdf
- Supra USB 2.0 cable datasheet (tinned OFC strands, PE, foil, drain wires, 0.66 c):
  https://supracables.se/wp-content/uploads/2024/10/usb-2_0-cable-datasheet-en.pdf
- All About Circuits, "Understanding Arduino Uno hardware design" (ATmega16U2 bridge,
  polyfuse, varistors, reset capacitor):
  https://www.allaboutcircuits.com/technical-articles/understanding-arduino-uno-hardware-design/
- Arduino Uno Rev3 schematic and datasheet: https://docs.arduino.cc/resources/datasheets/A000066-datasheet.pdf
- Amphenol (FCI) PV / Mini-Latch product specification (0.635 mm post, brass body,
  beryllium-copper spring, gold 0.38 to 0.91 µm or tin over nickel, under 2 mΩ):
  https://docs.rs-online.com/2793/0900766b814509a6.pdf
- M. Millman, history of the "Dupont" connector (Berg 1950s, du Pont 1972 to 1993,
  FCI 1998): https://www.mattmillman.com/?p=6920
- Pololu, premium jumper wires (26 AWG stranded copper, 0.1 inch housings):
  https://www.pololu.com/category/65
- Hackaday, "Check your clip leads" (2024; copper-plated steel, 260 mΩ):
  https://hackaday.com/2024/11/06/check-your-clip-leads
- Drift velocity and microscopic current: HyperPhysics,
  http://hyperphysics.gsu.edu/hbase/electric/miccur.html; Wikipedia, "Drift velocity"
  (worked copper example), https://en.wikipedia.org/wiki/Drift_velocity
- D. Gall, "Electron mean free paths in elemental metals", *J. Appl. Phys.* 119,
  085101 (2016) (copper ≈ 40 nm).
- N. W. Ashcroft and N. D. Mermin, *Solid State Physics* (1976), Table 2.1 (copper
  electron density, Fermi speed).

**Still to be verified during the build** (not to be presented as fact until sourced):
the strand count and plating of typical cheap jumpers; housing and terminal
dimensions of a common clone; the breadboard clip material and grip force from one
named datasheet; the USB 2.0 make-first pin lengths and plating requirements quoted
from the specification itself; the 22 Ω value from the Uno schematic; the
charge-only cable teardown; copper grain sizes in drawn and annealed fine wire; the
history dates in section 5; every Space-notes claim.

## 12. Decisions for you

1. **Both wires from the start, sharing one six-level shape** (recommended), so the
   drop-down can compare them at any depth. The alternative is the jumper alone
   first.
2. **USB cable ends**: **A-to-B for your Uno first** (recommended), with A-to-micro-B
   and A-to-C (ESP32) as the next variants. If you upload mostly to an ESP32, tell me
   which board, and I shall put its connector first.
3. **Your Uno**: I assume a genuine Uno R3 (ATmega16U2 bridge). If yours is a clone
   with a **CH340** chip (the port appears as `/dev/ttyUSB0`, not `/dev/ttyACM0`), I
   shall model that bridge instead.
4. **Centrepieces**: the crimp-and-contact level for the jumper and the opened cable
   cross-section for USB, as in mockups 1 and 2, with the shared atoms level as the
   deepest stop (recommended).
5. **Cheap-wire variants** (copper-clad aluminium, copper-plated steel, charge-only
   USB): include them (recommended), since they explain real faults you may meet.
6. **Bench list**: include the six experiments in section 5 (recommended).

## 13. Build notes (16–17 December 2026)

Built as proposed, in the five steps of section 10, with these deviations and corrections:

- **Correction:** the proposal gave skin depths of 18.8 µm (12 MHz) and 26.6 µm (6 MHz); with the
  IACS resistivity used everywhere else (1.7241 × 10⁻⁸ Ω·m) they are **19.1 µm** and **27.0 µm**. The
  earlier figures came from a slightly lower resistivity. Section 4 is corrected above.
- **Uno:** built for a genuine Uno R3 (ATmega16U2 bridge), as no clone was named; the CH340
  difference is noted in the side panel and the bench list.
- **USB ends:** only A-to-B is built; A-to-micro-B and A-to-C are listed as "later" in the drop-down.
- **Circuit:** the jumper circuit always draws male–male jumpers (female ends cannot enter the
  breadboard); with another ends variant chosen, the circuit says so.
- **Solid conductor:** drawn as a pre-formed solid jumper; the crimp station is not offered for it
  (a solid wire is not crimped into Dupont terminals).
- **USB Level 4** is "the signal on the wire": a travelling-edge station (1 m pair, source and load
  choices, reflection coefficients, scope) and a skin-effect station (one 36 AWG strand).
- **Atoms (Level 5)**, shared: station 1 the metal (copper or aluminium FCC lattice, thermal
  vibration ×5, free electrons at the Fermi speed, scattering at the mean free path, drift magnified,
  impurities); station 2 the insulation (PE or PVC chains, polarisation, C–Cl dipoles).
- **Bench:** six experiments as proposed; three sketches (`jumper_drop`, `antenna_hum`,
  `serial_echo`), checked by reading but **not compiled** (no `arduino-cli` in the build container).
- **Laptop** in the USB circuit is drawn at 60 % size so the Uno is not dwarfed (Illustrative).
- **RAM-3D improvements** (added 17 December 2026 Dhaka, at your request): sound effects (V), panel
  splitter, full screen (Z), spin (O), opening explode motion, icon toolbar, filled sliders, and hover
  details for single atoms and electrons on the Atoms level. Settings saved as `wire3d.sound` and
  `wire3d.panelW` in the browser.
- **Not built:** phone check on a real phone (the phone layout is inherited from Display-3D and was not
  re-tested).
