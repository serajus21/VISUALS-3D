// Level 1: the ATmega328P package, opened. Epoxy mould (two halves that part), copper lead frame,
// the die on its paddle, gold bond wires, and every leg coloured by port or by function.
// DIP-28 is shown in the datasheet's top view: notch on the left, leg 1 at the near left corner.
// The TQFP-32 switch shows the surface-mount version (same die).
import * as THREE from 'three';
import { makePart, MAT, boxWithFaces, instanced } from './common.js';
import { chipTop, mmTexture } from '../util/textures.js';
import { DIE328 } from '../data/uno.js';
import { SIG, DIP28, TQFP32, pinColor, CLS_NAME, CLS_COL, PORT_COL } from '../data/pins.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);

// Leg positions in the package's own coordinates (x right, z towards you), and the direction "outwards".
function legsOf(pkg) {
  if (pkg === 'tqfp') {
    return TQFP32.map((sig, i) => {
      const side = Math.floor(i / 8), k = i % 8, o = -2.8 + k * 0.8;
      const P = [[-4.0, o, -1, 0], [o, 4.0, 0, 1], [4.0, -o, 1, 0], [-o, -4.0, 0, -1]][side];
      return { n: i + 1, sig, x: P[0], z: P[1], ox: P[2], oz: P[3] };
    });
  }
  return DIP28.map((sig, i) => {
    const k = i + 1;
    return k <= 14 ? { n: k, sig, x: -16.51 + (k - 1) * 2.54, z: 3.81, ox: 0, oz: 1 } : { n: k, sig, x: 16.51 - (k - 15) * 2.54, z: -3.81, ox: 0, oz: -1 };
  });
}

const CARD_OFF = 0; // the DIP card is shifted towards you: the legend sits below the near row
// The printed pinout around the chip, drawn on a card that lies under it.
function pinoutTexture(pkg, mode, W, H) {
  const legs = legsOf(pkg);
  const big = pkg !== 'tqfp';
  return mmTexture(W, H, big ? 22 : 60, (ctx) => {
    ctx.fillStyle = '#0f1a2e'; ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = '#26324a'; ctx.lineWidth = big ? 0.15 : 0.05; ctx.strokeRect(0.3, 0.3, W - 0.6, H - 0.6);
    const fs = big ? 1.25 : 0.42;
    for (const l of legs) {
      const s = SIG[l.sig];
      const cx = W / 2 + l.x + l.ox * (big ? 3.2 : 1.2), cy = H / 2 - (big ? CARD_OFF : 0) + l.z + l.oz * (big ? 3.2 : 1.2);
      ctx.save(); ctx.translate(cx, cy);
      const ang = l.oz > 0 ? Math.PI / 2 : l.oz < 0 ? -Math.PI / 2 : l.ox < 0 ? Math.PI : 0;
      ctx.rotate(ang);
      const flip = Math.abs(ang) > Math.PI * 0.75;
      if (flip) ctx.rotate(Math.PI);
      ctx.textBaseline = 'middle'; ctx.textAlign = flip ? 'right' : 'left';
      const dir = flip ? -1 : 1;
      ctx.fillStyle = pinColor(l.sig, mode);
      ctx.beginPath(); ctx.arc(0, 0, fs * 0.42, 0, 7); ctx.fill();
      ctx.font = `bold ${fs}px DejaVu Sans Mono, monospace`;
      ctx.fillText(`${l.n} ${l.sig}`, dir * fs * 0.8, 0);
      ctx.font = `${fs * 0.86}px DejaVu Sans, sans-serif`; ctx.fillStyle = 'rgba(226,232,240,.75)';
      const alt = s.port ? `${s.ard}${s.alts[0] && !s.alts[0].startsWith('PCINT') ? ' · ' + s.alts[0].split(' (')[0] : ''}` : s.alts[0];
      ctx.fillText(alt, dir * fs * 6.2, 0);
      ctx.restore();
    }
    // legend
    ctx.font = `${big ? fs * 0.9 : fs}px DejaVu Sans, sans-serif`; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    const items = mode === 'fn' ? Object.keys(CLS_NAME).map((k) => [CLS_COL[k], CLS_NAME[k]]) : [[PORT_COL.B, 'Port B'], [PORT_COL.C, 'Port C'], [PORT_COL.D, 'Port D'], [PORT_COL.power, 'Supply'], [PORT_COL.gnd, 'Ground'], [PORT_COL.other, 'Other']];
    items.forEach(([c, t], i) => { const x = big ? 1.0 : 1.2 + (i % 3) * (W / 3.1), y = big ? H / 2 + 5 + i * fs * 1.5 : H - 2.6 + Math.floor(i / 3) * fs * 1.45; ctx.fillStyle = c; ctx.fillRect(x, y - fs * 0.35, fs * 0.7, fs * 0.7); ctx.fillStyle = '#cbd5e1'; ctx.fillText(t, x + fs, y); });
  });
}

export function buildPackage(s, state) {
  const group = new THREE.Group();
  const parts = [];
  const add = (obj, opts) => { group.add(obj); parts.push(makePart(obj, opts)); return obj; };
  const S = state.pkgUI || (state.pkgUI = { mode: 'port' });
  const tqfp = state.pkg === 'tqfp';
  const legs = legsOf(state.pkg);
  const body = tqfp ? { x: 7, y: 1.0, z: 7 } : { x: 35, y: 3.3, z: 7.3 };
  const half = body.y / 2;
  const tin = new THREE.MeshStandardMaterial({ color: 0xd5d8dd, metalness: 0.95, roughness: 0.25 });
  const copper = new THREE.MeshStandardMaterial({ color: 0xc27c3e, metalness: 0.8, roughness: 0.3 });
  const mouldMat = () => new THREE.MeshStandardMaterial({ color: 0x1b1c20, roughness: 0.75 });

  // ---------- Mould: two halves that part when exploded ----------
  const topTex = tqfp ? chipTop(body.x, body.z, ['ATMEL', 'MEGA328P', '20AU 1049'], { fs: 0.75, center: true, dotX: 0.8, dotY: 0.8 })
    : chipTop(body.x, body.z, ['ATMEGA328P-PU', '1049   ATMEL'], { fs: 1.6, center: true, notch: 'left' });
  const mTop = boxWithFaces(body.x, half, body.z, mouldMat(), new THREE.MeshStandardMaterial({ map: topTex, roughness: 0.75 }), mouldMat());
  mTop.position.y = half * 1.5; mTop.userData.isShell = true; mTop.renderOrder = 3;
  add(mTop, { id: 'mouldTop', info: 'mould', extra: 'top', name: 'Epoxy mould (upper half)', explode: tqfp ? V(-5, 5, -9) : V(-10, 9, -17), labelAnchor: V(-body.x / 2, half / 2, -body.z / 2) });
  const mBot = boxWithFaces(body.x, half, body.z, mouldMat(), mouldMat(), mouldMat());
  mBot.position.y = half * 0.5; mBot.userData.isShell = true; mBot.renderOrder = 3;
  add(mBot, { id: 'mouldBot', info: 'mould', extra: 'bot', name: 'Epoxy mould (lower half)', explode: tqfp ? V(5, 3, -9) : V(10, 4, -17), labelAnchor: V(body.x / 2, -half / 2, body.z / 2) });

  // ---------- Lead frame: paddle + inner fingers (the legs are separate parts, below) ----------
  const lf = new THREE.Group();
  const pad = tqfp ? 4.0 : 4.6;
  const paddle = new THREE.Mesh(new THREE.BoxGeometry(pad, 0.15, pad), copper); paddle.position.y = half - 0.1; lf.add(paddle);
  const tips = [];
  for (const l of legs) {
    const inner = tqfp ? V(l.x - l.ox * 0.6, half, l.z - l.oz * 0.6) : V(l.x, half, l.z - l.oz * 0.5);
    const tip = tqfp ? V(l.x * 0.62, half, l.z * 0.62) : V(l.x * 0.17, half, l.oz * (pad / 2 + 0.45));
    tips.push(tip);
    const len = inner.distanceTo(tip);
    const f = new THREE.Mesh(new THREE.BoxGeometry(tqfp ? 0.22 : 0.38, 0.13, len), copper);
    f.position.copy(inner).add(tip).multiplyScalar(0.5); f.lookAt(tip);
    lf.add(f);
  }
  add(lf, { id: 'leadframe', info: 'leadframe', name: 'Copper lead frame', labelAnchor: V(legs[3].x, half, legs[3].z - legs[3].oz * 1.2) });

  // ---------- The die on the paddle ----------
  const dieTex = mmTexture(DIE328.x, DIE328.z, 200, (ctx, W, H) => {
    ctx.fillStyle = '#5b6474'; ctx.fillRect(0, 0, W, H);
    const blk = [['#4f7cac', 0.15, 0.15, 1.5, 1.6], ['#3b9a8f', 1.75, 0.15, 0.7, 0.7], ['#8b6bb8', 2.5, 0.15, 0.35, 0.7], ['#b7793a', 1.75, 0.95, 1.1, 0.8], ['#6b7f99', 0.15, 1.85, 1.9, 0.95], ['#5c8f5a', 2.1, 1.85, 0.75, 0.95]];
    for (const [c, x, z, w, h] of blk) { ctx.fillStyle = c; ctx.globalAlpha = 0.85; ctx.fillRect(x, z, w, h); }
    ctx.globalAlpha = 1; ctx.fillStyle = '#d6dbe4';
    for (let i = 0; i < 9; i++) { const o = 0.25 + i * 0.31; ctx.fillRect(o, 0.02, 0.09, 0.09); ctx.fillRect(o, H - 0.11, 0.09, 0.09); ctx.fillRect(0.02, o, 0.09, 0.09); ctx.fillRect(W - 0.11, o, 0.09, 0.09); }
  });
  const die = boxWithFaces(DIE328.x, 0.28, DIE328.z, MAT.silicon(), new THREE.MeshStandardMaterial({ map: dieTex, roughness: 0.3, metalness: 0.3 }), MAT.silicon());
  die.position.y = half + 0.12;
  add(die, { id: 'die', info: 'pkgDie', name: 'Silicon die (2.99 × 2.95 mm)', drill: 'die', labelAnchor: V(DIE328.x / 2, 0.14, -DIE328.z / 2) });

  // ---------- Bond wires: die pad to finger tip (positions Illustrative) ----------
  const wires = new THREE.Group();
  const gold = MAT.gold();
  legs.forEach((l, i) => {
    const t = tips[i];
    let p;
    if (tqfp) p = V(Math.max(-1.35, Math.min(1.35, l.x * 0.34)), half + 0.27, Math.max(-1.33, Math.min(1.33, l.z * 0.34)));
    else p = V(Math.max(-1.35, Math.min(1.35, t.x * 0.95)), half + 0.27, l.oz * (DIE328.z / 2 - 0.12));
    const m = p.clone().lerp(t, 0.4); m.y += tqfp ? 0.35 : 0.6;
    wires.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(p, m, t.clone().setY(half + 0.07)), 12, tqfp ? 0.012 : 0.025, 5), gold));
  });
  add(wires, { id: 'wires', info: 'wires', name: 'Gold bond wires', labelAnchor: V(0, half + 0.6, tqfp ? 1.6 : 2.0) });

  // ---------- Legs, one part each, coloured by port or by function ----------
  for (const l of legs) {
    const g = new THREE.Group();
    const col = new THREE.Color(pinColor(l.sig, S.mode));
    const m = new THREE.MeshStandardMaterial({ color: col.clone().lerp(new THREE.Color(0xd5d8dd), 0.35), metalness: 0.6, roughness: 0.35, emissive: col.clone().multiplyScalar(0.18) });
    if (tqfp) {
      const a = new THREE.Mesh(new THREE.BoxGeometry(l.ox ? 0.6 : 0.3, 0.15, l.oz ? 0.6 : 0.3), m);
      a.position.set(l.x - l.ox * 0.2, half, l.z - l.oz * 0.2);
      const b = new THREE.Mesh(new THREE.BoxGeometry(l.ox ? 0.15 : 0.3, half + 0.05, l.oz ? 0.15 : 0.3), m);
      b.position.set(l.x + l.ox * 0.08, half / 2, l.z + l.oz * 0.08);
      const c = new THREE.Mesh(new THREE.BoxGeometry(l.ox ? 0.6 : 0.3, 0.15, l.oz ? 0.6 : 0.3), m);
      c.position.set(l.x + l.ox * 0.38, 0.04, l.z + l.oz * 0.38);
      g.add(a, b, c);
    } else {
      const sh = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.25, 0.9), m); sh.position.set(l.x, half, l.z - l.oz * 0.05);
      const bend = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.0, 0.25), m); bend.position.set(l.x, half - 0.5, l.z + l.oz * 0.35);
      const pin = new THREE.Mesh(new THREE.BoxGeometry(0.46, 3.4, 0.25), m); pin.position.set(l.x, half - 2.6, l.z + l.oz * 0.35);
      g.add(sh, bend, pin);
    }
    const sg = SIG[l.sig];
    add(g, { id: `leg${l.n}`, info: 'pin', extra: { n: l.n, sig: l.sig }, name: `Leg ${l.n} · ${l.sig}${sg.port ? ` · ${sg.ard}` : ''}`, label: false });
  }

  // ---------- The printed pinout under the chip ----------
  const cardW = tqfp ? 26 : 78, cardH = tqfp ? 28 : 58;
  const card = new THREE.Mesh(new THREE.PlaneGeometry(cardW, cardH), new THREE.MeshStandardMaterial({ map: pinoutTexture(state.pkg, S.mode, cardW, cardH), roughness: 0.9 }));
  card.rotation.x = -Math.PI / 2; card.position.set(0, tqfp ? -0.05 : -3.0, tqfp ? 0 : CARD_OFF);
  const cg = new THREE.Group(); cg.add(card);
  add(cg, { id: 'card', info: 'card', name: 'Pinout', label: false });

  const act = (id, ui) => {
    if (id === 'colour') {
      S.mode = S.mode === 'port' ? 'fn' : 'port';
      ui.reload();
      ui.toast(S.mode === 'fn' ? 'Coloured by job: PWM, analogue, serial, clock, reset, supply.' : 'Coloured by port: B orange, C violet, D blue.');
    } else if (id === 'open') {
      ui.setExplode(1);
      ui.caption(1, -1, 'Opened: the two halves of the epoxy have been lifted away (they sit behind the chip now). The die (a 2.99 × 2.95 mm slab of silicon) is glued to the copper paddle; gold wires about 25 µm thick join its pads to the copper fingers of the lead frame, and each finger continues outward as one leg. Every signal of the chip passes along one of these wires.', 'Standard');
    } else if (id === 'pb5') {
      const leg = legs.find((l) => l.sig === 'PB5');
      ui.selectPart?.(`leg${leg.n}`);
      ui.caption(1, -1, `One leg, many names: leg ${leg.n} is bit 5 of port B (PB5). The core library calls it Arduino pin 13, and the SPI peripheral uses it as SCK, its clock. Which job it does is decided by registers: DDRB and PORTB for plain I/O, SPCR when SPI is switched on.`, 'Standard');
    }
  };

  return { key: 'package', group, parts, frameScale: tqfp ? 0.9 : 0.8, viewDir: V(0.0, 1.0, 0.7), initialExplode: 0.7, act };
}

export const PKGINFO = {
  levelInfo(level, s) {
    if (level !== 'package') return null;
    const tq = s.pkg === 'tqfp';
    return {
      title: tq ? 'ATmega328P-AU · TQFP-32' : 'ATmega328P-PU · DIP-28',
      subtitle: tq ? '7 × 7 mm, 32 gull-wing legs at 0.8 mm' : '35 × 7.3 mm body, 28 legs at 2.54 mm (0.1 inch)', badge: 'Standard',
      what: 'The black package you hold, opened. Inside the epoxy: a copper lead frame, a silicon die about 3 mm square glued to its central paddle, and one gold wire from each pad on the die to one copper finger. Each finger becomes a leg outside.',
      why: 'The die is too small and too fragile to solder. The package gives it legs at a spacing a circuit board can use, protects it from moisture and light, and carries its heat away. The same die is sold in several packages: the through-hole DIP (easy on a breadboard) and the small surface-mount TQFP and QFN.',
      deeper: [
        'Explode lifts the two halves of the mould apart; X-ray (X) makes them transparent instead.',
        'The colours follow the switch below: by port (B, C, D) or by the job each pin usually does on the Uno. Hover over a leg for its name; click it for every function it can take.',
        tq ? 'The TQFP has four more legs than the DIP: a second VCC and GND pair, and ADC6 and ADC7, two analogue inputs with no port bit. The Uno SMD edition leaves them unconnected.' : 'Legs 7 and 20 are VCC and AVCC: AVCC feeds port C and the ADC separately, so that digital switching noise stays out of analogue measurements. Legs 8 and 22 are both GND.',
        'Leg positions and pin functions are Standard (datasheet). The lead-frame shape and the bond-wire routing inside are Illustrative.',
      ],
      facts: [['Legs', tq ? '32' : '28'], ['I/O lines', '23 (B: 8, C: 7, D: 8)'], ['Supply pins', tq ? 'VCC × 2, AVCC, GND × 3' : 'VCC, AVCC, GND × 2'], ['Die', `${DIE328.x} × ${DIE328.z} mm (Typical)`], ['Signature', '0x1E 0x95 0x0F']],
      hint: 'Double-click the die to go inside it.',
      actions: [['colour', '◐ Colour by port / by function'], ['open', '⇕ Open the package'], ['pb5', '◎ Find PB5 (Arduino pin 13)']],
      space: 'Plastic packages can release trapped gases in vacuum and crack when moisture inside them boils during soldering; space hardware therefore prefers hermetic ceramic packages, and tests every part (screening) before flight.',
    };
  },
  PARTS: {
    mould: (s, k) => ({
      title: `Epoxy mould (${k === 'top' ? 'upper' : 'lower'} half)`, subtitle: 'filled epoxy, black', badge: 'Standard',
      what: 'A hard plastic, mostly fine silica powder bound in epoxy resin, poured around the die and lead frame and hardened. The two halves here are one solid block in a real chip; they part only so that you can see inside.',
      why: 'It keeps out moisture, dust and light (light makes silicon conduct), holds the fragile bond wires still, and gives the legs something firm to be anchored in.',
    }),
    leadframe: () => ({
      title: 'Lead frame', subtitle: 'stamped or etched copper alloy, tin-plated outside', badge: 'Illustrative',
      what: 'One thin sheet of copper, cut into a central paddle and a finger for every leg. Before moulding the fingers are joined at their outer ends; after moulding that frame is cut away and the fingers bent down into legs.',
      why: 'A cheap way to make all the legs at once and hold them in exactly the right place. The paddle conducts heat away from the die.',
    }),
    pkgDie: () => ({
      title: 'The die', subtitle: `${DIE328.x} × ${DIE328.z} mm ≈ ${DIE328.mm2} mm² (Typical, from a die photo)`, badge: 'Typical',
      what: 'The microcontroller itself: one slab of silicon carrying the processor, the flash, SRAM and EEPROM, the peripherals and the analogue circuits. Its circuits face up here, with bond pads around its edge.',
      why: 'Everything else in the package exists to connect this slab to the outside world and protect it. Double-click to go inside.',
    }),
    wires: () => ({
      title: 'Bond wires', subtitle: 'gold, about 25 µm across (Typical)', badge: 'Typical',
      what: 'Wires thinner than a hair, welded by ultrasound at one end to an aluminium pad on the die and at the other to a copper finger.',
      why: 'They are the only electrical path between the die and the legs. Each has a little inductance and resistance, which is one reason the chip needs decoupling capacitors close to its supply legs.',
    }),
    pin: (s, e) => {
      const g = SIG[e.sig];
      return {
        title: `Leg ${e.n}: ${e.sig}`, subtitle: g.port ? `port ${g.port}, bit ${g.bit} · Arduino ${g.ard}` : g.alts[0], badge: 'Standard',
        what: g.port ? `Bit ${g.bit} of port ${g.port}. As plain I/O it is controlled by three registers: DDR${g.port} bit ${g.bit} chooses input or output, PORT${g.port} bit ${g.bit} sets the output level (or switches on the pull-up resistor when it is an input), and PIN${g.port} bit ${g.bit} reads the voltage on the leg.` : `A dedicated ${CLS_NAME[g.cls].toLowerCase()} leg: ${g.alts.join(', ')}.`,
        why: g.port ? 'Pins are shared: a peripheral that is switched on (a timer\'s PWM output, the USART, SPI, the ADC) takes the leg over from the port register. That is how 23 legs can serve dozens of functions.' : 'Supply and reference legs have no register: they are wired straight to the circuits that need them.',
        html: `<h3>Every name of this leg</h3><table>${[g.port ? [`P${g.port}${g.bit}`, 'port bit'] : null, ...g.alts.map((a) => [a.split(' (')[0], (a.match(/\((.*)\)/) || [])[1] || '']), ['Arduino', g.ard]].filter(Boolean).map(([a, b]) => `<tr><td>${a}</td><td>${b}</td></tr>`).join('')}</table>`,
      };
    },
    card: () => ({ title: 'Pinout', subtitle: 'the datasheet\'s "Pin Configurations" page, laid under the chip', badge: 'Standard', what: 'Each leg\'s number, port name and main other job.', why: 'So that you can read the chip as the datasheet draws it, with the 3D legs in place.' }),
  },
};
