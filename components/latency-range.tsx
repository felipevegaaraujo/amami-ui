"use client";

import * as React from "react";

/*
 * Latency Range: how fast an agent answered, hour by hour. Each bar runs from the typical answer
 * (p50) to the slow tail (p95), against a target. Self-contained; MIT, amami-ui.
 */

export type LatencyPoint = {
  /** Unique, e.g. "14" */
  label: string;
  /** In ms */
  p50: number;
  p95: number;
  runs?: number;
};

export type LatencyRangeProps = {
  /** Oldest first; the last one is now */
  points: LatencyPoint[];
  /** The p95 to stay under, in ms */
  target?: number;
  title?: string;
  icon?: React.ReactNode;
  actionLabel?: string;
  /** Shows the button on the right */
  onAction?: () => void;
  formatMs?: (ms: number) => string;
  className?: string;
};

/* amami:shared core width panel */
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
  .ami *, .ami *::before, .ami *::after { animation: none !important; transition: none !important; }
}
`;

/** Every component renders this first; React 19 keeps a single copy in <head>. */
function Base() {
  return <style href="ami-base-3" precedence="ami-base">{baseCss}</style>;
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
/* amami:end */

const TALL = 148;
const readable = (ms: number) => (ms < 999.5 ? `${Math.round(ms)}ms` : `${(ms / 1000).toFixed(ms < 99_950 ? 1 : 0)}s`);
const hour = (label: string) => (/^\d{1,2}$/.test(label) ? `${label.padStart(2, "0")}:00` : label);

const STEPS = [0.1, 0.2, 0.5, 1, 2, 5, 10, 15, 30, 60, 120, 300, 600, 1200, 1800, 3600, 7200, 14400, 43200, 86400];
/** A round range that holds `ms`, cut into at most `most` steps: the axis trace-waterfall uses. */
function axis(ms: number, most = 5) {
  const step = (STEPS.find((s) => ms <= s * 1000 * most) ?? Math.ceil(ms / most / 864e5) * 86400) * 1000;
  const count = Math.max(1, Math.ceil(ms / step));
  return { range: step * count, ticks: Array.from({ length: count + 1 }, (_, i) => i * step) };
}

export function LatencyRange({
  points, target, title = "Latency range", icon, actionLabel = "Open", onAction, formatMs = readable, className,
}: LatencyRangeProps) {
  const id = React.useId();
  const root = React.useRef<HTMLElement>(null);
  const width = useWidth(root) || 480;
  const [picked, setPicked] = React.useState<string | null>(null);

  const good = points
    .filter((p) => Number.isFinite(p.p50) && Number.isFinite(p.p95) && Math.min(p.p50, p.p95) >= 0)
    .map((p) => ({ ...p, p50: Math.min(p.p50, p.p95), p95: Math.max(p.p50, p.p95) }));
  const at = good.findIndex((p) => p.label === picked);
  const now = good.length - 1;
  const point = good[at < 0 ? now : at];
  const limit = target !== undefined && target > 0 ? target : undefined;

  // The scale fits the usual hours; one far outlier is cut at the top instead of flattening the rest
  const tails = good.map((p) => p.p95).sort((a, b) => a - b);
  const usual = tails[Math.floor((tails.length - 1) * 0.9)] ?? 0;
  const { range, ticks } = axis(Math.max(1, (tails[now] ?? 0) > usual * 1.6 ? usual * 1.15 : tails[now] ?? 0, (limit ?? 0) * 1.1), 4);
  const y = (ms: number) => TALL - (Math.min(ms, range) / range) * TALL;

  const plot = Math.max(60, width - 72);
  const slot = plot / Math.max(1, good.length);
  const bar = Math.max(2, Math.min(12, slot * 0.5));
  const room = Math.max(0, ...good.map((p) => p.label.length)) * 7 + 14;
  const every = Math.max(1, Math.ceil(room / slot));

  const over = (p: LatencyPoint) => limit !== undefined && p.p95 > limit;
  const say = (p: LatencyPoint) =>
    `${hour(p.label)}: p95 ${formatMs(p.p95)}, p50 ${formatMs(p.p50)}${p.runs !== undefined ? `, ${p.runs.toLocaleString("en")} runs` : ""}${over(p) ? ", above target" : ""}`;

  const onKeyDown = (e: React.KeyboardEvent) => {
    const from = at < 0 ? now : at;
    const to = { ArrowLeft: at < 0 ? now : from - 1, ArrowRight: from + 1, Home: 0, End: now }[e.key];
    if (e.key === "Escape") setPicked(null);
    if (to === undefined || !good.length || e.metaKey || e.ctrlKey || e.altKey) return;
    e.preventDefault();
    setPicked(good[Math.min(now, Math.max(0, to))].label);
  };
  const onPointerMove = (e: React.PointerEvent<HTMLElement>) => {
    const spot = Math.floor((e.clientX - e.currentTarget.getBoundingClientRect().left) / slot);
    if (good[spot]) setPicked(good[spot].label);
  };

  return (
    <section ref={root} className={cx("ami ami-panel ami-latency", className)} aria-label={title}>
      <Base />
      <PanelStyle />
      <style href="ami-latency-1" precedence="ami">{css}</style>
      <header className="ami-head">
        {icon && <span aria-hidden="true">{icon}</span>}
        <h3>{title}</h3>
        {onAction && <div className="ami-head__end"><button type="button" className="ami-btn" onClick={onAction}>{actionLabel}</button></div>}
      </header>
      {point ? (
        <>
          <div className="ami-latency__now">
            <p><b>{formatMs(point.p95)}</b> <span>p95 {at < 0 || at === now ? "now" : `at ${hour(point.label)}`}</span></p>
            <p>
              <span>{formatMs(point.p50)} typical</span>
              {point.runs !== undefined && <span>{point.runs.toLocaleString("en")} runs</span>}
              {limit !== undefined && (over(point) ? <span data-over="">{formatMs(point.p95 - limit)} above target</span> : <span>Under target</span>)}
            </p>
          </div>
          <div className="ami-latency__chart">
            <div className="ami-latency__scale" aria-hidden="true">
              {ticks.map((t) => <span key={t} style={{ top: y(t) }}>{t ? formatMs(t).replace(".0", "") : "0"}</span>)}
            </div>
            <div
              className="ami-latency__plot" role="group" tabIndex={0} aria-label="Answer time by hour" aria-describedby={`${id}-point`}
              onKeyDown={onKeyDown} onBlur={() => setPicked(null)} onPointerMove={onPointerMove} onPointerDown={onPointerMove} onPointerLeave={() => setPicked(null)}
            >
              <span id={`${id}-point`} className="ami-sr" aria-live="polite">{say(point)}</span>
              <div aria-hidden="true" className="ami-latency__bars" data-picked={at >= 0 || undefined}>
                {ticks.map((t) => <i key={t} className="ami-latency__line" style={{ top: y(t) }} />)}
                {limit !== undefined && <i className="ami-latency__target" style={{ top: y(limit) }} />}
                {good.map((p, i) => {
                  const split = over(p) ? Math.max(p.p50, limit!) : p.p95;
                  const x = (i + 0.5) * slot;
                  const cut = p.p95 > range;
                  return (
                    <span key={p.label} className="ami-latency__bar" data-now={i === now || undefined} data-on={i === at || undefined} style={{ left: x - bar / 2, width: bar }}>
                      {split > p.p50 && <i style={{ top: y(split), height: Math.max(2, y(p.p50) - y(split)) }} />}
                      {(over(p) || p.p50 === p.p95) && <i data-over={over(p) || undefined} style={{ top: y(p.p95) + (cut ? 4 : 0), height: Math.max(2, y(split) - y(p.p95) - (cut ? 4 : 0)) }} />}
                      {cut && <i data-over="" style={{ top: -2, height: 3 }} />}
                    </span>
                  );
                })}
                {good.map((p, i) => (now - i) % every === 0 && <span key={p.label} className="ami-latency__x" style={{ left: (i + 0.5) * slot }}>{p.label}</span>)}
              </div>
            </div>
          </div>
          <footer className="ami-latency__foot" aria-hidden="true">
            <span data-key="bar">p50 to p95</span><span data-key="now">Now</span>
            {limit !== undefined && <span data-key="target">Target {formatMs(limit)}</span>}
          </footer>
          <ul className="ami-sr" aria-label="All hours">{good.map((p) => <li key={p.label}>{say(p)}</li>)}</ul>
        </>
      ) : <p className="ami-latency__empty">Answer times show up here after the first runs.</p>}
    </section>
  );
}

const css = `
.ami-latency { position: relative; max-width: 640px; }
.ami-latency__now { display: flex; flex-wrap: wrap; align-items: baseline; justify-content: space-between; gap: 2px 20px; padding: 14px 16px 0; color: var(--muted); }
.ami-latency__now b { color: var(--ink); font-size: 30px; font-weight: 600; line-height: 36px; letter-spacing: -0.04em; }
.ami-latency__now p { display: flex; flex-wrap: wrap; align-items: baseline; gap: 0 14px; }
.ami-latency__now p:first-child { gap: 6px; }
.ami-latency__now [data-over] { color: var(--warn); }
.ami-latency__chart { display: grid; grid-template-columns: 36px minmax(0, 1fr); gap: 0 8px; padding: 18px 16px 0 12px; }
.ami-latency__scale { position: relative; }
.ami-latency__scale span { position: absolute; right: 0; transform: translateY(-50%); color: var(--muted); font-size: 12px; line-height: 16px; white-space: nowrap; }
.ami-latency__plot { position: relative; height: ${TALL + 26}px; border-radius: 4px; touch-action: pan-y; }
.ami-latency__line, .ami-latency__target { position: absolute; left: 0; right: 0; border-top: 1px solid var(--line); }
.ami-latency__target { border-top: 1px dashed var(--warn); }
.ami-latency__bar { position: absolute; top: 0; height: ${TALL}px; --dye: var(--strong); transition: left 320ms var(--ease); }
.ami-latency__bar[data-now] { --dye: var(--accent); }
.ami-latency__bar[data-on]:not([data-now]) { --dye: var(--ink); }
.ami-latency__bar i { position: absolute; left: 0; right: 0; border-radius: 1px; background: var(--dye); transition: top 320ms var(--ease), height 320ms var(--ease); }
.ami-latency__bar i[data-over] { background: var(--warn); }
.ami-latency__bar i[data-over]:first-child { border-radius: 1px; }
.ami-latency__bars[data-picked] .ami-latency__bar:not([data-on]) i[data-over] { background: color-mix(in srgb, var(--warn) 45%, var(--surface)); }
.ami-latency__x { position: absolute; top: ${TALL + 7}px; transform: translateX(-50%); color: var(--muted); font-size: 12px; line-height: 16px; white-space: nowrap; }
.ami-latency__foot { display: flex; flex-wrap: wrap; gap: 4px 18px; padding: 10px 16px 14px; color: var(--muted); font-size: 12px; }
.ami-latency__foot span::before { content: ""; display: inline-block; width: 5px; height: 11px; margin-right: 7px; border-radius: 1px; background: var(--strong); vertical-align: -1px; }
.ami-latency__foot [data-key="now"]::before { background: var(--accent); }
.ami-latency__foot [data-key="target"]::before { width: 12px; height: 0; border-top: 1px dashed var(--warn); border-radius: 0; background: none; vertical-align: 4px; }
.ami-latency__empty { padding: 20px 16px; color: var(--muted); }
`;
