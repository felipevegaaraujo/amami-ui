"use client";

import * as React from "react";

/*
 * Model Usage: one bar per AI company, stacked by model, in tokens, cost or requests, with
 * what the usage went into below. Self-contained; MIT, amami-ui.
 */

export type UsageMetric = "tokens" | "cost" | "requests";
export type UsageAmounts = Partial<Record<UsageMetric, number>>;
export type UsageModel = {
  id: string;
  name: string;
  /** Cost in dollars */
  usage: UsageAmounts;
  /** What the usage went into, by kind */
  tasks?: Record<string, UsageAmounts>;
};
export type UsageCompany = { id: string; name: string; logo?: React.ReactNode; color?: string; models: UsageModel[] };

export type ModelUsageProps = {
  companies: UsageCompany[];
  /** One alone hides the switch */
  metrics?: UsageMetric[];
  defaultMetric?: UsageMetric;
  /** The period's name */
  title?: string;
  /** The period before; adds the change */
  previous?: UsageAmounts;
  /** What the period before is called */
  since?: string;
  /** Names and icons for your own task kinds */
  kinds?: Record<string, { label: string; icon?: React.ReactNode }>;
  className?: string;
};

/* amami:shared core pick series panel icon real short chart charttip chartplot chartvalues motion seen roll */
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

/** Colour for the i-th thing; a seventh and later share the neutral "other". */
const series = (i: number) => `var(--c${i >= 0 && i < 6 ? i + 1 : 0})`;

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
/* amami:end */

const METRICS: Record<UsageMetric, { label: string; unit: string }> = {
  tokens: { label: "Tokens", unit: " tokens" }, cost: { label: "Cost", unit: "" }, requests: { label: "Requests", unit: " requests" },
};
const KINDS: Record<string, { label: string; icon: keyof typeof ICONS }> = {
  search: { label: "Search", icon: "search" }, analyze: { label: "Analyze", icon: "filter" }, code: { label: "Code", icon: "branch" }, test: { label: "Test", icon: "check" },
  plan: { label: "Plan", icon: "clock" }, read: { label: "Read", icon: "file" }, write: { label: "Write", icon: "edit" }, check: { label: "Check", icon: "info" },
};
const SHADES = [100, 66, 42, 26];
const DEFAULT_METRICS: UsageMetric[] = ["tokens", "cost", "requests"];

const amount = (a: UsageAmounts | undefined, m: UsageMetric) => { const n = a?.[m]; return real(n) && n > 0 ? n : 0; };
const write = (n: number, m: UsageMetric) => (m !== "cost" ? short(n) : n > 0 && n < 0.01 ? "<$0.01" : n < 1000 ? `$${n.toFixed(n % 1 ? 2 : 0)}` : `$${short(n)}`);
const portion = (n: number, all: number) => (!all ? "0%" : n > 0 && n / all < 0.01 ? "<1%" : `${Math.round((n / all) * 100)}%`);

export function ModelUsage({
  companies, metrics = DEFAULT_METRICS, defaultMetric, title = "This week", previous, since = "last week", kinds = {}, className,
}: ModelUsageProps) {
  const id = React.useId();
  const root = React.useRef<HTMLElement>(null);
  useSeen(root);
  const [picked, setMetric] = React.useState<UsageMetric>(defaultMetric ?? metrics[0] ?? "tokens");
  const [open, setOpen] = React.useState<string | null>(null);
  const [stop, setStop] = React.useState(0);
  const nodes = React.useRef<Array<HTMLButtonElement | null>>([]);
  const metric = metrics.includes(picked) ? picked : metrics[0] ?? "tokens";

  // Models keep their order and shade when the measure changes
  const rows = companies.map((c, i) => {
    const color = c.color ?? series(i);
    const models = [...c.models].sort((a, b) => amount(b.usage, metrics[0] ?? "tokens") - amount(a.usage, metrics[0] ?? "tokens"))
      .map((m, j) => ({ ...m, n: amount(m.usage, metric), color: `color-mix(in srgb, ${color} ${SHADES[Math.min(j, SHADES.length - 1)]}%, var(--surface))` }));
    return { ...c, models, n: models.reduce((n, m) => n + m.n, 0) };
  });
  const total = rows.reduce((n, r) => n + r.n, 0);
  const scale = chartScale(0, Math.max(0, ...rows.map((r) => r.n)));
  const was = amount(previous, metric);
  const change = was ? Math.round(((total - was) / was) * 100) : undefined;
  const at = rows.findIndex((r) => r.id === open);
  const active = rows[at];
  const entry = Math.min(stop, rows.length - 1);

  // Every kind keeps its row, so pointing at a company only changes the numbers
  const tasks = new Map<string, number>();
  for (const [kind] of companies.flatMap((c) => c.models).flatMap((m) => Object.entries(m.tasks ?? {}).map(([k, a]) => [k, amount(a, metrics[0] ?? "tokens")] as const)).sort((a, b) => b[1] - a[1])) tasks.set(kind, 0);
  for (const m of (active ? [active] : rows).flatMap((r) => r.models)) for (const [kind, a] of Object.entries(m.tasks ?? {})) tasks.set(kind, (tasks.get(kind) ?? 0) + amount(a, metric));
  const spent = [...tasks.values()].reduce((a, b) => a + b, 0);
  const hasTasks = companies.some((c) => c.models.some((m) => m.tasks && Object.keys(m.tasks).length));

  const go = (e: React.KeyboardEvent, i: number) => {
    if (e.key === "Escape" && open) { e.stopPropagation(); return setOpen(null); }
    const to = { ArrowLeft: Math.max(0, i - 1), ArrowRight: Math.min(rows.length - 1, i + 1), Home: 0, End: rows.length - 1 }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    nodes.current[to]?.focus();
    setOpen(rows[to].id);
  };

  return (
    <section ref={root} className={cx("ami ami-panel ami-modeluse", className)} aria-labelledby={id}>
      <Base />
      <PanelStyle />
      <MotionStyle />
      <SeriesStyle />
      <style href="ami-modeluse-2" precedence="ami">{css}</style>
      <header>
        <div>
          <h3 id={id}>{title}</h3>
          <p><b><Roll text={write(total, metric)} /></b><span>{METRICS[metric].unit}</span></p>
          {change !== undefined && <p>{change === 0 ? "Same as" : `${change > 0 ? "+" : "−"}${Math.abs(change)}% since`} {since}</p>}
        </div>
        {metrics.length > 1 && (
          <div className="ami-seg" role="group" aria-label="Measure">
            {metrics.map((m) => <button key={m} type="button" aria-pressed={m === metric} onClick={() => setMetric(m)}>{METRICS[m].label}</button>)}
          </div>
        )}
      </header>
      <div className="ami-modeluse__plot" onPointerLeave={() => setOpen(null)}>
        <ChartPlot name={`${METRICS[metric].label} by company`} height={200} scale={total ? scale : undefined} format={(n) => (metric === "cost" ? `$${short(n)}` : short(n))}>
          {!total && <p className="ami-plot__none">No usage in this period</p>}
          {rows.map((r, i) => (
            <button
              key={r.id} type="button" className="ami-modeluse__bar" style={{ left: `${(i / rows.length) * 100}%`, width: `${100 / rows.length}%` }}
              ref={(n) => { nodes.current[i] = n; }} tabIndex={i === entry ? 0 : -1} data-quiet={(active && active.id !== r.id) || undefined}
              aria-label={`${r.name}, ${write(r.n, metric)}${METRICS[metric].unit}`} aria-describedby={open === r.id && r.n > 0 ? `${id}-say` : undefined}
              onPointerEnter={() => setOpen(r.id)} onFocus={() => { setStop(i); setOpen(r.id); }} onBlur={() => setOpen(null)} onClick={() => setOpen(r.id)} onKeyDown={(e) => go(e, i)}
            >
              <span className="ami-modeluse__stack ami-grow-y" style={{ "--i": i * 3 } as React.CSSProperties}>
                {[...r.models].reverse().map((m) => <i key={m.id} data-none={m.n === 0 || undefined} style={{ height: `${100 - scale.y(m.n)}%`, background: m.color }} />)}
              </span>
              <span className="ami-modeluse__name" title={r.name}>{r.logo && <span className="ami-modeluse__logo">{r.logo}</span>}<span>{r.name}</span></span>
            </button>
          ))}
          {active && active.n > 0 && (
            <>
              <ChartTip x={(at + 0.5) / rows.length} title={active.name} rows={active.models.map((m) => ({ label: m.name, value: `${write(m.n, metric)}, ${portion(m.n, active.n)}`, color: m.color, shape: "box" }))} />
              <span id={`${id}-say`} className="ami-sr">{active.models.map((m) => `${m.name} ${write(m.n, metric)}, ${portion(m.n, active.n)}`).join("; ")}</span>
            </>
          )}
        </ChartPlot>
      </div>
      {rows.length > 0 && <ChartValues caption={`${title}, ${METRICS[metric].label.toLowerCase()} by model`} head={["Model", "Company", METRICS[metric].label]} rows={rows.flatMap((r) => r.models.map((m) => [m.name, r.name, write(m.n, metric)]))} />}
      {hasTasks && (
        <div className="ami-modeluse__tasks">
          <h4 id={`${id}-tasks`}>What it went into <span>{active ? active.name : "All models"}</span></h4>
          {spent > 0 ? (
            <ul aria-labelledby={`${id}-tasks`}>
              {[...tasks].map(([kind, n], i) => (
                <li key={kind} className="ami-in" style={{ "--i": i } as React.CSSProperties}>
                  <span className="ami-modeluse__icon" aria-hidden="true">{kinds[kind]?.icon ?? (Object.hasOwn(KINDS, kind) ? <Icon name={KINDS[kind].icon} /> : <i />)}</span>
                  <span>{kinds[kind]?.label ?? (Object.hasOwn(KINDS, kind) ? KINDS[kind].label : kind)}</span>
                  <b><Roll text={write(n, metric)} /></b>
                  <span className="ami-modeluse__line" aria-hidden="true"><i style={{ width: `${spent ? (n / spent) * 100 : 0}%` }} /></span>
                </li>
              ))}
            </ul>
          ) : <p>No tasks recorded{active ? ` for ${active.name}` : ""}.</p>}
        </div>
      )}
    </section>
  );
}

const css = `
.ami-modeluse { position: relative; container-type: inline-size; overflow: visible; }
.ami-modeluse > header { display: flex; flex-wrap: wrap; align-items: flex-start; justify-content: space-between; gap: 10px 16px; padding: 14px 16px 4px; }
.ami-modeluse h3 { font-size: 14px; font-weight: 500; color: var(--body); }
.ami-modeluse > header p { color: var(--muted); }
.ami-modeluse > header b { font-size: 28px; font-weight: 600; line-height: 36px; letter-spacing: -0.04em; color: var(--ink); }
.ami-modeluse__plot { padding: 8px 12px 0 16px; }
.ami-modeluse__plot .ami-plot { padding-bottom: 38px; }
.ami-modeluse__bar { position: absolute; top: 0; bottom: -34px; display: flex; flex-direction: column; padding: 0; border: 0; border-radius: 6px; background: none; cursor: default; }
.ami-modeluse__stack { display: flex; flex: 1; flex-direction: column; justify-content: flex-end; width: min(24px, 60%); min-height: 0; margin: 0 auto; transition: opacity 160ms; }
.ami-modeluse__bar[data-quiet] .ami-modeluse__stack { opacity: 0.35; }
.ami-modeluse__stack i { flex: none; border-top: 2px solid var(--surface); transition: height 600ms var(--ease); }
.ami-modeluse__stack i[data-none] { border: 0; }
.ami-modeluse__stack i:first-child { border-top: 0; border-radius: 3px 3px 0 0; }
.ami-modeluse__name { display: flex; align-items: center; justify-content: center; gap: 6px; flex: none; height: 34px; padding: 0 4px; color: var(--body); font-size: 12px; }
.ami-modeluse__name > span:last-child { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ami-modeluse__logo { display: flex; flex: none; }
.ami-modeluse__logo svg { width: 14px; height: 14px; }
.ami-modeluse__tasks { padding: 14px 16px 16px; border-top: 1px solid var(--line); }
.ami-modeluse__tasks h4 { margin-bottom: 8px; font-size: 14px; font-weight: 500; }
.ami-modeluse__tasks h4 span { margin-left: 6px; color: var(--muted); font-weight: 400; }
.ami-modeluse__tasks p { color: var(--muted); }
.ami-modeluse__tasks ul { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px 32px; }
.ami-modeluse__tasks li { display: grid; grid-template-columns: 16px minmax(0, 1fr) auto; gap: 3px 9px; align-items: center; }
.ami-modeluse__tasks li > span:nth-child(2) { overflow: hidden; color: var(--body); text-overflow: ellipsis; white-space: nowrap; }
.ami-modeluse__tasks b { font-weight: 500; }
.ami-modeluse__icon { display: grid; place-items: center; color: var(--muted); }
.ami-modeluse__icon > i { width: 8px; height: 8px; border-radius: 2px; background: var(--c0); }
.ami-modeluse__line { grid-column: 2 / -1; height: 3px; border-radius: 2px; background: var(--fill); }
.ami-modeluse__line i { display: block; height: 100%; border-radius: 2px; background: var(--ink); transition: width 600ms var(--ease); }
@container (max-width: 420px) { .ami-modeluse__tasks ul { grid-template-columns: minmax(0, 1fr); } .ami-modeluse__logo + span { display: none; } }
`;
