// Die floorplan, shared by the die artwork (package level) and the die level.
// Coordinates: millimetres on the die face, origin at the top-left corner,
// x across the die (short side), z down the die (long side).
// Badge: Illustrative. DDR4 dies commonly place the pads in a central spine and the
// control logic in a central band, with banks in the four quadrants; exact layouts are
// proprietary and differ between manufacturers.

export function floorplan(build) {
  const W = build.die.x, H = build.die.z;
  const spine = 0.6;          // central spine (pads) width
  const band = 1.3;           // central band (control logic) height
  const edge = 0.1;
  const quads = [
    { x0: edge, x1: W / 2 - spine / 2, z0: edge, z1: H / 2 - band / 2, side: 'L', half: 'T' },
    { x0: edge, x1: W / 2 - spine / 2, z0: H / 2 + band / 2, z1: H - edge, side: 'L', half: 'B' },
    { x0: W / 2 + spine / 2, x1: W - edge, z0: edge, z1: H / 2 - band / 2, side: 'R', half: 'T' },
    { x0: W / 2 + spine / 2, x1: W - edge, z0: H / 2 + band / 2, z1: H - edge, side: 'R', half: 'B' },
  ];
  const gap = 0.08;
  const banks = [];
  quads.forEach((q, qi) => {
    const perQuad = (build.bankGroups * build.banksPerGroup) / 4; // 2 (Build A) or 4 (Build B)
    const cols = perQuad === 4 ? 2 : 1;
    const rows = perQuad / cols;
    const bw = (q.x1 - q.x0 - gap * (cols - 1)) / cols;
    const bh = (q.z1 - q.z0 - gap * (rows - 1)) / rows;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        let g, b;
        if (build.bankGroups === 2) { g = q.side === 'L' ? 0 : 1; b = (q.half === 'T' ? 0 : 2) + r; }
        else { g = qi; b = r * cols + c; }
        banks.push({
          g, b, x: q.x0 + c * (bw + gap), z: q.z0 + r * (bh + gap), w: bw, h: bh,
          rowDecSide: q.side === 'L' ? 'right' : 'left',     // row decoder faces the spine
          colDecSide: q.half === 'T' ? 'bottom' : 'top',     // column decoder faces the band
        });
      }
    }
  });
  banks.sort((a, b) => a.g - b.g || a.b - b.b);

  // Blocks of control logic in the central band (left and right of the spine).
  const bz = H / 2 - band / 2 + 0.12, bh = band - 0.24;
  const L0 = edge, L1 = W / 2 - spine / 2 - 0.05, R0 = W / 2 + spine / 2 + 0.05, R1 = W - edge;
  const lw = (L1 - L0 - 0.1) / 3, rw = (R1 - R0 - 0.1) / 3;
  const blocks = [
    { id: 'vgen', name: 'Voltage generators', x: L0, w: lw, color: '#b45309' },
    { id: 'refresh', name: 'Refresh counter', x: L0 + lw + 0.05, w: lw, color: '#0f766e' },
    { id: 'cmd', name: 'Command & address decoder', x: L0 + 2 * (lw + 0.05), w: lw, color: '#1d4ed8' },
    { id: 'serdes', name: 'Data serialiser (8n prefetch)', x: R0, w: rw, color: '#7c3aed' },
    { id: 'dll', name: 'DLL (clock alignment)', x: R0 + rw + 0.05, w: rw, color: '#be185d' },
    { id: 'mr', name: 'Mode registers & control', x: R0 + 2 * (rw + 0.05), w: rw, color: '#4d7c0f' },
  ].map((b) => ({ ...b, z: bz, h: bh }));

  // Bond pads: two staggered rows down the spine.
  const pads = [];
  const nPads = 24;
  for (let i = 0; i < nPads; i++) {
    const z = H / 2 - 4.6 * (H / 10.8) + (i * 9.2 * (H / 10.8)) / (nPads - 1);
    pads.push([W / 2 - 0.15, z], [W / 2 + 0.15, z]);
  }
  return { W, H, spine, band, banks, blocks, pads };
}

export const GROUP_COLORS = ['#6d5fd0', '#2f9bb3', '#c08a2e', '#3fa36b'];
