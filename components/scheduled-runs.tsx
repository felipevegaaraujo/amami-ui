"use client";

import * as React from "react";

/*
 * Scheduled Runs: agent tasks fitted into a week of sessions that each have a usage limit. Small
 * tasks fill gaps, big ones are split. Sorts itself or by hand. Self-contained; MIT, amami-ui.
 */

export type SessionSlot = { day: number; session: number };
export type ScheduledTask = {
  id: string;
  title: string;
  /** Percent of one session's limit; more than the limit is split across sessions */
  usage: number;
  agent?: string;
  detail?: string;
  logo?: React.ReactNode;
  /** Booked into this session; tasks without it wait and are sorted in, in this order */
  at?: SessionSlot;
};
/** One piece of a task in one session. `task` is the task's id, `part` counts from 1. */
export type ScheduledPart = SessionSlot & { task: string; usage: number; part: number; parts: number };
export type ScheduleDay = string | { name: string; date?: string };
export type ScheduleAgent = { name: string; logo?: React.ReactNode };

export type ScheduledRunsProps = {
  tasks: ScheduledTask[];
  days?: ScheduleDay[];
  /** When each session of a day starts */
  sessions?: string[];
  /** The running session; earlier ones are over */
  now?: SessionSlot;
  /** What one session can take */
  limit?: number;
  /** A split never leaves a piece smaller than this */
  minPiece?: number;
  agents?: ScheduleAgent[];
  defaultMode?: "auto" | "manual";
  /** Sorts the waiting tasks in on its own, after 800 ms or the time given */
  autoRun?: boolean | number;
  /** Clears the week and sorts again, until someone clicks or drags */
  loop?: boolean;
  title?: string;
  note?: string;
  onScheduled?: (parts: ScheduledPart[]) => void;
  /** A waiting task was put into a session by hand */
  onPlace?: (task: ScheduledTask, parts: ScheduledPart[]) => void;
  onMove?: (part: ScheduledPart, to: SessionSlot) => void;
  className?: string;
};

/* amami:shared core motion flip panel face */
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
/* amami:end */

const PLACES = 2;
type Piece = { task: string; slot: number; usage: number; auto?: boolean };
type Week = { size: number; perDay: number; now: number; limit: number; min: number };

const isQuiet = () => !window.matchMedia || window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const usageOf = (t: ScheduledTask) => (Number.isFinite(t.usage) ? Math.max(1, t.usage) : NaN);
const usedIn = (pieces: Piece[], slot: number) => pieces.reduce((n, p) => (p.slot === slot ? n + p.usage : n), 0);

function weekOf(days: number, sessions: number, now: SessionSlot, limit: number, minPiece: number): Week {
  const most = Number.isFinite(limit) && limit > 0 ? limit : 100;
  return { size: days * sessions, perDay: sessions, now: now.day * sessions + now.session, limit: most, min: Math.max(1, Math.min(minPiece, most / 2)) };
}

/** Room a task finds in a session: 0 when both places are taken by others. */
function roomIn(pieces: Piece[], task: string, slot: number, week: Week) {
  if (slot < week.now || slot >= week.size) return 0;
  const here = pieces.filter((p) => p.slot === slot);
  return here.some((p) => p.task === task) || here.length < PLACES ? Math.max(0, week.limit - usedIn(pieces, slot)) : 0;
}

/** Fills the sessions in this order until all of `usage` has a place, or gives null. */
function spread(pieces: Piece[], task: string, usage: number, order: number[], week: Week): Piece[] | null {
  const out: Piece[] = [];
  let rest = usage;
  for (const slot of order) {
    const room = roomIn(pieces, task, slot, week);
    let take = Math.min(room, rest);
    if (rest - take > 0 && rest - take < week.min) take = rest - week.min;
    if (take <= 0 || (take < week.min && take < rest)) continue;
    out.push({ task, slot, usage: take });
    rest -= take;
    if (rest <= 1e-6) return out;
  }
  return null;
}
const slotsFrom = (slot: number, week: Week) => [...Array(week.size).keys()].map((i) => (slot + i) % week.size).filter((s) => s >= week.now);

/** Where a waiting task goes by itself: whole when it fits one session, else split from now on. */
function sortIn(pieces: Piece[], task: ScheduledTask, week: Week): Piece[] | null {
  const usage = usageOf(task);
  if (!Number.isFinite(usage) || !week.size) return null;
  const order = slotsFrom(Math.max(0, week.now), week);
  if (usage > week.limit) return spread(pieces, task.id, usage, order, week);
  const slot = order.find((s) => roomIn(pieces, task.id, s, week) >= usage);
  return slot === undefined ? null : [{ task: task.id, slot, usage }];
}

/** Booked tasks stand where they were put, also in the past; what is over the limit runs on. */
function booked(tasks: ScheduledTask[], week: Week): Piece[] {
  const out: Piece[] = [];
  for (const t of tasks) {
    if (!t.at || t.at.day < 0 || t.at.session < 0 || t.at.session >= week.perDay) continue;
    const slot = t.at.day * week.perDay + t.at.session;
    const usage = usageOf(t);
    if (slot >= week.size || !Number.isFinite(usage)) continue;
    const all = usage > week.limit ? spread(out, t.id, usage, [...Array(week.size - slot).keys()].map((i) => slot + i), { ...week, now: 0 }) : null;
    out.push(...(all ?? [{ task: t.id, slot, usage: Math.min(usage, week.limit) }]));
  }
  return out;
}

function number(pieces: Piece[], week: Week): ScheduledPart[] {
  const sorted = [...pieces].sort((a, b) => a.slot - b.slot);
  return sorted.map((p) => {
    const own = sorted.filter((x) => x.task === p.task);
    return { task: p.task, day: Math.floor(p.slot / week.perDay), session: p.slot % week.perDay, usage: p.usage, part: own.indexOf(p) + 1, parts: own.length };
  });
}

/** The plan the component arrives at, for booking the same week on a server. */
export function planWeek(tasks: ScheduledTask[], { days = 3, sessions = 3, now = { day: 0, session: 0 }, limit = 100, minPiece = 15 }: { days?: number; sessions?: number; now?: SessionSlot; limit?: number; minPiece?: number } = {}): ScheduledPart[] {
  const week = weekOf(days, sessions, now, limit, minPiece);
  const pieces = booked(tasks, week);
  for (const t of tasks) if (!t.at) pieces.push(...(sortIn(pieces, t, week) ?? []));
  return number(pieces, week);
}

/** A card on the move: a whole waiting task, or one piece from a session */
type Held = { task: ScheduledTask; from: number | null; usage: number; aim: number | null; byKey: boolean };

export function ScheduledRuns({
  tasks, days = ["Mon", "Tue", "Wed"], sessions = ["07:00", "12:00", "17:00"], now = { day: 0, session: 0 }, limit = 100, minPiece = 15, agents, defaultMode = "auto", autoRun = false, loop = false,
  title = "This week", note, onScheduled, onPlace, onMove, className,
}: ScheduledRunsProps) {
  const id = React.useId();
  const root = React.useRef<HTMLElement>(null);
  const ghost = React.useRef<HTMLDivElement>(null);
  const week = weekOf(days.length, sessions.length, now, limit, minPiece);
  const [pieces, setPieces] = React.useState(() => booked(tasks, week));
  const [mode, setMode] = React.useState(defaultMode);
  const [sorting, setSorting] = React.useState(defaultMode === "auto" && (loop || autoRun !== false));
  const [touched, setTouched] = React.useState(false);
  const [over, setOver] = React.useState(false);
  const [agent, setAgent] = React.useState<string | null>(null);
  const [open, setOpen] = React.useState<string | null>(null);
  const [held, setHeld] = React.useState<Held | null>(null);
  const [said, setSaid] = React.useState("");
  const wanted = React.useRef<string | null>(null);
  useFlip(root);

  const byId = new Map(tasks.map((t) => [t.id, t]));
  const shown = pieces.filter((p) => byId.has(p.task) && p.slot < week.size);
  const waiting = tasks.filter((t) => !shown.some((p) => p.task === t.id) && !(t.at && !Number.isFinite(usageOf(t))));
  const parts = number(shown, week);
  const next = waiting.find((t) => !t.at && sortIn(shown, t, week));
  const looping = loop && !touched;
  const people = agents ?? [...new Map(tasks.filter((t) => t.agent).map((t) => [t.agent!, { name: t.agent!, logo: t.logo }])).values()];
  const dayName = (d: number) => { const day = days[d]; return typeof day === "string" ? day : day?.name ?? ""; };
  const slotName = (slot: number) => `${dayName(Math.floor(slot / week.perDay))} ${sessions[slot % week.perDay]}`;
  const round = (n: number) => `${Math.round((n / week.limit) * 100)}%`;

  // Newly booked tasks join, ones that were taken off the list go
  const list = tasks.map((t) => `${t.id}@${t.at ? `${t.at.day}.${t.at.session}` : ""}`).join("\n");
  const before = React.useRef(list);
  React.useEffect(() => {
    if (before.current === list) return;
    before.current = list;
    setPieces((all) => { const keep = all.filter((p) => tasks.some((t) => t.id === p.task)); return [...keep, ...booked(tasks, week).filter((b) => !keep.some((p) => p.task === b.task))]; });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `list` stands for `tasks`
  }, [list]);

  const done = React.useRef(onScheduled);
  React.useEffect(() => { done.current = onScheduled; });
  const started = React.useRef(false);
  const step = React.useRef(() => {});
  React.useEffect(() => {
    step.current = () => {
      started.current = true;
      const all = [...shown];
      // One card at a time, so it can be followed; without motion all at once
      for (const t of waiting) {
        const found = t.at ? null : sortIn(all, t, week);
        if (!found) continue;
        all.push(...found.map((p) => ({ ...p, auto: true })));
        if (!isQuiet()) break;
      }
      setPieces(all);
      if (!waiting.some((t) => !t.at && !all.some((p) => p.task === t.id) && sortIn(all, t, week))) { setSorting(false); done.current?.(number(all, week)); }
    };
  });
  React.useEffect(() => {
    if (!sorting || held || (looping && over)) return;
    const first = typeof autoRun === "number" && Number.isFinite(autoRun) ? Math.max(0, autoRun) : 800;
    const timer = setTimeout(() => step.current(), started.current ? 620 : first);
    return () => clearTimeout(timer);
  }, [sorting, held, looping, over, pieces, autoRun]);
  React.useEffect(() => {
    if (sorting || !looping || over || !started.current || isQuiet()) return;
    const timer = setTimeout(() => { started.current = false; setPieces((all) => all.filter((p) => !p.auto)); setSorting(true); }, 6000);
    return () => clearTimeout(timer);
  }, [sorting, looping, over]);

  const choose = (to: "auto" | "manual") => {
    if (to === mode) return;
    setMode(to);
    setTouched(true);
    if (to === "auto") { started.current = true; if (next) setSorting(true); }
    else { setSorting(false); setPieces((all) => all.filter((p) => !p.auto)); }
  };

  const others = (h: Held) => shown.filter((p) => !(h.from !== null && p.task === h.task.id && p.slot === h.from));
  const plan = (h: Held, slot: number) => {
    const rest = others(h);
    return roomIn(rest, h.task.id, slot, week) >= Math.min(week.min, h.usage) ? spread(rest, h.task.id, h.usage, slotsFrom(slot, week), week) : null;
  };
  const whyNot = (h: Held, slot: number) => {
    if (slot < week.now) return "that session is over";
    const here = others(h).filter((p) => p.slot === slot);
    if (here.length >= PLACES && !here.some((p) => p.task === h.task.id)) return "both places are taken";
    return roomIn(others(h), h.task.id, slot, week) >= Math.min(week.min, h.usage) ? "the rest finds no room this week" : "it has no room left";
  };
  const pickUp = (task: ScheduledTask, from: number | null, byKey: boolean) => {
    const usage = from === null ? usageOf(task) : shown.find((p) => p.task === task.id && p.slot === from)?.usage ?? NaN;
    if (!Number.isFinite(usage)) return setSaid(`${task.title} has no usage, so it can't be scheduled`);
    if (from !== null && from < week.now) return setSaid(`${task.title} can't be moved, its session is over`);
    const h: Held = { task, from, usage, aim: null, byKey };
    if (byKey) h.aim = from ?? slotsFrom(Math.max(0, week.now), week).find((s) => plan(h, s)) ?? Math.min(week.size - 1, Math.max(0, week.now));
    setOpen(null);
    setTouched(true);
    setHeld(h);
    setSaid(`Picked up ${task.title}. Arrow keys choose a session, Space drops it, Escape puts it back.${h.aim !== null && byKey ? ` ${slotName(h.aim)}.` : ""}`);
  };
  const putBack = () => { if (held) setSaid(`${held.task.title} is back where it was`); setHeld(null); };
  const drop = (h: Held, slot: number | null) => {
    if (slot === null || slot === h.from) return putBack();
    const found = plan(h, slot);
    if (!found) { setSaid(`Can't go to ${slotName(slot)}, ${whyNot(h, slot)}`); if (!h.byKey) setHeld(null); return; }
    const all = others(h);
    const merged: Piece[] = all.map((p) => ({ ...p, ...(p.task === h.task.id && { auto: false }) }));
    for (const f of found) {
      const same = merged.find((p) => p.task === f.task && p.slot === f.slot);
      if (same) same.usage += f.usage; else merged.push(f);
    }
    const after = number(merged, week).filter((p) => p.task === h.task.id);
    if (h.from === null) onPlace?.(h.task, after);
    else onMove?.(parts.find((p) => p.task === h.task.id && p.day * week.perDay + p.session === h.from)!, { day: Math.floor(slot / week.perDay), session: slot % week.perDay });
    wanted.current = `${h.task.id}@${slot}`;
    setPieces(merged);
    setHeld(null);
    // From here on a person decides
    if (mode === "auto") { setMode("manual"); setSorting(false); setPieces(merged.map((p) => ({ ...p, auto: false }))); }
    setSaid(`${h.task.title} is in ${slotName(slot)}${found.length > 1 ? `, and runs on in ${found.length - 1} more` : ""}`);
  };
  React.useEffect(() => {
    if (!wanted.current) return;
    [...root.current!.querySelectorAll<HTMLElement>("[data-card]")].find((n) => n.dataset.card === wanted.current)?.focus();
    wanted.current = null;
  }, [pieces]);

  // A press that barely moves is a click, anything more lifts the card
  const press = React.useRef<{ x: number; y: number; id: number; task: ScheduledTask; from: number | null; dx: number; dy: number; width: number } | null>(null);
  const moved = React.useRef(false);
  const place = (x: number, y: number) => {
    const box = root.current?.getBoundingClientRect();
    if (box && press.current && ghost.current) ghost.current.style.transform = `translate(${x - box.left - press.current.dx}px, ${y - box.top - press.current.dy}px)`;
  };
  const drag = (task: ScheduledTask, from: number | null) => ({
    onPointerDown: (e: React.PointerEvent<HTMLElement>) => {
      moved.current = false;
      if (e.button !== 0 || held) return;
      const box = e.currentTarget.getBoundingClientRect();
      press.current = { x: e.clientX, y: e.clientY, id: e.pointerId, task, from, dx: e.clientX - box.left, dy: e.clientY - box.top, width: box.width };
      e.currentTarget.setPointerCapture?.(e.pointerId);
    },
    onPointerMove: (e: React.PointerEvent) => {
      const p = press.current;
      if (!p || p.id !== e.pointerId) return;
      if (!moved.current) {
        if (Math.hypot(e.clientX - p.x, e.clientY - p.y) < 4) return;
        moved.current = true;
        return pickUp(task, from, false);
      }
      place(e.clientX, e.clientY);
      const cell = document.elementsFromPoint?.(e.clientX, e.clientY).map((n) => n.closest<HTMLElement>("[data-slot]")).find((n) => n && root.current?.contains(n));
      const aim = cell ? Number(cell.dataset.slot) : null;
      setHeld((h) => (h && h.aim !== aim ? { ...h, aim } : h));
    },
    onPointerUp: () => { if (press.current && moved.current && held && !held.byKey) drop(held, held.aim); press.current = null; },
    onPointerCancel: () => { press.current = null; if (held && !held.byKey) putBack(); },
  });
  const last = React.useRef({ x: 0, y: 0 });
  React.useLayoutEffect(() => { if (held && !held.byKey) place(last.current.x, last.current.y); });
  React.useEffect(() => {
    if (!open && !held) return;
    const outside = (e: PointerEvent) => { if (!(e.target as Element).closest?.("[data-card], .ami-week__about")) setOpen(null); };
    const key = (e: KeyboardEvent) => { if (e.key === "Escape" && held && !held.byKey) { e.preventDefault(); press.current = null; putBack(); } };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", key);
    return () => { document.removeEventListener("pointerdown", outside); document.removeEventListener("keydown", key); };
  });

  const onKey = (e: React.KeyboardEvent, task: ScheduledTask, from: number | null, key: string) => {
    if (held?.byKey) {
      const aim = held.aim ?? 0;
      const to = ({ ArrowLeft: aim - week.perDay, ArrowRight: aim + week.perDay, ArrowUp: aim % week.perDay ? aim - 1 : -1, ArrowDown: (aim + 1) % week.perDay ? aim + 1 : -1 } as Record<string, number>)[e.key];
      if (to !== undefined) {
        e.preventDefault();
        if (to < 0 || to >= week.size) return;
        setHeld({ ...held, aim: to });
        const fits = to === held.from || plan(held, to);
        setSaid(`${slotName(to)}, ${fits ? (to === held.from ? "where it was" : "has room") : whyNot(held, to)}`);
      } else if (e.key === " " || e.key === "Enter") { e.preventDefault(); if (!e.repeat) drop(held, held.aim); }
      else if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); putBack(); }
      return;
    }
    if (e.key === " ") { e.preventDefault(); if (!e.repeat) pickUp(task, from, true); }
    else if (e.key === "Enter") { e.preventDefault(); if (!e.repeat) { setTouched(true); setOpen(open === key ? null : key); } }
    else if (e.key === "Escape" && open) { e.preventDefault(); e.stopPropagation(); setOpen(null); }
  };

  const card = (task: ScheduledTask, slot: number | null, piece?: ScheduledPart) => {
    const key = `${task.id}@${slot ?? "stack"}`;
    const past = slot !== null && slot < week.now;
    const none = slot === null && !next && !sorting ? !sortIn(shown, task, week) : false;
    const size = piece?.usage ?? usageOf(task);
    const lifted = held?.task.id === task.id && held.from === slot;
    return (
      <button
        key={key} type="button" className="ami-week__card" data-card={key} data-flip={!piece || piece.part === 1 ? `task ${task.id}` : undefined} data-drop={(piece && piece.part > 1) || undefined}
        data-past={past || undefined} data-dim={(agent !== null && task.agent !== agent) || undefined} data-lifted={lifted || undefined} aria-expanded={open === key} aria-describedby={`${id}-${past ? "past" : "how"}`}
        style={{ "--i": piece ? piece.part - 1 : 0 } as React.CSSProperties} title={task.title}
        {...drag(task, slot)} onPointerMoveCapture={(e) => { last.current = { x: e.clientX, y: e.clientY }; }} onKeyDown={(e) => onKey(e, task, slot, key)} onKeyUp={(e) => { if (e.key === " ") e.preventDefault(); }}
        onClick={(e) => { if (moved.current || held) { moved.current = false; return; } setTouched(true); setOpen(open === key ? null : key); }} onBlur={() => { if (held?.byKey && lifted) putBack(); }}
      >
        <span className="ami-week__title">{task.title}</span>{" "}
        <span className="ami-week__use">{piece && piece.parts > 1 && <><i><span className="ami-sr">part </span>{piece.part}/{piece.parts}</i>{" "}</>}{Number.isFinite(size) ? <b>{round(size)}</b> : <b>No usage</b>}</span>
        {none && <small>{Number.isFinite(size) ? "No room this week" : "Can't be scheduled"}</small>}
      </button>
    );
  };

  // Details hang under their card, inside the component's edges
  const about = React.useRef<HTMLDivElement>(null);
  const [opened, openSlot] = open ? [byId.get(open.slice(0, open.lastIndexOf("@"))), open.slice(open.lastIndexOf("@") + 1)] : [undefined, ""];
  const openPiece = parts.find((p) => p.task === opened?.id && String(p.day * week.perDay + p.session) === openSlot);
  const showAbout = !!opened && (openPiece ? true : openSlot === "stack" && waiting.includes(opened));
  React.useLayoutEffect(() => {
    const [el, box] = [about.current, root.current?.getBoundingClientRect()];
    const target = [...(root.current?.querySelectorAll<HTMLElement>("[data-card]") ?? [])].find((n) => n.dataset.card === open)?.getBoundingClientRect();
    if (!el || !box || !target) return;
    el.style.left = `${Math.max(8, Math.min(target.left - box.left, box.width - el.offsetWidth - 10))}px`;
    el.style.top = `${target.bottom - box.top + 4}px`;
  }, [open]);

  return (
    <section
      ref={root} className={cx("ami ami-panel ami-week", className)} aria-labelledby={`${id}-title`} data-moving={held ? "" : undefined}
      onPointerEnter={() => setOver(true)} onPointerLeave={() => setOver(false)}
    >
      <Base />
      <PanelStyle />
      <MotionStyle />
      <style href="ami-week-1" precedence="ami">{css}</style>
      <header className="ami-head">
        <h3 id={`${id}-title`}>{title}</h3>
        {note && <span>{note}</span>}
        <div className="ami-head__end">
          {people.length > 0 && (
            <div className="ami-week__agents" role="group" aria-label="Agents" data-fan={agent !== null || undefined}>
              {people.map((a) => <button key={a.name} type="button" aria-pressed={agent === a.name} aria-label={a.name} title={a.name} onClick={() => setAgent(agent === a.name ? null : a.name)}><Face name={a.name} logo={a.logo} /><span aria-hidden="true"><span>{a.name}</span></span></button>)}
            </div>
          )}
          <div className="ami-seg ami-week__mode" role="radiogroup" aria-label="Scheduling" onKeyDown={(e) => { if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return; e.preventDefault(); const to = mode === "auto" ? "manual" : "auto"; choose(to); e.currentTarget.querySelector<HTMLElement>(`[data-mode="${to}"]`)?.focus(); }}>
            <i aria-hidden="true" data-at={mode} />
            {(["auto", "manual"] as const).map((m) => <button key={m} type="button" role="radio" data-mode={m} aria-checked={mode === m} tabIndex={mode === m ? 0 : -1} onClick={() => choose(m)}>{m === "auto" ? "Auto" : "Manual"}</button>)}
          </div>
        </div>
      </header>
      <div className="ami-week__in">
        <div className="ami-week__stack" role="group" aria-label={`Waiting, ${waiting.length}`}>
          <p>Waiting<span>{waiting.length}</span></p>
          <div>{waiting.length ? waiting.map((t) => card(t, null)) : <p key="none" className="ami-swap">{tasks.length ? "Everything has a session" : "Tasks will wait here for a session."}</p>}</div>
        </div>
        <div className="ami-week__scroll" data-many={days.length > 3 || undefined} role="region" aria-label={`${title}, sessions`} tabIndex={0}>
          <div className="ami-week__grid" role="grid" aria-label="Sessions" style={{ gridTemplateColumns: `52px repeat(${days.length || 1}, minmax(var(--col), 1fr))` }}>
            <div role="row"><span role="columnheader"><span className="ami-sr">Starts</span></span>{days.map((d, i) => <span key={i} role="columnheader" className="ami-week__day" data-now={i === now.day || undefined}>{typeof d === "string" ? d : <>{d.name}{d.date && <small> {d.date}</small>}</>}</span>)}</div>
            {sessions.map((s, r) => (
              <div key={r} role="row">
                <span role="rowheader">{s}</span>
                {days.map((_, d) => {
                  const slot = d * week.perDay + r;
                  const used = usedIn(shown, slot);
                  const inside = parts.filter((p) => p.day === d && p.session === r);
                  const can = held && (slot === held.from || !!plan(held, slot));
                  return (
                    <div key={d} role="gridcell" data-slot={slot} data-past={slot < week.now || undefined} data-now={slot === week.now || undefined} data-can={held ? (can ? "yes" : "no") : undefined} data-aim={(held && held.aim === slot) || undefined} className="ami-week__cell">
                      {inside.map((p) => card(byId.get(p.task)!, slot, p))}
                      <span className="ami-week__load" title={`${round(used)} used`}><i style={{ transform: `scaleX(${Math.min(1, used / week.limit)})` }} /><span className="ami-sr">{slotName(slot)}{slot === week.now ? ", running now" : ""}, {round(used)} used</span></span>
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      </div>
      {showAbout && opened && (
        <div key={open} ref={about} className="ami-pop ami-pop-in ami-week__about" role="group" aria-label={`About ${opened.title}`}>
          <strong>{opened.title}</strong>
          {opened.detail && <p>{opened.detail}</p>}
          <dl>
            {opened.agent && <div><dt>Agent</dt><dd>{opened.agent}</dd></div>}
            <div><dt>Session</dt><dd>{openPiece ? slotName(openPiece.day * week.perDay + openPiece.session) : "Waiting"}</dd></div>
            <div><dt>Share</dt><dd>{!Number.isFinite(usageOf(opened)) ? "Not given" : openPiece && openPiece.parts > 1 ? `${round(openPiece.usage)} of ${round(usageOf(opened))} in all` : round(usageOf(opened))}</dd></div>
          </dl>
        </div>
      )}
      {held && !held.byKey && <div ref={ghost} className="ami-week__ghost" style={{ width: press.current?.width }} aria-hidden="true"><div className="ami-week__card"><span className="ami-week__title">{held.task.title}</span><span className="ami-week__use"><b>{round(held.usage)}</b></span></div></div>}
      <span id={`${id}-how`} hidden>Enter shows details, Space picks it up to move it</span>
      <span id={`${id}-past`} hidden>Enter shows details. Its session is over, so it can't move.</span>
      <span className="ami-sr" aria-live="polite">{said}</span>
    </section>
  );
}

const css = `
.ami-week { position: relative; container-type: inline-size; overflow: visible; }
.ami-week__in { display: grid; grid-template-columns: 200px minmax(0, 1fr); }
.ami-week__agents { display: flex; }
.ami-week__agents button { display: flex; align-items: center; padding: 1px; border: 1px solid transparent; border-radius: 16px; background: none; cursor: pointer; transition: margin 260ms var(--ease), border-color 200ms; }
.ami-week__agents button + button { margin-left: -9px; }
.ami-week__agents[data-fan] button + button, .ami-week__agents:hover button + button { margin-left: 1px; }
.ami-week__agents .ami-face { box-shadow: 0 0 0 2px var(--surface); }
.ami-week__agents button > span:last-child { display: grid; grid-template-columns: 0fr; font-size: 12px; font-weight: 500; transition: grid-template-columns 260ms var(--ease); }
.ami-week__agents button > span:last-child > span { overflow: hidden; white-space: nowrap; }
.ami-week__agents [aria-pressed="true"] { border-color: var(--strong); }
.ami-week__agents [aria-pressed="true"] > span:last-child { grid-template-columns: 1fr; padding: 0 9px 0 6px; }
.ami-week__mode { position: relative; display: grid; grid-template-columns: 1fr 1fr; gap: 0; }
.ami-week__mode > i { position: absolute; top: 2px; bottom: 2px; left: 2px; width: calc(50% - 2px); border: 1px solid var(--line); border-radius: 6px; background: var(--surface); transition: transform 240ms var(--ease); }
.ami-week__mode > i[data-at="manual"] { transform: translateX(100%); }
.ami-week__mode button { position: relative; border-color: transparent !important; background: none !important; }
.ami-week__stack { min-width: 0; padding: 0 12px 12px; border-right: 1px solid var(--line); background: var(--bg); border-radius: 0 0 0 11px; }
.ami-week__stack > p { display: flex; justify-content: space-between; height: 34px; color: var(--muted); font-size: 12px; line-height: 34px; }
.ami-week__stack > div { display: grid; align-content: start; gap: 6px; max-height: 310px; margin: 0 -6px -6px; padding: 2px 6px 6px; }
.ami-week__stack:not(:has([data-lifted])) > div { overflow-y: auto; }
.ami-week__stack > div:not(:has(> :nth-child(7))) { overflow: visible !important; }
.ami-week__stack > div > p { color: var(--muted); }
.ami-week__scroll { --col: 132px; min-width: 0; }
.ami-week__scroll[data-many] { overflow-x: auto; border-radius: 0 0 11px 0; }
.ami-week__scroll:focus-visible { outline-offset: -3px; }
.ami-week__grid { display: grid; }
.ami-week__grid > [role="row"] { display: grid; grid-template-columns: subgrid; grid-column: 1 / -1; }
.ami-week [role="columnheader"] { height: 34px; padding: 0 9px; color: var(--muted); font-size: 12px; line-height: 34px; white-space: nowrap; }
.ami-week__day { border-left: 1px solid var(--line); }
.ami-week__day[data-now] { color: var(--ink); font-weight: 500; }
.ami-week__day small { font-size: inherit; font-weight: 400; }
.ami-week [role="rowheader"] { padding: 8px 0 0 10px; border-top: 1px solid var(--line); color: var(--muted); font-size: 12px; }
.ami-week__cell { position: relative; display: flex; flex-direction: column; gap: 4px; min-width: 0; height: 106px; padding: 7px 7px 16px; border-top: 1px solid var(--line); border-left: 1px solid var(--line); transition: background-color 200ms; }
.ami-week__cell[data-past] { background: var(--bg); }
.ami-week__cell[data-now]::before { content: ""; position: absolute; z-index: 1; top: -1.5px; left: 0; right: 0; height: 2px; background: var(--accent); }
.ami-week__cell[data-now]::after { content: ""; position: absolute; z-index: 1; top: -4.5px; left: -4px; width: 8px; height: 8px; border-radius: 50%; background: var(--accent); }
.ami-week__cell[data-can="no"] { background: repeating-linear-gradient(135deg, var(--fill) 0 4px, transparent 4px 8px); }
.ami-week__cell[data-can="yes"][data-aim] { box-shadow: inset 0 0 0 2px var(--accent); }
.ami-week__cell[data-can="no"][data-aim] { box-shadow: inset 0 0 0 2px var(--strong); }
.ami-week__load { position: absolute; left: 8px; right: 8px; bottom: 7px; height: 3px; border-radius: 2px; background: var(--fill); overflow: hidden; }
.ami-week__load i { display: block; height: 100%; background: var(--ink); transform-origin: left; transition: transform 500ms var(--ease); }
[data-past] > .ami-week__load i { background: var(--strong); }
.ami-week__card { display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: center; gap: 0 6px; width: 100%; min-height: 38px; padding: 0 9px; border: 1px solid var(--line); border-radius: 6px; background: var(--surface); font-size: 13px; text-align: left; cursor: grab; touch-action: none; user-select: none; transition: border-color 160ms, color 200ms; }
.ami-week__card:hover, .ami-week__card[aria-expanded="true"] { border-color: var(--strong); }
.ami-week__card:focus-visible { outline-offset: 1px; }
.ami-week__title { overflow: hidden; font-weight: 500; text-overflow: ellipsis; white-space: nowrap; }
.ami-week__use { color: var(--muted); font-size: 12px; }
.ami-week__use b { font-weight: 400; }
.ami-week__use i { margin-right: 5px; font-style: normal; }
.ami-week__card small { grid-column: 1 / -1; margin-top: -4px; padding-bottom: 5px; color: var(--warn); font-size: 12px; }
.ami-week__cell > .ami-week__card { flex: 1 1 0; min-height: 0; max-height: 38px; }
.ami-week__card[data-past] { background: transparent; color: var(--muted); cursor: default; }
.ami-week__card[data-dim] { border-style: dashed; color: var(--muted); }
.ami-week__card[data-dim] .ami-week__title { font-weight: 400; }
.ami-week__card[data-lifted] { border-style: dashed; border-color: var(--strong); background: var(--fill); }
.ami-week__card[data-drop] { animation: ami-week-drop 420ms var(--ease) calc(var(--i) * 110ms) backwards; }
@keyframes ami-week-drop { from { opacity: 0; transform: translateY(-22px); } }
.ami-week__ghost { position: absolute; z-index: 30; top: 0; left: 0; pointer-events: none; }
.ami-week__ghost > .ami-week__card { border-color: var(--strong); box-shadow: var(--float); animation: ami-week-lift 200ms var(--ease) backwards; }
@keyframes ami-week-lift { from { scale: 0.96; box-shadow: none; } }
.ami-week[data-moving], .ami-week[data-moving] * { cursor: grabbing; }
.ami-week__about { position: absolute; z-index: 20; width: 260px; max-width: calc(100% - 16px); padding: 12px 14px; font-size: 13px; }
.ami-week__about strong { display: block; font-weight: 600; }
.ami-week__about p { color: var(--body); }
.ami-week__about dl { display: grid; gap: 3px; margin-top: 8px; }
.ami-week__about dl div { display: grid; grid-template-columns: 64px minmax(0, 1fr); }
.ami-week__about dt { color: var(--muted); }
@container (max-width: 760px) {
  .ami-week__in { grid-template-columns: minmax(0, 1fr); }
  .ami-week__stack { border-right: 0; border-bottom: 1px solid var(--line); border-radius: 0; }
  .ami-week__stack > div { height: 134px; overflow-y: auto; }
  .ami-week__stack > div:not(:has(> :nth-child(4))) { overflow: visible !important; }
  .ami-week__scroll { --col: 164px; overflow-x: auto; border-radius: 0 0 11px 11px; }
}
`;
