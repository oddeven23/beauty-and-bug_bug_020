import { useEffect, useState } from "react";
import { useAppDispatch, useAppState } from "../../state/store";
import CookieBanner from "./CookieBanner";
import CookieEffects from "./CookieEffects";
import { useTimeouts } from "../../lib/hooks";

/**
 * Everything cookie-related. It is only mounted when no game owns the screen, and the
 * banner/effects are further gated to the plain NORMAL_WEBSITE stage so that no unrelated
 * interruption ever overlaps a CAPTCHA, game, popup stack or chat.
 */
export default function CookieLayer({ bannerWanted, effectsActive }: { bannerWanted: boolean; effectsActive: boolean }) {
  const { interacted } = useAppState();
  const dispatch = useAppDispatch();
  const { later } = useTimeouts();
  const [ready, setReady] = useState(false);

  // The banner appears only after the first meaningful interaction (click / tap / key / scroll).
  useEffect(() => {
    if (interacted) return;
    const h = () => dispatch({ type: "INTERACTED" });
    const evs = ["pointerdown", "keydown", "wheel", "touchstart", "scroll"] as const;
    evs.forEach((e) => window.addEventListener(e, h, { passive: true, once: true }));
    return () => evs.forEach((e) => window.removeEventListener(e, h));
  }, [interacted, dispatch]);

  useEffect(() => {
    if (interacted && !ready) later(() => setReady(true), 900);
  }, [interacted, ready, later]);

  return (
    <>
      {bannerWanted && ready && <CookieBanner />}
      <CookieEffects active={effectsActive} />
    </>
  );
}
