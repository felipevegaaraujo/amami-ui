"use client";

import * as React from "react";

/*
 * Token Forecast: what was used week by week, where it is heading, and what changed on the
 * way. The further out, the wider the range. Self-contained; MIT, amami-ui.
 */

export type ForecastPoint = {
  label: string;
  /** What was used; the last point with one is now */
  value?: number;
  /** What is expected */
  forecast?: number;
  /** The likely range; the possible one is drawn twice as wide */
  low?: number;
  high?: number;
  /** A label on the axis, e.g. where a month starts */
  tick?: string;
};
export type ForecastEvent = { /** Index of the point */ at: number; label: string; logo?: React.ReactNode };

export type TokenForecastProps = {
  title: string;
  points: ForecastPoint[];
  events?: ForecastEvent[];
  periods?: { id: string; label: string }[];
  period?: string;
  /** Pass the points for the period picked */
  onPeriodChange?: (id: string) => void;
  usedLabel?: string;
  forecastLabel?: string;
  likelyLabel?: string;
  possibleLabel?: string;
  unit?: string;
  format?: (n: number) => string;
  className?: string;
};

/* amami:shared core controlled width series panel real short chart charttip chartplot chartvalues chartline motion seen roll */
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

function useControlled<T>(value: T | undefined, initial: T, onChange?: (next: T) => void) {
  const [inner, setInner] = React.useState(initial);
  const set = (next: T) => {
    if (value === undefined) setInner(next);
    onChange?.(next);
  };
  return [value === undefined ? inner : value, set] as const;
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

const LANE = 30;

export function TokenForecast({
  title, points, events = [], periods = [], period, onPeriodChange, usedLabel = "This week", forecastLabel = "Forecast",
  likelyLabel = "Likely", possibleLabel = "Possible", unit = "tokens", format = short, className,
}: TokenForecastProps) {
  const id = React.useId();
  const root = React.useRef<HTMLElement>(null);
  useSeen(root);
  const plot = React.useRef<HTMLDivElement>(null);
  const width = useWidth(plot);
  const [picked, setPicked] = useControlled(period, periods[0]?.id ?? "", onPeriodChange);
  const [openEvent, setOpenEvent] = React.useState<number | null>(null);

  const count = points.length;
  const now = points.findLastIndex((p) => real(p.value));
  const spans = points.map((p, i) => {
    if (i <= now || !real(p.forecast)) return null;
    const low = Math.min(p.forecast, real(p.low) ? p.low : p.forecast);
    const high = Math.max(p.forecast, real(p.high) ? p.high : p.forecast);
    return { low, high, least: Math.max(0, 2 * low - p.forecast), most: 2 * high - p.forecast };
  });
  const top = Math.max(0, ...points.map((p) => (real(p.value) ? p.value : 0)), ...spans.map((s) => s?.most ?? 0));
  const empty = top === 0;
  const reader = useReader({ count: empty ? 0 : count });
  const scale = chartScale(0, top);
  const x = (i: number) => (count > 1 ? i / (count - 1) : 0.5) * 100;
  const start = now >= 0 ? points[now].value! : undefined;
  const ahead = points.map((p, i) => (i === now ? start : i > now ? p.forecast : undefined));
  const lastAhead = points.findLastIndex((p, i) => i > now && real(p.forecast));

  const fan = (from: "low" | "least", to: "high" | "most") => {
    const corners = spans.flatMap((s, i) => (s ? [{ i, lo: s[from], hi: s[to] }] : []));
    if (!corners.length) return "";
    if (start !== undefined) corners.unshift({ i: now, lo: start, hi: start });
    const at = (i: number, n: number) => `${x(i).toFixed(3)} ${scale.y(n).toFixed(3)}`;
    return `M${corners.map((c) => at(c.i, c.hi)).join("L")}L${corners.reverse().map((c) => at(c.i, c.lo)).join("L")}Z`;
  };

  // Labels sit beside their line where there is room, on as many lanes as it takes to keep them apart
  const wide = width >= 560;
  const ends: number[] = [];
  const marks = events.map((e, index) => ({ ...e, index })).filter((e) => Number.isInteger(e.at) && e.at >= 0 && e.at < count).sort((a, b) => a.at - b.at).map((e) => {
    const line = (x(e.at) / 100) * width;
    const size = wide ? Math.min(180, 40 + e.label.length * 7.2) : 24;
    const left = Math.max(-12, Math.min(line - 12, width + 5 - size));
    let lane = ends.findIndex((end) => end + 6 <= left);
    if (lane < 0) lane = ends.length;
    ends[lane] = left + size;
    const then = points[e.at].value;
    const growth = start !== undefined && real(then) && then > 0 && e.at < now ? Math.round(((start - then) / then) * 100) : null;
    const since = growth === null ? null : `${growth < 0 ? "down" : "up"} ${Math.abs(growth)}% since`;
    return { ...e, left, size, lane, since };
  });
  const lanes = ends.length;
  const shownEvent = marks.find((m) => m.index === openEvent);

  const readout = (i: number) => {
    const p = points[i];
    if (i <= now) return [{ label: i === now ? usedLabel : "Used", value: real(p.value) ? format(p.value) : "No data", color: "var(--c1)", shape: "line" as const }];
    const s = spans[i];
    if (!s) return [{ label: forecastLabel, value: "No data", color: "var(--c1)", shape: "dash" as const }];
    return [
      { label: forecastLabel, value: format(p.forecast!), color: "var(--c1)", shape: "dash" as const },
      ...(s.high > s.low ? [{ label: likelyLabel, value: `${format(s.low)} to ${format(s.high)}` }, { label: possibleLabel, value: `${format(s.least)} to ${format(s.most)}` }] : []),
    ];
  };
  const at = reader.at;
  const end = lastAhead >= 0 ? points[lastAhead] : undefined;
  const rise = end && start ? Math.round(((end.forecast! - start) / start) * 100) : undefined;
  const months = points.flatMap((p, i) => (p.tick ? [{ at: x(i) / 100, text: p.tick }] : []));

  return (
    <section ref={root} className={cx("ami ami-panel ami-ahead", className)} aria-labelledby={id}>
      <Base />
      <PanelStyle />
      <MotionStyle />
      <SeriesStyle />
      <style href="ami-ahead-2" precedence="ami">{css}</style>
      <header className="ami-head">
        <h3 id={id}>{title}</h3>
        {periods.length > 1 && (
          <div className="ami-head__end">
            <div className="ami-seg" role="group" aria-label="Period">
              {periods.map((p) => <button key={p.id} type="button" aria-pressed={p.id === picked} onClick={() => setPicked(p.id)}>{p.label}</button>)}
            </div>
          </div>
        )}
      </header>
      <dl>
        <div><dt>{usedLabel}</dt><dd>{start === undefined ? "None yet" : <><Roll text={format(start)} /> <span>{unit}</span></>}</dd></div>
        {end && <div><dt>{forecastLabel}, {end.label}</dt><dd><Roll text={format(end.forecast!)} /> <span>{unit}</span>{!!rise && <span>{rise > 0 ? "+" : "−"}{Math.abs(rise)}%</span>}</dd></div>}
      </dl>
      <div className="ami-ahead__plot">
        <ChartPlot
          name={`${title}, chart`} height={220 + lanes * LANE} reader={reader} format={format} under={empty ? [] : months}
          scale={empty ? undefined : { ...scale, y: (n) => ((lanes * LANE + (scale.y(n) / 100) * 220) / (220 + lanes * LANE)) * 100 }}
          say={at === null ? "" : `${points[at].label}: ${readout(at).map((r) => `${r.label} ${r.value}`).join(", ")}`}
        >
          {empty && <p className="ami-plot__none">Usage appears here after the first week.</p>}
          <div ref={plot} className="ami-ahead__marks" style={{ top: lanes * LANE }}>
            {/* A new period plays from the start: what was used first, then where it is heading */}
            {!empty && (
              <svg key={`ahead-${picked}`} className="ami-wipe" style={{ "--i": 7 } as React.CSSProperties} viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
                <path className="ami-ahead__possible" d={fan("least", "most")} />
                <path className="ami-ahead__likely" d={fan("low", "high")} />
                <path d={chartLine(ahead, x, scale.y)} stroke="var(--c1)" strokeDasharray="4 5" />
              </svg>
            )}
            {!empty && (
              <svg key={`used-${picked}`} className="ami-wipe" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
                <path d={chartLine(points.map((p, i) => (i <= now ? p.value : undefined)), x, scale.y)} stroke="var(--c1)" />
              </svg>
            )}
            {!empty && at !== null && !shownEvent && <span className="ami-plot__guide" style={{ left: `${x(at)}%` }} />}
            {!empty && [now, at].map((i, n) => {
              if (i === null || i < 0 || (n === 1 && i === now)) return null;
              const v = i <= now ? points[i].value : points[i].forecast;
              return real(v) && <span key={n ? "at" : `now-${picked}`} className={cx("ami-plot__dot", n === 0 && "ami-ahead__here")} style={{ left: `${x(i)}%`, top: `${scale.y(v)}%`, background: "var(--c1)" }} />;
            })}
            {at !== null && !shownEvent && <ChartTip x={x(at) / 100} title={points[at].label} rows={readout(at)} />}
          </div>
          {!empty && width > 0 && marks.map((m) => (
            <React.Fragment key={`${picked}-${m.index}`}>
              <span className="ami-ahead__line" style={{ left: `${x(m.at)}%`, top: m.lane * LANE + 24 }} />
              <button
                type="button" className="ami-ahead__event" style={{ "--i": (m.at / count) * 10, left: m.left, top: m.lane * LANE, width: wide ? undefined : 24, maxWidth: m.size } as React.CSSProperties}
                aria-label={[m.label, points[m.at].label, m.since && `usage ${m.since}`].filter(Boolean).join(", ")}
                onPointerEnter={() => setOpenEvent(m.index)} onPointerLeave={() => setOpenEvent(null)} onPointerMove={(e) => e.stopPropagation()}
                onFocus={() => setOpenEvent(m.index)} onBlur={() => setOpenEvent(null)} onClick={() => setOpenEvent(m.index)}
                onKeyDown={(e) => { if (e.key === "Escape" && openEvent !== null) { e.stopPropagation(); setOpenEvent(null); } }}
              >
                {(m.logo || !wide) && <span className="ami-ahead__logo" aria-hidden="true">{m.logo ?? m.label.slice(0, 1)}</span>}{wide && <span className="ami-ahead__what">{m.label}</span>}
              </button>
            </React.Fragment>
          ))}
          {shownEvent && (
            <div className="ami-ahead__card" style={{ top: (shownEvent.lane + 1) * LANE }}>
              <ChartTip under x={x(shownEvent.at) / 100} title={shownEvent.label} rows={[{ label: "When", value: points[shownEvent.at].label }, ...(shownEvent.since ? [{ label: "Usage", value: shownEvent.since }] : [])]} />
            </div>
          )}
        </ChartPlot>
      </div>
      {!empty && (
        <>
          <ul className="ami-legend">
            <li><i style={{ color: "var(--c1)" }} />Used</li>
            {lastAhead >= 0 && <li><i data-shape="dash" style={{ color: "var(--c1)" }} />{forecastLabel}</li>}
            {spans.some((s) => s && s.high > s.low) && <><li><i data-shape="box" className="ami-ahead__likely" />{likelyLabel}</li><li><i data-shape="box" className="ami-ahead__possible" />{possibleLabel}</li></>}
          </ul>
          <ChartValues caption={title} head={["Week", unit]} rows={points.map((p, i) => [p.label, readout(i).map((r) => `${r.label} ${r.value}`).join(", ")])} />
        </>
      )}
    </section>
  );
}

const css = `
.ami-ahead { position: relative; overflow: visible; }
.ami-ahead dl { display: flex; flex-wrap: wrap; gap: 8px 40px; padding: 14px 16px 6px; }
.ami-ahead dt { color: var(--muted); font-size: 12px; }
.ami-ahead dd { font-size: 20px; font-weight: 600; line-height: 28px; letter-spacing: -0.03em; font-variant-numeric: normal; }
.ami-ahead dd > span:not(.ami-roll) { margin-left: 2px; color: var(--muted); font-size: 14px; font-weight: 400; letter-spacing: 0; }
.ami-ahead dd > span:not(.ami-roll) ~ span { margin-left: 8px; }
.ami-ahead__plot { padding: 10px 12px 0 16px; }
.ami-ahead__marks { position: absolute; inset: 0; }
.ami-ahead__marks > svg { position: absolute; inset: 0; width: 100%; height: 100%; overflow: visible; fill: none; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; pointer-events: none; }
.ami-ahead__marks path { vector-effect: non-scaling-stroke; }
.ami-ahead__likely { fill: color-mix(in srgb, var(--c1) 24%, var(--surface)); color: color-mix(in srgb, var(--c1) 24%, var(--surface)); }
.ami-ahead__possible { fill: color-mix(in srgb, var(--c1) 10%, var(--surface)); color: color-mix(in srgb, var(--c1) 10%, var(--surface)); }
.ami-ahead__line { position: absolute; bottom: 0; width: 1px; background: var(--strong); pointer-events: none; }
.ami-ahead__event { position: absolute; display: flex; align-items: center; gap: 6px; height: 24px; padding: 0; border: 1px solid var(--strong); border-radius: 12px; background: var(--surface); font-size: 12px; font-weight: 500; white-space: nowrap; cursor: default; }
.ami-ahead__event { animation: ami-ahead-drop 480ms var(--ease) calc(300ms + var(--i) * 70ms) backwards; }
@keyframes ami-ahead-drop { from { opacity: 0; transform: translateY(-14px); } }
.ami-ahead__here { animation: ami-ahead-here 260ms var(--ease) 420ms backwards; }
@keyframes ami-ahead-here { from { opacity: 0; transform: scale(0.4); } }
.ami-ahead__here::after { content: ""; position: absolute; inset: 0; border-radius: 50%; background: inherit; animation: ami-ahead-pulse 2.4s ease-out infinite; }
@keyframes ami-ahead-pulse { from { opacity: 0.45; } 70%, to { opacity: 0; transform: scale(2.6); } }
[data-unseen] .ami-ahead__here::after, [data-unseen] :is(.ami-ahead__event, .ami-ahead__here) { animation-play-state: paused; }
.ami-ahead__event:hover { background: var(--fill); }
.ami-ahead__logo { display: grid; flex: none; place-items: center; width: 22px; height: 22px; }
.ami-ahead__logo svg { width: 12px; height: 12px; }
.ami-ahead__what { padding: 0 9px; overflow: hidden; text-overflow: ellipsis; }
.ami-ahead__card { position: absolute; z-index: 4; left: 0; right: 0; }
.ami-ahead > .ami-legend { padding: 8px 16px 14px; }
`;
