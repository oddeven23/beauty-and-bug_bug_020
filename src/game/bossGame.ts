import * as THREE from "three";
import { buildFighter, disposeTree, type Rig } from "./rig";

export type GameEvent = "dodged" | "parry" | "blocked" | "hit" | "evade" | "telegraph" | "finisher" | "death";
export type Action = "light" | "heavy" | "dodge" | "block" | "left" | "right";

export interface BossGameCallbacks {
  onPlayerHp(hp: number): void;
  onEvent(e: GameEvent): void;
  onDefeated(): void;
}

interface Pose {
  armRx: number; armRz: number; armLx: number; armLz: number;
  torsoY: number; torsoX: number; legRx: number; legLx: number;
  hipsY: number; pitch: number; k: number;
}

interface Fighter {
  rig: Rig;
  isBoss: boolean;
  x: number; z: number; y: number;
  face: 1 | -1;
  scale: number;
  state: string;
  t: number;
  pose: Pose;
  moving: number;
  walkPhase: number;
  vx: number;
}

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const damp = (a: number, b: number, k: number, dt: number) => a + (b - a) * (1 - Math.exp(-k * dt));
const rnd = (a: number, b: number) => a + Math.random() * (b - a);

const ARENA = 9;
const LIGHT_T = 0.44, HEAVY_T = 0.95;

export class BossGame {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera: THREE.PerspectiveCamera;
  private raf = 0;
  private last = 0;
  private disposed = false;
  private running = false;
  private ro: ResizeObserver;

  private player: Fighter;
  private boss: Fighter;
  private keys = { left: false, right: false, block: false };
  private buffer: { a: "light" | "heavy" | "dodge"; until: number } | null = null;

  private time = 0;
  private gameTime = 0;
  private finisherAt = rnd(22, 28);
  private finisherStarted = false;
  private playerHp = 100;
  private shake = 0;
  private timeScale = 1;
  private slowUntil = 0;
  private deathTimer = 0;
  private defeatedFired = false;
  private bossCooldown = 2.6;
  private bossHitDone = false;
  private camDist = 11;
  private camLook = new THREE.Vector3(0, 1.4, 0);
  private ghostTimer = 0;
  private dashDir = 0;

  private arcGeo = new THREE.RingGeometry(0.95, 1.55, 24, 1, -0.9, 2.5);
  private arcs: { mesh: THREE.Mesh; life: number; max: number; base: number }[] = [];
  private bigSlash: THREE.Mesh;
  private bigSlashLife = 0;
  private sparks: { mesh: THREE.Mesh; vel: THREE.Vector3; life: number }[] = [];
  private ghosts: { group: THREE.Object3D; mat: THREE.MeshBasicMaterial; life: number }[] = [];
  private petals: THREE.Points;
  private aura: THREE.Group;
  private auraRing: THREE.Mesh;
  private dangerRing: THREE.Mesh;
  private bossLight: THREE.PointLight;
  private embers: THREE.Points;
  private bgTex: THREE.CanvasTexture;
  private boundKeyDown: (e: KeyboardEvent) => void;
  private boundKeyUp: (e: KeyboardEvent) => void;
  private boundBlur: () => void;

  constructor(private container: HTMLElement, private cb: BossGameCallbacks, private reduced = false) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
    this.renderer.domElement.style.cssText = "display:block;width:100%;height:100%;touch-action:none;";
    container.appendChild(this.renderer.domElement);

    this.camera = new THREE.PerspectiveCamera(48, 1, 0.1, 150);

    // ---- Sky gradient background ----
    const c = document.createElement("canvas");
    c.width = 4;
    c.height = 256;
    const g = c.getContext("2d")!;
    const grd = g.createLinearGradient(0, 0, 0, 256);
    grd.addColorStop(0, "#0a0716");
    grd.addColorStop(0.55, "#2a1233");
    grd.addColorStop(0.85, "#7a1f2e");
    grd.addColorStop(1, "#c4552f");
    g.fillStyle = grd;
    g.fillRect(0, 0, 4, 256);
    this.bgTex = new THREE.CanvasTexture(c);
    this.scene.background = this.bgTex;
    this.scene.fog = new THREE.Fog(0x2a1233, 16, 58);

    // ---- Lights ----
    this.scene.add(new THREE.HemisphereLight(0x8c8cc8, 0x2a1418, 0.9));
    const moonLight = new THREE.DirectionalLight(0xbfc8ff, 1.15);
    moonLight.position.set(-6, 12, 8);
    this.scene.add(moonLight);
    this.bossLight = new THREE.PointLight(0xff2a1a, 2.2, 14, 1.6);
    this.scene.add(this.bossLight);

    this.buildEnvironment();

    // ---- Fighters ----
    this.player = this.makeFighter(false, -3.2);
    this.boss = this.makeFighter(true, 3.2);
    this.scene.add(this.player.rig.root, this.boss.rig.root);

    // aura
    this.aura = new THREE.Group();
    const auraMat = new THREE.MeshBasicMaterial({ color: 0xff2a2a, transparent: true, opacity: 0.09, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    for (let i = 0; i < 3; i++) {
      const cone = new THREE.Mesh(new THREE.ConeGeometry(0.8 + i * 0.25, 3.4, 6, 1, true), auraMat);
      cone.position.y = 1.7;
      cone.rotation.y = i;
      this.aura.add(cone);
    }
    this.scene.add(this.aura);
    this.auraRing = new THREE.Mesh(
      new THREE.RingGeometry(1.1, 1.35, 32),
      new THREE.MeshBasicMaterial({ color: 0xff3322, transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }),
    );
    this.auraRing.rotation.x = -Math.PI / 2;
    this.auraRing.position.y = 0.04;
    this.scene.add(this.auraRing);

    const ePos = new Float32Array(36 * 3);
    for (let i = 0; i < 36; i++) {
      ePos[i * 3] = rnd(-1, 1);
      ePos[i * 3 + 1] = rnd(0, 3.5);
      ePos[i * 3 + 2] = rnd(-1, 1);
    }
    const eGeo = new THREE.BufferGeometry();
    eGeo.setAttribute("position", new THREE.BufferAttribute(ePos, 3));
    this.embers = new THREE.Points(eGeo, new THREE.PointsMaterial({ color: 0xff7a3a, size: 0.09, transparent: true, opacity: 0.9, depthWrite: false }));
    this.scene.add(this.embers);

    // danger ring that shrinks around the player during the finishing attack
    this.dangerRing = new THREE.Mesh(
      new THREE.RingGeometry(0.9, 1.05, 40),
      new THREE.MeshBasicMaterial({ color: 0xff2020, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }),
    );
    this.dangerRing.rotation.x = -Math.PI / 2;
    this.dangerRing.position.y = 0.05;
    this.scene.add(this.dangerRing);

    // slash arcs pool
    for (let i = 0; i < 6; i++) {
      const m = new THREE.Mesh(
        this.arcGeo,
        new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }),
      );
      m.visible = false;
      this.scene.add(m);
      this.arcs.push({ mesh: m, life: 0, max: 1, base: 1 });
    }
    this.bigSlash = new THREE.Mesh(
      new THREE.BoxGeometry(22, 0.16, 0.05),
      new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }),
    );
    this.bigSlash.visible = false;
    this.scene.add(this.bigSlash);

    // sparks pool
    const sparkGeo = new THREE.BoxGeometry(0.08, 0.08, 0.08);
    for (let i = 0; i < 28; i++) {
      const m = new THREE.Mesh(sparkGeo, new THREE.MeshBasicMaterial({ color: 0xffd27a, transparent: true }));
      m.visible = false;
      this.scene.add(m);
      this.sparks.push({ mesh: m, vel: new THREE.Vector3(), life: 0 });
    }

    // falling petals
    const n = 180;
    const pPos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      pPos[i * 3] = rnd(-16, 16);
      pPos[i * 3 + 1] = rnd(0, 12);
      pPos[i * 3 + 2] = rnd(-14, 8);
    }
    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute("position", new THREE.BufferAttribute(pPos, 3));
    this.petals = new THREE.Points(pGeo, new THREE.PointsMaterial({ color: 0xffb3c6, size: 0.13, transparent: true, opacity: 0.85, depthWrite: false }));
    this.scene.add(this.petals);

    // ---- Resize / input ----
    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(container);
    this.resize();

    this.boundKeyDown = (e) => this.onKey(e, true);
    this.boundKeyUp = (e) => this.onKey(e, false);
    this.boundBlur = () => {
      this.keys.left = this.keys.right = this.keys.block = false;
    };
    window.addEventListener("keydown", this.boundKeyDown);
    window.addEventListener("keyup", this.boundKeyUp);
    window.addEventListener("blur", this.boundBlur);

    this.cb.onPlayerHp(100);
    this.last = performance.now();
    this.raf = requestAnimationFrame(this.loop);
  }

  /* ------------------------------------------------------------ */
  start() {
    this.running = true;
  }

  press(a: Action) {
    if (this.disposed) return;
    if (a === "left" || a === "right" || a === "block") {
      this.keys[a] = true;
      return;
    }
    if (!this.running || this.player.state === "dead") return;
    this.buffer = { a, until: this.time + 0.28 };
  }

  release(a: Action) {
    if (a === "left" || a === "right" || a === "block") this.keys[a] = false;
  }

  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    cancelAnimationFrame(this.raf);
    this.ro.disconnect();
    window.removeEventListener("keydown", this.boundKeyDown);
    window.removeEventListener("keyup", this.boundKeyUp);
    window.removeEventListener("blur", this.boundBlur);
    this.ghosts.forEach((g) => g.mat.dispose());
    this.ghosts = [];
    disposeTree(this.scene);
    this.bgTex.dispose();
    this.arcGeo.dispose();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
    this.renderer.domElement.remove();
    this.scene.clear();
  }

  /* ------------------------------------------------------------ */
  private onKey(e: KeyboardEvent, down: boolean) {
    const k = e.key.toLowerCase();
    const map: Record<string, Action> = { j: "light", k: "heavy", " ": "dodge", l: "block", a: "left", d: "right", arrowleft: "left", arrowright: "right" };
    const a = map[k];
    if (!a) return;
    e.preventDefault();
    if (down) {
      if (e.repeat) return;
      this.press(a);
    } else this.release(a);
  }

  private resize() {
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  private makeFighter(isBoss: boolean, x: number): Fighter {
    const rig = buildFighter(isBoss);
    const pose: Pose = { armRx: -1, armRz: -0.45, armLx: -1.15, armLz: 0.5, torsoY: 0.25, torsoX: 0.06, legRx: 0.3, legLx: -0.35, hipsY: 0.92, pitch: 0, k: 10 };
    return { rig, isBoss, x, z: 0, y: 0, face: isBoss ? -1 : 1, scale: isBoss ? 1.35 : 1, state: "idle", t: 0, pose, moving: 0, walkPhase: 0, vx: 0 };
  }

  private buildEnvironment() {
    const stone = new THREE.MeshStandardMaterial({ color: 0x2c2733, flatShading: true, roughness: 1 });
    const floorOuter = new THREE.Mesh(new THREE.PlaneGeometry(160, 160), new THREE.MeshStandardMaterial({ color: 0x120d17, roughness: 1 }));
    floorOuter.rotation.x = -Math.PI / 2;
    floorOuter.position.y = -0.02;
    const arena = new THREE.Mesh(new THREE.CylinderGeometry(15, 15.6, 0.3, 10), stone);
    arena.position.y = -0.17;
    const ring = new THREE.Mesh(new THREE.RingGeometry(11.5, 11.8, 10), new THREE.MeshBasicMaterial({ color: 0x8c1d2c, side: THREE.DoubleSide }));
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.01;
    const line = new THREE.Mesh(new THREE.PlaneGeometry(18, 0.06), new THREE.MeshBasicMaterial({ color: 0x5a3a48 }));
    line.rotation.x = -Math.PI / 2;
    line.position.y = 0.012;
    this.scene.add(floorOuter, arena, ring, line);

    // moon
    const moon = new THREE.Mesh(new THREE.SphereGeometry(5, 14, 10), new THREE.MeshBasicMaterial({ color: 0xffe2cf, fog: false }));
    moon.position.set(-10, 15, -45);
    const halo = new THREE.Mesh(new THREE.SphereGeometry(7.5, 14, 10), new THREE.MeshBasicMaterial({ color: 0xff5a4a, transparent: true, opacity: 0.15, fog: false, depthWrite: false }));
    halo.position.copy(moon.position);
    this.scene.add(moon, halo);

    // mountains
    const mtn = new THREE.MeshStandardMaterial({ color: 0x1a1022, flatShading: true });
    for (let i = 0; i < 9; i++) {
      const h = rnd(10, 20);
      const m = new THREE.Mesh(new THREE.ConeGeometry(rnd(8, 14), h, 5), mtn);
      m.position.set(-50 + i * 12 + rnd(-3, 3), h / 2 - 1, rnd(-58, -48));
      this.scene.add(m);
    }

    // pillars + lanterns
    const wood = new THREE.MeshStandardMaterial({ color: 0x3a1c1c, flatShading: true });
    const lantern = new THREE.MeshBasicMaterial({ color: 0xffb04a });
    for (let i = 0; i < 8; i++) {
      const a = Math.PI * (1.04 + 0.92 * (i / 7)); // back half only, never between camera and fighters
      const px = Math.cos(a) * 14;
      const pz = Math.sin(a) * 14 - 2;
      const pil = new THREE.Mesh(new THREE.BoxGeometry(0.9, 6, 0.9), wood);
      pil.position.set(px, 3, pz);
      const cap = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.3, 1.5), wood);
      cap.position.set(px, 6.1, pz);
      const lan = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.55, 0.4), lantern);
      lan.position.set(px, 4.4, pz + (pz > 0 ? -0.6 : 0.6));
      this.scene.add(pil, cap, lan);
    }

    // torii gate
    const red = new THREE.MeshStandardMaterial({ color: 0x9a1f26, flatShading: true });
    const gate = new THREE.Group();
    [-3.4, 3.4].forEach((gx) => {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.5, 8, 6), red);
      col.position.set(gx, 4, 0);
      gate.add(col);
    });
    const b1 = new THREE.Mesh(new THREE.BoxGeometry(10.5, 0.55, 0.7), red);
    b1.position.y = 8;
    const b2 = new THREE.Mesh(new THREE.BoxGeometry(8, 0.4, 0.55), red);
    b2.position.y = 6.6;
    gate.add(b1, b2);
    gate.position.set(0, 0, -13);
    this.scene.add(gate);
  }

  /* ------------------------------------------------------------ */
  private setState(f: Fighter, s: string) {
    f.state = s;
    f.t = 0;
  }

  private targetPose(f: Fighter): Pose {
    const s = f.state;
    const t = f.t;
    const br = Math.sin(this.time * 2.2 + (f.isBoss ? 1.5 : 0)) * 0.03;
    const p: Pose = { armRx: -1 + br, armRz: -0.45, armLx: -1.15 + br, armLz: 0.5, torsoY: 0.25, torsoX: 0.06, legRx: 0.3, legLx: -0.35, hipsY: 0.92 + br * 0.3, pitch: 0, k: 10 };
    const set = (o: Partial<Pose>) => Object.assign(p, o);
    if (f.moving > 0.1 && (s === "idle" || s === "block")) {
      const sw = Math.sin(f.walkPhase) * 0.75 * f.moving;
      p.legRx += sw;
      p.legLx -= sw;
      p.hipsY += Math.abs(Math.cos(f.walkPhase)) * 0.04;
    }
    switch (s) {
      case "light":
        if (t < 0.12) set({ armRx: -2.6, armLx: -2.5, torsoY: -0.6, torsoX: -0.1, k: 24 });
        else if (t < 0.3) set({ armRx: 0.15, armLx: 0.05, torsoY: 0.85, torsoX: 0.3, hipsY: 0.85, legRx: 0.7, legLx: -0.6, k: 32 });
        else set({ k: 12 });
        break;
      case "heavy":
        if (t < 0.45) set({ armRx: -3.05, armLx: -2.95, torsoX: -0.38, hipsY: 0.86, legRx: 0.7, legLx: -0.7, k: 9 });
        else if (t < 0.62) set({ armRx: 0.5, armLx: 0.4, torsoX: 0.65, torsoY: 0.5, hipsY: 0.78, legRx: 0.9, legLx: -0.8, k: 34 });
        else set({ armRx: 0.4, armLx: 0.3, torsoX: 0.4, k: 8 });
        break;
      case "dodge":
        set({ armRx: -0.4, armLx: -0.4, armRz: -0.2, armLz: 0.2, torsoX: 0.55, hipsY: 0.72, legRx: 1.0, legLx: -1.0, pitch: 0.28, k: 24 });
        break;
      case "block":
        set({ armRx: -1.5, armLx: -1.5, armRz: -0.95, armLz: 0.95, torsoX: -0.05, torsoY: 0.1, hipsY: 0.87, k: 20 });
        break;
      case "hurt":
        set({ torsoX: -0.5, armRx: -0.3, armLx: -0.3, armRz: -0.9, armLz: 0.9, hipsY: 0.85, pitch: -0.15, k: 25 });
        break;
      case "stagger":
        set({ torsoX: -0.5, armRx: -0.6, armLx: -0.6, armRz: -1.1, armLz: 1.1, pitch: -0.2, k: 22 });
        break;
      case "slash":
        if (t < 0.72) set({ armRx: -2.75, armLx: -2.7, torsoX: -0.3, torsoY: -0.5, legRx: 0.6, legLx: -0.6, k: 8 });
        else if (t < 0.9) set({ armRx: 0.2, armLx: 0.1, torsoX: 0.55, torsoY: 0.7, hipsY: 0.8, k: 38 });
        else set({ armRx: 0.2, torsoX: 0.3, k: 8 });
        break;
      case "thrust":
        if (t < 0.65) set({ armRx: -1.3, armLx: -1.3, armRz: -0.9, armLz: 0.9, torsoY: -1.0, legRx: 0.8, legLx: -0.8, hipsY: 0.85, k: 8 });
        else if (t < 0.9) set({ armRx: -1.57, armLx: -1.57, armRz: -0.4, armLz: 0.4, torsoY: 0.3, torsoX: 0.4, legRx: 1.0, legLx: -0.9, k: 38 });
        else set({ k: 8 });
        break;
      case "charge":
        set({ armRx: -3.1, armLx: -3.0, torsoX: -0.22, hipsY: 0.9, legRx: 0.5, legLx: -0.5, k: 6 });
        break;
      case "strike":
        set({ armRx: 0.55, armLx: 0.5, torsoX: 0.85, torsoY: 0.45, hipsY: 0.78, legRx: 1.0, legLx: -0.8, k: 45 });
        break;
      case "dead":
        set({ armRx: 0.2, armLx: 0.3, armRz: -1.2, armLz: 1.2, torsoX: 0.1, torsoY: 0, hipsY: 0.55, legRx: 0.2, legLx: -0.1, pitch: -1.5, k: 5 });
        break;
      default:
        break;
    }
    return p;
  }

  private applyPose(f: Fighter, dt: number) {
    const tgt = this.targetPose(f);
    const p = f.pose;
    const k = tgt.k;
    (Object.keys(p) as (keyof Pose)[]).forEach((key) => {
      if (key === "k") return;
      p[key] = damp(p[key], tgt[key], k, dt);
    });
    const r = f.rig;
    r.armR.rotation.set(p.armRx, 0, p.armRz);
    r.armL.rotation.set(p.armLx, 0, p.armLz);
    r.torso.rotation.set(p.torsoX, p.torsoY, 0);
    r.legR.rotation.x = p.legRx;
    r.legL.rotation.x = p.legLx;
    r.hips.position.y = p.hipsY * 1.03;
    r.body.rotation.x = p.pitch;
    r.root.position.set(f.x, f.y, f.z);
    r.root.rotation.y = f.face * (Math.PI / 2);
    if (r.cape) r.cape.rotation.x = 0.18 + Math.sin(this.time * 3) * 0.08 + Math.abs(f.vx) * 0.04;
  }

  /* ------------------------------------------------------------ */
  private spawnArc(f: Fighter, color: number, scale: number, rotZ: number) {
    const a = this.arcs.find((x) => x.life <= 0);
    if (!a) return;
    a.life = a.max = 0.28;
    a.base = scale;
    a.mesh.visible = true;
    (a.mesh.material as THREE.MeshBasicMaterial).color.setHex(color);
    a.mesh.position.set(f.x + f.face * 0.5 * f.scale, 1.25 * f.scale, f.z + 0.05);
    a.mesh.rotation.set(0, 0, f.face === 1 ? rotZ : -rotZ);
    a.mesh.scale.set(f.face * scale, scale, scale);
  }

  private burst(x: number, y: number, z: number, n: number, color: number) {
    let c = 0;
    for (const s of this.sparks) {
      if (c >= n) break;
      if (s.life > 0) continue;
      s.life = rnd(0.25, 0.5);
      s.mesh.visible = true;
      (s.mesh.material as THREE.MeshBasicMaterial).color.setHex(color);
      s.mesh.position.set(x, y, z);
      s.vel.set(rnd(-4, 4), rnd(1, 5), rnd(-2, 2));
      c++;
    }
  }

  private ghost(f: Fighter) {
    if (this.ghosts.length > 7) return;
    const g = f.rig.root.clone(true);
    const mat = new THREE.MeshBasicMaterial({ color: f.isBoss ? 0xff3a3a : 0x7fb3ff, transparent: true, opacity: 0.45, depthWrite: false });
    g.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh) m.material = mat;
    });
    this.scene.add(g);
    this.ghosts.push({ group: g, mat, life: 0.38 });
  }

  private bossDodge() {
    const b = this.boss;
    if (b.state === "charge" || b.state === "strike" || b.state === "dead") {
      this.cb.onEvent("dodged");
      return;
    }
    this.setState(b, "dodge");
    this.dashDir = b.x + 3.2 > ARENA ? -1 : 1; // normally retreat away from the player
    if (this.player.x > b.x) this.dashDir = -1;
    this.ghost(b);
    this.bossCooldown = Math.max(this.bossCooldown, 1.3);
    this.cb.onEvent("dodged");
  }

  private startPlayerAction(a: "light" | "heavy" | "dodge") {
    const p = this.player;
    if (a === "dodge") {
      this.setState(p, "dodge");
      this.dashDir = this.keys.left ? -1 : this.keys.right ? 1 : -p.face; // default: away from the boss
      this.ghost(p);
      this.ghostTimer = 0;
      return;
    }
    this.setState(p, a);
    // The Sword Saint reads every strike and is gone before it lands.
    const dist = Math.abs(this.boss.x - p.x);
    if (dist < (a === "light" ? 5.2 : 6)) window.setTimeout(() => !this.disposed && this.bossDodge(), 50);
  }

  /* ------------------------------------------------------------ */
  private updatePlayer(dt: number) {
    const p = this.player;
    const b = this.boss;
    p.t += dt;
    p.face = b.x >= p.x ? 1 : -1;
    const dir = (this.keys.right ? 1 : 0) - (this.keys.left ? 1 : 0);

    if (p.state === "dead") return;

    // state exits
    if (p.state === "light" && p.t > LIGHT_T) this.setState(p, "idle");
    else if (p.state === "heavy" && p.t > HEAVY_T) this.setState(p, "idle");
    else if (p.state === "dodge" && p.t > 0.4) this.setState(p, "idle");
    else if (p.state === "hurt" && p.t > 0.38) this.setState(p, "idle");

    const free = p.state === "idle" || p.state === "block";
    if (free) {
      if (this.keys.block && p.state !== "block") this.setState(p, "block");
      else if (!this.keys.block && p.state === "block" && p.t > 0.12) this.setState(p, "idle");
    }

    if (free && this.buffer && this.time < this.buffer.until) {
      const a = this.buffer.a;
      this.buffer = null;
      this.startPlayerAction(a);
    } else if (this.buffer && this.time >= this.buffer.until) this.buffer = null;

    // movement
    let vx = 0;
    if (p.state === "idle") vx = dir * 4.4;
    else if (p.state === "block") vx = dir * 1.6;
    else if (p.state === "light") vx = p.t > 0.08 && p.t < 0.28 ? p.face * 3.0 : 0;
    else if (p.state === "heavy") vx = p.t > 0.4 && p.t < 0.6 ? p.face * 4.2 : 0;
    else if (p.state === "dodge") {
      vx = p.t < 0.3 ? this.dashDir * 10 * (1 - p.t / 0.36) : 0;
      this.ghostTimer -= dt;
      if (this.ghostTimer <= 0 && p.t < 0.28) {
        this.ghost(p);
        this.ghostTimer = 0.07;
      }
      p.y = Math.sin(Math.min(1, p.t / 0.4) * Math.PI) * 0.25;
    }
    if (p.state !== "dodge") p.y = damp(p.y, 0, 14, dt);
    p.vx = vx;
    p.x = clamp(p.x + vx * dt, -ARENA, ARENA);
    p.moving = damp(p.moving, free && dir !== 0 ? 1 : 0, 14, dt);
    p.walkPhase += dt * 11 * (dir * p.face >= 0 ? 1 : -1);
    // body separation
    const minSep = 1.5;
    if (Math.abs(b.x - p.x) < minSep) p.x = b.x - Math.sign(b.x - p.x || 1) * minSep;
    p.x = clamp(p.x, -ARENA, ARENA);

    // light attack arc (cosmetic only: nothing can ever be hit)
    if (p.state === "light" && p.t > 0.12 && p.t - dt <= 0.12) this.spawnArc(p, 0xcfe6ff, 1.15, -0.2);
    if (p.state === "heavy" && p.t > 0.45 && p.t - dt <= 0.45) this.spawnArc(p, 0xffe9a8, 1.6, 0.25);
  }

  private bossHitPlayer(kind: "slash" | "thrust") {
    const p = this.player;
    this.bossHitDone = true;
    const dmgBase = kind === "slash" ? 16 : 14;
    if (p.state === "dodge" && p.t < 0.32) {
      this.cb.onEvent("evade");
      return;
    }
    if (p.state === "block" && Math.sign(this.boss.x - p.x) === p.face) {
      if (p.t < 0.26) {
        this.cb.onEvent("parry");
        this.burst(p.x + p.face * 0.8, 1.3, 0, 16, 0xfff2a8);
        this.shake = Math.max(this.shake, 0.18);
        this.setState(this.boss, "stagger");
        this.bossCooldown = 2.2;
      } else {
        this.cb.onEvent("blocked");
        this.burst(p.x + p.face * 0.8, 1.3, 0, 8, 0xffd27a);
        this.damagePlayer(3);
        p.x = clamp(p.x - p.face * 0.7, -ARENA, ARENA);
      }
      return;
    }
    this.damagePlayer(dmgBase);
    this.setState(p, "hurt");
    p.x = clamp(p.x - p.face * 0.9, -ARENA, ARENA);
    this.burst(p.x, 1.2, 0, 12, 0xff4a3a);
    this.shake = Math.max(this.shake, 0.4);
    this.cb.onEvent("hit");
  }

  private damagePlayer(n: number) {
    // Chip damage can never kill: only the unavoidable finishing attack can.
    const floor = 18;
    this.playerHp = Math.max(floor, this.playerHp - n);
    this.cb.onPlayerHp(this.playerHp);
  }

  private updateBoss(dt: number) {
    const b = this.boss;
    const p = this.player;
    b.t += dt;
    b.face = p.x >= b.x ? 1 : -1;
    const dist = Math.abs(p.x - b.x);
    let vx = 0;

    if (this.player.state === "dead") {
      b.moving = damp(b.moving, 0, 10, dt);
      return;
    }

    switch (b.state) {
      case "idle": {
        this.bossCooldown -= dt;
        const want = 3.3;
        const dir = Math.sign(b.x - p.x) || 1;
        if (dist > want + 0.5) vx = -dir * 3.2;
        else if (dist < want - 1.0) vx = dir * 2.4;
        if (this.bossCooldown <= 0 && dist < 5.2 && !this.finisherStarted) {
          const kind = Math.random() < 0.55 ? "slash" : "thrust";
          this.setState(b, kind);
          this.bossHitDone = false;
          this.cb.onEvent("telegraph");
        }
        break;
      }
      case "slash": {
        if (b.t < 0.72) {
          b.rig.bladeMat.emissiveIntensity = 1 + Math.sin(b.t * 30) * 0.4 + b.t * 2;
        } else if (b.t < 0.9) {
          if (!this.bossHitDone && b.t > 0.76) {
            this.spawnArc(b, 0xff4a3a, 2.2, 0.1);
            if (dist < 4.3) this.bossHitPlayer("slash");
            else this.bossHitDone = true;
          }
        } else if (b.t > 1.35) {
          this.setState(b, "idle");
          this.bossCooldown = rnd(1.6, 2.6);
        }
        break;
      }
      case "thrust": {
        if (b.t > 0.65 && b.t < 0.88) {
          vx = b.face * 13;
          if (!this.bossHitDone && dist < 2.4) this.bossHitPlayer("thrust");
        }
        if (b.t > 0.65 && b.t - dt <= 0.65) this.spawnArc(b, 0xff6a4a, 1.8, 1.2);
        if (b.t > 1.3) {
          this.setState(b, "idle");
          this.bossCooldown = rnd(1.6, 2.6);
        }
        break;
      }
      case "dodge": {
        vx = b.t < 0.28 ? this.dashDir * 12 * (1 - b.t / 0.34) : 0;
        if (b.t < 0.26 && Math.floor(b.t * 18) !== Math.floor((b.t - dt) * 18)) this.ghost(b);
        b.z = Math.sin(Math.min(1, b.t / 0.4) * Math.PI) * 0.9;
        if (b.t > 0.42) {
          b.z = 0;
          this.setState(b, "idle");
        }
        break;
      }
      case "stagger":
        if (b.t > 0.8) this.setState(b, "idle");
        break;
      case "charge": {
        // unavoidable finishing attack: telegraph
        const k = clamp(b.t / 1.9, 0, 1);
        b.rig.bladeMat.emissiveIntensity = 1 + k * 7;
        const mat = this.dangerRing.material as THREE.MeshBasicMaterial;
        mat.opacity = 0.25 + k * 0.6;
        this.dangerRing.position.x = this.player.x;
        this.dangerRing.scale.setScalar(3.2 - k * 2.0);
        this.bossLight.intensity = 2.2 + k * 5;
        if (b.t > 1.9) {
          // blink next to the player, no matter where they ran
          this.ghost(b);
          b.x = clamp(p.x + 2.0, -ARENA, ARENA + 1);
          b.face = -1;
          this.setState(b, "strike");
          this.ghost(b);
        }
        break;
      }
      case "strike": {
        if (b.t > 0.12 && b.t - dt <= 0.12) this.finisherLands();
        if (b.t > 1.3) this.setState(b, "idle");
        break;
      }
      default:
        break;
    }

    if (b.state !== "dodge") b.z = damp(b.z, 0, 12, dt);
    b.vx = vx;
    b.x = clamp(b.x + vx * dt, -ARENA - 1, ARENA + 1);
    if (Math.abs(b.x - p.x) < 1.5 && b.state !== "strike") b.x = p.x + (b.x >= p.x ? 1 : -1) * 1.5;
    b.moving = damp(b.moving, b.state === "idle" && Math.abs(vx) > 0.5 ? 1 : 0, 12, dt);
    b.walkPhase += dt * 9 * (vx * b.face >= 0 ? 1 : -1);
    if (b.state !== "slash" && b.state !== "charge") {
      b.rig.bladeMat.emissiveIntensity = damp(b.rig.bladeMat.emissiveIntensity, 1, 8, dt);
    }
  }

  private startFinisher() {
    this.finisherStarted = true;
    const b = this.boss;
    this.ghost(b);
    b.x = clamp(this.player.x + 4.2, -ARENA, ARENA + 1);
    b.z = 0;
    this.setState(b, "charge");
    this.cb.onEvent("finisher");
  }

  private finisherLands() {
    const p = this.player;
    // Unavoidable: ignores dodge i-frames and guards.
    this.playerHp = 0;
    this.cb.onPlayerHp(0);
    this.setState(p, "dead");
    this.keys.left = this.keys.right = this.keys.block = false;
    this.buffer = null;
    this.deathTimer = 0;
    this.shake = this.reduced ? 0.2 : 0.9;
    this.timeScale = 0.25;
    this.slowUntil = this.time + 0.9;
    this.burst(p.x, 1.2, 0, 26, 0xff3a2a);
    this.bigSlashLife = 0.8;
    this.bigSlash.visible = true;
    this.bigSlash.position.set(p.x, 1.3, 0.2);
    this.bigSlash.rotation.z = 0.32;
    (this.dangerRing.material as THREE.MeshBasicMaterial).opacity = 0;
    this.cb.onEvent("death");
  }

  /* ------------------------------------------------------------ */
  private updateEffects(dt: number) {
    for (const a of this.arcs) {
      if (a.life <= 0) continue;
      a.life -= dt;
      const k = Math.max(0, a.life / a.max);
      (a.mesh.material as THREE.MeshBasicMaterial).opacity = k * 0.9;
      const sc = a.base * (1 + (1 - k) * 0.3);
      a.mesh.scale.set(Math.sign(a.mesh.scale.x) * sc, sc, sc);
      a.mesh.rotation.z += (a.mesh.scale.x > 0 ? -1 : 1) * dt * 3;
      if (a.life <= 0) a.mesh.visible = false;
    }
    if (this.bigSlashLife > 0) {
      this.bigSlashLife -= dt;
      const k = Math.max(0, this.bigSlashLife / 0.8);
      (this.bigSlash.material as THREE.MeshBasicMaterial).opacity = k;
      this.bigSlash.scale.set(1, 1 + (1 - k) * 2, 1);
      if (this.bigSlashLife <= 0) this.bigSlash.visible = false;
    }
    for (const s of this.sparks) {
      if (s.life <= 0) continue;
      s.life -= dt;
      s.vel.y -= 14 * dt;
      s.mesh.position.addScaledVector(s.vel, dt);
      (s.mesh.material as THREE.MeshBasicMaterial).opacity = clamp(s.life * 3, 0, 1);
      if (s.life <= 0) s.mesh.visible = false;
    }
    for (let i = this.ghosts.length - 1; i >= 0; i--) {
      const g = this.ghosts[i];
      g.life -= dt;
      g.mat.opacity = Math.max(0, g.life / 0.38) * 0.45;
      if (g.life <= 0) {
        this.scene.remove(g.group);
        g.mat.dispose();
        this.ghosts.splice(i, 1);
      }
    }
    // petals drift
    const pos = this.petals.geometry.getAttribute("position") as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      let y = pos.getY(i) - dt * (0.7 + (i % 5) * 0.15);
      let x = pos.getX(i) + dt * (0.5 + Math.sin(this.time + i) * 0.4);
      if (y < 0) y = 12;
      if (x > 16) x = -16;
      pos.setXYZ(i, x, y, pos.getZ(i));
    }
    pos.needsUpdate = true;

    // boss aura
    const b = this.boss;
    const charging = b.state === "charge" || b.state === "strike";
    this.aura.position.set(b.x, 0, b.z);
    this.aura.scale.setScalar(b.rig.root.scale.x * (charging ? 1.6 : 1) * (1 + Math.sin(this.time * 4) * 0.05));
    this.aura.rotation.y += dt * (charging ? 3 : 1);
    this.auraRing.position.x = b.x;
    this.auraRing.position.z = b.z;
    this.auraRing.scale.setScalar((charging ? 1.9 : 1.2) + Math.sin(this.time * 3) * 0.1);
    const ep = this.embers.geometry.getAttribute("position") as THREE.BufferAttribute;
    for (let i = 0; i < ep.count; i++) {
      let y = ep.getY(i) + dt * (0.8 + (i % 4) * 0.4);
      if (y > 3.6) y = 0;
      ep.setY(i, y);
    }
    ep.needsUpdate = true;
    this.embers.position.set(b.x, 0, b.z);
    this.embers.scale.setScalar(b.rig.root.scale.x);
    this.bossLight.position.set(b.x, 2.2, b.z + 1.2);
    if (b.state !== "charge") this.bossLight.intensity = damp(this.bossLight.intensity, 2.2 + Math.sin(this.time * 5) * 0.4, 6, dt);
    if (b.state !== "charge" && b.state !== "strike") {
      (this.dangerRing.material as THREE.MeshBasicMaterial).opacity = 0;
    }
  }

  private updateCamera(dt: number) {
    const p = this.player;
    const b = this.boss;
    const cx = (p.x + b.x) / 2;
    const sep = Math.abs(p.x - b.x);
    const tanV = Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2));
    const need = (sep + 6.5) / (2 * tanV * this.camera.aspect);
    let targetDist = clamp(Math.max(10.5, need), 10.5, 40);
    let lookY = 1.5;
    let lookX = cx;
    if (p.state === "dead") {
      targetDist = Math.max(8, targetDist * 0.72);
      lookX = p.x * 0.7 + cx * 0.3;
      lookY = 1.0;
    }
    this.camDist = damp(this.camDist, targetDist, 3, dt);
    this.camLook.x = damp(this.camLook.x, lookX, 4, dt);
    this.camLook.y = damp(this.camLook.y, lookY, 4, dt);
    const sh = this.shake;
    const ox = sh ? rnd(-sh, sh) * 0.35 : 0;
    const oy = sh ? rnd(-sh, sh) * 0.35 : 0;
    this.camera.position.set(this.camLook.x * 0.9 + ox, 2.9 + this.camDist * 0.08 + oy, this.camDist);
    this.camera.lookAt(this.camLook.x, this.camLook.y, 0);
    this.shake = Math.max(0, this.shake - dt * 1.6);
  }

  private loop = (now: number) => {
    if (this.disposed) return;
    this.raf = requestAnimationFrame(this.loop);
    const rawDt = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    this.time += rawDt;
    if (this.time > this.slowUntil) this.timeScale = damp(this.timeScale, 1, 5, rawDt);
    const dt = rawDt * this.timeScale;

    if (this.running) {
      if (this.player.state !== "dead") this.gameTime += dt;
      if (!this.finisherStarted && this.gameTime >= this.finisherAt && this.boss.state !== "dodge" && this.player.state !== "dead") {
        this.startFinisher();
      }
      this.updatePlayer(dt);
      this.updateBoss(dt);
      if (this.player.state === "dead") {
        this.deathTimer += rawDt;
        if (this.deathTimer > 2.6 && !this.defeatedFired) {
          this.defeatedFired = true;
          this.cb.onDefeated();
        }
      }
    } else {
      this.player.t += dt;
      this.boss.t += dt;
    }

    this.applyPose(this.player, dt);
    this.applyPose(this.boss, dt);
    this.updateEffects(dt);
    this.updateCamera(rawDt);
    this.renderer.render(this.scene, this.camera);
  };
}
