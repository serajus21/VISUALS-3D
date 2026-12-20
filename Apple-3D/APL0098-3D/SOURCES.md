# Sources for APL0098-3D

Apple never published a specification of the APL0098. What is known comes from teardowns, from Arm's
documentation of the CPU core, from JEDEC for Mobile DDR, and from software and measurement.

## Standard (maker or specification)
- Arm, *ARM1176JZF-S Technical Reference Manual* (DDI0301): 8-stage pipeline, ALU / MAC / load-store pipes,
  static + dynamic branch prediction, return stack, VFP11, TrustZone, Jazelle. https://developer.arm.com/documentation/ddi0301/
- JEDEC JESD209 (LPDDR / Mobile DDR): 1.8 V, 4 banks at 1 Gb, PASR, TCSR, deep power-down, 64 ms refresh.
- Apple: iPhone announcement (9 January 2007), launch (29 June 2007), iPhone 3G (11 July 2008), screen 320 × 480 at 163 ppi.
- Intel press release, 13 August 2002 (90 nm: 50 nm gate, 1.2 nm oxide, 7 copper layers, 1 µm² SRAM cell):
  https://www.intel.com/pressroom/archive/releases/2002/20020813tech.htm
- Microchip ATmega328P datasheet (TQFP-32 7 × 7 mm, 16 MHz, 2 KB SRAM); Intel ARK i5-1135G7 (as in CPU-3D).

## Typical (independent)
- iFixit, *iPhone 1st Generation Teardown*: markings 339S0030 ARM, 8900B, K4X1G153PC; memory stacked on the processor.
  https://www.ifixit.com/Teardown/iPhone+1st+Generation+Teardown/599
- Solid State Technology / Semiconductor International, September 2007, "Looking inside Apple's iPhone":
  Samsung application processor in package-on-package with a 1 Gbit DDR SDRAM.
  https://sst.semiconductor-digest.com/2007/09/sst-september-2007-looking-inside-apples-iphone-rad-hard-technology/
- Wikipedia, *Early iPhone systems-on-chip* and *List of Samsung systems on a chip*: S5L8900 = APL0098, 90 nm,
  ARM1176JZF-S, 412 MHz (underclocked from about 667 MHz, PhoneDB), 103 MHz bus, 16 + 16 KB L1, PowerVR MBX Lite.
- Low End Mac, *Apple Silicon: "Apple A1" S5L8900 chip specs* (2025): LPDDR-266, 16-bit, ≈ 533 MB/s, GPU clock 60–103 MHz.
  https://lowendmac.com/2025/apple-silicon-apple-a1-s5l8900-chip-specs/
- 7-cpu.com, *ARM11* (measured): L1 16 KB 4-way 32 B lines, micro-TLB 10, main TLB 64, BTAC 128, return stack 3,
  misprediction 6 cycles, RAM latency ≈ 180 ns. https://www.7-cpu.com/cpu/ARM11.html
- Design & Reuse, *PowerVR MBX: creating an IP standard* (tile-based rendering). Raspberry Pi documentation:
  BCM2835 = the same ARM1176JZF-S, with PoP DRAM on the Pi Zero.
- WikiChip, *90 nm*: contacted gate pitch ≈ 240–260 nm across makers.
- Samsung 1 Gb ×16 Mobile DDR datasheets (K4X1G163PC family): 16K rows × 1K columns × 4 banks.
- CPU-3D (this project): Intel 10 nm fin and gate figures; your i5 package size.

## Illustrative (not published; drawn plausibly)
Package outline (≈ 14 × 14 mm), ball counts and pitches, layer build, bonding method, die sizes and the S5L8900
floorplan; tile size of the GPU; power-view levels; the 90 nm transistor's width, contacts and metal;
the memory-traffic arithmetic (derived from the figures above, with an assumed overdraw of 2.5).

## Not confirmed, therefore not used
- Transistor count (one recent site gives ≈ 125 million without a source).
- Wikipedia's "128 MiB eDRAM": the teardowns show a separate DRAM die in a stacked package, not embedded DRAM.
- iFixit's 2007 guess of "620 MHz" and of two 512 Mb DRAM chips: later sources and the K4X1G marking (one 1 Gb part) disagree.
