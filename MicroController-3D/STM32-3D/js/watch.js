// The Register watch and the two-channel oscilloscope: two small HTML panels over the 3D view.
// A level shows them with ui.watch.show(...) / ui.scope.show(...); main.js hides both on every level change.
//
// Register watch rows: { name, addr, value, width: 8 | 16 | 32, fields (32 only), bits: ['I','T',...] (optional, MSB first), note }.
// Oscilloscope: { title, channels: [{ name, color, levels: [0/1 per half-cycle] }], marks: [{ from, to, label }], unit }.

const esc = (s) => String(s ?? '').replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
// STM32-3D: registers are 32 bits wide; 32-bit rows show 0x0000_0000 and, optionally, chosen bit fields.
const hex = (v, w) => { const h = (v >>> 0).toString(16).toUpperCase().padStart(w === 32 ? 8 : w === 16 ? 4 : 2, '0'); return '0x' + (w === 32 ? h.slice(0, 4) + '_' + h.slice(4) : h); };

export class Watch {
  constructor(host) {
    this.el = document.createElement('div');
    this.el.className = 'watch hidden';
    host.appendChild(this.el);
    this.rows = [];
    this.title = 'Register watch';
  }
  show(rows, title = 'Register watch') { this.rows = rows.map((r) => ({ width: 8, ...r })); this.title = title; this.prev = {}; this.render(); this.el.classList.remove('hidden'); }
  hide() { this.el.classList.add('hidden'); this.rows = []; }
  // values: { name: value } ; notes: { name: text }
  set(values, notes = {}) {
    for (const r of this.rows) {
      if (r.name in values) { this.prev[r.name] = r.value; r.value = values[r.name]; }
      if (r.name in notes) r.note = notes[r.name];
    }
    this.render();
  }
  render() {
    const body = this.rows.map((r) => {
      const changed = this.prev && r.name in this.prev && this.prev[r.name] !== r.value;
      const head = `<div class="wr"><span class="wn">${esc(r.name)}${r.addr ? ` <i>${esc(r.addr)}</i>` : ''}</span><b class="${changed ? 'chg' : ''}">${hex(r.value, r.width)}</b></div>`;
      if (r.width === 32) {
        // fields: [[name, bit], ...] shown as cells, most significant first
        const cells = (r.fields || []).map(([n, b]) => { const on = (r.value >>> b) & 1; return `<span class="${on ? 'on' : ''}" title="bit ${b}"><em>${esc(n)}</em>${on}</span>`; }).join('');
        return head + (cells ? `<div class="wbits">${cells}</div>` : '') + (r.note ? `<div class="wnote">${esc(r.note)}</div>` : '');
      }
      if (r.width === 16) return head + (r.note ? `<div class="wnote">${esc(r.note)}</div>` : '');
      const names = r.bits || ['7', '6', '5', '4', '3', '2', '1', '0'];
      const cells = names.map((n, i) => { const on = (r.value >> (7 - i)) & 1; return `<span class="${on ? 'on' : ''}" title="bit ${7 - i}"><em>${esc(n)}</em>${on}</span>`; }).join('');
      return head + `<div class="wbits">${cells}</div>` + (r.note ? `<div class="wnote">${esc(r.note)}</div>` : '');
    }).join('');
    this.el.innerHTML = `<div class="wt">${esc(this.title)}<span>live</span></div>${body}`;
  }
}

export class Scope {
  constructor(host) {
    this.el = document.createElement('div');
    this.el.className = 'scope hidden';
    this.el.innerHTML = '<div class="st"></div><canvas></canvas>';
    host.appendChild(this.el);
    this.cv = this.el.querySelector('canvas');
    this.data = null;
    new ResizeObserver(() => this.draw()).observe(this.el);
  }
  show(data) { this.data = data; this.el.classList.remove('hidden'); this.draw(); }
  hide() { this.el.classList.add('hidden'); this.data = null; }
  draw() {
    const d = this.data; if (!d) return;
    this.el.querySelector('.st').innerHTML = `OSCILLOSCOPE · ${d.channels.length} CHANNEL${d.channels.length > 1 ? 'S' : ''}${d.unit ? ` · ${esc(d.unit)}` : ''}${d.title ? `<span>${esc(d.title)}</span>` : ''}`;
    const r = this.cv.getBoundingClientRect();
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const W = Math.max(10, Math.round(r.width)), H = Math.max(10, Math.round(r.height));
    this.cv.width = W * dpr; this.cv.height = H * dpr;
    const c = this.cv.getContext('2d'); c.scale(dpr, dpr);
    c.clearRect(0, 0, W, H);
    const L = 92, R = 36, n = Math.max(...d.channels.map((ch) => ch.levels.length));
    const dx = (W - L - R) / Math.max(1, n);
    // grid: one division per clock cycle (two half-cycles)
    c.strokeStyle = '#14203a'; c.lineWidth = 1;
    const gs = d.grid || 2;
    for (let i = 0; i <= n; i += gs) { c.beginPath(); c.moveTo(L + i * dx + 0.5, 4); c.lineTo(L + i * dx + 0.5, H - 4); c.stroke(); }
    const rowH = (H - 8) / d.channels.length;
    // instruction / event marks
    for (const m of d.marks || []) {
      const x0 = L + m.from * dx, x1 = L + m.to * dx;
      c.fillStyle = m.color || 'rgba(245,158,11,.10)'; c.fillRect(x0, 4, x1 - x0, H - 8);
      c.fillStyle = '#f59e0b'; c.font = '11px DejaVu Sans Mono, monospace'; c.textAlign = 'center';
      if (x1 - x0 > 30) c.fillText(m.label, (x0 + x1) / 2, H - 8);
    }
    d.channels.forEach((ch, k) => {
      const yTop = 4 + k * rowH + rowH * 0.22, yBot = 4 + (k + 1) * rowH - rowH * 0.3;
      c.fillStyle = ch.color; c.font = '12px DejaVu Sans, sans-serif'; c.textAlign = 'left';
      c.fillText(ch.name, 8, (yTop + yBot) / 2 + 4);
      c.strokeStyle = ch.color; c.lineWidth = 2; c.beginPath();
      ch.levels.forEach((v, i) => {
        const y = yBot - (+v) * (yBot - yTop), x = L + i * dx; // 0/1 for logic, a fraction for analogue
        if (i === 0) c.moveTo(x, y); else c.lineTo(x, y);
        c.lineTo(x + dx, y);
      });
      c.stroke();
      if (ch.hi) { c.fillStyle = '#7b8ba5'; c.font = '10px DejaVu Sans Mono'; c.fillText(ch.hi, W - R + 4, yTop + 4); c.fillText(ch.lo || '0 V', W - R + 4, yBot + 4); }
    });
  }
}
