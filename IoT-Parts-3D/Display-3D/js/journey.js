// Build step 5: the two journeys ("One letter, from lcd.print to your eye" and "One pixel, from a byte
// to a photon"), the guided tours, the history and the bench list, in the card docked at the left of
// the view (as in the sister models). Facts are listed in SOURCES.md.

const badge = (b) => `<span class="badge ${b}">${b}</span>`;

const HISTORY = [
  { heading: '1 · 1888: a crystal that melted twice', html: `<p>In Prague the botanist <b>Friedrich Reinitzer</b> noticed that cholesteryl benzoate, from carrots, "melted" at 145.5 °C into a cloudy liquid and only at 178.5 °C into a clear one. He sent samples to the physicist <b>Otto Lehmann</b>, who saw that the cloudy liquid bent light like a crystal and named such materials "liquid crystals". ${badge('Standard')}</p>` },
  { heading: '2 · 1962–1968: RCA', html: `<p>At RCA in Princeton, <b>Richard Williams</b> (1962) and then <b>George Heilmeier</b>'s group showed that a voltage could change how a liquid crystal scatters light. RCA announced the first liquid-crystal displays in 1968. They used "dynamic scattering", needed a current through the liquid, and did not last long. ${badge('Standard')}</p>` },
  { heading: '3 · 1970–1971: the twisted nematic', html: `<p><b>Martin Schadt and Wolfgang Helfrich</b> at Hoffmann-La Roche in Basel (and, independently, <b>James Fergason</b> in the USA) found the twisted cell between polarizers that you met on the One-pixel level: no current, only an electric field, and so very little power. Published in 1971. ${badge('Standard')}</p>` },
  { heading: '4 · 1972–1973: molecules that worked', html: `<p>Twisted cells needed a stable liquid crystal at room temperature. Funded by the British Ministry of Defence, <b>George Gray</b>'s group at Hull made the cyanobiphenyls, among them <b>5CB</b> (the molecule on the Molecule level), published in 1973. Mixtures of such molecules made LCDs practical. ${badge('Standard')}</p>` },
  { heading: '5 · 1973: the pocket calculator', html: `<p>Sharp's <b>EL-805</b> (1973) was the first pocket calculator with a liquid-crystal display instead of glowing red LEDs. Watches and calculators carried LCDs into every home. ${badge('Standard')}</p>` },
  { heading: '6 · The 1980s: the HD44780', html: `<p>Hitachi's <b>HD44780</b> controller (1980s) put a font, display memory and the multiplexing drivers into one chip with a simple parallel bus. It became the standard for character displays; the ST7066U in modules like yours is a compatible copy, and Arduino's LiquidCrystal library speaks its language. ${badge('Standard')}</p>` },
  { heading: '7 · 1984: the supertwist', html: `<p>A twisted cell's soft switching limited how many rows could share wires. <b>Terry Scheffer and Jürgen Nehring</b> at Brown Boveri twisted the molecules through 180–270°: a much steeper switch, enough for many rows, at the price of colour from interference. Your blue module is one of their descendants. ${badge('Standard')}</p>` },
  { heading: '8 · 1963: organic light', html: `<p>At New York University, <b>Martin Pope</b>'s group made a crystal of anthracene (a molecule from coal tar) glow with an electric current, in 1963. It needed hundreds of volts: a laboratory curiosity. ${badge('Standard')}</p>` },
  { heading: '9 · 1987: Tang and VanSlyke', html: `<p>At Kodak, <b>Ching Tang and Steven VanSlyke</b> made two very thin evaporated organic layers, a hole carrier and <b>Alq3</b> (the molecule on the OLED's Molecule level), between ITO and a magnesium-silver cathode. It gave over 1 000 cd/m² at under 10 V: the first efficient OLED, and the layered design every OLED still follows. ${badge('Standard')}</p>` },
  { heading: '10 · 1997–1998: products and phosphors', html: `<p>The first commercial OLED display, a passive-matrix panel like yours, appeared in a <b>Pioneer</b> car stereo in 1997 ${badge('Typical')}. In 1998 <b>Baldo, Forrest and colleagues</b> showed phosphorescent emitters that turn triplet excitons into light too, up to four times the efficiency limit of simple materials ${badge('Standard')}. Active-matrix OLEDs (a transistor per pixel) later reached phones and televisions.</p>` },
];

export const benchHtml = `<p>Six experiments for your Uno, each with a sketch in the <code>sketches/</code> folder (open the folder in the Arduino IDE). All are safe with the wiring given.</p>
<ol>
<li><b>Find the addresses</b>: <code>i2c_scanner</code>. Expect 0x27 (or 0x3F) and 0x3C. (Circuit.)</li>
<li><b>The LCD without a library</b>: <code>lcd_raw</code>, writing every bus byte yourself: 0x4D 0x49 0x1D 0x19 for "A". (LCD Electronics.)</li>
<li><b>Your own characters</b>: <code>lcd_custom_chars</code>, eight patterns in CGRAM. (LCD Electronics.)</li>
<li><b>The OLED without a library</b>: <code>oled_raw</code>, one byte lights 8 pixels, bit 0 at the top. (OLED Electronics.)</li>
<li><b>The OLED's current</b>: <code>oled_current</code>, a meter in the VCC wire, pixels off to all on. (OLED Pixel matrix.)</li>
<li><b>Contrast voltage</b>: <code>contrast_v0</code>, V0 while you turn the trimmer. (LCD Pixel matrix.)</li>
</ol><p class="note">Checked by reading, not yet compiled and run on a board.</p>`;

export function initJourney(app) {
  const { viewer, goTo, state, $, levelUI, setDisplay, openCompare } = app;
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
  const at = (disp, level, sel, explode = 0, set) => {
    if (state.display !== disp) setDisplay(disp, level); else goTo(level);
    set?.();
    viewer.setExplode(explode, true);
    viewer.select(sel ? part(sel) || null : null);
  };

  // ---------- Journey: one letter (LCD) ----------
  const lcdJourney = () => open('➜ ONE LETTER', [
    { heading: '1 · lcd.print("A")', enter: () => at('lcd', 'circuit', 'uno', 0),
      html: `<p>Your sketch calls <code>lcd.print("A")</code>. The library turns the letter into its ASCII code, <b>0x41</b> = 0100 0001, splits it into two halves (0100 and 0001), and adds three control bits to each half: RS = 1 ("a character"), the backlight bit, and E. ${badge('Standard')}</p>` },
    { heading: '2 · Bits on two wires', enter: () => at('lcd', 'circuit', 'wireSDA', 0),
      html: `<p>The Wire library hands the bytes to the ATmega328P's I2C block, which sends START, the address 0x27, then each byte most significant bit first, one bit per SCL clock: 10 µs a bit at 100 kHz. Type a letter in the panel and press Send to watch them. One letter is about 0.45 ms on the wire with LiquidCrystal_PCF8574. ${badge('Standard')}</p>` },
    { heading: '3 · Eight pins', enter: () => at('lcd', 'module', 'pcf', 0.8),
      html: `<p>On the backpack the PCF8574 takes each byte and sets its eight pins to its bits: 0x4D puts 0100 on D7–D4, RS = 1, E = 1. ${badge('Standard')}</p>` },
    { heading: '4 · The fall of E', enter: () => at('lcd', 'electronics', 'io', 0),
      html: `<p>Next byte, 0x49: the same with E = 0. At that falling edge the LCD's input buffer takes the high half. Then 0x1D and 0x19 deliver the low half the same way. The controller joins them: 0x41. Press "Follow 0x41" in the side panel to watch all ten steps. ${badge('Standard')}</p>` },
    { heading: '5 · A number in memory', enter: () => at('lcd', 'electronics', 'ddram', 0),
      html: `<p>Because RS was 1, the byte goes to display RAM at the cursor position. The controller has stored a number, not a picture. ${badge('Standard')}</p>` },
    { heading: '6 · From number to dots', enter: () => at('lcd', 'electronics', 'cgrom', 0),
      html: `<p>About 84 times a second the controller reads that number and looks it up in its character ROM: out comes the 5 × 8 dot pattern of "A". ${badge('Standard')}</p>` },
    { heading: '7 · Rows and columns', enter: () => at('lcd', 'matrix', 'dots', 0.35),
      html: `<p>Row by row, 16 rows a frame, the segment drivers put "on" or "off" voltages on the 80 column electrodes while one row electrode is selected. Every dot feels an average (rms) voltage: about 1.42 V for an ON dot and 1.10 V for an OFF dot at 4.5 V contrast. ${badge('Standard')}</p>` },
    { heading: '8 · The molecules turn', enter: () => at('lcd', 'pixel', 'lc', 0, () => { state.cell = { ...(state.cell || {}), mode: 'stn', v: 1.42 }; levelUI.reload(); }),
      html: `<p>In an ON dot the field tilts the molecules up through the 6 µm gap, and the twist unwinds. In your blue negative module, that is what lets the light through. ${badge('Illustrative')}</p>` },
    { heading: '9 · Why they turn', enter: () => at('lcd', 'molecule', 'cn', 0, () => { state.mol = { ...(state.mol || {}), view: 'one' }; levelUI.reload(); }),
      html: `<p>Each molecule is easier to polarize along its length than across it (the C≡N end helps), so the field turns it to lie along the field. A whole crowd turns together: the nematic order. ${badge('Standard')}</p>` },
    { heading: '10 · To your eye', enter: () => at('lcd', 'module', 'leds', 0.8),
      html: `<p>White light from the LEDs, spread by the light guide, passes the rear polarizer, the turned layer, the front polarizer and the bezel's window: a white dot on blue. About 0.4 ms of I2C, a few microseconds in the controller, and then some <b>300 ms</b> for the liquid crystal to turn: the slowest step is the molecules. ${badge('Standard')}</p>` },
  ]);

  // ---------- Journey: one pixel (OLED) ----------
  const oledJourney = () => open('➜ ONE PIXEL', [
    { heading: '1 · A byte of pixels', enter: () => at('oled', 'circuit', 'uno', 0),
      html: `<p>The OLED library draws the letter itself, in the Uno's memory, and sends <b>bytes of pixels</b>: each one a vertical column of 8. ${badge('Standard')}</p>` },
    { heading: '2 · On the wire', enter: () => at('oled', 'circuit', 'wireSDA', 0),
      html: `<p>START, the address 0x3C, a control byte (0x00: commands; 0x40: pixel data), then the bytes. Press Send in the panel to see a letter's 13 bytes. ${badge('Standard')}</p>` },
    { heading: '3 · Into the chip on the glass', enter: () => at('oled', 'module', 'cog', 0.7),
      html: `<p>The bytes travel along the amber ribbon to the SH1106, a bare chip bonded straight onto the glass. ${badge('Typical')}</p>` },
    { heading: '4 · Page RAM', enter: () => at('oled', 'electronics', 'ram', 0),
      html: `<p>The byte is stored in one of 8 pages, at column 2 or beyond: the panel starts two columns into the 132-column memory. No font: one bit per pixel. Press "Follow one byte" to see it step by step. ${badge('Standard')}</p>` },
    { heading: '5 · A current, not a voltage', enter: () => at('oled', 'electronics', 'contrast', 0),
      html: `<p>When the pixel's row comes round (1 of 64), its column's current source pushes up to 200 µA into the ITO stripe. ${badge('Standard')}</p>` },
    { heading: '6 · The crossing', enter: () => at('oled', 'matrix', 'pix', 0.3),
      html: `<p>Where that column crosses the selected aluminium row, the organic film between them conducts and glows, for 1/64 of each frame. ${badge('Standard')}</p>` },
    { heading: '7 · Hole meets electron', enter: () => at('oled', 'pixel', 'eml', 0, () => { state.stack = { ...(state.stack || {}), v: 6, trueScale: false }; levelUI.reload(); }),
      html: `<p>Holes hop in from the ITO, electrons from the aluminium; they meet in the emissive layer, tens of nanometres thick, and pair up as an exciton. ${badge('Typical')}</p>` },
    { heading: '8 · The exciton', enter: () => at('oled', 'molecule', 'lig0', 0),
      html: `<p>On one molecule: the electron in the LUMO, the hole in the HOMO. In one case in four (a singlet) the pair can fall back by giving out a photon at once. ${badge('Standard')}</p>` },
    { heading: '9 · Out through the glass', enter: () => at('oled', 'module', 'sub', 0.7),
      html: `<p>The photon leaves through the transparent ITO and the glass (the aluminium behind acts as a mirror). No polarizer, no liquid crystal: the light was made exactly where it is seen. ${badge('Standard')}</p>` },
    { heading: '10 · Time', enter: () => at('oled', 'circuit', 'screen', 0),
      html: `<p>A letter's bytes take about 1.2 ms on the wire; an OLED pixel responds in microseconds, thousands of times faster than a liquid crystal. ${badge('Typical')}</p>` },
  ]);

  const tourLcd = [
    { heading: 'LCD · the circuit', enter: () => at('lcd', 'circuit', null, 0), html: '<p>Uno, backpack, four wires. Type a letter and press Send; compare the two libraries.</p>' },
    { heading: 'LCD · the module, apart', enter: () => at('lcd', 'module', null, 1), html: '<p>Bezel, polarizers, the glass cell, connectors, backlight, board and backpack.</p>' },
    { heading: 'LCD · the electronics', enter: () => at('lcd', 'electronics', null, 0), html: '<p>The PCF8574 and the HD44780 as tiles. Press "Follow 0x41".</p>' },
    { heading: 'LCD · the dot matrix', enter: () => at('lcd', 'matrix', null, 0.35), html: '<p>16 rows, 80 columns, the rms arithmetic, the contrast slider.</p>' },
    { heading: 'LCD · one dot', enter: () => at('lcd', 'pixel', null, 0), html: '<p>The centrepiece: the twisted cell, voltage slider, TN and your blue STN.</p>' },
    { heading: 'LCD · the molecule', enter: () => at('lcd', 'molecule', null, 0), html: '<p>5CB, then 700 molecules with temperature and field.</p>' },
  ];
  const tourOled = [
    { heading: 'OLED · the circuit', enter: () => at('oled', 'circuit', null, 0), html: '<p>The same four wires; a letter becomes 13 bytes.</p>' },
    { heading: 'OLED · the module, apart', enter: () => at('oled', 'module', null, 1), html: '<p>Glass, the emitting layers, desiccant, cap, the chip on glass and its ribbon.</p>' },
    { heading: 'OLED · inside the SH1106', enter: () => at('oled', 'electronics', null, 0), html: '<p>Page RAM with its 2-column offset; press "Follow one byte".</p>' },
    { heading: 'OLED · the passive matrix', enter: () => at('oled', 'matrix', null, 0.3), html: '<p>Rows scanned one at a time; the current the panel draws.</p>' },
    { heading: 'OLED · one pixel', enter: () => at('oled', 'pixel', null, 0), html: '<p>The centrepiece: the organic stack, bias slider, energy diagram, true scale.</p>' },
    { heading: 'OLED · the molecule', enter: () => at('oled', 'molecule', null, 0), html: '<p>Alq3, the exciton, and why only one in four gives light.</p>' },
  ];
  const tour = () => open('◎ TOUR', [
    ...(state.display === 'oled' ? [...tourOled, ...tourLcd] : [...tourLcd, ...tourOled]),
    { heading: 'Side by side, and your bench', enter: () => openCompare(), html: `<p>The two modules side by side at true size; the side panel lists how they differ.</p>${benchHtml}` },
  ]);
  const history = () => open('❦ HISTORY', HISTORY);
  const bench = () => open('⚒ ON YOUR BENCH', [{ heading: 'Six experiments', html: benchHtml }]);
  return { journey: () => (state.display === 'oled' ? oledJourney() : lcdJourney()), tour, history, bench, close };
}
