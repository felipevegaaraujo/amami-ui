"use client";

import * as React from "react";

/*
 * Writing Assistant: a small chat for drafting and rewriting, by keyboard or voice. Replies are
 * text to take away, so each one can be copied. Self-contained; MIT, amami-ui.
 */

export type WritingAssistantProps = {
  name?: string;
  tagline?: string;
  /** Large line before the first message */
  greeting?: string;
  /** Sent as a message when clicked */
  suggestions?: string[];
  placeholder?: string;
  /** Your answer for a message. A rejected promise offers another try. */
  respond: (message: string) => string | Promise<string>;
  /** "auto" shows the microphone where the browser can turn speech into text */
  speech?: "auto" | "off";
  className?: string;
};

/* amami:shared core mark motion seen panel icon dictation */
const cx = (...names: Array<string | false | null | undefined>) => names.filter(Boolean).join(" ");

const baseCss = `
.ami {
  --bg: var(--ami-bg, #fafafa);
  --surface: var(--ami-surface, #ffffff);
  --fill: var(--ami-fill, #f2f2f2);
  --ink: var(--ami-ink, #171717);
  --body: var(--ami-body, #4d4d4d);
  --muted: var(--ami-muted, #666666);
  --line: var(--ami-line, #ebebeb);
  --strong: var(--ami-line-strong, #c9c9c9);
  --accent: var(--ami-accent, #0761d1);
  --good: var(--ami-good, #297a3a);
  --warn: var(--ami-warn, #ab570a);
  --bad: var(--ami-bad, #c50000);
  --mono: var(--ami-mono, "Geist Mono Variable", "Geist Mono", ui-monospace, SFMono-Regular, Menlo, monospace);
  --float: 0 2px 2px rgb(0 0 0 / 0.04), 0 8px 16px -4px rgb(0 0 0 / 0.08);
  --ease: cubic-bezier(0.2, 0.8, 0.2, 1);
  box-sizing: border-box;
  color: var(--ink);
  font-family: var(--ami-font, inherit);
  font-size: 14px;
  line-height: 1.45;
  font-variant-numeric: tabular-nums;
  -webkit-font-smoothing: antialiased;
}
:is(.dark, [data-theme="dark"]) .ami {
  --bg: var(--ami-bg, #000000);
  --surface: var(--ami-surface, #0a0a0a);
  --fill: var(--ami-fill, #1f1f1f);
  --ink: var(--ami-ink, #ededed);
  --body: var(--ami-body, #c4c4c4);
  --muted: var(--ami-muted, #a1a1a1);
  --line: var(--ami-line, #2a2a2a);
  --strong: var(--ami-line-strong, #505050);
  --accent: var(--ami-accent, #52a8ff);
  --good: var(--ami-good, #62c073);
  --warn: var(--ami-warn, #ffb224);
  --bad: var(--ami-bad, #ff6166);
  --float: 0 2px 2px rgb(0 0 0 / 0.3), 0 8px 16px -4px rgb(0 0 0 / 0.5);
}
.ami *, .ami *::before, .ami *::after { box-sizing: border-box; }
.ami :where(h3, h4, p, ul, ol, dl, dd, pre) { margin: 0; padding: 0; }
.ami :where(ul, ol) { list-style: none; }
.ami :where(code, kbd, samp, pre) { font-family: var(--mono); font-size: 0.93em; }
.ami :where(pre) > :where(code) { font-size: inherit; }
.ami :where(button, input, textarea, select) { font: inherit; color: inherit; letter-spacing: inherit; }
.ami-mono { font-family: var(--mono); font-size: 0.93em; }
.ami :focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
.ami-sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
.ami-btn {
  display: inline-flex; align-items: center; justify-content: center; gap: 6px;
  min-height: 32px; padding: 0 12px; border: 1px solid var(--line); border-radius: 6px;
  background: var(--surface); font-weight: 500; white-space: nowrap; cursor: pointer;
  transition: background-color 120ms, border-color 120ms;
}
.ami-btn:hover { background: var(--fill); border-color: var(--strong); }
.ami-btn[data-kind="primary"] { background: var(--ink); border-color: var(--ink); color: var(--surface); }
.ami-btn[data-kind="primary"]:hover { background: color-mix(in srgb, var(--ink) 86%, var(--surface)); }
.ami-btn[data-kind="quiet"] { border-color: transparent; background: transparent; }
.ami-btn[data-kind="quiet"]:hover { background: var(--fill); }
.ami-btn:is(:disabled, [aria-disabled="true"]) { opacity: 0.55; cursor: default; }
@media (pointer: coarse) { .ami-btn { min-height: 40px; } }
@media (prefers-reduced-motion: reduce) {
  .ami, .ami *, .ami::before, .ami::after, .ami *::before, .ami *::after { animation: none !important; transition: none !important; }
}
`;

/** Every component renders this first; React 19 keeps a single copy in <head>. */
function Base() {
  return <style href="ami-base-3" precedence="ami-base">{baseCss}</style>;
}

type MarkState = "queued" | "running" | "waiting" | "done" | "failed" | "stopped";

// Shape carries the meaning; colour only backs it up. Solid marks want a look, rings don't.
const MARKS: Record<MarkState, { solid?: boolean; path?: string }> = {
  queued: {},
  running: { path: "M8 2a6 6 0 0 1 6 6" },
  waiting: { solid: true, path: "M8 4.8v3.9M8 11.2h.01" },
  done: { solid: true, path: "M5.2 8.3 7.2 10.3 10.9 6" },
  failed: { solid: true, path: "M5.8 5.8l4.4 4.4M10.2 5.8l-4.4 4.4" },
  stopped: { path: "M6 6h4v4H6z" },
};

const markCss = `
.ami-mark { display: inline-block; flex: none; width: 14px; height: 14px; color: var(--muted); }
.ami-mark svg { display: block; width: 100%; height: 100%; fill: none; stroke: currentColor; stroke-width: 1.7; stroke-linecap: round; stroke-linejoin: round; }
.ami-mark [data-solid] { fill: currentColor; }
.ami-mark [data-solid] + path { stroke: var(--surface); }
.ami-mark[data-state="queued"] circle { stroke-dasharray: 2.1 2.6; }
.ami-mark[data-state="running"] { color: var(--accent); }
.ami-mark[data-state="running"] circle { opacity: 0.25; }
.ami-mark[data-state="running"] path { transform-origin: 8px 8px; animation: ami-turn 900ms linear infinite; }
.ami-mark[data-state="stopped"] path { fill: currentColor; stroke-width: 0; }
.ami-mark[data-state="waiting"] { color: var(--warn); }
.ami-mark[data-state="failed"] { color: var(--bad); }
.ami-mark[data-state="done"] { color: var(--ink); }
@keyframes ami-turn { to { transform: rotate(360deg); } }
`;

function Mark({ state }: { state: MarkState }) {
  const { solid, path } = MARKS[state];
  return (
    <span className="ami-mark" data-state={state} aria-hidden="true">
      <style href="ami-mark-2" precedence="ami-base">{markCss}</style>
      <svg viewBox="0 0 16 16">
        <circle cx="8" cy="8" r="6" data-solid={solid ? "" : undefined} />
        {path && <path d={path} />}
      </svg>
    </span>
  );
}

// Everything rests in its final state and animates from the hidden one, so without motion nothing is missing.
// Stagger with style={{ "--i": index }}. Under [data-unseen] (see useSeen) entrances wait to be scrolled to.
// .ami-wipe animates clip-path: wrap anything that has a clip-path of its own.
const motionCss = `
.ami-in { animation: ami-in 420ms var(--ease) calc(var(--i, 0) * 45ms) backwards; }
.ami-pop-in { animation: ami-pop-in 200ms var(--ease) backwards; }
.ami-swap { animation: ami-swap 260ms var(--ease) backwards; }
.ami-draw { stroke-dasharray: 1; animation: ami-draw 900ms var(--ease) calc(var(--i, 0) * 70ms) backwards; }
.ami-wipe { animation: ami-wipe 900ms var(--ease) calc(var(--i, 0) * 70ms) backwards; }
.ami-grow-x { transform-origin: left; animation: ami-grow-x 600ms var(--ease) calc(var(--i, 0) * 35ms) backwards; }
.ami-grow-y { transform-origin: bottom; transform-box: fill-box; animation: ami-grow-y 600ms var(--ease) calc(var(--i, 0) * 35ms) backwards; }
.ami-shimmer { mask: linear-gradient(100deg, #000 40%, rgb(0 0 0 / 0.45) 50%, #000 60%) 100% 0 / 250% 100%; animation: ami-shimmer 2.2s linear infinite; }
.ami-sheen { position: relative; overflow: hidden; background: var(--fill); }
.ami-sheen::after { content: ""; position: absolute; inset: 0; background: linear-gradient(90deg, transparent, var(--surface), transparent); opacity: 0.7; transform: translateX(-100%); animation: ami-sheen 1.6s ease-in-out infinite; }
[data-unseen] :is(.ami-in, .ami-draw, .ami-wipe, .ami-grow-x, .ami-grow-y) { animation-play-state: paused; }
@keyframes ami-in { from { opacity: 0; transform: translateY(8px); } }
@keyframes ami-pop-in { from { opacity: 0; transform: translateY(-4px) scale(0.98); } }
@keyframes ami-swap { from { opacity: 0; filter: blur(4px); } }
@keyframes ami-draw { from { stroke-dashoffset: 1; } to { stroke-dashoffset: 0; } }
@keyframes ami-wipe { from { clip-path: inset(-20% 100% -20% 0); } to { clip-path: inset(-20% -2% -20% 0); } }
@keyframes ami-grow-x { from { transform: scaleX(0); } }
@keyframes ami-grow-y { from { transform: scaleY(0); } }
@keyframes ami-shimmer { to { mask-position: -60% 0; } }
@keyframes ami-sheen { to { transform: translateX(100%); } }
@media (prefers-reduced-motion: reduce) {
  .ami-draw { stroke-dasharray: none; }
  .ami-shimmer { mask: none; }
  .ami-sheen::after { content: none; }
}
`;

/** Entrance, swap, draw, grow, shimmer and skeleton classes. `.ami-draw` needs pathLength={1} on the path. */
function MotionStyle() {
  return <style href="ami-motion-1" precedence="ami-base">{motionCss}</style>;
}

/** Holds entrances back until the element is scrolled into view the first time. */
function useSeen(ref: React.RefObject<HTMLElement | null>) {
  React.useLayoutEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    el.setAttribute("data-unseen", "");
    const show = () => {
      el.removeAttribute("data-unseen");
      watch.disconnect();
      window.removeEventListener("beforeprint", show);
    };
    const watch = new IntersectionObserver((entries) => { if (entries.some((e) => e.isIntersecting)) show(); }, { rootMargin: "0px 0px -8% 0px" });
    watch.observe(el);
    window.addEventListener("beforeprint", show);
    return show;
  }, [ref]);
}

const panelCss = `
.ami-panel { width: 100%; border: 1px solid var(--line); border-radius: 12px; background: var(--surface); overflow: clip; }
.ami-head { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 12px; min-height: 52px; padding: 9px 10px 9px 16px; border-bottom: 1px solid var(--line); }
.ami-head h3 { min-width: 0; font-size: 14px; font-weight: 600; letter-spacing: -0.02em; overflow-wrap: anywhere; }
.ami-head > span { color: var(--muted); }
.ami-head__end { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin-left: auto; }
.ami-card { min-width: 0; border: 1px solid var(--line); border-radius: 8px; background: var(--surface); }
.ami-chip { display: inline-flex; align-items: center; gap: 5px; max-width: 100%; padding: 1px 7px; border: 1px solid var(--line); border-radius: 4px; background: var(--surface); font-size: 12px; }
.ami-seg { display: inline-flex; gap: 2px; padding: 2px; border-radius: 8px; background: var(--fill); }
.ami-seg button { min-height: 28px; padding: 0 10px; border: 1px solid transparent; border-radius: 6px; background: transparent; color: var(--muted); font-weight: 500; white-space: nowrap; cursor: pointer; }
.ami-seg button:hover { color: var(--ink); }
.ami-seg button:is([aria-pressed="true"], [aria-checked="true"], [aria-selected="true"]) { border-color: var(--line); background: var(--surface); color: var(--ink); }
.ami-input { width: 100%; min-height: 34px; padding: 5px 10px; border: 1px solid var(--line); border-radius: 6px; background: var(--surface); }
.ami-input::placeholder { color: var(--muted); opacity: 1; }
.ami-input:hover { border-color: var(--strong); }
.ami-input[aria-invalid="true"] { border-color: var(--bad); }
.ami-pop { border: 1px solid var(--line); border-radius: 12px; background: var(--surface); color: var(--ink); box-shadow: var(--float); }
.ami-fold { display: grid; grid-template-rows: 0fr; visibility: hidden; transition: grid-template-rows 260ms var(--ease), visibility 260ms; }
.ami-fold > * { min-height: 0; overflow: hidden; }
.ami-fold[data-open] { grid-template-rows: 1fr; visibility: visible; }
.ami-dots { background-image: radial-gradient(var(--strong) 0.8px, transparent 1.1px); background-size: 8px 8px; }
@media (pointer: coarse) { .ami-seg button { min-height: 40px; } .ami-input { min-height: 42px; font-size: 16px; } }
`;

/** Panel, header, card, chip, segmented control, input, popover surface, fold and dots for unused space. */
function PanelStyle() {
  return <style href="ami-panel-2" precedence="ami-base">{panelCss}</style>;
}

// Drawn for amami-ui on a 16px grid.
const ICONS = {
  check: "M3 8.5 6.5 12 13 4.5", x: "M4 4l8 8M12 4l-8 8", plus: "M8 3v10M3 8h10", minus: "M3 8h10",
  down: "M4 6l4 4 4-4", up: "M4 10l4-4 4 4", right: "M6 4l4 4-4 4", left: "M10 4 6 8l4 4",
  search: "M7 3a4 4 0 1 0 0 8 4 4 0 0 0 0-8M10 10l3.5 3.5", more: "M3 8h.01M8 8h.01M13 8h.01",
  undo: "M6 3 3 6l3 3M3 6h6.5a3.5 3.5 0 0 1 0 7H6", redo: "M10 3l3 3-3 3M13 6H6.5a3.5 3.5 0 0 0 0 7H10",
  copy: "M6 6h7v7H6zM10 6V3H3v7h3", edit: "M3 13v-2.5L10.5 3 13 5.5 5.5 13zM9 4.5 11.5 7", trash: "M3 4.5h10M6 4.5V3h4v1.5M4.5 4.5 5 13h6l.5-8.5",
  play: "M5 3.5v9l7-4.5z", pause: "M5.5 3.5v9M10.5 3.5v9", stop: "M4 4h8v8H4z", retry: "M12.5 6A5 5 0 1 0 13 9M13 3v3.5H9.5",
  file: "M4 2.5h5L12 5.5v8H4zM9 2.5v3h3", folder: "M2.5 4h4L8 5.5h5.5V13h-11z", link: "M6.5 9.5l3-3M7 5l1.5-1.5a2.8 2.8 0 0 1 4 4L11 9M9 11l-1.5 1.5a2.8 2.8 0 0 1-4-4L5 7",
  open: "M9 3h4v4M13 3 7.5 8.5M7 4H3v9h9V9", lock: "M4 7h8v6H4zM5.5 7V5a2.5 2.5 0 0 1 5 0v2", user: "M8 3a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5M3 13.5c.5-2.5 2.5-3.5 5-3.5s4.5 1 5 3.5",
  tool: "M9.5 6.5 3 13M13 5.5a3 3 0 1 1-2.5-2.5L9 4.5 11.5 7z", branch: "M4.5 5v6M4.5 5a1 1 0 1 0 0-2 1 1 0 0 0 0 2M4.5 13a1 1 0 1 0 0-2 1 1 0 0 0 0 2M11.5 6a1 1 0 1 0 0-2 1 1 0 0 0 0 2M11.5 6c0 3-7 1.5-7 5",
  send: "M8 13V3.5M4 7l4-4 4 4", mic: "M8 2.5a1.8 1.8 0 0 0-1.8 1.8v3.4a1.8 1.8 0 0 0 3.6 0V4.3A1.8 1.8 0 0 0 8 2.5M4 7.5a4 4 0 0 0 8 0M8 11.5v2", clip: "M12.5 7.5 8 12a3 3 0 0 1-4.2-4.2l5-5a2 2 0 0 1 2.8 2.8l-5 5",
  grip: "M6 4h.01M10 4h.01M6 8h.01M10 8h.01M6 12h.01M10 12h.01", sort: "M5 3v10M2.5 10.5 5 13l2.5-2.5M11 13V3M8.5 5.5 11 3l2.5 2.5", filter: "M2.5 4h11M4.5 8h7M6.5 12h3",
  warn: "M8 2.5 14 13H2zM8 6.5v3M8 11.3h.01", info: "M8 2.5a5.5 5.5 0 1 0 0 11 5.5 5.5 0 0 0 0-11M8 7.5v3.2M8 5.3h.01", clock: "M8 2.5a5.5 5.5 0 1 0 0 11 5.5 5.5 0 0 0 0-11M8 5v3.2l2 1.3", settings: "M2.5 5h6M11.5 5h2M2.5 11h2M7.5 11h6M10 3.5v3M6 9.5v3",
} as const;

function Icon({ name, size = 16 }: { name: keyof typeof ICONS; size?: number }) {
  return (
    <svg className="ami-icon" width={size} height={size} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth={name === "more" || name === "grip" ? 2 : 1.4} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ flex: "none" }}>
      <path d={ICONS[name]} />
    </svg>
  );
}

type HeardWords = ArrayLike<{ transcript: string }> & { isFinal?: boolean };
type Recognizer = {
  lang: string; continuous: boolean; interimResults: boolean; start: () => void; stop: () => void; abort: () => void;
  onresult: ((e: { results: ArrayLike<HeardWords> }) => void) | null; onerror: ((e: { error: string }) => void) | null; onend: (() => void) | null;
};

/** Puts a space between typed and spoken text where one is missing. */
const joinHeard = (typed: string, heard: string) => (typed && !/\s$/.test(typed) ? `${typed} ${heard}` : typed + heard);

/**
 * Speech to text where the browser has it; `ready` stays false everywhere else.
 * `onHeard` gets everything heard so far and how much of its end may still change.
 * `onDone` runs when listening ended by itself or by `stop`, not after `cancel` or an error.
 */
function useDictation({ continuous = false, onHeard, onDone }: { continuous?: boolean; onHeard: (heard: string, unsure: number) => void; onDone?: () => void }) {
  const [ready, setReady] = React.useState(false);
  const [on, setOn] = React.useState(false);
  const [error, setError] = React.useState("");
  const current = React.useRef<Recognizer | null>(null);
  const handlers = React.useRef({ onHeard, onDone });
  React.useEffect(() => { handlers.current = { onHeard, onDone }; });
  const find = () => {
    const w = window as unknown as Record<string, (new () => Recognizer) | undefined>;
    return w.SpeechRecognition ?? w.webkitSpeechRecognition;
  };
  const drop = () => {
    const r = current.current;
    current.current = null;
    if (r) { r.onresult = r.onerror = r.onend = null; r.abort(); }
  };
  React.useEffect(() => { setReady(!!find()); return drop; }, []);
  const start = () => {
    const Recognition = find();
    if (!Recognition || current.current) return;
    const r = new Recognition();
    let failed = false;
    r.lang = document.documentElement.lang || navigator.language;
    r.continuous = continuous;
    r.interimResults = true;
    r.onresult = (e) => {
      const parts = Array.from(e.results);
      const text = (list: HeardWords[]) => list.map((p) => p[0].transcript).join("");
      handlers.current.onHeard(text(parts), text(parts.filter((p) => !p.isFinal)).length);
    };
    r.onerror = (e) => {
      failed = true;
      if (e.error === "not-allowed" || e.error === "service-not-allowed") setError("The microphone is blocked. Allow it in your browser.");
      else if (e.error === "no-speech") setError("Nothing was heard. Try again or type.");
      else if (e.error !== "aborted") setError("Dictation stopped working. Try again or type.");
    };
    r.onend = () => { current.current = null; setOn(false); if (!failed) handlers.current.onDone?.(); };
    current.current = r;
    setError("");
    try { r.start(); setOn(true); } catch { drop(); setError("Dictation could not start. Try again or type."); }
  };
  return { ready, on, error, start, stop: () => current.current?.stop(), cancel: () => { drop(); setOn(false); } };
}
/* amami:end */

const SUGGESTIONS = ["Make this email shorter", "Write a kind way to say no", "Fix the grammar in a paragraph"];
type Message = { id: number; from: "you" | "it"; text: string; failed?: boolean };

/** The newest words of growing text fade in; everything before them is plain. */
function fresh(text: string) {
  let at = text.lastIndexOf(" ", Math.max(0, text.length - 90)) + 1;
  const out: React.ReactNode[] = [text.slice(0, at)];
  for (const word of text.slice(at).match(/^\s+|\S+\s*/g) ?? []) {
    out.push(<span key={at} className="ami-swap">{word}</span>);
    at += word.length;
  }
  return out;
}

/** Types a new reply in, a few characters at a time. */
function Reply({ text, onGrow, children }: { text: string; onGrow: () => void; children: React.ReactNode }) {
  const [at, setAt] = React.useState(0);
  const grow = React.useRef(onGrow);
  React.useEffect(() => { grow.current = onGrow; });
  React.useLayoutEffect(() => { if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) setAt(text.length); }, [text]);
  React.useLayoutEffect(() => { grow.current(); }, [at]);
  React.useEffect(() => {
    if (at >= text.length) return;
    const timer = setTimeout(() => setAt((n) => { const space = text.indexOf(" ", n + 1); return space < 0 ? text.length : Math.min(space, n + 12); }), 28);
    return () => clearTimeout(timer);
  }, [at, text]);
  return <><p dir="auto">{at < text.length ? fresh(text.slice(0, at)) : text}</p>{at >= text.length && children}</>;
}

export function WritingAssistant({
  name = "Quill", tagline = "Your writing companion.", greeting = "What should we write?", suggestions = SUGGESTIONS,
  placeholder = "Ask for a draft or paste some text", respond, speech = "auto", className,
}: WritingAssistantProps) {
  const field = React.useRef<HTMLTextAreaElement>(null);
  const scroller = React.useRef<HTMLDivElement>(null);
  const stick = React.useRef(true);
  const chat = React.useRef(0);
  const next = React.useRef(1);
  const before = React.useRef("");
  const [messages, setMessages] = React.useState<Message[]>([]);
  const [text, setText] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [copied, setCopied] = React.useState<{ id: number; ok: boolean } | null>(null);
  const [said, setSaid] = React.useState("");

  // What was heard becomes the message, unless there was something typed around it
  const voice = useDictation({
    onHeard: (heard) => setText(joinHeard(before.current, heard)),
    onDone: () => { if (!before.current && text.trim()) send(text); },
  });
  const root = React.useRef<HTMLElement>(null);
  useSeen(root);
  const follow = () => { const el = scroller.current; if (el && stick.current) el.scrollTop = el.scrollHeight; };

  React.useEffect(() => () => { chat.current = -1; }, []);
  React.useLayoutEffect(follow, [messages, busy]);
  React.useLayoutEffect(() => {
    const el = field.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 104)}px`;
  }, [text]);

  const answer = async (message: string) => {
    const run = ++chat.current;
    setBusy(true);
    setSaid(`${name} is writing`);
    let reply: Message;
    try {
      reply = { id: next.current++, from: "it", text: await respond(message) };
    } catch {
      reply = { id: next.current++, from: "it", text: "That didn't go through. Your message is still here.", failed: true };
    }
    // New chat was pressed, or the card is gone
    if (run !== chat.current) return;
    setBusy(false);
    setMessages((m) => [...m, reply]);
    setSaid(`${name}: ${reply.text}`);
  };
  const send = (message: string) => {
    const body = message.trim();
    if (!body || busy) return;
    voice.cancel();
    stick.current = true;
    setMessages((m) => [...m, { id: next.current++, from: "you", text: body }]);
    setText("");
    field.current?.focus();
    void answer(body);
  };
  const retry = () => {
    const last = messages.findLast((m) => m.from === "you");
    if (!last) return;
    setMessages((m) => m.filter((x) => !x.failed));
    field.current?.focus();
    void answer(last.text);
  };
  const reset = () => {
    chat.current++;
    voice.cancel();
    setMessages([]);
    setBusy(false);
    setText("");
    setSaid("New chat");
    field.current?.focus();
  };
  const copy = async (m: Message) => {
    let ok = true;
    try { await navigator.clipboard.writeText(m.text); } catch { ok = false; }
    setCopied({ id: m.id, ok });
    setSaid(ok ? "Copied" : "Copying is blocked here");
  };
  const dictate = () => {
    if (voice.on) return voice.stop();
    before.current = text;
    voice.start();
  };

  return (
    <section
      ref={root} className={cx("ami ami-writer ami-panel", className)} aria-label={name}
      onKeyDown={(e) => { if (e.key === "Escape" && voice.on) { e.preventDefault(); voice.cancel(); setText(before.current); field.current?.focus(); } }}
    >
      <Base />
      <PanelStyle />
      <MotionStyle />
      <style href="ami-writer-1" precedence="ami">{css}</style>
      <header className="ami-head">
        <h3>{name}</h3>
        <span>{tagline}</span>
        {messages.length > 0 && <div className="ami-head__end"><button type="button" className="ami-btn" onClick={reset}>New chat</button></div>}
      </header>
      <div
        ref={scroller} className="ami-writer__body" tabIndex={messages.length ? 0 : undefined} role={messages.length ? "region" : undefined} aria-label={messages.length ? "Conversation" : undefined}
        onScroll={(e) => { const el = e.currentTarget; stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 24; }}
      >
        {!messages.length && (
          <div className="ami-writer__start">
            <p className="ami-in">{greeting}</p>
            <ul>{suggestions.map((s, i) => <li key={s} className="ami-in" style={{ "--i": i + 1 } as React.CSSProperties}><button type="button" onClick={() => send(s)}><span>{s}</span><Icon name="right" size={14} /></button></li>)}</ul>
          </div>
        )}
        {messages.map((m) => (
          <div key={m.id} className="ami-writer__message ami-in" data-from={m.from}>
            <span className="ami-sr">{m.from === "you" ? "You" : name}: </span>
            {m.from === "you" ? <p dir="auto">{m.text}</p> : <Reply text={m.text} onGrow={follow}>{m.failed
              ? <button type="button" className="ami-btn ami-swap" onClick={retry}>Try again</button>
              : <button type="button" className="ami-btn ami-swap" data-kind="quiet" onClick={() => copy(m)}><Icon name="copy" size={14} />{copied?.id !== m.id ? "Copy" : copied.ok ? "Copied" : "Copying is blocked here"}</button>}</Reply>}
          </div>
        ))}
        {busy && <p className="ami-writer__busy ami-in"><Mark state="running" /><span className="ami-shimmer">Writing</span></p>}
      </div>
      <form onSubmit={(e) => { e.preventDefault(); send(text); }}>
        <textarea
          ref={field} rows={1} dir="auto" value={text} readOnly={voice.on} aria-label={`Message ${name}`} placeholder={voice.on ? "Listening" : placeholder}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key !== "Enter" || e.shiftKey || e.nativeEvent.isComposing || e.keyCode === 229) return;
            e.preventDefault();
            send(text);
          }}
        />
        {speech === "auto" && voice.ready && (
          <button type="button" className="ami-btn ami-writer__mic" data-kind="quiet" data-on={voice.on || undefined} aria-pressed={voice.on} aria-label={voice.on ? "Stop dictating" : "Dictate"} onClick={dictate}>
            {voice.on ? <span aria-hidden="true"><i /><i /><i /></span> : <Icon name="mic" />}
          </button>
        )}
        <button type="submit" className="ami-btn" data-kind="primary" disabled={!text.trim() || busy}>Send</button>
      </form>
      {voice.error && <p className="ami-writer__error">{voice.error}</p>}
      <span role="status" className="ami-sr">{voice.on ? "Listening. Escape discards it." : voice.error || said}</span>
    </section>
  );
}

const css = `
.ami-writer { display: flex; flex-direction: column; max-width: 440px; height: 440px; }
.ami-writer__body { display: flex; flex: 1; flex-direction: column; gap: 16px; min-height: 0; padding: 16px; overflow-y: auto; overscroll-behavior: contain; }
.ami-writer__body:focus-visible { outline-offset: -3px; }
.ami-writer__start { display: grid; gap: 16px; margin-top: auto; }
.ami-writer__start > p { font-size: 28px; font-weight: 600; line-height: 1.15; letter-spacing: -0.04em; text-wrap: balance; }
.ami-writer__start ul { border-top: 1px solid var(--line); }
.ami-writer__start li { border-bottom: 1px solid var(--line); }
.ami-writer__start li:last-child { border: 0; }
.ami-writer__start button { display: flex; align-items: center; justify-content: space-between; gap: 12px; width: 100%; min-height: 42px; padding: 8px 2px; border: 0; background: none; color: var(--body); text-align: left; cursor: pointer; }
.ami-writer__start button:hover { color: var(--ink); }
.ami-writer__start button:hover span { text-decoration: underline; text-underline-offset: 3px; }
.ami-writer__message p { white-space: pre-wrap; overflow-wrap: anywhere; line-height: 1.6; }
.ami-writer__message[data-from="you"] { align-self: flex-end; max-width: 85%; padding: 7px 12px; border-radius: 8px; background: var(--fill); }
.ami-writer__message[data-from="it"] { max-width: 68ch; font-size: 15px; }
.ami-writer__message .ami-btn { margin-top: 4px; font-size: 14px; }
.ami-writer__message .ami-btn[data-kind="quiet"] { margin-left: -8px; padding: 0 8px; color: var(--muted); font-weight: 400; }
.ami-writer__message .ami-btn[data-kind="quiet"]:hover { color: var(--ink); }
.ami-writer__busy { display: flex; align-items: center; gap: 8px; color: var(--muted); }
.ami-writer form { display: flex; align-items: flex-end; gap: 6px; padding: 8px; border-top: 1px solid var(--line); }
.ami-writer form:has(textarea:focus-visible) { box-shadow: inset 0 0 0 2px var(--accent); border-radius: 0 0 11px 11px; }
.ami-writer textarea:focus-visible { outline: none; }
.ami-writer textarea { flex: 1; min-width: 0; padding: 5px 8px; border: 0; background: none; resize: none; line-height: 22px; }
.ami-writer textarea::placeholder { color: var(--muted); opacity: 1; }
.ami-writer__mic { width: 32px; padding: 0; }
.ami-writer .ami-writer__mic[data-on] { position: relative; border-color: var(--ink); background: var(--ink); color: var(--surface); }
.ami-writer__mic[data-on]::after { content: ""; position: absolute; inset: -1px; border: 1px solid var(--ink); border-radius: 6px; animation: ami-writer-ring 1.6s ease-out infinite; }
.ami-writer__mic > span { display: flex; align-items: center; gap: 2px; height: 14px; }
.ami-writer__mic i { width: 2px; height: 100%; border-radius: 1px; background: currentColor; transform: scaleY(0.35); animation: ami-writer-bar 620ms ease-in-out infinite alternate; }
.ami-writer__mic i:nth-child(2) { animation-delay: -310ms; }
.ami-writer__mic i:nth-child(3) { animation-delay: -150ms; }
@keyframes ami-writer-bar { to { transform: scaleY(1); } }
@keyframes ami-writer-ring { from { opacity: 0.6; } to { opacity: 0; transform: scale(1.35); } }
.ami-writer__error { padding: 0 16px 12px; color: var(--bad); }
@media (pointer: coarse) { .ami-writer textarea { font-size: 16px; } .ami-writer__mic { width: 40px; } }
`;
