"use client";

import * as React from "react";

/*
 * Rate Limit Planner: a day of agent runs against one tokens-per-minute limit. Drag a run and the
 * load above it follows, with the part over the limit hatched. Self-contained; MIT, amami-ui.
 */

export type PlannedRun = {
  id: string;
  name: string;
  /** Start, in minutes after midnight */
  at: number;
  /** Tokens per minute at its busiest */
  peak: number;
  /** Minutes until it reaches its peak */
  rise?: number;
  /** Minutes until its load has halved again */
  halfLife?: number;
  days?: "daily" | "weekdays" | "weekend";
  color?: string;
};

export type RateLimitPlannerProps = {
  /** Controlled; pair with onRunsChange */
  runs?: PlannedRun[];
  defaultRuns?: PlannedRun[];
  onRunsChange?: (runs: PlannedRun[]) => void;
  /** Tokens per minute */
  limit: number;
  /** Share of the limit to stay under */
  buffer?: number;
  /** Hour the 24-hour window starts at */
  startHour?: number;
  /** A fixed time to check against, in minutes after midnight */
  checkpoint?: { at: number; label: string };
  /** Minutes after midnight; runs that already started stay put */
  now?: number;
  /** Measured tokens per minute, one per minute from the window's start up to now */
  actual?: number[];
  /** Runs for the other kind of day are left out */
  today?: "weekdays" | "weekend";
  selected?: string;
  onSelectedChange?: (id: string) => void;
  title?: string;
  className?: string;
};

/* amami:shared core mark controlled series pick panel icon real short chart charttip chartplot chartvalues chartline chartglide chartlegend motion seen roll flip morph */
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

function useControlled<T>(value: T | undefined, initial: T, onChange?: (next: T) => void) {
  const [inner, setInner] = React.useState(initial);
  const set = (next: T) => {
    if (value === undefined) setInner(next);
    onChange?.(next);
  };
  return [value === undefined ? inner : value, set] as const;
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

const real = (n: unknown): n is number => typeof n === "number" && Number.isFinite(n);

/** 950, 12.4k, 1.2M, 2.4B */
function short(n: number) {
  const size = Math.abs(n);
  const [by, unit] = size < 999.5 ? [1, ""] : size < 999_500 ? [1e3, "k"] : size < 999_500_000 ? [1e6, "M"] : size < 999_500_000_000 ? [1e9, "B"] : [1e12, "T"];
  const value = n / by;
  return `${+value.toFixed(Math.abs(value) < 10 && by === 1 ? 2 : Math.abs(value) < 99.95 ? 1 : 0)}${unit}`;
}

function ChartStyle() {
  return <style href="ami-chart-2" precedence="ami-base">{chartCss}</style>;
}

const chartCss = `
.ami-plot { container-type: inline-size; display: grid; grid-template-columns: auto minmax(0, 1fr); padding: 6px 5px 0 0; }
.ami-plot__y { display: grid; grid-template-rows: 100%; padding-right: 10px; color: var(--muted); font-size: 11px; text-align: right; }
.ami-plot__y span { position: relative; grid-area: 1 / 1; height: 0; line-height: 0; white-space: nowrap; }
:is(.ami-plot__y span, .ami-plot__area > hr) { transition: top 500ms var(--ease); }
.ami-plot__area { position: relative; grid-column: 2; min-width: 0; border-radius: 2px; touch-action: pan-y; }
.ami-plot__area > hr { position: absolute; left: 0; right: 0; height: 1px; margin: 0; border: 0; background: var(--line); }
.ami-plot__area > hr[data-zero] { background: var(--strong); }
.ami-plot__area > svg { position: absolute; inset: 0; width: 100%; height: 100%; overflow: visible; fill: none; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; pointer-events: none; }
.ami-plot__area > svg path { vector-effect: non-scaling-stroke; }
.ami-plot__guide { position: absolute; top: 0; bottom: 0; width: 1px; background: var(--strong); pointer-events: none; transition: left 160ms var(--ease); }
.ami-plot__dot { position: absolute; width: 12px; height: 12px; margin: -6px; border: 2px solid var(--surface); border-radius: 50%; pointer-events: none; transition: left 160ms var(--ease), top 160ms var(--ease); }
svg[data-easing] ~ .ami-plot__dot { transition: none; }
.ami-plot__none { position: absolute; inset: 0; display: grid; place-items: center; color: var(--muted); }
.ami-plot__x { position: relative; grid-column: 2; height: 24px; color: var(--muted); font-size: 11px; white-space: nowrap; }
.ami-plot__x span { position: absolute; top: 8px; line-height: 16px; transform: translateX(-50%); }
.ami-plot__x [data-edge] { min-width: max-content; text-align: center; transform: none; }
@container (max-width: 250px) { .ami-plot__x span:not([data-edge]) { display: none; } }
.ami-tip { position: absolute; z-index: 3; top: 0; left: 0; display: grid; gap: 3px; min-width: 120px; max-width: min(260px, 100%); padding: 8px 10px; border-radius: 8px; font-size: 12px; pointer-events: none; transition: left 160ms var(--ease), top 160ms var(--ease); animation: ami-tip 140ms var(--ease); }
@keyframes ami-tip { from { opacity: 0; } }
.ami-tip p { color: var(--muted); }
.ami-tip div { display: flex; align-items: center; gap: 7px; }
.ami-tip span { min-width: 0; overflow: hidden; color: var(--body); text-overflow: ellipsis; white-space: nowrap; }
.ami-tip b { margin-left: auto; padding-left: 10px; font-weight: 600; white-space: nowrap; }
.ami-legend { display: flex; flex-wrap: wrap; gap: 4px 16px; color: var(--body); font-size: 12px; }
.ami-legend li { display: flex; align-items: center; gap: 7px; min-width: 0; overflow-wrap: anywhere; }
:is(.ami-tip, .ami-legend) i { flex: none; width: 14px; height: 3px; border-radius: 2px; background: currentColor; }
:is(.ami-tip, .ami-legend) i[data-shape="dash"] { background: linear-gradient(90deg, currentColor 5px, transparent 5px 9px, currentColor 9px); }
:is(.ami-tip, .ami-legend) i[data-shape="box"] { width: 8px; height: 8px; }
`;
/* End of chart parts */

type ChartKey = { label: React.ReactNode; color: string; shape?: "line" | "dash" | "box" };

type ChartRow = Partial<ChartKey> & { label: React.ReactNode; value: React.ReactNode };

/** The readout. Sits beside `x` (0 to 1 across its parent), or centred on it when `under` a mark, and stays inside. */
function ChartTip({ x, title, rows, under }: { x: number; title: React.ReactNode; rows: ChartRow[]; under?: boolean }) {
  const ref = React.useRef<HTMLDivElement>(null);
  const placed = React.useRef(false);
  React.useLayoutEffect(() => {
    const el = ref.current;
    const room = el?.parentElement?.clientWidth ?? 0;
    if (!el || !room) return;
    const [at, wide] = [x * room, el.offsetWidth];
    const side = under ? at - wide / 2 : at + 14 + wide <= room ? at + 14 : at - 14 - wide >= 0 ? at - 14 - wide : null;
    const want = side ?? at - wide / 2;
    // It opens in place and glides from there
    if (!placed.current) el.style.transition = "none";
    // No room beside the point: go above the plot rather than over it
    el.style.top = side === null ? `${-6 - el.offsetHeight}px` : "0px";
    el.style.left = `${Math.max(0, Math.min(room - wide, want))}px`;
    if (!placed.current) { void el.offsetWidth; el.style.transition = ""; placed.current = true; }
  });
  return (
    <div ref={ref} className="ami-pop ami-tip" aria-hidden="true">
      <p>{title}</p>
      {rows.map((r, i) => (
        <div key={i}>{r.color && <i data-shape={r.shape ?? "line"} style={{ color: r.color }} />}<span>{r.label}</span><b>{r.value}</b></div>
      ))}
    </div>
  );
}

/** Round ticks that hold lo to hi, at most five of them. Keeps zero in unless told not to. */
function chartScale(lo: number, hi: number, zero = true) {
  let min = zero ? Math.min(0, lo) : lo;
  let max = zero ? Math.max(0, hi) : hi;
  if (!(max > min)) { max += zero ? 1 : Math.abs(max) * 0.1 || 1; min -= zero ? 0 : Math.abs(min) * 0.1 || 1; }
  const power = 10 ** (Math.floor(Math.log10((max - min) / 4)));
  const step = [1, 2, 2.5, 5, 10, 20].map((n) => n * power).find((s) => Math.ceil(max / s - 1e-9) - Math.floor(min / s + 1e-9) <= 4) ?? 25 * power;
  const from = Math.floor(min / step + 1e-9);
  const to = Math.ceil(max / step - 1e-9);
  const ticks = Array.from({ length: to - from + 1 }, (_, i) => +((from + i) * step).toPrecision(12));
  /** Distance from the top in percent */
  const y = (n: number) => 100 - ((n / step - from) / (to - from)) * 100;
  return { ticks, y };
}

/** Which point is being read, by pointer, touch or arrow keys. */
function useReader({ count, band, value, onChange }: { count: number; band?: boolean; value?: number | null; onChange?: (i: number | null) => void }) {
  const [inner, setInner] = React.useState<number | null>(null);
  const [keyed, setKeyed] = React.useState(false);
  const pressed = React.useRef(false);
  const held = value === undefined ? inner : value;
  const at = held !== null && held >= 0 && held < count ? held : null;
  const set = (next: number | null, byKey = false) => {
    setKeyed(byKey);
    if (next === at) return;
    setInner(next);
    onChange?.(next);
  };
  const point = (e: React.PointerEvent<HTMLElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    const part = (e.clientX - box.left) / (box.width || 1);
    set(Math.max(0, Math.min(count - 1, band ? Math.floor(part * count) : Math.round(part * (count - 1)))));
  };
  const bind = count === 0 ? {} : {
    tabIndex: 0,
    onPointerDown: (e: React.PointerEvent<HTMLElement>) => { pressed.current = true; point(e); },
    onPointerMove: point,
    onPointerLeave: (e: React.PointerEvent<HTMLElement>) => { pressed.current = false; if (e.pointerType !== "touch") set(null); },
    onFocus: (e: React.FocusEvent) => { if (e.target === e.currentTarget && !pressed.current) set(at ?? count - 1, true); pressed.current = false; },
    onBlur: () => set(null),
    onKeyDown: (e: React.KeyboardEvent) => {
      if (e.target !== e.currentTarget || e.metaKey || e.ctrlKey || e.altKey) return;
      const to: Record<string, number> = { ArrowLeft: Math.max(0, (at ?? count) - 1), ArrowRight: Math.min(count - 1, (at ?? -1) + 1), Home: 0, End: count - 1 };
      if (e.key === "Escape" && at !== null) { e.preventDefault(); e.stopPropagation(); set(null); }
      else if (e.key in to) { e.preventDefault(); set(to[e.key], true); }
    },
  };
  return { at, keyed, bind };
}

/** Value axis, hairline grid, the marks and the labels under them. */
function ChartPlot({ name, height, scale, format, under = [], reader, say, children }: {
  name: string; height: number; scale?: ReturnType<typeof chartScale>; format?: (n: number) => string;
  under?: { at: number; text: React.ReactNode }[]; reader?: ReturnType<typeof useReader>; say?: string; children?: React.ReactNode;
}) {
  return (
    <div className="ami-plot">
      <ChartStyle />
      {scale && format && <div className="ami-plot__y" style={{ height }} aria-hidden="true">{scale.ticks.map((t) => <span key={t} style={{ top: `${scale.y(t)}%` }}>{format(t)}</span>)}</div>}
      <div className="ami-plot__area" style={{ height }} role="group" aria-label={name} {...reader?.bind}>
        {scale && format && scale.ticks.map((t) => <hr key={t} aria-hidden="true" data-zero={t === 0 || undefined} style={{ top: `${scale.y(t)}%` }} />)}
        {children}
        {reader && <span className="ami-sr" aria-live="polite">{reader.keyed && reader.at !== null ? say : ""}</span>}
      </div>
      {under.length > 0 && (
        <div className="ami-plot__x" aria-hidden="true">
          {under.map((u, i) => i === 0 || i === under.length - 1
            // Centred on its mark where there is room, else flush with the plot's edge
            ? <span key={i} data-edge="" style={{ [u.at > 0.5 ? "right" : "left"]: 0, width: `${2 * Math.min(u.at, 1 - u.at) * 100}%` }}>{u.text}</span>
            : <span key={i} style={{ left: `${u.at * 100}%` }}>{u.text}</span>)}
        </div>
      )}
    </div>
  );
}

/** Every number as a table, for screen readers. */
function ChartValues({ caption, head, rows }: { caption: string; head: string[]; rows: Array<Array<React.ReactNode>> }) {
  return (
    <div className="ami-sr">
      <table>
        <caption>{caption}</caption>
        <thead><tr>{head.map((h, i) => <th key={i} scope="col">{h}</th>)}</tr></thead>
        <tbody>{rows.map((r, i) => <tr key={i}>{r.map((c, j) => (j ? <td key={j}>{c}</td> : <th key={j} scope="row">{c}</th>))}</tr>)}</tbody>
      </table>
    </div>
  );
}

/** An SVG path through the values, broken where one is missing. x and y in percent. */
function chartLine(values: Array<number | null | undefined>, x: (i: number) => number, y: (n: number) => number) {
  let pen = false;
  return values.map((v, i) => {
    if (!real(v)) { pen = false; return ""; }
    const point = `${pen ? "L" : "M"}${+x(i).toFixed(3)} ${+y(v).toFixed(3)}`;
    const alone = !pen && !real(values[i + 1]);
    pen = true;
    return alone ? `${point}h0.01` : point;
  }).join("");
}

/** Eases chart lines (or rows of bars) to their new places, also between ranges of different length. Values in percent. */
function useGlide(to: Array<Array<number | null>>, ms = 500) {
  // The old shape, read at as many points as the new one has
  const fit = (from: typeof to) => to.map((line, s) => line.map((v, i) => {
    const old = (from[s] ?? []).filter(real);
    if (v === null || !old.length) return v;
    const at = line.length > 1 ? (i / (line.length - 1)) * (old.length - 1) : 0;
    const low = old[Math.floor(at)];
    return low + (old[Math.ceil(at)] - low) * (at % 1);
  }));
  const key = JSON.stringify(to);
  const [now, setNow] = React.useState({ key, lines: to });
  const last = React.useRef(to);
  React.useEffect(() => {
    const from = fit(last.current);
    const show = (lines: typeof to) => { last.current = lines; setNow({ key, lines }); };
    const quiet = !window.matchMedia || window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (quiet || JSON.stringify(from) === key) return show(to);
    let frame = 0;
    const start = performance.now();
    const step = (time: number) => {
      const t = Math.min(1, Math.max(0, (time - start) / ms));
      const eased = 1 - (1 - t) ** 3;
      show(t === 1 ? to : to.map((line, s) => line.map((v, i) => { const a = from[s][i]; return v === null || a === null ? v : a + (v - a) * eased; })));
      if (t < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `key` stands for `to`
  }, [key, ms]);
  // Right after new data comes in, still the old shape
  const lines = now.key === key ? now.lines : fit(now.lines);
  return { lines, easing: JSON.stringify(lines) !== key };
}

function ChartLegend({ items }: { items: ChartKey[] }) {
  return (
    <ul className="ami-legend">
      {items.map((it, i) => <li key={i}><i data-shape={it.shape ?? "line"} style={{ color: it.color }} />{it.label}</li>)}
    </ul>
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
/* amami:end */

const DAY = 1440;
const SNAP = 15;
const EVERY = 5;
const POINTS = DAY / EVERY + 1;
const wrap = (n: number) => ((n % DAY) + DAY) % DAY;
const amount = (n: number | undefined, or: number) => (real(n) && n >= 0 ? n : or);
const clock = (minutes: number) => { const m = Math.round(wrap(minutes)); return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`; };
const lasting = (m: number) => (m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ""}`);

/** What the maths uses: `pos` counts from the start of the window. */
type Job = { run: PlannedRun; pos: number; peak: number; rise: number; half: number; color: string; locked: boolean };

/** An S-shaped climb to the peak, then a tail that halves. */
function loadAt(job: Job, t: number, pos = job.pos) {
  const since = t - pos;
  if (since < 0) return 0;
  if (since >= job.rise) return job.peak * 0.5 ** ((since - job.rise) / job.half);
  const p = since / job.rise;
  return job.peak * p * p * (3 - 2 * p);
}
const curve = (job: Job, pos = job.pos) => Array.from({ length: POINTS }, (_, i) => loadAt(job, i * EVERY, pos));
const sumUp = (jobs: Job[]) => {
  const out = new Array<number>(POINTS).fill(0);
  for (const j of jobs) curve(j).forEach((v, i) => { out[i] += v; });
  return out;
};
/** The last start that still reaches the peak and half the way down today */
const latest = (job: Job) => Math.max(0, Math.floor((DAY - job.rise - job.half) / SNAP) * SNAP);

/** The start with the lowest total peak. Everything up to `good` counts as good enough, and then the nearest start wins. */
function bestStart(job: Job, others: number[], from: number, good: number) {
  let best = { pos: job.pos, peak: Infinity };
  for (let pos = from; pos <= Math.max(from, latest(job)); pos += SNAP) {
    const peak = curve(job, pos).reduce((m, v, i) => Math.max(m, v + others[i]), good);
    if (peak < best.peak - 0.5 || (peak < best.peak + 0.5 && Math.abs(pos - job.pos) < Math.abs(best.pos - job.pos))) best = { pos, peak: Math.min(peak, best.peak) };
  }
  return best;
}

export function RateLimitPlanner({
  runs, defaultRuns = [], onRunsChange, limit, buffer = 0.8, startHour = 6, checkpoint, now, actual, today = "weekdays",
  selected, onSelectedChange, title = "Rate limit", className,
}: RateLimitPlannerProps) {
  const id = React.useId();
  const root = React.useRef<HTMLElement>(null);
  const rows = React.useRef<HTMLUListElement>(null);
  const drag = React.useRef<{ id: string; x: number; pos: number; width: number; moved: boolean } | null>(null);
  const focusNext = React.useRef<string | null>(null);
  const [dragging, setDragging] = React.useState<string | null>(null);
  const [editing, setEditing] = React.useState<string | null>(null);
  const [list, setList] = useControlled(runs, defaultRuns, onRunsChange);
  const [picked, setPicked] = useControlled<string>(selected, "", onSelectedChange);
  useSeen(root);
  useMorph(rows);
  useFlip(rows);

  const start = wrap(amount(startHour, 6) * 60);
  const nowPos = real(now) ? wrap(now - start) : null;
  const first = nowPos === null ? 0 : Math.ceil(nowPos / SNAP) * SNAP;
  const jobs = list.filter((r) => (r.days ?? "daily") === "daily" || r.days === today).map((run, i): Job => {
    const pos = wrap(amount(run.at, 0) - start);
    return { run, pos, peak: amount(run.peak, 0), rise: Math.max(1, amount(run.rise, 30)), half: Math.max(1, amount(run.halfLife, 45)), color: run.color ?? series(i), locked: nowPos !== null && pos < nowPos };
  });
  const cap = amount(limit, 0);
  const plan = sumUp(jobs);
  // What was measured replaces the plan up to now
  const total = plan.map((v, i) => { const m = nowPos !== null && i * EVERY <= nowPos ? actual?.[i * EVERY] : undefined; return real(m) ? Math.max(0, m) : v; });
  const measured = nowPos !== null && !!actual?.length;
  const peak = Math.max(0, ...total);
  const over = cap > 0 ? total.filter((v) => v > cap + 0.5).length * EVERY : 0;
  const near = cap > 0 && peak > cap * Math.min(1, amount(buffer, 0.8));
  const good = cap * Math.min(1, amount(buffer, 0.8));
  const calm = jobs.filter((j) => !j.locked).length < 2 || (cap > 0 && !near);
  const state = !cap ? "No limit set" : over ? `Over the limit for ${lasting(over)}` : near ? "Close to the limit" : "Under the limit";

  const active = jobs.find((j) => j.run.id === picked) ?? jobs[0];
  const without = (job: Job) => sumUp(jobs.filter((j) => j !== job));
  const move = (job: Job, pos: number) => {
    if (job.locked) return;
    const next = Math.max(first, Math.min(Math.max(latest(job), job.pos), pos));
    if (next !== job.pos) setList(list.map((r) => (r === job.run ? { ...r, at: wrap(start + next) } : r)));
  };
  const change = (run: PlannedRun, patch: Partial<PlannedRun>) => setList(list.map((r) => (r === run ? { ...r, ...patch } : r)));

  const spread = () => {
    if (calm) return;
    const free = jobs.filter((j) => !j.locked).sort((a, b) => b.peak - a.peak);
    const fixed = jobs.filter((j) => j.locked);
    // Biggest first, each where it adds least; a second pass lets the first ones settle
    let placed: Job[] = [];
    for (const job of free) placed.push({ ...job, pos: bestStart(job, sumUp([...fixed, ...placed]), first, good).pos });
    placed = placed.map((job, i) => ({ ...job, pos: bestStart(job, sumUp([...fixed, ...placed.filter((_, k) => k !== i)]), first, good).pos }));
    if (Math.max(...sumUp([...fixed, ...placed])) >= Math.max(...plan) - 0.5) return;
    setList(list.map((r) => { const p = placed.find((j) => j.run === r); return p ? { ...r, at: wrap(start + p.pos) } : r; }));
  };
  const add = () => {
    let n = list.length + 1;
    while (list.some((r) => r.id === `run-${n}`)) n++;
    const run: PlannedRun = { id: `run-${n}`, name: "New run", at: 0, peak: Math.round((cap || 100_000) / 5), rise: 30, halfLife: 45 };
    const job: Job = { run, pos: first, peak: run.peak, rise: 30, half: 45, color: "", locked: false };
    setList([...list, { ...run, at: wrap(start + bestStart(job, plan, first, good).pos) }]);
    setPicked(run.id);
    setEditing(run.id);
  };
  const remove = (job: Job) => {
    const i = jobs.indexOf(job);
    const next = jobs[i + 1] ?? jobs[i - 1];
    focusNext.current = next ? `bar-${next.run.id}` : "add";
    setList(list.filter((r) => r !== job.run));
    if (editing === job.run.id) setEditing(null);
    if (next) setPicked(next.run.id);
  };
  const close = (run: PlannedRun) => { focusNext.current = `edit-${run.id}`; setEditing(null); };
  React.useEffect(() => {
    if (!focusNext.current) return;
    const want = focusNext.current;
    focusNext.current = null;
    [...(root.current?.querySelectorAll<HTMLElement>("[data-key]") ?? [])].find((n) => n.dataset.key === want)?.focus();
  });

  const onKeyDown = (e: React.KeyboardEvent, job: Job) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const by = e.shiftKey ? 60 : SNAP;
    const keys: Record<string, () => void> = {
      ArrowLeft: () => move(job, job.pos - by), ArrowDown: () => move(job, job.pos - by),
      ArrowRight: () => move(job, job.pos + by), ArrowUp: () => move(job, job.pos + by),
      PageDown: () => move(job, job.pos - 60), PageUp: () => move(job, job.pos + 60),
      Home: () => move(job, first), End: () => move(job, latest(job)),
      Enter: () => { if (!e.repeat) setEditing(editing === job.run.id ? null : job.run.id); },
      Delete: () => { if (!e.repeat) remove(job); },
    };
    if (!keys[e.key]) return;
    e.preventDefault();
    keys[e.key]();
  };
  const onDown = (e: React.PointerEvent<HTMLElement>, job: Job) => {
    if (e.button !== 0) return;
    setPicked(job.run.id);
    if (job.locked) return;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    drag.current = { id: job.run.id, x: e.clientX, pos: job.pos, width: e.currentTarget.parentElement?.clientWidth || 1, moved: false };
  };
  const onMove = (e: React.PointerEvent, job: Job) => {
    const d = drag.current;
    if (d?.id !== job.run.id) return;
    const shift = e.clientX - d.x;
    if (!d.moved && Math.abs(shift) < 3) return;
    if (!d.moved) { d.moved = true; setDragging(job.run.id); }
    move(job, Math.round((d.pos + (shift / d.width) * DAY) / SNAP) * SNAP);
  };
  const onUp = () => { drag.current = null; setDragging(null); };

  // The chart: total, the picked run on its own, and the limit, all easing together
  const scale = chartScale(0, Math.max(peak, cap) * 1.02);
  const own = active ? curve(active) : [];
  const glide = useGlide([total.map(scale.y), own.map(scale.y), [scale.y(cap), scale.y(cap)]], 320);
  const x = (i: number) => (i / (POINTS - 1)) * 100;
  const line = glide.lines[0] as number[];
  const bar = glide.lines[2][0] ?? 0;
  const split = measured ? Math.min(POINTS - 1, Math.floor(nowPos! / EVERY)) : POINTS - 1;
  const reader = useReader({ count: jobs.length ? DAY / SNAP + 1 : 0 });
  const step = SNAP / EVERY;
  const read = (i: number) => jobs.filter((j) => loadAt(j, i * SNAP) > cap / 200 && loadAt(j, i * SNAP) >= 1);
  const spot = (minutes: number) => `${(minutes / DAY) * 100}%`;
  const check = checkpoint && real(checkpoint.at) ? wrap(checkpoint.at - start) : null;

  let advice: { pos: number; peak: number } | null = null;
  let story = "Add a run to plan the day.";
  if (active) {
    const top = Math.min(POINTS - 1, Math.round((active.pos + active.rise) / EVERY));
    const all = total[top];
    story = `${active.run.name} starts at ${clock(start + active.pos)} and peaks at ${short(active.peak)} at ${clock(start + active.pos + active.rise)}. Everything together then uses ${short(all)}${!cap ? "" : all > cap + 0.5 ? `, ${short(all - cap)} over the limit` : `, ${short(cap - all)} under the limit`}.`;
    if (!active.locked && near && dragging === null) {
      const best = bestStart(active, without(active), first, good);
      if (best.pos !== active.pos && best.peak < Math.max(...plan) - 0.5) advice = best;
    }
  }
  const still = check === null ? [] : jobs.filter((j) => loadAt(j, check) > j.peak * 0.05);

  return (
    <section ref={root} className={cx("ami ami-panel ami-rlp", className)} aria-label={title}>
      <Base />
      <MotionStyle />
      <PanelStyle />
      <SeriesStyle />
      <style href="ami-rlp-1" precedence="ami">{css}</style>
      <header className="ami-head">
        <h3>{title}</h3>
        <span>{cap ? `${short(cap)} tokens per minute` : ""}</span>
        <span className="ami-head__end"><button type="button" className="ami-btn" aria-disabled={calm} onClick={spread}>Spread out</button></span>
      </header>

      <div className="ami-rlp__chart">
        <p className="ami-rlp__top">
          <b><Roll text={short(peak)} /></b><span>at the peak</span>
          <span key={state} className="ami-rlp__state ami-swap"><Mark state={!cap ? "queued" : over ? "failed" : near ? "waiting" : "done"} />{state}</span>
        </p>
        <ChartPlot
          name="Tokens per minute over the day" height={148} scale={scale} format={short} reader={reader}
          under={[0, 0.25, 0.5, 0.75, 1].map((at) => ({ at, text: clock(start + at * DAY) }))}
          say={reader.at === null ? "" : `${clock(start + reader.at * SNAP)}: ${short(total[reader.at * step])} tokens per minute`}
        >
          {over > 0 && <div className="ami-rlp__wipe ami-wipe"><div className="ami-rlp__over" style={{ clipPath: `polygon(0% ${bar}%, ${line.map((v, i) => `${x(i).toFixed(2)}% ${Math.min(v, bar).toFixed(2)}%`).join(", ")}, 100% ${bar}%)` }} /></div>}
          <svg className="ami-wipe" data-easing={glide.easing || undefined} viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
            {active && <path d={chartLine(glide.lines[1], x, (v) => v)} stroke={active.color} strokeWidth={1.5} />}
            <path d={chartLine(line.slice(0, split + 1), x, (v) => v)} stroke="var(--ink)" />
            {measured && <path d={chartLine(line.slice(split), (i) => x(i + split), (v) => v)} stroke="var(--ink)" strokeDasharray="4 5" />}
          </svg>
          {cap > 0 && <span className="ami-rlp__limit" style={{ top: `${bar}%` }}><span>Limit</span></span>}
          {nowPos !== null && <span className="ami-rlp__at" data-now="" style={{ left: spot(nowPos) }}><span data-edge={nowPos > DAY * 0.8 || undefined}>Now</span></span>}
          {check !== null && <span className="ami-rlp__at" style={{ left: spot(check) }}><span data-edge={check > DAY * 0.5 || undefined}>{checkpoint!.label}</span></span>}
          {reader.at !== null && (
            <>
              <span className="ami-plot__guide" style={{ left: spot(reader.at * SNAP) }} />
              <span className="ami-plot__dot" style={{ left: spot(reader.at * SNAP), top: `${line[reader.at * step]}%`, background: "var(--ink)" }} />
              <ChartTip x={reader.at / (DAY / SNAP)} title={clock(start + reader.at * SNAP)} rows={[{ label: "All runs", value: short(total[reader.at * step]) }, ...read(reader.at).map((j) => ({ label: j.run.name, value: short(loadAt(j, reader.at! * SNAP)), color: j.color }))]} />
            </>
          )}
        </ChartPlot>
      </div>

      <ul ref={rows} className="ami-rlp__rows">
        {jobs.length === 0 && <li className="ami-rlp__none">No runs planned for today.</li>}
        {jobs.map((job, i) => {
          const { run } = job;
          const tail = Math.min(DAY - job.pos, job.rise + job.half * Math.log2(10));
          const open = editing === run.id;
          const at = clock(start + job.pos);
          return (
            <li key={run.id} className="ami-in" data-flip={run.id} data-on={active === job || undefined} style={{ "--i": i } as React.CSSProperties}>
              <p className="ami-rlp__name"><b title={run.name}>{run.name}</b><span>{at}, {short(job.peak)} peak{job.locked && ", started"}</span></p>
              <div className="ami-rlp__lane">
                <div
                  role="slider" tabIndex={0} data-key={`bar-${run.id}`} aria-label={`${run.name}, start`} aria-describedby={`${id}-story`}
                  aria-valuemin={job.locked ? job.pos : Math.min(first, job.pos)} aria-valuemax={Math.max(latest(job), job.pos)} aria-valuenow={job.pos} aria-valuetext={`${at}, peak ${short(job.peak)} tokens per minute`} aria-disabled={job.locked || undefined}
                  className="ami-rlp__bar" data-drag={dragging === run.id || undefined} style={{ left: spot(job.pos), width: `max(10px, ${spot(tail)})`, "--dye": job.color } as React.CSSProperties}
                  onPointerDown={(e) => onDown(e, job)} onPointerMove={(e) => onMove(e, job)} onPointerUp={onUp} onPointerCancel={onUp} onLostPointerCapture={onUp}
                  onFocus={() => { if (active !== job) setPicked(run.id); }} onKeyDown={(e) => onKeyDown(e, job)}
                ><span className="ami-grow-x" style={{ "--i": i * 2 } as React.CSSProperties} /></div>
              </div>
              <div className="ami-rlp__acts">
                <button type="button" className="ami-btn" data-kind="quiet" data-key={`edit-${run.id}`} aria-label={`Settings for ${run.name}`} aria-expanded={open} onClick={() => setEditing(open ? null : run.id)}><Icon name="more" /></button>
                <button type="button" className="ami-btn" data-kind="quiet" aria-label={`Remove ${run.name}`} onClick={() => remove(job)}><Icon name="x" size={14} /></button>
              </div>
              {open && (
                <div role="group" aria-label={`Settings for ${run.name}`} className="ami-card ami-rlp__edit ami-pop-in" onKeyDown={(e) => { if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); close(run); } }}>
                  <label>Name<input autoFocus className="ami-input" value={run.name} onChange={(e) => change(run, { name: e.target.value })} /></label>
                  <label>Start<input type="time" step={SNAP * 60} className="ami-input" value={at} disabled={job.locked} onChange={(e) => { const [h, m] = e.target.value.split(":").map(Number); if (real(h) && real(m)) move(job, wrap(h * 60 + m - start)); }} /></label>
                  <label>Peak, tokens per minute<input type="number" min={0} step={1000} className="ami-input" value={job.peak} onChange={(e) => change(run, { peak: Math.max(0, Number(e.target.value) || 0) })} /></label>
                  <label>Runs on<select className="ami-input" value={run.days ?? "daily"} onChange={(e) => change(run, { days: e.target.value as PlannedRun["days"] })}>
                    {([["daily", "Every day"], ["weekdays", "Weekdays"], ["weekend", "Weekends"]] as const).filter(([d]) => d === "daily" || d === today).map(([d, word]) => <option key={d} value={d}>{word}</option>)}
                  </select></label>
                  <button type="button" className="ami-btn" onClick={() => close(run)}>Done</button>
                </div>
              )}
            </li>
          );
        })}
        <li className="ami-rlp__add"><button type="button" className="ami-btn" data-kind="quiet" data-key="add" onClick={add}><Icon name="plus" size={14} />Add run</button></li>
      </ul>

      <footer className="ami-rlp__foot">
        <div>
          <p id={`${id}-story`} role="status">{story}</p>
          {check !== null && <p>At {clock(checkpoint!.at)}, {checkpoint!.label}: {still.length ? `${still.map((j) => j.run.name).join(", ")} still running` : "nothing is still running"}.</p>}
          {measured && <p>Measured so far peaks at {short(Math.max(0, ...total.slice(0, split + 1)))}, planned was {short(Math.max(0, ...plan.slice(0, split + 1)))}.</p>}
        </div>
        {advice && active && <button type="button" className="ami-btn ami-pop-in" onClick={() => move(active, advice.pos)}>Move to {clock(start + advice.pos)}</button>}
        <ChartLegend items={[
          ...(measured ? [{ label: "Measured", color: "var(--ink)" }, { label: "Planned", color: "var(--ink)", shape: "dash" as const }] : [{ label: "All runs", color: "var(--ink)" }]),
          ...(active ? [{ label: active.run.name, color: active.color }] : []),
        ]} />
      </footer>
      <ChartValues caption="Planned runs" head={["Run", "Start", "Peak, tokens per minute"]} rows={jobs.map((j) => [j.run.name, clock(start + j.pos), Math.round(j.peak).toLocaleString("en-US")])} />
    </section>
  );
}

const css = `
.ami-rlp { position: relative; container-type: inline-size; --left: 42px; --right: 0px; }
.ami-rlp__chart { padding: 14px 16px 4px; }
.ami-rlp__top { display: flex; flex-wrap: wrap; align-items: baseline; gap: 0 8px; margin-bottom: 8px; }
.ami-rlp__top b { font-size: 28px; font-weight: 600; line-height: 36px; letter-spacing: -0.04em; }
.ami-rlp__top > span { color: var(--muted); }
.ami-rlp__top > .ami-rlp__state { display: inline-flex; align-items: center; gap: 6px; margin-left: auto; color: var(--ink); }
/* The plot and the lanes under it share the same left and right edge */
.ami-rlp .ami-plot { grid-template-columns: var(--left) minmax(0, 1fr); padding-right: var(--right); }
.ami-rlp__wipe, .ami-rlp__over { position: absolute; inset: 0; }
.ami-rlp__over { background: repeating-linear-gradient(135deg, var(--bad) 0 1px, transparent 1px 5px); }
.ami-rlp__limit { position: absolute; left: 0; right: 0; border-top: 1px dashed var(--bad); pointer-events: none; }
.ami-rlp__limit span { position: absolute; left: 4px; bottom: 2px; color: var(--bad); font-size: 12px; line-height: 14px; }
.ami-rlp__at { position: absolute; top: 0; bottom: 0; border-left: 1px solid var(--strong); pointer-events: none; }
.ami-rlp__at[data-now] { border-color: var(--accent); }
.ami-rlp__at span { position: absolute; top: 3px; left: 5px; color: var(--muted); font-size: 12px; line-height: 14px; white-space: nowrap; }
.ami-rlp__at span[data-edge] { left: auto; right: 5px; }
.ami-rlp__rows { padding: 2px 16px 8px; }
.ami-rlp__rows > li { display: grid; grid-template: "name acts" auto "lane lane" auto "edit edit" auto / minmax(0, 1fr) auto; align-items: center; gap: 0 12px; padding: 6px 0; }
.ami-rlp__rows > li + li { border-top: 1px solid var(--line); }
.ami-rlp__name { grid-area: name; min-width: 0; line-height: 1.35; }
.ami-rlp__name > * { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ami-rlp__name b { font-weight: 500; }
.ami-rlp__name span { color: var(--muted); font-size: 12px; }
.ami-rlp__lane { grid-area: lane; position: relative; height: 30px; margin-left: var(--left); }
.ami-rlp__lane::before { content: ""; position: absolute; left: 0; right: 0; top: 50%; border-top: 1px solid var(--line); }
.ami-rlp__bar { position: absolute; top: 3px; bottom: 3px; border-radius: 6px; cursor: grab; touch-action: none; transition: left 320ms var(--ease); }
.ami-rlp__bar[data-drag] { cursor: grabbing; transition: none; }
.ami-rlp__bar[aria-disabled] { cursor: default; }
.ami-rlp__bar span { display: block; height: 100%; border: 1px solid var(--dye); border-left-width: 3px; border-radius: 6px; background: color-mix(in srgb, var(--dye) 14%, var(--surface)); }
.ami-rlp__bar:is(:hover, [data-drag]) span, .ami-rlp li[data-on] .ami-rlp__bar span { background: color-mix(in srgb, var(--dye) 32%, var(--surface)); }
.ami-rlp__bar[aria-disabled] span { border-style: dashed; border-left-style: solid; }
.ami-rlp__acts { grid-area: acts; display: flex; justify-content: flex-end; color: var(--muted); }
.ami-rlp__acts .ami-btn { min-height: 30px; padding: 0 7px; }
.ami-rlp__edit { grid-area: edit; display: grid; grid-template-columns: repeat(auto-fit, minmax(118px, 1fr)); align-items: end; gap: 10px 12px; margin: 6px 0 8px; padding: 12px; }
.ami-rlp__edit label { display: grid; gap: 4px; min-width: 0; color: var(--muted); font-size: 12px; }
.ami-rlp__edit .ami-input { min-width: 0; color: var(--ink); font-size: 14px; }
.ami-rlp__none { color: var(--muted); }
.ami-rlp__rows > .ami-rlp__add { display: block; padding-bottom: 0; }
.ami-rlp__add .ami-btn { margin-left: -8px; padding: 0 8px; }
.ami-rlp__foot { display: flex; flex-wrap: wrap; align-items: center; gap: 10px 16px; padding: 12px 16px 14px; border-top: 1px solid var(--line); }
.ami-rlp__foot > div { flex: 1 1 240px; min-width: 0; }
.ami-rlp__foot p { color: var(--body); }
.ami-rlp__foot p + p { margin-top: 2px; color: var(--muted); }
.ami-rlp__foot .ami-legend { flex-basis: 100%; }
@container (min-width: 560px) {
  .ami-rlp__chart, .ami-rlp__rows { --left: 172px; --right: 76px; }
  .ami-rlp__rows > li { grid-template: "name lane acts" auto "edit edit edit" auto / 160px minmax(0, 1fr) 64px; }
  .ami-rlp__lane { margin-left: 0; }
}
`;
