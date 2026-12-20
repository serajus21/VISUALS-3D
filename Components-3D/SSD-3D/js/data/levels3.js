// Texts and side-panel charts for build step 4: the controller (side branch of the drive).
// Badges as in ssd.js. Sources: SOURCES.md.
import { SIM, PAGE, where, newFlash, WEAR, newWear, wearStats, ECC, newEcc, rber } from './ftlsim.js';

export function ctrlState(v, state) {
  const C = state.ctrl || (state.ctrl = { demo: 'ftl' });
  if (!C.F) C.F = newFlash();
  if (!C.G) C.G = newFlash();
  const limit = v.cell === 'QLC' ? 1000 : 3000;
  if (!C.W || C.W.limit !== limit) C.W = newWear(limit);
  if (!C.E || C.E.mode !== v.cell) C.E = newEcc(v.cell);
  return C;
}

const CHC = ['#56ccf2', '#f2994a', '#6fcf97', '#bb6bd9'];

function flashSvg(F, note) {
  const W = 330, cw = 26, ph = 13, x0 = 8, y0 = 16, H = y0 + SIM.PP * ph + 34;
  let s = `<svg class="vth" viewBox="0 0 ${W} ${H}" width="100%" xmlns="http://www.w3.org/2000/svg">`;
  for (let b = 0; b < SIM.NB; b++) {
    const x = x0 + b * cw;
    s += `<text x="${x + cw / 2 - 1}" y="11" fill="#94a3b8" font-size="8" text-anchor="middle">B${b}</text>`;
    for (let k = 0; k < SIM.PP; k++) {
      const p = b * SIM.PP + k, y = y0 + k * ph, st = F.st[p];
      const fill = st === PAGE.VALID ? '#1f5f8b' : st === PAGE.STALE ? '#5b1f24' : '#172033';
      const stroke = F.touched.has(p) ? '#4ade80' : F.staled.has(p) ? '#ef4444' : '#334155';
      s += `<rect x="${x}" y="${y}" width="${cw - 3}" height="${ph - 2}" rx="1.5" fill="${fill}" stroke="${stroke}" stroke-width="${F.touched.has(p) || F.staled.has(p) ? 1.6 : 0.6}"/>`;
      s += `<rect x="${x}" y="${y}" width="2.2" height="${ph - 2}" fill="${CHC[where(p).ch]}"/>`;
      if (st === PAGE.VALID) s += `<text x="${x + (cw - 3) / 2}" y="${y + 8.5}" fill="#e2e8f0" font-size="7" text-anchor="middle">${F.own[p]}</text>`;
      if (st === PAGE.STALE) s += `<line x1="${x + 3}" y1="${y + 2}" x2="${x + cw - 6}" y2="${y + ph - 4}" stroke="#ef4444" stroke-width=".7"/>`;
    }
    const by = y0 + SIM.PP * ph;
    if (b === F.active) s += `<rect x="${x - 1.5}" y="${y0 - 1.5}" width="${cw}" height="${SIM.PP * ph + 1}" fill="none" stroke="#f2c94c" stroke-width="1.2"/>`;
    if (b === F.victim) s += `<rect x="${x - 1.5}" y="${y0 - 1.5}" width="${cw}" height="${SIM.PP * ph + 1}" fill="none" stroke="#ef4444" stroke-dasharray="3 2" stroke-width="1.2"/>`;
  }
  const by = y0 + SIM.PP * ph;
  s += `<text x="${x0}" y="${by + 16}" fill="#94a3b8" font-size="8">Column: one block striped over 4 channels (edge colour). Number: logical page.</text>`;
  s += `<text x="${x0}" y="${by + 28}" fill="#94a3b8" font-size="8">${note}</text></svg>`;
  return s;
}

function mapTable(F) {
  const f = F.files[F.files.length - 1];
  if (!f) return '';
  const rows = [0, 1, 2, 3].map((k) => {
    const p = F.map[f.l + k];
    if (p < 0) return `<tr><td>Logical ${f.l + k}</td><td>(none)</td></tr>`;
    const w = where(p);
    return `<tr><td>Logical ${f.l + k}</td><td>ch ${w.ch} · pl ${w.plane} · blk ${w.block} · pg ${w.page}</td></tr>`;
  }).join('');
  return `<h3>The map, for file ${f.name}</h3><table>${rows}</table><p class="note" style="font-size:12px;color:#94a3b8">ch: channel · pl: plane · blk: block · pg: page within that channel\'s part of the block. One file\'s pages land on all four channels, so they can be read at once.</p>`;
}

function wearSvg(Wr) {
  const W = 330, cw = 6.6, ch = 3.4, x0 = 7, y0 = 4, H = y0 + WEAR.ROWS * ch + 22;
  let s = `<svg class="vth" viewBox="0 0 ${W} ${H}" width="100%" xmlns="http://www.w3.org/2000/svg">`;
  for (let b = 0; b < WEAR.NB; b++) {
    const c = Wr.counts[b] / Wr.limit, x = x0 + (b % WEAR.COLS) * cw, y = y0 + Math.floor(b / WEAR.COLS) * ch;
    const col = c >= 1 ? '#ffffff' : `hsl(${Math.round(220 - 220 * Math.min(1, c))},75%,${Math.round(22 + 33 * Math.min(1, c))}%)`;
    s += `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${cw - 0.6}" height="${ch - 0.6}" fill="${col}"/>`;
  }
  const ly = y0 + WEAR.ROWS * ch + 6;
  for (let k = 0; k <= 10; k++) s += `<rect x="${x0 + k * 12}" y="${ly}" width="12" height="5" fill="${k === 10 ? '#fff' : `hsl(${Math.round(220 - 22 * k)},75%,${Math.round(22 + 3.3 * k)}%)`}"/>`;
  s += `<text x="${x0}" y="${ly + 15}" fill="#94a3b8" font-size="8">0 erases → ${Wr.limit.toLocaleString('en-GB')} (white: worn out)</text>`;
  s += `<text x="${W - 8}" y="${ly + 15}" fill="#94a3b8" font-size="8" text-anchor="end">one square = one block, 2016 blocks</text></svg>`;
  return s;
}

function eccSvg(E) {
  const W = 330, H = 150, x0 = 30, y0 = H - 22, top = 10;
  const L = E.last;
  const maxV = Math.max(ECC.SOFT * 1.25, ...(L ? L.errs : [0]));
  const Y = (v) => y0 - v / maxV * (y0 - top);
  let s = `<svg class="vth" viewBox="0 0 ${W} ${H}" width="100%" xmlns="http://www.w3.org/2000/svg">`;
  s += `<line x1="${x0}" y1="${y0}" x2="${W - 8}" y2="${y0}" stroke="#475569"/>`;
  s += `<line x1="${x0}" y1="${Y(ECC.HARD)}" x2="${W - 8}" y2="${Y(ECC.HARD)}" stroke="#4ade80" stroke-dasharray="4 3"/><text x="${x0 - 3}" y="${Y(ECC.HARD) + 3}" fill="#4ade80" font-size="8" text-anchor="end">${ECC.HARD}</text>`;
  s += `<line x1="${x0}" y1="${Y(ECC.SOFT)}" x2="${W - 8}" y2="${Y(ECC.SOFT)}" stroke="#f2c94c" stroke-dasharray="4 3"/><text x="${x0 - 3}" y="${Y(ECC.SOFT) + 3}" fill="#f2c94c" font-size="8" text-anchor="end">${ECC.SOFT}</text>`;
  const bw = (W - 8 - x0) / ECC.CW;
  if (L) L.errs.forEach((e, i) => {
    const a = L.after[i], x = x0 + i * bw + 4;
    const ok = L.stage === 'hard' ? e <= ECC.HARD : L.stage === 'raid' ? false : true;
    s += `<rect x="${x}" y="${Y(e)}" width="${bw - 8}" height="${y0 - Y(e)}" fill="none" stroke="#94a3b8" stroke-dasharray="2 2"/>`;
    const shown = L.stage === 'hard' ? e : a;
    s += `<rect x="${x + 3}" y="${Y(shown)}" width="${bw - 14}" height="${y0 - Y(shown)}" fill="${ok ? '#56ccf2' : '#ef4444'}"/>`;
    s += `<text x="${x + (bw - 8) / 2}" y="${y0 + 10}" fill="#94a3b8" font-size="8" text-anchor="middle">${e}</text>`;
  });
  else s += `<text x="${W / 2}" y="${H / 2}" fill="#94a3b8" font-size="10" text-anchor="middle">Press "Read a page"</text>`;
  s += `<text x="${W - 8}" y="${H - 1}" fill="#64748b" font-size="8" text-anchor="end">8 codewords: bit errors on the first read (dashed) and after retry</text></svg>`;
  return s;
}

const STAGE = {
  hard: ['Corrected at once', 'Every codeword had fewer errors than the decoder\'s quick ("hard-decision") limit. One read.'],
  retry: ['Read retry', 'Too many errors on the first read. The controller asked the die to read again with its reference voltages shifted to follow the drifted windows; the errors halved and the quick decoder succeeded. Two reads.'],
  soft: ['Soft decoding', 'Even after a retry, too many errors for the quick decoder. The die read the page with extra references either side, telling the decoder how confident each bit is ("soft" information); the slower, stronger decoding succeeded. About four reads.'],
  raid: ['Recovered from parity (RAID)', 'Beyond even soft decoding. The controller read the other pages of the stripe and their parity and rebuilt this page, as a RAID array rebuilds a failed disc. About sixteen reads; if this too fails, Linux receives a read error.'],
};

export function levelInfo3(level, v, state) {
  if (level !== 'controller') return null;
  const mine = v.key === 'p660';
  const C = ctrlState(v, state);
  const demoBtns = [['d_ftl', '① Address map (FTL)'], ['d_gc', '② Garbage collection'], ['d_wear', '③ Wear levelling'], ['d_ecc', '④ Error correction']];
  const base = {
    title: mine ? 'The controller: Silicon Motion SM2263' : 'The controller: a DRAM-less SM2263XT-class chip',
    subtitle: 'A small computer that makes flash look like a simple disk', badge: 'Illustrative', noScale: true,
    what: `Behind the PCIe link sits a processor running firmware, with its own fast SRAM, a ${mine ? 'DDR3L interface to the 256 MB DRAM' : 'Host Memory Buffer link to your RAM, in place of DRAM'}, an error-correction engine and four flash channels, each a bus to its dies. The layout drawn here is functional, not the real floor plan, which is not public.`,
    why: 'Flash cannot be overwritten in place, can only be erased a block at a time, wears out and makes errors. Linux expects none of this: it wants numbered 512-byte or 4 KiB sectors that can be rewritten for ever. The controller\'s firmware hides the difference, and its four tasks are shown here, one at a time.',
    facts: [['Channels', '4, with 4 chip enables each'], ['Flash bus', 'NV-DDR3, up to 800 MT/s'], ['ECC', 'LDPC, 2 KiB codewords, plus RAID parity'], ['Host side', 'PCIe 3.0 x4, NVMe 1.3'], ['Cores', 'not disclosed (probably 2)'], ['Map cache', mine ? '256 MB DDR3L (Typical)' : 'SRAM + HMB in your RAM']],
    space: 'A controller in orbit is the weakest part of a flash recorder: an ion can flip a bit in its SRAM or registers and crash the firmware. Space designs protect SRAM and DRAM with their own ECC (EDAC), add watchdog timers that restart a hung processor, scrub memories periodically, and often build the controller in a radiation-tolerant FPGA rather than a consumer chip.',
  };
  const F = C.F, G = C.G;
  if (C.demo === 'ftl') return { ...base,
    html: `<h3>① The address map (flash translation layer)</h3>${flashSvg(F, 'Green: just written or read. Red: stale. Yellow box: the block being filled.')}${mapTable(F)}`,
    deeper: [
      'Linux names data by logical block address (LBA): "sector 1,000,000". The controller keeps a table from each logical 4 KiB page to a physical place: channel, die, plane, block, page. With one 4-byte entry per 4 KiB, the table is about 1/1000 of the capacity: about 512 MB for your drive (Typical rule of thumb). Your 256 MB DRAM holds a large part of it; how Intel\'s firmware handles the rest is not published.',
      'Rewriting does not overwrite. The new data goes to the next free page and the map is updated; the old page is merely marked stale. This is why flash writes are fast despite erases taking milliseconds.',
      'Consecutive pages are spread across channels and planes so that one large read keeps all of them busy at once.',
    ],
    hint: 'Write a file, rewrite one of its pages, read it back. Watch the map table and the pages change.',
    actions: [...demoBtns, ['file', '✎ Write a new file (4 pages)'], ['over', '✎ Rewrite one page of it'], ['read', '▶ Read it back'], ['trim', '🗑 Delete the oldest file (TRIM)'], ['reset', '↺ Empty the drive']] };
  if (C.demo === 'gc') return { ...base,
    html: `<h3>② Garbage collection</h3>${flashSvg(G, G.victim >= 0 ? `Dashed red: block ${G.victim}, the last one collected and erased.` : 'Garbage collection runs when fewer than 2 empty blocks remain.')}<table><tr><td>Written by Linux</td><td>${G.hostW} pages</td></tr><tr><td>Written to flash</td><td>${G.flashW} pages</td></tr><tr><td>Write amplification</td><td>${G.hostW ? (G.flashW / G.hostW).toFixed(2) : '—'}</td></tr><tr><td>Collections / erases</td><td>${G.gcRuns}</td></tr></table>`,
    deeper: [
      'Stale pages are wasted space until their block is erased, but a block also holds valid pages. So the controller picks a block with few valid pages, copies those to a fresh block, and erases the whole block.',
      'Those copies are extra flash writes that Linux never asked for. Flash writes ÷ host writes is the write amplification; it wears the drive and slows writes. It grows as the drive fills, because each victim block then holds more valid pages.',
      'TRIM (in NVMe: Deallocate) is Linux telling the drive which pages a deleted file used, so they need not be copied. Fedora runs it weekly through fstrim.timer.',
      `This model has a third of its flash spare, so collection stays cheap. Your drive keeps about 7 % spare plus its SLC cache (Typical), so when it is nearly full, write amplification is much higher.`,
    ],
    hint: 'Fill the drive, then make random overwrites. Watch the write amplification rise; then TRIM and see it ease.',
    actions: [...demoBtns, ['fill', '✎ Fill every logical page'], ['rand', '✎ 40 random overwrites'], ['gtrim', '🗑 TRIM 16 pages'], ['reset', '↺ Empty the drive']] };
  if (C.demo === 'wear') {
    const s = wearStats(C.W);
    return { ...base,
      html: `<h3>③ Wear levelling ${C.W.level ? '(on)' : '(off)'}</h3>${wearSvg(C.W)}<table><tr><td>Years of use (≈ 20 TB per year)</td><td>${C.W.years}</td></tr><tr><td>Average / most-worn block</td><td>${Math.round(s.avg)} / ${Math.round(s.max)} erases</td></tr><tr><td>Worn-out blocks / spares</td><td>${s.dead} / ${s.spare}</td></tr></table>${s.dead > s.spare ? '<p><b>The drive has run out of spare blocks and turns read-only.</b></p>' : ''}`,
      deeper: [
        `Every erase damages the tunnel oxide a little; after roughly ${C.W.limit.toLocaleString('en-GB')} erases (${v.cell}, Typical order) a block makes too many errors to trust.`,
        'Real use is uneven: a few files (logs, browser caches) are rewritten constantly while photos and programs sit still. Without levelling, the blocks holding the busy data wear out years before the rest.',
        'Wear levelling sends new writes to the least-worn free blocks ("dynamic") and now and then moves still, cold data onto worn blocks so the young blocks can be used ("static"). It costs a few per cent of extra writes.',
        'The model: 2016 blocks (one die of the reference part), 10 % of them receiving 90 % of the writes. Intel rates your drive for 100 TB written over 5 years: 20 TB a year is the rated pace (Illustrative arithmetic).',
      ],
      hint: 'Add years of use with levelling on, then reset, switch it off and compare.',
      actions: [...demoBtns, ['year', '⌛ One more year of use'], ['level', '⇄ Wear levelling on / off'], ['reset', '↺ New drive']] };
  }
  const E = C.E, L = E.last;
  const st = L ? STAGE[L.stage] : null;
  return { ...base,
    html: `<h3>④ Error correction, one 16 KiB page</h3>${eccSvg(E)}${st ? `<p><b>${st[0]}.</b> ${st[1]}</p>` : ''}<table><tr><td>Age / wear</td><td>${E.years} y / ${E.kc * 1000} cycles</td></tr><tr><td>Raw bit error rate</td><td>${rber(E.mode, E.years, E.kc).toExponential(1)}</td></tr><tr><td>Quick / strong limit per codeword</td><td>${ECC.HARD} / ${ECC.SOFT} bits</td></tr></table>`,
    deeper: [
      'Every page is stored with extra "parity" bits computed from the data (in the reference die, 2,208 spare bytes per 16,384). On reading, the decoder checks the data against the parity, finds which bits are wrong and flips them back.',
      'Modern controllers use LDPC codes (low-density parity check, invented by Robert Gallager in 1960, revived in the 1990s). The SM2263 decodes 2 KiB codewords (Typical). An LDPC decoder can use "soft" information, how close each cell was to a reference, to correct many more errors at the cost of extra reads.',
      'The errors come from the cell level\'s blurred windows: age moves them, wear widens them. The cell level exaggerates that blur so it can be seen; the rates here are realistic orders of magnitude, and the limits are Illustrative.',
      'Read retry exists because windows drift as a whole: shifting the references to follow them removes most errors. Each retry costs a full page read, which is why an old, worn QLC drive reads more slowly.',
    ],
    hint: 'Read a page; then age the drive and wear it and read again. Watch the decoder escalate.',
    actions: [...demoBtns, ['readp', '▶ Read a page'], ['age', '⌛ One year unpowered'], ['ewear', `⟳ ${v.cell === 'QLC' ? 250 : 750} more erase cycles`], ['fresh', '↺ New drive']] };
}

export const PARTS3 = {
  cNvme: (v) => ({ title: 'PCIe and NVMe front end', subtitle: 'The drive\'s door to your computer', badge: 'Illustrative', what: 'The PCIe physical layer (the serialisers driving the lanes) and the NVMe logic that fetches commands from the queues in your RAM, writes completions back and raises interrupts.', why: 'NVMe keeps the drive\'s work queues in your RAM, so the CPU never waits for the drive: it writes a 64-byte command into a queue and rings a doorbell register; the drive fetches the command itself.', facts: [['Link', 'PCIe 3.0 x4 capable; x2 in your laptop'], ['Command', '64 B'], ['Completion', '16 B']] }),
  cDma: () => ({ title: 'DMA engine', subtitle: 'Moves data without the CPU', badge: 'Illustrative', what: 'Direct memory access: hardware that copies data between the drive\'s buffers and your RAM across PCIe by itself.', why: 'Neither your i5 nor the drive\'s own cores copy the bytes one by one; they only set up the transfer.' }),
  cCpu: () => ({ title: 'Processor cores (firmware)', subtitle: 'Run the flash translation layer', badge: 'Illustrative', what: 'Embedded processor cores (Silicon Motion does not say how many; probably two, ARM-based) running Intel\'s firmware for the 660p.', why: 'Mapping, garbage collection, wear levelling, error handling and power management are decisions, best made in software; the data itself flows through dedicated hardware beside them.' }),
  cSram: () => ({ title: 'SRAM', subtitle: 'Fast on-chip memory', badge: 'Illustrative', what: 'Static RAM on the controller chip: firmware, working data, buffers for pages in flight.', why: 'It is faster than the DRAM and needs no refresh; it is small (typically a few MB) because SRAM cells take six transistors each.', space: 'SRAM bits are a classic target of single-event upsets in orbit; flight controllers add ECC to SRAM and scrub it.' }),
  cDramc: (v) => v.dram ? ({ title: 'DRAM interface', subtitle: 'To the 256 MB DDR3L chip', badge: 'Typical', what: 'A small memory controller driving the DDR3L chip beside the controller.', why: 'The address map is far too large for the SRAM; in DRAM, a look-up takes about a hundred nanoseconds.' }) : ({ title: 'Map cache and HMB', subtitle: 'No DRAM on this drive', badge: 'Typical', what: 'A DRAM-less controller keeps a small part of the map in SRAM and borrows tens of MB of your RAM through the NVMe Host Memory Buffer.', why: 'Saves a chip and its power; a look-up that misses the SRAM crosses PCIe to your RAM and back, about a microsecond.' }),
  cDram: () => ({ title: 'DRAM chip (256 MB DDR3L)', subtitle: 'Holds the address map', badge: 'Typical', what: 'The drive\'s own DRAM, the same kind of memory as RAM-3D shows, but DDR3L.', why: 'With the whole map at hand, every random read needs only one flash read.' }),
  cHost: () => ({ title: 'Your RAM (via PCIe)', subtitle: 'Data and queues live here', badge: 'Standard', what: 'The system memory of your laptop, reached across the PCIe link.', why: 'The data you read ends up here, and the NVMe queues are kept here.' }),
  cEcc: () => ({ title: 'LDPC and RAID engine', subtitle: 'Error correction in hardware', badge: 'Typical', what: 'Hardware decoders for the LDPC code protecting each 2 KiB codeword, and a RAID engine that keeps parity across pages so a lost page can be rebuilt.', why: 'QLC cells make errors routinely; decoding them in software would be far too slow. Choose demonstration ④.', space: 'The same machinery is what makes flash usable in orbit, where radiation adds errors: stronger codes and periodic scrubbing.' }),
  cChan: (v, i) => ({ title: `Flash channel ${i}`, subtitle: 'One 8-bit bus to its dies', badge: 'Typical', what: 'A controller for one flash bus: 8 data lines plus strobes, and chip-enable lines choosing which die on the bus listens.', why: 'Four buses work at once; while one die senses a page (tens of µs), its bus can serve another die. This is how an SSD gets its speed from slow dies: parallelism.', facts: [['Speed', 'up to 800 MT/s'], ['Dies here', v.key === 'p660' ? '1 (your 4 dies over 4 channels, inference)' : '2']] }),
  cDie: () => ({ title: 'NAND die', subtitle: 'On this channel', badge: 'Typical', what: 'One of the flash dies, shown at the main path\'s Die level.', why: 'Double-click to open the die.' }),
  cMisc: () => ({ title: 'Power, clocks, sensors', subtitle: 'Housekeeping', badge: 'Illustrative', what: 'Clock generation, power-state control and the temperature sensor that reports through NVMe (smartctl shows it).', why: 'An M.2 drive in a thin laptop can overheat; the firmware slows itself ("thermal throttling") before it does.' }),
};
