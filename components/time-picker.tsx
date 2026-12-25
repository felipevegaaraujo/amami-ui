"use client";

import * as React from "react";

/*
 * Time Picker: a time of day you type or pick from a list. Values are wall-clock "HH:mm", like a
 * native time input, so no time zone moves them. Self-contained; MIT, amami-ui.
 */

export type TimePickerProps = {
  /** "HH:mm", 24 hours */
  value?: string | null;
  defaultValue?: string | null;
  /** null when the field is cleared */
  onChange?: (value: string | null) => void;
  /** Minutes between the times in the list, counted from min; any minute can be typed */
  step?: number;
  /** "HH:mm" */
  min?: string;
  /** "HH:mm"; ignored when it lies before min */
  max?: string;
  /** 9:30 PM or 21:30; the locale's own when left out */
  hourCycle?: 12 | 24;
  /** BCP 47; the browser's when left out */
  locale?: string;
  placeholder?: string;
  label?: React.ReactNode;
  hint?: React.ReactNode;
  /** Marks the field invalid and takes the hint's place */
  error?: React.ReactNode;
  optional?: boolean;
  size?: "sm" | "md" | "lg";
  /** Sends "HH:mm" with a form */
  name?: string;
  required?: boolean;
  /** Goes to the wrapper; every other input prop goes to the field */
  className?: string;
  ref?: React.Ref<HTMLInputElement>;
} & Omit<React.ComponentPropsWithoutRef<"input">, "value" | "defaultValue" | "onChange" | "type" | "size" | "min" | "max" | "step" | "name" | "role">;

/* amami:shared core controlled panel icon motion */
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
/* amami:end */

const two = (n: number) => String(n).padStart(2, "0");
const text24 = (m: number) => `${two(Math.floor(m / 60))}:${two(m % 60)}`;
/** Minutes since midnight of "HH:mm", or null. */
function minutesOf(time: string | null | undefined) {
  const m = /^(\d\d?):(\d\d)(:\d\d)?$/.exec(time ?? "");
  return m && +m[1] < 24 && +m[2] < 60 ? +m[1] * 60 + +m[2] : null;
}

const never = () => () => {};
/** The given locale, else the browser's; the server and the first render say en-US. */
function useLocale(given?: string) {
  const found = React.useSyncExternalStore(never, () => navigator.language, () => "en-US");
  try { return new Intl.Locale(given || found).toString(); } catch { return "en-US"; }
}
/** Writes and reads times the way a locale does. */
function makeClock(locale: string, cycle?: 12 | 24) {
  const own = new Intl.DateTimeFormat(locale, { hour: "numeric" }).resolvedOptions().hourCycle;
  const twelve = cycle ? cycle === 12 : own === "h12" || own === "h11";
  const format = new Intl.DateTimeFormat(locale, { hour: "numeric", minute: "2-digit", hourCycle: twelve ? "h12" : "h23", timeZone: "UTC" });
  const plain = (s: string) => s.replace(/[\u202f\u00a0]/g, " ");
  const write = (m: number) => plain(format.format(m * 60_000));
  const words = new Intl.DateTimeFormat(locale, { hour: "numeric", hourCycle: "h12", timeZone: "UTC" });
  const half = (hour: number) => plain(words.formatToParts(hour * 3_600_000).find((p) => p.type === "dayPeriod")?.value.toLowerCase() ?? "");
  const [am, pm] = [half(9), half(21)];
  const digits = new Intl.NumberFormat(locale, { useGrouping: false });
  const own10 = Array.from({ length: 10 }, (_, i) => digits.format(i));

  /** 9, 930, 9:30 pm, 21.30, 9h30: minutes since midnight, or null. */
  const read = (typed: string, inside: (m: number) => boolean = () => true) => {
    let s = plain(typed).trim().toLowerCase();
    own10.forEach((d, i) => { s = s.replaceAll(d, `${i}`); });
    let later: boolean | undefined;
    for (const [word, isPm] of [[pm, true], [am, false], ["p.m.", true], ["a.m.", false], ["pm", true], ["am", false], ["p", true], ["a", false]] as const) {
      if (word && later === undefined && (s.endsWith(word) || s.startsWith(word))) { later = isPm; s = s.replace(word, "").trim(); }
    }
    const m = /^(\d{1,2})(?:\s*[:.,h\s]\s*(\d{0,2}))?\s*(?:h|uhr)?$/.exec(s) ?? /^(\d{1,2})(\d\d)$/.exec(s);
    if (!m) return null;
    // "9:3" is on its way to 9:30
    const minute = m[2]?.length === 1 ? +m[2] * 10 : +(m[2] || 0);
    let hour = +m[1];
    if (hour > 23 || minute > 59 || (later === false && hour > 12)) return null;
    if (later !== undefined && hour <= 12) hour = (hour % 12) + (later ? 12 : 0);
    const at = hour * 60 + minute;
    // "5" where only the afternoon is allowed means 5 PM
    return twelve && later === undefined && hour < 12 && !inside(at) && inside(at + 720) ? at + 720 : at;
  };
  return { write, read };
}

/** Stays true for a moment after `open` ends, so the list can leave. */
function useLinger(open: boolean, ms = 140) {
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

/** Lifts the open list into the top layer, as wide as its field and inside the window. */
function usePlace(field: React.RefObject<HTMLElement | null>, card: React.RefObject<HTMLElement | null>, open: boolean) {
  React.useLayoutEffect(() => {
    const [at, el] = [field.current, card.current];
    if (!open || !at || !el) return;
    // Set here and not in the markup, so it also shows where popovers are unknown
    if (typeof el.showPopover === "function") { el.popover = "manual"; if (!el.matches(":popover-open")) el.showPopover(); }
    let up: boolean | undefined;
    const place = () => {
      const r = at.getBoundingClientRect();
      const room = document.documentElement.clientHeight;
      const [over, under] = [r.top - 14, room - r.bottom - 14];
      const h = el.offsetHeight;
      // Changes sides only when it has to
      if (up === undefined || (up ? over : under) < h) up = under < h && over > under;
      el.style.width = `${r.width}px`;
      el.style.left = `${r.left}px`;
      el.style.top = `${Math.max(8, Math.min(room - h - 8, up ? r.top - h - 6 : r.bottom + 6))}px`;
      el.dataset.side = up ? "top" : "bottom";
    };
    place();
    window.addEventListener("scroll", place, true);
    window.addEventListener("resize", place);
    return () => { window.removeEventListener("scroll", place, true); window.removeEventListener("resize", place); };
  }, [field, card, open]);
}

export function TimePicker({
  value, defaultValue = null, onChange, step = 15, min, max, hourCycle, locale: given, placeholder, label, hint, error, optional = false, size = "md",
  disabled = false, readOnly = false, name, required, className, ref, id: ownId, form, onKeyDown, onBlur, onClick, "aria-describedby": described, ...rest
}: TimePickerProps) {
  const auto = React.useId();
  const id = ownId ?? auto;
  const box = React.useRef<HTMLDivElement>(null);
  const input = React.useRef<HTMLInputElement>(null);
  const list = React.useRef<HTMLDivElement>(null);
  React.useImperativeHandle(ref, () => input.current!, []);

  const [time, setTime] = useControlled<string | null>(value, defaultValue);
  const [draft, setDraft] = React.useState<string | null>(null);
  const [open, setOpen] = React.useState(false);
  const [active, setActive] = React.useState(0);
  // The keys chose a row after typing, so Enter takes the row and not the text
  const [walked, setWalked] = React.useState(false);
  const shown = open && !disabled && !readOnly;
  const leaving = useLinger(shown);
  usePlace(box, list, shown);

  const locale = useLocale(given);
  const clock = React.useMemo(() => makeClock(locale, hourCycle), [locale, hourCycle]);
  const lowest = minutesOf(min) ?? 0;
  const top = minutesOf(max);
  const highest = top !== null && top >= lowest ? top : 1439;
  const inside = (m: number) => m >= lowest && m <= highest;
  const by = Number.isFinite(step) && step >= 1 ? Math.round(step) : 15;
  const times = Array.from({ length: Math.floor((highest - lowest) / by) + 1 }, (_, i) => lowest + i * by);
  const now = minutesOf(time);
  const at = Math.min(active, times.length - 1);
  /** The row at a time, or the next one after it */
  const rowOf = (m: number) => { const i = times.findIndex((t) => t >= m); return i < 0 ? times.length - 1 : i; };

  const centre = React.useRef(false);
  const scrollTo = (i: number, middle: boolean) => {
    const el = list.current;
    const row = el?.querySelectorAll<HTMLElement>("[role=option]")[i];
    if (!el || !row) return;
    const above = row.offsetTop - 4;
    const below = row.offsetTop + row.offsetHeight + 4 - el.clientHeight;
    if (middle) el.scrollTop = (above + below) / 2;
    else if (el.scrollTop > above) el.scrollTop = above;
    else if (el.scrollTop < below) el.scrollTop = below;
  };
  React.useLayoutEffect(() => { if (centre.current && shown) { centre.current = false; scrollTo(at, true); } });

  const show = (row?: number) => {
    const d = new Date();
    if (!shown) centre.current = true;
    setActive(row ?? rowOf(now ?? d.getHours() * 60 + d.getMinutes()));
    setWalked(false);
    setOpen(true);
  };
  const save = (m: number | null) => {
    setDraft(null);
    setWalked(false);
    const next = m === null ? null : text24(m);
    if (m === now) return;
    setTime(next);
    onChange?.(next);
  };
  /** Keeps what was typed if it is a time that is allowed, else goes back to the last good one. */
  const keep = () => {
    if (draft === null) return;
    const read = draft.trim() ? clock.read(draft, inside) : null;
    if (!draft.trim()) save(null);
    else if (read !== null && inside(read)) save(read);
    else setDraft(null);
  };
  const type = (typed: string) => {
    setDraft(typed);
    const read = clock.read(typed, inside);
    const row = read === null ? undefined : rowOf(read);
    if (!shown) show(row);
    else if (row !== undefined) { setActive(row); scrollTo(row, true); }
    setWalked(false);
  };
  const walk = (to: number) => {
    const row = Math.max(0, Math.min(times.length - 1, to));
    setActive(row);
    setWalked(true);
    scrollTo(row, false);
  };
  const pick = (i: number) => { save(times[i]); setOpen(false); };

  const onKey = (e: React.KeyboardEvent<HTMLInputElement>) => {
    onKeyDown?.(e);
    if (e.defaultPrevented || e.nativeEvent.isComposing || e.metaKey || e.ctrlKey || readOnly) return;
    const hour = Math.max(1, Math.round(60 / by));
    const steps: Record<string, number> = { ArrowDown: 1, ArrowUp: -1, ...(shown && { PageDown: hour, PageUp: -hour }) };
    if (e.key in steps) { e.preventDefault(); if (shown) walk(at + steps[e.key]); else show(); }
    else if (e.key === "Enter" && (shown || draft !== null)) {
      e.preventDefault();
      if (shown && (walked || draft === null)) pick(at);
      else { keep(); setOpen(false); }
    } else if (e.key === "Escape" && (shown || draft !== null)) {
      e.preventDefault();
      e.stopPropagation();
      if (shown) setOpen(false); else setDraft(null);
    }
  };

  React.useEffect(() => {
    if (!shown) return;
    const outside = (e: Event) => { const n = e.target as Node; if (!box.current?.contains(n) && !list.current?.contains(n)) setOpen(false); };
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, [shown]);
  const reset = React.useRef(() => {});
  React.useEffect(() => { reset.current = () => { setDraft(null); if (value === undefined) setTime(defaultValue); }; });
  React.useEffect(() => {
    const onReset = (e: Event) => { if (e.target === input.current?.form && !e.defaultPrevented) reset.current(); };
    document.addEventListener("reset", onReset);
    return () => document.removeEventListener("reset", onReset);
  }, []);

  const note = error || hint;
  return (
    <div className={cx("ami ami-timep", className)} data-size={size}>
      <Base />
      <PanelStyle />
      <MotionStyle />
      <style href="ami-timep-1" precedence="ami">{css}</style>
      {(label || optional) && <div className="ami-timep__label"><label htmlFor={id} id={`${id}-label`}>{label}</label>{optional && <small>Optional</small>}</div>}
      <div ref={box} className="ami-timep__box">
        <input
          {...rest} ref={input} id={id} form={form} type="text" role="combobox" className="ami-input" autoComplete="off" spellCheck={false} disabled={disabled} readOnly={readOnly} required={required}
          value={draft ?? (now === null ? "" : clock.write(now))} placeholder={placeholder ?? clock.write(540)}
          aria-autocomplete="list" aria-expanded={shown} aria-controls={shown ? `${id}-list` : undefined} aria-activedescendant={shown ? `${id}-${at}` : undefined}
          aria-describedby={cx(described, note ? `${id}-note` : "") || undefined} aria-invalid={error ? true : undefined}
          onChange={(e) => type(e.target.value)} onKeyDown={onKey}
          onClick={(e) => { onClick?.(e); if (shown || readOnly) return; e.currentTarget.select(); show(); }}
          onBlur={(e) => { onBlur?.(e); keep(); setOpen(false); }}
        />
        {/* The keys open the list from the field, so this is for the pointer only */}
        <span className="ami-timep__toggle" aria-hidden="true" onPointerDown={(e) => { e.preventDefault(); if (disabled || readOnly) return; input.current?.focus(); if (shown) setOpen(false); else show(); }} onMouseDown={(e) => e.preventDefault()}>
          <Icon name="clock" />
        </span>
        {name && <input type="hidden" name={name} form={form} value={now === null ? "" : text24(now)} disabled={disabled} />}
      </div>
      {note && <p key={error ? "error" : "hint"} id={`${id}-note`} className="ami-timep__note ami-swap" data-bad={error ? "" : undefined}>{note}</p>}
      {(shown || leaving) && (
        <div
          ref={list} id={`${id}-list`} role="listbox" aria-label={rest["aria-label"] ?? (label ? undefined : "Times")} aria-labelledby={label && !rest["aria-label"] ? `${id}-label` : undefined}
          className="ami-pop ami-timep__list" data-leaving={leaving || undefined} inert={leaving} style={{ "--at": at } as React.CSSProperties} onMouseDown={(e) => e.preventDefault()}
        >
          <i className="ami-timep__glide" aria-hidden="true" />
          {times.map((t, i) => (
            <div key={t} id={`${id}-${i}`} role="option" aria-selected={t === now} onPointerMove={() => { if (i !== at) setActive(i); }} onClick={() => pick(i)}>
              {clock.write(t)}
              {t === now && <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path className="ami-draw" pathLength={1} d={ICONS.check} /></svg>}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

const css = `
.ami-timep { display: grid; gap: 6px; width: 100%; min-width: 0; --high: 36px; }
.ami-timep[data-size="sm"] { --high: 32px; }
.ami-timep[data-size="lg"] { --high: 40px; }
.ami-timep__label { display: flex; align-items: baseline; justify-content: space-between; gap: 12px; font-weight: 500; }
.ami-timep__label small { margin-left: auto; color: var(--muted); font-size: 12px; font-weight: 400; }
.ami-timep__box { position: relative; min-width: 0; }
.ami-timep__box > .ami-input { min-height: var(--high); padding-inline-end: 34px; text-overflow: ellipsis; transition: border-color 120ms, background-color 120ms; }
.ami-timep__box > .ami-input:focus-visible { border-color: var(--ink); outline: none; }
.ami-timep__box > .ami-input[aria-invalid="true"] { border-color: var(--bad); background: color-mix(in srgb, var(--bad) 4%, var(--surface)); }
.ami-timep__box > .ami-input:is(:disabled, :read-only) { border-color: var(--line); background: var(--fill); }
.ami-timep__box > .ami-input:disabled { color: var(--muted); }
.ami-timep__toggle { position: absolute; inset-block: 1px; inset-inline-end: 1px; display: grid; place-items: center; width: 34px; border-radius: 5px; color: var(--muted); cursor: pointer; }
.ami-timep__toggle:hover { color: var(--ink); }
.ami-timep__box > .ami-input:is(:disabled, :read-only) + .ami-timep__toggle { color: var(--muted); cursor: default; }
.ami-timep__note { color: var(--muted); font-size: 12px; overflow-wrap: anywhere; }
.ami-timep__note[data-bad] { color: var(--bad); }
.ami-timep__list { position: fixed; inset: auto; z-index: 50; max-height: min(264px, calc(100dvh - 16px)); margin: 0; padding: 4px; overflow: auto; overscroll-behavior: contain; border-radius: 8px; --row: 32px; --lift: -8px; animation: ami-timep-open 180ms var(--ease) backwards; scrollbar-width: thin; }
.ami-timep__list[data-side="top"] { --lift: 8px; }
.ami-timep__list[data-leaving] { animation: ami-timep-close 140ms ease-in forwards; }
@keyframes ami-timep-open { from { opacity: 0; transform: translateY(var(--lift)); } }
@keyframes ami-timep-close { to { opacity: 0; transform: translateY(var(--lift)); } }
.ami-timep__glide { position: absolute; top: 4px; left: 4px; right: 4px; height: var(--row); border-radius: 5px; background: var(--fill); transform: translateY(calc(var(--at) * var(--row))); transition: transform 180ms var(--ease); }
.ami-timep [role="option"] { position: relative; display: flex; align-items: center; justify-content: space-between; gap: 8px; height: var(--row); padding: 0 9px; white-space: nowrap; cursor: pointer; }
.ami-timep [aria-selected="true"] { font-weight: 500; }
@media (pointer: coarse) { .ami-timep { --high: 42px !important; } .ami-timep__list { --row: 40px; } }
`;
