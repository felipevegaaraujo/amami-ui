"use client";

import * as React from "react";

/*
 * Response Stream: one answer through writing, stopped, failed and done, with the messages
 * sent while it writes. Self-contained; MIT, amami-ui.
 */

export type ResponseStatus = "streaming" | "stopped" | "failed" | "done";
export type ResponseSteer = { id: string; text: string; kind: "steer" | "queued" };
export type ResponseBend = {
  /** Character the answer had reached when it was steered */
  at: number;
  text?: string;
};

export type ResponseStreamProps = {
  /** The answer so far. ``` fences become code blocks. */
  text: string;
  status: ResponseStatus;
  /** What went wrong, in one sentence */
  error?: string;
  steer?: ResponseSteer[];
  bends?: ResponseBend[];
  agent?: { id: string; name: string };
  meta?: { tokens?: number; ms?: number };
  onStop?: () => void;
  /** Keep appending to the same text */
  onContinue?: () => void;
  onRetry?: () => void;
  onDismiss?: () => void;
  onRemoveSteer?: (id: string) => void;
  onCopy?: (text: string) => void;
  onRegenerate?: () => void;
  /** Esc stops a streaming answer, unless focus is in a text field */
  escToStop?: boolean;
  className?: string;
};

/* amami:shared core mark duration motion seen morph icon */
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

function formatDuration(ms: number) {
  const safe = Math.max(0, Number.isFinite(ms) ? ms : 0);
  if (safe < 9950) return `${(safe / 1000).toFixed(1)}s`;
  const s = Math.round(safe / 1000);
  if (s < 60) return `${s}s`;
  if (s < 3600) return `${Math.floor(s / 60)}m ${s % 60}s`;
  return `${Math.floor(s / 3600)}h ${Math.floor((s % 3600) / 60)}m`;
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

const MARK: Record<ResponseStatus, MarkState> = { streaming: "running", stopped: "stopped", failed: "failed", done: "done" };
const LETTER = /[\p{Script=Latin}\p{Script=Cyrillic}\p{Script=Greek}\p{N}'’_-]/u;
const plural = (n: number, word: string) => `${n.toLocaleString("en-US")} ${word}${n === 1 ? "" : "s"}`;

/** Drops the word that is still being written. Scripts without spaces are shown as they come. */
function wholeWords(text: string) {
  let end = text.length;
  while (end > 0 && (LETTER.test(text[end - 1]) || text[end - 1] === "`")) end--;
  return text.slice(0, end);
}

function countWords(text: string) {
  if (typeof Intl === "undefined" || !("Segmenter" in Intl)) return text.split(/\s+/).filter(Boolean).length;
  let n = 0;
  for (const part of new Intl.Segmenter(undefined, { granularity: "word" }).segment(text)) if (part.isWordLike) n++;
  return n;
}

type Piece = { type: "text"; text: string } | { type: "code"; lang: string; text: string } | { type: "bend"; text?: string };

/** Cuts the answer into prose, code and the places where it was steered. */
function cut(text: string, bends: ResponseBend[]) {
  const out: Piece[] = [];
  const left = bends.map((b) => ({ ...b, at: Math.max(0, b.at) || 0 })).sort((a, b) => a.at - b.at);
  const prose = (from: number, to: number) => {
    while (left.length && left[0].at < to) {
      const bend = left.shift()!;
      let at = Math.max(bend.at, from);
      while (at > from && at < to && LETTER.test(text[at]) && LETTER.test(text[at - 1])) at++;
      out.push({ type: "text", text: text.slice(from, at) }, { type: "bend", text: bend.text });
      from = at;
    }
    out.push({ type: "text", text: text.slice(from, to) });
  };
  let from = 0;
  for (const m of text.matchAll(/```([^\n`]*)\n([\s\S]*?)(?:```|$)/g)) {
    prose(from, m.index);
    out.push({ type: "code", lang: m[1].trim(), text: m[2].replace(/\n$/, "") });
    from = m.index + m[0].length;
  }
  prose(from, text.length);
  // Steered at the very end: it shows once more text follows
  return out.map((p) => (p.type === "text" ? { ...p, text: p.text.replace(/^\s*\n|\s+$/g, "").replace(/^ +/, "") } : p)).filter((p) => p.type !== "text" || p.text);
}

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

/** Text for screen readers: whole sentences, at most every two seconds. */
function useSpoken(text: string, live: boolean) {
  const [spoken, setSpoken] = React.useState("");
  const done = React.useRef(text.length);
  const now = React.useRef({ text, live });
  const timer = React.useRef<ReturnType<typeof setTimeout>>(undefined);
  React.useEffect(() => {
    if (!text.startsWith(now.current.text.slice(0, done.current))) done.current = 0;
    now.current = { text, live };
    if (timer.current || done.current >= text.length) return;
    timer.current = setTimeout(() => {
      timer.current = undefined;
      const { text: all, live: more } = now.current;
      const rest = all.slice(done.current);
      const ends = [...rest.matchAll(/[.!?](?=\s)|[。！？\n]/g)].at(-1);
      const size = more ? (ends ? ends.index + 1 : 0) : rest.length;
      if (!size) return;
      done.current += size;
      setSpoken(rest.slice(0, size).replace(/`+/g, "").trim());
    }, live ? 2000 : 0);
  }, [text, live]);
  React.useEffect(() => () => { clearTimeout(timer.current); timer.current = undefined; }, []);
  return spoken;
}

/** Inline code, and new words fading in while `live`. A code span that is still open counts as one. */
function prose(text: string, live: boolean) {
  const whole = live && text.split("`").length % 2 === 0 ? `${text}\`` : text;
  return whole.split(/`([^`\n]+)`/).map((t, i, all) => (i % 2
    ? <code key={i} className="ami-mono">{t}</code>
    : <React.Fragment key={i}>{live && i === all.length - 1 ? fresh(t.replace(/`$/, "")) : t}</React.Fragment>));
}

export function ResponseStream({
  text, status, error, steer = [], bends = [], agent = { id: "assistant", name: "Assistant" }, meta, onStop, onContinue, onRetry,
  onDismiss, onRemoveSteer, onCopy, onRegenerate, escToStop = true, className,
}: ResponseStreamProps) {
  const footer = React.useRef<HTMLElement>(null);
  const held = React.useRef(false);
  const stop = React.useRef(onStop);
  const [copied, setCopied] = React.useState<"yes" | "no" | null>(null);
  const [more, setMore] = React.useState(false);
  const live = status === "streaming";
  const spoken = useSpoken(text, live);
  const root = React.useRef<HTMLElement>(null);
  const [leaving, setLeaving] = React.useState(false);
  const gone = React.useRef<ReturnType<typeof setTimeout>>(undefined);
  useSeen(root);
  useMorph(root);
  React.useEffect(() => () => clearTimeout(gone.current), []);
  // The answer fades out before it is dropped
  const dismiss = () => {
    if (leaving) return;
    if (!window.matchMedia || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return onDismiss?.();
    setLeaving(true);
    gone.current = setTimeout(() => { setLeaving(false); onDismiss?.(); }, 220);
  };

  React.useEffect(() => { stop.current = onStop; });
  React.useEffect(() => setCopied(null), [text, status]);
  React.useEffect(() => {
    if (!live || !escToStop) return;
    const onKey = (e: KeyboardEvent) => {
      const at = e.target instanceof Element ? e.target : null;
      if (e.key !== "Escape" || e.defaultPrevented || e.isComposing || at?.closest("input, textarea, select, [contenteditable], [role=dialog], [role=menu]")) return;
      stop.current?.();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [live, escToStop]);
  // The button that was pressed goes away with its state; its successor takes the focus
  React.useLayoutEffect(() => {
    if (held.current && document.activeElement === document.body) footer.current?.querySelector("button")?.focus();
  }, [status]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied("yes");
      onCopy?.(text);
    } catch {
      setCopied("no");
    }
  };

  const pieces = cut(live ? wholeWords(text) : text, bends);
  const words = status === "stopped" ? countWords(text) : 0;
  const facts = [meta?.ms !== undefined && formatDuration(meta.ms), meta?.tokens !== undefined && plural(meta.tokens, "token")].filter(Boolean).join(", ");
  const state = { streaming: "Writing", stopped: `Stopped at ${plural(words, "word")}`, failed: "Failed", done: "Done" }[status];
  const reason = status === "failed" ? error ?? "The answer broke off. What it wrote is kept." : "";
  const shown = more ? steer : steer.slice(0, 3);
  const next = steer.find((s) => s.kind === "queued")?.id;
  const caret = live && <i className="ami-stream__caret" aria-hidden="true" />;

  return (
    <article ref={root} className={cx("ami ami-stream", className)} data-leaving={leaving || undefined} aria-label={`Answer from ${agent.name}`}>
      <Base />
      <MotionStyle />
      <style href="ami-stream-1" precedence="ami">{css}</style>
      {steer.length > 0 && (
        <ul className="ami-stream__steer" aria-label="Sent while it writes">
          {shown.map((s, i) => (
            <li key={s.id} className="ami-in" style={{ "--i": i } as React.CSSProperties}>
              <b key={s.id === next ? "next" : ""} className="ami-swap">{s.kind === "steer" ? "Steer" : s.id === next ? "Next" : "Later"}</b>
              <span title={s.text}>{s.text}</span>
              {onRemoveSteer && <button type="button" aria-label={`Remove "${s.text}"`} onClick={() => onRemoveSteer(s.id)}><Icon name="x" size={12} /></button>}
            </li>
          ))}
          {steer.length > 3 && <li data-more=""><button type="button" aria-expanded={more} onClick={() => setMore(!more)}>{more ? "Show fewer" : `${steer.length - 3} more`}</button></li>}
        </ul>
      )}
      <h3>{agent.name}</h3>
      <div className="ami-stream__text" dir="auto" aria-busy={live}>
        {pieces.map((p, i) => {
          const end = i === pieces.length - 1 && caret;
          if (p.type === "bend") return <div key={i} role="separator" aria-label={p.text ? `Steered: ${p.text}` : "Steered"} className="ami-stream__bend"><span className="ami-swap">{p.text ?? "Steered here"}</span></div>;
          if (p.type === "code") return <pre key={i} className="ami-mono" tabIndex={0} role="region" aria-label={p.lang ? `${p.lang} code` : "Code"}><code>{p.text}{end}</code></pre>;
          return <p key={i}>{prose(p.text, live && i === pieces.length - 1)}{end}</p>;
        })}
        {!pieces.length && <p className="ami-stream__wait">{live ? <span className="ami-shimmer">Thinking</span> : "No answer yet."}</p>}
      </div>
      {reason && <p className="ami-stream__error ami-in">{reason}</p>}
      <footer ref={footer} onFocus={() => { held.current = true; }} onBlur={() => { held.current = false; }}>
        <span key={status} className="ami-stream__state ami-swap"><Mark state={MARK[status]} />{state}</span>
        {status === "done" && <span key={copied ?? "facts"} className="ami-stream__facts ami-swap">{copied === "yes" ? "Copied" : copied === "no" ? "Copying is blocked here" : facts}</span>}
        <div>
          {live && onStop && <button key="stop" type="button" className="ami-btn" aria-keyshortcuts={escToStop ? "Escape" : undefined} onClick={onStop}>Stop</button>}
          {status === "stopped" && onContinue && <button key="go" type="button" className="ami-btn" data-kind="primary" onClick={onContinue}>Continue</button>}
          {status === "failed" && onRetry && <button key="retry" type="button" className="ami-btn" data-kind="primary" onClick={onRetry}>Retry</button>}
          {(status === "stopped" || status === "failed") && onDismiss && <button key="drop" type="button" className="ami-btn" onClick={dismiss}>Dismiss</button>}
          {status === "done" && <button key="copy" type="button" className="ami-btn" onClick={copy}>Copy</button>}
          {status === "done" && onRegenerate && <button key="again" type="button" className="ami-btn" onClick={onRegenerate}>Regenerate</button>}
        </div>
      </footer>
      <span role="status" className="ami-sr">{state}{reason && `. ${reason}`}{copied && (copied === "yes" ? ". Copied" : ". Copying is blocked here")}</span>
      <span aria-live="polite" className="ami-sr">{spoken}</span>
    </article>
  );
}

const css = `
.ami-stream { container-type: inline-size; position: relative; width: 100%; max-width: 680px; }
.ami-stream[data-leaving] { opacity: 0; transition: opacity 200ms ease-out; }
.ami-stream h3 { margin-bottom: 6px; font-size: 14px; font-weight: 600; letter-spacing: -0.02em; overflow-wrap: anywhere; }
.ami-stream__steer { display: grid; justify-items: end; gap: 6px; margin-bottom: 18px; }
.ami-stream__steer li { display: flex; align-items: center; gap: 8px; max-width: min(100%, 440px); min-height: 32px; padding: 3px 5px 3px 11px; border: 1px solid var(--line); border-radius: 8px; background: var(--surface); }
.ami-stream__steer b { color: var(--muted); font-size: 12px; font-weight: 500; }
.ami-stream__steer li > span { min-width: 0; overflow: hidden; padding-right: 6px; text-overflow: ellipsis; white-space: nowrap; }
.ami-stream__steer button { display: grid; place-items: center; min-width: 24px; min-height: 24px; padding: 0; border: 0; border-radius: 4px; background: none; color: var(--muted); cursor: pointer; }
.ami-stream__steer button:hover { background: var(--fill); color: var(--ink); }
.ami-stream__steer li[data-more] { padding: 0; border: 0; background: none; }
.ami-stream__steer li[data-more] button { padding: 0 8px; font-size: 12px; }
.ami-stream__text { display: grid; grid-template-columns: minmax(0, 1fr); gap: 14px; font-size: 15px; line-height: 1.6; }
.ami-stream__text p { max-width: 68ch; white-space: pre-wrap; overflow-wrap: anywhere; }
.ami-stream__text p code { padding: 1px 4px; border-radius: 4px; background: var(--fill); }
.ami-stream__text pre { padding: 12px 14px; border: 1px solid var(--line); border-radius: 8px; background: var(--bg); overflow-x: auto; font-size: 13px; }
.ami-stream__text pre code { font: inherit; }
.ami-stream__wait { color: var(--muted); }
.ami-stream__wait > span { display: inline-block; }
.ami-stream__text .ami-swap { animation-duration: 180ms; }
.ami-stream__caret { display: inline-block; width: 2px; height: 16px; margin-left: 2px; vertical-align: -3px; background: var(--accent); animation: ami-stream-breathe 800ms ease-in-out infinite alternate; }
@keyframes ami-stream-breathe { to { opacity: 0.35; } }
@keyframes ami-stream-open { from { transform: scaleX(0); } }
.ami-stream__bend { display: flex; align-items: center; gap: 10px; color: var(--muted); font-size: 12px; }
.ami-stream__bend span { min-width: 0; overflow-wrap: anywhere; }
.ami-stream__bend::before, .ami-stream__bend::after { content: ""; flex: 1 0 16px; border-top: 1px solid var(--line); transform-origin: left; animation: ami-stream-open 500ms var(--ease) backwards; }
.ami-stream__bend::before { flex: 0 0 16px; }
.ami-stream__error { margin-top: 12px; color: var(--bad); }
.ami-stream footer { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 12px; min-height: 48px; margin-top: 14px; padding-top: 10px; border-top: 1px solid var(--line); }
.ami-stream__state { display: inline-flex; align-items: center; gap: 7px; font-weight: 500; }
.ami-stream__facts { color: var(--muted); }
.ami-stream footer > div { display: flex; flex-wrap: wrap; gap: 8px; margin-left: auto; }
`;
