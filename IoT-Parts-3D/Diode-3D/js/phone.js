// Phone layout, shared by RAM-3D, CPU-3D and GPU-3D (copied, so each folder stands alone).
//
// On a phone the 3D view takes the whole screen and the information panel becomes a sheet:
//   - upright phone: a sheet at the bottom, pulled up by its grip (peek, half, full);
//   - phone held sideways: a drawer at the right, opened and closed by its tab.
// Desktops, laptops and tablets never match the query below, so they keep the original layout.
// This file must load before main.js, so the first level is framed for the phone's screen.

const PHONE = '(max-width: 760px), (orientation: landscape) and (max-height: 500px) and (max-width: 1000px)';
const mqPhone = matchMedia(PHONE);
const mqLand = matchMedia('(orientation: landscape)');
const root = document.documentElement;
const $ = (id) => document.getElementById(id);
const panel = $('panel'), view = $('view'), card = $('card');
const tool = document.querySelector('.tool');
const top = document.querySelector('.top');
const headbtns = document.querySelector('.headbtns');      // CPU-3D and GPU-3D only
const headKids = headbtns ? [...headbtns.children] : [];

const PEEK = 58;          // panel height when tucked away: enough to show the title
const GRIP = 30;          // height of the grip above the panel
const HINT_KEY = 'components3d.rotateHintDismissed';

// ---------- Grip (upright) / tab (sideways) ----------
const grip = document.createElement('button');
grip.className = 'sheet-grip';
grip.setAttribute('aria-label', 'Show or hide the details');
grip.innerHTML = '<i></i><span class="gl"></span>';
document.body.appendChild(grip);

// ---------- "Turn your phone sideways" note ----------
const hint = document.createElement('div');
hint.className = 'rotate-hint hidden';
hint.innerHTML = '<span>⟲ For the roomiest view, you may turn your phone sideways.</span><button aria-label="Dismiss">×</button>';
view.appendChild(hint);
hint.querySelector('button').onclick = () => {
  try { localStorage.setItem(HINT_KEY, '1'); } catch (_) { /* private mode: dismiss for this visit only */ }
  hint.classList.add('hidden');
};
const hintDismissed = () => { try { return localStorage.getItem(HINT_KEY) === '1'; } catch (_) { return false; } };

// ---------- Sheet state ----------
let state = 'peek';
const isPhone = () => root.classList.contains('phone-ui');
const isLand = () => root.classList.contains('phone-land');

function heights() {
  const vh = window.innerHeight;
  const head = top.getBoundingClientRect().bottom;
  return { peek: PEEK, half: Math.round(vh * 0.46), full: Math.round(vh - head - GRIP - 6) };
}

function setState(s, h) {
  state = s;
  root.dataset.sheet = s;
  if (!isLand()) {
    const H = heights();
    const px = h ?? H[s] ?? H.peek;
    root.style.setProperty('--sheet-h', px + 'px');
    if (s === 'peek' && h === undefined) panel.scrollTop = 0;
  }
  grip.querySelector('.gl').textContent = isLand()
    ? (s === 'open' ? '›' : '‹ Details')
    : (s === 'peek' ? 'Pull up for details' : '');
}

// Tap the grip to open or tuck; drag it (upright) to any height, and it settles on the nearest stop.
let drag = null;
grip.addEventListener('pointerdown', (ev) => {
  drag = { y: ev.clientY, h: parseFloat(getComputedStyle(root).getPropertyValue('--sheet-h')) || PEEK, moved: 0 };
  grip.setPointerCapture(ev.pointerId);
});
grip.addEventListener('pointermove', (ev) => {
  if (!drag || isLand()) return;
  const dy = drag.y - ev.clientY;
  drag.moved = Math.max(drag.moved, Math.abs(dy));
  if (drag.moved < 6) return;
  root.classList.add('sheet-dragging');
  const H = heights();
  const h = Math.min(H.full, Math.max(PEEK, drag.h + dy));
  root.style.setProperty('--sheet-h', h + 'px');
  drag.last = h;
});
const endDrag = () => {
  if (!drag) return;
  const d = drag; drag = null;
  root.classList.remove('sheet-dragging');
  if (isLand()) { setState(state === 'open' ? 'closed' : 'open'); return; }
  if (d.moved < 6) { setState(state === 'peek' ? 'half' : 'peek'); return; }
  const H = heights();
  const near = ['peek', 'half', 'full'].reduce((a, b) => (Math.abs(H[b] - d.last) < Math.abs(H[a] - d.last) ? b : a));
  setState(near);
};
grip.addEventListener('pointerup', endDrag);
grip.addEventListener('pointercancel', endDrag);

// Going into a part or a view from the panel: tuck the sheet so the new model can be seen.
panel.addEventListener('click', (ev) => {
  if (isPhone() && ev.target.closest('.open, .act')) setState(isLand() ? 'closed' : 'peek');
});
// A tour or journey card appears: tuck the upright sheet so the card has room.
// The "turn sideways" note steps aside while a card is open.
new MutationObserver(() => {
  const cardOn = !card.classList.contains('hidden');
  if (isPhone() && !isLand() && cardOn && state !== 'peek') setState('peek');
  hint.classList.toggle('card-open', cardOn);
}).observe(card, { attributes: true, attributeFilter: ['class'] });

// ---------- Switching between the phone layout and the original one ----------
function apply() {
  const phone = mqPhone.matches, land = phone && mqLand.matches;
  const was = root.className;
  root.classList.toggle('phone-ui', phone);
  root.classList.toggle('phone-land', land);
  if (phone) {
    for (const k of headKids) tool.appendChild(k);       // Tour, Journey… join the toolbar, as in RAM-3D
    setState(land ? 'closed' : 'peek');
  } else {
    if (headbtns) headbtns.append(...headKids);
    root.style.removeProperty('--sheet-h');
    delete root.dataset.sheet;
  }
  hint.classList.toggle('hidden', !phone || land || hintDismissed());
  if (root.className !== was) window.dispatchEvent(new Event('resize'));
}
mqPhone.addEventListener('change', apply);
mqLand.addEventListener('change', apply);
window.addEventListener('resize', () => { if (isPhone() && !isLand() && !drag) setState(state); });
apply();
