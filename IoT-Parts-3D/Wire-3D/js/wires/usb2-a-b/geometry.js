// Shapes of the USB 2.0 A-to-B cable, in millimetres, shared by its levels.
// Plug outlines follow the USB 2.0 specification's drawings (§6.5) in their main sizes: Type A shell
// about 12.0 × 4.5 mm, Type B shell about 8.0 × 7.3 mm with two bevelled corners (Standard, values
// rounded); contact positions and lengths, overmould shape and cable diameter are Typical.
import * as THREE from 'three';

export const USBG = {
  a: { w: 12.0, h: 4.5, l: 12.0 },
  b: { w: 8.0, h: 7.3, l: 9.0 },
  cable: { d: 4.0 },
  mould: { w: 16, h: 8.5, l: 24 },
};
export const WIRE_COL = { vbus: 0xd23b33, dm: 0xf1f1ee, dp: 0x1f9d55, gnd: 0x1b1c1f };
export const M = {
  shell: () => new THREE.MeshStandardMaterial({ color: 0xc9cdd3, metalness: 1, roughness: 0.28 }),
  gold: () => new THREE.MeshStandardMaterial({ color: 0xe5c060, metalness: 1, roughness: 0.22 }),
  white: () => new THREE.MeshStandardMaterial({ color: 0xf2f2ee, roughness: 0.55 }),
  black: () => new THREE.MeshStandardMaterial({ color: 0x1c1d21, roughness: 0.6 }),
  pvc: () => new THREE.MeshStandardMaterial({ color: 0x2b2d33, roughness: 0.55 }),
};

// Type A plug. Mating end towards -x, back of the overmould at x = +mould.l. Returns named sub-parts.
export function plugA() {
  const g = new THREE.Group(), A = USBG.a;
  const shell = new THREE.Mesh(new THREE.BoxGeometry(A.l, A.h, A.w), M.shell());
  shell.position.x = -A.l / 2;
  shell.material.transparent = true;
  const shellG = new THREE.Group(); shellG.add(shell);
  // two latch windows on top
  for (const z of [-3.2, 3.2]) { const w = new THREE.Mesh(new THREE.BoxGeometry(2, 0.05, 1.4), new THREE.MeshBasicMaterial({ color: 0x0b0d12 })); w.position.set(-A.l + 3, A.h / 2 + 0.01, z); shellG.add(w); }
  const tongue = new THREE.Mesh(new THREE.BoxGeometry(A.l - 0.6, 1.9, A.w - 1.2), M.white());
  tongue.position.set(-A.l / 2, -A.h / 2 + 1.2, 0);
  // four flat contacts on top of the tongue: pins 1 (VBUS) and 4 (GND) outermost and longer
  const contacts = new THREE.Group();
  const zs = { 1: 3.5, 2: 1.0, 3: -1.0, 4: -3.5 };
  for (const n of [1, 2, 3, 4]) {
    const long = n === 1 || n === 4;
    const len = long ? A.l - 1.3 : A.l - 2.3;     // power pins reach further forward (Standard: make first, break last)
    const c = new THREE.Mesh(new THREE.BoxGeometry(len, 0.15, 1.0), M.gold());
    c.position.set(-A.l + 0.65 + len / 2 + (long ? 0 : 1.0), tongue.position.y + 0.95 + 0.08, zs[n]);
    c.userData.pin = n; contacts.add(c);
  }
  const mould = new THREE.Mesh(new THREE.BoxGeometry(USBG.mould.l, USBG.mould.h, USBG.mould.w), M.black());
  mould.position.x = USBG.mould.l / 2;
  // strain relief: a tapered sleeve where the cable leaves
  const relief = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 3.4, 8, 24), M.black());
  relief.rotation.z = -Math.PI / 2; relief.position.x = USBG.mould.l + 4;
  g.add(shellG, tongue, contacts, mould, relief);
  return { group: g, shell: shellG, tongue, contacts, mould, relief, back: USBG.mould.l + 8 };
}

// Type B plug. Same orientation as plugA.
export function plugB() {
  const g = new THREE.Group(), B = USBG.b;
  const sh = new THREE.Shape();
  const w = B.w / 2, h = B.h / 2, bev = 1.4;
  sh.moveTo(-w, -h); sh.lineTo(w, -h); sh.lineTo(w, h - bev); sh.lineTo(w - bev, h); sh.lineTo(-w + bev, h); sh.lineTo(-w, h - bev); sh.lineTo(-w, -h);
  const hole = new THREE.Path(); const iw = w - 0.4, ih = h - 0.4;
  hole.moveTo(-iw, -ih); hole.lineTo(iw, -ih); hole.lineTo(iw, ih - bev); hole.lineTo(iw - bev, ih); hole.lineTo(-iw + bev, ih); hole.lineTo(-iw, ih - bev); hole.lineTo(-iw, -ih);
  sh.holes.push(hole);
  const geo = new THREE.ExtrudeGeometry(sh, { depth: B.l, bevelEnabled: false }); geo.rotateY(Math.PI / 2); geo.translate(-B.l, 0, 0);
  const shell = new THREE.Mesh(geo, M.shell());
  const shellG = new THREE.Group(); shellG.add(shell);
  // the plastic insert with a slot that receives the receptacle's tongue; contacts on the slot's walls
  const insert = new THREE.Group();
  for (const y of [-1, 1]) { const b = new THREE.Mesh(new THREE.BoxGeometry(B.l - 0.5, 1.9, B.w - 1.2), M.white()); b.position.set(-B.l / 2, y * 2.3, 0); insert.add(b); }
  const contacts = new THREE.Group();
  // pins 1 and 2 on top, 3 and 4 below (Typical layout of the B plug: VBUS and D− up, D+ and GND down)
  for (const [n, y, z] of [[1, 1.3, 1.25], [2, 1.3, -1.25], [3, -1.3, -1.25], [4, -1.3, 1.25]]) {
    const long = n === 1 || n === 4;
    const len = long ? B.l - 1.0 : B.l - 2.0;
    const c = new THREE.Mesh(new THREE.BoxGeometry(len, 0.15, 0.9), M.gold());
    c.position.set(-B.l + 0.5 + len / 2 + (long ? 0 : 1.0), y, z); c.userData.pin = n; contacts.add(c);
  }
  const mould = new THREE.Mesh(new THREE.BoxGeometry(USBG.mould.l * 0.9, 12, 13), M.black());
  mould.position.x = USBG.mould.l * 0.45;
  const relief = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 3.4, 8, 24), M.black());
  relief.rotation.z = -Math.PI / 2; relief.position.x = USBG.mould.l * 0.9 + 4;
  g.add(shellG, insert, contacts, mould, relief);
  return { group: g, shell: shellG, tongue: insert, contacts, mould, relief, back: USBG.mould.l * 0.9 + 8 };
}
