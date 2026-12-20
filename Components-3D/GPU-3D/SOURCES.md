# Sources (read 10 December 2026)

## Your own machine (10 Dec 2026)
- `lspci -nn`: `GP108M [GeForce MX330] [10de:1d16]` and `TigerLake-LP GT2 [Iris Xe Graphics] [8086:9a49]`.
- `lspci -vv`: `LnkCap: Speed 8GT/s, Width x4`; `LnkSta: Speed 2.5GT/s (downgraded), Width x4`.

## Standard (published by the maker or the standards body)
- Intel support article 000020962, "Frequently Asked Questions for Intel Graphics Memory": integrated
  graphics "doesn't use a separate memory bank"; reported dedicated memory is "fictitious"; shared limit
  about half of system memory. https://www.intel.com/content/www/us/en/support/articles/000020962/graphics.html
- NVIDIA, Pascal Tuning Guide: 128 FP32 cores and 4 warp schedulers per SM (GP104 class), 64 K 32-bit
  registers per SM, 96 KB shared memory (GP104), 64 warps / 32 blocks per SM, warp size 32, 255 registers
  per thread. https://docs.nvidia.com/cuda/pascal-tuning-guide/index.html
- Micron, 8 Gb GDDR5 SGRAM brief: x32, 16 banks in 4 bank groups, 8n prefetch, CK and WCK (WCK = 2 x CK,
  data on both edges), 6 to 8 Gb/s, 170-ball FBGA 12 x 14 mm, 1.35 / 1.5 V, CRC-8 error detection.
  https://www.mouser.com/datasheet/2/671/8gb_gddr5_sgram_brief-1285024.pdf
- PCI Express 3.0: 8 GT/s per lane, 128b/130b encoding; PCIe 1.0: 2.5 GT/s, 8b/10b (PCI-SIG).

## Typical (third-party databases and measurements)
- TechPowerUp, GeForce MX330 and GP108: Samsung 14 nm, 1.8 billion transistors, 74 mm2, 384 shaders in
  3 SMs, 1 GPC, 24 TMUs, 16 ROPs, 512 KB L2, 48 KB L1 per SM, 2 GB GDDR5 64-bit at 7 Gbps (56 GB/s),
  PCIe 3.0 x4, FCBGA-595. https://www.techpowerup.com/gpu-specs/geforce-mx330.c3493
- Notebookcheck, GeForce MX330: N17S-G3 1531 to 1594 MHz at 25 W; N17S-LP 746 to 936 MHz at 12 W;
  Optimus. https://www.notebookcheck.net/NVIDIA-GeForce-MX330-Laptop-Graphics-Card.448872.0.html
- nouveau project: NV138 is GP108 (kernel bug 101601, "Nvidia GT 1030 (NV138/GP108) support").

## Illustrative (not public)
- Board layout of the ASUS X513EP, power stage parts, package outline (23 x 23 mm) and ball arrangement.
- GP108 die floorplan: no annotated die photograph has been published; block counts follow the
  sources above, placement is drawn to be understood.

## Steps 2 and 3
- SM partitions (instruction buffer, warp scheduler, 2 dispatch units, 16 K registers, 32 FP32 cores,
  8 LD/ST, 8 SFU), 8 texture units, PolyMorph engine: NVIDIA GeForce GTX 1080 (GP104) whitepaper, 2016,
  SM diagram (Typical for GP108, which uses the same SM).
- Occupancy: CUDA occupancy rules for compute capability 6.1 (register allocation per warp in units of 256,
  64 warps, 32 blocks per SM): NVIDIA CUDA C++ Programming Guide, compute capabilities table.
- Crossbar between SMs and L2, L2 beside memory controllers with ROPs: NVIDIA Pascal block diagrams (Typical).
- GDDR5 timings: tCCDL = 3 tCK, 16,384 refreshes per 32 ms (Micron brief above). tRCD "10 to 15 ns" is a
  typical order of magnitude, not a figure for this chip.
- Warp-level demonstrations: the scheduler is simulated "greedy-then-oldest" with a 24-cycle memory wait;
  real waits are several hundred cycles and real schedulers are not public (Illustrative).

## Steps 4 and 5
- IEEE 754-2008 binary32 format and fused multiply-add with a single rounding (Standard). The FMA datapath
  stages are the textbook structure; NVIDIA's circuit is not published (Illustrative).
- Samsung 14 nm (Exynos 7420, measured by TechInsights; presented by D. James, AVS Joint Technical Group 2015):
  fin pitch 48 nm, fin width ≈ 8 nm, functional fin height ≈ 38 nm, gate pitch ≈ 78 nm, shortest gate length
  observed ≈ 27 nm. https://nccavs-usergroups.avs.org/wp-content/uploads/JTG2015/JTG2015_7JamesRevSm.pdf
  Metal pitch 64 nm: commonly quoted figure (Typical). GP108 uses the related 14LPP process.
- Intel 10 nm figures as in CPU-3D (IEDM 2017 via WikiChip).
- Kernel journey: GPU global-memory latency "400 to 500 cycles" is an order of magnitude from published
  microbenchmarks of Pascal GPUs (Typical); "about a microsecond" for a PCIe doorbell is an order of magnitude
  (Typical). SAXPY arithmetic (12 bytes per element, 2 operations) is exact.
