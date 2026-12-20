# M1-3D: Sources

Badges: **Standard** = Apple or a public specification; **Typical** = independent
measurement or analysis; **Illustrative** = not public, drawn plausibly.

## Apple (Standard)
- Apple Newsroom, "Apple unleashes M1", 10 November 2020:
  https://www.apple.com/newsroom/2020/11/apple-unleashes-m1/
  (5 nm, 16 billion transistors, 4+4 CPU, up to 8 GPU cores, ~25,000 threads,
  2.6 TFLOPS, 16-core Neural Engine 11 TOPS, unified memory in a custom package,
  Secure Enclave, ISP, storage controller with AES, media engines, Thunderbolt/USB 4.)

## Die and cores (Typical)
- AnandTech, "Apple Silicon M1 / A14 deep dive" (Firestorm 8-wide, ROB ~630,
  4 FP pipes, L1D 3 cycles, A14 SLC 16 MB):
  https://at-web1.www.anandtech.com/show/16226/apple-silicon-m1-a14-deep-dive/2
- AnandTech, M1 Max review, page 2 (M1 SLC 8 MB; one M1 core saturates DRAM):
  https://at-web1.www.anandtech.com/show/17024/apple-m1-max-performance-review/2
- Dougall Johnson, Firestorm microarchitecture measurements (6 integer, 4 load/store,
  4 SIMD units; in-flight loads/stores; register files):
  https://dougallj.github.io/applecpu/firestorm.html
- WikiChip, Apple M1 (119 mm2, 16 bn, 3.2 / 2.064 GHz, ARMv8.4):
  https://en.wikichip.org/wiki/apple/mx/m1
- Wikipedia, Apple M1 (caches, GPU EUs/ALUs, LPDDR4X-4266 128-bit 68.3 GB/s):
  https://en.wikipedia.org/wiki/M1_chip
- Eclectic Light Company, "What's in an M1 chip" (caches, GPU 16 EU x 8 ALU, AMX):
  https://eclecticlight.co/2021/08/24/whats-in-an-m1-chip-and-what-does-it-do-differently/
- Tom's Hardware, A14 vs M1 die shots (TechInsights; ~120.5 mm2; 8-channel 128-bit
  LPDDR4X; a third of the floorplan unidentified):
  https://www.tomshardware.com/news/apple-m1-vs-apple-m14-floorplans

- Dougall Johnson, Icestorm measurements (3 integer, 2 load/store, 2 SIMD units, about 111
  renames, retires up to 4 per cycle; decode width not published):
  https://dougallj.github.io/applecpu/icestorm.html
- Philip Turner, metal-benchmarks (Apple GPU core: 128 ALUs, SIMD groups of 32, about 208 KB
  registers, about 60 KB threadgroup memory, 8 KB L1, 12 KB instruction cache, 768 KB GPU L2,
  384 to 3,072 threads per core):
  https://github.com/philipturner/metal-benchmarks
- Apple Developer, "Tailor your apps for Apple GPUs and tile-based deferred rendering"
  (tiling phase, then rendering phase in on-chip tile memory) (Standard):
  https://developer.apple.com/documentation/metal/tailor_your_apps_for_apple_gpus_and_tile-based_deferred_rendering

## Package and memory (Typical)
- EE Times Asia, "Apple Mini M1 SoC teardown" (flip-chip on BGA, lid over die only,
  two SK hynix LPDDR4 packages side by side, not PoP):
  https://www.eetasia.com/apple-mini-m1-soc-teardown/
- EE Times Asia, "Identifying Apple M1's distinct circuit blocks" (System Plus CT:
  surface and embedded silicon decoupling capacitors; thermal imaging of blocks):
  https://www.eetasia.com/teardown-identifying-apple-m1s-distinct-circuit-blocks/
- iFixit, M1 MacBook teardowns (2 x 4 GB SK hynix LPDDR4X; T2 absorbed):
  https://www.ifixit.com/News/46884/m1-macbook-teardowns-something-old-something-new

- JEDEC JESD209-4 (LPDDR4) and its LPDDR4X addendum (Standard): two independent 16-bit
  channels per die, 8 banks per channel, burst length 16 or 32, VDDQ 0.6 V for LPDDR4X.
  Written from the published standard's summary; the full text is behind JEDEC registration.

## Transistor (Typical)
- Angstronomics, "The truth of TSMC 5nm" (measured on A15: gate pitch ~51 nm,
  fin pitch 28 nm, cell height ~210 nm):
  https://www.angstronomics.com/p/the-truth-of-tsmc-5nm

## Energy (Typical)
- M. Horowitz, "Computing's energy problem (and what we can do about it)", ISSCC 2014, 45 nm:
  32-bit add 0.1 pJ; 64-bit read from 8 KB / 32 KB / 1 MB SRAM about 10 / 20 / 100 pJ;
  DRAM access 1.3 to 2.6 nJ ("1 to 2 nJ" in the text); DRAM I/O over 20 pJ per bit.
  https://www.gwern.net/doc/cs/hardware/2014-horowitz-2.pdf

## Derived in this model
- 68.3 GB/s = 4,266 MT/s x 128 bit / 8.
- GPU clock ~1.27 GHz = 2.6 TFLOPS / (1,024 ALUs x 2).
- ~134 MTr/mm2 = 16 bn / 119 mm2.

## Not rechecked
- Icestorm clock (2.064 GHz from WikiChip; Typical). M1 DRAM latency is not used in the model.

## Illustrative in build step 2
- Per-block power in the four "Power view" situations (Apple publishes none); only the principle
  (unused blocks switched off; Icestorm about a tenth of Firestorm's power, Apple) is sourced.
- The fabric's shape (drawn as a star around the SLC) and the smaller blocks' positions.
- Energy per bit from voltage: (1.2 V / 0.6 V)^2 = 4, from E = C V^2 per transition, for the same wire.

## Illustrative in build steps 3 and 4
- Number of DRAM dies per package (drawn as 16 Gbit dies: 2 per 4 GB package, 4 per 8 GB), their
  staircase arrangement and how the 4 channels of a package are wired to them.
- Photo traffic times on the memory level: peak-bandwidth arithmetic (48.8 MB / GB/s), not measured.
- Icestorm drawn 4 wide at decode; x86 instruction lengths in the decode strip are an example.
- The arrangement inside a GPU core and inside a Neural Engine core (Apple publishes neither);
  the MAC-array drawing; the 6 x 6 picture and 3 x 3 edge filter are a teaching example.
- 5.5 trillion MACs per second = 11 TOPS / 2 (derived); about 344 billion per core (derived).

## Build step 5
- Transistor: Angstronomics (above) gives N5's gate pitch (≈ 51 nm), fin pitch (28 nm), M0 pitch (28 nm)
  and cell height (≈ 210 nm). N5's fin width (≈ 6), fin height (≈ 50) and gate length (≈ 16 nm) are not
  published: Illustrative. Intel 10 nm as in CPU-3D (IEDM 2017 via WikiChip).
- History (Typical unless marked): P.A. Semi bought 2008; A4 in 2010; A7 (2013) first 64-bit phone
  processor; WWDC June 2020 announcement and November 2020 M1 Macs (Apple newsroom, Standard);
  M1 as an enlarged A14 (AnandTech deep dive); Rosetta 2 and the hardware x86 memory-ordering
  switch (reverse-engineered by independent researchers, Typical).
- Journey "One photo": frame sizes 4032 × 3024 × 4 B = 48.8 MB and 2560 × 1600 × 4 B = 16.4 MB;
  times = size ÷ 68.3 GB/s (derived). The ISP's position on the die and the address interleaving
  across channels are not published: Illustrative.
