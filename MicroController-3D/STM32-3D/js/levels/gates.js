// Level 6: gates. The logic behind one bit of GPIOC_BSRR and ODR: next ODR13 = BS13 OR (ODR13 AND NOT BR13),
// stored in a D flip-flop on the clock edge. The behaviour is Standard (RM0008: "if both BSx and BRx are set,
// BSx has priority"); this particular gate arrangement is Illustrative (ST does not publish its netlist).
import * as THREE from 'three';
import { makePart } from './common.js';
import { block, liveBox, tube } from './kit.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const CASES = [[0, 0, 'BSRR = 0x0000_0000: no bit written, ODR13 keeps its value'], [1, 0, 'BSRR = 0x0000_2000: BS13 = 1, set'], [0, 1, 'BSRR = 0x2000_0000: BR13 = 1, reset'], [1, 1, 'BSRR = 0x2000_2000: both: set wins']];

export function buildGates(s, state) {
  const group = new THREE.Group();
  const parts = [];
  const add = (obj, opts) => { group.add(obj); parts.push(makePart(obj, opts)); return obj; };
  const S = state.gUI || (state.gUI = { c: 1, q: 0 });
  let ui = null;
  const base = block(64, 0.2, 26, '#0f1828', '', ''); base.position.set(3, -0.1, 0); group.add(base);
  const put = (m, x, z, h, opts) => { m.position.set(x, h / 2, z); add(m, opts); return m; };
  const box = (id, name, x, z, w = 6, d = 4, c = '#3d4f6b') => put(liveBox(w, 0.8, d, c, { ppu: 56 }), x, z, 0.8, { id, info: 'gt', extra: id, name, label: false });
  const bs = box('bs', 'BS13 (BSRR bit 13)', -22, -6, 7, 3.6, '#1d3557');
  const br = box('br', 'BR13 (BSRR bit 29)', -22, 4, 7, 3.6, '#1d3557');
  const not = box('not', 'NOT', -11, 4, 5, 3.4, '#5a3a6a');
  const and = box('and', 'AND', -1, 2, 5, 4, '#5a3a6a');
  const or = box('or', 'OR', 9, -3, 5, 4, '#5a3a6a');
  const dff = box('dff', 'D flip-flop', 20, -1, 7, 6, '#7a4a1a');
  const out = box('q', 'ODR13 → pin', 31, -1, 6, 4, '#2f5d4a');
  const clk = box('clk', 'APB2 clock', 20, 8.5, 7, 3, '#4b6584');

  const wires = {};
  const W = (k, pts) => { const m = tube(pts.map(([x, z]) => V(x, 0.9, z)), 0.16, 0x475569); m.material.emissive = new THREE.Color(0); group.add(m); wires[k] = m; };
  W('bs', [[-18.5, -6], [3, -6], [3, -4], [6.5, -4]]);
  W('br', [[-18.5, 4], [-13.5, 4]]);
  W('nbr', [[-8.5, 4], [-6, 4], [-6, 3], [-3.5, 3]]);
  W('and', [[1.5, 2], [4, 2], [4, -2], [6.5, -2]]);
  W('d', [[11.5, -3], [16.5, -3]]);
  W('q', [[23.5, -1], [28, -1]]);
  W('fb', [[26, -1], [26, 11.5], [-6, 11.5], [-6, 1], [-3.5, 1]]);
  W('clk', [[20, 7], [20, 2]]);
  const col = (k, v) => { wires[k].material.color.setHex(v ? 0x22c55e : 0x334155); wires[k].material.emissive.setHex(v ? 0x0a4a1a : 0); };

  const draw = () => {
    const [BS, BR, txt] = CASES[S.c];
    const nbr = BR ? 0 : 1, a = S.q & nbr, d = BS | a;
    bs.userData.text(['BS13', String(BS)], BS ? '#86efac' : '#94a3b8');
    br.userData.text(['BR13', String(BR)], BR ? '#86efac' : '#94a3b8');
    not.userData.text(['NOT', `${BR} → ${nbr}`], '#e9d5ff');
    and.userData.text(['AND', `${S.q} · ${nbr} = ${a}`], '#e9d5ff');
    or.userData.text(['OR', `${BS} + ${a} = ${d}`], '#e9d5ff');
    dff.userData.text(['D flip-flop', `D = ${d}   Q = ${S.q}`, 'Q ← D on the rising edge'], '#fde68a');
    out.userData.text(['ODR13', String(S.q), S.q ? 'pin 3.3 V · LED off' : 'pin 0 V · LED on'], S.q ? '#fde68a' : '#86efac');
    clk.userData.text(['APB2 clock', '72 MHz', '▸ press "Clock edge"'], '#bfdbfe');
    col('bs', BS); col('br', BR); col('nbr', nbr); col('and', a); col('d', d); col('q', S.q); col('fb', S.q); col('clk', 0);
    ui?.caption(-1, -1, `${txt}. The gates settle at once to D = ${d}; nothing changes at the output until the clock edge.`, 'Standard');
    return d;
  };
  const act = (id, u) => {
    ui = u;
    if (id === 'case') { S.c = (S.c + 1) % CASES.length; draw(); }
    if (id === 'edge') { const d = draw(); const old = S.q; S.q = d; draw(); col('clk', 1); u.caption(-1, -1, `Rising clock edge: the flip-flop copies D into Q. ODR13 ${old === S.q ? `stays ${S.q}` : `changes ${old} → ${S.q}`}. One store, one edge: no read, no modify, nothing an interrupt could split.`, 'Standard'); }
  };
  const init = (u) => { ui = u; draw(); };
  return { key: 'gates', group, parts, frameScale: 0.8, viewDir: V(0, 1, 0.6), initialExplode: 0, act, init };
}

const GT = {
  bs: ['BS13', 'bit 13 of the word written to BSRR', '1 means "set pin 13".', 'Only bits written as 1 act.'],
  br: ['BR13', 'bit 29 of the word written to BSRR', '1 means "reset pin 13".', 'The upper 16 bits of BSRR are the reset half.'],
  not: ['NOT gate (inverter)', 'two transistors', 'Output is the opposite of the input. In CMOS: one P-MOS and one N-MOS, the pair of the Transistor level.', 'Here it turns "reset" into "allowed to keep".'],
  and: ['AND gate', 'six transistors in CMOS (NAND + NOT)', 'Output is 1 only if both inputs are 1: keep the old value only if it is 1 and not being reset.', ''],
  or: ['OR gate', 'six transistors in CMOS (NOR + NOT)', 'Output is 1 if either input is 1: set, or keep. Putting BS at the last gate is what makes set win over reset.', ''],
  dff: ['D flip-flop', 'about 20-24 transistors', 'On each rising edge of its clock it copies D to Q, and holds Q steady in between. Built from two latches, each a pair of cross-coupled gates.', 'Clocked storage is what makes a synchronous chip predictable: everything changes on the edge, and settles before the next.'],
  q: ['ODR13', 'the stored bit', 'Drives the output control of pin PC13 (see GPIO).', ''],
  clk: ['APB2 clock', 'from the clock tree', 'All of GPIOC\'s flip-flops change on its edges.', 'No clock (RCC enable bit off): no edge, and writes have no effect.'],
};

export const GATESINFO = {
  levelInfo(level) {
    if (level !== 'gates') return null;
    return {
      title: 'Gates: one bit of BSRR', subtitle: 'next ODR13 = BS13 OR (ODR13 AND NOT BR13), stored on the clock edge', badge: 'Illustrative',
      what: 'The logic behind "GPIOC->BSRR = 1 << 29": three gates compute the next value of ODR bit 13 from the set bit, the reset bit and its own present value, and a D flip-flop stores it on the next clock edge.',
      why: 'Everything in the STM32, the core included, is gates and flip-flops like these: combinational logic that settles between edges, and flip-flops that change only on them. Each register bit you have met is one flip-flop.',
      deeper: ['Press "Write case" to try the four combinations, then "Clock edge" to store the result.', 'The behaviour (set has priority) is Standard; the gate arrangement drawn is one correct way to build it, Illustrative.', 'Count: 3 gates + 1 flip-flop ≈ 40 transistors for one bit of BSRR and ODR. A 16-pin port needs about 650; the whole chip, millions (not published).'],
      facts: [['NOT', '2 transistors'], ['NAND / NOR', '4 transistors'], ['AND / OR', '6 transistors'], ['D flip-flop', '≈ 20-24 transistors']],
      actions: [['case', '⇄ Write case'], ['edge', '⏵ Clock edge']],
      space: 'A heavy ion striking a flip-flop can flip Q directly (an upset), or create a brief pulse in the gates before it that the flip-flop then captures (a "single-event transient"). Radiation-hardened chips use triple flip-flops with a majority vote for every critical bit.',
      noScale: true,
    };
  },
  PARTS: { gt: (s, id) => { const T = GT[id]; return { title: T[0], subtitle: T[1], badge: 'Standard', what: T[2], why: T[3] || 'One of the four elements of this circuit.' }; } },
};
