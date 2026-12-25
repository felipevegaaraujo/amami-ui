"use client";

import * as React from "react";

/*
 * Breakdown Chart: a set of records split two ways. Pick what to count, what each bar is and
 * what the bars are split by; the table under them repeats every number. Self-contained; MIT, amami-ui.
 */

export type BreakdownRecord = Record<string, unknown>;
export type Dimension = {
  key: string;
  label: string;
  /** In the order to show them; values found only in the records follow */
  values: string[];
  colors?: Record<string, string>;
  icons?: Record<string, React.ReactNode>;
};
export type Measure = {
  key: string;
  label: string;
  /** e.g. "tasks" */
  unit?: string;
  /** The field to sum; records are counted without one */
  field?: string;
};

export type BreakdownChartProps = {
  records: BreakdownRecord[];
  dimensions: Dimension[];
  measures: Measure[];
  title?: string;
  defaultMeasure?: string;
  /** Dimension along the bars */
  defaultSlice?: string;
  /** Dimension that splits the bars, or "none" */
  defaultSegment?: string;
  className?: string;
};

/* amami:shared core pick series panel real chart charttip motion seen roll morph */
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

const NONE = "none";
const count = (n: number) => n.toLocaleString("en-US", { maximumFractionDigits: 1 });
const nameOf = (r: BreakdownRecord, d: Dimension) => { const v = r[d.key]; return v === undefined || v === null || v === "" ? "Not set" : String(v); };

/** The listed values, then any others the records hold, so nothing is left out of a total. */
const valuesOf = (records: BreakdownRecord[], d: Dimension) => [...new Set([...d.values, ...records.map((r) => nameOf(r, d))])];

export function BreakdownChart({
  records, dimensions, measures, title = "Workload", defaultMeasure, defaultSlice, defaultSegment, className,
}: BreakdownChartProps) {
  const id = React.useId();
  const root = React.useRef<HTMLElement>(null);
  useSeen(root);
  useMorph(root);
  const [measureKey, setMeasure] = React.useState(defaultMeasure ?? measures[0]?.key);
  const [sliceKey, setSlice] = React.useState(defaultSlice ?? dimensions[0]?.key);
  const [segmentKey, setSegment] = React.useState(defaultSegment ?? dimensions.find((d) => d.key !== (defaultSlice ?? dimensions[0]?.key))?.key ?? NONE);
  const [hidden, setHidden] = React.useState<Record<string, string[]>>({});
  const [over, setOver] = React.useState<string | null>(null);

  const measure = measures.find((m) => m.key === measureKey) ?? measures[0];
  const slice = dimensions.find((d) => d.key === sliceKey) ?? dimensions[0];
  const segment = segmentKey === slice?.key ? undefined : dimensions.find((d) => d.key === segmentKey);
  const off = segment ? hidden[segment.key] ?? [] : [];
  const parts = segment
    ? valuesOf(records, segment).map((v, i) => ({ name: v, color: segment.colors?.[v] ?? series(i) }))
    : [{ name: measure?.label ?? "Records", color: series(0) }];
  const on = parts.filter((p) => !off.includes(p.name));

  const cells = new Map<string, Map<string, number>>();
  if (slice) for (const r of records) {
    const raw = measure?.field ? r[measure.field] : 1;
    const add = real(raw) ? Math.max(0, raw) : 0;
    const row = cells.get(nameOf(r, slice)) ?? new Map<string, number>();
    const col = segment ? nameOf(r, segment) : parts[0].name;
    cells.set(nameOf(r, slice), row.set(col, (row.get(col) ?? 0) + add));
  }
  const rows = (slice ? valuesOf(records, slice) : []).map((name) => {
    const values = on.map((p) => cells.get(name)?.get(p.name) ?? 0);
    return { name, values, total: values.reduce((a, b) => a + b, 0) };
  });
  const top = Math.max(0, ...rows.map((r) => r.total));
  const unit = measure?.unit ? ` ${measure.unit}` : "";

  // Picking what the other picker already shows swaps the two
  const pickSlice = (key: string) => { if (key === segmentKey) setSegment(slice!.key); setSlice(key); };
  const pickSegment = (key: string) => { if (key === slice?.key) setSlice(segment?.key ?? dimensions.find((d) => d.key !== key)?.key ?? key); setSegment(key); };
  const toggle = (name: string) => segment && setHidden({ ...hidden, [segment.key]: off.includes(name) ? off.filter((n) => n !== name) : [...off, name] });

  const picker = (label: string, value: string, set: (v: string) => void, options: { key: string; label: string }[]) => (
    <label>
      <span>{label}</span>
      <select className="ami-input" value={value} onChange={(e) => set(e.target.value)}>
        {options.map((o) => <option key={o.key} value={o.key}>{o.label}</option>)}
      </select>
    </label>
  );

  return (
    <section ref={root} className={cx("ami ami-panel ami-split", className)} aria-labelledby={id}>
      <Base />
      <PanelStyle />
      <MotionStyle />
      <SeriesStyle />
      <ChartStyle />
      <style href="ami-split-2" precedence="ami">{css}</style>
      <header className="ami-head"><h3 id={id}>{title}</h3></header>
      <div className="ami-split__pick">
        {measures.length > 1 && picker("Measure", measure.key, setMeasure, measures)}
        {dimensions.length > 1 && picker("Bars", slice.key, pickSlice, dimensions)}
        {dimensions.length > 1 && picker("Split by", segment?.key ?? NONE, pickSegment, [...dimensions, { key: NONE, label: "Nothing" }])}
      </div>
      {!rows.length || !records.length ? <p className="ami-split__none">Bars appear here once there are records.</p> : (
        <>
          <ul className="ami-split__bars">
            {/* Bars and parts keep their place in the list, so a new measure or split eases from the old one */}
            {rows.map((r, at) => (
              <li key={at} onPointerEnter={() => setOver(r.name)} onPointerLeave={() => setOver(null)}>
                <button
                  type="button" aria-describedby={over === r.name && segment ? `${id}-say` : undefined}
                  onFocus={() => setOver(r.name)} onBlur={() => setOver(null)} onClick={() => setOver(r.name)}
                  onKeyDown={(e) => { if (e.key === "Escape" && over) { e.stopPropagation(); setOver(null); } }}
                >
                  <span className="ami-split__name">{slice!.icons?.[r.name]}<span key={r.name} className="ami-swap" title={r.name}>{r.name}</span></span>
                  <span className="ami-sr">, </span>
                  <span className="ami-split__track ami-grow-x" style={{ "--i": at * 2 } as React.CSSProperties} data-quiet={(over !== null && over !== r.name) || undefined}>
                    {parts.map((p, i) => { const n = on.includes(p) ? r.values[on.indexOf(p)] : 0; return <i key={i} data-none={n === 0 || undefined} style={{ width: `${top ? (n / top) * 100 : 0}%`, background: p.color }} />; })}
                  </span>
                  <span className="ami-split__sum"><Roll text={count(r.total)} /><span className="ami-sr">{unit}</span></span>
                </button>
                {over === r.name && segment && r.total > 0 && (
                  <div className="ami-split__tip">
                    <ChartTip under x={r.total / top / 2} title={r.name} rows={on.map((p, i) => ({ label: p.name, value: count(r.values[i]), color: p.color, shape: "box" as const, n: r.values[i] })).filter((x) => x.n > 0)} />
                    <span id={`${id}-say`} className="ami-sr">{on.map((p, i) => `${p.name} ${count(r.values[i])}`).join(", ")}</span>
                  </div>
                )}
              </li>
            ))}
          </ul>
          {segment && (
            <div className="ami-split__keys" role="group" aria-label={`${segment.label} shown`}>
              {parts.map((p) => (
                <button key={p.name} type="button" aria-pressed={!off.includes(p.name)} onClick={() => toggle(p.name)}>
                  <i style={{ color: p.color }} />{segment.icons?.[p.name]}<span>{p.name}</span>
                </button>
              ))}
            </div>
          )}
          <div className="ami-split__table" role="region" aria-label={`${title}, all numbers`} tabIndex={0}>
            <table>
              <thead><tr><th scope="col">{slice!.label}</th>{segment && on.map((p) => <th key={p.name} scope="col">{p.name}</th>)}<th scope="col">{segment ? "Total" : measure?.label ?? "Records"}</th></tr></thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.name} data-over={over === r.name || undefined}>
                    <th scope="row">{r.name}</th>{segment && r.values.map((v, i) => <td key={i}>{count(v)}</td>)}<td>{count(r.total)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot><tr><th scope="row">All</th>{segment && on.map((p, i) => <td key={p.name}>{count(rows.reduce((n, r) => n + r.values[i], 0))}</td>)}<td>{count(rows.reduce((n, r) => n + r.total, 0))}</td></tr></tfoot>
            </table>
          </div>
        </>
      )}
    </section>
  );
}

const css = `
.ami-split { container-type: inline-size; overflow: visible; }
.ami-split__pick { display: grid; grid-template-columns: repeat(3, minmax(0, 200px)); gap: 10px; padding: 14px 16px 6px; }
.ami-split__pick span { display: block; margin-bottom: 4px; color: var(--muted); font-size: 12px; }
.ami-split__pick select { padding-right: 4px; text-overflow: ellipsis; }
.ami-split__bars { padding: 8px 8px 10px; }
.ami-split__bars li { position: relative; }
.ami-split__bars button { display: grid; grid-template-columns: 26% minmax(0, 1fr) 56px; align-items: center; width: 100%; min-height: 34px; padding: 0 8px; border: 0; border-radius: 6px; background: none; text-align: left; cursor: default; }
.ami-split__bars li:hover button, .ami-split__bars button:focus-visible { background: var(--fill); }
.ami-split__bars button:focus-visible { outline-offset: -2px; }
.ami-split__name { display: flex; align-items: center; gap: 7px; min-width: 0; padding-right: 12px; color: var(--body); }
.ami-split__name > span { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ami-split__track { display: flex; height: 16px; transition: opacity 160ms; }
.ami-split__track[data-quiet] { opacity: 0.45; }
.ami-split__track i { border-right: 2px solid var(--surface); background-clip: padding-box; transition: width 600ms var(--ease), background-color 300ms; }
@starting-style { .ami-split__track i { width: 0 !important; } }
.ami-split__track i[data-none] { border: 0; }
.ami-split__bars li:hover .ami-split__track i, .ami-split__bars button:focus-visible .ami-split__track i { border-color: var(--fill); }
.ami-split__track i:not(:has(~ i:not([data-none]))) { border-right: 0; border-radius: 0 3px 3px 0; }
.ami-split__sum { font-weight: 500; text-align: right; }
.ami-split__tip { position: absolute; z-index: 3; top: calc(100% + 2px); left: calc(26% + 6px); right: 64px; }
.ami-split__keys { display: flex; flex-wrap: wrap; gap: 2px; padding: 0 8px 12px; }
.ami-split__keys button { display: flex; align-items: center; gap: 7px; min-height: 28px; padding: 0 8px; border: 0; border-radius: 6px; background: none; color: var(--body); font-size: 12px; cursor: pointer; }
.ami-split__keys button:hover { background: var(--fill); }
.ami-split__keys i { width: 8px; height: 8px; border: 1.5px solid; border-radius: 2px; background: currentColor; }
.ami-split__keys [aria-pressed="false"] { color: var(--muted); text-decoration: line-through; }
.ami-split__keys [aria-pressed="false"] i { background: none; }
.ami-split__table { overflow-x: auto; border-top: 1px solid var(--line); }
.ami-split__table:focus-visible { outline-offset: -2px; }
.ami-split table { width: 100%; border-collapse: collapse; font-size: 12px; }
.ami-split :is(th, td) { padding: 7px 12px; font-weight: 400; text-align: right; white-space: nowrap; }
.ami-split :is(th, td):first-child { padding-left: 16px; text-align: left; }
.ami-split :is(th, td):last-child { padding-right: 16px; }
.ami-split thead th { color: var(--muted); }
.ami-split :is(tbody, tfoot) tr > * { border-top: 1px solid var(--line); }
.ami-split tbody th { color: var(--body); }
.ami-split :is(tbody td:last-child, tfoot tr > *) { font-weight: 500; }
.ami-split tbody tr { transition: background-color 160ms; }
.ami-split tbody tr[data-over] { background: var(--fill); }
.ami-split__none { padding: 28px 16px; color: var(--muted); text-align: center; }
@container (max-width: 420px) { .ami-split__pick { grid-template-columns: repeat(2, minmax(0, 1fr)); } .ami-split__bars button { grid-template-columns: 34% minmax(0, 1fr) 44px; } .ami-split__tip { left: calc(34% + 6px); right: 52px; } .ami-split :is(th, td) { padding-inline: 7px; } }
@media (pointer: coarse) { .ami-split__bars button, .ami-split__keys button { min-height: 40px; } }
`;
