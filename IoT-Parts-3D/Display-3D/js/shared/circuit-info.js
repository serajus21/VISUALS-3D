// Side-panel texts for Level 0 (the circuit). Badges: Standard, Typical, Illustrative.
// Sources are listed in SOURCES.md.

export const PARTS = {
  uno: () => ({
    title: 'Arduino Uno R3', subtitle: 'ATmega328P · the I2C master on this bus', badge: 'Standard',
    what: 'The board that runs your sketch. Inside its ATmega328P is a small hardware block, the "TWI" (two-wire interface: Atmel\'s name for I2C), which turns a byte written by the Wire library into the precise pattern of HIGH and LOW on the SDA and SCL wires that you see in the strip.',
    why: 'In I2C one device leads (the master: here the Uno) and generates the clock; the others (the slaves: the backpack\'s PCF8574, or the OLED\'s SH1106) only answer when they hear their own address. That is how many devices can share the same two wires.',
    deeper: [
      'The SDA and SCL sockets beside AREF are joined on the board to A4 and A5: the same two signals offered twice, so wiring either pair works.',
      'Neither the Uno nor the display drives a wire HIGH. Each can only pull it LOW; a resistor ("pull-up") brings it back HIGH. That is why two devices can never fight each other on the bus.',
      'Calling Wire.begin() also switches on the chip\'s internal pull-ups (20 to 50 kΩ, much weaker than the 4.7 kΩ on the modules).',
    ],
    facts: [['I2C pins', 'SDA = A4, SCL = A5'], ['Default clock (Wire)', '100 kHz'], ['Internal pull-ups', '20–50 kΩ'], ['Logic HIGH', '5 V']],
    space: 'Spacecraft use the same idea widely for slow housekeeping sensors, but often with redundant buses, since one stuck device that holds SDA LOW silences everything on that bus.',
  }),
  sockSDA: () => ({ title: 'SDA socket', subtitle: 'Serial DAta · also called A4', badge: 'Standard', what: 'The data wire of I2C. Each bit is placed on it while SCL is LOW and must stay steady while SCL is HIGH; the receiver reads it then.', why: 'One wire for data in both directions: the Uno sends address and bytes, and the display pulls it LOW for one clock after each byte (the ACK) to say "received".', facts: [['ATmega328P pin', 'PC4 (ADC4/SDA)']] }),
  sockSCL: () => ({ title: 'SCL socket', subtitle: 'Serial CLock · also called A5', badge: 'Standard', what: 'The clock wire. The master (the Uno) makes one pulse per bit.', why: 'Because the clock travels with the data, sender and receiver need no agreed speed in advance (unlike the UART of Serial.print); the receiver simply reads SDA on each pulse.', facts: [['ATmega328P pin', 'PC5 (ADC5/SCL)'], ['One bit at 100 kHz', '10 µs']] }),
  sockGND: () => ({ title: 'GND socket', subtitle: '0 V, the common reference', badge: 'Standard', what: 'Ground: the zero of every voltage in the circuit.', why: 'HIGH and LOW only mean something relative to a shared zero. Without this wire the display could not tell what "LOW" is.' }),
  sock5V: () => ({ title: '5 V socket', subtitle: 'from the Uno\'s regulator or USB', badge: 'Standard', what: 'Supply for the display module.', why: 'Both modules take 5 V: the LCD needs it (its controller and liquid-crystal drive are specified at 5 V); the OLED board steps it down to 3.3 V with its own small regulator.' }),
  wireGND: () => ({ title: 'GND wire', subtitle: 'black, by custom', badge: 'Typical', what: 'Returns every current to the Uno.', why: 'Every supply needs a return path; current flows round a loop.' }),
  wireVCC: () => ({ title: 'VCC wire', subtitle: 'red, by custom · 5 V', badge: 'Typical', what: 'Carries the power. For the LCD most of it feeds the backlight LEDs; for the OLED it feeds the regulator and, from there, the pixels that are lit.', why: 'The display needs energy: the LCD to light its lamp, the OLED to make every photon.' }),
  wireSDA: () => ({ title: 'SDA wire', subtitle: 'data · lights up when HIGH', badge: 'Standard', what: 'Watch it while a letter is being sent: bright means HIGH (pulled up), dark means LOW (pulled down by the Uno or by the display).', why: 'All the information of the letter travels on this single wire, one bit after another, most significant bit first.' }),
  wireSCL: () => ({ title: 'SCL wire', subtitle: 'clock · flashes once per bit', badge: 'Standard', what: 'One flash per bit. The receiver reads SDA while this wire is bright (HIGH).', why: 'The clock tells the receiver when to look; nothing on SDA counts between clock pulses, except the START and STOP signals, which are SDA changing while SCL is HIGH.' }),
  lcdModule: () => ({
    title: '16×2 LCD module', subtitle: 'HD44780-compatible controller · STN blue · I2C backpack', badge: 'Standard',
    what: 'A liquid-crystal glass showing 16 characters on each of 2 rows, a white LED backlight behind it, the controller chips (under the two black blobs on the back), and the black I2C backpack soldered onto its 16-pin header.',
    why: 'The LCD makes no light of its own. It is a grid of tiny light valves; the backlight shines through, and each dot either lets the light pass or blocks it.',
    deeper: ['If I may: the glass is not an I2C device. It speaks the HD44780\'s parallel bus (RS, R/W, E and data lines); the backpack only translates.', 'Its row 2 starts at display-RAM address 0x40, not 16: that is why setCursor(0, 1) sends the command 0xC0 (0x80 + 0x40).'],
    facts: [['PCB', '80.0 × 36.0 mm'], ['Characters', '16 × 2, each 5 × 8 dots'], ['Supply', '5 V'], ['Backlight (datasheet)', '32–40 mA'], ['Display RAM', '80 bytes']],
  }),
  backpack: () => ({
    title: 'I2C backpack', subtitle: 'PCF8574 · contrast trimmer · backlight jumper', badge: 'Standard',
    what: 'A small board carrying a PCF8574 "I/O expander": a chip that receives one byte over I2C and sets its eight output pins P0–P7 to that byte\'s eight bits. On the common boards P0 is RS, P1 R/W, P2 E, P3 the backlight transistor, and P4–P7 the LCD\'s data lines D4–D7.',
    why: 'The LCD needs at least six signal wires; the backpack reduces that to two. The price is speed: the library must "wiggle" E by sending whole bytes, so one letter costs 4 to 6 bytes on the bus.',
    deeper: ['Address 0x27 means the three address pads A2, A1, A0 are all high. A board with the PCF8574A variant answers at 0x3F instead: run an I2C scanner if yours does not respond.', 'The blue trimmer sets V0, the contrast voltage; if you see only a row of solid blocks or nothing at all, turn it first.'],
    facts: [['I2C address', '0x27 (0x20–0x27)'], ['Max I2C clock', '100 kHz'], ['P0 · P1 · P2 · P3', 'RS · R/W · E · BL'], ['P4–P7', 'D4–D7'], ['Pin sink current', '≤ 25 mA']],
  }),
  lcdScreen: () => ({
    title: 'The screen', subtitle: '16 × 2 characters · 1 280 dots', badge: 'Typical',
    what: 'Each character is a block of 5 × 8 dots (the eighth row is kept for the underline cursor). The pattern of each letter comes from a ROM inside the controller: your byte 0x41 is only a number; the controller looks up which dots make an "A".',
    why: 'Storing whole letters, not dots, lets a slow 8-bit controller keep the screen up to date with 80 bytes of memory instead of 1 280 bits per frame.',
    deeper: ['Zoom in: the dim blue squares between the letters are the dots that are OFF. In this "negative" blue module the ON dots let the backlight through.', 'Sizes are from the GDM1602K drawing, an 80 × 36 mm module like yours (Standard for that module, Typical for your clone).'],
    facts: [['Character', '3.00 × 5.23 mm'], ['Dot', '0.56 × 0.61 mm'], ['Dots per character', '5 × 8'], ['Rows driven at once', '1 of 16 (1/16 duty)']],
  }),
  oledModule: () => ({
    title: '1.3" OLED module', subtitle: 'SH1106 controller · 128 × 64 · passive matrix', badge: 'Standard',
    what: 'A glass panel whose pixels make their own light, with its controller chip bonded to the glass and a folded amber ribbon carrying the signals to the little board behind. The board adds a 3.3 V regulator and the two pull-up resistors.',
    why: 'An OLED pixel is a thin film of organic molecules that glows when current flows through it: no backlight, so black is truly black and the module uses current only for lit pixels.',
    deeper: ['"1.3 inch" is the diagonal of the glowing area (29.42 × 14.7 mm, about 32.9 mm), not of the board.', 'The SH1106 has memory for 132 columns but the panel shows 128, starting at column 2. A library written for the SSD1306 (128 columns) therefore draws a picture shifted, with a ragged edge: the usual sign that a module has an SH1106.'],
    facts: [['Pixels', '128 × 64 = 8 192'], ['Active area', '29.42 × 14.7 mm'], ['Pixel pitch', '≈ 0.23 mm'], ['I2C address', '0x3C (printed 0x78)'], ['All pixels on', '≈ 23 mA']],
  }),
  oledScreen: () => ({
    title: 'The screen', subtitle: '128 × 64 pixels · white', badge: 'Standard',
    what: 'Every pixel here is drawn from the model\'s copy of the SH1106\'s memory: 8 "pages" of 132 bytes. Each byte is one column of 8 pixels; bit 0 is the top pixel of the page.',
    why: 'Organising memory in vertical bytes suits the hardware: the controller scans one row at a time, and the page layout keeps the RAM small and simple.',
    deeper: ['Zoom in until the pixels separate. Each is about 0.2 mm across.'],
    facts: [['Pages', '8 × 8 pixel rows'], ['RAM', '132 × 64 bits'], ['Frame rate (default)', '≈ 104 Hz']],
  }),
};

export function levelInfo(level, s) {
  if (level !== 'circuit') return null;
  const lcd = s.display === 'lcd';
  return {
    title: 'The circuit: four wires', subtitle: lcd ? 'Uno → I2C backpack → 16×2 LCD' : 'Uno → 1.3" OLED (SH1106)', badge: 'Standard',
    what: lcd
      ? 'Two wires carry power (5 V and GND) and two carry the conversation: SDA, the data, and SCL, the clock. Type a letter in the panel and press Send; the strip below shows every bit, slowed down about ten thousand times.'
      : 'Two wires carry power (5 V and GND) and two carry the conversation: SDA, the data, and SCL, the clock. Type a letter and press Send; the strip below shows every bit, and the OLED draws the letter column by column as the bytes land.',
    why: 'I2C ("inter-integrated circuit", Philips, 1982) was invented so that the chips inside a television could talk over just two wires. Every device has an address; the master names one at the start of each message and only that device answers.',
    deeper: [
      'START: SDA falls while SCL is high. STOP: SDA rises while SCL is high. Everywhere else SDA only changes while SCL is low.',
      'After every byte the receiver pulls SDA low for one clock: the ACK, "I got it". If nobody answers (wrong address), SDA stays high: a NACK, and the library reports an error.',
      lcd ? 'The letter you send becomes 4 to 6 bytes for the backpack, because the LCD behind it needs two 4-bit halves and an E pulse for each.' : 'Two messages per letter: one to set the page and column, one with the six column bytes.',
    ],
    facts: lcd
      ? [['Bus speed (Wire default)', '100 kHz'], ['Backpack address', '0x27'], ['Bytes per letter', '4 or 6 + address'], ['Time per letter', '≈ 0.45–1.1 ms']]
      : [['Bus speed (Wire default)', '100 kHz'], ['OLED address', '0x3C'], ['Bytes per letter', '11 + 2 addresses'], ['Max for SH1106', '400 kHz']],
    hint: 'Click a part for details. Double-click the module to open it (build step 2). The strip at the bottom scrolls sideways.',
    unitMM: 1,
  };
}
