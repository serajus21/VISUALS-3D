// Every signal of the ATmega328P, and the order of the legs in both packages (Standard: datasheet, "Pin Configurations").
// cls: what kind of job the pin is usually given on the Uno, for colouring by function.

export const SIG = {
  PB0: { port: 'B', bit: 0, alts: ['ICP1 (Timer1 input capture)', 'CLKO (clock out)', 'PCINT0'], ard: 'D8', cls: 'gpio' },
  PB1: { port: 'B', bit: 1, alts: ['OC1A (Timer1 PWM)', 'PCINT1'], ard: 'D9', cls: 'pwm' },
  PB2: { port: 'B', bit: 2, alts: ['SS (SPI select)', 'OC1B (Timer1 PWM)', 'PCINT2'], ard: 'D10', cls: 'pwm' },
  PB3: { port: 'B', bit: 3, alts: ['MOSI (SPI data out)', 'OC2A (Timer2 PWM)', 'PCINT3'], ard: 'D11', cls: 'pwm' },
  PB4: { port: 'B', bit: 4, alts: ['MISO (SPI data in)', 'PCINT4'], ard: 'D12', cls: 'serial' },
  PB5: { port: 'B', bit: 5, alts: ['SCK (SPI clock)', 'PCINT5'], ard: 'D13 · "L" LED', cls: 'serial' },
  PB6: { port: 'B', bit: 6, alts: ['XTAL1 (resonator)', 'TOSC1', 'PCINT6'], ard: '16 MHz', cls: 'clock' },
  PB7: { port: 'B', bit: 7, alts: ['XTAL2 (resonator)', 'TOSC2', 'PCINT7'], ard: '16 MHz', cls: 'clock' },
  PC0: { port: 'C', bit: 0, alts: ['ADC0', 'PCINT8'], ard: 'A0', cls: 'adc' },
  PC1: { port: 'C', bit: 1, alts: ['ADC1', 'PCINT9'], ard: 'A1', cls: 'adc' },
  PC2: { port: 'C', bit: 2, alts: ['ADC2', 'PCINT10'], ard: 'A2', cls: 'adc' },
  PC3: { port: 'C', bit: 3, alts: ['ADC3', 'PCINT11'], ard: 'A3', cls: 'adc' },
  PC4: { port: 'C', bit: 4, alts: ['ADC4', 'SDA (I²C data)', 'PCINT12'], ard: 'A4 · SDA', cls: 'adc' },
  PC5: { port: 'C', bit: 5, alts: ['ADC5', 'SCL (I²C clock)', 'PCINT13'], ard: 'A5 · SCL', cls: 'adc' },
  PC6: { port: 'C', bit: 6, alts: ['RESET (active low)', 'PCINT14'], ard: 'RESET', cls: 'reset' },
  PD0: { port: 'D', bit: 0, alts: ['RXD (USART receive)', 'PCINT16'], ard: 'D0 · RX', cls: 'serial' },
  PD1: { port: 'D', bit: 1, alts: ['TXD (USART transmit)', 'PCINT17'], ard: 'D1 · TX', cls: 'serial' },
  PD2: { port: 'D', bit: 2, alts: ['INT0 (external interrupt)', 'PCINT18'], ard: 'D2', cls: 'gpio' },
  PD3: { port: 'D', bit: 3, alts: ['INT1', 'OC2B (Timer2 PWM)', 'PCINT19'], ard: 'D3', cls: 'pwm' },
  PD4: { port: 'D', bit: 4, alts: ['XCK (USART clock)', 'T0 (Timer0 input)', 'PCINT20'], ard: 'D4', cls: 'gpio' },
  PD5: { port: 'D', bit: 5, alts: ['T1 (Timer1 input)', 'OC0B (Timer0 PWM)', 'PCINT21'], ard: 'D5', cls: 'pwm' },
  PD6: { port: 'D', bit: 6, alts: ['AIN0 (comparator +)', 'OC0A (Timer0 PWM)', 'PCINT22'], ard: 'D6', cls: 'pwm' },
  PD7: { port: 'D', bit: 7, alts: ['AIN1 (comparator −)', 'PCINT23'], ard: 'D7', cls: 'gpio' },
  VCC: { alts: ['digital supply, 5 V'], ard: '5V', cls: 'power' },
  AVCC: { alts: ['supply of port C and the ADC'], ard: '5V', cls: 'power' },
  AREF: { alts: ['ADC reference voltage'], ard: 'AREF', cls: 'adc' },
  GND: { alts: ['ground, 0 V'], ard: 'GND', cls: 'gnd' },
  ADC6: { alts: ['analogue input only (no port bit)'], ard: '(none on the Uno)', cls: 'adc' },
  ADC7: { alts: ['analogue input only (no port bit)'], ard: '(none on the Uno)', cls: 'adc' },
};

// Leg 1 first.
export const DIP28 = ['PC6', 'PD0', 'PD1', 'PD2', 'PD3', 'PD4', 'VCC', 'GND', 'PB6', 'PB7', 'PD5', 'PD6', 'PD7', 'PB0',
  'PB1', 'PB2', 'PB3', 'PB4', 'PB5', 'AVCC', 'AREF', 'GND', 'PC0', 'PC1', 'PC2', 'PC3', 'PC4', 'PC5'];
export const TQFP32 = ['PD3', 'PD4', 'GND', 'VCC', 'GND', 'VCC', 'PB6', 'PB7', 'PD5', 'PD6', 'PD7', 'PB0', 'PB1', 'PB2', 'PB3', 'PB4',
  'PB5', 'AVCC', 'ADC6', 'AREF', 'GND', 'ADC7', 'PC0', 'PC1', 'PC2', 'PC3', 'PC4', 'PC5', 'PC6', 'PD0', 'PD1', 'PD2'];

export const PORT_COL = { B: '#fb923c', C: '#c084fc', D: '#38bdf8', power: '#ef4444', gnd: '#64748b', other: '#94a3b8' };
export const CLS_COL = { pwm: '#facc15', adc: '#4ade80', serial: '#22d3ee', clock: '#a78bfa', reset: '#f472b6', power: '#ef4444', gnd: '#64748b', gpio: '#94a3b8' };
export const CLS_NAME = { pwm: 'PWM output', adc: 'Analogue (ADC)', serial: 'Serial (USART, SPI, I²C)', clock: 'Clock', reset: 'Reset', power: 'Supply', gnd: 'Ground', gpio: 'Plain digital I/O' };

export function pinColor(name, mode) {
  const s = SIG[name];
  if (mode === 'fn') return CLS_COL[s.cls];
  if (s.port) return PORT_COL[s.port];
  return s.cls === 'power' ? PORT_COL.power : s.cls === 'gnd' ? PORT_COL.gnd : PORT_COL.other;
}
export const shortName = (name) => (SIG[name].port ? name : name);
