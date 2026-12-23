// Build step 5: the two journeys ("One push of current" for the jumper, "One byte to flash" for USB),
// the guided tour, the history and the bench list, in the card docked at the left of the view
// (as in the sister models). Facts are listed in SOURCES.md.

const badge = (b) => `<span class="badge ${b}">${b}</span>`;

const HISTORY = [
  { heading: '1 · 1857: a gauge for wire', html: `<p>Wire was sold by numbers that differed from one mill to the next. <b>J. R. Brown</b> of Brown &amp; Sharpe, a Rhode Island tool maker, proposed in 1857 a gauge in which each step reduces the diameter by the same ratio: 39 steps from No. 0000 (0.46 inch) to No. 36 (0.005 inch), so the ratio is the 39th root of 92. That is the <b>American Wire Gauge</b> your jumpers are labelled in, and the formula Wire-3D uses. ${badge('Standard')}</p>` },
  { heading: '2 · 1881: Bell twists the pair', html: `<p>Early telephones used one wire and the earth for the return, and picked up every nearby telegraph line. <b>Alexander Graham Bell</b>'s US patent 244,426 ("Telephone-circuit", 1881) describes two wires twisted round each other so that what one picks up, the other picks up too, and the two cancel. The green and white pair in your USB cable is the same idea. ${badge('Standard')}</p>` },
  { heading: '3 · 1880s: Heaviside and the line', html: `<p><b>Oliver Heaviside</b>, a self-taught English telegraph engineer, wrote the equations of a wire pair as a transmission line (inductance and capacitance per metre, waves travelling and reflecting) and showed how a line could carry signals without distortion. He also patented a coaxial cable in 1880. The travelling-edge station of the Conductor level is his picture. ${badge('Standard')}</p>` },
  { heading: '4 · 1900–1928: what moves inside', html: `<p><b>Paul Drude</b> (1900) pictured the electrons in a metal as a gas bouncing off the ions. It gave the right formula for resistance but the wrong reason. In 1928 <b>Arnold Sommerfeld</b> applied the new quantum statistics (hence the Fermi speed) and <b>Felix Bloch</b> showed that an electron wave crosses a perfect lattice without scattering: only disorder resists. That is the Atoms level. ${badge('Standard')}</p>` },
  { heading: '5 · 1913: one copper for the world', html: `<p>The International Electrotechnical Commission adopted the <b>International Annealed Copper Standard</b> (IACS) in 1913: annealed copper with a resistivity of 1/58 Ω·mm²/m at 20 °C, called "100 % IACS". Conductivities of all other metals (aluminium about 61 %, copper-clad steel about 30 %) are still quoted against it. ${badge('Standard')}</p>` },
  { heading: '6 · 1940s–1960s: Holm and the contact', html: `<p>The Swedish physicist <b>Ragnar Holm</b> explained why two pieces of metal pressed together conduct so poorly: they touch only at a few tiny spots, and the current must squeeze through them ("constriction resistance"). His book <i>Electric Contacts</i> (English editions from 1946, the classic 4th edition in 1967) is the source of the a-spot picture on the Contact level. ${badge('Typical')} (dates of editions from library records)</p>` },
  { heading: '7 · 1950s–1998: the "Dupont" connector', html: `<p>The little black housings on your jumpers descend from the <b>Berg</b> connectors of Berg Electronics, made from the 1950s. The chemical company <b>du Pont</b> owned Berg from 1972 to 1993, which is why hobbyists say "Dupont wire"; FCI bought Berg in 1998, and FCI's connectors are now Amphenol's. No standard is called "Dupont": cheap copies only imitate the 2.54 mm pitch and the 0.635 mm pin. ${badge('Typical')} (from M. Millman's history)</p>` },
  { heading: '8 · Early 1970s: the solderless breadboard', html: `<p>Engineers once built prototypes on wooden boards (bread boards) with nails and screws. The plastic block with spring clips on a 0.1 inch grid appeared in the early 1970s; a design by <b>Ronald Portugal</b> of E&amp;L Instruments (about 1971) is usually named as the first. ${badge('Typical')}</p>` },
  { heading: '9 · 1996 and 2000: USB', html: `<p>A consortium of seven companies (Compaq, DEC, IBM, Intel, Microsoft, NEC and Nortel), with <b>Ajay Bhatt</b> of Intel among its leading engineers, set out to replace the tangle of serial, parallel and keyboard ports. <b>USB 1.0</b> appeared in January 1996 (1.5 and 12 Mbit/s, the full speed your Uno uses); <b>USB 2.0</b> in April 2000 added 480 Mbit/s high speed. The IEEE lists USB as a Milestone. ${badge('Standard')}</p>` },
  { heading: '10 · 2010: a USB chip on the Uno', html: `<p>Earlier Arduinos used an FTDI USB-to-serial chip. The <b>Uno</b> (2010) replaced it with a small AVR, the ATmega8U2, programmed as a USB serial port; the <b>Uno R3</b> (2011) moved to the ATmega16U2, the chip on your board. ${badge('Typical')}</p>` },
];

export const benchHtml = `<p>Six experiments with your own wires, Uno and Fedora laptop. Sketches are in the <code>sketches/</code> folder (open them in the Arduino IDE or with <code>arduino-cli</code>). All are safe with the wiring given.</p>
<ol>
<li><b>Magnet test.</b> Strip 5 mm of a jumper and touch a fridge magnet to the bare strands. Copper and copper-clad aluminium do not stick; copper-clad steel does. (Cross-section level.)</li>
<li><b>Resistance of ten jumpers</b>: <code>jumper_drop</code>. Ten jumpers in series carry about 0.2 A from 5 V through a 22 Ω, 2 W resistor; A0 measures the millivolts across the chain against the 1.1 V internal reference. Expect a few tens of milliohms per jumper, most of it in the contacts. (Circuit and Contact levels.)</li>
<li><b>Strip and count.</b> Cut an old jumper, count the strands, scrape one with a knife: a silver core under a copper skin means CCA. (Cross-section level.)</li>
<li><b>Watch Linux meet your Uno.</b> Run <code>sudo dmesg -w</code>, plug in, and read: "new full-speed USB device", "cdc_acm", "ttyACM0". Then <code>lsusb -v -d 2341:</code> shows the descriptors (idVendor 0x2341). A CH340 clone shows <code>ch341</code> and <code>ttyUSB0</code>. (USB Circuit level.)</li>
<li><b>Find a charge-only cable.</b> Try each USB cable in your drawer: if the Uno's power LED lights but <code>dmesg</code> prints nothing, the cable has no data pair. Label it. (USB Cross-section level.)</li>
<li><b>A wire is an antenna</b>: <code>antenna_hum</code>. Leave a 30 cm jumper hanging from A0, open the Serial Plotter, and see the 50 Hz hum of the mains wiring around you. Twist it with a second jumper to GND and the hum falls. (Cross-section, Noise overlay.)</li>
</ol>
<p>A seventh, for curiosity: <code>serial_echo</code> prints every byte you type in hexadecimal, so you can send 0x30 yourself and see what avrdude sends first.</p>
<p class="note">Checked by reading, not yet compiled and run on a board.</p>`;

export function initJourney(app) {
  const { viewer, goTo, state, $, levelUI, setWire, openCompare } = app;
  const card = $('card');
  let steps = [], idx = 0, title = '';
  function open(t, s) {
    title = t; steps = s; idx = 0;
    $('cardPrev').onclick = () => { if (idx > 0) { idx--; show(); } };
    $('cardNext').onclick = () => { if (idx < steps.length - 1) { idx++; show(); } else close(); };
    $('cardClose').onclick = close;
    card.classList.remove('hidden');
    document.documentElement.classList.add('carding');
    show();
  }
  function close() { card.classList.add('hidden'); document.documentElement.classList.remove('carding'); steps = []; levelUI.caption(0); }
  function show() {
    const s = steps[idx];
    $('cardTitle').textContent = title;
    $('cardStep').textContent = `${idx + 1} / ${steps.length}`;
    $('cardPrev').disabled = idx === 0;
    $('cardNext').textContent = idx === steps.length - 1 ? 'Finish' : 'Next ›';
    levelUI.caption(0);
    s.enter?.();
    $('cardBody').innerHTML = `<h4>${s.heading}</h4>${typeof s.html === 'function' ? s.html() : s.html}`;
    $('cardBody').scrollTop = 0;
  }
  const part = (id) => viewer.level.parts.find((p) => p.userData.part.id === id);
  // go to a wire's level, set its state first (set), then explode and select a part
  const at = (wire, level, sel, explode = 0, set) => {
    set?.();
    if (state.wire !== wire) setWire(wire, level); else goTo(level);
    viewer.setExplode(explode, true);
    viewer.select(sel ? part(sel) || null : null);
  };

  // ---------- Journey: one push of current (jumper) ----------
  const jumperJourney = () => open('➜ ONE PUSH OF CURRENT', [
    { heading: '1 · digitalWrite(13, HIGH)', enter: () => at('jumper', 'circuit', 'uno', 0),
      html: `<p>Your sketch sets bit 5 of the ATmega328P's PORTB register. Inside the chip, that bit switches the pin's output transistor: pin 13 is now joined to 5 V through about 25 Ω. ${badge('Standard')}</p>` },
    { heading: '2 · The push runs down the wire', enter: () => at('jumper', 'circuit', 'j13', 0),
      html: `<p>The voltage change does not wait for electrons to travel. An electromagnetic field front runs along the jumper at about two-thirds of the speed of light: 20 cm in about a nanosecond. Press HIGH in the panel to watch it in slow motion. ${badge('Standard')}</p>` },
    { heading: '3 · Out of the socket, into the pin', enter: () => at('jumper', 'assembly', 'termL', 0.7),
      html: `<p>The Uno's header socket grips the jumper's male pin, a 0.635 mm square post of brass folded from a flat strip. The pin is crimped to the wire's strands. ${badge('Standard')}</p>` },
    { heading: '4 · Through the crimp', enter: () => at('jumper', 'contact', 'barrel', 0, () => { state.jcon = { ...(state.jcon || {}), station: 'crimp', crimp: 'right' }; }),
      html: `<p>The terminal's barrel was rolled round the strands and squeezed until strands and barrel became nearly one solid piece, with no air left to corrode them. Current crosses here through cold-welded metal. ${badge('Typical')}</p>` },
    { heading: '5 · A few tiny spots', enter: () => at('jumper', 'contact', 'touch', 0, () => { state.jcon = { ...(state.jcon || {}), station: 'touch' }; }),
      html: `<p>At the other end, the pin presses into a breadboard clip. Seen at micrometre scale, they touch only at a few spots (a-spots), whose total area is set by the force, not by the size of the pin. Every bit of current funnels through them. ${badge('Standard')}</p>` },
    { heading: '6 · Seven strands', enter: () => at('jumper', 'section', 's_cu', 0),
      html: `<p>Back in the wire: seven strands of 34 AWG copper, together about 0.14 mm². At 13 mA the whole 20 cm jumper drops only about 0.3 mV. ${badge('Standard')}</p>` },
    { heading: '7 · Grains', enter: () => at('jumper', 'conductor', 'face', 0),
      html: `<p>Each strand is made of crystal grains a few micrometres across. Their boundaries scatter electrons a little; annealing grows bigger grains and lowers the resistance slightly. ${badge('Typical')}</p>` },
    { heading: '8 · The electrons hardly move', enter: () => at('jumper', 'atoms', 'electrons', 0, () => { state.atoms = { ...(state.atoms || {}), station: 'metal', drift: true }; }),
      html: () => `<p>Inside the copper, each free electron flies at about 1 570 km/s in a random direction. The field adds a common drift of only about <b>7 µm/s</b>: an electron would need some <b>8 hours</b> to travel the jumper's 20 cm. The light comes on at once because every electron in the circuit starts drifting together. ${badge('Standard')}</p>` },
    { heading: '9 · The LED lights', enter: () => at('jumper', 'circuit', 'led', 0),
      html: `<p>Through the clip, the 220 Ω resistor and the LED, back through the second jumper to GND. About 13 mA flows; the LED glows. Its inside is the subject of Diode-3D. ${badge('Standard')}</p>` },
    { heading: '10 · What the jumper cost', enter: () => at('jumper', 'circuit', null, 0),
      html: `<p>Of the 5 V, the two jumpers take well under a millivolt, the contacts a few more; the resistor and LED take the rest. For an LED the jumper is nearly perfect. For a motor drawing an ampere, ten times the drop in contacts and thin strands would start to matter. ${badge('Typical')}</p>` },
  ]);

  // ---------- Journey: one byte to flash (USB) ----------
  const usbJourney = () => open('➜ ONE BYTE TO FLASH', [
    { heading: '1 · avrdude says hello', enter: () => at('usb', 'circuit', 'laptop', 0),
      html: `<p>You press Upload. avrdude opens <code>/dev/ttyACM0</code>; Linux raises DTR, the Uno's 16U2 resets the ATmega328P into its bootloader, and avrdude writes its first byte: <b>0x30</b>, STK_GET_SYNC, "are you there?" ${badge('Standard')}</p>` },
    { heading: '2 · Linux makes a packet', enter: () => at('usb', 'circuit', 'plugA', 0),
      html: `<p>The <code>cdc_acm</code> driver hands the byte to the USB host controller, which wraps it: SYNC, a packet ID (DATA0), the byte, a 16-bit CRC, an end mark. Then it codes the bits NRZI on D+ and D− at 12 Mbit/s. Press Send in the panel to see all 43 bit times. ${badge('Standard')}</p>` },
    { heading: '3 · Power first, data second', enter: () => at('usb', 'assembly', 'aContacts', 0.6),
      html: `<p>When you plugged the cable in, pins 1 and 4 (VBUS and GND), being longer, touched first; only then D− and D+. The Uno was powered and grounded before any data line saw a signal. ${badge('Standard')}</p>` },
    { heading: '4 · Gold on gold', enter: () => at('usb', 'contact', 'springs', 0, () => { state.ucon = { ...(state.ucon || {}), station: 'socket' }; }),
      html: `<p>At the Uno, the socket's bowed spring contacts press on the plug's flat ones. Both are gold-plated, so no oxide forms, and a fraction of a newton is enough. ${badge('Typical')}</p>` },
    { heading: '5 · The twisted pair', enter: () => at('usb', 'section', 'pair', 0.25),
      html: `<p>Inside the cable, the byte travels as the difference between the green and white wires, twisted together and wrapped in foil and braid. Noise from your laptop's charger lands on both equally and cancels. ${badge('Standard')}</p>` },
    { heading: '6 · A wave, not a level', enter: () => at('usb', 'conductor', 'lineBars', 0, () => { state.uline = { ...(state.uline || {}), station: 'edge' }; }),
      html: `<p>Each edge runs down the pair at about 0.66 c, 5 ns per metre, and reflects at the Uno's receiver. The sender's 90 Ω match swallows the echo before the next bit, 83 ns later. ${badge('Standard')}</p>` },
    { heading: '7 · Into the skin', enter: () => at('usb', 'conductor', 'skin', 0, () => { state.uline = { ...(state.uline || {}), station: 'skin', f: 12e6 }; }),
      html: `<p>At 12 MHz the current crowds into the outer 19 µm of each strand: the skin effect. For full speed it costs little; for high speed it would matter. ${badge('Standard')}</p>` },
    { heading: '8 · The translator', enter: () => at('usb', 'circuit', 'u2', 0),
      html: `<p>The ATmega16U2 checks the CRC, answers ACK, takes out the byte and puts it in its serial transmitter. ${badge('Standard')}</p>` },
    { heading: '9 · Serial to the 328P', enter: () => at('usb', 'circuit', 'uart', 0),
      html: `<p>Ten bits at 115 200 bit/s (start, eight data bits least significant first, stop): 86.8 µs, over a hundred times slower per bit than USB. The bootloader receives 0x30, then 0x20, and answers 0x14 0x10: "in sync, OK". ${badge('Standard')}</p>` },
    { heading: '10 · Into flash', enter: () => at('usb', 'circuit', null, 0),
      html: `<p>avrdude then sends your program in 128-byte pages. The bootloader writes each into flash memory, page by page. Blink, a little under 1 kB, fills about 8 pages: a fraction of a second of serial. The wires only ever carried bits; everything else was agreement between chips. ${badge('Typical')}</p>` },
  ]);

  const tourJumper = [
    { heading: 'Jumper · the circuit', enter: () => at('jumper', 'circuit', null, 0), html: '<p>Uno, two jumpers, a resistor and an LED. Press HIGH; change length and conductor.</p>' },
    { heading: 'Jumper · taken apart', enter: () => at('jumper', 'assembly', null, 0.7), html: '<p>Housing, crimp terminal, strands, insulation. Try the ends drop-down.</p>' },
    { heading: 'Jumper · the crimp', enter: () => at('jumper', 'contact', 'barrel', 0, () => { state.jcon = { ...(state.jcon || {}), station: 'crimp' }; }), html: '<p>The centrepiece: loose, right and over-crimped.</p>' },
    { heading: 'Jumper · the touch', enter: () => at('jumper', 'contact', 'touch', 0, () => { state.jcon = { ...(state.jcon || {}), station: 'touch' }; }), html: '<p>a-spots, force and plating; Holm\'s formula.</p>' },
    { heading: 'Jumper · cut square', enter: () => at('jumper', 'section', null, 0), html: '<p>Four conductors side by side, and the bending test.</p>' },
    { heading: 'Jumper · inside a strand', enter: () => at('jumper', 'conductor', null, 0), html: '<p>Grains, the tin coat and the anneal slider.</p>' },
  ];
  const tourUsb = [
    { heading: 'USB · laptop to Uno', enter: () => at('usb', 'circuit', null, 0), html: '<p>Send a byte; watch it as a USB packet and then as UART.</p>' },
    { heading: 'USB · taken apart', enter: () => at('usb', 'assembly', null, 0.6), html: '<p>Both plugs opened. Press "Plug in slowly".</p>' },
    { heading: 'USB · inside the socket', enter: () => at('usb', 'contact', null, 0, () => { state.ucon = { ...(state.ucon || {}), station: 'socket' }; }), html: '<p>Bowed springs on flat contacts.</p>' },
    { heading: 'USB · cut square', enter: () => at('usb', 'section', null, 0.25), html: '<p>The centrepiece: every layer, the noise and shield overlays, twists and spacing.</p>' },
    { heading: 'USB · the line', enter: () => at('usb', 'conductor', null, 0, () => { state.uline = { ...(state.uline || {}), station: 'edge' }; }), html: '<p>Send a step; change the ends; then the skin effect.</p>' },
  ];
  const tourAtoms = { heading: 'Both · the atoms', enter: () => at(state.wire, 'atoms', null, 0), html: '<p>The metal and the insulation, a nanometre at a time.</p>' };
  const tour = () => open('◎ TOUR', [
    ...(state.wire === 'usb' ? [...tourUsb, ...tourJumper] : [...tourJumper, ...tourUsb]), tourAtoms,
    { heading: 'Side by side, and your bench', enter: () => openCompare(), html: `<p>Both wires cut square at the same scale; the side panel lists how they differ.</p>${benchHtml}` },
  ]);
  const history = () => open('❦ HISTORY', HISTORY);
  const bench = () => open('⚒ ON YOUR BENCH', [{ heading: 'Six experiments', html: benchHtml }]);
  return { journey: () => (state.wire === 'usb' ? usbJourney() : jumperJourney()), tour, history, bench, close };
}
