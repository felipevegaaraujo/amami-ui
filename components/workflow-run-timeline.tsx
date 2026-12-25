"use client";

import * as React from "react";

/*
 * Workflow Run Timeline: the runs of an automation over hours or days. Each run is a row of
 * phases on one axis, with the ones that wait for a person marked. Self-contained; MIT, amami-ui.
 */

export type PhaseKind = "trigger" | "lookup" | "agent" | "approval" | "action" | "wait" | "record";
export type PhaseStatus = "done" | "running" | "waiting" | "failed";

export type WorkflowPhase = {
  id: string;
  kind: PhaseKind;
  title: string;
  /** Epoch ms */
  start: number;
  /** Left out while it goes on */
  end?: number;
  status?: PhaseStatus;
  note?: string;
};

export type WorkflowRun = {
  id: string;
  label: string;
  subject?: string;
  /** Planned, not started yet */
  scheduled?: boolean;
  /** When it should be finished, past now */
  until?: number;
  phases: WorkflowPhase[];
};

export type WorkflowRunTimelineProps = {
  runs: WorkflowRun[];
  from: number | Date;
  to: number | Date;
  /** A clock you control; without it the now line follows real time */
  now?: number;
  /** Your own names for the kinds in the legend */
  labels?: Partial<Record<PhaseKind, string>>;
  /** Shows buttons that move the range earlier or later */
  onShift?: (dir: -1 | 1) => void;
  /** Shows Open run in a run's phases */
  onOpen?: (id: string) => void;
  title?: string;
  className?: string;
};

/* amami:shared core mark clock duration width series panel icon motion seen */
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
/* amami:end */

const NAMES: Record<PhaseKind, string> = { trigger: "Trigger", lookup: "Lookup", agent: "Agent", approval: "Approval", action: "Action", wait: "Wait", record: "Record" };
const HOUR = 3_600_000;
const STEPS = [1000, 5000, 15_000, 30_000, 60_000, 300_000, 900_000, 1_800_000, HOUR, 2 * HOUR, 3 * HOUR, 6 * HOUR, 12 * HOUR, 24 * HOUR, 48 * HOUR, 168 * HOUR];
const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

const two = (n: number) => String(n).padStart(2, "0");
const clockOf = (at: number, seconds = false) => { const d = new Date(at); return `${two(d.getHours())}:${two(d.getMinutes())}${seconds ? `:${two(d.getSeconds())}` : ""}`; };
const dayOf = (at: number) => { const d = new Date(at); return `${DAYS[d.getDay()]} ${d.getDate()}`; };
const dateOf = (at: number) => { const d = new Date(at); return `${d.getDate()} ${MONTHS[d.getMonth()]}`; };

/** Ticks on round local times, at least 64px apart. */
function ticksIn(from: number, to: number, plot: number) {
  const day = 24 * HOUR;
  const step = STEPS.find((s) => ((to - from) / s) * 64 <= plot) ?? Math.ceil((((to - from) / plot) * 64) / day) * day;
  const midnight = new Date(from);
  midnight.setHours(0, 0, 0, 0);
  const first = +midnight + Math.ceil((from - +midnight) / step) * step;
  // Whole days go through the calendar, so a clock change doesn't push them off midnight
  const nth = (i: number) => (step < day ? first + i * step : new Date(+midnight).setDate(midnight.getDate() + (i * step) / day));
  return { step, ticks: Array.from({ length: Math.ceil((to - from) / step) + 2 }, (_, i) => nth(i)).filter((t) => t >= from && t <= to) };
}

const Grid = ({ at, keys, now }: { at: string[]; keys: number[]; now?: string }) => (
  <span className="ami-runs__grid" aria-hidden="true">
    {at.map((left, i) => <i key={keys[i]} style={{ left }} suppressHydrationWarning />)}
    {now !== undefined && <i data-now="" style={{ left: now }} suppressHydrationWarning />}
  </span>
);

type State = "queued" | "running" | "waiting" | "done" | "failed";
const WORDS: Record<State, string> = { queued: "Scheduled", running: "Running", waiting: "Needs you", done: "Done", failed: "Failed" };
const isOpen = (p: WorkflowPhase) => p.end === undefined && p.status !== "done" && p.status !== "failed";

function stateOf(run: WorkflowRun): State {
  if (run.scheduled) return "queued";
  if (run.phases.some((p) => p.status === "waiting" || (p.kind === "approval" && isOpen(p)))) return "waiting";
  if (run.phases[run.phases.length - 1]?.status === "failed") return "failed";
  return run.phases.some(isOpen) ? "running" : "done";
}

export function WorkflowRunTimeline({
  runs, from, to, now, labels, onShift, onOpen, title = "Runs", className,
}: WorkflowRunTimelineProps) {
  const id = React.useId();
  const root = React.useRef<HTMLElement>(null);
  const [openId, setOpenId] = React.useState<string | null>(null);
  useSeen(root);
  const measured = useWidth(root);
  const [looking, setLooking] = React.useState<string | null>(null);
  const width = measured || 720;
  const narrow = width < 620;
  const plot = Math.max(60, width - (narrow ? 56 : 274));

  const begin = +from || 0;
  const finish = Math.max(begin + 1000, +to || 0);
  const clock = useClock(now === undefined, finish - begin < 2 * HOUR ? 1000 : 30_000);
  const time = now ?? clock;
  const pct = (at: number) => `${((Math.min(Math.max(at, begin), finish) - begin) / (finish - begin)) * 100}%`;
  const stretch = (a: number, b: number) => ({ left: pct(a), width: `calc(${pct(b)} - ${pct(a)})` });
  // Local times differ between server and browser, so the axis is drawn once it is measured
  const { ticks, step } = measured ? ticksIn(begin, finish, plot) : { ticks: [], step: HOUR };
  const label = (t: number) => (step >= 24 * HOUR || (new Date(t).getHours() + new Date(t).getMinutes() === 0 && step >= 60_000) ? dayOf(t) : clockOf(t, step < 60_000));
  const long = finish - begin > 24 * HOUR;
  const when = (t: number) => (long ? `${dayOf(t)}, ${clockOf(t)}` : clockOf(t, step < 60_000));

  const endOf = (p: WorkflowPhase) => Math.max(p.start, p.end ?? (isOpen(p) ? time : p.start));
  const shown = runs.flatMap((run) => {
    const start = Math.min(...run.phases.map((p) => p.start));
    const end = Math.max(...run.phases.map(endOf), run.until ?? -Infinity);
    return run.phases.length && end >= begin && start <= finish ? [{ run, start, end, state: stateOf(run) }] : [];
  });
  const near = narrow ? undefined : shown.find((r) => r.run.id === looking);
  const count = (state: State) => shown.filter((r) => r.state === state).length;
  const summary = [`${shown.length} ${shown.length === 1 ? "run" : "runs"}`, count("waiting") && `${count("waiting")} ${count("waiting") === 1 ? "needs" : "need"} you`, count("failed") && `${count("failed")} failed`, count("queued") && `${count("queued")} scheduled`].filter(Boolean).join(", ");
  const names = { ...NAMES, ...labels };
  const used = (Object.keys(NAMES) as PhaseKind[]).filter((k) => shown.some((r) => r.run.phases.some((p) => p.kind === k)));
  const live = time >= begin && time <= finish;

  return (
    <section ref={root} className={cx("ami ami-panel ami-runs", className)} aria-label={title} data-narrow={narrow || undefined}>
      <Base />
      <MotionStyle />
      <PanelStyle />
      <SeriesStyle />
      <style href="ami-runs-2" precedence="ami">{css}</style>
      <header className="ami-head">
        <h3>{title}</h3>
        <span role="status">{summary}</span>
        <div className="ami-head__end ami-runs__range">
          <span suppressHydrationWarning>{long ? `${dateOf(begin)} to ${dateOf(finish)}` : `${dateOf(begin)}, ${clockOf(begin)} to ${clockOf(finish)}`}</span>
          {onShift && (
            <>
              <button type="button" className="ami-btn" aria-label="Earlier" onClick={() => onShift(-1)}><Icon name="left" /></button>
              <button type="button" className="ami-btn" aria-label="Later" onClick={() => onShift(1)}><Icon name="right" /></button>
            </>
          )}
        </div>
      </header>
      <div className="ami-runs__axis" aria-hidden="true">
        <div>{ticks.map((t) => <span key={t} style={{ left: pct(t) }} data-day={long && label(t) === dayOf(t) || undefined}>{label(t)}</span>)}</div>
      </div>
      {shown.length ? (
        <div className="ami-runs__body">
        {near && <div className="ami-runs__shade" aria-hidden="true"><i className="ami-swap" key={near.run.id} style={stretch(near.start, near.end)} /></div>}
        <ul data-looking={near ? "" : undefined}>
          {shown.map(({ run, start, end, state }, index) => {
            const open = openId === run.id;
            const last = Math.max(...run.phases.map(endOf));
            return (
              <li key={run.id} className="ami-in" style={{ "--i": Math.min(index, 8) } as React.CSSProperties} data-on={looking === run.id || undefined} data-open={open || undefined}
                onPointerEnter={() => setLooking(run.id)} onPointerLeave={() => setLooking(null)} onFocus={() => setLooking(run.id)} onBlur={() => setLooking(null)} onKeyDown={(e) => {
                if (e.key !== "Escape" || !open) return;
                e.preventDefault();
                setOpenId(null);
                e.currentTarget.querySelector("button")?.focus();
              }}>
                <button type="button" className="ami-runs__row" aria-expanded={open} aria-controls={`${id}-${run.id}`} onClick={() => setOpenId(open ? null : run.id)}>
                  <span className="ami-runs__name">
                    <Mark state={state} />
                    <b title={run.label}>{run.label}</b>
                    <span className="ami-runs__state ami-swap" key={state} data-state={state}>{WORDS[state]}</span>
                    {run.subject && <span className="ami-runs__subject" title={run.subject}>{run.subject}</span>}
                  </span>
                  <span className="ami-sr" suppressHydrationWarning>, {when(start)} to {state === "running" || state === "waiting" ? "now" : when(end)}</span>
                  <span className="ami-runs__track" aria-hidden="true">
                    <Grid keys={ticks} at={ticks.map(pct)} now={live ? pct(time) : undefined} />
                    {run.until !== undefined && run.until > last && <i className="ami-runs__until" style={stretch(last, run.until)} suppressHydrationWarning />}
                    {run.phases.filter((p) => endOf(p) >= begin && p.start <= finish).map((p, i) => (
                      <i key={p.id} className="ami-runs__phase ami-grow-x" data-kind={p.kind} data-status={p.status ?? (isOpen(p) ? "running" : "done")} data-planned={run.scheduled || undefined} data-live={(isOpen(p) && !run.scheduled) || undefined} style={{ ...stretch(p.start, endOf(p)), "--i": i * 3 + index } as React.CSSProperties} suppressHydrationWarning />
                    ))}
                    {live && !run.scheduled && run.phases.some(isOpen) && <i className="ami-runs__head" data-state={state} style={{ left: pct(time) }} suppressHydrationWarning />}
                  </span>
                </button>
                <div id={`${id}-${run.id}`} className="ami-fold" data-open={open || undefined}>
                  <div>
                    <div className="ami-runs__detail">
                      <ol>
                        {run.phases.map((p) => (
                          <li key={p.id} data-status={p.status}>
                            <i className="ami-runs__phase" data-kind={p.kind} data-status={p.status} aria-hidden="true" />
                            <span><b>{p.title}</b> <span className="ami-runs__note">{p.note ?? names[p.kind]}</span></span>
                            <span className="ami-runs__when" suppressHydrationWarning>{when(p.start)}</span>
                            <span className="ami-runs__when" suppressHydrationWarning>{run.scheduled ? "Planned" : isOpen(p) ? `${formatDuration(endOf(p) - p.start)} so far` : endOf(p) > p.start ? formatDuration(endOf(p) - p.start) : p.status === "failed" ? "Failed" : ""}</span>
                          </li>
                        ))}
                      </ol>
                      {onOpen && <button type="button" className="ami-btn" onClick={() => onOpen(run.id)}>Open run</button>}
                    </div>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
        </div>
      ) : <p className="ami-runs__empty">No runs in this range.</p>}
      {used.length > 0 && (
        <footer className="ami-runs__legend">
          {used.map((k) => <span key={k}><i className="ami-runs__phase" data-kind={k} aria-hidden="true" />{names[k]}</span>)}
        </footer>
      )}
    </section>
  );
}

const css = `
.ami-runs { --left: 240px; --end: 34px; position: relative; }
.ami-runs[data-narrow] { --left: 28px; --end: 28px; }
.ami-runs__range { gap: 6px; }
.ami-runs__range > span { margin-right: 6px; color: var(--muted); }
.ami-runs__range .ami-btn { width: 32px; padding: 0; }
.ami-runs__axis { position: relative; height: 24px; border-bottom: 1px solid var(--line); }
.ami-runs__axis > div { position: absolute; inset: 0 var(--end) 0 var(--left); }
.ami-runs__axis span { transition: left 320ms var(--ease); position: absolute; bottom: 4px; transform: translateX(-50%); color: var(--muted); font-size: 12px; line-height: 16px; white-space: nowrap; }
.ami-runs__grid { position: absolute; inset: 0; pointer-events: none; }
.ami-runs__grid i { position: absolute; top: 0; bottom: 0; border-left: 1px solid var(--line); transition: left 320ms var(--ease); }
.ami-runs__grid i[data-now] { border-left: 1px dashed var(--accent); transition: left 250ms linear; }
.ami-runs__axis span[data-day] { color: var(--ink); font-weight: 500; }
.ami-runs__body { position: relative; }
.ami-runs__body > ul > li + li { border-top: 1px solid var(--line); }
.ami-runs__row { position: relative; display: grid; grid-template-columns: var(--left) minmax(0, 1fr); width: 100%; min-height: 50px; padding: 0 var(--end) 0 0; border: 0; background: none; text-align: left; cursor: pointer; }
.ami-runs__row:hover, .ami-runs li[data-open] > .ami-runs__row { background: var(--bg); }
.ami-runs__row:focus-visible { outline-offset: -2px; border-radius: 4px; }
.ami-runs__name { display: grid; grid-template-columns: 14px minmax(0, 1fr) auto; align-content: center; align-items: center; gap: 0 10px; min-width: 0; padding: 6px 16px; line-height: 19px; white-space: nowrap; }
.ami-runs__name b { font-weight: 500; overflow: hidden; text-overflow: ellipsis; }
.ami-runs__state, .ami-runs__subject { color: var(--muted); font-size: 12px; }
.ami-runs__state[data-state="waiting"] { color: var(--warn); }
.ami-runs__state[data-state="failed"] { color: var(--bad); }
.ami-runs__subject { grid-column: 2 / -1; overflow: hidden; text-overflow: ellipsis; }
.ami-runs__track { position: relative; min-width: 0; }
.ami-runs__phase { --dye: var(--c0); display: block; height: 12px; border-radius: 2px; background: var(--dye); }
.ami-runs__track .ami-runs__phase { position: absolute; top: 50%; min-width: 3px; margin-top: -6px; box-shadow: -1px 0 var(--surface); }
.ami-runs__phase[data-kind="trigger"] { --dye: var(--ink); }
.ami-runs__phase[data-kind="agent"] { --dye: var(--c1); }
.ami-runs__phase[data-kind="lookup"] { --dye: var(--c2); }
.ami-runs__phase[data-kind="action"] { --dye: var(--c5); }
.ami-runs__phase[data-kind="record"] { --dye: var(--c6); }
.ami-runs__phase[data-kind="approval"] { border: 1.5px solid var(--warn); background: color-mix(in srgb, var(--warn) 16%, var(--surface)); }
/* Waiting is time nobody works, so it is a line and not a block */
.ami-runs__phase[data-kind="wait"] { border-radius: 0; background: linear-gradient(90deg, var(--muted) 60%, transparent 0) center / 6px 1.5px repeat-x; }
.ami-runs__phase[data-status="failed"] { --dye: var(--bad); border-color: var(--bad); }
.ami-runs__phase[data-planned] { border: 1px dashed var(--muted); background: var(--surface); }
.ami-runs__until { position: absolute; top: 50%; border-top: 1px solid var(--strong); }
.ami-runs__until::after { content: ""; position: absolute; right: 0; top: -5px; height: 9px; border-right: 1px solid var(--strong); }
.ami-runs__detail { padding: 4px 16px 14px 40px; background: var(--bg); }
.ami-runs__detail ol { padding-bottom: 4px; }
.ami-runs__detail li { display: grid; grid-template-columns: 14px minmax(0, 1fr) 110px 84px; align-items: center; gap: 0 10px; padding: 4px 0; }
.ami-runs__detail b { font-weight: 500; overflow-wrap: anywhere; }
.ami-runs__note, .ami-runs__when { color: var(--muted); }
.ami-runs__note { margin-left: 6px; }
.ami-runs__when { font-size: 12px; text-align: right; white-space: nowrap; }
.ami-runs__detail .ami-btn { margin-top: 4px; }
.ami-runs__legend { display: flex; flex-wrap: wrap; gap: 4px 18px; padding: 10px 16px; border-top: 1px solid var(--line); color: var(--muted); font-size: 12px; }
.ami-runs__legend .ami-runs__phase { display: inline-block; width: 12px; height: 8px; margin-right: 7px; }
.ami-runs__empty { padding: 20px 16px; color: var(--muted); }
.ami-runs[data-narrow] .ami-runs__row { grid-template-columns: minmax(0, 1fr); padding: 4px 0 0; }
.ami-runs[data-narrow] .ami-runs__name { padding: 6px 14px 2px; }
.ami-runs[data-narrow] .ami-runs__track { height: 28px; margin: 0 28px; }
.ami-runs[data-narrow] .ami-runs__detail { padding-left: 16px; }
.ami-runs[data-narrow] .ami-runs__detail li { grid-template-columns: 14px minmax(0, 1fr) auto; }
.ami-runs[data-narrow] .ami-runs__detail li > :nth-child(-n + 2) { grid-row: span 2; align-self: start; }
.ami-runs[data-narrow] .ami-runs__detail li > i { margin-top: 4px; }
.ami-runs[data-narrow] .ami-runs__note { display: block; margin: 0; }
.ami-runs[data-narrow] .ami-runs__when:last-child { grid-column: 3; }
.ami-runs__track .ami-runs__phase, .ami-runs__until { transition: left 320ms var(--ease), width 320ms var(--ease); }
.ami-runs__track .ami-runs__phase[data-live] { transition: left 250ms linear, width 250ms linear; }
.ami-runs__track .ami-runs__phase[data-live][data-kind="approval"] { border-style: dashed; border-right: 0; }
.ami-runs__track .ami-runs__phase[data-live]:not([data-kind="wait"], [data-kind="approval"]) { overflow: hidden; }
.ami-runs__track .ami-runs__phase[data-live]:not([data-kind="wait"], [data-kind="approval"])::after { content: ""; position: absolute; inset: 0; background: linear-gradient(90deg, transparent, var(--surface), transparent); opacity: 0.6; animation: ami-sheen 1.8s ease-in-out infinite; }
.ami-runs__head { --ping: var(--accent); position: absolute; z-index: 1; top: 50%; width: 9px; height: 9px; margin: -4.5px; border: 2px solid var(--ping); border-radius: 50%; background: var(--surface); transition: left 250ms linear; animation: ami-runs-ping 2.2s ease-out infinite; }
.ami-runs__head[data-state="waiting"] { --ping: var(--warn); animation-duration: 1.2s; }
@keyframes ami-runs-ping { from { box-shadow: 0 0 0 0 color-mix(in srgb, var(--ping) 45%, transparent); } 75%, to { box-shadow: 0 0 0 7px transparent; } }
/* The run being looked at shades its time across the chart while the others step back */
.ami-runs__shade { position: absolute; inset: 0 var(--end) 0 var(--left); pointer-events: none; }
.ami-runs__shade i { position: absolute; top: 0; bottom: 0; background: color-mix(in srgb, var(--ink) 5%, transparent); }
.ami-runs__track > :is(.ami-runs__phase, .ami-runs__until, .ami-runs__head) { opacity: 1; }
.ami-runs ul[data-looking] > li:not([data-on]) .ami-runs__track > :is(.ami-runs__phase, .ami-runs__until) { opacity: 0.3; }
@media (prefers-reduced-motion: reduce) { .ami-runs__track .ami-runs__phase[data-live]::after { content: none !important; } }
`;
