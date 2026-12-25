"use client";

import * as React from "react";

/*
 * Tool Calls Network: every model and tool call of a run as a row, like a browser's network
 * tab. Filter, sort, and open one for its request and response. Self-contained; MIT, amami-ui.
 */

export type NetworkKind = "llm" | "tool";
export type NetworkStatus = "queued" | "running" | "done" | "failed";
export type NetworkAttempt = { start: number; duration: number; code?: number; error?: string };
export type NetworkAgent = { id: string; name: string };

export type NetworkCall = {
  id: string;
  /** The model, or the tool's full name */
  name: string;
  detail?: string;
  kind: NetworkKind;
  status: NetworkStatus;
  agent: string;
  /** ms from the start of the run */
  start: number;
  /** Left out while it runs */
  end?: number;
  /** ms in the queue, then ms until the first token */
  phases?: { queued?: number; waiting?: number };
  tokensIn?: number;
  tokensOut?: number;
  bytes?: number;
  code?: number;
  icon?: React.ReactNode;
  request?: unknown;
  response?: unknown;
  error?: string;
  /** Earlier tries, oldest first */
  retries?: NetworkAttempt[];
};

export type ToolCallsNetworkProps = {
  calls: NetworkCall[];
  agents?: NetworkAgent[];
  /** The clock in ms from the start of the run */
  now?: number;
  /** Epoch ms; without `now` the component keeps its own clock from here */
  startedAt?: number;
  /** Follows new calls; true while one is queued or running */
  live?: boolean;
  openId?: string | null;
  defaultOpenId?: string | null;
  onOpenChange?: (id: string | null, call?: NetworkCall) => void;
  /** Rows in sight before the list scrolls */
  rows?: number;
  title?: string;
  className?: string;
};

/* amami:shared core mark clock duration controlled flip width series panel icon motion seen morph */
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

const FILTERS = { all: "All", llm: "Models", tool: "Tools", failed: "Failed", retried: "Retried" } as const;
type Filter = keyof typeof FILTERS;
const WORDS: Record<NetworkStatus, string> = { queued: "Queued", running: "Running", done: "Done", failed: "Failed" };
type Column = "name" | "status" | "agent" | "size" | "time" | "start";
const BIG = 4000;
/** How much of a live run the waterfall shows, in ms */
const WINDOW = 36_000;

const short = (n: number) => (n < 1000 ? `${Math.round(n)}` : n < 999_500 ? `${+(n / 1000).toFixed(n < 99_950 ? 1 : 0)}k` : `${+(n / 1e6).toFixed(1)}M`);
const weight = (n: number) => (n < 1000 ? `${Math.round(n)} B` : n < 1e6 ? `${+(n / 1000).toFixed(1)} kB` : `${+(n / 1e6).toFixed(1)} MB`);
const tokens = (c: NetworkCall) => (c.tokensIn ?? 0) + (c.tokensOut ?? 0);
const sizeOf = (c: NetworkCall) => (tokens(c) ? `${short(tokens(c))} tok` : c.bytes !== undefined ? weight(c.bytes) : "");

function pretty(body: unknown): string {
  if (body === undefined || body === null) return "";
  try {
    return typeof body === "string" ? JSON.stringify(JSON.parse(body), null, 2) : JSON.stringify(body, null, 2) ?? String(body);
  } catch {
    return String(body);
  }
}

/** A request or response: its start, all of it on demand, and a way to copy it. */
function Body({ name, body }: { name: string; body: unknown }) {
  const [all, setAll] = React.useState(false);
  const [copied, setCopied] = React.useState(false);
  React.useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 1600);
    return () => clearTimeout(timer);
  }, [copied]);
  const text = pretty(body);
  if (!text) return <p className="ami-net__none">No {name.toLowerCase()} yet.</p>;
  return (
    <div className="ami-net__body">
      <pre className="ami-mono" tabIndex={0} aria-label={name}>{all ? text : text.slice(0, BIG)}</pre>
      <div>
        <button type="button" className="ami-btn" onClick={() => navigator.clipboard?.writeText(text).then(() => setCopied(true), () => {})}><Icon name={copied ? "check" : "copy"} size={14} />{copied ? "Copied" : "Copy"}</button>
        {!all && text.length > BIG && <button type="button" className="ami-btn" onClick={() => setAll(true)}>Show all</button>}
      </div>
    </div>
  );
}

export function ToolCallsNetwork({
  calls, agents = [], now, startedAt, live, openId, defaultOpenId = null, onOpenChange, rows = 12, title = "Calls", className,
}: ToolCallsNetworkProps) {
  const id = React.useId();
  const root = React.useRef<HTMLElement>(null);
  const list = React.useRef<HTMLDivElement>(null);
  const sheet = React.useRef<HTMLDivElement>(null);
  const more = React.useRef<HTMLDivElement>(null);
  // Rows that have made their entrance; scrolling one back into sight doesn't repeat it
  const [old] = React.useState(() => new Set<string>());
  const [early] = React.useState(() => new Set(calls.map((c) => c.id)));
  const [, settle] = React.useState(0);
  useSeen(root);
  useFlip(sheet);
  useMorph(more);
  const width = useWidth(root) || 760;
  const narrow = width < 560;
  const high = narrow ? 48 : 34;
  const going = live ?? calls.some((c) => c.status === "queued" || c.status === "running");
  const clock = useClock(now === undefined && startedAt !== undefined && going, 250);
  const [filter, setFilter] = React.useState<Filter>("all");
  const [query, setQuery] = React.useState("");
  const [sort, setSort] = React.useState<{ by: Column; down: boolean }>({ by: "start", down: false });
  const [open, setOpen] = useControlled<string | null>(openId, defaultOpenId, (next) => onOpenChange?.(next, calls.find((c) => c.id === next)));
  const [active, setActive] = React.useState<string | null>(null);
  const [scroll, setScroll] = React.useState(0);
  const [tab, setTab] = React.useState<"request" | "response" | "timing">("request");

  const known = Math.max(0, ...calls.map((c) => c.end ?? c.start));
  const time = going ? Math.max(known, now ?? (startedAt !== undefined ? clock - startedAt : 0)) : known;
  const endOf = (c: NetworkCall) => Math.max(c.start, c.end ?? (c.status === "running" || c.status === "queued" ? time : c.start));
  // A live run shows its last stretch and slides along; a finished one shows everything
  const base = going ? Math.max(0, time - WINDOW) : 0;
  const range = Math.max(1, time - base);
  const pct = (ms: number) => `${(Math.min(range, Math.max(0, ms - base)) / range) * 100}%`;
  const agentOf = (c: NetworkCall) => agents.find((a) => a.id === c.agent)?.name ?? c.agent;

  const matches = (c: NetworkCall, f: Filter) => f === "all" || (f === "failed" ? c.status === "failed" : f === "retried" ? !!c.retries?.length : c.kind === f);
  const words = query.trim().toLowerCase();
  const value = (c: NetworkCall): string | number =>
    ({ name: c.name, status: WORDS[c.status], agent: agentOf(c), size: tokens(c) || (c.bytes ?? 0), time: endOf(c) - c.start, start: c.start })[sort.by];
  const shown = calls
    .filter((c) => matches(c, filter) && (!words || `${c.name} ${c.detail ?? ""} ${agentOf(c)}`.toLowerCase().includes(words)))
    .sort((a, b) => {
      const [x, y] = [value(a), value(b)];
      return (typeof x === "string" ? x.localeCompare(y as string) : x - (y as number)) * (sort.down ? -1 : 1);
    });
  const chosen = calls.find((c) => c.id === open);
  const entry = shown.some((c) => c.id === active) ? active : shown[0]?.id;

  // Only the rows in sight are drawn, plus the one that holds the focus
  const sight = Math.max(1, rows) * high;
  const first = Math.max(0, Math.floor(scroll / high) - 4);
  const last = Math.ceil((scroll + sight) / high) + 4;
  const drawn = shown.map((call, i) => ({ call, i })).filter(({ call, i }) => (i >= first && i < last) || call.id === entry);

  React.useEffect(() => {
    const here = new Set(drawn.map(({ call }) => call.id));
    for (const c of calls) if (!here.has(c.id)) old.add(c.id);
  });

  // The list follows the newest call unless it was scrolled up
  const atEnd = React.useRef(true);
  const total = shown.length;
  React.useEffect(() => {
    if (going && atEnd.current && sort.by === "start" && !sort.down && list.current) list.current.scrollTop = list.current.scrollHeight;
  }, [total, going, sort]);

  const go = (i: number) => {
    const call = shown[Math.min(shown.length - 1, Math.max(0, i))];
    if (!call) return;
    const at = shown.indexOf(call) * high;
    const el = list.current;
    if (el) el.scrollTop = Math.min(at, Math.max(el.scrollTop, at + high - el.clientHeight));
    setActive(call.id);
    if (open !== null) setOpen(call.id);
    requestAnimationFrame(() => document.getElementById(`${id}-${call.id}`)?.focus({ preventScroll: true }));
  };
  const onKeyDown = (e: React.KeyboardEvent, i: number, call: NetworkCall) => {
    const page = Math.max(1, rows - 1);
    const to = ({ ArrowDown: i + 1, ArrowUp: i - 1, PageDown: i + page, PageUp: i - page, Home: 0, End: shown.length - 1 } as Record<string, number>)[e.key];
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (to !== undefined) { e.preventDefault(); go(to); }
    else if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setOpen(open === call.id ? null : call.id); }
  };
  const close = () => {
    const back = open;
    setOpen(null);
    const i = shown.findIndex((c) => c.id === back);
    if (i >= 0) { setActive(back); requestAnimationFrame(() => document.getElementById(`${id}-${back}`)?.focus()); }
  };
  const roving = <T extends string>(e: React.KeyboardEvent, keys: T[], at: T, set: (k: T) => void) => {
    const i = keys.indexOf(at);
    const to = ({ ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: keys.length - 1 } as Record<string, number>)[e.key];
    if (to === undefined) return;
    e.preventDefault();
    const next = (to + keys.length) % keys.length;
    set(keys[next]);
    (e.currentTarget.children[next] as HTMLElement).focus();
  };
  const head = (by: Column, label: string) => (
    <div role="columnheader" aria-sort={sort.by === by ? (sort.down ? "descending" : "ascending") : "none"} data-col={by}>
      <button type="button" onClick={() => setSort({ by, down: sort.by === by ? !sort.down : by === "time" || by === "size" })}>
        {label}{sort.by === by && <Icon name={sort.down ? "down" : "up"} size={12} />}
      </button>
    </div>
  );
  const bars = (c: NetworkCall) => {
    const end = endOf(c);
    const queued = Math.min(end, c.start + Math.max(0, c.phases?.queued ?? 0));
    const waited = Math.min(end, queued + Math.max(0, c.phases?.waiting ?? 0));
    const bar = (from: number, to: number, part: string) => to > from && to > base && <i key={part} data-part={part} style={{ left: pct(from), width: `max(2px, calc(${pct(to)} - ${pct(from)}))` }} />;
    return (
      <>
        {c.retries?.map((r, i) => r.start + r.duration > base && <i key={i} data-part="retry" style={{ left: pct(r.start), width: `max(2px, calc(${pct(r.start + r.duration)} - ${pct(r.start)}))` }} />)}
        {c.status === "queued" ? bar(c.start, end, "queued") : <>{bar(c.start, queued, "queued")}{bar(queued, waited, "waiting")}{end >= base && <i key="work" data-part="work" style={{ left: pct(waited), width: `max(3px, calc(${pct(end)} - ${pct(waited)}))` }} />}</>}
      </>
    );
  };
  const failures = calls.filter((c) => c.status === "failed").length;
  const tabs = ["request", "response", "timing"] as const;

  return (
    <section
      ref={root} className={cx("ami ami-panel ami-net", className)} aria-label={title} data-narrow={narrow || undefined} data-tight={width < 760 || undefined}
      onKeyDown={(e) => { if (e.key === "Escape" && chosen) { e.preventDefault(); close(); } }}
    >
      <Base />
      <SeriesStyle />
      <PanelStyle />
      <MotionStyle />
      <style href="ami-net-1" precedence="ami">{css}</style>
      <header className="ami-head">
        <h3>{title}</h3>
        <span role="status">{calls.length} {calls.length === 1 ? "call" : "calls"}{failures > 0 && `, ${failures} failed`}{going && ", live"}</span>
        <div className="ami-head__end">
          <input type="search" className="ami-input" placeholder="Filter by name" aria-label="Filter by name" value={query} onChange={(e) => setQuery(e.target.value)} />
          <div role="radiogroup" aria-label="Show" className="ami-seg" onKeyDown={(e) => roving(e, Object.keys(FILTERS) as Filter[], filter, setFilter)}>
            {(Object.keys(FILTERS) as Filter[]).map((f) => <button key={f} type="button" role="radio" aria-checked={filter === f} tabIndex={filter === f ? 0 : -1} onClick={() => setFilter(f)}>{FILTERS[f]}</button>)}
          </div>
        </div>
      </header>
      <div role="grid" aria-label={title} aria-rowcount={shown.length + 1}>
        <div role="rowgroup">
          <div role="row" aria-rowindex={1} className="ami-net__row ami-net__top">
            {head("name", "Name")}{head("status", "Status")}{head("agent", "Agent")}{head("size", "Size")}{head("time", "Time")}{head("start", "Waterfall")}
          </div>
        </div>
        <div
          ref={list} role="rowgroup" className="ami-net__list" data-live={going || undefined} data-ready={old.size > 0 || undefined} style={{ height: Math.min(sight, Math.max(1, shown.length) * high) }}
          onScroll={(e) => { const el = e.currentTarget; setScroll(el.scrollTop); atEnd.current = el.scrollTop + el.clientHeight >= el.scrollHeight - 8; }}
        >
          <div ref={sheet} role="presentation" style={{ height: Math.max(1, shown.length) * high }}>
            {drawn.map(({ call: c, i }) => (
              <div
                key={c.id} id={`${id}-${c.id}`} role="row" aria-rowindex={i + 2} aria-selected={open === c.id} tabIndex={c.id === entry ? 0 : -1}
                className={cx("ami-net__row", !old.has(c.id) && "ami-in")} data-flip={old.has(c.id) ? c.id : undefined} data-kind={c.kind} data-status={c.status}
                style={{ top: i * high, height: high, "--i": early.has(c.id) ? Math.min(i, rows) : 0 } as React.CSSProperties}
                onAnimationEnd={(e) => { if (e.target === e.currentTarget && !old.has(c.id)) { old.add(c.id); settle((n) => n + 1); } }}
                onFocus={() => setActive(c.id)} onKeyDown={(e) => onKeyDown(e, i, c)} onClick={() => { setActive(c.id); setOpen(open === c.id ? null : c.id); }}
              >
                <div role="gridcell" data-col="name" title={`${c.name}${c.detail ? ` ${c.detail}` : ""}`}>
                  {c.icon ? <span className="ami-net__icon" aria-hidden="true">{c.icon}</span> : <span className="ami-net__dot" aria-hidden="true" />}
                  <b className={cx("ami-mono", c.status === "running" && "ami-shimmer")}>{c.name}</b>{c.detail && <span>{c.detail}</span>}
                </div>
                <div role="gridcell" data-col="status"><Mark state={c.status} /><span>{WORDS[c.status]}{c.code !== undefined && c.code >= 100 && c.status === "failed" && ` ${c.code}`}</span></div>
                <div role="gridcell" data-col="agent" title={agentOf(c)}>{agentOf(c)}</div>
                <div role="gridcell" data-col="size">{sizeOf(c)}</div>
                <div role="gridcell" data-col="time" className={c.status === "running" ? "ami-shimmer" : undefined} suppressHydrationWarning>{formatDuration(endOf(c) - c.start)}</div>
                <div role="gridcell" data-col="start"><span aria-hidden="true">{bars(c)}</span>{!!c.retries?.length && <span className="ami-sr">{c.retries.length + 1} tries</span>}</div>
              </div>
            ))}
            {!shown.length && <div role="row" className="ami-net__none"><div role="gridcell">{calls.length ? "No call matches." : "Calls show up here as the run makes them."}</div></div>}
          </div>
        </div>
      </div>
      <div ref={more}>
      {chosen ? (
        <div key={chosen.id} role="region" aria-labelledby={`${id}-open`} className="ami-net__detail" data-kind={chosen.kind} data-status={chosen.status}>
          <div className="ami-net__title">
            <h4 id={`${id}-open`} className="ami-mono">{chosen.name}</h4>
            <span>{[chosen.detail, agentOf(chosen)].filter(Boolean).join(", ")}</span>
            <button type="button" className="ami-btn" onClick={close}>Close</button>
          </div>
          {chosen.error && <p className="ami-net__error">{chosen.error}</p>}
          <div role="tablist" aria-label="Details" className="ami-seg" onKeyDown={(e) => roving(e, [...tabs], tab, setTab)}>
            {tabs.map((t) => <button key={t} type="button" role="tab" id={`${id}-tab-${t}`} aria-controls={`${id}-panel`} aria-selected={tab === t} tabIndex={tab === t ? 0 : -1} onClick={() => setTab(t)}>{t[0].toUpperCase() + t.slice(1)}</button>)}
          </div>
          <div role="tabpanel" id={`${id}-panel`} aria-labelledby={`${id}-tab-${tab}`}>
            {tab === "request" && <Body key={`q${chosen.id}`} name="Request" body={chosen.request} />}
            {tab === "response" && <Body key={`r${chosen.id}`} name="Response" body={chosen.response} />}
            {tab === "timing" && (
              <dl>
                {chosen.retries?.map((r, i) => <div key={i}><dt>Try {i + 1}</dt><dd>{formatDuration(r.duration)}, failed{r.code !== undefined && ` ${r.code}`}{r.error && `, ${r.error}`}</dd></div>)}
                <div><dt>Started</dt><dd>{formatDuration(chosen.start)} in</dd></div>
                {chosen.phases?.queued !== undefined && <div><dt>In the queue</dt><dd>{formatDuration(chosen.phases.queued)}</dd></div>}
                {chosen.phases?.waiting !== undefined && <div><dt>{chosen.kind === "llm" ? "Until the first token" : "Until the first byte"}</dt><dd>{formatDuration(chosen.phases.waiting)}</dd></div>}
                <div><dt>In all</dt><dd suppressHydrationWarning>{formatDuration(endOf(chosen) - chosen.start)}</dd></div>
                {chosen.code !== undefined && <div><dt>Code</dt><dd>{chosen.code}</dd></div>}
                {tokens(chosen) > 0 && <div><dt>Tokens</dt><dd>{(chosen.tokensIn ?? 0).toLocaleString("en-US")} in, {(chosen.tokensOut ?? 0).toLocaleString("en-US")} out</dd></div>}
              </dl>
            )}
          </div>
        </div>
      ) : (
        <footer className="ami-net__key">
          <span data-kind="llm"><i data-part="work" />Model</span><span data-kind="tool"><i data-part="work" />Tool</span><span><i data-part="queued" />In the queue</span><span data-kind="llm"><i data-part="waiting" />Until the first token</span>
          <span suppressHydrationWarning>{formatDuration(time)} so far{base > 0 && `, last ${WINDOW / 1000}s shown`}</span>
        </footer>
      )}
      </div>
    </section>
  );
}

const css = `
.ami-net .ami-head .ami-input { width: 170px; }
.ami-net__row { display: grid; grid-template-columns: minmax(0, 1.5fr) 112px 104px 86px 62px minmax(0, 1.4fr); align-items: center; }
.ami-net__row > * { min-width: 0; padding: 0 8px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ami-net__row > :first-child { padding-left: 16px; }
.ami-net__row > :last-child { padding-right: 16px; }
.ami-net__top { height: 32px; border-bottom: 1px solid var(--line); }
.ami-net__top button { display: inline-flex; align-items: center; gap: 4px; padding: 2px 0; border: 0; border-radius: 3px; background: none; color: var(--muted); font-size: 12px; cursor: pointer; }
.ami-net__top :is(button:hover, [aria-sort="ascending"] button, [aria-sort="descending"] button) { color: var(--ink); }
.ami-net__top button:focus-visible { outline-offset: -1px; }
.ami-net__row > :is([data-col="size"], [data-col="time"]) { text-align: right; }
.ami-net__list { position: relative; overflow-y: auto; overscroll-behavior: contain; scrollbar-width: thin; }
.ami-net__list > div { position: relative; }
.ami-net__list .ami-net__row { position: absolute; left: 0; right: 0; cursor: pointer; }
.ami-net__list .ami-net__row + .ami-net__row { border-top: 1px solid var(--line); }
.ami-net__row:hover:not(.ami-net__top) { background: var(--bg); }
.ami-net__list .ami-net__row[aria-selected="true"] { background: var(--fill); }
.ami-net__list .ami-net__row:focus-visible { outline-offset: -2px; border-radius: 4px; }
.ami-net__list [data-col="name"] { display: flex; align-items: center; gap: 8px; }
.ami-net__list [data-col="name"] b { flex: 0 1 auto; min-width: 60px; font-weight: 500; overflow: hidden; text-overflow: ellipsis; }
.ami-net__list [data-col="name"] > span:last-child { flex: 1 1 0; min-width: 0; color: var(--muted); overflow: hidden; text-overflow: ellipsis; }
.ami-net__list [data-col="status"] { display: flex; align-items: center; gap: 7px; }
.ami-net__list :is([data-col="agent"], [data-col="size"]) { color: var(--body); }
.ami-net [data-kind="llm"] { --dye: var(--c1); }
.ami-net [data-kind="tool"] { --dye: var(--c2); }
.ami-net__list [data-status="failed"] { --dye: var(--bad); }
.ami-net__list [data-status="failed"] [data-col="status"] span { color: var(--bad); }
.ami-net__dot { flex: none; width: 8px; height: 8px; border-radius: 2px; background: var(--dye); }
.ami-net__icon { flex: none; display: grid; place-items: center; width: 14px; height: 14px; }
.ami-net__icon svg { display: block; max-width: 100%; max-height: 100%; }
.ami-net__list [data-col="start"] > span:first-child { position: relative; display: block; height: 10px; }
.ami-net i[data-part] { height: 10px; border-radius: 2px; background: var(--dye); }
.ami-net__list i[data-part] { position: absolute; top: 0; transform-origin: left; transition: left 420ms var(--ease), width 420ms var(--ease); }
.ami-net__list[data-live] i[data-part] { transition: left 260ms linear, width 260ms linear; }
.ami-net__list[data-ready] { transition: height 260ms var(--ease); }
.ami-net__row.ami-in i[data-part] { animation: ami-grow-x 400ms var(--ease) calc(var(--i, 0) * 45ms) backwards; }
[data-unseen] .ami-net__row.ami-in i[data-part] { animation-play-state: paused; }
.ami-net__list [data-status="running"] i[data-part="work"] { overflow: hidden; border-right: 2px solid var(--ink); }
.ami-net__list [data-status="running"] i[data-part="work"]::after { content: ""; position: absolute; inset: 0; background: linear-gradient(90deg, transparent, color-mix(in srgb, var(--surface) 70%, transparent), transparent); transform: translateX(-100%); animation: ami-net-sheen 1.7s ease-in-out infinite; }
@keyframes ami-net-sheen { 80%, to { transform: translateX(100%); } }
@keyframes ami-net-slide { from { opacity: 0; transform: translateX(18px); } }
.ami-net i[data-part="queued"] { background: none; border: 1px solid var(--strong); }
.ami-net i[data-part="waiting"] { background: color-mix(in srgb, var(--dye) 34%, var(--surface)); }
.ami-net i[data-part="retry"] { background: none; border: 1.5px solid var(--bad); }
.ami-net__none { padding: 8px 16px; color: var(--muted); }
.ami-net__key { display: flex; flex-wrap: wrap; gap: 4px 18px; padding: 10px 16px; border-top: 1px solid var(--line); color: var(--muted); font-size: 12px; }
.ami-net__key i { display: inline-block; width: 12px; margin-right: 7px; vertical-align: -1px; }
.ami-net__key > :last-child { margin-left: auto; }
.ami-net__detail { padding: 10px 10px 14px 16px; border-top: 1px solid var(--line); background: var(--bg); }
.ami-net__detail > * { animation: ami-net-slide 300ms var(--ease); }
.ami-net__title { display: flex; flex-wrap: wrap; align-items: center; gap: 2px 10px; }
.ami-net__title h4 { min-width: 0; font-weight: 600; overflow-wrap: anywhere; }
.ami-net__title span { min-width: 0; color: var(--muted); overflow-wrap: anywhere; }
.ami-net__title .ami-btn { margin-left: auto; }
.ami-net__error { color: var(--bad); overflow-wrap: anywhere; }
.ami-net__detail > .ami-seg { margin: 8px 0 10px; }
.ami-net__detail .ami-net__none { padding: 0; }
.ami-net__body pre { max-height: 220px; margin-right: 6px; overflow: auto; white-space: pre-wrap; overflow-wrap: anywhere; }
.ami-net__body > div { display: flex; gap: 8px; margin-top: 10px; }
.ami-net__detail dl { display: grid; grid-template-columns: fit-content(45%) 1fr; gap: 3px 20px; }
.ami-net__detail dl > div { display: contents; }
.ami-net__detail dt { color: var(--muted); }
.ami-net[data-tight] .ami-net__row { grid-template-columns: minmax(0, 1.4fr) 102px 86px 58px minmax(0, 1fr); }
.ami-net[data-tight] [data-col="agent"] { display: none; }
.ami-net[data-narrow] .ami-net__row { grid-template-columns: minmax(0, 1fr) 100px 62px; }
.ami-net[data-narrow] .ami-net__row [data-col="size"], .ami-net[data-narrow] .ami-net__top [data-col="start"] { display: none; }
.ami-net[data-narrow] .ami-net__row > [data-col="time"] { padding-right: 16px; }
.ami-net[data-narrow] .ami-net__list .ami-net__row { align-content: center; row-gap: 5px; }
.ami-net[data-narrow] .ami-net__list [data-col="start"] { grid-column: 1 / -1; padding: 0 16px; }
.ami-net[data-narrow] .ami-net__list [data-col="name"] > span:last-child { display: none; }
.ami-net[data-narrow] .ami-net__list :is([data-col="start"] > span, i[data-part]) { height: 5px; }
.ami-net[data-narrow] .ami-head__end { width: 100%; margin: 4px 0; }
.ami-net[data-narrow] .ami-head .ami-input { width: 100%; }
.ami-net[data-narrow] .ami-head .ami-seg { display: flex; flex: 1; }
.ami-net[data-narrow] .ami-head .ami-seg button { flex: 1; padding: 0 2px; font-size: 13px; }
`;
