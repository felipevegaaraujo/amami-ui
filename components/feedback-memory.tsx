"use client";

import * as React from "react";

/*
 * Feedback Memory: what people told an agent, and the rules it made of it. A line ties every
 * correction to its rule; new rules wait for a yes. Self-contained; MIT, amami-ui.
 */

export type MemoryFeedback = {
  id: string;
  text: string;
  author?: string;
  source?: { label: string; icon?: React.ReactNode };
  /** Shown as given, e.g. "Mon" or "2h" */
  at?: string;
  /** Id of the rule it became; leave it out while the agent is still learning from it */
  rule?: string;
};
export type MemoryRule = {
  id: string;
  text: string;
  topic?: string;
  color?: string;
  /** How often the agent applied it since */
  used?: number;
  /** "new" asks Keep or Forget */
  state?: "new" | "kept";
};

export type FeedbackMemoryProps = {
  /** Oldest first */
  feedback: MemoryFeedback[];
  rules: MemoryRule[];
  /** Without it the component keeps the rule itself */
  onKeep?: (rule: string) => void;
  /** Without it the component lets the rule go itself, with Undo */
  onForget?: (rule: string) => void;
  /** Adds Undo after onForget; without it Forget asks once more */
  onRestore?: (rule: string) => void;
  agent?: { id: string; name: string };
  /** How many of the newest corrections show */
  limit?: number;
  title?: string;
  className?: string;
};

/* amami:shared core mark width count series pick panel icon firm keep motion seen */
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

/** The element's width in px; 0 until it is measured. */
function useWidth(ref: React.RefObject<HTMLElement | null>) {
  const [width, setWidth] = React.useState(0);
  React.useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    setWidth(el.clientWidth);
    if (typeof ResizeObserver === "undefined") return;
    const watch = new ResizeObserver(() => setWidth(el.clientWidth));
    watch.observe(el);
    return () => watch.disconnect();
  }, [ref]);
  return width;
}

/** 950, 12.4k, 1.2M */
function formatCount(n: number) {
  const safe = Number.isFinite(n) ? n : 0;
  const size = Math.abs(safe);
  if (size < 1000) return `${Math.round(safe)}`;
  const [by, unit] = size < 999_500 ? [1000, "k"] : size < 999_500_000 ? [1e6, "M"] : [1e9, "B"];
  const value = safe / by;
  return `${Math.abs(value) < 99.95 ? +value.toFixed(1) : Math.round(value)}${unit}`;
}

// Six colours for telling things apart (agents, models, series). Fixed order, checked for
// colour-blind separation in both themes. Fills and lines only: text stays in --ink or --muted.
const seriesCss = `
.ami { --c1: #0070f3; --c2: #008573; --c3: #d98200; --c4: #eb367f; --c5: #7928ca; --c6: #5f8f00; --c0: #8f8f8f; }
:is(.dark, [data-theme="dark"]) .ami { --c1: #3291ff; --c2: #0f9482; --c3: #d98a1a; --c4: #eb367f; --c5: #9d5bd2; --c6: #7da32b; --c0: #7d7d7d; }
`;

function SeriesStyle() {
  return <style href="ami-series-2" precedence="ami-base">{seriesCss}</style>;
}

/** Colour for the i-th thing; a seventh and later share the neutral "other". */
const series = (i: number) => `var(--c${i >= 0 && i < 6 ? i + 1 : 0})`;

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

/** For buttons that decide: the second click of a double click and a held Enter don't count. */
const firm = (act: () => void) => ({
  onClick: (e: React.MouseEvent) => { if (e.detail < 2) act(); },
  onKeyDown: (e: React.KeyboardEvent) => { if (e.repeat && e.key === "Enter") e.preventDefault(); },
});

/** When the focused element is removed, focus goes to `next()` instead of back to the page. */
function useKeepFocus(next: () => HTMLElement | null | undefined) {
  const held = React.useRef<Element | null>(null);
  React.useLayoutEffect(() => {
    if (!held.current || held.current.isConnected) return;
    held.current = null;
    next()?.focus();
  });
  return {
    onFocus: (e: React.FocusEvent) => { held.current = e.target; },
    onBlur: () => { held.current = null; },
  };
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
/* amami:end */

const CARD = 72;
const RULE = 92;
const GAP = 10;
const unique = <T extends { id: string }>(list: T[]) => [...new Map([...list].reverse().map((x) => [x.id, x])).values()].reverse();

/** Eases keyed sets of numbers to their new values. A key that wasn't there before starts at `fresh`. */
function useEase(to: Map<string, number[]>, fresh: (key: string, to: number[]) => number[], ms = 480) {
  const key = JSON.stringify([...to]);
  const [now, setNow] = React.useState(to);
  const at = React.useRef(to);
  React.useEffect(() => {
    const from = at.current;
    const still = !window.matchMedia || window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const show = (next: Map<string, number[]>) => { at.current = next; setNow(next); };
    if (still || !from.size) return show(to);
    const start = performance.now();
    let frame = requestAnimationFrame(function step(time) {
      const t = Math.min(1, Math.max(0, (time - start) / ms));
      const eased = 1 - (1 - t) ** 3;
      show(new Map([...to].map(([k, v]) => { const a = from.get(k) ?? fresh(k, v); return [k, v.map((n, i) => a[i] + (n - a[i]) * eased)]; })));
      if (t < 1) frame = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(frame);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `key` stands for `to`
  }, [key, ms]);
  return (k: string) => now.get(k) ?? (now.size ? fresh(k, to.get(k)!) : to.get(k)!);
}

export function FeedbackMemory({
  feedback, rules, onKeep, onForget, onRestore, agent = { id: "writer", name: "Writer" }, limit = 8, title = "Feedback memory", className,
}: FeedbackMemoryProps) {
  const root = React.useRef<HTMLElement>(null);
  const box = React.useRef<HTMLDivElement>(null);
  const width = useWidth(box);
  const [kept, setKept] = React.useState<string[]>([]);
  const [gone, setGone] = React.useState<string[]>([]);
  const [sure, setSure] = React.useState<string | null>(null);
  const [undo, setUndo] = React.useState<MemoryRule | null>(null);
  const [leaving, setLeaving] = React.useState<{ rule: MemoryRule; y: number; lines: string[]; dye: string } | null>(null);
  const early = React.useRef(new Set([...feedback, ...rules].map((x) => x.id)));
  const tied = React.useRef(new Set(feedback.map((f) => `${f.id}>${f.rule}`)));
  useSeen(root);
  const keep = useKeepFocus(() => root.current?.querySelector<HTMLElement>("[data-undo]") ?? root.current?.querySelector<HTMLElement>("[data-rule] button") ?? root.current);
  React.useEffect(() => {
    if (!leaving) return;
    const timer = setTimeout(() => setLeaving(null), 420);
    return () => clearTimeout(timer);
  }, [leaving]);
  React.useEffect(() => {
    if (!undo) return;
    const timer = setTimeout(() => setUndo(null), 8000);
    return () => clearTimeout(timer);
  }, [undo]);

  const every = unique(feedback);
  const max = Math.max(1, Math.floor(limit));
  const shown = every.slice(-max);
  const board = unique(rules).filter((r) => !gone.includes(r.id)).map((r) => (kept.includes(r.id) ? { ...r, state: "kept" as const } : r));
  const dyes = new Map(unique(rules).map((r, i) => [r.id, r.color ?? series(i)]));
  const has = new Set(board.map((r) => r.id));
  const learning = every.filter((f) => !f.rule).length;
  const review = board.filter((r) => r.state === "new").length;
  const backing = (id: string) => every.filter((f) => f.rule === id).length;

  // Wide: fixed heights, so cards and lines come from the same numbers and move as one
  const wide = width >= 620;
  const column = Math.min(400, (width - 90) / 2);
  const left = shown.length * (CARD + GAP) - GAP;
  const right = board.length * (RULE + GAP) - GAP;
  const height = Math.max(left, right, CARD);
  const target = new Map<string, number[]>();
  shown.forEach((f, i) => target.set(`f/${f.id}`, [(height - left) / 2 + i * (CARD + GAP)]));
  board.forEach((r, i) => target.set(`r/${r.id}`, [(height - right) / 2 + i * (RULE + GAP)]));
  const eased = useEase(target, (_, v) => v);
  const line = (f: MemoryFeedback, rule: string) => {
    const mates = shown.filter((x) => x.rule === rule);
    const from = eased(`f/${f.id}`)[0] + CARD / 2;
    const to = eased(`r/${rule}`)[0] + RULE / 2 + (mates.indexOf(f) - (mates.length - 1) / 2) * 7;
    const x = column + 7;
    const z = width - column - 7;
    return `M${x} ${from}C${(x + z) / 2} ${from} ${(x + z) / 2} ${to} ${z} ${to}`;
  };

  const forget = (r: MemoryRule) => {
    if (onForget && !onRestore && sure !== r.id) return setSure(r.id);
    setSure(null);
    if (wide) setLeaving({ rule: r, y: eased(`r/${r.id}`)[0], lines: shown.filter((f) => f.rule === r.id).map((f) => line(f, r.id)), dye: dyes.get(r.id)! });
    if (onForget) onForget(r.id); else setGone((g) => [...g, r.id]);
    if (!onForget || onRestore) setUndo(r);
  };
  const restore = () => {
    if (!undo) return;
    if (onForget) onRestore?.(undo.id); else setGone((g) => g.filter((x) => x !== undo.id));
    setLeaving(null);
    setUndo(null);
  };
  const strength = (id: string) => {
    const n = backing(id);
    return <span className="ami-learned__bars" aria-hidden="true">{Array.from({ length: 5 }, (_, i) => <i key={i}>{i < n && <u className="ami-grow-y" />}</i>)}</span>;
  };
  const inside = (r: MemoryRule) => (
    <>
      <p title={r.text}>{r.text}</p>
      <div>
        {strength(r.id)}
        <small>From {backing(r.id)} {backing(r.id) === 1 ? "correction" : "corrections"}{r.state !== "new" && r.used !== undefined && <>, used {formatCount(r.used)} {r.used === 1 ? "time" : "times"}</>}</small>
        {r.state !== "new" && r.topic && <small>{r.topic}</small>}
      </div>
    </>
  );
  const words = [learning && `Learning from ${learning}`, `${board.length - review} kept`, review && `${review} to review`].filter(Boolean).join(", ");

  return (
    <section ref={root} tabIndex={-1} className={cx("ami ami-learned", className)} aria-label={title} data-wide={wide || undefined} {...keep}>
      <Base />
      <PanelStyle />
      <SeriesStyle />
      <MotionStyle />
      <style href="ami-learned-1" precedence="ami">{css}</style>
      <div className="ami-learned__heads" style={wide ? { gridTemplateColumns: `${column}px ${column}px` } : undefined}>
        <h3>What people said{every.length > max && <span>{every.length - max} earlier</span>}</h3>
        <h3>What {agent.name} learned<span role="status">{words}</span></h3>
      </div>
      <div ref={box} className="ami-learned__box" style={wide ? { height } : undefined}>
        {wide && (
          <svg width={width} height={height} aria-hidden="true">
            {shown.map((f) => f.rule && has.has(f.rule) && (
              <g key={`${f.id}>${f.rule}`} style={{ "--dye": dyes.get(f.rule) } as React.CSSProperties}>
                <path className="ami-draw" pathLength={1} d={line(f, f.rule)} />
                {!tied.current.has(`${f.id}>${f.rule}`) && <path className="ami-learned__spark" pathLength={1} d={line(f, f.rule)} />}
              </g>
            ))}
            {leaving?.lines.map((d) => <path key={d} className="ami-learned__back" pathLength={1} d={d} style={{ "--dye": leaving.dye } as React.CSSProperties} />)}
          </svg>
        )}
        <ul aria-label="Your feedback">
          {shown.map((f, i) => {
            const rule = board.find((r) => r.id === f.rule);
            const state = rule ? "used" : f.rule ? "gone" : "learning";
            return (
              <li key={f.id} className="ami-card" data-state={state} style={wide ? { width: column, height: CARD, transform: `translateY(${eased(`f/${f.id}`)[0]}px)` } : undefined}>
                <div className="ami-in" style={{ "--i": early.current.has(f.id) ? i : 0 } as React.CSSProperties}>
                  <p title={f.text}>{f.text}</p>
                  <small>
                    {f.author && <b>{f.author}</b>}
                    {f.source && <span>{f.source.icon}{f.source.label}</span>}
                    {f.at && <span>{f.at}</span>}
                    {state === "learning" ? <span className="ami-shimmer ami-learned__state"><Mark state="running" />Learning</span> : state === "gone" ? <span className="ami-swap ami-learned__state">Not kept</span> : <span className="ami-learned__to">{rule!.topic ?? rule!.text}</span>}
                  </small>
                  {rule && <span className="ami-sr">Became the rule: {rule.text}</span>}
                </div>
                {wide && <i key={state} data-dot={state} style={{ "--dye": f.rule && dyes.get(f.rule) } as React.CSSProperties} />}
              </li>
            );
          })}
          {!shown.length && <li className="ami-learned__none">Corrections show up here as people give them.</li>}
        </ul>
        <ul aria-label={`What ${agent.name} learned`}>
          {board.map((r, i) => (
            <li key={r.id} className="ami-card" data-rule={r.state ?? "kept"} style={wide ? { width: column, height: RULE, right: 0, transform: `translateY(${eased(`r/${r.id}`)[0]}px)` } : undefined}>
              <div className="ami-in" style={{ "--i": early.current.has(r.id) ? i + 2 : 0 } as React.CSSProperties}>{inside(r)}
                {r.state === "new" && (
                  <span className="ami-learned__ask">
                    <button type="button" className="ami-btn" data-kind="quiet" aria-label={sure === r.id ? `Forget for good: ${r.text}` : `Forget: ${r.text}`} {...firm(() => forget(r))}>{sure === r.id ? "Forget for good" : "Forget"}</button>
                    <button type="button" className="ami-btn" aria-label={`Keep: ${r.text}`} {...firm(() => { setSure(null); if (onKeep) onKeep(r.id); else setKept((k) => [...k, r.id]); })}>Keep</button>
                  </span>
                )}
              </div>
              {wide && <i data-dot="used" style={{ "--dye": dyes.get(r.id) } as React.CSSProperties} />}
              <span key={backing(r.id)} className={early.current.has(r.id) && backing(r.id) === every.filter((f) => f.rule === r.id && early.current.has(f.id)).length ? undefined : "ami-learned__glow"} />
            </li>
          ))}
          {leaving && wide && <li className="ami-card ami-learned__leaving" aria-hidden="true" style={{ width: column, height: RULE, right: 0, top: leaving.y }}><div>{inside(leaving.rule)}</div></li>}
          {!board.length && !leaving && <li className="ami-learned__none">Rules show up here once {agent.name} has learned something.</li>}
        </ul>
      </div>
      {undo && <p className="ami-learned__undo ami-in"><span role="status">Forgot “{undo.text}”</span><button type="button" className="ami-btn" data-undo onClick={restore}><Icon name="undo" size={14} />Undo</button></p>}
    </section>
  );
}

const css = `
.ami-learned { width: 100%; }
.ami-learned:focus { outline: none; }
.ami-learned__heads { display: grid; justify-content: space-between; margin-bottom: 10px; }
.ami-learned:not([data-wide]) .ami-learned__heads { display: none; }
.ami-learned h3 { display: flex; flex-wrap: wrap; align-items: baseline; justify-content: space-between; gap: 0 12px; font-size: 14px; font-weight: 600; letter-spacing: -0.02em; }
.ami-learned h3 span { color: var(--muted); font-size: 12px; font-weight: 400; letter-spacing: 0; }
.ami-learned__box { position: relative; }
.ami-learned__box > svg { position: absolute; inset: 0; }
.ami-learned path { fill: none; stroke: var(--dye); stroke-width: 1.5; }
.ami-learned path.ami-learned__spark { stroke-width: 4; stroke-linecap: round; stroke-dasharray: 0.12 2; stroke-dashoffset: 0.12; animation: ami-learned-spark 900ms var(--ease) backwards; }
.ami-learned path.ami-learned__back { stroke-dasharray: 1; animation: ami-learned-back 400ms var(--ease) forwards; }
.ami-learned[data-wide] li { position: absolute; top: 0; }
.ami-learned:not([data-wide]) ul { display: grid; gap: 8px; }
.ami-learned:not([data-wide]) ul:last-child { order: -1; }
.ami-learned:not([data-wide]) .ami-learned__box { display: grid; gap: 22px; }
.ami-learned:not([data-wide]) ul::before { content: attr(aria-label); font-weight: 600; }
.ami-learned li > div { display: flex; flex-direction: column; justify-content: center; gap: 4px; height: 100%; padding: 10px 14px; }
.ami-learned p { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ami-learned li[data-rule] p { font-weight: 500; }
.ami-learned:not([data-wide]) li p { white-space: normal; }
.ami-learned li[data-state="gone"] p { color: var(--muted); text-decoration: line-through; }
.ami-learned small { display: flex; align-items: center; gap: 10px; min-width: 0; color: var(--muted); font-size: 12px; white-space: nowrap; }
.ami-learned small b { min-width: 0; overflow: hidden; color: var(--body); font-weight: 500; text-overflow: ellipsis; }
.ami-learned small > span { display: inline-flex; align-items: center; gap: 5px; }
.ami-learned small svg { width: 14px; height: 14px; }
.ami-learned small > .ami-learned__state { margin-left: auto; }
.ami-learned small > .ami-learned__to { display: none; }
.ami-learned:not([data-wide]) small > .ami-learned__to { display: block; min-width: 0; margin-left: auto; overflow: hidden; color: var(--ink); text-overflow: ellipsis; }
.ami-learned li[data-rule] > div > div { display: flex; align-items: center; gap: 10px; min-width: 0; }
.ami-learned li > div > div small { display: block; overflow: hidden; text-overflow: ellipsis; }
.ami-learned:not([data-wide]) li > div > div small { white-space: normal; }
.ami-learned li > div > div small + small { flex: none; margin-left: auto; }
.ami-learned li[data-rule="new"] { border-style: dashed; border-color: var(--strong); }
.ami-learned__ask { display: flex; gap: 6px; margin-top: 2px; }
.ami-learned[data-wide] .ami-learned__ask { position: absolute; right: 9px; bottom: 9px; margin: 0; }
.ami-learned[data-wide] li[data-rule="new"] > div { justify-content: flex-start; padding-top: 12px; }
.ami-learned[data-wide] li[data-rule="new"] > div > div { max-width: calc(100% - 140px); }
.ami-learned__ask .ami-btn { min-height: 30px; }
.ami-learned__bars { flex: none; display: flex; align-items: flex-end; gap: 2px; }
.ami-learned__bars i { width: 4px; height: 12px; border-radius: 1px; background: var(--line); overflow: hidden; }
.ami-learned__bars u { display: block; height: 100%; background: var(--ink); }
.ami-learned li > i { position: absolute; top: 50%; width: 9px; height: 9px; margin-top: -4.5px; border: 2px solid var(--bg); outline: 1px solid var(--dye, var(--strong)); border-radius: 50%; background: var(--dye, var(--strong)); animation: ami-learned-pop 320ms var(--ease) backwards; }
.ami-learned li[data-state] > i { right: -5px; }
.ami-learned li[data-rule] > i { left: -5px; }
.ami-learned li > i[data-dot="learning"] { --dye: var(--accent); }
.ami-learned li > i[data-dot="learning"]::after { content: ""; position: absolute; inset: -2px; border: 1px solid var(--accent); border-radius: 50%; animation: ami-learned-ring 1.6s ease-out infinite; }
.ami-learned li > i[data-dot="gone"] { --dye: var(--strong); background: var(--bg); }
.ami-learned__glow { position: absolute; inset: -1px; border-radius: 8px; pointer-events: none; animation: ami-learned-glow 1100ms ease-out 500ms; }
.ami-learned__leaving { background: var(--surface); animation: ami-learned-leave 400ms var(--ease) forwards; pointer-events: none; }
.ami-learned__leaving > div > p { font-weight: 500; }
.ami-learned__leaving > div > div { display: flex; gap: 10px; }
.ami-learned li.ami-learned__none { position: static; color: var(--muted); }
.ami-learned[data-wide] ul:last-child > .ami-learned__none { position: absolute; right: 0; width: 45%; }
.ami-learned__undo { display: flex; align-items: center; justify-content: flex-end; gap: 12px; margin-top: 12px; color: var(--muted); }
.ami-learned__undo > span { min-width: 0; overflow: hidden; text-overflow: ellipsis; }
.ami-learned__undo .ami-btn { color: var(--ink); }
@keyframes ami-learned-spark { 0% { opacity: 1; stroke-dashoffset: 0.12; } 80% { opacity: 1; } to { opacity: 0; stroke-dashoffset: -1; } }
@keyframes ami-learned-back { from { stroke-dashoffset: 0; } to { stroke-dashoffset: 1; } }
@keyframes ami-learned-pop { from { transform: scale(0); } }
@keyframes ami-learned-ring { from { opacity: 0.8; transform: scale(1); } to { opacity: 0; transform: scale(2.6); } }
@keyframes ami-learned-glow { 0% { box-shadow: 0 0 0 0 var(--accent); } 30% { box-shadow: 0 0 0 1.5px var(--accent); } to { box-shadow: 0 0 0 1.5px transparent; } }
@keyframes ami-learned-leave { to { opacity: 0; } }
@media (prefers-reduced-motion: reduce) { .ami-learned__spark { display: none; } }
@media (pointer: coarse) { .ami-learned__ask .ami-btn { min-height: 40px; } }
`;
