"use client";

import * as React from "react";

/*
 * Agent Activity Log: a run as sentences you read top to bottom. Work handed to a sub-agent
 * leaves the main line, runs beside it and joins again where it is merged. MIT, amami-ui.
 */

export type ActivityKind = "read" | "edit" | "tool" | "message" | "test" | "ask" | "done" | "error";
export type ActivityAnswer = "approved" | "denied";
export type ActivityChip = { label: string; icon?: React.ReactNode; href?: string };
export type ActivityAgent = { id: string; name: string; color?: string; person?: boolean };

export type ActivityEntry = {
  id: string;
  kind: ActivityKind;
  agent?: string;
  /** Reads on from the agent's name: "created", "ran the tests in" */
  action: string;
  chip?: ActivityChip;
  after?: string;
  quote?: string;
  badge?: string;
  status?: "running" | "done" | "failed";
  answer?: ActivityAnswer;
  at?: Date | number | string;
  /** Heading the entry sits under */
  group?: string;
  /** The sub-agent's thread; leave out for the main run */
  thread?: string;
  /** Threads that join the main run here */
  merges?: string[];
};

export type AgentActivityLogProps = {
  /** In the order they happened */
  entries: ActivityEntry[];
  agents?: ActivityAgent[];
  onAnswer?: (entry: ActivityEntry, answer: ActivityAnswer) => void;
  /** What the run is for */
  task?: string;
  formatTime?: (at: Date) => string;
  title?: string;
  empty?: string;
  className?: string;
};

/* amami:shared core mark series pick panel icon motion seen */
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

const KINDS: Record<ActivityKind, string> = {
  read: "Read", edit: "Edit", tool: "Tool", message: "Message", test: "Test", ask: "Question", done: "Finished", error: "Error",
};
const clockTime = (at: Date) => at.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
const LANE = 16;
const MOST = 4;

type Track = { lane: number; thread: string; above: boolean; below: boolean };
type LogRow = { entry: ActivityEntry; lane: number; above: boolean; below: boolean; tracks: Track[]; forks: Track[]; joins: Track[] };

/** Which lines pass through, leave and join at every entry. */
function layout(entries: ActivityEntry[]): LogRow[] {
  const mains = entries.flatMap((e, i) => (e.thread ? [] : [i]));
  const spans = [...new Set(entries.flatMap((e) => e.thread ?? []))].map((thread) => {
    const own = entries.flatMap((e, i) => (e.thread === thread ? [i] : []));
    const from = mains.findLast((i) => i < own[0]) ?? -1;
    const joined = mains.find((i) => i > own[0] && entries[i].merges?.includes(thread)) ?? -1;
    return { thread, from, joined, first: own[0], last: Math.max(joined, own[own.length - 1]), lane: 0 };
  }).sort((a, b) => a.first - b.first);
  // A lane is free again once its thread has ended
  const busyUntil: number[] = [];
  for (const s of spans) {
    const start = s.from < 0 ? s.first : s.from;
    const free = busyUntil.findIndex((end) => end <= start);
    const at = free < 0 ? busyUntil.length : free;
    busyUntil[at] = s.last;
    s.lane = Math.min(at + 1, MOST);
  }
  return entries.map((entry, i) => {
    const own = spans.find((s) => s.thread === entry.thread);
    const track = (s: (typeof spans)[number]): Track => ({
      lane: s.lane, thread: s.thread, above: i > (s.from < 0 ? s.first : s.from), below: i < s.last,
    });
    return {
      entry, lane: own?.lane ?? 0,
      above: mains.length > 0 && i > mains[0] && i <= mains[mains.length - 1],
      below: mains.length > 0 && i >= mains[0] && i < mains[mains.length - 1],
      tracks: spans.filter((s) => i !== s.from && i !== s.joined && i >= (s.from < 0 ? s.first : s.from) && i <= s.last).map(track),
      forks: spans.filter((s) => s.from === i).map(track),
      joins: spans.filter((s) => s.joined === i).map(track),
    };
  });
}

export function AgentActivityLog({
  entries, agents = [], onAnswer, task, formatTime = clockTime, title = "Activity", empty = "Nothing happened yet", className,
}: AgentActivityLogProps) {
  const root = React.useRef<HTMLElement>(null);
  const scroller = React.useRef<HTMLDivElement>(null);
  const top = React.useRef(0);
  // What is there at first arrives one after another; later entries come at once
  const [settled, setSettled] = React.useState(false);
  React.useEffect(() => { const t = setTimeout(() => setSettled(true), 1200); return () => clearTimeout(t); }, []);
  useSeen(root);
  const follow = React.useRef(true);
  const answered = React.useRef<string | null>(null);
  const rows = layout(entries);
  const lanes = Math.max(0, ...rows.flatMap((r) => [...r.tracks, ...r.forks].map((t) => t.lane)));
  const threads = [...new Set(entries.flatMap((e) => e.thread ?? []))];
  const dye = (thread?: string) => {
    if (!thread) return "var(--ink)";
    const agent = agents.find((a) => a.id === entries.find((e) => e.thread === thread)?.agent);
    return agent?.color ?? series(threads.indexOf(thread));
  };
  const working = entries.some((e) => e.status === "running");
  const asks = entries.filter((e) => e.kind === "ask" && !e.answer).length;

  // Stay with the newest entry unless the reader scrolled up
  React.useEffect(() => {
    const el = scroller.current;
    if (!el) return;
    const still = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    const stay = () => { if (follow.current) el.scrollTo?.({ top: el.scrollHeight, behavior: still || !top.current ? "auto" : "smooth" }); };
    stay();
    if (typeof ResizeObserver === "undefined" || !el.firstElementChild) return;
    const watch = new ResizeObserver(stay);
    watch.observe(el.firstElementChild);
    return () => watch.disconnect();
  }, [entries]);

  // The pressed button is gone once the answer is in, so focus moves to the answer
  React.useEffect(() => {
    const id = answered.current;
    if (!id || !entries.find((e) => e.id === id)?.answer) return;
    answered.current = null;
    [...(scroller.current?.querySelectorAll<HTMLElement>("[data-answer]") ?? [])].find((n) => n.dataset.answer === id)?.focus();
  }, [entries]);

  // Two halves, so that a new entry only draws the piece that leads to it
  const line = (t: { lane: number; above: boolean; below: boolean }, key: string, color: string) => (
    <React.Fragment key={key}>
      {t.above && <i className="ami-in" data-above="" style={{ left: t.lane * LANE + 7, borderColor: color }} />}
      {t.below && <i className="ami-in" data-below="" style={{ left: t.lane * LANE + 7, borderColor: color }} />}
    </React.Fragment>
  );

  return (
    <section ref={root} className={cx("ami ami-panel ami-log", className)} aria-label={title}>
      <Base />
      <PanelStyle />
      <SeriesStyle />
      <MotionStyle />
      <style href="ami-log-2" precedence="ami">{css}</style>
      <header className="ami-head">
        <h3>{title}</h3>
        {task && <span className="ami-log__task">{task}</span>}
        <span className="ami-head__end ami-log__state" role="status">
          <span key={asks ? "asks" : working ? "works" : "rests"} className="ami-swap">{asks > 0 ? `${asks} ${asks === 1 ? "question" : "questions"} for you` : working ? "Working" : `${entries.length} ${entries.length === 1 ? "entry" : "entries"}`}</span>
        </span>
      </header>
      {entries.length === 0 ? <p className="ami-log__empty">{empty}</p> : (
        <div
          ref={scroller} className="ami-log__scroll" role="region" aria-label={`${title} log`} tabIndex={0}
          onScroll={(e) => {
            const el = e.currentTarget;
            if (el.scrollHeight - el.scrollTop - el.clientHeight < 24) follow.current = true;
            else if (el.scrollTop < top.current - 1) follow.current = false;
            top.current = el.scrollTop;
          }}
        >
          <ol style={{ "--rail": `${lanes * LANE + 15}px` } as React.CSSProperties}>
            {rows.map((row, i) => {
              const { entry } = row;
              const agent = agents.find((a) => a.id === entry.agent);
              const at = entry.at === undefined ? undefined : new Date(entry.at);
              const heading = entry.group && entry.group !== entries[i - 1]?.group ? entry.group : undefined;
              const failed = entry.status === "failed" || entry.kind === "error";
              const state = failed ? "failed" : entry.status === "running" ? "running"
                : entry.kind === "ask" && !entry.answer ? "waiting" : entry.kind === "done" ? "done" : undefined;
              const chip = entry.chip && <>{entry.chip.icon}<span>{entry.chip.label}</span></>;
              return (
                <li key={entry.id} data-heading={heading ? "" : undefined} style={{ "--i": settled ? 0 : Math.min(i, 14) } as React.CSSProperties}>
                  <div className="ami-log__rail" aria-hidden="true">
                    {line({ lane: 0, above: row.above, below: row.below }, "main", "var(--strong)")}
                    {row.tracks.map((t) => line(t, t.thread, dye(t.thread)))}
                    {row.forks.map((t) => <i key={t.thread} className="ami-in" data-fork="" style={{ left: 7, width: t.lane * LANE + 1, borderColor: dye(t.thread) }} />)}
                    {row.joins.map((t) => <i key={t.thread} className="ami-in" data-join="" style={{ left: 7, width: t.lane * LANE + 1, borderColor: dye(t.thread) }} />)}
                    <span key={state ?? "dot"} className="ami-log__node ami-in" style={{ left: row.lane * LANE }}>
                      {state ? <Mark state={state} /> : <b style={{ background: dye(entry.thread) }} />}
                    </span>
                  </div>
                  <div className="ami-log__entry ami-in">
                    {heading && <h4>{heading}</h4>}
                    <p className={entry.status === "running" ? "ami-shimmer" : undefined}>
                      <span className="ami-sr">{KINDS[entry.kind]}: </span>
                      {agent && <strong>{agent.name} </strong>}
                      {entry.action}
                      {entry.chip && " "}
                      {entry.chip && (entry.chip.href
                        ? <a className="ami-chip" href={entry.chip.href} target="_blank" rel="noreferrer">{chip}<span className="ami-sr"> (opens in a new tab)</span></a>
                        : <span className="ami-chip">{chip}</span>)}
                      {entry.after && <span className="ami-log__after"> {entry.after}</span>}
                      {(entry.badge || failed) && <span className="ami-log__badge" data-failed={failed || undefined}> {entry.badge ?? "Failed"}</span>}
                    </p>
                    {at && !Number.isNaN(at.getTime()) && <time dateTime={at.toISOString()} suppressHydrationWarning>{formatTime(at)}</time>}
                    {entry.quote && <blockquote>{entry.quote}</blockquote>}
                    {entry.kind === "ask" && (entry.answer ? (
                      <span className="ami-log__answer ami-swap" data-answer={entry.id} tabIndex={-1}>
                        <Icon name={entry.answer === "approved" ? "check" : "x"} size={14} />
                        {entry.answer === "approved" ? "Approved" : "Not now"}
                      </span>
                    ) : onAnswer && (
                      <div className="ami-log__actions">
                        <button type="button" className="ami-btn" data-kind="primary" onClick={() => { answered.current = entry.id; onAnswer(entry, "approved"); }}>Approve</button>
                        <button type="button" className="ami-btn" onClick={() => { answered.current = entry.id; onAnswer(entry, "denied"); }}>Not now</button>
                      </div>
                    ))}
                  </div>
                </li>
              );
            })}
          </ol>
        </div>
      )}
    </section>
  );
}

const css = `
.ami-log { container-type: inline-size; }
.ami-log__task { flex: 1 1 140px; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ami-log__state { padding-right: 6px; }
.ami-log__empty { padding: 20px 16px; color: var(--muted); }
.ami-log__scroll { max-height: 440px; overflow-y: auto; padding: 14px 16px 6px; }
.ami-log__scroll:focus-visible { outline-offset: -2px; border-radius: 12px; }
.ami-log li { position: relative; padding-left: calc(var(--rail) + 11px); }
.ami-log__rail { --dot: 10px; position: absolute; inset: 0 auto 0 0; width: var(--rail); }
.ami-log li[data-heading]:not(:first-child) .ami-log__rail { --dot: 46px; }
.ami-log li[data-heading]:first-child .ami-log__rail { --dot: 34px; }
.ami-log__rail i { position: absolute; border: 0 solid var(--strong); }
.ami-log__rail i:is([data-above], [data-below]) { border-left-width: 1px; }
.ami-log__rail i[data-above] { top: 0; height: var(--dot); }
.ami-log__rail i[data-below] { top: var(--dot); bottom: 0; }
.ami-log__rail i[data-fork] { top: var(--dot); bottom: 0; border-width: 1px 1px 0 0; border-top-right-radius: 8px; }
.ami-log__rail i[data-join] { top: 0; height: calc(var(--dot) + 1px); border-width: 0 1px 1px 0; border-bottom-right-radius: 8px; }
.ami-log__node { position: absolute; top: var(--dot); display: grid; place-items: center; width: 15px; height: 15px; margin-top: -7px; }
.ami-log__node b { width: 7px; height: 7px; border-radius: 50%; outline: 3px solid var(--surface); }
.ami-log__node .ami-mark { border-radius: 50%; background: var(--surface); outline: 2px solid var(--surface); }
.ami-log__entry { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 0 14px; padding-bottom: 12px; color: var(--body); }
.ami-log__entry > * { grid-column: 1; }
.ami-log h4 { height: 24px; font-size: 12px; font-weight: 500; color: var(--muted); }
.ami-log li:not(:first-child) h4 { height: 36px; padding-top: 12px; }
.ami-log__entry p { overflow-wrap: anywhere; }
.ami-log strong { font-weight: 600; color: var(--ink); }
.ami-log__entry .ami-chip { margin: -1px 0; color: var(--ink); vertical-align: middle; text-decoration: none; }
.ami-log__entry .ami-chip svg { flex: none; width: 12px; height: 12px; }
.ami-log__entry a.ami-chip { color: var(--accent); }
.ami-log__entry a.ami-chip:hover { border-color: var(--strong); }
.ami-log__after { color: var(--muted); }
.ami-log__badge { font-weight: 500; color: var(--ink); }
.ami-log__badge[data-failed] { color: var(--bad); }
.ami-log__entry time { grid-column: 2; color: var(--muted); font-size: 12px; line-height: 20px; white-space: nowrap; }
.ami-log blockquote { margin: 5px 0 0; padding-left: 10px; border-left: 2px solid var(--line); color: var(--ink); overflow-wrap: anywhere; }
.ami-log__actions { display: flex; flex-wrap: wrap; gap: 7px; margin-top: 8px; }
.ami-log__answer { display: inline-flex; align-items: center; gap: 5px; justify-self: start; margin-top: 5px; border-radius: 4px; font-weight: 500; color: var(--ink); }
@container (max-width: 420px) {
  .ami-log__entry { grid-template-columns: minmax(0, 1fr); }
  .ami-log__entry time { grid-column: 1; }
}
/* The line runs from the dot before to the new one, a spark at its tip, then the dot lands */
.ami-log__rail i { transform-origin: top; animation: ami-log-line 200ms linear calc(var(--i, 0) * 45ms) backwards; }
.ami-log__rail i[data-above], .ami-log__rail i[data-join] { animation-delay: calc(var(--i, 0) * 45ms + 180ms); }
.ami-log__rail i[data-fork] { animation-name: ami-log-fork; animation-duration: 260ms; }
.ami-log__rail i[data-join] { animation-name: ami-log-join; animation-duration: 260ms; }
.ami-log__rail i:is([data-above], [data-below])::after { content: ""; position: absolute; left: -2px; bottom: 0; width: 3px; height: min(14px, 100%); border-radius: 2px; background: var(--accent); opacity: 0; animation: ami-log-spark 420ms linear calc(var(--i, 0) * 45ms) backwards; }
.ami-log__node.ami-in { animation: ami-log-dot 260ms var(--ease) calc(var(--i, 0) * 45ms + 320ms) backwards; }
.ami-log__entry.ami-in { animation-name: ami-swap; animation-delay: calc(var(--i, 0) * 45ms + 120ms); }
@keyframes ami-log-line { from { transform: scaleY(0); } }
@keyframes ami-log-fork { from { clip-path: inset(0 100% 100% 0); } 50% { clip-path: inset(0 0 calc(100% - 9px) 0); } to { clip-path: inset(0); } }
@keyframes ami-log-join { from { clip-path: inset(0 0 100% 0); } to { clip-path: inset(0); } }
@keyframes ami-log-spark { from, 70% { opacity: 1; } to { opacity: 0; } }
@keyframes ami-log-dot { from { opacity: 0; transform: scale(0.2); } }
`;
