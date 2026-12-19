import { useState } from "react";

const IMG = "https://images.pexels.com/photos/37145891/pexels-photo-37145891.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=627&w=1200";

export default function NewsFeature() {
  const [failed, setFailed] = useState(false);
  return (
    <article className="flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
      <div className="relative aspect-[16/8] w-full bg-gradient-to-br from-[#14315f] via-[#27508f] to-[#8c1d2c]">
        {!failed && (
          <img
            src={IMG}
            alt="Red-brick engineering campus with lawns in daylight"
            className="h-full w-full object-cover"
            loading="eager"
            onError={() => setFailed(true)}
          />
        )}
        <span className="absolute left-3 top-3 rounded bg-[#e8a33d] px-2 py-1 text-[11px] font-bold uppercase tracking-wider text-[#0e2347]">
          Campus News
        </span>
      </div>
      <div className="flex flex-1 flex-col gap-2 p-5">
        <p className="text-xs font-medium uppercase tracking-wider text-slate-500">Innovation · Student Projects</p>
        <h1 className="font-serif text-2xl font-bold leading-snug text-[#0e2347] sm:text-[1.7rem]">
          Final-year teams showcase sustainable engineering prototypes at the Innovation Showcase
        </h1>
        <p className="text-sm leading-relaxed text-slate-600">
          Student groups from multiple departments presented working prototypes in clean energy, smart mobility and
          embedded systems, with faculty mentors and industry visitors reviewing the demos.
        </p>
        <button
          type="button"
          className="mt-auto w-fit pt-1 text-sm font-semibold text-[#14315f] underline-offset-4 hover:underline"
        >
          Read full story →
        </button>
      </div>
    </article>
  );
}
