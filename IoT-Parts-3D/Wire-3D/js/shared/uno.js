// A simplified Arduino Uno R3 (the full board, down to the transistors, is in ArduinoUno-3D).
// Board coordinates (bx, by) in mm from the corner by the power jack, as on the Uno R3 drawing
// (Standard: Arduino Uno R3 reference design): the long digital header runs along by = 50.8,
// the power and analog headers along by = 2.54.
import * as THREE from 'three';
import { boxWithFaces } from './common.js';
import { mmTexture, chipTop } from '../util/textures.js';

export const UNO = { w: 68.6, h: 53.4, t: 1.6, hdr: 8.5 };
const P = 2.54;
const mat = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.6, metalness: 0, ...o });

// The header sockets this model uses (Standard: Uno R3 pinout; the SDA and SCL sockets by AREF
// are wired to A4 and A5 on the board: the same two signals, offered twice).
export const UNO_PINS = {
  SCL: [18.8, 50.8], SDA: [21.34, 50.8], AREF: [23.88, 50.8], GND: [26.42, 50.8], D13: [28.96, 50.8],
  '5V': [27.94 + 4 * P, 2.54], GND2: [27.94 + 5 * P, 2.54], '3V3': [27.94 + 3 * P, 2.54],
  A4: [50.8 + 4 * P, 2.54], A5: [50.8 + 5 * P, 2.54],
};
export const unoLocal = (bx, by, y = 0) => new THREE.Vector3(bx - UNO.w / 2, y, UNO.h / 2 - by);

export function buildUno() {
  const uno = new THREE.Group();
  const mask = mmTexture(UNO.w, UNO.h, 12, (ctx, W, H) => {
    ctx.fillStyle = '#145c9e'; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#f1f5fb'; ctx.textAlign = 'center';
    ctx.font = 'bold italic 7px DejaVu Sans, sans-serif'; ctx.fillText('UNO', 47, 33);
    ctx.font = '2.2px DejaVu Sans, sans-serif'; ctx.fillText('ARDUINO', 47, 38);
    // labels beside the headers (canvas y = H - by)
    const vlab = (t, bx, by, hi, up) => {
      ctx.save(); ctx.translate(bx, H - by); ctx.rotate(-Math.PI / 2);
      ctx.font = 'bold 1.55px DejaVu Sans, sans-serif'; ctx.textAlign = up ? 'left' : 'right';
      ctx.fillStyle = hi ? '#fde68a' : '#e2e8f0'; ctx.fillText(t, 0, 0.55); ctx.restore();
    };
    const dig = [['SCL', 18.8], ['SDA', 21.34], ['AREF', 23.88], ['GND', 26.42], ['13', 28.96], ['12', 31.5], ['~11', 34.04], ['~10', 36.58], ['~9', 39.12], ['8', 41.66]];
    for (const [t, x] of dig) vlab(t, x, 47.6, ['SCL', 'SDA', 'GND'].includes(t), false);
    for (let i = 0; i < 8; i++) vlab(String(7 - i), 45.72 + i * P, 47.6, false, false);
    const pwr = ['', 'IOREF', 'RESET', '3.3V', '5V', 'GND', 'GND', 'VIN'];
    pwr.forEach((t, i) => t && vlab(t, 27.94 + i * P, 5.8, t === '5V', true));
    ['A0', 'A1', 'A2', 'A3', 'A4', 'A5'].forEach((t, i) => vlab(t + (i === 4 ? ' SDA' : i === 5 ? ' SCL' : ''), 50.8 + i * P, 5.8, false, true));
    ctx.font = 'bold 1.6px DejaVu Sans, sans-serif'; ctx.fillStyle = '#f1f5fb';
    ctx.fillText('DIGITAL (PWM~)', 46, 8.5); ctx.fillText('POWER', 36, H - 12); ctx.fillText('ANALOG IN', 57, H - 12);
  });
  const pcb = boxWithFaces(UNO.w, UNO.t, UNO.h, mat(0x145c9e), new THREE.MeshStandardMaterial({ map: mask, roughness: 0.45 }), mat(0x0f4f88));
  pcb.position.y = UNO.t / 2; uno.add(pcb);
  const black = mat(0x1d1e22, { roughness: 0.7 });
  const header = (bx0, by, n) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(n * P, UNO.hdr, P), black);
    m.position.copy(unoLocal(bx0 + (n - 1) * P / 2, by)); m.position.y = UNO.t + UNO.hdr / 2; uno.add(m);
  };
  header(18.8, 50.8, 10); header(45.72, 50.8, 8); header(27.94, 2.54, 8); header(50.8, 2.54, 6);
  // the ATmega16U2 USB bridge (Standard: Uno R3 schematic; a small square chip by the USB socket)
  const u2 = new THREE.Mesh(new THREE.BoxGeometry(5, 1, 5), [black, black, new THREE.MeshStandardMaterial({ map: chipTop(5, 5, ['16U2'], { fs: 1.1 }) }), black, black, black]);
  u2.position.copy(unoLocal(17.5, 41)); u2.position.y = UNO.t + 0.5; uno.add(u2);
  const dip = new THREE.Mesh(new THREE.BoxGeometry(35, 3.3, 7.3), [black, black, new THREE.MeshStandardMaterial({ map: chipTop(35, 7.3, ['ATMEGA328P-PU'], { fs: 1.6, notch: 'right' }) }), black, black, black]);
  dip.position.copy(unoLocal(46.5, 14)); dip.position.y = UNO.t + 3.4 + 1.65; uno.add(dip);
  const usb = new THREE.Mesh(new THREE.BoxGeometry(16, 10.9, 12), mat(0xc9ccd2, { metalness: 0.85, roughness: 0.3 }));
  usb.position.copy(unoLocal(1.8, 38.1)); usb.position.y = UNO.t + 5.45; uno.add(usb);
  const jack = new THREE.Mesh(new THREE.BoxGeometry(14.4, 11, 9), black);
  jack.position.copy(unoLocal(5.4, 7.8)); jack.position.y = UNO.t + 5.5; uno.add(jack);
  return uno;
}

// Top of a header socket, in the Uno's own coordinates.
export const socketTop = (name) => { const [bx, by] = UNO_PINS[name]; return unoLocal(bx, by, UNO.t + UNO.hdr); };
