export type TileKind = "traffic" | "car" | "bus" | "tree" | "hydrant" | "bike" | "lamp" | "stop" | "building" | "crosswalk";

export const DISTRACTORS: TileKind[] = ["car", "bus", "tree", "hydrant", "bike", "lamp", "stop", "building", "crosswalk"];

/** Locally generated vector "photos" for the CAPTCHA grid (no network needed). */
export default function TileArt({ kind, variant = 0 }: { kind: TileKind; variant?: number }) {
  const skies = ["#bcd7ee", "#d9e6c9", "#e6d8c3", "#c9d2e8"];
  const sky = skies[variant % skies.length];
  return (
    <svg viewBox="0 0 100 100" className="h-full w-full" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <rect width="100" height="100" fill={sky} />
      <rect y="78" width="100" height="22" fill="#6b7280" />
      {kind === "traffic" && <TrafficLight variant={variant} />}
      {kind === "car" && (
        <g>
          <rect x="14" y="52" width="72" height="22" rx="6" fill="#c0392b" />
          <path d="M28 52l10-16h26l12 16z" fill="#a93226" />
          <path d="M33 51l7-12h10v12zM54 51V39h9l8 12z" fill="#cfe8f7" />
          <circle cx="32" cy="76" r="8" fill="#222" />
          <circle cx="70" cy="76" r="8" fill="#222" />
          <circle cx="32" cy="76" r="3" fill="#aaa" />
          <circle cx="70" cy="76" r="3" fill="#aaa" />
        </g>
      )}
      {kind === "bus" && (
        <g>
          <rect x="8" y="30" width="84" height="46" rx="6" fill="#f1c40f" />
          {[14, 31, 48, 65].map((x) => (
            <rect key={x} x={x} y="37" width="14" height="14" rx="2" fill="#cfe8f7" />
          ))}
          <rect x="8" y="58" width="84" height="4" fill="#d4a90c" />
          <circle cx="26" cy="77" r="8" fill="#222" />
          <circle cx="74" cy="77" r="8" fill="#222" />
        </g>
      )}
      {kind === "tree" && (
        <g>
          <rect x="45" y="50" width="10" height="34" fill="#6d4c2f" />
          <circle cx="50" cy="38" r="22" fill="#2e7d32" />
          <circle cx="36" cy="46" r="14" fill="#388e3c" />
          <circle cx="64" cy="46" r="14" fill="#388e3c" />
        </g>
      )}
      {kind === "hydrant" && (
        <g>
          <rect x="38" y="42" width="24" height="38" rx="5" fill="#d32f2f" />
          <rect x="34" y="36" width="32" height="10" rx="5" fill="#b71c1c" />
          <circle cx="50" cy="32" r="8" fill="#d32f2f" />
          <rect x="28" y="56" width="10" height="9" rx="2" fill="#b71c1c" />
          <rect x="62" y="56" width="10" height="9" rx="2" fill="#b71c1c" />
        </g>
      )}
      {kind === "bike" && (
        <g stroke="#222" strokeWidth="3" fill="none">
          <circle cx="28" cy="66" r="14" />
          <circle cx="72" cy="66" r="14" />
          <path d="M28 66l16-26h22l6 26M44 40l10 26M40 34h10M64 40l-4-8h8" stroke="#1565c0" />
        </g>
      )}
      {kind === "lamp" && (
        <g>
          <rect x="47" y="24" width="5" height="56" fill="#37474f" />
          <path d="M50 26c0-12 18-14 26-6" stroke="#37474f" strokeWidth="4" fill="none" />
          <rect x="70" y="20" width="14" height="7" rx="3" fill="#fdd835" />
        </g>
      )}
      {kind === "stop" && (
        <g>
          <rect x="47" y="52" width="6" height="30" fill="#555" />
          <polygon points="36,22 64,22 78,36 78,64 64,78 36,78 22,64 22,36" transform="translate(0,-10) scale(1)" fill="#c62828" stroke="#fff" strokeWidth="2" />
          <text x="50" y="45" textAnchor="middle" fontSize="13" fontWeight="800" fill="#fff" fontFamily="Arial">
            STOP
          </text>
        </g>
      )}
      {kind === "building" && (
        <g>
          <rect x="22" y="18" width="56" height="62" fill="#8d6e63" />
          {[0, 1, 2, 3].flatMap((r) =>
            [0, 1, 2].map((c) => <rect key={`${r}${c}`} x={29 + c * 17} y={25 + r * 13} width="10" height="8" fill="#ffe082" />),
          )}
        </g>
      )}
      {kind === "crosswalk" && (
        <g fill="#f5f5f5">
          {[0, 1, 2, 3, 4].map((i) => (
            <rect key={i} x={8 + i * 18} y="80" width="11" height="20" />
          ))}
          <rect x="10" y="30" width="80" height="6" fill="#90a4ae" />
          <rect x="44" y="36" width="12" height="40" fill="#78909c" />
        </g>
      )}
    </svg>
  );
}

function TrafficLight({ variant }: { variant: number }) {
  const active = variant % 3; // 0 red, 1 yellow, 2 green
  const cols = ["#ff3b30", "#ffcc00", "#34c759"];
  const off = "#3a3a3a";
  const horizontal = variant === 3;
  return horizontal ? (
    <g>
      <rect x="49" y="40" width="4" height="42" fill="#444" />
      <rect x="14" y="20" width="72" height="26" rx="6" fill="#1f1f1f" />
      {cols.map((c, i) => (
        <circle key={i} cx={30 + i * 20} cy="33" r="8" fill={i === 0 ? c : off} />
      ))}
    </g>
  ) : (
    <g>
      <rect x="47" y="50" width="6" height="34" fill="#444" />
      <rect x="35" y="6" width="30" height="52" rx="6" fill="#1f1f1f" />
      {cols.map((c, i) => (
        <circle key={i} cx="50" cy={18 + i * 15} r="6" fill={i === active ? c : off} />
      ))}
    </g>
  );
}
