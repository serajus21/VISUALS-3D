// Level 5: one 90 nm planar n-channel transistor (MOSFET), drawn to scale in nanometres.
// The gate sits on top of a FLAT channel; the current flows in a thin skin just under the gate oxide.
// Optional: your i5's Intel 10 nm FinFETs beside it, at the same scale.
// Units: nanometres. x = source -> drain, z = across the channel (its width), y = up; y = 0 is the silicon surface.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { makePart } from './common.js';

// Typical of the 90 nm generation: Intel's published 90 nm figures (2002): gate length 50 nm,
// gate oxide 1.2 nm, seven copper layers, 1.0 µm² SRAM cell. Contacted gate pitch ≈ 240–260 nm (WikiChip).
// Samsung's own S5L8900 figures are not published; the rest of the dimensions are Illustrative.
const LG = 50, TOX = 1.2, W = 300, GH = 100, SP = 30, XJ = 60, PITCH = 260;
const LEN = 720, ZW = 520;
// Your i5 (CPU-3D): Intel 10 nm: fin pitch 34, fin width ≈ 7, fin height ≈ 46, gate pitch 54, Lg 18 (Typical).
const F = { pitch: 34, w: 7, h: 46, gp: 54, lg: 18 };

export const MOSINFO = {
  levelInfo(level, s, st) {
    if (level !== 'mos') return null;
    return {
      title: 'A 90 nm planar transistor', subtitle: 'n-channel MOSFET · gate 50 nm long · oxide 1.2 nm · drawn to scale', badge: 'Typical', unitMM: 1e-6,
      what: 'One of the tens of millions of switches in the S5L8900. Two islands of n-type silicon (source and drain, pink) sit in p-type silicon. Between them, on top of the flat surface, lies a gate of polysilicon (grey) on an insulating layer of silicon dioxide only 1.2 nm thick (yellow): about five atoms.',
      why: 'A positive voltage on the gate pulls electrons to the surface under it, making a thin conducting "inversion layer" that joins source to drain: the switch is ON. With 0 V on the gate there is no channel: OFF. Every logic gate and every SRAM cell on the die is made of such switches.',
      deeper: [
        'Press "Gate on / off" and watch the inversion layer form (cyan) and electrons cross. Use Section (S) and zoom to see how thin the oxide is.',
        'The weakness of the planar design: the gate controls the channel only from above. As gates shrank below about 30 nm, the drain began to pull current through the silicon underneath even when the gate was off (leakage). The FinFET (2011 onward) stands the channel up as a fin and wraps the gate round three sides.',
        'Press "Your i5\'s FinFETs beside it" to see Intel 10 nm fins at the same scale: about 5 times smaller in each direction.',
        'At 90 nm, the gate oxide had already reached about 1.2 nm, and electrons tunnelled straight through it. That is why later processes (45 nm, 2007) replaced silicon dioxide with "high-k" hafnium oxide and polysilicon with metal gates.',
      ],
      facts: [['Gate length', `${LG} nm (Typical: Intel 90 nm)`], ['Gate oxide', `${TOX} nm SiO₂ (Typical)`], ['Channel width drawn', `${W} nm (Illustrative)`], ['Gate pitch', `≈ ${PITCH} nm (Typical)`], ['Your i5 gate pitch', `${F.gp} nm`], ['Gate', 'polysilicon with silicide cap']],
      hint: 'Drag Explode to lift the gate, the contacts and the metal off the silicon.',
      actions: [['gate', '⏻ Gate on / off'], ['fin', '◫ Your i5\'s FinFETs beside it']],
      space: 'In orbit, total ionising dose builds up trapped positive charge in oxides. Thick oxides (older processes) suffer most; the 1.2 nm oxide here traps little, but the thick isolation oxide (blue) beside the channel traps charge and can open leakage paths around the transistor. Radiation-hardened designs use enclosed (ring-shaped) gates to remove those edges.',
    };
  },
  PARTS: {
    m: (s, k) => ({
      sub: { title: 'p-type silicon', badge: 'Typical', what: 'The crystal, doped with a little boron so that it has spare "holes".', why: 'Its type is opposite to the source and drain, so no current flows between them until the gate makes a channel.' },
      sti: { title: 'Shallow trench isolation', badge: 'Typical', what: 'Trenches filled with silicon dioxide around each transistor.', why: 'They stop neighbouring transistors from conducting into each other.' },
      sd: { title: 'Source and drain (n+)', badge: 'Typical', what: 'Regions heavily doped with arsenic or phosphorus: plenty of free electrons.', why: 'The two ends of the switch. Electrons enter at the source and leave at the drain.' },
      ox: { title: 'Gate oxide · 1.2 nm', badge: 'Typical', what: 'Silicon dioxide, about five atomic layers thick (Intel 90 nm).', why: 'It must insulate, yet be thin enough for the gate\'s field to reach the silicon strongly. At this thickness electrons already tunnel through it.' },
      gate: { title: 'Polysilicon gate', badge: 'Typical', what: `The control electrode, ${LG} nm long, with a silicide cap for low resistance and nitride spacers on its sides.`, why: 'Its voltage creates or removes the channel. Its length (the distance the electrons must cross) sets how fast the switch is.' },
      sil: { title: 'Silicide', badge: 'Typical', what: 'A thin layer of nickel or cobalt silicide on the source, drain and gate.', why: 'Lowers the resistance where the metal contacts land.' },
      con: { title: 'Tungsten contacts', badge: 'Illustrative', what: 'Plugs of tungsten that join the source and drain to the first copper layer.', why: 'The bridge between the silicon and the wiring.' },
      m1: { title: 'First copper layer', badge: 'Typical', what: 'The lowest of about seven copper wiring layers (Intel 90 nm had seven).', why: 'Wires join millions of transistors into gates, gates into the CPU.' },
      fin: { title: 'Your i5\'s FinFETs (Intel 10 nm)', badge: 'Typical', what: `Three fins ${F.w} nm wide and about ${F.h} nm tall, ${F.pitch} nm apart, crossed by two gates ${F.gp} nm apart (CPU-3D), drawn at the same scale.`, why: 'The gate wraps three sides of each fin, so it controls the channel far better: less leakage at much smaller size.' },
    }[k]),
  },
};

const mat = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.5, metalness: 0.1, ...o });

export function buildMos(s, state) {
  const group = new THREE.Group();
  const parts = [];
  const add = (obj, opts) => { group.add(obj); parts.push(makePart(obj, opts)); return obj; };
  const S = state.mos || (state.mos = { on: true, fin: false });

  const sub = new THREE.Mesh(new THREE.BoxGeometry(LEN, 160, ZW), mat(0x8a93a3, { metalness: 0.3 }));
  sub.position.y = -80.5;
  sub.userData.shell = true;
  add(sub, { id: 'sub', info: 'm', extra: 'sub', name: 'p-type silicon', labelAnchor: new THREE.Vector3(-LEN / 2, -40, ZW / 2), explode: new THREE.Vector3(0, -60, 0) });

  const stiG = new THREE.Group();
  for (const z of [-(W / 2 + (ZW - W) / 4), W / 2 + (ZW - W) / 4]) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(LEN, 120, (ZW - W) / 2), mat(0x9fd3e6, { transparent: true, opacity: 0.7, roughness: 0.2 }));
    m.position.set(0, -60 + 0.5, z); stiG.add(m);
  }
  stiG.userData.shell = true;
  add(stiG, { id: 'sti', info: 'm', extra: 'sti', name: 'Trench isolation', labelAnchor: new THREE.Vector3(LEN / 2, 0, ZW / 2 - 20) });

  const xs = LG / 2 + SP;   // where the deep source/drain begins
  const sdG = new THREE.Group();
  for (const sgn of [-1, 1]) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(LEN / 2 - LG / 2, XJ, W), mat(0xd97786, { roughness: 0.45 }));
    m.position.set(sgn * (LG / 2 + (LEN / 2 - LG / 2) / 2), -XJ / 2 + 1, 0); sdG.add(m);
  }
  sdG.userData.shell = true;
  add(sdG, { id: 'sd', info: 'm', extra: 'sd', name: 'Source (left) · drain (right)', labelAnchor: new THREE.Vector3(-LEN / 2 + 30, 2, W / 2) });

  // Silicide on the source/drain outside the spacers
  const silG = new THREE.Group();
  for (const sgn of [-1, 1]) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(LEN / 2 - xs, 14, W), mat(0x6b7280, { metalness: 0.7, roughness: 0.3 }));
    m.position.set(sgn * (xs + (LEN / 2 - xs) / 2), 8, 0); silG.add(m);
  }
  add(silG, { id: 'sil', info: 'm', extra: 'sil', name: 'Silicide', label: false, explode: new THREE.Vector3(0, 20, 0) });

  // Channel glow and the electrons
  const chan = new THREE.Mesh(new THREE.BoxGeometry(LG + 8, 4, W), new THREE.MeshStandardMaterial({ color: 0x22d3ee, emissive: 0x22d3ee, emissiveIntensity: 1, transparent: true, opacity: 0.85, depthWrite: false }));
  chan.position.y = -1.5;
  group.add(chan);

  const ox = new THREE.Mesh(new THREE.BoxGeometry(LG, TOX, W + 60), mat(0xf5d76e, { roughness: 0.3 }));
  ox.position.y = TOX / 2;
  add(ox, { id: 'ox', info: 'm', extra: 'ox', name: 'Gate oxide 1.2 nm', labelAnchor: new THREE.Vector3(0, TOX, -W / 2 - 30), explode: new THREE.Vector3(0, 25, 0) });

  const gate = new THREE.Group();
  const poly = new THREE.Mesh(new THREE.BoxGeometry(LG, GH, W + 60), mat(0x8b95a8, { metalness: 0.4, roughness: 0.35, emissive: 0xf59e0b, emissiveIntensity: 0 }));
  poly.position.y = GH / 2;
  const cap = new THREE.Mesh(new THREE.BoxGeometry(LG, 18, W + 60), mat(0x6b7280, { metalness: 0.7, roughness: 0.3 }));
  cap.position.y = GH + 9;
  const spGeo = new THREE.BoxGeometry(SP, GH, W + 60);
  const sp1 = new THREE.Mesh(spGeo, mat(0xe2e8f0, { roughness: 0.7 })); sp1.position.set(-LG / 2 - SP / 2, GH / 2, 0);
  const sp2 = sp1.clone(); sp2.position.x = LG / 2 + SP / 2;
  gate.add(poly, cap, sp1, sp2);
  gate.position.y = TOX;
  add(gate, { id: 'gate', info: 'm', extra: 'gate', name: 'Gate (polysilicon)', labelAnchor: new THREE.Vector3(0, GH + 18, -W / 2 - 30), explode: new THREE.Vector3(0, 90, 0) });

  const conMat = mat(0x9ca3af, { metalness: 0.85, roughness: 0.3 });
  const conG = new THREE.Group();
  for (const sgn of [-1, 1]) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(90, 280, 90), conMat);
    m.position.set(sgn * 200, 15 + 140, 0); conG.add(m);
  }
  add(conG, { id: 'con', info: 'm', extra: 'con', name: 'Tungsten contacts', labelAnchor: new THREE.Vector3(200, 280, 45), explode: new THREE.Vector3(0, 160, 0) });

  const cu = mat(0xd08a4a, { metalness: 0.9, roughness: 0.3, transparent: true, opacity: 0.6, depthWrite: false });
  const m1 = new THREE.Group();
  for (const sgn of [-1, 1]) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(110, 120, ZW), cu);
    m.position.set(sgn * 200, 295 + 60, 0); m1.add(m);
  }
  add(m1, { id: 'm1', info: 'm', extra: 'm1', name: 'Copper metal 1', labelAnchor: new THREE.Vector3(-200, 415, -ZW / 2), explode: new THREE.Vector3(0, 280, 0) });

  // Your i5's FinFETs at the same scale, in front
  if (S.fin) {
    const fg = new THREE.Group();
    const fm = mat(0xa8b3c4, { metalness: 0.35, roughness: 0.3 });
    const L = 220;
    const geos = [-1, 0, 1].map((k) => { const g = new THREE.BoxGeometry(L, F.h + 30, F.w); g.translate(0, (F.h - 30) / 2, k * F.pitch); return g; });
    fg.add(new THREE.Mesh(mergeGeometries(geos), fm));
    const base = new THREE.Mesh(new THREE.BoxGeometry(L + 20, 30, F.pitch * 2 + 60), mat(0x9fd3e6, { transparent: true, opacity: 0.6 }));
    base.position.y = -15; fg.add(base);
    for (const gx of [-F.gp / 2, F.gp / 2]) {
      const g = new THREE.Mesh(new THREE.BoxGeometry(F.lg, F.h + 34, F.pitch * 2 + 50), mat(0x4b5563, { metalness: 0.8, roughness: 0.25 }));
      g.position.set(gx, (F.h + 34) / 2, 0); fg.add(g);
    }
    fg.position.set(0, 0, ZW / 2 + 160);
    add(fg, { id: 'fin', info: 'm', extra: 'fin', name: 'Your i5\'s FinFETs (10 nm), same scale', labelAnchor: new THREE.Vector3(-L / 2, F.h + 34, 0) });
  }

  const N = 60;
  const elec = new THREE.InstancedMesh(new THREE.SphereGeometry(5, 8, 6), new THREE.MeshStandardMaterial({ color: 0x93c5fd, emissive: 0x3b82f6, emissiveIntensity: 1.8 }), N);
  const es = [];
  for (let i = 0; i < N; i++) es.push({ x: -LEN / 2 + Math.random() * LEN, z: (Math.random() - 0.5) * (W - 20), y: -3 - Math.random() * 6, sp: 120 + Math.random() * 60 });
  group.add(elec);
  const o = new THREE.Object3D();
  let vref = null;
  const paint = () => {
    chan.visible = S.on;
    poly.material.emissiveIntensity = S.on ? 0.25 : 0;
  };
  paint();
  const update = (dt, viewer) => {
    vref = viewer;
    elec.visible = S.on;
    if (!S.on) return false;
    es.forEach((e, i) => {
      e.x += e.sp * dt; if (e.x > LEN / 2 - 40) e.x = -LEN / 2 + 40;
      const inS = Math.abs(e.x) > LG / 2 + 5;
      o.position.set(e.x, inS ? -10 - Math.abs(e.z % 30) : e.y, e.z); o.updateMatrix(); elec.setMatrixAt(i, o.matrix);
    });
    elec.instanceMatrix.needsUpdate = true;
    viewer.invalidate();
    return true;
  };
  const act = (id, ui) => {
    if (id === 'gate') {
      S.on = !S.on; paint();
      ui.caption(1, -1, S.on ? 'Gate ON (about 1.2 V): its field draws electrons to the surface under the oxide, forming a channel a few nanometres thick (cyan). Electrons flow from source to drain: the switch conducts. Press X-ray (X) to see them inside the silicon.' : 'Gate OFF (0 V): no channel; the p-type silicon between source and drain blocks the current, apart from a small leakage.', 'Typical');
    }
    if (id === 'fin') {
      S.fin = !S.fin; ui.reload();
      if (S.fin) ui.caption(1, -1, `In front, at the same scale: your i5's Intel 10 nm FinFETs (three fins, two gates). Gate pitch ${F.gp} nm against about ${PITCH} nm here: almost 5 times closer, so about 23 times more transistors in the same area, and each gate wraps its fins on three sides.`, 'Typical');
      else ui.caption(0);
    }
    vref?.invalidate();
  };
  return { key: 'mos', group, parts, frameScale: 0.9, viewDir: new THREE.Vector3(0.6, 0.55, 0.9), initialExplode: 0, update, act, stop: () => {} };
}
