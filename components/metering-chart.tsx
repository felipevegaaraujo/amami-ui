"use client";

import * as React from "react";

/*
 * Metering Chart: usage per day, with today's bar still counting. Each day can say what it
 * was made of. Self-contained; MIT, amami-ui.
 */

export type MeteringPart = { label: string; value: number; logo?: React.ReactNode };
export type MeteringDay = { label: string; value: number | null; breakdown?: MeteringPart[] };
export type MeteringTotal = { label: string; value: number; format?: (n: number) => string };

export type MeteringChartProps = {
  title: string;
  /** Oldest first; a missing value leaves an empty slot */
  data: MeteringDay[];
  totals?: MeteringTotal[];
  /** The span shown on the right, e.g. "Sep 1 to Sep 21" */
  period?: string;
  /** The last bar is today and still counting */
  live?: boolean;
  /** "Real-time" when live; empty for none */
  badge?: string;
  format?: (n: number) => string;
  /** Shorter numbers for the axis */
  axisFormat?: (n: number) => string;
  /** Height of the plot in px */
  height?: number;
  emptyText?: string;
  /** How many parts the readout lists before the rest fold into one */
  breakdownLimit?: number;
  otherLabel?: string;
  className?: string;
};

/* amami:shared core mark series panel real short chart charttip chartplot chartvalues chartglide motion seen roll */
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

/** Whole percentages that add up to exactly 100, largest first. */
function shares(parts: MeteringPart[], limit: number, other: string) {
  const sorted = parts.filter((p) => real(p.value) && p.value > 0).sort((a, b) => b.value - a.value);
  // Folding a single part would only hide its name
  const keep = sorted.length > limit + 1 ? sorted.slice(0, limit) : sorted;
  const rest = sorted.slice(keep.length).reduce((n, p) => n + p.value, 0);
  const list: MeteringPart[] = rest > 0 ? [...keep, { label: other, value: rest }] : keep;
  const sum = list.reduce((n, p) => n + p.value, 0);
  const exact = list.map((p) => (p.value / sum) * 100);
  const out = exact.map(Math.floor);
  const left = 100 - out.reduce((a, b) => a + b, 0);
  exact.map((e, i) => [e - out[i], i]).sort((a, b) => b[0] - a[0]).slice(0, left).forEach(([, i]) => out[i]++);
  return list.map((p, i) => ({ ...p, share: out[i] }));
}

export function MeteringChart({
  title, data, totals = [], period, live = false, badge = live ? "Real-time" : "", format = (n) => Math.round(n).toLocaleString("en-US"),
  axisFormat = short, height = 168, emptyText = "No usage yet", breakdownLimit = 4, otherLabel = "Other", className,
}: MeteringChartProps) {
  const id = React.useId();
  const root = React.useRef<HTMLElement>(null);
  useSeen(root);
  const count = data.length;
  const value = (d: MeteringDay) => (real(d.value) && d.value >= 0 ? d.value : null);
  const top = Math.max(0, ...data.map((d) => value(d) ?? 0));
  const empty = top === 0;
  const reader = useReader({ count: empty ? 0 : count, band: true });
  const scale = chartScale(0, top);
  const tops = useGlide([data.map((d) => { const v = value(d); return v === null ? null : 100 - scale.y(v); })]).lines[0];
  const at = reader.at;
  const day = at === null ? undefined : data[at];
  const parts = day?.breakdown ? shares(day.breakdown, Math.max(1, breakdownLimit), otherLabel) : [];
  const isNow = (i: number) => live && i === count - 1;
  const read = (i: number) => { const v = value(data[i]); return v === null ? "No data" : `${format(v)}${isNow(i) ? " so far" : ""}`; };
  const x = (i: number) => (i + 0.5) / count;

  return (
    <section ref={root} className={cx("ami ami-panel ami-meter", className)} aria-labelledby={id}>
      <Base />
      <PanelStyle />
      <SeriesStyle />
      <MotionStyle />
      <style href="ami-meter-2" precedence="ami">{css}</style>
      <header className="ami-head">
        <h3 id={id}>{title}</h3>
        {badge && <span className="ami-meter__badge">{live && <Mark state="running" />}{badge}</span>}
        {period && <span className="ami-meter__period">{period}</span>}
      </header>
      {totals.length > 0 && (
        <dl>{totals.map((t, i) => <div key={i}><dt>{t.label}</dt><dd>{real(t.value) ? <Roll text={(t.format ?? format)(t.value)} /> : "No data"}</dd></div>)}</dl>
      )}
      <div className="ami-meter__plot">
        <ChartPlot
          name={`${title} per day`} height={height} reader={reader} scale={empty ? undefined : scale} format={axisFormat}
          under={empty ? [] : [...new Set([0, Math.floor((count - 1) / 2), count - 1])].map((i) => ({ at: x(i), text: isNow(i) ? "Today" : data[i].label }))}
          say={day ? `${day.label}: ${read(at!)}${parts.length ? `. ${parts.map((p) => `${p.label} ${p.share}%`).join(", ")}` : ""}` : ""}
        >
          {empty && <p className="ami-plot__none">{emptyText}</p>}
          {!empty && data.map((d, i) => (
            <span key={i} className="ami-meter__slot" data-on={at === i || undefined} data-now={isNow(i) || undefined} data-plain={!live || undefined} style={{ left: `${(i / count) * 100}%`, width: `${100 / count}%` }}>
              {tops[i] !== null && <i className="ami-grow-y" style={{ "--i": (i / count) * 20, height: `${tops[i]}%` } as React.CSSProperties}>{isNow(i) && <span className="ami-meter__live ami-sheen" />}</i>}
            </span>
          ))}
          {day && (
            <ChartTip
              x={x(at!)} title={isNow(at!) ? `${day.label}, today` : day.label}
              rows={[{ label: isNow(at!) ? "So far" : "Used", value: value(day) === null ? "No data" : format(value(day)!) }, ...parts.map((p) => ({ label: <>{p.logo && <span className="ami-meter__logo">{p.logo}</span>}{p.label}</>, value: `${p.share}%` }))]}
            />
          )}
        </ChartPlot>
      </div>
      {!empty && <ChartValues caption={`${title} per day`} head={["Day", "Used"]} rows={data.map((d, i) => [d.label, read(i)])} />}
    </section>
  );
}

const css = `
.ami-meter { overflow: visible; position: relative; container-type: inline-size; }
.ami-meter__badge { display: inline-flex; align-items: center; gap: 6px; font-size: 12px; }
.ami-meter__period { margin-left: auto; padding-right: 6px; font-size: 12px; }
.ami-meter dl { display: flex; flex-wrap: wrap; gap: 8px 40px; padding: 14px 16px 0; }
.ami-meter dt { color: var(--muted); font-size: 12px; }
.ami-meter dd { font-size: 20px; font-weight: 600; line-height: 28px; letter-spacing: -0.03em; font-variant-numeric: normal; }
.ami-meter__plot { padding: 16px 12px 10px 16px; }
.ami-meter__slot { position: absolute; top: 0; bottom: 0; display: flex; align-items: flex-end; justify-content: center; padding: 0 1px; }
.ami-meter__slot[data-on] { background: var(--fill); }
.ami-meter__slot i { flex: 0 1 16px; min-width: 1px; border-radius: 3px 3px 0 0; background: var(--c0); overflow: hidden; }
.ami-meter__live { display: block; height: 100%; background: none; }
.ami-meter__live::after { opacity: 0.35; animation-duration: 2.6s; }
.ami-meter__slot[data-plain] i { background: var(--c1); }
.ami-meter__slot[data-now] i { background: var(--accent); }
.ami-meter__logo { display: inline-flex; vertical-align: -2px; margin-right: 6px; }
.ami-meter__logo svg { width: 12px; height: 12px; }
@container (max-width: 420px) { .ami-meter__period { flex-basis: 100%; margin: 0; } }
`;
