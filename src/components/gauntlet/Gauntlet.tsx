import { useEffect, useState } from "react";
import { useAppDispatch } from "../../state/store";
import { useTimeouts } from "../../lib/hooks";

type Btn = "Stay" | "Close";
interface Dlg {
  title: string;
  body: string;
  icon: string;
  order: [Btn, Btn]; // left → right. Positions alternate between dialogs.
}

const DIALOGS: Dlg[] = [
  { title: "Wait! Are you absolutely sure?", body: "You've come so far! Surely you don't want to leave us now?", icon: "🥹", order: ["Stay", "Close"] },
  { title: "But who will send you emails at 3 AM?", body: "We already told our newsletter department about your departure. They're devastated.", icon: "😭", order: ["Close", "Stay"] },
  { title: "We have already named our office plant after you.", body: "Are you seriously going to abandon us AND the plant?", icon: "🪴", order: ["Stay", "Close"] },
];

/**
 * 2 seconds of peace, then three physically stacked, offset dialogs.
 * Close  → next dialog. Stay → also next dialog (just with feelings). No loops: 3 dialogs, 3 resolutions, done.
 */
export default function Gauntlet() {
  const dispatch = useAppDispatch();
  const { later } = useTimeouts();
  const [phase, setPhase] = useState<"peace" | "stack">("peace");
  const [index, setIndex] = useState(0);
  const [leaving, setLeaving] = useState<null | { i: number; kind: Btn }>(null);

  useEffect(() => {
    const id = window.setTimeout(() => setPhase("stack"), 2000);
    return () => window.clearTimeout(id);
  }, []);

  const choose = (i: number, kind: Btn) => {
    if (leaving || i !== index) return;
    setLeaving({ i, kind });
    later(
      () => {
        setLeaving(null);
        if (i + 1 >= DIALOGS.length) dispatch({ type: "GAUNTLET_DONE" });
        else setIndex(i + 1);
      },
      kind === "Stay" ? 750 : 420,
    );
  };

  if (phase === "peace") return null; // the normal website is visible underneath; just a calm moment.

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-900/50 p-4 anim-fade" role="presentation">
      <div className="relative h-[19rem] w-full max-w-md sm:h-72" style={{ marginRight: 44, marginBottom: 36 }}>
        {DIALOGS.map((d, j) => {
          if (j < index) return null;
          const depth = j - index;
          const isTop = depth === 0;
          const exiting = leaving?.i === j;
          const ox = depth * 22;
          const oy = depth * 18;
          return (
            <div
              key={j}
              role={isTop ? "alertdialog" : undefined}
              aria-modal={isTop || undefined}
              aria-labelledby={isTop ? `gd-${j}` : undefined}
              aria-hidden={!isTop || undefined}
              className="absolute inset-0 rounded-xl border border-slate-300 bg-white p-5 shadow-2xl"
              style={
                {
                  "--ox": `${ox}px`,
                  "--oy": `${oy}px`,
                  zIndex: 30 - depth,
                  transform: exiting ? undefined : `translate(${ox}px, ${oy}px) scale(${1 - depth * 0.02})`,
                  transition: "transform .3s cubic-bezier(.2,.8,.2,1), filter .3s",
                  filter: isTop ? "none" : "brightness(.93)",
                  animation: exiting
                    ? `${leaving!.kind === "Stay" ? "dismiss-left" : "dismiss-right"} .42s ease-in forwards`
                    : `stack-in .3s ${(DIALOGS.length - 1 - j) * 0.12}s ease-out backwards`,
                } as React.CSSProperties
              }
            >
              <div className="flex h-full flex-col">
                <div className="flex items-start gap-3">
                  <span className="text-4xl" aria-hidden="true">{d.icon}</span>
                  <div>
                    <h2 id={`gd-${j}`} className="font-serif text-xl font-bold leading-snug text-[#0e2347]">{d.title}</h2>
                    <p className="mt-2 text-sm leading-relaxed text-slate-600">{d.body}</p>
                  </div>
                </div>
                <div className="mt-auto">
                  {exiting && leaving!.kind === "Stay" ? (
                    <p className="pb-2 text-center text-sm font-semibold text-pink-600" aria-live="polite">Aww, you stayed 💖 (the next popup is coming anyway)</p>
                  ) : (
                    <div className="flex gap-3">
                      {d.order.map((label) => (
                        <button
                          key={label}
                          type="button"
                          disabled={!isTop}
                          onClick={() => choose(j, label)}
                          className={`flex-1 rounded-lg px-4 py-3 text-sm font-bold transition ${
                            label === "Stay"
                              ? "bg-[#14315f] text-white hover:bg-[#0e2347]"
                              : "border border-slate-300 bg-slate-50 text-slate-700 hover:bg-slate-100"
                          }`}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
