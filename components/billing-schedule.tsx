"use client";

import * as React from "react";

/*
 * Billing Schedule: put together one phase of a contract. When it starts and how long it runs,
 * what is billed and how often, with the total and every invoice worked out live.
 * Self-contained; MIT, amami-ui.
 */

export type BillingRepeat = "once" | "month" | "quarter" | "year";
export type CatalogItem = { name: string; repeat: BillingRepeat; price: number };
export type ScheduleLine =
  | { id?: string; kind: "product"; name: string; repeat: BillingRepeat; price: number; /** When in each period it is billed */ billed?: "start" | "end" }
  | { id?: string; kind: "discount"; /** Off every product, 0 to 100 */ percent: number }
  | { id?: string; kind: "minimum"; /** The least the phase comes to */ amount: number };
export type Schedule = {
  phase: string;
  /** YYYY-MM-DD */
  start: string;
  /** Months */
  duration: number;
  lines: ScheduleLine[];
};

export type BillingScheduleProps = {
  title?: string;
  /** Starting name of the phase */
  phase?: string;
  /** Currency symbol */
  currency?: string;
  /** What Add product offers */
  catalog?: CatalogItem[];
  defaultLines?: ScheduleLine[];
  /** YYYY-MM-DD */
  defaultStart?: string;
  /** Months */
  defaultDuration?: number;
  /** After every change */
  onChange?: (schedule: Schedule) => void;
  className?: string;
};

/* amami:shared core panel icon motion roll morph */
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

const EVERY: Record<BillingRepeat, number> = { once: 0, month: 1, quarter: 3, year: 12 };
const REPEATS: Record<BillingRepeat, string> = { once: "Once", month: "Monthly", quarter: "Quarterly", year: "Yearly" };
const DURATIONS = [1, 3, 6, 12, 18, 24, 36];
const CATALOG: CatalogItem[] = [
  { name: "Set-up", repeat: "once", price: 2500 }, { name: "Platform licence", repeat: "month", price: 900 },
  { name: "Support", repeat: "quarter", price: 600 }, { name: "Training day", repeat: "once", price: 1200 },
];
const LINES: ScheduleLine[] = [{ kind: "product", ...CATALOG[0], billed: "start" }, { kind: "product", ...CATALOG[1], billed: "start" }];

/* Dates are plain days, counted in UTC so clock changes don't matter */
const stamp = (day: string) => Date.parse(`${day}T00:00:00Z`);
const isDay = (s: string) => /^\d{4}-\d\d-\d\d$/.test(s) && !Number.isNaN(stamp(s)) && new Date(stamp(s)).toISOString().slice(0, 10) === s;
/** n months after `day`, or that month's last day when it is shorter. Counted from the start, so January 31 bills on March 31. */
const monthsOn = (day: string, n: number) => {
  const [y, m, d] = day.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1 + n, Math.min(d, new Date(Date.UTC(y, m + n, 0)).getUTCDate()))).toISOString().slice(0, 10);
};
const dayBefore = (day: string) => new Date(stamp(day) - 86_400_000).toISOString().slice(0, 10);
const inWords = (day: string) => new Date(stamp(day)).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
type Plan = Omit<Schedule, "lines"> & { lines: (ScheduleLine & { id: string })[] };
const cents = (n: number) => (Number.isFinite(n) ? Math.max(0, Math.round(n * 100)) : 0);

/** The totals and invoices of a schedule, in cents, so they always add up. */
export function billingTotals({ start, duration, lines }: Schedule) {
  const months = Math.max(1, Math.round(duration) || 1);
  const end = dayBefore(monthsOn(start, months));
  const byDay = new Map<string, number>();
  let products = 0;
  for (const line of lines) {
    if (line.kind !== "product") continue;
    const every = EVERY[line.repeat] || months;
    for (let m = 0; m < months; m += every) {
      const close = dayBefore(monthsOn(start, m + every));
      const day = line.billed === "end" ? (close < end ? close : end) : monthsOn(start, m);
      products += cents(line.price);
      byDay.set(day, (byDay.get(day) ?? 0) + cents(line.price));
    }
  }
  const off = Math.min(100, lines.reduce((n, l) => n + (l.kind === "discount" && l.percent > 0 ? l.percent : 0), 0));
  const discount = Math.round((products * off) / 100);
  const least = Math.max(0, ...lines.map((l) => (l.kind === "minimum" ? cents(l.amount) : 0)));
  const topUp = Math.max(0, least - (products - discount));
  // Each invoice takes its share of the running discount, so cents never go missing
  let [before, given] = [0, 0];
  const invoices = [...byDay].sort(([a], [b]) => (a < b ? -1 : 1)).map(([day, sum]) => {
    before += sum;
    const share = Math.round((before * off) / 100) - given;
    given += share;
    return { day, amount: sum - share };
  });
  if (topUp) {
    const last = invoices.find((i) => i.day === end);
    if (last) last.amount += topUp;
    else invoices.push({ day: end, amount: topUp });
  }
  return { end, products, discount, topUp, total: products - discount + topUp, invoices: invoices.filter((i) => i.amount > 0) };
}

/** A number that keeps what is being typed and passes on every valid value. */
function Amount({ label, value, max, before, after, onChange }: { label: string; value: number; max?: number; before?: string; after?: string; onChange: (n: number) => void }) {
  const [text, setText] = React.useState<string | null>(null);
  const read = (s: string) => { const n = Number(s.replace(/,/g, "")); return s.trim() && Number.isFinite(n) && n >= 0 && n <= (max ?? 1e12) ? n : null; };
  return (
    <span className="ami-bill__amount">
      {before && <span aria-hidden="true">{before}</span>}
      <input
        className="ami-input" inputMode="decimal" aria-label={label} value={text ?? value.toLocaleString("en-US", { maximumFractionDigits: 2 })} aria-invalid={(text !== null && read(text) === null) || undefined}
        onChange={(e) => { setText(e.target.value); const n = read(e.target.value); if (n !== null && n !== value) onChange(n); }}
        onFocus={(e) => e.target.select()} onBlur={() => setText(null)} onKeyDown={(e) => { if (e.key === "Enter") { setText(null); e.currentTarget.select(); } }}
      />
      {after && <span aria-hidden="true">{after}</span>}
    </span>
  );
}

export function BillingSchedule({
  title = "Create a billing schedule", phase = "Build-out phase", currency = "$", catalog = CATALOG, defaultLines = LINES,
  defaultStart = "2026-01-01", defaultDuration = 12, onChange, className,
}: BillingScheduleProps) {
  const id = React.useId();
  const root = React.useRef<HTMLElement>(null);
  const table = React.useRef<HTMLDivElement>(null);
  useMorph(table);
  const made = React.useRef(defaultLines.length);
  const focusLine = React.useRef<string | null>(null);
  const [plan, setPlan] = React.useState<Plan>(() => ({
    phase, start: isDay(defaultStart) ? defaultStart : "2026-01-01", duration: defaultDuration, lines: defaultLines.map((l, i) => ({ ...l, id: l.id ?? `line-${i}` })),
  }));
  const sums = billingTotals(plan);
  const money = (n: number) => `${n < 0 ? "−" : ""}${currency}${(Math.abs(n) / 100).toLocaleString("en-US", { minimumFractionDigits: n % 100 ? 2 : 0, maximumFractionDigits: 2 })}`;

  React.useLayoutEffect(() => {
    if (focusLine.current === null) return;
    const rows = [...(root.current?.querySelectorAll<HTMLElement>("[data-line]") ?? [])];
    const row = rows.find((r) => r.dataset.line === focusLine.current);
    (row?.querySelector<HTMLElement>("input") ?? root.current?.querySelector<HTMLElement>("[data-add]"))?.focus();
    focusLine.current = null;
  });

  const update = (patch: Partial<Plan>) => { const next = { ...plan, ...patch }; setPlan(next); onChange?.(next); };
  const edit = (lineId: string, patch: object) => update({ lines: plan.lines.map((l) => (l.id === lineId ? { ...l, ...patch } : l)) });
  const add = (line: ScheduleLine) => { const lineId = `new-${++made.current}`; focusLine.current = lineId; update({ lines: [...plan.lines, { ...line, id: lineId }] }); };
  const remove = (at: number) => {
    const lines = plan.lines.filter((_, i) => i !== at);
    focusLine.current = lines[Math.min(at, lines.length - 1)]?.id ?? "";
    update({ lines });
  };
  const has = (kind: ScheduleLine["kind"]) => plan.lines.some((l) => l.kind === kind);
  const durations = [...new Set([...DURATIONS, plan.duration])].sort((a, b) => a - b);

  return (
    <section ref={root} className={cx("ami ami-panel ami-bill", className)} aria-labelledby={id}>
      <Base />
      <PanelStyle />
      <MotionStyle />
      <style href="ami-bill-2" precedence="ami">{css}</style>
      <header className="ami-head"><h3 id={id}>{title}</h3></header>
      <div className="ami-bill__fields">
        <label><span>Phase</span><input className="ami-input" value={plan.phase} onChange={(e) => update({ phase: e.target.value })} /></label>
        <label>
          <span>Starts</span>
          <input
            className="ami-input" type="date" defaultValue={plan.start} required
            onChange={(e) => { if (isDay(e.target.value) && e.target.value >= "1900") update({ start: e.target.value }); }} onBlur={(e) => { e.target.value = plan.start; }}
          />
        </label>
        <label>
          <span>Runs for</span>
          <select className="ami-input" value={plan.duration} onChange={(e) => update({ duration: Number(e.target.value) })}>
            {durations.map((n) => <option key={n} value={n}>{n === 1 ? "1 month" : `${n} months`}</option>)}
          </select>
        </label>
      </div>
      <div ref={table}>
      <table role="table" aria-label="What is billed">
        <thead role="rowgroup"><tr role="row"><th role="columnheader">Item</th><th role="columnheader">Repeats</th><th role="columnheader">Billed</th><th role="columnheader">Price</th><th role="columnheader"><span className="ami-sr">Remove</span></th></tr></thead>
        <tbody role="rowgroup">
          {plan.lines.map((l, i) => {
            const name = l.kind === "product" ? l.name : l.kind === "discount" ? "Discount" : "Minimum";
            return (
              <tr key={l.id} role="row" className={l.id.startsWith("new-") ? "ami-in" : undefined} data-line={l.id} data-kind={l.kind}>
                <td role="cell">{name}</td>
                {l.kind === "product" ? (
                  <>
                    <td role="cell">
                      <select className="ami-input" aria-label={`${name}, repeats`} value={l.repeat} onChange={(e) => edit(l.id, { repeat: e.target.value })}>
                        {Object.entries(REPEATS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                      </select>
                    </td>
                    <td role="cell">
                      <select className="ami-input" aria-label={`${name}, billed`} value={l.billed ?? "start"} onChange={(e) => edit(l.id, { billed: e.target.value })}>
                        <option value="start">At start</option><option value="end">At end</option>
                      </select>
                    </td>
                  </>
                ) : <td role="cell" colSpan={2}>{l.kind === "discount" ? "Off every item" : "The least this phase comes to"}</td>}
                <td role="cell">
                  {l.kind === "product" ? <Amount label={`${name}, price`} before={currency} value={l.price} onChange={(price) => edit(l.id, { price })} />
                    : l.kind === "discount" ? <Amount label="Discount, percent" after="%" max={100} value={l.percent} onChange={(percent) => edit(l.id, { percent })} />
                    : <Amount label="Minimum, amount" before={currency} value={l.amount} onChange={(amount) => edit(l.id, { amount })} />}
                </td>
                <td role="cell"><button type="button" className="ami-btn" data-kind="quiet" aria-label={`Remove ${name}`} onClick={() => remove(i)}><Icon name="x" /></button></td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {!plan.lines.length && <p className="ami-bill__none">Nothing is billed yet. Add a product to start.</p>}
      </div>
      <div className="ami-bill__add">
        {catalog.length > 0 && (
          <select className="ami-input" data-add="" aria-label="Add product" value="" onChange={(e) => { const item = catalog[Number(e.target.value)]; if (item) add({ kind: "product", billed: "start", ...item }); }}>
            <option value="" disabled>Add product</option>
            {catalog.map((c, i) => <option key={i} value={i}>{`${c.name}, ${currency}${c.price.toLocaleString("en-US")} ${REPEATS[c.repeat].toLowerCase()}`}</option>)}
          </select>
        )}
        {!has("discount") && <button type="button" className="ami-btn" data-kind="quiet" onClick={() => add({ kind: "discount", percent: 10 })}><Icon name="plus" size={14} />Discount</button>}
        {!has("minimum") && <button type="button" className="ami-btn" data-kind="quiet" onClick={() => add({ kind: "minimum", amount: Math.ceil(sums.total / 100_000) * 1000 || 1000 })}><Icon name="plus" size={14} />Minimum</button>}
      </div>
      <footer>
        <dl>
          <div><dt>{plan.phase || "Phase"}</dt><dd>{inWords(plan.start)} to <span key={sums.end} className="ami-bill__end ami-swap">{inWords(sums.end)}</span></dd></div>
          {(sums.discount > 0 || sums.topUp > 0) && <div><dt>Items</dt><dd>{money(sums.products)}</dd></div>}
          {sums.discount > 0 && <div><dt>Discount</dt><dd>{money(-sums.discount)}</dd></div>}
          {sums.topUp > 0 && <div><dt>Added to reach the minimum</dt><dd>{money(sums.topUp)}</dd></div>}
          <div data-total=""><dt>Total</dt><dd><span role="status"><Roll text={money(sums.total)} /></span></dd></div>
        </dl>
        {sums.invoices.length > 0 && (
          <details>
            <summary>{sums.invoices.length === 1 ? "1 invoice" : `${sums.invoices.length} invoices`}, the first on {inWords(sums.invoices[0].day)}</summary>
            <ol tabIndex={0} aria-label="Invoices">{sums.invoices.map((v) => <li key={v.day}><span>{inWords(v.day)}</span><span>{money(v.amount)}</span></li>)}</ol>
          </details>
        )}
      </footer>
    </section>
  );
}

const css = `
.ami-bill { max-width: 680px; container-type: inline-size; }
.ami-bill__fields { display: grid; grid-template-columns: minmax(0, 1fr) 160px 130px; gap: 12px; padding: 14px 16px 16px; }
.ami-bill__fields span { display: block; margin-bottom: 4px; color: var(--muted); font-size: 12px; }
.ami-bill .ami-input { min-width: 0; text-overflow: ellipsis; }
.ami-bill table { width: 100%; border-collapse: collapse; }
.ami-bill thead { border-block: 1px solid var(--line); }
.ami-bill th { padding: 7px 6px; color: var(--muted); font-size: 12px; font-weight: 400; text-align: left; }
.ami-bill td { padding: 6px; }
.ami-bill tbody tr { border-bottom: 1px solid var(--line); }
.ami-bill :is(th, td):first-child { padding-left: 16px; }
.ami-bill td:first-child { font-weight: 500; overflow-wrap: anywhere; }
.ami-bill td[colspan] { color: var(--muted); }
.ami-bill th:nth-child(2) { width: 142px; }
.ami-bill th:nth-child(3) { width: 126px; }
.ami-bill th:nth-child(4) { width: 122px; }
.ami-bill :is(th, td):last-child { width: 44px; padding: 0 8px 0 0; text-align: right; }
.ami-bill td .ami-btn { width: 32px; padding: 0; color: var(--muted); }
.ami-bill__amount { position: relative; display: block; }
.ami-bill__amount > span { position: absolute; top: 0; bottom: 0; display: flex; align-items: center; color: var(--muted); pointer-events: none; }
.ami-bill__amount > span:first-child { left: 10px; }
.ami-bill__amount > span:last-child { right: 10px; }
.ami-bill__amount input { text-align: right; }
.ami-bill__amount input:first-child { padding-right: 28px; }
.ami-bill__none { padding: 20px 16px; color: var(--muted); }
.ami-bill__add { display: flex; flex-wrap: wrap; gap: 6px; padding: 12px 16px; }
.ami-bill__add select { width: 150px; font-weight: 500; }
.ami-bill footer { padding: 12px 16px 14px; border-top: 1px solid var(--line); background: var(--bg); }
.ami-bill dl > div { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 0 16px; padding: 3px 0; }
.ami-bill__end { display: inline-block; }
.ami-bill dt { min-width: 0; color: var(--body); overflow-wrap: anywhere; }
.ami-bill [data-total] { align-items: baseline; margin-top: 4px; }
.ami-bill [data-total] dt { color: var(--ink); font-weight: 500; }
.ami-bill [data-total] dd { font-size: 20px; font-weight: 600; letter-spacing: -0.03em; }
.ami-bill summary { width: fit-content; margin-top: 6px; border-radius: 4px; color: var(--body); font-size: 12px; cursor: pointer; }
.ami-bill summary:hover { color: var(--ink); }
.ami-bill ol { max-height: 220px; margin-top: 6px; overflow-y: auto; font-size: 12px; }
.ami-bill ol li { display: flex; justify-content: space-between; padding: 5px 0; border-top: 1px solid var(--line); }
@container (max-width: 540px) {
  .ami-bill__fields { grid-template-columns: minmax(0, 1.35fr) minmax(0, 1fr); } .ami-bill__fields [type="date"] { padding-inline: 8px 6px; }
  .ami-bill select { padding-inline: 4px 0; }
  .ami-bill__fields label:first-child { grid-column: 1 / -1; }
  .ami-bill thead { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
  .ami-bill table, .ami-bill tbody { display: block; }
  .ami-bill table { position: relative; border-top: 1px solid var(--line); }
  .ami-bill tbody tr { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)) 36px; gap: 8px; align-items: center; padding: 10px 8px 12px 16px; }
  .ami-bill tbody tr > td:nth-child(n) { width: auto; padding: 0; }
  .ami-bill td:first-child { grid-column: 1 / 2; }
  .ami-bill tr > td:last-child { grid-area: 1 / 3; }
  .ami-bill tr[data-kind="product"] > td:nth-child(4), .ami-bill tr:not([data-kind="product"]) > td:nth-child(3) { grid-area: 1 / 2; }
  .ami-bill td[colspan] { grid-column: 1 / 3; }
}
`;
