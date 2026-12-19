import { useState } from "react";
import { useAppDispatch, useAppState } from "../../state/store";

const LABELS = [
  "I enjoy receiving emails at 3 AM.",
  "I agree to never forget this newsletter.",
  "I promise to think about our newsletter every day.",
];

export default function NewsletterCard() {
  const { checks } = useAppState();
  const dispatch = useAppDispatch();
  const [thanks, setThanks] = useState(false);

  return (
    <section
      aria-labelledby="nl-title"
      className="flex flex-col gap-4 self-center rounded-xl border border-[#14315f]/15 bg-gradient-to-b from-white to-[#eef2f9] p-5 shadow-md"
    >
      <div>
        <p className="text-xs font-semibold uppercase tracking-wider text-[#8c1d2c]">Stay connected</p>
        <h2 id="nl-title" className="font-serif text-2xl font-bold text-[#0e2347]">
          The MITAOE Weekly Newsletter
        </h2>
        <p className="mt-1 text-sm text-slate-600">
          Campus news, events and opportunities. You're currently subscribed — thank you!
        </p>
      </div>

      <button
        type="button"
        onClick={() => setThanks(true)}
        className="w-full rounded-lg bg-[#14315f] px-4 py-4 text-lg font-extrabold tracking-wide text-white shadow-lg shadow-[#14315f]/30 transition hover:bg-[#0e2347] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#e8a33d] active:scale-[0.99] sm:text-xl"
      >
        KEEP SENDING EMAILS!
      </button>
      <p className="-mt-2 h-4 text-center text-xs text-emerald-700" aria-live="polite">
        {thanks ? "Wonderful. Expect one at 3 AM. 💌" : ""}
      </p>

      <fieldset className="space-y-2">
        <legend className="sr-only">Newsletter promises</legend>
        {LABELS.map((l, i) => (
          <label key={l} className="flex cursor-pointer items-start gap-2.5 text-sm text-slate-700">
            <input
              type="checkbox"
              checked={checks[i]}
              onChange={() => dispatch({ type: "TOGGLE_CHECK", index: i as 0 | 1 | 2 })}
              className="mt-0.5 h-4 w-4 accent-[#14315f]"
            />
            <span>{l}</span>
          </label>
        ))}
      </fieldset>

      <div className="border-t border-slate-200 pt-3 text-right">
        <button
          type="button"
          onClick={() => dispatch({ type: "CLICK_UNSUBSCRIBE" })}
          className="text-[11px] text-slate-400 underline underline-offset-2 transition hover:text-slate-600 focus-visible:outline-2 focus-visible:outline-[#14315f]"
        >
          Unsubscribe from this newsletter.
        </button>
      </div>
    </section>
  );
}
