"use client";

import * as React from "react";

/*
 * Agent Swimlane Card: a task several agents pass between them, as a two-line card that opens
 * into live lanes with every handoff drawn. Self-contained; MIT, amami-ui.
 */

export type LaneAgent = { id: string; name: string; color?: string };

/** Times in seconds into the run */
export type LaneStep = {
  id: string;
  /** Id of the agent who does it */
  agent: string;
  label: string;
  start: number;
  /** Without one it grows with the clock */
  end?: number;
  icon?: React.ReactNode;
  /** The step, or steps, that hand over to it */
  from?: string | string[];
};

export type LanePriority = "urgent" | "high" | "medium" | "low";

export type LaneMenuItem = { id: string; label: string; danger?: boolean; onSelect?: () => void };

export type AgentSwimlaneCardProps = {
  title: string;
  icon?: React.ReactNode;
  /** One lane each, the orchestrator first */
  agents: LaneAgent[];
  steps: LaneStep[];
  /** Seconds into the run */
  time?: number;
  /** The card counts on from `time` by itself */
  running?: boolean;
  /** 0 to 1; by default the share of planned work behind now */
  progress?: number;
  /** Seconds the lanes show at full width */
  span?: number;
  priority?: LanePriority;
  /** Shows the menu button */
  menu?: LaneMenuItem[];
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  className?: string;
};

/* amami:shared core mark clock controlled width series pick panel icon motion seen roll tick */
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

function useControlled<T>(value: T | undefined, initial: T, onChange?: (next: T) => void) {
  const [inner, setInner] = React.useState(initial);
  const set = (next: T) => {
    if (value === undefined) setInner(next);
    onChange?.(next);
  };
  return [value === undefined ? inner : value, set] as const;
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

// Six colours for telling things apart (agents, models, series). Fixed order, checked for
// colour-blind separation in both themes. Fills and lines only: text stays in --ink or --muted.
const seriesCss = `
.ami { --c1: #0070f3; --c2: #008573; --c3: #d98200; --c4: #eb367f; --c5: #7928ca; --c6: #5f8f00; --c0: #8f8f8f; }
:is(.dark, [data-theme="dark"]) .ami { --c1: #3291ff; --c2: #0f9482; --c3: #d98a1a; --c4: #eb367f; --c5: #9d5bd2; --c6: #7da32b; --c0: #7d7d7d; }
`;

function SeriesStyle() {
  return <style href="ami-series-2" precedence="ami-base">{seriesCss}</style>;
}

/** Colour for the i-th thing; a seventh and later share the neutral "other". */
const series = (i: number) => `var(--c${i >= 0 && i < 6 ? i + 1 : 0})`;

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

const tick = (ms: number) => {
  const s = +(ms / 1000).toFixed(1);
  return s < 60 ? `${s}s` : s < 3600 ? `${Math.floor(s / 60)}m${s % 60 ? ` ${s % 60}s` : ""}` : `${+(s / 3600).toFixed(1)}h`;
};
/* amami:end */

const PRIORITIES: LanePriority[] = ["low", "medium", "high", "urgent"];
const ROW = 38;
const stamp = (s: number) => `${s >= 3600 ? `${Math.floor(s / 3600)}:${String(Math.floor((s % 3600) / 60)).padStart(2, "0")}` : Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
const secs = (n?: number) => (Number.isFinite(n) ? Math.max(0, n!) : 0);

const STEPS = [0.1, 0.2, 0.5, 1, 2, 5, 10, 15, 30, 60, 120, 300, 600, 1200, 1800, 3600, 7200, 14400, 43200, 86400];
/** A round range that holds `ms`, cut into at most `most` steps: the axis trace-waterfall uses. */
function axis(ms: number, most = 5) {
  const step = (STEPS.find((s) => ms <= s * 1000 * most) ?? Math.ceil(ms / most / 864e5) * 86400) * 1000;
  const count = Math.max(1, Math.ceil(ms / step));
  return { range: step * count, ticks: Array.from({ length: count + 1 }, (_, i) => i * step) };
}
const Grid = ({ at, keys, now }: { at: string[]; keys: number[]; now?: string }) => (
  <span className="ami-card-lanes__grid" aria-hidden="true">
    {at.map((left, i) => <i key={keys[i]} style={{ left }} suppressHydrationWarning />)}
    {now !== undefined && <i data-now="" style={{ left: now }} suppressHydrationWarning />}
  </span>
);

function Menu({ items, title }: { items: LaneMenuItem[]; title: string }) {
  const [open, setOpen] = React.useState(false);
  const box = React.useRef<HTMLDivElement>(null);
  const button = React.useRef<HTMLButtonElement>(null);
  React.useEffect(() => {
    if (!open) return;
    box.current?.querySelector<HTMLElement>("[role=menuitem]")?.focus();
    const away = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("pointerdown", away);
    return () => document.removeEventListener("pointerdown", away);
  }, [open]);
  const close = () => {
    setOpen(false);
    button.current?.focus();
  };
  const onKeyDown = (e: React.KeyboardEvent) => {
    if (!open) return;
    if (e.key === "Tab") return setOpen(false);
    if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); return close(); }
    const all = [...box.current!.querySelectorAll<HTMLElement>("[role=menuitem]")];
    const at = all.indexOf(document.activeElement as HTMLElement);
    const to = { ArrowDown: (at + 1) % all.length, ArrowUp: (at - 1 + all.length) % all.length, Home: 0, End: all.length - 1 }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    all[to].focus();
  };
  return (
    <div ref={box} className="ami-card-lanes__menu" onKeyDown={onKeyDown}>
      <button ref={button} type="button" className="ami-btn" data-kind="quiet" aria-label={`Actions for ${title}`} aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen(!open)}><Icon name="more" /></button>
      {open && (
        <div role="menu" aria-label={`Actions for ${title}`} className="ami-pop ami-pop-in">
          {items.map((m) => <button key={m.id} type="button" role="menuitem" tabIndex={-1} data-danger={m.danger || undefined} onClick={() => { close(); m.onSelect?.(); }}>{m.label}</button>)}
        </div>
      )}
    </div>
  );
}

export function AgentSwimlaneCard({
  title, icon, agents, steps, time = 0, running = false, progress, span = 18, priority = "medium", menu,
  open, defaultOpen = false, onOpenChange, className,
}: AgentSwimlaneCardProps) {
  const id = React.useId();
  const root = React.useRef<HTMLElement>(null);
  const toggle = React.useRef<HTMLButtonElement>(null);
  const [shown, setShown] = useControlled(open, defaultOpen, onOpenChange);
  useSeen(root);
  const width = useWidth(root) || 460;
  const narrow = width < 400;

  const [quiet, setQuiet] = React.useState(false);
  React.useEffect(() => setQuiet(!!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches), []);

  // Counts on from the last `time` it was given
  // Open lanes slide with the clock, so they are drawn often enough to look continuous
  const clock = useClock(running, shown && !quiet ? 50 : 500);
  const [anchor, setAnchor] = React.useState({ time, at: clock });
  React.useEffect(() => setAnchor({ time, at: Date.now() }), [time, running]);
  const now = secs(running ? anchor.time + Math.max(0, clock - anchor.at) / 1000 : time);

  // A run that starts over brings its lanes in anew instead of racing back
  const before = React.useRef(now);
  const [round, setRound] = React.useState(0);
  React.useEffect(() => {
    if (now < before.current - 1) setRound((r) => r + 1);
    before.current = now;
  }, [now]);

  const list = steps
    .filter((s) => agents.some((a) => a.id === s.agent))
    .map((s) => {
      const start = secs(s.start);
      const end = Math.max(start, s.end === undefined ? now : secs(s.end));
      return { ...s, start, end, state: now < start ? "queued" as const : s.end === undefined || now < end ? "running" as const : "done" as const, from: s.from === undefined ? [] : [s.from].flat() };
    });
  const total = Math.max(0, ...list.map((s) => s.end));
  const work = list.reduce((n, s) => n + s.end - s.start, 0);
  const behind = list.reduce((n, s) => n + Math.max(0, Math.min(now, s.end) - s.start), 0);
  const share = Math.round(Math.min(1, secs(progress ?? (work ? behind / work : 0))) * 100);
  const active = list.filter((s) => s.state === "running");
  const nameOf = (agent: string) => agents.find((a) => a.id === agent)?.name ?? "";
  const finished = list.length > 0 && list.every((s) => s.state === "done");
  const doing = active.length ? active.map((s) => `${nameOf(s.agent)}, ${s.label.charAt(0).toLowerCase()}${s.label.slice(1)}`).join("; ") : finished ? "Done" : list.length ? "Between steps" : "Not started";

  // A narrow card shows less time, not smaller bars
  const plot = Math.max(60, width - (narrow ? 40 : 142));
  const seen = Math.max(1, secs(span)) * Math.min(1.4, plot / 340);
  const from = Math.max(0, Math.min(now - seen * 0.6, total - seen * 0.9));
  const x = (s: number) => ((s - from) / seen) * plot;
  const head = narrow ? 20 : 0;
  const middle = (agent: string) => agents.findIndex((a) => a.id === agent) * (ROW + head) + head + ROW / 2;
  const step = axis(seen * 1000, narrow ? 3 : 4).ticks[1] / 1000;
  const ticks = Array.from({ length: Math.ceil(seen / step) + 1 }, (_, i) => (Math.ceil(from / step) + i) * step).filter((t) => t <= from + seen);
  const px = (s: number) => `${x(s)}px`;

  return (
    <section
      ref={root} className={cx("ami ami-panel ami-card-lanes", className)} aria-label={title} data-narrow={narrow || undefined}
      onKeyDown={(e) => {
        if (e.key !== "Escape" || !shown) return;
        e.preventDefault();
        setShown(false);
        toggle.current?.focus();
      }}
    >
      <Base />
      <MotionStyle />
      <PanelStyle />
      <SeriesStyle />
      <style href="ami-card-lanes-2" precedence="ami">{css}</style>
      <div className="ami-card-lanes__head">
        <button ref={toggle} type="button" className="ami-card-lanes__toggle" aria-expanded={shown} aria-controls={`${id}-lanes`} onClick={() => setShown(!shown)}>
          <span className="ami-card-lanes__icon" aria-hidden="true">{icon ?? <Icon name="branch" />}</span>
          <b>{title}</b>
          <span className="ami-card-lanes__priority" data-level={priority}>
            <svg viewBox="0 0 14 12" aria-hidden="true">{PRIORITIES.map((p, i) => <path key={p} data-on={i <= PRIORITIES.indexOf(priority) || undefined} d={`M${1.5 + i * 3.6} 11V${8.5 - i * 2.4}`} />)}</svg>
            <span>{priority.charAt(0).toUpperCase() + priority.slice(1)}<span className="ami-sr"> priority</span></span>
          </span>
          <span className="ami-card-lanes__doing"><Mark state={active.length ? "running" : finished ? "done" : "queued"} /><span key={doing} className="ami-swap" suppressHydrationWarning>{doing}</span></span>
          <span className="ami-card-lanes__time" suppressHydrationWarning><span className="ami-sr">, runtime </span>{stamp(now)}</span>
          <span className="ami-card-lanes__done"><i aria-hidden="true"><i style={{ transform: `scaleX(${share / 100})` }} /></i><span suppressHydrationWarning><Roll text={`${share}%`} /></span></span>
        </button>
        {!!menu?.length && <Menu items={menu} title={title} />}
      </div>
      <div id={`${id}-lanes`} className="ami-fold" data-open={shown || undefined}>
        <div>
          <div className="ami-card-lanes__axis" aria-hidden="true"><div>{ticks.map((t) => <span key={t} style={{ left: px(t) }}>{tick(t * 1000)}</span>)}</div></div>
          <div className="ami-card-lanes__lanes" aria-hidden="true">
            {agents.map((a, i) => (
              <div key={a.id} className={cx("ami-card-lanes__name", shown && "ami-in")} style={{ top: i * (ROW + head), height: narrow ? head : ROW, "--i": i * 2 } as React.CSSProperties}><i style={{ background: a.color ?? series(i) }} /><span>{a.name}</span></div>
            ))}
            <div key={round} className={cx("ami-card-lanes__plot", shown && "ami-swap")} style={{ height: agents.length * (ROW + head) }}>
              {agents.map((a, i) => <div key={a.id} className="ami-card-lanes__lane" style={{ top: i * (ROW + head) + head, height: ROW }}><Grid keys={ticks} at={ticks.map(px)} now={px(now)} /></div>)}
              <svg width={plot} height={agents.length * (ROW + head)}>
                {list.flatMap((s) => s.from.map((f) => {
                  const source = list.find((o) => o.id === f);
                  if (!source || source === s) return null;
                  const [y1, y2] = [middle(source.agent), middle(s.agent)];
                  const [x1, x2] = [Math.min(x(source.end), x(s.start)), x(s.start)];
                  const dir = y2 > y1 ? 1 : -1;
                  const land = x2 + 5;
                  return (
                    <g key={`${f}/${s.id}`} data-passed={now >= s.start || undefined}>
                      {y1 === y2 ? <path className={now >= s.start ? "ami-draw" : undefined} pathLength={1} d={`M${x1} ${y1}H${x2}`} /> : (
                        <>
                          {now >= s.start && <path className="ami-card-lanes__plan" d={`M${x1 - 5} ${y1 + dir * 11}V${y2 - dir * 16}H${land}V${y2 - dir * 12}`} />}
                          <path key={now >= s.start ? "handed" : "ahead"} className={now >= s.start ? "ami-draw" : undefined} pathLength={1} d={`M${x1 - 5} ${y1 + dir * 11}V${y2 - dir * 16}H${land}V${y2 - dir * 12}`} />
                          <path data-head="" d={`M${land - 3} ${y2 - dir * 16}h6L${land} ${y2 - dir * 11}z`} />
                        </>
                      )}
                    </g>
                  );
                }))}
              </svg>
              {list.filter((s) => s.end >= from && s.start <= from + seen).map((s) => {
                // Clipped at the edges, so its label stays in sight while the bar slides out
                const [a, b] = [Math.max(0, x(s.start)), Math.min(plot, x(s.end))];
                const w = Math.max(4, b - a - 1);
                const i = agents.findIndex((g) => g.id === s.agent);
                const filled = Math.min(1, Math.max(0, (x(now) - a) / Math.max(1, b - a)));
                return (
                  <div key={s.id} className={cx("ami-card-lanes__bar", shown && "ami-wipe")} data-state={s.state} title={s.label} style={{ left: a, width: w, top: middle(s.agent) - 11, "--i": i * 2, "--dye": agents[i].color ?? series(i) } as React.CSSProperties}>
                    <i style={{ width: `${filled * 100}%` }} />
                    {w > 90 && s.icon && <span className="ami-card-lanes__glyph">{s.icon}</span>}
                    {w > 40 && <span className={s.state === "running" ? "ami-shimmer" : undefined}>{s.label}</span>}
                  </div>
                );
              })}
            </div>
          </div>
          {!list.length && <p className="ami-card-lanes__empty">Steps show up here once the agents have a plan.</p>}
          <ul className="ami-sr" aria-label="Steps">
            {list.map((s) => <li key={s.id}>{nameOf(s.agent)}, {s.label}, {s.state === "queued" ? "not started" : s.state}{s.from.length > 0 && `, from ${s.from.map((f) => nameOf(list.find((o) => o.id === f)?.agent ?? "")).filter(Boolean).join(" and ")}`}</li>)}
          </ul>
        </div>
      </div>
    </section>
  );
}

const css = `
.ami-card-lanes { --left: 118px; --end: 24px; position: relative; max-width: 560px; overflow: visible; }
.ami-card-lanes[data-narrow] { --left: 20px; --end: 20px; }
.ami-card-lanes__head { position: relative; }
.ami-card-lanes__toggle { display: grid; grid-template-columns: 28px minmax(0, 1fr) auto auto; align-items: center; gap: 2px 12px; width: 100%; padding: 12px 16px; border: 0; border-radius: 12px; background: none; text-align: left; cursor: pointer; }
.ami-card-lanes__head:has(.ami-card-lanes__menu) .ami-card-lanes__priority { margin-right: 34px; }
.ami-card-lanes__toggle:hover { background: var(--bg); }
.ami-card-lanes__toggle:focus-visible { outline-offset: -2px; }
.ami-card-lanes__icon { grid-row: span 2; display: grid; place-items: center; width: 28px; height: 28px; border: 1px solid var(--line); border-radius: 6px; background: var(--surface); overflow: hidden; }
.ami-card-lanes__toggle b { font-weight: 600; letter-spacing: -0.02em; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ami-card-lanes__priority { grid-column: 3 / -1; justify-self: end; display: inline-flex; align-items: center; gap: 6px; font-size: 12px; }
.ami-card-lanes__priority svg { width: 14px; height: 12px; fill: none; stroke: var(--strong); stroke-width: 2; }
.ami-card-lanes__priority path[data-on] { stroke: var(--ink); }
.ami-card-lanes__doing { grid-column: 2; display: flex; align-items: center; gap: 7px; min-width: 0; color: var(--muted); white-space: nowrap; }
.ami-card-lanes__doing > :last-child { overflow: hidden; text-overflow: ellipsis; }
.ami-card-lanes__time { color: var(--muted); }
.ami-card-lanes__done { display: inline-flex; align-items: center; gap: 8px; }
.ami-card-lanes__done > i { width: 56px; height: 4px; border-radius: 2px; background: var(--fill); overflow: hidden; }
.ami-card-lanes__done > i > i { transform-origin: left; transition: transform 500ms var(--ease); display: block; height: 100%; background: var(--ink); }
.ami-card-lanes__done > span { min-width: 32px; text-align: right; }
.ami-card-lanes__menu { position: absolute; top: 6px; right: 8px; }
.ami-card-lanes__menu > .ami-btn { width: 32px; padding: 0; }
.ami-card-lanes__menu .ami-pop { position: absolute; z-index: 3; top: calc(100% + 4px); right: 0; min-width: 160px; padding: 4px; }
.ami-card-lanes__menu [role="menuitem"] { display: block; width: 100%; padding: 7px 10px; border: 0; border-radius: 6px; background: none; text-align: left; white-space: nowrap; cursor: pointer; }
.ami-card-lanes__menu [role="menuitem"]:is(:hover, :focus) { background: var(--fill); outline: none; }
.ami-card-lanes__menu [data-danger] { color: var(--bad); }
.ami-card-lanes__axis { position: relative; height: 24px; border-bottom: 1px solid var(--line); }
.ami-card-lanes__axis > div { position: absolute; inset: 0 var(--end) 0 var(--left); }
.ami-card-lanes__axis span { position: absolute; bottom: 4px; transform: translateX(-50%); color: var(--muted); font-size: 12px; line-height: 16px; white-space: nowrap; }
.ami-card-lanes__grid { position: absolute; inset: 0; pointer-events: none; }
.ami-card-lanes__grid i { position: absolute; top: 0; bottom: 0; border-left: 1px solid var(--line); }
.ami-card-lanes__grid i[data-now] { border-left: 1px dashed var(--accent); }
.ami-card-lanes__axis { border-top: 1px solid var(--line); height: 26px; }
.ami-card-lanes__lanes { position: relative; padding: 4px var(--end) 10px var(--left); }
.ami-card-lanes__name { position: absolute; left: 16px; display: flex; align-items: center; gap: 8px; width: calc(var(--left) - 26px); margin-top: 4px; white-space: nowrap; }
.ami-card-lanes__name i { flex: none; width: 8px; height: 8px; border-radius: 50%; }
.ami-card-lanes__name span { overflow: hidden; text-overflow: ellipsis; }
.ami-card-lanes__plot { position: relative; overflow: hidden; }
.ami-card-lanes__lane { position: absolute; left: 0; right: 0; }
.ami-card-lanes__plot > svg { position: absolute; inset: 0; fill: none; stroke: var(--strong); }
.ami-card-lanes__plot [data-head] { fill: var(--strong); stroke: none; }
.ami-card-lanes__plot g[data-passed] { stroke: var(--ink); }
.ami-card-lanes__plot g .ami-card-lanes__plan { stroke: var(--strong); }
.ami-card-lanes__plot [data-head] { transition: fill 200ms 500ms; }
.ami-card-lanes__plot g[data-passed] [data-head] { fill: var(--ink); }
.ami-card-lanes__bar { position: absolute; display: flex; align-items: center; gap: 5px; height: 22px; padding: 0 7px; border: 1px solid var(--strong); border-radius: 4px; background: var(--surface); font-size: 12px; font-weight: 500; white-space: nowrap; overflow: hidden; }
.ami-card-lanes__bar[data-state="queued"] { border-style: dashed; color: var(--muted); }
.ami-card-lanes__bar:not([data-state="queued"]) { border-color: var(--dye); }
.ami-card-lanes__bar > i { position: absolute; inset: 0 auto 0 0; background: color-mix(in srgb, var(--dye) 18%, var(--surface)); }
.ami-card-lanes__bar > span { position: relative; min-width: 0; overflow: hidden; text-overflow: ellipsis; }
.ami-card-lanes__glyph { flex: none; display: grid; width: 12px; height: 12px; }
.ami-card-lanes__empty { padding: 4px 16px 16px; color: var(--muted); }
.ami-card-lanes[data-narrow] .ami-card-lanes__name { z-index: 1; width: auto; max-width: calc(100% - 32px); padding-right: 6px; background: var(--surface); }
.ami-card-lanes[data-narrow] .ami-card-lanes__done > i { display: none; }
`;
