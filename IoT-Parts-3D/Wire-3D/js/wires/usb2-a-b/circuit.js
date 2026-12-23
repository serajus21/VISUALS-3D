// Level 0 for the USB cable: your laptop → cable → the Uno's Type-B socket → ATmega16U2 → serial → ATmega328P.
// The live strip shows one byte of an upload twice: as a full-speed USB DATA0 packet on D+ and D−
// (SYNC, NRZI, bit stuffing, CRC16, end of packet), then as UART on the 16U2's TX line at 115 200 bit/s.
// Both are slowed (USB by about ten million times, UART by about ten thousand) so they can be read.
// The token and handshake packets that surround every USB data packet are left out for clarity.
// Units: millimetres. The laptop is drawn smaller than life (Illustrative) so the Uno stays readable.
import * as THREE from 'three';
import { makePart } from '../../shared/common.js';
import { buildUno, UNO, unoLocal } from '../../shared/uno.js';
import { Swarm } from '../../shared/kit.js';
import { plugA, plugB, USBG } from './geometry.js';
import { usbPacket, uartFrame, signalSvg, hex, STRIP } from '../../shared/signal.js';
import { USB, si } from '../../shared/physics.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const BYTES = [
  { v: 0x30, name: '0x30 · "0" · STK_GET_SYNC', why: 'The first byte avrdude sends to the Uno\'s bootloader: "are you there?" (Standard: Atmel STK500 protocol, AVR061).' },
  { v: 0x20, name: '0x20 · " " · CRC_EOP', why: 'The byte that ends every STK500 command.' },
  { v: 0xff, name: '0xFF · eight 1s', why: 'Chosen to show bit stuffing: after six 1s the sender must insert a 0.' },
  { v: 0x00, name: '0x00 · eight 0s', why: 'Every 0 is a change of state in NRZI, so the line toggles every bit.' },
];

export function buildUsbCircuit(state) {
  const group = new THREE.Group();
  const parts = [];
  const add = (obj, opts, parent = group) => { parent.add(obj); parts.push(makePart(obj, opts)); return obj; };
  const S = state.uc = { byte: 0x30, speed: 1, ...(state.uc || {}) };
  const charge = state.v.usb.build === 'charge';

  // ---------- the Uno ----------
  const uno = buildUno();
  uno.position.set(40, 0, 0);
  add(uno, { id: 'uno', info: 'unoUsb', name: 'Arduino Uno R3', explode: V(10, 0, 0), labelAnchor: V(10, UNO.t, 10) });
  const chipMark = (bx, by, w, d, id, name, info) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, 0.4, d), new THREE.MeshBasicMaterial({ color: 0x7dd3fc, transparent: true, opacity: 0.35 }));
    m.position.copy(unoLocal(bx, by, UNO.t + 3.6)); add(m, { id, info, name, labelAnchor: V(0, 0.3, 0) }, uno); return m;
  };
  chipMark(17.5, 41, 6, 6, 'u2', 'ATmega16U2: USB ↔ serial', 'u2');
  chipMark(46.5, 14, 36, 8.5, 'm328', 'ATmega328P: your sketch', 'm328');
  // serial traces between them (simplified path)
  const trPts = [unoLocal(20, 41, UNO.t + 0.2), unoLocal(30, 41, UNO.t + 0.2), unoLocal(30, 20, UNO.t + 0.2), unoLocal(40, 14, UNO.t + 0.2)];
  const trace = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(trPts), 40, 0.45, 6), new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0xf59e0b, emissiveIntensity: 0.3 }));
  add(trace, { id: 'uart', info: 'uartTrace', name: 'Serial lines TX/RX (simplified)', labelAnchor: trPts[2] }, uno);

  // ---------- the laptop (smaller than life) ----------
  const lap = new THREE.Group();
  const base = new THREE.Mesh(new THREE.BoxGeometry(150, 9, 100), new THREE.MeshStandardMaterial({ color: 0x3a3f48, metalness: 0.6, roughness: 0.4 }));
  base.position.y = 4.5; lap.add(base);
  const kb = new THREE.Mesh(new THREE.BoxGeometry(130, 0.4, 45), new THREE.MeshStandardMaterial({ color: 0x15171b })); kb.position.set(0, 9.2, -10); lap.add(kb);
  const scr = new THREE.Group();
  const lid = new THREE.Mesh(new THREE.BoxGeometry(150, 95, 4), new THREE.MeshStandardMaterial({ color: 0x3a3f48, metalness: 0.6, roughness: 0.4 })); lid.position.y = 47.5; scr.add(lid);
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 300; const cx = cv.getContext('2d');
  cx.fillStyle = '#0b1220'; cx.fillRect(0, 0, 512, 300); cx.fillStyle = '#86efac'; cx.font = '18px monospace';
  ['$ arduino-cli upload -p /dev/ttyACM0', 'avrdude: AVR device initialized', 'Writing | ################## | 100%', 'avrdude done.  Thank you.'].forEach((l, i) => cx.fillText(l, 16, 40 + i * 30));
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(138, 82), new THREE.MeshBasicMaterial({ map: t })); glass.position.set(0, 47.5, 2.05); scr.add(glass);
  scr.position.set(0, 9, -50); scr.rotation.x = -0.25; lap.add(scr);
  const LS = 0.6;                 // laptop drawn at 60 % (Illustrative), so the Uno is not dwarfed
  lap.scale.setScalar(LS); lap.position.set(-90, 0, -12);
  add(lap, { id: 'laptop', info: 'laptop', name: 'Your laptop (Fedora), drawn smaller than life', explode: V(-20, 0, 0), labelAnchor: V(40, 9, 30) });
  // the laptop's USB-A port on its right side
  const portPos = V(-90 + 75 * LS, 4.5 * LS, -12 + 30 * LS);

  // ---------- the cable ----------
  const A = plugA(), B = plugB();
  // A plug: mating end points -x into the laptop's right side, so turn it round (mating end towards -x is correct)
  A.group.position.copy(portPos).add(V(USBG.a.l - 1, 0, 0));
  add(A.group, { id: 'plugA', info: 'plugA', name: 'Type-A plug (laptop end)', drill: 'assembly', explode: V(-8, 0, 0), labelAnchor: V(USBG.mould.l / 2, USBG.mould.h / 2, 0) });
  // B plug into the Uno's socket: the socket's mouth faces -x at the Uno's left edge
  const sockMouth = uno.position.clone().add(unoLocal(1.8 - 8, 38.1, UNO.t + 5.45));
  B.group.rotation.y = Math.PI;      // mating end towards +x
  B.group.position.copy(sockMouth).add(V(USBG.b.l - 1, 0, 0));
  add(B.group, { id: 'plugB', info: 'plugB', name: 'Type-B plug (Uno end)', drill: 'assembly', explode: V(-8, 0, 0), labelAnchor: V(USBG.mould.l / 2, 6, 0) });
  group.updateMatrixWorld(true);
  const aBack = A.group.localToWorld(V(A.back, 0, 0)), bBack = B.group.localToWorld(V(B.back, 0, 0));
  const cPts = [aBack, aBack.clone().add(V(25, 0, 10)), V(-50, 0, 60), V(-25, 0, 55), bBack.clone().add(V(-25, 0, 8)), bBack];
  cPts.forEach((p) => { p.y = Math.max(p.y, USBG.cable.d / 2); });
  cPts[0].y = aBack.y; cPts[5].y = bBack.y;
  const curve = new THREE.CatmullRomCurve3(cPts);
  const cable = new THREE.Mesh(new THREE.TubeGeometry(curve, 120, USBG.cable.d / 2, 16), new THREE.MeshStandardMaterial({ color: 0x2b2d33, roughness: 0.55 }));
  add(cable, { id: 'cable', info: 'cable', name: charge ? 'Charge-only cable (no data pair)' : 'USB 2.0 cable, about 1.5 m (shortened)', drill: 'section', labelAnchor: curve.getPoint(0.45) });

  // data flowing: green dots along the cable, then amber dots along the serial trace
  const swarmUsb = new Swarm(group, 0x22c55e, 10, 1.4);
  const swarmUart = new Swarm(group, 0xf59e0b, 6, 0.9);
  const cableLine = curve.getPoints(60);
  const traceW = trPts.map((p) => uno.localToWorld(p.clone()));

  // ---------- live strip and panel ----------
  let hud = null, strip = null, ui = null, anim = null;
  const pkt = () => usbPacket([S.byte]);
  const fr = () => uartFrame(S.byte);
  function drawStrip(u1, u2) {
    if (!strip) return;
    const p = pkt(), f = fr();
    const svg = signalSvg(p, f, charge ? 0 : u1, charge ? 0 : u2, { silent: charge });
    strip.innerHTML = `<div class="sh"><b>One byte, twice</b><span>${hex(S.byte)} as a USB DATA0 packet (12 Mbit/s, 83.3 ns a bit), then as UART on the Uno (115 200 bit/s, 8.68 µs a bit). The two rows are not to the same time scale.</span>
      <span class="key"><i class="sy"></i>SYNC<i class="pid"></i>packet ID<i class="dt"></i>data<i class="crc"></i>CRC16 / stop<i class="st"></i>stuffed bit<i class="eop"></i>end</span></div><div class="sv">${svg.html}</div>`;
    const sv = strip.querySelector('.sv'); if (sv && u1 > 0) sv.scrollLeft = Math.max(0, STRIP.x0 + u1 * STRIP.cw - sv.clientWidth + 60);
  }
  function renderHud() {
    if (!hud) return;
    const p = pkt(), b = BYTES.find((x) => x.v === S.byte);
    const usbT = p.bits.length / USB.fsRate, uartT = 10 / USB.uart;
    hud.innerHTML = `
      <div class="bt"><span style="color:var(--accent)">ONE BYTE OF YOUR UPLOAD</span><span>${charge ? 'charge-only cable' : 'full speed'}</span></div>
      <div class="brow"><i>Byte</i><select data-b>${BYTES.map((x) => `<option value="${x.v}"${x.v === S.byte ? ' selected' : ''}>${x.name}</option>`).join('')}</select></div>
      <div class="brow"><i>Send</i><button class="go" data-go ${anim ? 'disabled' : ''}>▶ Send it</button><div class="seg mini"><button data-sp="1" class="${S.speed === 1 ? 'on' : ''}">slow</button><button data-sp="0.4" class="${S.speed === 0.4 ? 'on' : ''}">very slow</button></div></div>
      <div class="sub2">${b ? b.why : ''}</div>
      <table>
        <tr><td>Bits on D+/D− (with SYNC, PID, CRC, stuffing, EOP)</td><td>${p.bits.length - 3}</td></tr>
        <tr><td>Stuffed bits in this packet</td><td>${p.stuffCount}</td></tr>
        <tr><td>CRC16 of the data</td><td>${hex(p.crc, 4)}</td></tr>
        <tr><td>Packet on the cable</td><td>${si(usbT, 's')}</td></tr>
        <tr><td>Same byte as UART (10 bits)</td><td>${si(uartT, 's')}</td></tr>
      </table>
      <div class="verdict">${charge ? '<b class="warn">This cable has no green and white wires.</b> VBUS and GND still reach the Uno, so its power light comes on, but no packet can travel: Linux never sees a new device, no <code>/dev/ttyACM0</code> appears, and the upload stops with "port not found". Switch the Build drop-down back to "Shielded data cable".' : 'The laptop sends USB packets; the ATmega16U2 on the Uno takes the data out of them and sends each byte on to the ATmega328P as plain serial. The cable itself has no chip: four wires, two of them twisted together. A USB packet can carry up to 64 data bytes at full speed, so although each UART bit is a hundred times longer, the USB link is not the bottleneck: the bootloader is.'}</div>`;
    hud.querySelector('[data-b]').onchange = (e) => { S.byte = +e.target.value; anim = null; renderHud(); drawStrip(0, 0); ui?.refresh(); };
    hud.querySelector('[data-go]').onclick = () => {
      if (charge) { ui.toast('Nothing to send: this cable has no data wires.'); return; }
      anim = { t: 0, u1: 0, u2: 0 }; swarmUsb.start(cableLine, 2.2 / S.speed); renderHud();
    };
    hud.querySelectorAll('[data-sp]').forEach((x) => { x.onclick = () => { S.speed = +x.dataset.sp; renderHud(); }; });
  }

  return {
    group, parts,
    frameCenter: V(-5, 0, 52), frameSize: 215, viewDir: V(0.05, 1, 0.62), frameScale: 0.8, hudShift: 170,
    playing: () => !!anim,
    init(u) { ui = u; hud = u.hud.show(); strip = u.strip.show(); renderHud(); drawStrip(charge ? 0 : 999, charge ? 0 : 999); },
    stop() { hud = null; strip = null; },
    update(dt) {
      let busy = swarmUsb.update(dt); busy = swarmUart.update(dt) || busy;
      if (!anim) return busy;
      const nU = pkt().bits.length, nT = fr().length;
      anim.t += dt * S.speed;
      const u1 = Math.min(nU, Math.floor(anim.t * 16));
      const u2 = anim.t * 16 > nU ? Math.min(nT, Math.floor((anim.t * 16 - nU) / 2.2)) : 0;
      if (u1 >= nU && anim.u1 < nU) swarmUart.start(traceW, 1.4 / S.speed);
      if (u1 !== anim.u1 || u2 !== anim.u2) { anim.u1 = u1; anim.u2 = u2; drawStrip(u1, u2); }
      if (u2 >= nT) { anim = null; renderHud(); ui?.toast(`${hex(S.byte)} has reached the ATmega328P's bootloader.`); }
      return true;
    },
  };
}
