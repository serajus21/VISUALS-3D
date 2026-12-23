// Level 2 for the USB cable: inside the Uno's Type-B socket with the plug pushed home, cut open,
// and (second station) the gold-on-gold touch magnified to micrometres.
// Units: millimetres for station 1 (sizes Typical, after the USB 2.0 drawings), µm for station 2.
import * as THREE from 'three';
import { makePart } from '../../shared/common.js';
import { buildTouch, holm, PLATINGS } from '../../shared/contact.js';
import { plugB, USBG, M, WIRE_COL } from './geometry.js';
import { si } from '../../shared/physics.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);

export function buildUsbContact(state) {
  const group = new THREE.Group();
  const parts = [];
  const add = (obj, opts, parent = group) => { parent.add(obj); parts.push(makePart(obj, opts)); return obj; };
  const S = state.ucon = { station: 'socket', F: 0.5, plating: 'gold', ...(state.ucon || {}) };
  let touch = null, frame;

  if (S.station === 'socket') {
    // the receptacle (on the Uno): shell, a central tongue with springy contacts above and below
    const rec = new THREE.Group();
    const shellM = new THREE.MeshStandardMaterial({ color: 0xc9cdd3, metalness: 1, roughness: 0.3, transparent: true, opacity: 0.3, depthWrite: false, side: THREE.DoubleSide });
    const shell = new THREE.Mesh(new THREE.BoxGeometry(16, USBG.b.h + 1.2, USBG.b.w + 1.2), shellM); shell.position.x = 8; rec.add(shell);
    add(rec, { id: 'recShell', info: 'recB', name: 'Uno\'s Type-B socket: steel shell', labelAnchor: V(14, USBG.b.h / 2 + 0.6, 0) });
    rec.userData.shell = true;
    const tongue = new THREE.Mesh(new THREE.BoxGeometry(11, 2.0, USBG.b.w - 2.4), M.white()); tongue.position.set(5.5 + 1, 0, 0);
    add(tongue, { id: 'recTongue', info: 'recTongue', name: 'Socket\'s tongue (plastic)', labelAnchor: V(3, 1, -2) });
    // springs: curved strips from the back, bowing out to touch the plug's flat contacts
    const springs = new THREE.Group();
    const cols = { 1: WIRE_COL.vbus, 2: 0xe5e7eb, 3: WIRE_COL.dp, 4: 0x94a3b8 };
    for (const [n, side, z] of [[1, 1, 1.25], [2, 1, -1.25], [3, -1, -1.25], [4, -1, 1.25]]) {
      const pts = [V(12, side * 0.9, z), V(8, side * 1.0, z), V(4.5, side * 1.55, z), V(2.4, side * 1.2, z), V(1.6, side * 0.95, z)];
      const sp = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, 0.18, 8), M.gold());
      springs.add(sp);
      const tag = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.3, 0.6), new THREE.MeshBasicMaterial({ color: cols[n] })); tag.position.set(13, side * 0.9, z); springs.add(tag);
    }
    add(springs, { id: 'springs', info: 'springs', name: 'Spring contacts: bowed so they press', labelAnchor: V(4.5, 1.6, 1.25) });
    // the plug, pushed home from the left
    const B = plugB();
    B.group.remove(B.mould, B.relief);
    add(B.shell, { id: 'plugShell', info: 'shellB', name: 'Plug\'s shell (inside the socket\'s)', labelAnchor: V(-4, -USBG.b.h / 2, 0) }, B.group);
    B.shell.userData.shell = true;
    add(B.contacts, { id: 'plugContacts', info: 'contactsB', name: 'Plug\'s flat contacts', labelAnchor: V(-5, -1.3, 1.25) }, B.group);
    B.group.add(B.tongue);
    // see-through plug, so the springs inside stay visible (Illustrative)
    const glassy = (o, op) => o.traverse((m) => { if (m.isMesh) { m.material = m.material.clone(); Object.assign(m.material, { transparent: true, opacity: op, depthWrite: false }); } });
    glassy(B.shell, 0.18); glassy(B.tongue, 0.3);
    group.add(B.group);
    B.group.rotation.y = Math.PI; B.group.position.x = 0.2;
    frame = { frameSize: 30, unitMM: 1, center: V(4, 0, 0), dir: V(0.15, 0.3, 1) };
  } else {
    const g = new THREE.Group();
    touch = buildTouch(g, { lowColor: 0xe5c060, upColor: 0xe5c060 });
    add(g, { id: 'touch', info: 'aspots', name: 'Plug contact (below) and socket spring (above), both gold', labelAnchor: V(-60, 0, 60) });
    touch.set(S.F, S.plating);
    frame = { frameSize: 260, unitMM: 0.001, center: V(0, 10, 0), dir: V(0.6, 0.55, 0.9) };
  }

  let hud = null, ui = null;
  function renderHud() {
    if (!hud) return;
    const h = holm(S.F, S.plating);
    hud.innerHTML = `<div class="bt"><span style="color:var(--accent)">CONTACT</span><span>${S.station === 'socket' ? 'the Uno\'s socket' : 'the touch'}</span></div>
      <div class="brow"><i>Station</i><div class="seg mini"><button data-h="socket" class="${S.station === 'socket' ? 'on' : ''}">1 · In the socket</button><button data-h="touch" class="${S.station === 'touch' ? 'on' : ''}">2 · The touch</button></div></div>
      ${S.station === 'socket' ? `<div class="verdict">The socket's four contacts are springs, bowed outwards. The plug's contacts are flat strips on the inside walls of its slot. Pushing the plug home bends each spring a little, and its springiness presses it against its partner: that force is what makes the contact. Colour tags at the back: red VBUS, white D−, green D+, grey GND.<br><br>The plug's steel shell slides inside the socket's shell; small dimples press them together, so the cable's braid (soldered to the plug shell) is joined to the Uno's shell, and through it to ground.</div>` : `
      <div class="brow"><i>Force</i><input type="range" min="0.1" max="2" step="0.05" value="${S.F}" data-f><b>${S.F.toFixed(2)} N</b></div>
      <div class="brow"><i>Plating</i><div class="seg mini"><button data-p="gold" class="${S.plating === 'gold' ? 'on' : ''}">Gold</button><button data-p="tin" class="${S.plating === 'tin' ? 'on' : ''}">Tin</button></div></div>
      <table><tr><td>Real contact area</td><td>${Math.round(h.A * 1e12).toLocaleString('en-GB')} µm²</td></tr><tr><td>Contact resistance (Holm)</td><td>${si(h.R, 'Ω', 2)}</td></tr></table>
      <div class="verdict">Gold on gold: hard, so few and small spots, but no oxide at all, so the resistance stays low and steady for thousands of insertions. Only a gold "flash" a fraction of a micrometre thick is used, over nickel, at the touching point (Typical).</div>`}`;
    hud.querySelectorAll('[data-h]').forEach((b) => { b.onclick = () => { S.station = b.dataset.h; ui.reload(); }; });
    hud.querySelectorAll('[data-p]').forEach((b) => { b.onclick = () => { S.plating = b.dataset.p; touch.set(S.F, S.plating); renderHud(); ui.invalidate(); }; });
    const f = hud.querySelector('[data-f]');
    if (f) f.oninput = () => { S.F = +f.value; touch.set(S.F, S.plating); renderHud(); ui.invalidate(); };
  }
  return {
    group, parts, unitMM: frame.unitMM,
    frameCenter: frame.center, frameSize: frame.frameSize, viewDir: frame.dir, frameScale: 0.9,
    init(u) { ui = u; hud = u.hud.show(); renderHud(); },
    stop() { hud = null; },
  };
}
