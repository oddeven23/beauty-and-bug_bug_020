/** Fully scripted, deterministic chatbot content. No AI API is ever called. */
export interface Chip {
  id: string;
  label: string;
  kind?: "human" | "danger";
}

export const OPENING = "I see you're having some trouble. Can I help you with anything?";
export const LOOP_LINE = "I understand. It seems you're still having trouble. How can I help you?";

export const MAIN_CHIPS: Chip[] = [
  { id: "m0", label: "I'm having trouble with the website." },
  { id: "m1", label: "I can't unsubscribe from the newsletter." },
  { id: "m2", label: "I need help understanding the cookie settings." },
];

export const ASK_CHIP: Chip = { id: "ask", label: "How do I actually unsubscribe?" };
export const HUMAN_CHIP: Chip = { id: "human", label: "Talk to a Human", kind: "human" };

export const SCRIPTS: Record<string, string[]> = {
  m0: [
    "I'm sorry to hear you're having trouble with the website. That sounds frustrating, and I'd like to help.",
    "Rest assured, our website is working exactly as intended. Our engineers monitor it around the clock.",
    "Many visitors feel this way at first. Please be patient: everything is working beautifully on our end.",
  ],
  m1: [
    "Thank you for letting me know. Trouble with the newsletter is something we take very seriously.",
    "Our unsubscribe process is designed to be simple, secure and transparent. You are most likely very close to finishing.",
    "If it hasn't completed yet, it certainly will soon. We appreciate your continued patience and loyalty.",
  ],
  m2: [
    "Of course! Cookie settings can be confusing, and I'm glad you asked.",
    "In short: Accept All is red, Reject All is green, and that is a completely normal colour scheme.",
    "Nothing to worry about. All of our cookies are very friendly, and some of them are even single.",
  ],
};

export const AI_INTRO = "That's a great question! Let me ask Claude or ChatGPT and get back to you.";
export const AI_RESULT = "I've consulted the AI. Unfortunately, I still don't know. But I appreciate your patience! 😊";

export const HUMAN_CONNECT =
  "Certainly! We're connecting you to a human representative. While you wait, would you perhaps like to try defeating the boss?";

export const CHALLENGE_CHIP: Chip = { id: "challenge", label: "Try to defeat the boss ⚔️", kind: "danger" };

export const TEASES = [
  "Don't even try bro, you ain't defeating him.",
  "He's literally waiting for you to embarrass yourself again.",
  "We recommend keeping your distance from the Sword Saint. 💀",
];

export const ALEX_HELLO =
  "Hey there! I'm Alex, your human support representative. Sorry about the wait!\nCould you tell me exactly what's troubling you?";

export const ALEX_CHIPS: Chip[] = [
  { id: "a0", label: "Website isn't working." },
  { id: "a1", label: "Newsletter won't unsubscribe." },
  { id: "a2", label: "Cookie preferences are confusing." },
  { id: "a3", label: "I just want to leave." },
];

export const ALEX_ASK = "Got it. Let me ask ChatGPT and get back to you.";
export const ALEX_BYE = "You are on your own bro 🥀";

export const END_CHIPS: Chip[] = [
  { id: "end", label: "End Chat" },
  { id: "leave", label: "Leave Chat" },
];
