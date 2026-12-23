// Level 1 for the USB cable: both plugs taken apart, and the cable between them cut short.
// Units: millimetres. Plug sizes per USB 2.0 §6.5 (rounded, Standard); inner build of the overmould
// (solder cups, inner moulding) Typical of cheap moulded cables.
// "Plug in" animation: the Type-A plug slides into a receptacle and the four contacts touch one by one,
// VBUS and GND first (Standard: their contacts are longer, so power is connected before data).
import * as THREE from 'three';
import { makePart } from '../../shared/common.js';
import { plugA, plugB, USBG, WIRE_COL, M } from './geometry.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);

export function buildUsbAssembly(state) {
  const group = new THREE.Group();
  const parts = [];
  const add = (obj, opts, parent = group) => { parent.add(obj); parts.push(makePart(obj, opts)); return obj; };
  const charge = state.v.usb.build === 'charge';

  // ---------- Type-A plug, left, mating end towards -x ----------
  const A = plugA();
  const aG = new THREE.Group(); aG.position.set(-40, 0, 0); group.add(aG);
  add(A.shell, { id: 'aShell', info: 'shellA', name: 'Steel shell (Type A)', explode: V(-6, 8, 0), labelAnchor: V(-6, USBG.a.h / 2, 0) }, aG);
  A.shell.userData.shell = true;
  add(A.tongue, { id: 'aTongue', info: 'tongue', name: 'Plastic tongue (contact carrier)', explode: V(-6, -4, 0), labelAnchor: V(-6, -1, -5) }, aG);
  add(A.contacts, { id: 'aContacts', info: 'contactsA', name: 'Four contacts: 1 and 4 longer', drill: 'contact', explode: V(-6, 2, 0), labelAnchor: V(-4, 0.3, 3.5) }, aG);
  add(A.mould, { id: 'aMould', info: 'mould', name: 'Overmould (moulded PVC)', explode: V(10, 0, 0) }, aG);
  A.mould.userData.shell = true;
  add(A.relief, { id: 'aRelief', info: 'relief', name: 'Strain relief', explode: V(14, 0, 0) }, aG);
  // the four wires soldered to the contacts' rear tails, inside the overmould
  const tails = new THREE.Group();
  const zs = [3.5, 1.0, -1.0, -3.5], cols = [WIRE_COL.vbus, WIRE_COL.dm, WIRE_COL.dp, WIRE_COL.gnd];
  zs.forEach((z, i) => {
    if (charge && (i === 1 || i === 2)) return;
    const c = new THREE.CatmullRomCurve3([V(0.5, 0.2, z), V(6, 0.2, z * 0.8), V(14, 0, z * 0.35), V(26, 0, z * 0.25)]);
    tails.add(new THREE.Mesh(new THREE.TubeGeometry(c, 30, 0.42, 10), new THREE.MeshStandardMaterial({ color: cols[i], roughness: 0.45 })));
    const cup = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.8, 1.1), new THREE.MeshStandardMaterial({ color: 0xd2d6dc, metalness: 1, roughness: 0.3 })); cup.position.set(0.6, 0.2, z); tails.add(cup);
  });
  add(tails, { id: 'aTails', info: 'tails', name: charge ? 'Only two wires: red and black' : 'Four wires soldered to the contact tails', explode: V(10, 6, 0), labelMinExplode: 0.3, labelAnchor: V(8, 0.4, 3) }, aG);

  // ---------- the cable, cut short ----------
  const cab = new THREE.Mesh(new THREE.CylinderGeometry(USBG.cable.d / 2, USBG.cable.d / 2, 30, 24), M.pvc()); cab.rotation.z = Math.PI / 2;
  const cabG = new THREE.Group(); cabG.add(cab);
  for (const x of [-1.2, 1.2]) { const r = new THREE.Mesh(new THREE.CylinderGeometry(USBG.cable.d / 2 + 0.05, USBG.cable.d / 2 + 0.05, 0.3, 24), new THREE.MeshBasicMaterial({ color: 0x0b1220 })); r.rotation.z = Math.PI / 2; r.position.x = x; cabG.add(r); }
  cabG.position.x = 10;
  add(cabG, { id: 'cable', info: 'cable', name: 'Cable (middle cut out): open the cross-section', drill: 'section', explode: V(0, -6, 0) });

  // ---------- Type-B plug, right, mating end towards +x ----------
  const B = plugB();
  const bG = new THREE.Group(); bG.position.set(60, 0, 0); bG.rotation.y = Math.PI; group.add(bG);
  add(B.shell, { id: 'bShell', info: 'shellB', name: 'Steel shell (Type B)', explode: V(-6, 8, 0), labelAnchor: V(-5, USBG.b.h / 2, 0) }, bG);
  B.shell.userData.shell = true;
  add(B.tongue, { id: 'bInsert', info: 'insertB', name: 'Insert: two contacts above, two below', explode: V(-6, -6, 0) }, bG);
  add(B.contacts, { id: 'bContacts', info: 'contactsB', name: 'Type-B contacts', drill: 'contact', explode: V(-6, 0, 6), labelAnchor: V(-4, 1.4, 1.2) }, bG);
  add(B.mould, { id: 'bMould', info: 'mould', name: 'Overmould', explode: V(10, 0, 0) }, bG);
  B.mould.userData.shell = true;
  add(B.relief, { id: 'bRelief', info: 'relief', name: 'Strain relief', explode: V(14, 0, 0) }, bG);

  // ---------- a receptacle to plug into (the laptop's port), left of the A plug ----------
  const rec = new THREE.Group();
  const rShell = new THREE.Mesh(new THREE.BoxGeometry(14, 5.12, 12.5), new THREE.MeshStandardMaterial({ color: 0xb8bec6, metalness: 1, roughness: 0.3, transparent: true, opacity: 0.35, depthWrite: false }));
  rShell.position.x = -7; rec.add(rShell);
  const rTongue = new THREE.Mesh(new THREE.BoxGeometry(12, 1.9, 11), M.black()); rTongue.position.set(-7, 0.6, 0); rec.add(rTongue);
  const rC = new THREE.Group();
  zs.forEach((z, i) => { const c = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.3, 1.0), M.gold()); c.position.set(-11.8, -0.5, z); c.userData.pin = i + 1; rC.add(c); });
  rec.add(rC);
  rec.position.set(-60, 0, 0);
  add(rec, { id: 'recA', info: 'receptacle', name: 'Laptop\'s Type-A port (receptacle)', explode: V(-10, 0, 0), labelAnchor: V(-7, 2.6, 0) });

  // plug-in animation
  let anim = null, ui = null, hud = null;
  const touchX = [];
  function renderHud(txt) {
    if (!hud) return;
    hud.innerHTML = `<div class="bt"><span style="color:var(--accent)">PLUG IT IN</span><span>Type A</span></div>
      <div class="brow"><i>Action</i><button class="go" data-go>▶ Plug in slowly</button><button class="go alt" data-out>Pull out</button></div>
      <div class="verdict" id="plugTxt">${txt || 'Slide the plug into the laptop\'s port and watch which contacts touch first. (The plug is first put back together.)'}</div>`;
    hud.querySelector('[data-go]').onclick = () => { ui.setExplode(0); anim = { t: 0, dir: 1, done: new Set() }; };
    hud.querySelector('[data-out]').onclick = () => { anim = { t: 1, dir: -1, done: new Set([1, 2, 3, 4]) }; };
  }
  return {
    group, parts,
    frameCenter: V(5, 0, 0), frameSize: 165, viewDir: V(0.2, 0.6, 1), frameScale: 0.8, hudShift: 170, initialExplode: 0.6,
    init(u) { ui = u; hud = u.hud.show(); renderHud(); },
    stop() { hud = null; },
    update(dt) {
      if (!anim) return false;
      anim.t += anim.dir * dt / 3.2;
      const k = Math.max(0, Math.min(1, anim.t));
      // the A plug moves from x = -40 to where its shell sits inside the receptacle (shell front at -60 - 13)
      aG.position.x = -40 - k * 21;
      const depth = k * 21;    // how far the plug has travelled
      const txt = [];
      A.contacts.children.forEach((c) => {
        const n = c.userData.pin, long = n === 1 || n === 4;
        const touches = depth > (long ? 19.4 : 20.4);
        c.material.emissive = new THREE.Color(touches ? 0xfde047 : 0x000000); c.material.emissiveIntensity = touches ? 0.6 : 0;
        if (touches && !anim.done.has(n)) { anim.done.add(n); }
      });
      const order = [...anim.done].map((n) => ({ 1: 'VBUS', 2: 'D−', 3: 'D+', 4: 'GND' }[n]));
      if (anim.dir > 0) txt.push(order.length ? `Touching: ${order.join(', ')}.` : 'Not touching yet.');
      if (order.length === 2) txt.push('VBUS and GND first: the device is powered, and its supply settles, before any data contact touches. On the way out they are the last to part. No sparks reach the data lines, and the chips never see a signal without power.');
      if (order.length === 4) txt.push('All four touch. The device\'s 1.5 kΩ pull-up now lifts D+ and the laptop knows a full-speed device has arrived.');
      const el = document.getElementById('plugTxt'); if (el && txt.length) el.textContent = txt.join(' ');
      if ((anim.dir > 0 && anim.t >= 1) || (anim.dir < 0 && anim.t <= 0)) { if (anim.dir < 0) A.contacts.children.forEach((c) => { c.material.emissiveIntensity = 0; }); anim = null; }
      return true;
    },
  };
}
