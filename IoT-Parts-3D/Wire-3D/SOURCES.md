# Wire-3D: sources

Every figure in the model carries a badge: **Standard** (specification, datasheet or textbook
physics), **Typical** (measured or reported for typical parts), **Illustrative** (simplified or not
published, drawn plausibly). "Derived" means computed in `js/shared/physics.js` from the figures above it.

## Physics of the conductor (`js/shared/physics.js`, `js/shared/atoms.js`)

| Claim | Badge | Source |
|---|---|---|
| AWG: d = 0.127 mm × 92^((36 − n)/39); Brown & Sharpe, 1857 | Standard | ASTM B258; Wikipedia, "American wire gauge" |
| Annealed copper 1.7241 × 10⁻⁸ Ω·m at 20 °C (100 % IACS, 1913); α = 0.00393 /K | Standard | IEC IACS (1913); NBS Handbook 100, *Copper Wire Tables* |
| Aluminium (EC grade) ≈ 61 % IACS; copper-clad steel ≈ 30 % IACS | Typical | conductor makers' data; Hackaday, "Check your clip leads" (2024) |
| Copper: n = 8.47 × 10²⁸ m⁻³, vF = 1.57 × 10⁶ m/s; aluminium n = 18.1 × 10²⁸, vF = 2.03 × 10⁶ | Standard | Ashcroft & Mermin, *Solid State Physics* (1976), Table 2.1 |
| Mean free path at room temperature: Cu 39.9 nm, Al 18.9 nm | Typical (first-principles calculation) | D. Gall, *J. Appl. Phys.* 119, 085101 (2016) |
| Lattice constants: Cu 0.3615 nm, Al 0.4050 nm (FCC) | Standard | crystallographic tables (e.g. Kittel, *Introduction to Solid State Physics*) |
| Drift speed v = I / (n e A); ≈ 6.8 µm/s at 13 mA in 0.141 mm² | Derived | HyperPhysics, "Microscopic view of electric current" |
| Drude time τ = m / (n e² ρ) ≈ 24 fs for copper; vF·τ ≈ 38 nm agrees with Gall | Derived | Ashcroft & Mermin, ch. 1 |
| Thermal vibration ≈ 0.008 nm rms per axis at 293 K (drawn ×5) | Typical | Debye–Waller factor of copper, B ≈ 0.55 Å² (International Tables for Crystallography) |
| Skin depth δ = √(ρ / (π f μ0)): 66.1 µm at 1 MHz, 19.1 µm at 12 MHz, 4.3 µm at 240 MHz | Derived | any electromagnetics text (e.g. Ramo, Whinnery & Van Duzer) |
| PE εr ≈ 2.3, band gap ≈ 8.8 eV, resistivity > 10¹⁶ Ω·m; PVC εr ≈ 3–4 at low frequency, 10¹¹–10¹⁴ Ω·m | Typical | polymer handbooks; values vary with grade and frequency |
| PVC band gap "≈ 7 eV" | Illustrative | not taken from a measured source |

## Breadboard jumper wire (`js/wires/jumper-dupont/`)

| Claim | Badge | Source |
|---|---|---|
| 2.54 mm pitch, 0.635 mm square post; brass body, beryllium-copper spring; gold 0.38–0.91 µm or tin over nickel; < 2 mΩ (genuine) | Standard | Amphenol (FCI) PV / Mini-Latch specification: https://docs.rs-online.com/2793/0900766b814509a6.pdf |
| "Dupont": Berg 1950s, du Pont 1972–1993, FCI 1998 | Typical | M. Millman: https://www.mattmillman.com/?p=6920 |
| Jumpers usually 26 AWG stranded (7 × 34); some cheap ones CCA or CCS | Typical | Pololu premium jumpers: https://www.pololu.com/category/65; Hackaday 2024 |
| Housing 2.5 × 2.5 × 14 mm; terminal lengths | Illustrative | common jumpers, not measured |
| Breadboard clip: phosphor bronze, often nickel-plated; 20–29 AWG | Typical | breadboard sellers' data; not one named datasheet |
| Holm constriction resistance R = ρ/(2na) + ρ/(2α); real area A = F/H | Standard | R. Holm, *Electric Contacts*, 4th ed. (1967) |
| Hardness: gold ≈ 1.5 GPa (hard gold), tin ≈ 0.1 GPa; tin's oxide film | Typical | plating handbooks |
| LED model: Vf 1.85 V, pin 25 Ω, 220 Ω → ≈ 13 mA | Typical | as in Diode-3D (Kingbright L-7113SURC; ATmega328P VOH) |
| Grain sizes in drawn and annealed fine wire | Illustrative | general metallurgy; no single measured source |

## USB 2.0 data cable (`js/wires/usb2-a-b/`)

| Claim | Badge | Source |
|---|---|---|
| VBUS red, D− white, D+ green, GND black; pins 1–4; 28 AWG twisted data; power 20–28 AWG with lengths 0.81/1.31/2.08/3.33/5 m | Standard | USB 2.0 Specification ch. 6, via Beyond Logic "USB in a NutShell" ch. 2 (https://www.beyondlogic.org/usbnutshell/usb2.shtml) and ePanorama (https://www.epanorama.net/hwbooks/connector/bus/usb_tech.html) |
| 90 Ω ± 15 % differential; full speed 12 Mbit/s; 1.5 kΩ pull-up on D+ (full speed device); 15 kΩ pull-downs at the host; J/K states | Standard | same |
| Power pins 1 and 4 longer (make first, break last) | Standard | USB 2.0 Specification, connector drawings (via secondary sources; not quoted from the PDF) |
| Standard-A/B durability 1 500 cycles; contact resistance ≤ 30 mΩ | Standard | USB 2.0 Specification, Table 6-7 (from memory of the table; **to be checked against the PDF**) |
| Full-speed driver impedance 28–44 Ω per line including series resistor; source-terminated | Standard | USB 2.0 Specification §7.1.1 |
| 22 Ω series resistors on the Uno's D+ and D− | Standard | Arduino Uno R3 schematic: https://docs.arduino.cc/resources/datasheets/A000066-datasheet.pdf |
| NRZI (0 = change), bit stuffing after six 1s, SYNC KJKJKJKK, DATA0 PID 0xC3, CRC-16 (poly 0x8005, reflected, check 0xB4C8), EOP = SE0 × 2 + J | Standard | USB 2.0 Specification ch. 7–8; CRC verified in code against the standard check value |
| Propagation delay ≤ 5.2 ns/m (≈ 0.64 c); drawn 0.66 c | Standard / Typical | IEWC USB 2.0 cable 32099035: https://media.iewc.com/SpecificationSheets/32099035.pdf; Supra datasheet (0.66 c) |
| PE data-pair insulation, Al-polyester foil, tinned braid ≈ 65 %, drain wire, PVC jacket ≈ 4 mm | Typical | IEWC 32099035; Supra USB 2.0 datasheet: https://supracables.se/wp-content/uploads/2024/10/usb-2_0-cable-datasheet-en.pdf |
| Uno R3: ATmega16U2 as USB CDC ACM, IDs 2341:0043, 500 mA polyfuse, DTR → 100 nF → reset | Standard | Uno R3 schematic; All About Circuits, "Understanding Arduino Uno hardware design" |
| STK500: STK_GET_SYNC 0x30, CRC_EOP 0x20, STK_INSYNC 0x14, STK_OK 0x10; Optiboot 115 200 bit/s, 128-byte pages | Standard | Atmel AVR061 (STK500 protocol); Optiboot source |
| Charge-only cables carry only VBUS and GND | Typical | common teardowns; not one named source |
| Spring contact force 0.3–1 N | Typical | connector makers' general data |

## History (`js/journey.js`)

| Claim | Badge | Source |
|---|---|---|
| Bell, US patent 244,426 "Telephone-circuit", 1881 (twisted pair) | Standard | https://patents.google.com/patent/US244426 |
| USB 1.0 January 1996; seven companies; USB 2.0 April 2000; IEEE Milestone | Standard | IEEE ETHW: https://ethw.org/Milestones:Universal_Serial_Bus_(USB),_1996 |
| Heaviside: transmission-line equations (1880s), coaxial cable patent 1880 | Standard | standard histories of telegraphy |
| Drude 1900, Sommerfeld 1928, Bloch 1928 | Standard | Ashcroft & Mermin, ch. 1–2, 8 |
| Holm's *Electric Contacts*: English editions from 1946, 4th 1967 | Typical | library catalogue records (Springer) |
| Solderless breadboard, about 1971, Ronald Portugal of E&L Instruments | Typical | Wikipedia, "Breadboard" (not checked against the patent) |
| Uno 2010 with ATmega8U2; Uno R3 2011 with ATmega16U2 | Typical | Arduino documentation and release history |

## Space notes

| Claim | Badge | Source |
|---|---|---|
| SpaceWire: four 100 Ω twisted pairs, shielded, 9-pin Micro-D | Standard | ECSS-E-ST-50-12C |
| MIL-STD-1553: 78 Ω shielded twisted pair, transformer coupled | Standard | MIL-STD-1553B |
| Outgassing limits TML < 1 %, CVCM < 0.1 % | Standard | ASTM E595; NASA outgassing database |
| Fluoropolymer (PTFE, ETFE) or polyimide insulation, −65 to +200 °C | Typical | SAE AS22759 wire family |
| Silver-plated copper; "red plague" corrosion | Typical | NASA/ESA materials guidance (general) |

## Still unverified

The USB 2.0 figures were taken through secondary sources, not quoted from the specification PDF;
the 1 500-cycle and 30 mΩ figures in particular should be checked. The jumper housing and terminal
dimensions are drawn, not measured. The breadboard date and the Holm edition dates rest on secondary
sources. The bench sketches have not been compiled or run.
