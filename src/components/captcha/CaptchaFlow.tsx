import { useMemo, useState } from "react";
import { useAppDispatch, useAppState } from "../../state/store";
import TileArt, { DISTRACTORS, type TileKind } from "./TileArt";
import { classifyLoveLife, LOVE_JOKES, type LoveVerdict } from "./loveLife";

interface Tile {
  id: number;
  kind: TileKind;
  variant: number;
}

function makeTiles(): Tile[] {
  const lights = 3 + Math.floor(Math.random() * 2); // 3 or 4 traffic lights
  const kinds: TileKind[] = Array.from({ length: lights }, () => "traffic");
  const pool = [...DISTRACTORS].sort(() => Math.random() - 0.5);
  while (kinds.length < 9) kinds.push(pool[kinds.length - lights]);
  kinds.sort(() => Math.random() - 0.5);
  const lightVariants = [0, 1, 2, 3].sort(() => Math.random() - 0.5);
  let li = 0;
  return kinds.map((kind, id) => ({ id, kind, variant: kind === "traffic" ? lightVariants[li++ % 4] : Math.floor(Math.random() * 4) }));
}

function Shell({ children, step }: { children: React.ReactNode; step: number }) {
  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center overflow-y-auto bg-slate-900/70 p-3 backdrop-blur-[2px] anim-fade" role="dialog" aria-modal="true" aria-label="Human verification">
      <div className="w-full max-w-md rounded-2xl bg-white p-5 shadow-2xl anim-pop">
        <div className="mb-3 flex items-center justify-between">
          <span className="rounded-full bg-[#14315f]/10 px-3 py-1 text-xs font-bold uppercase tracking-wider text-[#14315f]">Human verification · {step}/3</span>
          <span className="text-2xl" aria-hidden="true">🤖</span>
        </div>
        <p className="mb-4 text-sm italic text-slate-600">
          We believe no human would actually unsubscribe from us. Prove you're human.
        </p>
        {children}
      </div>
    </div>
  );
}

function Captcha1() {
  const dispatch = useAppDispatch();
  const [round, setRound] = useState(0);
  const tiles = useMemo(() => makeTiles(), [round]); // eslint-disable-line react-hooks/exhaustive-deps
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [error, setError] = useState("");
  const [shakeKey, setShakeKey] = useState(0);

  const toggle = (id: number) => {
    setError("");
    setSelected((s) => {
      const n = new Set(s);
      n.has(id) ? n.delete(id) : n.add(id);
      return n;
    });
  };

  const verify = () => {
    const correct = tiles.filter((t) => t.kind === "traffic").map((t) => t.id);
    const ok = correct.length === selected.size && correct.every((id) => selected.has(id));
    if (ok) {
      dispatch({ type: "CAPTCHA_1_PASSED" });
    } else {
      setError("Incorrect. A real human would know what a traffic light is. Try again.");
      setShakeKey((k) => k + 1);
      setSelected(new Set());
      setRound((r) => r + 1);
    }
  };

  return (
    <Shell step={1}>
      <div className="rounded-lg bg-[#14315f] px-4 py-3 text-white">
        <p className="text-xs uppercase tracking-wider text-blue-200">Select all images containing</p>
        <p className="font-serif text-2xl font-bold">traffic lights</p>
        <p className="text-xs text-blue-200">Click verify once there are none left.</p>
      </div>
      <div key={shakeKey} className={`mt-3 grid grid-cols-3 gap-1.5 ${shakeKey ? "anim-shake" : ""}`} role="group" aria-label="Image grid">
        {tiles.map((t) => {
          const on = selected.has(t.id);
          return (
            <button
              key={`${round}-${t.id}`}
              type="button"
              aria-pressed={on}
              data-tile={t.kind}
              aria-label={`Image tile ${t.id + 1}`}
              onClick={() => toggle(t.id)}
              className={`relative aspect-square overflow-hidden rounded-md border-2 transition ${on ? "border-[#14315f] ring-2 ring-[#14315f]" : "border-transparent hover:brightness-95"}`}
            >
              <span className={`block h-full w-full transition ${on ? "scale-75" : ""}`}>
                <TileArt kind={t.kind} variant={t.variant} />
              </span>
              {on && (
                <span className="absolute left-1 top-1 flex h-5 w-5 items-center justify-center rounded-full bg-[#14315f] text-xs font-bold text-white">✓</span>
              )}
            </button>
          );
        })}
      </div>
      <p className="mt-2 min-h-5 text-sm font-medium text-red-600" aria-live="polite">{error}</p>
      <button type="button" onClick={verify} className="mt-1 w-full rounded-lg bg-[#14315f] py-3 font-bold text-white transition hover:bg-[#0e2347]">
        Verify
      </button>
    </Shell>
  );
}

function Captcha2() {
  const dispatch = useAppDispatch();
  const [text, setText] = useState("");
  const [verdict, setVerdict] = useState<LoveVerdict | null>(null);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setVerdict(classifyLoveLife(text));
  };

  return (
    <Shell step={2}>
      {!verdict ? (
        <form onSubmit={submit}>
          <h2 className="font-serif text-2xl font-bold text-[#0e2347]">Describe your love life.</h2>
          <p className="mt-1 text-sm text-slate-600">Robots cannot fall in love. Tell us about yours in one or two sentences.</p>
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={4}
            maxLength={280}
            placeholder="It's complicated…"
            className="mt-3 w-full resize-none rounded-lg border border-slate-300 p-3 text-sm outline-none focus:border-[#14315f] focus:ring-2 focus:ring-[#14315f]/20"
            aria-label="Describe your love life"
          />
          <button type="submit" className="mt-2 w-full rounded-lg bg-[#14315f] py-3 font-bold text-white transition hover:bg-[#0e2347]">
            Submit
          </button>
          <p className="mt-2 text-center text-[11px] text-slate-400">Your answer stays in your browser. It's a joke, not a survey.</p>
        </form>
      ) : (
        <div className="text-center anim-pop" aria-live="polite">
          <div className="text-5xl">❌</div>
          <h2 className="mt-2 font-serif text-2xl font-extrabold text-red-600">CAPTCHA FAILED</h2>
          <p className="mt-2 rounded-lg bg-red-50 p-3 text-base font-semibold text-red-800">{LOVE_JOKES[verdict]}</p>
          <p className="mt-3 text-xs text-slate-500">(All answers fail. This is a fictional joke, not a judgement.) One last verification remains…</p>
          <button type="button" onClick={() => dispatch({ type: "CAPTCHA_2_FAILED_ADVANCE" })} className="mt-3 w-full rounded-lg bg-[#8c1d2c] py-3 font-bold text-white transition hover:bg-[#6f1622]">
            Continue to final verification ⚔️
          </button>
        </div>
      )}
    </Shell>
  );
}

export default function CaptchaFlow() {
  const { stage } = useAppState();
  return stage === "CAPTCHA_1" ? <Captcha1 /> : <Captcha2 />;
}
