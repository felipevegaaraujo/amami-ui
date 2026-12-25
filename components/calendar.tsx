"use client";

import * as React from "react";

/*
 * Calendar: meetings by day, week, month or year, with who is in them and a link to join.
 * Days are plain dates and times are wall-clock times, so clock changes never shift a meeting.
 * Self-contained; MIT, amami-ui.
 */

export type CalendarView = "day" | "week" | "month" | "year";
export type CalendarTone = "blue" | "orange" | "teal" | "red" | "violet" | "gray";
export type CalendarEvent = {
  id: string;
  title: string;
  /** YYYY-MM-DDTHH:mm */
  start: string;
  /** YYYY-MM-DDTHH:mm; may be on a later day */
  end: string;
  tone?: CalendarTone;
  people?: { name: string; avatar?: string }[];
  link?: { label?: string; href: string; icon?: React.ReactNode };
};

export type CalendarProps = {
  events: CalendarEvent[];
  /** YYYY-MM-DD; today when left out */
  date?: string;
  onDateChange?: (date: string) => void;
  view?: CalendarView;
  onViewChange?: (view: CalendarView) => void;
  /** The whole week, or Monday to Friday */
  days?: 5 | 7;
  /** 0 is Sunday; Monday when left out */
  weekStartsOn?: 0 | 1 | 2 | 3 | 4 | 5 | 6;
  /** Hours on the grid; meetings outside them are listed above it */
  startHour?: number;
  endHour?: number;
  /** YYYY-MM-DD or YYYY-MM-DDTHH:mm; the real time when left out. Pass it when rendering on a server */
  today?: string;
  /** Without it, a click opens the meeting's day */
  onEventClick?: (event: CalendarEvent) => void;
  /** The bar with the range, views and buttons; turn it off when your page has its own */
  bar?: boolean;
  className?: string;
};

/* amami:shared core clock controlled pick series panel icon motion seen */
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

function useControlled<T>(value: T | undefined, initial: T, onChange?: (next: T) => void) {
  const [inner, setInner] = React.useState(initial);
  const set = (next: T) => {
    if (value === undefined) setInner(next);
    onChange?.(next);
  };
  return [value === undefined ? inner : value, set] as const;
}

/** Colour for the i-th thing; a seventh and later share the neutral "other". */
const series = (i: number) => `var(--c${i >= 0 && i < 6 ? i + 1 : 0})`;

// Six colours for telling things apart (agents, models, series). Fixed order, checked for
// colour-blind separation in both themes. Fills and lines only: text stays in --ink or --muted.
const seriesCss = `
.ami { --c1: #0070f3; --c2: #008573; --c3: #d98200; --c4: #eb367f; --c5: #7928ca; --c6: #5f8f00; --c0: #8f8f8f; }
:is(.dark, [data-theme="dark"]) .ami { --c1: #3291ff; --c2: #0f9482; --c3: #d98a1a; --c4: #eb367f; --c5: #9d5bd2; --c6: #7da32b; --c0: #7d7d7d; }
`;

function SeriesStyle() {
  return <style href="ami-series-2" precedence="ami-base">{seriesCss}</style>;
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

/* Days are "YYYY-MM-DD" and all maths is in UTC, where every day has 24 hours */
const DAY = 86_400_000;
const two = (n: number) => String(n).padStart(2, "0");
const stamp = (day: string) => Date.parse(`${day}T00:00:00Z`);
const iso = (ms: number) => new Date(ms).toISOString().slice(0, 10);
const isDay = (s: string | undefined): s is string => !!s && /^\d{4}-\d\d-\d\d$/.test(s) && !Number.isNaN(stamp(s)) && iso(stamp(s)) === s;
const weekday = (day: string) => new Date(stamp(day)).getUTCDay();

export const addDays = (day: string, n: number) => iso(stamp(day) + n * DAY);
/** Lands on `want` (the day's own date by default), or on the month's last day if it is shorter. */
export function addMonths(day: string, n: number, want = +day.slice(8)) {
  const [y, m] = [+day.slice(0, 4), +day.slice(5, 7) - 1 + n];
  const last = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
  return iso(Date.UTC(y, m, Math.min(want, last)));
}
export const startOfWeek = (day: string, first = 1) => addDays(day, -((weekday(day) - first + 7) % 7));

const words = (day: string, options: Intl.DateTimeFormatOptions) => new Date(stamp(day)).toLocaleDateString("en-US", { ...options, timeZone: "UTC" });
const fullDate = (day: string) => words(day, { weekday: "long", month: "long", day: "numeric", year: "numeric" });

/** Minutes since 1970 on the wall clock, or null. */
function minutesOf(text: string) {
  const m = /^(\d{4}-\d\d-\d\d)T(\d\d):(\d\d)/.exec(text ?? "");
  return m && isDay(m[1]) && +m[2] <= 24 && +m[3] < 60 ? stamp(m[1]) / 60_000 + +m[2] * 60 + +m[3] : null;
}
const clockText = (min: number) => `${Math.floor((min % 1440) / 60)}:${two(min % 60)}`;

type Meeting = { event: CalendarEvent; start: number; end: number };
/** The part of a meeting that falls on one day, in minutes from midnight */
type Part = Meeting & { from: number; to: number };
type Placed = Part & { lane: number; lanes: number };

/** Side by side where they overlap; each run of overlapping meetings shares its width equally. */
export function placeParts(parts: Part[], shortest = 25): Placed[] {
  const out: Placed[] = [];
  let run: Placed[] = [];
  let ends: number[] = [];
  const close = () => { run.forEach((p) => { p.lanes = ends.length; }); out.push(...run); run = []; ends = []; };
  for (const p of [...parts].sort((a, b) => a.from - b.from || b.to - a.to)) {
    if (run.length && p.from >= Math.max(...ends)) close();
    let lane = ends.findIndex((end) => end <= p.from);
    if (lane < 0) lane = ends.length;
    // A very short meeting is drawn taller than it is, so it takes up that room here too
    ends[lane] = Math.max(p.to, p.from + shortest);
    run.push({ ...p, lane, lanes: 1 });
  }
  close();
  return out;
}

const VIEWS = ["day", "week", "month", "year"] as const;
const TONES: Record<CalendarTone, number> = { blue: 0, teal: 1, orange: 2, red: 3, violet: 4, gray: -1 };
const HOUR = 48;
const initials = (name: string) => name.trim().split(/\s+/).map((w) => [...w][0] ?? "").filter((_, i, all) => i === 0 || i === all.length - 1).join("").toUpperCase() || "?";
const color = (e: CalendarEvent) => ({ "--tone": series(TONES[e.tone ?? "blue"] ?? 0) }) as React.CSSProperties;

export function Calendar({
  events, date: given, onDateChange, view: givenView, onViewChange, days = 7, weekStartsOn = 1, startHour = 8, endHour = 18, today, onEventClick, bar = true, className,
}: CalendarProps) {
  const id = React.useId();
  const root = React.useRef<HTMLElement>(null);
  useSeen(root);
  const scroller = React.useRef<HTMLDivElement>(null);
  const clock = new Date(useClock(today === undefined, 30_000));
  const nowText = today ?? `${clock.getFullYear()}-${two(clock.getMonth() + 1)}-${two(clock.getDate())}T${two(clock.getHours())}:${two(clock.getMinutes())}`;
  const nowDay = isDay(nowText.slice(0, 10)) ? nowText.slice(0, 10) : "1970-01-01";
  const nowMinute = minutesOf(nowText);

  const [inner, setDate] = useControlled(given, nowDay, onDateChange);
  const [view, setView] = useControlled<CalendarView>(givenView, "week", onViewChange);
  const [picked, setPicked] = React.useState<string | null>(null);
  const date = isDay(inner) ? inner : nowDay;
  // Going on from January 31 gives February 28, then March 31 again
  const wanted = React.useRef({ date, day: +date.slice(8) });
  const focusNext = React.useRef<string | null>(null);

  const first = days === 5 ? 1 : weekStartsOn;
  const month = date.slice(0, 7);
  const from = view === "day" ? date : view === "week" ? startOfWeek(date, first) : view === "month" ? startOfWeek(`${month}-01`, weekStartsOn) : `${date.slice(0, 4)}-01-01`;
  const count = view === "day" ? 1 : view === "week" ? days : view === "month" ? 42 : 366;
  const shown = Array.from({ length: count }, (_, i) => addDays(from, i));

  // Stepping slides the next stretch in from the side it lies on; a new view fades in
  const turn = React.useRef({ view, from, move: "" });
  if (turn.current.view !== view || turn.current.from !== from) turn.current = { view, from, move: turn.current.view !== view ? "view" : from > turn.current.from ? "next" : "back" };

  const byDay = new Map<string, Part[]>();
  for (const event of events) {
    const start = minutesOf(event.start);
    if (start === null) continue;
    const end = Math.max(start, minutesOf(event.end) ?? start);
    const base = stamp(from) / 60_000;
    for (let i = Math.max(0, Math.floor((start - base) / 1440)); i < count; i++) {
      const midnight = base + i * 1440;
      if (midnight > start && midnight >= end) break;
      const part = { event, start, end, from: Math.max(0, start - midnight), to: Math.min(1440, end - midnight) };
      byDay.set(shown[i], [...(byDay.get(shown[i]) ?? []), part]);
    }
  }
  byDay.forEach((list) => list.sort((a, b) => a.from - b.from));
  const on = (day: string) => byDay.get(day) ?? [];

  React.useLayoutEffect(() => {
    if (!focusNext.current) return;
    [...(root.current?.querySelectorAll<HTMLElement>("[data-focus]") ?? [])].find((n) => n.dataset.focus === focusNext.current)?.focus();
    focusNext.current = null;
  });
  // In a narrow week, bring the chosen day into view
  React.useLayoutEffect(() => {
    const el = scroller.current;
    const column = el?.querySelector<HTMLElement>("[data-chosen]");
    if (el && column && view === "week") el.scrollLeft = column.offsetLeft - 48;
  }, [date, view]);

  const go = (next: string, focus?: string) => { focusNext.current = focus ?? null; if (next !== date) setDate(next); };
  const open = (next: CalendarView, day: string, focus: string) => { focusNext.current = focus; if (day !== date) setDate(day); setView(next); };
  const byMonths = (n: number) => {
    const day = wanted.current.date === date ? wanted.current.day : +date.slice(8);
    const next = addMonths(date, n, day);
    wanted.current = { date: next, day };
    return next;
  };
  const step = (n: 1 | -1) => go(view === "day" ? addDays(date, n) : view === "week" ? addDays(date, 7 * n) : byMonths(view === "month" ? n : 12 * n));
  const onDayKey = (e: React.KeyboardEvent) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const week = startOfWeek(date, weekStartsOn);
    const to: Record<string, () => string> = {
      ArrowLeft: () => addDays(date, -1), ArrowRight: () => addDays(date, 1), ArrowUp: () => addDays(date, -7), ArrowDown: () => addDays(date, 7),
      Home: () => week, End: () => addDays(week, 6), PageUp: () => byMonths(e.shiftKey ? -12 : -1), PageDown: () => byMonths(e.shiftKey ? 12 : 1),
    };
    if (!to[e.key]) return;
    e.preventDefault();
    const next = to[e.key]();
    go(next, `day-${next}`);
  };
  const onViewKey = (e: React.KeyboardEvent) => {
    const at = VIEWS.indexOf(view);
    const to = { ArrowRight: (at + 1) % 4, ArrowDown: (at + 1) % 4, ArrowLeft: (at + 3) % 4, ArrowUp: (at + 3) % 4, Home: 0, End: 3 }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    focusNext.current = `view-${VIEWS[to]}`;
    setView(VIEWS[to]);
  };
  const clickEvent = (event: CalendarEvent, day: string) => {
    onEventClick?.(event);
    setPicked(event.id);
    if (view !== "day" && !onEventClick) open("day", day, `event-${event.id}`);
  };

  const last = shown[shown.length - 1];
  const heading = view === "day" ? fullDate(date) : view === "month" ? words(date, { month: "long", year: "numeric" }) : view === "year" ? date.slice(0, 4)
    : `${words(from, { month: "long", day: "numeric", ...(from.slice(0, 4) !== last.slice(0, 4) && { year: "numeric" }) })} to ${words(last, from.slice(0, 7) === last.slice(0, 7) ? { day: "numeric" } : { month: "long", day: "numeric" })}, ${last.slice(0, 4)}`;
  const meetings = (n: number) => (n === 0 ? "no meetings" : n === 1 ? "1 meeting" : `${n} meetings`);
  const time = (p: Meeting) => `${clockText(p.start)} to ${clockText(p.end)}`;

  /* ---- Day and week ---- */
  const opens = Math.max(0, Math.min(23, Math.floor(startHour)));
  const closes = Math.max(opens + 1, Math.min(24, Math.ceil(endHour)));
  const inside = (p: Part) => p.from < closes * 60 && (p.to > opens * 60 || (p.from === p.to && p.from >= opens * 60));

  const card = (p: Placed, day: string, order: number) => {
    const top = Math.max(p.from, opens * 60) - opens * 60;
    const height = Math.max(20, ((Math.min(p.to, closes * 60) - opens * 60 - top) / 60) * HOUR - 2);
    const { event } = p;
    return (
      <div key={event.id} className="ami-cal__event ami-in" data-line={height < 36 || undefined} data-picked={(view === "day" && chosen?.event.id === event.id) || undefined}
        style={{ ...color(event), "--i": Math.min(14, order), top: (top / 60) * HOUR + 1, height, left: `${(p.lane / p.lanes) * 100}%`, width: `calc(${100 / p.lanes}% - 3px)` } as React.CSSProperties}>
        <button type="button" data-focus={`event-${event.id}`} title={`${event.title}, ${time(p)}`} onClick={() => clickEvent(event, day)}>
          <b>{event.title}</b> <span>{p.lanes > 1 && view === "week" ? clockText(p.start) : time(p)}</span>
        </button>
        {height >= 84 && (view === "day" || p.lanes === 1) && !!event.people?.length && faces(event.people)}
        {height >= 60 && event.link && view === "week" && <a href={event.link.href} target="_blank" rel="noreferrer" aria-label={`Join ${event.title}`}>Join</a>}
      </div>
    );
  };
  const faces = (people: NonNullable<CalendarEvent["people"]>) => (
    <span className="ami-cal__faces">
      <span className="ami-sr">With {people.map((p) => p.name).join(", ")}</span>
      {people.slice(0, 4).map((p, i) => <span key={i} aria-hidden="true" title={p.name}>{p.avatar ? <img src={p.avatar} alt="" /> : initials(p.name)}</span>)}
      {people.length > 4 && <span aria-hidden="true">+{people.length - 4}</span>}
    </span>
  );
  const dayParts = on(date);
  const chosen = view !== "day" ? undefined : dayParts.find((p) => p.event.id === picked) ?? (date === nowDay && nowMinute !== null ? dayParts.find((p) => p.end > nowMinute) : undefined) ?? dayParts[0];

  const hours = () => {
    const outside = shown.map((d) => on(d).filter((p) => !inside(p)));
    const template = { gridTemplateColumns: `48px repeat(${count}, minmax(${count > 1 ? 116 : 0}px, 1fr))` };
    const line = nowMinute === null ? -1 : ((nowMinute - stamp(nowDay) / 60_000) / 60 - opens) * HOUR;
    return (
      <div ref={scroller} className="ami-cal__scroll" role="region" aria-label={`Meetings, ${heading}`} tabIndex={0}>
        <div className="ami-cal__top" style={template}>
          <span />
          {shown.map((d) => (
            <div key={d} data-today={d === nowDay || undefined}>
              {view === "week"
                ? <button type="button" aria-label={`${words(d, { weekday: "short" })} ${+d.slice(8)}, ${fullDate(d)}, ${meetings(on(d).length)}`} onClick={() => open("day", d, "title")}>{words(d, { weekday: "short" })} <b>{+d.slice(8)}</b></button>
                : <p>{meetings(on(d).length).replace(/^n/, "N")}</p>}
            </div>
          ))}
          {outside.some((l) => l.length) && (
            <>
              <span className="ami-cal__other">Other hours</span>
              {outside.map((list, i) => (
                <div key={shown[i]} className="ami-cal__outside">
                  {list.map((p) => <button key={p.event.id} type="button" data-focus={`event-${p.event.id}`} style={color(p.event)} title={`${p.event.title}, ${time(p)}`} onClick={() => clickEvent(p.event, shown[i])}>{clockText(p.start)} <b>{p.event.title}</b></button>)}
                </div>
              ))}
            </>
          )}
        </div>
        <div className="ami-cal__hours" style={{ ...template, height: (closes - opens) * HOUR + 10 }}>
          <div className="ami-cal__clock" aria-hidden="true">{Array.from({ length: closes - opens }, (_, i) => <span key={i} style={{ top: i * HOUR }}>{opens + i}:00</span>)}</div>
          {shown.map((d, column) => (
            <div key={d} className="ami-cal__column" data-chosen={d === date || undefined} style={{ backgroundSize: `100% ${HOUR}px` }}>
              {d === nowDay && line >= 0 && line <= (closes - opens) * HOUR && <span className="ami-cal__now" style={{ top: line }} aria-hidden="true" />}
              {placeParts(on(d).filter(inside).map((p) => ({ ...p, from: Math.max(p.from, opens * 60) }))).map((p, i) => card(p, d, column * 2 + i))}
            </div>
          ))}
        </div>
      </div>
    );
  };

  /* ---- Month and year ---- */
  const dayButton = (d: string) => (
    <button
      type="button" className="ami-cal__day" data-focus={`day-${d}`} tabIndex={d === date ? 0 : -1} data-today={d === nowDay || undefined} data-chosen={d === date || undefined}
      aria-current={d === nowDay ? "date" : undefined} aria-label={`${fullDate(d)}, ${meetings(on(d).length)}`} onKeyDown={onDayKey} onClick={() => open("day", d, "title")}
    >{+d.slice(8)}</button>
  );
  const weekdays = Array.from({ length: 7 }, (_, i) => addDays(startOfWeek("2026-01-05", weekStartsOn), i));

  const monthGrid = () => (
    <div className="ami-cal__month" role="grid" aria-label={heading}>
      <div role="row">{weekdays.map((d) => <span key={d} role="columnheader" aria-label={words(d, { weekday: "long" })}>{words(d, { weekday: "short" })}</span>)}</div>
      {Array.from({ length: 6 }, (_, w) => (
        <div key={w} role="row">
          {shown.slice(w * 7, w * 7 + 7).map((d) => {
            const list = on(d);
            const room = list.length > 3 ? 2 : 3;
            return (
              <div key={d} role="gridcell" data-out={!d.startsWith(month) || undefined}>
                {dayButton(d)}
                <div className="ami-cal__items">
                  {list.slice(0, room).map((p, i) => <button key={p.event.id} type="button" className="ami-in" style={{ ...color(p.event), "--i": Math.min(14, shown.indexOf(d) / 3 + i) } as React.CSSProperties} title={`${p.event.title}, ${time(p)}`} onClick={() => clickEvent(p.event, d)}><i /><b>{p.event.title}</b><span>{clockText(p.start)}</span></button>)}
                  {list.length > room && <span>{list.length - room} more</span>}
                </div>
                <div className="ami-cal__dots" aria-hidden="true">{list.slice(0, 4).map((p, i) => <i key={i} style={color(p.event)} />)}</div>
              </div>
            );
          })}
        </div>
      ))}
    </div>
  );
  const yearGrid = () => (
    <div className="ami-cal__year">
      {Array.from({ length: 12 }, (_, m) => {
        const start = `${date.slice(0, 4)}-${two(m + 1)}-01`;
        const size = +addMonths(start, 0, 31).slice(8);
        const lead = (weekday(start) - weekStartsOn + 7) % 7;
        const name = words(start, { month: "long" });
        return (
          <section key={m} aria-label={`${name} ${start.slice(0, 4)}`}>
            <h4><button type="button" onClick={() => { const next = start.slice(0, 7) === month ? date : start; open("month", next, `day-${next}`); }}>{name}</button></h4>
            <div role="group" aria-label={`Days in ${name}`}>
              {Array.from({ length: size }, (_, i) => { const d = addDays(start, i); return <span key={d} data-busy={on(d).length > 0 || undefined} style={i ? undefined : { gridColumnStart: lead + 1 }}>{dayButton(d)}</span>; })}
            </div>
          </section>
        );
      })}
    </div>
  );

  const isNow = date === nowDay;
  return (
    <section ref={root} className={cx("ami ami-panel ami-cal", className)} aria-labelledby={id}>
      <Base />
      <PanelStyle />
      <MotionStyle />
      <SeriesStyle />
      <style href="ami-cal-2" precedence="ami">{css}</style>
      <header className={bar ? "ami-head" : "ami-sr"}>
        <h3 id={id} tabIndex={-1} data-focus="title" aria-live="polite" suppressHydrationWarning>{heading}</h3>
        {bar && (
          <div className="ami-head__end">
            <div className="ami-seg" role="radiogroup" aria-label="View" onKeyDown={onViewKey}>
              {VIEWS.map((v) => <button key={v} type="button" role="radio" aria-checked={v === view} tabIndex={v === view ? 0 : -1} data-focus={`view-${v}`} onClick={() => setView(v)}>{v[0].toUpperCase() + v.slice(1)}</button>)}
            </div>
            <div className="ami-cal__nav">
              <button type="button" className="ami-btn" aria-label={`Previous ${view}`} onClick={() => step(-1)}><Icon name="left" /></button>
              <button type="button" className="ami-btn" aria-disabled={isNow} onClick={() => { if (!isNow) go(nowDay); }}>Today</button>
              <button type="button" className="ami-btn" aria-label={`Next ${view}`} onClick={() => step(1)}><Icon name="right" /></button>
            </div>
          </div>
        )}
      </header>
      <div key={`${view}-${from}`} className="ami-cal__body" data-move={turn.current.move || undefined}>
      {view === "month" ? monthGrid() : view === "year" ? yearGrid() : view === "week" ? hours() : (
        <div className="ami-cal__split">
          {hours()}
          <aside aria-label="Meeting">
            {chosen ? (
              <div key={chosen.event.id} className="ami-swap">
                <h4>{chosen.event.title}</h4>
                <p>{time(chosen)}{iso(chosen.end * 60_000) !== iso(chosen.start * 60_000) ? `, ends ${words(iso(chosen.end * 60_000), { month: "short", day: "numeric" })}` : ""}</p>
                {!!chosen.event.people?.length && <ul>{chosen.event.people.map((p, i) => <li key={i}><span className="ami-cal__face" aria-hidden="true">{p.avatar ? <img src={p.avatar} alt="" /> : initials(p.name)}</span><bdi>{p.name}</bdi></li>)}</ul>}
                {chosen.event.link && <a className="ami-btn" data-kind="primary" href={chosen.event.link.href} target="_blank" rel="noreferrer">{chosen.event.link.icon}{chosen.event.link.label ?? "Join"}</a>}
              </div>
            ) : <p>No meetings on this day.</p>}
          </aside>
        </div>
      )}
      </div>
    </section>
  );
}

const css = `
.ami-cal { container-type: inline-size; }
.ami-cal h3:focus { outline: none; }
.ami-cal__body[data-move] { animation: ami-cal-slide 360ms var(--ease) backwards; }
.ami-cal__body[data-move="next"] { --from: 48px; }
.ami-cal__body[data-move="back"] { --from: -48px; }
@keyframes ami-cal-slide { from { opacity: 0; transform: translateX(var(--from, 0)); } }
.ami-cal__nav { display: flex; gap: 4px; }
.ami-cal__nav .ami-btn[aria-label] { width: 32px; padding: 0; }
.ami-cal__scroll { position: relative; max-height: 640px; overflow: auto; overscroll-behavior-x: contain; }
.ami-cal__scroll:focus-visible { outline-offset: -2px; }
.ami-cal :is(.ami-cal__top, .ami-cal__hours) { display: grid; min-width: min-content; }
.ami-cal__top { position: sticky; z-index: 3; top: 0; border-bottom: 1px solid var(--line); background: var(--surface); }
.ami-cal__top > * { min-width: 0; }
.ami-cal__top > div + div { border-left: 1px solid var(--line); }
.ami-cal__top > span { position: sticky; z-index: 1; left: 0; padding: 4px 4px 4px 8px; background: var(--surface); color: var(--muted); font-size: 11px; line-height: 14px; }
.ami-cal__top > div > :is(button, p) { width: 100%; padding: 8px 4px; border: 0; background: none; color: var(--muted); font-size: 12px; text-align: center; }
.ami-cal__top > div > button { cursor: pointer; }
.ami-cal__top > div > button:hover { background: var(--fill); color: var(--ink); }
.ami-cal__top button:focus-visible { outline-offset: -2px; }
.ami-cal__top b { display: inline-block; min-width: 22px; padding: 0 5px; border-radius: 11px; color: var(--ink); font-weight: 600; line-height: 22px; }
.ami-cal__top [data-today] b { background: var(--ink); color: var(--surface); }
.ami-cal__top .ami-cal__outside { padding: 2px; }
.ami-cal__top > .ami-cal__outside > button { display: block; overflow: hidden; width: 100%; padding: 2px 5px; border: 0; border-left: 2px solid var(--tone); border-radius: 3px; background: none; color: var(--muted); font-size: 12px; text-align: left; text-overflow: ellipsis; white-space: nowrap; cursor: pointer; }
.ami-cal__outside button:hover { background: var(--fill); color: var(--body); }
.ami-cal__outside b { display: inline; min-width: 0; padding: 0; font-weight: 500; line-height: inherit; }
.ami-cal__clock { position: sticky; z-index: 2; left: 0; background: var(--surface); color: var(--muted); font-size: 11px; }
.ami-cal__clock span { position: absolute; right: 8px; line-height: 14px; }
.ami-cal__column { position: relative; min-width: 0; border-left: 1px solid var(--line); background-image: linear-gradient(var(--line) 1px, transparent 1px); background-position: 0 -1px; }
.ami-cal__event { position: absolute; display: flex; flex-direction: column; gap: 4px; margin-left: 2px; overflow: hidden; border-left: 2px solid var(--tone); border-radius: 4px; background: color-mix(in srgb, var(--tone) 12%, var(--surface)); font-size: 12px; line-height: 16px; }
.ami-cal__event:hover { background: color-mix(in srgb, var(--tone) 20%, var(--surface)); }
.ami-cal__event[data-picked] { outline: 1.5px solid var(--tone); outline-offset: -1px; }
.ami-cal__event > button { min-height: 0; overflow: hidden; padding: 2px 5px; border: 0; background: none; text-align: left; cursor: pointer; }
.ami-cal__event > button::after { content: ""; position: absolute; inset: 0; border-radius: 4px; }
.ami-cal__event > button:focus-visible { outline: none; }
.ami-cal__event > button:focus-visible::after { outline: 2px solid var(--accent); outline-offset: -2px; }
.ami-cal__event b { display: -webkit-box; overflow: hidden; -webkit-box-orient: vertical; -webkit-line-clamp: 2; font-weight: 500; }
.ami-cal__event > button span { white-space: nowrap; color: var(--body); }
.ami-cal__event[data-line] > button { padding-block: 1px; white-space: nowrap; text-overflow: ellipsis; }
.ami-cal__event[data-line] b { display: inline; }
.ami-cal__event > a { position: relative; z-index: 1; align-self: flex-start; margin: auto 0 4px 6px; border-radius: 2px; color: var(--ink); font-weight: 500; text-underline-offset: 2px; }
.ami-cal__faces { display: flex; gap: 2px; padding-left: 6px; }
.ami-cal__faces > span:not(.ami-sr), .ami-cal__face { display: grid; flex: none; place-items: center; overflow: hidden; width: 22px; height: 22px; border: 1px solid var(--line); border-radius: 50%; background: var(--surface); color: var(--body); font-size: 11px; font-weight: 500; letter-spacing: -0.02em; }
.ami-cal :is(.ami-cal__faces, .ami-cal__face) img { width: 100%; height: 100%; object-fit: cover; }
.ami-cal__now { position: absolute; left: -4px; right: 0; border-top: 1.5px solid var(--accent); pointer-events: none; }
.ami-cal__now::before { content: ""; position: absolute; top: -4.5px; width: 7px; height: 7px; border-radius: 50%; background: var(--accent); }
.ami-cal__split { display: grid; grid-template-columns: minmax(0, 1fr) 260px; }
.ami-cal aside { padding: 16px; border-left: 1px solid var(--line); }
.ami-cal aside h4 { font-size: 14px; font-weight: 600; letter-spacing: -0.02em; overflow-wrap: anywhere; }
.ami-cal aside p { color: var(--muted); }
.ami-cal aside ul { display: grid; gap: 8px; margin-top: 14px; }
.ami-cal aside li { display: flex; align-items: center; gap: 9px; min-width: 0; overflow-wrap: anywhere; }
.ami-cal aside .ami-btn { margin-top: 16px; max-width: 100%; text-decoration: none; }
.ami-cal__month > [role="row"] { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); }
.ami-cal [role="columnheader"] { padding: 7px 8px; color: var(--muted); font-size: 12px; }
.ami-cal [role="gridcell"] { min-width: 0; min-height: 104px; padding: 4px; border-top: 1px solid var(--line); }
.ami-cal [role="gridcell"] + [role="gridcell"] { border-left: 1px solid var(--line); }
.ami-cal [data-out] { background: var(--bg); }
.ami-cal__day { min-width: 24px; height: 24px; padding: 0 5px; border: 0; border-radius: 12px; background: none; font-size: 12px; font-weight: 500; cursor: pointer; }
.ami-cal__day:hover { background: var(--fill); }
.ami-cal__day[data-chosen] { box-shadow: inset 0 0 0 1px var(--strong); }
.ami-cal__day[data-today] { background: var(--ink); color: var(--surface); }
.ami-cal [data-out] .ami-cal__day { color: var(--muted); }
.ami-cal__items { margin-top: 2px; font-size: 12px; }
.ami-cal__items button { display: flex; align-items: center; gap: 5px; width: 100%; height: 21px; padding: 0 4px; border: 0; border-radius: 4px; background: none; cursor: pointer; }
.ami-cal__items button:hover { background: var(--fill); }
.ami-cal__items b { min-width: 0; overflow: hidden; font-weight: 400; text-overflow: ellipsis; white-space: nowrap; }
.ami-cal__items button span { margin-left: auto; color: var(--muted); }
.ami-cal__items > span { padding-left: 4px; color: var(--muted); line-height: 21px; }
.ami-cal :is(.ami-cal__items, .ami-cal__dots) i { flex: none; width: 6px; height: 6px; border-radius: 50%; background: var(--tone); }
.ami-cal__dots { display: none; justify-content: center; gap: 2px; height: 6px; margin-top: 3px; }
.ami-cal__year { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 20px 24px; padding: 16px; }
.ami-cal__year h4 button { margin: 0 0 4px -4px; padding: 2px 6px; border: 0; border-radius: 4px; background: none; font-weight: 500; cursor: pointer; }
.ami-cal__year h4 button:hover { background: var(--fill); }
.ami-cal__year [role="group"] { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); }
.ami-cal__year span { position: relative; text-align: center; }
.ami-cal__year .ami-cal__day { width: 100%; min-width: 0; max-width: 26px; height: 26px; padding: 0; font-size: 11px; font-weight: 400; }
.ami-cal__year [data-busy]:has([data-today])::after { background: var(--surface); }
.ami-cal__year [data-busy]::after { content: ""; position: absolute; bottom: 1px; left: calc(50% - 2px); width: 4px; height: 4px; border-radius: 50%; background: var(--c1); pointer-events: none; }
@container (max-width: 860px) { .ami-cal__items button span { display: none; } .ami-cal__year { grid-template-columns: repeat(3, minmax(0, 1fr)); } }
@container (max-width: 620px) {
  .ami-cal .ami-head__end { display: contents; } .ami-cal__nav { margin-left: auto; } .ami-cal .ami-seg { order: 1; margin-left: -6px; }
  .ami-cal__split { grid-template-columns: minmax(0, 1fr); } .ami-cal aside { border-top: 1px solid var(--line); border-left: 0; }
  .ami-cal__items { display: none; } .ami-cal__dots { display: flex; }
  .ami-cal [role="gridcell"] { min-height: 48px; text-align: center; } .ami-cal [role="columnheader"] { padding-inline: 0; text-align: center; }
  .ami-cal__year { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 16px; }
}
`;
