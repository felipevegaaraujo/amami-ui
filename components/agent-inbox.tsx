"use client";

import * as React from "react";

/*
 * Agent Inbox: background agent tasks grouped by what they need. Rows open to their last
 * steps and the one or two things you can do. Self-contained; MIT, amami-ui.
 */

export type AgentTaskStatus = "running" | "waiting" | "done" | "failed";
export type AgentInboxView = "board" | "list";

export type AgentTask = {
  id: string;
  title: string;
  description?: string;
  agent: string;
  status: AgentTaskStatus;
  startedAt?: number;
  /** Final time in ms for finished tasks */
  elapsed?: number;
  tools?: number;
  sources?: number;
  /** Oldest first */
  steps?: { label: string; time?: string }[];
};

export type AgentInboxProps = {
  tasks: AgentTask[];
  /** Without a handler the board moves the task itself */
  onApprove?: (task: AgentTask) => void;
  onReject?: (task: AgentTask) => void;
  onRetry?: (task: AgentTask) => void;
  /** Shows Open on running and done tasks */
  onOpen?: (task: AgentTask) => void;
  title?: string;
  action?: { label: string; onClick: () => void };
  view?: AgentInboxView;
  defaultView?: AgentInboxView;
  onViewChange?: (view: AgentInboxView) => void;
  className?: string;
};

/* amami:shared core mark clock duration controlled flip width panel keep firm motion seen roll */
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

function useControlled<T>(value: T | undefined, initial: T, onChange?: (next: T) => void) {
  const [inner, setInner] = React.useState(initial);
  const set = (next: T) => {
    if (value === undefined) setInner(next);
    onChange?.(next);
  };
  return [value === undefined ? inner : value, set] as const;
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

/** When the focused element is removed, focus goes to `next()` instead of back to the page. */
function useKeepFocus(next: () => HTMLElement | null | undefined) {
  const held = React.useRef<Element | null>(null);
  React.useLayoutEffect(() => {
    if (!held.current || held.current.isConnected) return;
    held.current = null;
    next()?.focus();
  });
  return {
    onFocus: (e: React.FocusEvent) => { held.current = e.target; },
    onBlur: () => { held.current = null; },
  };
}

/** For buttons that decide: the second click of a double click and a held Enter don't count. */
const firm = (act: () => void) => ({
  onClick: (e: React.MouseEvent) => { if (e.detail < 2) act(); },
  onKeyDown: (e: React.KeyboardEvent) => { if (e.repeat && e.key === "Enter") e.preventDefault(); },
});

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
/* amami:end */

const GROUPS = [
  { id: "you", label: "Needs you", empty: "Nothing is waiting for you.", has: ["waiting", "failed"] },
  { id: "running", label: "Running", empty: "No agent is working right now.", has: ["running"] },
  { id: "done", label: "Done", empty: "Finished tasks land here.", has: ["done"] },
] as const;
const WORDS = { running: "Running", waiting: "Needs approval", done: "Done", failed: "Failed" } as const;

const quiet = () => !window.matchMedia || window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Ticks on its own, so the board only renders when something changes. */
function Elapsed({ from }: { from: number }) {
  const now = useClock(true);
  return <span suppressHydrationWarning>{formatDuration(now - from)}</span>;
}

export function AgentInbox({
  tasks, onApprove, onReject, onRetry, onOpen, title = "Agent inbox", action,
  view, defaultView = "board", onViewChange, className,
}: AgentInboxProps) {
  const id = React.useId();
  const body = React.useRef<HTMLDivElement>(null);
  const [picked, setPicked] = useControlled(view, defaultView, onViewChange);
  const [openId, setOpenId] = React.useState<string | null>(null);
  // Moves the board made by itself, dropped as soon as the task's own status changes
  const [moves, setMoves] = React.useState<Record<string, { was: AgentTaskStatus; status: AgentTaskStatus; startedAt?: number }>>({});
  const width = useWidth(body);
  useFlip(body);
  const root = React.useRef<HTMLElement>(null);
  useSeen(root);
  // Cards that opened or closed have moved the others; new glide names make the next glide start from there
  const [turn, setTurn] = React.useState(0);
  const at = React.useRef<string | undefined>(undefined);
  const keep = useKeepFocus(() => [...body.current?.querySelectorAll<HTMLElement>("[data-task]") ?? []].find((n) => n.dataset.task === at.current)?.querySelector("button"));

  const shown = tasks.map((task): AgentTask => {
    const move = moves[task.id];
    if (!move || move.was !== task.status) return task;
    return { ...task, status: move.status, startedAt: move.startedAt ?? task.startedAt, elapsed: move.startedAt ? undefined : task.elapsed };
  });
  // A card shows its new state where it is, then goes to its new column
  const states = () => Object.fromEntries(shown.map((t) => [t.id, t.status]));
  const [seat, setSeat] = React.useState<Record<string, AgentTaskStatus>>(states);
  // A card that flies over is not a new one, so it doesn't fade in again
  const [flown, setFlown] = React.useState<string[]>([]);
  const moved = shown.filter((t) => seat[t.id] !== t.status).map((t) => `${t.id}:${t.status}`).join("\n");
  React.useEffect(() => {
    if (!moved || quiet()) return;
    const ids = shown.filter((t) => seat[t.id] !== undefined && seat[t.id] !== t.status).map((t) => t.id);
    const timer = setTimeout(() => { setSeat(states()); setFlown((all) => [...new Set([...all, ...ids])]); }, 650);
    return () => clearTimeout(timer);
  }, [moved]); // eslint-disable-line react-hooks/exhaustive-deps -- `moved` stands for the states
  const seatOf = (t: AgentTask) => (moved && seat[t.id] && !quiet() ? seat[t.id] : t.status);
  const board = picked === "board" && width >= 620;
  const need = shown.filter((t) => t.status === "waiting" || t.status === "failed").length;
  const running = shown.filter((t) => t.status === "running").length;

  const act = (task: AgentTask, handler: ((task: AgentTask) => void) | undefined, status: AgentTaskStatus, restart = false) => {
    if (handler) return handler(task);
    const source = tasks.find((t) => t.id === task.id)!;
    setMoves((m) => ({ ...m, [task.id]: { was: source.status, status, startedAt: restart ? Date.now() : m[task.id]?.startedAt } }));
  };

  const renderTask = (task: AgentTask, i: number) => {
    const open = openId === task.id;
    const panel = `${id}-${task.id}`;
    const live = task.elapsed === undefined && (task.status === "running" || task.status === "waiting");
    const facts = [
      task.tools !== undefined && `${task.tools} tool ${task.tools === 1 ? "call" : "calls"}`,
      task.sources !== undefined && `${task.sources} ${task.sources === 1 ? "source" : "sources"}`,
    ].filter(Boolean).join(", ");
    return (
      <li
        key={task.id} className={flown.includes(task.id) ? undefined : "ami-in"} style={{ "--i": Math.min(i, 8) } as React.CSSProperties} data-task={task.id} data-flip={`${turn}:${task.id}`} data-open={open || undefined}
        onKeyDown={(e) => {
          if (e.key !== "Escape" || !open) return;
          e.preventDefault();
          setOpenId(null);
          e.currentTarget.querySelector("button")?.focus();
        }}
      >
        <button type="button" className="ami-inbox__row" aria-expanded={open} aria-controls={panel} onClick={() => setOpenId(open ? null : task.id)}>
          <Mark key={task.status} state={task.status} />
          <span className="ami-inbox__title">{task.title}</span>
          {task.description && <span className="ami-inbox__about">{task.description}</span>}
          <span className="ami-inbox__meta">
            <span key={task.status} className="ami-swap" data-status={task.status}>{WORDS[task.status]}</span>
            <span className="ami-inbox__agent">{task.agent}</span>
            {live ? task.startedAt !== undefined && <Elapsed from={task.startedAt} /> : task.elapsed !== undefined && <span>{formatDuration(task.elapsed)}</span>}
          </span>
        </button>
        <div id={panel} className="ami-inbox__fold" inert={!open}>
          <div>
            <div className="ami-inbox__detail">
              {!!task.steps?.length && (
                <ol>{task.steps.map((s, i) => <li key={i} style={{ "--i": i + 1 } as React.CSSProperties}><span>{s.label}</span>{s.time && <time>{s.time}</time>}</li>)}</ol>
              )}
              {facts && <p>{facts}</p>}
              <div className="ami-inbox__actions">
                {task.status === "waiting" && (
                  <>
                    <button type="button" className="ami-btn" data-kind="primary" {...firm(() => act(task, onApprove, "running"))}>Approve</button>
                    <button type="button" className="ami-btn" {...firm(() => act(task, onReject, "failed"))}>Reject</button>
                  </>
                )}
                {task.status === "failed" && (
                  <button type="button" className="ami-btn" data-kind="primary" {...firm(() => act(task, onRetry, "running", true))}>Retry</button>
                )}
                {onOpen && (task.status === "running" || task.status === "done") && (
                  <button type="button" className="ami-btn" onClick={() => onOpen(task)}>Open</button>
                )}
              </div>
            </div>
          </div>
        </div>
      </li>
    );
  };

  return (
    <section ref={root} className={cx("ami ami-inbox", className)} aria-label={title}>
      <Base />
      <PanelStyle />
      <MotionStyle />
      <style href="ami-inbox-2" precedence="ami">{css}</style>
      <header>
        <h3>{title}</h3>
        <span role="status">{need} {need === 1 ? "needs" : "need"} you, {running} running</span>
        <div>
          {width >= 620 && (
            <div role="group" aria-label="Layout" className="ami-seg">
              {(["board", "list"] as const).map((v) => (
                <button key={v} type="button" aria-pressed={picked === v} onClick={() => setPicked(v)}>{v === "board" ? "Board" : "List"}</button>
              ))}
            </div>
          )}
          {action && <button type="button" className="ami-btn" onClick={action.onClick}>{action.label}</button>}
        </div>
      </header>
      <div
        ref={body} className="ami-inbox__body" data-board={board || undefined} onBlur={keep.onBlur}
        onFocus={(e) => { keep.onFocus(e); at.current = e.target.closest<HTMLElement>("[data-task]")?.dataset.task; }}
        onTransitionEnd={(e) => { if (e.propertyName === "grid-template-rows") setTurn(turn + 1); }}
      >
        {GROUPS.map((group) => {
          const items = shown.filter((t) => (group.has as readonly string[]).includes(seatOf(t)));
          return (
            <section key={group.id} aria-labelledby={`${id}-${group.id}`}>
              <h4 id={`${id}-${group.id}`}>{group.label} <span><Roll text={String(items.length)} /></span></h4>
              {items.length ? <ul>{items.map(renderTask)}</ul> : <p className="ami-inbox__empty ami-swap">{group.empty}</p>}
            </section>
          );
        })}
      </div>
    </section>
  );
}

const css = `
.ami-inbox { width: 100%; border: 1px solid var(--line); border-radius: 12px; background: var(--surface); overflow: clip; }
.ami-inbox > header { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 12px; min-height: 52px; padding: 9px 10px 9px 16px; border-bottom: 1px solid var(--line); }
.ami-inbox > header h3 { font-size: 14px; font-weight: 600; }
.ami-inbox > header > span { color: var(--muted); }
.ami-inbox > header > div { display: flex; gap: 8px; margin-left: auto; }
.ami-inbox__body[data-board] { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); }
.ami-inbox__body[data-board] > section + section { border-left: 1px solid var(--line); }
.ami-inbox__body > section { padding: 12px 10px 14px; }
.ami-inbox__body:not([data-board]) > section + section { padding-top: 0; }
.ami-inbox h4 { padding: 0 6px 8px; font-size: 14px; font-weight: 500; }
.ami-inbox h4 > span { margin-left: 3px; color: var(--muted); font-weight: 400; }
.ami-inbox__empty { padding: 2px 6px; color: var(--muted); }
.ami-inbox__body > section > ul { display: grid; gap: 7px; }
.ami-inbox__body > section > ul > li { min-width: 0; border: 1px solid var(--line); border-radius: 8px; background: var(--surface); }
.ami-inbox__body > section > ul > li:hover { border-color: var(--strong); }
.ami-inbox__row { display: grid; grid-template-columns: 14px minmax(0, 1fr); gap: 2px 10px; width: 100%; padding: 10px 12px; border: 0; border-radius: 6px; background: none; text-align: left; cursor: pointer; }
.ami-inbox__row > .ami-mark { margin-top: 3px; }
.ami-inbox__title { font-weight: 600; overflow-wrap: anywhere; }
.ami-inbox__about, .ami-inbox__meta { grid-column: 2; color: var(--muted); }
.ami-inbox__about { display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; line-height: 1.4; }
.ami-inbox__meta { display: flex; flex-wrap: wrap; gap: 0 10px; margin-top: 3px; font-size: 12px; white-space: nowrap; }
.ami-inbox__meta [data-status] { color: var(--ink); }
.ami-inbox__meta [data-status="waiting"] { color: var(--warn); }
.ami-inbox__meta [data-status="failed"] { color: var(--bad); }
.ami-inbox__agent { min-width: 0; overflow: hidden; text-overflow: ellipsis; }
.ami-inbox__meta > span:nth-child(3) { margin-left: auto; }
.ami-inbox__fold { display: grid; grid-template-rows: 0fr; transition: grid-template-rows 260ms var(--ease); }
.ami-inbox__fold > div { min-height: 0; overflow: hidden; }
.ami-inbox li[data-open] > .ami-inbox__fold { grid-template-rows: 1fr; }
.ami-inbox__detail { padding: 2px 12px 12px 33px; }
.ami-inbox__detail ol li { position: relative; display: flex; flex-wrap: wrap; justify-content: space-between; gap: 0 10px; padding: 3px 0; }
.ami-inbox__detail ol li::before { content: ""; position: absolute; left: -18px; top: 11px; width: 3px; height: 3px; background: var(--ink); }
.ami-inbox__detail ol li + li::after { content: ""; position: absolute; left: -17px; bottom: calc(100% - 9px); height: calc(100% - 7px); border-left: 1px solid var(--line); }
.ami-inbox li[data-open] ol li { animation: ami-in 360ms var(--ease) calc(var(--i, 0) * 60ms) backwards; }
.ami-inbox .ami-mark[data-state="done"] [data-solid] + path { stroke-dasharray: 10; animation: ami-inbox-check 420ms var(--ease) 120ms backwards; }
@keyframes ami-inbox-check { from { stroke-dashoffset: 10; } }
.ami-inbox__detail :is(time, p) { color: var(--muted); font-size: 12px; }
.ami-inbox__actions { display: flex; flex-wrap: wrap; gap: 7px; margin-top: 8px; }
.ami-inbox__actions:empty { display: none; }
@media (pointer: coarse) { .ami-inbox__row { padding-block: 13px; } }
`;
