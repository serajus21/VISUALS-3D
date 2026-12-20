# Components-3D

Interactive 3D models of computer components for self-study: exploded and
assembled views, free rotation and dragging, and drill-down from the whole
part to its smallest working element.

## Home page
Run `./hub/run.sh` from the Components-3D folder and open http://localhost:8080 for the home page linking all explorers (it also starts each explorer on its own port, 8000–8003). Design: hub/docs/HOME-DESIGN.md.

## Conventions
- One folder per component (RAM-3D, CPU-3D, ...), each with its own index.html.
- Each component starts with a DESIGN.md that is approved before building.
- Every view is labelled Standard, Typical, or Illustrative for accuracy.

## Components
| Folder | Status |
|---|---|
| RAM-3D (DDR4 SO-DIMM, 8 GB) | Complete: six levels, animations, address journey, guided tour |
| CPU-3D (Intel Core i5-1135G7, Tiger Lake) | Complete: six levels, instruction journey (hands over to RAM-3D), guided tour |
| GPU-3D (NVIDIA GeForce MX330, GP108) | Complete: seven levels + GDDR5 chip, kernel journey, guided tour |
| SSD-3D (Intel SSD 660p 512 GB, M.2 NVMe, 3D QLC NAND) | Complete: drive, package, die, block, string, cell, controller; Read-a-file journey, tour, Space notes |
