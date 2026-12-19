import { useState } from "react";
import { useAppDispatch } from "../../state/store";
import { downloadGiftZip, GIFT_FILENAME } from "../../lib/zip";
import { useTimeouts } from "../../lib/hooks";

export default function GiftModal() {
  const dispatch = useAppDispatch();
  const { later } = useTimeouts();
  const [thanks, setThanks] = useState(false);
  const [busy, setBusy] = useState(false);

  const accept = async () => {
    if (busy) return;
    setBusy(true);
    try {
      await downloadGiftZip();
    } catch {
      /* the gift is a joke; failing quietly is on-brand */
    }
    setThanks(true);
    later(() => dispatch({ type: "GIFT_ACCEPTED" }), 1900);
  };

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-[2px] anim-fade"
      role="dialog"
      aria-modal="true"
      aria-labelledby="gift-title"
    >
      <div className="w-full max-w-md rounded-2xl bg-white p-6 text-center shadow-2xl anim-pop">
        {thanks ? (
          <div className="py-6" aria-live="polite">
            <div className="text-6xl">🎁</div>
            <h2 className="mt-3 font-serif text-2xl font-bold text-[#0e2347]">Thank you for accepting!</h2>
            <p className="mt-2 text-sm text-slate-600">
              Your gift is in your downloads folder. Please treasure all 4TB of it.
            </p>
          </div>
        ) : (
          <>
            <div className="text-5xl anim-bob">🥺</div>
            <h2 id="gift-title" className="mt-2 font-serif text-2xl font-bold text-[#0e2347]">
              Oh no! You're leaving us so soon? 🥺
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-slate-600">
              Sorry to see you leaving so soon. Here's a complimentary gift from us to see if that changes your mind.
            </p>
            <div className="mx-auto mt-4 flex w-fit items-center gap-3 rounded-lg border border-dashed border-slate-300 bg-slate-50 px-4 py-3 text-left">
              <span className="text-3xl">🗜️</span>
              <span>
                <span className="block font-mono text-sm font-bold text-slate-800">{GIFT_FILENAME}</span>
                <span className="block text-[11px] text-slate-500">Totally harmless. Mostly nothing.</span>
              </span>
            </div>
            <div className="mt-5 flex flex-col gap-2 sm:flex-row">
              <button
                type="button"
                onClick={accept}
                disabled={busy}
                className="flex-1 rounded-lg bg-[#14315f] px-4 py-3 font-bold text-white transition hover:bg-[#0e2347] disabled:opacity-60"
              >
                Accept Gift 🎁
              </button>
              <button
                type="button"
                onClick={() => dispatch({ type: "GIFT_DECLINED" })}
                className="flex-1 rounded-lg border border-slate-300 bg-white px-4 py-3 font-semibold text-slate-600 transition hover:bg-slate-50"
              >
                No Thanks
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
