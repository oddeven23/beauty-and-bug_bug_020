import * as THREE from "three";

/** Original low-poly samurai rig, built entirely from primitives (no external assets). */
export interface Rig {
  root: THREE.Group;
  body: THREE.Group;
  hips: THREE.Group;
  torso: THREE.Group;
  head: THREE.Group;
  armR: THREE.Group;
  armL: THREE.Group;
  legR: THREE.Group;
  legL: THREE.Group;
  sword: THREE.Group;
  blade: THREE.Mesh;
  bladeMat: THREE.MeshStandardMaterial;
  cape: THREE.Group | null;
}

const mat = (color: number, extra: Partial<THREE.MeshStandardMaterialParameters> = {}) =>
  new THREE.MeshStandardMaterial({ color, flatShading: true, roughness: 0.85, metalness: 0.05, ...extra });

const box = (w: number, h: number, d: number, m: THREE.Material, x = 0, y = 0, z = 0) => {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  mesh.position.set(x, y, z);
  return mesh;
};

export function buildFighter(boss: boolean): Rig {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  const cloth = mat(boss ? 0x1d1419 : 0x2b4c8c);
  const clothDark = mat(boss ? 0x0d0a0e : 0x1a2f5c);
  const armor = mat(boss ? 0x5a1118 : 0xc4c7d4, { metalness: 0.45, roughness: 0.5 });
  const skin = mat(0xd9a377);
  const trim = mat(boss ? 0xc99a3b : 0xe8a33d, { metalness: 0.5, roughness: 0.4 });
  const black = mat(0x0b0b0e);

  const hips = new THREE.Group();
  hips.position.y = 0.95;
  body.add(hips);

  const mkLeg = (x: number) => {
    const g = new THREE.Group();
    g.position.set(x, 0, 0);
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.23, 0.95, 6), clothDark);
    leg.position.y = -0.47;
    g.add(leg, box(0.22, 0.1, 0.36, black, 0, -0.93, 0.07));
    hips.add(g);
    return g;
  };
  const legR = mkLeg(0.16);
  const legL = mkLeg(-0.16);

  const torso = new THREE.Group();
  hips.add(torso);
  torso.add(
    box(0.56, 0.62, 0.32, cloth, 0, 0.36, 0),
    box(0.6, 0.12, 0.36, trim, 0, 0.04, 0),
    box(0.5, 0.34, 0.06, armor, 0, 0.46, 0.18),
    box(0.28, 0.14, 0.36, armor, 0.37, 0.68, 0),
    box(0.28, 0.14, 0.36, armor, -0.37, 0.68, 0),
  );

  const head = new THREE.Group();
  head.position.y = 0.88;
  torso.add(head);
  head.add(new THREE.Mesh(new THREE.IcosahedronGeometry(0.17, 0), skin));
  if (boss) {
    const helm = new THREE.Mesh(new THREE.SphereGeometry(0.23, 7, 4, 0, Math.PI * 2, 0, Math.PI / 2), armor);
    helm.position.y = 0.03;
    head.add(helm, box(0.34, 0.2, 0.1, black, 0, -0.03, 0.14));
    [-1, 1].forEach((s) => {
      const horn = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.46, 5), trim);
      horn.position.set(s * 0.22, 0.26, 0);
      horn.rotation.z = -s * 0.7;
      head.add(horn);
      const eye = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.035, 0.02), new THREE.MeshBasicMaterial({ color: 0xff2a2a }));
      eye.position.set(s * 0.07, 0.0, 0.2);
      head.add(eye);
    });
  } else {
    head.add(box(0.36, 0.06, 0.36, trim, 0, 0.07, 0), box(0.09, 0.14, 0.09, black, 0, 0.22, -0.06));
    head.add(box(0.28, 0.14, 0.3, black, 0, 0.12, -0.04));
  }

  const mkArm = (x: number) => {
    const g = new THREE.Group();
    g.position.set(x, 0.66, 0);
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.075, 0.56, 5), cloth);
    arm.position.y = -0.28;
    g.add(arm, box(0.11, 0.11, 0.11, skin, 0, -0.6, 0));
    torso.add(g);
    return g;
  };
  const armR = mkArm(0.36);
  const armL = mkArm(-0.36);

  // Katana: attached to the right hand, blade along local +Y.
  const sword = new THREE.Group();
  sword.position.set(0, -0.6, 0);
  sword.rotation.x = 1.6;
  const bladeLen = boss ? 1.7 : 1.1;
  const bladeMat = new THREE.MeshStandardMaterial({
    color: boss ? 0xc9c9d6 : 0xe6eef7,
    metalness: 0.8,
    roughness: 0.25,
    flatShading: true,
    emissive: boss ? 0x550000 : 0x000000,
    emissiveIntensity: 1,
  });
  const blade = new THREE.Mesh(new THREE.BoxGeometry(0.035, bladeLen, 0.075), bladeMat);
  blade.position.y = 0.2 + bladeLen / 2;
  const tsuba = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.025, 8), trim);
  tsuba.position.y = 0.2;
  sword.add(blade, tsuba, box(0.055, 0.34, 0.055, black, 0, 0.02, 0));
  armR.add(sword);

  let cape: THREE.Group | null = null;
  if (boss) {
    cape = new THREE.Group();
    cape.position.set(0, 0.72, -0.2);
    const capeMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(0.95, 1.7, 1, 1),
      new THREE.MeshStandardMaterial({ color: 0x6a0f1c, side: THREE.DoubleSide, flatShading: true, roughness: 0.9 }),
    );
    capeMesh.position.y = -0.82;
    cape.add(capeMesh);
    torso.add(cape);
    root.scale.setScalar(1.35);
  }

  return { root, body, hips, torso, head, armR, armL, legR, legL, sword, blade, bladeMat, cape };
}

/** Deep-dispose everything inside a scene graph. */
export function disposeTree(obj: THREE.Object3D) {
  obj.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.geometry) m.geometry.dispose();
    const mats = m.material ? (Array.isArray(m.material) ? m.material : [m.material]) : [];
    mats.forEach((mm) => {
      const anyM = mm as THREE.Material & { map?: THREE.Texture | null };
      anyM.map?.dispose();
      mm.dispose();
    });
  });
}
