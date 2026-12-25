"use client";

import * as React from "react";

/*
 * Agent Graph: agents on the left, the tools they call on the right, a line for every pair
 * that talks. Busy lines are thicker, a call in progress is blue. Self-contained; MIT, amami-ui.
 */

export type GraphNodeKind = "agent" | "tool" | "user";
export type GraphNodeStatus = "idle" | "working" | "waiting" | "error" | "done";

export type GraphNode = {
  id: string;
  name: string;
  kind: GraphNodeKind;
  /** A shorter name for narrow containers */
  short?: string;
  icon?: React.ReactNode;
  /** The model, or what a tool is */
  detail?: string;
  status?: GraphNodeStatus;
  /** What it is doing right now */
  doing?: string;
  cost?: number;
  /** Comes first; the first agent when nobody is marked */
  lead?: boolean;
};

export type GraphCall = {
  id: string;
  from: string;
  to: string;
  /** Epoch ms */
  at: number;
  status?: "pending" | "ok" | "error";
  label?: string;
  ms?: number;
};

export type AgentGraphProps = {
  nodes: GraphNode[];
  /** Newest last. A call keeps its id when its status changes. */
  calls?: GraphCall[];
  /** Links that are there before their first call */
  edges?: [string, string][];
  /** The clock in epoch ms; without it the graph ticks every second */
  now?: number;
  /** How far back calls make a line thicker, in ms */
  heatWindow?: number;
  onSelect?: (node: GraphNode | null) => void;
  formatCost?: (amount: number) => string;
  title?: string;
  className?: string;
};

/* amami:shared core mark clock duration flip width panel motion seen roll morph */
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

const STATES: Record<GraphNodeStatus, { mark: MarkState; word: string }> = {
  idle: { mark: "queued", word: "Idle" }, working: { mark: "running", word: "Working" }, waiting: { mark: "waiting", word: "Needs you" },
  error: { mark: "failed", word: "Failed" }, done: { mark: "done", word: "Done" },
};
const KINDS: Record<GraphNodeKind, string> = { agent: "Agent", tool: "Tool", user: "Person" };
const dollars = (n: number) => `$${n.toFixed(2)}`;
const times = (n: number) => `${n} ${n === 1 ? "call" : "calls"}`;

type Place = { node: GraphNode; side: 0 | 1; x: number; y: number; w: number; h: number };
type Link = { key: string; a: string; b: string; recent: number; live: boolean; failed: boolean; d: string };

/** Two columns; lines cross the gap between them or run in the margin, so none passes behind a node. */
function layout(nodes: GraphNode[], pairs: Omit<Link, "d">[], width: number) {
  const narrow = width < 560;
  const lead = nodes.find((n) => n.kind === "agent" && n.lead) ?? nodes.find((n) => n.kind === "agent");
  const rank = (n: GraphNode) => (n.kind === "user" ? 0 : n === lead ? 1 : 2);
  const left = nodes.filter((n) => n.kind !== "tool").sort((a, b) => rank(a) - rank(b));
  const pull = (id: string) => {
    const at = pairs.flatMap((p) => (p.a === id ? [p.b] : p.b === id ? [p.a] : [])).map((x) => left.findIndex((n) => n.id === x)).filter((i) => i >= 0);
    return at.length ? at.reduce((s, i) => s + i, 0) / at.length : left.length;
  };
  const right = nodes.filter((n) => n.kind === "tool").map((n) => ({ n, at: pull(n.id) })).sort((a, b) => a.at - b.at).map((x) => x.n);

  const sideOf = new Map([...left.map((n) => [n.id, 0] as const), ...right.map((n) => [n.id, 1] as const)]);
  const order = new Map([...left, ...right].map((n, i) => [n.id, i]));
  // Links inside a column take the innermost free track in the margin
  const tracks = new Map<string, number>();
  const spans = pairs.filter((p) => sideOf.get(p.a) === sideOf.get(p.b))
    .map((p) => ({ key: p.key, side: sideOf.get(p.a)!, from: Math.min(order.get(p.a)!, order.get(p.b)!), to: Math.max(order.get(p.a)!, order.get(p.b)!) }))
    .sort((a, b) => a.to - a.from - (b.to - b.from));
  for (const s of spans) {
    let t = 1;
    while (spans.some((o) => o !== s && tracks.get(o.key) === t && o.side === s.side && o.from <= s.to && s.from <= o.to)) t++;
    tracks.set(s.key, t);
  }
  const step = narrow ? 7 : 14;
  const margin = (side: 0 | 1) => 12 + Math.max(0, ...spans.filter((s) => s.side === side).map((s) => tracks.get(s.key)!)) * step;
  const w0 = narrow ? Math.min(130, width * 0.42) : 264;
  const w1 = narrow ? Math.min(104, width * 0.34) : 208;
  const h = [narrow ? 50 : 56, narrow ? 40 : 44];
  const size = (n: number, side: 0 | 1) => n * h[side] + Math.max(0, n - 1) * 12;
  const height = Math.max(size(left.length, 0), size(right.length, 1), 0) + 32;
  const place = (list: GraphNode[], side: 0 | 1, x: number, w: number): Place[] =>
    list.map((node, i) => ({ node, side, x, w, h: h[side], y: (height - size(list.length, side)) / 2 + i * (h[side] + 12) }));
  const places = [...place(left, 0, margin(0), w0), ...place(right, 1, width - margin(1) - w1, w1)];
  const at = new Map(places.map((p) => [p.node.id, p]));

  // Every link gets its own point on the edge it leaves from, in the order that keeps lines apart
  const ports = new Map<string, { key: string; sort: number }[]>();
  for (const p of pairs) for (const [me, other] of [[p.a, p.b], [p.b, p.a]]) {
    const from = at.get(me)!;
    const to = at.get(other)!;
    const same = from.side === to.side;
    const track = tracks.get(p.key) ?? 0;
    const face = `${me}|${same ? "out" : "in"}`;
    ports.set(face, [...(ports.get(face) ?? []), { key: p.key, sort: !same ? to.y + to.h / 2 : to.y < from.y ? track : 1000 - track }]);
  }
  const port = (me: string, face: string, key: string) => {
    const p = at.get(me)!;
    const list = [...ports.get(`${me}|${face}`)!].sort((a, b) => a.sort - b.sort);
    const gap = Math.min(10, (p.h - 14) / list.length);
    return p.y + p.h / 2 + (list.findIndex((x) => x.key === key) - (list.length - 1) / 2) * gap;
  };
  const links: Link[] = pairs.map((p) => {
    const a = at.get(p.a)!;
    const b = at.get(p.b)!;
    if (a.side !== b.side) {
      const [l, r] = a.side === 0 ? [a, b] : [b, a];
      const y1 = port(l.node.id, "in", p.key);
      const y2 = port(r.node.id, "in", p.key);
      const x1 = l.x + l.w;
      const mid = (x1 + r.x) / 2;
      return { ...p, d: a === l ? `M${x1} ${y1}C${mid} ${y1} ${mid} ${y2} ${r.x} ${y2}` : `M${r.x} ${y2}C${mid} ${y2} ${mid} ${y1} ${x1} ${y1}` };
    }
    const way = a.side === 0 ? -1 : 1;
    const x = a.side === 0 ? a.x : a.x + a.w;
    const out = x + way * tracks.get(p.key)! * step;
    const y1 = port(p.a, "out", p.key);
    const y2 = port(p.b, "out", p.key);
    const bend = Math.min(6, Math.abs(y2 - y1) / 2) * Math.sign(y2 - y1);
    const turn = Math.abs(bend) * way;
    return { ...p, d: `M${x} ${y1}H${out - turn}Q${out} ${y1} ${out} ${y1 + bend}V${y2 - bend}Q${out} ${y2} ${out - turn} ${y2}H${x}` };
  });
  return { places, links, height, narrow };
}

export function AgentGraph({
  nodes, calls = [], edges = [], now, heatWindow = 20_000, onSelect, formatCost = dollars, title = "Agent graph", className,
}: AgentGraphProps) {
  const box = React.useRef<HTMLDivElement>(null);
  const closeRef = React.useRef<HTMLButtonElement>(null);
  const root = React.useRef<HTMLElement>(null);
  const more = React.useRef<HTMLDivElement>(null);
  const width = useWidth(box) || 760;
  const clock = useClock(now === undefined && calls.length > 0);
  const time = now ?? clock;
  const [lit, setLit] = React.useState<string | null>(null);
  const [open, setOpen] = React.useState<string | null>(null);
  const id = React.useId();
  // What was there at the start pops in on the spot and sends no pulse
  const [first] = React.useState(() => ({ nodes: new Set(nodes.map((n) => n.id)), calls: new Set(calls.map((c) => c.id + c.status)) }));
  const [, settle] = React.useState(0);
  const [gone, setGone] = React.useState<{ places: Place[]; links: Link[] } | null>(null);
  useSeen(root);
  useFlip(root);
  useMorph(more);

  const all = [...new Map(nodes.map((n) => [n.id, n])).values()];
  const byId = new Map(all.map((n) => [n.id, n]));
  const known = calls.filter((c) => byId.has(c.from) && byId.has(c.to) && c.from !== c.to);
  const keyOf = (a: string, b: string) => JSON.stringify([a, b].sort());
  const pairs = new Map<string, Omit<Link, "d">>();
  for (const [a, b] of [...edges, ...known.map((c) => [c.from, c.to] as [string, string])]) {
    if (byId.has(a) && byId.has(b) && a !== b && !pairs.has(keyOf(a, b))) pairs.set(keyOf(a, b), { key: keyOf(a, b), a, b, recent: 0, live: false, failed: false });
  }
  for (const c of known) {
    const p = pairs.get(keyOf(c.from, c.to))!;
    if (time - c.at <= heatWindow) p.recent++;
    p.live ||= c.status === "pending";
    p.failed = c.status === "error" && time - c.at <= heatWindow;
  }
  const { places, links, height, narrow } = layout(all, [...pairs.values()], width);
  const at = new Map(places.map((p) => [p.node.id, p]));

  // A node that left shrinks away while its lines pull back to the ones that stay
  const before = React.useRef({ places, links });
  const ids = JSON.stringify(all.map((n) => n.id));
  React.useLayoutEffect(() => {
    const left = before.current.places.filter((p) => !at.has(p.node.id));
    if (left.length) setGone({ places: left, links: before.current.links.filter((l) => at.has(l.a) !== at.has(l.b)) });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only when nodes come or go
  }, [ids]);
  React.useLayoutEffect(() => { before.current = { places, links }; });
  React.useEffect(() => {
    if (!gone) return;
    const timer = setTimeout(() => setGone(null), 400);
    return () => clearTimeout(timer);
  }, [gone]);

  const pulses = known.slice(-12).filter((c) => !first.calls.has(c.id + c.status)).map((c) => {
    const l = links.find((x) => x.key === keyOf(c.from, c.to))!;
    const answer = c.status === "ok" || c.status === "error";
    return {
      key: `${c.id}${c.status}`, d: l.d, answer, back: (l.a === c.from) === answer, to: at.get(answer ? c.from : c.to)!,
      kind: c.status === "error" ? "failed" : [c.from, c.to].some((n) => byId.get(n)!.kind === "user") ? "you" : undefined,
    };
  });
  const busiest = Math.max(4, ...links.map((l) => l.recent));
  const lastMinute = known.filter((c) => time - c.at < 60_000);
  const count = (node: string) => lastMinute.filter((c) => c.from === node || c.to === node).length;
  const need = all.filter((n) => n.status === "waiting").length;
  const failed = all.filter((n) => n.status === "error").length;
  const working = all.filter((n) => n.status === "working").length;
  const cost = all.reduce((s, n) => s + (Number.isFinite(n.cost) ? n.cost! : 0), 0);
  const selected = open !== null ? byId.get(open) : undefined;
  const focus = lit ?? selected?.id;

  const pick = (node: GraphNode | null) => {
    if (!node && open !== null) document.getElementById(`${id}-${open}`)?.focus();
    setOpen(node?.id ?? null);
    onSelect?.(node);
  };
  React.useEffect(() => { if (open !== null) closeRef.current?.focus({ preventScroll: true }); }, [open]);

  return (
    <section
      ref={root} className={cx("ami ami-panel ami-graph", className)} aria-label={title}
      onKeyDown={(e) => { if (e.key === "Escape" && selected) { e.preventDefault(); pick(null); } }}
    >
      <Base />
      <PanelStyle />
      <MotionStyle />
      <style href="ami-graph-1" precedence="ami">{css}</style>
      <header className="ami-head">
        <h3>{title}</h3>
        <span role="status">{[need && `${need} ${need === 1 ? "needs" : "need"} you`, failed && `${failed} failed`, `${working} working`].filter(Boolean).join(", ")}</span>
        <span className="ami-head__end ami-graph__sum">
          <span suppressHydrationWarning>{times(lastMinute.length)} in the last minute</span>
          {cost > 0 && <b><Roll text={formatCost(cost)} /></b>}
        </span>
      </header>
      <div ref={box} className="ami-graph__field" data-narrow={narrow || undefined} data-lit={focus !== undefined ? "" : undefined} style={{ height: all.length ? height : undefined }}>
        {!all.length && <p className="ami-graph__empty">Agents show up here when the run starts.</p>}
        <svg width={width} height={all.length ? height : 0} aria-hidden="true">
          {links.map((l) => (
            <path
              key={l.key} d={l.d} pathLength={1} className="ami-draw" data-on={l.a === focus || l.b === focus || undefined}
              data-state={l.live ? "live" : l.failed ? "failed" : l.recent ? "recent" : undefined}
              strokeWidth={1.25 + (l.recent / busiest) * 2.25}
              style={{ "--i": ![l.a, l.b].every((n) => first.nodes.has(n)) ? 3 : 2 + Math.max(...[l.a, l.b].map((n) => places.indexOf(at.get(n)!))) * 0.8 } as React.CSSProperties}
            />
          ))}
        </svg>
        <svg className="ami-graph__over" aria-hidden="true">
          {gone?.links.map((l) => <path key={l.key} d={l.d} pathLength={1} data-gone={at.has(l.a) ? "end" : "start"} />)}
          {pulses.map((p) => <path key={p.key} d={p.d} pathLength={1} data-tail="" data-back={p.back || undefined} data-kind={p.kind} />)}
        </svg>
        {gone?.places.map((p) => <span key={p.node.id} className="ami-graph__gone" aria-hidden="true" style={{ left: p.x, top: p.y, width: p.w, height: p.h }}>{narrow ? p.node.short ?? p.node.name : p.node.name}</span>)}
        {pulses.map((p) => (
          <React.Fragment key={p.key}>
            <i data-back={p.back || undefined} data-answer={p.answer || undefined} data-kind={p.kind} style={{ offsetPath: `path("${p.d}")` }} />
            <span className="ami-graph__ring" data-kind={p.kind} style={{ left: p.to.x, top: p.to.y, width: p.to.w, height: p.to.h }} />
          </React.Fragment>
        ))}
        {!!all.length && (
          <ul>
            {places.map(({ node, x, y, w, h }, i) => {
              const state = node.kind === "tool" ? undefined : node.status && STATES[node.status];
              const n = count(node.id);
              const line = node.kind === "tool" ? undefined : state && node.status !== "working" ? state.word : node.doing ?? state?.word ?? node.detail;
              // A newcomer slides out of the first node it is linked to
              const link = first.nodes.has(node.id) ? undefined : links.find((l) => l.a === node.id || l.b === node.id);
              const home = link && at.get(link.a === node.id ? link.b : link.a);
              return (
                <li key={node.id}>
                  <button
                    className="ami-in" onAnimationEnd={(e) => { if (e.target === e.currentTarget && !e.currentTarget.dataset.flip) { e.currentTarget.dataset.flip = node.id; settle((n) => n + 1); } }}
                    id={`${id}-${node.id}`} type="button" aria-expanded={selected?.id === node.id} data-status={node.status}
                    style={{ left: x, top: y, width: w, height: h, "--i": first.nodes.has(node.id) ? i * 1.4 : 0, ...(home && { "--fx": `${home.x - x}px`, "--fy": `${home.y - y}px` }) } as React.CSSProperties} title={node.name}
                    onClick={() => pick(selected?.id === node.id ? null : node)}
                    onPointerEnter={() => setLit(node.id)} onPointerLeave={() => setLit(null)} onFocus={() => setLit(node.id)} onBlur={() => setLit(null)}
                  >
                    {!narrow && <span className="ami-graph__icon" aria-hidden="true">{node.icon ?? [...node.name][0]}</span>}
                    <span className="ami-graph__text">
                      <b>{narrow ? node.short ?? node.name : node.name}</b>
                      <span className="ami-sr">, {KINDS[node.kind]}, </span>
                      {line && <span data-status={node.status}>{line}</span>}
                    </span>
                    {state && <Mark state={state.mark} />}
                    {node.kind === "tool" && !narrow && n > 0 && <span className="ami-graph__n" aria-hidden="true" suppressHydrationWarning>{n}</span>}
                    <span className="ami-sr" suppressHydrationWarning>, {times(n)} in the last minute</span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
      <ul className="ami-sr" aria-label="Who calls whom">
        {links.map((l) => <li key={l.key} suppressHydrationWarning>{byId.get(l.a)!.name} and {byId.get(l.b)!.name}: {times(lastMinute.filter((c) => keyOf(c.from, c.to) === l.key).length)} in the last minute{l.live ? ", one in progress" : ""}{l.failed ? ", the last one failed" : ""}</li>)}
      </ul>
      <div ref={more}>
      {selected ? (
        <div key={selected.id} role="dialog" aria-labelledby={`${id}-open`} className="ami-graph__detail">
          <div>
            <h4 id={`${id}-open`}>{selected.name}</h4>
            <span>{[KINDS[selected.kind], selected.detail, selected.cost !== undefined && formatCost(selected.cost)].filter(Boolean).join(", ")}</span>
            <button ref={closeRef} type="button" className="ami-btn" onClick={() => pick(null)}>Close</button>
          </div>
          {selected.doing && <p>{selected.doing}</p>}
          <ol aria-label="Latest calls">
            {known.filter((c) => c.from === selected.id || c.to === selected.id).slice(-5).reverse().map((c) => (
              <li key={c.id}>
                <Mark state={c.status === "pending" ? "running" : c.status === "error" ? "failed" : "done"} />
                <span>{c.from === selected.id ? `To ${byId.get(c.to)!.name}` : `From ${byId.get(c.from)!.name}`}</span>
                <span className="ami-graph__label" title={c.label}>{c.label}</span>
                <span>{c.status === "pending" ? "In progress" : c.status === "error" ? "Failed" : c.ms !== undefined ? formatDuration(c.ms) : "Done"}</span>
              </li>
            ))}
          </ol>
        </div>
      ) : (
        links.length > 0 && <p className="ami-graph__key"><span>A thicker line had more calls in the last {Math.round(heatWindow / 1000)}s</span><span data-live="">Call in progress</span></p>
      )}
      </div>
    </section>
  );
}

const css = `
.ami-graph { container-type: inline-size; }
.ami-graph__sum { color: var(--muted); }
.ami-graph__sum b { padding-right: 6px; color: var(--ink); font-weight: 500; }
.ami-graph__field { position: relative; }
.ami-graph__empty { padding: 20px 16px; color: var(--muted); }
.ami-graph__field > svg { position: absolute; inset: 0; }
.ami-graph__field > svg path { fill: none; stroke: var(--strong); transition: opacity 160ms, stroke 200ms, stroke-width 700ms, d 320ms var(--ease); }
.ami-graph__field > svg path[data-state="recent"] { stroke: var(--muted); }
.ami-graph__field > svg path[data-state="live"] { stroke: var(--accent); }
.ami-graph__field > svg path[data-state="failed"] { stroke: var(--bad); }
.ami-graph__field[data-lit] > svg path:not([data-on]) { opacity: 0.18; }
.ami-graph__field > .ami-graph__over { width: 100%; height: 100%; pointer-events: none; }
.ami-graph__field [data-kind="you"] { --dye: var(--warn); }
.ami-graph__field [data-kind="failed"] { --dye: var(--bad); }
.ami-graph__field > svg path[data-tail] { stroke: var(--dye, var(--accent)); stroke-width: 2.5; stroke-dasharray: 0.16 1.4; stroke-dashoffset: 0.16; animation: ami-graph-tail 800ms ease-in-out backwards; }
.ami-graph__field > svg path[data-tail][data-back] { animation-name: ami-graph-tail-back; }
.ami-graph__field > svg path[data-gone] { stroke-dasharray: 1 1.4; stroke-dashoffset: 1; animation: ami-graph-pull 320ms var(--ease); }
.ami-graph__field > svg path[data-gone="start"] { animation-name: ami-graph-pull-back; }
.ami-graph__field > i { position: absolute; top: 0; left: 0; width: 8px; height: 8px; border-radius: 50%; background: var(--dye, var(--accent)); opacity: 0; animation: ami-graph-go 800ms ease-in-out; pointer-events: none; }
.ami-graph__field > i[data-answer] { border: 2px solid var(--dye, var(--accent)); background: var(--surface); }
.ami-graph__field > i[data-back] { animation-direction: reverse; }
.ami-graph__ring { position: absolute; border: 1.5px solid var(--dye, var(--accent)); border-radius: 10px; opacity: 0; animation: ami-graph-ring 600ms ease-out 760ms; pointer-events: none; }
.ami-graph__gone { position: absolute; display: flex; align-items: center; padding: 0 12px; border: 1px solid var(--line); border-radius: 8px; background: var(--surface); overflow: hidden; white-space: nowrap; opacity: 0; animation: ami-graph-leave 320ms var(--ease); }
@keyframes ami-graph-go { from { offset-distance: 0%; opacity: 1; } to { offset-distance: 100%; opacity: 1; } }
@keyframes ami-graph-tail { from { stroke-dashoffset: 0.16; opacity: 0.45; } to { stroke-dashoffset: -0.84; opacity: 0.45; } }
@keyframes ami-graph-tail-back { from { stroke-dashoffset: -1; opacity: 0.45; } to { stroke-dashoffset: 0; opacity: 0.45; } }
@keyframes ami-graph-ring { from { opacity: 0.8; } to { opacity: 0; transform: scale(1.05, 1.24); } }
@keyframes ami-graph-pull { from { stroke-dashoffset: 0; } }
@keyframes ami-graph-pull-back { from { stroke-dashoffset: 0; } to { stroke-dashoffset: -1; } }
@keyframes ami-graph-leave { from { opacity: 1; } to { opacity: 0; transform: scale(0.8); } }
@keyframes ami-graph-pop { from { opacity: 0; transform: translate(var(--fx, 0), var(--fy, 0)) scale(0.9); } }
@keyframes ami-graph-breathe { 50% { opacity: 1; } }
.ami-graph__field button.ami-in { transform-origin: 0 0; animation-name: ami-graph-pop; }
.ami-graph__field button:is([data-status="working"], [data-status="waiting"])::after { content: ""; position: absolute; inset: -4px; border: 3px solid color-mix(in srgb, var(--accent) 26%, transparent); border-radius: 11px; opacity: 0; animation: ami-graph-breathe 3s ease-in-out infinite; pointer-events: none; }
.ami-graph__field button[data-status="waiting"]::after { border-color: color-mix(in srgb, var(--warn) 30%, transparent); animation-duration: 1.9s; }
.ami-graph__field button { position: absolute; display: flex; align-items: center; gap: 10px; padding: 0 12px; border: 1px solid var(--line); border-radius: 8px; background: var(--surface); text-align: left; cursor: pointer; transition: border-color 120ms; }
.ami-graph__field button:is(:hover, [aria-expanded="true"]) { border-color: var(--ink); }
.ami-graph__field button[data-status="waiting"] { border-color: var(--warn); }
.ami-graph__field button[data-status="error"] { border-color: var(--bad); }
.ami-graph__icon { flex: none; display: grid; place-items: center; width: 24px; height: 24px; border-radius: 50%; background: var(--fill); font-size: 12px; font-weight: 500; }
.ami-graph__icon svg { display: block; max-width: 16px; max-height: 16px; }
.ami-graph__text { display: grid; flex: 1; min-width: 0; }
.ami-graph__text > :not(.ami-sr) { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ami-graph__text b { font-weight: 500; }
.ami-graph__text > span:not(.ami-sr) { color: var(--muted); font-size: 12px; }
.ami-graph__text > span[data-status="waiting"] { color: var(--warn); }
.ami-graph__text > span[data-status="error"] { color: var(--bad); }
.ami-graph__n { color: var(--muted); font-size: 12px; }
.ami-graph__field[data-narrow] button { gap: 6px; padding: 0 8px; }
.ami-graph__key { display: flex; flex-wrap: wrap; gap: 2px 18px; padding: 10px 16px; border-top: 1px solid var(--line); color: var(--muted); font-size: 12px; }
.ami-graph__key [data-live]::before { content: ""; display: inline-block; width: 14px; margin-right: 7px; border-top: 2px solid var(--accent); vertical-align: 4px; }
.ami-graph__detail > * { animation: ami-swap 260ms var(--ease); }
.ami-graph__detail { padding: 10px 10px 14px 16px; border-top: 1px solid var(--line); background: var(--bg); }
.ami-graph__detail > div { display: flex; flex-wrap: wrap; align-items: center; gap: 2px 10px; }
.ami-graph__detail h4 { min-width: 0; font-size: 14px; font-weight: 600; overflow-wrap: anywhere; }
.ami-graph__detail > div > span { color: var(--muted); }
.ami-graph__detail > div > .ami-btn { margin-left: auto; }
.ami-graph__detail > p { color: var(--body); }
.ami-graph__detail ol { margin-top: 8px; padding-right: 6px; }
.ami-graph__detail li { display: flex; flex-wrap: wrap; align-items: center; gap: 0 9px; padding: 3px 0; }
.ami-graph__label { flex: 1; min-width: 0; color: var(--muted); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ami-graph__detail li > span:last-child { color: var(--muted); }
`;
