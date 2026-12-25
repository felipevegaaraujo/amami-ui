"use client";

import * as React from "react";

/*
 * Threat Model: a data-flow diagram. Who and what an agent exchanges data with, which flows cross
 * a trust boundary, and which of them are risky. Every line has a number, listed below with what it
 * carries. Self-contained; MIT, amami-ui.
 */

export type ThreatNode = {
  id: string;
  name: string;
  detail?: string;
  /** person and service are outside parties, agent does the work, store keeps data */
  kind: "person" | "agent" | "service" | "store";
  /** Its spot on the grid; halves are fine */
  col: number;
  row: number;
  photo?: string;
  logo?: React.ReactNode;
  /** Short facts, as "eu-west-1" */
  tags?: string[];
};

export type ThreatBoundary = { id: string; label: string; nodes: string[] };

export type ThreatFlow = {
  id: string;
  from: string;
  to: string;
  /** What travels */
  label: string;
  data?: "pii" | "secret" | "internal" | "public";
  encrypted?: boolean;
  redacted?: boolean;
  risk?: { level: "high" | "medium"; title: string; fix?: string };
};

export type ThreatModelProps = {
  name: string;
  nodes: ThreatNode[];
  boundaries?: ThreatBoundary[];
  flows: ThreatFlow[];
  /** Flow ids in the order a request takes them; every flow in order when left out */
  trace?: string[];
  /** ms per flow while tracing */
  pace?: number;
  /** A risk was marked fixed */
  onResolve?: (flowId: string) => void;
  className?: string;
};

/* amami:shared core mark width panel icon motion seen */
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

const DATA = { pii: "Personal data", secret: "Secrets", internal: "Internal data", public: "Public data" };
type Box = { x: number; y: number; w: number; h: number };
type Line = { flow: ThreatFlow; n: number; d: string; tip: string; mid: [number, number]; side: "left" | "right" | "top" | "bottom" };

const inside = (b: Box, x: number, y: number, pad: number) => x > b.x - pad && x < b.x + b.w + pad && y > b.y - pad && y < b.y + b.h + pad;
/** Where the ray from the middle of a box towards a point leaves the box. */
function edge(b: Box, x: number, y: number): [number, number] {
  const cx = b.x + b.w / 2;
  const cy = b.y + b.h / 2;
  const dx = x - cx;
  const dy = y - cy;
  const t = Math.min(dx ? b.w / 2 / Math.abs(dx) : Infinity, dy ? b.h / 2 / Math.abs(dy) : Infinity);
  return Number.isFinite(t) ? [cx + dx * t, cy + dy * t] : [cx, b.y];
}

function layout(nodes: ThreatNode[], boundaries: ThreatBoundary[], flows: ThreatFlow[], width: number) {
  const span = (key: "col" | "row") => Math.max(...nodes.map((n) => n[key])) - Math.min(...nodes.map((n) => n[key]));
  // Narrow, the diagram turns: left to right becomes top to bottom
  const turned = width < 640 && span("row") < span("col");
  const [across, down] = turned ? (["row", "col"] as const) : (["col", "row"] as const);
  const cols = span(across);
  const w = Math.max(92, Math.min(170, (width - 56 - cols * 56) / (cols + 1)));
  const h = 62;
  const step = Math.max(w + 48, Math.min(300, (width - 56 - w) / Math.max(1, cols)));
  const full = Math.max(width, cols * step + w + 56);
  const left = (full - cols * step - w) / 2;
  // Turned, lines come in from above, so a boundary's name gets its own row
  const [top, gap] = turned ? [62, 156] : [46, 138];
  const [minX, minY] = [Math.min(...nodes.map((n) => n[across])), Math.min(...nodes.map((n) => n[down]))];
  const at = new Map(nodes.map((n) => [n.id, { x: left + (n[across] - minX) * step, y: top + (n[down] - minY) * gap, w, h }] as const));
  const height = top + span(down) * gap + h + 32;

  const areas = boundaries.flatMap((b) => {
    const list = b.nodes.flatMap((n) => at.get(n) ?? []);
    if (!list.length) return [];
    const x = Math.min(...list.map((l) => l.x)) - 15;
    const y = Math.min(...list.map((l) => l.y)) - (turned ? 44 : 28);
    return [{ ...b, x, y, w: Math.max(...list.map((l) => l.x + l.w)) + 15 - x, h: Math.max(...list.map((l) => l.y + l.h)) + 15 - y }];
  });

  const pairs = new Map<string, number>();
  const pairOf = (f: ThreatFlow) => JSON.stringify([f.from, f.to].sort());
  const lines: Line[] = [];
  flows.forEach((flow, i) => {
    const a = at.get(flow.from)!;
    const b = at.get(flow.to)!;
    const [ax, ay, bx, by] = [a.x + w / 2, a.y + h / 2, b.x + w / 2, b.y + h / 2];
    // The same side for both directions of a pair, so they bow apart
    const flip = flow.from < flow.to ? 1 : -1;
    const long = Math.hypot(bx - ax, by - ay) || 1;
    const nx = (-(by - ay) / long) * flip;
    const ny = ((bx - ax) / long) * flip;
    const count = flows.filter((f) => pairOf(f) === pairOf(flow)).length;
    const nth = pairs.get(pairOf(flow)) ?? 0;
    pairs.set(pairOf(flow), nth + 1);
    const wish = (nth - (count - 1) / 2) * 56;
    const curve = (bend: number) => {
      const c: [number, number] = [(ax + bx) / 2 + nx * bend * 2, (ay + by) / 2 + ny * bend * 2];
      const s = edge(a, ...c);
      const e = edge(b, ...c);
      const on = (t: number): [number, number] => [0, 1].map((k) => (1 - t) ** 2 * s[k] + 2 * t * (1 - t) * c[k] + t * t * e[k]) as [number, number];
      return { c, s, e, on };
    };
    // The straightest curve that keeps clear of other nodes, other numbers and the edge
    let best = { cost: Infinity, bend: 0, t: 0.5 };
    for (const off of [0, 24, -24, 48, -48, 72, -72, 100, -100, 130, -130]) {
      const { on } = curve(wish + off);
      let cost = Math.abs(wish + off) / 12;
      for (let t = 1; t < 20; t++) {
        const [x, y] = on(t / 20);
        for (const [id, box] of at) if (id !== flow.from && id !== flow.to && inside(box, x, y, 8)) cost += 20;
        if (x < 4 || y < 4 || x > full - 4 || y > height - 4) cost += 20;
      }
      // The number may slide along the line to find room
      for (const t of [0.5, 0.42, 0.58, 0.34, 0.66, 0.26, 0.74]) {
        const [mx, my] = on(t);
        let spot = cost + Math.abs(t - 0.5) * 8;
        for (const box of at.values()) if (inside(box, mx, my, 12)) spot += 60;
        for (const l of lines) if (Math.hypot(l.mid[0] - mx, l.mid[1] - my) < 28) spot += 60;
        for (const area of areas) if (my > area.y - 12 && my < area.y + 33 && mx > area.x && mx < area.x + 26 + area.label.length * 6.5) spot += 60;
        if (mx < 15 || mx > full - 15 || my < 15) spot += 60;
        if (spot < best.cost) best = { cost: spot, bend: wish + off, t };
      }
    }
    const { c, s, e, on } = curve(best.bend);
    const turn = Math.atan2(e[1] - c[1], e[0] - c[0]);
    const wing = (by: number) => `${e[0] - 8 * Math.cos(turn + by)} ${e[1] - 8 * Math.sin(turn + by)}`;
    const side = Math.abs(e[0] - b.x) < 1 ? "left" : Math.abs(e[0] - b.x - w) < 1 ? "right" : Math.abs(e[1] - b.y) < 1 ? "top" : "bottom";
    lines.push({ flow, n: i + 1, d: `M${s[0]} ${s[1]}Q${c[0]} ${c[1]} ${e[0]} ${e[1]}`, tip: `M${e[0]} ${e[1]}L${wing(0.42)}L${wing(-0.42)}Z`, mid: on(best.t), side });
  });
  return { at, areas, lines, full, height };
}

export function ThreatModel({ name, nodes, boundaries = [], flows, trace, pace = 1300, onResolve, className }: ThreatModelProps) {
  const id = React.useId();
  const root = React.useRef<HTMLElement>(null);
  const box = React.useRef<HTMLDivElement>(null);
  const width = useWidth(box) || 760;
  const [open, setOpen] = React.useState<string | null>(null);
  const [only, setOnly] = React.useState<string | null>(null);
  const [fixed, setFixed] = React.useState<string[]>([]);
  const [step, setStep] = React.useState<number | null>(0);
  useSeen(root);

  const known = [...new Map(nodes.filter((n) => Number.isFinite(n.col) && Number.isFinite(n.row)).map((n) => [n.id, n])).values()];
  const byId = new Map(known.map((n) => [n.id, n]));
  const real = [...new Map(flows.filter((f) => byId.has(f.from) && byId.has(f.to) && f.from !== f.to).map((f) => [f.id, f])).values()];
  const { at, areas, lines, full, height } = known.length ? layout(known, boundaries, real, width) : { at: new Map<string, Box>(), areas: [], lines: [], full: width, height: 0 };
  const riskOf = (f: ThreatFlow) => (f.risk && !fixed.includes(f.id) ? f.risk.level : undefined);
  const risky = real.filter(riskOf);
  const order = (trace ?? real.map((f) => f.id)).flatMap((t) => lines.find((l) => l.flow.id === t) ?? []);
  const beat = Math.min(4000, Math.max(500, pace || 0));
  const now = step !== null ? order[step] : undefined;
  const held = open !== null || only !== null;
  const nameOf = (n: string) => byId.get(n)!.name;
  const zoneOf = (n: string) => boundaries.find((b) => b.nodes.includes(n))?.label;
  const touching = (n: string) => real.filter((f) => f.from === n || f.to === n);
  const listed = only !== null && byId.has(only) ? lines.filter((l) => l.flow.from === only || l.flow.to === only) : lines;

  React.useEffect(() => { if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) setStep(null); }, []);
  React.useEffect(() => {
    if (step === null || held) return;
    let timer = setTimeout(function next() {
      if (root.current?.hasAttribute("data-unseen")) timer = setTimeout(next, 200);
      else setStep(step + 1 < order.length ? step + 1 : null);
    }, beat);
    return () => clearTimeout(timer);
  }, [step, held, beat, order.length]);

  const resolve = (flowId: string) => {
    setFixed([...fixed, flowId]);
    onResolve?.(flowId);
    document.getElementById(`${id}-${flowId}`)?.focus();
  };

  return (
    <section
      ref={root} className={cx("ami ami-panel ami-threat", className)} aria-label={name}
      onKeyDown={(e) => {
        if (e.key !== "Escape" || !held) return;
        e.preventDefault();
        if (open !== null) document.getElementById(`${id}-${open}`)?.focus();
        if (open !== null) setOpen(null); else setOnly(null);
      }}
    >
      <Base />
      <PanelStyle />
      <MotionStyle />
      <style href="ami-threat-1" precedence="ami">{css}</style>
      <header className="ami-head">
        <h3>{name}</h3>
        <span>{risky.length ? `${risky.length} of ${real.length} flows at risk` : real.length ? `${real.length} ${real.length === 1 ? "flow" : "flows"}, no open risk` : "No flows yet"}</span>
        {order.length > 0 && <div className="ami-head__end"><button type="button" className="ami-btn" onClick={() => { setOpen(null); setOnly(null); setStep(step === null ? 0 : null); }}><Icon name={step === null ? "play" : "stop"} size={14} />{step === null ? "Trace a request" : "Stop"}</button></div>}
      </header>
      <p className="ami-sr" role="status">{now && !held ? `${now.flow.label}, from ${nameOf(now.flow.from)} to ${nameOf(now.flow.to)}${riskOf(now.flow) ? `, at risk: ${now.flow.risk!.title}` : ""}` : ""}</p>
      <div ref={box} className="ami-threat__scroll" role="region" aria-label={`${name}, diagram`} tabIndex={0}>
        {!known.length ? <p className="ami-threat__empty">People, agents and stores show up here with the data between them.</p> : (
          <div style={{ width: full, height }}>
            {areas.map((a, i) => <div key={a.id} className="ami-threat__area ami-in" style={{ left: a.x, top: a.y, width: a.w, height: a.h, "--i": i } as React.CSSProperties}><span>{a.label}</span></div>)}
            <svg width={full} height={height} aria-hidden="true">
              {lines.map((l, i) => (
                <g key={l.flow.id} data-risk={riskOf(l.flow)} data-on={(now === l && !held) || open === l.flow.id || undefined} data-dim={(only !== null && !listed.includes(l)) || undefined}>
                  <path className="ami-draw" pathLength={1} style={{ "--i": i + 3 } as React.CSSProperties} d={l.d} /><path data-tip="" className="ami-in" style={{ "--i": i * 1.5 + 14 } as React.CSSProperties} d={l.tip} />
                </g>
              ))}
            </svg>
            {now && !held && <i key={step} className="ami-threat__light" data-risk={riskOf(now.flow)} style={{ offsetPath: `path("${now.d}")`, animationDuration: `${beat * 0.62}ms` }} />}
            {known.map((n, i) => {
              const b = at.get(n.id)!;
              const count = touching(n.id).length;
              const bad = touching(n.id).filter(riskOf).length;
              return (
                <button
                  key={n.id} type="button" className="ami-threat__node ami-in" data-kind={n.kind} aria-pressed={only === n.id}
                  title={[n.name, n.detail, ...(n.tags ?? [])].filter(Boolean).join(", ")} style={{ left: b.x, top: b.y, width: b.w, height: b.h, "--i": i + 1 } as React.CSSProperties}
                  onClick={() => { setOpen(null); setOnly(only === n.id ? null : n.id); }}
                >
                  {now && !held && now.flow.to === n.id && <i key={step} data-risk={riskOf(now.flow)} data-side={now.side} style={{ animationDelay: `${beat * 0.55}ms` }} />}
                  {(n.photo || n.logo) && b.w > 130 && <span className="ami-threat__logo" aria-hidden="true">{n.photo ? <img src={n.photo} alt="" /> : n.logo}</span>}
                  <span><b>{n.name}</b>{n.detail && <span>{n.detail}</span>}</span>
                  <span className="ami-sr">, {n.kind === "store" ? "stored data" : n.kind}, {count} {count === 1 ? "flow" : "flows"}{bad ? `, ${bad} at risk` : ""}</span>
                </button>
              );
            })}
            {lines.map((l, i) => (
              <button
                key={l.flow.id} type="button" tabIndex={-1} aria-hidden="true" className="ami-threat__n ami-pop-in" title={l.flow.label} data-risk={riskOf(l.flow)} data-on={open === l.flow.id || undefined}
                style={{ left: l.mid[0], top: l.mid[1], animationDelay: `${420 + i * 70}ms` }} onClick={() => { setOnly(null); setOpen(open === l.flow.id ? null : l.flow.id); }}
              >{l.n}</button>
            ))}
          </div>
        )}
      </div>
      {known.length > 0 && (
        <ul className="ami-threat__key" aria-hidden="true">
          <li data-kind="service">Person or service</li><li data-kind="agent">Agent</li><li data-kind="store">Stored data</li>{areas.length > 0 && <li data-kind="area">Trust boundary</li>}
        </ul>
      )}
      {listed.length > 0 && (
        <ul className="ami-threat__flows" aria-label={only !== null ? `Flows of ${nameOf(only)}` : "Flows"}>
          {listed.map((l) => {
            const f = l.flow;
            const isOpen = open === f.id;
            const risk = riskOf(f);
            const [a, b] = [zoneOf(f.from), zoneOf(f.to)];
            return (
              <li key={f.id} data-on={(now === l && !held) || undefined}>
                <button type="button" id={`${id}-${f.id}`} aria-expanded={isOpen} aria-controls={`${id}-${f.id}-more`} onClick={() => setOpen(isOpen ? null : f.id)}>
                  <span className="ami-threat__n" data-risk={risk}>{l.n}</span>
                  <span className="ami-threat__what"><b>{f.label}</b><span>{nameOf(f.from)} to {nameOf(f.to)}</span></span>
                  <span className="ami-threat__data">{DATA[f.data ?? "internal"]}{f.redacted ? ", redacted" : ""}</span>
                  <span className="ami-threat__data">{f.encrypted ? <><Icon name="lock" size={13} />Encrypted</> : "Not encrypted"}</span>
                  <span className="ami-threat__risk" data-risk={risk}>{f.risk && <span key={risk ?? "ok"} className="ami-swap"><Mark state={risk === "high" ? "failed" : risk ? "waiting" : "done"} />{risk === "high" ? "High risk" : risk ? "Some risk" : "Fixed"}</span>}</span>
                </button>
                <div id={`${id}-${f.id}-more`} className="ami-fold" data-open={isOpen || undefined} inert={!isOpen}>
                  <div>
                    <div className="ami-threat__more">
                      {f.risk && <p><b>{f.risk.title}</b></p>}
                      <p>{a === b ? `Stays inside ${a ?? "the outside world"}` : `Crosses from ${a ?? "outside"} into ${b ?? "the outside"}`}</p>
                      {f.risk?.fix && <p>{risk ? "To fix it: " : "Fixed: "}{f.risk.fix}</p>}
                      {risk && <button type="button" className="ami-btn" onClick={() => resolve(f.id)}>Mark fixed</button>}
                    </div>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

const css = `
.ami-threat { container-type: inline-size; --high: var(--bad); }
.ami-threat__empty { padding: 20px 16px; color: var(--muted); }
.ami-threat__scroll { overflow-x: auto; }
.ami-threat__scroll:focus-visible { outline-offset: -2px; }
.ami-threat__scroll > div { position: relative; }
.ami-threat__scroll svg { position: absolute; inset: 0; }
.ami-threat__area { position: absolute; border: 1px dashed var(--strong); border-radius: 12px; background: var(--bg); }
.ami-threat__area > span { position: absolute; z-index: 1; left: 9px; top: 4px; max-width: calc(100% - 20px); padding: 0 4px; background: var(--bg); color: var(--muted); font-size: 12px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ami-threat g { color: var(--muted); transition: opacity 200ms, color 200ms; }
.ami-threat g[data-risk="high"] { color: var(--bad); }
.ami-threat g[data-risk="medium"] { color: var(--warn); }
.ami-threat g[data-dim] { opacity: 0.2; }
.ami-threat g path { fill: none; stroke: currentColor; stroke-width: 1.25; transition: stroke-width 200ms; }
.ami-threat g[data-on]:not([data-risk]) { color: var(--ink); }
.ami-threat g[data-on] path:not([data-tip]) { stroke-width: 2.25; }
.ami-threat g path[data-tip] { fill: currentColor; stroke: none; }
.ami-threat__light { position: absolute; z-index: 1; left: 0; top: 0; width: 26px; height: 6px; border-radius: 3px; background: linear-gradient(90deg, transparent, var(--accent)); offset-anchor: right; opacity: 0; animation: ami-threat-go linear; pointer-events: none; }
.ami-threat__light[data-risk="high"] { background: linear-gradient(90deg, transparent, var(--bad)); }
.ami-threat__light[data-risk="medium"] { background: linear-gradient(90deg, transparent, var(--warn)); }
[data-unseen] :is(.ami-threat__light, .ami-threat__n, .ami-threat__node > i) { animation-play-state: paused; }
.ami-threat__node { position: absolute; display: flex; align-items: center; gap: 9px; padding: 4px 12px; border: 1px solid var(--ink); border-radius: 2px; background: var(--surface); line-height: 17px; text-align: left; overflow: hidden; cursor: pointer; }
.ami-threat__node[data-kind="agent"] { border-radius: 31px; justify-content: center; text-align: center; }
.ami-threat__node[data-kind="store"] { border-inline-color: transparent; border-radius: 0; }
.ami-threat__node:is(:hover, [aria-pressed="true"]) { background: var(--fill); }
.ami-threat__node > span:not([class]) { display: grid; min-width: 0; }
.ami-threat__node b { display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; font-weight: 500; overflow: hidden; overflow-wrap: anywhere; }
.ami-threat__node b + span { color: var(--muted); font-size: 12px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ami-threat__logo { flex: none; display: grid; width: 22px; height: 22px; }
.ami-threat__logo > * { width: 100%; height: 100%; object-fit: cover; border-radius: 4px; }
.ami-threat__node > i { --hide: inset(0 100% 0 0); --gone: inset(0 0 0 100%); position: absolute; inset: 0; background: color-mix(in srgb, var(--accent) 16%, transparent); clip-path: inset(50%); animation: ami-threat-fill 700ms ease-in-out backwards; pointer-events: none; }
.ami-threat__node > i[data-side="right"] { --hide: inset(0 0 0 100%); --gone: inset(0 100% 0 0); }
.ami-threat__node > i[data-side="top"] { --hide: inset(0 0 100%); --gone: inset(100% 0 0); }
.ami-threat__node > i[data-side="bottom"] { --hide: inset(100% 0 0); --gone: inset(0 0 100%); }
.ami-threat__node > i[data-risk="high"] { background: color-mix(in srgb, var(--bad) 16%, transparent); }
.ami-threat__node > i[data-risk="medium"] { background: color-mix(in srgb, var(--warn) 16%, transparent); }
@keyframes ami-threat-go { from { offset-distance: 0%; opacity: 1; } to { offset-distance: 100%; opacity: 1; } }
@keyframes ami-threat-fill { from { clip-path: var(--hide); } 50% { clip-path: inset(0); } to { clip-path: var(--gone); } }
.ami-threat__n { flex: none; display: grid; place-items: center; width: 22px; height: 22px; padding: 0; border: 1px solid var(--strong); border-radius: 50%; background: var(--surface); color: var(--ink); font-size: 12px; font-weight: 500; line-height: 1; transition: border-color 200ms, background-color 200ms, color 200ms; }
button.ami-threat__n { position: absolute; z-index: 2; margin: -11px; cursor: pointer; }
.ami-threat__n:is(button:hover, [data-on]) { border-color: var(--ink); }
.ami-threat__n[data-risk="high"] { border-color: var(--bad); background: var(--bad); color: var(--surface); }
.ami-threat__n[data-risk="medium"] { border-color: var(--warn); background: var(--warn); color: var(--surface); }
.ami-threat__key { display: flex; flex-wrap: wrap; gap: 4px 18px; padding: 10px 16px; border-top: 1px solid var(--line); color: var(--muted); font-size: 12px; }
.ami-threat__key li::before { content: ""; display: inline-block; width: 18px; height: 11px; margin-right: 7px; border: 1px solid var(--muted); border-radius: 1px; vertical-align: -1px; }
.ami-threat__key [data-kind="agent"]::before { border-radius: 6px; }
.ami-threat__key [data-kind="store"]::before { border-inline-color: transparent; }
.ami-threat__key [data-kind="area"]::before { border-style: dashed; border-radius: 3px; }
.ami-threat__flows > li { border-top: 1px solid var(--line); transition: background-color 200ms; }
.ami-threat__flows > li[data-on] { background: var(--bg); }
.ami-threat__flows > li > button { display: grid; grid-template-columns: 22px minmax(0, 1.6fr) minmax(0, 1fr) 110px 92px; align-items: center; gap: 2px 14px; width: 100%; min-height: 50px; padding: 6px 16px; border: 0; background: none; text-align: left; cursor: pointer; }
.ami-threat__flows > li > button:hover { background: var(--fill); }
.ami-threat__flows > li > button:focus-visible { outline-offset: -2px; }
.ami-threat__what { display: grid; min-width: 0; overflow-wrap: anywhere; line-height: 18px; }
.ami-threat__what b { font-weight: 500; }
.ami-threat__what b + span, .ami-threat__data { color: var(--muted); font-size: 12px; }
.ami-threat__data { display: flex; align-items: center; gap: 5px; }
.ami-threat__risk > span { display: flex; align-items: center; gap: 6px; font-size: 12px; white-space: nowrap; }
.ami-threat__risk[data-risk="high"] { color: var(--bad); }
.ami-threat__risk[data-risk="medium"] { color: var(--warn); }
.ami-threat__more { display: grid; justify-items: start; gap: 4px; padding: 2px 16px 14px 52px; color: var(--body); }
.ami-threat__more b { color: var(--ink); font-weight: 500; }
.ami-threat__more .ami-btn { margin-top: 6px; }
@container (max-width: 620px) {
  .ami-threat__node { padding: 4px 8px; font-size: 13px; line-height: 16px; }
  .ami-threat__node[data-kind="store"] { padding-inline: 3px; }
  .ami-threat__flows > li > button { grid-template-columns: 22px minmax(0, 1fr) auto; padding: 8px 12px; gap: 2px 10px; }
  .ami-threat__flows .ami-threat__n { grid-row: 1; align-self: start; }
  .ami-threat__risk { grid-column: 3; grid-row: 1; align-self: start; }
  .ami-threat__data { grid-column: 2 / -1; }
  .ami-threat__data + .ami-threat__data { grid-column: 3; grid-row: 2; }
  .ami-threat__data:not(.ami-threat__data + .ami-threat__data) { grid-column: 2; grid-row: 2; }
  .ami-threat__more { padding-inline: 44px 12px; }
}
`;
