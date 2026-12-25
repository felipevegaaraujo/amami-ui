"use client";

import * as React from "react";

/*
 * AI Answer: a streamed answer with numbered sources. Every number in the text shows which
 * source it came from. Self-contained; MIT, amami-ui.
 */

export type AnswerSource = {
  title: string;
  /** Where it lives, e.g. "Notion" */
  name: string;
  href?: string;
  icon?: React.ReactNode;
  snippet?: string;
};

export type AIAnswerProps = {
  question?: string;
  sources?: AnswerSource[];
  /** Blank lines make paragraphs, "- " a list, **bold**, and [1] or [1,3] cite sources (1-based) */
  answer: string;
  /** More text is still coming */
  streaming?: boolean;
  /** Write the text in word by word; false shows it at once */
  animate?: boolean;
  /** Words per second */
  speed?: number;
  followUps?: string[];
  onFollowUp?: (question: string) => void;
  onRegenerate?: () => void;
  onStop?: () => void;
  /** Called once: "up", or "down" with the reason that was picked */
  onFeedback?: (value: "up" | "down", reason?: string) => void;
  feedbackReasons?: string[];
  /** Called with the copied text: the answer without markup, then the numbered sources */
  onCopy?: (text: string) => void;
  /** Puts the answer in its own panel */
  framed?: boolean;
  className?: string;
};

/* amami:shared core panel motion seen morph icon */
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

/** Grows and shrinks the element smoothly when its content changes height. */
function useMorph(ref: React.RefObject<HTMLElement | null>, ms = 300) {
  const last = React.useRef<{ height: number; width: number } | null>(null);
  const running = React.useRef<Animation | null>(null);
  React.useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const seen = running.current?.playState === "running" ? el.offsetHeight : last.current?.height;
    running.current?.cancel();
    const next = { height: el.offsetHeight, width: el.offsetWidth };
    const still = !window.matchMedia || window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!still && seen !== undefined && last.current?.width === next.width && Math.abs(seen - next.height) > 1 && el.animate) {
      running.current = el.animate(
        [{ height: `${seen}px`, overflow: "clip" }, { height: `${next.height}px`, overflow: "clip" }],
        { duration: ms, easing: "cubic-bezier(0.2, 0.8, 0.2, 1)" },
      );
    }
    last.current = next;
  });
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
/* amami:end */

const REASONS = ["Not accurate", "Wrong source", "Too long", "Out of date"];
const CITE = /(\[\d+(?:\s*,\s*\d+)*\])/;
const SHOWN = 3;
/** Stands for every source behind "Show all" */
const REST = -2;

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

/** Moves `at` forward by whole words. */
function skipWords(text: string, at: number, words: number) {
  const word = /\s*\S+/g;
  word.lastIndex = at;
  for (let i = 0; i < words; i++) {
    if (!word.exec(text)) return text.length;
    at = word.lastIndex;
  }
  return at;
}

/** How many characters of `text` to show. Text that isn't a continuation starts over. */
function useReveal(text: string, speed: number, animate: boolean, wait: number) {
  const [at, setAt] = React.useState(0);
  const [quiet, setQuiet] = React.useState(false);
  const [stopped, setStopped] = React.useState(false);
  const latest = React.useRef(text);
  React.useLayoutEffect(() => setQuiet(!!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches), []);
  const restart = () => { setAt(0); setStopped(false); };
  React.useLayoutEffect(() => {
    if (!text.startsWith(latest.current)) restart();
    latest.current = text;
  }, [text]);
  const moving = animate && !quiet && !stopped && at < text.length;
  const first = at === 0;
  React.useEffect(() => {
    if (!moving) return;
    if (first && wait) {
      const timer = setTimeout(() => setAt((n) => skipWords(latest.current, n, 1)), wait);
      return () => clearTimeout(timer);
    }
    let owed = 0;
    const timer = setInterval(() => {
      owed += Math.max(1, speed) * 0.05;
      const words = Math.floor(owed);
      owed -= words;
      if (words) setAt((n) => skipWords(latest.current, n, words));
    }, 50);
    return () => clearInterval(timer);
  }, [moving, speed, first, wait]);
  return { shown: animate && !quiet ? Math.min(at, text.length) : text.length, stopped, stop: () => setStopped(true), restart };
}

/** Hides markup that is only half there while the text is cut. */
function tidy(cut: string) {
  const text = cut.replace(/\[[\d,\s]*$/, "");
  const line = text.slice(text.lastIndexOf("\n") + 1);
  if (line.split("**").length % 2) return text;
  return /\*\*\s*$/.test(text) ? text.replace(/\*\*\s*$/, "") : `${text}**`;
}

/** Paragraphs and lists. */
function blocks(text: string) {
  const out: { list: boolean; lines: string[] }[] = [];
  let open = false;
  for (const raw of text.split("\n")) {
    const line = raw.trim();
    if (!line) { open = false; continue; }
    const list = /^[-*] /.test(line);
    const last = out.at(-1);
    if (open && last?.list === list) last.lines.push(list ? line.slice(2) : line);
    else out.push({ list, lines: [list ? line.slice(2) : line] });
    open = true;
  }
  return out;
}

const plain = (text: string) => blocks(text)
  .map((b) => b.lines.map((l) => (b.list ? `- ${l}` : l)).join("\n")).join("\n\n").replace(/\*\*(.+?)\*\*/g, "$1");

type Tip = { key: string; ids: number[]; x: number; y: number };

export function AIAnswer({
  question, sources = [], answer, streaming = false, animate = true, speed = 38, followUps = [], onFollowUp,
  onRegenerate, onStop, onFeedback, feedbackReasons = REASONS, onCopy, framed = false, className,
}: AIAnswerProps) {
  const id = React.useId();
  const root = React.useRef<HTMLElement>(null);
  const footer = React.useRef<HTMLElement>(null);
  const held = React.useRef(false);
  const leave = React.useRef<ReturnType<typeof setTimeout>>(undefined);
  const [all, setAll] = React.useState(false);
  const [tip, setTip] = React.useState<Tip | null>(null);
  const [lit, setLit] = React.useState<number | null>(null);
  const [vote, setVote] = React.useState<"up" | "down" | "asking" | null>(null);
  const [note, setNote] = React.useState("");
  const { shown, stopped, stop, restart } = useReveal(answer, speed, animate, sources.length ? 900 : 0);
  useSeen(root);
  useMorph(root);
  const writing = !stopped && (streaming || shown < answer.length);

  React.useEffect(() => () => clearTimeout(leave.current), []);
  // Stop goes away when the answer is done; keep the keyboard in the same row
  React.useLayoutEffect(() => {
    if (held.current && document.activeElement === document.body) footer.current?.querySelector("button")?.focus();
  }, [writing]);

  const show = (key: string, ids: number[], el: HTMLElement) => {
    clearTimeout(leave.current);
    const box = root.current!.getBoundingClientRect();
    const at = el.getBoundingClientRect();
    const width = Math.min(300, box.width);
    setTip({ key, ids, x: Math.max(0, Math.min(at.left - box.left - 12, box.width - width)), y: at.bottom - box.top + 6 });
  };
  const hide = () => { clearTimeout(leave.current); leave.current = setTimeout(() => setTip(null), 120); };

  const copy = async () => {
    const list = sources.map((s, i) => `[${i + 1}] ${s.name}: ${s.title}${s.href ? ` ${s.href}` : ""}`).join("\n");
    const text = plain(answer.slice(0, shown)) + (list && `\n\n${list}`);
    try {
      await navigator.clipboard.writeText(text);
      setNote("Copied with sources");
      onCopy?.(text);
    } catch {
      setNote("Copying is blocked here. Select the text instead.");
    }
  };
  const send = (value: "up" | "down", reason?: string) => {
    setVote(value);
    setNote("Thanks, noted");
    onFeedback?.(value, reason);
    footer.current?.querySelector("button")?.focus();
  };

  const bold = (text: string, live = false) => text.split(/(\*\*[^*]+\*\*)/).map((t, i, all) => {
    const show = (s: string) => (live && i >= all.length - 2 ? fresh(s) : s);
    return i % 2 ? <strong key={i}>{show(t.slice(2, -2))}</strong> : <React.Fragment key={i}>{show(t)}</React.Fragment>;
  });
  const inline = (line: string, key: string, live = false) => {
    const parts = line.split(CITE);
    return parts.map((part, i) => {
      if (i % 2) return null;
      const cite = parts[i + 1];
      const nums = cite?.match(/\d+/g)?.map((n) => Number(n) - 1) ?? [];
      const ids = [...new Set(nums)].filter((n) => sources[n]);
      if (!ids.length) return <React.Fragment key={i}>{bold(part, live && i >= parts.length - 1)}{cite}</React.Fragment>;
      // The number stays on the line of the word it follows
      const [, before, word] = /^([\s\S]*?)([^\s*]*)\s*$/.exec(part)!;
      const chip = `${key}-${i}`;
      return (
        <React.Fragment key={i}>
          {bold(before)}
          <span className="ami-answer__hold">
            {word}
            <button
              type="button" className="ami-answer__cite ami-pop-in" data-lit={ids.some((n) => n === lit || (lit === REST && n >= SHOWN)) || tip?.key === chip || undefined}
              aria-label={`${ids.length > 1 ? "Sources" : "Source"} ${ids.map((n) => n + 1).join(", ")}: ${ids.map((n) => sources[n].name).join("; ")}`}
              aria-describedby={tip?.key === chip ? `${id}-tip` : undefined}
              onPointerEnter={(e) => { if (e.pointerType !== "touch") show(chip, ids, e.currentTarget); }} onPointerLeave={hide}
              onFocus={(e) => show(chip, ids, e.currentTarget)} onBlur={hide} onClick={(e) => show(chip, ids, e.currentTarget)}
            >
              {ids.map((n) => n + 1).join(", ")}
            </button>
          </span>
        </React.Fragment>
      );
    });
  };

  const visible = all ? sources : sources.slice(0, SHOWN);
  const parsed = blocks(writing || stopped ? tidy(answer.slice(0, shown)) : answer);
  const caret = writing && <i className="ami-answer__caret" aria-hidden="true" />;

  return (
    <article
      ref={root} className={cx("ami ami-answer", className)} data-framed={framed || undefined} aria-label={question ?? "Answer"}
      onKeyDown={(e) => { if (e.key === "Escape" && tip) { e.stopPropagation(); setTip(null); } }}
    >
      <Base />
      <PanelStyle />
      <MotionStyle />
      <style href="ami-answer-1" precedence="ami">{css}</style>
      {question && <h3>{question}</h3>}
      {sources.length > 0 && (
        <ol className="ami-answer__sources" aria-label="Sources">
          {visible.map((s, i) => {
            const inner = (
              <>
                <span><b>{i + 1}</b>{s.icon}<span>{s.name}</span></span>
                <span title={s.title}>{s.title}</span>
              </>
            );
            const light = { "data-lit": tip?.ids.includes(i) || undefined, onPointerEnter: () => setLit(i), onPointerLeave: () => setLit(null) };
            return (
              <li key={i} className="ami-in" style={{ "--i": i * 2 } as React.CSSProperties}>
                {s.href
                  ? <a href={s.href} target="_blank" rel="noreferrer" {...light} onFocus={() => setLit(i)} onBlur={() => setLit(null)}>{inner}</a>
                  : <div {...light}>{inner}</div>}
              </li>
            );
          })}
        </ol>
      )}
      {sources.length > SHOWN && (
        <button type="button" className="ami-answer__all" aria-expanded={all} data-lit={(!all && tip?.ids.some((n) => n >= SHOWN)) || undefined}
          onPointerEnter={() => { if (!all) setLit(REST); }} onPointerLeave={() => setLit(null)} onClick={() => { setLit(null); setAll(!all); }}
        >
          {all ? "Show fewer sources" : `Show all ${sources.length} sources`}<Icon name={all ? "up" : "down"} size={14} />
        </button>
      )}
      <div className="ami-answer__text" dir="auto" aria-busy={writing}>
        {parsed.map((b, i) => {
          const live = writing && i === parsed.length - 1;
          const end = live && caret;
          return b.list
            ? <ul key={i}>{b.lines.map((l, j) => <li key={j}>{inline(l, `${i}-${j}`, live && j === b.lines.length - 1)}{j === b.lines.length - 1 && end}</li>)}</ul>
            : <p key={i}>{inline(b.lines.join(" "), `${i}`, live)}{end}</p>;
        })}
        {!parsed.length && (writing ? <p className="ami-answer__wait"><span className="ami-shimmer">{sources.length ? `Reading ${sources.length} ${sources.length === 1 ? "source" : "sources"}` : "Thinking"}</span></p> : <p className="ami-answer__wait">The answer will appear here.</p>)}
      </div>
      {(writing || parsed.length > 0) && (
        <footer ref={footer} onFocus={() => { held.current = true; }} onBlur={() => { held.current = false; }}>
          {writing ? (
            <button key="stop" type="button" className="ami-btn" onClick={() => { stop(); onStop?.(); }}><Icon name="stop" size={14} />Stop</button>
          ) : (
            <>
              <button key="copy" type="button" className="ami-btn" onClick={copy}><Icon name="copy" size={14} />Copy</button>
              {onRegenerate && (
                <button type="button" className="ami-btn" onClick={() => { setVote(null); setNote(""); restart(); onRegenerate(); }}>
                  <Icon name="retry" size={14} />Regenerate
                </button>
              )}
              <span key={note} className="ami-answer__note ami-swap" aria-hidden="true">{note || (stopped ? "Stopped early" : "")}</span>
              {onFeedback && vote !== "up" && vote !== "down" && (
                <span className="ami-answer__vote" role="group" aria-label="Was this helpful?">
                  <button type="button" className="ami-btn" data-kind="quiet" onClick={() => send("up")}>Helpful</button>
                  <button
                    type="button" className="ami-btn" data-kind="quiet" aria-expanded={feedbackReasons.length ? vote === "asking" : undefined}
                    onClick={() => (feedbackReasons.length ? setVote(vote === "asking" ? null : "asking") : send("down"))}
                  >
                    Not helpful
                  </button>
                </span>
              )}
            </>
          )}
          {vote === "asking" && !writing && (
            <div className="ami-answer__why ami-in" role="group" aria-label="What was wrong?">
              <span>What was wrong?</span>
              {feedbackReasons.map((r) => <button key={r} type="button" className="ami-btn" onClick={() => send("down", r)}>{r}</button>)}
              <button type="button" className="ami-btn" onClick={() => send("down")}>Something else</button>
            </div>
          )}
        </footer>
      )}
      <span role="status" className="ami-sr">{writing ? "Writing the answer" : note || (stopped ? "Stopped" : parsed.length ? "Answer ready" : "")}</span>
      {!writing && followUps.length > 0 && (
        <ul className="ami-answer__next" aria-label="Follow-up questions">
          {followUps.map((q, i) => <li key={q} className="ami-in" style={{ "--i": i + 1 } as React.CSSProperties}><button type="button" onClick={() => onFollowUp?.(q)}><span>{q}</span><Icon name="right" size={14} /></button></li>)}
        </ul>
      )}
      {tip && (
        <div id={`${id}-tip`} key={tip.key} role="tooltip" className="ami-pop ami-pop-in ami-answer__tip" style={{ left: tip.x, top: tip.y }} onPointerEnter={() => clearTimeout(leave.current)} onPointerLeave={hide}>
          {tip.ids.filter((n) => sources[n]).map((n) => (
            <div key={n}>
              <span>{n + 1}, {sources[n].name}</span>
              <b>{sources[n].title}</b>
              {sources[n].snippet && <p>{sources[n].snippet}</p>}
            </div>
          ))}
        </div>
      )}
    </article>
  );
}

const css = `
.ami-answer { container-type: inline-size; position: relative; width: 100%; max-width: 680px; }
.ami-answer[data-framed] { padding: 20px; border: 1px solid var(--line); border-radius: 12px; background: var(--surface); }
.ami-answer h3 { margin-bottom: 14px; font-size: 20px; font-weight: 600; line-height: 1.3; letter-spacing: -0.03em; overflow-wrap: anywhere; text-wrap: balance; }
.ami-answer__sources { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; }
.ami-answer__sources li > * { display: grid; align-content: start; gap: 4px; height: 100%; padding: 9px 12px 10px; border: 1px solid var(--line); border-radius: 8px; background: var(--surface); color: inherit; text-decoration: none; transition: border-color 160ms; }
.ami-answer__sources a:hover { border-color: var(--strong); }
.ami-answer__sources [data-lit] { border-color: var(--accent); }
.ami-answer__sources li > * > span:first-child { display: flex; align-items: center; gap: 7px; min-width: 0; color: var(--muted); font-size: 12px; }
.ami-answer__sources li > * > span:first-child > span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ami-answer__sources b { color: var(--ink); font-weight: 500; }
.ami-answer__sources li > * > span:last-child { display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; line-height: 1.4; }
.ami-answer__all { display: inline-flex; align-items: center; gap: 5px; margin-top: 6px; padding: 4px 0; border: 0; border-radius: 4px; background: none; color: var(--muted); font-size: 12px; cursor: pointer; }
.ami-answer__all:hover { color: var(--ink); }
.ami-answer__all[data-lit] { color: var(--accent); }
.ami-answer__text { display: grid; gap: 14px; max-width: 68ch; margin-top: 18px; font-size: 15px; line-height: 1.6; overflow-wrap: anywhere; }
.ami-answer__text:first-of-type:nth-child(3) { margin-top: 0; }
.ami-answer__text strong { font-weight: 600; }
.ami-answer__text ul { display: grid; gap: 6px; }
.ami-answer__text li { position: relative; padding-left: 18px; }
.ami-answer__text li::before { content: ""; position: absolute; left: 3px; top: 10px; width: 4px; height: 4px; border-radius: 50%; background: var(--strong); }
.ami-answer__wait { color: var(--muted); }
.ami-answer__wait > span { display: inline-block; }
.ami-answer__hold { white-space: nowrap; }
.ami-answer__cite { position: relative; min-width: 17px; margin: 0 1px 0 4px; padding: 0 4px; border: 1px solid var(--line); border-radius: 4px; background: var(--surface); color: var(--muted); font-size: 12px; line-height: 16px; vertical-align: 1px; cursor: pointer; transition: border-color 160ms, color 160ms; }
.ami-answer__cite::after { content: ""; position: absolute; inset: -5px -3px; }
.ami-answer__cite:is(:hover, [data-lit]) { border-color: var(--accent); color: var(--accent); }
.ami-answer__caret { display: inline-block; width: 7px; height: 7px; margin-left: 5px; border-radius: 50%; vertical-align: 1px; background: var(--accent); animation: ami-answer-pulse 900ms ease-in-out infinite alternate; }
@keyframes ami-answer-pulse { to { transform: scale(0.6); opacity: 0.4; } }
.ami-answer footer { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin-top: 18px; }
.ami-answer__note { color: var(--muted); font-size: 12px; }
.ami-answer__vote { display: flex; margin-left: auto; }
.ami-answer__vote .ami-btn { color: var(--muted); }
.ami-answer__vote .ami-btn:is(:hover, [aria-expanded="true"]) { color: var(--ink); }
.ami-answer__why { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; width: 100%; padding-top: 10px; border-top: 1px solid var(--line); }
.ami-answer__why > span { width: 100%; font-weight: 500; }
.ami-answer__next { margin-top: 18px; border-top: 1px solid var(--line); }
.ami-answer__next li { border-bottom: 1px solid var(--line); }
.ami-answer[data-framed] .ami-answer__next li:last-child { margin-bottom: -10px; border: 0; }
.ami-answer__next button { display: flex; align-items: center; justify-content: space-between; gap: 12px; width: 100%; min-height: 42px; padding: 9px 2px; border: 0; background: none; text-align: left; cursor: pointer; }
.ami-answer__next .ami-icon { color: var(--muted); }
.ami-answer__next button:hover span { text-decoration: underline; text-underline-offset: 3px; }
.ami-answer__tip { position: absolute; z-index: 5; width: min(300px, 100%); padding: 4px 14px; }
.ami-answer__tip > div { padding: 9px 0; }
.ami-answer__tip > div + div { border-top: 1px solid var(--line); }
.ami-answer__tip span { color: var(--muted); font-size: 12px; }
.ami-answer__tip b { display: block; font-weight: 600; }
.ami-answer__tip p { margin-top: 4px; color: var(--body); }
@container (max-width: 520px) {
  .ami-answer__sources { grid-template-columns: minmax(0, 1fr); gap: 6px; }
  .ami-answer__sources li > * { grid-template-columns: 92px minmax(0, 1fr); align-items: baseline; gap: 10px; padding-block: 8px; }
  .ami-answer__sources li > * > span:last-child { display: block; white-space: nowrap; text-overflow: ellipsis; }
}
`;
