// Side-panel texts for the 16 x 2 LCD, levels 1 to 5. Badges: Standard, Typical, Illustrative.
// Sources are listed in SOURCES.md (sections "Step 2" and "Step 3").
import { rms } from './matrix.js';
import { LCD } from './data.js';

const f2 = (v) => v.toFixed(2);
const PN = ['RS', 'R/W', 'E', 'BL', 'D4', 'D5', 'D6', 'D7'];
const PIN_WHY = [
  'Register Select. 0 means "the next byte is a command" (clear, move the cursor, and so on); 1 means "the next byte is a character to show".',
  'Read/Write. The libraries keep it at 0 (write) for ever, and simply wait long enough instead of reading the controller\'s busy flag.',
  'Enable: the strobe. The LCD takes the data lines at the instant E falls from 1 to 0. That is why each half-byte costs at least two bus bytes: one with E = 1, one with E = 0.',
  'Not an LCD signal at all: it drives the transistor that switches the backlight. That is why every byte the library sends carries BL = 1 if the light is to stay on.',
  'Data line 4. In 4-bit mode only D4–D7 are used; D0–D3 of the LCD are left unconnected.',
  'Data line 5.', 'Data line 6.', 'Data line 7. In the high half of a byte it carries bit 7; in the low half, bit 3.',
];

export const PARTS = {
  // ---------------- L1 Module (exploded) ----------------
  l1pcb: () => ({
    title: 'Main PCB', subtitle: '80.0 × 36.0 × 1.6 mm · glass-epoxy (FR-4)', badge: 'Standard',
    what: 'The green board everything is built on. Its front carries rows of gold contact pads under the glass; its back carries the two epoxy blobs and the 16-pin header.',
    why: 'The glass has hundreds of transparent electrode lines that must reach the driver chips. The PCB is the bridge: pads on the front, copper traces through the board, chips on the back.',
    deeper: ['Four 2.5 mm holes at the corners are for mounting screws.', 'The pin names VSS … K are printed beside the header. Pin 3 (V0) is where the backpack\'s trimmer arrives.'],
    facts: [['Size', '80.0 × 36.0 × 1.6 mm'], ['Header pitch', '2.54 mm (0.1 inch)'], ['Pins', '16']],
  }),
  l1blobCtl: () => ({
    title: 'Controller blob', subtitle: 'HD44780-compatible die under black epoxy', badge: 'Typical',
    what: 'A bare silicon chip, glued straight to the PCB and joined to it by hair-thin gold or aluminium wires, then covered with a drop of black epoxy. This is "chip on board" (COB). Under this blob is the controller: the brain described in the Electronics level.',
    why: 'A die without a plastic package is cheaper and thinner. The epoxy keeps out moisture and light (light falling on silicon makes small currents and can upset a chip).',
    deeper: ['On the clones the die is usually an ST7066U, Sitronix\'s copy of Hitachi\'s HD44780 (Standard for the Elecrow datasheet; Typical for your board).', 'Which blob is the controller and which the extension driver is not marked; the model guesses from common photographs (Illustrative).'],
    facts: [['Drives', '16 commons + 40 segments'], ['Supply', '5 V, about 1 mA']],
  }),
  l1blobExt: () => ({
    title: 'Extension-driver blob', subtitle: '40 more segment outputs', badge: 'Typical',
    what: 'A second bare die under epoxy: a simple driver with 40 outputs, fed by the controller with a serial stream of dot data.',
    why: 'If I may correct a common belief: the HD44780 alone can drive only 40 columns of dots, which is 8 characters of 5 dots. A 16-character row has 80 columns, so a second chip drives characters 9 to 16 (Standard: HD44780U datasheet).',
    facts: [['Outputs', '40 segments'], ['Fed by', 'the controller\'s CL1, CL2, D and M lines']],
  }),
  l1refl: () => ({ title: 'Reflector sheet', subtitle: 'white film behind the light guide', badge: 'Typical', what: 'A thin white sheet behind the acrylic.', why: 'Light that leaves the back of the guide would be wasted; the reflector sends it forward again, so less LED current gives the same brightness.' }),
  l1guide: () => ({
    title: 'Light guide', subtitle: 'clear acrylic plate, about 3 mm', badge: 'Typical',
    what: 'A plate of clear plastic (acrylic, PMMA). Light from the LEDs enters at its edge and runs along inside it, bouncing between the faces.',
    why: 'Light inside a plate is trapped by total internal reflection: it hits the faces at a glancing angle and cannot escape. Small printed dots or rough patches on the back break that trap a little at a time, so the plate glows evenly across its whole face from a light source at one edge.',
    deeper: ['The dots are made denser far from the LEDs, where less light is left, so the brightness comes out even.'],
  }),
  l1leds: () => ({
    space: 'In a vacuum there is no air to carry heat away from the LEDs: it must be conducted through the board. Warm LEDs dim and age faster, so space hardware is designed around how heat leaves each part.',
    title: 'White LEDs', subtitle: 'at the edge of the guide ("side-lit")', badge: 'Standard',
    what: 'One or more white LEDs (a blue LED chip with a yellow phosphor) shining into the edge of the light guide. They are fed from pins 15 (A, the anode) and 16 (K, the cathode).',
    why: 'The LCD makes no light of its own; it only lets light through or blocks it. These LEDs are where every photon you see begins.',
    deeper: ['They draw most of the module\'s current: 32 to 40 mA, against about 1 mA for the controller.', 'On the backpack, a transistor switched by bit P3 turns them on and off; the jumper on the backpack breaks their circuit altogether.'],
    facts: [['Forward voltage', '3.4–3.6 V'], ['Current', '32–40 mA'], ['Source', 'DM-LCD1602-426 datasheet']],
  }),
  l1diff: () => ({ title: 'Diffuser sheet', subtitle: 'frosted film', badge: 'Typical', what: 'A milky film in front of the light guide.', why: 'It blurs the pattern of the guide\'s printed dots, so you see an even glow and not a grid of bright spots.' }),
  l1zebra: () => ({
    title: 'Elastomeric connector ("zebra" strip)', subtitle: 'silicone rubber, conducting and insulating layers', badge: 'Typical',
    what: 'A strip of soft silicone rubber made of very thin alternating layers: one conducting (filled with carbon or silver), one insulating. Squeezed between a pad on the glass and a pad on the PCB, the conducting layers connect each glass pad to the PCB pad straight below it, and the insulating layers keep neighbours apart.',
    why: 'Glass cannot be soldered, and the electrode pads on it are fine and many. A rubber strip pressed by the bezel connects them all at once, with no solder and no exact alignment: several layers fit on each pad.',
    deeper: ['If I may be candid about the evidence: makers of character LCDs use three ways to join glass to board: zebra strips, metal pins, or a flexible heat-seal ribbon. Zebra strips are the usual choice for this kind of module, but I have not found a teardown that proves which your clone uses. Treat this part as Typical, not as fact for your board.'],
  }),
  l1rpol: () => ({ title: 'Rear polarizer', subtitle: 'plastic film on the back of the glass', badge: 'Standard', what: 'A film that passes light whose electric field swings in one direction and absorbs the rest.', why: 'The liquid crystal does not dim light; it only turns the light\'s plane of swing. Only with a polarizer before and another after does that turning become bright or dark.', deeper: ['Most polarizer films are stretched plastic (PVA) soaked in iodine: the stretched chains of iodine absorb the light swinging along them. Even an ideal polarizer passes only half of ordinary light; real ones pass about 40 %.'] }),
  l1cell: () => ({
    title: 'The glass cell', subtitle: 'two plates, liquid crystal sealed between · double-click to see one dot', badge: 'Standard',
    what: 'Two sheets of thin glass held a few micrometres apart by a glue seal round the edge and tiny spacer beads. The gap is filled with liquid crystal. Each plate carries transparent electrodes on its inner face.',
    why: 'This is the display itself: 1 280 tiny shutters (16 characters × 2 rows × 5 × 8 dots), each formed where an electrode on one plate crosses an electrode on the other.',
    deeper: ['The rear plate is a little larger than the front one; its exposed edge carries the contact pads that the connectors press on.'],
    facts: [['Viewing area', '64.5 × 16.4 mm'], ['Character', '3.00 × 5.23 mm'], ['Dot', '0.56 × 0.61 mm'], ['Gap', 'about 6 µm (Typical)'], ['Source (sizes)', 'GDM1602K drawing']],
  }),
  l1fpol: () => ({ title: 'Front polarizer', subtitle: 'the film you look through', badge: 'Standard', what: 'The second polarizer. Its direction, compared with the rear one, decides whether a dot with no voltage looks light or dark.', why: 'In your blue "negative" module the polarizers are set so that the undriven background is dark blue and the driven dots let the white light through.', deeper: ['Its surface is often slightly matt (anti-glare), so lamps are not mirrored in it.'] }),
  l1bezel: () => ({ title: 'Metal bezel', subtitle: 'bent steel frame', badge: 'Standard', what: 'A pressed steel frame with a window, whose tabs pass through slots in the PCB and are twisted on the back.', why: 'It clamps the whole stack (glass, connectors, backlight) onto the PCB with a steady pressure, which the rubber connectors need to make contact.', deeper: ['Untwisting those tabs is how a technician opens a module.'] }),
  l1pcf: () => ({
    title: 'PCF8574 I/O expander', subtitle: 'TI or NXP · 16-pin package · double-click for its insides', badge: 'Standard',
    what: 'The only chip on the backpack. It listens on I2C for its address, takes one byte, and sets its eight output pins P0–P7 to that byte\'s eight bits until the next byte arrives.',
    why: 'It turns two wires into eight. It does not know there is an LCD behind it; the Arduino library decides what every bit means.',
    facts: [['Address', '0x27 (pads all high)'], ['Clock', '≤ 100 kHz'], ['Supply', '2.5–6 V']],
  }),
  l1trim: () => ({
    title: 'Contrast trimmer', subtitle: 'blue 10 kΩ potentiometer', badge: 'Typical',
    what: 'A small adjustable resistor. Its two ends sit across 5 V and 0 V; the sliding contact (the wiper) goes to pin 3 of the LCD, V0.',
    why: 'The voltage across the liquid crystal is VDD − V0. Turning the trimmer changes it, and with it the contrast. Open the Pixel matrix level to see exactly why there is only a narrow good range.',
    deeper: ['Too much voltage: the OFF dots also begin to turn, and you see solid blocks. Too little: even the ON dots do not turn, and the screen looks blank. Both are the commonest "my LCD does not work" reports.'],
    facts: [['Good VDD − V0 (GDM1602K, 25 °C)', 'about 4.5 V']],
  }),
  l1jumper: () => ({ title: 'Backlight jumper', subtitle: 'two pins and a link', badge: 'Typical', what: 'A removable link in the backlight\'s supply.', why: 'Take it off and the backlight stays dark whatever the software does; you can also put a resistor or a switch there instead.' }),
  l1transistor: () => ({ title: 'Backlight transistor', subtitle: 'small NPN, SOT-23 package', badge: 'Typical', what: 'A transistor that switches the backlight LEDs\' current. Its base is driven from the PCF8574\'s pin P3.', why: 'A PCF8574 pin can pull down strongly but push up only about 0.1 mA, far too little for 30 mA of LEDs. The transistor amplifies that small current.' }),
  l1hdr4: () => ({ title: 'Four-pin I2C header', subtitle: 'GND · VCC · SDA · SCL', badge: 'Standard', what: 'Where your four jumper wires arrive. The same four signals you followed in the Circuit level.', why: 'Power, ground, and the two I2C wires: everything the module needs.' }),

  // ---------------- L2 Electronics ----------------
  l2pcf: () => ({ title: 'Inside the PCF8574', subtitle: 'block diagram from the TI datasheet', badge: 'Standard', what: 'Three things: an I2C interface (a shift register with an address comparator), an 8-bit latch, and eight output stages.', why: 'This is the least a chip needs to turn a serial byte into eight steady wires.' }),
  l2hd: () => ({ title: 'Inside the HD44780', subtitle: 'block diagram from the Hitachi datasheet, simplified', badge: 'Standard', what: 'The tiles follow the datasheet\'s block diagram: input buffer, instruction and data registers, address counter, display RAM, character ROM and RAM, the timing oscillator, the voltage divider, and the common and segment drivers.', why: 'Press "Follow 0x41" to watch a letter travel from the I2C wire to the glass.' }),
  l2i2c: () => ({ title: 'I2C interface', subtitle: 'shift register + address comparator', badge: 'Standard', what: 'Bits arrive one per clock on SDA and shift into a register. After 8 bits the chip compares the first byte with its address 0100 A2 A1 A0; if it matches it pulls SDA low for the ninth clock (ACK) and accepts the bytes that follow.', why: 'A shift register is the simplest circuit that turns bits arriving one after another into a whole byte available at once.' }),
  l2latch: () => ({ title: 'Output latch', subtitle: '8 flip-flops', badge: 'Standard', what: 'Eight one-bit memories. When a complete byte has arrived, it is copied here in one instant.', why: 'Without the latch the pins would flicker through every partial pattern as bits arrived. The latch holds the last whole byte steady until the next one replaces it.' }),
  l2pin: (s, b) => ({
    title: `P${b} → ${PN[b]}`, subtitle: `bit ${b} of each byte · weight 0x${(1 << b).toString(16).toUpperCase().padStart(2, '0')}`, badge: 'Standard',
    what: PIN_WHY[b],
    why: 'The PCF8574 does not know what this pin means. The meaning comes from how the backpack\'s copper joins it to the LCD, and the library is written to match.',
    deeper: ['The pin is "quasi-bidirectional": writing 0 pulls it low hard (up to 25 mA); writing 1 gives a short strong push and then only a weak current of about 0.1 mA. That is enough for an LCD input, which draws almost nothing.'],
  }),
  l2bl: () => PARTS.l1transistor(),
  l2io: () => ({ title: 'I/O buffer', subtitle: 'D4–D7 in 4-bit mode', badge: 'Standard', what: 'The input stage for the data lines. In 4-bit mode it collects two half-bytes, high half first, each taken at a falling edge of E, and passes the whole byte on.', why: '4-bit mode saves four wires (and on the backpack, four of the PCF8574\'s eight pins) at the cost of sending everything twice.' }),
  l2osc: () => ({ title: 'Oscillator', subtitle: '270 kHz typical', badge: 'Standard', what: 'The controller\'s clock. One resistor sets its frequency.', why: 'It paces the screen refresh (about 84 frames a second at 1/16 duty with 270 kHz) and the time each instruction takes: 37 µs for most, 1.52 ms for "clear" and "home". The libraries simply wait at least that long.', facts: [['Clock', '270 kHz (typ.)'], ['Frame (1/16 duty)', 'about 84 Hz'], ['Most instructions', '37 µs']] }),
  l2ir: () => ({ title: 'Instruction register', subtitle: 'RS = 0', badge: 'Standard', what: 'Where a byte goes when RS is 0. The controller decodes it as a command: clear display, set cursor address, choose 4-bit mode, define a custom character, and so on.', why: 'One small set of wires carries both commands and characters; RS tells the controller which is which.', deeper: ['setCursor(0, 1) sends the command 0xC0: the top bit 1 means "set the display-RAM address", and the rest is 0x40, the start of row 2.'] }),
  l2dr: () => ({ title: 'Data register', subtitle: 'RS = 1', badge: 'Standard', what: 'Where a byte goes when RS is 1: a character code to be written into display RAM (or a row of a custom character into character RAM).', why: 'It holds the byte while the controller writes it into memory.' }),
  l2ac: () => ({ title: 'Address counter', subtitle: 'the cursor position', badge: 'Standard', what: 'Holds the address in display RAM where the next character will go, and steps on by one after each write.', why: 'That is why lcd.print("AB") puts the B beside the A without being told where.' }),
  l2ddram: () => ({ space: 'A charged particle from space passing through the chip can flip a stored bit (a "single-event upset", Standard). On a display that means a wrong dot or character until that memory is written again; flight software therefore tends to rewrite display memory regularly instead of only when something changes (an engineering habit; my inference, not a rule I can cite).', title: 'Display RAM (DDRAM)', subtitle: '80 bytes, one per character place', badge: 'Standard', what: 'Each byte holds a character CODE, not a picture. Row 1 uses addresses 0x00–0x27, row 2 0x40–0x67; a 16-character window shows the first 16 of each.', why: 'Eighty bytes describe the whole screen. The pictures come from the character ROM every time the screen is refreshed.', deeper: ['The extra 24 places per row are why the scrollDisplayLeft() command can slide text in from off-screen.'] }),
  l2cgrom: () => ({ title: 'Character ROM (CGROM)', subtitle: '208 patterns of 5 × 8 (and 32 of 5 × 10)', badge: 'Standard', what: 'A fixed memory, made when the chip was made: for each code, the 8 rows of 5 dots of its letter. Code 0x41 is "A" because the ROM follows ASCII for the common characters.', why: 'Storing the font inside the controller means a slow microcontroller only sends one byte per letter.', deeper: ['Codes above 0x7F differ between ROM versions: the common "A00" ROM has Japanese katakana there; "A02" has European letters.', 'This model draws letters with a public 5 × 7 font, very close to but not copied from the ROM (Illustrative).'] }),
  l2cgram: () => ({ title: 'Character RAM (CGRAM)', subtitle: '64 bytes: 8 characters of your own', badge: 'Standard', what: 'A small writable memory: 8 characters of 8 rows each. Codes 0x00–0x07 in display RAM show these instead of ROM patterns.', why: 'It lets you draw symbols (a degree sign, a battery, a heart) that the ROM lacks. LiquidCrystal\'s createChar() writes here.' }),
  l2div: () => ({ title: 'Voltage divider', subtitle: 'V1–V5 from VDD and V0', badge: 'Standard', what: 'A chain of resistors that makes five evenly spaced voltages between VDD and V0.', why: 'Multiplexed drive needs six voltage levels: a full one for the selected row and the chosen dots, and fractions (here one-fifth, "1/5 bias") for everything else, so that unselected dots feel only a little. The Pixel matrix level shows the arithmetic.' }),
  l2com: () => ({ title: 'Common drivers', subtitle: '16 outputs: one per row of dots', badge: 'Standard', what: 'Each output drives one horizontal electrode on the glass. At any instant just one of them is "selected".', why: 'Selecting one row at a time lets 16 + 80 wires control 1 280 dots: "multiplexing".' }),
  l2seg: () => ({ title: 'Segment drivers', subtitle: '40 outputs: one per column of dots', badge: 'Standard', what: 'Each output drives one vertical electrode. While a row is selected, each segment gets the voltage for "this dot ON" or "this dot OFF".', why: 'The dots of the selected row are shifted in serially from the character ROM, then all 40 change at once.' }),
  l2ext: () => PARTS.l1blobExt(),
  l2pattern: () => ({ title: 'The dot pattern', subtitle: 'what the character ROM gives out for 0x41', badge: 'Illustrative', what: 'Eight rows of five dots. The eighth row is left empty for the underline cursor.', why: 'This is the moment a number becomes a picture.' }),
  l2glass: () => ({ title: 'Lines to the glass', subtitle: '16 common + 80 segment', badge: 'Standard', what: 'Ninety-six wires leave the two chips and reach the glass through the PCB and the connectors.', why: 'Double-click to see what those voltages do in the glass.' }),

  // ---------------- L3 Pixel matrix ----------------
  l3com: () => ({ title: 'Common electrodes (rows)', subtitle: '16 transparent ITO stripes', badge: 'Standard', what: 'Sixteen horizontal stripes of indium tin oxide (ITO), a metal oxide that conducts electricity yet is transparent. One per row of dots: rows 1–8 for the first line of text, 9–16 for the second.', why: 'With rows and columns crossing, 96 wires reach 1 280 dots. Giving each dot its own wire would need 1 280.', deeper: ['Which plate carries the rows and which the columns is not published for these modules; the model puts the rows behind (Illustrative).'] }),
  l3seg: () => ({ title: 'Segment electrodes (columns)', subtitle: '80 transparent ITO stripes', badge: 'Standard', what: 'Eighty vertical stripes, one per column of dots: 16 characters × 5 dots. The first 40 come from the controller, the last 40 from the extension driver.', why: 'Between the characters there are gaps with no stripe, which is why you see dark gaps between letters.' }),
  l3dots: (s) => {
    const r = rms(s.matrix?.vop ?? LCD.drive.vop);
    return {
      title: 'The dots', subtitle: '1 280 crossings · double-click to enter one', badge: 'Standard',
      what: 'A dot is not an object: it is simply the patch of liquid crystal where one row stripe crosses one column stripe. It responds to the voltage between them.',
      why: `Every dot in a column shares a wire, so an OFF dot still feels some voltage while other rows are driven. The trick is that the liquid crystal answers to the average (rms) voltage over a whole frame: at your setting ON dots get ${f2(r.on)} V and OFF dots ${f2(r.off)} V.`,
      facts: [['ON (rms)', `${f2(r.on)} V`], ['OFF (rms)', `${f2(r.off)} V`], ['Ratio', `${r.ratio.toFixed(3)} (best possible for 16 rows: ${r.best.toFixed(3)})`]],
    };
  },

  // ---------------- L4 One pixel (the cell) ----------------
  l4lamp: () => ({ title: 'Light from the backlight', subtitle: 'unpolarized white', badge: 'Standard', what: 'Light from the guide, swinging in every direction at once.', why: 'The first polarizer will keep only one direction of swing.' }),
  l4pol: (s, which) => ({
    title: which === 'rear' ? 'Rear polarizer' : 'Front polarizer (the analyser)', subtitle: 'shown cut short: really about 0.2 mm thick', badge: 'Standard',
    what: which === 'rear' ? 'Passes only light whose electric field swings along its axis (the bar drawn on it).' : 'Passes only light swinging along its own axis. Whether the light reaching it swings that way depends on what the liquid crystal did to it.',
    why: 'The liquid crystal changes the direction of swing, not the brightness. The front polarizer turns that change of direction into a change of brightness.',
    deeper: ['Malus\'s law: a polarizer passes the fraction cos²θ of polarized light, where θ is the angle between the light\'s swing and the polarizer\'s axis. 0° passes all, 90° passes none.'],
  }),
  l4glass: () => ({ title: 'Glass', subtitle: 'shown cut short: really about 0.7 mm', badge: 'Typical', what: 'Thin, very flat glass free of sodium near the surface, so that no ions leak into the liquid crystal.', why: 'It must be flat to a fraction of a micrometre: the whole effect depends on the gap being the same everywhere.' }),
  l4ito: () => ({ title: 'ITO electrode', subtitle: 'indium tin oxide · about 0.1 µm (drawn thicker)', badge: 'Standard', what: 'A transparent film that conducts. This is one row stripe (below) and one column stripe (above), seen where they cross.', why: 'To put a voltage across the liquid crystal you need conductors on both sides that do not block the light. ITO is one of the very few materials that does both.' }),
  l4pi: () => ({ title: 'Alignment layer', subtitle: 'rubbed polyimide · about 0.1 µm (drawn thicker)', badge: 'Standard', what: 'A thin plastic film rubbed in one direction with a velvet cloth. The rubbing leaves microscopic grooves and stretched polymer chains.', why: 'The molecules touching it lie down along the rubbing direction, tilted up by a few degrees ("pre-tilt"). The two films are rubbed at an angle to each other, which forces the twist through the gap.', deeper: ['The pre-tilt makes every molecule tilt up the same way when the voltage comes, so no patchy domains form.'] }),
  l4lc: (s) => {
    const stnMode = s.cell?.mode === 'stn';
    return {
      title: 'Liquid crystal', subtitle: `${stnMode ? 'STN: 240° twist (Illustrative)' : 'TN: 90° twist'} · gap 6 µm (Typical) · double-click for molecules`, badge: stnMode ? 'Illustrative' : 'Standard',
      what: 'Each rod shows the average direction of the molecules at that height in the gap (the "director"). Rubbing fixes it at the top and bottom; in between it twists steadily.',
      why: stnMode
        ? 'Your blue module uses a super-twisted cell (180–270°). Its transmission jumps from OFF to ON over a very small voltage change, steep enough to share 16 rows. It works by interference between two light components, which is also what colours it; the model shows the result, not the full optics.'
        : 'In a 90° cell that is thick enough, the light\'s plane of swing follows the twist like a ribbon (Mauguin\'s condition). Apply enough voltage and the molecules in the middle stand up; the twist is lost, and the light arrives at the front polarizer unturned.',
      deeper: ['Twisted nematic: Schadt and Helfrich, Hoffmann-La Roche, 1971 (and Fergason in the USA). Super-twisted nematic: Scheffer and Nehring, Brown Boveri, 1984.', 'The voltage is AC: the controller flips its polarity every frame, because a steady voltage would drag stray ions and spoil the cell over time.'],
      space: 'A liquid crystal slows sharply as it cools, because its viscosity rises: 300–400 ms at 25 °C (datasheet) becomes seconds near freezing, and below its range the mixture can freeze solid. Displays that must work in the cold carry heaters behind the glass. In orbit a display\'s temperature swings with sunlight and shadow, so this matters.',
      facts: [['Twist', stnMode ? '240° (STN: 180–270°)' : '90°'], ['Gap', '≈ 6 µm (Typical)'], ['Response', '300–400 ms at 25 °C']],
    };
  },

  // ---------------- L5 Molecule ----------------
  l5core: () => ({ title: 'Biphenyl core', subtitle: 'two benzene rings', badge: 'Standard', what: 'Two rings of six carbon atoms, joined end to end. Rings are flat and stiff.', why: 'A stiff, long core is what makes the molecule rod-shaped, and rods are what line up into a liquid crystal.', deeper: ['The two rings are twisted about 30° relative to each other (Illustrative value), because hydrogen atoms on neighbouring rings push apart.'] }),
  l5cn: () => ({ title: 'Cyano group (C≡N)', subtitle: 'the electrically lopsided end', badge: 'Standard', what: 'A carbon triple-bonded to a nitrogen. Nitrogen pulls electrons towards itself, so this end is slightly negative and the rest slightly positive: a permanent electric dipole along the molecule\'s length.', why: 'Because the dipole lies along the long axis, the molecule is much easier to polarize along its length than across it (positive "dielectric anisotropy"). That is what lets a field turn it.', deeper: ['If I may correct a tempting idea: in the AC field of a display the molecules do not flip end over end with each half-cycle. The field induces a torque that depends on the square of the field, the same for + and −, so the rods simply line up along the field and stay there.'] }),
  l5chain: () => ({ title: 'Pentyl tail (C5H11)', subtitle: 'a flexible chain of five carbons', badge: 'Standard', what: 'A short floppy chain of carbon and hydrogen.', why: 'It keeps the rods from packing into a solid crystal too easily, which lowers the melting point to near room temperature. Change the tail length and the nematic range moves: Gray\'s group made a whole family this way.' }),
  l5bulk: (s) => {
    const t = s.mol?.temp ?? 25;
    const phase = t < 22.5 ? 'crystal (solid)' : t <= 35 ? 'nematic (liquid crystal)' : 'isotropic (ordinary liquid)';
    return {
      title: 'Many 5CB molecules', subtitle: `${t} °C · ${phase}`, badge: 'Illustrative',
      what: 'Each rod is one molecule. In the nematic phase they flow past each other like a liquid, yet on average point in a common direction, like logs floating down a river.',
      why: 'Order without position: that is why a liquid crystal can flow into a 6 µm gap and still bend light like a crystal.',
      deeper: ['The degree of order is measured by S = ⟨(3 cos²θ − 1)/2⟩, the average over molecules of a function of each one\'s angle θ from the common direction. S = 1 means perfect alignment, 0 means none. Nematics usually sit between about 0.3 and 0.7.', 'The temperatures are real for 5CB (22.5 °C and 35.0 °C); the rods\' positions are drawn, not computed (Illustrative).'],
      facts: [['Melting', '22.5 °C (Standard)'], ['Clearing (to isotropic)', '35.0 °C (Standard)'], ['n∥ / n⊥', '≈ 1.71 / 1.53']],
    };
  },
  l5plates: (s) => ({ title: 'Electrodes', subtitle: s.mol?.field ? 'field ON' : 'field OFF', badge: 'Illustrative', what: 'Two plates with a voltage between them, as in the cell.', why: 'With the field on, the rods turn to lie along it. In the real cell the rubbed surfaces fight back, which is why a threshold voltage is needed before anything moves.' }),
};

// ---------- the level panels ----------
export function levelInfo(level, s) {
  if (s.display !== 'lcd') return null;
  if (level === 'module') return {
    title: 'Level 1 · the module, taken apart', subtitle: 'front to back: bezel, polarizer, glass, polarizer, connectors, backlight, PCB, backpack', badge: 'Standard',
    what: 'Every layer of the 16 × 2 module, pulled apart along the direction you look through it. The backpack is shown behind.',
    why: 'Follow the light: it starts at the LEDs on the left, spreads through the light guide, passes the rear polarizer, the liquid crystal, the front polarizer, and leaves through the bezel\'s window.',
    hint: 'Use the Explode slider (or E) to close and open the stack. Double-click the glass cell to see one dot, or the backpack for the electronics.',
  };
  if (level === 'electronics') {
    const playing = !!s.playing;
    return {
      title: 'Level 2 · the electronics', subtitle: 'PCF8574 on the backpack (left) · HD44780 controller (right)', badge: 'Standard',
      what: 'Block diagrams of the two chips, laid out as tiles. On the left the backpack\'s expander; on the right the controller under the blob.',
      why: 'Press "Follow 0x41" to watch the letter A travel: I2C bits, the expander\'s pins, the two half-bytes, display RAM, the character ROM, the dot pattern, and the drivers.',
      deeper: ['The byte order shown is that of the LiquidCrystal_PCF8574 library: 0x4D, 0x49, 0x1D, 0x19. LiquidCrystal_I2C sends three bytes per half (E low, high, low again).'],
      actions: [{ id: 'follow', label: playing ? '■ Stop' : '▶ Follow 0x41' }, ...(playing ? [{ id: 'next', label: 'Next step ›' }] : [])],
    };
  }
  if (level === 'matrix') return {
    title: 'Level 3 · the dot matrix', subtitle: '16 rows × 80 columns, multiplexed', badge: 'Standard',
    what: 'The inside faces of the two glass plates: row stripes behind, column stripes in front, the liquid crystal between them. Watch the controller select one row at a time.',
    why: 'Multiplexing saves wires but costs contrast: an OFF dot cannot be given 0 V, only less than an ON dot. Alt and Pleshko (1974) showed the best possible ratio for N rows is √((√N + 1)/(√N − 1)): for 16 rows, 1.291. The liquid crystal must turn fully between two voltages only 29 % apart.',
    deeper: ['Try the contrast slider. With the model\'s threshold (Illustrative: turning starts at 1.18 V rms and is complete at 1.40 V), the ON dots turn fully only above about 4.4 V, and the OFF dots begin to turn above about 4.8 V. The good window is that narrow; the rms arithmetic itself is Standard.'],
    hint: 'Slow the scan to one row per second to see the rows taken in turn.',
  };
  if (level === 'pixel') return {
    title: 'Level 4 · one dot: the liquid-crystal cell', subtitle: 'light goes upwards · 1 unit = 1 µm', badge: s.cell?.mode === 'stn' ? 'Illustrative' : 'Standard',
    what: 'A cut-out of one dot, 6 µm of liquid crystal between two alignment layers, electrodes, glass and polarizers. The glass and polarizers are cut short (really about 700 and 200 µm); the thin films are drawn thicker.',
    why: 'Raise the voltage and watch the rods stand up: the twist unwinds, the light\'s plane no longer turns, and the front polarizer changes its verdict.',
    deeper: ['First the textbook 90° cell between crossed polarizers (bright at 0 V, dark when driven). Then switch to your module\'s blue STN in negative mode, which is the other way round: dark blue at rest, white when driven.'],
    unitMM: 0.001,
  };
  if (level === 'molecule') return {
    title: 'Level 5 · the molecule', subtitle: s.mol?.view === 'many' ? 'many molecules · 1 unit = 1 Å' : '5CB · 4-cyano-4\'-pentylbiphenyl, C18H19N · 1 unit = 1 Å', badge: 'Standard',
    what: '5CB, made by George Gray\'s group at the University of Hull in 1972: the first liquid crystal that was stable and nematic at room temperature. Your module uses a secret blend of a dozen or so such molecules; 5CB stands for the family (Illustrative for your module).',
    why: 'The British Ministry of Defence, through the Royal Radar Establishment, wanted flat, low-power displays and paid for the search. Gray reasoned that a stiff rod with a strong dipole at one end and a flexible tail at the other should be nematic near room temperature, and he was right.',
    deeper: ['Colours: grey carbon, white hydrogen, blue nitrogen. Bond lengths are standard values; ring twist and tail shape are Illustrative.'],
    unitMM: 1e-7,
  };
  return null;
}
