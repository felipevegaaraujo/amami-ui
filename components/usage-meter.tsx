"use client";

import * as React from "react";

/*
 * Usage Meter: how much of a plan is used, what it went into, the other limits and usage per
 * day. The button speaks up near the limit. Self-contained; MIT, amami-ui.
 */

export type UsageState = "ok" | "warn" | "limit";
export type UsagePart = { label: string; value: number; color?: string };
export type UsageLimit = {
  label: string;
  used: number;
  /** Left out or null means no limit */
  total?: number | null;
  unit?: string;
  decimals?: number;
};

export type UsageMeterProps = {
  /** Included in the plan */
  total: number;
  used: UsagePart[];
  limits?: UsageLimit[];
  periods?: { id: string; label: string }[];
  /** Pass the matching used, limits and daily with it */
  period?: string;
  defaultPeriod?: string;
  onPeriodChange?: (id: string) => void;
  resetAt?: Date | string | number;
  /** null for days still to come */
  daily?: { label: string; value: number | null }[];
  onUpgrade?: (state: UsageState) => void;
  title?: string;
  plan?: string;
  unit?: string;
  /** Share from which the meters warn */
  warnAt?: number;
  upgradeLabel?: string;
  topUpLabel?: string;
  className?: string;
};

/* amami:shared core mark controlled pick series panel real chart chartplot motion seen roll morph */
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

const amount = (n: unknown) => (real(n) && n > 0 ? n : 0);
const figure = (n: number, decimals = 0) => n.toLocaleString("en-US", { maximumFractionDigits: decimals });
const DAY = 86_400_000;

/** Whole days on the calendar until `at`, however long those days are, and the date in words. */
function untilReset(at: Date | string | number) {
  // A bare date means that day here, not midnight in London
  const day = typeof at === "string" ? at.match(/^(\d{4})-(\d\d)-(\d\d)$/) : null;
  const date = day ? new Date(+day[1], +day[2] - 1, +day[3]) : new Date(at);
  if (Number.isNaN(date.getTime())) return null;
  const today = new Date();
  const days = Math.round((Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) - Date.UTC(today.getFullYear(), today.getMonth(), today.getDate())) / DAY);
  const on = date.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" });
  return { on, text: days < 0 ? `Reset on ${date.toLocaleDateString("en-US", { month: "short", day: "numeric" })}` : days === 0 ? "Resets today" : days === 1 ? "Resets tomorrow" : `Resets in ${days} days` };
}

/** Slides the chosen option's pill over from where it last was. */
function usePill(group: React.RefObject<HTMLElement | null>, picked: string) {
  const last = React.useRef<{ x: number; w: number } | null>(null);
  React.useLayoutEffect(() => {
    const on = group.current?.querySelector<HTMLElement>('[aria-checked="true"]');
    if (!on) return;
    const [was, now] = [last.current, { x: on.offsetLeft, w: on.offsetWidth }];
    last.current = now;
    if (!was || was.x === now.x || !on.animate || !window.matchMedia || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    on.animate([{ transform: `translateX(${was.x - now.x}px) scaleX(${was.w / now.w})` }, { transform: "none" }], { duration: 260, easing: "cubic-bezier(0.2, 0.8, 0.2, 1)", pseudoElement: "::before" });
  }, [group, picked]);
}

/** A row that is no longer listed folds away where it stood instead of vanishing. */
function useFold(list: React.RefObject<HTMLElement | null>) {
  const last = React.useRef(new Map<string, { node: HTMLElement; x: number; y: number; w: number }>());
  React.useLayoutEffect(() => {
    const el = list.current;
    const now = new Map([...(el?.querySelectorAll<HTMLElement>("[data-flip]") ?? [])].map((node) => [node.dataset.flip!, { node, x: node.offsetLeft, y: node.offsetTop, w: node.offsetWidth }] as const));
    const still = !window.matchMedia || window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (el && !still) for (const [id, was] of last.current) {
      if (now.has(id)) continue;
      const ghost = was.node.cloneNode(true) as HTMLElement;
      ghost.className = "";
      ghost.removeAttribute("data-flip");
      ghost.removeAttribute("tabindex");
      ghost.setAttribute("aria-hidden", "true");
      ghost.style.cssText = `position: absolute; left: ${was.x}px; top: ${was.y}px; width: ${was.w}px; pointer-events: none; transform-origin: top;`;
      el.append(ghost);
      if (!ghost.animate) { ghost.remove(); continue; }
      const fold = ghost.animate([{ opacity: 1 }, { opacity: 0, transform: "scaleY(0)" }], { duration: 260, easing: "cubic-bezier(0.2, 0.8, 0.2, 1)" });
      fold.onfinish = fold.oncancel = () => ghost.remove();
    }
    last.current = now;
  });
}

export function UsageMeter({
  total, used, limits = [], periods = [], period, defaultPeriod, onPeriodChange, resetAt, daily = [], onUpgrade,
  title = "Usage", plan, unit = "credits", warnAt = 0.8, upgradeLabel = "Upgrade", topUpLabel = "Add credits", className,
}: UsageMeterProps) {
  const id = React.useId();
  const root = React.useRef<HTMLElement>(null);
  const list = React.useRef<HTMLUListElement>(null);
  const periodSwitch = React.useRef<HTMLDivElement>(null);
  const button = React.useRef<HTMLButtonElement>(null);
  const [picked, setPicked] = useControlled(period, defaultPeriod ?? periods[0]?.id ?? "", onPeriodChange);
  const [over, setOver] = React.useState<string | null>(null);
  // Each label keeps the colour it first had
  const seen = React.useRef(new Map<string, { slot: number; color: string }>());
  const parts = used.map((u) => {
    const slot = seen.current.get(u.label)?.slot ?? seen.current.size;
    const color = u.color ?? series(slot);
    seen.current.set(u.label, { slot, color });
    return { ...u, value: amount(u.value), color };
  });
  const sum = parts.reduce((n, p) => n + p.value, 0);
  const plenty = amount(total);
  const stateOf = (n: number, of: number): UsageState => (n >= of ? "limit" : n / of >= warnAt ? "warn" : "ok");
  const state = stateOf(sum, plenty);
  const full = Math.max(plenty, sum, 1);
  const reset = resetAt === undefined ? null : untilReset(resetAt);
  const top = Math.max(0, ...daily.map((d) => amount(d.value)));
  const bar = useReader({ count: parts.length, value: over === null ? null : parts.findIndex((p) => p.label === over), onChange: (i) => setOver(i === null ? null : parts[i].label) });
  const days = useReader({ count: top ? daily.length : 0, band: true });
  const part = parts.find((p) => p.label === over);
  const day = days.at === null ? undefined : daily[days.at];
  const dayText = day && (real(day.value) ? `${figure(day.value)} ${unit}` : "Still to come");

  useSeen(root);
  useMorph(root);
  useFold(list);
  usePill(periodSwitch, picked);
  // The button glides to its new label's width, with a nudge when room starts to run out
  const before = React.useRef({ state, width: 0 });
  React.useLayoutEffect(() => {
    const el = button.current;
    const was = before.current;
    before.current = { state, width: el?.offsetWidth ?? 0 };
    if (!el?.animate || was.state === state || !was.width || !window.matchMedia || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (was.width !== el.offsetWidth) el.animate([{ width: `${was.width}px` }, { width: `${el.offsetWidth}px` }], { duration: 260, easing: "cubic-bezier(0.2, 0.8, 0.2, 1)" });
    if (state !== "ok") el.animate([0, -3, 3, -2, 0].map((x) => ({ transform: `translateX(${x}px)` })), { duration: 380, delay: 200 });
  }, [state]);

  const onKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const at = periods.findIndex((p) => p.id === picked);
    const last = periods.length - 1;
    const to = { ArrowRight: at >= last ? 0 : at + 1, ArrowDown: at >= last ? 0 : at + 1, ArrowLeft: at <= 0 ? last : at - 1, ArrowUp: at <= 0 ? last : at - 1, Home: 0, End: last }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    setPicked(periods[to].id);
    e.currentTarget.querySelectorAll("button")[to].focus();
  };

  return (
    <section ref={root} className={cx("ami ami-panel ami-usage", className)} aria-labelledby={id}>
      <Base />
      <PanelStyle />
      <MotionStyle />
      <SeriesStyle />
      <ChartStyle />
      <style href="ami-usage-2" precedence="ami">{css}</style>
      <header className="ami-head">
        <h3 id={id}>{title}</h3>
        {plan && <span>{plan}</span>}
        {periods.length > 1 && (
          <div className="ami-head__end">
            <div ref={periodSwitch} className="ami-seg" role="radiogroup" aria-label="Period" onKeyDown={onKeyDown}>
              {periods.map((p, i) => {
                const on = p.id === picked;
                return <button key={p.id} type="button" role="radio" aria-checked={on} tabIndex={on || (i === 0 && !periods.some((q) => q.id === picked)) ? 0 : -1} onClick={() => setPicked(p.id)}>{p.label}</button>;
              })}
            </div>
          </div>
        )}
      </header>
      <div className="ami-usage__main">
        <p className="ami-usage__sum"><b><Roll text={figure(sum)} /></b> <span>of {figure(plenty)} {unit}</span></p>
        <div className="ami-usage__bar" role="group" aria-label="What it went into" {...bar.bind} onPointerDown={undefined} onPointerMove={undefined} onMouseDown={(e) => e.preventDefault()}>
          <div role="meter" aria-label={title} aria-valuemin={0} aria-valuemax={full} aria-valuenow={sum} aria-valuetext={`${figure(sum)} of ${figure(plenty)} ${unit}`}>
            <span className="ami-grow-x">
              {[...seen.current].map(([label, { color }]) => (
                <i key={label} data-quiet={(over !== null && over !== label) || undefined} style={{ width: `${((parts.find((p) => p.label === label)?.value ?? 0) / full) * 100}%`, background: color }} onPointerEnter={() => setOver(label)} />
              ))}
            </span>
          </div>
          <span className="ami-sr" aria-live="polite">{bar.keyed && part ? `${part.label}, ${figure(part.value)} ${unit}` : ""}</span>
        </div>
        {parts.length > 0 ? (
          <ul ref={list} className="ami-usage__parts" onPointerLeave={() => setOver(null)}>
            {parts.map((p) => (
              <li key={p.label} data-flip={p.label} data-over={over === p.label || undefined} onPointerEnter={() => setOver(p.label)}>
                <i style={{ background: p.color }} /><span title={p.label}>{p.label}</span><b><Roll text={figure(p.value)} /></b>
              </li>
            ))}
          </ul>
        ) : <p className="ami-usage__none">Nothing used in this period.</p>}
      </div>
      {daily.length > 0 && (
        <div className="ami-usage__days">
          <p><span>{day ? day.label : "Per day"}</span><span>{day ? dayText : top ? `Highest ${figure(top)}` : "No usage yet"}</span></p>
          <ChartPlot name={`${unit} per day`} height={44} reader={days} say={day ? `${day.label}: ${dayText}` : ""}>
            {daily.map((d, i) => (
              <span key={i} data-on={days.at === i || undefined} data-next={!real(d.value) || undefined} style={{ left: `${(i / daily.length) * 100}%`, width: `${100 / daily.length}%` }}>
                <i className="ami-grow-y" style={{ "--i": (i / daily.length) * 14, height: real(d.value) && top ? `max(1px, ${(amount(d.value) / top) * 100}%)` : 2 } as React.CSSProperties} />
              </span>
            ))}
          </ChartPlot>
        </div>
      )}
      {limits.length > 0 && (
        <ul className="ami-usage__limits">
          {limits.map((l) => {
            const n = amount(l.used);
            const of = real(l.total) ? Math.max(0, l.total) : null;
            const at = of === null ? "ok" : stateOf(n, of);
            const places = l.decimals ?? 1;
            const tail = l.unit ? ` ${l.unit}` : "";
            const text = of === null ? `${figure(n, places)}${tail}, no limit` : `${figure(n, places)} of ${figure(of, places)}${tail}`;
            return (
              <li key={l.label} data-state={at}>
                <span title={l.label}>{l.label}</span>
                <span>{text}{at !== "ok" && <em>{at === "limit" ? "Full" : "Nearly full"}</em>}</span>
                {of !== null && <div role="meter" aria-label={l.label} aria-valuemin={0} aria-valuemax={Math.max(of, n, 1)} aria-valuenow={n} aria-valuetext={text}><i className="ami-grow-x" style={{ width: `${of ? Math.min(100, (n / of) * 100) : 100}%` }} /></div>}
              </li>
            );
          })}
        </ul>
      )}
      <footer>
        <div>
          <p role="status">{state !== "ok" && <><span key={state} className="ami-usage__mark"><Mark state={state === "limit" ? "failed" : "waiting"} /></span>{state === "limit" ? `No ${unit} left` : `${figure(plenty - sum)} ${unit} left`}</>}</p>
          {reset && <p title={reset.on} suppressHydrationWarning>{reset.text}</p>}
        </div>
        {onUpgrade && <button ref={button} type="button" className="ami-btn" data-kind={state === "ok" ? undefined : "primary"} onClick={() => onUpgrade(state)}>{state === "ok" ? upgradeLabel : topUpLabel}</button>}
      </footer>
    </section>
  );
}

const css = `
.ami-usage { max-width: 460px; container-type: inline-size; }
.ami-usage .ami-seg { isolation: isolate; }
.ami-usage .ami-seg button { position: relative; }
.ami-usage .ami-seg [aria-checked="true"] { border-color: transparent; background: none; }
.ami-usage .ami-seg [aria-checked="true"]::before { content: ""; position: absolute; z-index: -1; inset: -1px; border: 1px solid var(--line); border-radius: 6px; background: var(--surface); transform-origin: left; }
.ami-usage__mark { display: flex; animation: ami-usage-pop 320ms var(--ease) backwards; }
@keyframes ami-usage-pop { from { transform: scale(0); } 60% { transform: scale(1.25); } }
.ami-usage footer .ami-btn { transition: background-color 260ms, border-color 260ms, color 260ms; }
.ami-usage__main { padding: 14px 16px; }
.ami-usage__sum b { font-size: 28px; font-weight: 600; line-height: 36px; letter-spacing: -0.04em; }
.ami-usage__sum > span { margin-left: 3px; color: var(--muted); }
.ami-usage__bar { margin: 8px 0 10px; border-radius: 4px; }
.ami-usage__bar > div { height: 8px; border-radius: 4px; background: var(--fill); overflow: hidden; }
.ami-usage__bar > div > span { display: flex; height: 100%; }
.ami-usage__bar i { flex: none; border-right: 2px solid var(--surface); background-clip: padding-box; transition: width 700ms var(--ease), opacity 160ms; }
.ami-usage__bar i[style*="width: 0%"] { border-right-width: 0; }
.ami-usage__bar i[data-quiet] { opacity: 0.3; }
.ami-usage__parts { position: relative; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0 12px; margin: 0 -8px; }
.ami-usage__parts li { display: flex; align-items: center; gap: 9px; min-height: 28px; padding: 0 8px; border-radius: 6px; }
.ami-usage__parts li[data-over] { background: var(--fill); }
.ami-usage__parts li > i { flex: none; width: 8px; height: 8px; border-radius: 2px; }
.ami-usage__parts li > span { min-width: 0; overflow: hidden; color: var(--body); text-overflow: ellipsis; white-space: nowrap; }
.ami-usage__parts b { margin-left: auto; font-weight: 500; }
.ami-usage__none { color: var(--muted); }
.ami-usage__days { padding: 12px 16px 14px; border-top: 1px solid var(--line); }
.ami-usage__days > p { display: flex; justify-content: space-between; gap: 12px; color: var(--muted); font-size: 12px; }
.ami-usage__days .ami-plot { padding-right: 0; }
.ami-usage__days .ami-plot__area > span:not(.ami-sr) { position: absolute; top: 0; bottom: 0; display: flex; align-items: flex-end; padding: 0 1px; }
.ami-usage__days i { flex: 1; border-radius: 2px 2px 0 0; background: var(--c0); transition: height 320ms var(--ease); }
.ami-usage__days [data-next] i { background: var(--line); }
.ami-usage__days [data-on] i { background: var(--ink); }
.ami-usage__limits { display: grid; gap: 12px; padding: 14px 16px; border-top: 1px solid var(--line); }
.ami-usage__limits li { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 5px 12px; }
.ami-usage__limits li > span:first-child { overflow: hidden; color: var(--body); text-overflow: ellipsis; white-space: nowrap; }
.ami-usage__limits em { margin-left: 8px; color: var(--warn); font-style: normal; font-weight: 500; }
.ami-usage__limits [data-state="limit"] em { color: var(--bad); }
.ami-usage__limits div { grid-column: 1 / -1; height: 4px; border-radius: 2px; background: var(--fill); overflow: hidden; }
.ami-usage__limits div i { display: block; height: 100%; border-radius: 2px; background: var(--ink); transition: width 320ms var(--ease); }
.ami-usage__limits [data-state="warn"] div i { background: var(--warn); }
.ami-usage__limits [data-state="limit"] div i { background: var(--bad); }
.ami-usage footer { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 10px 10px 10px 16px; border-top: 1px solid var(--line); }
.ami-usage footer p { color: var(--muted); }
.ami-usage footer [role="status"] { display: flex; align-items: center; gap: 7px; color: var(--ink); font-weight: 500; }
@container (max-width: 400px) { .ami-usage .ami-head__end { flex-basis: 100%; margin: 0 0 0 -4px; } }
@container (max-width: 340px) { .ami-usage__parts { grid-template-columns: minmax(0, 1fr); } }
@media (pointer: coarse) { .ami-usage__parts li { min-height: 36px; } }
`;
