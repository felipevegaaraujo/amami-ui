"use client";

import * as React from "react";

/*
 * Date Range Picker: a period from a preset or two clicks in the calendar, and the period it is
 * compared with, both visible on the same days. Self-contained; MIT, amami-ui.
 */

/** Both days are part of the range */
export type DateRange = { start: Date; end: Date };
export type CompareMode = "off" | "previous" | "year";
export type DateRangePreset = { id: string; label: string; range: (today: Date) => DateRange };

export type DateRangePickerProps = {
  value?: DateRange;
  /** The last 30 days when left out */
  defaultValue?: DateRange;
  /** On Apply: the range, the one to compare with, and how that was chosen */
  onChange?: (range: DateRange, compare: DateRange | null, mode: CompareMode) => void;
  presets?: DateRangePreset[];
  /** Offer a comparison */
  compare?: boolean;
  defaultCompare?: CompareMode;
  /** 0 for Sunday, 1 for Monday */
  weekStartsOn?: 0 | 1;
  min?: Date;
  /** Today when left out */
  max?: Date;
  defaultOpen?: boolean;
  /** The day presets count from */
  today?: Date;
  className?: string;
};

/* amami:shared core motion width panel icon */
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
/* amami:end */

// Days are whole numbers since 1970, so adding and comparing never meets a clock change
const dayOf = (d: Date) => Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5);
const parts = (n: number) => { const d = new Date(n * 864e5); return { y: d.getUTCFullYear(), m: d.getUTCMonth(), d: d.getUTCDate() }; };
const dateOf = (n: number) => { const { y, m, d } = parts(n); return new Date(y, m, d); };
const monthOf = (n: number) => { const { y, m } = parts(n); return y * 12 + m; };
const firstOf = (month: number) => Math.round(Date.UTC(Math.floor(month / 12), ((month % 12) + 12) % 12, 1) / 864e5);
/** The same day some months away, or that month's last day */
const shift = (n: number, months: number) => { const to = monthOf(n) + months; return Math.min(firstOf(to) + parts(n).d - 1, firstOf(to + 1) - 1); };
const weekday = (n: number) => (((n + 4) % 7) + 7) % 7;
const say = (n: number, options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("en-US", { ...options, timeZone: "UTC" }).format(n * 864e5);

type Span = { from: number; to: number };
const spanOf = (r: DateRange): Span => { const [a, b] = [dayOf(r.start), dayOf(r.end)]; return { from: Math.min(a, b), to: Math.max(a, b) }; };
const rangeOf = (s: Span): DateRange => ({ start: dateOf(s.from), end: dateOf(s.to) });
const spanText = ({ from, to }: Span) => {
  const [a, b] = [parts(from), parts(to)];
  if (from === to) return say(from, { month: "short", day: "numeric", year: "numeric" });
  return `${say(from, { month: "short", day: "numeric", year: a.y === b.y ? undefined : "numeric" })} – ${say(to, { month: "short", day: "numeric", year: "numeric" })}`;
};

const back = (from: number, to = 0) => (today: Date) => rangeOf({ from: dayOf(today) - from, to: dayOf(today) - to });
const PRESETS: DateRangePreset[] = [
  { id: "today", label: "Today", range: back(0) },
  { id: "yesterday", label: "Yesterday", range: back(1, 1) },
  { id: "7", label: "Last 7 days", range: back(6) },
  { id: "30", label: "Last 30 days", range: back(29) },
  { id: "90", label: "Last 90 days", range: back(89) },
  { id: "month", label: "This month", range: (t) => rangeOf({ from: firstOf(monthOf(dayOf(t))), to: dayOf(t) }) },
  { id: "last-month", label: "Last month", range: (t) => rangeOf({ from: firstOf(monthOf(dayOf(t)) - 1), to: firstOf(monthOf(dayOf(t))) - 1 }) },
  { id: "year", label: "Year to date", range: (t) => rangeOf({ from: firstOf(t.getFullYear() * 12), to: dayOf(t) }) },
];
const MODES: Array<[CompareMode, string]> = [["off", "Off"], ["previous", "Previous period"], ["year", "Previous year"]];

const compareSpan = (s: Span, mode: CompareMode): Span | null =>
  mode === "off" ? null : mode === "year" ? { from: shift(s.from, -12), to: shift(s.to, -12) } : { from: s.from - (s.to - s.from + 1), to: s.from - 1 };

export function DateRangePicker({
  value, defaultValue, onChange, presets = PRESETS, compare = true, defaultCompare = "previous", weekStartsOn = 1, min, max, defaultOpen = false, today, className,
}: DateRangePickerProps) {
  const id = React.useId();
  const root = React.useRef<HTMLDivElement>(null);
  const trigger = React.useRef<HTMLButtonElement>(null);
  const [mounted] = React.useState(() => new Date());
  const now = dayOf(today ?? mounted);
  const last = max ? dayOf(max) : now;
  const first = min ? dayOf(min) : -Infinity;
  const [inner, setInner] = React.useState<Span>(() => (defaultValue ? spanOf(defaultValue) : { from: now - 29, to: now }));
  const kept = value ? spanOf(value) : inner;
  const [keptMode, setKeptMode] = React.useState<CompareMode>(compare ? defaultCompare : "off");
  const [open, setOpen] = React.useState(defaultOpen);
  // What the open panel holds until Apply
  const [draft, setDraft] = React.useState(kept);
  const [mode, setMode] = React.useState(keptMode);
  const [anchor, setAnchor] = React.useState<number | null>(null);
  const [probe, setProbe] = React.useState<number | null>(null);
  const [cursor, setCursor] = React.useState(kept.to);
  const [view, setView] = React.useState({ month: monthOf(kept.to), way: 0 });
  const wanted = React.useRef(false);

  const presetOf = (s: Span) => presets.find((p) => { const r = spanOf(p.range(dateOf(now))); return r.from === s.from && r.to === s.to; });
  const show = () => {
    setDraft(kept); setMode(keptMode); setAnchor(null); setProbe(null); setCursor(kept.to);
    setView({ month: monthOf(kept.to), way: 0 });
    wanted.current = true;
    setOpen(true);
  };
  const hide = (refocus = true) => { if (refocus) trigger.current?.focus(); setOpen(false); };
  const apply = () => {
    if (anchor !== null) return;
    setInner(draft); setKeptMode(mode);
    const other = compareSpan(draft, mode);
    onChange?.(rangeOf(draft), other && rangeOf(other), mode);
    hide();
  };

  React.useEffect(() => {
    if (!open) return;
    const outside = (e: Event) => { if (!root.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("focusin", outside);
    return () => { document.removeEventListener("pointerdown", outside); document.removeEventListener("focusin", outside); };
  }, [open]);
  React.useEffect(() => {
    if (!wanted.current) return;
    wanted.current = false;
    root.current?.querySelector<HTMLElement>(`[data-day="${cursor}"]`)?.focus();
  });

  const span: Span = anchor === null ? draft : { from: Math.min(anchor, probe ?? anchor), to: Math.max(anchor, probe ?? anchor) };
  const other = compareSpan(span, mode);
  const kept2 = compareSpan(kept, keptMode);
  const preset = presetOf(kept);

  return (
    <div ref={root} className={cx("ami ami-range", className)} onKeyDown={(e) => { if (e.key === "Escape" && open) { e.preventDefault(); e.stopPropagation(); hide(); } }}>
      <Base />
      <PanelStyle />
      <MotionStyle />
      <style href="ami-range-1" precedence="ami">{css}</style>
      <button ref={trigger} type="button" className="ami-btn" aria-haspopup="dialog" aria-expanded={open} aria-controls={open ? `${id}-pop` : undefined} onClick={() => (open ? hide() : show())} suppressHydrationWarning>
        <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M2.5 4h11v9.5h-11zM2.5 7h11M5.5 2.5V5M10.5 2.5V5" /></svg>
        <span key={`${kept.from}-${kept.to}`} className="ami-swap" suppressHydrationWarning>{preset?.label ?? spanText(kept)}</span>
        {kept2 && <span key={keptMode} className="ami-range__vs ami-swap">vs {keptMode === "year" ? "previous year" : "previous period"}</span>}
        <Icon name="down" size={12} />
      </button>
      {open && (
        <Panel
          {...{ id: `${id}-pop`, root, presets, draft, anchor, probe, span, other, mode, compare, cursor, view, now, first, last, weekStartsOn }}
          onMode={setMode} onCancel={() => hide()} onApply={apply} onProbe={setProbe}
          onView={(month, way) => setView({ month, way })}
          onPreset={(s) => { setDraft(s); setAnchor(null); setProbe(null); setCursor(s.to); setView((v) => ({ month: monthOf(s.to), way: Math.sign(monthOf(s.to) - v.month) })); }}
          onMove={(n, month) => {
            wanted.current = true;
            setCursor(n); setProbe(n);
            if (month !== view.month) setView({ month, way: Math.sign(month - view.month) });
          }}
          onPick={(n) => {
            setCursor(n); setProbe(n);
            if (anchor === null) return setAnchor(n);
            setDraft({ from: Math.min(anchor, n), to: Math.max(anchor, n) });
            setAnchor(null);
          }}
        />
      )}
    </div>
  );
}

function Panel({ id, root, presets, draft, anchor, span, other, mode, compare, cursor, view, now, first, last, weekStartsOn, onMode, onCancel, onApply, onProbe, onView, onPreset, onMove, onPick }: {
  id: string; root: React.RefObject<HTMLDivElement | null>; presets: DateRangePreset[]; draft: Span; anchor: number | null; span: Span; other: Span | null; mode: CompareMode; compare: boolean;
  cursor: number; view: { month: number; way: number }; now: number; first: number; last: number; weekStartsOn: 0 | 1;
  onMode: (m: CompareMode) => void; onCancel: () => void; onApply: () => void; onProbe: (n: number) => void; onView: (month: number, way: number) => void;
  onPreset: (s: Span) => void; onMove: (n: number, month: number) => void; onPick: (n: number) => void;
}) {
  const pop = React.useRef<HTMLDivElement>(null);
  const width = useWidth(pop);
  // Slides left when the panel would leave the window on the right
  React.useLayoutEffect(() => {
    const el = pop.current;
    const box = root.current?.getBoundingClientRect();
    if (el && box) el.style.left = `${Math.max(16 - box.left, Math.min(0, document.documentElement.clientWidth - 16 - box.left - el.offsetWidth))}px`;
  }, [width, root]);
  // On narrow panels the presets scroll sideways
  React.useLayoutEffect(() => {
    const on = pop.current?.querySelector<HTMLElement>(".ami-range__presets [aria-pressed='true']");
    if (on) on.parentElement!.scrollLeft = on.offsetLeft - (on.parentElement!.clientWidth - on.offsetWidth) / 2;
  }, [width]);
  const months = width > 0 && width < 600 ? [view.month] : [view.month - 1, view.month];
  const lastMonth = monthOf(last);
  const firstMonth = first === -Infinity ? -Infinity : monthOf(first);
  const inView = months.includes(monthOf(cursor));
  const stop = inView ? cursor : Math.max(first, Math.min(last, firstOf(view.month)));
  const go = (n: number) => {
    const to = Math.max(first, Math.min(last, n));
    const m = monthOf(to);
    onMove(to, m > view.month ? m : m < months[0] ? m + months.length - 1 : view.month);
  };
  const onKey = (e: React.KeyboardEvent) => {
    const n = Number((e.target as HTMLElement).dataset.day);
    if (!Number.isFinite(n)) return;
    const inWeek = (weekday(n) - weekStartsOn + 7) % 7;
    const to = ({ ArrowLeft: n - 1, ArrowRight: n + 1, ArrowUp: n - 7, ArrowDown: n + 7, PageUp: shift(n, -1), PageDown: shift(n, 1), Home: n - inWeek, End: n + 6 - inWeek } as Record<string, number>)[e.key];
    if (to === undefined) return;
    e.preventDefault();
    go(to);
  };
  const names = months.map((m) => say(firstOf(m), { month: "long", year: "numeric" }));
  const length = span.to - span.from + 1;

  return (
    <div ref={pop} id={id} role="dialog" aria-label="Choose a period" className="ami-pop ami-range__pop">
      <div className="ami-range__presets" role="group" aria-label="Presets">
        {presets.map((p) => {
          const s = spanOf(p.range(dateOf(now)));
          const cut = { from: Math.max(first, s.from), to: Math.min(last, s.to) };
          return <button key={p.id} type="button" aria-pressed={anchor === null && cut.from === draft.from && cut.to === draft.to} disabled={cut.from > cut.to} onClick={() => onPreset(cut)}>{p.label}</button>;
        })}
      </div>
      <div className="ami-range__cal">
        <button type="button" className="ami-range__nav" aria-label="Previous month" disabled={months[0] <= firstMonth} onClick={() => onView(view.month - 1, -1)}><Icon name="left" /></button>
        <button type="button" className="ami-range__nav" data-next="" aria-label="Next month" disabled={view.month >= lastMonth} onClick={() => onView(view.month + 1, 1)}><Icon name="right" /></button>
        <span className="ami-sr" aria-live="polite">{names.join(" and ")}</span>
        <div key={view.month} className="ami-range__months" style={{ "--way": view.way } as React.CSSProperties} onKeyDown={onKey}>
          {months.map((month, i) => {
            const start = firstOf(month);
            const days = firstOf(month + 1) - start;
            const lead = (weekday(start) - weekStartsOn + 7) % 7;
            return (
              <table key={month} role="grid" aria-label={names[i]}>
                <caption aria-hidden="true">{names[i]}</caption>
                <thead><tr>{[0, 1, 2, 3, 4, 5, 6].map((d) => { const day = 4 + ((d + weekStartsOn - weekday(4) + 7) % 7); return <th key={d} scope="col" abbr={say(day, { weekday: "long" })}>{say(day, { weekday: "short" }).slice(0, 2)}</th>; })}</tr></thead>
                <tbody>
                  {Array.from({ length: Math.ceil((lead + days) / 7) }, (_, w) => (
                    <tr key={w}>
                      {Array.from({ length: 7 }, (_, d) => {
                        const n = start + w * 7 + d - lead;
                        if (n < start || n >= start + days) return <td key={d} />;
                        const inside = n >= span.from && n <= span.to;
                        const beside = !inside && !!other && n >= other.from && n <= other.to;
                        const edge = beside ? [n === other!.from && "from", n === other!.to && "to"] : inside ? [n === span.from && "from", n === span.to && "to"] : [];
                        return (
                          <td key={d} aria-selected={inside} data-in={inside || undefined} data-vs={beside || undefined} data-draft={(inside && anchor !== null) || undefined} data-edge={edge.filter(Boolean).join(" ") || undefined}>
                            <button
                              type="button" data-day={n} tabIndex={n === stop ? 0 : -1} disabled={n < first || n > last} aria-current={n === now ? "date" : undefined}
                              aria-label={say(n, { weekday: "long", month: "long", day: "numeric", year: "numeric" })}
                              onPointerEnter={() => { if (anchor !== null) onProbe(n); }} onClick={() => onPick(n)}
                            >{parts(n).d}</button>
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            );
          })}
        </div>
      </div>
      <div className="ami-range__foot">
        {compare && (
          <div className="ami-range__compare" role="radiogroup" aria-label="Compare with">
            <span aria-hidden="true">Compare with</span>
            <span className="ami-seg">{MODES.map(([key, name], i) => (
              <button key={key} type="button" role="radio" aria-checked={mode === key} tabIndex={mode === key ? 0 : -1} onClick={() => onMode(key)}
                onKeyDown={(e) => {
                  const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
                  if (!step) return;
                  e.preventDefault();
                  onMode(MODES[(i + step + 3) % 3][0]);
                  (e.currentTarget.parentElement!.children[(i + step + 3) % 3] as HTMLElement).focus();
                }}>{name}</button>
            ))}</span>
          </div>
        )}
        <div className="ami-range__sum">
          <div role="status">
            {anchor !== null && span.from === span.to ? <p>{spanText(span)} <span>Pick the other end</span></p> : <p><i data-kind="in" />{spanText(span)} <span>{length} {length === 1 ? "day" : "days"}</span></p>}
            {other && <p key={mode} className="ami-swap"><i data-kind="vs" /><span>{spanText(other)}</span></p>}
          </div>
          <button type="button" className="ami-btn" onClick={onCancel}>Cancel</button>
          <button type="button" className="ami-btn" data-kind="primary" aria-disabled={anchor !== null || undefined} onClick={onApply}>Apply</button>
        </div>
      </div>
    </div>
  );
}

const css = `
.ami-range { position: relative; display: inline-block; max-width: 100%; }
.ami-range > .ami-btn { max-width: 100%; }
.ami-range > .ami-btn > span { overflow: hidden; text-overflow: ellipsis; }
.ami-range__vs { color: var(--muted); font-weight: 400; }
.ami-range__pop { position: absolute; z-index: 20; top: calc(100% + 6px); left: 0; display: grid; grid-template-columns: 140px minmax(0, 1fr); width: var(--ami-range-width, 664px); max-width: calc(100vw - 32px); container-type: inline-size; overflow: hidden; transform-origin: top left; animation: ami-range-open 200ms var(--ease) backwards; }
@keyframes ami-range-open { from { opacity: 0; transform: scale(0.96); } }
.ami-range__presets { display: flex; flex-direction: column; gap: 2px; padding: 12px 8px; border-right: 1px solid var(--line); }
.ami-range__presets button { min-height: 32px; padding: 0 10px; border: 0; border-radius: 6px; background: none; color: var(--body); text-align: left; white-space: nowrap; cursor: pointer; transition: background-color 160ms; }
.ami-range__presets button:hover { background: var(--fill); }
.ami-range__presets button[aria-pressed="true"] { background: var(--fill); color: var(--ink); font-weight: 500; }
.ami-range__presets button:disabled { opacity: 0.4; cursor: default; }
.ami-range__cal { position: relative; min-width: 0; padding: 12px 16px 14px; }
.ami-range__nav { position: absolute; z-index: 1; top: 12px; left: 16px; display: grid; place-items: center; width: 32px; height: 32px; padding: 0; border: 0; border-radius: 6px; background: none; cursor: pointer; }
.ami-range__nav[data-next] { left: auto; right: 16px; }
.ami-range__nav:hover { background: var(--fill); }
.ami-range__nav:disabled { opacity: 0.3; background: none; cursor: default; }
.ami-range__months { display: flex; gap: 24px; animation: ami-range-slide 260ms var(--ease) backwards; }
@keyframes ami-range-slide { from { opacity: calc(1 - var(--way) * var(--way)); transform: translateX(calc(var(--way) * 28px)); } }
.ami-range table { flex: 1 1 0; width: 100%; height: max-content; border-collapse: collapse; table-layout: fixed; }
.ami-range caption { height: 32px; font-weight: 600; line-height: 32px; letter-spacing: -0.02em; }
.ami-range th { height: 30px; padding: 0; color: var(--muted); font-size: 12px; font-weight: 400; }
.ami-range td { position: relative; height: 34px; padding: 1px 0; text-align: center; }
.ami-range td::before { content: ""; position: absolute; inset: 2px 0; transition: background-color 160ms; }
.ami-range td[data-in]::before { background: color-mix(in srgb, var(--accent) 16%, var(--surface)); }
.ami-range td[data-draft]::before { background: color-mix(in srgb, var(--accent) 8%, var(--surface)); }
.ami-range td[data-vs]::before { background: var(--fill); }
.ami-range td:is([data-edge~="from"], :first-child, :empty + td)::before { border-start-start-radius: 6px; border-end-start-radius: 6px; }
.ami-range td:is([data-edge~="to"], :last-child, :has(+ td:empty))::before { border-start-end-radius: 6px; border-end-end-radius: 6px; }
.ami-range td button { position: relative; width: 100%; height: 30px; padding: 0; border: 1px solid transparent; border-radius: 6px; background: none; cursor: pointer; }
.ami-range td button:hover { border-color: var(--strong); }
.ami-range td button:disabled { border-color: transparent; opacity: 0.4; cursor: default; }
.ami-range td button[aria-current]::after { content: ""; position: absolute; bottom: 3px; left: 50%; width: 4px; height: 4px; margin-left: -2px; border-radius: 50%; background: currentColor; }
.ami-range td[data-in][data-edge] button { background: var(--ink); color: var(--surface); }
.ami-range td[data-vs][data-edge] button { border-color: var(--strong); background: var(--surface); }
.ami-range__foot { grid-column: 1 / -1; border-top: 1px solid var(--line); }
.ami-range__compare { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 12px; padding: 8px 16px; color: var(--muted); }
.ami-range__sum { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; min-height: 64px; padding: 10px 16px; border-top: 1px solid var(--line); }
.ami-range__sum > div { flex: 1 1 220px; min-width: 0; font-weight: 500; }
.ami-range__sum p { display: flex; align-items: center; gap: 8px; }
.ami-range__sum p span { color: var(--muted); font-weight: 400; }
.ami-range__sum i { flex: none; width: 10px; height: 10px; border-radius: 3px; background: var(--ink); }
.ami-range__sum i[data-kind="vs"] { border: 1px solid var(--strong); background: var(--fill); }
@container (max-width: 599px) {
  .ami-range__presets { grid-column: 1 / -1; flex-direction: row; min-width: 0; padding: 8px 12px; border-right: 0; border-bottom: 1px solid var(--line); overflow-x: auto; }
  .ami-range__presets button { flex: none; }
  .ami-range__cal { grid-column: 1 / -1; padding: 12px; }
  .ami-range__nav { left: 12px; }
  .ami-range__nav[data-next] { right: 12px; }
  .ami-range__compare { padding: 8px 12px; }
  .ami-range__compare .ami-seg { flex: 1; }
  .ami-range__compare .ami-seg button { flex: 1 auto; padding: 0 6px; }
  .ami-range__sum { padding: 10px 12px; }
  .ami-range__sum > .ami-btn { flex: 1; }
}
@media (pointer: coarse) { .ami-range td { height: 44px; } .ami-range td button { height: 40px; } .ami-range__presets button { min-height: 40px; } }
`;
