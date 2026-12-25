"use client";

import * as React from "react";

/*
 * Agent Flame Graph: a run's call stack, every block as wide as the time, tokens or money it
 * took. Click a block and it fills the width. Self-contained; MIT, amami-ui.
 */

export type FlameKind = "agent" | "llm" | "tool";
export type FlameMetric = "time" | "tokens" | "cost";

export type FlameNode = {
  id: string;
  name: string;
  kind: FlameKind;
  /** ms from the start of the run */
  start: number;
  /** Left out while it runs */
  end?: number;
  status?: "running" | "done" | "failed";
  /** Its own; parents add their children up */
  tokens?: number;
  cost?: number;
  model?: string;
  tool?: string;
  detail?: string;
  error?: string;
  icon?: React.ReactNode;
  children?: FlameNode[];
};

export type AgentFlameGraphProps = {
  root: FlameNode;
  /** The clock in ms from the start of the run */
  now?: number;
  /** Epoch ms; without `now` the graph keeps its own clock from here */
  startedAt?: number;
  metric?: FlameMetric;
  defaultMetric?: FlameMetric;
  onMetricChange?: (metric: FlameMetric) => void;
  /** The block that fills the width; null for the whole run */
  zoomId?: string | null;
  defaultZoomId?: string | null;
  onZoomChange?: (id: string | null) => void;
  query?: string;
  defaultQuery?: string;
  onQueryChange?: (query: string) => void;
  /** Offers Retry on failed blocks */
  onRetry?: (block: FlameNode) => void;
  title?: string;
  /** The first crumb */
  rootLabel?: string;
  formatCost?: (amount: number) => string;
  className?: string;
};

/* amami:shared core clock duration controlled width count money series panel motion seen tick */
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

/** 950, 12.4k, 1.2M */
function formatCount(n: number) {
  const safe = Number.isFinite(n) ? n : 0;
  const size = Math.abs(safe);
  if (size < 1000) return `${Math.round(safe)}`;
  const [by, unit] = size < 999_500 ? [1000, "k"] : size < 999_500_000 ? [1e6, "M"] : [1e9, "B"];
  const value = safe / by;
  return `${Math.abs(value) < 99.95 ? +value.toFixed(1) : Math.round(value)}${unit}`;
}

/** $0.042, $1.20, $1,280 */
function formatMoney(n: number, currency = "$") {
  const size = Math.abs(Number.isFinite(n) ? n : 0);
  const digits = size === 0 || size >= 1000 ? 0 : size < 0.1 ? 3 : 2;
  return `${n < 0 ? "-" : ""}${currency}${size.toLocaleString("en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits })}`;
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

const tick = (ms: number) => {
  const s = +(ms / 1000).toFixed(1);
  return s < 60 ? `${s}s` : s < 3600 ? `${Math.floor(s / 60)}m${s % 60 ? ` ${s % 60}s` : ""}` : `${+(s / 3600).toFixed(1)}h`;
};
/* amami:end */

const KINDS: Record<FlameKind, string> = { agent: "Agent", llm: "Model call", tool: "Tool call" };
const METRICS: { id: FlameMetric; label: string }[] = [{ id: "time", label: "Time" }, { id: "tokens", label: "Tokens" }, { id: "cost", label: "Cost" }];
const ROW = 28;

const STEPS = [0.1, 0.2, 0.5, 1, 2, 5, 10, 15, 30, 60, 120, 300, 600, 1200, 1800, 3600, 7200, 14400, 43200, 86400];
/** A round range that holds `ms`, cut into at most `most` steps: the axis trace-waterfall uses. */
function axis(ms: number, most = 5) {
  const step = (STEPS.find((s) => ms <= s * 1000 * most) ?? Math.ceil(ms / most / 864e5) * 86400) * 1000;
  const count = Math.max(1, Math.ceil(ms / step));
  return { range: step * count, ticks: Array.from({ length: count + 1 }, (_, i) => i * step) };
}
const Grid = ({ at, keys, now }: { at: string[]; keys: number[]; now?: string }) => (
  <span className="ami-flame__grid" aria-hidden="true">
    {at.map((left, i) => <i key={keys[i]} style={{ left }} suppressHydrationWarning />)}
    {now !== undefined && <i data-now="" style={{ left: now }} suppressHydrationWarning />}
  </span>
);

type Box = { node: FlameNode; path: string[]; a: number; b: number; y: number };
const clean = (n?: number) => (Number.isFinite(n) ? Math.max(0, n!) : 0);
const add = (n: FlameNode, key: "tokens" | "cost"): number => clean(n[key]) + (n.children ?? []).reduce((sum, c) => sum + add(c, key), 0);

/** Every block's place. In time, work that ran side by side goes on a track of its own underneath. */
function stack(root: FlameNode, metric: FlameMetric, time: number) {
  const place = (node: FlameNode, path: string[], from: number): { boxes: Box[]; tall: number } => {
    const own: Box = { node, path, a: from, b: from, y: 0 };
    if (metric === "time") {
      own.a = clean(node.start);
      own.b = Math.max(own.a, node.end !== undefined ? clean(node.end) : node.status === "done" || node.status === "failed" ? own.a : time);
    } else own.b = from + add(node, metric);
    const boxes = [own];
    const tracks: { a: number; b: number; top: number; tall: number }[] = [];
    let cursor = from;
    for (const child of node.children ?? []) {
      const sub = place(child, [...path, node.id], cursor);
      const [head] = sub.boxes;
      cursor = head.b;
      let top = 1;
      for (let hit; (hit = tracks.find((t) => head.a < t.b - 0.001 && head.b > t.a + 0.001 && top < t.top + t.tall && top + sub.tall > t.top)); ) top = hit.top + hit.tall + 0.25;
      tracks.push({ a: head.a, b: head.b, top, tall: sub.tall });
      sub.boxes.forEach((b) => boxes.push({ ...b, y: b.y + top }));
      if (metric === "time") own.b = Math.max(own.b, head.b);
    }
    return { boxes, tall: Math.max(1, ...tracks.map((t) => t.top + t.tall)) };
  };
  return place(root, [], 0).boxes;
}

export function AgentFlameGraph({
  root, now, startedAt, metric, defaultMetric = "time", onMetricChange, zoomId, defaultZoomId = null, onZoomChange,
  query, defaultQuery = "", onQueryChange, onRetry, title = "Flame graph", rootLabel = "Run", formatCost = formatMoney, className,
}: AgentFlameGraphProps) {
  const frame = React.useRef<HTMLElement>(null);
  const nodes = React.useRef(new Map<string, HTMLDivElement>());
  useSeen(frame);
  const width = useWidth(frame) || 720;
  const narrow = width < 560;
  const plot = Math.max(60, width - 56);
  const [by, setBy] = useControlled(metric, defaultMetric, onMetricChange);
  const [zoom, setZoom] = useControlled<string | null>(zoomId, defaultZoomId, onZoomChange);
  const [text, setText] = useControlled(query, defaultQuery, onQueryChange);
  const [active, setActive] = React.useState<string | null>(null);
  const [hovered, setHovered] = React.useState<string | null>(null);

  const flat = (n: FlameNode): FlameNode[] => [n, ...(n.children ?? []).flatMap(flat)];
  const list = flat(root);
  const live = list.some((n) => n.status === "running" || (n.end === undefined && !n.status));
  const clock = useClock(now === undefined && startedAt !== undefined && live, 250);
  const known = Math.max(0, ...list.map((n) => clean(n.end ?? n.start)));
  const time = Math.max(known, now ?? (live && startedAt !== undefined ? clock - startedAt : 0));

  const all = stack(root, by, time);
  const whole = all[0];
  const total = whole.b - whole.a;
  const top = all.find((b) => b.node.id === zoom) ?? whole;
  const from = top.b > top.a ? top.a : whole.a;
  const full = Math.max(top.b - top.a || total, 1e-9);
  // While it runs the width is a round time, so blocks grow into the space and nothing else moves
  const size = by === "time" && live && top.b >= time ? axis(full, 8).range : full;
  const depth = top.path.length;
  const shown = all
    .filter((b) => b === top || top.path.includes(b.node.id) || (b.path.includes(top.node.id) && b.b > b.a))
    .map((b) => ({ ...b, y: top.path.includes(b.node.id) ? b.path.length : depth + b.y - top.y }));
  const x = (v: number) => (Math.min(Math.max(v - from, 0), size) / size) * plot;

  const words = text.trim().toLowerCase();
  const hit = (n: FlameNode) => (n.kind === "agent" ? [n.name] : [n.name, n.model, n.tool, n.detail]).some((s) => s?.toLowerCase().includes(words));
  const hits = words ? all.filter((b) => hit(b.node)) : [];
  // Overlapping matches count once
  const covered = [...hits].sort((p, q) => p.a - q.a).reduce((r, b) => ({ sum: r.sum + Math.max(0, b.b - Math.max(b.a, r.to)), to: Math.max(r.to, b.b) }), { sum: 0, to: 0 }).sum;

  const step = by === "time" ? axis(size, narrow ? 4 : 8).ticks[1] : (() => {
    const raw = size / (narrow ? 3 : 6);
    const pow = 10 ** Math.floor(Math.log10(raw));
    return [1, 2, 5, 10].find((m) => m * pow >= raw)! * pow;
  })();
  const origin = by === "time" ? from : 0;
  const first = Math.ceil(origin / step - 1e-6);
  const ticks = Array.from({ length: Math.max(0, Math.floor((origin + size) / step + 1e-6) - first + 1) }, (_, i) => (first + i) * step);
  const spot = (t: number) => `${((t - origin) / size) * 100}%`;
  const label = (t: number) => (by === "time" ? tick(t) : by === "tokens" ? formatCount(t) : t ? formatCost(t) : "0");

  const stop = shown.some((b) => b.node.id === active) ? active : top.node.id;
  const box = shown.find((b) => b.node.id === hovered) ?? shown.find((b) => b.node.id === stop) ?? top;
  const took = (b: Box) => all.length && by === "time" ? b.b - b.a : clean(b.node.end ?? time) - clean(b.node.start);
  const crumbs = [...top.path, top.node.id].map((id) => ({ id, name: list.find((n) => n.id === id)?.name ?? id }));
  crumbs[0].name = rootLabel;
  const trail = crumbs.length > (narrow ? 2 : 4) ? [crumbs[0], null, ...crumbs.slice(narrow ? -1 : -2)] : crumbs;

  const go = (b?: Box) => { if (b) nodes.current.get(b.node.id)?.focus(); };
  const zoomTo = (id: string | null) => setZoom(id === root.id ? null : id);
  const zoomOut = () => { if (top !== whole) { zoomTo(top.path[top.path.length - 1]); } };
  const onKeyDown = (e: React.KeyboardEvent, b: Box) => {
    const row = shown.filter((s) => s.path.length === b.path.length).sort((p, q) => p.a - q.a || p.y - q.y);
    const at = row.findIndex((s) => s.node.id === b.node.id);
    const keys: Record<string, () => void> = {
      ArrowRight: () => go(row[at + 1]), ArrowLeft: () => go(row[at - 1]),
      ArrowUp: () => go(shown.find((s) => s.node.id === b.path[b.path.length - 1])),
      ArrowDown: () => go(shown.find((s) => s.path[s.path.length - 1] === b.node.id)),
      Home: () => go(top), Enter: () => (b.node.id === top.node.id ? zoomOut() : zoomTo(b.node.id)),
      Escape: zoomOut, Backspace: zoomOut,
      r: () => { if (b.node.status === "failed") onRetry?.(b.node); },
    };
    keys[" "] = keys.Enter;
    if (!keys[e.key] || e.metaKey || e.ctrlKey || e.altKey) return;
    e.preventDefault();
    keys[e.key]();
  };

  return (
    <section ref={frame} className={cx("ami ami-panel ami-flame", className)} aria-label={title} data-narrow={narrow || undefined}>
      <Base />
      <MotionStyle />
      <PanelStyle />
      <SeriesStyle />
      <style href="ami-flame-2" precedence="ami">{css}</style>
      <header className="ami-head">
        <h3>{title}</h3>
        <div className="ami-head__end">
          <input type="search" className="ami-input" aria-label="Find a model, tool or agent" placeholder="Find" value={text} onChange={(e) => setText(e.target.value)} />
          <div role="radiogroup" aria-label="Block width" className="ami-seg">
            {METRICS.map((m, i) => (
              <button
                key={m.id} type="button" role="radio" aria-checked={by === m.id} tabIndex={by === m.id ? 0 : -1} onClick={() => setBy(m.id)}
                onKeyDown={(e) => {
                  const dir = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: 2, ArrowUp: 2 }[e.key];
                  if (!dir) return;
                  e.preventDefault();
                  setBy(METRICS[(i + dir) % 3].id);
                  (e.currentTarget.parentElement!.children[(i + dir) % 3] as HTMLElement).focus();
                }}
              >{m.label}</button>
            ))}
          </div>
        </div>
      </header>
      <div className="ami-flame__bar">
        <nav aria-label="Zoom">
          {trail.map((c, i) => (c
            ? <button key={c.id} type="button" className="ami-flame__crumb" aria-current={c.id === top.node.id ? "location" : undefined} onClick={() => zoomTo(c.id)}>{c.name}</button>
            : <span key={i}>…</span>))}
        </nav>
        <span role="status">{words ? `${hits.length} ${hits.length === 1 ? "match" : "matches"}${hits.length && total ? `, ${Math.round((covered / total) * 100)}% of the ${by === "time" ? "time" : by}` : ""}` : ""}</span>
      </div>
      <div className="ami-flame__axis" aria-hidden="true">
        <div>{ticks.map((t) => <span key={t} style={{ left: spot(t) }} suppressHydrationWarning>{label(t)}</span>)}</div>
      </div>
      <div className="ami-flame__scroll">
        <div role="tree" aria-label={`${title}, by ${by}`} style={{ height: (Math.max(...shown.map((b) => b.y)) + 1) * ROW }}>
          <Grid keys={ticks} at={ticks.map(spot)} />
          {shown.map((b) => {
            const { node } = b;
            const w = Math.max(1, x(b.b) - x(b.a) - 1);
            const facts = [KINDS[node.kind], node.status ?? "done", formatDuration(took(b)), add(node, "tokens") > 0 && `${formatCount(add(node, "tokens"))} tokens`, add(node, "cost") > 0 && formatCost(add(node, "cost"))];
            return (
              <div
                key={node.id} role="treeitem" aria-level={b.path.length + 1} aria-selected={node.id === top.node.id}
                aria-expanded={node.children?.length ? true : undefined} aria-label={[node.name, ...facts].filter(Boolean).join(", ")}
                className="ami-flame__block ami-wipe" data-kind={node.kind} data-status={node.status} data-dim={(words && !hit(node)) || undefined} data-above={b.path.length < depth || undefined}
                ref={(n) => { if (n) nodes.current.set(node.id, n); else nodes.current.delete(node.id); }}
                style={{ left: `${(x(b.a) / plot) * 100}%`, width: `max(1px, calc(${((x(b.b) - x(b.a)) / plot) * 100}% - 1px))`, top: b.y * ROW, "--i": Math.min(8, b.y) } as React.CSSProperties} suppressHydrationWarning tabIndex={stop === node.id ? 0 : -1}
                onFocus={() => setActive(node.id)} onKeyDown={(e) => onKeyDown(e, b)}
                onClick={() => (b === top || node.id === top.node.id ? zoomOut() : zoomTo(node.id))}
                onPointerEnter={() => setHovered(node.id)} onPointerLeave={() => setHovered(null)}
              >
                {w > 90 && node.icon && <span className="ami-flame__icon">{node.icon}</span>}
                {w > 38 && <span className={node.status === "running" ? "ami-shimmer" : undefined}>{node.name}</span>}
              </div>
            );
          })}
        </div>
      </div>
      <footer className="ami-flame__card">
        <div>
          <b key={box.node.id} className="ami-swap">{box.node.name}</b>
          <span>{KINDS[box.node.kind]}{box.node.status === "failed" ? ", failed" : box.node.status === "running" ? ", running" : ""}</span>
          {onRetry && box.node.status === "failed" && (
            <button type="button" className="ami-btn" onClick={() => { onRetry(box.node); nodes.current.get(box.node.id)?.focus(); }}>Retry</button>
          )}
        </div>
        <p key={box.node.id} className="ami-swap" data-error={box.node.error ? "" : undefined}>{box.node.error ?? box.node.detail ?? box.node.model ?? box.node.tool ?? (box.node.children?.length ? `Holds ${flat(box.node).length - 1} blocks` : "No details")}</p>
        <dl>
          <div><dt>Took</dt><dd suppressHydrationWarning>{formatDuration(took(box))}</dd></div>
          <div><dt>Tokens</dt><dd>{add(box.node, "tokens") ? formatCount(add(box.node, "tokens")) : "–"}</dd></div>
          <div><dt>Cost</dt><dd>{add(box.node, "cost") ? formatCost(add(box.node, "cost")) : "–"}</dd></div>
          <div><dt>Share of run</dt><dd suppressHydrationWarning>{total > 0 ? `${Math.round(((box.b - box.a) / total) * 100)}%` : "–"}</dd></div>
        </dl>
      </footer>
    </section>
  );
}

const css = `
.ami-flame { --left: 28px; --end: 28px; }
.ami-flame .ami-head .ami-input { width: 150px; min-height: 34px; }
.ami-flame__bar { display: flex; align-items: center; gap: 12px; min-height: 36px; padding: 4px 16px 0 10px; }
.ami-flame__bar nav { display: flex; align-items: center; min-width: 0; color: var(--muted); white-space: nowrap; }
.ami-flame__bar nav > * + *::before { content: "/"; margin-right: 6px; color: var(--muted); font-weight: 400; }
.ami-flame__bar nav button { min-width: 0; padding: 3px 0 3px 6px; border: 0; border-radius: 4px; background: none; overflow: hidden; text-overflow: ellipsis; cursor: pointer; }
.ami-flame__bar nav button:hover { color: var(--ink); }
.ami-flame__bar nav button[aria-current] { color: var(--ink); font-weight: 500; }
.ami-flame__bar > span { margin-left: auto; color: var(--muted); font-size: 12px; white-space: nowrap; }
.ami-flame__axis { position: relative; height: 24px; border-bottom: 1px solid var(--line); }
.ami-flame__axis > div { position: absolute; inset: 0 var(--end) 0 var(--left); }
.ami-flame__axis span { transition: left 320ms var(--ease); position: absolute; bottom: 4px; transform: translateX(-50%); color: var(--muted); font-size: 12px; line-height: 16px; white-space: nowrap; }
.ami-flame__grid { position: absolute; inset: 0; pointer-events: none; }
.ami-flame__grid i { position: absolute; top: 0; bottom: 0; border-left: 1px solid var(--line); transition: left 320ms var(--ease); }
.ami-flame__grid i[data-now] { border-left: 1px dashed var(--accent); transition: left 250ms linear; }
.ami-flame__scroll { max-height: ${ROW * 10 + 20}px; padding: 8px 28px 12px; overflow: hidden auto; }
.ami-flame__scroll > div { position: relative; }
.ami-flame__scroll .ami-flame__grid { inset: -8px 0 -12px; }
.ami-flame__block { --dye: var(--c0); position: absolute; display: flex; align-items: center; gap: 6px; height: ${ROW - 2}px; border: 0 solid var(--dye); border-top-width: 2px; background: color-mix(in srgb, var(--dye) 16%, var(--surface)); font-size: 12px; white-space: nowrap; cursor: pointer; transition: left 320ms var(--ease), width 320ms var(--ease), top 320ms var(--ease); }
.ami-flame__block[data-kind="agent"] { --dye: var(--ink); background: var(--fill); font-weight: 600; }
.ami-flame__block[data-kind="llm"] { --dye: var(--c1); }
.ami-flame__block[data-kind="tool"] { --dye: var(--c2); }
.ami-flame__block[data-status="failed"] { --dye: var(--bad); }
.ami-flame__block[data-status="running"] { transition: left 320ms var(--ease), width 250ms linear, top 320ms var(--ease); }
.ami-flame__block[data-status="running"]::after { content: ""; position: absolute; top: 0; right: 0; bottom: 0; border-right: 2px solid var(--accent); animation: ami-flame-edge 1.2s ease-in-out infinite alternate; }
.ami-flame__block:hover { background: color-mix(in srgb, var(--dye) 28%, var(--surface)); }
.ami-flame__block[data-above] { color: var(--muted); }
.ami-flame__block[data-dim] { --dye: var(--strong); background: var(--bg); color: var(--muted); }
.ami-flame__block:focus-visible { z-index: 1; outline-offset: 0; }
.ami-flame__block > span:last-child { min-width: 0; padding: 0 6px; overflow: hidden; text-overflow: ellipsis; }
.ami-flame__icon { flex: none; display: grid; width: 12px; height: 12px; margin: 0 -6px 0 6px; }
.ami-flame__icon > :is(svg, img) { width: 100%; height: 100%; }
.ami-flame__card { display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: center; gap: 0 24px; min-height: 62px; padding: 10px 16px; border-top: 1px solid var(--line); }
.ami-flame__card > div { display: flex; align-items: center; gap: 10px; min-width: 0; height: 22px; }
.ami-flame__card b { min-width: 0; font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ami-flame__card > div > span { color: var(--muted); white-space: nowrap; }
.ami-flame__card .ami-btn { min-height: 24px; padding: 0 8px; font-size: 12px; }
.ami-flame__card p { grid-column: 1; color: var(--muted); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ami-flame__card p[data-error] { color: var(--bad); }
.ami-flame__card dl { grid-area: 1 / 2 / span 2; display: grid; grid-template-columns: repeat(4, minmax(60px, auto)); gap: 0 16px; }
.ami-flame__card dt { color: var(--muted); font-size: 12px; }
.ami-flame[data-narrow] .ami-flame__bar { flex-wrap: wrap; gap: 0 12px; }
.ami-flame[data-narrow] .ami-flame__bar > span { margin-left: 6px; }
.ami-flame[data-narrow] .ami-head__end { width: 100%; flex-wrap: nowrap; margin: 0; }
.ami-flame[data-narrow] .ami-head .ami-input { flex: 1 1 0; width: 0; }
.ami-flame[data-narrow] .ami-head { padding: 12px 10px 10px; }
.ami-flame[data-narrow] .ami-head h3 { padding-left: 6px; }
.ami-flame[data-narrow] .ami-flame__card { grid-template-columns: minmax(0, 1fr); }
.ami-flame[data-narrow] .ami-flame__card dl { grid-area: auto; grid-template-columns: repeat(4, auto); margin-top: 8px; }
.ami-flame__block.ami-wipe { animation-duration: 420ms; }
.ami-flame__crumb { animation: ami-flame-crumb 260ms var(--ease) backwards; }
@keyframes ami-flame-crumb { from { opacity: 0; transform: translateX(-8px); } }
@keyframes ami-flame-edge { to { opacity: 0.25; } }
`;
