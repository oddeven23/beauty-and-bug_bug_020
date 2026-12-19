import { useEffect } from "react";
import { AppProvider, isExclusiveStage, useAppState } from "./state/store";
import LandingPage from "./components/site/LandingPage";
import CookieLayer from "./components/cookies/CookieLayer";
import GiftModal from "./components/gift/GiftModal";
import GiftWidget from "./components/gift/GiftWidget";
import CaptchaFlow from "./components/captcha/CaptchaFlow";
import BossScreen from "./components/boss/BossScreen";
import Gauntlet from "./components/gauntlet/Gauntlet";
import AimTrainer from "./components/aim/AimTrainer";
import HelpBot from "./components/chat/HelpBot";
import SuccessScreen from "./components/finale/SuccessScreen";
import TimeoutToast from "./components/finale/TimeoutToast";

function Experience() {
  const s = useAppState();
  const { stage } = s;
  const exclusive = isExclusiveStage(stage);
  const normal = stage === "NORMAL_WEBSITE";
  const bannerWanted = normal && s.interacted && (s.consent === "pending" || s.persuasion === "shown");

  // Nothing may scroll behind overlays or games.
  useEffect(() => {
    document.body.style.overflow = normal ? "" : "hidden";
    return () => {
      document.body.style.overflow = "";
    };
  }, [normal]);

  // Exclusive stages: ONLY the game exists. Website, cookie layer, gift widget and chat are not even mounted,
  // which also tears down every cookie timer/effect.
  if (exclusive) {
    return stage === "BOSS_GAME" ? <BossScreen /> : <AimTrainer />;
  }

  return (
    <>
      <LandingPage inert={!normal} bottomPad={bannerWanted} />
      <CookieLayer bannerWanted={bannerWanted} effectsActive={normal} />
      {normal && s.giftParked && <GiftWidget />}
      {stage === "GIFT_POPUP" && <GiftModal />}
      {(stage === "CAPTCHA_1" || stage === "CAPTCHA_2") && <CaptchaFlow />}
      {stage === "CONFIRMATION_GAUNTLET" && <Gauntlet />}
      {(stage === "HELPBOT" || stage === "HUMAN_SUPPORT") && <HelpBot />}
      {(stage === "SUCCESS_SCREEN" || stage === "CONNECTION_TIMEOUT") && <SuccessScreen />}
      {stage === "CONNECTION_TIMEOUT" && <TimeoutToast />}
    </>
  );
}

/** `key={resetKey}` re-mounts the whole experience on RESET so no timer, overlay or game state can leak. */
function KeyedExperience() {
  const { resetKey } = useAppState();
  return <Experience key={resetKey} />;
}

export default function App() {
  return (
    <AppProvider>
      <KeyedExperience />
    </AppProvider>
  );
}
