"use client";

import * as React from "react";

/*
 * Date Picker: one day in a form field, picked from a month. Days are plain dates inside and come
 * out as local midnight, so no time zone or clock change moves them. Self-contained; MIT, amami-ui.
 */

export type DatePickerProps = {
  /** The time of day in it is ignored */
  value?: Date | null;
  defaultValue?: Date | null;
  /** Gets the day at local midnight */
  onChange?: (date: Date) => void;
  min?: Date;
  /** Ignored when it lies before min */
  max?: Date;
  /** Rules out single days; they stay visible */
  isDateDisabled?: (date: Date) => boolean;
  /** BCP 47; the browser's when left out */
  locale?: string;
  /** 0 is Sunday; the locale's own when left out */
  weekStartsOn?: 0 | 1 | 2 | 3 | 4 | 5 | 6;
  placeholder?: string;
  label?: React.ReactNode;
  hint?: React.ReactNode;
  /** Marks the field invalid and takes the hint's place */
  error?: React.ReactNode;
  optional?: boolean;
  size?: "sm" | "md" | "lg";
  /** Sends YYYY-MM-DD with a form */
  name?: string;
  /** An empty field stops the form and says so here */
  required?: boolean;
  today?: Date;
  /** Open on mount, without taking the focus */
  defaultOpen?: boolean;
  /** Goes to the wrapper; every other button prop goes to the field */
  className?: string;
  ref?: React.Ref<HTMLButtonElement>;
} & Omit<React.ComponentPropsWithoutRef<"button">, "value" | "defaultValue" | "onChange" | "type" | "children" | "name" | "role">;

/* amami:shared core controlled panel motion icon */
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

function useControlled<T>(value: T | undefined, initial: T, onChange?: (next: T) => void) {
  const [inner, setInner] = React.useState(initial);
  const set = (next: T) => {
    if (value === undefined) setInner(next);
    onChange?.(next);
  };
  return [value === undefined ? inner : value, set] as const;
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
/* amami:end */

/* Days are "YYYY-MM-DD" and all maths is in UTC, where every day has 24 hours */
const DAY = 86_400_000;
const two = (n: number) => String(n).padStart(2, "0");
const stamp = (day: string) => Date.parse(`${day}T00:00:00Z`);
const iso = (ms: number) => new Date(ms).toISOString().slice(0, 10);
const addDays = (day: string, n: number) => iso(stamp(day) + n * DAY);
/** Lands on date `want`, or on the month's last day if the month is shorter. */
function addMonths(day: string, n: number, want: number) {
  const [y, m] = [+day.slice(0, 4), +day.slice(5, 7) - 1 + n];
  return iso(Date.UTC(y, m, Math.min(want, new Date(Date.UTC(y, m + 1, 0)).getUTCDate())));
}
/** The day a Date shows on the local calendar, or null. */
function dayOf(date: Date | null | undefined) {
  const y = date?.getFullYear() ?? NaN;
  return date && y >= 1000 && y <= 9998 ? `${y}-${two(date.getMonth() + 1)}-${two(date.getDate())}` : null;
}
const dateOf = (day: string) => new Date(+day.slice(0, 4), +day.slice(5, 7) - 1, +day.slice(8));

const never = () => () => {};
/** The given locale, else the browser's; the server and the first render say en-US. */
function useLocale(given?: string) {
  const found = React.useSyncExternalStore(never, () => navigator.language, () => "en-US");
  try { return new Intl.Locale(given || found).toString(); } catch { return "en-US"; }
}
const SUNDAY_FIRST = "US CA MX BR AR CO PE VE CL JP KR TW HK IL IN PK PH TH ID ZA KE SG";
function firstDay(locale: string) {
  const l = new Intl.Locale(locale) as Intl.Locale & { getWeekInfo?: () => { firstDay: number }; weekInfo?: { firstDay: number } };
  const known = l.getWeekInfo?.().firstDay ?? l.weekInfo?.firstDay;
  return known !== undefined ? known % 7 : SUNDAY_FIRST.includes(l.maximize().region ?? "-") ? 0 : 1;
}

/** Stays true for a moment after `open` ends, so the card can leave. */
function useLinger(open: boolean, ms = 160) {
  const [leaving, setLeaving] = React.useState(false);
  const was = React.useRef(open);
  React.useLayoutEffect(() => {
    if (was.current === open) return;
    was.current = open;
    setLeaving(!open && !!window.matchMedia && !window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  }, [open]);
  React.useEffect(() => {
    if (!leaving) return;
    const timer = setTimeout(() => setLeaving(false), ms);
    return () => clearTimeout(timer);
  }, [leaving, ms]);
  return leaving && !open;
}

/** Lifts the open card into the top layer, beside its field and inside the window. */
function usePlace(field: React.RefObject<HTMLElement | null>, card: React.RefObject<HTMLElement | null>, open: boolean) {
  React.useLayoutEffect(() => {
    const [at, el] = [field.current, card.current];
    if (!open || !at || !el) return;
    // Set here and not in the markup, so it also shows where popovers are unknown
    if (typeof el.showPopover === "function") { el.popover = "manual"; if (!el.matches(":popover-open")) el.showPopover(); }
    let up: boolean | undefined;
    const place = () => {
      const r = at.getBoundingClientRect();
      const { clientWidth, clientHeight } = document.documentElement;
      const [w, h, over, under] = [el.offsetWidth, el.offsetHeight, r.top - 14, clientHeight - r.bottom - 14];
      // Changes sides only when it has to
      if (up === undefined || (up ? over : under) < h) up = under < h && over > under;
      const left = getComputedStyle(at).direction === "rtl" ? r.right - w : r.left;
      el.style.left = `${Math.max(8, Math.min(clientWidth - w - 8, left))}px`;
      el.style.top = `${Math.max(8, Math.min(clientHeight - h - 8, up ? r.top - h - 6 : r.bottom + 6))}px`;
      el.dataset.side = up ? "top" : "bottom";
    };
    place();
    window.addEventListener("scroll", place, true);
    window.addEventListener("resize", place);
    return () => { window.removeEventListener("scroll", place, true); window.removeEventListener("resize", place); };
  }, [field, card, open]);
}

export function DatePicker({
  value, defaultValue = null, onChange, min, max, isDateDisabled, locale: given, weekStartsOn, placeholder = "Pick a date", label, hint, error,
  optional = false, size = "md", disabled = false, name, required, today, defaultOpen = false, className, ref, id: ownId, form, onClick, onKeyDown,
  "aria-describedby": described, ...rest
}: DatePickerProps) {
  const auto = React.useId();
  const id = ownId ?? auto;
  const field = React.useRef<HTMLButtonElement>(null);
  const card = React.useRef<HTMLDivElement>(null);
  const sent = React.useRef<HTMLInputElement>(null);
  React.useImperativeHandle(ref, () => field.current!, []);

  const [date, setDate] = useControlled<Date | null>(value, defaultValue);
  const [open, setOpen] = React.useState(defaultOpen);
  const [at, setAt] = React.useState<string | null>(null);
  const [move, setMove] = React.useState<"next" | "back" | undefined>();
  const [missing, setMissing] = React.useState("");
  const shown = open && !disabled;
  const leaving = useLinger(shown);
  usePlace(field, card, shown);

  const day = dayOf(date);
  const now = dayOf(today) ?? dayOf(new Date())!;
  const lowest = dayOf(min) ?? "1000-01-01";
  const top = dayOf(max);
  const highest = top && top >= lowest ? top : "9998-12-31";
  const clamp = (d: string) => (d < lowest ? lowest : d > highest ? highest : d);
  const here = clamp(at ?? day ?? now);
  const month = here.slice(0, 7);
  const off = (d: string) => d < lowest || d > highest || !!isDateDisabled?.(dateOf(d));

  const locale = useLocale(given);
  const say = React.useMemo(() => {
    const make = (options: Intl.DateTimeFormatOptions) => {
      const f = new Intl.DateTimeFormat(locale, { ...options, calendar: "gregory", timeZone: "UTC" });
      return (d: string) => f.format(stamp(d));
    };
    const digits = new Intl.NumberFormat(locale, { useGrouping: false });
    return {
      value: make({ day: "numeric", month: "short", year: "numeric" }), full: make({ weekday: "long", day: "numeric", month: "long", year: "numeric" }),
      month: make({ month: "long", year: "numeric" }), long: make({ weekday: "long" }), short: make({ weekday: "short" }), narrow: make({ weekday: "narrow" }),
      number: (n: number) => digits.format(n),
    };
  }, [locale]);
  const first = weekStartsOn ?? firstDay(locale);
  const weekStart = (d: string) => addDays(d, -((new Date(stamp(d)).getUTCDay() - first + 7) % 7));
  const from = weekStart(`${month}-01`);
  const heads = Array.from({ length: 7 }, (_, i) => addDays(from, i));
  const head = heads.some((d) => say.short(d).length > 4) ? say.narrow : say.short;

  // The day under the keys takes the focus once it is on the page
  const wantFocus = React.useRef(false);
  React.useLayoutEffect(() => {
    if (!wantFocus.current || !shown) return;
    wantFocus.current = false;
    card.current?.querySelector<HTMLElement>("[data-at]")?.focus({ preventScroll: true });
  });
  // Paging on from January 31 gives February 28, then March 31 again
  const wanted = React.useRef({ day: "", date: 0 });

  const show = () => { wantFocus.current = true; setMove(undefined); setAt(null); setOpen(true); };
  const close = () => { field.current?.focus(); setOpen(false); };
  const go = (to: string, focus: boolean) => {
    const next = clamp(to);
    if (next.slice(0, 7) !== month) setMove(next > here ? "next" : "back");
    wantFocus.current = focus;
    setAt(next);
  };
  const page = (n: number, focus: boolean) => {
    const want = wanted.current.day === here ? wanted.current.date : +here.slice(8);
    const next = clamp(addMonths(here, n, want));
    wanted.current = { day: next, date: want };
    go(next, focus);
  };
  const pick = (d: string) => {
    if (off(d)) return go(d, true);
    setAt(here);
    setMissing("");
    if (d !== day) { const next = dateOf(d); setDate(next); onChange?.(next); }
    close();
  };

  React.useEffect(() => {
    if (!shown) return;
    const outside = (e: Event) => { const n = e.target as Node; if (!card.current?.contains(n) && !field.current?.contains(n)) setOpen(false); };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("focusin", outside);
    return () => { document.removeEventListener("pointerdown", outside); document.removeEventListener("focusin", outside); };
  }, [shown]);
  const reset = React.useRef(() => {});
  React.useEffect(() => { reset.current = () => { if (value === undefined) setDate(defaultValue); setMissing(""); }; });
  React.useEffect(() => {
    const onReset = (e: Event) => { if (e.target === field.current?.form && !e.defaultPrevented) reset.current(); };
    document.addEventListener("reset", onReset);
    return () => document.removeEventListener("reset", onReset);
  }, []);

  const onDayKey = (e: React.KeyboardEvent<HTMLElement>) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const ahead = getComputedStyle(e.currentTarget).direction === "rtl" ? -1 : 1;
    const keys: Record<string, () => void> = {
      ArrowLeft: () => go(addDays(here, -ahead), true), ArrowRight: () => go(addDays(here, ahead), true),
      ArrowUp: () => go(addDays(here, -7), true), ArrowDown: () => go(addDays(here, 7), true),
      Home: () => go(weekStart(here), true), End: () => go(addDays(weekStart(here), 6), true),
      PageUp: () => page(e.shiftKey ? -12 : -1, true), PageDown: () => page(e.shiftKey ? 12 : 1, true),
      Enter: () => pick(here), " ": () => pick(here),
    };
    if (!keys[e.key]) return;
    e.preventDefault();
    keys[e.key]();
  };
  const onCardKey = (e: React.KeyboardEvent) => {
    if (e.key === "Escape" || (e.key === "Tab" && e.shiftKey && (e.target as HTMLElement).dataset.first !== undefined)) { e.preventDefault(); e.stopPropagation(); close(); }
  };

  const problem = error || (day ? "" : missing);
  const note = problem || hint;
  const stops = { back: month <= lowest.slice(0, 7), next: month >= highest.slice(0, 7) };
  return (
    <div className={cx("ami ami-datep", className)} data-size={size} data-disabled={disabled || undefined}>
      <Base />
      <PanelStyle />
      <MotionStyle />
      <style href="ami-datep-1" precedence="ami">{css}</style>
      {(label || optional) && (
        <div className="ami-datep__label">
          <span id={`${id}-label`} onClick={() => field.current?.focus()}>{label}</span>{optional && <small>Optional</small>}
        </div>
      )}
      <div className="ami-datep__box">
        <button
          {...rest} ref={field} id={id} form={form} type="button" role="combobox" className="ami-input ami-datep__field" disabled={disabled} data-empty={!day || undefined}
          aria-haspopup="dialog" aria-expanded={shown} aria-controls={shown ? `${id}-card` : undefined} aria-labelledby={rest["aria-labelledby"] ?? (label ? `${id}-label` : undefined)}
          aria-describedby={cx(described, note ? `${id}-note` : "") || undefined} aria-invalid={problem ? true : undefined} aria-required={required || undefined}
          onClick={(e) => { onClick?.(e); if (!e.defaultPrevented) shown ? close() : show(); }}
          onKeyDown={(e) => {
            onKeyDown?.(e);
            if (e.defaultPrevented) return;
            if (e.key === "ArrowDown") { e.preventDefault(); show(); }
            else if (e.key === "Escape" && shown) { e.preventDefault(); e.stopPropagation(); close(); }
          }}
        >
          <span>{day ? say.value(day) : placeholder}</span>
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 4h10v9H3zM3 7h10M5.7 2.5V5M10.3 2.5V5" /></svg>
        </button>
        {(name || required) && (
          <input
            ref={sent} className="ami-datep__sent" tabIndex={-1} aria-hidden="true" autoComplete="off" name={name} form={form} value={day ?? ""} required={required} disabled={disabled} onChange={() => {}}
            onInvalid={(e) => {
              e.preventDefault();
              setMissing(e.currentTarget.validationMessage || "Pick a date.");
              const all = [...(e.currentTarget.form?.elements ?? [])] as HTMLInputElement[];
              if (all.find((n) => n.willValidate && !n.validity.valid) === e.currentTarget) field.current?.focus();
            }}
          />
        )}
      </div>
      {note && <p key={problem ? "problem" : "hint"} id={`${id}-note`} className="ami-datep__note ami-swap" data-bad={problem ? "" : undefined}>{note}</p>}
      {(shown || leaving) && (
        <div ref={card} id={`${id}-card`} role="dialog" aria-labelledby={`${id}-month`} className="ami-pop ami-datep__card" data-leaving={leaving || undefined} inert={leaving} onKeyDown={onCardKey}>
          <div className="ami-datep__head">
            <button type="button" className="ami-btn" data-kind="quiet" data-first="" aria-label="Previous month" aria-disabled={stops.back || undefined} onClick={() => { if (!stops.back) page(-1, false); }}><Icon name="left" /></button>
            <b id={`${id}-month`} aria-live="polite">{say.month(`${month}-01`)}</b>
            <button type="button" className="ami-btn" data-kind="quiet" aria-label="Next month" aria-disabled={stops.next || undefined} onClick={() => { if (!stops.next) page(1, false); }}><Icon name="right" /></button>
          </div>
          <div role="grid" aria-labelledby={`${id}-month`}>
            <div role="row">{heads.map((d) => <span key={d} role="columnheader" aria-label={say.long(d)}>{head(d)}</span>)}</div>
            <div key={month} role="rowgroup" data-move={move}>
              {Array.from({ length: 6 }, (_, w) => (
                <div key={w} role="row">
                  {Array.from({ length: 7 }, (_, i) => {
                    const d = addDays(from, w * 7 + i);
                    return (
                      <div
                        key={d} role="gridcell" tabIndex={d === here ? 0 : -1} aria-label={say.full(d)} aria-selected={d === day} aria-current={d === now ? "date" : undefined}
                        aria-disabled={off(d) || undefined} data-at={d === here || undefined} data-out={!d.startsWith(month) || undefined} onClick={() => pick(d)} onKeyDown={onDayKey}
                      ><span>{say.number(+d.slice(8))}</span></div>
                    );
                  })}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

const css = `
.ami-datep { display: grid; gap: 6px; width: 100%; min-width: 0; --high: 36px; }
.ami-datep[data-size="sm"] { --high: 32px; }
.ami-datep[data-size="lg"] { --high: 40px; }
.ami-datep__label { display: flex; align-items: baseline; justify-content: space-between; gap: 12px; font-weight: 500; }
.ami-datep__label small { margin-left: auto; color: var(--muted); font-size: 12px; font-weight: 400; }
.ami-datep__box { position: relative; min-width: 0; }
.ami-datep__field { display: flex; align-items: center; justify-content: space-between; gap: 8px; min-height: var(--high); text-align: start; cursor: pointer; transition: border-color 120ms, background-color 120ms; }
.ami-datep__field > span { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ami-datep__field > svg { flex: none; color: var(--muted); }
.ami-datep__field[data-empty] { color: var(--muted); }
.ami-datep__field[aria-expanded="true"] { border-color: var(--muted); }
.ami-datep__field[aria-invalid="true"] { background: color-mix(in srgb, var(--bad) 4%, var(--surface)); }
.ami-datep__field:focus-visible { outline-offset: -1px; }
.ami-datep__field:disabled { border-color: var(--line); background: var(--fill); color: var(--muted); cursor: default; }
.ami-datep__sent { position: absolute; bottom: 0; left: 0; width: 100%; height: 1px; padding: 0; border: 0; opacity: 0; pointer-events: none; }
.ami-datep__note { color: var(--muted); font-size: 12px; overflow-wrap: anywhere; }
.ami-datep__note[data-bad] { color: var(--bad); }
.ami-datep__card { position: fixed; inset: auto; z-index: 50; width: max-content; max-width: calc(100vw - 16px); max-height: calc(100dvh - 16px); margin: 0; padding: 10px; overflow: auto; --cell: 36px; --lift: -8px; animation: ami-datep-open 200ms var(--ease) backwards; }
.ami-datep__card[data-side="top"] { --lift: 8px; }
.ami-datep__card[data-leaving] { animation: ami-datep-close 160ms ease-in forwards; }
@keyframes ami-datep-open { from { opacity: 0; transform: translateY(var(--lift)); } }
@keyframes ami-datep-close { to { opacity: 0; transform: translateY(var(--lift)); } }
.ami-datep__head { display: flex; align-items: center; justify-content: space-between; padding-bottom: 4px; }
.ami-datep__head b { font-weight: 600; letter-spacing: -0.02em; }
.ami-datep__head .ami-btn { width: 36px; padding: 0; }
.ami-datep:dir(rtl) .ami-datep__head svg { transform: scaleX(-1); }
.ami-datep [role="grid"] { overflow: clip; overflow-clip-margin: 4px; }
.ami-datep [role="row"] { display: grid; grid-template-columns: repeat(7, var(--cell)); }
.ami-datep [role="columnheader"] { height: 26px; color: var(--muted); font-size: 12px; line-height: 26px; text-align: center; }
.ami-datep [data-move] { animation: ami-datep-slide 280ms var(--ease) backwards; }
.ami-datep [data-move="next"] { --from: 40px; }
.ami-datep [data-move="back"] { --from: -40px; }
.ami-datep:dir(rtl) [data-move="next"] { --from: -40px; }
.ami-datep:dir(rtl) [data-move="back"] { --from: 40px; }
@keyframes ami-datep-slide { from { opacity: 0; transform: translateX(var(--from)); } }
.ami-datep [role="gridcell"] { position: relative; display: grid; place-items: center; height: var(--cell); border-radius: 6px; cursor: pointer; user-select: none; }
.ami-datep [role="gridcell"] > span { position: relative; line-height: 1; }
.ami-datep [role="gridcell"]:hover { background: var(--fill); }
.ami-datep [role="gridcell"]:focus-visible { outline-offset: -2px; }
.ami-datep [data-out] { color: var(--muted); }
.ami-datep [aria-current] { font-weight: 600; }
.ami-datep [aria-current]::after { content: ""; position: absolute; bottom: 5px; left: calc(50% - 2px); width: 4px; height: 4px; border-radius: 50%; background: currentColor; }
.ami-datep [role="gridcell"][aria-disabled] { background: none; color: var(--muted); text-decoration: line-through; text-decoration-color: var(--strong); cursor: default; }
.ami-datep [aria-selected="true"] { color: var(--surface); font-weight: 500; }
.ami-datep [role="gridcell"][aria-selected="true"]:hover { background: none; }
.ami-datep [aria-selected="true"]::before { content: ""; position: absolute; inset: 0; border-radius: 6px; background: var(--ink); animation: ami-datep-chip 220ms var(--ease) backwards; }
.ami-datep [aria-selected="true"]:focus-visible { outline-offset: 1px; z-index: 1; }
.ami-datep [role="gridcell"][aria-disabled][aria-selected="true"] { color: var(--surface); }
@keyframes ami-datep-chip { from { opacity: 0; transform: scale(0.6); } }
@media (pointer: coarse) { .ami-datep { --high: 42px !important; } .ami-datep__card { --cell: 40px; padding: 8px; } }
`;
