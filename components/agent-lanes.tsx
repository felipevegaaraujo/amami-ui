"use client";

import * as React from "react";

/*
 * Agent Lanes: what each agent is doing right now. One lane per agent, tasks that grow into
 * "now", and the work that waits for you. Self-contained; MIT, amami-ui.
 */

export type LaneStatus = "done" | "running" | "waiting" | "failed";

export type LaneAgent = { id: string; name: string; model?: string; avatar?: React.ReactNode };

export type LaneTask = {
  id: string;
  agentId: string;
  title: string;
  status: LaneStatus;
  /** Epoch ms, on the same clock as `now` */
  start: number;
  /** Left out while it reaches into now */
  end?: number;
  /** Id of the task this one hands its work to */
  handoffTo?: string;
  /** What needs deciding, in one sentence */
  ask?: string;
  /** Two or three short points on what got done */
  summary?: string | string[];
  /** Up to three small icons of the apps it works in */
  tools?: React.ReactNode[];
};

export type AgentLanesProps = {
  agents: LaneAgent[];
  tasks: LaneTask[];
  /** How much time the lanes show, in ms */
  span?: number;
  /** A clock you control; without it the lanes follow real time */
  now?: number;
  /** Without a handler the lanes change the status themselves */
  onApprove?: (task: LaneTask) => void;
  onReject?: (task: LaneTask) => void;
  /** Shows Open on tasks that don't wait */
  onOpen?: (task: LaneTask) => void;
  title?: string;
  className?: string;
};

/* amami:shared core mark clock duration width panel face motion seen morph tick */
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

const faceCss = `
.ami-face { flex: none; display: inline-grid; place-items: center; width: 26px; height: 26px; border: 1px solid var(--line); border-radius: 50%; background: var(--surface); color: var(--ink); font-size: 12px; font-weight: 600; line-height: 1; overflow: hidden; }
.ami-face > :is(svg, img) { width: 60%; height: 60%; }
`;

/** A round avatar: the given logo, or the name's first letter. Decorative; put the name beside it. */
function Face({ name, logo }: { name: string; logo?: React.ReactNode }) {
  return (
    <span className="ami-face" aria-hidden="true">
      <style href="ami-face-1" precedence="ami-base">{faceCss}</style>
      {logo ?? (Array.from(name.trim())[0] ?? "?").toUpperCase()}
    </span>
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

const tick = (ms: number) => {
  const s = +(ms / 1000).toFixed(1);
  return s < 60 ? `${s}s` : s < 3600 ? `${Math.floor(s / 60)}m${s % 60 ? ` ${s % 60}s` : ""}` : `${+(s / 3600).toFixed(1)}h`;
};
/* amami:end */

const WORDS: Record<LaneStatus, string> = { done: "Done", running: "Running", waiting: "Needs you", failed: "Failed" };

const STEPS = [0.1, 0.2, 0.5, 1, 2, 5, 10, 15, 30, 60, 120, 300, 600, 1200, 1800, 3600, 7200, 14400, 43200, 86400];
/** A round range that holds `ms`, cut into at most `most` steps: the axis trace-waterfall uses. */
function axis(ms: number, most = 5) {
  const step = (STEPS.find((s) => ms <= s * 1000 * most) ?? Math.ceil(ms / most / 864e5) * 86400) * 1000;
  const count = Math.max(1, Math.ceil(ms / step));
  return { range: step * count, ticks: Array.from({ length: count + 1 }, (_, i) => i * step) };
}
const Grid = ({ at, now }: { at: string[]; now?: string }) => (
  <span className="ami-lanes__grid" aria-hidden="true">
    {at.map((left) => <i key={left} style={{ left }} suppressHydrationWarning />)}
    {now !== undefined && <i data-now="" style={{ left: now }} suppressHydrationWarning />}
  </span>
);

type Block = { task: LaneTask; x: number; w: number; row: number };

export function AgentLanes({
  agents, tasks, span = 30 * 60_000, now, onApprove, onReject, onOpen, title = "Agents", className,
}: AgentLanesProps) {
  const id = React.useId();
  const root = React.useRef<HTMLElement>(null);
  const approve = React.useRef<HTMLButtonElement>(null);
  const shut = React.useRef<HTMLButtonElement>(null);
  const blocks = React.useRef(new Map<string, HTMLButtonElement>());
  const [openId, setOpenId] = React.useState<string | null>(null);
  // Answers given here without a handler, dropped once the task's own status changes
  const [moves, setMoves] = React.useState<Record<string, { status: LaneStatus; end?: number }>>({});
  useSeen(root);
  useMorph(root);
  const width = useWidth(root) || 720;
  const clock = useClock(now === undefined);
  const time = now ?? clock;
  const narrow = width < 560;
  const plot = Math.max(60, width - (narrow ? 56 : 210));
  const window = Math.max(1000, span);
  const from = time - window;

  const shown = tasks.map((t) => (t.status === "waiting" && moves[t.id] ? { ...t, ...moves[t.id] } : t));
  const endOf = (t: LaneTask) => Math.max(t.start, t.end ?? time);
  const x = (ms: number) => (Math.min(Math.max(ms - from, 0), window) / window) * plot;

  // Lanes grow a second row when an agent does two things at once
  const at = new Map<string, { x: number; w: number; y: number }>();
  let top = 0;
  const lanes = agents.map((agent) => {
    const mine = shown.filter((t) => t.agentId === agent.id);
    const free: number[] = [];
    const placed: Block[] = mine
      .filter((t) => endOf(t) >= from && t.start <= time)
      .sort((a, b) => a.start - b.start)
      .map((task) => {
        const w = Math.max(6, x(endOf(task)) - x(task.start));
        const left = Math.min(x(task.start), plot - w);
        let row = free.findIndex((end) => end <= left + 0.5);
        if (row < 0) row = free.length;
        free[row] = left + w + 1;
        return { task, x: left, w, row };
      });
    const height = Math.max(1, free.length) * 30 + 18;
    const head = narrow ? 26 : 0;
    placed.forEach((b) => at.set(b.task.id, { x: b.x, w: b.w, y: top + head + 24 + b.row * 30 }));
    top += head + height;
    const state = mine.some((t) => t.status === "waiting") ? "waiting" : mine.some((t) => t.status === "running") ? "running" : "idle";
    return { agent, placed, height, state };
  });

  const { ticks } = axis(window, narrow ? 3 : 6);
  const marks = ticks.filter((t) => t <= window);
  const opened = shown.find((t) => t.id === openId);
  const need = shown.filter((t) => t.status === "waiting").length;
  const running = shown.filter((t) => t.status === "running").length;

  React.useEffect(() => {
    if (opened?.status === "waiting") approve.current?.focus();
    else if (opened && document.activeElement === document.body) shut.current?.focus();
  }, [opened?.id, opened?.status]);

  const close = () => {
    if (openId) blocks.current.get(openId)?.focus();
    setOpenId(null);
  };
  const answer = (task: LaneTask, handler: ((task: LaneTask) => void) | undefined, status: LaneStatus) => {
    const source = tasks.find((t) => t.id === task.id) ?? task;
    if (handler) handler(source);
    else setMoves((m) => ({ ...m, [task.id]: { status, end: status === "failed" ? time : undefined } }));
    close();
  };
  const points = opened?.summary === undefined ? [] : [opened.summary].flat();

  return (
    <section ref={root} className={cx("ami ami-panel ami-lanes", className)} aria-label={title} data-narrow={narrow || undefined}>
      <Base />
      <MotionStyle />
      <PanelStyle />
      <style href="ami-lanes-2" precedence="ami">{css}</style>
      <header className="ami-head">
        <h3>{title}</h3>
        <span role="status">{need} {need === 1 ? "needs" : "need"} you, {running} running</span>
      </header>
      {agents.length ? (
        <>
          <div className="ami-lanes__axis" aria-hidden="true">
            <div>{marks.map((t) => <span key={t} style={{ left: `${100 - (t / window) * 100}%` }}>{t ? `${tick(t)} ago` : "now"}</span>)}</div>
          </div>
          <div className="ami-lanes__body">
            {lanes.map(({ agent, placed, height, state }) => (
              <div key={agent.id} className="ami-lanes__lane">
                <div className="ami-lanes__name">
                  <Face name={agent.name} logo={agent.avatar} />
                  <b title={agent.name}>{agent.name}</b>
                  <span className="ami-lanes__state" data-state={state} key={state}>
                    {state === "waiting" ? "Needs you" : state === "running" ? agent.model ?? "Working" : "Idle"}
                  </span>
                </div>
                <div className="ami-lanes__track" style={{ height }}>
                  <Grid at={marks.map((t) => `${100 - (t / window) * 100}%`).slice(1)} now="100%" />
                  <ul aria-label={agent.name}>
                    {placed.map(({ task, x: left, w, row }) => (
                      <li key={task.id}>
                        <button
                          type="button" className="ami-lanes__block ami-wipe" data-status={task.status} data-cut={task.start < from || undefined} data-small={w <= 58 || undefined} title={task.title}
                          ref={(n) => { if (n) blocks.current.set(task.id, n); else blocks.current.delete(task.id); }}
                          style={{ left, width: w, top: 11 + row * 30, "--i": Math.round((left / plot) * 8) } as React.CSSProperties} suppressHydrationWarning
                          aria-label={`${agent.name}, ${task.title}, ${WORDS[task.status]}, ${formatDuration(endOf(task) - task.start)}`}
                          aria-expanded={openId === task.id} aria-controls={openId === task.id ? `${id}-open` : undefined}
                          onClick={() => setOpenId(openId === task.id ? null : task.id)}
                          onKeyDown={(e) => { if (e.key === "Escape" && openId) { e.preventDefault(); close(); } }}
                        >
                          {w > 17 && task.status !== "done" && <Mark state={task.status} />}
                          {w > 150 && task.tools?.slice(0, 3).map((tool, i) => <span key={i} className="ami-lanes__tool">{tool}</span>)}
                          {w > 58 && <span className={task.status === "running" ? "ami-shimmer" : undefined}>{task.title}</span>}
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            ))}
            <svg className="ami-lanes__links" aria-hidden="true" width={plot} height={top}>
              {shown.map((t) => {
                const a = at.get(t.id);
                const b = t.handoffTo ? at.get(t.handoffTo) : undefined;
                if (!a || !b || a === b) return null;
                const x1 = a.x + a.w;
                const bend = Math.min(40, Math.max(14, Math.abs(b.x - x1) / 2));
                return (
                  <g key={t.id} style={{ "--i": Math.round((x1 / plot) * 10) + 3 } as React.CSSProperties}>
                    <path className="ami-draw" pathLength={1} d={`M${x1} ${a.y}C${x1 + bend} ${a.y} ${b.x - bend} ${b.y} ${b.x} ${b.y}`} />
                    {shown.some((s) => s.id === t.handoffTo && s.status === "running") && <path className="ami-lanes__flow" pathLength={1} d={`M${x1} ${a.y}C${x1 + bend} ${a.y} ${b.x - bend} ${b.y} ${b.x} ${b.y}`} />}
                    <circle className="ami-in" cx={b.x} cy={b.y} r="2.5" />
                  </g>
                );
              })}
            </svg>
          </div>
        </>
      ) : <p className="ami-lanes__empty">Agents get a lane here when they start working.</p>}
      {opened && (
        <div
          id={`${id}-open`} role="group" aria-labelledby={`${id}-title`} className="ami-lanes__detail ami-swap" key={opened.id}
          onKeyDown={(e) => { if (e.key === "Escape") { e.preventDefault(); close(); } }}
        >
          <div className="ami-lanes__top">
            <Mark state={opened.status} />
            <h4 id={`${id}-title`}>{opened.title}</h4>
            <span>{WORDS[opened.status]}</span>
            <span>{agents.find((a) => a.id === opened.agentId)?.name}</span>
            <span suppressHydrationWarning>{formatDuration(endOf(opened) - opened.start)}</span>
          </div>
          {opened.status === "waiting" && opened.ask && <p>{opened.ask}</p>}
          {points.length > 0 && <ul>{points.map((p, i) => <li key={i}>{p}</li>)}</ul>}
          <div className="ami-lanes__actions">
            {opened.status === "waiting" ? (
              <>
                <button ref={approve} type="button" className="ami-btn" data-kind="primary" onClick={() => answer(opened, onApprove, "running")}>Approve</button>
                <button type="button" className="ami-btn" onClick={() => answer(opened, onReject, "failed")}>Reject</button>
              </>
            ) : onOpen && <button type="button" className="ami-btn" onClick={() => onOpen(opened)}>Open</button>}
            <button ref={shut} type="button" className="ami-btn" data-kind="quiet" onClick={close}>Close</button>
          </div>
        </div>
      )}
    </section>
  );
}

const css = `
.ami-lanes { --left: 176px; --end: 34px; }
.ami-lanes[data-narrow] { --left: 28px; --end: 28px; }
.ami-lanes__axis { position: relative; height: 24px; border-bottom: 1px solid var(--line); }
.ami-lanes__axis > div { position: absolute; inset: 0 var(--end) 0 var(--left); }
.ami-lanes__axis span { position: absolute; bottom: 4px; transform: translateX(-50%); color: var(--muted); font-size: 12px; line-height: 16px; white-space: nowrap; }
.ami-lanes__grid { position: absolute; inset: 0; pointer-events: none; }
.ami-lanes__grid i { position: absolute; top: 0; bottom: 0; border-left: 1px solid var(--line); }
.ami-lanes__grid i[data-now] { border-left: 1px dashed var(--accent); }
.ami-lanes__body { position: relative; }
.ami-lanes__lane { display: grid; grid-template-columns: var(--left) minmax(0, 1fr); padding-right: var(--end); }
.ami-lanes__lane + .ami-lanes__lane { box-shadow: 0 -1px var(--line); }
.ami-lanes__name { display: grid; grid-template-columns: 26px minmax(0, 1fr); align-content: center; gap: 0 10px; padding: 0 12px 0 16px; line-height: 18px; white-space: nowrap; }
.ami-lanes__name b { font-weight: 500; overflow: hidden; text-overflow: ellipsis; }
.ami-lanes__name .ami-face { grid-row: span 2; align-self: center; }
.ami-lanes__state { color: var(--muted); font-size: 12px; overflow: hidden; text-overflow: ellipsis; }
.ami-lanes__state[data-state="waiting"] { color: var(--warn); }
.ami-lanes__track { position: relative; min-width: 0; }
.ami-lanes__block { position: absolute; z-index: 1; display: flex; align-items: center; gap: 6px; height: 26px; padding: 0 7px; border: 1px solid var(--strong); border-radius: 4px; background: var(--fill); font-size: 12px; font-weight: 500; text-align: left; white-space: nowrap; overflow: hidden; cursor: pointer; }
.ami-lanes__block[data-small] { justify-content: center; padding: 0; }
.ami-lanes__block:hover, .ami-lanes__block[aria-expanded="true"] { border-color: var(--ink); }
.ami-lanes__block > span:last-child:not(.ami-mark) { min-width: 0; overflow: hidden; text-overflow: ellipsis; }
.ami-lanes__block[data-status="running"] { border-color: var(--accent); border-right-style: dashed; background: color-mix(in srgb, var(--accent) 8%, var(--surface)); }
.ami-lanes__block[data-status="waiting"] { border-color: var(--warn); background: color-mix(in srgb, var(--warn) 9%, var(--surface)); }
.ami-lanes__block[data-status="failed"] { border-color: var(--bad); background: var(--surface); }
.ami-lanes__tool { flex: none; display: grid; place-items: center; width: 14px; height: 14px; }
.ami-lanes__links { position: absolute; top: 0; left: var(--left); overflow: visible; pointer-events: none; fill: none; stroke: var(--muted); }
.ami-lanes__links circle { fill: var(--muted); stroke: none; }
.ami-lanes__empty { padding: 20px 16px; color: var(--muted); }
.ami-lanes__detail { padding: 12px 16px 14px; border-top: 1px solid var(--line); background: var(--bg); }
.ami-lanes__top { display: flex; flex-wrap: wrap; align-items: center; gap: 2px 10px; color: var(--muted); }
.ami-lanes__top h4 { min-width: 0; color: var(--ink); font-size: 14px; font-weight: 600; overflow-wrap: anywhere; }
.ami-lanes__detail > p, .ami-lanes__detail > ul { margin-top: 6px; color: var(--body); }
.ami-lanes__detail li { position: relative; padding-left: 14px; }
.ami-lanes__detail li::before { content: ""; position: absolute; left: 2px; top: 9px; width: 3px; height: 3px; background: var(--ink); }
.ami-lanes__actions { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 10px; }
.ami-lanes[data-narrow] .ami-lanes__lane { grid-template-columns: minmax(0, 1fr); padding: 0 var(--end); }
.ami-lanes[data-narrow] .ami-lanes__name { display: flex; align-items: end; gap: 8px; height: 26px; margin: 0 -14px; padding: 0; }
.ami-lanes[data-narrow] .ami-face { display: none; }
.ami-lanes[data-narrow] .ami-lanes__state { margin-left: auto; }
/* Work older than the window slides out under a soft edge */
.ami-lanes__block[data-cut]:not(:focus-visible) { mask-image: linear-gradient(90deg, transparent, #000 16px); }
.ami-lanes__block[data-status="waiting"] .ami-mark { border-radius: 50%; animation: ami-lanes-ask 1.8s ease-out infinite; }
.ami-lanes__links .ami-lanes__flow { stroke: var(--accent); stroke-width: 1.5; stroke-dasharray: 0.18 1; animation: ami-lanes-flow 1.6s ease-in-out infinite; }
@keyframes ami-lanes-ask { from { box-shadow: 0 0 0 0 color-mix(in srgb, var(--warn) 45%, transparent); } 70%, to { box-shadow: 0 0 0 5px transparent; } }
@keyframes ami-lanes-flow { from { stroke-dashoffset: 0.18; } to { stroke-dashoffset: -1; } }
@media (prefers-reduced-motion: reduce) { .ami-lanes__links .ami-lanes__flow { display: none; } }
`;
