// Level 0: the M1 package. Substrate (three layers, capacitors inside), the die on its bumps
// under a metal lid, two LPDDR4X packages beside it, the eight memory channels between them,
// solder balls beneath. Optional: parts of a Mac that are NOT in the M1, and your laptop beside it.
// Local axes: x along the package (die left, memory right), z across, y up; y = 0 is the substrate's top.
import * as THREE from 'three';
import { makePart, MAT, boxWithFaces, instanced } from './common.js';
import { PKG, DIE, LID, DRAMP, MEM, YOURS } from '../data/m1.js';
import { dieFloorTexture, substrateTexture, lidTexture, chipTop } from '../util/textures.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);

export function buildPackage(s, state) {
  const group = new THREE.Group();
  const parts = [];
  const add = (obj, opts) => { group.add(obj); parts.push(makePart(obj, opts)); return obj; };
  const S = state.pkg || (state.pkg = { inside: 0, laptop: false, paused: false });
  const L1 = PKG.t / 3;

  // ----- Substrate: top routing layers, core with buried capacitors, bottom planes -----
  const edge = new THREE.MeshStandardMaterial({ color: 0xd6c9ad, roughness: 0.6 });   // pale champagne edge
  const subTop = boxWithFaces(PKG.x, L1, PKG.z, edge, MAT.textured(substrateTexture(), { roughness: 0.55 }), MAT.substrate());
  subTop.position.y = -L1 / 2;
  add(subTop, { id: 'subTop', info: 'subTop', name: 'Substrate: top layers', labelMinExplode: 0.3, labelAnchor: V(-PKG.x / 2 + 2, L1 / 2, PKG.z / 2) });

  const coreMat = new THREE.MeshStandardMaterial({ color: 0xcbbd9c, roughness: 0.7, transparent: true, opacity: 0.45, depthWrite: false });
  const core = new THREE.Group();
  const coreSlab = new THREE.Mesh(new THREE.BoxGeometry(PKG.x, L1, PKG.z), coreMat);
  coreSlab.userData.isShell = true; coreSlab.renderOrder = 2;
  core.add(coreSlab);
  // Silicon capacitors buried right under the die (Typical: System Plus X-ray CT; count Illustrative).
  const capMat = new THREE.MeshStandardMaterial({ color: 0xe2dccf, metalness: 0.3, roughness: 0.4 });   // champagne capacitors
  for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) {
    const c = new THREE.Mesh(new THREE.BoxGeometry(1.4, L1 * 0.6, 0.9), capMat);
    c.position.set(DIE.cx - 3.3 + i * 2.2, 0, -2.6 + j * 2.6);
    core.add(c);
  }
  core.position.y = -L1 * 1.5;
  add(core, { id: 'subCore', info: 'subCore', name: 'Core + buried capacitors', labelMinExplode: 0.3, labelAnchor: V(DIE.cx + 3.5, 0, 2.6), explode: V(0, -2.6, 0) });

  const subBot = boxWithFaces(PKG.x, L1, PKG.z, edge, new THREE.MeshStandardMaterial({ color: 0xd6c9ad, metalness: 0.45, roughness: 0.35 }), MAT.substrate());
  subBot.position.y = -L1 * 2.5;
  add(subBot, { id: 'subBot', info: 'subBot', name: 'Substrate: power planes', labelMinExplode: 0.3, labelAnchor: V(PKG.x / 2 - 2, L1 / 2, PKG.z / 2), explode: V(0, -5.2, 0) });

  // ----- Solder balls to the logic board (count and pitch Illustrative) -----
  const bp = [];
  const nx = Math.floor((PKG.x - 1.2) / PKG.ballPitch), nz = Math.floor((PKG.z - 1.2) / PKG.ballPitch);
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) bp.push([(i - (nx - 1) / 2) * PKG.ballPitch, 0, (j - (nz - 1) / 2) * PKG.ballPitch]);
  const balls = instanced(new THREE.SphereGeometry(PKG.ballR, 8, 6), MAT.solder(), bp, [1, 0.8, 1]);
  balls.position.y = -PKG.t - PKG.ballR * 0.7;
  add(balls, { id: 'balls', info: 'balls', name: 'Solder balls', labelMinExplode: 0.3, labelAnchor: V(-PKG.x / 2 + 1, 0, PKG.z / 2 - 1), explode: V(0, -8, 0) });

  // ----- Surface capacitors around the die (positions Illustrative) -----
  const caps = new THREE.Group();
  const cb = MAT.capBody(), ce = MAT.capEnd();
  const capAt = [];
  for (let k = 0; k < 7; k++) { capAt.push([DIE.cx - 6.2 + k * 2.1, -LID.z / 2 - 1.1]); capAt.push([DIE.cx - 6.2 + k * 2.1, LID.z / 2 + 1.1]); }
  for (let k = 0; k < 5; k++) capAt.push([-PKG.x / 2 + 0.9, -4 + k * 2]);
  for (const [x, z] of capAt) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.3, 0.3), cb); b.position.set(x, 0.15, z);
    const e1 = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.31, 0.31), ce); e1.position.set(x - 0.27, 0.155, z);
    const e2 = e1.clone(); e2.position.x = x + 0.27;
    caps.add(b, e1, e2);
  }
  add(caps, { id: 'caps', info: 'caps', name: 'Surface capacitors', labelMinExplode: 0.3, labelAnchor: V(DIE.cx - 6.2, 0.3, LID.z / 2 + 1.1) });

  // ----- Bumps under the die (pitch Illustrative; drawn coarser than reality) -----
  const bpos = [];
  const bn = 40;
  for (let i = 0; i < bn; i++) for (let j = 0; j < bn; j++) bpos.push([DIE.cx + (i - (bn - 1) / 2) * (DIE.x - 0.6) / (bn - 1), 0, DIE.cz + (j - (bn - 1) / 2) * (DIE.z - 0.6) / (bn - 1)]);
  const bumps = instanced(new THREE.SphereGeometry(0.06, 6, 4), MAT.solder(), bpos, [1, 0.8, 1]);
  bumps.position.y = DIE.bump * 0.5;
  add(bumps, { id: 'bumps', info: 'bumps', name: 'Bumps (flip-chip)', labelMinExplode: 0.3, labelAnchor: V(DIE.cx + DIE.x / 2, 0, DIE.z / 2), explode: V(0, 1.6, 0) });

  // ----- The die -----
  const dieTop = MAT.textured(dieFloorTexture(s.gpu.cores), { roughness: 0.3, metalness: 0.25 });
  const die = boxWithFaces(DIE.x, DIE.t, DIE.z, MAT.silicon(), dieTop, MAT.silicon());
  die.position.set(DIE.cx, DIE.bump + DIE.t / 2, DIE.cz);
  const DIE_UP = 3.6;
  add(die, { id: 'die', info: 'die', name: 'M1 die', drill: 'die', labelAnchor: V(-DIE.x / 2, DIE.t / 2, -DIE.z / 2), explode: V(0, DIE_UP, 0) });

  // ----- The lid, over the die only (size Illustrative) -----
  const lid = new THREE.Group();
  const lm = new THREE.MeshStandardMaterial({ map: lidTexture(), metalness: 0.85, roughness: 0.35 });
  const lmSide = new THREE.MeshStandardMaterial({ color: 0x9aa3ae, metalness: 0.85, roughness: 0.4 });
  const top = boxWithFaces(LID.x, LID.t, LID.z, lmSide, lm, lmSide);
  top.position.y = LID.h - LID.t / 2;
  lid.add(top);
  for (const [w, d, x, z] of [[LID.x, LID.t, 0, -LID.z / 2 + LID.t / 2], [LID.x, LID.t, 0, LID.z / 2 - LID.t / 2], [LID.t, LID.z, -LID.x / 2 + LID.t / 2, 0], [LID.t, LID.z, LID.x / 2 - LID.t / 2, 0]]) {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(w, LID.h - LID.t, d), lmSide);
    wall.position.set(x, (LID.h - LID.t) / 2, z);
    lid.add(wall);
  }
  lid.traverse((o) => { if (o.isMesh) o.userData.isShell = true; });
  lid.position.set(LID.cx, 0, LID.cz);
  add(lid, { id: 'lid', info: 'lid', name: 'Metal lid', labelAnchor: V(-LID.x / 2 + 1, LID.h, -LID.z / 2), explode: V(0, 9, -15) });

  // ----- Two LPDDR4X packages, each on its own balls -----
  const dramTops = [];
  DRAMP.cz.forEach((cz, i) => {
    const g = new THREE.Group();
    const t = MAT.textured(chipTop(DRAMP.x, DRAMP.z, ['SK hynix', `LPDDR4X ${s.ram.perPkg} GB`, '4266 MT/s', '4 x 16-bit ch.'], '#1b1d22', 0.75), { roughness: 0.7 });
    dramTops.push(t);
    const body = boxWithFaces(DRAMP.x, DRAMP.t, DRAMP.z, MAT.mould(), t, MAT.mould());
    body.position.y = DRAMP.ballR * 1.4 + DRAMP.t / 2;
    g.add(body);
    const rp = [];
    const rx = Math.floor((DRAMP.x - 1) / DRAMP.ballPitch), rz = Math.floor((DRAMP.z - 1) / DRAMP.ballPitch);
    for (let a = 0; a < rx; a++) for (let b = 0; b < rz; b++) rp.push([(a - (rx - 1) / 2) * DRAMP.ballPitch, 0, (b - (rz - 1) / 2) * DRAMP.ballPitch]);
    const rb = instanced(new THREE.SphereGeometry(DRAMP.ballR, 6, 4), MAT.solder(), rp, [1, 0.8, 1]);
    rb.position.y = DRAMP.ballR * 0.7;
    g.add(rb);
    g.position.set(DRAMP.cx, 0, cz);
    add(g, { id: `dram${i}`, info: 'dram', extra: i, name: `LPDDR4X ${s.ram.perPkg} GB (${i ? 'B' : 'A'})`, drill: 'lpddr4x',
      labelAnchor: V(DRAMP.x / 2, DRAMP.t + 0.3, i ? DRAMP.z / 2 : -DRAMP.z / 2), explode: V(0, DIE_UP, 0) });
  });

  // ----- The eight memory channels: rebuilt as the parts move, so they always join die and memory -----
  const chanMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0x5a4300, metalness: 0.3, roughness: 0.4 });
  const chans = new THREE.Group();
  add(chans, { id: 'channels', info: 'channels', name: '8 memory channels', labelMinExplode: 0.2 });
  const curves = [];
  const dieP = parts.find((p) => p.userData.part.id === 'die');
  const dramP = [0, 1].map((i) => parts.find((p) => p.userData.part.id === `dram${i}`));
  let lastKey = '';
  function rebuildChannels() {
    const dy = dieP.position.y - DIE.bump - DIE.t / 2, dx0 = dieP.position.x - DIE.cx, dz0 = dieP.position.z - DIE.cz;
    const key = [dieP.position.x, dieP.position.y, dieP.position.z, ...dramP.flatMap((p) => [p.position.x, p.position.y, p.position.z])].map((v) => v.toFixed(3)).join();
    if (key === lastKey) return false;
    lastKey = key;
    chans.children.forEach((m) => m.geometry.dispose());
    chans.clear(); curves.length = 0;
    for (let k = 0; k < MEM.channels; k++) {
      const pk = dramP[k < 4 ? 0 : 1].position;
      const a = V(DIE.cx + DIE.x / 2 - 0.3 + dx0, Math.max(0.03, dy + DIE.bump), DIE.cz - 4.6 + k * 1.31 + dz0);
      const b = V(pk.x - DRAMP.x / 2 + 0.4, Math.max(0.03, pk.y + 0.05), pk.z - DRAMP.z / 2 + 1.6 + (k % 4) * 2.4);
      const lift = Math.max(0, (a.y + b.y) / 2) * 0.6;
      const c1 = V(a.x + 2.2, a.y + lift, a.z), c2 = V(b.x - 2.2, b.y + lift, b.z);
      const cv = new THREE.CubicBezierCurve3(a, c1, c2, b);
      curves.push(cv);
      chans.add(new THREE.Mesh(new THREE.TubeGeometry(cv, 32, 0.09, 5), chanMat));
    }
    return true;
  }
  rebuildChannels();

  // Traffic: dots from the CPU, GPU and Neural Engine all using the same channels.
  const SRC = [0xf59e0b, 0xa78bfa, 0x2dd4bf]; // CPU amber, GPU violet, NPU teal
  const dotGeo = new THREE.SphereGeometry(0.22, 10, 8);
  const dots = [];
  for (let i = 0; i < 24; i++) {
    const m = new THREE.Mesh(dotGeo, new THREE.MeshBasicMaterial({ color: SRC[i % 3] }));
    m.userData.k = i % MEM.channels; m.userData.t = (i * 0.37) % 1; m.userData.dir = i % 2 ? 1 : -1;
    group.add(m); dots.push(m);
  }

  // ----- "What is not in the M1": parts elsewhere on a Mac logic board (Typical; positions Illustrative) -----
  const ghostMat = () => new THREE.MeshStandardMaterial({ color: 0x64748b, transparent: true, opacity: 0.45, roughness: 0.6 });
  if (S.inside === 3) {
    const board = new THREE.Mesh(new THREE.BoxGeometry(34, 0.8, 54), new THREE.MeshStandardMaterial({ color: 0x8e8e93, transparent: true, opacity: 0.3, depthWrite: false }));
    board.position.set(PKG.x / 2 + 20, -PKG.t - 1.2, 0);
    group.add(board);
    const gh = (id, w, h, d, x, z) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), ghostMat());
      m.position.set(x, -PKG.t - 0.8 + h / 2, z);
      add(m, { id, info: 'ghost', extra: id, name: { ssd: 'SSD flash: not in the M1', pmic: 'Power chips: not in the M1', wifi: 'Wi-Fi: not in the M1' }[id] || 'SSD flash: not in the M1' });
    };
    gh('ssd', 12, 1.2, 18, PKG.x / 2 + 12, -12);
    gh('ssd2', 12, 1.2, 18, PKG.x / 2 + 12, 12);
    parts[parts.length - 1].userData.part.extra = 'ssd'; parts[parts.length - 1].userData.part.label = false;
    gh('pmic', 6, 1.0, 6, PKG.x / 2 + 28, -10);
    gh('wifi', 10, 1.5, 12, PKG.x / 2 + 30, 12);
  }

  // ----- Your laptop at the same scale (Typical sizes; positions Illustrative) -----
  if (S.laptop) {
    const zOff = PKG.z / 2 + 36;
    const ip = new THREE.Group();
    const ipSub = new THREE.Mesh(new THREE.BoxGeometry(YOURS.cpuPkg.x, 0.6, YOURS.cpuPkg.z), MAT.substrate());
    ipSub.position.y = -0.3;
    const cdie = new THREE.Mesh(new THREE.BoxGeometry(YOURS.cpuDie.x, 0.33, YOURS.cpuDie.z), MAT.silicon());
    cdie.position.set(-8.0, 0.17, 0.6);
    const pdie = new THREE.Mesh(new THREE.BoxGeometry(YOURS.pchDie.x, 0.33, YOURS.pchDie.z), MAT.silicon());
    pdie.position.set(12.5, 0.17, 0.6);
    ip.add(ipSub, cdie, pdie);
    ip.position.set(-6, -PKG.t, zOff);
    add(ip, { id: 'i5', info: 'laptop', extra: 'i5', name: 'Your i5-1135G7 (45.5 × 25 mm)', labelAnchor: V(-YOURS.cpuPkg.x / 2, 0.4, -YOURS.cpuPkg.z / 2) });

    // DDR4 chips on the board, some centimetres away (Illustrative position; 4 chips as in RAM-3D build A)
    const ddr = new THREE.Group();
    for (let i = 0; i < 4; i++) {
      const c = new THREE.Mesh(new THREE.BoxGeometry(7.5, 1.0, 13), MAT.mould());
      c.position.set(i * 10, 0.5, 0);
      ddr.add(c);
    }
    ddr.position.set(-20, -PKG.t, zOff + 34);
    add(ddr, { id: 'ddr4', info: 'laptop', extra: 'ddr4', name: 'Your DDR4 (on the motherboard)', labelAnchor: V(0, 1, -6.5) });

    // MX330 package with its two GDDR5 chips (GPU-3D)
    const mx = new THREE.Group();
    const mxSub = new THREE.Mesh(new THREE.BoxGeometry(23, 0.6, 23), MAT.substrate());
    mxSub.position.y = -0.3;
    const mxDie = new THREE.Mesh(new THREE.BoxGeometry(9.2, 0.33, 8.0), MAT.silicon());
    mxDie.position.y = 0.17;
    mx.add(mxSub, mxDie);
    for (let i = 0; i < 2; i++) {
      const gd = new THREE.Mesh(new THREE.BoxGeometry(12, 1.0, 14), MAT.mould());
      gd.position.set(20, 0.5, (i - 0.5) * 16);
      mx.add(gd);
    }
    mx.position.set(52, -PKG.t, zOff + 4);
    add(mx, { id: 'mx330', info: 'laptop', extra: 'mx330', name: 'Your MX330 + its own GDDR5', labelAnchor: V(-11.5, 0.4, -11.5) });

    // PCIe x4 between i5 and MX330, drawn as four pink lines
    const pcie = new THREE.Group();
    const pm = new THREE.MeshBasicMaterial({ color: 0xf472b6 });
    for (let k = 0; k < 4; k++) {
      const a = V(17, -PKG.t + 0.05, zOff - 3 + k * 2), b = V(40, -PKG.t + 0.05, zOff + 1 + k * 2);
      pcie.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.LineCurve3(a, b), 2, 0.12, 5), pm));
    }
    group.add(pcie);
  }

  // ----- Highlights for "What is in the M1" -----
  const paint = () => {
    dieTop.emissive.setHex(S.inside === 1 ? 0x0e3a52 : 0x000000);
    dramTops.forEach((t) => t.emissive.setHex(S.inside === 2 ? 0x4a3a00 : 0x000000));
  };
  paint();

  let glow = 0;
  const update = (dt, viewer) => {
    let moved = rebuildChannels();
    const show = !S.paused;
    dots.forEach((d) => { d.visible = show && curves.length > 0; });
    if (show && curves.length) {
      for (const d of dots) {
        d.userData.t = (d.userData.t + dt * 0.35) % 1;
        const t = d.userData.dir > 0 ? d.userData.t : 1 - d.userData.t;
        curves[d.userData.k].getPoint(t, d.position);
        d.position.y += 0.12;
      }
      moved = true;
    }
    if (S.inside === 1 || S.inside === 2) {
      glow += dt;
      const k = 0.5 + 0.5 * Math.sin(glow * 4);
      if (S.inside === 1) dieTop.emissive.setRGB(0.03 + 0.06 * k, 0.12 + 0.12 * k, 0.2 + 0.18 * k);
      else dramTops.forEach((t) => t.emissive.setRGB(0.25 + 0.2 * k, 0.18 + 0.15 * k, 0));
      moved = true;
    }
    if (moved) viewer.invalidate();
    return moved;
  };

  const act = (id, ui) => {
    if (id === 'inside') {
      S.inside = (S.inside + 1) % 4;
      const texts = [
        null,
        'On the one die (glowing blue): the 4 Firestorm and 4 Icestorm CPU cores, the GPU, the 16-core Neural Engine, the 8 MB system level cache, the memory controllers, the camera processor (ISP), video engines, the display engine, the SSD controller, the Thunderbolt / USB 4 controllers and the Secure Enclave. All of it is one slab of silicon about 11 mm across.',
        'On the package but NOT on the die (glowing amber): the two LPDDR4X memory packages, bought from a memory maker (SK hynix in the teardowns) and soldered beside the die on the same substrate. This is the "unified memory". It is close, which makes it fast and frugal; but it is separate chips, so it cannot be upgraded.',
        'Elsewhere on the Mac\'s logic board, outside the M1 altogether (grey): the SSD flash chips, the power chips that make the M1\'s many voltages, and the Wi-Fi / Bluetooth radio. The M1 controls the SSD, but the flash itself is not in it. Press once more to return.',
      ];
      const was3 = S.inside === 0 || S.inside === 3;
      if (was3) ui.reload(); else paint();
      if (S.inside) ui.caption(S.inside, 3, texts[S.inside], 'Typical'); else { ui.caption(0); ui.toast('Back to the M1 alone.'); }
      return;
    }
    if (id === 'laptop') {
      S.laptop = !S.laptop;
      ui.reload();
      if (S.laptop) ui.setExplode(0);
      if (S.laptop) ui.caption(1, -1, 'Your laptop at the same scale (positions Illustrative). Your i5 package carries no memory: your DDR4 sits centimetres away on the motherboard, and the MX330 is a separate processor with its own 2 GB of GDDR5, reached over four PCIe lanes (pink, 3.94 GB/s). A picture for the MX330 must be copied across that link; on the M1 the GPU reads it where it already lies, through the same eight channels as the CPU.', 'Typical');
      else { ui.caption(0); ui.toast('Comparison hidden.'); }
      return;
    }
    if (id === 'traffic') { S.paused = !S.paused; ui.toast(S.paused ? 'Memory traffic paused.' : 'Memory traffic: amber from the CPU, violet from the GPU, teal from the Neural Engine, all on the same channels.'); }
  };
  const stop = () => {};

  return { key: 'package', group, parts, frameScale: S.laptop ? 0.85 : 1.0, viewDir: V(-0.45, 0.62, 0.95), initialExplode: 0.6, update, act, stop };
}
