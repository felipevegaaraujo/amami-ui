"use client";

import * as React from "react";

/*
 * Rewind Branches: a run that failed, went back to a checkpoint and tried again, drawn like a
 * git graph over time. What a rewind threw away stays, gray and dashed. Self-contained; MIT, amami-ui.
 */

export type RewindTask = {
  id: string;
  label: string;
  /** Seconds on the run's clock; a retry carries on from its checkpoint's time */
  start: number;
  end: number;
  failed?: boolean;
  tool?: string;
  tokens?: number;
};
export type RewindCheckpoint = { id: string; at: number; label: string };
export type RewindBranch = {
  id: string;
  name: string;
  /** The attempt it was rewound from; the one before it when left out */
  parent?: string;
  /** Id of the parent's checkpoint it starts at */
  checkpoint?: string;
  tasks: RewindTask[];
  checkpoints?: RewindCheckpoint[];
  result?: { ok: boolean; label: string };
  /** Any CSS colour */
  tone?: string;
  /** Tokens in the context before it does anything */
  base?: number;
};

export type RewindBranchesProps = {
  title?: string;
  /** In the order they ran; the first is the run itself */
  branches: RewindBranch[];
  /** Tokens */
  contextLimit?: number;
  /** Times real time */
  speed?: number;
  /** Plays again and again. Off, or with reduced motion, it shows the end. */
  autoPlay?: boolean;
  className?: string;
};

/* amami:shared core mark width count series pick panel icon motion seen */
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

/** 950, 12.4k, 1.2M */
function formatCount(n: number) {
  const safe = Number.isFinite(n) ? n : 0;
  const size = Math.abs(safe);
  if (size < 1000) return `${Math.round(safe)}`;
  const [by, unit] = size < 999_500 ? [1000, "k"] : size < 999_500_000 ? [1e6, "M"] : [1e9, "B"];
  const value = safe / by;
  return `${Math.abs(value) < 99.95 ? +value.toFixed(1) : Math.round(value)}${unit}`;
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

const LANE = 54;
const TOP = 30;
const EDGE = 10;
const sane = (n: number | undefined) => (n !== undefined && Number.isFinite(n) ? Math.max(0, n) : 0);

type Lane = Omit<RewindBranch, "parent"> & { up: number; start: number; end: number; from?: RewindCheckpoint; dye: string };
type Phase = { kind: "back" | "play" | "rest"; lane: number; ms: number };

function layout(branches: RewindBranch[]) {
  const lanes: Lane[] = [];
  for (const b of branches) {
    if (lanes.some((l) => l.id === b.id)) continue;
    // Only an earlier attempt can be rewound from, so a loop can't form
    const named = lanes.findIndex((l) => l.id === b.parent);
    const up = named >= 0 ? named : lanes.length - 1;
    const tasks = b.tasks.filter((t) => Number.isFinite(t.start) && Number.isFinite(t.end)).map((t) => ({ ...t, start: sane(t.start), end: Math.max(sane(t.start), t.end) })).sort((x, y) => x.start - y.start);
    const points = (b.checkpoints ?? []).filter((c) => Number.isFinite(c.at)).map((c) => ({ ...c, at: sane(c.at) }));
    const from = up >= 0 ? lanes[up].checkpoints?.find((c) => c.id === b.checkpoint) : undefined;
    const first = tasks[0]?.start ?? from?.at ?? 0;
    const start = up < 0 ? first : Math.min(lanes[up].end, from?.at ?? first);
    lanes.push({ ...b, tasks, checkpoints: points, up, from, start, end: Math.max(start, ...tasks.map((t) => t.end)), dye: b.tone ?? series(lanes.length) });
  }
  return lanes;
}

export function RewindBranches({ title = "Run with rewinds", branches, contextLimit = 200_000, speed = 5, autoPlay = true, className }: RewindBranchesProps) {
  const root = React.useRef<HTMLElement>(null);
  const box = React.useRef<HTMLDivElement>(null);
  const wide = useWidth(box) || 700;
  const lanes = React.useMemo(() => layout(branches), [branches]);
  const phases = React.useMemo(() => lanes.flatMap((l, i): Phase[] => [
    ...(i > 0 ? [{ kind: "back" as const, lane: i, ms: 1300 }] : []),
    { kind: "play", lane: i, ms: ((l.end - l.start) / Math.max(0.1, speed)) * 1000 },
    { kind: "rest", lane: i, ms: i === lanes.length - 1 ? 4000 : 650 },
  ]), [lanes, speed]);
  const total = phases.reduce((sum, p) => sum + p.ms, 0);
  // The end is what shows without playing
  const [time, setTime] = React.useState(Infinity);
  const [playing, setPlaying] = React.useState(false);
  const [lit, setLit] = React.useState<number | null>(null);
  useSeen(root);

  React.useLayoutEffect(() => {
    if (!autoPlay || !total || !window.matchMedia || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    setTime(0);
    setPlaying(true);
  }, [autoPlay, total]);
  React.useEffect(() => {
    if (!playing) return;
    let last = performance.now();
    let frame = requestAnimationFrame(function step(now) {
      const by = Math.min(100, now - last);
      last = now;
      // Waits while the graph is out of sight
      const r = box.current?.getBoundingClientRect();
      if (r && r.bottom > 0 && r.top < window.innerHeight) setTime((t) => (t + by >= total ? 0 : t + by));
      frame = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(frame);
  }, [playing, total]);

  let left = Math.min(time, total);
  let p = 0;
  while (p < phases.length - 1 && left >= phases[p].ms) left -= phases[p++].ms;
  const phase = phases[p] ?? { kind: "rest", lane: 0, ms: 1 };
  const part = phase.ms > 0 ? Math.min(1, left / phase.ms) : 1;
  const back = phase.kind === "back";
  const run = back ? phase.lane - 1 : phase.lane;
  const eased = part < 0.5 ? 2 * part * part : 1 - (-2 * part + 2) ** 2 / 2;
  const target = lanes[phase.lane];
  const head = !target ? 0 : back ? lanes[run].end + (target.start - lanes[run].end) * eased : phase.kind === "play" ? target.start + (target.end - target.start) * part : target.end;
  const ended = !!target && phase.kind === "rest" && phase.lane === lanes.length - 1;

  /** The attempt and those it came from, each with the time up to which it still counts. */
  const chain = (i: number) => {
    const kept = new Map<number, number>();
    for (let l = i, until = Infinity; l >= 0; until = lanes[l].start, l = lanes[l].up) kept.set(l, until);
    return kept;
  };
  const kept = target ? chain(run) : new Map<number, number>();
  const cut = (i: number) => {
    const until = kept.get(i);
    if (until === undefined) return lanes[i].start;
    return back ? Math.min(until, head) : until;
  };
  /** How far lane i has come */
  const reach = (i: number) => (i < run || (i === run && back) ? lanes[i].end : i === run ? head : -1);
  const family = lit !== null && lit < lanes.length ? chain(lit) : null;

  const span = Math.max(1, ...lanes.map((l) => l.end));
  const x = (s: number) => EDGE + (s / span) * (wide - EDGE * 2);
  const y = (i: number) => TOP + i * LANE;
  const tokens = (i: number, from: number, to: number) => lanes[i].tasks.reduce((sum, t) => {
    const share = (Math.min(to, t.end) - Math.max(from, t.start)) / Math.max(0.001, t.end - t.start);
    return sum + sane(t.tokens) * Math.min(1, Math.max(0, share));
  }, 0);
  const restored = (i: number): number => (lanes[i].up < 0 ? sane(lanes[i].base) : sane(lanes[i].base) + restored(lanes[i].up) + tokens(lanes[i].up, 0, lanes[i].start));

  const [said, setSaid] = React.useState("");
  const told = React.useRef(0);
  React.useEffect(() => {
    // Once through is enough to hear it
    if (!playing || p < told.current) return;
    told.current = p + 1;
    if (back) setSaid(`Rewound to ${target.from?.label ?? "an earlier point"}. ${target.name} starts there.`);
    else if (phase.kind === "rest" && target?.result) setSaid(`${target.name}: ${target.result.label}`);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per phase
  }, [p, playing]);

  const sum = lanes.length === 1 ? "1 attempt" : `${lanes.length} attempts`;
  return (
    <section ref={root} className={cx("ami ami-panel ami-rewind", className)} aria-label={title}>
      <Base />
      <SeriesStyle />
      <PanelStyle />
      <MotionStyle />
      <style href="ami-rewind-1" precedence="ami">{css}</style>
      <header className="ami-head">
        <h3>{title}</h3>
        <span className="ami-rewind__sum">{sum}</span>
        {lanes.length > 0 && (
          <div className="ami-head__end">
            <button type="button" className="ami-btn ami-rewind__play" onClick={() => { if (!playing && time >= total) setTime(0); setPlaying(!playing); }}>
              <Icon name={playing ? "pause" : "play"} size={14} />{playing ? "Pause" : "Play"}
            </button>
          </div>
        )}
      </header>
      {!lanes.length && <p className="ami-rewind__none">Attempts show up here once the agent starts.</p>}
      <div className="ami-rewind__pad" hidden={!lanes.length}>
        <div ref={box} className="ami-rewind__graph ami-wipe" aria-hidden="true" data-fade={(playing && ended && part > 0.9) || undefined} style={{ height: y(Math.max(0, lanes.length - 1)) + 22 }}>
          <svg width={wide} height={y(Math.max(0, lanes.length - 1)) + 22}>
            {lanes.map((l, i) => {
              const to = reach(i);
              const line = (from: number, until: number) => `M${x(from) + (i > 0 && from === l.start ? 9 : 0)} ${y(i)}H${Math.max(x(until), x(from) + (i > 0 && from === l.start ? 9 : 0))}`;
              const stay = Math.max(l.start, Math.min(to, cut(i)));
              return (
                <g key={l.id} data-dim={(family && !family.has(i)) || undefined}>
                  <path d={line(l.start, l.end)} />
                  {i > 0 && (
                    <path
                      key={to >= 0 ? "on" : "off"} pathLength={to >= 0 ? 1 : undefined} className={to >= 0 ? "ami-rewind__step" : undefined}
                      data-gone={(to >= 0 && cut(i) <= l.start) || undefined} style={to >= 0 && cut(i) > l.start ? { stroke: l.dye } : undefined}
                      d={`M${x(l.start)} ${y(l.up)}V${y(i) - 9}Q${x(l.start)} ${y(i)} ${x(l.start) + 9} ${y(i)}`}
                    />
                  )}
                  {to > stay && <path className="ami-rewind__gone" d={line(stay, to)} />}
                  {stay > l.start && <path d={line(l.start, stay)} style={{ stroke: l.dye, strokeWidth: 2 }} />}
                </g>
              );
            })}
          </svg>
          {lanes.map((l, i) => {
            const to = reach(i);
            const near = wide - x(l.start) < 90;
            return (
              <div key={l.id} data-dim={(family && !family.has(i)) || undefined}>
                <span className="ami-rewind__name" data-next={to < 0 || undefined} style={{ top: y(i) - 29, ...(near ? { right: wide - x(l.start) + 6 } : { left: x(l.start) + (i ? 10 : 0), maxWidth: wide - x(l.start) - 12 }) }}>{l.name}</span>
                {l.tasks.map((t) => {
                  // A retry's first block leaves room for the bend
                  const room = i > 0 && t.start <= l.start ? 8 : 0;
                  const w = Math.max(4, x(t.end) - x(t.start) - 2 - room);
                  const live = i === run && !back && phase.kind === "play" && t.start <= head && head < t.end;
                  const on = to >= t.end || live;
                  const gone = on && t.start >= cut(i) - 0.001;
                  return (
                    <span
                      key={t.id} className="ami-rewind__task" title={t.tool ? `${t.label}, ${t.tool}` : t.label}
                      data-state={live ? "live" : gone ? "gone" : on ? "done" : "next"} data-failed={(t.failed && to >= t.end) || undefined}
                      style={{ left: x(t.start) + 1 + room, top: y(i) - 12, width: w, "--dye": l.dye, "--at": live ? `${((head - t.start) / Math.max(0.001, t.end - t.start)) * 100}%` : undefined } as React.CSSProperties}
                    >
                      {w > 38 && wide > 520 && <span className={live ? "ami-shimmer" : undefined}>{t.label}</span>}
                    </span>
                  );
                })}
                {l.checkpoints?.map((c) => {
                  const aim = back && target.up === i && target.from?.id === c.id;
                  return (
                    <span key={c.id} className="ami-rewind__point" title={c.label} data-on={to >= c.at || undefined} data-aim={aim || undefined} style={{ left: x(c.at), top: y(i), "--dye": l.dye } as React.CSSProperties}>
                      {aim && <b data-end={x(c.at) > wide * 0.55 || undefined}><span className="ami-shimmer">{c.label}</span></b>}
                    </span>
                  );
                })}
                {i > 0 && i === run && phase.kind === "play" && <i className="ami-rewind__spark" style={{ left: x(l.start), top: y(l.up), borderColor: l.dye }} />}
              </div>
            );
          })}
          {!ended && lanes.length > 0 && <span className="ami-rewind__now" data-back={back || undefined} style={{ transform: `translateX(${x(head)}px)` }} />}
        </div>
      </div>
      {lanes.length > 0 && (
        <table className="ami-rewind__table">
          <caption className="ami-sr">Attempts, how they ended and what they hold in context</caption>
          <thead><tr><th scope="col">Attempt</th><th scope="col">Result</th><th scope="col">Context</th></tr></thead>
          <tbody>
            {lanes.map((l, i) => {
              const to = reach(i);
              const keep = restored(i);
              const own = to < 0 ? 0 : tokens(i, 0, to);
              const dropped = to < 0 ? 0 : tokens(i, Math.min(cut(i), to), to);
              const held = to < 0 ? 0 : keep + own - dropped;
              const share = (n: number) => `${contextLimit > 0 ? Math.min(100, (n / contextLimit) * 100) : 0}%`;
              const over = to >= l.end && !(i === run && phase.kind === "play" && part < 1);
              const state: MarkState = to < 0 ? "queued" : !over ? "running" : !l.result ? "done" : l.result.ok ? "done" : "failed";
              return (
                <tr key={l.id} data-on={lit === i || undefined} onPointerEnter={() => setLit(i)} onPointerLeave={() => setLit(null)}>
                  <th scope="row">
                    <button type="button" title={l.name} onFocus={() => setLit(i)} onBlur={() => setLit(null)}>
                      <i style={{ background: l.dye }} />{l.name}<span className="ami-sr">{i > 0 && `, from ${l.from?.label ?? lanes[l.up].name}`}{l.result && `, ${l.result.label}`}</span>
                    </button>
                  </th>
                  <td><span className="ami-rewind__result"><Mark state={state} /><span key={state} className="ami-swap">{state === "queued" ? "Not started" : state === "running" ? "Working" : l.result?.label ?? "Done"}</span></span></td>
                  <td>
                    <span className="ami-rewind__ctx">
                      <span className="ami-rewind__bar" aria-hidden="true">
                        {to >= 0 && keep > 0 && <i data-kept="" style={{ width: share(keep), "--dye": l.dye } as React.CSSProperties} />}
                        <i style={{ width: share(own - dropped), background: l.dye }} />
                        <i data-gone="" style={{ width: share(dropped) }} />
                      </span>
                      <span>{formatCount(held)}<span className="ami-sr"> tokens{keep > 0 && to >= 0 && `, ${formatCount(keep)} from ${i > 0 ? "the checkpoint" : "the start"}`}{dropped > 0 && `, ${formatCount(dropped)} dropped by a rewind`}</span></span>
                    </span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
      <span className="ami-sr" role="status">{said}</span>
    </section>
  );
}

const css = `
.ami-rewind { container-type: inline-size; }
.ami-rewind__none { padding: 18px 16px; color: var(--muted); }
.ami-rewind__play { min-width: 84px; }
.ami-rewind__pad { padding: 12px 8px 10px; }
.ami-rewind__pad[hidden] { display: none; }
.ami-rewind__graph { position: relative; transition: opacity 380ms; }
.ami-rewind__graph[data-fade] { opacity: 0; }
.ami-rewind__graph > svg { position: absolute; top: 0; left: 0; overflow: visible; fill: none; }
.ami-rewind__graph path { stroke: var(--line); stroke-width: 1.5; }
.ami-rewind__graph path:is(.ami-rewind__gone, [data-gone]) { stroke: var(--strong); }
.ami-rewind__graph path.ami-rewind__gone { stroke-dasharray: 3 4; }
.ami-rewind__step { stroke-width: 2; stroke-dasharray: 1; animation: ami-draw 420ms ease-in-out backwards; }
.ami-rewind__graph [data-dim] { opacity: 0.25; }
.ami-rewind__graph :is(g, div) { transition: opacity 160ms; }
.ami-rewind__name { position: absolute; font-size: 12px; font-weight: 500; line-height: 16px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ami-rewind__name[data-next] { color: var(--muted); font-weight: 400; }
.ami-rewind__task { position: absolute; display: flex; align-items: center; height: 24px; padding: 0 7px; border: 1px solid var(--dye); border-radius: 6px; background: color-mix(in srgb, var(--dye) 13%, var(--surface)); font-size: 12px; overflow: hidden; transition: color 240ms, border-color 240ms, background-color 240ms; }
.ami-rewind__task:empty { padding: 0; }
.ami-rewind__task > span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ami-rewind__task[data-state="next"] { border-color: var(--line); background: var(--surface); color: var(--muted); }
.ami-rewind__task[data-state="live"] { background: linear-gradient(90deg, color-mix(in srgb, var(--dye) 22%, var(--surface)) var(--at), var(--surface) var(--at)); }
.ami-rewind__task[data-failed] { border-color: var(--bad); background: var(--surface); color: var(--bad); }
.ami-rewind__task[data-state="gone"] { border: 1px dashed var(--strong); background: var(--surface); color: var(--muted); }
.ami-rewind__point { position: absolute; z-index: 1; width: 10px; height: 10px; margin: -5px; border: 2px solid var(--strong); border-radius: 50%; background: var(--surface); transition: transform 240ms var(--ease); }
.ami-rewind__point[data-on] { border-color: var(--ink); }
.ami-rewind__point[data-aim] { z-index: 3; border-color: var(--warn); transform: scale(1.2); }
.ami-rewind__point b { position: absolute; bottom: 16px; left: -8px; padding: 1px 7px; border: 1px solid var(--line); border-radius: 5px; background: var(--surface); font-size: 12px; font-weight: 500; white-space: nowrap; animation: ami-pop-in 200ms var(--ease); }
.ami-rewind__point b[data-end] { left: auto; right: -8px; }
.ami-rewind__spark { position: absolute; z-index: 1; width: 18px; height: 18px; margin: -9px; border: 2px solid; border-radius: 50%; opacity: 0; animation: ami-rewind-spark 620ms ease-out; }
.ami-rewind__now { position: absolute; z-index: 2; top: 0; bottom: 0; left: 0; width: 1px; background: var(--accent); }
.ami-rewind__now[data-back] { width: 2px; background: var(--warn); }
.ami-rewind__table { width: 100%; border-collapse: collapse; border-top: 1px solid var(--line); }
.ami-rewind__table :is(th, td) { height: 36px; padding: 0 8px; font-weight: 400; text-align: left; }
.ami-rewind__table :is(th, td):first-child { padding-left: 16px; }
.ami-rewind__table :is(th, td):last-child { width: 42%; padding-right: 16px; }
.ami-rewind__table thead th { height: 32px; color: var(--muted); font-size: 12px; }
.ami-rewind__table tbody tr { border-top: 1px solid var(--line); }
.ami-rewind__table tbody tr[data-on] { background: var(--bg); }
.ami-rewind__table button { display: inline-flex; align-items: center; gap: 9px; padding: 2px 0; border: 0; border-radius: 4px; background: none; font-weight: 500; text-align: left; cursor: default; }
.ami-rewind__table button i { flex: none; width: 10px; height: 3px; border-radius: 2px; }
.ami-rewind__result { line-height: 1.3; display: flex; align-items: center; gap: 7px; }
.ami-rewind__ctx { display: flex; align-items: center; gap: 10px; }
.ami-rewind__ctx > span:last-child { min-width: 38px; margin-left: auto; text-align: right; }
.ami-rewind__table thead th:last-child { text-align: right; }
.ami-rewind__bar { display: flex; flex: 1; height: 6px; border-radius: 3px; background: var(--fill); overflow: hidden; }
.ami-rewind__bar i { flex: none; height: 100%; }
.ami-rewind__bar i[data-kept] { background: color-mix(in srgb, var(--dye) 40%, var(--surface)); }
.ami-rewind__bar i[data-gone] { background: var(--strong); }
@keyframes ami-rewind-spark { from { opacity: 1; transform: scale(0.3); } to { opacity: 0; transform: scale(1.8); } }
@container (max-width: 560px) { .ami-rewind__bar { display: none; } .ami-rewind__table :is(th, td):last-child { width: 72px; } }
@container (max-width: 360px) { .ami-rewind__sum { display: none; } .ami-rewind__table :is(th, td) { padding: 0 6px; } .ami-rewind__table :is(th, td):last-child { width: 58px; } .ami-rewind__table button { white-space: nowrap; } }
@media (prefers-reduced-motion: reduce) { .ami-rewind__step { stroke-dasharray: none; } }
`;
