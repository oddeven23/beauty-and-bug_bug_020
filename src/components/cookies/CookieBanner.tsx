import { useEffect, useState } from "react";
import { COOKIE_KEYS, useAppDispatch, useAppState, type CookiePrefs } from "../../state/store";
import { COOKIE_META } from "./cookieData";
import { useTimeouts } from "../../lib/hooks";

const COPY =
  "We love you. But you'll love our cookies more. 🍪 Accept our cookies and we'll take you on cookie dates. Your grandma makes cookies? Adorable. Tell her we said nice try. ❤️";

const AGAIN = "We thought of giving you another chance. Honestly, you weren't even interested. 💀";

/** Deliberately reversed colours: Accept = RED, Reject = GREEN. */
function Actions({ onAccept, onReject, onCustom }: { onAccept: () => void; onReject: () => void; onCustom?: () => void }) {
  return (
    <div className="flex flex-wrap gap-2 sm:flex-col sm:items-stretch">
      <button type="button" onClick={onAccept} className="min-w-[7rem] flex-1 rounded-md bg-red-600 px-4 py-2 text-sm font-bold text-white shadow transition hover:bg-red-700">
        Accept All
      </button>
      <button type="button" onClick={onReject} className="min-w-[7rem] flex-1 rounded-md bg-emerald-600 px-4 py-2 text-sm font-bold text-white shadow transition hover:bg-emerald-700">
        Reject All
      </button>
      {onCustom && (
        <button type="button" onClick={onCustom} className="min-w-[7rem] flex-1 rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-100">
          Customize Preferences
        </button>
      )}
    </div>
  );
}

export default function CookieBanner() {
  const { prefs: savedPrefs, persuasion } = useAppState();
  const dispatch = useAppDispatch();
  const { later } = useTimeouts();
  const [panel, setPanel] = useState(false);
  const [draft, setDraft] = useState<CookiePrefs>(savedPrefs);
  const [again, setAgain] = useState(false);

  useEffect(() => {
    if (panel) setDraft(savedPrefs);
  }, [panel, savedPrefs]);

  const isPersuasion = persuasion === "shown";

  const shell = "fixed inset-x-0 bottom-0 z-50 p-2 sm:p-4 anim-slide-up";
  const card = "mx-auto max-w-4xl rounded-xl border border-slate-200 bg-white p-4 shadow-2xl";

  if (isPersuasion) {
    return (
      <div className={shell} role="dialog" aria-label="Cookie Preferences">
        <div className={card}>
          {again ? (
            <p className="py-3 text-center text-base font-semibold text-slate-800" aria-live="polite">
              {AGAIN}
            </p>
          ) : (
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
              <div className="flex-1">
                <h2 className="font-serif text-lg font-bold text-[#0e2347]">Cookie Preferences</h2>
                <p className="mt-1 text-sm text-slate-600">
                  Hold on. That cookie only bonked your cursor out of love. Please reconsider rejecting us. 🥺🍪
                </p>
              </div>
              <Actions
                onAccept={() => dispatch({ type: "COOKIE_ACCEPT_ALL" })}
                onReject={() => {
                  setAgain(true);
                  later(() => dispatch({ type: "PERSUASION_DONE" }), 4200);
                }}
              />
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className={shell} role="dialog" aria-label="Cookie Preferences">
      <div className={card}>
        {!panel ? (
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="flex-1">
              <h2 className="font-serif text-lg font-bold text-[#0e2347]">Cookie Preferences</h2>
              <p className="mt-1 text-sm leading-relaxed text-slate-600">{COPY}</p>
            </div>
            <Actions
              onAccept={() => dispatch({ type: "COOKIE_ACCEPT_ALL" })}
              onReject={() => dispatch({ type: "COOKIE_REJECT_ALL" })}
              onCustom={() => setPanel(true)}
            />
          </div>
        ) : (
          <div>
            <h2 className="font-serif text-lg font-bold text-[#0e2347]">Customize Preferences</h2>
            <ul className="mt-2 max-h-[40vh] divide-y divide-slate-100 overflow-y-auto pr-1">
              {COOKIE_META.map((c) => (
                <li key={c.key} className="flex items-center justify-between gap-3 py-2">
                  <label htmlFor={`ck-${c.key}`} className="flex-1 cursor-pointer">
                    <span className="block text-sm font-semibold text-slate-800">{c.name}</span>
                    <span className="block text-xs text-slate-500">{c.desc}</span>
                  </label>
                  <button
                    id={`ck-${c.key}`}
                    type="button"
                    role="switch"
                    aria-checked={draft[c.key]}
                    onClick={() => setDraft((d) => ({ ...d, [c.key]: !d[c.key] }))}
                    className={`relative h-6 w-11 shrink-0 rounded-full transition ${draft[c.key] ? "bg-[#14315f]" : "bg-slate-300"}`}
                  >
                    <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${draft[c.key] ? "left-[22px]" : "left-0.5"}`} />
                  </button>
                </li>
              ))}
            </ul>
            <div className="mt-3 flex flex-wrap justify-end gap-2">
              <button type="button" onClick={() => setPanel(false)} className="rounded-md border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-50">
                Back
              </button>
              <button
                type="button"
                onClick={() => dispatch({ type: "COOKIE_SAVE_PREFS", prefs: { ...draft } })}
                className="rounded-md bg-[#14315f] px-4 py-2 text-sm font-bold text-white hover:bg-[#0e2347]"
              >
                Save Preferences
              </button>
            </div>
            <span className="sr-only">{COOKIE_KEYS.length} fictional cookie categories</span>
          </div>
        )}
      </div>
    </div>
  );
}
