import { useCallback, useEffect, useRef, useState } from "react";
import { useAppDispatch, useAppState } from "../../state/store";
import { useTimeouts } from "../../lib/hooks";
import {
  AI_INTRO, AI_RESULT, ALEX_ASK, ALEX_BYE, ALEX_CHIPS, ALEX_HELLO, ASK_CHIP, CHALLENGE_CHIP, END_CHIPS,
  HUMAN_CHIP, HUMAN_CONNECT, LOOP_LINE, MAIN_CHIPS, OPENING, SCRIPTS, TEASES, type Chip,
} from "./chatScript";

type From = "bot" | "user" | "alex" | "system";
interface Msg {
  id: number;
  from: From;
  text: string;
}
type Step =
  | { k: "msg"; from: "bot" | "alex"; text: string; typing: number }
  | { k: "wait"; ms: number }
  | { k: "do"; fn: () => void }
  | { k: "chips"; chips: Chip[] | (() => Chip[]) };

const HUMAN_RE = /\b(human|person|agent|representative|real|someone)\b/i;

export default function HelpBot() {
  const { stage } = useAppState();
  const dispatch = useAppDispatch();
  const { later } = useTimeouts();

  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [typing, setTyping] = useState<null | "bot" | "alex">(null);
  const [chips, setChips] = useState<Chip[]>([]);
  const [busy, setBusy] = useState(true);
  const [agent, setAgent] = useState<"bot" | "alex" | "alex-left">("bot");
  const [text, setText] = useState("");
  const idRef = useRef(1);
  const loops = useRef(0);
  const tease = useRef(0);
  const teasing = useRef(false);
  const waitingHuman = useRef(false);
  const scroller = useRef<HTMLDivElement>(null);

  const push = useCallback((from: From, t: string) => {
    setMsgs((m) => [...m, { id: idRef.current++, from, text: t }]);
  }, []);

  /** Sequential script runner. Every delay goes through useTimeouts, so unmounting/reset kills it. */
  const run = useCallback(
    (steps: Step[]) => {
      setBusy(true);
      setChips([]);
      let i = 0;
      const next = () => {
        if (i >= steps.length) {
          setBusy(false);
          return;
        }
        const s = steps[i++];
        if (s.k === "msg") {
          setTyping(s.from);
          later(() => {
            push(s.from, s.text);
            setTyping(null);
            next();
          }, s.typing);
        } else if (s.k === "wait") later(next, s.ms);
        else if (s.k === "do") {
          s.fn();
          next();
        } else {
          setChips(typeof s.chips === "function" ? s.chips() : s.chips);
          next();
        }
      };
      next();
    },
    [later, push],
  );

  const menuChips = useCallback((): Chip[] => {
    const base = [...MAIN_CHIPS];
    if (loops.current >= 1) base.push(ASK_CHIP, HUMAN_CHIP); // "Talk to a Human" unlocks after one full loop
    return base;
  }, []);

  // Opening
  useEffect(() => {
    setMsgs([]);
    idRef.current = 1;
    loops.current = 0;
    run([
      { k: "wait", ms: 500 },
      { k: "msg", from: "bot", text: OPENING, typing: 1300 },
      { k: "chips", chips: MAIN_CHIPS },
    ]);
  }, [run]);

  useEffect(() => {
    scroller.current?.scrollTo({ top: scroller.current.scrollHeight, behavior: "smooth" });
  }, [msgs, typing, chips]);

  const consultAI = useCallback(() => {
    run([
      { k: "msg", from: "bot", text: AI_INTRO, typing: 900 },
      { k: "msg", from: "bot", text: AI_RESULT, typing: 2000 }, // ~2 s "consultation" with typing indicator
      { k: "chips", chips: menuChips },
    ]);
  }, [run, menuChips]);

  const talkToHuman = useCallback(() => {
    dispatch({ type: "REQUEST_HUMAN" });
    waitingHuman.current = true;
    run([
      { k: "msg", from: "bot", text: HUMAN_CONNECT, typing: 800 },
      // Offer the optional boss challenge, but NEVER send its roasts automatically.
      // The user must explicitly click the challenge chip to trigger a tease.
      { k: "chips", chips: [CHALLENGE_CHIP] },
      { k: "wait", ms: 5500 },
      { k: "do", fn: () => { waitingHuman.current = false; setChips([]); setAgent("alex"); push("system", "Alex — Human Support joined the chat"); } },
      { k: "wait", ms: 400 },
      { k: "msg", from: "alex", text: ALEX_HELLO, typing: 1500 },
      { k: "chips", chips: ALEX_CHIPS },
    ]);
  }, [dispatch, run, push]);

  const alexFlow = useCallback(() => {
    run([
      { k: "msg", from: "alex", text: ALEX_ASK, typing: 900 },
      { k: "msg", from: "alex", text: ALEX_BYE, typing: 2000 },
      { k: "wait", ms: 500 },
      { k: "do", fn: () => { setAgent("alex-left"); push("system", "Alex has left the conversation"); } },
      { k: "wait", ms: 700 },
      { k: "chips", chips: END_CHIPS },
    ]);
  }, [run, push]);

  const mainFlow = useCallback(
    (id: string) => {
      const [ack, explain, more] = SCRIPTS[id];
      run([
        { k: "msg", from: "bot", text: ack, typing: 1000 },
        { k: "msg", from: "bot", text: explain, typing: 1500 },
        { k: "msg", from: "bot", text: more, typing: 1500 },
        { k: "msg", from: "bot", text: LOOP_LINE, typing: 1100 },
        { k: "do", fn: () => { loops.current += 1; } },
        { k: "chips", chips: menuChips },
      ]);
    },
    [run, menuChips],
  );

  const choose = (c: Chip) => {
    if (busy && c.id !== "challenge") return;
    push("user", c.label);
    if (c.id.startsWith("m")) mainFlow(c.id);
    else if (c.id === "ask") consultAI();
    else if (c.id === "human") talkToHuman();
    else if (c.id === "challenge") {
      // The boss is NOT replayable. The bot just teases.
      if (teasing.current || !waitingHuman.current) return;
      teasing.current = true;
      setTyping("bot");
      later(() => {
        teasing.current = false;
        if (!waitingHuman.current) return;
        push("bot", TEASES[tease.current++ % TEASES.length]);
        setTyping(null);
      }, 600);
    } else if (c.id.startsWith("a")) alexFlow();
    else if (c.id === "end" || c.id === "leave") {
      setChips([]);
      later(() => dispatch({ type: "CHAT_DONE" }), 350);
    }
  };

  const send = (e: React.FormEvent) => {
    e.preventDefault();
    const t = text.trim();
    if (!t || busy || stage !== "HELPBOT") return;
    setText("");
    push("user", t);
    if (loops.current >= 1 && HUMAN_RE.test(t)) talkToHuman();
    else consultAI();
  };

  const isAlex = agent !== "bot";
  const inputDisabled = busy || stage !== "HELPBOT";

  return (
    <div
      className="fixed bottom-0 right-0 z-[90] flex h-[min(34rem,calc(100dvh-1rem))] w-full flex-col overflow-hidden rounded-t-2xl border border-slate-200 bg-white shadow-2xl anim-slide-up sm:bottom-4 sm:right-4 sm:w-[24rem] sm:rounded-2xl"
      role="dialog"
      aria-label="Support chat"
    >
      {/* header */}
      <div className="flex items-center gap-3 bg-[#14315f] px-4 py-3 text-white">
        <div key={agent} className="relative flex h-10 w-10 items-center justify-center rounded-full bg-white/15 text-xl" style={{ animation: "join-in .45s ease-out both" }}>
          {isAlex ? "🧑‍💼" : "🤖"}
          <span className={`absolute bottom-0 right-0 h-3 w-3 rounded-full ring-2 ring-[#14315f] ${agent === "alex-left" ? "bg-slate-400" : "bg-emerald-400"}`} />
        </div>
        <div key={`n-${agent}`} className="leading-tight" style={{ animation: "join-in .45s ease-out both" }}>
          <div className="text-sm font-bold">{isAlex ? "Alex — Human Support" : "MITAOE Support Assistant"}</div>
          <div className="text-[11px] text-blue-200">
            {agent === "bot" ? "Online · typically replies instantly" : agent === "alex" ? "Online · Human" : "Left the conversation"}
          </div>
        </div>
      </div>

      {/* messages */}
      <div ref={scroller} className="flex-1 space-y-2 overflow-y-auto bg-slate-50 p-3" aria-live="polite">
        {msgs.map((m) =>
          m.from === "system" ? (
            <div key={m.id} className="py-1 text-center text-[11px] font-semibold uppercase tracking-wide text-slate-500" style={{ animation: "join-in .4s ease-out both" }}>
              — {m.text} —
            </div>
          ) : (
            <div key={m.id} className={`flex ${m.from === "user" ? "justify-end" : "justify-start"} anim-fade`}>
              <div
                className={`max-w-[85%] whitespace-pre-line rounded-2xl px-3 py-2 text-sm leading-snug shadow-sm ${
                  m.from === "user"
                    ? "rounded-br-sm bg-[#14315f] text-white"
                    : m.from === "alex"
                      ? "rounded-bl-sm border border-emerald-200 bg-emerald-50 text-slate-800"
                      : "rounded-bl-sm border border-slate-200 bg-white text-slate-800"
                }`}
              >
                {m.text}
              </div>
            </div>
          ),
        )}
        {typing && (
          <div className="flex justify-start" aria-label={`${typing === "alex" ? "Alex" : "Assistant"} is typing`}>
            <div className="flex items-center gap-1 rounded-2xl rounded-bl-sm border border-slate-200 bg-white px-3 py-3">
              <span className="typing-dot" />
              <span className="typing-dot" />
              <span className="typing-dot" />
            </div>
          </div>
        )}
        {chips.length > 0 && (
          <div className="flex flex-col items-end gap-1.5 pt-1 anim-fade">
            {chips.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => choose(c)}
                className={`max-w-[92%] rounded-full border px-3 py-1.5 text-left text-xs font-semibold transition ${
                  c.kind === "human"
                    ? "border-emerald-600 bg-emerald-600 text-white hover:bg-emerald-700"
                    : c.kind === "danger"
                      ? "border-red-300 bg-red-50 text-red-700 hover:bg-red-100"
                      : "border-[#14315f]/40 bg-white text-[#14315f] hover:bg-[#14315f]/5"
                }`}
              >
                {c.label}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* input */}
      <form onSubmit={send} className="flex gap-2 border-t border-slate-200 bg-white p-2">
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          disabled={inputDisabled}
          placeholder={inputDisabled ? "…" : "Ask a question, e.g. how do I leave?"}
          aria-label="Type your message"
          className="min-w-0 flex-1 rounded-full border border-slate-300 px-3 py-2 text-sm outline-none focus:border-[#14315f] disabled:bg-slate-100"
        />
        <button type="submit" disabled={inputDisabled || !text.trim()} className="rounded-full bg-[#14315f] px-4 py-2 text-sm font-bold text-white disabled:opacity-40">
          Send
        </button>
      </form>
    </div>
  );
}
