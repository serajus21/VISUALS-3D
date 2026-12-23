// The list of diode types and, for each, the levels it shows.
// Adding a diode later (zener, laser, photodiode, Schottky ...) means: a new folder beside led/,
// one entry here, and its own levels or acts. Levels shared by every diode live in js/shared/.
import { CHIPS, CHIP_ORDER } from './led/data.js';

export const DIODES = {
  led: {
    key: 'led', name: 'LED', title: 'Light-emitting diode',
    chips: CHIPS, chipOrder: CHIP_ORDER, defaultChip: 'red',
    // step: the build step in which a level arrives (levels without a build function are greyed)
    levels: [
      { key: 'circuit', name: 'Circuit', shared: 'circuit' },
      { key: 'package', name: '5 mm package', step: 2 },
      { key: 'die', name: 'Die', step: 2 },
      { key: 'junction', name: 'Junction', shared: 'junction', step: 3 },
      { key: 'well', name: 'Quantum well', step: 4 },
      { key: 'crystal', name: 'Crystal', shared: 'crystal', step: 4 },
    ],
  },
  zener: { key: 'zener', name: 'Zener', soon: 'The zener diode joins when you reach it in your studies: reverse breakdown, on the same junction level.' },
  laser: { key: 'laser', name: 'Laser', soon: 'The laser diode joins later: an optical cavity and stimulated emission, built on the LED\'s quantum wells.' },
};
export const DIODE_ORDER = ['led', 'zener', 'laser'];
