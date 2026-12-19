import { useCallback, useEffect, useRef, useState } from "react";
import { useAppDispatch } from "../../state/store";
import { rand } from "../../lib/hooks";

interface Sim {
  x: number; y: number; vx: number; vy: number;
  w: number; h: number;
  wob: number; wobF: number; ph: number;
  age: number; entered: boolean;
}

const NEED = 5;
const MAX_TARGETS = 8;

/**
 * Exclusive full-screen aim trainer. Positions are simulated outside React and written straight to
 * the DOM (transform) every frame, so even 8 fast targets stay cheap.
 */
export default function AimTrainer() {
  const dispatch = useAppDispatch();
  const area = useRef<HTMLDivElement>(null);
  const els = useRef(new Map<number, HTMLButtonElement>());
  const sims = useRef(new Map<number, Sim>());
  const hitIds = useRef(new Set<number>());
  const nextId = useRef(1);
  const finished = useRef(false);
  const [phase, setPhase] = useState<"intro" | "play">("intro");
  const [ids, setIds] = useState<number[]>([]);
  const [hits, setHits] = useState(0);
  const [misses, setMisses] = useState<{ id: number; x: number; y: number }[]>([]);

  useEffect(() => {
    const t = window.setTimeout(() => setPhase("play"), 2800);
    return () => window.clearTimeout(t);
  }, []);

  const spawn = useCallback((W: number, H: number, elapsed: number) => {
    if (sims.current.size >= MAX_TARGETS) return;
    const small = W < 640;
    const w = small ? 118 : 158;
    const h = small ? 42 : 48;
    const scale = Math.min(1.15, Math.max(0.6, Math.min(W, H * 1.4) / 900));
    const speed = Math.min(700, 230 + elapsed * 42) * scale * rand(0.85, 1.25);
    let x: number, y: number, tx: number, ty: number;
    if (Math.random() < 0.35) {
      // pops up somewhere unpredictable inside the arena
      x = rand(w, W - w);
      y = rand(h + 60, H - h);
      const a = rand(0, Math.PI * 2);
      tx = x + Math.cos(a) * 500;
      ty = y + Math.sin(a) * 500;
    } else {
      const edge = Math.floor(Math.random() * 4);
      if (edge === 0) { x = rand(0, W); y = -h / 2; }
      else if (edge === 1) { x = W + w / 2; y = rand(60, H); }
      else if (edge === 2) { x = rand(0, W); y = H + h / 2; }
      else { x = -w / 2; y = rand(60, H); }
      tx = rand(W * 0.15, W * 0.85);
      ty = rand(H * 0.2, H * 0.8);
    }
    const d = Math.hypot(tx - x, ty - y) || 1;
    const id = nextId.current++;
    sims.current.set(id, {
      x, y, vx: ((tx - x) / d) * speed, vy: ((ty - y) / d) * speed,
      w, h, wob: rand(0, 110) * scale * (elapsed > 3 ? 1 : 0.4), wobF: rand(2, 5), ph: rand(0, 6.28),
      age: 0, entered: false,
    });
    setIds((arr) => [...arr, id]);
  }, []);

  const remove = useCallback((id: number) => {
    sims.current.delete(id);
    els.current.delete(id);
    setIds((arr) => arr.filter((x) => x !== id));
  }, []);

  // main loop
  useEffect(() => {
    if (phase !== "play") return;
    const el = area.current!;
    let raf = 0;
    let last = performance.now();
    let elapsed = 0;
    let spawnAcc = 0;
    // start with 2 targets
    const r0 = el.getBoundingClientRect();
    spawn(r0.width, r0.height, 0);
    spawn(r0.width, r0.height, 0);

    const frame = (now: number) => {
      if (finished.current) return;
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      elapsed += dt;
      const r = el.getBoundingClientRect();
      const W = r.width;
      const H = r.height;

      // difficulty: more simultaneous targets + faster spawns as time goes by
      const maxNow = Math.min(MAX_TARGETS, 2 + Math.floor(elapsed / 2.5));
      const interval = Math.max(0.32, 1.1 - elapsed * 0.07);
      spawnAcc += dt;
      if (spawnAcc >= interval && sims.current.size < maxNow) {
        spawnAcc = 0;
        spawn(W, H, elapsed);
      }

      const gone: number[] = [];
      sims.current.forEach((s, id) => {
        s.age += dt;
        // perpendicular wobble gives varied trajectories
        const sp = Math.hypot(s.vx, s.vy) || 1;
        const px = -s.vy / sp;
        const py = s.vx / sp;
        const wv = Math.cos(s.age * s.wobF + s.ph) * s.wob;
        s.x += (s.vx + px * wv) * dt;
        s.y += (s.vy + py * wv) * dt;
        const inside = s.x > s.w / 2 && s.x < W - s.w / 2 && s.y > s.h / 2 && s.y < H - s.h / 2;
        if (inside) s.entered = true;
        const outside = s.x < -s.w / 2 || s.x > W + s.w / 2 || s.y < -s.h / 2 || s.y > H + s.h / 2;
        if ((s.entered && outside) || s.age > 9) gone.push(id);
        const node = els.current.get(id);
        if (node) node.style.transform = `translate(${s.x - s.w / 2}px, ${s.y - s.h / 2}px)`;
      });
      gone.forEach(remove); // escaped targets never count
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    const sm = sims.current;
    return () => {
      cancelAnimationFrame(raf);
      sm.clear();
      els.current.clear();
      setIds([]);
    };
  }, [phase, spawn, remove]);

  const onHit = (id: number, e: React.PointerEvent) => {
    e.stopPropagation();
    e.preventDefault();
    if (finished.current || hitIds.current.has(id) || !sims.current.has(id)) return;
    hitIds.current.add(id); // each hit must be a different spawned button
    remove(id);
    const n = hitIds.current.size;
    setHits(n);
    if (n >= NEED) {
      finished.current = true;
      dispatch({ type: "AIM_DONE" });
    }
  };

  const onMiss = (e: React.PointerEvent) => {
    if (phase !== "play") return;
    const r = area.current!.getBoundingClientRect();
    setMisses((m) => [...m.slice(-6), { id: Math.random(), x: e.clientX - r.left, y: e.clientY - r.top }]);
  };

  return (
    <div
      ref={area}
      onPointerDown={onMiss}
      className="fixed inset-0 z-[100] touch-none select-none overflow-hidden bg-slate-950"
      style={{ backgroundImage: "radial-gradient(circle at 50% 40%, #1d2a4d 0%, #0b1020 70%)", cursor: "crosshair" }}
      role="application"
      aria-label="Aim trainer: click the unsubscribe button five times"
    >
      <div className="pointer-events-none absolute inset-0 opacity-20" style={{ backgroundImage: "linear-gradient(#fff1 1px, transparent 1px), linear-gradient(90deg, #fff1 1px, transparent 1px)", backgroundSize: "48px 48px" }} />

      <div className="pointer-events-none absolute inset-x-0 top-0 z-20 flex items-center justify-between p-4">
        <span className="rounded-md bg-black/50 px-3 py-1.5 font-mono text-lg font-bold tracking-wider text-white sm:text-2xl" aria-live="polite">
          HITS: {hits} / {NEED}
        </span>
        <span className="hidden text-xs uppercase tracking-[0.3em] text-white/40 sm:block">Different buttons only · misses don't count</span>
      </div>

      {misses.map((m) => (
        <span
          key={m.id}
          onAnimationEnd={() => setMisses((arr) => arr.filter((x) => x.id !== m.id))}
          className="pointer-events-none absolute h-16 w-16 rounded-full border-2 border-red-400"
          style={{ left: m.x, top: m.y, animation: "miss-ripple .5s ease-out forwards" }}
        />
      ))}

      {ids.map((id) => (
        <button
          key={id}
          ref={(n) => {
            if (n) els.current.set(id, n);
          }}
          type="button"
          onPointerDown={(e) => onHit(id, e)}
          className="absolute left-0 top-0 z-10 rounded-md border-2 border-red-300 bg-red-600 px-2 text-center text-[11px] font-extrabold uppercase tracking-wide text-white shadow-lg shadow-red-900/50 will-change-transform hover:bg-red-500 sm:text-sm"
          style={{ width: sims.current.get(id)?.w ?? 150, height: sims.current.get(id)?.h ?? 46, transform: "translate(-300px,-300px)" }}
        >
          Unsubscribe
        </button>
      ))}

      {phase === "intro" && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-slate-950 p-6 text-center" style={{ animation: "fade-in .3s ease-out both" }}>
          <h1 className="max-w-3xl font-serif text-3xl font-black leading-tight tracking-wide text-white sm:text-5xl" style={{ animation: "pop-in .5s ease-out both" }}>
            FINE. CLICK THE UNSUBSCRIBE BUTTON 5 TIMES TO UNSUBSCRIBE.
          </h1>
        </div>
      )}
    </div>
  );
}
