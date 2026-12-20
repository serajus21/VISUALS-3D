# Sources (read 10 December 2026)

## Standard (published by Intel)
- Intel ARK, Core i5-1135G7 specifications: 4 cores / 8 threads, 4.2 GHz max turbo,
  8 MB cache, cTDP 12 to 28 W, 80 EU Iris Xe up to 1.3 GHz, DDR4-3200 / LPDDR4x-4267,
  2 channels, PCIe Gen 4 (CPU) / Gen 3 (PCH), Thunderbolt 4, FCBGA1449, package 45.5 x 25,
  10 nm SuperFin, Tjunction 100 C.
  https://www.intel.com/content/www/us/en/products/sku/208922/intel-core-i51135g7-processor-8m-cache-up-to-4-20-ghz-with-ipu/specifications.html
- Your own `lscpu` (10 Dec 2026): 4 cores x 2 threads; L1d 48 KB, L1i 32 KB, L2 1.25 MB per core; L3 8 MB.

## Typical (third-party measurement or design-family knowledge)
- AnandTech, "Intel's 11th Gen Core Tiger Lake SoC Detailed: SuperFin, Willow Cove and Xe-LP" (2020):
  L2 1.25 MB 20-way, L3 12 MB on the quad-core die, dual ring 2 x 32 B/cycle.
  https://at-web1.www.anandtech.com/show/15971/intels-11th-gen-core-tiger-lake-soc-detailed-superfin-willow-cove-and-xelp/3
- AnandTech, "Examining Intel's Ice Lake Processors: Sunny Cove" (2019): ROB 352, 10 ports, 5 decoders, 2.25K micro-op cache.
  https://at-web1.www.anandtech.com/show/14514/examining-intels-ice-lake-microarchitecture-and-sunny-cove/3
- Tiger Lake die size 13.6 x 10.7 mm (146.1 mm2), 96 EU on the die: Wikipedia, Tiger Lake (microprocessor).
- Intel 10 nm: fin pitch 34 nm, gate pitch 54 nm, minimum metal pitch 36 nm (IEDM 2017), via WikiChip Fuse.
  https://fuse.wikichip.org/news/525/iedm-2017-isscc-2018-intels-10nm-switching-to-cobalt-interconnects/3

## Die floorplan (step 2)
- Block arrangement after Intel's Hot Chips 2020 Tiger Lake die photograph, as annotated by Locuza
  (unofficial), reported by Tom's Hardware: system agent and I/O left, cores centre-left, ring in the
  centre, Thunderbolt upper right, Xe graphics lower right.
  https://www.tomshardware.com/news/intel-details-tiger-lake-at-hot-chips-2020-die-revealed
- Xe-LP: 96 EUs in 6 sub-slices of 16 (i5: 80 enabled). Latencies in the cache-miss walkthrough
  (L1 ≈ 5 cycles Standard; L2 ≈ 14 cycles, DRAM ≈ 100 ns Typical) are orders of magnitude.

## Core and pipeline (step 3)
- Load buffer 128 / store buffer 72 (Intel, Architecture Day 2018; Skylake was 72 / 56), ROB 352,
  10 ports and their units, micro-op cache ≈ 2.25 K: Intel via AnandTech (Sunny Cove article above).
- Scheduler ≈ 160 (+65% over Skylake), rename 5-wide, decode ≈ 4 instructions / cycle sustained,
  BTB ≈ 4–5 K, Tiger Lake L2 latency 14 cycles, store-to-load forwarding 5 cycles:
  Chips and Cheese, "Sunny Cove: Intel's Lost Generation" (2022).
  https://chipsandcheese.com/p/sunny-cove-intels-lost-generation
- Pipeline level is a teaching simulator: 4-wide, 7 stage groups, window of 13 (Illustrative).

## Step 4: logic and transistor
- Intel 10 nm process: fin pitch 34 nm, fin width ~7 nm, fin height ~46 nm, gate pitch 54 nm,
  gate length 18 nm, minimum metal pitch 36 nm, cobalt contacts and lower metal, contact over
  active gate (COAG). Intel, IEDM 2017 paper; summarised by WikiChip, "10 nm lithography process"
  and "Intel 10 nm" pages. SuperFin (Tiger Lake) improvements: Intel Architecture Day 2020.
- SRAM 6T and DRAM 1T1C cell operation, 64 ms refresh window: JEDEC DDR4 (JESD79-4) and standard
  textbooks (e.g. Rabaey, Chandrakasan and Nikolic, "Digital Integrated Circuits").
- Illustrative in step 4: the adder and flip-flop are textbook logic, not Intel's actual cells;
  the first-metal routing pattern; contact sizes; leak speed of the DRAM capacitor (sped up).

## Step 5: instruction journey
- Load-to-use latencies on the i7-1185G7 (same die): L1D 5 cycles, L2 14 cycles, L3 39-45 cycles,
  DRAM ~98 ns with LPDDR4X-4266. AnandTech, "Intel's Tiger Lake 11th Gen Core i7-1185G7 Review and
  Deep Dive" (2020), page 4. https://www.anandtech.com/show/16084/intel-tiger-lake-review-deep-dive-core-11th-gen/4
- Instruction encodings (ADD r64, r/m64 = REX.W 03 /r; ADD r/m64, r64 = REX.W 01 /r) and micro-fusion
  of load+ALU instructions: Intel 64 and IA-32 Architectures Software Developer's Manual, Vol. 2, and the
  Intel Optimization Reference Manual.
- Illustrative in step 5: the example virtual and physical addresses, the L3 slice hash, the channel
  mapping (RAM-3D shows one module), and about 280 integer physical registers (third-party estimate).

## Illustrative in steps 1 to 3
- Core level: positions of units inside the core (functional layout, not physical).
- Die level: exact block boundaries, ring stop positions, core internals, the L3 address hash.
- Ball arrangement and pitch (count of 1449 is Standard), die positions on the package, PCH die size,
  substrate layer thicknesses, bump spacing, capacitor count and positions, floorplan block positions,
  and which L3 portions and graphics sub-slice are fused off in the i5.

## Space notes (background knowledge, not i5 facts)
- RAD750 radiation-hardened processor (BAE Systems), ~200 MHz, used on Curiosity and Perseverance.
- Column grid arrays, tin whiskers, single-event upsets and latch-up: standard topics in
  space electronics reliability literature (e.g. NASA NEPP and ESA ECSS guidance).
