"use client";

import * as React from "react";

/*
 * Agent Crew: a lead and its sub-agents, all in view, read from left to right. Every card says
 * what its agent does and how full its context is; a handoff lights the lines it travels along.
 * MIT, amami-ui.
 */

export type CrewStatus = "active" | "idle" | "paused" | "waiting" | "done" | "failed";
export type CrewAgent = {
  id: string;
  name: string;
  status: CrewStatus;
  /** What it is doing, or did last */
  activity: string;
  model?: string;
  logo?: React.ReactNode;
  /** How full its context window is, 0 to 1 */
  context?: number;
  /** The window's size in tokens */
  contextLimit?: number;
  tools?: { name: string; logo?: React.ReactNode }[];
  /** The last thing it was handed */
  last?: { from: string; text: string };
  task?: string;
  started?: number;
  ended?: number;
  cost?: number;
  children?: CrewAgent[];
};
export type CrewHandoff = { id: string; from: string; to: string; label?: string };
export type CrewProject = { id: string; name: string; working?: number; needsYou?: number };
export type CrewAction = "message" | "pause" | "resume" | "stop" | "approve" | "decline" | "retry";

export type AgentCrewProps = {
  root: CrewAgent;
  /** Oldest first; the newest one is drawn */
  handoffs?: CrewHandoff[];
  title?: string;
  projects?: CrewProject[];
  project?: string;
  onProjectChange?: (id: string) => void;
  /** Adds steering to the details */
  onSteer?: (agent: CrewAgent, action: CrewAction, message?: string) => void;
  onSelect?: (agent: CrewAgent) => void;
  formatCost?: (amount: number) => string;
  className?: string;
};

/* amami:shared core mark clock duration width count money ago panel icon motion seen morph */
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

/** just now, 4m ago, 2h ago, 3d ago */
function formatAgo(at: number, now: number) {
  const m = Math.floor(Math.max(0, now - at) / 60_000);
  if (m < 1) return "just now";
  if (m < 60) return `${m}m ago`;
  if (m < 1440) return `${Math.floor(m / 60)}h ago`;
  return `${Math.floor(m / 1440)}d ago`;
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

const WORDS: Record<CrewStatus, string> = { active: "Working", idle: "Idle", paused: "Paused", waiting: "Needs you", done: "Done", failed: "Failed" };
const MARK: Record<CrewStatus, MarkState> = { active: "running", idle: "queued", paused: "stopped", waiting: "waiting", done: "done", failed: "failed" };
const STEER: Record<CrewStatus, [CrewAction, string][]> = {
  active: [["pause", "Pause"], ["stop", "Stop"]], paused: [["resume", "Resume"]], waiting: [["approve", "Approve"], ["decline", "Decline"]],
  failed: [["retry", "Retry"]], idle: [], done: [],
};
const HIGH = 92;
const share = (n?: number) => (n === undefined || !Number.isFinite(n) ? 0 : Math.min(1, Math.max(0, n)));

type Node = { agent: CrewAgent; parent?: Node; level: number; x: number; y: number };

/** Columns from left to right when there is room, an indented list when there isn't. */
function layout(root: CrewAgent, width: number) {
  const nodes: Node[] = [];
  const seen = new Set<string>();
  const walk = (agent: CrewAgent, level: number, parent?: Node) => {
    if (seen.has(agent.id)) return;
    seen.add(agent.id);
    const node: Node = { agent, parent, level, x: 0, y: 0 };
    nodes.push(node);
    agent.children?.forEach((c) => walk(c, level + 1, node));
  };
  walk(root, 0);
  const columns = Math.max(...nodes.map((n) => n.level)) + 1;
  const gap = 56;
  const room = (width - gap * (columns - 1)) / columns;
  const wide = room >= 190;
  if (!wide) {
    nodes.forEach((n, i) => { n.x = Math.min(n.level, 4) * 22; n.y = i * (HIGH + 12); });
    return { nodes, wide, card: 0, height: nodes.length * (HIGH + 12) - 12 };
  }
  const card = Math.min(290, room);
  let leaf = 0;
  // Children come after their parent, so going backwards places them first
  for (const n of nodes) if (!nodes.some((c) => c.parent === n)) n.y = leaf++ * (HIGH + 14);
  for (const n of nodes.toReversed()) {
    n.x = n.level * (card + gap);
    const kids = nodes.filter((c) => c.parent === n);
    if (kids.length) n.y = (kids[0].y + kids[kids.length - 1].y) / 2;
  }
  return { nodes, wide, card, height: leaf * (HIGH + 14) - 14 };
}

/** The line from a parent to its child. */
function connector(n: Node, card: number, wide: boolean) {
  const p = n.parent!;
  const y = n.y + HIGH / 2;
  const [x0, y0] = wide ? [p.x + card, p.y + HIGH / 2] : [p.x + 11, p.y + HIGH];
  const bend = wide ? n.x - 28 : x0;
  const r = Math.min(8, Math.abs(y - y0));
  const down = Math.sign(y - y0);
  if (r < 1) return `M${x0} ${y0}H${n.x}`;
  return `M${x0} ${y0}${wide ? `H${bend - r}Q${bend} ${y0} ${bend} ${y0 + r * down}` : ""}V${y - r * down}Q${bend} ${y} ${bend + r} ${y}H${n.x}`;
}

/** Lines a handoff takes, in order; up means towards the lead. */
function route(nodes: Node[], from: string, to: string) {
  const line = (id: string) => {
    const out: Node[] = [];
    for (let n = nodes.find((x) => x.agent.id === id); n; n = n.parent) out.push(n);
    return out;
  };
  const a = line(from);
  const b = line(to);
  if (!a.length || !b.length) return [];
  return [
    ...a.filter((n) => !b.includes(n)).map((node) => ({ node, up: true })),
    ...b.filter((n) => !a.includes(n)).toReversed().map((node) => ({ node, up: false })),
  ];
}

export function AgentCrew({
  root, handoffs = [], title = "Crew", projects, project, onProjectChange, onSteer, onSelect, formatCost = formatMoney, className,
}: AgentCrewProps) {
  const id = React.useId();
  const body = React.useRef<HTMLDivElement>(null);
  const cards = React.useRef(new Map<string, HTMLDivElement>());
  const width = useWidth(body);
  const section = React.useRef<HTMLElement>(null);
  useSeen(section);
  useMorph(section);
  const [active, setActive] = React.useState(root.id);
  const [openId, setOpenId] = React.useState<string | null>(null);
  const [text, setText] = React.useState("");
  const [said, setSaid] = React.useState("");

  const { nodes, wide, card, height } = layout(root, width || 900);
  const find = (who?: string | null) => nodes.find((n) => n.agent.id === who)?.agent;
  const open = find(openId);
  const now = useClock(open?.started !== undefined && open.ended === undefined && open.status === "active");
  const entry = find(active) ? active : root.id;
  const count = (s: CrewStatus) => nodes.filter((n) => n.agent.status === s).length;
  const need = count("waiting");
  const summary = [`${nodes.length} ${nodes.length === 1 ? "agent" : "agents"}`, count("active") > 0 && `${count("active")} working`, need > 0 && `${need} ${need === 1 ? "needs" : "need"} you`].filter(Boolean).join(", ");

  const latest = handoffs[handoffs.length - 1];
  const [first] = React.useState(latest?.id);
  const way = latest ? route(nodes, latest.from, latest.to) : [];
  const fresh = !!latest && latest.id !== first;

  const go = (who?: string) => { if (who) { setActive(who); cards.current.get(who)?.focus(); } };
  const close = () => { const back = openId; setOpenId(null); setText(""); go(back ?? undefined); };
  const toggle = (agent: CrewAgent) => {
    setActive(agent.id);
    setText("");
    setOpenId(openId === agent.id ? null : agent.id);
    if (openId !== agent.id) onSelect?.(agent);
  };
  const steer = (agent: CrewAgent, action: CrewAction, word: string, message?: string) => {
    onSteer?.(agent, action, message);
    setSaid(`${word}: ${agent.name}`);
    if (action !== "message") cards.current.get(agent.id)?.focus();
  };
  const onKeyDown = (e: React.KeyboardEvent, n: Node) => {
    const at = nodes.indexOf(n);
    const keys: Record<string, () => void> = {
      ArrowDown: () => go(nodes[at + 1]?.agent.id), ArrowUp: () => go(nodes[at - 1]?.agent.id),
      ArrowRight: () => go(nodes.find((c) => c.parent === n)?.agent.id), ArrowLeft: () => go(n.parent?.agent.id),
      Home: () => go(nodes[0].agent.id), End: () => go(nodes[nodes.length - 1].agent.id),
      Enter: () => toggle(n.agent), " ": () => toggle(n.agent), Escape: () => { if (openId) close(); },
    };
    const run = keys[e.key];
    if (!run || e.metaKey || e.ctrlKey || e.altKey) return;
    e.preventDefault();
    run();
  };

  return (
    <section ref={section} className={cx("ami ami-panel ami-crew", className)} aria-label={title}>
      <Base />
      <PanelStyle />
      <MotionStyle />
      <style href="ami-crew-2" precedence="ami">{css}</style>
      <header className="ami-head">
        <h3>{title}</h3>
        <span role="status"><span key={summary} className="ami-swap">{summary}</span></span>
        {!!projects?.length && (
          <span className="ami-head__end">
            <select className="ami-input" aria-label="Project" value={project ?? projects[0].id} onChange={(e) => onProjectChange?.(e.target.value)}>
              {projects.map((p) => <option key={p.id} value={p.id}>{p.name}{p.needsYou ? ` (${p.needsYou} waiting)` : p.working ? ` (${p.working} working)` : ""}</option>)}
            </select>
          </span>
        )}
      </header>
      <div className="ami-crew__body">
        <div ref={body} key={root.id} className="ami-crew__map" style={{ height }}>
          <svg aria-hidden="true" width="100%" height={height}>
            {nodes.filter((n) => n.parent).map((n) => <path key={n.agent.id} className="ami-draw" pathLength={1} d={connector(n, card, wide)} style={{ "--i": n.level * 2 } as React.CSSProperties} />)}
            {way.map(({ node, up }, i) => (
              <path
                key={`${latest.id}-${node.agent.id}`} d={connector(node, card, wide)} pathLength="1"
                className={fresh ? undefined : "ami-draw"} data-route={!fresh ? "still" : up ? "up" : "down"} style={{ animationDelay: `${i * 320}ms` }}
              />
            ))}
          </svg>
          <div role="tree" aria-label={`${title}: ${root.name}`}>
            {nodes.map((n) => {
              const a = n.agent;
              const full = share(a.context);
              return (
                <div
                  key={a.id} role="treeitem" aria-level={n.level + 1} aria-selected={openId === a.id} tabIndex={entry === a.id ? 0 : -1}
                  ref={(el) => { if (el) cards.current.set(a.id, el); else cards.current.delete(a.id); }}
                  className="ami-card ami-crew__card ami-in" data-status={a.status} data-got={latest?.to === a.id || undefined}
                  style={{ left: n.x, top: n.y, width: wide ? card : `calc(100% - ${n.x}px)`, height: HIGH, "--i": n.level * 3 } as React.CSSProperties}
                  onFocus={() => setActive(a.id)} onClick={() => toggle(a)} onKeyDown={(e) => onKeyDown(e, n)}
                >
                  {fresh && latest.to === a.id && way.length > 0 && (
                    <i key={latest.id} className="ami-crew__glow" data-from={way[way.length - 1].up ? "end" : "start"} style={{ animationDelay: `${way.length * 320 - 60}ms` }} />
                  )}
                  <div className="ami-crew__top">
                    {a.logo ?? <Mark key={a.status} state={MARK[a.status]} />}
                    <b title={a.name}>{a.name}</b>
                    <span key={`${a.status}-word`} className="ami-swap" data-word="">{WORDS[a.status]}</span>
                  </div>
                  <p key={a.activity} className="ami-swap" title={a.activity}><span className={a.status === "active" ? "ami-shimmer" : undefined}>{a.activity}</span></p>
                  {a.context !== undefined ? (
                    <div className="ami-crew__context" data-full={full >= 0.95 ? "bad" : full >= 0.8 ? "warn" : undefined}>
                      <i><i style={{ width: `${full * 100}%` }} /></i>
                      <span>{Math.round(full * 100)}% context</span>
                    </div>
                  ) : a.model && <span className="ami-crew__model">{a.model}</span>}
                </div>
              );
            })}
          </div>
        </div>
      </div>
      <span className="ami-sr" role="status">{said}</span>
      {open ? (
        <div key={open.id} className="ami-crew__detail ami-pop-in" role="region" aria-labelledby={`${id}-name`} onKeyDown={(e) => { if (e.key === "Escape") { e.preventDefault(); close(); } }}>
          <header>
            <h4 id={`${id}-name`}>{open.name}</h4>
            {open.model && <span>{open.model}</span>}
            <button type="button" className="ami-btn" onClick={close}>Close</button>
          </header>
          {open.task && <p>{open.task}</p>}
          <dl>
            {open.last && <div><dt>Handed by {open.last.from}</dt><dd>{open.last.text}</dd></div>}
            {open.context !== undefined && open.contextLimit !== undefined && <div><dt>Context</dt><dd>{formatCount(share(open.context) * open.contextLimit)} of {formatCount(open.contextLimit)}</dd></div>}
            {open.started !== undefined && <div><dt>{open.ended === undefined && open.status !== "active" ? "Started" : "Time"}</dt><dd suppressHydrationWarning>{open.ended === undefined && open.status !== "active" ? formatAgo(open.started, now) : formatDuration((open.ended ?? now) - open.started)}</dd></div>}
            {open.cost !== undefined && Number.isFinite(open.cost) && <div><dt>Cost</dt><dd>{formatCost(open.cost)}</dd></div>}
            {!!open.tools?.length && <div><dt>Tools</dt><dd className="ami-crew__tools">{open.tools.map((t) => <span key={t.name} className="ami-chip">{t.logo}{t.name}</span>)}</dd></div>}
          </dl>
          {onSteer && (
            <form onSubmit={(e) => { e.preventDefault(); if (text.trim()) { steer(open, "message", "Message sent", text.trim()); setText(""); } }}>
              {STEER[open.status].map(([action, word], i) => (
                <button key={action} type="button" className="ami-btn" data-kind={i === 0 && open.status !== "active" ? "primary" : undefined} onClick={() => steer(open, action, word)}>{word}</button>
              ))}
              <div>
                <input className="ami-input" aria-label={`Message to ${open.name}`} placeholder={`Tell ${open.name} something`} value={text} onChange={(e) => setText(e.target.value)} />
                <button type="submit" className="ami-btn" aria-label="Send message" aria-disabled={!text.trim()}><Icon name="send" /></button>
              </div>
            </form>
          )}
        </div>
      ) : latest && (
        <footer aria-live="polite">
          <span key={`${latest.id}-who`} className="ami-swap">{find(latest.from)?.name ?? latest.from} handed to {find(latest.to)?.name ?? latest.to}</span>
          {latest.label && <b key={latest.id} className="ami-swap">{latest.label}</b>}
        </footer>
      )}
    </section>
  );
}

const css = `
.ami-crew .ami-head select { width: auto; max-width: 220px; min-height: 32px; font-weight: 500; }
.ami-crew__body { padding: 16px; }
.ami-crew__map { position: relative; }
.ami-crew__map > svg { position: absolute; inset: 0; overflow: visible; }
.ami-crew__map path { fill: none; stroke: var(--strong); }
.ami-crew__map path[data-route] { stroke: var(--accent); stroke-width: 1.5; stroke-dasharray: 1; }
.ami-crew__map path[data-route="down"] { animation: ami-crew-down 320ms ease-in-out backwards; }
.ami-crew__map path[data-route="up"] { animation: ami-crew-up 320ms ease-in-out backwards; }
@keyframes ami-crew-down { from { stroke-dashoffset: 1; } }
@keyframes ami-crew-up { from { stroke-dashoffset: -1; } }
.ami-crew__card { position: absolute; display: flex; flex-direction: column; padding: 10px 12px 11px; cursor: pointer; }
.ami-crew__card:hover { border-color: var(--strong); }
.ami-crew__card[data-got] { border-color: var(--accent); }
.ami-crew__card[aria-selected="true"] { border-color: var(--ink); }
.ami-crew__top { display: flex; align-items: center; gap: 8px; white-space: nowrap; }
.ami-crew__top > svg { flex: none; width: 14px; height: 14px; }
.ami-crew__top b { flex: 1; min-width: 0; font-weight: 600; overflow: hidden; text-overflow: ellipsis; }
.ami-crew__top [data-word] { color: var(--muted); font-size: 12px; }
.ami-crew__card[data-status="waiting"] [data-word] { color: var(--warn); }
.ami-crew__card[data-status="failed"] [data-word] { color: var(--bad); }
.ami-crew__card p { margin-top: 2px; color: var(--body); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ami-crew__context { display: flex; align-items: center; gap: 9px; margin-top: auto; color: var(--muted); font-size: 12px; line-height: 1.3; white-space: nowrap; }
.ami-crew__context > i { flex: 1; height: 3px; border-radius: 2px; background: var(--fill); overflow: hidden; }
.ami-crew__context i i { display: block; height: 100%; background: var(--muted); transition: width 320ms var(--ease); }
.ami-crew__context[data-full="warn"] { color: var(--warn); }
.ami-crew__context[data-full="bad"] { color: var(--bad); }
.ami-crew__context[data-full] i i { background: currentColor; }
.ami-crew__model { margin-top: auto; color: var(--muted); font-size: 12px; line-height: 1.3; }
.ami-crew > footer { display: flex; flex-wrap: wrap; gap: 0 10px; padding: 10px 16px; border-top: 1px solid var(--line); overflow-wrap: anywhere; }
.ami-crew > footer span { color: var(--muted); }
.ami-crew > footer b { font-weight: 500; }
.ami-crew__detail { padding: 12px 16px 16px; border-top: 1px solid var(--line); background: var(--bg); }
.ami-crew__detail header { display: flex; align-items: center; gap: 10px; }
.ami-crew__detail h4 { min-width: 0; font-size: 14px; font-weight: 600; overflow-wrap: anywhere; }
.ami-crew__detail header span, .ami-crew__detail dt { color: var(--muted); }
.ami-crew__detail header .ami-btn { margin-left: auto; }
.ami-crew__detail > p { color: var(--body); }
.ami-crew__detail dl { display: flex; flex-wrap: wrap; gap: 8px 28px; margin-top: 10px; }
.ami-crew__detail dt { font-size: 12px; }
.ami-crew__detail dd { overflow-wrap: anywhere; }
.ami-crew__tools { display: flex; flex-wrap: wrap; gap: 5px; }
.ami-crew__tools svg { width: 12px; height: 12px; }
.ami-crew__detail form { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 14px; }
.ami-crew__detail form div { flex: 1 1 200px; display: flex; gap: 8px; min-width: 0; }
.ami-crew__detail form .ami-input { flex: 1; min-width: 0; }
.ami-crew__detail form [type="submit"] { width: 34px; min-height: 34px; padding: 0; }
.ami-crew__card { transition: border-color 200ms; }
/* What a handoff reaches lights up from the side it came in by, then goes quiet */
.ami-crew__glow { position: absolute; inset: 0; border-radius: 7px; background: color-mix(in srgb, var(--accent) 16%, transparent); opacity: 0; pointer-events: none; animation: ami-crew-glow 1100ms var(--ease); }
.ami-crew__glow[data-from="end"] { animation-name: ami-crew-glow-end; }
@keyframes ami-crew-glow { from { opacity: 1; clip-path: inset(0 100% 0 0); } 45% { opacity: 1; clip-path: inset(0); } to { opacity: 0; clip-path: inset(0); } }
@keyframes ami-crew-glow-end { from { opacity: 1; clip-path: inset(0 0 0 100%); } 45% { opacity: 1; clip-path: inset(0); } to { opacity: 0; clip-path: inset(0); } }
`;
