"use client";

import * as React from "react";

/*
 * Prompt History: every prompt of a chat on a rail. Editing one branches a new version off
 * right there; the version you left stays. Self-contained; MIT, amami-ui.
 */

export type PromptTurnStatus = "writing" | "done" | "failed" | "stopped";
export type PromptTurn = {
  id: string;
  prompt: string;
  /** The turn it follows. If that one already has a later turn, this is an edit: a new version. */
  parent?: string;
  status?: PromptTurnStatus;
  /** Files the answer wrote; a name ending in "/" is a folder */
  files?: string[];
  cost?: number;
};

export type PromptHistoryProps = {
  /** In the order they were asked. Keep old versions when one is edited. */
  turns: PromptTurn[];
  /** Id of the turn you're on; the last one by default */
  head?: string;
  /** Add a turn with the same parent and the new text. Without it prompts can't be edited. */
  onEdit?: (turn: PromptTurn, prompt: string) => void;
  /** A prompt of a version you left was opened */
  onOpen?: (turn: PromptTurn) => void;
  /** Shows the edit box on a turn with this text, without taking the focus */
  draft?: { id: string; text: string } | null;
  /** What the chat is about */
  chat?: string;
  fileIcon?: (name: string) => React.ReactNode;
  formatCost?: (amount: number) => string;
  title?: string;
  className?: string;
};

/* amami:shared core mark motion seen roll tween morph panel icon */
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

const rollCss = `
.ami-roll { white-space: nowrap; font-variant-numeric: tabular-nums; }
.ami-roll [data-char]::before { content: attr(data-char); white-space: pre; }
.ami-roll i { position: relative; display: inline-block; line-height: round(1lh, 1px); font-style: normal; clip-path: inset(0 -0.1em); }
.ami-roll i::after { content: "0"; visibility: hidden; }
.ami-roll i::before {
  content: "0\\A 1\\A 2\\A 3\\A 4\\A 5\\A 6\\A 7\\A 8\\A 9"; position: absolute; top: 0; left: 0; white-space: pre;
  transform: translateY(calc(var(--d) * -10%)); transition: transform 700ms var(--ease);
}
[data-unseen] .ami-roll i { --d: 0 !important; }
`;

/** A formatted number whose digits roll to their new value. The plain text is in the page once, for reading and copying. */
function Roll({ text }: { text: string }) {
  const chars = Array.from(text);
  return (
    <span className="ami-roll">
      <style href="ami-roll-4" precedence="ami-base">{rollCss}</style>
      <span className="ami-sr">{text}</span>
      <span aria-hidden="true">
        {chars.map((c, i) => {
          const key = chars.length - i;
          return /[0-9]/.test(c) ? <i key={key} style={{ "--d": c } as React.CSSProperties} /> : <span key={key} data-char={c} />;
        })}
      </span>
    </span>
  );
}

/** Eases a list of numbers to its new values, for chart points and bar sizes. Extra points start at the last one. */
function useTween(to: number[], ms = 500) {
  const key = to.join();
  const [now, setNow] = React.useState(to);
  const at = React.useRef(to);
  React.useEffect(() => {
    const from = at.current;
    const quiet = !window.matchMedia || window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const show = (next: number[]) => { at.current = next; setNow(next); };
    if (quiet || !from.length || from.join() === key) return show(to);
    let frame = 0;
    const start = performance.now();
    const step = (time: number) => {
      const t = Math.min(1, Math.max(0, (time - start) / ms));
      const eased = 1 - (1 - t) ** 3;
      show(to.map((v, i) => { const a = from[i] ?? from[from.length - 1]; return t === 1 || !Number.isFinite(a) ? v : a + (v - a) * eased; }));
      if (t < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `key` stands for `to`
  }, [key, ms]);
  // Never hand out a list of the wrong length
  return now.length === to.length ? now : to;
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
/* amami:end */

const ROW = 44;
const FORM = 146;
const WORDS: Record<PromptTurnStatus, string> = { writing: "Writing", done: "Done", failed: "Failed", stopped: "Stopped" };
const STATE: Record<PromptTurnStatus, MarkState> = { writing: "running", done: "done", failed: "failed", stopped: "stopped" };
const dollars = (n: number) => `$${n.toFixed(2)}`;

type Row = { turn: PromptTurn; lane: number; version: number; from?: number };

/** The first turn after another keeps its lane; every later one is a version with its own. */
function layout(turns: PromptTurn[]) {
  const rows: Row[] = [];
  const index = new Map<string, number>();
  const kids = new Map<number, number>();
  let lanes = 1;
  for (const turn of turns) {
    if (index.has(turn.id)) continue;
    // A parent that is missing or comes later counts as none, so there are no cycles
    const from = turn.parent === undefined ? undefined : index.get(turn.parent);
    const nth = (kids.get(from ?? -1) ?? 0) + 1;
    kids.set(from ?? -1, nth);
    index.set(turn.id, rows.length);
    rows.push({ turn, from, version: nth, lane: nth > 1 ? lanes++ : from === undefined ? 0 : rows[from].lane });
  }
  return { rows, lanes, index };
}

export function PromptHistory({
  turns, head, onEdit, onOpen, draft, chat, fileIcon, formatCost = dollars, title = "Prompt history", className,
}: PromptHistoryProps) {
  const id = React.useId();
  const nodes = React.useRef(new Map<string, HTMLButtonElement>());
  const root = React.useRef<HTMLElement>(null);
  const box = React.useRef<HTMLDivElement>(null);
  useSeen(root);
  useMorph(box);
  const waiting = React.useRef(0);
  const [stop, setStop] = React.useState<string | null>(null);
  const [edit, setEdit] = React.useState<{ id: string; text: string } | null>(null);

  const { rows, lanes, index } = layout(turns);
  const at = index.get(head ?? "") ?? rows.length - 1;
  const path = new Set<number>();
  for (let i: number | undefined = at; i !== undefined && i >= 0; i = rows[i].from) path.add(i);
  // Only the rows that were there at first arrive one after another
  const [atFirst] = React.useState(rows.length);
  const turnOf = (i: number) => ({ "--i": i < atFirst ? Math.min(i, 8) : 0 }) as React.CSSProperties;
  const editing = edit ?? draft ?? null;
  const open = editing && index.has(editing.id) ? index.get(editing.id)! : -1;
  const current = rows[at]?.turn.id;
  const tab = stop !== null && index.has(stop) ? stop : current;
  const spent = rows.reduce((n, r) => n + (r.turn.cost || 0), 0);
  const left = rows.length - path.size;

  // After sending, the new version takes the focus
  React.useEffect(() => {
    const last = rows.at(-1);
    if (!waiting.current || rows.length <= waiting.current || !last) return;
    waiting.current = 0;
    nodes.current.get(last.turn.id)?.focus();
  }, [rows.length]); // eslint-disable-line react-hooks/exhaustive-deps
  // Keep the turn you're on in view, without moving the page
  React.useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const top = at * ROW + (open >= 0 && open < at ? FORM : 0);
    if (top < el.scrollTop || top + ROW > el.scrollTop + el.clientHeight) el.scrollTop = top - el.clientHeight / 2;
  }, [at, rows.length]); // eslint-disable-line react-hooks/exhaustive-deps

  const gap = Math.min(16, 72 / Math.max(1, lanes - 1));
  const rail = (lanes - 1) * gap + 24;
  const x = (lane: number) => 16 + lane * gap;
  // Room for the edit box opens and closes under its row; the lines follow the same numbers
  const rooms = useTween(rows.map((_, i) => (i === open ? FORM : 0)), 260);
  const above = (row: number) => rooms.slice(0, row).reduce((n, r) => n + r, 0);
  const y = (row: number) => row * ROW + ROW / 2 + above(row);
  const height = rows.length * ROW + above(rows.length);
  const line = (r: Row, i: number) => {
    if (r.from === undefined) return "";
    const a = { x: x(rows[r.from].lane), y: y(r.from) };
    const b = { x: x(r.lane), y: y(i) };
    if (a.x === b.x) return `M${a.x} ${a.y}V${b.y}`;
    const bend = Math.min(18, b.y - a.y);
    return `M${a.x} ${a.y}C${a.x} ${a.y + bend * 0.7} ${b.x} ${a.y + bend * 0.3} ${b.x} ${a.y + bend}V${b.y}`;
  };

  const back = (to: string) => { setEdit(null); nodes.current.get(to)?.focus(); };
  const press = (i: number) => {
    const { turn } = rows[i];
    if (path.has(i)) { if (onEdit) setEdit({ id: turn.id, text: turn.prompt }); } else onOpen?.(turn);
  };
  const send = (turn: PromptTurn, text: string) => {
    if (!text.trim() || text.trim() === turn.prompt.trim()) return;
    waiting.current = rows.length;
    nodes.current.get(turn.id)?.focus();
    setEdit(null);
    onEdit?.(turn, text.trim());
  };
  const onKeyDown = (e: React.KeyboardEvent, i: number) => {
    const to = { ArrowDown: i + 1, ArrowUp: i - 1, Home: 0, End: rows.length - 1 }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    if (rows[to]) nodes.current.get(rows[to].turn.id)?.focus();
  };

  return (
    <section ref={root} className={cx("ami ami-prompts ami-panel", className)} aria-label={title}>
      <Base />
      <PanelStyle />
      <MotionStyle />
      <style href="ami-prompts-1" precedence="ami">{css}</style>
      <header className="ami-head">
        <h3>{title}</h3>
        {chat && <span className="ami-prompts__chat" title={chat}>{chat}</span>}
        <span className="ami-prompts__sum" role="status">{rows.length} {rows.length === 1 ? "prompt" : "prompts"}{lanes > 1 && `, ${lanes} versions`}{spent > 0 && <>, <Roll text={formatCost(spent)} /></>}</span>
      </header>
      {rows.length ? (
        <div ref={box} className="ami-prompts__box">
          <svg width={rail} height={height} aria-hidden="true">
            {rows.map((r, i) => <path key={r.turn.id} className="ami-draw" pathLength={1} style={turnOf(i)} d={line(r, i)} data-on={path.has(i) || undefined} />)}
            {rows.map((r, i) => <circle key={r.turn.id} style={turnOf(i)} cx={x(r.lane)} cy={y(i)} r={i === at ? 5 : 3.5} data-on={path.has(i) || undefined} data-head={i === at || undefined} />)}
          </svg>
          <ol>
            {rows.map((r, i) => {
              const { turn } = r;
              const status = turn.status ?? "done";
              const mine = path.has(i);
              const files = turn.files ?? [];
              const can = mine ? !!onEdit : !!onOpen;
              return (
                <li key={turn.id} data-off={!mine || undefined}>
                  <button
                    ref={(n) => { if (n) nodes.current.set(turn.id, n); else nodes.current.delete(turn.id); }}
                    type="button" className="ami-in" style={{ ...turnOf(i), paddingLeft: rail + 6 }} tabIndex={tab === turn.id ? 0 : -1} aria-current={i === at || undefined}
                    aria-expanded={can && mine ? open === i : undefined} aria-disabled={!can || undefined}
                    onFocus={() => setStop(turn.id)} onKeyDown={(e) => onKeyDown(e, i)} onClick={() => press(i)}
                  >
                    <span className={cx("ami-prompts__text", status === "writing" && "ami-shimmer")} title={turn.prompt}>{turn.prompt.trim() || "Empty prompt"}</span>
                    {r.version > 1 && <span className="ami-chip"><span className="ami-sr">, version </span>v{r.version}</span>}
                    {status !== "done" && <span key={status} className="ami-prompts__state ami-swap" data-status={status}><Mark state={STATE[status]} /><span>{WORDS[status]}</span></span>}
                    {files.length > 0 && (
                      <span className="ami-prompts__files ami-swap" title={files.join("\n")}>
                        {fileIcon?.(files[0]) ?? <Icon name={files[0].endsWith("/") ? "folder" : "file"} size={14} />}
                        <span>{files[0].replace(/\/$/, "")}</span>{files.length > 1 && <span>+{files.length - 1}</span>}
                      </span>
                    )}
                    {!files.length && status === "writing" && <span className="ami-prompts__files" aria-hidden="true"><i className="ami-sheen" /></span>}
                    <span className="ami-prompts__cost">{turn.cost ? formatCost(turn.cost) : ""}</span>
                    {!mine && <span className="ami-sr">, a version you left{onOpen && ", opens it"}</span>}
                    {can && <span className="ami-prompts__do" aria-hidden="true"><Icon name={mine ? "edit" : "undo"} size={14} /></span>}
                  </button>
                  {(open === i || rooms[i] > 0) && <div className="ami-prompts__room" style={{ height: rooms[i] }}>{open === i && editing && (
                    <form
                      style={{ height: FORM, paddingLeft: rail + 6 }} onSubmit={(e) => { e.preventDefault(); send(turn, editing.text); }}
                      onKeyDown={(e) => { if (e.key === "Escape" && !e.nativeEvent.isComposing) { e.stopPropagation(); back(turn.id); } }}
                    >
                      <textarea
                        className="ami-input" dir="auto" aria-label="Edit prompt" aria-describedby={`${id}-hint`} value={editing.text} autoFocus={!!edit}
                        onFocus={(e) => e.target.setSelectionRange(e.target.value.length, e.target.value.length)}
                        onChange={(e) => setEdit({ id: turn.id, text: e.target.value })}
                        onKeyDown={(e) => {
                          if (e.key !== "Enter" || e.shiftKey || e.nativeEvent.isComposing || e.keyCode === 229) return;
                          e.preventDefault();
                          send(turn, editing.text);
                        }}
                      />
                      <div>
                        <span id={`${id}-hint`}>Starts a new version</span>
                        <button type="button" className="ami-btn" data-kind="quiet" onClick={() => back(turn.id)}>Cancel</button>
                        <button type="submit" className="ami-btn" data-kind="primary" disabled={!editing.text.trim() || editing.text.trim() === turn.prompt.trim()}>Send</button>
                      </div>
                    </form>
                  )}</div>}
                </li>
              );
            })}
          </ol>
        </div>
      ) : <p className="ami-prompts__empty">Your prompts will appear here. Edit one to try another way.</p>}
      {left > 0 && <span className="ami-sr">{left} {left === 1 ? "prompt is" : "prompts are"} on versions you left.</span>}
    </section>
  );
}

const css = `
.ami-prompts { container-type: inline-size; }
.ami-prompts__chat { min-width: 0; max-width: 40%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ami-prompts .ami-head .ami-prompts__sum { margin-left: auto; padding-right: 6px; }
.ami-prompts__box { position: relative; max-height: 632px; padding: 6px 0; overflow-y: auto; }
.ami-prompts__box > svg { position: absolute; top: 6px; left: 0; z-index: 1; pointer-events: none; }
.ami-prompts__room { overflow: hidden; background: var(--bg); }
.ami-prompts__box path { fill: none; stroke: var(--strong); stroke-width: 1.5; transition: stroke 300ms; }
.ami-prompts__box path[data-on] { stroke: var(--accent); }
.ami-prompts__box circle { fill: var(--surface); stroke: var(--strong); stroke-width: 1.5; transform-box: fill-box; transform-origin: center; transition: stroke 300ms, fill 300ms; animation: ami-prompts-dot 420ms var(--ease) calc(var(--i, 0) * 45ms + 200ms) backwards; }
[data-unseen] .ami-prompts__box circle { animation-play-state: paused; }
@keyframes ami-prompts-dot { from { transform: scale(0); } 60% { transform: scale(1.35); } }
.ami-prompts__box circle[data-on] { stroke: var(--accent); }
.ami-prompts__box circle[data-head] { fill: var(--accent); }
.ami-prompts li > button { display: flex; align-items: center; gap: 12px; width: 100%; height: ${ROW}px; padding: 0 16px 0 0; border: 0; background: none; text-align: left; cursor: pointer; transition: background-color 160ms, color 300ms; }
.ami-prompts li > button[aria-disabled] { cursor: default; }
.ami-prompts li > button:is(:hover, [aria-expanded="true"]) { background: var(--bg); }
.ami-prompts li > button:focus-visible { outline-offset: -3px; }
.ami-prompts li[data-off] { color: var(--muted); }
.ami-prompts__text { flex: 0 1 auto; min-width: 90px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ami-prompts [aria-current] .ami-prompts__text { font-weight: 600; }
.ami-prompts .ami-chip { flex: none; margin-left: -4px; color: var(--muted); }
.ami-prompts__state { display: inline-flex; align-items: center; gap: 6px; flex: none; color: var(--muted); font-size: 12px; }
.ami-prompts__state[data-status="failed"] { color: var(--bad); }
.ami-prompts__files { display: flex; align-items: center; gap: 5px; flex: 0 10 auto; min-width: 0; margin-left: auto; color: var(--muted); font-size: 12px; white-space: nowrap; }
.ami-prompts__files > span:first-of-type { overflow: hidden; text-overflow: ellipsis; }
.ami-prompts__cost { flex: none; min-width: 40px; color: var(--muted); text-align: right; }
.ami-prompts__files + .ami-prompts__cost { margin-left: 0; }
.ami-prompts__cost { margin-left: auto; }
.ami-prompts__do { display: grid; flex: none; color: var(--muted); transition: transform 200ms var(--ease), color 160ms; }
@media (hover: hover) { .ami-prompts li > button:not(:hover, :focus-visible) .ami-prompts__do { transform: translateX(4px); } }
.ami-prompts__files > i { width: 96px; height: 10px; border-radius: 3px; }
.ami-prompts li > button:is(:hover, :focus-visible) .ami-prompts__do { color: var(--ink); }
.ami-prompts__files + .ami-prompts__files { margin-left: 0; }
.ami-prompts form { display: grid; grid-template-rows: 1fr auto; gap: 8px; padding: 2px 16px 12px 0; background: var(--bg); }
.ami-prompts textarea { display: block; height: 100%; min-height: 0; resize: none; line-height: 1.5; }
.ami-prompts form > div { display: flex; align-items: center; justify-content: flex-end; gap: 6px; }
.ami-prompts form > div > span { margin-right: auto; color: var(--muted); font-size: 12px; }
.ami-prompts__empty { padding: 16px; color: var(--muted); }
@container (max-width: 620px) {
  .ami-prompts__files > span:first-of-type, .ami-prompts__cost, .ami-prompts__chat { display: none; }
  .ami-prompts__state > span:last-child { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
  .ami-prompts li > button { gap: 8px; padding-right: 12px; }
  .ami-prompts__files { flex: none; }
  .ami-prompts__files > i { width: 14px; }
  .ami-prompts form > div > span { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
  .ami-prompts .ami-head .ami-prompts__sum { margin-left: 0; }
  .ami-prompts__do { margin-left: auto; }
  .ami-prompts__files + .ami-prompts__cost + .ami-prompts__do { margin-left: 0; }
}
`;
