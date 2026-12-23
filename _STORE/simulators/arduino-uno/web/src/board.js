// board.js — the Uno drawn from its CAD data (board_data.js): outline, holes, headers, chips and the
// small parts sit where Arduino's board file puts them. Coordinates are millimetres; y is flipped,
// because the CAD file counts upwards and the screen counts downwards.
import { BOARD } from './board_data.js';

const H = BOARD.size[1];
const X = (x) => +x.toFixed(3);
const Y = (y) => +(H - y).toFixed(3);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// physical sizes of the packages in the board file (mm, along x then y before rotation)
const PKG = {
  'C0603-ROUND': [1.6, 0.8, 'cap'], 'R0603-ROUND': [1.6, 0.8, 'res'], '0805': [2.0, 1.25, 'ind'],
  'CHIP-LED0805': [2.0, 1.25, 'led'], 'CAY16': [3.2, 1.6, 'res'], 'MINIMELF': [3.5, 1.4, 'diode'],
  'SMB': [4.4, 3.6, 'diode'], 'L1812': [4.5, 3.2, 'fuse'], 'SOT-23': [2.9, 1.3, 'ic'], 'SOT23-DBV': [2.9, 1.6, 'ic'],
  'MSOP08': [3.0, 3.0, 'ic'], 'MLF32': [5.0, 5.0, 'ic'], 'SOT223': [3.5, 6.5, 'ic'], 'RESONATOR': [3.2, 1.3, 'reso'],
  'CT/CN0603': [1.6, 0.8, 'cap'],
};

function outlinePath() {
  const segs = BOARD.outline.map((s) => ({ ...s }));
  const near = (a, b) => Math.abs(a - b) < 1e-3;
  const path = [];
  let cur = segs.shift();
  path.push(`M${X(cur.x1)} ${Y(cur.y1)}`);
  for (;;) {
    if (cur.curve) {
      const r = Math.hypot(cur.x2 - cur.x1, cur.y2 - cur.y1) / (2 * Math.sin(Math.abs(cur.curve) * Math.PI / 360));
      path.push(`A${r.toFixed(3)} ${r.toFixed(3)} 0 0 ${cur.curve < 0 ? 0 : 1} ${X(cur.x2)} ${Y(cur.y2)}`);
    } else path.push(`L${X(cur.x2)} ${Y(cur.y2)}`);
    const i = segs.findIndex((s) => (near(s.x1, cur.x2) && near(s.y1, cur.y2)) || (near(s.x2, cur.x2) && near(s.y2, cur.y2)));
    if (i < 0) break;
    let s = segs.splice(i, 1)[0];
    if (!(near(s.x1, cur.x2) && near(s.y1, cur.y2))) s = { x1: s.x2, y1: s.y2, x2: s.x1, y2: s.y1, curve: -s.curve };
    cur = s;
  }
  return path.join('') + 'Z';
}

const rotOf = (r) => parseInt(String(r).replace(/[A-Z]/g, ''), 10) || 0;
function placed(p, inner) {      // a group at the part's centre, turned as the CAD file turns it
  return `<g data-part="${p.n}" transform="translate(${X(p.x)} ${Y(p.y)}) rotate(${-rotOf(p.rot)})">${inner}</g>`;
}

function smallPart(p) {
  const k = PKG[p.pkg];
  if (!k) return '';
  const [len, wid, kind] = k;
  if (kind === 'led') return '';                            // the LEDs are drawn on their own, with their light
  // which way the part lies follows from its pads (every rotation in the file is a multiple of 90 degrees)
  const pads = BOARD.pads.filter((q) => q.p === p.n);
  const xs = pads.map((q) => q.x), ys = pads.map((q) => q.y);
  let horiz = (Math.max(...xs) - Math.min(...xs)) >= (Math.max(...ys) - Math.min(...ys));
  if (['ic', 'reso'].includes(kind)) horiz = !(rotOf(p.rot) % 180);
  const w = horiz ? len : wid, h = horiz ? wid : len;
  const body = { cap: '#b79a73', res: '#20262a', ind: '#3b3f40', diode: '#25292b', fuse: '#d9cfa8', ic: '#17191b',
                 reso: '#c9c2b0' }[kind];
  let s = '';
  if (kind === 'cap' || kind === 'res' || kind === 'ind' || kind === 'fuse') {
    s += `<rect x="${-w / 2}" y="${-h / 2}" width="${w}" height="${h}" rx="0.12" fill="url(#tin)"/>`;
    s += horiz ? `<rect x="${-w / 2 + 0.32}" y="${-h / 2}" width="${w - 0.64}" height="${h}" fill="${body}"/>`
               : `<rect x="${-w / 2}" y="${-h / 2 + 0.32}" width="${w}" height="${h - 0.64}" fill="${body}"/>`;
  } else if (kind === 'diode') {
    s += `<rect x="${-w / 2}" y="${-h / 2}" width="${w}" height="${h}" rx="0.3" fill="${body}"/>`;
    const c = pads.find((q) => q.n === 'C');
    if (c) {                                                 // the band marks the cathode
      const cx = c.x - p.x, cy = -(c.y - p.y);
      s += horiz ? `<rect x="${cx > 0 ? w / 2 - 0.9 : -w / 2 + 0.55}" y="${-h / 2}" width="0.35" height="${h}" fill="#9aa0a3"/>`
                 : `<rect x="${-w / 2}" y="${cy > 0 ? h / 2 - 0.9 : -h / 2 + 0.55}" width="${w}" height="0.35" fill="#9aa0a3"/>`;
    }
  } else {
    if (p.pkg === 'SOT223') {                               // the wide tab, on the side of pad 4
      const t = pads.find((q) => q.n === '4'), dx = t.x - p.x, dy = -(t.y - p.y);
      s += Math.abs(dx) > Math.abs(dy)
        ? `<rect x="${dx < 0 ? -w / 2 - 1.6 : w / 2 - 0.2}" y="-1.6" width="1.8" height="3.2" fill="url(#tin)"/>`
        : `<rect x="-1.6" y="${dy < 0 ? -h / 2 - 1.6 : h / 2 - 0.2}" width="3.2" height="1.8" fill="url(#tin)"/>`;
    }
    s += `<rect x="${-w / 2}" y="${-h / 2}" width="${w}" height="${h}" rx="0.25" fill="${body}"/>`;
    if (p.pkg === 'MLF32') s += `<circle cx="-1.8" cy="1.8" r="0.28" fill="#3a3f42"/>`;
  }
  return `<g data-part="${p.n}" transform="translate(${X(p.x)} ${Y(p.y)})">${s}</g>`;
}

function header(p) {
  const pads = BOARD.pads.filter((q) => q.p === p.n);
  const xs = pads.map((q) => q.x), ys = pads.map((q) => q.y);
  const x0 = Math.min(...xs) - 1.27, x1 = Math.max(...xs) + 1.27, y0 = Math.min(...ys) - 1.27, y1 = Math.max(...ys) + 1.27;
  let s = `<rect x="${X(x0)}" y="${Y(y1)}" width="${(x1 - x0).toFixed(3)}" height="${(y1 - y0).toFixed(3)}" rx="0.25" fill="url(#plastic)"/>`;
  const names = BOARD.headers[p.n] || [];
  for (const q of pads) {
    const name = names[(+q.n) - 1] || '';
    s += `<rect class="socket" data-pin="${esc(name)}" x="${X(q.x - 0.5)}" y="${Y(q.y + 0.5)}" width="1" height="1" rx="0.12" fill="#050607"/>`;
  }
  return s;
}

function malePins(p) {
  const pads = BOARD.pads.filter((q) => q.p === p.n);
  let s = '';
  for (const q of pads) {
    s += `<rect x="${X(q.x - 1.2)}" y="${Y(q.y + 1.2)}" width="2.4" height="2.4" fill="#1c1f21"/>`;
    s += `<rect x="${X(q.x - 0.32)}" y="${Y(q.y + 0.32)}" width="0.64" height="0.64" fill="url(#gold)"/>`;
  }
  return s;
}

function label(x, y, text, size = 1.05, anchor = 'middle', rot = 0) {
  const t = rot ? ` transform="rotate(${rot} ${X(x)} ${Y(y)})"` : '';
  return `<text x="${X(x)}" y="${Y(y)}" font-size="${size}" text-anchor="${anchor}" dominant-baseline="central"${t}>${esc(text)}</text>`;
}

export function boardSVG() {
  const P = Object.fromEntries(BOARD.parts.map((p) => [p.n, p]));
  let g = '';
  // the bare board
  g += `<path d="${outlinePath()}" fill="url(#mask)" stroke="#0b5257" stroke-width="0.25"/>`;
  g += `<path d="${outlinePath()}" fill="none" stroke="rgba(255,255,255,.08)" stroke-width="0.6" transform="translate(0.15 0.15)"/>`;
  for (const h of BOARD.holes) {
    g += `<circle cx="${X(h.x)}" cy="${Y(h.y)}" r="${h.drill / 2 + 0.75}" fill="url(#gold)"/>`;
    g += `<circle cx="${X(h.x)}" cy="${Y(h.y)}" r="${h.drill / 2}" fill="var(--bench)"/>`;
  }
  // small parts first, so that larger ones sit on top
  for (const p of BOARD.parts) g += smallPart(p);
  // electrolytic capacitors (silver cans) and the 16 MHz crystal of the 16U2
  for (const n of ['PC1', 'PC2']) {
    const p = P[n];
    g += placed(p, `<rect x="-3.3" y="-3.3" width="6.6" height="6.6" rx="0.6" fill="#2a2d2f"/><circle r="3.1" fill="url(#can)"/><path d="M-3.1 0a3.1 3.1 0 0 1 3.1-3.1v6.2a3.1 3.1 0 0 1-3.1-3.1z" fill="rgba(20,30,40,.25)"/><circle r="1.1" fill="none" stroke="rgba(0,0,0,.18)" stroke-width="0.2"/>`);
  }
  g += placed(P.Y1, `<rect x="-5.5" y="-2.3" width="11" height="4.6" rx="2.3" fill="url(#can)"/><rect x="-4.6" y="-1.5" width="9.2" height="3" rx="1.5" fill="none" stroke="rgba(0,0,0,.15)" stroke-width="0.2"/>`);
  // the ATmega328P in its socket-less DIP-28 package
  {
    const p = P.ZU4;
    let s = `<rect x="-17.8" y="-3.75" width="35.6" height="7.5" rx="0.5" fill="url(#chip)"/>`;
    s += `<path d="M17.8 -1.1a1.1 1.1 0 0 0 0 2.2z" fill="#0c0d0e"/>`;
    s += `<circle cx="15.6" cy="-2.4" r="0.45" fill="#0f1112"/>`;
    for (let i = 0; i < 14; i++) {
      const x = -16.51 + i * 2.54;
      s += `<rect x="${x - 0.38}" y="-4.6" width="0.76" height="0.9" fill="url(#tin)"/><rect x="${x - 0.38}" y="3.7" width="0.76" height="0.9" fill="url(#tin)"/>`;
    }
    s += `<text x="0" y="-0.5" font-size="1.25" fill="#8c9194" text-anchor="middle" transform="rotate(180)" class="mark">ATMEGA328P-PU</text>`;
    g += placed(p, s);
  }
  // headers
  for (const n of ['IOH', 'IOL', 'POWER', 'AD']) g += header(P[n]);
  for (const n of ['ICSP', 'ICSP1']) g += malePins(P[n]);
  // the power jack and the USB socket overhang the board's edge
  g += `<g id="jack" data-part="X1"><rect x="${X(-1.9)}" y="${Y(12.9)}" width="14.4" height="9" rx="0.6" fill="url(#plastic)"/><circle cx="${X(-0.4)}" cy="${Y(8.38)}" r="2.6" fill="#050607"/><circle cx="${X(-0.4)}" cy="${Y(8.38)}" r="0.9" fill="url(#tin)"/></g>`;
  g += `<g id="usb-socket" data-part="X2"><rect x="${X(-6.35)}" y="${Y(44.1)}" width="16.3" height="12" rx="0.4" fill="url(#steel)"/><rect x="${X(-6.35)}" y="${Y(42.4)}" width="1.2" height="8.6" fill="rgba(0,0,0,.25)"/></g>`;
  // the USB cable: click the plug to unplug it
  g += `<g id="usb-plug" tabindex="0" role="button" aria-label="USB cable: plugged in; activate to unplug" class="hit">
    <rect x="-16" y="${Y(41.0)}" width="6.5" height="5.8" fill="url(#cable)"/>
    <rect x="-14" y="${Y(43.6)}" width="9.5" height="11" rx="1" fill="url(#plug)"/>
    <rect x="-5.2" y="${Y(42.7)}" width="1.6" height="9.2" rx="0.3" fill="#9da3a6"/>
  </g>`;
  // the RESET switch
  {
    const p = P.RESET;
    g += `<g id="reset" data-part="RESET" tabindex="0" role="button" aria-label="RESET button: hold to keep the chip in reset" class="hit">
      <rect x="${X(p.x - 3.0)}" y="${Y(p.y + 1.9)}" width="6" height="3.8" rx="0.3" fill="url(#steel)"/>
      <circle id="reset-cap" cx="${X(p.x)}" cy="${Y(p.y)}" r="1.25" fill="url(#cap)"/></g>`;
  }
  // the LEDs, each with the glow of its light
  const LEDS = [['ON', '#7dff9a', 'led-on'], ['L', '#ffcf4d', 'led-l'], ['TX', '#ffcf4d', 'led-tx'], ['RX', '#ffcf4d', 'led-rx']];
  for (const [n, color, id] of LEDS) {
    const p = P[n];
    g += `<g data-part="${n}" transform="translate(${X(p.x)} ${Y(p.y)})"><rect x="-1" y="-0.62" width="2" height="1.24" rx="0.12" fill="url(#tin)"/><rect x="-0.62" y="-0.62" width="1.24" height="1.24" fill="#e9e3cf"/>
      <rect id="${id}-die" x="-0.5" y="-0.5" width="1" height="1" rx="0.15" fill="${color}" opacity="0"/></g>`;
    g += `<circle id="${id}" data-part="${n}" class="glow" cx="${X(p.x)}" cy="${Y(p.y)}" r="4.2" fill="url(#glow-${n === 'ON' ? 'green' : 'amber'})" opacity="0"/>`;
  }
  // silkscreen: the names a person reads on the real board
  let t = '';
  for (const [hdr, names] of Object.entries(BOARD.headers)) {
    const pads = BOARD.pads.filter((q) => q.p === hdr);
    const top = pads[0].y > 30;
    for (const q of pads) {
      const name = names[(+q.n) - 1];
      if (!name || name === 'SDA' || name === 'SCL') continue;   // printed on the back of the board
      t += label(q.x, q.y + (top ? -3.0 : 3.0), name, 1.0, top ? 'end' : 'start', -90);
    }
  }
  t += label(48.3, 44.2, 'DIGITAL (PWM~)', 1.25);
  t += label(36.8, 9.3, 'POWER', 1.25);
  t += label(57.2, 9.3, 'ANALOG IN', 1.25);
  t += label(60.4, 27.9, 'ICSP', 1.0, 'middle', -90);
  t += label(31.1, 42.16, 'L', 1.1);
  t += label(31.6, 36.58, 'TX', 1.1);
  t += label(31.6, 34.29, 'RX', 1.1);
  t += label(58.42, 39.6, 'ON', 1.1);
  t += label(0.9, 45.5, 'RESET', 0.95, 'start');
  g += `<g class="silk">${t}</g>`;

  const defs = `<defs>
    <linearGradient id="mask" x1="0" y1="0" x2="0.35" y2="1"><stop offset="0" stop-color="#1a9aa2"/><stop offset="1" stop-color="#0e7f87"/></linearGradient>
    <linearGradient id="gold" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f3dfa0"/><stop offset="1" stop-color="#b8924a"/></linearGradient>
    <linearGradient id="tin" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#eef1f2"/><stop offset="1" stop-color="#a7aeb1"/></linearGradient>
    <linearGradient id="steel" x1="0" y1="0" x2="0.2" y2="1"><stop offset="0" stop-color="#f4f6f7"/><stop offset=".55" stop-color="#c3c9cc"/><stop offset="1" stop-color="#8e979b"/></linearGradient>
    <linearGradient id="plug" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4a4f52"/><stop offset="1" stop-color="#202325"/></linearGradient>
    <linearGradient id="cable" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#3b4144" stop-opacity="0"/><stop offset=".7" stop-color="#3b4144"/><stop offset="1" stop-color="#2a2e30"/></linearGradient>
    <linearGradient id="chip" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2b2e30"/><stop offset="1" stop-color="#141617"/></linearGradient>
    <linearGradient id="plastic" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2d3134"/><stop offset="1" stop-color="#141618"/></linearGradient>
    <radialGradient id="can" cx="0.35" cy="0.3" r="0.8"><stop offset="0" stop-color="#ffffff"/><stop offset=".6" stop-color="#c9cfd2"/><stop offset="1" stop-color="#8a9296"/></radialGradient>
    <radialGradient id="cap" cx="0.4" cy="0.35" r="0.7"><stop offset="0" stop-color="#5a5f62"/><stop offset="1" stop-color="#151718"/></radialGradient>
    <radialGradient id="glow-amber"><stop offset="0" stop-color="#fff6cf"/><stop offset=".18" stop-color="#ffc83a" stop-opacity=".95"/><stop offset=".55" stop-color="#ff9e1a" stop-opacity=".28"/><stop offset="1" stop-color="#ff9e1a" stop-opacity="0"/></radialGradient>
    <radialGradient id="glow-green"><stop offset="0" stop-color="#f0fff3"/><stop offset=".18" stop-color="#5dff86" stop-opacity=".9"/><stop offset=".55" stop-color="#2bd65c" stop-opacity=".25"/><stop offset="1" stop-color="#2bd65c" stop-opacity="0"/></radialGradient>
  </defs>`;
  return `<svg viewBox="-16 -4 90 61.5" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Arduino Uno Rev3, drawn from Arduino's board file">${defs}${g}</svg>`;
}

export function mountBoard(host, { onReset, onUsb }) {
  host.innerHTML = boardSVG();
  const $ = (id) => host.querySelector('#' + id);
  const glows = ['led-on', 'led-l', 'led-tx', 'led-rx'].map((id) => [$(id), $(id + '-die')]);
  const reset = $('reset'), cap = $('reset-cap'), plug = $('usb-plug');
  let plugged = true;

  const press = (e) => { e.preventDefault(); cap.setAttribute('r', '1.05'); reset.classList.add('down'); onReset(true); };
  const release = () => { if (!reset.classList.contains('down')) return; cap.setAttribute('r', '1.25'); reset.classList.remove('down'); onReset(false); };
  reset.addEventListener('pointerdown', press);
  window.addEventListener('pointerup', release);
  reset.addEventListener('keydown', (e) => { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) press(e); });
  reset.addEventListener('keyup', (e) => { if (e.key === ' ' || e.key === 'Enter') release(); });

  const toggle = () => {
    plugged = !plugged;
    plug.classList.toggle('out', !plugged);
    plug.setAttribute('aria-label', plugged ? 'USB cable: plugged in; activate to unplug' : 'USB cable: unplugged; activate to plug in');
    onUsb(plugged);
  };
  plug.addEventListener('click', toggle);
  plug.addEventListener('keydown', (e) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); toggle(); } });

  const sockets = [...host.querySelectorAll('.socket')].map((el) => [el, BOARD.pinmap[el.dataset.pin]]).filter(([, m]) => m);
  return {
    // brightness follows the LED's average current (µA); 4 mA is taken as full brightness, and the eye's
    // response is closer to a square root than to a line (D41)
    setLeds(ua) {
      ua.forEach((v, i) => {
        const k = Math.sqrt(Math.min(1, v / 4000));
        glows[i][0].setAttribute('opacity', (k * 0.95).toFixed(3));
        glows[i][1].setAttribute('opacity', (0.15 + k * 0.85).toFixed(3) * (v > 0 ? 1 : 0));
      });
    },
    // pin levels as bit masks of ports B, C, D; null hides them
    setPins(levels) {
      for (const [el, [port, bit]] of sockets) el.classList.toggle('high', !!levels && !!(levels[port] & (1 << bit)));
    },
    get plugged() { return plugged; },
    setPlugged(on) { if (on !== plugged) toggle(); },
    // parts taken off the board are drawn as a faint ghost of their place
    setRemoved(names) {
      for (const el of host.querySelectorAll('[data-part]')) el.classList.toggle('gone', names.has(el.dataset.part));
    },
  };
}
