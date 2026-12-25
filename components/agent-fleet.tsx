"use client";

import * as React from "react";

/*
 * Agent Fleet: several leads in one column, each summed up by a tick per sub-agent. Pick one
 * and its sub-agents open beside it, joined by lines; the others stay folded. MIT, amami-ui.
 */

export type FleetStatus = "queued" | "running" | "waiting" | "done" | "failed" | "stopped";
export type FleetStep = { title: string; status?: FleetStatus | "skipped"; tool?: string; took?: number };
export type FleetAction = "approve" | "reject" | "retry" | "dismiss";

export type FleetAgent = {
  id: string;
  name: string;
  task: string;
  model?: string;
  avatar?: React.ReactNode;
  tools?: React.ReactNode[];
  status: FleetStatus;
  steps?: FleetStep[];
  /** What a waiting agent needs you to decide */
  ask?: string;
  error?: string;
  /** Its own cost; sub-agents are added for you */
  cost?: number;
  started?: number;
  ended?: number;
  children?: FleetAgent[];
};

export type AgentFleetProps = {
  agents: FleetAgent[];
  /** The lead whose sub-agents show; null folds them all */
  open?: string | null;
  /** Starts with the first lead */
  defaultOpen?: string | null;
  onOpenChange?: (id: string | null) => void;
  onResolve?: (agent: FleetAgent, action: FleetAction) => void;
  /** Makes sub-agents clickable */
  onSelect?: (agent: FleetAgent) => void;
  now?: number;
  formatCost?: (amount: number) => string;
  title?: string;
  className?: string;
};

/* amami:shared core mark clock duration controlled width money panel icon flip morph motion seen */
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

/** $0.042, $1.20, $1,280 */
function formatMoney(n: number, currency = "$") {
  const size = Math.abs(Number.isFinite(n) ? n : 0);
  const digits = size === 0 || size >= 1000 ? 0 : size < 0.1 ? 3 : 2;
  return `${n < 0 ? "-" : ""}${currency}${size.toLocaleString("en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits })}`;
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

const WORDS: Record<FleetStatus | "skipped", string> = {
  queued: "Queued", running: "Running", waiting: "Needs you", done: "Done", failed: "Failed", stopped: "Stopped", skipped: "Skipped",
};
const below = (a: FleetAgent): FleetAgent[] => (a.children ?? []).flatMap((c) => [c, ...below(c)]);
const branch = (a: FleetAgent) => [a, ...below(a)].reduce((sum, x) => sum + (Number.isFinite(x.cost) ? x.cost! : 0), 0);

/** The most urgent thing going on under a lead. */
function phrase(a: FleetAgent) {
  const subs = below(a);
  const n = (s: FleetStatus) => subs.filter((x) => x.status === s).length;
  if (!subs.length || subs.every((x) => x.status === "queued")) return WORDS[a.status];
  if (n("waiting")) return `${n("waiting")} ${n("waiting") === 1 ? "needs" : "need"} you`;
  if (n("failed")) return `${n("failed")} failed`;
  if (n("running")) return `${n("running")} of ${subs.length} running`;
  return `${n("done")} of ${subs.length} done`;
}

export function AgentFleet({
  agents, open, defaultOpen, onOpenChange, onResolve, onSelect, now, formatCost = formatMoney, title = "Agents", className,
}: AgentFleetProps) {
  const id = React.useId();
  const body = React.useRef<HTMLDivElement>(null);
  const tree = React.useRef<HTMLDivElement>(null);
  const width = useWidth(body);
  const wide = width >= 700;
  const [picked, setPicked] = useControlled<string | null>(open, defaultOpen === undefined ? agents[0]?.id ?? null : defaultOpen, onOpenChange);
  // The open tree folds away before the next one draws itself
  const [shown, setShown] = React.useState(picked);
  React.useEffect(() => {
    if (picked === shown) return;
    const still = !window.matchMedia || window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (still || shown === null) return setShown(picked);
    const t = setTimeout(() => setShown(picked), 220);
    return () => clearTimeout(t);
  }, [picked, shown]);
  const section = React.useRef<HTMLElement>(null);
  useSeen(section);
  useMorph(section);
  useFlip(body);
  const [stepsOf, setStepsOf] = React.useState<string | null>(null);
  const [lines, setLines] = React.useState({ lead: "", shift: 0, from: 0, to: [] as number[] });

  const all = agents.flatMap((a) => [a, ...below(a)]);
  const count = (s: FleetStatus) => all.filter((a) => a.status === s).length;
  const clock = useClock(now === undefined && count("running") > 0);
  const time = now ?? clock;
  const lead = agents.find((a) => a.id === shown);
  const leaving = picked !== shown;
  const need = count("waiting");
  const summary = [
    `${all.length} ${all.length === 1 ? "agent" : "agents"}`, count("running") > 0 && `${count("running")} running`,
    need > 0 && `${need} ${need === 1 ? "needs" : "need"} you`, count("failed") > 0 && `${count("failed")} failed`,
  ].filter(Boolean).join(", ");

  // Centre the open tree on its lead as far as the column reaches, then join the two
  const measure = React.useEffectEvent(() => {
    const el = tree.current;
    const card = body.current?.querySelector<HTMLElement>(".ami-fleet__lead[data-shown]");
    if (!wide || !el || !card || !lead) return;
    const from = card.offsetTop + card.offsetHeight / 2;
    const column = card.closest("ul")!.offsetHeight;
    const shift = Math.round(Math.max(0, Math.min(from - el.offsetHeight / 2, column - el.offsetHeight)));
    const to = [...el.querySelectorAll<HTMLElement>(":scope > ul > li > .ami-fleet__sub")].map((n) => shift + n.offsetTop + 22);
    setLines((l) => (l.lead === lead.id && l.shift === shift && l.from === from && l.to.join() === to.join() ? l : { lead: lead.id, shift, from, to }));
  });
  React.useLayoutEffect(() => { measure(); });
  React.useEffect(() => {
    if (!wide || !tree.current || typeof ResizeObserver === "undefined") return;
    const watch = new ResizeObserver(() => measure());
    watch.observe(tree.current);
    return () => watch.disconnect();
  }, [wide, shown]);

  const onKeyDown = (e: React.KeyboardEvent) => {
    const leads = [...(body.current?.querySelectorAll<HTMLElement>(".ami-fleet__lead") ?? [])];
    const at = leads.indexOf(e.currentTarget as HTMLElement);
    const to = { ArrowDown: at + 1, ArrowUp: at - 1, Home: 0, End: leads.length - 1 }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    leads[to]?.focus();
  };

  const numbers = (a: FleetAgent, cost: number) => (
    <>
      {a.started !== undefined && (a.ended !== undefined || a.status === "running") && <span suppressHydrationWarning>{formatDuration((a.ended ?? time) - a.started)}</span>}
      {cost > 0 && <span className={a.status === "running" ? "ami-shimmer" : undefined}>{formatCost(cost)}</span>}
    </>
  );
  const answer = (a: FleetAgent, action: FleetAction, word: string, kind?: "primary" | "quiet") => (
    <button
      type="button" className="ami-btn" data-kind={kind} aria-label={`${word} ${a.name}`}
      onClick={(e) => { (e.currentTarget.closest(".ami-fleet__sub") as HTMLElement | null)?.focus(); onResolve?.(a, action); }}
    >{word}</button>
  );

  let order = 0;
  const renderSub = (a: FleetAgent) => {
    const i = order++;
    const steps = stepsOf === a.id;
    const note = a.status === "waiting" ? a.ask : a.status === "failed" ? a.error : undefined;
    const asks = (a.status === "waiting" || a.status === "failed") && (note || onResolve);
    return (
      <li key={a.id} className="ami-fleet__item" data-muted={a.status === "queued" || a.status === "stopped" || undefined}>
        <div className="ami-card ami-fleet__sub ami-in" data-flip={`sub-${a.id}`} style={{ "--i": i + 2 } as React.CSSProperties} tabIndex={-1} onKeyDown={(e) => { if (e.key === "Escape" && steps) { setStepsOf(null); e.currentTarget.querySelector<HTMLElement>("[data-steps]")?.focus(); } }}>
          <div className="ami-fleet__line">
            <span key={a.status} className="ami-fleet__mark ami-pop-in"><Mark state={a.status} /></span>
            <h4 title={a.name}>{onSelect ? <button type="button" onClick={() => onSelect(a)}>{a.name}</button> : a.name}<span className="ami-sr">, {WORDS[a.status]}</span></h4>
            {(a.status === "waiting" || a.status === "failed") && <em data-status={a.status} aria-hidden="true">{WORDS[a.status]}</em>}
            <span className="ami-fleet__nums">{numbers(a, a.cost ?? 0)}</span>
          </div>
          <p title={a.task}>
            {!!a.tools?.length && <span className="ami-fleet__tools" aria-hidden="true">{a.tools.map((t, i) => <span key={i}>{t}</span>)}</span>}
            {a.task}
          </p>
          {asks && (
            <div className="ami-fleet__note ami-pop-in" data-status={a.status}>
              {note && <span>{note}</span>}
              {onResolve && (a.status === "waiting"
                ? <div>{answer(a, "approve", "Approve", "primary")}{answer(a, "reject", "Reject")}</div>
                : <div>{answer(a, "retry", "Retry")}{answer(a, "dismiss", "Dismiss", "quiet")}</div>)}
            </div>
          )}
          {!!a.steps?.length && (
            <button type="button" data-steps="" className="ami-fleet__more" aria-expanded={steps} aria-label={`${a.steps.length} ${a.steps.length === 1 ? "step" : "steps"} of ${a.name}`} onClick={() => setStepsOf(steps ? null : a.id)}>
              {a.steps.length} {a.steps.length === 1 ? "step" : "steps"} <Icon name={steps ? "up" : "down"} size={12} />
            </button>
          )}
          {steps && (
            <ol className="ami-pop-in">
              {a.steps!.map((s, i) => (
                <li key={i} className="ami-in" style={{ "--i": i + 1 } as React.CSSProperties}>
                  <span>{s.title}{s.tool && <span className="ami-mono"> {s.tool}</span>}</span>
                  <span>{s.status && s.status !== "done" ? WORDS[s.status] : s.took !== undefined ? formatDuration(s.took) : WORDS.done}</span>
                </li>
              ))}
            </ol>
          )}
        </div>
        {!!a.children?.length && <ul>{a.children.map(renderSub)}</ul>}
      </li>
    );
  };
  const renderTree = (a: FleetAgent) => (
    <div ref={tree} id={`${id}-tree`} role="group" aria-label={`Sub-agents of ${a.name}`} className="ami-fleet__tree" data-leaving={leaving || undefined} style={wide ? { marginTop: lines.shift } : undefined} key={a.id}>
      {a.children?.length ? <ul>{a.children.map(renderSub)}</ul> : <p className="ami-fleet__none">{a.name} works alone so far.</p>}
    </div>
  );

  return (
    <section ref={section} className={cx("ami ami-panel ami-fleet", className)} aria-label={title}>
      <Base />
      <PanelStyle />
      <MotionStyle />
      <style href="ami-fleet-2" precedence="ami">{css}</style>
      <header className="ami-head">
        <h3>{title}</h3>
        <span role="status"><span key={summary} className="ami-swap">{summary}</span></span>
        {agents.length > 0 && <b className="ami-head__end">{formatCost(agents.reduce((n, a) => n + branch(a), 0))}</b>}
      </header>
      {agents.length === 0 && <p className="ami-fleet__empty">Agents show up here once one starts.</p>}
      <div ref={body} className="ami-fleet__body" data-wide={wide || undefined} hidden={agents.length === 0}>
        <ul>
          {agents.map((a) => {
            const on = picked === a.id;
            const subs = below(a);
            return (
              <li key={a.id}>
                <button
                  type="button" className="ami-card ami-fleet__lead" data-flip={`lead-${a.id}`} data-shown={shown === a.id || undefined} aria-expanded={on} aria-controls={on && !leaving ? `${id}-tree` : undefined}
                  onClick={() => setPicked(on ? null : a.id)} onKeyDown={onKeyDown}
                >
                  <span className="ami-fleet__line">
                    {a.avatar && <span className="ami-fleet__avatar" aria-hidden="true">{a.avatar}</span>}
                    <b title={a.name}>{a.name}</b>
                    {a.model && <span className="ami-fleet__model">{a.model}</span>}
                  </span>
                  <span className="ami-fleet__task" title={a.task}>{a.task}</span>
                  {subs.length > 0 && <span className="ami-fleet__ticks" aria-hidden="true">{subs.map((s) => <i key={s.id} data-status={s.status} />)}</span>}
                  <span className="ami-fleet__foot">
                    <span key={phrase(a)} className="ami-swap" data-need={subs.some((s) => s.status === "waiting") ? "waiting" : subs.some((s) => s.status === "failed") ? "failed" : undefined}>{phrase(a)}</span>
                    <span className="ami-fleet__nums">{numbers(a, branch(a))}</span>
                  </span>
                </button>
                {shown === a.id && !wide && renderTree(a)}
              </li>
            );
          })}
        </ul>
        {wide && lead && (
          <div className="ami-fleet__side">
            <svg aria-hidden="true" key={`lines-${lead.id}`} data-leaving={leaving || undefined}>
              {lines.lead === lead.id && lines.to.map((y, i) => {
                const r = Math.min(8, Math.abs(y - lines.from) / 2);
                const d = Math.sign(y - lines.from);
                return <path key={i} className="ami-draw" pathLength={1} style={{ "--i": i } as React.CSSProperties} d={r < 1 ? `M0 ${lines.from}H48` : `M0 ${lines.from}H${24 - r}Q24 ${lines.from} 24 ${lines.from + r * d}V${y - r * d}Q24 ${y} ${24 + r} ${y}H48`} />;
              })}
            </svg>
            {renderTree(lead)}
          </div>
        )}
      </div>
    </section>
  );
}

const css = `
.ami-fleet { container-type: inline-size; }
.ami-fleet .ami-head b { padding-right: 6px; font-weight: 500; }
.ami-fleet__body { padding: 16px; }
.ami-fleet__empty { padding: 20px 16px; color: var(--muted); }
.ami-fleet__body[data-wide] { display: grid; grid-template-columns: 280px minmax(0, 1fr); align-items: start; }
.ami-fleet__body > ul { position: relative; display: grid; grid-template-columns: minmax(0, 1fr); gap: 10px; }
.ami-fleet__lead { display: grid; gap: 1px; width: 100%; padding: 11px 13px; text-align: left; cursor: pointer; transition: border-color 120ms; }
.ami-fleet__lead:hover { border-color: var(--strong); }
.ami-fleet__lead[aria-expanded="true"] { border-color: var(--ink); }
.ami-fleet__line { display: flex; align-items: center; gap: 8px; min-width: 0; white-space: nowrap; }
.ami-fleet__avatar { flex: none; display: grid; width: 16px; height: 16px; }
.ami-fleet__avatar svg { width: 100%; height: 100%; }
.ami-fleet__lead b { min-width: 0; font-weight: 600; overflow: hidden; text-overflow: ellipsis; }
.ami-fleet__model { flex: 1 1 0; min-width: 40px; text-align: right; color: var(--muted); font-size: 12px; overflow: hidden; text-overflow: ellipsis; }
.ami-fleet__task, .ami-fleet__sub > p { color: var(--body); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ami-fleet__ticks { display: flex; gap: 3px; margin: 8px 0 5px; }
.ami-fleet__ticks i { flex: 1 1 0; height: 4px; border-radius: 1px; background: var(--line); }
.ami-fleet__ticks i[data-status="done"] { background: var(--ink); }
.ami-fleet__ticks i[data-status="running"] { background: var(--accent); }
.ami-fleet__ticks i[data-status="waiting"] { background: var(--warn); }
.ami-fleet__ticks i[data-status="failed"] { background: var(--bad); }
.ami-fleet__foot { display: flex; justify-content: space-between; gap: 10px; font-size: 12px; white-space: nowrap; }
.ami-fleet__foot [data-need="waiting"], .ami-fleet em[data-status="waiting"] { color: var(--warn); }
.ami-fleet__foot [data-need="failed"], .ami-fleet em[data-status="failed"] { color: var(--bad); }
.ami-fleet__nums { display: inline-flex; gap: 12px; color: var(--muted); font-size: 12px; }
.ami-fleet__side { position: relative; padding-left: 48px; }
.ami-fleet__side > svg { position: absolute; left: 0; top: 0; width: 48px; height: 100%; overflow: visible; }
.ami-fleet__side path { fill: none; stroke: var(--strong); }
.ami-fleet__tree { position: relative; }
.ami-fleet__tree ul > li + li { margin-top: 10px; }
.ami-fleet__none { padding: 10px 2px; color: var(--muted); }
.ami-fleet__sub { padding: 11px 13px; outline: none; }
.ami-fleet li[data-muted] > .ami-fleet__sub { border-style: dashed; border-color: var(--strong); }
.ami-fleet h4 { min-width: 0; font-size: 14px; font-weight: 500; overflow: hidden; text-overflow: ellipsis; }
.ami-fleet h4 button { padding: 0; border: 0; background: none; font-weight: inherit; cursor: pointer; }
.ami-fleet h4 button:hover { text-decoration: underline; text-underline-offset: 3px; }
.ami-fleet h4 button:focus-visible { outline-offset: -2px; }
.ami-fleet em { font-style: normal; font-size: 12px; }
.ami-fleet__sub .ami-fleet__nums { margin-left: auto; }
.ami-fleet__sub > p, .ami-fleet__note, .ami-fleet__more, .ami-fleet__sub > ol { margin-left: 22px; }
.ami-fleet__tools { display: inline-flex; gap: 3px; margin-right: 6px; vertical-align: -2px; }
.ami-fleet__tools svg { display: block; width: 14px; height: 14px; }
.ami-fleet__note { margin-top: 6px; }
.ami-fleet__note > span { overflow-wrap: anywhere; }
.ami-fleet__note[data-status="failed"] > span { color: var(--bad); }
.ami-fleet__note > div { display: flex; flex-wrap: wrap; gap: 7px; margin-top: 7px; }
.ami-fleet__more { display: inline-flex; align-items: center; gap: 4px; min-height: 24px; padding: 0; border: 0; border-radius: 4px; background: none; color: var(--muted); font-size: 12px; cursor: pointer; }
.ami-fleet__more:hover { color: var(--ink); }
.ami-fleet__sub > ol { padding-top: 4px; font-size: 13px; }
.ami-fleet__sub > ol li { display: flex; justify-content: space-between; gap: 12px; padding: 5px 0; border-top: 1px solid var(--line); }
.ami-fleet__sub > ol li > span { min-width: 0; overflow-wrap: anywhere; }
.ami-fleet__sub > ol li > span:last-child, .ami-fleet__sub > ol .ami-mono { flex: none; color: var(--muted); font-size: 12px; }
/* Deeper levels hang under their parent; narrow, the first one does too */
.ami-fleet__tree li > ul, .ami-fleet__body:not([data-wide]) .ami-fleet__tree > ul { padding: 10px 0 0 30px; }
.ami-fleet__body:not([data-wide]) .ami-fleet__tree > ul { padding-bottom: 6px; }
.ami-fleet__tree li > ul > li, .ami-fleet__body:not([data-wide]) .ami-fleet__tree > ul > li { position: relative; }
:is(.ami-fleet__tree li > ul, .ami-fleet__body:not([data-wide]) .ami-fleet__tree > ul) > li::before { content: ""; position: absolute; left: -17px; top: -10px; width: 17px; height: 32px; border: solid var(--strong); border-width: 0 0 1px 1px; border-bottom-left-radius: 8px; }
:is(.ami-fleet__tree li > ul, .ami-fleet__body:not([data-wide]) .ami-fleet__tree > ul) > li:not(:last-child)::after { content: ""; position: absolute; left: -17px; top: -10px; bottom: 0; border-left: 1px solid var(--strong); }
@container (max-width: 440px) {
  .ami-fleet__tree li > ul, .ami-fleet__body:not([data-wide]) .ami-fleet__tree > ul { padding-left: 24px; }
  .ami-fleet__sub .ami-fleet__line:has(em) { flex-wrap: wrap; gap: 0 8px; }
  .ami-fleet__sub .ami-fleet__line:has(em) .ami-fleet__nums { flex-basis: 100%; margin-left: 22px; }
}
.ami-fleet__ticks i { transition: background-color 320ms; }
.ami-fleet__mark { display: grid; flex: none; }
.ami-fleet__side path { animation-duration: 420ms; }
/* Going: the last card first, while its lines are pulled back into the lead */
.ami-fleet__tree[data-leaving] .ami-fleet__sub { opacity: 0; transform: translateY(6px); transition: opacity 120ms, transform 120ms; }
.ami-fleet__tree[data-leaving] > ul > li:nth-last-child(2) .ami-fleet__sub { transition-delay: 40ms; }
.ami-fleet__tree[data-leaving] > ul > li:nth-last-child(n + 3) .ami-fleet__sub { transition-delay: 80ms; }
.ami-fleet__side svg[data-leaving] path { stroke-dashoffset: 1; transition: stroke-dashoffset 180ms ease-in; }
.ami-fleet__tree[data-leaving] li::before, .ami-fleet__tree[data-leaving] li::after { opacity: 0; transition: opacity 120ms; }
.ami-fleet__tree li::before, .ami-fleet__tree li::after { animation: ami-fleet-line 240ms linear 160ms backwards; }
@keyframes ami-fleet-line { from { clip-path: inset(0 0 100% 0); } to { clip-path: inset(0); } }
`;
