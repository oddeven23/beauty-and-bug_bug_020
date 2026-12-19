import { useEffect, useRef, useState, type MutableRefObject } from "react";
import { useAppDispatch, useAppState, COOKIE_KEYS, type CookieKey } from "../../state/store";
import { ATTACK_LINES, COOKIE_INTERVAL_MS, ROASTS } from "./cookieData";
import { pick, prefersReducedMotion, rand, useTimeouts } from "../../lib/hooks";

type Pt = { x: number; y: number };

/* ------------------------------------------------------------------ */
/* ACCEPT mode: a small draggable cookie with a roast. 3 taps in 1.5s  */
/* ------------------------------------------------------------------ */
function FloatingCookie({ roast, onDestroyed }: { roast: string; onDestroyed: () => void }) {
  const { later } = useTimeouts();
  const [pos, setPos] = useState<Pt>(() => ({
    x: rand(30, Math.max(60, window.innerWidth - 110)),
    y: rand(110, Math.max(140, window.innerHeight - 190)),
  }));
  const [hits, setHits] = useState(0);
  const [crumbling, setCrumbling] = useState(false);
  const taps = useRef<number[]>([]);
  const drag = useRef<{ dx: number; dy: number; sx: number; sy: number; moved: boolean } | null>(null);

  const crumbs = useRef(
    Array.from({ length: 14 }, () => ({
      dx: rand(-90, 90),
      dy: rand(-70, 90),
      rot: rand(-360, 360),
      size: rand(5, 11),
    })),
  ).current;

  const onPointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (crumbling) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { dx: e.clientX - pos.x, dy: e.clientY - pos.y, sx: e.clientX, sy: e.clientY, moved: false };
  };
  const onPointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    const d = drag.current;
    if (!d) return;
    if (Math.hypot(e.clientX - d.sx, e.clientY - d.sy) > 6) d.moved = true;
    if (d.moved) {
      setPos({
        x: Math.min(window.innerWidth - 60, Math.max(0, e.clientX - d.dx)),
        y: Math.min(window.innerHeight - 60, Math.max(0, e.clientY - d.dy)),
      });
    }
  };
  const onPointerUp = () => {
    const d = drag.current;
    drag.current = null;
    if (!d || d.moved || crumbling) return;
    const now = performance.now();
    taps.current = [...taps.current.filter((t) => now - t < 1500), now];
    setHits(taps.current.length);
    if (taps.current.length >= 3) {
      setCrumbling(true);
      later(onDestroyed, 750);
    } else {
      later(() => {
        const n = performance.now();
        taps.current = taps.current.filter((t) => n - t < 1500);
        setHits(taps.current.length);
      }, 1550);
    }
  };

  return (
    <div className="pointer-events-none fixed z-[45]" style={{ left: pos.x, top: pos.y }}>
      {!crumbling && (
        <>
          <button
            type="button"
            aria-label="Floating cookie. Tap three times quickly to destroy it, or drag it around."
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={() => (drag.current = null)}
            className="pointer-events-auto h-14 w-14 cursor-grab touch-none select-none rounded-full text-5xl leading-none active:cursor-grabbing"
            style={{ animation: "wobble 2.2s ease-in-out infinite", filter: "drop-shadow(0 4px 4px rgba(0,0,0,.3))" }}
          >
            🍪
          </button>
          <div
            className="pointer-events-none absolute left-14 top-0 w-44 rounded-lg rounded-tl-none border border-amber-200 bg-amber-50 p-2 text-[11px] leading-snug text-amber-900 shadow-lg anim-pop"
            style={pos.x > window.innerWidth - 230 ? { left: "auto", right: "3.5rem" } : undefined}
          >
            {roast}
            <span className="mt-1 block font-bold text-amber-700">Taps: {hits}/3 (within 1.5s)</span>
          </div>
        </>
      )}
      {crumbling && (
        <div className="relative h-14 w-14" aria-hidden="true">
          {crumbs.map((c, i) => (
            <span
              key={i}
              className="absolute left-5 top-5 rounded-sm bg-amber-700"
              style={
                {
                  width: c.size,
                  height: c.size,
                  "--dx": `${c.dx}px`,
                  "--dy": `${c.dy}px`,
                  "--rot": `${c.rot}deg`,
                  animation: "crumb .7s cubic-bezier(.2,.7,.3,1) forwards",
                } as React.CSSProperties
              }
            />
          ))}
          <span className="absolute left-0 top-0 text-xs font-bold text-amber-800" style={{ animation: "boss-toast .8s ease-out forwards" }}>
            *crumble*
          </span>
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* REJECT mode: a cookie "attacks" a *fake* cursor. Real OS cursor is  */
/* never touched; the real pointer is merely hidden while a simulated  */
/* arrow gets bonked away and springs back.                             */
/* ------------------------------------------------------------------ */
function AttackCookie({ mouse, onDone }: { mouse: MutableRefObject<Pt>; onDone: () => void }) {
  const cookieRef = useRef<HTMLDivElement>(null);
  const cursorRef = useRef<HTMLDivElement>(null);
  const bonkRef = useRef<HTMLDivElement>(null);
  const line = useRef(pick(ATTACK_LINES)).current;
  const doneRef = useRef(onDone);
  doneRef.current = onDone;

  useEffect(() => {
    const reduced = prefersReducedMotion();
    const W = window.innerWidth;
    const H = window.innerHeight;
    // start at a random screen edge
    const edge = Math.floor(Math.random() * 4);
    const p: Pt = [
      { x: rand(0, W), y: -40 },
      { x: W + 40, y: rand(0, H) },
      { x: rand(0, W), y: H + 40 },
      { x: -40, y: rand(0, H) },
    ][edge];
    let raf = 0;
    let last = performance.now();
    let phase: "approach" | "hit" = "approach";
    let hitT = 0;
    const off: Pt = { x: 0, y: 0 };
    const vel: Pt = { x: 0, y: 0 };
    let dir: Pt = { x: 1, y: 0 };
    let spin = 0;
    let cookieVel: Pt = { x: 0, y: 0 };
    let cookieAlpha = 1;
    let angle = 0;

    const cookie = cookieRef.current!;
    const cursor = cursorRef.current!;
    const bonk = bonkRef.current!;

    const frame = (now: number) => {
      const dt = Math.min(0.04, (now - last) / 1000);
      last = now;
      const m = mouse.current;
      if (phase === "approach") {
        const dx = m.x - p.x;
        const dy = m.y - p.y;
        const dist = Math.hypot(dx, dy) || 1;
        dir = { x: dx / dist, y: dy / dist };
        const speed = 1000;
        p.x += dir.x * speed * dt;
        p.y += dir.y * speed * dt;
        angle += 900 * dt;
        if (dist < 30) {
          phase = "hit";
          hitT = 0;
          const k = reduced ? 30 : 230;
          off.x = dir.x * k;
          off.y = dir.y * k;
          vel.x = dir.x * (reduced ? 0 : 900);
          vel.y = dir.y * (reduced ? 0 : 900);
          spin = reduced ? 0 : 540;
          cookieVel = { x: -dir.x * 420 + rand(-80, 80), y: -dir.y * 420 - 220 };
          document.body.classList.add("fake-cursor-active");
          cursor.style.opacity = "1";
          bonk.style.opacity = "1";
        }
      } else {
        hitT += dt;
        // underdamped spring pulls the simulated cursor back to the real pointer
        const k = 55;
        const c = 7;
        vel.x += (-k * off.x - c * vel.x) * dt;
        vel.y += (-k * off.y - c * vel.y) * dt;
        off.x += vel.x * dt;
        off.y += vel.y * dt;
        spin *= Math.pow(0.02, dt);
        cookieVel.y += 900 * dt;
        p.x += cookieVel.x * dt;
        p.y += cookieVel.y * dt;
        angle += 400 * dt;
        cookieAlpha = Math.max(0, 1 - hitT / 1.1);
        bonk.style.transform = `translate(${m.x + 18}px, ${m.y - 34 - hitT * 20}px)`;
        bonk.style.opacity = String(Math.max(0, 1 - hitT / 1.3));
        if (hitT > 1.9) {
          cleanup();
          doneRef.current();
          return;
        }
      }
      cookie.style.transform = `translate(${p.x - 24}px, ${p.y - 24}px) rotate(${angle}deg)`;
      cookie.style.opacity = String(cookieAlpha);
      cursor.style.transform = `translate(${m.x + off.x}px, ${m.y + off.y}px) rotate(${spin * Math.min(1, Math.hypot(off.x, off.y) / 120)}deg)`;
      raf = requestAnimationFrame(frame);
    };

    const cleanup = () => {
      cancelAnimationFrame(raf);
      document.body.classList.remove("fake-cursor-active");
    };
    raf = requestAnimationFrame(frame);
    return cleanup;
  }, [mouse]);

  return (
    <div className="pointer-events-none fixed inset-0 z-[70]" aria-hidden="true">
      <div ref={cookieRef} className="absolute left-0 top-0 text-5xl leading-none will-change-transform" style={{ transform: "translate(-100px,-100px)" }}>
        🍪
      </div>
      <div ref={cursorRef} className="absolute left-0 top-0 opacity-0 will-change-transform" style={{ transform: "translate(-100px,-100px)" }}>
        <svg width="24" height="24" viewBox="0 0 24 24" style={{ filter: "drop-shadow(0 1px 2px rgba(0,0,0,.4))" }}>
          <path d="M3 2l7.500 19 2.600-7.800L21 10.600z" fill="#111" stroke="#fff" strokeWidth="1.500" strokeLinejoin="round" />
        </svg>
      </div>
      <div ref={bonkRef} className="absolute left-0 top-0 whitespace-nowrap rounded bg-amber-100 px-2 py-1 text-xs font-extrabold text-amber-900 opacity-0 shadow" style={{ transform: "translate(-200px,-200px)" }}>
        {line}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Controller: one timer, one active cookie at a time.                  */
/* ------------------------------------------------------------------ */
export default function CookieEffects({ active }: { active: boolean }) {
  const { consent, prefs } = useAppState();
  const dispatch = useAppDispatch();
  const [cookie, setCookie] = useState<null | { id: number; kind: "float" | "attack"; roast: string }>(null);
  const mouse = useRef<Pt>({ x: window.innerWidth / 2, y: window.innerHeight / 2 });

  const anyPref = COOKIE_KEYS.some((k) => prefs[k]);
  const mode: "float" | "attack" | null =
    consent === "accepted" ? "float" : consent === "rejected" ? "attack" : consent === "custom" ? (anyPref ? "float" : "attack") : null;

  // Track the last known pointer position (for the simulated cursor bump).
  useEffect(() => {
    if (!active || mode !== "attack") return;
    const move = (e: PointerEvent) => {
      mouse.current = { x: e.clientX, y: e.clientY };
    };
    window.addEventListener("pointermove", move, { passive: true });
    window.addEventListener("pointerdown", move, { passive: true });
    return () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerdown", move);
    };
  }, [active, mode]);

  // Recurring spawn timer. Cleared whenever cookie effects are suppressed.
  useEffect(() => {
    if (!active || !mode) {
      setCookie(null);
      return;
    }
    const pool: string[] = [...ROASTS.generic];
    if (consent === "custom") {
      (Object.keys(prefs) as CookieKey[]).forEach((k) => prefs[k] && pool.push(...ROASTS[k]));
    } else {
      COOKIE_KEYS.forEach((k) => pool.push(...ROASTS[k]));
    }
    const t = window.setInterval(() => {
      setCookie((c) => c ?? { id: Date.now(), kind: mode, roast: pick(pool) });
    }, COOKIE_INTERVAL_MS);
    return () => {
      window.clearInterval(t);
      setCookie(null);
    };
  }, [active, mode, consent, prefs]);

  if (!active || !cookie) return null;
  if (cookie.kind === "float") {
    return <FloatingCookie key={cookie.id} roast={cookie.roast} onDestroyed={() => setCookie(null)} />;
  }
  return (
    <AttackCookie
      key={cookie.id}
      mouse={mouse}
      onDone={() => {
        setCookie(null);
        dispatch({ type: "PERSUASION_SHOW" });
      }}
    />
  );
}
