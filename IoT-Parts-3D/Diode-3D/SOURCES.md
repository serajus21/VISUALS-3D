# Diode-3D: Sources

Badges: **Standard** = datasheet, published specification or textbook physics; **Typical** =
measured or reported for typical parts by independent sources; **Illustrative** = not published,
or simplified, drawn plausibly. Each step of the build adds its sources here.

## Step 1: the circuit

### The LEDs (Standard: datasheets)
- Red AlGaInP: Kingbright **L-7113SURC** (Hyper Red), "DH InGaAlP on GaAs substrate"; peak 640 nm,
  dominant 628 nm; VF 1.9 V typ, 2.5 V max at 20 mA; 30 mA DC; 5 V reverse; 20°:
  https://static.datasheets.com/doc/21621535-kingbright-l-7113surc-ds.pdf
- Blue InGaN: Kingbright **L-7113PBC-A**, "InGaN on SiC"; peak 468 nm, dominant 465 nm; VF 3.2 V typ,
  4.0 V max at 20 mA; 30 mA DC; 5 V reverse; 16°: https://www.farnell.com/datasheets/2061896.pdf
  (Note: this reference part's die sits on conducting SiC. Many blue LEDs use insulating sapphire
  instead, which needs two bond wires; step 2 shows both.)
- Older red GaAsP: Kingbright **L-7113ID**, "GaAsP on GaP"; peak 627 nm, dominant 625 nm; VF 2.0 V typ,
  2.5 V max; 30 mA; 160 mA peak (1/10 duty, 0.1 ms); 5 V reverse; reverse current 10 µA at 5 V:
  https://manualmachine.com/kingbright/kbtl7113id/24843913-datasheet
- White: a blue InGaN die under a Ce:YAG phosphor (Nobel Committee, Scientific Background 2014;
  Wikipedia "Light-emitting diode"). Its voltage is taken as the blue part's (Typical; white 5 mm
  LEDs are generally 2.7 to 3.5 V).
- Lens 5 x 8.6 mm: RS Components listing for Kingbright L-7113QBC-D:
  https://uk.rs-online.com/web/p/leds/4663548/

### The I-V curve (Standard physics; fit Illustrative)
- Shockley diode law with series resistance, I = Is (exp(Vj / n Vt) − 1), V = Vj + I Rs; Vt = kT/q
  = 25.85 mV at 300 K. E. F. Schubert, *Light-Emitting Diodes*, chapter 4:
  https://sites.ecse.rpi.edu/~schubert/Light-Emitting-Diodes-dot-org/chap04/chap04.htm
- For each chip, Is is chosen so the curve passes through the datasheet's typical VF at 20 mA. The
  ideality factor n (2.0 red, 3.5 blue) and Rs (8 to 15 Ω) are plausible values, not datasheet
  figures: Illustrative.
- Brightness taken as proportional to current (Typical of the "relative intensity vs forward
  current" graphs in LED datasheets, roughly linear below the rated current).

### Arduino pin 13 (Standard: Microchip ATmega48A/PA/88A/PA/168A/PA/328/P datasheet)
- VOH ≥ 4.2 V at IOH = 20 mA, VCC = 5 V, 85 °C; VOL ≤ 0.9 V at 20 mA; absolute maximum 40 mA per
  I/O pin and 200 mA through VCC and GND (Electrical characteristics, DC characteristics table):
  https://www-user.tu-chemnitz.de/~heha/hsn/ATmegaX8.chm/30.htm
- From VOH: an equivalent source resistance of at most (5 − 4.2) / 0.020 = 40 Ω (derived). The model
  uses 25 Ω as a room-temperature estimate (Illustrative).
- 20 mA recommended per pin, pin 13 = PB5, header positions: Arduino Uno Rev3 documentation, as in
  ArduinoUno-3D: https://docs.arduino.cc/hardware/uno-rev3/

### The breadboard (Typical)
- 400 tie points, about 83 x 55 x 10 mm, 0.1 in (2.54 mm) grid, ABS body, stainless steel contacts
  (hobby grade) or phosphor bronze (better grades), 20 to 29 AWG wire, two full-length rails per side:
  https://protosupplies.com/product/breadboard-mb102-400-tie-points/
- Layout of 30 columns x 10 rows plus four 25-hole rails, and which rail is marked + or −:
  Illustrative (it varies between makers).

### Wires and resistors
- Copper: about 8.5 x 10^28 free electrons per m³, resistivity 1.7 x 10^-8 Ω·m (Standard physics).
- 22 AWG = 0.644 mm diameter, 0.326 mm² (Standard wire table); that kit jumpers are 22 AWG solid is
  Typical (many are stranded 24 to 26 AWG).
- Drift speed v = I / (n q A) (Standard physics); about 3 µm/s at 13 mA in 22 AWG wire (derived).
- Resistor colour code: IEC 60062 (Standard). ¼ W carbon-film body about 6 x 2.3 mm (Typical).

### History note used in the panel
- The electron was identified by J. J. Thomson in 1897; the direction of "current" was fixed earlier
  by Franklin's convention of positive and negative charge (Standard history of physics).

### Space note used in the panel
- A. H. Johnston and B. G. Rax, "Proton damage in linear and digital optocouplers" (NASA/JPL):
  optocoupler failures on TOPEX/Poseidon after about two years, traced to proton displacement damage
  in the LED; double-heterojunction LEDs about ten times less sensitive than diffused ones:
  https://ntrs.nasa.gov/api/citations/20000056254/downloads/20000056254.pdf

## Step 2: the 5 mm package and the die

### Package
- Epoxy refractive index 1.5; GaN 2.5, sapphire 1.7, ITO 2.1 (Standard): C. Weisbuch, DOE SSL R&D
  workshop 2020, "Light extraction": https://www.energy.gov/sites/prod/files/2020/02/f71/ssl-rd2020-weisbuch-extraction.pdf
- Critical angle θc = asin(n_out / n_in); share of light inside one escape cone (1 − cos θc) / 2
  (Standard optics; reflection losses at the surface ignored, so these are upper bounds).
- Anvil, post, cup sizes, 25 µm gold wire, ball about 60 µm, silver-filled die attach: Typical of
  5 mm LED construction; exact shapes are not published by Kingbright and vary between makers.
- Light rays: 2D ray tracing in one slice (Snell's law at the epoxy-air surface, mirror reflection at
  the cup). The diffused lens is shown as a random turn at the surface: Illustrative.

### Dies
- Blue InGaN on sapphire, 233 × 183 µm, 110 µm thick, P pad 75 µm, N pad 70 µm, both on top
  (Standard): Epistar ES-EEBCA10A datasheet: https://www.epistar.com/Upload/Led/ES-EEBCA10A.pdf
  (substrate drawn 104 µm so that the whole chip is about 110 µm).
- Blue InGaN on SiC, vertical, one wire: top 190 × 190 µm, bottom 150 × 150 µm, Au pad 85 µm
  (Standard): Cree UT190 datasheet: https://downloads.cree-led.com/files/ds/c/Chips-UT190-31.pdf
  Its epitaxial layer recipe is not published: those layers are Illustrative.
- InGaN layer sequence (buffer, n-GaN, 8 InGaN/GaN wells about 2.5 nm + 8 nm, p-AlGaN electron
  blocking layer about 20 nm, p-GaN about 0.1 µm, ITO): Typical of published blue LED stacks.
- Red AlGaInP double heterostructure on GaAs, cladding and active layers 0.1 to 2 µm, p-GaP window
  5 to 15 µm for current spreading and transparency (Standard for that design): Hewlett-Packard patent
  US 5,359,209: https://patents.google.com/patent/US5359209 . The internal structure of the
  Kingbright L-7113SURC itself is not published: Typical.
- (Al,Ga)0.5In0.5P lattice-matched to GaAs; direct gap about 1.9 to 2.3 eV (Standard):
  https://en.wikipedia.org/wiki/Aluminium_gallium_indium_phosphide
- GaP band gap 2.26 eV, GaAs 1.42 eV (Standard; Ioffe Institute semiconductor database).
- Chip refractive index ≈ 3.3 for AlGaInP / GaP in the red (Typical; Ioffe gives GaP 3.02 in the
  infrared, rising in the visible).
- GaAsP on GaP die (older red): layer thicknesses Illustrative.
- Ce:YAG phosphor (Y3Al5O12:Ce3+): absorbs about 450 to 460 nm, emits a broad band peaking near
  550 nm; first described by Blasse and Bril, 1967 (Typical): Sigma-Aldrich product notes on YAG:Ce.
- History: low-temperature buffer (Amano, Akasaki 1986; Nakamura 1991), p-GaN activation (Amano 1989,
  Nakamura 1992), Nobel Prize in Physics 2014; double heterostructure (Kroemer, Alferov; Nobel 2000).
- 16% GaN-sapphire lattice mismatch, about 1% of Mg acceptors ionised at room temperature: Typical
  textbook values.

### Space note (die)
- Same Johnston and Rax report as step 1: double-heterojunction LEDs at least an order of magnitude
  less degradation than diffused LEDs under protons. Quantum-well LEDs are not covered by it.

## Step 3: the junction

- Shockley diode law with series resistance and the fit to the datasheet point: as in step 1 (iv.js).
- kT/q = 25.85 mV at 300 K; λ (nm) = 1239.84 / E (eV) (Standard physics).
- Band diagram: qualitative (Illustrative). Shapes follow textbook p-n junction physics: barrier
  height Vbi − Vj, depletion width ∝ √(Vbi − Vj), quasi-Fermi level splitting qVj, wider-gap
  claddings (double heterostructure), wells and electron-blocking layer (quantum wells). The offsets
  (0.45 eV, 60% in the conduction band) and widths are chosen for legibility, not measured.
- The 40% non-radiative share in "With defects" is Illustrative; real internal quantum efficiencies
  range from below 50% (poor crystals, green InGaN) to about 90% (good blue chips) (Typical).
- Forward voltage falls about 2 mV per °C (Typical of LEDs); colour shifts to longer wavelengths as the
  gap shrinks with temperature (Standard physics).
- Reverse leakage at most 10 µA at 5 V, reverse voltage rating 5 V (Standard): Kingbright datasheets.

## Step 4: the quantum well and the crystal

- InGaN band gap Eg(x) = 3.42(1 − x) + 0.77x − 1.43x(1 − x) eV: J. Wu, W. Walukiewicz et al.,
  "Small band gap bowing in In1−xGaxN alloys", Appl. Phys. Lett. 80, 4741 (2002) (Standard):
  https://scholars.cityu.edu.hk/en/publications/small-band-gap-bowing-in-insub1-ixisubgasubixisubn-alloys/
- GaN: a = 3.189 Å, c = 5.185 Å, electron effective mass 0.20 m0, heavy hole 1.4 m0, dielectric
  constant 8.9, 8.9 × 10^22 atoms/cm³ (Standard): Ioffe Institute, "GaN" in the NSM archive.
- Wurtzite internal parameter u = 0.377; Ga–N bond 1.95 Å (Standard).
- Zincblende (Al,Ga)0.5In0.5P lattice-matched to GaAs, a = 5.653 Å (Standard); active and cladding
  aluminium shares 0.3 and 0.7 (Typical recipes).
- Conduction-band share of the InGaN/GaN gap difference about 70% (Typical; published values range
  about 60 to 80%).
- Finite square well: standard quantum mechanics (even and odd states solved numerically). The
  built-in polarisation field (quantum-confined Stark effect) of c-plane wells is not included, so
  the colour is Illustrative; real blue wells use about 15 to 20% indium (Typical).
- ABC efficiency model with A = 1e7 /s, B = 2e-11 cm³/s, C = 2e-30 cm⁶/s (Typical of published InGaN
  fits); emitting volume = 2 wells × 2.5 nm × the Epistar chip's mesa area (Illustrative).
- Si donor in GaN about 0.02 to 0.03 eV; Mg acceptor about 0.2 eV; about 1% Mg ionised (Typical).
  Donor orbit radius ≈ 0.053 nm × 8.9 / 0.20 ≈ 2.4 nm (derived, hydrogen model).
- Mg–H passivation and its removal: Amano et al. 1989 (LEEBI), Nakamura et al. 1992 (thermal
  annealing in N2, about 700 °C) (Standard history).
- GaN displacement energies about 20 eV or more, higher than GaAs (Typical; values vary).

## Step 5: journeys, history, bench

- Drift speed and the 4.6 hours for 5 cm: derived from step 1's v = I / (n q A) at about 13 mA.
- Capture into a well about 1 ps, radiative recombination a few ns (Typical orders of magnitude).
- Light in epoxy (n 1.5): 5 mm in 25 ps; 0.5 m in air 1.7 ns (derived).
- History (Standard): H. J. Round, Electrical World 1907; O. Losev, papers from 1924; Biard and
  Pittman (Texas Instruments) 1961; N. Holonyak Jr. (General Electric) October 1962; Kroemer 1963 and
  Alferov (Nobel 2000); Monsanto and HP 1968; Craford yellow 1972; Akasaki and Amano 1986, 1989;
  Nakamura 1992, Nichia blue 1993, white 1996; Nobel Prize in Physics 2014 (citation from
  nobelprize.org).
- LED as a light sensor: P. Dietz, W. Yerazunis, D. Leigh, "Very Low-Cost Sensing and Communication
  Using Bidirectional LEDs", MERL TR2003-35 (2003).
- Uno pin 9 PWM about 490 Hz on Timer1 (Standard, Arduino analogWrite reference).
- The sketches were checked by reading, not compiled on a board.
