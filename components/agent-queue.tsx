"use client";

import * as React from "react";

/*
 * Agent Queue: jobs waiting, the workers they run on, and a chart of the backlog building up
 * and draining. Self-contained; MIT, amami-ui.
 */

export type QueueJobKind = "llm" | "tool" | "agent" | "human";
export type QueueJobStatus = "queued" | "running" | "done" | "failed";

export type QueueJob = {
  id: string;
  name: string;
  kind: QueueJobKind;
  status: QueueJobStatus;
  /** All times are on one clock, epoch ms unless you pass `now` */
  enqueuedAt: number;
  priority?: "high" | "normal" | "low";
  startedAt?: number;
  endedAt?: number;
  worker?: string;
  /** 0 to 1 while it runs */
  progress?: number;
  /** Expected run time in ms, when there is no progress */
  estimate?: number;
  attempt?: number;
  maxAttempts?: number;
  detail?: string;
  icon?: React.ReactNode;
  error?: string;
};

export type QueueWorker = { id: string; name: string; detail?: string; icon?: React.ReactNode };

export type AgentQueueProps = {
  /** Waiting, running and recently finished */
  jobs: QueueJob[];
  /** Their number is how many jobs run at once */
  workers: QueueWorker[];
  now?: number;
  rateLimits?: { from: number; until: number; label?: string }[];
  paused?: boolean;
  /** Shows Pause and Resume */
  onPausedChange?: (paused: boolean) => void;
  /** Shows the worker stepper */
  onConcurrencyChange?: (workers: number) => void;
  minConcurrency?: number;
  maxConcurrency?: number;
  /** A depth that means trouble */
  backpressure?: number;
  /** How far back the chart looks, in ms */
  window?: number;
  /** Counts since the start, when `jobs` holds only recent ones */
  totals?: { done?: number; failed?: number };
  openId?: string | null;
  defaultOpenId?: string | null;
  onOpenChange?: (id: string | null, job?: QueueJob) => void;
  onPromote?: (job: QueueJob) => void;
  onCancel?: (job: QueueJob) => void;
  title?: string;
  name?: string;
  className?: string;
};

/* amami:shared core mark clock duration controlled flip width series panel icon motion seen roll tween morph keep */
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

/** The current time, ticking every `every` ms while `active`. */
function useClock(active: boolean, every = 1000) {
  const [now, setNow] = React.useState(() => Date.now());
  React.useEffect(() => {
    if (!active) return;
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), every);
    return () => clearInterval(timer);
  }, [active, every]);
  return now;
}

function formatDuration(ms: number) {
  const safe = Math.max(0, Number.isFinite(ms) ? ms : 0);
  if (safe < 9950) return `${(safe / 1000).toFixed(1)}s`;
  const s = Math.round(safe / 1000);
  if (s < 60) return `${s}s`;
  if (s < 3600) return `${Math.floor(s / 60)}m ${s % 60}s`;
  return `${Math.floor(s / 3600)}h ${Math.floor((s % 3600) / 60)}m`;
}

function useControlled<T>(value: T | undefined, initial: T, onChange?: (next: T) => void) {
  const [inner, setInner] = React.useState(initial);
  const set = (next: T) => {
    if (value === undefined) setInner(next);
    onChange?.(next);
  };
  return [value === undefined ? inner : value, set] as const;
}

/** Glides every [data-flip] element inside `root` from where it was to where it is. */
function useFlip(root: React.RefObject<HTMLElement | null>) {
  const last = React.useRef({ width: 0, at: new Map<string, { x: number; y: number }>() });
  const running = React.useRef(new Map<string, Animation>());
  // Measuring itself can move things before the first paint: that is not a move to show
  const shown = React.useRef(false);
  React.useEffect(() => {
    const frame = requestAnimationFrame(() => { shown.current = true; });
    return () => cancelAnimationFrame(frame);
  }, []);
  React.useLayoutEffect(() => {
    const el = root.current;
    if (!el) return;
    const quiet = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    const nodes = [...el.querySelectorAll<HTMLElement>("[data-flip]")];
    const box = el.getBoundingClientRect();
    const place = (n: HTMLElement) => {
      const r = n.getBoundingClientRect();
      return { x: r.left - box.left, y: r.top - box.top };
    };
    // Where things visibly are, before in-flight glides are dropped
    const seen = new Map<string, { x: number; y: number }>();
    for (const n of nodes) {
      const id = n.dataset.flip!;
      if (running.current.has(id)) seen.set(id, place(n));
    }
    running.current.forEach((a) => a.cancel());
    running.current.clear();
    const at = new Map(nodes.map((n) => {
      const spot = place(n);
      // An entrance still under way is not where the element belongs
      if (n.classList.contains("ami-in") && typeof DOMMatrix !== "undefined") spot.y -= new DOMMatrix(getComputedStyle(n).transform).m42;
      return [n.dataset.flip!, spot];
    }));
    if (!quiet && shown.current && last.current.width === box.width) {
      for (const n of nodes) {
        const id = n.dataset.flip!;
        const from = seen.get(id) ?? last.current.at.get(id);
        const to = at.get(id)!;
        if (!from || !n.animate || Math.abs(from.x - to.x) + Math.abs(from.y - to.y) < 1) continue;
        const glide = n.animate(
          [{ transform: `translate(${from.x - to.x}px, ${from.y - to.y}px)` }, { transform: "none" }],
          { duration: 320, easing: "cubic-bezier(0.2, 0.8, 0.2, 1)" },
        );
        glide.onfinish = () => running.current.delete(id);
        running.current.set(id, glide);
      }
    }
    last.current = { width: box.width, at };
  });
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

// Six colours for telling things apart (agents, models, series). Fixed order, checked for
// colour-blind separation in both themes. Fills and lines only: text stays in --ink or --muted.
const seriesCss = `
.ami { --c1: #0070f3; --c2: #008573; --c3: #d98200; --c4: #eb367f; --c5: #7928ca; --c6: #5f8f00; --c0: #8f8f8f; }
:is(.dark, [data-theme="dark"]) .ami { --c1: #3291ff; --c2: #0f9482; --c3: #d98a1a; --c4: #eb367f; --c5: #9d5bd2; --c6: #7da32b; --c0: #7d7d7d; }
`;

function SeriesStyle() {
  return <style href="ami-series-2" precedence="ami-base">{seriesCss}</style>;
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
/* amami:end */

const KINDS: Record<QueueJobKind, [string, number]> = { llm: ["Model call", 5], tool: ["Tool call", 2], agent: ["Sub-agent", 0], human: ["Human review", 1] };
const RANK = { high: 0, normal: 1, low: 2 } as const;
const TALL = 84;
const SHOWN = 5;
const nth = (i: number) => ({ "--i": i }) as React.CSSProperties;

export function AgentQueue({
  jobs, workers, now, rateLimits = [], paused = false, onPausedChange, onConcurrencyChange, minConcurrency = 1, maxConcurrency = 8, backpressure,
  window: span = 120_000, totals, openId, defaultOpenId = null, onOpenChange, onPromote, onCancel, title = "Queue", name, className,
}: AgentQueueProps) {
  const id = React.useId();
  const root = React.useRef<HTMLElement>(null);
  const chart = React.useRef<HTMLDivElement>(null);
  const flow = React.useRef<HTMLDivElement>(null);
  const card = React.useRef<HTMLDivElement>(null);
  const nodes = React.useRef(new Map<string, HTMLButtonElement>());
  const width = useWidth(chart);
  const busy = jobs.some((j) => j.status === "queued" || j.status === "running");
  const clock = useClock(now === undefined && busy, 500);
  const time = now ?? clock;
  const [open, setOpen] = useControlled<string | null>(openId, defaultOpenId, (next) => onOpenChange?.(next, jobs.find((j) => j.id === next)));
  const [active, setActive] = React.useState("");
  const [probe, setProbe] = React.useState<number | null>(null);
  const [said, setSaid] = React.useState("");
  useSeen(root);
  useFlip(flow);
  useMorph(card);

  const waiting = jobs.filter((j) => j.status === "queued").sort((a, b) => RANK[a.priority ?? "normal"] - RANK[b.priority ?? "normal"] || a.enqueuedAt - b.enqueuedAt);
  const running = jobs.filter((j) => j.status === "running");
  const ended = (status: "done" | "failed") => jobs.filter((j) => j.status === status).sort((a, b) => (b.endedAt ?? 0) - (a.endedAt ?? 0));
  const [done, failed] = [ended("done"), ended("failed")];
  const slots = workers.map((worker) => ({ worker, job: running.find((j) => j.worker === worker.id) }));
  const spare = running.filter((j) => !workers.some((w) => w.id === j.worker));
  for (const slot of slots) if (!slot.job) slot.job = spare.shift();
  const limit = rateLimits.find((l) => l.from <= time && time < l.until);
  const jammed = backpressure !== undefined && waiting.length > backpressure;

  // How many jobs waited at any moment, from the jobs' own times
  const from = time - span;
  const depthAt = (t: number) => jobs.filter((j) => j.enqueuedAt <= t && (j.startedAt === undefined ? j.status === "queued" || (j.endedAt ?? 0) > t : j.startedAt > t)).length;
  const moments = [...new Set([from, ...jobs.flatMap((j) => [j.enqueuedAt, j.startedAt ?? j.endedAt ?? time]).filter((t) => t > from && t < time), time])].sort((a, b) => a - b);
  const depths = moments.map(depthAt);
  const peak = Math.max(0, ...depths);
  const average = moments.slice(1).reduce((sum, t, i) => sum + depths[i] * (t - moments[i]), 0) / Math.max(1, span);
  const [top] = useTween([Math.max(4, peak * 1.15, (backpressure ?? 0) * 1.15)]);
  const x = (t: number) => ((t - from) / span) * width;
  const y = (n: number) => TALL - 2 - (n / top) * (TALL - 10);
  const line = moments.map((t, i) => (i ? `H${x(t).toFixed(1)}V${y(depths[i]).toFixed(1)}` : `M0 ${y(depths[0]).toFixed(1)}`)).join("");
  const probed = probe === null ? time : Math.max(from, time - probe);
  const finished = [...done, ...failed].filter((j) => (j.endedAt ?? 0) > from);
  const waits = jobs.filter((j) => j.startedAt !== undefined && j.startedAt > from).map((j) => j.startedAt! - j.enqueuedAt);
  const wait = waits.length ? waits.reduce((a, b) => a + b, 0) / waits.length : 0;

  // Announce what went wrong and what got better, not every move
  const seen = React.useRef<{ jobs: Map<string, QueueJob>; limit: boolean; jammed: boolean } | null>(null);
  const limited = !!limit;
  React.useEffect(() => {
    const before = seen.current;
    seen.current = { jobs: new Map(jobs.map((j) => [j.id, j])), limit: limited, jammed };
    if (!before) return;
    const words = jobs.flatMap((j) => {
      const was = before.jobs.get(j.id);
      if (!was) return [];
      if (j.status === "failed" && was.status !== "failed") return [`${j.name} failed`];
      return j.status === "queued" && (j.attempt ?? 1) > (was.attempt ?? 1) ? [`${j.name} will be tried again`] : [];
    });
    if (limited !== before.limit) words.push(limited ? "The provider limits requests, jobs are held" : "The limit is over");
    if (jammed !== before.jammed) words.push(jammed ? "More jobs wait than planned" : "The queue is back to normal");
    if (words.length) setSaid(words.join(". "));
  }, [jobs, limited, jammed]);

  const order = [...slots.flatMap((s) => s.job ?? []), ...waiting.slice(0, SHOWN), ...done.slice(0, 3), ...failed.slice(0, 3)];
  const entry = order.some((j) => j.id === active) ? active : order[0]?.id;
  // A focused job keeps the focus when it moves on to a worker or to Done
  const follow = useKeepFocus(() => nodes.current.get(active) ?? nodes.current.get(order[0]?.id));
  const opened = jobs.find((j) => j.id === open);
  const shut = () => { const back = open; setOpen(null); if (back) (nodes.current.get(back) ?? nodes.current.get(order[0]?.id))?.focus(); };
  const share = (j: QueueJob) => Math.min(1, Math.max(0, j.progress ?? (j.estimate && j.startedAt !== undefined ? Math.min(0.95, (time - j.startedAt) / j.estimate) : 0)));
  const spent = (j: QueueJob) => (j.status === "queued" ? `waited ${formatDuration(time - j.enqueuedAt)}` : j.startedAt === undefined ? "" : `${j.status === "running" ? "running for" : "ran for"} ${formatDuration((j.endedAt ?? time) - j.startedAt)}`);

  const chip = (j: QueueJob, place?: number) => (
    <button
      ref={(n) => { if (n) nodes.current.set(j.id, n); else nodes.current.delete(j.id); }}
      type="button" className="ami-agq__job" data-flip={j.id} data-status={j.status} aria-expanded={open === j.id} aria-controls={`${id}-card`} tabIndex={entry === j.id ? 0 : -1}
      onFocus={() => setActive(j.id)} onClick={() => setOpen(open === j.id ? null : j.id)}
      onKeyDown={(e) => {
        const at = order.findIndex((o) => o.id === j.id);
        const to = { ArrowDown: at + 1, ArrowRight: at + 1, ArrowUp: at - 1, ArrowLeft: at - 1, Home: 0, End: order.length - 1 }[e.key];
        if (to === undefined) return;
        e.preventDefault();
        if (order[to]) nodes.current.get(order[to].id)?.focus();
      }}
    >
      {j.status === "running" && <i className="ami-agq__fill" data-held={limited || paused || undefined} style={{ transform: `scaleX(${share(j)})` }} />}
      <i className="ami-agq__kind" style={{ background: `var(--c${KINDS[j.kind]?.[1] ?? 0})` }} />
      <span className="ami-agq__name" title={j.name}>{j.name}</span>
      {j.priority === "high" && j.status === "queued" && <span className="ami-agq__tag">High</span>}
      {(j.attempt ?? 1) > 1 && <span className="ami-agq__tag ami-pop-in">Try {j.attempt}</span>}
      <span className="ami-sr" suppressHydrationWarning>, {KINDS[j.kind]?.[0]}{place !== undefined && `, number ${place} in line`}, {spent(j)}</span>
    </button>
  );
  const pile = (label: string, list: QueueJob[], total: number, state: "done" | "failed") => (
    <section aria-labelledby={`${id}-${state}`}>
      <h4 id={`${id}-${state}`}><Mark state={state} />{label} <span><Roll text={`${total}`} /></span></h4>
      <ul>{list.slice(0, 3).map((j) => <li key={j.id} className="ami-agq__landed" data-state={state} data-fresh={time - (j.endedAt ?? 0) < 1600 || undefined}>{chip(j)}</li>)}</ul>
    </section>
  );
  const clear = limit ? Math.max(0, Math.ceil((limit.until - time) / 1000)) : 0;

  return (
    <section ref={root} className={cx("ami ami-panel ami-agq", className)} aria-label={name ? `${title} ${name}` : title} onKeyDown={(e) => { if (e.key === "Escape" && open) { e.preventDefault(); shut(); } }}>
      <Base />
      <SeriesStyle />
      <PanelStyle />
      <MotionStyle />
      <style href="ami-agq-1" precedence="ami">{css}</style>
      <header className="ami-head">
        <h3>{title}</h3>
        {name && <span>{name}</span>}
        {(limit || paused) && <span key={limit ? "l" : "p"} className="ami-agq__held ami-swap" suppressHydrationWarning><Mark state={limit ? "waiting" : "stopped"} />{limit ? `${limit.label ?? "Rate limited"}, ${clear}s left` : "Paused"}</span>}
        <div className="ami-head__end">
          {onConcurrencyChange && (
            <div role="group" aria-label="Workers" className="ami-agq__step">
              <button type="button" className="ami-btn" aria-label="One worker less" disabled={workers.length <= minConcurrency} onClick={() => onConcurrencyChange(workers.length - 1)}><Icon name="minus" size={14} /></button>
              <span aria-live="polite"><Roll text={`${workers.length}`} /> {workers.length === 1 ? "worker" : "workers"}</span>
              <button type="button" className="ami-btn" aria-label="One worker more" disabled={workers.length >= maxConcurrency} onClick={() => onConcurrencyChange(workers.length + 1)}><Icon name="plus" size={14} /></button>
            </div>
          )}
          {onPausedChange && <button type="button" className="ami-btn" onClick={() => onPausedChange(!paused)}><Icon name={paused ? "play" : "pause"} size={14} />{paused ? "Resume" : "Pause"}</button>}
        </div>
      </header>
      <div className="ami-agq__depth">
        <dl>
          <div data-warn={jammed || undefined}><dt>Waiting</dt><dd><Roll text={`${waiting.length}`} /></dd></div>
          <div><dt>Average wait</dt><dd suppressHydrationWarning><Roll text={formatDuration(wait)} /></dd></div>
          <div><dt>Finished a minute</dt><dd suppressHydrationWarning><Roll text={(finished.length / (span / 60_000)).toFixed(1)} /></dd></div>
        </dl>
        <div>
          <div
            ref={chart} className="ami-agq__chart" role="slider" tabIndex={0} aria-label="Jobs waiting over time" aria-valuemin={-Math.round(span / 1000)} aria-valuemax={0} aria-valuenow={-Math.round((probe ?? 0) / 1000)}
            aria-valuetext={`${depthAt(probed)} waiting${probe ? ` ${formatDuration(probe)} ago` : " now"}`} aria-describedby={`${id}-sum`}
            onPointerMove={(e) => { const r = e.currentTarget.getBoundingClientRect(); if (r.width) setProbe(Math.min(span, Math.max(0, (1 - (e.clientX - r.left) / r.width) * span))); }}
            onPointerLeave={() => setProbe(null)} onBlur={() => setProbe(null)}
            onKeyDown={(e) => {
              const to = { ArrowLeft: (probe ?? 0) + span / 24, ArrowDown: (probe ?? 0) + span / 24, ArrowRight: (probe ?? 0) - span / 24, ArrowUp: (probe ?? 0) - span / 24, Home: span, End: 0 }[e.key];
              if (to === undefined) return;
              e.preventDefault();
              setProbe(Math.min(span, Math.max(0, to)));
            }}
          >
            {width > 0 && (
              <svg width={width} height={TALL} aria-hidden="true">
                {rateLimits.filter((l) => l.until > from && l.from < time).map((l) => <rect key={l.from} className="ami-agq__limit" x={Math.max(0, x(l.from))} width={Math.max(0, x(Math.min(time, l.until)) - Math.max(0, x(l.from)))} height={TALL} />)}
                <g className="ami-wipe">
                  <path className="ami-agq__area" d={`${line}V${TALL}H0Z`} />
                  <path className="ami-agq__line" d={line} />
                </g>
                {backpressure !== undefined && <path className="ami-agq__max" d={`M0 ${y(backpressure)}H${width}`} />}
                {probe !== null && <><path className="ami-agq__probe" d={`M${x(probed)} 0V${TALL}`} /><circle cx={x(probed)} cy={y(depthAt(probed))} r="3" /></>}
              </svg>
            )}
          </div>
          <p className="ami-agq__scale">
            <span>{formatDuration(span).replace(/ 0[sm]$/, "")} ago</span>
            <span className="ami-agq__read" suppressHydrationWarning>{probe !== null ? `${depthAt(probed)} waiting, ${formatDuration(probe)} ago` : backpressure !== undefined ? `Over ${backpressure} is too many` : `Peak ${peak}`}</span>
            <span>Now</span>
          </p>
          <span id={`${id}-sum`} hidden>{waiting.length} wait now, {peak} at the peak, {average.toFixed(1)} on average{rateLimits.length > 0 && `, limited ${rateLimits.length} ${rateLimits.length === 1 ? "time" : "times"}`}</span>
        </div>
      </div>
      <div ref={flow} className="ami-agq__flow" {...follow}>
        <section aria-labelledby={`${id}-wait`}>
          <h4 id={`${id}-wait`}>Next up <span><Roll text={`${waiting.length}`} /></span></h4>
          {waiting.length ? <ol>{waiting.slice(0, SHOWN).map((j, i) => <li key={j.id} className="ami-in" style={nth(i)}>{chip(j, i + 1)}</li>)}</ol> : <p>Nothing is waiting.</p>}
          {waiting.length > SHOWN && <p>and {waiting.length - SHOWN} more</p>}
        </section>
        <section aria-labelledby={`${id}-work`}>
          <h4 id={`${id}-work`}>Workers <span>{slots.filter((s) => s.job).length} of {workers.length} busy</span></h4>
          {!workers.length && <p>Add a worker to start on the queue.</p>}
          <ul>
            {slots.map(({ worker, job }) => (
              <li key={worker.id} className="ami-in ami-agq__slot">
                <span title={worker.detail ?? worker.name}>{worker.icon}{worker.name}</span>
                {job ? chip(job) : <span className="ami-agq__free">Free</span>}
              </li>
            ))}
          </ul>
        </section>
        <div className="ami-agq__ends">
          {pile("Done", done, totals?.done ?? done.length, "done")}
          {pile("Failed", failed, totals?.failed ?? failed.length, "failed")}
        </div>
      </div>
      <p className="ami-agq__keys" aria-hidden="true">{(Object.keys(KINDS) as QueueJobKind[]).filter((k) => jobs.some((j) => j.kind === k)).map((k) => <span key={k}><i className="ami-agq__kind" style={{ background: `var(--c${KINDS[k][1]})` }} />{KINDS[k][0]}</span>)}</p>
      <div id={`${id}-card`} ref={card}>
        {opened && (
          <div key={opened.id} role="dialog" aria-label={opened.name} className="ami-agq__card ami-swap">
            <div>
              <h4>{opened.name}</h4>
              <p suppressHydrationWarning>{[KINDS[opened.kind]?.[0], opened.detail, spent(opened), opened.maxAttempts && `try ${opened.attempt ?? 1} of ${opened.maxAttempts}`].filter(Boolean).join(", ")}</p>
              {opened.error && <p className="ami-agq__error">{opened.error}</p>}
            </div>
            <div>
              {onPromote && opened.status === "queued" && waiting[0]?.id !== opened.id && <button type="button" className="ami-btn" onClick={() => { onPromote(opened); setSaid(`${opened.name} is next`); }}>Move to front</button>}
              {onCancel && (opened.status === "queued" || opened.status === "running") && <button type="button" className="ami-btn" onClick={() => { shut(); onCancel(opened); setSaid(`${opened.name} cancelled`); }}>Cancel job</button>}
              <button type="button" className="ami-btn" onClick={shut}>Close</button>
            </div>
          </div>
        )}
      </div>
      <span role="status" className="ami-sr">{said}</span>
    </section>
  );
}

const css = `
.ami-agq { container-type: inline-size; }
.ami-agq__held { display: inline-flex; align-items: center; gap: 6px; color: var(--ink) !important; }
.ami-agq__step { display: inline-flex; align-items: center; gap: 8px; }
.ami-agq__step .ami-btn { width: 32px; padding: 0; }
.ami-agq__depth { display: grid; grid-template-columns: auto minmax(0, 1fr); gap: 16px 32px; padding: 16px; border-bottom: 1px solid var(--line); }
.ami-agq dl { display: grid; align-content: space-between; gap: 6px; }
.ami-agq dl > div { display: flex; align-items: baseline; justify-content: space-between; gap: 18px; }
.ami-agq dt { color: var(--muted); }
.ami-agq dd { font-weight: 600; }
.ami-agq dl > div:first-child dd { font-size: 28px; letter-spacing: -0.04em; line-height: 1.1; }
.ami-agq [data-warn] :is(dt, dd) { color: var(--warn); }
.ami-agq__chart { position: relative; height: ${TALL}px; border-bottom: 1px solid var(--line); cursor: crosshair; touch-action: pan-y; }
.ami-agq__chart svg { position: absolute; inset: 0; display: block; fill: none; }
.ami-agq__line { stroke: var(--ink); stroke-width: 1.5; stroke-linejoin: round; }
.ami-agq__area { fill: var(--fill); }
.ami-agq__limit { fill: color-mix(in srgb, var(--warn) 16%, transparent); }
.ami-agq__max { stroke: var(--warn); stroke-dasharray: 4 4; }
.ami-agq__probe { stroke: var(--strong); }
.ami-agq__chart circle { fill: var(--ink); stroke: var(--surface); stroke-width: 1.5; }
.ami-agq__scale { display: flex; justify-content: space-between; gap: 10px; margin-top: 5px !important; color: var(--muted); font-size: 12px; white-space: nowrap; }
.ami-agq__read { color: var(--body); }
.ami-agq__flow { display: grid; gap: 18px; padding: 14px 16px 12px; }
.ami-agq__flow section { min-width: 0; }
.ami-agq h4 { display: flex; align-items: center; gap: 6px; min-width: 0; font-size: 14px; font-weight: 500; }
.ami-agq__flow h4 { margin-bottom: 8px; }
.ami-agq h4 > span:not(.ami-mark) { color: var(--muted); font-weight: 400; }
.ami-agq__flow :is(ul, ol) { display: grid; grid-template-columns: minmax(0, 1fr); gap: 5px; }
.ami-agq__flow p { color: var(--muted); font-size: 12px; padding-top: 5px; }
.ami-agq__job { position: relative; display: flex; align-items: center; gap: 8px; width: 100%; min-width: 0; height: 32px; padding: 0 10px; border: 1px solid var(--line); border-radius: 6px; background: var(--surface); text-align: left; cursor: pointer; overflow: hidden; }
.ami-agq__job:is(:hover, [aria-expanded="true"]) { border-color: var(--ink); }
.ami-agq__job > :not(.ami-agq__fill, .ami-sr) { position: relative; }
.ami-agq__kind { flex: none; display: inline-block; width: 8px; height: 8px; border-radius: 2px; }
.ami-agq__name { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ami-agq__tag { flex: none; color: var(--muted); font-size: 12px; }
.ami-agq__fill { position: absolute; inset: 0; background: color-mix(in srgb, var(--accent) 13%, var(--surface)); transform-origin: left; transition: transform 500ms linear, background-color 200ms; overflow: hidden; }
.ami-agq__fill::after { content: ""; position: absolute; inset: 0; border-right: 2px solid var(--accent); background: linear-gradient(90deg, transparent, var(--surface), transparent) no-repeat 0 0 / 60px 100%; background-position: -60px 0; animation: ami-agq-sheen 2.4s ease-in-out infinite; }
.ami-agq__fill[data-held] { background: color-mix(in srgb, var(--warn) 16%, var(--surface)); }
.ami-agq__fill[data-held]::after { border-color: var(--warn); animation: none; }
.ami-agq__slot { display: grid; grid-template-columns: 84px minmax(0, 1fr); align-items: center; gap: 10px; }
.ami-agq__slot > span:first-child { color: var(--muted); font-size: 12px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ami-agq__free { height: 32px; padding: 0 10px; border: 1px dashed var(--line); border-radius: 6px; color: var(--muted); line-height: 30px; }
.ami-agq__ends { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 16px; align-content: start; min-width: 0; }
.ami-agq__landed[data-fresh][data-state="done"] > .ami-agq__job { animation: ami-agq-good 900ms ease-out; }
.ami-agq__landed[data-fresh][data-state="failed"] { animation: ami-agq-shake 380ms 300ms; }
.ami-agq__landed[data-fresh][data-state="failed"] > .ami-agq__job { animation: ami-agq-bad 1400ms ease-out; }
.ami-agq__keys { display: flex; flex-wrap: wrap; gap: 4px 16px; padding: 0 16px 14px !important; color: var(--muted); font-size: 12px; }
.ami-agq__keys > span { display: inline-flex; align-items: center; gap: 6px; }
.ami-agq__card { display: flex; flex-wrap: wrap; align-items: center; gap: 10px 20px; padding: 12px 16px; border-top: 1px solid var(--line); background: var(--bg); }
.ami-agq__card > div:first-child { flex: 1 1 240px; min-width: 0; }
.ami-agq__card > div + div { display: flex; flex-wrap: wrap; gap: 8px; }
.ami-agq__card h4 { font-weight: 600; overflow-wrap: anywhere; }
.ami-agq__card p { color: var(--muted); }
.ami-agq__card .ami-agq__error { color: var(--bad); }
@keyframes ami-agq-sheen { to { background-position: calc(100% + 60px) 0; } }
@keyframes ami-agq-good { from, 50% { border-color: var(--good); background: color-mix(in srgb, var(--good) 14%, var(--surface)); } }
@keyframes ami-agq-bad { from, 60% { border-color: var(--bad); background: color-mix(in srgb, var(--bad) 12%, var(--surface)); } }
@keyframes ami-agq-shake { 20%, 60% { transform: translateX(-3px); } 40%, 80% { transform: translateX(3px); } }
@container (min-width: 700px) {
  .ami-agq__flow { grid-template-columns: minmax(0, 1fr) minmax(0, 1.35fr) minmax(0, 1fr); gap: 24px; min-height: 246px; }
  .ami-agq__ends { grid-template-columns: minmax(0, 1fr); }
  .ami-agq__ends > section { min-height: 100px; }
}
@container (max-width: 560px) { .ami-agq__depth { grid-template-columns: minmax(0, 1fr); } .ami-agq .ami-head__end { width: 100%; margin: 0; justify-content: space-between; } }
@media (prefers-reduced-motion: reduce) { .ami-agq__fill::after { background: none; } }
`;
