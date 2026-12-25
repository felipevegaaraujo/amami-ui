"use client";

import * as React from "react";

/*
 * Agent Metro Map: every agent a line, every step a station. Lines meet where work is handed
 * over, a dot shows where each agent is now. Self-contained; MIT, amami-ui.
 */

export type MetroSide = "below" | "above" | "left" | "right";

export type MetroStation = {
  id: string;
  label: string;
  /** Its place on the grid: columns are steps, rows keep lines apart */
  col: number;
  row: number;
  /** Where the name should go; it moves when a line leaves on that side */
  labelSide?: MetroSide;
  status?: "waiting" | "failed";
  detail?: string;
  tools?: { name: string; logo?: React.ReactNode }[];
  /** ms */
  duration?: number;
};

export type MetroLine = {
  id: string;
  name: string;
  /** Station ids in order */
  stations: string[];
  /** Where it is now; the first station when left out */
  at?: string;
  status?: "running" | "done" | "idle";
  color?: string;
  model?: string;
  logo?: React.ReactNode;
};

export type MetroSelection = { station: MetroStation } | { line: MetroLine } | null;

export type AgentMetroMapProps = {
  stations: MetroStation[];
  lines: MetroLine[];
  /** Shows Approve on a waiting station */
  onApprove?: (station: MetroStation) => void;
  onReject?: (station: MetroStation) => void;
  onSelect?: (selected: MetroSelection) => void;
  title?: string;
  className?: string;
};

/* amami:shared core mark duration width series pick panel motion seen tween morph */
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
/* amami:end */

const LANE = 6;
const ROW = 84;
type Stop = MetroStation & { x: number; y: number; from: number; to: number; side: "below" | "above"; room: number };
type Route = MetroLine & { dye: string; off: number; here: number; stops: Stop[] };

/** Wide: columns run left to right. Narrow: one station per row with its name beside it. */
function layout(stations: MetroStation[], lines: MetroLine[], width: number) {
  const real = [...new Map(stations.filter((s) => Number.isFinite(s.col) && Number.isFinite(s.row)).map((s) => [s.id, s])).values()];
  const ids = new Set(real.map((s) => s.id));
  const rowOf = new Map(real.map((s) => [s.id, s.row]));
  const kept = [...new Map(lines.map((l) => [l.id, l])).values()]
    .map((l, i) => ({ ...l, dye: l.color ?? series(i), stations: l.stations.filter((s, k, all) => ids.has(s) && s !== all[k - 1]) }))
    .filter((l) => l.stations.length);
  // Each line keeps one lane everywhere, so lines that share a stretch run side by side
  const mean = (l: MetroLine) => l.stations.reduce((s, x) => s + rowOf.get(x)!, 0) / l.stations.length;
  const lanes = [...kept].sort((a, b) => mean(a) - mean(b)).map((l) => l.id);
  const off = (id: string) => (lanes.indexOf(id) - (lanes.length - 1) / 2) * LANE;

  const cols = real.map((s) => s.col);
  const rows = real.map((s) => s.row);
  const [col0, row0] = [Math.min(...cols), Math.min(...rows)];
  const [colN, rowN] = [Math.max(...cols) - col0, Math.max(...rows) - row0];
  const gap = colN ? Math.min(210, (width - 132) / colN) : 0;
  const wide = colN === 0 ? width >= 560 : gap >= 140;
  const left = wide ? (width - gap * colN) / 2 : 22 + ((lanes.length - 1) / 2) * LANE;
  const laneGap = Math.min(34, 120 / Math.max(1, rowN));
  const order = [...real].sort((a, b) => a.col - b.col || a.row - b.row).map((s) => s.id);
  const height = wide ? rowN * ROW + 132 : real.length * 52 + 20;
  const names = left + rowN * laneGap + ((lanes.length - 1) / 2) * LANE + 14;

  const stops = new Map<string, Stop>();
  for (const s of real) {
    const on = kept.filter((l) => l.stations.includes(s.id)).map((l) => off(l.id));
    const near = kept.flatMap((l) => l.stations.flatMap((x, i) => (x === s.id ? [l.stations[i - 1], l.stations[i + 1]] : []))).filter(Boolean).map((x) => rowOf.get(x)!);
    const up = near.some((r) => r < s.row);
    const down = near.some((r) => r > s.row);
    const side = s.labelSide === "above" ? (up && !down ? "below" : "above") : down && !up ? "above" : "below";
    const [from, to] = on.length ? [Math.min(...on), Math.max(...on)] : [0, 0];
    // Where a line leaves on the name's side, the name stays narrower than the point where it bends
    const steep = Math.max(0, ...near.map((r) => Math.abs(r - s.row))) * ROW;
    const crossed = side === "above" ? up : down;
    const room = crossed ? gap - Math.min(steep, gap - 56) + 14 : gap - 12;
    const x = wide ? left + (s.col - col0) * gap : left + (s.row - row0) * laneGap;
    stops.set(s.id, {
      ...s, side, from, to, x, room: Math.min(2 * Math.min(x, width - x) - 8, colN ? Math.max(56, Math.min(150, room)) : 150),
      y: wide ? 66 + (s.row - row0) * ROW : 36 + order.indexOf(s.id) * 52,
    });
  }
  const routes: Route[] = kept.map((l) => ({
    ...l, off: off(l.id), stops: l.stations.map((s) => stops.get(s)!),
    here: l.status === "idle" ? -1 : l.status === "done" ? l.stations.length - 1 : Math.max(0, l.stations.indexOf(l.at ?? "")),
  }));
  return { stops: order.map((s) => stops.get(s)!), routes, wide, height, names };
}

/** Straight, a 45° bend halfway, straight again. */
function stretch(a: Stop, b: Stop, off: number, wide: boolean): [number, number][] {
  const [m1, c1, m2, c2] = wide ? [a.x, a.y + off, b.x, b.y + off] : [a.y, a.x + off, b.y, b.x + off];
  const way = Math.sign(m2 - m1) || 1;
  const bend = Math.min(Math.abs(c2 - c1), Math.max(0, Math.abs(m2 - m1) - (wide ? 56 : 22))) * way;
  const start = m1 + (m2 - m1 - bend) / 2;
  const at = (m: number, c: number): [number, number] => (wide ? [m, c] : [c, m]);
  return [at(m1, c1), ...(c1 === c2 ? [] : [at(start, c1), at(start + bend, c2)]), at(m2, c2)];
}
const draw = (pts: [number, number][]) => `M${pts.map((p) => p.join(" ")).join("L")}`;

/** The point `t` (0 to 1) along a bent stretch. */
function along(pts: [number, number][], t: number) {
  const legs = pts.slice(1).map((p, i) => Math.hypot(p[0] - pts[i][0], p[1] - pts[i][1]));
  let left = t * legs.reduce((a, b) => a + b, 0);
  let i = 0;
  while (i < legs.length - 1 && left > legs[i]) left -= legs[i++];
  const k = legs[i] ? left / legs[i] : 0;
  return [0, 1].map((n) => pts[i][n] + (pts[i + 1][n] - pts[i][n]) * k);
}

export function AgentMetroMap({ stations, lines, onApprove, onReject, onSelect, title = "Agent map", className }: AgentMetroMapProps) {
  const id = React.useId();
  const box = React.useRef<HTMLDivElement>(null);
  const approve = React.useRef<HTMLButtonElement>(null);
  const width = useWidth(box) || 760;
  const { stops, routes, wide, height, names } = layout(stations, lines, width);
  const root = React.useRef<HTMLElement>(null);
  const more = React.useRef<HTMLDivElement>(null);
  useSeen(root);
  useMorph(more);
  // Trains ride to their station; the line fills in behind them
  const reached = useTween(routes.map((l) => Math.max(0, l.here)), 1200);
  const [open, setOpen] = React.useState<{ kind: "s" | "l"; id: string } | null>(null);
  const [lit, setLit] = React.useState<{ kind: "s" | "l"; id: string } | null>(null);
  const stop = open?.kind === "s" ? stops.find((s) => s.id === open.id) : undefined;
  const line = open?.kind === "l" ? routes.find((l) => l.id === open.id) : undefined;

  const pick = (next: typeof open, byKey = false) => {
    if (!next && open) document.getElementById(`${id}-${open.kind}${open.id}`)?.focus();
    setOpen(next);
    onSelect?.(!next ? null : next.kind === "s" ? { station: stations.find((s) => s.id === next.id)! } : { line: lines.find((l) => l.id === next.id)! });
    if (next && byKey) requestAnimationFrame(() => approve.current?.focus());
  };
  const toggle = (kind: "s" | "l", key: string) => ({
    id: `${id}-${kind}${key}`, "aria-expanded": open?.kind === kind && open.id === key,
    onClick: (e: React.MouseEvent) => pick(open?.kind === kind && open.id === key ? null : { kind, id: key }, e.detail === 0),
    onPointerEnter: () => setLit({ kind, id: key }), onPointerLeave: () => setLit(null), onFocus: () => setLit({ kind, id: key }), onBlur: () => setLit(null),
  });
  const through = (s: Stop) => routes.filter((l) => l.stations.includes(s.id));
  const stateOf = (s: Stop) => {
    if (s.status === "failed") return { state: "failed", word: "Failed", mark: "failed" } as const;
    if (s.status === "waiting") return { state: "waiting", word: "Needs you", mark: "waiting" } as const;
    const on = through(s);
    if (on.some((l) => l.status !== "done" && l.here >= 0 && l.stations[l.here] === s.id)) return { state: "here", word: "Now", mark: "running" } as const;
    if (on.length && on.every((l) => l.here >= l.stations.lastIndexOf(s.id))) return { state: "done", word: "Done", mark: "done" } as const;
    return { state: "ahead", word: "Ahead", mark: "queued" } as const;
  };
  const whereabouts = (l: Route) => (l.status === "idle" ? "Not started" : l.status === "done" ? "Arrived" : `At ${l.stops[l.here].label}`);
  const focus = lit ?? open;
  const shows = (l: Route) => !focus || (focus.kind === "l" ? l.id === focus.id : l.stations.includes(focus.id));
  const need = stops.filter((s) => s.status === "waiting").length;

  return (
    <section
      ref={root} className={cx("ami ami-panel ami-metro", className)} aria-label={title}
      onKeyDown={(e) => { if (e.key === "Escape" && open) { e.preventDefault(); pick(null); } }}
    >
      <Base />
      <SeriesStyle />
      <PanelStyle />
      <MotionStyle />
      <style href="ami-metro-1" precedence="ami">{css}</style>
      <header className="ami-head">
        <h3>{title}</h3>
        <span role="status">
          {routes.length ? `${routes.filter((l) => l.status !== "idle" && l.status !== "done").length} running, ${routes.filter((l) => l.status === "done").length} arrived${need ? `, ${need} ${need === 1 ? "needs" : "need"} you` : ""}` : "No lines yet"}
        </span>
      </header>
      <div ref={box} className="ami-metro__map" data-wide={wide || undefined} style={{ height: stops.length ? height : undefined }}>
        {!stops.length ? <p className="ami-metro__empty">The map appears once the run has steps.</p> : (
          <svg width={width} height={height} aria-hidden="true">
            {routes.map((l, n) => (
              <g key={l.id} className="ami-in" style={{ "--dye": l.dye, "--i": n * 3 } as React.CSSProperties}>
                <g data-off={!shows(l) || undefined}>
                  {l.stops.slice(1).map((s, i) => {
                    const d = draw(stretch(l.stops[i], s, l.off, wide));
                    const part = reached[n] - i;
                    return (
                      <React.Fragment key={i}>
                        <path className="ami-draw" pathLength={1} d={d} data-ahead={part < 1 || undefined} style={{ "--i": n * 3 + i * 3 } as React.CSSProperties} />
                        {part > 0 && part < 1 && <><path data-fill="ahead" pathLength={1} d={d} strokeDasharray={`0 ${part} 0.16 2`} /><path data-fill="" pathLength={1} d={d} strokeDasharray={`${part} 2`} /></>}
                      </React.Fragment>
                    );
                  })}
                </g>
              </g>
            ))}
            {stops.map((s, i) => {
              const span = s.to - s.from + 16;
              const mid = (s.from + s.to) / 2;
              return (
                <g key={s.id} className="ami-in" style={{ "--i": 8 + i } as React.CSSProperties}>
                  <rect data-state={stateOf(s).state} rx={8} {...(wide ? { x: s.x - 8, y: s.y + mid - span / 2, width: 16, height: span } : { x: s.x + mid - span / 2, y: s.y - 8, width: span, height: 16 })} />
                </g>
              );
            })}
            {routes.map((l, n) => {
              if (l.here < 0) return null;
              const i = Math.min(Math.floor(reached[n]), l.stops.length - 2);
              const s = l.stops[0];
              const [x, y] = i >= 0 ? along(stretch(l.stops[i], l.stops[i + 1], l.off, wide), reached[n] - i) : wide ? [s.x, s.y + l.off] : [s.x + l.off, s.y];
              return (
                <g key={l.id} className="ami-in" style={{ "--i": 10 + stops.length } as React.CSSProperties}>
                  <g transform={`translate(${x} ${y})`} data-off={!shows(l) || undefined} style={{ fill: l.dye }}>
                    {l.status !== "done" && <circle r={3.5} data-beat="" />}
                    <circle r={3.5} />
                  </g>
                </g>
              );
            })}
          </svg>
        )}
        <ol aria-label="Stations">
          {stops.map((s, i) => {
            const { state, word } = stateOf(s);
            const on = through(s);
            const half = Math.max(-s.from, s.to) + 8;
            const place: React.CSSProperties = !wide ? { left: 0, top: s.y - 26, width: "100%", height: 52, paddingLeft: names }
              : { left: s.x - s.room / 2, width: s.room, ...(s.side === "below" ? { top: s.y - half - 4, paddingTop: half * 2 + 6 } : { bottom: height - s.y - half - 4, paddingBottom: half * 2 + 6 }) };
            return (
              <li key={s.id}>
                <button type="button" {...toggle("s", s.id)} className="ami-in" style={{ ...place, "--i": 8 + i } as React.CSSProperties} title={s.label}>
                  <span className="ami-metro__label" data-state={state}>{s.label}</span>
                  {(state === "waiting" || state === "failed") && <span className="ami-metro__word ami-swap" data-state={state}>{word}</span>}
                  <span className="ami-sr">
                    {state === "waiting" || state === "failed" ? "" : `, ${word}`}{on.length > 1 ? ", interchange" : ""}{on.length ? `, ${on.map((l) => l.name).join(" and ")}` : ""}
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
      </div>
      {routes.length > 0 && (
        <ul className="ami-metro__legend" aria-label="Lines">
          {routes.map((l) => (
            <li key={l.id}>
              <button type="button" {...toggle("l", l.id)}>
                <i style={{ background: l.dye }} />
                {l.logo && <span className="ami-metro__logo" aria-hidden="true">{l.logo}</span>}
                <b>{l.name}</b>
                <span key={whereabouts(l)} className="ami-swap" title={whereabouts(l)}>{whereabouts(l)}</span>
                <span className="ami-sr">, {Math.max(0, l.here + 1)} of {l.stops.length} stations{l.model && `, ${l.model}`}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      <div ref={more}>
      {(stop || line) && (
        <div key={open!.kind + open!.id} role="region" aria-labelledby={`${id}-open`} className="ami-metro__detail">
          <div>
            <h4 id={`${id}-open`}>{stop ? stop.label : line!.name}</h4>
            <span>{stop ? stateOf(stop).word : [line!.model, `${Math.max(0, line!.here + 1)} of ${line!.stops.length} stations`].filter(Boolean).join(", ")}</span>
            <button type="button" className="ami-btn" onClick={() => pick(null)}>Close</button>
          </div>
          {stop && (
            <>
              {stop.detail && <p>{stop.detail}</p>}
              <dl>
                {through(stop).length > 0 && <div><dt>Lines</dt><dd>{through(stop).map((l) => l.name).join(", ")}</dd></div>}
                {!!stop.tools?.length && <div><dt>Tools</dt><dd>{stop.tools.map((t) => <span key={t.name} className="ami-metro__tool">{t.logo && <span className="ami-metro__logo" aria-hidden="true">{t.logo}</span>}{t.name}</span>)}</dd></div>}
                {stop.duration !== undefined && <div><dt>Took</dt><dd>{formatDuration(stop.duration)}</dd></div>}
              </dl>
              {stop.status === "waiting" && (onApprove || onReject) && (
                <div className="ami-metro__actions">
                  {onApprove && <button ref={approve} type="button" className="ami-btn" data-kind="primary" onClick={() => { onApprove(stations.find((s) => s.id === stop.id)!); pick(null); }}>Approve</button>}
                  {onReject && <button type="button" className="ami-btn" onClick={() => { onReject(stations.find((s) => s.id === stop.id)!); pick(null); }}>Reject</button>}
                </div>
              )}
            </>
          )}
          {line && (
            <ol>{line.stops.map((s, i) => <li key={i}><Mark state={i < line.here || line.status === "done" ? "done" : i === line.here ? (s.status ?? "running") : "queued"} />{s.label}</li>)}</ol>
          )}
        </div>
      )}
      </div>
    </section>
  );
}

const css = `
.ami-metro__map { position: relative; }
.ami-metro__empty { padding: 20px 16px; color: var(--muted); }
.ami-metro__map > svg { position: absolute; inset: 0; }
.ami-metro__map path { fill: none; stroke: var(--dye); stroke-width: 4; stroke-linejoin: round; stroke-linecap: round; }
.ami-metro__map path[data-ahead] { stroke: color-mix(in srgb, var(--dye) 32%, var(--surface)); }
.ami-metro__map path[data-fill] { stroke-linecap: butt; }
.ami-metro__map path[data-fill="ahead"] { stroke: color-mix(in srgb, var(--dye) 66%, var(--surface)); }
.ami-metro__map g { transition: opacity 160ms; }
.ami-metro__map circle[data-beat] { transform-box: fill-box; transform-origin: center; opacity: 0; animation: ami-metro-beat 2s ease-out infinite; }
@keyframes ami-metro-beat { from { opacity: 0.55; } to { opacity: 0; transform: scale(3.4); } }
@keyframes ami-metro-breathe { 50% { stroke-opacity: 0.3; } }
.ami-metro__map [data-off] { opacity: 0.2; }
.ami-metro__map rect { fill: var(--surface); stroke: var(--ink); stroke-width: 2; transition: stroke 300ms; }
.ami-metro__map rect[data-state="ahead"] { stroke: var(--strong); }
.ami-metro__map rect[data-state="waiting"] { stroke: var(--warn); animation: ami-metro-breathe 2.4s ease-in-out infinite; }
.ami-metro__map rect[data-state="failed"] { stroke: var(--bad); }
.ami-metro__map button { position: absolute; display: flex; flex-direction: column; align-items: flex-start; justify-content: center; padding: 0 12px 0 0; border: 0; border-radius: 8px; background: none; line-height: 1.3; text-align: left; cursor: pointer; }
.ami-metro__map:not([data-wide]) button:focus-visible { outline-offset: -3px; }
.ami-metro__map[data-wide] button { align-items: center; padding: 4px 0; text-align: center; }
.ami-metro__label { max-width: 100%; font-weight: 500; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ami-metro__label[data-state="ahead"] { color: var(--muted); }
.ami-metro__map button:is(:hover, [aria-expanded="true"]) .ami-metro__label { text-decoration: underline; text-underline-offset: 3px; }
.ami-metro__word { font-size: 12px; }
.ami-metro__word[data-state="waiting"] { color: var(--warn); }
.ami-metro__word[data-state="failed"] { color: var(--bad); }
.ami-metro__legend { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 220px), 1fr)); padding: 6px; border-top: 1px solid var(--line); }
.ami-metro__legend button { display: flex; align-items: center; gap: 8px; width: 100%; min-height: 34px; padding: 0 10px; border: 0; border-radius: 6px; background: none; text-align: left; cursor: pointer; }
.ami-metro__legend button:is(:hover, [aria-expanded="true"]) { background: var(--fill); }
.ami-metro__legend i { flex: none; width: 14px; height: 4px; border-radius: 2px; }
.ami-metro__legend b { font-weight: 500; white-space: nowrap; }
.ami-metro__legend button > span:not(.ami-sr, .ami-metro__logo) { min-width: 0; color: var(--body); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ami-metro__logo { flex: none; display: inline-grid; place-items: center; width: 14px; height: 14px; }
.ami-metro__logo svg { display: block; max-width: 100%; max-height: 100%; }
.ami-metro__detail > * { animation: ami-swap 260ms var(--ease); }
.ami-metro__detail { padding: 10px 10px 14px 16px; border-top: 1px solid var(--line); background: var(--bg); }
.ami-metro__detail > div:first-child { display: flex; flex-wrap: wrap; align-items: center; gap: 2px 10px; }
.ami-metro__detail h4 { min-width: 0; font-size: 14px; font-weight: 600; overflow-wrap: anywhere; }
.ami-metro__detail > div:first-child > span, .ami-metro__detail dt { color: var(--muted); }
.ami-metro__detail > div:first-child > .ami-btn { margin-left: auto; }
.ami-metro__detail dl { display: flex; flex-wrap: wrap; gap: 4px 28px; margin-top: 6px; }
.ami-metro__detail dt { font-size: 12px; }
.ami-metro__detail dd { display: flex; flex-wrap: wrap; gap: 0 12px; }
.ami-metro__tool { display: inline-flex; align-items: center; gap: 5px; }
.ami-metro__actions { display: flex; gap: 8px; margin-top: 12px; }
.ami-metro__detail ol { display: flex; flex-wrap: wrap; gap: 4px 18px; margin-top: 8px; }
.ami-metro__detail li { display: inline-flex; align-items: center; gap: 7px; }
`;
