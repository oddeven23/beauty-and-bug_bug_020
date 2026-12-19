import { useEffect, useMemo, useRef, useState } from "react";
import { useAppDispatch, useAppState } from "../../state/store";
import { rand, useTimeouts } from "../../lib/hooks";

export const RICKROLL_URL = "https://youtu.be/dQw4w9WgXcQ";

/**
 * Detects the user coming back to THIS tab after opening the gift link.
 * Primary: visibilitychange / blur+focus after we saw them leave.
 * Fallback: if the tab never reported leaving (e.g. link opened in a separate window), the first real user
 * input in this tab after a grace period counts as "returned". Never fires while they're still on YouTube
 * because a tab that is hidden/unfocused receives no input.
 */
function useReturnDetector(armed: boolean, onReturnCb: () => void) {
  const cbRef = useRef(onReturnCb);
  cbRef.current = onReturnCb;
  useEffect(() => {
    if (!armed) return;
    const onReturn = () => cbRef.current();
    let left = document.visibilityState === "hidden" || !document.hasFocus();
    let fired = false;
    const armedAt = performance.now();
    const fire = () => {
      if (fired) return;
      fired = true;
      onReturn();
    };
    const onVis = () => {
      if (document.visibilityState === "hidden") left = true;
      else if (left) fire();
    };
    const onBlur = () => {
      left = true;
    };
    const onFocus = () => {
      if (left && document.visibilityState === "visible") fire();
    };
    const onInput = () => {
      if (!left && performance.now() - armedAt > 6000) fire();
    };
    document.addEventListener("visibilitychange", onVis);
    window.addEventListener("blur", onBlur);
    window.addEventListener("focus", onFocus);
    window.addEventListener("pointermove", onInput, { passive: true });
    window.addEventListener("pointerdown", onInput, { passive: true });
    window.addEventListener("keydown", onInput);
    window.addEventListener("touchstart", onInput, { passive: true });
    return () => {
      document.removeEventListener("visibilitychange", onVis);
      window.removeEventListener("blur", onBlur);
      window.removeEventListener("focus", onFocus);
      window.removeEventListener("pointermove", onInput);
      window.removeEventListener("pointerdown", onInput);
      window.removeEventListener("keydown", onInput);
      window.removeEventListener("touchstart", onInput);
    };
  }, [armed]);
}

export default function SuccessScreen() {
  const { awaitingReturn, stage } = useAppState();
  const dispatch = useAppDispatch();
  const { later } = useTimeouts();
  const [gift, setGift] = useState(false);

  useEffect(() => {
    later(() => setGift(true), 1500);
  }, [later]);

  useReturnDetector(awaitingReturn && stage === "SUCCESS_SCREEN", () => dispatch({ type: "USER_RETURNED" }));

  const confetti = useMemo(
    () =>
      Array.from({ length: 26 }, (_, i) => ({
        left: rand(0, 100),
        delay: rand(0, 6),
        dur: rand(7, 12),
        size: rand(6, 11),
        color: ["#e8a33d", "#14315f", "#8c1d2c", "#2e9e6b"][i % 4],
      })),
    [],
  );

  return (
    <div className="fixed inset-0 z-[95] flex items-center justify-center overflow-hidden bg-gradient-to-br from-[#0e2347] via-[#14315f] to-[#27508f] p-4 anim-fade" role="main" aria-label="Unsubscribed">
      {confetti.map((c, i) => (
        <span key={i} aria-hidden="true" className="pointer-events-none absolute top-0 rounded-sm opacity-70" style={{ left: `${c.left}%`, width: c.size, height: c.size * 1.6, background: c.color, animation: `confetti-fall ${c.dur}s ${c.delay}s linear infinite` }} />
      ))}
      <div className="relative w-full max-w-xl rounded-3xl bg-white p-7 text-center shadow-2xl anim-pop sm:p-10">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-100 text-4xl">✅</div>
        <h1 className="mt-4 font-serif text-3xl font-black tracking-tight text-[#0e2347] sm:text-4xl">ALL CLEARED &amp; UNSUBSCRIBED!</h1>
        <p className="mt-3 text-base text-slate-600">You've officially escaped our newsletter. Congratulations!</p>
        <p className="mt-2 inline-block rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold uppercase tracking-wider text-emerald-700">Newsletter status: Unsubscribed</p>

        <div className="mt-6 min-h-[7rem]">
          {gift && (
            <div className="anim-slide-up">
              <p className="text-base font-semibold text-slate-800">Here's a goodbye gift we prepared just for you. 🎁</p>
              <a
                href={RICKROLL_URL}
                target="_blank"
                rel="noopener noreferrer"
                referrerPolicy="no-referrer"
                onClick={() => dispatch({ type: "LINK_CLICKED" })}
                className="mt-3 inline-block rounded-xl bg-[#8c1d2c] px-6 py-3 text-base font-bold text-white shadow-lg transition hover:bg-[#6f1622]"
              >
                Click here to claim your gift ❤️
              </a>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
