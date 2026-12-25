"use client";

import * as React from "react";

/*
 * Trend Chart: values over time as a line, area, bars or sparkline, for any card or layout.
 * Point at it, tap it or use the arrow keys to read a point. Self-contained; MIT, amami-ui.
 */

export type TrendSeries = {
  label: string;
  /** One per label; null leaves a gap */
  values: (number | null)[];
  /** The next series colour when left out */
  color?: string;
  /** The period before: a dashed or paler neutral */
  previous?: boolean;
};

export type TrendChartProps = {
  labels: string[];
  /** Longer labels for the readout */
  tooltipLabels?: string[];
  series: TrendSeries[];
  variant?: "line" | "area" | "bar" | "sparkline";
  format?: (n: number) => string;
  /** Shorter numbers for the axis */
  axisFormat?: (n: number) => string;
  /** Height of the plot in px */
  height?: number;
  /** Values and dates, only the dates ("x"), or none */
  axis?: boolean | "x";
  tooltip?: boolean;
  /** Start the axis at zero. On by default, except for a sparkline; bars always do */
  zero?: boolean;
  /** The highlighted point; share it between charts so they move together */
  index?: number | null;
  onIndexChange?: (index: number | null) => void;
  /** Stays marked while nobody is reading the chart */
  defaultIndex?: number;
  /** Name for screen readers */
  label?: string;
  emptyText?: string;
  className?: string;
};

/* amami:shared core pick series panel real short chart charttip chartplot chartvalues chartline chartglide chartlegend motion seen */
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
/* amami:end */

export function TrendChart({
  labels, tooltipLabels, series: given, variant = "line", format = short, axisFormat = format, height, axis,
  tooltip = true, zero, index, onIndexChange, defaultIndex, label = "Chart", emptyText = "No data yet", className,
}: TrendChartProps) {
  const root = React.useRef<HTMLDivElement>(null);
  useSeen(root);
  const spark = variant === "sparkline";
  const bars = variant === "bar";
  const axes = axis ?? !spark;
  const count = labels.length;
  const numbers = given.flatMap((s) => s.values.slice(0, count)).filter(real);
  const empty = !numbers.some((n) => n !== 0);
  const reader = useReader({ count: empty ? 0 : count, band: bars, value: index, onChange: onIndexChange });

  // Colour belongs to the series' place among the current ones, so adding the period before changes nothing
  let turn = 0;
  const lines = given.map((s) => ({ ...s, color: s.color ?? (s.previous ? "var(--c0)" : series(turn++)) }));
  const shape = (s: TrendSeries) => (bars ? "box" : s.previous ? "dash" : "line") as ChartKey["shape"];
  const scale = chartScale(Math.min(...numbers, Infinity), Math.max(...numbers, -Infinity), bars || (zero ?? !spark));
  // A sparkline uses its whole height, without rounding to ticks
  const [low, high] = [Math.min(...numbers, zero ? 0 : Infinity), Math.max(...numbers, zero ? 0 : -Infinity)];
  const y = spark ? (n: number) => (high > low ? 100 - ((n - low) / (high - low)) * 100 : 50) : scale.y;
  const x = (i: number) => (bars ? (i + 0.5) / count : count > 1 ? i / (count - 1) : 0.5) * 100;
  const base = Math.max(0, Math.min(100, scale.y(0)));

  const heights = useGlide(lines.map((s) => labels.map((_, i) => { const v = s.values[i]; return real(v) ? y(v) : null; })));

  const rest = defaultIndex !== undefined && defaultIndex >= 0 && defaultIndex < count ? defaultIndex : null;
  const marked = reader.at ?? rest;
  const at = reader.at;
  const read = (s: TrendSeries, i: number) => { const v = s.values[i]; return real(v) ? format(v) : "No data"; };
  const under = axes && !empty ? [...new Set([0, Math.floor((count - 1) / 2), count - 1])].map((i) => ({ at: x(i) / 100, text: labels[i] })) : [];

  return (
    <div ref={root} className={cx("ami ami-trend", className)}>
      <Base />
      <PanelStyle />
      <SeriesStyle />
      <MotionStyle />
      <style href="ami-trend-2" precedence="ami">{css}</style>
      <ChartPlot
        name={label} height={height ?? (spark ? 40 : 152)} reader={reader} under={under}
        scale={empty ? undefined : scale} format={axes === true ? axisFormat : undefined}
        say={at === null ? "" : `${tooltipLabels?.[at] ?? labels[at]}: ${lines.map((s) => `${s.label} ${read(s, at)}`).join(", ")}`}
      >
        {empty && <p className="ami-plot__none">{emptyText}</p>}
        {!empty && marked !== null && !bars && <span className="ami-plot__guide" style={{ left: `${x(marked)}%` }} />}
        {!empty && bars && lines.length > 0 && Array.from({ length: count }, (_, i) => (
          <div key={i} className="ami-trend__slot" data-on={marked === i || undefined} style={{ left: `${(i / count) * 100}%`, width: `${100 / count}%`, padding: `0 ${12 / count}%` }}>
            {lines.map((s, j) => {
              const top = heights.lines[j][i] ?? base;
              const down = (s.values[i] ?? 0) < 0;
              return <i key={j} className="ami-grow-y" data-down={down || undefined} style={{ "--i": (i / count) * 16, transformOrigin: down ? "top" : undefined, background: s.color, top: `${Math.min(top, base)}%`, height: `${Math.abs(top - base)}%` } as React.CSSProperties} />;
            })}
          </div>
        ))}
        {!empty && !bars && (
          <svg key={variant} className="ami-wipe" data-easing={heights.easing || undefined} viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
            {variant === "area" && lines.map((s, i) => !s.previous && (
              runs(s.values.slice(0, count)).map(([from, to]) => (
                <path key={`${i}-${from}`} d={`${chartLine(heights.lines[i].slice(from, to + 1), (n) => x(from + n), (n) => n)}V${base}H${x(from)}Z`} fill={s.color} fillOpacity={0.1} stroke="none" />
              ))
            ))}
            {lines.map((s, i) => ({ ...s, i })).reverse().map((s) => <path key={s.i} d={chartLine(heights.lines[s.i], x, (n) => n)} stroke={s.color} strokeWidth={spark || s.previous ? 1.5 : 2} strokeDasharray={s.previous ? "5 5" : undefined} />)}
          </svg>
        )}
        {!empty && !bars && marked !== null && lines.map((s, i) => {
          const top = heights.lines[i][marked];
          return top !== null && <span key={i} className="ami-plot__dot" style={{ left: `${x(marked)}%`, top: `${top}%`, background: s.color }} />;
        })}
        {tooltip && at !== null && (
          <ChartTip x={x(at) / 100} title={tooltipLabels?.[at] ?? labels[at]} rows={lines.map((s) => ({ label: s.label, value: read(s, at), color: lines.length > 1 ? s.color : undefined, shape: shape(s) }))} />
        )}
      </ChartPlot>
      {!spark && !empty && lines.length > 1 && <ChartLegend items={lines.map((s) => ({ label: s.label, color: s.color, shape: shape(s) }))} />}
      {!empty && <ChartValues caption={label} head={["Date", ...lines.map((s) => s.label)]} rows={labels.map((l, i) => [tooltipLabels?.[i] ?? l, ...lines.map((s) => read(s, i))])} />}
    </div>
  );
}

/** First and last index of each unbroken stretch of numbers. */
function runs(values: (number | null)[]) {
  const out: [number, number][] = [];
  values.forEach((v, i) => {
    if (!real(v)) return;
    const last = out[out.length - 1];
    if (last && last[1] === i - 1) last[1] = i;
    else out.push([i, i]);
  });
  return out;
}

const css = `
.ami-trend { position: relative; display: grid; gap: 10px; width: 100%; min-width: 0; }
.ami-trend > * { min-width: 0; }
.ami-trend__slot { position: absolute; top: 0; bottom: 0; display: flex; justify-content: center; gap: 1px; }
.ami-trend__slot[data-on] { background: var(--fill); }
.ami-trend__slot i { position: relative; flex: 0 1 16px; min-width: 1px; border-radius: 3px 3px 0 0; }
.ami-trend__slot i[data-down] { border-radius: 0 0 3px 3px; }
`;
