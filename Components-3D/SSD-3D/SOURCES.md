# Sources (read 10 December 2026)

## Your own machine
- GNOME Settings screenshots: ASUS VivoBook X513EPN_X513EP, firmware X513EPN.306, 8 GiB RAM,
  i5-1135G7; "Disk Capacity: Unknown".
- Your terminal (10 Dec 2026): `lsblk`: `nvme0n1 476.9G INTEL SSDPEKNW512G8 nvme`;
  `lspci -vv`: `10000:e1:00.0 Non-Volatile memory controller: Intel Corporation SSD 660P Series (rev 03)`,
  `LnkCap: Speed 8GT/s, Width x4`, `LnkSta: Speed 8GT/s, Width x2 (downgraded)`;
  `nvme id-ctrl`: `mn INTEL SSDPEKNW512G8`, `fr 004C`, `hmpre 0`, `hmmin 0`.

## Your drive, Intel SSD 660p 512 GB (Typical unless marked)
- AnandTech, "The Intel SSD 660p SSD Review: QLC NAND Arrives For Consumer SSDs" (2018): Silicon Motion
  SM2263, 4-channel; 256 MB DDR3 DRAM; Intel 64-layer 3D QLC, 1 Tbit per die, four dies in the 512 GB;
  single-sided M.2 2280, PCIe 3.0 x4, NVMe 1.3; SLC cache 6 GB minimum, 76 GB maximum (512 GB);
  100 TBW, 5-year warranty. https://at-web1.www.anandtech.com/print/13078/the-intel-ssd-660p-ssd-review-qlc-nand-arrives
- Tom's Hardware, "Intel SSD 660p review": 512 GB rated 1,500 MB/s read, 1,000 MB/s write, 100 TBW;
  256 MB Nanya DDR3L; vertical floating-gate cell; 1 TB model has two 512 GB packages; 1 TB falls to
  about 100 MB/s after its cache is exhausted. https://www.tomshardware.com/reviews/intel-ssd-660p-qlc-nvme,5719.html
- PC Watch (report of the Intel/Micron conference paper): 1 Tbit 64-layer QLC die, 159.7 mm2,
  6.41 Gbit/mm2, CMOS under the array, two-step QLC programming (8 levels, then 16).
  https://pc.watch.impress.co.jp/docs/news/event/1156592.html
- Inference (mine): one NAND package of 4 dies in the 512 GB; x2 width from the laptop's wiring;
  the "10000" PCI domain indicating Intel VMD.

## Standard (specifications and makers' datasheets)
- M.2 form factor (PCI-SIG M.2 specification, as summarised by Wikipedia "M.2"): edge connector with
  75 positions and up to 67 pins; key M notch at pins 59 to 66, carrying PCIe x4, SATA and SMBus;
  "2280" = 22 x 80 mm; components at most 1.5 mm per side; 3.3 V and 1.8 V pins.
  https://en.wikipedia.org/wiki/M.2
- PCI Express 3.0: 8 GT/s per lane, 128b/130b encoding (PCI-SIG). x4 gives 3.94 GB/s each way (derived).
- NVM Express Base Specification (summarised by the OSDev wiki): 64-byte submission entries, 16-byte
  completion entries, doorbell registers in BAR0 at 0x1000 + (2y) x stride, admin queue ID 0, phase bit.
  https://wiki.osdev.org/NVMe and https://nvmexpress.org/specifications/
- Host Memory Buffer introduced in NVMe 1.2; holds the logical-to-physical mapping table of DRAM-less
  drives. ServeTheHome, "What are Host Memory Buffer or HMB NVMe SSDs".
  https://www.servethehome.com/what-are-host-memory-buffer-or-hmb-nvme-ssds/
- Kioxia BG4 white paper: an example DRAM-less PCIe 3.0 x4 drive with 96-layer BiCS flash using HMB,
  HMB data protected by SECDED. https://americas.kioxia.com/en-ca/business/resources/white-paper/bg4-white-paper.html

## Typical (a real die's datasheet, third-party analyses)
- Frontgrade UT81NDQ512G8T, 4 Tb TLC NAND datasheet (eight 512 Gb LUNs): 4 planes per LUN,
  504 blocks per plane, 2304 pages per block, 18,592-byte page (16,384 + 2,208 spare),
  tR about 74 us (51 us snap read, 88 us multi-plane), tPROG about 1.9 ms, tBERS about 15 ms,
  3,000 P/E cycles TLC (40,000 SLC), read retry and auto read calibration required;
  radiation total dose 30 to 50 krad(Si).
  https://frontgrade.com/sites/default/files/documents/Datasheet-UT81NDQ512G8T.pdf
- TechInsights, "Comparison of latest 3D NAND products" (2022): 128 to 232 layers, word-line pitch 43 to
  58 nm, two decks for most 128 L and above, CMOS under array (Micron), periphery under cell (SK hynix),
  cell over periphery (Samsung), Xtacking (YMTC).
  https://www.techinsights.com/blog/comparison-latest-3d-nand-products-ymtc-samsung-sk-hynix-and-micron
- Tom's Hardware, "Micron now shipping 176-layer 3D TLC NAND" (2020): 512 Gb dies, two 88-layer decks,
  replacement gate, second-generation charge trap, CMOS under array, ONFI up to 1,600 MT/s vs
  1,200 MT/s for 96 L and 128 L, up to 16 dies per package.
  https://www.tomshardware.com/news/micron-now-shipping-176-layer-3d-tlc-nand-flash
- Micron MT29F256G08CJAAB (older planar MLC) datasheet, for comparison: 8 KiB pages, 256 pages per
  block, 2 planes, tPROG 1.3 ms, tBERS 3.8 ms.

## Controller (step 4)
- SM2263: 4 channels, 4 chip enables each; NV-DDR3 up to 800 MT/s (ONFI 4.0, Toggle 3.0);
  NANDXtend: 2 KB-codeword LDPC, embedded RAID engine, SRAM ECC; PCIe 3.0 x4, NVMe 1.3;
  SM2263EN with DRAM, SM2263XT DRAM-less with HMB. Typical (ssdwiki.com, Silicon Motion product
  summary; Tom's Hardware). Core count not disclosed ("most likely dual-core", Tom's Hardware).

## Illustrative (not public, or my own inference)
- QLC die planes, page and block size and timings (not published); SM2263 internal layout.
- Controller floorplan; board layout; package ball count beyond the ONFI 132/152-ball families.
- 2304 pages = 96 word lines x 8 strings per bit line x 3 bits: my decomposition, not in the datasheet.
- Throughput and endurance estimates in DESIGN.md section 2.6 are approximate arithmetic.
- Cell-level teaching model (js/data/cellmodel.js): erased level near -2.5 V, programmed windows
  0.6 to 5.0 V, window widths, electron counts (at most about 300), the leakage and wear curves and
  the error-rate estimate are chosen to show the trend, not measured from the 660p.
- Block and string drawings: number of strings drawn, layer thicknesses (word line 30 nm, oxide
  25 nm), hole radii; the pulse voltages in captions (about 16-20 V) are typical textbook values.
- Controller level: the functional layout; the 12-block flash of demonstrations ① and ② (a third
  spare, far more than a real drive) and its striping; greedy garbage collection; the wear model
  (80 erases a block a year, 10 % of blocks taking 90 % of writes, about 7 % spare blocks);
  error rates, the quick and strong correction limits (65 and 165 bits per codeword) and the
  halving of errors by read retry. The mechanisms are standard; the numbers are chosen to teach.
- "Read a file" times: Linux overhead 2 µs each way, the 80 µs sense time and the 20 µs channel
  time are orders of magnitude, not measurements of your drive.
