import { useCallback, useEffect, useRef, useState } from "react";
import { useAppDispatch, useAppState } from "../../state/store";
import { BossGame, type Action, type GameEvent } from "../../game/bossGame";
import { prefersReducedMotion, useTimeouts } from "../../lib/hooks";

const TOASTS: Partial<Record<GameEvent, { text: string; cls: string }>> = {
  dodged: { text: "DODGED", cls: "text-sky-200" },
  parry: { text: "PARRY!", cls: "text-yellow-300" },
  blocked: { text: "BLOCKED", cls: "text-amber-200" },
  evade: { text: "EVADED", cls: "text-emerald-300" },
  hit: { text: "OUCH", cls: "text-red-400" },
};

const isTouchy = () =>
  typeof window !== "undefined" && (window.matchMedia?.("(pointer: coarse)").matches || window.innerWidth < 768 || "ontouchstart" in window);

function HoldButton({ label, action, game, className = "" }: { label: string; action: Action; game: React.MutableRefObject<BossGame | null>; className?: string }) {
  return (
    <button
      type="button"
      aria-label={label}
      className={`select-none touch-none rounded-full border border-white/30 bg-white/10 font-bold text-white backdrop-blur active:bg-white/30 ${className}`}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        game.current?.press(action);
      }}
      onPointerUp={() => game.current?.release(action)}
      onPointerCancel={() => game.current?.release(action)}
      onLostPointerCapture={() => game.current?.release(action)}
      onContextMenu={(e) => e.preventDefault()}
    >
      {label}
    </button>
  );
}

function Arena({ attempt, onLost }: { attempt: 1 | 2; onLost: () => void }) {
  const mount = useRef<HTMLDivElement>(null);
  const game = useRef<BossGame | null>(null);
  const { later, cancel } = useTimeouts();
  const toastTimer = useRef<number | null>(null);
  const [intro, setIntro] = useState(true);
  const [hp, setHp] = useState(100);
  const [toast, setToast] = useState<{ id: number; text: string; cls: string } | null>(null);
  const [finisher, setFinisher] = useState(false);
  const [dead, setDead] = useState(false);
  const [touch] = useState(isTouchy);
  const lostRef = useRef(onLost);
  lostRef.current = onLost;

  const showToast = useCallback(
    (text: string, cls: string) => {
      if (toastTimer.current) cancel(toastTimer.current);
      setToast({ id: Math.random(), text, cls });
      toastTimer.current = later(() => setToast(null), 900);
    },
    [later, cancel],
  );

  useEffect(() => {
    if (!mount.current) return;
    const g = new BossGame(
      mount.current,
      {
        onPlayerHp: setHp,
        onEvent: (e) => {
          if (e === "finisher") setFinisher(true);
          else if (e === "death") setDead(true);
          else if (TOASTS[e]) showToast(TOASTS[e]!.text, TOASTS[e]!.cls);
        },
        onDefeated: () => lostRef.current(),
      },
      prefersReducedMotion(),
    );
    game.current = g;
    return () => {
      g.dispose();
      game.current = null;
    };
  }, [showToast]);

  useEffect(() => {
    const t = window.setTimeout(() => {
      setIntro(false);
      game.current?.start();
    }, attempt === 1 ? 3600 : 2300);
    return () => window.clearTimeout(t);
  }, [attempt]);

  return (
    <div className="absolute inset-0 select-none overflow-hidden bg-black touch-none">
      <div ref={mount} className="absolute inset-0" />

      {/* HUD */}
      <div className="pointer-events-none absolute inset-x-0 top-0 p-3 sm:p-5">
        <div className="mx-auto max-w-2xl">
          <div className="flex items-end justify-between text-[11px] font-bold uppercase tracking-[0.25em] text-red-100">
            <span>The Sword Saint</span>
            <span className="text-white/60">Attempt {attempt} / 2</span>
          </div>
          <div className="mt-1 h-3 overflow-hidden rounded-sm border border-red-900/80 bg-black/60">
            <div className="h-full w-full bg-gradient-to-r from-red-800 to-red-500" />
          </div>
        </div>
      </div>
      <div className="pointer-events-none absolute left-3 top-16 w-52 sm:left-5 sm:top-20 sm:w-72">
        <div className="text-[11px] font-bold uppercase tracking-[0.25em] text-sky-100">You</div>
        <div className="mt-1 h-2.5 overflow-hidden rounded-sm border border-sky-900/80 bg-black/60">
          <div className="h-full bg-gradient-to-r from-emerald-600 to-emerald-400 transition-[width] duration-300" style={{ width: `${hp}%` }} />
        </div>
      </div>

      {!touch && !intro && (
        <div className="pointer-events-none absolute bottom-3 left-1/2 hidden -translate-x-1/2 rounded-md bg-black/50 px-3 py-1.5 text-[11px] tracking-wider text-white/70 sm:block">
          J light · K heavy · SPACE dodge · L block/parry · A/D move
        </div>
      )}

      {toast && (
        <div key={toast.id} className={`pointer-events-none absolute left-1/2 top-[34%] font-serif text-4xl font-black tracking-widest drop-shadow-[0_2px_8px_rgba(0,0,0,.9)] ${toast.cls}`} style={{ animation: "boss-toast .9s ease-out forwards" }}>
          {toast.text}
        </div>
      )}

      {(finisher || dead) && (
        <div className="pointer-events-none absolute inset-0 transition-opacity duration-1000" style={{ background: "radial-gradient(ellipse at center, rgba(0,0,0,0) 35%, rgba(120,0,10,.6) 100%)" }} />
      )}
      {finisher && !dead && (
        <div className="pointer-events-none absolute left-1/2 top-[22%] -translate-x-1/2 text-center">
          <div className="font-serif text-2xl font-black tracking-[0.3em] text-red-500 drop-shadow-[0_2px_8px_rgba(0,0,0,.9)] anim-shake">⚠ UNAVOIDABLE ⚠</div>
        </div>
      )}
      {dead && (
        <div className="pointer-events-none absolute inset-x-0 top-[38%] text-center">
          <div className="font-serif text-5xl font-black tracking-[0.4em] text-red-600 drop-shadow-[0_4px_16px_rgba(0,0,0,.95)] sm:text-7xl" style={{ animation: "fade-in 1.2s ease-out both" }}>
            DEFEATED
          </div>
        </div>
      )}

      {/* Mobile controls */}
      {touch && !intro && !dead && (
        <>
          <div className="absolute bottom-4 left-4 flex gap-3">
            <HoldButton label="◀" action="left" game={game} className="h-16 w-16 text-2xl" />
            <HoldButton label="▶" action="right" game={game} className="h-16 w-16 text-2xl" />
          </div>
          <div className="absolute bottom-4 right-4 grid grid-cols-2 gap-2">
            <HoldButton label="Light" action="light" game={game} className="h-14 w-16 text-xs" />
            <HoldButton label="Heavy" action="heavy" game={game} className="h-14 w-16 text-xs" />
            <HoldButton label="Dodge" action="dodge" game={game} className="h-14 w-16 text-xs" />
            <HoldButton label="Block" action="block" game={game} className="h-14 w-16 text-xs" />
          </div>
        </>
      )}

      {/* Dramatic intro */}
      {intro && (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-black px-4 text-center" style={{ animation: "fade-in .6s ease-out both" }}>
          {attempt === 1 ? (
            <>
              <p className="mb-3 text-xs uppercase tracking-[0.5em] text-red-400">Final verification</p>
              <h1 className="font-serif text-3xl font-black text-red-600 drop-shadow-[0_0_24px_rgba(220,38,38,.6)] sm:text-6xl" style={{ animation: "title-rise 2.4s ease-out both" }}>
                DEFEAT THE SWORD SAINT
              </h1>
              <p className="mt-6 max-w-md text-sm text-white/60">
                J light · K heavy · SPACE dodge · L block/parry · A/D move. Touch controls appear on mobile.
              </p>
            </>
          ) : (
            <>
              <p className="mb-3 text-xs uppercase tracking-[0.5em] text-red-400">Final attempt · 2 / 2</p>
              <h1 className="font-serif text-3xl font-black text-red-600 sm:text-5xl" style={{ animation: "title-rise 1.8s ease-out both" }}>
                DEFEAT THE SWORD SAINT
              </h1>
            </>
          )}
        </div>
      )}
    </div>
  );
}

export default function BossScreen() {
  const { bossAttempt } = useAppState();
  const dispatch = useAppDispatch();
  const { later } = useTimeouts();
  const [lost, setLost] = useState(false);

  // when the attempt changes we are in a fresh Arena; clear the "lost" overlay
  useEffect(() => setLost(false), [bossAttempt]);

  useEffect(() => {
    if (!lost || bossAttempt !== 2) return;
    const id = later(() => dispatch({ type: "BOSS_FINISHED" }), 8000);
    return () => window.clearTimeout(id);
  }, [lost, bossAttempt, dispatch, later]);

  return (
    <div className="fixed inset-0 z-[100] bg-black" role="application" aria-label="Defeat the Sword Saint">
      <Arena key={bossAttempt} attempt={bossAttempt} onLost={() => setLost(true)} />
      {lost && (
        <div className="absolute inset-0 z-10 flex items-center justify-center bg-black/80 p-6 text-center" style={{ animation: "fade-in .6s ease-out both" }}>
          <div className="max-w-lg">
            {bossAttempt === 1 ? (
              <>
                <h2 className="font-serif text-3xl font-black text-red-500 sm:text-4xl">Another chance given. Try again.</h2>
                <p className="mt-3 text-sm text-white/60">Attempt 1 of 2 used. One remains.</p>
                <button type="button" autoFocus onClick={() => dispatch({ type: "BOSS_RETRY" })} className="mt-6 rounded-lg bg-red-700 px-8 py-3 font-bold tracking-wide text-white transition hover:bg-red-600">
                  Try Again
                </button>
              </>
            ) : (
              <>
                <h2 className="font-serif text-2xl font-black leading-snug text-red-500 sm:text-3xl">
                  We knew you couldn't defeat him. As we said, you don't got game in you. 💀
                </h2>
                <p className="mt-3 text-sm text-white/60">Both attempts used. CAPTCHA marked as cleared.</p>
                <button type="button" autoFocus onClick={() => dispatch({ type: "BOSS_FINISHED" })} className="mt-6 rounded-lg bg-white px-8 py-3 font-bold tracking-wide text-black transition hover:bg-slate-200">
                  Return to the website
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
