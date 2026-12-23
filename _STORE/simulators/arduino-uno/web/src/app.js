// app.js — the Codespace: an editor, Verify and Upload, the board, the Serial Monitor and the Inspector.
// The board runs in a worker (worker.js); this file only draws, listens and asks.
import { EditorView, basicSetup } from 'codemirror';
import { cpp } from '@codemirror/lang-cpp';
import { EditorState, Compartment } from '@codemirror/state';
import { HighlightStyle, syntaxHighlighting } from '@codemirror/language';
import { setDiagnostics } from '@codemirror/lint';
import { keymap } from '@codemirror/view';
import { tags as t } from '@lezer/highlight';
import { EXAMPLES, OPTIBOOT, COMPILER } from './examples.js';
import { mountBoard } from './board.js';
import { mountBench } from './bench.js';
import { mountLab, LAB_EXAMPLES } from './lab.js';
import { startBoardLoop } from './worker.js';
import { WORKER_SRC, WASM_B64 } from 'virtual:embedded';

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const hex2 = (v) => v.toString(16).toUpperCase().padStart(2, '0');
const hex4 = (v) => v.toString(16).toUpperCase().padStart(4, '0');
const BAUDS = [300, 1200, 2400, 4800, 9600, 19200, 38400, 57600, 74880, 115200, 230400, 250000, 500000, 1000000, 2000000];
const NEW_SKETCH = 'void setup() {\n  // put your setup code here, to run once:\n\n}\n\nvoid loop() {\n  // put your main code here, to run repeatedly:\n\n}\n';

// ---- remembered between visits (this browser only) -----------------------------------------------------
const STORE = 'uno-codespace:v1';
let saved = {};
try { saved = JSON.parse(localStorage.getItem(STORE) || '{}') || {}; } catch { saved = {}; }
const remember = (patch) => { Object.assign(saved, patch); try { localStorage.setItem(STORE, JSON.stringify(saved)); } catch { /* storage refused */ } };

const state = {
  example: EXAMPLES.find((e) => e.id === saved.example) || EXAMPLES[0],
  hexFile: null,            // { name, text, source } when a .hex was opened
  verbose: !!saved.verbose,
  connected: false,
  baud: saved.baud || 9600,
  ending: saved.ending ?? '\\n',
  busy: false,
  helper: null,             // { compiler } when the local helper answers
  tab: 'output',
  uploading: false,
};

// ---- the editor -----------------------------------------------------------------------------------------
const highlight = HighlightStyle.define([
  { tag: [t.keyword, t.controlKeyword, t.modifier], color: 'var(--cm-key)' },
  { tag: [t.typeName, t.standard(t.typeName)], color: 'var(--cm-type)' },
  { tag: [t.number, t.bool], color: 'var(--cm-num)' },
  { tag: [t.string, t.character], color: 'var(--cm-str)' },
  { tag: [t.comment, t.lineComment, t.blockComment], color: 'var(--cm-com)', fontStyle: 'italic' },
  { tag: [t.processingInstruction, t.macroName], color: 'var(--cm-pre)' },
  { tag: [t.function(t.variableName)], color: 'var(--cm-fn)' },
  { tag: [t.operator, t.punctuation], color: 'var(--cm-punct)' },
]);
const theme = EditorView.theme({
  '&': { height: '100%', fontSize: '13.5px', backgroundColor: 'var(--panel)', color: 'var(--ink)' },
  '.cm-scroller': { fontFamily: 'var(--mono)', lineHeight: '1.6' },
  '.cm-gutters': { backgroundColor: 'var(--panel)', color: 'var(--muted)', border: 'none' },
  '.cm-activeLine': { backgroundColor: 'color-mix(in srgb, var(--mask) 6%, transparent)' },
  '.cm-activeLineGutter': { backgroundColor: 'transparent', color: 'var(--ink)' },
  '.cm-cursor': { borderLeftColor: 'var(--mask)', borderLeftWidth: '2px' },
  '&.cm-focused .cm-selectionBackground, .cm-selectionBackground, ::selection': { backgroundColor: 'color-mix(in srgb, var(--mask) 22%, transparent) !important' },
  '.cm-content': { padding: '12px 0' },
  '.cm-foldGutter span': { color: 'var(--line)' },
  '.cm-tooltip': { backgroundColor: 'var(--panel)', border: '1px solid var(--line)', borderRadius: '8px' },
  '.cm-diagnostic-error': { borderLeftColor: 'var(--red)' },
});
const editable = new Compartment();
const view = new EditorView({
  parent: $('editor-pane'),
  state: EditorState.create({
    doc: saved.source ?? state.example.source,
    extensions: [basicSetup, cpp(), theme, syntaxHighlighting(highlight), editable.of([]),
      keymap.of([{ key: 'Mod-r', run: () => { verify(); return true; } }, { key: 'Mod-u', run: () => { upload(); return true; } }]),
      EditorView.updateListener.of((u) => { if (u.docChanged) { remember({ source: u.state.doc.toString() }); refreshTitle(); } })],
  }),
});
const source = () => view.state.doc.toString();
const document_style = document.createElement('style');
document_style.textContent = `:root{--cm-key:light-dark(#0b6f77,#5cd0d6);--cm-type:light-dark(#7a4d00,#e8b45c);--cm-num:light-dark(#9a3412,#ff9e7a);
  --cm-str:light-dark(#2f6b1f,#9bd47e);--cm-com:light-dark(#7b8a8e,#6f8186);--cm-pre:light-dark(#6d28d9,#c4a5ff);--cm-fn:light-dark(#0f4c81,#8cc4ff);--cm-punct:light-dark(#47575c,#a7b6ba)}`;
document.head.append(document_style);

function refreshTitle() {
  const s = source();
  const ex = EXAMPLES.find((e) => e.source === s);
  if (ex) state.example = ex;
  const fromHex = state.hexFile && state.hexFile.source === s;
  $('sketch-title').textContent = fromHex ? state.hexFile.name : (ex ? ex.title : (state.example ? state.example.title : 'sketch'));
  $('sketch-dirty').hidden = !!ex || fromHex;
  remember({ example: state.example?.id });
}

// ---- output ---------------------------------------------------------------------------------------------
const out = $('output');
function say(text, cls = '') {
  const span = document.createElement('span');
  if (cls) span.className = cls;
  span.textContent = text.endsWith('\n') ? text : text + '\n';
  out.append(span);
  out.scrollTop = out.scrollHeight;
}
function sayErrors(text) {
  const diags = [];
  for (const line of text.split('\n')) {
    const m = line.match(/^(?:.*\/)?sketch\.ino:(\d+):(\d+):\s*(fatal error|error|warning|note):\s*(.*)$/);
    const span = document.createElement('span');
    if (m) {
      const ln = +m[1], col = +m[2];
      const a = document.createElement('a');
      a.textContent = `line ${ln}`;
      a.onclick = () => jumpTo(ln, col);
      span.className = m[3].includes('error') ? 'err' : 'dim';
      span.append(a, document.createTextNode(`: ${m[3]}: ${m[4]}\n`));
      if (m[3].includes('error') && ln <= view.state.doc.lines) {
        const l = view.state.doc.line(ln);
        const from = Math.min(l.from + col - 1, l.to);
        diags.push({ from, to: Math.max(from + 1, l.to), severity: 'error', message: m[4] });
      }
    } else { span.className = /^(?:.*\/)?sketch\.ino: In /.test(line) || !line.trim() ? 'dim' : 'err'; span.textContent = line + '\n'; }
    out.append(span);
  }
  view.dispatch(setDiagnostics(view.state, diags));
  out.scrollTop = out.scrollHeight;
}
function jumpTo(line, col) {
  showTab('sketch-if-narrow');
  const l = view.state.doc.line(Math.min(line, view.state.doc.lines));
  view.dispatch({ selection: { anchor: Math.min(l.from + col - 1, l.to) }, scrollIntoView: true });
  view.focus();
}

// ---- status ---------------------------------------------------------------------------------------------
function status(text, kind = '') {
  $('status-text').textContent = text;
  $('status').className = 'status ' + kind;
}

// ---- the board and its worker ---------------------------------------------------------------------------
let post;
const board = mountBoard($('board'), {
  onReset: (pressed) => post({ type: 'reset', pressed }),
  onUsb: (on) => {
    post({ type: 'usb', on });
    bench?.setPower(on, $('jack').checked); $('bench-usb').checked = on; $('lab-usb').checked = on;
    if (!on && state.connected) setConnected(false, true);
    status(on ? 'Running' : 'Unplugged: the board has no power', on ? '' : 'off');
  },
});

function wasmBytes() {
  const bin = atob(WASM_B64);
  const b = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) b[i] = bin.charCodeAt(i);
  return b;
}

function startBoard() {
  const first = { type: 'init', wasm: wasmBytes(), optiboot: OPTIBOOT, sketch: saved.boardHex || EXAMPLES[0].hex };
  try {
    const url = URL.createObjectURL(new Blob([WORKER_SRC], { type: 'text/javascript' }));
    const w = new Worker(url);
    w.onmessage = (e) => onFrame(e.data);
    w.onerror = (e) => { e.preventDefault(); w.terminate(); inPage(first); };
    post = (m) => w.postMessage(m);
    post(first);
  } catch { inPage(first); }
}
function inPage(first) {                       // where workers are refused: the same loop, on this thread
  const handle = startBoardLoop((m) => onFrame(m));
  post = (m) => handle(m);
  post(first);
}

let lastLeds = [0, 0, 0, 0], frames = 0;
function onFrame(m) {
  if (m.type === 'ready') { status('Running'); lab.send(); return; }
  if (m.type === 'lab-loaded') { lab.loaded(m.n); return; }
  if (m.type === 'lab-reset') { lab.send(); return; }
  if (m.type === 'parts') { state.parts = m.parts; renderParts(); renderTray(); return; }
  if (m.type === 'meter') { showReading(m.reading, m.id); return; }
  if (m.type === 'upload-refused') { finishUpload(false, 'The file is not valid Intel HEX, or it does not fit in the flash.'); return; }
  if (m.type !== 'frame') return;
  frames++;
  board.setLeds(m.leds); lastLeds = m.leds;
  if (bench && state.view === 'bench') bench.setLeds(m.leds);
  if (m.rails) state.rails = m.rails;
  if (m.lab) { labHooks.pinsInLab = m.labPins || 0; lab.setReport(m.lab); if (frames % 15 === 0 && m.labStats) $('lab-stat').textContent = `${m.labStats[0]} solves, ${m.labStats[1]} time steps${m.labStats[2] ? `, ${m.labStats[2]} not settled` : ''}`; }
  if (m.serial) monitorAppend(m.serial);
  if (m.upload) uploadProgress(m.upload);
  if (m.inspect) renderInspector(m.inspect);
  if (m.rails && state.tab === 'parts' && frames % 6 === 0) renderRails(m.rails);
  if (!state.uploading && board.plugged && frames % 15 === 0) {
    if (m.paused) status('Paused', 'off');
    else if (m.rate < 0.95 * speed()) status(`Running at ${(m.rate * 100).toFixed(0)} % of real time (this device is slower than the board)`, 'busy');
    else status(speed() === 1 ? 'Running' : `Running at ${speed() === 0.1 ? 'one tenth' : 'one hundredth'} of real time`);
  }
}
const speed = () => +$('speed').value;

// ---- Verify and Upload ----------------------------------------------------------------------------------
function token() { return document.querySelector('meta[name=codespace-token]')?.content || ''; }

async function compile() {
  const s = source();
  if (state.helper) {
    const r = await fetch('/api/compile', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Codespace-Token': token() },
                                            body: JSON.stringify({ source: s }) });
    const j = await r.json();
    if (!j.ok) return { ok: false, errors: j.errors || 'The helper could not compile the sketch.' };
    return { ok: true, hex: j.hex, message: j.message, how: `avr-gcc ${j.compiler} on this computer` };
  }
  const ex = EXAMPLES.find((e) => e.source === s);
  if (ex) return { ok: true, hex: ex.hex, message: ex.message, how: `compiled in advance with avr-gcc ${COMPILER}` };
  if (state.hexFile && state.hexFile.source === s) return { ok: true, hex: state.hexFile.text, message: `${state.hexFile.name}: ready to upload as it is.`, how: 'a .hex file' };
  return { ok: false, local: true };
}

function noCompiler() {
  say('This page cannot compile code on its own.', 'err');
  say('The examples, unchanged, and any .hex file you open still upload. To compile your own code, start the helper on your laptop:', 'dim');
  say('    cd ~/Documents/Unveiling_AI/simulators/arduino-uno\n    python3 tools/codespace_helper.py');
  say('then open http://127.0.0.1:8080 in your browser.', 'dim');
}

async function verify() {
  if (state.busy) return;
  setBusy(true, 'verify');
  showTab('output');
  view.dispatch(setDiagnostics(view.state, []));
  say('Compiling sketch...', 'dim');
  try {
    const r = await compile();
    if (r.ok) { say(r.message); say(`Done compiling (${r.how}).`, 'ok'); }
    else if (r.local) noCompiler();
    else { sayErrors(r.errors); say('Compilation failed.', 'err'); }
    return r;
  } catch (e) {
    say(`The helper did not answer (${e.message}). Is it still running?`, 'err');
    return { ok: false };
  } finally { setBusy(false); }
}

let monitorBaudDuringUpload = 0;
async function upload() {
  if (state.busy) return;
  if (!board.plugged) { showTab('output'); say('The board is unplugged. Click the USB plug to connect it first.', 'err'); return; }
  setBusy(true, 'upload');
  showTab('output');
  view.dispatch(setDiagnostics(view.state, []));
  say('Compiling sketch...', 'dim');
  let r;
  try { r = await compile(); } catch (e) { say(`The helper did not answer (${e.message}). Is it still running?`, 'err'); setBusy(false); return; }
  if (!r.ok) { if (r.local) noCompiler(); else { sayErrors(r.errors); say('Compilation failed.', 'err'); } setBusy(false); return; }
  say(r.message);
  say('Uploading...', 'dim');
  state.uploading = true;
  remember({ boardHex: r.hex });
  monitorBaudDuringUpload = state.connected ? state.baud : 0;
  $('upload-meter').hidden = false;
  post({ type: 'upload', hex: r.hex, verbose: state.verbose, monitorBaud: monitorBaudDuringUpload });
}

function uploadProgress(u) {
  if (u.log && (state.verbose || u.status === 'failed')) say(u.log.replace(/\n+$/, ''), u.status === 'failed' ? 'err' : 'dim');
  if (u.status === 'running') {
    const pct = Math.round(u.progress * 100);
    const what = u.phaseName.charAt(0).toLowerCase() + u.phaseName.slice(1);
    status(u.phase >= 3 && u.phase <= 4 ? `Uploading: ${what}, ${pct} %` : `Uploading: ${what}`, 'busy');
    const whole = u.phase < 3 ? 0.04 * u.phase : u.phase === 3 ? 0.12 + 0.55 * u.progress : 0.67 + 0.33 * u.progress;
    $('upload-meter').firstElementChild.style.width = `${Math.round(whole * 100)}%`;
    return;
  }
  finishUpload(u.status === 'ok', null, u.ms);
}
function finishUpload(ok, why, ms) {
  if (!state.uploading) return;
  state.uploading = false;
  $('upload-meter').hidden = true;
  $('upload-meter').firstElementChild.style.width = '0';
  if (ok) { say(`Done uploading (${(ms / 1000).toFixed(1)} s).`, 'ok'); status('Running'); }
  else {
    if (why) say(why, 'err');
    say('Upload failed. avrdude could not finish: see the lines above.', 'err');
    status('The last upload failed', 'bad');
  }
  if (monitorBaudDuringUpload) monitorAppend(new TextEncoder().encode(''));
  setBusy(false);
}

function setBusy(on, which) {
  state.busy = on;
  $('verify').disabled = on; $('upload').disabled = on;
  $('verify').classList.toggle('busy', on && which === 'verify');
  $('upload').classList.toggle('busy', on && which === 'upload');
}
$('verify').onclick = verify;
$('upload').onclick = upload;
document.addEventListener('keydown', (e) => {
  if ((e.ctrlKey || e.metaKey) && (e.key === 'r' || e.key === 'u')) { e.preventDefault(); (e.key === 'r' ? verify : upload)(); }
});

// ---- the sketch menu ------------------------------------------------------------------------------------
const menu = $('menu');
function openMenu() {
  let h = '';
  let group = '';
  for (const e of EXAMPLES) {
    if (e.group !== group) { group = e.group; h += `<h4>${esc(group)}</h4>`; }
    h += `<button role="menuitem" data-ex="${esc(e.id)}">${esc(e.title)}</button>`;
  }
  h += '<hr>';
  h += '<button role="menuitem" data-act="new">New sketch</button>';
  h += '<button role="menuitem" data-act="hex">Open a .hex file...</button>';
  h += `<button role="menuitem" data-act="verbose" class="check ${state.verbose ? 'on' : ''}">Show every avrdude message during upload</button>`;
  h += '<button role="menuitem" data-act="factory">Put the board back as it left the factory</button>';
  menu.innerHTML = h;
  menu.hidden = false;
  $('sketch-name').setAttribute('aria-expanded', 'true');
  menu.querySelector('button').focus();
}
function closeMenu() { menu.hidden = true; menu.style.left = menu.style.top = ''; $('sketch-name').setAttribute('aria-expanded', 'false'); }
$('sketch-name').onclick = (e) => { e.stopPropagation(); menu.hidden ? openMenu() : closeMenu(); };
document.addEventListener('click', (e) => { if (!menu.hidden && !menu.contains(e.target)) closeMenu(); });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !menu.hidden) { closeMenu(); $('sketch-name').focus(); } });
menu.onclick = (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  if (b.dataset.ex) {
    const ex = EXAMPLES.find((x) => x.id === b.dataset.ex);
    setSource(ex.source); state.example = ex; state.hexFile = null; refreshTitle();
    if (ex.baud) { state.baud = ex.baud; $('baud').value = ex.baud; remember({ baud: ex.baud }); if (state.connected) post({ type: 'port-baud', baud: ex.baud }); }
    say(`Opened the example "${ex.title}". Upload it to run it on the board.`, 'dim');
  } else if (b.dataset.act === 'new') {
    setSource(NEW_SKETCH); state.hexFile = null; state.example = null; refreshTitle(); $('sketch-title').textContent = 'sketch';
  } else if (b.dataset.act === 'hex') { $('hex-file').click(); }
  else if (b.dataset.act === 'verbose') { state.verbose = !state.verbose; remember({ verbose: state.verbose }); }
  else if (b.dataset.act === 'factory') {
    post({ type: 'factory', optiboot: OPTIBOOT, sketch: EXAMPLES[0].hex }); remember({ boardHex: null });
    say('The board is as it left the factory: Optiboot, with Blink.', 'dim');
  }
  closeMenu();
};
function setSource(text) { view.dispatch({ changes: { from: 0, to: view.state.doc.length, insert: text } }); }
$('hex-file').onchange = async () => {
  const f = $('hex-file').files[0];
  if (!f) return;
  const text = await f.text();
  const src = `// ${f.name}\n// A compiled program (Intel HEX, ${text.length} characters). Upload sends it to the board as it is.\n`;
  state.hexFile = { name: f.name, text, source: src };
  setSource(src); refreshTitle();
  $('hex-file').value = '';
  showTab('output'); say(`Opened ${f.name}. Press Upload to send it to the board.`, 'dim');
};

// ---- tabs -----------------------------------------------------------------------------------------------
function showTab(name) {
  const narrow = matchMedia('(max-width: 980px)').matches;
  if (name === 'sketch-if-narrow') { if (!narrow) return; name = 'sketch'; }
  if (name === 'sketch' && !narrow) name = 'output';
  state.tab = name;
  for (const b of document.querySelectorAll('.tabs button')) b.setAttribute('aria-selected', String(b.dataset.tab === name));
  for (const id of ['output', 'serial', 'inspector', 'parts', 'bench', 'lab']) $('tab-' + id).hidden = id !== name;
  document.body.classList.toggle('show-sketch', name === 'sketch');
  post?.({ type: 'inspect', on: name === 'inspector' });
  board.setPins(null);
  if (name === 'serial') $('serial-dot').hidden = true;
  if (name === 'sketch') view.requestMeasure();
}
for (const b of document.querySelectorAll('.tabs button')) b.onclick = () => {
  showTab(b.dataset.tab);
  if (b.dataset.tab === 'serial' && !state.connected && board.plugged && !saved.monitorTouched) setConnected(true);
};

// ---- the Serial Monitor ---------------------------------------------------------------------------------
const mon = $('monitor');
let monText = '', monDecoder = new TextDecoder();
$('baud').innerHTML = BAUDS.map((b) => `<option value="${b}">${b} baud</option>`).join('');
$('baud').value = state.baud;
$('ending').value = state.ending;
function setConnected(on, quietly) {
  state.connected = on;
  $('connect').checked = on;
  if (on) { post({ type: 'port-open', baud: state.baud }); monDecoder = new TextDecoder(); }
  else post({ type: 'port-close' });
  if (!quietly) $('monitor-hint').textContent = on
    ? `Connected at ${state.baud} baud. Opening the port restarted the board, as on a real Uno.`
    : 'Not connected. Connecting opens the board\'s serial port, which restarts the sketch.';
}
$('connect').onchange = () => { remember({ monitorTouched: true }); setConnected($('connect').checked); };
$('baud').onchange = () => { state.baud = +$('baud').value; remember({ baud: state.baud }); if (state.connected) post({ type: 'port-baud', baud: state.baud }); };
$('ending').onchange = () => { state.ending = $('ending').value; remember({ ending: state.ending }); };
$('clear').onclick = () => { monText = ''; mon.textContent = ''; };
$('send-form').onsubmit = (e) => {
  e.preventDefault();
  if (!state.connected) { setConnected(true); }
  const text = $('send-text').value + state.ending.replace(/\\n/g, '\n').replace(/\\r/g, '\r');
  post({ type: 'port-write', bytes: new TextEncoder().encode(text) });
  $('send-text').value = '';
};
let monPending = '', monTimer = 0;
function monitorAppend(bytes) {
  monPending += monDecoder.decode(bytes, { stream: true });
  if (state.tab !== 'serial' && bytes.length) $('serial-dot').hidden = false;
  if (monTimer) return;
  monTimer = requestAnimationFrame(() => {
    monTimer = 0;
    const atEnd = mon.scrollTop + mon.clientHeight >= mon.scrollHeight - 30;
    monText += monPending; monPending = '';
    if (monText.length > 200000) monText = monText.slice(-150000);
    mon.textContent = monText;
    if (atEnd) mon.scrollTop = mon.scrollHeight;
  });
}

// ---- the Inspector --------------------------------------------------------------------------------------
const IO = [
  ['Port B (pins 8 to 13)', [['PINB', 0x23], ['DDRB', 0x24], ['PORTB', 0x25]]],
  ['Port C (A0 to A5)', [['PINC', 0x26], ['DDRC', 0x27], ['PORTC', 0x28]]],
  ['Port D (pins 0 to 7)', [['PIND', 0x29], ['DDRD', 0x2a], ['PORTD', 0x2b]]],
  ['Timer/Counter 0', [['TCCR0A', 0x44], ['TCCR0B', 0x45], ['TCNT0', 0x46], ['OCR0A', 0x47], ['OCR0B', 0x48], ['TIMSK0', 0x6e], ['TIFR0', 0x35]]],
  ['Timer/Counter 1 (16 bits)', [['TCCR1A', 0x80], ['TCCR1B', 0x81], ['TCNT1', 0x84, 2], ['OCR1A', 0x88, 2], ['OCR1B', 0x8a, 2], ['ICR1', 0x86, 2], ['TIMSK1', 0x6f], ['TIFR1', 0x36]]],
  ['Timer/Counter 2', [['TCCR2A', 0xb0], ['TCCR2B', 0xb1], ['TCNT2', 0xb2], ['OCR2A', 0xb3], ['OCR2B', 0xb4], ['TIMSK2', 0x70], ['TIFR2', 0x37]]],
  ['USART0 (serial)', [['UCSR0A', 0xc0], ['UCSR0B', 0xc1], ['UCSR0C', 0xc2], ['UBRR0', 0xc4, 2], ['UDR0', 0xc6]]],
  ['ADC and comparator', [['ADMUX', 0x7c], ['ADCSRA', 0x7a], ['ADCSRB', 0x7b], ['ADC', 0x78, 2], ['ACSR', 0x50]]],
  ['SPI and TWI (I2C)', [['SPCR', 0x4c], ['SPSR', 0x4d], ['SPDR', 0x4e], ['TWBR', 0xb8], ['TWSR', 0xb9], ['TWCR', 0xbc], ['TWDR', 0xbb]]],
  ['Interrupts, EEPROM, system', [['EIMSK', 0x3d], ['EICRA', 0x69], ['PCICR', 0x68], ['EECR', 0x3f], ['EEAR', 0x41, 2], ['MCUSR', 0x54], ['SMCR', 0x53], ['WDTCSR', 0x60], ['CLKPR', 0x61], ['PRR', 0x64]]],
];
const DIAG = {
  1: 'An instruction word the ATmega328P does not have was met',
  2: 'An instruction whose result the AVR instruction set leaves undefined was run',
  3: 'A read or write above the end of SRAM (0x08FF)',
  4: 'A peripheral was switched on that this simulator does not model yet',
  5: 'The program read the flash while the chip was writing to it',
  6: 'SPM was run outside the boot loader section, where it has no effect',
  7: 'A write to the flash was refused by the lock bits',
  8: 'A read of the boot section was refused by the lock bits',
  9: 'RESET was low for less than 2.5 us: too short to be sure of a reset',
  10: 'The chip drove a pin against something outside driving it the other way',
  11: 'The program read an input with nothing connected and no pull-up: on a real board its value is unpredictable',
  12: 'The stack grew down past the start of SRAM: it is overwriting variables',
  13: 'The chip was used outside the conditions its data sheet guarantees',
  14: 'A setting was used that cannot work on this board, or is reserved',
};
const STATE = ['running', 'sleeping', 'held in reset', 'halted while writing its flash', 'stopped at BREAK'];
const PINS = [...Array(8)].map((_, i) => [`D${i}`, 2, i]).concat([...Array(6)].map((_, i) => [`D${8 + i}`, 0, i]), [...Array(6)].map((_, i) => [`A${i}`, 1, i]));
let prev = null, memView = 'stack';

function renderInspector(s) {
  const d = s.data, p = prev?.data;
  const ch = (a, n = 1) => p && [...Array(n)].some((_, k) => p[a + k] !== d[a + k]) ? ' class="changed"' : '';
  const sp = d[0x5d] | (d[0x5e] << 8), sreg = d[0x5f];
  const secs = s.cycles / 16e6;
  let h = '';
  h += `<div class="card"><h3>Processor</h3><dl class="kv">
    <dt>State</dt><dd>${STATE[s.state] || s.state}</dd>
    <dt>Time</dt><dd>${secs.toFixed(6)} s (${Math.round(s.cycles).toLocaleString('en')} cycles)</dd>
    <dt>PC</dt><dd>0x${hex4(s.pc)} (byte 0x${hex4(s.pc * 2)}), opcode ${hex4(s.opcode)}</dd>
    <dt>SP</dt><dd${ch(0x5d, 2)}>0x${hex4(sp)}  (${0x8ff - sp} bytes of stack in use)</dd>
    <dt>SREG</dt><dd><span class="flags">${'ITHSVNZC'.split('').map((f, i) => `<span class="${sreg & (0x80 >> i) ? 'on' : ''}" title="${f}">${f}</span>`).join('')}</span></dd>
    <dt>RESET pin</dt><dd>${s.resetVolts.toFixed(2)} V</dd></dl></div>`;
  h += `<div class="card"><h3>Registers r0 to r31</h3><div class="regs">${[...Array(32)].map((_, i) => `<span${ch(i)}><small>r${i}</small>${hex2(d[i])}</span>`).join('')}</div>
    <p class="muted" style="margin:8px 0 0;font-size:12px">X = r27:r26 = 0x${hex4(d[26] | d[27] << 8)}, Y = r29:r28 = 0x${hex4(d[28] | d[29] << 8)}, Z = r31:r30 = 0x${hex4(d[30] | d[31] << 8)}</p></div>`;
  h += `<div class="card"><h3>Pins</h3><div class="pins">${PINS.map(([n, port, bit]) => {
      const ddr = d[0x24 + port * 3], prt = d[0x25 + port * 3];
      const mode = ddr & (1 << bit) ? 'out' : prt & (1 << bit) ? 'pull-up' : 'in';
      const high = s.pins[port] & (1 << bit);
      return `<span class="pin ${high ? 'high' : ''}" title="${n}: ${mode}, ${high ? 'high' : 'low'}"><i></i>${n}<em>${mode}</em></span>`;
    }).join('')}</div></div>`;
  h += `<div class="card"><h3>Input and output registers</h3><table class="io">${IO.map(([g, regs]) => `<tr><td class="grp" colspan="3">${esc(g)}</td></tr>` +
      regs.map(([n, a, w]) => {
        const v = w === 2 ? d[a] | (d[a + 1] << 8) : d[a];
        return `<tr${ch(a, w || 1)}><td>${n} <span class="addr">0x${hex2(a)}</span></td><td>0x${w === 2 ? hex4(v) : hex2(v)}</td><td>${w === 2 ? v : v.toString(2).padStart(8, '0')}</td></tr>`;
      }).join('')).join('')}</table></div>`;
  const dump = (bytes, base, from, to, mark) => {
    let t = '';
    for (let a = from; a < to; a += 16) {
      t += `${hex4(base + a)}  `;
      for (let k = 0; k < 16; k++) { const v = hex2(bytes[a + k]); t += base + a + k === mark ? `<b>${v}</b> ` : v + ' '; }
      t += ' ' + [...bytes.slice(a, a + 16)].map((c) => (c >= 32 && c < 127 ? esc(String.fromCharCode(c)) : '.')).join('') + '\n';
    }
    return t;
  };
  let mem;
  if (memView === 'eeprom') mem = dump(s.eeprom, 0, 0, 256, -1) + '<span class="muted">(first 256 of 1024 bytes)</span>';
  else if (memView === 'sram') mem = dump(d, 0, 0x100, 0x900, sp);
  else { const from = Math.max(0x100, (sp & ~15) - 16); mem = dump(d, 0, from, 0x900, sp); }
  h += `<div class="card wide"><h3>Memory</h3><div class="row" style="padding:0 0 6px">
      <label class="field">Show <select id="memview"><option value="stack">The stack (SP to the end of SRAM)</option><option value="sram">All 2048 bytes of SRAM</option><option value="eeprom">EEPROM</option></select></label>
      <span class="muted" style="font-size:12px">The highlighted byte is where SP points: the next byte the stack will use.</span></div><pre class="dump">${mem}</pre></div>`;
  h += `<div class="card wide"><h3>Notes from the simulator</h3>${s.diags.length ? `<ul class="notes">${s.diags.slice().reverse().map((g) =>
      `<li>${esc(DIAG[g.code] || 'Diagnostic ' + g.code)} <span class="muted">(at ${(g.cycle / 16e6).toFixed(6)} s, PC 0x${hex4(g.pc)})</span></li>`).join('')}</ul>`
    : '<p class="muted" style="margin:0;font-size:13px">Nothing unusual so far. When the program does something a real chip would not forgive, it is explained here.</p>'}
    <p class="muted" style="margin:8px 0 0;font-size:12px">Serial line: ${s.serial[0]} bytes to the ATmega328P, ${s.serial[1]} to the computer, ${s.serial[2]} framing errors.</p></div>`;
  const keepScroll = $('inspector').scrollTop;
  $('inspector').innerHTML = h;
  $('inspector').scrollTop = keepScroll;
  $('memview').value = memView;
  $('memview').onchange = (e) => { memView = e.target.value; prev = null; };
  board.setPins(s.pins);
  prev = s;
}
$('run').onclick = () => {
  const pause = $('run').textContent === 'Pause';
  post({ type: 'pause', on: pause });
  $('run').textContent = pause ? 'Run' : 'Pause';
  $('step').disabled = !pause;
};
$('step').onclick = () => post({ type: 'step' });
$('speed').onchange = () => post({ type: 'speed', speed: speed() });

// ---- Parts (Phase 3a): take any part off the board ---------------------------------------------------------
const PART_INFO = {
  X2: ['Power and USB', 'USB socket'], F1: ['Power and USB', 'Resettable fuse on the USB supply, 500 mA'],
  T1: ['Power and USB', 'P-channel MOSFET: puts USB power on the 5 V rail'],
  U5: ['Power and USB', 'Dual op-amp: chooses USB or the jack, and drives the L LED'],
  X1: ['Power and USB', 'Power jack'], D1: ['Power and USB', 'Diode against a reversed adapter'],
  U1: ['Power and USB', '5 V regulator, fed from the jack'], U2: ['Power and USB', '3.3 V regulator'],
  PC1: ['Power and USB', '47 µF on VIN'], PC2: ['Power and USB', '47 µF on 5 V'],
  C1: ['Power and USB', '100 nF on 5 V'], C2: ['Power and USB', '100 nF on 5 V'], C6: ['Power and USB', '100 nF on 5 V'],
  C7: ['Power and USB', '100 nF on 5 V'], C3: ['Power and USB', '1 µF on 3.3 V'],
  U3: ['USB bridge', 'ATmega16U2: USB to serial'], Y1: ['USB bridge', '16 MHz crystal for the 16U2'],
  C9: ['USB bridge', '22 pF crystal load'], C11: ['USB bridge', '22 pF crystal load'], R1: ['USB bridge', '1 MΩ across the crystal'],
  C8: ['USB bridge', '1 µF on the 16U2\'s UCAP'], RN3: ['USB bridge', '22 Ω on the USB data lines'],
  Z1: ['USB bridge', 'ESD protector on D+'], Z2: ['USB bridge', 'ESD protector on D−'], L1: ['USB bridge', 'Ferrite bead on the USB shield'],
  GROUND: ['USB bridge', 'Solder jumper: USB ground to the board\'s ground'], D3: ['USB bridge', 'Clamp on the 16U2\'s reset'],
  ZU4: ['Main chip', 'ATmega328P, in its socket'], Y2: ['Main chip', '16 MHz resonator for the 328P'],
  R2: ['Main chip', '1 MΩ across the resonator'], L2: ['Main chip', '10 µH filter for AVCC'], C10: ['Main chip', '100 nF on AVCC'],
  C4: ['Main chip', '100 nF on AREF'],
  C5: ['Reset', 'Auto-reset: carries DTR\'s edge to RESET'], D2: ['Reset', 'Clamp on RESET'], RESET: ['Reset', 'RESET button'],
  RN1: ['Reset', '4 × 10 kΩ: reset pull-ups and the VIN divider'],
  RN2: ['Lights and lines', '4 × 1 kΩ: L, TX and RX LEDs, and DTR to ground'],
  RN4: ['Lights and lines', '4 × 1 kΩ: the serial lines and the ON LED'],
  ON: ['Lights and lines', 'ON LED (green)'], L: ['Lights and lines', 'L LED, pin 13'], TX: ['Lights and lines', 'TX LED'],
  RX: ['Lights and lines', 'RX LED'],
};
function renderParts() {
  const parts = state.parts || [];
  board.setRemoved(new Set(parts.filter((p) => !p.present).map((p) => p.name)));
  const groups = {};
  for (const p of parts) { const g = (PART_INFO[p.name] || ['Other'])[0]; (groups[g] = groups[g] || []).push(p); }
  let h = '';
  for (const g of ['Power and USB', 'USB bridge', 'Main chip', 'Reset', 'Lights and lines', 'Other']) {
    if (!groups[g]) continue;
    h += `<h4>${esc(g)}</h4>`;
    for (const p of groups[g]) h += `<div class="part ${p.present ? '' : 'off'}"><b>${esc(p.name)}</b><span>${esc((PART_INFO[p.name] || ['', ''])[1])}</span>
      <label class="switch" title="${p.present ? 'On the board: switch off to remove it' : 'Removed: switch on to put it back'}"><input type="checkbox" data-part="${p.id}" ${p.present ? 'checked' : ''}><span></span></label></div>`;
  }
  $('parts').innerHTML = h;
}
$('parts').onchange = (e) => {
  const id = e.target.dataset.part;
  if (id === undefined) return;
  post({ type: 'part', id: +id, present: e.target.checked });
  const name = (state.parts || []).find((p) => p.id === +id)?.name;
  say(`${name} ${e.target.checked ? 'put back on' : 'taken off'} the board.`, 'dim');
};
function setJack(on) {
  $('jack').checked = on; $('bench-jack').checked = on;
  post({ type: 'jack', plugged: on, volts: 9 });
  bench?.setPower(board.plugged, on);
}
$('jack').onchange = () => setJack($('jack').checked);
function renderRails(r) {
  const f = (v) => (Math.abs(v) < 0.0005 ? 0 : v).toFixed(3);
  $('rails').innerHTML = `5V <b>${f(r[0])}</b> · USB <b>${f(r[1])}</b> · 3.3V <b>${f(r[2])}</b> · VIN <b>${f(r[3])}</b> · RESET <b>${f(r[4])}</b> V · port ${r[6] ? '<b>present</b>' : '<b>absent</b>'}`;
}

// ---- the Bench (Phase 3b): the board in 3D, with tools -----------------------------------------------------
let bench = null;
const TOOL_HELP = {
  hand: 'Drag a part, or the board, to carry it about the table; drop a loose part on its glowing outline to seat it. R turns what you hold, F flips it over. ' +
    'Hold RESET to restart the chip; click a plug to pull it out or push it in. Drag the empty table to look around; right-click for every tool.',
  iron: 'Press and hold on a part, or on its joints, until the solder melts: it comes off the board and out of the circuit. ' +
    'Hold it on a seated part to solder it back. The wrong tool for a part says why.',
  air: 'Press and hold over a part until the solder underneath melts: the only way to lift a chip whose pads are hidden beneath it, like the 16U2.',
  extractor: 'Press and hold on the ATmega328P to rock it out of its socket. To put it back, carry it to the socket with the Hand, pin 1 at the notch.',
  acid: 'Press and hold on a chip in black epoxy to dissolve the epoxy and bare the silicon die. It is one way: only "Start over" undoes it. ' +
    'In real life this is fuming nitric acid in a fume cupboard.',
  meter: 'Put the probes on pads, pins or header sockets: the red probe first, then the black. The meter is part of the circuit while it measures ' +
    '(10 MΩ on volts; 1.0 V behind the range resistor on ohms).',
  loupe: 'Click anything to come close to it. "My view" brings the board back.',
};
const benchHooks = {
  removable: (name) => !!(state.parts || []).find((p) => p.name === name),
  setPart: (name, present) => {
    const p = (state.parts || []).find((q) => q.name === name);
    if (!p) return;
    post({ type: 'part', id: p.id, present });
    say(`${name} ${present ? (name === 'ZU4' ? 'seated in its socket' : 'soldered back') : (name === 'ZU4' ? 'lifted out of its socket' : 'unsoldered')}.`, 'dim');
  },
  usb: (on) => board.setPlugged(on),
  jack: (on) => setJack(on),
  reset: (pressed) => post({ type: 'reset', pressed }),
  say: (text) => { $('tool-help').textContent = text; },
  tool: (t) => setTool(t),
  sound: (on) => { $('bench-sound').setAttribute('aria-pressed', String(on)); $('bench-sound').querySelector('span').textContent = on ? 'Sound' : 'Muted'; },
  onSelect: (info) => renderPartCard(info),
  onHover: (label, ev) => {
    const tip = $('bench-tip');
    tip.hidden = !label;
    if (!label) return;
    const r = $('bench').getBoundingClientRect();
    tip.textContent = label; tip.style.left = (ev.clientX - r.left) + 'px'; tip.style.top = (ev.clientY - r.top) + 'px';
  },
  onProbe: (m) => { renderLeads(m); askMeter(); },
};
function setView(view) {
  const was = state.view;
  state.view = view;
  for (const b of document.querySelectorAll('.views button')) b.setAttribute('aria-selected', String(b.dataset.view === view));
  document.body.classList.toggle('bench-mode', view === 'bench');
  document.body.classList.toggle('lab-mode', view === 'lab');
  $('bench').hidden = view !== 'bench';
  $('lab').hidden = view !== 'lab';
  if (view === 'lab') {
    bench?.activate(false);
    if (was !== 'bench' && was !== 'lab') state.tabBeforeBench = state.tab;
    showTab('lab');
    remember({ view });
    return;
  }
  if (view === 'bench') {
    if (!bench) {
      bench = mountBench($('bench-view'), benchHooks);
      window.unoBench = bench;                       // for the page's own tests
      if (bench) {
        bench.setPower(board.plugged, $('jack').checked);
        bench.setMeterMode(state.meterMode || 0);
        benchHooks.sound(bench.soundOn());
        bench.setPresent(new Set((state.parts || []).filter((p) => !p.present).map((p) => p.name)));
      }
    }
    bench?.activate(true); bench?.setLeds(lastLeds);
    if (was !== 'lab') state.tabBeforeBench = state.tab;
    showTab('bench');
  } else {
    bench?.activate(false);
    showTab(state.tabBeforeBench && !['bench', 'lab'].includes(state.tabBeforeBench) ? state.tabBeforeBench : 'output');
  }
  remember({ view });
}
for (const b of document.querySelectorAll('.views button')) b.onclick = () => setView(b.dataset.view);
function setTool(tool) {
  state.tool = tool;
  for (const b of document.querySelectorAll('.bench-rack [data-tool]')) b.setAttribute('aria-checked', String(b.dataset.tool === tool));
  bench?.setTool(tool);
  $('tool-help').textContent = TOOL_HELP[tool];
  $('dmm').hidden = tool !== 'meter' && !state.probesOn;
}
for (const b of document.querySelectorAll('.bench-rack [data-tool]')) b.onclick = () => setTool(b.dataset.tool);
for (const b of document.querySelectorAll('.bench-rack [data-act]')) b.onclick = () => bench?.action(b.dataset.act);
$('bench-usb').onchange = () => board.setPlugged($('bench-usb').checked);
$('bench-jack').onchange = () => setJack($('bench-jack').checked);

function renderPartCard(info) {
  const card = $('part-card');
  if (!info) { card.hidden = true; return; }
  const what = info.what || (PART_INFO[info.name] || ['', ''])[1];
  const nets = [...new Set(info.pads.map(([, n]) => n).filter(Boolean))];
  card.innerHTML = `<h3>${esc(info.label || info.name)} <small>${esc(info.value)} · ${esc(info.pkg)}</small></h3>
    ${what ? `<p>${esc(what)}</p>` : ''}
    ${info.state ? `<p class="state">${esc(info.state)}</p>` : ''}
    ${info.how ? `<p><b>In real life:</b> ${esc(info.how)}</p>` : ''}
    <p class="${info.typical ? 'typ' : ''}">${info.typical ? 'Typical size (no maker\'s drawing): ' : 'Size: '}${esc(info.src)} ${info.pid ? `[${esc(info.pid)}]` : ''}</p>
    ${nets.length ? `<p class="netlist">Nets: ${nets.map(esc).join(', ')}</p>` : ''}
    ${info.mech || !benchHooks.removable(info.name) ? '<p class="muted">Not part of the solved circuit (the board, a connector\'s body, a socket or a header): taking it off changes no reading.</p>' : ''}`;
  card.hidden = false;
}
function renderTray() {
  const off = (state.parts || []).filter((p) => !p.present);
  const tray = $('tray');
  tray.hidden = !off.length;
  tray.innerHTML = off.length ? `<h4>Off the board</h4>` + off.map((p) => `<button class="quiet" data-back="${p.id}">${p.name === 'ZU4' ? 'Seat' : 'Solder back'} ${esc(p.name)}</button>`).join('') : '';
  bench?.setPresent(new Set(off.map((p) => p.name)));
}
$('tray').onclick = (e) => {
  const id = e.target.dataset.back;
  if (id === undefined) return;
  post({ type: 'part', id: +id, present: true });
};

// the multimeter
const MODE_UNITS = ['V', 'Ω', 'V', 'Ω'];
let meterSeq = 0, meterTimer = null;
function renderLeads(m) {
  const at = (p) => (p ? `${p.part} ${p.pad}${p.net ? ' (' + p.net + ')' : ''}` : 'not placed');
  $('red-at').textContent = at(m.red); $('black-at').textContent = at(m.black);
  $('lead-red').setAttribute('aria-pressed', String(m.next === 'red'));
  $('lead-black').setAttribute('aria-pressed', String(m.next === 'black'));
  state.probesOn = !!(m.red || m.black);
  if (!m.red || !m.black) { $('dmm-value').textContent = '- - - -'; $('dmm-unit').textContent = ''; $('dmm-beep').hidden = true; bench?.setMeterDisplay('- - - -', '', false); }
}
function askMeter() {
  const p = bench?.meterProbes();
  if (!p || !p.red || !p.black) return;
  if (!p.red.net || !p.black.net) { $('dmm-value').textContent = 'OL'; bench?.setMeterDisplay('OL', '', false); $('dmm-note').textContent = 'That pad is not connected to anything.'; return; }
  post({ type: 'meter', id: ++meterSeq, mode: state.meterMode || 0, red: p.red.net, black: p.black.net });
}
function fmtVolts(v) {
  const a = Math.abs(v);
  if (a < 0.2) return [(v * 1000).toFixed(1), 'mV'];
  if (a < 2) return [v.toFixed(3), 'V'];
  if (a < 20) return [v.toFixed(2), 'V'];
  return [v.toFixed(1), 'V'];
}
function fmtOhms(r, range) {
  if (range <= 200) return [r.toFixed(1), 'Ω'];
  if (range <= 2e3) return [(r / 1e3).toFixed(3), 'kΩ'];
  if (range <= 20e3) return [(r / 1e3).toFixed(2), 'kΩ'];
  if (range <= 200e3) return [(r / 1e3).toFixed(1), 'kΩ'];
  if (range <= 2e6) return [(r / 1e6).toFixed(3), 'MΩ'];
  return [(r / 1e6).toFixed(2), 'MΩ'];
}
function showReading(r, id) {
  if (id !== meterSeq) return;
  const mode = state.meterMode || 0;
  let v, u;
  if (!r.ok) { v = 'Err'; u = ''; }
  else if (mode === 0) [v, u] = fmtVolts(r.value);
  else if (r.over) { v = 'OL'; u = mode === 2 ? 'V' : 'Ω'; }
  else if (mode === 2) [v, u] = [r.value.toFixed(3), 'V'];
  else [v, u] = fmtOhms(r.value, r.range);
  $('dmm-value').textContent = v; $('dmm-unit').textContent = u;
  $('dmm-beep').hidden = !(mode === 3 && r.beep);
  bench?.setMeterDisplay(v, u, mode === 3 && r.ok && r.beep);
  const powered = state.rails && (state.rails[0] > 0.5 || state.rails[3] > 0.5);
  $('dmm-note').textContent = !r.ok ? 'The circuit did not settle with the meter connected.' :
    mode !== 0 && powered ? 'The board is powered: on Ω, diode and beep a real meter reads nonsense too. Unplug the USB cable and the adapter first.' :
    mode === 0 ? 'Volts: the red probe against the black, through the meter\'s 10 MΩ.' :
    mode === 1 ? `Measured in circuit, on the ${fmtOhms(r.range, r.range).join(' ')} range: every parallel path counts.` :
    mode === 2 ? 'Diode test: about 1 mA from the red probe; OL above 2 V.' : 'Sounds below 50 Ω.';
}
for (const b of document.querySelectorAll('.dmm-modes button')) b.onclick = () => {
  state.meterMode = +b.dataset.mode;
  bench?.setMeterMode(state.meterMode);
  for (const c of document.querySelectorAll('.dmm-modes button')) c.setAttribute('aria-checked', String(c === b));
  askMeter();
};
$('lead-red').onclick = () => { bench?.nextProbe('red'); renderLeads(bench.meterProbes()); };
$('lead-black').onclick = () => { bench?.nextProbe('black'); renderLeads(bench.meterProbes()); };
$('leads-clear').onclick = () => bench?.clearProbes();
meterTimer = setInterval(() => { if (state.view === 'bench' && state.probesOn) askMeter(); }, 300);
setTool('hand');

// ---- the Circuit Lab (Phase 4) -------------------------------------------------------------------------------------
const labHooks = {
  post: (m) => post(m),
  save: (desc) => remember({ lab: desc }),
  load: () => saved.lab,
  help: (t) => { $('lab-help').textContent = t; },
  active: () => state.view === 'lab',
  pinsInLab: 0,
  examples: (btn) => {
    let h = '<h4>Circuits to build first</h4>';
    for (const e of LAB_EXAMPLES) h += `<button role="menuitem" data-labex="${e.id}">${esc(e.title)}</button>`;
    menu.innerHTML = h; menu.hidden = false;
    const r = btn.getBoundingClientRect();
    menu.style.left = `${r.left}px`; menu.style.top = `${r.bottom + 6}px`;
    menu.querySelectorAll('[data-labex]').forEach((b) => { b.onclick = () => { lab.load(LAB_EXAMPLES.find((x) => x.id === b.dataset.labex).desc); closeMenu(); }; });
  },
};
const lab = mountLab($('lab-view'), $('lab-panel'), labHooks);
window.unoLab = lab;                                   // for the page's own tests
$('lab-usb').onchange = () => board.setPlugged($('lab-usb').checked);

// ---- start ----------------------------------------------------------------------------------------------
refreshTitle();
showTab(matchMedia('(max-width: 980px)').matches ? 'sketch' : 'output');
startBoard();
if (saved.view === 'bench' || saved.view === 'lab') setView(saved.view);
say('The board is plugged in and running the sketch in its flash.', 'dim');
(async () => {
  const local = location.protocol.startsWith('http') && ['127.0.0.1', 'localhost'].includes(location.hostname);
  if (local) {
    try {
      const r = await fetch('/api/health', { headers: { 'X-Codespace-Token': token() } });
      const j = await r.json();
      if (j.ok) { state.helper = j; say(`Compiler ready: avr-gcc ${j.compiler} on this computer.`, 'ok'); return; }
    } catch { /* no helper */ }
  }
  say('Examples and .hex files upload here. To compile your own code, start tools/codespace_helper.py and open http://127.0.0.1:8080.', 'dim');
})();
