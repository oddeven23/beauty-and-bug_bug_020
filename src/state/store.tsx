import { createContext, useContext, useMemo, useReducer, type Dispatch, type ReactNode } from "react";

/** The central application state machine. Every stage of the (very long) unsubscribe journey lives here. */
export type Stage =
  | "NORMAL_WEBSITE"
  | "GIFT_POPUP"
  | "CAPTCHA_1"
  | "CAPTCHA_2"
  | "BOSS_GAME"
  | "CONFIRMATION_GAUNTLET"
  | "AIM_TRAINER"
  | "HELPBOT"
  | "HUMAN_SUPPORT"
  | "SUCCESS_SCREEN"
  | "CONNECTION_TIMEOUT";

export type CookieConsent = "pending" | "accepted" | "rejected" | "custom";
export type Persuasion = "none" | "shown" | "done";

export const COOKIE_KEYS = ["emotional", "existential", "cookiesForCookies", "aggressive", "midnight"] as const;
export type CookieKey = (typeof COOKIE_KEYS)[number];
export type CookiePrefs = Record<CookieKey, boolean>;

export interface AppState {
  stage: Stage;
  /** Bumped on RESET; the whole tree is re-mounted with this key so no timer/overlay can leak. */
  resetKey: number;
  checks: [boolean, boolean, boolean];
  unsubscribed: boolean;

  giftSeen: boolean;
  giftParked: boolean;
  giftAccepted: boolean;

  interacted: boolean;
  consent: CookieConsent;
  prefs: CookiePrefs;
  persuasion: Persuasion;

  bossAttempt: 1 | 2;
  captchaCleared: boolean;

  /** True once the user clicked the Rickroll link and we're waiting for them to come back. */
  awaitingReturn: boolean;
}

const defaultPrefs = (): CookiePrefs => ({
  emotional: true,
  existential: true,
  cookiesForCookies: true,
  aggressive: true,
  midnight: true,
});

export const initialState = (resetKey = 0): AppState => ({
  stage: "NORMAL_WEBSITE",
  resetKey,
  checks: [false, false, false],
  unsubscribed: false,
  giftSeen: false,
  giftParked: false,
  giftAccepted: false,
  interacted: false,
  consent: "pending",
  prefs: defaultPrefs(),
  persuasion: "none",
  bossAttempt: 1,
  captchaCleared: false,
  awaitingReturn: false,
});

export type Action =
  | { type: "INTERACTED" }
  | { type: "TOGGLE_CHECK"; index: 0 | 1 | 2 }
  | { type: "CLICK_UNSUBSCRIBE" }
  | { type: "GIFT_ACCEPTED" }
  | { type: "GIFT_DECLINED" }
  | { type: "CAPTCHA_1_PASSED" }
  | { type: "CAPTCHA_2_FAILED_ADVANCE" }
  | { type: "BOSS_RETRY" }
  | { type: "BOSS_FINISHED" }
  | { type: "GAUNTLET_DONE" }
  | { type: "AIM_DONE" }
  | { type: "REQUEST_HUMAN" }
  | { type: "CHAT_DONE" }
  | { type: "LINK_CLICKED" }
  | { type: "USER_RETURNED" }
  | { type: "RESET" }
  | { type: "COOKIE_ACCEPT_ALL" }
  | { type: "COOKIE_REJECT_ALL" }
  | { type: "COOKIE_SAVE_PREFS"; prefs: CookiePrefs }
  | { type: "PERSUASION_SHOW" }
  | { type: "PERSUASION_DONE" };

export function reducer(state: AppState, action: Action): AppState {
  switch (action.type) {
    case "INTERACTED":
      return state.interacted ? state : { ...state, interacted: true };
    case "TOGGLE_CHECK": {
      const checks = [...state.checks] as AppState["checks"];
      checks[action.index] = !checks[action.index];
      return { ...state, checks };
    }
    case "CLICK_UNSUBSCRIBE":
      if (state.stage !== "NORMAL_WEBSITE") return state;
      // 1st click -> goodbye gift. 2nd click -> CAPTCHA.
      if (!state.giftSeen) return { ...state, giftSeen: true, stage: "GIFT_POPUP" };
      return { ...state, stage: "CAPTCHA_1" };
    case "GIFT_ACCEPTED":
      return { ...state, stage: "NORMAL_WEBSITE", giftAccepted: true, giftParked: false };
    case "GIFT_DECLINED":
      return { ...state, stage: "NORMAL_WEBSITE", giftParked: true };
    case "CAPTCHA_1_PASSED":
      return state.stage === "CAPTCHA_1" ? { ...state, stage: "CAPTCHA_2" } : state;
    case "CAPTCHA_2_FAILED_ADVANCE":
      return state.stage === "CAPTCHA_2" ? { ...state, stage: "BOSS_GAME", bossAttempt: 1 } : state;
    case "BOSS_RETRY":
      // EXACTLY two attempts: the retry is only honoured from attempt 1.
      return state.stage === "BOSS_GAME" && state.bossAttempt === 1 ? { ...state, bossAttempt: 2 } : state;
    case "BOSS_FINISHED":
      return state.stage === "BOSS_GAME"
        ? { ...state, stage: "CONFIRMATION_GAUNTLET", captchaCleared: true }
        : state;
    case "GAUNTLET_DONE":
      return state.stage === "CONFIRMATION_GAUNTLET" ? { ...state, stage: "AIM_TRAINER" } : state;
    case "AIM_DONE":
      return state.stage === "AIM_TRAINER" ? { ...state, stage: "HELPBOT" } : state;
    case "REQUEST_HUMAN":
      return state.stage === "HELPBOT" ? { ...state, stage: "HUMAN_SUPPORT" } : state;
    case "CHAT_DONE":
      return state.stage === "HELPBOT" || state.stage === "HUMAN_SUPPORT"
        ? { ...state, stage: "SUCCESS_SCREEN", unsubscribed: true }
        : state;
    case "LINK_CLICKED":
      return { ...state, awaitingReturn: true };
    case "USER_RETURNED":
      return state.stage === "SUCCESS_SCREEN" && state.awaitingReturn
        ? { ...state, stage: "CONNECTION_TIMEOUT", awaitingReturn: false }
        : state;
    case "RESET":
      return initialState(state.resetKey + 1);
    case "COOKIE_ACCEPT_ALL":
      return { ...state, consent: "accepted", persuasion: state.persuasion === "shown" ? "done" : state.persuasion };
    case "COOKIE_REJECT_ALL":
      return { ...state, consent: "rejected" };
    case "COOKIE_SAVE_PREFS":
      return { ...state, consent: "custom", prefs: action.prefs };
    case "PERSUASION_SHOW":
      return state.persuasion === "none" && state.consent === "rejected" ? { ...state, persuasion: "shown" } : state;
    case "PERSUASION_DONE":
      return { ...state, persuasion: "done" };
    default:
      return state;
  }
}

const StateCtx = createContext<AppState | null>(null);
const DispatchCtx = createContext<Dispatch<Action> | null>(null);

export function AppProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(reducer, undefined, () => initialState());
  const memoState = useMemo(() => state, [state]);
  return (
    <StateCtx.Provider value={memoState}>
      <DispatchCtx.Provider value={dispatch}>{children}</DispatchCtx.Provider>
    </StateCtx.Provider>
  );
}

export function useAppState(): AppState {
  const s = useContext(StateCtx);
  if (!s) throw new Error("useAppState outside provider");
  return s;
}
export function useAppDispatch(): Dispatch<Action> {
  const d = useContext(DispatchCtx);
  if (!d) throw new Error("useAppDispatch outside provider");
  return d;
}

/** Stages that completely own the screen (nothing else may render or run). */
export const isExclusiveStage = (s: Stage) => s === "BOSS_GAME" || s === "AIM_TRAINER";
