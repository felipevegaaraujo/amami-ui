"use client";

import * as React from "react";

/*
 * Agent Branches: one run that forks into sub-agents and joins again, drawn like a git graph
 * on a time axis. Dashes are time spent waiting. Self-contained; MIT, amami-ui.
 */

export type BranchAgent = {
  id: string;
  name: string;
  /** The agent it was started by; the one without a parent is the lead */
  parent?: string;
  /** Seconds into the run; its first task when left out */
  start?: number;
  /** Seconds into the run; its last task when left out */
  end?: number;
  /** Any CSS colour for its line */
  tone?: string;
  /** Tokens in its context before it does anything */
  base?: number;
  /** Tokens it hands back to its parent */
  summary?: number;
};

export type BranchTask = {
  id: string;
  agent: string;
  label: string;
  /** Seconds into the run */
  start: number;
  end: number;
  failed?: boolean;
  tool?: string;
  /** Tokens it reads into the agent's context */
  tokens?: number;
};

export type AgentBranchesProps = {
  title?: string;
  agents: BranchAgent[];
  tasks: BranchTask[];
  /** Seconds; the end of the last task when left out */
  duration?: number;
  /** Seconds; halfway into the first fork when left out */
  startAt?: number;
  /** Tokens each agent can hold */
  contextLimit?: number;
  /** Times real time */
  speed?: number;
  onTime?: (seconds: number) => void;
  /** Plays by itself. Reduced motion keeps it still. */
  autoPlay?: boolean;
  /** Starts over a few seconds after the end, until someone takes the controls */
  loop?: boolean;
  className?: string;
};

/* amami:shared core mark width series pick panel icon motion seen */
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

const TOP = 34;
const LANE = 58;
const BEND = 10;
const num = (n: number | undefined, or: number) => (n !== undefined && Number.isFinite(n) ? Math.max(0, n) : or);
const count = (n: number) => (n < 1000 ? `${Math.round(n)}` : n < 999_500 ? `${+(n / 1000).toFixed(n < 99_950 ? 1 : 0)}k` : `${+(n / 1e6).toFixed(1)}M`);
const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

type Branch = BranchAgent & { start: number; end: number; join: number; lane: number; up?: Branch; kids: Branch[]; work: BranchTask[]; dye: string };

/** Gives every agent its times and a lane. Sub-agents of one fork all come back when the last one does. */
function layout(agents: BranchAgent[], tasks: BranchTask[]) {
  const nodes = new Map<string, Branch>();
  for (const a of agents) {
    if (nodes.has(a.id)) continue;
    const work = tasks
      .filter((t) => t.agent === a.id && Number.isFinite(t.start) && Number.isFinite(t.end))
      .map((t) => ({ ...t, start: Math.max(0, t.start), end: Math.max(0, t.start, t.end) }))
      .sort((x, y) => x.start - y.start);
    const start = num(a.start, work.length ? work[0].start : 0);
    nodes.set(a.id, { ...a, work, start, end: Math.max(start, num(a.end, Math.max(start, ...work.map((t) => t.end)))), join: 0, lane: 0, kids: [], dye: "" });
  }
  const list = [...nodes.values()];
  const lead = list.find((a) => !a.parent) ?? list[0];
  if (!lead) return { list, lead };
  for (const a of list) {
    if (a === lead) continue;
    // A parent that is missing or leads back to the agent itself counts as the lead
    let up = a.parent ? nodes.get(a.parent) : undefined;
    for (let p = up, seen = 0; p && p !== lead; p = p.parent ? nodes.get(p.parent) : undefined) if (p === a || seen++ > list.length) { up = lead; break; }
    a.up = up ?? lead;
    a.up.kids.push(a);
  }
  const close = (a: Branch) => {
    a.kids.forEach(close);
    for (const k of a.kids) k.join = Math.max(...a.kids.filter((x) => x.start === k.start).map((x) => x.end));
    a.end = Math.max(a.end, ...a.kids.map((k) => k.join));
  };
  close(lead);
  const taken: Branch[] = [];
  const place = (a: Branch) => {
    for (const k of [...a.kids].sort((x, y) => x.start - y.start)) {
      let lane = a.lane + 1;
      while (taken.some((t) => t.lane === lane && k.start < t.join && t.start < k.join)) lane++;
      k.lane = lane;
      taken.push(k);
    }
    a.kids.forEach(place);
  };
  place(lead);
  let i = 0;
  for (const a of list) a.dye = a.tone ?? (a === lead ? "var(--ink)" : series(i++));
  return { list, lead };
}

export function AgentBranches({
  title = "Agent run", agents, tasks, duration, startAt, contextLimit = 200_000, speed = 4, onTime, autoPlay = true, loop = true, className,
}: AgentBranchesProps) {
  const box = React.useRef<HTMLDivElement>(null);
  const root = React.useRef<HTMLElement>(null);
  const width = Math.max(620, useWidth(box));
  useSeen(root);
  const { list, lead } = React.useMemo(() => layout(agents, tasks), [agents, tasks]);
  const total = Math.max(1, num(duration, 0), ...list.map((a) => a.end));
  const fork = list.filter((a) => a !== lead).sort((a, b) => a.start - b.start)[0];
  const [time, setTime] = React.useState(() => Math.min(total, num(startAt, fork ? (fork.start + fork.join) / 2 : 0)));
  const [playing, setPlaying] = React.useState(false);
  // True once a person used the controls, or when nothing plays by itself
  const [hands, setHands] = React.useState(true);
  const [lit, setLit] = React.useState<string | null>(null);
  const now = Math.min(time, total);
  const over = now >= total;

  React.useEffect(() => {
    if (autoPlay && !window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) { setPlaying(true); setHands(false); }
  }, [autoPlay]);
  React.useEffect(() => {
    if (!playing) return;
    let last = performance.now();
    const timer = setInterval(() => {
      const at = performance.now();
      const step = ((at - last) / 1000) * speed;
      last = at;
      setTime((t) => Math.min(total, t + step));
    }, 60);
    return () => clearInterval(timer);
  }, [playing, speed, total]);
  React.useEffect(() => {
    if (!over) return;
    setPlaying(false);
    if (!loop || hands) return;
    const again = setTimeout(() => { setTime(0); setPlaying(true); }, 3500);
    return () => clearTimeout(again);
  }, [over, loop, hands]);
  const told = React.useRef(onTime);
  React.useEffect(() => { told.current = onTime; });
  React.useEffect(() => { told.current?.(now); }, [now]);

  // Where the graph scrolls, the present stays in view
  React.useEffect(() => {
    const el = box.current;
    const at = 16 + (now / total) * (width - 32);
    if (el && el.scrollWidth > el.clientWidth && (at < el.scrollLeft + 40 || at > el.scrollLeft + el.clientWidth - 40)) el.scrollLeft = at - el.clientWidth * 0.6;
  }, [now, total, width]);

  const x = (s: number) => 16 + (s / total) * (width - 32);
  const y = (lane: number) => TOP + lane * LANE;
  const height = y(Math.max(0, ...list.map((a) => a.lane))) + 28;
  const tasksOf = (a: Branch) => a.work.filter((t) => t.start <= now && now < t.end);
  const state = (a: Branch): MarkState => {
    if (now < a.start) return "queued";
    if (now >= a.end) return a.work.some((t) => t.failed) ? "failed" : "done";
    return "running";
  };
  const waits = (a: Branch) => a.kids.filter((k) => k.start <= now && now < k.join && now < k.end).length;
  const word = (a: Branch) => {
    const s = state(a);
    if (s !== "running") return { queued: "Not started", done: "Done", failed: "Failed" }[s as "queued"];
    const n = waits(a);
    if (!tasksOf(a).length && n) return `Waiting for ${n}`;
    return "Working";
  };
  const context = (a: Branch) =>
    num(a.base, 0)
    + a.work.reduce((sum, t) => sum + num(t.tokens, 0) * Math.min(1, Math.max(0, (now - t.start) / Math.max(0.001, t.end - t.start))), 0)
    + a.kids.reduce((sum, k) => sum + (now >= k.join ? num(k.summary, 0) : 0), 0);

  const summary = !lead ? "Nothing has run yet" : over ? `Done in ${clock(total)}` : waits(lead) && !tasksOf(lead).length
    ? `${lead.name} waits for ${waits(lead)} ${waits(lead) === 1 ? "sub-agent" : "sub-agents"}`
    : `${lead.name} is working`;

  /** Solid where it works, dashed where it waits, each piece cut at `now`. */
  const line = (a: Branch) => {
    const until = a === lead ? a.end : a.join;
    const cuts = [a.start, ...a.work.flatMap((t) => [t.start, t.end]), until].filter((c) => c >= a.start && c <= until).sort((p, q) => p - q);
    return cuts.slice(1).flatMap((end, i) => {
      const start = cuts[i];
      if (end <= start) return [];
      const mid = (start + end) / 2;
      const idle = !a.work.some((t) => t.start <= mid && mid < t.end) && (mid > a.end || a.kids.some((k) => k.start <= mid && mid < k.join));
      const from = x(start) + (a !== lead && start === a.start ? BEND : 0);
      const to = x(end) - (a !== lead && end === until ? BEND : 0);
      const at = Math.min(to, x(now));
      return [
        <path key={`${i}a`} d={`M${from} ${y(a.lane)}H${Math.max(from, to)}`} data-idle={idle || undefined} />,
        at > from && <path key={`${i}b`} data-past="" d={`M${from} ${y(a.lane)}H${at}`} data-idle={idle || undefined} style={{ stroke: a.dye }} />,
      ];
    });
  };

  return (
    <section ref={root} className={cx("ami ami-panel ami-branch", className)} aria-label={title}>
      <Base />
      <SeriesStyle />
      <PanelStyle />
      <MotionStyle />
      <style href="ami-branch-1" precedence="ami">{css}</style>
      <header className="ami-head">
        <h3>{title}</h3>
        <span role="status">{summary}</span>
        {lead && (
          <div className="ami-head__end ami-branch__play">
            <input
              type="range" min={0} max={total} step={0.1} value={now} aria-label="Time in the run" aria-valuetext={`${clock(now)} of ${clock(total)}`}
              onChange={(e) => { setHands(true); setPlaying(false); setTime(Number(e.target.value)); }}
            />
            <span className="ami-branch__time">{clock(now)} / {clock(total)}</span>
            <button type="button" className="ami-btn" onClick={() => { setHands(true); if (over) setTime(0); setPlaying(!playing); }}>
              <Icon name={playing ? "pause" : over ? "retry" : "play"} size={14} />{playing ? "Pause" : over ? "Replay" : "Play"}
            </button>
          </div>
        )}
      </header>
      {!lead && <p className="ami-branch__empty">The run shows up here once an agent starts.</p>}
      <div ref={box} className="ami-branch__scroll" role="region" aria-label={`${title}, agents over time`} tabIndex={0} hidden={!lead}>
        <div className="ami-wipe" style={{ width, height }} data-lit={lit ? "" : undefined}>
          <svg width={width} height={height} aria-hidden="true">
            {[...list].sort((a, b) => b.lane - a.lane).map((a) => (
              <g key={a.id} data-on={lit === a.id || undefined}>
                {line(a)}
                {a.up && (["fork", "join"] as const).map((way) => {
                  const at = way === "fork" ? a.start : a.join;
                  const [px, top, low] = [x(at), y(a.up!.lane), y(a.lane)];
                  // Both run forward in time: down into the lane, and back up out of it
                  const d = way === "fork" ? `M${px} ${top}V${low - BEND}Q${px} ${low} ${px + BEND} ${low}` : `M${px - BEND} ${low}Q${px} ${low} ${px} ${low - BEND}V${top}`;
                  return (
                    <React.Fragment key={way}>
                      <path d={d} />
                      {now >= at && <path data-past="" className="ami-draw" pathLength={1} style={{ stroke: a.dye }} d={d} />}
                      {now >= at && <path data-spark="" pathLength={1} style={{ stroke: a.dye }} d={way === "fork" ? `${d}h44` : `M${px - BEND - 44} ${low}h44${d.slice(d.indexOf("Q"))}`} />}
                    </React.Fragment>
                  );
                })}
              </g>
            ))}
            {!over && <path className="ami-branch__now" d={`M${x(now)} 0V${height}`} />}
            {list.filter((a) => a.up).flatMap((a) => [a.start, a.join].map((at, i) => (
              <circle key={`${a.id}${i}`} cx={x(at)} cy={y(a.up!.lane)} r={3.5} data-past={now >= at ? "" : undefined} />
            )))}
          </svg>
          <ol aria-hidden="true">
            {list.map((a) => (
              <li key={a.id} data-on={lit === a.id || undefined}>
                <span className="ami-branch__name" style={{ left: x(a.start) + (a === lead ? 0 : 10), top: y(a.lane) - 31, maxWidth: Math.max(60, x(a === lead ? a.end : a.join) - x(a.start) - 14) }}>{a.name}</span>
                {a.work.map((t) => {
                  const w = Math.max(4, x(t.end) - x(t.start));
                  return (
                    <span
                      key={t.id} className="ami-branch__task" title={t.label} data-failed={t.failed && now >= t.end ? "" : undefined}
                      data-state={now < t.start ? "next" : now < t.end ? "live" : "past"}
                      style={{ left: x(t.start), top: y(a.lane) - 12, width: w, "--dye": a.dye, "--at": `${Math.min(100, Math.max(0, ((now - t.start) / Math.max(0.001, t.end - t.start)) * 100))}%` } as React.CSSProperties}
                    >
                      {w > 34 && <span className={playing && t.start <= now && now < t.end ? "ami-shimmer" : undefined}>{t.label}</span>}
                    </span>
                  );
                })}
              </li>
            ))}
          </ol>
        </div>
      </div>
      {lead && (
        <table className="ami-branch__table">
          <caption className="ami-sr">Agents in {title}, what they do and how full their context is</caption>
          <thead><tr><th scope="col">Agent</th><th scope="col">Status</th><th scope="col">Now</th><th scope="col">Context</th></tr></thead>
          <tbody>
            {list.map((a) => {
              const used = context(a);
              const share = contextLimit > 0 ? used / contextLimit : 0;
              return (
                <tr key={a.id} data-on={lit === a.id || undefined} onPointerEnter={() => setLit(a.id)} onPointerLeave={() => setLit(null)}>
                  <th scope="row">
                    <button type="button" title={a.name} onFocus={() => setLit(a.id)} onBlur={() => setLit(null)}>
                      <i style={{ background: a.dye }} />{a.name}<span className="ami-sr">, {word(a)}</span>
                    </button>
                  </th>
                  <td><span className="ami-branch__state"><Mark state={word(a).startsWith("Waiting") ? "queued" : state(a)} />{word(a)}</span></td>
                  <td className="ami-branch__doing">{tasksOf(a).map((t) => (t.tool ? `${t.label}, ${t.tool}` : t.label)).join(", ")}</td>
                  <td data-over={share > 1 || undefined}>
                    <span className="ami-branch__ctx">
                      <span className="ami-branch__bar" aria-hidden="true"><i className="ami-grow-x" style={{ width: `${Math.min(1, share) * 100}%`, background: a.dye }} /></span>
                      <span>{count(used)}<span className="ami-sr"> of {count(contextLimit)} tokens</span>{share > 1 && " over"}</span>
                    </span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
    </section>
  );
}

const css = `
.ami-branch { container-type: inline-size; }
.ami-branch__empty { padding: 20px 16px; color: var(--muted); }
.ami-branch__play input { width: 150px; margin: 0; accent-color: var(--ink); cursor: pointer; }
.ami-branch__time { min-width: 84px; color: var(--muted); font-size: 12px; text-align: right; }
.ami-branch__play .ami-btn { min-width: 88px; }
.ami-branch__scroll { overflow-x: auto; }
.ami-branch__scroll:focus-visible { outline-offset: -2px; }
.ami-branch__scroll > div { position: relative; }
.ami-branch__scroll svg { display: block; }
.ami-branch__scroll path { fill: none; stroke: var(--line); stroke-width: 1.5; }
.ami-branch__scroll path[data-past] { stroke-width: 2; }
.ami-branch__scroll path.ami-draw { animation-duration: 520ms; }
.ami-branch__scroll path[data-spark] { stroke-width: 4.5; stroke-linecap: round; stroke-dasharray: 0.12 1.6; stroke-dashoffset: 0.2; animation: ami-branch-spark 760ms ease-in-out; }
[data-unseen] .ami-branch__scroll path[data-spark] { animation-play-state: paused; }
@keyframes ami-branch-spark { from { stroke-dashoffset: 0.12; } to { stroke-dashoffset: -1.05; } }
.ami-branch__scroll path[data-idle] { stroke-dasharray: 2 5; stroke-linecap: round; }
.ami-branch__scroll path:not([data-past])[data-idle] { stroke: var(--strong); }
.ami-branch__scroll .ami-branch__now { stroke: var(--accent); stroke-width: 1; }
.ami-branch__scroll circle { fill: var(--surface); stroke: var(--line); stroke-width: 1.5; }
.ami-branch__scroll circle[data-past] { stroke: var(--ink); }
.ami-branch__scroll g { transition: opacity 160ms; }
.ami-branch__scroll [data-lit] g:not([data-on]) { opacity: 0.25; }
.ami-branch__name { position: absolute; font-size: 12px; font-weight: 500; line-height: 16px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ami-branch__task { position: absolute; display: flex; align-items: center; height: 24px; padding: 0 7px; border: 1px solid var(--dye); border-radius: 6px; background: color-mix(in srgb, var(--dye) 12%, var(--surface)); font-size: 12px; overflow: hidden; }
.ami-branch__task:empty { padding: 0; }
.ami-branch__task > span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ami-branch__task[data-state="next"] { border-color: var(--line); background: var(--surface); color: var(--muted); }
.ami-branch__task[data-state="live"] { background: linear-gradient(90deg, color-mix(in srgb, var(--dye) 12%, var(--surface)) var(--at), var(--surface) var(--at)); }
.ami-branch__task[data-failed] { border-color: var(--bad); background: var(--surface); color: var(--bad); }
.ami-branch__table { width: 100%; border-collapse: collapse; border-top: 1px solid var(--line); }
.ami-branch__table :is(th, td) { padding: 0 8px; height: 36px; text-align: left; font-weight: 400; }
.ami-branch__table :is(th, td):first-child { padding-left: 16px; }
.ami-branch__table :is(th, td):last-child { width: 176px; padding-right: 16px; }
.ami-branch__table thead th { height: 32px; color: var(--muted); font-size: 12px; }
.ami-branch__table tbody tr { border-top: 1px solid var(--line); }
.ami-branch__table tbody tr[data-on] { background: var(--bg); }
.ami-branch__table button { display: inline-flex; align-items: center; gap: 9px; padding: 2px 0; border: 0; border-radius: 4px; background: none; font-weight: 500; text-align: left; cursor: default; }
.ami-branch__table button i { flex: none; width: 10px; height: 3px; border-radius: 2px; }
.ami-branch__state { display: inline-flex; align-items: center; gap: 7px; white-space: nowrap; }
.ami-branch__table .ami-branch__doing { width: 40%; color: var(--muted); }
.ami-branch__ctx > span:last-child { min-width: 38px; text-align: right; }
.ami-branch__ctx { display: flex; align-items: center; justify-content: flex-end; gap: 10px; }
.ami-branch__table thead th:last-child { text-align: right; }
.ami-branch__table [data-over] { color: var(--bad); }
.ami-branch__bar { flex: 1; height: 4px; border-radius: 2px; background: var(--fill); overflow: hidden; }
.ami-branch__bar i { display: block; height: 100%; }
@container (max-width: 640px) {
  .ami-branch__play { width: 100%; margin-left: 0; }
  .ami-branch__play input { flex: 1; width: 60px; }
  .ami-branch__state { white-space: normal; }
  .ami-branch__table :is(th, td):nth-child(3), .ami-branch__bar { display: none; }
  .ami-branch__table :is(th, td):last-child { width: 64px; padding-left: 0; }
}
`;
