// Address journey and guided tour: a card that walks through the levels, step by step.
import { splitAddress, randomAddress, hex, ADDRESS_BITS } from './data/address.js';

export function initJourney(app) {
  const { viewer, goTo, state, $ } = app;
  const card = $('card');
  let steps = [], idx = 0, title = '';

  function open(newTitle, newSteps, start = 0) {
    title = newTitle; steps = newSteps; idx = start;
    card.classList.remove('hidden');
    show();
  }
  function close() { card.classList.add('hidden'); steps = []; }
  function show() {
    const s = steps[idx];
    $('cardTitle').textContent = title;
    $('cardStep').textContent = `${idx + 1} / ${steps.length}`;
    $('cardPrev').disabled = idx === 0;
    $('cardNext').textContent = idx === steps.length - 1 ? 'Finish' : 'Next ›';
    $('cardBody').innerHTML = `<h4>${s.heading}</h4>${s.html}`;
    if (s.enter) s.enter();
    if (s.bind) s.bind();
  }
  $('cardPrev').onclick = () => { if (idx > 0) { idx--; show(); } };
  $('cardNext').onclick = () => { if (idx < steps.length - 1) { idx++; show(); } else close(); };
  $('cardClose').onclick = close;

  const part = (id) => viewer.level.parts.find((p) => p.userData.part.id === id);

  // ---------- Address journey ----------
  function journeySteps(addr) {
    const b = state.build;
    const f = splitAddress(addr, b);
    const chipName = `U${f.chip + 1}`;
    const bitsHtml = (() => {
      let html = '<div class="addrbits">';
      for (const fl of f.fields) {
        if (!fl.bits) continue;
        const v = fl.value.toString(2).padStart(fl.bits, '0');
        html += `<span class="fld" style="--c:${fl.color}" title="${fl.name}">${v}<i>${fl.name}</i></span>`;
      }
      return html + '</div>';
    })();
    const table = f.fields.filter((x) => x.bits).map((x) =>
      `<tr><td><span class="sw" style="color:${x.color}"></span>${x.name} (${x.bits} bits)</td><td>${x.value.toLocaleString('en-GB')}</td></tr>`).join('');
    const sub = Math.floor(f.row / 512), wl = f.row % 512;
    return [
      {
        heading: `Address ${hex(addr)}`,
        html: `<p>The CPU wants the byte at this physical address. In an 8 GB module an address has ${ADDRESS_BITS} bits (2³³ bytes = 8 GB). The memory controller splits them into fields:</p>
          ${bitsHtml}<table>${table}</table>
          <div class="tryrow"><input id="jAddr" value="${hex(addr)}" spellcheck="false"><button id="jGo">Use this</button><button id="jRnd">Random</button></div>
          <p class="note">This split is Illustrative: real controllers mix higher bits into the bank bits so that consecutive rows land in different banks. The field sizes come from the DDR4 chips.</p>`,
        enter: () => { goTo('module'); viewer.setExplode(0, true); },
        bind: () => {
          $('jGo').onclick = () => { try { const a = BigInt($('jAddr').value.trim()); if (a < 0n || a >= 1n << 33n) throw 0; open('Address journey', journeySteps(a)); } catch { $('jAddr').classList.add('bad'); } };
          $('jRnd').onclick = () => open('Address journey', journeySteps(randomAddress()));
          $('jAddr').onkeydown = (e) => { e.stopPropagation(); if (e.key === 'Enter') $('jGo').click(); };
        },
      },
      {
        heading: '1 · The module: all chips act together',
        html: `<p>The controller sends one ACTIVATE (bank group ${f.bg}, bank ${f.ba}, row ${f.row.toLocaleString('en-GB')}) over the shared command bus. <b>All ${b.chips} chips</b> receive it at the same moment and open the same row in the same bank: they form one rank.</p>
          <p>Each chip owns ${b.width / 8} byte lane${b.width > 8 ? 's' : ''} of every 8-byte transfer. Byte ${f.byte} of the transfer belongs to <b>chip ${chipName}</b> (highlighted).</p>`,
        enter: () => { goTo('module'); viewer.setExplode(0.25, true); const p = part(chipName); if (p) viewer.select(p); },
      },
      {
        heading: '2 · Into the package',
        html: `<p>The command arrives on solder balls, crosses the substrate traces, and climbs the bonding wires to pads in the centre of the die. Later, the data will travel back the same way, through the ${b.width} DQ balls of this chip.</p>`,
        enter: () => { goTo('package'); viewer.setExplode(0.55, true); const p = part('wires'); if (p) viewer.select(p); },
      },
      {
        heading: `3 · The die: bank group ${f.bg}, bank ${f.ba}`,
        html: `<p>The command decoder reads the pins: ACT_n is low, so this is an ACTIVATE. The bank-group bits (${f.bg}) and bank bits (${f.ba}) send the row address to <b>BG${f.bg} · Bank ${f.ba}</b>. The other ${b.bankGroups * b.banksPerGroup - 1} banks are untouched and could be busy with other work.</p>`,
        enter: () => { goTo('die'); viewer.setExplode(0, true); const p = part(`bank-${f.bg}-${f.ba}`); if (p) viewer.select(p); },
      },
      {
        heading: `4 · The bank: row ${f.row.toLocaleString('en-GB')} opens`,
        html: `<p>The row decoder takes the ${b.rowBits}-bit row address. Its upper ${b.rowBits - 9} bits choose subarray <b>${sub}</b>; the lower 9 bits choose wordline <b>${wl}</b> inside it. The wordline rises and the whole ${b.pageSize} row is copied into the sense amplifiers (green).</p>
          <p>That took about 13.75 ns (tRCD). Now the controller can send READ.</p>`,
        enter: () => { state.bank = { g: f.bg, b: f.ba }; app.setLastRow(f.row); goTo('bank'); },
      },
      {
        heading: `5 · READ: column ${f.column}`,
        html: `<p>READ carries the column address. Bits A9–A3 (= ${f.colHi}) pick one group of ${8 * b.width} bits from the open row; A2–A0 (= ${f.beat}) set the order of the burst. The column select line connects those sense amplifiers to the I/O lines.</p>
          <p>Here a corner of the mat plays the read for you (a representative cell: the picture holds only 16 × 16 of the 512 × 1,024 cells).</p>`,
        enter: () => { goTo('subarray'); const s = viewer.level.sim; s.row = wl % 16; s.col = f.colHi % 16; app.playRead(); },
      },
      {
        heading: '6 · One cell gives up its charge',
        html: `<p>Each of the bits you asked for sat in a cell like this one: a transistor and a capacitor holding about 34,000 electrons more or fewer than the half-level. Opening the wordline let that charge nudge the bitline by about 79 mV, and the sense amplifier did the rest.</p>
          <p class="note">Try Read, or let it leak, in the panel on the right.</p>`,
        enter: () => { goTo('cell'); },
      },
      {
        heading: '7 · Back to the CPU',
        html: `<p>The serialiser sends the ${8 * b.width} bits from each chip out over ${b.width} pins, 8 transfers in a row on both clock edges. ${b.chips} chips × ${b.width} bits × 8 transfers = 512 bits = <b>64 bytes</b>: one whole cache line arrives in 4 clock cycles (2.5 ns at DDR4-3200).</p>
          <p>Your byte was number ${f.byte} of transfer ${f.beat}, on chip ${chipName}. The row stays open in case the next request needs it, until the controller sends PRECHARGE.</p>`,
        enter: () => { goTo('module'); viewer.setExplode(0, true); const p = part(chipName); if (p) viewer.select(p); },
      },
    ];
  }

  // ---------- Guided tour ----------
  const tourSteps = () => [
    { heading: 'Welcome', html: '<p>This tour takes you from the module in your laptop down to a single memory cell, in seven stops. Use Next and Back, or close the card at any time and explore freely.</p><p class="note">At every stop you can drag, turn and click parts; the panel on the right explains whatever you select.</p>', enter: () => { goTo('module'); viewer.setExplode(0, true); } },
    { heading: '1 · Take the module apart', html: '<p>The board is six copper layers. Notice the ground plane, the power plane split into regions for different voltages, and the chips lifted off their pads. Click any part to read about it.</p>', enter: () => { goTo('module'); viewer.setExplode(1, true); } },
    { heading: '2 · Inside a chip', html: '<p>The black package hides a silicon die lying face-down, bonding wires through a slot, and a grid of solder balls. Press Flip to see the underside and the missing middle columns of balls.</p>', enter: () => { goTo('package'); viewer.setExplode(0.8, true); } },
    { heading: '3 · The die', html: '<p>Banks fill the four quadrants; control logic lies in the central band. Each bank works independently, which is how the chip keeps busy.</p>', enter: () => { goTo('die'); viewer.setExplode(0.7, true); } },
    { heading: '4 · A bank opens a row', html: '<p>Every mat of the bank is drawn. A row has just been opened: its wordline (amber) is high and the sense-amplifier stripes (green) hold its data. Try other row numbers in the panel.</p>', enter: () => { state.bank = { g: 0, b: 0 }; app.setLastRow(Math.floor(Math.random() * state.build.rows)); goTo('bank'); } },
    { heading: '5 · Watch a read', html: '<p>Bitlines start at half voltage. The wordline rises, each cell nudges its bitline by about 79 mV, the sense amplifiers amplify it, and the cells are restored. Watch the graph in the panel.</p>', enter: () => { goTo('subarray'); app.playRead(); } },
    { heading: '6 · One cell', html: '<p>One transistor, one capacitor. Write, read and refresh it, or let it leak with refresh turned off to see why DRAM must be refreshed every 64 ms.</p>', enter: () => { goTo('cell'); } },
    { heading: 'Where next?', html: '<p>Try the <b>Address journey</b> to follow one memory address through every level, or switch to <b>Build B</b> (eight chips) and compare.</p>', enter: () => { goTo('module'); viewer.setExplode(0, true); } },
  ];

  return {
    journey: (addr) => open('Address journey', journeySteps(addr ?? randomAddress())),
    tour: () => open('Guided tour', tourSteps()),
    close,
  };
}
