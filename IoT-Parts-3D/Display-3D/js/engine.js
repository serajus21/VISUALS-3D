// The 3D viewer: renderer, camera, lighting, picking, dragging, rotating, flipping,
// exploding, cross-section and X-ray. Shared with the sister explorers (copied, so each folder stands alone).
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { TransformControls } from 'three/addons/controls/TransformControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { setMaxAnisotropy } from './util/textures.js';

export class Viewer extends EventTarget {
  constructor(container, labelLayer) {
    super();
    this.container = container;
    this.labelLayer = labelLayer;

    const r = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'default' });
    r.setPixelRatio(Math.min(window.devicePixelRatio, 1.5)); // spare the GPU on modest laptops
    r.toneMapping = THREE.NeutralToneMapping;
    r.toneMappingExposure = 1.05;
    r.localClippingEnabled = false;
    container.appendChild(r.domElement);
    this.renderer = r;
    setMaxAnisotropy(r.capabilities.getMaxAnisotropy());

    this.scene = new THREE.Scene();
    const pm = new THREE.PMREMGenerator(r);
    this.scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
    pm.dispose();
    const key = new THREE.DirectionalLight(0xffffff, 1.3);
    key.position.set(30, 60, 40);
    this.scene.add(key, new THREE.HemisphereLight(0xbfd4ff, 0x1a2030, 0.5));

    this.camera = new THREE.PerspectiveCamera(35, 1, 0.01, 2000);
    this.controls = new OrbitControls(this.camera, r.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.12;
    this.controls.addEventListener('change', () => this.invalidate());

    this.gizmo = new TransformControls(this.camera, r.domElement);
    this.gizmo.setMode('rotate');
    this.gizmo.setSpace('local');
    this.gizmo.addEventListener('dragging-changed', (e) => { this.controls.enabled = !e.value; });
    this.gizmo.addEventListener('change', () => this.invalidate());
    this.scene.add(this.gizmo.getHelper());

    this.selBox = new THREE.BoxHelper(undefined, 0xffffff);
    this.selBox.material.depthTest = false;
    this.selBox.material.transparent = true;
    this.selBox.material.opacity = 0.9;
    this.selBox.renderOrder = 10;
    this.selBox.visible = false;
    this.scene.add(this.selBox);

    this.raycaster = new THREE.Raycaster();
    this.pointer = new THREE.Vector2();
    this.level = null;
    this.explode = 0; this.explodeTarget = 0;
    this.mode = 'inspect';     // inspect | move | rotate
    this.selected = null;
    this.hovered = null;
    this.section = { on: false, plane: new THREE.Plane(new THREE.Vector3(-1, 0, 0), 0), t: 0.5 };
    this.xray = false;
    this.labelsOn = true;
    this.flips = [];           // running flip animations
    this.camAnim = null;
    this.dirty = true;

    this._bindPointer();
    new ResizeObserver(() => this.resize()).observe(container);
    this.resize();
    const loop = () => { requestAnimationFrame(loop); this._tick(); };
    loop();
  }

  invalidate() { this.dirty = true; }

  resize() {
    if (this.holdSize) return;   // while the panel splitter is dragged the picture is held still (see main.js)
    const w = this.container.clientWidth, h = this.container.clientHeight;
    this.renderer.setSize(w, h);
    this.camera.aspect = w / Math.max(1, h);
    // Phone layout (js/phone.js): lift the picture so it centres above the toolbar and the tucked sheet.
    const lift = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--view-lift')) || 0;
    // Display-3D: when a control box covers the left of the view, shift the picture right by shiftX pixels.
    const sx = document.documentElement.classList.contains('phone-ui') ? 0 : (this.shiftX || 0);
    if ((lift || sx) && w > 0 && h > 0) this.camera.setViewOffset(w, h, -sx, lift, w, h); else this.camera.clearViewOffset();
    this.camera.updateProjectionMatrix();
    // Draw at once: setSize() clears the canvas, and waiting for the next frame shows a blank flash while the panel is dragged.
    if (this.level && w > 0 && h > 0) { this._updateLabels(); this.renderer.render(this.scene, this.camera); }
    this.invalidate();
  }

  setShift(px) { if ((this.shiftX || 0) !== px) { this.shiftX = px; this.resize(); } }

  // ---------- Levels ----------
  setLevel(level, { keepExplode = false } = {}) {
    if (this.level) {
      this.level.stop?.();
      this.scene.remove(this.level.group);
      disposeTree(this.level.group);
    }
    this.select(null);
    this.level = level;
    this.scene.add(level.group);
    if (!keepExplode) { this.explode = 0; this.explodeTarget = 0; }
    this._applyExplode();
    level.group.updateMatrixWorld(true);
    // Remember each part's centre in its own coordinates, for labels.
    const box = new THREE.Box3();
    for (const p of level.parts) {
      box.setFromObject(p);
      p.userData.localCenter = p.userData.part.labelAnchor ? p.userData.part.labelAnchor.clone() : p.worldToLocal(box.getCenter(new THREE.Vector3()));
    }
    // Bounds with the parts fully exploded, to frame the camera and the section range.
    const save = this.explode; this.explode = 1; this._applyExplode();
    level.group.updateMatrixWorld(true);
    this.bounds = new THREE.Box3().setFromObject(level.group);
    this.explode = save; this._applyExplode();
    this._setXray(this.xray);
    this._buildLabels();
    this.frame(false);
    this.setSection(this.section.on, this.section.t);
    this.invalidate();
  }

  frame(animate = true) {
    const b = this.bounds; if (!b) return;
    // A level may name its own centre of interest and size (Diode-3D: the circuit, not the whole bench).
    const c = this.level.frameCenter ? this.level.frameCenter.clone() : b.getCenter(new THREE.Vector3());
    const size = this.level.frameSize || b.getSize(new THREE.Vector3()).length();
    // On a phone (js/phone.js) the view is often taller than wide: fit the width too.
    const fitW = document.documentElement.classList.contains('phone-ui') ? Math.min(1, this.camera.aspect * 0.8) : 1;
    const dist = size / (2 * Math.tan(THREE.MathUtils.degToRad(this.camera.fov) / 2) * fitW) * (this.level.frameScale || 0.85);
    const dir = (this.level.viewDir || new THREE.Vector3(0.55, 0.62, 0.85)).clone().normalize();
    const pos = c.clone().addScaledVector(dir, dist);
    this.camera.near = dist / 200; this.camera.far = dist * 20; this.camera.updateProjectionMatrix();
    this.controls.minDistance = size * 0.03; this.controls.maxDistance = size * 6;
    if (!animate) {
      this.camera.position.copy(pos); this.controls.target.copy(c); this.controls.update();
    } else {
      this.camAnim = { t: 0, p0: this.camera.position.clone(), p1: pos, c0: this.controls.target.clone(), c1: c };
    }
    this.invalidate();
  }

  // ---------- Explode ----------
  setExplode(v, animate = false) {
    this.explodeTarget = THREE.MathUtils.clamp(v, 0, 1);
    if (!animate) this.explode = this.explodeTarget;
    this._applyExplode();
    this.dispatchEvent(new CustomEvent('explode', { detail: this.explode }));
    this.invalidate();
  }

  _applyExplode() {
    if (!this.level) return;
    const t = easeInOut(this.explode);
    for (const p of this.level.parts) {
      p.position.copy(p.userData.home.pos).addScaledVector(p.userData.explode, t).add(p.userData.offset);
    }
  }

  // ---------- Selection ----------
  select(part) {
    this.selected = part;
    if (part) {
      this.selBox.setFromObject(part);
      this.selBox.visible = true;
      if (this.mode === 'rotate') this.gizmo.attach(part);
    } else {
      this.selBox.visible = false;
      this.gizmo.detach();
    }
    this.dispatchEvent(new CustomEvent('select', { detail: part }));
    this.invalidate();
  }

  setMode(mode) {
    this.mode = mode;
    if (mode === 'rotate' && this.selected) this.gizmo.attach(this.selected); else this.gizmo.detach();
    this.renderer.domElement.style.cursor = '';
    this.invalidate();
  }

  // Turn the selected part (or the whole level) over, about the world x axis.
  flip() {
    const target = this.selected || this.level?.group;
    if (!target) return;
    const q0 = target.quaternion.clone();
    const turn = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI);
    const q1 = turn.multiply(q0);
    this.flips.push({ obj: target, q0, q1, t: 0 });
  }

  reset() {
    if (!this.level) return;
    for (const p of this.level.parts) {
      p.userData.offset.set(0, 0, 0);
      p.quaternion.copy(p.userData.home.quat);
    }
    this.level.group.quaternion.identity();
    this.flips = [];
    this.setExplode(0, true);
    this.frame(true);
  }

  // ---------- Cross-section and X-ray ----------
  setSection(on, t) {
    this.section.on = on;
    if (t !== undefined) this.section.t = t;
    if (this.bounds) {
      const x = THREE.MathUtils.lerp(this.bounds.min.x - 0.01, this.bounds.max.x + 0.01, this.section.t);
      this.section.plane.constant = x; // keeps the part of the scene where x <= constant
    }
    this.renderer.clippingPlanes = on ? [this.section.plane] : [];
    this.invalidate();
  }

  setXray(on) { this.xray = on; this._setXray(on); this.invalidate(); }

  _setXray(on) {
    if (!this.level) return;
    for (const p of this.level.parts) {
      const whole = !!p.userData.shell;
      p.traverse((o) => {
        if (!o.isMesh || !(whole || o.userData.isShell)) return; // isShell: see-through piece of a part (CPU-3D)
        for (const m of [].concat(o.material)) {
          if (m.userData.baseOpacity === undefined) { m.userData.baseOpacity = m.opacity; m.userData.baseTransparent = m.transparent; }
          m.transparent = on ? true : m.userData.baseTransparent;
          m.opacity = on ? 0.16 : m.userData.baseOpacity;
          m.depthWrite = !on;
          m.needsUpdate = true;
        }
      });
    }
  }

  // ---------- Labels ----------
  setLabels(on) { this.labelsOn = on; this.labelLayer.style.display = on ? '' : 'none'; this.invalidate(); }

  _buildLabels() {
    this.labelLayer.innerHTML = '';
    for (const p of this.level.parts) {
      if (!p.userData.part.label) { p.userData.labelEl = null; continue; }
      const el = document.createElement('div');
      el.className = 'label3d';
      el.textContent = p.userData.part.name;
      el.addEventListener('click', () => this.select(p));
      el.addEventListener('pointerup', (ev) => this._touchTap(ev, p));
      this.labelLayer.appendChild(el);
      p.userData.labelEl = el;
    }
  }

  _updateLabels() {
    if (!this.labelsOn || !this.level) return;
    if (this.holdSize) return;   // while the panel splitter is dragged the picture is held still (see main.js)
    const w = this.container.clientWidth, h = this.container.clientHeight;
    const v = new THREE.Vector3();
    const camDir = new THREE.Vector3(); this.camera.getWorldDirection(camDir);
    for (const p of this.level.parts) {
      const el = p.userData.labelEl; if (!el) continue;
      v.copy(p.userData.localCenter); p.localToWorld(v);
      const clipped = this.section.on && v.x > this.section.plane.constant;
      const toPt = v.clone().sub(this.camera.position);
      v.project(this.camera);
      const visible = !clipped && this.explode >= p.userData.part.labelMinExplode && toPt.dot(camDir) > 0 && Math.abs(v.x) < 1.1 && Math.abs(v.y) < 1.1;
      el.style.display = visible ? '' : 'none';
      if (visible) {
        el.style.transform = `translate(${(v.x * 0.5 + 0.5) * w}px, ${(-v.y * 0.5 + 0.5) * h}px)`;
        el.classList.toggle('sel', p === this.selected);
      }
    }
  }

  // Millimetres per screen pixel at the orbit target (for the scale bar).
  mmPerPixel() {
    const d = this.camera.position.distanceTo(this.controls.target);
    const visibleH = 2 * d * Math.tan(THREE.MathUtils.degToRad(this.camera.fov) / 2);
    return visibleH / this.container.clientHeight;
  }

  // ---------- Pointer: hover, select, drag, double-click ----------
  _pick(ev) {
    if (!this.level) return null;
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointer.set(((ev.clientX - rect.left) / rect.width) * 2 - 1, -((ev.clientY - rect.top) / rect.height) * 2 + 1);
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const hits = this.raycaster.intersectObject(this.level.group, true);
    for (const h of hits) {
      if (this.section.on && h.point.x > this.section.plane.constant) continue;
      let o = h.object;
      while (o && !o.userData.part) o = o.parent;
      if (!o) continue;
      if (this.xray && o.userData.shell) continue; // see-through parts let clicks pass
      return { part: o, point: h.point, instanceId: h.instanceId };
    }
    return null;
  }

  _bindPointer() {
    const el = this.renderer.domElement;
    let down = null, drag = null;
    el.addEventListener('pointerdown', (ev) => {
      if (this.gizmo.axis !== null) return; // the rotate gizmo has the pointer
      down = { x: ev.clientX, y: ev.clientY };
      if (this.mode === 'move' && ev.button === 0) {
        const hit = this._pick(ev);
        if (hit) {
          const n = new THREE.Vector3(); this.camera.getWorldDirection(n);
          drag = { part: hit.part, plane: new THREE.Plane().setFromNormalAndCoplanarPoint(n, hit.point), last: hit.point.clone() };
          this.controls.enabled = false;
          this.select(hit.part);
          el.setPointerCapture(ev.pointerId);
        }
      }
    });
    el.addEventListener('pointermove', (ev) => {
      if (drag) {
        const rect = el.getBoundingClientRect();
        this.pointer.set(((ev.clientX - rect.left) / rect.width) * 2 - 1, -((ev.clientY - rect.top) / rect.height) * 2 + 1);
        this.raycaster.setFromCamera(this.pointer, this.camera);
        const p = new THREE.Vector3();
        if (this.raycaster.ray.intersectPlane(drag.plane, p)) {
          const parent = drag.part.parent;
          const a = parent.worldToLocal(drag.last.clone()), b = parent.worldToLocal(p.clone());
          drag.part.userData.offset.add(b.sub(a));
          drag.last.copy(p);
          this._applyExplode();
          this.invalidate();
        }
        return;
      }
      if (ev.buttons) return;
      this._hoverEvent = ev; // handled once per frame
    });
    const end = (ev) => {
      if (drag) { drag = null; this.controls.enabled = true; return; }
      if (!down || ev.button !== 0) return;
      const moved = Math.hypot(ev.clientX - down.x, ev.clientY - down.y);
      down = null;
      if (moved > 4 || this.gizmo.dragging) return;
      const hit = this._pick(ev);
      this.select(hit ? hit.part : null);
      if (hit) this._touchTap(ev, hit.part);
    };
    el.addEventListener('pointerup', end);
    el.addEventListener('pointerleave', () => { this._setHover(null, null); });
    el.addEventListener('dblclick', (ev) => {
      if (performance.now() - (this._tapDrill || 0) < 700) return; // already opened by a double-tap
      const hit = this._pick(ev);
      if (hit) this.dispatchEvent(new CustomEvent('drill', { detail: hit.part }));
    });
  }

  // A double-tap with a finger opens a part, as a double-click does with the mouse (phones and tablets).
  _touchTap(ev, part) {
    if (ev.pointerType !== 'touch') return;
    const now = performance.now(), last = this._lastTap;
    if (last && last.part === part && now - last.t < 400 && Math.hypot(ev.clientX - last.x, ev.clientY - last.y) < 30) {
      this._lastTap = null; this._tapDrill = now;
      this.dispatchEvent(new CustomEvent('drill', { detail: part }));
    } else this._lastTap = { t: now, x: ev.clientX, y: ev.clientY, part };
  }

  _setHover(part, ev, instanceId) {
    if (part !== this.hovered) {
      this.hovered = part;
      this.renderer.domElement.style.cursor = part ? (this.mode === 'move' ? 'grab' : 'pointer') : '';
    }
    this.dispatchEvent(new CustomEvent('hover', { detail: { part, ev, instanceId } }));
  }

  // ---------- Frame loop ----------
  _tick() {
    if (this._hoverEvent) {
      const ev = this._hoverEvent; this._hoverEvent = null;
      const hit = this._pick(ev);
      this._setHover(hit ? hit.part : null, ev, hit ? hit.instanceId : undefined);
    }
    let animating = this.controls.update();
    const now = performance.now();
    const dt = Math.min(0.1, (now - (this._last || now)) / 1000);
    this._last = now;
    if (this.level?.update && this.level.update(dt * (this.timeScale || 1), this)) animating = true; // levels with moving parts (CPU-3D)
    if (Math.abs(this.explode - this.explodeTarget) > 1e-4) {
      this.explode += (this.explodeTarget - this.explode) * 0.12;
      if (Math.abs(this.explode - this.explodeTarget) < 1e-3) this.explode = this.explodeTarget;
      this._applyExplode();
      this.dispatchEvent(new CustomEvent('explode', { detail: this.explode }));
      animating = true;
    }
    if (this.flips.length) {
      for (const f of this.flips) {
        f.t = Math.min(1, f.t + 1 / 36);
        f.obj.quaternion.slerpQuaternions(f.q0, f.q1, easeInOut(f.t));
      }
      this.flips = this.flips.filter((f) => f.t < 1);
      animating = true;
    }
    if (this.camAnim) {
      const a = this.camAnim; a.t = Math.min(1, a.t + 1 / 40);
      const k = easeInOut(a.t);
      this.camera.position.lerpVectors(a.p0, a.p1, k);
      this.controls.target.lerpVectors(a.c0, a.c1, k);
      if (a.t >= 1) this.camAnim = null;
      animating = true;
    }
    if (!(this.dirty || animating)) return;
    this.dirty = false;
    if (this.selected) this.selBox.setFromObject(this.selected);
    this._updateLabels();
    this.renderer.render(this.scene, this.camera);
    this.dispatchEvent(new Event('frame'));
  }
}

function easeInOut(t) { return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; }

function disposeTree(root) {
  root.traverse((o) => {
    if (o.geometry) o.geometry.dispose();
    if (o.material) for (const m of [].concat(o.material)) {
      for (const k of Object.keys(m)) if (m[k] && m[k].isTexture) m[k].dispose();
      m.dispose();
    }
  });
}
