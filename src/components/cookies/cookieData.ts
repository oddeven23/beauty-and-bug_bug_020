import type { CookieKey } from "../../state/store";

export const COOKIE_META: { key: CookieKey; name: string; desc: string }[] = [
  { key: "emotional", name: "Emotional Support Cookies", desc: "Hugs you virtually while you ignore our emails." },
  { key: "existential", name: "Existential Cookies", desc: "Asks why you scroll. And why we exist. Mostly the latter." },
  { key: "cookiesForCookies", name: "Cookies for Cookies", desc: "A cookie that tracks other cookies. It's cookies all the way down." },
  { key: "aggressive", name: "Aggressive Personalization", desc: "We know you read this paragraph twice. We saw that." },
  { key: "midnight", name: "Midnight Notification Cookies", desc: "Because 3 AM is when you're most receptive." },
];

export const ROASTS: Record<CookieKey | "generic", string[]> = {
  generic: [
    "Still here? Bold of you to ignore a cookie.",
    "Your screen time report called. It's embarrassed for you.",
    "I'm a cookie with a master's degree in persistence.",
    "You accepted us. No refunds on this relationship.",
    "Tap me. Three times. I dare you. I'm very crunchy.",
  ],
  emotional: ["Emotional support cookie here: you're doing okay. Your browser history, less so."],
  existential: ["If a cookie crumbles and nobody clicks it, did it ever exist?"],
  cookiesForCookies: ["I'm a cookie that tracks cookies that track cookies. Lovely to meet you."],
  aggressive: ["Based on your recent activity, you'll definitely click me. Predictable."],
  midnight: ["See you at 3 AM. Don't worry, I'll bring friends. And notifications."],
};

export const ATTACK_LINES = ["BONK!", "Cookie says hi 🍪", "Out of my way!", "Rejected? Rejected back."];

export const COOKIE_INTERVAL_MS = (() => {
  // Optional ?cookieInterval=<seconds> override (handy for demos/testing). Default: 10 s.
  try {
    const v = Number(new URLSearchParams(window.location.search).get("cookieInterval"));
    return v > 0 ? v * 1000 : 10000;
  } catch {
    return 10000;
  }
})();
