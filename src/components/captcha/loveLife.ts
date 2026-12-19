export type LoveVerdict = "relationship" | "past" | "single" | "avoid";

export const LOVE_JOKES: Record<LoveVerdict, string> = {
  relationship: "CAPTCHA FAILED. Bro thinks he's got game. 💀",
  past: "We know you're lying, bro. Who are you fooling?",
  single: "Even the robots have better prospects.",
  avoid: "Avoiding the question? Interesting.",
};

/** Deterministic keyword classifier. The CAPTCHA fails no matter what the verdict is. */
export function classifyLoveLife(raw: string): LoveVerdict {
  const t = raw.toLowerCase().trim();
  if (t.length < 3) return "avoid";
  if (/\b(no comment|none of your business|skip|idk|i don'?t know|pass|nope|nothing|why|n\/a)\b/.test(t) && t.length < 40) return "avoid";
  if (/\b(single|alone|lonely|nobody|no one|no girlfriend|no boyfriend|no partner|never had|not (in|dating|seeing)|don'?t have|dont have|forever alone|unmatched|no luck|no rizz|zero)\b/.test(t)) return "single";
  if (/\b(ex|exes|used to|was in|were in|had a|had one|before|broke up|breakup|dumped|past|dated|previous|former|long ago|back in)\b/.test(t)) return "past";
  if (/\b(girlfriend|boyfriend|gf|bf|wife|husband|partner|dating|relationship|committed|engaged|married|taken|fiancee?|crush|love|lover|soulmate|together)\b/.test(t)) return "relationship";
  return "avoid";
}
