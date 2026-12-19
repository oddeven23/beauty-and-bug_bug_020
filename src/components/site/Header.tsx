const NAV = ["About", "Admissions", "Academics", "Placements", "Campus Life"];

export function Crest() {
  return (
    <svg viewBox="0 0 48 48" className="h-10 w-10 shrink-0" aria-hidden="true">
      <path d="M24 3 42 9v15c0 10-7.5 17.5-18 21C13.500 41.500 6 34 6 24V9z" fill="#14315f" />
      <path d="M24 3 42 9v15c0 10-7.500 17.500-18 21z" fill="#0e2347" />
      <path d="M24 3 42 9v15c0 10-7.500 17.500-18 21C13.500 41.500 6 34 6 24V9z" fill="none" stroke="#e8a33d" strokeWidth="2" />
      <text x="24" y="29" textAnchor="middle" fontSize="15" fontWeight="700" fontFamily="Georgia, serif" fill="#e8a33d">
        MIT
      </text>
    </svg>
  );
}

export default function Header() {
  return (
    <header className="border-b border-slate-200 bg-white">
      <div className="bg-[#0e2347] text-[11px] text-slate-200">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-1.5">
          <span>Alandi (D), Pune · Maharashtra · India</span>
          <span className="hidden sm:inline">Students · Faculty · Alumni · Recruiters</span>
        </div>
      </div>
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-2.5">
        <a href="#top" className="flex items-center gap-3" onClick={(e) => e.preventDefault()}>
          <Crest />
          <span className="leading-tight">
            <span className="block font-serif text-lg font-bold tracking-tight text-[#14315f] sm:text-xl">
              MIT Academy of Engineering
            </span>
            <span className="block text-[11px] font-medium uppercase tracking-[0.14em] text-slate-500">
              MITAOE · Alandi, Pune
            </span>
          </span>
        </a>
        <nav aria-label="Primary" className="hidden items-center gap-1 md:flex">
          {NAV.map((n) => (
            <a
              key={n}
              href="#top"
              onClick={(e) => e.preventDefault()}
              className="rounded-md px-3 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-100 hover:text-[#14315f]"
            >
              {n}
            </a>
          ))}
        </nav>
      </div>
    </header>
  );
}
