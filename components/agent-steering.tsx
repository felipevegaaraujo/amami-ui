"use client";

import * as React from "react";

/*
 * Agent Steering: correct an agent while it works. A note waits under the plan for the next
 * step and moves into the step that picks it up. Self-contained; MIT, amami-ui.
 */

export type SteerNote = {
  id: string;
  text: string;
  /** Set once a step took it: at its start, or right away */
  picked?: "next" | "now";
};

export type SteerStep = {
  id: string;
  title: string;
  status?: "done" | "active" | "pending";
  /** Final time in ms */
  duration?: number;
  /** Epoch ms, for the active step's clock */
  startedAt?: number;
  notes?: SteerNote[];
};

export type AgentSteeringProps = {
  title: string;
  agent?: string;
  steps: SteerStep[];
  queue?: SteerNote[];
  status?: "running" | "paused" | "done";
  startedAt?: number | Date;
  onQueue?: (text: string) => void;
  /** Apply right away; the id is set when it was a queued note */
  onInterrupt?: (text: string, queuedId?: string) => void;
  onRemove?: (id: string) => void;
  onPause?: () => void;
  onResume?: () => void;
  draft?: string;
  onDraftChange?: (text: string) => void;
  placeholder?: string;
  className?: string;
};

/* amami:shared core mark clock duration controlled flip panel icon motion seen morph */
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

const WORDS = { running: "Running", paused: "Paused", done: "Done" } as const;

export function AgentSteering({
  title, agent, steps, queue = [], status = "running", startedAt, onQueue, onInterrupt, onRemove, onPause, onResume,
  draft, onDraftChange, placeholder = "Steer the agent…", className,
}: AgentSteeringProps) {
  const id = React.useId();
  const root = React.useRef<HTMLElement>(null);
  const body = React.useRef<HTMLDivElement>(null);
  const field = React.useRef<HTMLTextAreaElement>(null);
  const [text, setText] = useControlled(draft, "", onDraftChange);
  const [said, setSaid] = React.useState("");
  const now = useClock(status === "running");
  useSeen(root);
  useMorph(body);
  useFlip(body);

  const began = startedAt === undefined ? undefined : +startedAt;
  const activeAt = steps.findIndex((s) => s.status === "active");
  const over = status === "done";
  const ready = text.trim() !== "";

  // Tell when a step takes a note in
  const taken = React.useRef<Set<string> | null>(null);
  React.useEffect(() => {
    const before = taken.current;
    taken.current = new Set(steps.flatMap((s) => (s.notes ?? []).map((n) => n.id)));
    if (!before) return;
    for (const s of steps) {
      const fresh = s.notes?.find((n) => !before.has(n.id));
      if (fresh) setSaid(`Picked up in ${s.title}: ${fresh.text}`);
    }
  }, [steps]);

  const send = (now: boolean) => {
    const note = text.trim();
    const handler = now ? onInterrupt : onQueue;
    if (!note || !handler || over) return;
    handler(note);
    setText("");
    setSaid(now ? "Applied now" : "Queued for the next step");
    field.current?.focus();
  };

  return (
    <section ref={root} className={cx("ami ami-panel ami-steer", className)} aria-label={title}>
      <Base />
      <PanelStyle />
      <MotionStyle />
      <style href="ami-steer-1" precedence="ami">{css}</style>
      <header className="ami-head">
        <h3>{title}</h3>
        {agent && <span>{agent}</span>}
        <div className="ami-head__end">
          <span className="ami-steer__state" data-status={status}>{WORDS[status]}</span>
          {began !== undefined && !over && <span className="ami-steer__clock" suppressHydrationWarning>{formatDuration(now - began)}</span>}
          {status === "running" && onPause && <button type="button" className="ami-btn" onClick={onPause}><Icon name="pause" size={14} />Pause</button>}
          {status === "paused" && onResume && <button type="button" className="ami-btn" onClick={onResume}><Icon name="play" size={14} />Resume</button>}
        </div>
      </header>
      <div ref={body}>
        {steps.length ? (
          <ol aria-label="Plan" className="ami-steer__plan">
            {steps.map((s, i) => {
              const state = s.status ?? "pending";
              const time = s.duration ?? (state === "active" && s.startedAt !== undefined ? now - s.startedAt : undefined);
              return (
                <li key={s.id} data-state={state} aria-current={state === "active" ? "step" : undefined}>
                  <div className="ami-steer__step ami-in" style={{ "--i": i } as React.CSSProperties} data-flip={`step-${s.id}`}>
                    <Mark key={state} state={state === "done" ? "done" : state === "pending" ? "queued" : status === "paused" ? "stopped" : status === "done" ? "done" : "running"} />
                    <span className={state === "active" && status === "running" ? "ami-shimmer" : undefined}>{s.title}</span>
                    {state !== "active" && <span className="ami-sr">, {state === "done" ? "done" : "not started"}</span>}
                    {time !== undefined && <time suppressHydrationWarning>{formatDuration(time)}</time>}
                  </div>
                  {!!s.notes?.length && (
                    <ul aria-label={`Notes used in ${s.title}`}>
                      {s.notes.map((n) => (
                        <li key={n.id} data-flip={`note-${n.id}`} className="ami-steer__note" data-taken="">
                          <span>{n.text}</span>
                          <small>{n.picked === "now" ? "Applied right away" : "Picked up at the start"}</small>
                        </li>
                      ))}
                    </ul>
                  )}
                </li>
              );
            })}
          </ol>
        ) : <p className="ami-steer__empty">The plan shows up here once the agent has one.</p>}
        {queue.length > 0 && (
          <div className="ami-steer__queue ami-in">
            <h4 id={`${id}-queue`}>{activeAt >= 0 && activeAt === steps.length - 1 ? "No step left to pick these up" : "Waiting for the next step"}</h4>
            <ul aria-labelledby={`${id}-queue`}>
              {queue.map((n) => (
                <li key={n.id} data-flip={`note-${n.id}`} className="ami-steer__note">
                  <span>{n.text}</span>
                  {!over && onInterrupt && <button type="button" className="ami-btn" aria-label={`Apply now: ${n.text}`} onClick={() => { onInterrupt(n.text, n.id); setSaid("Applied now"); field.current?.focus(); }}>Apply now</button>}
                  {onRemove && <button type="button" className="ami-btn" data-kind="quiet" data-icon="" aria-label={`Remove “${n.text}”`} onClick={() => { onRemove(n.id); setSaid("Note removed"); field.current?.focus(); }}><Icon name="x" size={14} /></button>}
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
      {over ? <p className="ami-steer__over">The run is over, so notes are closed.</p> : (
        <form onSubmit={(e) => { e.preventDefault(); send(false); }}>
          <textarea
            ref={field} className="ami-input" rows={2} value={text} placeholder={placeholder} aria-label="Steer the agent" aria-describedby={`${id}-keys`}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.nativeEvent.isComposing) return;
              if (e.key === "Escape" && text) { e.preventDefault(); e.stopPropagation(); setText(""); }
              if (e.key !== "Enter" || e.shiftKey) return;
              e.preventDefault();
              send(e.metaKey || e.ctrlKey);
            }}
          />
          <div>
            <p id={`${id}-keys`}><kbd>Enter</kbd> queues it{onInterrupt && <>, <kbd>⌘ Enter</kbd> or <kbd>Ctrl Enter</kbd> applies it now</>}</p>
            {onInterrupt && <button type="button" className="ami-btn" disabled={!ready} onClick={() => send(true)}>Apply now</button>}
            <button type="submit" className="ami-btn" data-kind="primary" disabled={!ready || !onQueue}>Queue for next step</button>
          </div>
        </form>
      )}
      <span role="status" className="ami-sr">{said}</span>
    </section>
  );
}

const css = `
.ami-steer { container-type: inline-size; max-width: 640px; }
.ami-steer .ami-head__end { color: var(--muted); }
.ami-steer__state[data-status="running"] { color: var(--accent); }
.ami-steer__state[data-status="paused"] { color: var(--ink); }
.ami-steer__clock { min-width: 44px; }
.ami-steer .ami-head__end .ami-btn { color: var(--ink); }
.ami-steer__plan { padding: 12px 16px; }
.ami-steer__plan > li { position: relative; padding-bottom: 4px; }
.ami-steer__plan > li:not(:last-child)::before { content: ""; position: absolute; left: 6.5px; top: 24px; bottom: -5px; border-left: 1px solid var(--strong); }
.ami-steer__step { display: grid; grid-template-columns: 14px minmax(0, 1fr) auto; align-items: start; gap: 10px; padding: 4px 0; }
.ami-steer__step .ami-mark { margin-top: 3px; }
.ami-steer__step > span:nth-child(2) { color: var(--muted); overflow-wrap: anywhere; }
.ami-steer__plan > li:is([data-state="active"], [data-state="done"]) .ami-steer__step > span:nth-child(2) { color: var(--ink); }
.ami-steer__plan > li[data-state="active"] .ami-steer__step > span:nth-child(2) { font-weight: 600; }
.ami-steer time { grid-column: 3; color: var(--muted); font-size: 12px; line-height: 20px; }
.ami-steer__plan > li > ul { display: grid; gap: 6px; margin: 2px 0 6px 24px; }
.ami-steer__note { display: flex; flex-wrap: wrap; justify-content: flex-end; align-items: center; gap: 4px 6px; min-width: 0; min-height: 38px; padding: 4px 4px 4px 11px; border: 1px dashed var(--strong); border-radius: 8px; background: var(--surface); }
.ami-steer__note > span { flex: 1 1 170px; min-width: 0; padding: 4px 0; overflow-wrap: anywhere; }
.ami-steer__note small { color: var(--muted); font-size: 12px; }
.ami-steer__note[data-taken] { justify-content: flex-start; min-height: 0; padding: 5px 11px; border-style: solid; border-color: var(--line); background: var(--bg); }
.ami-steer__note[data-taken] > span { padding: 0; }
.ami-steer__note .ami-btn { flex: none; min-height: 28px; padding: 0 9px; }
.ami-steer .ami-btn[data-icon] { width: 28px; padding: 0; }
.ami-steer__note[data-taken] { animation: ami-steer-land 1100ms var(--ease) backwards; }
.ami-steer__step > .ami-mark[data-state="done"] { animation: ami-steer-pop 320ms var(--ease); }
@keyframes ami-steer-land { from, 35% { border-color: var(--accent); background: color-mix(in srgb, var(--accent) 10%, var(--surface)); } }
@keyframes ami-steer-pop { from { transform: scale(0.4); } 60% { transform: scale(1.18); } }
.ami-steer__queue { padding: 0 16px 14px; }
.ami-steer h4 { margin-bottom: 7px; color: var(--muted); font-size: 12px; font-weight: 500; }
.ami-steer__queue ul { display: grid; gap: 6px; }
.ami-steer form { padding: 12px; border-top: 1px solid var(--line); background: var(--bg); }
.ami-steer textarea { display: block; padding: 8px 10px; resize: none; field-sizing: content; min-height: 56px; max-height: 160px; }
.ami-steer form > div { display: flex; flex-wrap: wrap; align-items: center; justify-content: flex-end; gap: 8px; margin-top: 8px; }
.ami-steer form p { flex: 1 1 200px; color: var(--muted); font-size: 12px; }
.ami-steer kbd { color: var(--ink); font-size: 12px; white-space: nowrap; }
.ami-steer__empty { padding: 16px; color: var(--muted); }
.ami-steer__over { padding: 12px 16px; border-top: 1px solid var(--line); background: var(--bg); color: var(--muted); }
@media (pointer: coarse) { .ami-steer__note .ami-btn { min-height: 40px; } .ami-steer .ami-btn[data-icon] { width: 40px; } }
`;
