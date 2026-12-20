import * as THREE from 'three';

// A "part" is anything the user can point at, select, drag, rotate or flip.
// Its assembled pose is remembered so that Explode and Reset can return to it.
export function makePart(obj, opts) {
  obj.userData.part = {
    id: opts.id,                 // unique within the level
    info: opts.info,             // key into PARTS (data/ddr4.js)
    extra: opts.extra || null,   // extra data for the info function
    name: opts.name,             // short name for the tooltip and label
    label: opts.label !== false, // show a floating label
    labelMinExplode: opts.labelMinExplode || 0, // show the label only when this far apart
    drill: opts.drill || null,   // level to open on double-click
    describe: opts.describe || null,       // (instanceId) => text, for parts made of many copies
    labelAnchor: opts.labelAnchor || null, // where the label points, in the part's own coordinates
  };
  obj.userData.home = { pos: obj.position.clone(), quat: obj.quaternion.clone() };
  obj.userData.explode = opts.explode ? opts.explode.clone() : new THREE.Vector3();
  obj.userData.offset = new THREE.Vector3(); // added by dragging
  return obj;
}

// Materials, shared between parts.
export const MAT = {
  gold: () => new THREE.MeshStandardMaterial({ color: 0xffcc55, metalness: 1, roughness: 0.22 }),
  solder: () => new THREE.MeshStandardMaterial({ color: 0xc9ccd2, metalness: 0.95, roughness: 0.28 }),
  mould: () => new THREE.MeshStandardMaterial({ color: 0x1b1c20, metalness: 0.0, roughness: 0.72 }),
  substrate: () => new THREE.MeshStandardMaterial({ color: 0x2b5a47, metalness: 0.0, roughness: 0.55 }),
  fr4Edge: () => new THREE.MeshStandardMaterial({ color: 0x8f8a5a, metalness: 0.0, roughness: 0.8 }),
  silicon: () => new THREE.MeshStandardMaterial({ color: 0x737c8c, metalness: 0.55, roughness: 0.25 }),
  capBody: () => new THREE.MeshStandardMaterial({ color: 0xb59263, metalness: 0.0, roughness: 0.6 }),
  capEnd: () => new THREE.MeshStandardMaterial({ color: 0xd8dce2, metalness: 0.9, roughness: 0.3 }),
  textured: (map, opts = {}) => new THREE.MeshStandardMaterial({ map, color: 0xffffff, metalness: 0.0, roughness: 0.5, ...opts }),
};

// A box whose top face (+y) and bottom face (-y) can carry their own materials.
// BoxGeometry face order: +x, -x, +y, -y, +z, -z.
export function boxWithFaces(w, h, d, side, top, bottom) {
  return new THREE.Mesh(new THREE.BoxGeometry(w, h, d), [side, side, top || side, bottom || side, side, side]);
}

// The ball grid of a DDR4 FBGA package: 6 columns (3 + 3, middle three empty), 0.8 mm pitch.
export function ballPositions(build) {
  const cols = [-3.2, -2.4, -1.6, 1.6, 2.4, 3.2];
  const out = [];
  for (let r = 0; r < build.ballRows; r++) {
    const z = (r - (build.ballRows - 1) / 2) * 0.8;
    for (const x of cols) out.push([x, z]);
  }
  return out;
}

export function instanced(geo, mat, positions, scale) {
  const m = new THREE.InstancedMesh(geo, mat, positions.length);
  const o = new THREE.Object3D();
  positions.forEach((p, i) => {
    o.position.set(p[0], p[1], p[2]);
    if (scale) o.scale.set(scale[0], scale[1], scale[2]);
    o.updateMatrix();
    m.setMatrixAt(i, o.matrix);
  });
  m.computeBoundingSphere();
  m.computeBoundingBox?.();
  return m;
}
