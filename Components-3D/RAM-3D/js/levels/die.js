// Level 2: the die, turned face-up so that its circuits can be studied.
// (In the package it lies face-down.) Layout from data/floorplan.js: Illustrative.
// Local axes: x across the die, z along it, y up; the die surface is at y = 0.
import * as THREE from 'three';
import { makePart, MAT, instanced } from './common.js';
import { floorplan, GROUP_COLORS } from '../data/floorplan.js';
import { mmTexture, drawBankTile } from '../util/textures.js';

export function buildDie(build) {
  const fp = floorplan(build);
  const group = new THREE.Group();
  const parts = [];
  const cx = (x) => x - fp.W / 2, cz = (z) => z - fp.H / 2;

  // ----- Silicon body, with the spine and band drawn on it -----
  const bodyTex = mmTexture(fp.W, fp.H, 120, (ctx) => {
    ctx.fillStyle = '#3c4250'; ctx.fillRect(0, 0, fp.W, fp.H);
    ctx.fillStyle = '#4b5263';
    ctx.fillRect(fp.W / 2 - fp.spine / 2, 0, fp.spine, fp.H);
    ctx.fillRect(0, fp.H / 2 - fp.band / 2, fp.W, fp.band);
  });
  const side = MAT.silicon();
  const body = new THREE.Mesh(new THREE.BoxGeometry(fp.W, 0.1, fp.H),
    [side, side, MAT.textured(bodyTex, { roughness: 0.4, metalness: 0.3 }), side, side, side]);
  body.position.y = -0.05;
  group.add(body);
  parts.push(makePart(body, { id: 'body', info: 'dieBody', name: 'Silicon die', label: false }));

  // ----- Banks -----
  for (const k of fp.banks) {
    const tex = mmTexture(k.w, k.h, 160, (ctx) => drawBankTile(ctx, { ...k, x: 0, z: 0 }, true));
    const top = MAT.textured(tex, { roughness: 0.45, metalness: 0.15 });
    const edge = new THREE.MeshStandardMaterial({ color: GROUP_COLORS[k.g % 4], roughness: 0.5 });
    const tile = new THREE.Mesh(new THREE.BoxGeometry(k.w, 0.02, k.h), [edge, edge, top, edge, edge, edge]);
    tile.position.set(cx(k.x + k.w / 2), 0.01, cz(k.z + k.h / 2));
    group.add(tile);
    const out = new THREE.Vector3(tile.position.x, 0, tile.position.z).normalize().multiplyScalar(0.9);
    parts.push(makePart(tile, {
      id: `bank-${k.g}-${k.b}`, info: 'bank', extra: { g: k.g, b: k.b }, name: `BG${k.g} · Bank ${k.b}`,
      drill: 'bank', explode: new THREE.Vector3(out.x, 0.6, out.z), labelMinExplode: build.bankGroups > 2 ? 0.3 : 0,
    }));
  }

  // ----- Control logic blocks in the central band -----
  for (const b of fp.blocks) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(b.w, 0.03, b.h),
      new THREE.MeshStandardMaterial({ color: b.color, roughness: 0.45, metalness: 0.2 }));
    m.position.set(cx(b.x + b.w / 2), 0.015, cz(b.z + b.h / 2));
    group.add(m);
    parts.push(makePart(m, { id: b.id, info: b.id, name: b.name, explode: new THREE.Vector3(0, 1.3, 0), labelMinExplode: 0.3 }));
  }

  // ----- Bond pads down the spine -----
  const pads = instanced(new THREE.BoxGeometry(0.1, 0.012, 0.1), MAT.gold(), fp.pads.map(([x, z]) => [cx(x), 0, cz(z)]));
  pads.position.y = 0.006;
  group.add(pads);
  parts.push(makePart(pads, { id: 'pads', info: 'pads', name: 'Bond pads', explode: new THREE.Vector3(0, 0.35, 0),
    labelAnchor: new THREE.Vector3(cx(fp.pads[0][0]), 0, cz(fp.pads[0][1])) }));

  // ----- Global data bus: from each bank group, along the band, to the serialiser -----
  const busMat = new THREE.MeshStandardMaterial({ color: 0x22d3ee, emissive: 0x0e7490, emissiveIntensity: 0.6, roughness: 0.4 });
  const bus = new THREE.Group();
  const bandTop = fp.H / 2 - fp.band / 2 + 0.05, bandBot = fp.H / 2 + fp.band / 2 - 0.05;
  for (const z of [bandTop, bandBot]) {
    for (let i = 0; i < 3; i++) {
      const line = new THREE.Mesh(new THREE.BoxGeometry(fp.W - 0.3, 0.008, 0.012), busMat);
      line.position.set(0, 0.004, cz(z + (z === bandTop ? i : -i) * 0.025));
      bus.add(line);
    }
  }
  group.add(bus);
  parts.push(makePart(bus, { id: 'bus', info: 'bus', name: 'Global data bus', explode: new THREE.Vector3(0, 0.9, 0),
    labelAnchor: new THREE.Vector3(fp.W / 2 - 0.4, 0, cz(bandBot)), labelMinExplode: 0.3 }));

  return { key: 'die', group, parts, frameScale: 0.9, viewDir: new THREE.Vector3(0.5, 0.9, 0.7) };
}
