"use client";

import * as React from "react";

/*
 * Handoff Swimlanes: who does what in a run, and where the work changes hands. One lane per
 * person, agent and tool, steps left to right, approvals answered in place.
 * Self-contained; MIT, amami-ui.
 */

export type SwimStatus = "queued" | "active" | "waiting" | "done" | "failed" | "skipped";

export type SwimLane = { id: string; name: string; kind?: "person" | "agent" | "tool"; role?: string; logo?: React.ReactNode };

export type SwimTask = {
  id: string;
  /** Id of the lane it happens in */
  lane: string;
  title: string;
  status?: SwimStatus;
  /** A step, an approval, or where the run starts and ends */
  kind?: "task" | "gate" | "start" | "end";
  /** Ids that hand over to this one; the one before it in the list by default, [] starts a branch */
  after?: string[];
  duration?: string;
  detail?: string;
};

export type HandoffSwimlanesProps = {
  /** Top to bottom */
  lanes: SwimLane[];
  tasks: SwimTask[];
  title?: string;
  /** A step's details opened or closed */
  onSelect?: (task: SwimTask | null) => void;
  /** Shown on an approval that waits */
  onApprove?: (task: SwimTask) => void;
  onReject?: (task: SwimTask) => void;
  /** Height of a lane in px, 48 at least */
  laneHeight?: number;
  className?: string;
};

/* amami:shared core mark width panel icon motion seen morph */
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

const WORDS: Record<SwimStatus, string> = { queued: "Not started", active: "Running", waiting: "Waiting for you", done: "Done", failed: "Failed", skipped: "Skipped" };
const MARKED = { queued: "queued", active: "running", waiting: "waiting", done: "done", failed: "failed", skipped: "stopped" } as const;
const BOX = 38;

type Node = { task: SwimTask; status: SwimStatus; from: string[]; lane: number; col: number };

/** Gives every task a column to the right of what it waits for, one task per lane and column. */
function arrange(lanes: SwimLane[], tasks: SwimTask[]) {
  const known = new Map<string, SwimTask>();
  for (const t of tasks) if (!known.has(t.id) && lanes.some((l) => l.id === t.lane)) known.set(t.id, t);
  const list = [...known.values()];
  const nodes = new Map<string, Node>();
  const taken = new Set<string>();
  const busy = new Set<string>();
  const visit = (task: SwimTask, i: number) => {
    if (nodes.has(task.id) || busy.has(task.id)) return;
    busy.add(task.id);
    const before = [...new Set(task.after ?? (i > 0 ? [list[i - 1].id] : []))].filter((id) => known.has(id) && id !== task.id);
    before.forEach((id) => visit(known.get(id)!, list.findIndex((t) => t.id === id)));
    // Whatever is still open here closes a loop, so that line is left out
    const from = before.filter((id) => nodes.has(id));
    const lane = lanes.findIndex((l) => l.id === task.lane);
    let col = Math.max(-1, ...from.map((id) => nodes.get(id)!.col)) + 1;
    while (taken.has(`${lane}/${col}`)) col++;
    taken.add(`${lane}/${col}`);
    nodes.set(task.id, { task, status: task.status ?? "queued", from, lane, col });
  };
  list.forEach(visit);
  return { nodes, taken };
}

export function HandoffSwimlanes({
  lanes, tasks, title = "Handoffs", onSelect, onApprove, onReject, laneHeight = 62, className,
}: HandoffSwimlanesProps) {
  const id = React.useId();
  const root = React.useRef<HTMLElement>(null);
  const approve = React.useRef<HTMLButtonElement>(null);
  const scroller = React.useRef<HTMLDivElement>(null);
  const shut = React.useRef<HTMLButtonElement>(null);
  const boxes = React.useRef(new Map<string, HTMLButtonElement>());
  const [openId, setOpenId] = React.useState<string | null>(null);
  useSeen(root);
  useMorph(root);
  const width = useWidth(root) || 720;
  const narrow = width < 560;

  const { nodes, taken } = arrange(lanes, tasks);
  const all = [...nodes.values()].sort((a, b) => a.col - b.col || a.lane - b.lane);
  const columns = Math.max(1, ...all.map((n) => n.col + 1));
  const room = width - (narrow ? 0 : 156);
  // Boxes shrink a little before the diagram scrolls, and spread out when there is space
  const pitch = Math.min(220, Math.max(narrow ? 142 : 138, (room - 28) / columns));
  const wide = Math.min(168, pitch - 34);
  const canvas = Math.max(room, pitch * columns + 28);
  const head = narrow ? 24 : 0;
  const tall = Math.max(48, laneHeight) + head;
  const left = (n: Node) => 14 + n.col * pitch + (pitch - wide) / 2;
  const middle = (n: Node) => n.lane * tall + head + (tall - head) / 2;

  const next = (task: string) => all.filter((n) => n.from.includes(task));
  // A failed step whose work went on elsewhere doesn't fail the run
  const broken = all.some((n) => n.status === "failed" && !next(n.task.id).some((m) => m.status !== "queued" && m.status !== "skipped"));
  const state: SwimStatus = broken ? "failed" : all.some((n) => n.status === "waiting") ? "waiting" : all.some((n) => n.status === "active") ? "active"
    : all.length && all.every((n) => n.status !== "queued") ? "done" : all.some((n) => n.status === "done") ? "active" : "queued";
  const opened = openId ? nodes.get(openId) : undefined;
  const laneOf = (n: Node) => lanes[n.lane];
  const canAnswer = opened?.task.kind === "gate" && opened.status === "waiting" && !!(onApprove || onReject);

  React.useEffect(() => {
    if (canAnswer) approve.current?.focus();
    else if (openId && document.activeElement === document.body) shut.current?.focus();
  }, [openId, canAnswer]);

  const open = (task: string | null) => {
    if (task === null && openId) boxes.current.get(openId)?.focus();
    setOpenId(task);
    onSelect?.(task ? nodes.get(task)!.task : null);
  };
  const answer = (handler?: (task: SwimTask) => void) => {
    if (opened) handler?.(opened.task);
    open(null);
  };
  // Starts at the step that matters now when the diagram is wider than its room
  const current = all.find((n) => n.status === "waiting") ?? all.find((n) => n.status === "active");
  const spot = current ? left(current) + wide / 2 - room / 2 : 0;
  React.useEffect(() => {
    if (scroller.current) scroller.current.scrollLeft = spot;
  }, [spot]);

  const names = (list: Node[]) => list.map((n) => `${n.task.title} (${laneOf(n).name})`).join(", ");

  const route = (a: Node, b: Node) => {
    const [x1, y1, x2, y2] = [left(a) + wide, middle(a), left(b) - 1, middle(b)];
    const free = (lane: number) => !Array.from({ length: Math.max(0, b.col - a.col - 1) }, (_, i) => taken.has(`${lane}/${a.col + 1 + i}`)).includes(true);
    const [early, late] = [x1 + 13, x2 - 17];
    if (a.lane === b.lane && free(a.lane)) return `M${x1} ${y1}H${x2}`;
    if (a.lane !== b.lane && free(a.lane)) return `M${x1} ${y1}H${late}V${y2}H${x2}`;
    if (a.lane !== b.lane && free(b.lane)) return `M${x1} ${y1}H${early}V${y2}H${x2}`;
    // Both lanes are busy in between: run along the edge of the lane
    const edge = (b.lane > a.lane ? a.lane + 1 : a.lane || 1) * tall;
    return `M${x1} ${y1}H${early}V${edge}H${late}V${y2}H${x2}`;
  };

  return (
    <section ref={root} className={cx("ami ami-panel ami-swim", className)} aria-label={title} data-narrow={narrow || undefined}>
      <Base />
      <MotionStyle />
      <PanelStyle />
      <style href="ami-swim-2" precedence="ami">{css}</style>
      <header className="ami-head">
        <h3>{title}</h3>
        <span role="status" data-status={state}><span key={state} className="ami-swap">{WORDS[state]}</span></span>
      </header>
      {all.length ? (
        <div className="ami-swim__body">
          {!narrow && (
            <div className="ami-swim__names">
              {lanes.map((l) => (
                <div key={l.id} style={{ height: tall }}>
                  <span className="ami-swim__face" data-kind={l.kind} aria-hidden="true">{l.logo ?? (l.kind === "tool" ? <Icon name="tool" size={13} /> : l.name.trim().charAt(0).toUpperCase())}</span>
                  <b title={l.name}>{l.name}</b>
                  {l.role && <span>{l.role}</span>}
                </div>
              ))}
            </div>
          )}
          <div ref={scroller} className="ami-swim__scroll" role="region" tabIndex={canvas > room ? 0 : undefined} aria-label={`${title}, steps`}>
            <div style={{ width: canvas, height: tall * lanes.length }}>
              {lanes.map((l, i) => <div key={l.id} className="ami-swim__lane" style={{ top: i * tall, height: tall }}>{narrow && <b>{l.name}</b>}</div>)}
              <svg aria-hidden="true" width={canvas} height={tall * lanes.length}>
                {all.flatMap((b) => b.from.map((f) => {
                  const a = nodes.get(f)!;
                  const passed = b.status !== "queued" && b.status !== "skipped";
                  return (
                    <g key={`${f}/${b.task.id}`} data-passed={passed || undefined} style={{ "--i": b.col * 4 - 2 } as React.CSSProperties}>
                      {passed ? <path key="passed" className="ami-draw" pathLength={1} d={route(a, b)} /> : <path key="ahead" className="ami-swim__ahead" d={route(a, b)} />}
                      {(b.status === "active" || b.status === "waiting") && <path className="ami-swim__light" data-to={b.status} pathLength={1} d={route(a, b)} />}
                      <path className="ami-swim__ahead" data-head="" d={`M${left(b) - 7} ${middle(b) - 3.5}L${left(b) - 1} ${middle(b)}l-6 3.5z`} />
                    </g>
                  );
                }))}
              </svg>
              <ul aria-label="Steps">
                {all.map((n) => {
                  const { task, status } = n;
                  return (
                    <li key={task.id} className="ami-in" style={{ "--i": n.col * 6 + n.lane } as React.CSSProperties}>
                      <button
                        type="button" className="ami-swim__box" data-kind={task.kind ?? "task"} data-status={status} title={task.title}
                        ref={(el) => { if (el) boxes.current.set(task.id, el); else boxes.current.delete(task.id); }}
                        style={{ left: left(n), top: middle(n) - BOX / 2, width: wide }}
                        aria-expanded={openId === task.id} aria-controls={openId === task.id ? `${id}-open` : undefined}
                        onClick={() => open(openId === task.id ? null : task.id)}
                        onKeyDown={(e) => { if (e.key === "Escape" && openId) { e.preventDefault(); open(null); } }}
                      >
                        {task.kind === "gate" && status !== "done" && status !== "failed" ? <span className="ami-swim__gate" aria-hidden="true" /> : <Mark state={MARKED[status]} />}
                        <span className={status === "active" ? "ami-shimmer" : undefined}>{task.title}</span>
                        <span className="ami-sr">, {task.kind === "gate" ? "approval, " : ""}{laneOf(n).name}, {WORDS[status]}</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          </div>
        </div>
      ) : <p className="ami-swim__empty">Nothing to hand over yet. Steps show up here as the run plans them.</p>}
      {opened && (
        <div id={`${id}-open`} key={opened.task.id} role="group" aria-labelledby={`${id}-title`} className="ami-swim__detail ami-swap" onKeyDown={(e) => { if (e.key === "Escape") { e.preventDefault(); open(null); } }}>
          <div className="ami-swim__top">
            <h4 id={`${id}-title`}>{opened.task.title}</h4>
            <span>{laneOf(opened).name}</span><span data-status={opened.status}>{WORDS[opened.status]}</span>{opened.task.duration && <span>{opened.task.duration}</span>}
          </div>
          {opened.task.detail && <p>{opened.task.detail}</p>}
          <dl>
            {opened.from.length > 0 && <div><dt>From</dt><dd>{names(opened.from.map((f) => nodes.get(f)!))}</dd></div>}
            {next(opened.task.id).length > 0 && <div><dt>Goes to</dt><dd>{names(next(opened.task.id))}</dd></div>}
          </dl>
          <div className="ami-swim__actions">
            {canAnswer && onApprove && <button ref={approve} type="button" className="ami-btn" data-kind="primary" onClick={() => answer(onApprove)}>Approve</button>}
            {canAnswer && onReject && <button type="button" className="ami-btn" onClick={() => answer(onReject)}>Reject</button>}
            <button ref={shut} type="button" className="ami-btn" data-kind="quiet" onClick={() => open(null)}>Close</button>
          </div>
        </div>
      )}
    </section>
  );
}

const css = `
.ami-swim .ami-head [data-status="active"] { color: var(--accent); }
.ami-swim [data-status="waiting"]:not(button) { color: var(--warn) !important; }
.ami-swim [data-status="failed"]:not(button) { color: var(--bad) !important; }
.ami-swim__body { display: flex; }
.ami-swim__names { flex: none; width: 156px; border-right: 1px solid var(--line); }
.ami-swim__names > div { display: grid; grid-template-columns: 24px minmax(0, 1fr); align-content: center; gap: 0 10px; padding: 0 12px 0 16px; line-height: 18px; white-space: nowrap; }
.ami-swim__names > div + div { box-shadow: 0 -1px var(--line); }
.ami-swim__names > div > :not(.ami-swim__face) { grid-column: 2; overflow: hidden; text-overflow: ellipsis; }
.ami-swim__names b { font-weight: 500; }
.ami-swim__names b:last-child { grid-row: span 2; align-self: center; }
.ami-swim__names div > span:last-child { color: var(--muted); font-size: 12px; }
.ami-swim__face { grid-row: 1 / span 2; align-self: center; display: grid; place-items: center; width: 24px; height: 24px; border: 1px solid var(--line); border-radius: 50%; background: var(--bg); font-size: 12px; font-weight: 500; overflow: hidden; }
.ami-swim__face[data-kind="person"] { border-color: var(--ink); background: var(--ink); color: var(--surface); }
.ami-swim__face[data-kind="tool"] { border-radius: 6px; }
.ami-swim__scroll { flex: 1 1 0; min-width: 0; overflow: auto hidden; }
.ami-swim__scroll:focus-visible { outline-offset: -2px; }
.ami-swim__scroll > div { position: relative; }
.ami-swim__scroll > div > svg { position: absolute; inset: 0; fill: none; stroke: var(--strong); pointer-events: none; }
.ami-swim__scroll path.ami-swim__ahead:not([data-head]) { stroke-dasharray: 3 3; }
.ami-swim__scroll g[data-passed] { stroke: var(--muted); }
.ami-swim__scroll [data-head] { fill: var(--strong); stroke: none; }
.ami-swim__scroll g[data-passed] [data-head] { fill: var(--muted); }
.ami-swim__lane { position: absolute; left: 0; right: 0; }
.ami-swim__lane + .ami-swim__lane { border-top: 1px solid var(--line); }
.ami-swim__lane b { position: sticky; left: 14px; display: inline-block; padding-top: 5px; font-weight: 500; line-height: 19px; }
.ami-swim__box { position: absolute; display: flex; align-items: center; gap: 7px; height: ${BOX}px; padding: 0 9px; border: 1px solid var(--strong); border-radius: 6px; background: var(--surface); font-size: 12px; font-weight: 500; line-height: 15px; text-align: left; cursor: pointer; }
.ami-swim__box > span:nth-child(2) { display: -webkit-box; min-width: 0; overflow: hidden; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow-wrap: anywhere; }
.ami-swim__box:is(:hover, [aria-expanded="true"]) { border-color: var(--ink); }
.ami-swim__box[data-kind="start"], .ami-swim__box[data-kind="end"] { border-radius: ${BOX / 2}px; padding: 0 12px; }
.ami-swim__box:is([data-status="queued"], [data-status="skipped"]) { border-style: dashed; color: var(--muted); }
.ami-swim__box[data-status="active"] { border-color: var(--accent); }
.ami-swim__box[data-status="waiting"] { border-color: var(--warn); background: color-mix(in srgb, var(--warn) 9%, var(--surface)); }
.ami-swim__box[data-status="failed"] { border-color: var(--bad); }
.ami-swim__gate { flex: none; width: 10px; height: 10px; margin: 0 2px; border: 1.5px solid currentColor; transform: rotate(45deg); }
.ami-swim__box[data-status="waiting"] .ami-swim__gate { border-color: var(--warn); background: var(--warn); }
.ami-swim__empty { padding: 20px 16px; color: var(--muted); }
.ami-swim__detail { padding: 12px 16px 14px; border-top: 1px solid var(--line); background: var(--bg); }
.ami-swim__top { display: flex; flex-wrap: wrap; align-items: baseline; gap: 2px 12px; color: var(--muted); }
.ami-swim__top h4 { min-width: 0; color: var(--ink); font-size: 14px; font-weight: 600; overflow-wrap: anywhere; }
.ami-swim__detail p { margin-top: 2px; color: var(--body); }
.ami-swim__detail dl { display: flex; flex-wrap: wrap; gap: 6px 26px; margin-top: 8px; }
.ami-swim__detail dl:empty { display: none; }
.ami-swim__detail dt { color: var(--muted); font-size: 12px; }
.ami-swim__actions { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 10px; }
.ami-swim__ahead { animation: ami-swim-show 300ms calc(var(--i, 0) * 70ms + 200ms) backwards; }
[data-unseen] .ami-swim__ahead { animation-play-state: paused; }
.ami-swim__scroll .ami-swim__light { stroke: var(--accent); stroke-width: 2; stroke-dasharray: 0.12 1; animation: ami-swim-light 1.8s ease-in-out infinite, ami-swim-show 300ms calc(var(--i, 0) * 70ms + 700ms) backwards; }
[data-unseen] .ami-swim__light { animation-play-state: paused; }
.ami-swim__scroll .ami-swim__light[data-to="waiting"] { stroke: var(--warn); }
.ami-swim__box { transition: border-color 260ms, background-color 260ms, color 260ms; }
.ami-swim__box[data-status="waiting"] { animation: ami-swim-breathe 1.8s ease-in-out infinite alternate; }
@keyframes ami-swim-show { from { opacity: 0; } }
@keyframes ami-swim-light { from { stroke-dashoffset: 0.12; } to { stroke-dashoffset: -1; } }
@keyframes ami-swim-breathe { to { box-shadow: 0 0 0 4px color-mix(in srgb, var(--warn) 18%, transparent); } }
@media (prefers-reduced-motion: reduce) { .ami-swim__scroll .ami-swim__light { display: none; } }
`;
