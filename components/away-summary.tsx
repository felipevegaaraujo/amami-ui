"use client";

import * as React from "react";

/*
 * Away Summary: sits in a chat where you left off. What happened meanwhile, your decisions
 * first, one action per line; when you have seen it, it folds into a divider. MIT, amami-ui.
 */

export type AwayKind = "needs-you" | "failed" | "done";
export type AwayItem = {
  id: string;
  title: string;
  kind: AwayKind;
  /** One line on what happened */
  detail?: string;
  /** The button's label; false for none */
  action?: string | false;
};

export type AwaySummaryLabels = {
  title: string; needsYou: string; failed: string; done: string; decide: string; retry: string; open: string;
  showMore: string; showLess: string; gotIt: string; empty: string;
};

export type AwaySummaryProps = {
  /** When the person left */
  since: Date | number | string;
  items: AwayItem[];
  /** Return a promise and the button waits for it */
  onAction?: (id: string, item: AwayItem) => void | Promise<unknown>;
  onDismiss?: () => void;
  collapsed?: boolean;
  defaultCollapsed?: boolean;
  onCollapsedChange?: (collapsed: boolean) => void;
  /** Rows before "Show 3 more" */
  limit?: number;
  timeStyle?: "duration" | "clock";
  now?: Date | number;
  labels?: Partial<AwaySummaryLabels>;
  className?: string;
};

/* amami:shared core mark clock duration controlled panel icon motion morph roll */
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

const LABELS: AwaySummaryLabels = {
  title: "While you were away", needsYou: "Needs you", failed: "Failed", done: "Done", decide: "Decide", retry: "Retry", open: "Open",
  showMore: "more", showLess: "Show less", gotIt: "Got it", empty: "Nothing happened while you were gone.",
};
const ORDER: Record<AwayKind, number> = { "needs-you": 0, failed: 1, done: 2 };
const MARK: Record<AwayKind, MarkState> = { "needs-you": "waiting", failed: "failed", done: "done" };

export function AwaySummary({
  since, items, onAction, onDismiss, collapsed, defaultCollapsed = false, onCollapsedChange, limit = 5,
  timeStyle = "duration", now, labels, className,
}: AwaySummaryProps) {
  const id = React.useId();
  const words = { ...LABELS, ...labels };
  const root = React.useRef<HTMLElement>(null);
  const moveTo = React.useRef<string | null>(null);
  const [folded, setFolded] = useControlled(collapsed, defaultCollapsed, onCollapsedChange);
  useMorph(root);
  const [all, setAll] = React.useState(false);
  const [busy, setBusy] = React.useState<string[]>([]);
  // Rows keep the place they first had, so answering one doesn't move the others
  const [places] = React.useState(() => new Map(items.map((i) => [i.id, ORDER[i.kind]])));
  const clock = useClock(now === undefined, 30_000);
  const left = new Date(since).getTime();
  const gone = Number.isNaN(left) ? "" : timeStyle === "clock"
    ? `since ${new Date(left).toLocaleTimeString("en-GB", { hour: "numeric", minute: "2-digit" })}`
    : formatDuration(Math.floor(Math.max(0, +(now ?? clock) - left) / 60_000) * 60_000).replace(/ 0s$/, "").replace(/^0\.0s$/, "under a minute");

  const sorted = items.toSorted((a, b) => (places.get(a.id) ?? ORDER[a.kind]) - (places.get(b.id) ?? ORDER[b.kind]));
  const shown = all ? sorted : sorted.slice(0, Math.max(1, limit));
  const hidden = sorted.length - Math.max(1, limit);
  const need = items.filter((i) => i.kind === "needs-you").length;
  const facts = [
    need > 0 && [need, need === 1 ? "needs you" : "need you"] as const,
    ...(["failed", "done"] as const).map((k) => {
      const n = items.filter((i) => i.kind === k).length;
      return n > 0 && [n, words[k].toLowerCase()] as const;
    }),
  ].filter((x) => !!x);

  React.useEffect(() => {
    if (!moveTo.current) return;
    root.current?.querySelector<HTMLElement>(moveTo.current)?.focus();
    moveTo.current = null;
  }, [folded, all]);
  const fold = (next: boolean) => {
    moveTo.current = next ? ".ami-away__divider" : "[data-act], [data-ok]";
    setFolded(next);
  };

  const run = async (item: AwayItem) => {
    if (busy.includes(item.id)) return;
    const wait = onAction?.(item.id, item);
    if (!wait || typeof wait.then !== "function") return;
    setBusy((b) => [...b, item.id]);
    try { await wait; } catch { /* the row stays as it was, ready to try again */ } finally { setBusy((b) => b.filter((x) => x !== item.id)); }
  };

  if (folded) {
    return (
      <section ref={root} className={cx("ami ami-away", className)} aria-label={words.title}>
        <Base />
        <PanelStyle />
      <MotionStyle />
        <style href="ami-away-2" precedence="ami">{css}</style>
        <button type="button" className="ami-away__divider ami-swap" aria-expanded={false} onClick={() => fold(false)}>
          <span suppressHydrationWarning>{words.title}{gone && `, ${gone}`}</span>
          <Icon name="down" size={14} />
        </button>
      </section>
    );
  }
  return (
    <section
      ref={root} className={cx("ami ami-panel ami-away", className)} aria-labelledby={id}
      onKeyDown={(e) => { if (e.key === "Escape") { e.preventDefault(); fold(true); } }}
    >
      <Base />
      <PanelStyle />
      <MotionStyle />
      <style href="ami-away-2" precedence="ami">{css}</style>
      <header>
        <h3 id={id} suppressHydrationWarning>{words.title}{gone && <span>{gone}</span>}</h3>
        <p role="status">{facts.map(([n, word], i) => <React.Fragment key={word}>{i > 0 && ", "}<Roll text={`${n}`} /> {word}</React.Fragment>)}</p>
      </header>
      {items.length === 0 ? <p className="ami-away__empty">{words.empty}</p> : (
        <ul>
          {shown.map((item, i) => {
            const word = { "needs-you": words.needsYou, failed: words.failed, done: words.done }[item.kind];
            const label = item.action ?? { "needs-you": words.decide, failed: words.retry, done: words.open }[item.kind];
            const waiting = busy.includes(item.id);
            return (
              <li key={item.id} data-row={i} className={i >= Math.max(1, limit) ? "ami-in" : undefined} style={{ "--i": i - limit } as React.CSSProperties}>
                <span key={waiting ? "wait" : item.kind} className="ami-away__mark ami-pop-in" data-kind={waiting ? undefined : item.kind}><Mark state={waiting ? "running" : MARK[item.kind]} /></span>
                <div>
                  <b title={item.title}>{item.title}</b>
                  <p key={item.kind + item.detail} className="ami-swap" title={item.detail}><span data-kind={item.kind}>{word}</span>{item.detail && <span className="ami-sr">. </span>}{item.detail}</p>
                </div>
                {label && onAction && (
                  <button
                    type="button" className="ami-btn" data-act="" data-kind={item.kind === "needs-you" ? "primary" : undefined}
                    aria-disabled={waiting || undefined} aria-label={`${label}: ${item.title}`} onClick={() => run(item)}
                  >
                    <span>{label}</span>
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      )}
      <footer>
        {hidden > 0 && (
          <button
            type="button" className="ami-btn" data-kind="quiet" aria-expanded={all}
            onClick={() => { if (!all) moveTo.current = `[data-row="${Math.max(1, limit)}"] [data-act]`; setAll(!all); }}
          >
            {all ? words.showLess : `Show ${hidden} ${words.showMore}`}
          </button>
        )}
        <button type="button" className="ami-btn" data-ok="" onClick={() => { onDismiss?.(); fold(true); }}>{words.gotIt}</button>
      </footer>
    </section>
  );
}

const css = `
.ami-away { container-type: inline-size; width: 100%; max-width: 640px; }
.ami-away > header { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 0 14px; padding: 13px 16px 9px; }
.ami-away h3 { font-size: 14px; font-weight: 600; letter-spacing: -0.02em; }
.ami-away h3 span { margin-left: 9px; color: var(--muted); font-weight: 400; letter-spacing: 0; }
.ami-away > header p, .ami-away__empty { color: var(--muted); }
.ami-away__empty { padding: 4px 16px 12px; }
.ami-away li { display: grid; grid-template-columns: 14px minmax(0, 1fr) auto; align-items: center; gap: 12px; min-height: 56px; margin: 0 16px; border-top: 1px solid var(--line); }
.ami-away li > div { min-width: 0; line-height: 1.4; }
.ami-away li b { display: block; font-weight: 500; }
.ami-away li :is(b, p) { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ami-away li p { color: var(--muted); }
.ami-away li p span[data-kind] { margin-right: 8px; color: var(--ink); }
.ami-away li p span[data-kind="needs-you"] { color: var(--warn); }
.ami-away li p span[data-kind="failed"] { color: var(--bad); }
.ami-away li .ami-btn { min-width: 72px; max-width: 40cqw; }
.ami-away li .ami-btn span { overflow: hidden; text-overflow: ellipsis; }
.ami-away > footer { display: flex; gap: 8px; padding: 10px 16px 12px; border-top: 1px solid var(--line); }
.ami-away > footer [data-kind="quiet"] { margin-left: -12px; }
.ami-away > footer [data-ok] { margin-left: auto; }
.ami-away__divider { display: flex; align-items: center; gap: 8px; width: 100%; min-height: 32px; padding: 0; border: 0; border-radius: 6px; background: none; color: var(--muted); cursor: pointer; }
.ami-away__divider:hover { color: var(--ink); }
.ami-away__divider span { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ami-away__divider::before, .ami-away__divider::after { content: ""; flex: 1 1 12px; min-width: 12px; border-top: 1px solid var(--line); }
@container (max-width: 440px) {
  .ami-away li { padding: 9px 0; }
  .ami-away li p { display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; white-space: normal; }
}
.ami-away__mark { display: grid; }
.ami-away__mark[data-kind="needs-you"] > .ami-mark { animation: ami-away-breathe 2.6s ease-in-out infinite; }
@keyframes ami-away-breathe { 50% { opacity: 0.45; } }
`;
