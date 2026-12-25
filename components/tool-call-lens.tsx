"use client";

import * as React from "react";

/*
 * Tool Call Lens: every tool call as a bar over time, as tall as it took. Mark a stretch to read
 * its numbers against the usual ones and to hear what happened. Self-contained; MIT, amami-ui.
 */

export type ToolCallOutcome = "ok" | "slow" | "error" | "denied";
export type ToolCall = {
  /** When it ran, in ms */
  t: number;
  /** How long it took */
  ms: number;
  /** Slow or OK from `slowAfter` when left out */
  outcome?: ToolCallOutcome;
  tool?: string;
};
export type ToolCallNote = { from: number; to: number; text: string };
export type ToolCallRange = { id: string; label: string; long?: string };
export type ToolCallWindow = { from: number; to: number; calls: ToolCall[]; p50: number; p95: number; usualP95: number; errors: number };

export type ToolCallLensProps = {
  calls: ToolCall[];
  slowAfter?: number;
  title?: string;
  subtitle?: string;
  /** Who writes the explanation */
  agent?: string;
  /** The period shown; the first and last call when left out */
  start?: number;
  end?: number;
  /** p95 of the period before */
  previousP95?: number;
  /** Said when a marked window covers most of one */
  notes?: ToolCallNote[];
  explain?: (w: ToolCallWindow) => string | null;
  /** A window that opens by itself, once */
  intro?: { from: number; to: number };
  /** The switch. With the default ranges and no `range`, it cuts `calls` itself. */
  ranges?: ToolCallRange[];
  range?: string;
  onRangeChange?: (id: string) => void;
  timeZone?: string;
  className?: string;
};

/* amami:shared core controlled panel icon face motion seen roll chart charttip chartplot */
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

function ChartStyle() {
  return <style href="ami-chart-2" precedence="ami-base">{chartCss}</style>;
}

const chartCss = `
.ami-plot { container-type: inline-size; display: grid; grid-template-columns: auto minmax(0, 1fr); padding: 6px 5px 0 0; }
.ami-plot__y { display: grid; grid-template-rows: 100%; padding-right: 10px; color: var(--muted); font-size: 11px; text-align: right; }
.ami-plot__y span { position: relative; grid-area: 1 / 1; height: 0; line-height: 0; white-space: nowrap; }
:is(.ami-plot__y span, .ami-plot__area > hr) { transition: top 500ms var(--ease); }
.ami-plot__area { position: relative; grid-column: 2; min-width: 0; border-radius: 2px; touch-action: pan-y; }
.ami-plot__area > hr { position: absolute; left: 0; right: 0; height: 1px; margin: 0; border: 0; background: var(--line); }
.ami-plot__area > hr[data-zero] { background: var(--strong); }
.ami-plot__area > svg { position: absolute; inset: 0; width: 100%; height: 100%; overflow: visible; fill: none; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; pointer-events: none; }
.ami-plot__area > svg path { vector-effect: non-scaling-stroke; }
.ami-plot__guide { position: absolute; top: 0; bottom: 0; width: 1px; background: var(--strong); pointer-events: none; transition: left 160ms var(--ease); }
.ami-plot__dot { position: absolute; width: 12px; height: 12px; margin: -6px; border: 2px solid var(--surface); border-radius: 50%; pointer-events: none; transition: left 160ms var(--ease), top 160ms var(--ease); }
svg[data-easing] ~ .ami-plot__dot { transition: none; }
.ami-plot__none { position: absolute; inset: 0; display: grid; place-items: center; color: var(--muted); }
.ami-plot__x { position: relative; grid-column: 2; height: 24px; color: var(--muted); font-size: 11px; white-space: nowrap; }
.ami-plot__x span { position: absolute; top: 8px; line-height: 16px; transform: translateX(-50%); }
.ami-plot__x [data-edge] { min-width: max-content; text-align: center; transform: none; }
@container (max-width: 250px) { .ami-plot__x span:not([data-edge]) { display: none; } }
.ami-tip { position: absolute; z-index: 3; top: 0; left: 0; display: grid; gap: 3px; min-width: 120px; max-width: min(260px, 100%); padding: 8px 10px; border-radius: 8px; font-size: 12px; pointer-events: none; transition: left 160ms var(--ease), top 160ms var(--ease); animation: ami-tip 140ms var(--ease); }
@keyframes ami-tip { from { opacity: 0; } }
.ami-tip p { color: var(--muted); }
.ami-tip div { display: flex; align-items: center; gap: 7px; }
.ami-tip span { min-width: 0; overflow: hidden; color: var(--body); text-overflow: ellipsis; white-space: nowrap; }
.ami-tip b { margin-left: auto; padding-left: 10px; font-weight: 600; white-space: nowrap; }
.ami-legend { display: flex; flex-wrap: wrap; gap: 4px 16px; color: var(--body); font-size: 12px; }
.ami-legend li { display: flex; align-items: center; gap: 7px; min-width: 0; overflow-wrap: anywhere; }
:is(.ami-tip, .ami-legend) i { flex: none; width: 14px; height: 3px; border-radius: 2px; background: currentColor; }
:is(.ami-tip, .ami-legend) i[data-shape="dash"] { background: linear-gradient(90deg, currentColor 5px, transparent 5px 9px, currentColor 9px); }
:is(.ami-tip, .ami-legend) i[data-shape="box"] { width: 8px; height: 8px; }
`;
/* End of chart parts */

type ChartKey = { label: React.ReactNode; color: string; shape?: "line" | "dash" | "box" };

type ChartRow = Partial<ChartKey> & { label: React.ReactNode; value: React.ReactNode };

/** The readout. Sits beside `x` (0 to 1 across its parent), or centred on it when `under` a mark, and stays inside. */
function ChartTip({ x, title, rows, under }: { x: number; title: React.ReactNode; rows: ChartRow[]; under?: boolean }) {
  const ref = React.useRef<HTMLDivElement>(null);
  const placed = React.useRef(false);
  React.useLayoutEffect(() => {
    const el = ref.current;
    const room = el?.parentElement?.clientWidth ?? 0;
    if (!el || !room) return;
    const [at, wide] = [x * room, el.offsetWidth];
    const side = under ? at - wide / 2 : at + 14 + wide <= room ? at + 14 : at - 14 - wide >= 0 ? at - 14 - wide : null;
    const want = side ?? at - wide / 2;
    // It opens in place and glides from there
    if (!placed.current) el.style.transition = "none";
    // No room beside the point: go above the plot rather than over it
    el.style.top = side === null ? `${-6 - el.offsetHeight}px` : "0px";
    el.style.left = `${Math.max(0, Math.min(room - wide, want))}px`;
    if (!placed.current) { void el.offsetWidth; el.style.transition = ""; placed.current = true; }
  });
  return (
    <div ref={ref} className="ami-pop ami-tip" aria-hidden="true">
      <p>{title}</p>
      {rows.map((r, i) => (
        <div key={i}>{r.color && <i data-shape={r.shape ?? "line"} style={{ color: r.color }} />}<span>{r.label}</span><b>{r.value}</b></div>
      ))}
    </div>
  );
}

/** Round ticks that hold lo to hi, at most five of them. Keeps zero in unless told not to. */
function chartScale(lo: number, hi: number, zero = true) {
  let min = zero ? Math.min(0, lo) : lo;
  let max = zero ? Math.max(0, hi) : hi;
  if (!(max > min)) { max += zero ? 1 : Math.abs(max) * 0.1 || 1; min -= zero ? 0 : Math.abs(min) * 0.1 || 1; }
  const power = 10 ** (Math.floor(Math.log10((max - min) / 4)));
  const step = [1, 2, 2.5, 5, 10, 20].map((n) => n * power).find((s) => Math.ceil(max / s - 1e-9) - Math.floor(min / s + 1e-9) <= 4) ?? 25 * power;
  const from = Math.floor(min / step + 1e-9);
  const to = Math.ceil(max / step - 1e-9);
  const ticks = Array.from({ length: to - from + 1 }, (_, i) => +((from + i) * step).toPrecision(12));
  /** Distance from the top in percent */
  const y = (n: number) => 100 - ((n / step - from) / (to - from)) * 100;
  return { ticks, y };
}

/** Which point is being read, by pointer, touch or arrow keys. */
function useReader({ count, band, value, onChange }: { count: number; band?: boolean; value?: number | null; onChange?: (i: number | null) => void }) {
  const [inner, setInner] = React.useState<number | null>(null);
  const [keyed, setKeyed] = React.useState(false);
  const pressed = React.useRef(false);
  const held = value === undefined ? inner : value;
  const at = held !== null && held >= 0 && held < count ? held : null;
  const set = (next: number | null, byKey = false) => {
    setKeyed(byKey);
    if (next === at) return;
    setInner(next);
    onChange?.(next);
  };
  const point = (e: React.PointerEvent<HTMLElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    const part = (e.clientX - box.left) / (box.width || 1);
    set(Math.max(0, Math.min(count - 1, band ? Math.floor(part * count) : Math.round(part * (count - 1)))));
  };
  const bind = count === 0 ? {} : {
    tabIndex: 0,
    onPointerDown: (e: React.PointerEvent<HTMLElement>) => { pressed.current = true; point(e); },
    onPointerMove: point,
    onPointerLeave: (e: React.PointerEvent<HTMLElement>) => { pressed.current = false; if (e.pointerType !== "touch") set(null); },
    onFocus: (e: React.FocusEvent) => { if (e.target === e.currentTarget && !pressed.current) set(at ?? count - 1, true); pressed.current = false; },
    onBlur: () => set(null),
    onKeyDown: (e: React.KeyboardEvent) => {
      if (e.target !== e.currentTarget || e.metaKey || e.ctrlKey || e.altKey) return;
      const to: Record<string, number> = { ArrowLeft: Math.max(0, (at ?? count) - 1), ArrowRight: Math.min(count - 1, (at ?? -1) + 1), Home: 0, End: count - 1 };
      if (e.key === "Escape" && at !== null) { e.preventDefault(); e.stopPropagation(); set(null); }
      else if (e.key in to) { e.preventDefault(); set(to[e.key], true); }
    },
  };
  return { at, keyed, bind };
}

/** Value axis, hairline grid, the marks and the labels under them. */
function ChartPlot({ name, height, scale, format, under = [], reader, say, children }: {
  name: string; height: number; scale?: ReturnType<typeof chartScale>; format?: (n: number) => string;
  under?: { at: number; text: React.ReactNode }[]; reader?: ReturnType<typeof useReader>; say?: string; children?: React.ReactNode;
}) {
  return (
    <div className="ami-plot">
      <ChartStyle />
      {scale && format && <div className="ami-plot__y" style={{ height }} aria-hidden="true">{scale.ticks.map((t) => <span key={t} style={{ top: `${scale.y(t)}%` }}>{format(t)}</span>)}</div>}
      <div className="ami-plot__area" style={{ height }} role="group" aria-label={name} {...reader?.bind}>
        {scale && format && scale.ticks.map((t) => <hr key={t} aria-hidden="true" data-zero={t === 0 || undefined} style={{ top: `${scale.y(t)}%` }} />)}
        {children}
        {reader && <span className="ami-sr" aria-live="polite">{reader.keyed && reader.at !== null ? say : ""}</span>}
      </div>
      {under.length > 0 && (
        <div className="ami-plot__x" aria-hidden="true">
          {under.map((u, i) => i === 0 || i === under.length - 1
            // Centred on its mark where there is room, else flush with the plot's edge
            ? <span key={i} data-edge="" style={{ [u.at > 0.5 ? "right" : "left"]: 0, width: `${2 * Math.min(u.at, 1 - u.at) * 100}%` }}>{u.text}</span>
            : <span key={i} style={{ left: `${u.at * 100}%` }}>{u.text}</span>)}
        </div>
      )}
    </div>
  );
}
/* amami:end */

const HOUR = 3_600_000;
const RANGES: (ToolCallRange & { ms: number })[] = [
  { id: "24h", label: "24h", long: "Last 24 hours", ms: 24 * HOUR }, { id: "7d", label: "7d", long: "Last 7 days", ms: 168 * HOUR }, { id: "30d", label: "30d", long: "Last 30 days", ms: 720 * HOUR },
];
const KINDS: { id: ToolCallOutcome; label: string; icon: keyof typeof ICONS; color: string }[] = [
  { id: "ok", label: "OK", icon: "check", color: "var(--strong)" }, { id: "slow", label: "Slow", icon: "clock", color: "var(--warn)" },
  { id: "error", label: "Errors", icon: "x", color: "var(--bad)" }, { id: "denied", label: "Denied", icon: "lock", color: "var(--accent)" },
];
const span = (ms: number) => (ms < 999.5 ? `${Math.round(ms)}ms` : `${(ms / 1000).toFixed(ms < 9950 ? 1 : 0)}s`);
const rank = (sorted: number[], q: number) => (sorted.length ? sorted[Math.max(0, Math.ceil(q * sorted.length) - 1)] : 0);

/** Shows `text` letter by letter; all at once with reduced motion. */
function useTyped(text: string) {
  const [state, setState] = React.useState({ text: "", at: 0 });
  React.useEffect(() => {
    if (!text) return;
    if (!window.matchMedia || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return setState({ text, at: text.length });
    setState({ text, at: 0 });
    const from = performance.now() + 250;
    const timer = setInterval(() => {
      const at = Math.min(text.length, Math.max(0, Math.floor((performance.now() - from) / 16)));
      setState({ text, at });
      if (at >= text.length) clearInterval(timer);
    }, 32);
    return () => clearInterval(timer);
  }, [text]);
  const at = state.text === text ? state.at : 0;
  return { shown: text.slice(0, at), done: at >= text.length };
}

export function ToolCallLens({
  calls, slowAfter = 500, title = "Tool calls", subtitle, agent = "Agent", start, end, previousP95, notes = [], explain, intro, ranges = RANGES, range, onRangeChange, timeZone, className,
}: ToolCallLensProps) {
  const root = React.useRef<HTMLElement>(null);
  const plot = React.useRef<HTMLDivElement>(null);
  const [picked, setPicked] = useControlled(range, ranges[0]?.id ?? "", onRangeChange);
  const [win, setWin] = React.useState<{ from: number; to: number } | null>(null);
  const [dragging, setDragging] = React.useState(false);
  const [hidden, setHidden] = React.useState<ToolCallOutcome[]>([]);
  const [over, setOver] = React.useState<number | null>(null);
  const grip = React.useRef<{ kind: "new" | "from" | "to" | "move"; at: number; was: { from: number; to: number } } | null>(null);
  useSeen(root);

  const all = React.useMemo(() => calls
    .filter((c) => Number.isFinite(c.t) && Number.isFinite(c.ms))
    .map((c) => ({ ...c, ms: Math.max(0, c.ms), outcome: c.outcome ?? (c.ms >= slowAfter ? "slow" as const : "ok" as const) }))
    .sort((a, b) => a.t - b.t), [calls, slowAfter]);
  const cuts = ranges === RANGES && range === undefined ? RANGES.find((r) => r.id === picked)?.ms : undefined;
  const hi = end ?? all.at(-1)?.t ?? 0;
  const lo = start ?? (cuts ? hi - cuts : all[0]?.t ?? 0);
  const wide = Math.max(1, hi - lo);
  const seen = React.useMemo(() => all.filter((c) => c.t >= lo && c.t <= hi), [all, lo, hi]);
  const shown = React.useMemo(() => seen.filter((c) => !hidden.includes(c.outcome)), [seen, hidden]);
  const x = (t: number) => ((t - lo) / wide) * 100;
  const scale = chartScale(0, seen.reduce((m, c) => Math.max(m, c.ms), 0) || 1000);

  // Only while it fits the period
  const box = win && win.to > lo && win.from < hi ? { from: Math.max(lo, win.from), to: Math.min(hi, win.to) } : null;
  const read = React.useMemo(() => {
    const inside = box ? seen.filter((c) => c.t >= box.from && c.t <= box.to) : seen;
    const sorted = inside.map((c) => c.ms).sort((a, b) => a - b);
    // The usual: the middle p95 of 24 equal stretches outside the window
    const parts: number[][] = Array.from({ length: 24 }, () => []);
    if (box) for (const c of seen) if (c.t < box.from || c.t > box.to) parts[Math.min(23, Math.floor(((c.t - lo) / wide) * 24))].push(c.ms);
    const usual = parts.filter((p) => p.length).map((p) => rank(p.sort((a, b) => a - b), 0.95)).sort((a, b) => a - b);
    const by = (o: ToolCallOutcome) => inside.filter((c) => c.outcome === o).length;
    return { inside, p50: rank(sorted, 0.5), p95: rank(sorted, 0.95), usual: rank(usual, 0.5), n: { ok: by("ok"), slow: by("slow"), error: by("error"), denied: by("denied") } };
  }, [seen, box?.from, box?.to, lo, wide]); // eslint-disable-line react-hooks/exhaustive-deps -- box is new on every render

  // The intro window opens once the bars are in
  const opened = React.useRef(false);
  React.useEffect(() => {
    if (!intro || opened.current || !seen.length) return;
    const still = !window.matchMedia || window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const timer = setTimeout(() => { opened.current = true; setWin((w) => w ?? { from: intro.from, to: intro.to }); }, still ? 0 : 1300);
    return () => clearTimeout(timer);
  }, [intro?.from, intro?.to, seen.length > 0]); // eslint-disable-line react-hooks/exhaustive-deps

  const against = box ? read.usual : previousP95 ?? 0;
  const change = against > 0 && read.inside.length ? Math.round((read.p95 / against - 1) * 100) : null;
  const sayAbout = (): string => {
    if (!box) return "";
    if (!read.inside.length) return "No calls ran in this stretch.";
    const own = explain?.({ from: box.from, to: box.to, calls: read.inside, p50: read.p50, p95: read.p95, usualP95: read.usual, errors: read.n.error });
    if (own) return own;
    const note = notes.find((n) => Math.min(n.to, box.to) - Math.max(n.from, box.from) >= (n.to - n.from) * 0.6);
    if (note) return note.text;
    const wrong = read.inside.filter((c) => c.outcome === "error");
    const tools = new Map<string, number>();
    for (const c of wrong) if (c.tool) tools.set(c.tool, (tools.get(c.tool) ?? 0) + 1);
    const top = [...tools].sort((a, b) => b[1] - a[1])[0];
    const pace = read.usual > 0 && read.p95 > read.usual * 1.3 ? `Slower than usual: p95 is ${span(read.p95)}, normally ${span(read.usual)}.` : "Nothing unusual about the speed here.";
    return wrong.length ? `${pace} ${wrong.length} ${wrong.length === 1 ? "call" : "calls"} failed${top ? `, most often ${top[0]}` : ""}.` : pace;
  };
  const line = dragging ? "" : sayAbout();
  const typed = useTyped(line);

  const least = wide * 0.012;
  const timeAt = (clientX: number) => {
    const r = plot.current!.getBoundingClientRect();
    return lo + Math.min(1, Math.max(0, (clientX - r.left) / (r.width || 1))) * wide;
  };
  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 || !seen.length) return;
    const at = timeAt(e.clientX);
    const slack = (e.pointerType === "touch" ? 18 : 8) * (wide / (plot.current!.clientWidth || 1));
    const kind = box && Math.abs(at - box.from) < slack ? "from" : box && Math.abs(at - box.to) < slack ? "to" : box && at > box.from && at < box.to ? "move" : "new";
    grip.current = { kind, at, was: box ?? { from: at, to: at } };
    e.currentTarget.setPointerCapture?.(e.pointerId);
    setOver(null);
  };
  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const g = grip.current;
    const at = timeAt(e.clientX);
    if (!g) {
      const reach = 7 * (wide / (plot.current!.clientWidth || 1));
      let best: number | null = null;
      for (let i = 0; i < shown.length; i++) if (Math.abs(shown[i].t - at) < reach && (best === null || shown[i].ms > shown[best].ms)) best = i;
      return setOver(e.pointerType === "touch" ? null : best);
    }
    if (!dragging && Math.abs(at - g.at) < least) return;
    setDragging(true);
    if (g.kind === "new") setWin({ from: Math.min(g.at, at), to: Math.max(g.at, at) });
    else if (g.kind === "from") setWin({ from: Math.min(at, g.was.to - least), to: g.was.to });
    else if (g.kind === "to") setWin({ from: g.was.from, to: Math.max(at, g.was.from + least) });
    else {
      const by = Math.max(lo - g.was.from, Math.min(hi - g.was.to, at - g.at));
      setWin({ from: g.was.from + by, to: g.was.to + by });
    }
  };
  const onPointerUp = () => {
    // A plain click beside the window clears it
    if (grip.current?.kind === "new" && !dragging) setWin(null);
    grip.current = null;
    setDragging(false);
  };
  const clear = () => { setWin(null); plot.current?.focus(); };
  const onEdge = (e: React.KeyboardEvent, edge: "from" | "to") => {
    if (!box) return;
    if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); return clear(); }
    const by = wide * (e.shiftKey ? 0.05 : 0.01);
    const now = box[edge];
    const to = { ArrowLeft: now - by, ArrowDown: now - by, ArrowRight: now + by, ArrowUp: now + by, Home: edge === "from" ? lo : box.from + least, End: edge === "to" ? hi : box.to - least }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    setWin(edge === "from" ? { from: Math.max(lo, Math.min(box.to - least, to)), to: box.to } : { from: box.from, to: Math.min(hi, Math.max(box.from + least, to)) });
  };

  const stamp = (t: number, full = false) => new Date(t).toLocaleString("en-US", { timeZone, ...(full || wide > 48 * HOUR ? { month: "short", day: "numeric" } : {}), ...(full || wide <= 48 * HOUR ? { hour: "2-digit", minute: "2-digit", hourCycle: "h23" } : {}) });
  const bars = (kind: ToolCallOutcome) => shown.filter((c) => c.outcome === kind).map((c) => `M${x(c.t).toFixed(2)} 100V${Math.min(99, scale.y(c.ms)).toFixed(1)}`).join("");
  const thick = Math.max(1, Math.min(3, 420 / Math.max(1, seen.length)));
  const marks = KINDS.map((k) => <path key={k.id} d={bars(k.id)} style={{ stroke: k.color, strokeWidth: thick }} />);
  const tip = over !== null && !grip.current ? shown[over] : undefined;
  const id = React.useId();

  return (
    <section ref={root} className={cx("ami ami-panel ami-lens", className)} aria-label={title}>
      <Base />
      <PanelStyle />
      <MotionStyle />
      <style href="ami-lens-1" precedence="ami">{css}</style>
      <header className="ami-head">
        <h3>{title}</h3>
        {subtitle && <span className="ami-lens__sub">{subtitle}</span>}
        {ranges.length > 1 && (
          <span className="ami-head__end">
            <span className="ami-seg" role="radiogroup" aria-label="Period">
              {ranges.map((r, i) => (
                <button
                  key={r.id} type="button" role="radio" aria-checked={r.id === picked} aria-label={r.long ? `${r.label}, ${r.long}` : undefined} tabIndex={r.id === picked ? 0 : -1} onClick={() => { setPicked(r.id); setWin(null); setOver(null); }}
                  onKeyDown={(e) => {
                    const by = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
                    if (!by) return;
                    e.preventDefault();
                    const n = (i + by + ranges.length) % ranges.length;
                    setPicked(ranges[n].id);
                    setWin(null);
                    (e.currentTarget.parentElement?.children[n] as HTMLElement | undefined)?.focus();
                  }}
                >{r.label}</button>
              ))}
            </span>
          </span>
        )}
      </header>
      <div className="ami-lens__top">
        <div>
          <p className="ami-lens__when" suppressHydrationWarning>{box ? `p95, ${stamp(box.from, true)} to ${stamp(box.to, true)}` : "p95 of the whole period"}</p>
          <p className="ami-lens__big">
            <b><Roll text={read.inside.length ? span(read.p95) : "0ms"} /></b>
            {change !== null && <span data-way={change > 0 ? "up" : change < 0 ? "down" : undefined}><Roll text={`${change > 0 ? "+" : ""}${change}%`} /> against {box && "the usual "}{span(against)}{!box && " before"}</span>}
          </p>
        </div>
        <dl className="ami-lens__stats">
          <div><dt>Calls</dt><dd><Roll text={read.inside.length.toLocaleString("en-US")} /></dd></div>
          <div><dt>Median</dt><dd><Roll text={span(read.p50)} /></dd></div>
          <div><dt>Failed</dt><dd><Roll text={`${read.inside.length ? +((read.n.error / read.inside.length) * 100).toFixed(1) : 0}%`} /></dd></div>
        </dl>
      </div>
      <div className="ami-lens__chart">
        <ChartPlot name={`${title} over time`} height={176} scale={scale} format={(n) => (n === 0 ? "0" : span(n))} under={seen.length ? [0, 0.25, 0.5, 0.75, 1].map((at) => ({ at, text: <span suppressHydrationWarning>{stamp(lo + at * wide)}</span> })) : []}>
          {!seen.length && <span className="ami-plot__none">Calls show up here as they run.</span>}
          <svg key={`${picked}`} className="ami-wipe" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
            <defs><clipPath id={`${id}-w`}><rect x={box ? x(box.from) : 0} y="-5" width={box ? x(box.to) - x(box.from) : 100} height="110" /></clipPath></defs>
            {box && <g opacity="0.28">{marks}</g>}
            <g clipPath={`url(#${id}-w)`}>{marks}</g>
          </svg>
          {seen.length > 0 && (
            <div
              ref={plot} className="ami-lens__area" role="group" tabIndex={0} data-drag={dragging || undefined}
              aria-label={`${seen.length} calls, p95 ${span(read.p95)}, ${read.n.error} errors. Press Enter to mark a stretch of time`}
              onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerUp} onPointerCancel={onPointerUp} onPointerLeave={() => setOver(null)}
              onKeyDown={(e) => {
                if (e.target !== e.currentTarget) return;
                if (e.key === "Enter") {
                  e.preventDefault();
                  if (!box) setWin({ from: lo + wide * 0.4, to: lo + wide * 0.6 });
                  requestAnimationFrame(() => plot.current?.querySelector<HTMLElement>("[role=slider]")?.focus());
                } else if (e.key === "Escape" && box) { e.preventDefault(); clear(); }
              }}
            >
              {box && <span className="ami-lens__win" style={{ left: `${x(box.from)}%`, width: `${x(box.to) - x(box.from)}%` }} />}
              {box && (["from", "to"] as const).map((edge) => (
                <span
                  key={edge} role="slider" tabIndex={0} className="ami-lens__edge" aria-label={edge === "from" ? "Start of the window" : "End of the window"} style={{ left: `${x(box[edge])}%` }}
                  aria-valuemin={Math.round(edge === "from" ? lo : box.from)} aria-valuemax={Math.round(edge === "from" ? box.to : hi)} aria-valuenow={Math.round(box[edge])} aria-valuetext={stamp(box[edge], true)} suppressHydrationWarning
                  onKeyDown={(e) => onEdge(e, edge)}
                />
              ))}
              {tip && <ChartTip x={x(tip.t) / 100} title={stamp(tip.t, true)} rows={[{ label: tip.tool ?? "Call", value: span(tip.ms), color: KINDS.find((k) => k.id === tip.outcome)!.color, shape: "box" }, { label: "Result", value: { ok: "OK", slow: "Slow", error: "Error", denied: "Denied" }[tip.outcome] }]} />}
            </div>
          )}
        </ChartPlot>
      </div>
      <div className="ami-lens__tags" role="group" aria-label="Results shown">
        {KINDS.map((k) => (
          <button key={k.id} type="button" aria-pressed={!hidden.includes(k.id)} onClick={() => { setOver(null); setHidden(hidden.includes(k.id) ? hidden.filter((h) => h !== k.id) : [...hidden, k.id]); }}>
            <i style={{ background: k.color }} /><Icon name={k.icon} size={12} />{k.label} <Roll text={`${read.n[k.id]}`} />
          </button>
        ))}
      </div>
      <div className="ami-lens__say" data-busy={(!!line && !typed.done) || undefined}>
        <Face name={agent} />
        <p aria-hidden="true">{line ? typed.shown : dragging ? "Let go to hear what happened." : "Drag across the chart to ask about a stretch of time."}</p>
        <span className="ami-sr" role="status">{line && typed.done ? line : ""}</span>
        {box && <button type="button" className="ami-btn" data-kind="quiet" onClick={clear}>Clear</button>}
      </div>
    </section>
  );
}

const css = `
.ami-lens { container-type: inline-size; }
.ami-lens__top { display: flex; flex-wrap: wrap; align-items: flex-end; gap: 12px 32px; padding: 14px 16px 4px; }
.ami-lens__top > div { flex: 1 1 260px; min-width: 0; }
.ami-lens__when { color: var(--muted); font-size: 12px; }
.ami-lens__big { display: flex; flex-wrap: wrap; align-items: baseline; gap: 0 10px; }
.ami-lens__big > b { font-size: 28px; font-weight: 600; letter-spacing: -0.04em; line-height: 1.25; }
.ami-lens__big > span { color: var(--muted); font-size: 12px; }
.ami-lens__big > [data-way] > .ami-roll { font-weight: 500; }
.ami-lens__big > [data-way="up"] > .ami-roll { color: var(--bad); }
.ami-lens__big > [data-way="down"] > .ami-roll { color: var(--good); }
.ami-lens__stats { display: flex; gap: 24px; }
.ami-lens__stats > div { min-width: 52px; }
.ami-lens__stats dt { color: var(--muted); font-size: 12px; }
.ami-lens__stats dd { font-weight: 500; }
.ami-lens__chart { padding: 10px 11px 0 16px; }
.ami-lens .ami-plot__area > svg { stroke-linecap: butt; }
.ami-lens__area { position: absolute; inset: 0; cursor: crosshair; touch-action: pan-y; border-radius: 2px; }
.ami-lens__win { position: absolute; top: 0; bottom: 0; background: color-mix(in srgb, var(--accent) 8%, transparent); cursor: grab; }
.ami-lens__area[data-drag], .ami-lens__area[data-drag] .ami-lens__win { cursor: grabbing; }
.ami-lens__edge { position: absolute; top: 0; bottom: 0; width: 16px; margin-left: -8px; cursor: ew-resize; }
.ami-lens__edge::before { content: ""; position: absolute; left: 7px; top: 0; bottom: 0; width: 1.5px; background: var(--accent); }
.ami-lens__edge::after { content: ""; position: absolute; left: 4px; top: calc(50% - 11px); width: 8px; height: 22px; border: 1.5px solid var(--accent); border-radius: 4px; background: var(--surface); transition: transform 160ms var(--ease); }
.ami-lens__edge:is(:hover, :focus-visible)::after, .ami-lens__area[data-drag] .ami-lens__edge::after { transform: scale(1.25); }
.ami-lens .ami-lens__edge:focus-visible { outline: none; }
.ami-lens .ami-lens__edge:focus-visible::after { background: var(--accent); outline: 2px solid var(--accent); outline-offset: 2px; }
.ami-lens__tags { display: flex; flex-wrap: wrap; gap: 6px; padding: 10px 16px 12px; }
.ami-lens__tags button { display: inline-flex; align-items: center; gap: 5px; min-height: 26px; padding: 0 9px; border: 1px solid var(--line); border-radius: 6px; background: var(--surface); font-size: 12px; cursor: pointer; }
.ami-lens__tags button:hover { border-color: var(--strong); }
.ami-lens__tags button > i { width: 3px; height: 12px; border-radius: 1px; }
.ami-lens__tags button[aria-pressed="false"] { border-style: dashed; background: none; color: var(--muted); text-decoration: line-through; }
.ami-lens__tags button[aria-pressed="false"] > i { background: var(--line) !important; }
.ami-lens__say { display: flex; align-items: center; gap: 10px; min-height: 60px; padding: 10px 10px 10px 16px; border-top: 1px solid var(--line); }
.ami-lens__say p { flex: 1; min-width: 0; max-height: 41px; color: var(--body); line-height: 20px; overflow: auto; }
.ami-lens__say .ami-face { transition: border-color 200ms; }
.ami-lens__say[data-busy] .ami-face { border-color: var(--accent); animation: ami-lens-write 500ms ease-in-out infinite alternate; }
@keyframes ami-lens-write { to { transform: scale(0.88); } }
@container (max-width: 420px) {
  .ami-lens__sub { display: none; }
  .ami-lens__stats { width: 100%; justify-content: space-between; }
  .ami-lens__say { min-height: 102px; }
  .ami-lens__say p { max-height: 82px; }
  .ami-lens .ami-plot__x > span:is(:nth-child(2), :nth-child(4)) { display: none; }
}
@media (pointer: coarse) { .ami-lens__tags button { min-height: 36px; } }
`;
