// Level 0: the circuit, shared by every I2C display.
// An Arduino Uno and the chosen display module, joined by four jumper wires: GND, VCC (5 V),
// SDA (data) and SCL (clock). A live panel sends one letter at a time and the strip below the view
// shows every bit that travels on SDA and SCL, slowed down so you can watch it; the wires light up
// when they are HIGH and go dark when LOW, and the letter appears on the screen once its last bit lands.
//
// Axes (millimetres): x to the right, y up, z towards you; the table top is y = 0.
import * as THREE from 'three';
import { makePart } from './common.js';
import { tube } from './kit.js';
import { buildUno, socketTop, UNO } from './uno.js';
import { lcdMessages, oledMessages, toSlots, stripSvg, busTime, hex, PCF_BITS, STRIP_CW, STRIP_X0 } from './i2c.js';
import { buildLcdModule } from '../displays/lcd1602-i2c/module.js';
import { buildOledModule } from '../displays/oled13-sh1106/module.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const mat = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.55, metalness: 0, ...o });
const WIRE = { GND: 0x1f2937, VCC: 0xdc2626, SDA: 0x16a34a, SCL: 0xf59e0b };
const UNO_FOR = { GND: 'GND', VCC: '5V', SDA: 'SDA', SCL: 'SCL' };
const SPEEDS = [{ s: 0.25, name: 'very slow' }, { s: 0.09, name: 'slow' }, { s: 0.03, name: 'brisk' }];

export function buildCircuit(state) {
  const group = new THREE.Group();
  const parts = [];
  const add = (obj, opts, parent = group) => { parent.add(obj); const p = makePart(obj, opts); parts.push(p); return obj; };
  const disp = state.display;
  const S = state.circuit = { lib: 'pcf8574', ch: 'A', speed: 1, compact: matchMedia('(max-width: 760px)').matches, ...(state.circuit || {}) };
  const LIFT = 18;

  // ---------- The Uno, flat on the table ----------
  const uno = buildUno();
  const UX = -62, UZ = 6;
  uno.position.set(UX, 0, UZ);
  add(uno, { id: 'uno', info: 'uno', name: 'Arduino Uno R3', explode: V(0, -LIFT * 0.4, 0), labelAnchor: V(-14, UNO.t, 8) });
  // the four sockets used, as parts of their own (children of the Uno)
  for (const k of ['SDA', 'SCL', 'GND', '5V']) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.3, 2.3), mat(k === '5V' ? WIRE.VCC : k === 'GND' ? 0x94a3b8 : WIRE[k], { emissive: k === 'GND' ? 0x94a3b8 : k === '5V' ? WIRE.VCC : WIRE[k], emissiveIntensity: 0.35 }));
    m.position.copy(socketTop(k)).add(V(0, 0.16, 0));
    add(m, { id: `sock${k}`, info: `sock${k}`, name: { SDA: 'SDA socket (= A4)', SCL: 'SCL socket (= A5)', GND: 'GND socket', '5V': '5 V socket' }[k], labelMinExplode: 0.3 }, uno);
  }

  // ---------- The display module, leaning back on a small stand ----------
  const isLcd = disp === 'lcd';
  const mod = isLcd ? buildLcdModule() : buildOledModule();
  const modG = mod.group;
  const tilt = isLcd ? 0.42 : 0.38;
  if (isLcd) modG.position.set(42, 22, -2); else modG.position.set(24, 19, 2);
  modG.rotation.x = -tilt;
  add(modG, {
    id: 'module', info: isLcd ? 'lcdModule' : 'oledModule', name: isLcd ? '16×2 LCD module' : '1.3" OLED module',
    drill: 'module', explode: V(0, LIFT * 0.6, -LIFT * 0.5),
    labelAnchor: isLcd ? V(30, 12, 7) : V(14, 10, 2),
  });
  if (isLcd) add(mod.backpack, { id: 'backpack', info: 'backpack', name: 'I2C backpack (PCF8574)', drill: 'electronics', explode: V(0, 0, -14), labelAnchor: V(2.5, 0.5, -3.6) }, modG);
  add(mod.screen, { id: 'screen', info: isLcd ? 'lcdScreen' : 'oledScreen', name: isLcd ? 'The screen: 16 × 2 characters' : 'The screen: 128 × 64 pixels', drill: 'matrix', labelMinExplode: 0.05 }, modG);

  // ---------- Four jumper wires ----------
  group.updateMatrixWorld(true);
  const wires = {};
  for (const n of ['GND', 'VCC', 'SDA', 'SCL']) {
    const a = uno.localToWorld(socketTop(UNO_FOR[n]).clone());
    const t = mod.pinTips[n];
    const tipW = t.parent.localToWorld(t.pos.clone());
    const dirW = t.parent.localToWorld(t.pos.clone().add(t.dir)).sub(tipW).normalize();
    const out = tipW.clone().addScaledVector(dirW, 7);
    const rise = 10 + { GND: 0, VCC: 3, SDA: 6, SCL: 9 }[n];
    const pts = [a, a.clone().add(V(0, rise, 0)), V((a.x + out.x) / 2, Math.max(a.y, out.y) + rise * 0.9, (a.z + out.z) / 2), out.clone().addScaledVector(dirW, 6), out];
    const g = new THREE.Group();
    const w = tube(pts, 0.6, WIRE[n]);
    w.material.emissive = new THREE.Color(WIRE[n]); w.material.emissiveIntensity = 0;
    g.add(w);
    const sleeveM = mat(0x111111, { roughness: 0.5 });
    const s1 = new THREE.Mesh(new THREE.BoxGeometry(2.4, 6, 2.4), sleeveM); s1.position.copy(a).add(V(0, 3, 0)); g.add(s1);
    // female sleeve over the module's pin
    const s2 = new THREE.Mesh(new THREE.BoxGeometry(2.6, 2.6, 13), sleeveM);
    s2.position.copy(tipW).addScaledVector(dirW, 1.5); s2.lookAt(s2.position.clone().add(dirW)); g.add(s2);
    add(g, { id: `wire${n}`, info: `wire${n}`, name: { GND: 'GND wire (0 V)', VCC: 'VCC wire (5 V)', SDA: 'SDA wire: the data', SCL: 'SCL wire: the clock' }[n], explode: V(0, LIFT, 0), labelAnchor: pts[2].clone() });
    wires[n] = w;
  }

  // ---------- The live bus ----------
  let msgs = [], slots = [], play = -1, acc = 0, lastEv = null, pinByte = null, lastByte = null, colByte = null;
  const evLog = [];
  const sda = wires.SDA.material, scl = wires.SCL.material;
  function idleLines() { sda.emissiveIntensity = 0.45; scl.emissiveIntensity = 0.45; } // both pulled HIGH at rest
  idleLines();
  wires.VCC.material.emissiveIntensity = 0.25;

  function send(kind) {
    if (play >= 0) return;
    if (isLcd) {
      if (kind === 'clear') msgs = lcdMessages(0x01, { lib: S.lib, rs: 0, bl: mod.backlight });
      else { const code = S.ch.charCodeAt(0); msgs = lcdMessages(code, { lib: S.lib, rs: 1, bl: mod.backlight }); }
    } else {
      if (kind === 'clear') { mod.sh.clear(); mod.cursor.page = 0; mod.cursor.x = 0; mod.refresh(); lastEv = { text: 'Cleared at once: 8 pages × 132 bytes = 1 056 bytes of zeros (not animated here; at 400 kHz it takes about 24 ms).' }; renderHud(); renderStrip(); return; }
      if (mod.cursor.x > 122) { mod.cursor.x = 0; mod.cursor.page = (mod.cursor.page + 1) % 8; }
      msgs = oledMessages(S.ch, { page: mod.cursor.page, x: mod.cursor.x });
      mod.cursor.x += 6;
    }
    slots = toSlots(msgs); play = 0; acc = 0; evLog.length = 0; lastEv = null; pinByte = null; colByte = null;
    renderHud(); renderStrip();
  }

  // What the receiver does as each slot ends
  function step(i) {
    const s = slots[i];
    if (!s) return;
    if (s.k === 'bit') { sda.emissiveIntensity = s.v ? 1.1 : 0.0; }
    else if (s.k === 'ack') { sda.emissiveIntensity = 0.0; }
    else if (s.k === 'S') { sda.emissiveIntensity = 0.0; if (!isLcd) mod.sh.begin(); }
    else if (s.k === 'P') { idleLines(); }
    if (s.k === 'ack' && s.done) {
      const by = msgs[s.mi].bytes[s.bi];
      lastByte = { v: by.v, note: by.note };
      if (isLcd) {
        pinByte = by.v;
        const ev = mod.lcd.pins(by.v);
        if (ev) { lastEv = ev; evLog.push(ev.text); if (ev.kind === 'char' || ev.kind === 'cmd') mod.refresh(); }
      } else {
        const ev = mod.sh.byte(by.v); lastEv = ev; if (ev.kind === 'px') { colByte = ev; mod.refresh(); }
      }
      renderHud();
    }
  }

  const update = (dt, viewer) => {
    if (play < 0) return false;
    const per = SPEEDS[S.speed].s;
    acc += dt;
    // SCL: dark while LOW, bright while HIGH (the second half of each bit)
    const frac = acc / per;
    const s = slots[play];
    if (s && (s.k === 'bit' || s.k === 'ack')) scl.emissiveIntensity = frac > 0.45 ? 1.1 : 0.0; else scl.emissiveIntensity = 1.1;
    while (acc >= per && play >= 0) {
      acc -= per; step(play); play++;
      if (play >= slots.length) { play = -1; idleLines(); renderHud(); renderStrip(); viewer.invalidate(); return true; }
      movePlayhead();
    }
    viewer.invalidate();
    return true;
  };

  // ---------- The strip (bottom) ----------
  let stripEl = null;
  function renderStrip() {
    if (!stripEl) return;
    const t = msgs.length ? busTime(msgs) : null;
    stripEl.innerHTML = `<div class="sh"><b>SDA and SCL, bit by bit</b>${t ? `<span>${t.bytes} bytes (address bytes included) · ${t.clocks} clock ticks · ${(t.us / 1000).toFixed(2)} ms at 100 kHz, the Wire library's default</span>` : '<span>Press Send in the panel to watch one letter travel.</span>'}
      <span class="key"><i class="ad"></i>address <i class="rw"></i>R/W <i class="dt"></i>data <i class="ak"></i>ACK from the display · S start · P stop</span></div>
      <div class="sv" id="stripSv">${msgs.length ? stripSvg(msgs, slots, play) : ''}</div>`;
    movePlayhead();
  }
  function movePlayhead() {
    if (!stripEl) return;
    const sv = stripEl.querySelector('#stripSv'); if (!sv) return;
    const ph = sv.querySelector('.ph');
    if (ph) ph.setAttribute('x', STRIP_X0 + Math.max(0, play) * STRIP_CW);
    if (play >= 0) { const x = STRIP_X0 + play * STRIP_CW; if (x > sv.scrollLeft + sv.clientWidth - 120 || x < sv.scrollLeft) sv.scrollLeft = Math.max(0, x - 160); }
  }

  // ---------- The panel (top left) ----------
  let hudEl = null;
  function pinsTable() {
    const b = pinByte;
    return `<div class="pins">${PCF_BITS.map((n, i) => 7 - i).map((bit) => { const on = b !== null && ((b >> bit) & 1); return `<div class="${on ? 'on' : ''}"><small>P${bit}</small><b>${b === null ? '·' : on ? 1 : 0}</b><em>${PCF_BITS[bit]}</em></div>`; }).join('')}</div>`;
  }
  function columnView() {
    const v = colByte ? colByte.v : null;
    let s = '<div class="col8">';
    for (let y = 0; y < 8; y++) s += `<div class="${v !== null && ((v >> y) & 1) ? 'on' : ''}"><small>bit ${y}</small></div>`;
    return s + '</div>';
  }
  function renderHud() {
    if (!hudEl) return;
    const busy = play >= 0;
    const addr = isLcd ? 0x27 : 0x3C;
    hudEl.classList.toggle('compact', !!S.compact);
    hudEl.innerHTML = `
      <div class="bt"><button data-h="fold" title="Fold or unfold this panel">${S.compact ? '▸' : '▾'} THE I2C BUS · LIVE</button><span>address ${hex(addr)}</span></div>
      <div class="brow"><i>Letter</i><input class="ch" maxlength="1" value="${S.ch.replace(/"/g, '&quot;')}" data-h="ch" ${busy ? 'disabled' : ''}><button class="go" data-h="send" ${busy ? 'disabled' : ''}>Send ▸</button><button class="go alt" data-h="clear" ${busy ? 'disabled' : ''}>${isLcd ? 'Clear (cmd 0x01)' : 'Clear'}</button></div>
      ${isLcd ? `<div class="brow"><i>Library</i><select data-h="lib" ${busy ? 'disabled' : ''}><option value="pcf8574" ${S.lib === 'pcf8574' ? 'selected' : ''}>LiquidCrystal_PCF8574</option><option value="i2c" ${S.lib === 'i2c' ? 'selected' : ''}>LiquidCrystal_I2C</option></select></div>` : ''}
      <div class="brow"><i>Speed</i><div class="seg mini">${SPEEDS.map((sp, i) => `<button data-h="sp${i}" class="${S.speed === i ? 'on' : ''}">${sp.name}</button>`).join('')}</div></div>
      ${isLcd ? `<div class="brow"><i>Backlight</i><div class="seg mini"><button data-h="bl1" class="${mod.backlight ? 'on' : ''}">on (P3 = 1)</button><button data-h="bl0" class="${mod.backlight ? '' : 'on'}">off</button></div></div>` : ''}
      <div class="sub2">${isLcd ? 'The PCF8574\'s eight output pins after the last byte:' : 'The last RAM byte: one column of 8 pixels (bit 0 at the top):'}</div>
      ${isLcd ? pinsTable() : `<div class="colrow">${columnView()}<div class="colnote">${colByte ? `page ${colByte.page}, RAM column ${colByte.col}<br><b>${colByte.v.toString(2).padStart(8, '0')}</b><br>panel column ${colByte.col - 2}` : 'Send a letter to see its columns arrive.'}</div></div>`}
      ${lastByte ? `<div class="last"><b>${hex(lastByte.v)}</b> ${lastByte.note}</div>` : ''}
      <div class="verdict">${lastEv ? lastEv.text : isLcd
        ? `Each letter crosses as <b>two halves</b> (high nibble, then low), because only D4–D7 of the LCD are wired. The LCD takes each half when <b>E falls</b>. ${S.lib === 'i2c' ? 'This library sends every pin change as its own message: 6 messages, each with its own address byte.' : 'This library packs both halves into one message of 4 bytes.'}`
        : 'Each byte you send becomes a <b>column of 8 pixels</b>: the OLED\'s memory is arranged in 8 horizontal "pages", each 8 pixels tall. A letter is 5 columns plus a blank one. The first message chooses where; the second carries the pixels.'}</div>`;
    hudEl.querySelectorAll('[data-h]').forEach((el) => {
      const h = el.dataset.h;
      if (h === 'ch') { el.oninput = () => { S.ch = el.value || ' '; }; el.onkeydown = (e) => { e.stopPropagation(); if (e.key === 'Enter') send('char'); }; return; }
      if (h === 'lib') { el.onchange = () => { S.lib = el.value; renderHud(); }; return; }
      el.onclick = () => {
        if (h === 'fold') S.compact = !S.compact;
        else if (h === 'send') { if (!S.ch || S.ch.charCodeAt(0) < 0x20 || S.ch.charCodeAt(0) > 0x7E) { S.ch = 'A'; } send('char'); return; }
        else if (h === 'clear') { send('clear'); return; }
        else if (h.startsWith('sp')) S.speed = +h.slice(2);
        else if (h === 'bl1') mod.setBacklight(true);
        else if (h === 'bl0') mod.setBacklight(false);
        renderHud();
      };
    });
  }

  return {
    group, parts,
    hudShift: 0, frameCenter: V(-8, 14, 0), frameSize: 205, viewDir: V(0.3, 0.62, 1),
    initialExplode: 0,
    init(ui) {
      hudEl = ui.hud.show(); hudEl.classList.add('bus');
      stripEl = ui.strip.show();
      renderHud(); renderStrip();
    },
    stop() { hudEl?.classList.remove('bus'); hudEl = null; stripEl = null; },
    update,
    act() {},
  };
}
