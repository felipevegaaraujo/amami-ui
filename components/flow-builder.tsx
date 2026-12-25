"use client";

import * as React from "react";

/*
 * Flow Builder: an automation from top to bottom, built in place. A plus on every line adds a
 * step, a condition splits the line into named paths, a test run lights the way. Self-contained;
 * MIT, amami-ui.
 */

export type FlowKind = "trigger" | "action" | "agent" | "branch" | "wait";
export type FlowIcon = "webhook" | "schedule" | "form" | "mail" | "message" | "slack" | "database" | "http" | "wait" | "branch" | "user" | "task" | "flash";
export type FlowStatus = "idle" | "running" | "done" | "failed" | "skipped";

export type FlowPath = { id: string; label: string; steps: FlowStep[] };
export type FlowStep = {
  id: string;
  kind: FlowKind;
  title: string;
  detail?: string;
  /** Shown while it runs */
  note?: string;
  icon?: FlowIcon;
  /** Only on a branch: each path has its own steps */
  paths?: FlowPath[];
};

export type FlowTemplate = {
  kind: FlowKind;
  title: string;
  detail?: string;
  icon?: FlowIcon;
  /** The names of a new branch's paths */
  paths?: string[];
};

export type FlowBuilderProps = {
  name?: string;
  /** The first step is the trigger */
  steps?: FlowStep[];
  defaultSteps?: FlowStep[];
  /** Every add, move, removal and undo, always with a new array */
  onStepsChange?: (steps: FlowStep[]) => void;
  /** What the plus offers */
  templates?: FlowTemplate[];
  /** What an empty flow offers */
  triggers?: FlowTemplate[];
  /** The test run, by step id; a path id set to skipped fades the path */
  status?: Record<string, FlowStatus>;
  selected?: string | null;
  defaultSelected?: string | null;
  onSelect?: (id: string | null) => void;
  onRun?: () => void;
  onStop?: () => void;
  /** Height of the canvas in px */
  height?: number;
  className?: string;
};

/* amami:shared core mark clock duration controlled flip width panel icon motion seen */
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
/* amami:end */

const GLYPHS: Record<FlowIcon, keyof typeof ICONS> = {
  webhook: "link", schedule: "clock", form: "file", mail: "send", message: "edit", slack: "edit", database: "folder", http: "open", wait: "clock", branch: "branch", user: "user", task: "check", flash: "play",
};
const KIND_GLYPH: Record<FlowKind, keyof typeof ICONS> = { trigger: "play", action: "tool", agent: "more", branch: "branch", wait: "clock" };
const KIND_WORD: Record<FlowKind, string> = { trigger: "Trigger", action: "Action", agent: "Agent", branch: "If / else", wait: "Wait" };
const STATES: Record<Exclude<FlowStatus, "idle">, { mark: MarkState; word: string }> = {
  running: { mark: "running", word: "Running" }, done: { mark: "done", word: "Passed" }, failed: { mark: "failed", word: "Failed" }, skipped: { mark: "stopped", word: "Skipped" },
};
const TRIGGERS: FlowTemplate[] = [
  { kind: "trigger", icon: "form", title: "Form sent" }, { kind: "trigger", icon: "schedule", title: "At a set time" }, { kind: "trigger", icon: "webhook", title: "Webhook called" },
];
const TEMPLATES: FlowTemplate[] = [
  { kind: "agent", title: "Ask an agent", detail: "Reads, writes or decides" }, { kind: "action", icon: "mail", title: "Send an email" }, { kind: "action", icon: "http", title: "Call an API" },
  { kind: "wait", icon: "wait", title: "Wait", detail: "For a time or an answer" }, { kind: "branch", icon: "branch", title: "If / else", detail: "Splits into paths", paths: ["Yes", "No"] },
];

// Changing the flow. Each returns new arrays and leaves what it was given alone.
const NODE_H = 62;
type Change = (list: FlowStep[]) => FlowStep[];
/** Applies a change to one list: the flow itself (null) or the steps of a path. */
function edit(steps: FlowStep[], listId: string | null, change: Change): FlowStep[] {
  if (listId === null) return change(steps);
  let hit = false;
  const next = steps.map((s) => {
    if (hit || !s.paths) return s;
    const paths = s.paths.map((p) => {
      const inner = p.id === listId ? change(p.steps) : edit(p.steps, listId, change);
      if (inner === p.steps) return p;
      hit = true;
      return { ...p, steps: inner };
    });
    return hit ? { ...s, paths } : s;
  });
  return hit ? next : steps;
}
function removed(list: FlowStep[], id: string) {
  // A branch hands the steps of its first path back up
  return list.flatMap((s) => (s.id === id ? s.paths?.[0]?.steps ?? [] : [s]));
}
function moved(list: FlowStep[], from: number, by: number) {
  const next = [...list];
  next.splice(from + by, 0, ...next.splice(from, 1));
  return next;
}
function idsOf(steps: FlowStep[]): string[] {
  return steps.flatMap((s) => [s.id, ...(s.paths ?? []).flatMap((p) => [p.id, ...idsOf(p.steps)])]);
}
function build(template: FlowTemplate, steps: FlowStep[]): FlowStep {
  const used = new Set(idsOf(steps));
  const fresh = () => { let n = used.size + 1; while (used.has(`step-${n}`)) n++; used.add(`step-${n}`); return `step-${n}`; };
  const { paths, ...rest } = template;
  return { ...rest, id: fresh(), ...(template.kind === "branch" && { paths: (paths?.length ? paths : ["Yes", "No"]).map((label) => ({ id: fresh(), label, steps: [] })) }) };
}

type Spot = { x: number; y: number; faded: boolean };
type Placed = Spot & { type: "step"; step: FlowStep; list: string | null; index: number; count: number; where: string };
type Plus = Spot & { type: "plus"; list: string | null; index: number; label: string };
type Tag = Spot & { type: "tag"; path: FlowPath };
type Wire = { key: string; d: string; faded: boolean; into?: string };

/** From top to bottom; the paths of a branch sit side by side and meet again below. */
function layout(steps: FlowStep[], width: number, status: Record<string, FlowStatus>) {
  const w = width < 480 ? Math.max(124, Math.min(170, (width - 28) / 2)) : 228;
  const gap = width < 480 ? 12 : 28;
  const span = (list: FlowStep[]): number => Math.max(w, ...list.map((s) => (s.paths?.length ? s.paths.reduce((sum, p) => sum + span(p.steps), 0) + (s.paths.length - 1) * gap : w)));
  const items: (Placed | Plus | Tag)[] = [];
  const wires: Wire[] = [];
  const seen = new Set<string>();

  const place = (list: FlowStep[], id: string | null, name: string, x: number, from: number, faded: boolean): number => {
    let y = from;
    // A path starts under its name, 48 above its first step
    let start = id === null ? from : from - 48;
    let last = name && `at the start of ${name}`;
    list.forEach((step, index) => {
      if (seen.has(step.id)) return;
      seen.add(step.id);
      const dim = faded || status[step.id] === "skipped";
      if (index > 0 || id !== null) {
        wires.push({ key: `to ${step.id}`, d: `M${x} ${start}V${y}`, faded: dim, into: step.id });
        items.push({ type: "plus", x, y: y - 24, list: id, index, label: `Add a step ${last}`, faded: dim });
      }
      items.push({ type: "step", x: x - w / 2, y, step, list: id, index, count: list.length, where: name, faded: dim });
      y += NODE_H;
      last = `after ${step.title}`;
      if (step.paths?.length) {
        const spans = step.paths.map((p) => span(p.steps));
        let left = x - (spans.reduce((a, b) => a + b, 0) + (spans.length - 1) * gap) / 2;
        const bus = y + 20;
        const ends = step.paths.map((path, i) => {
          const cx = left + spans[i] / 2;
          left += spans[i] + gap;
          const off = dim || status[path.id] === "skipped";
          const turn = Math.min(8, Math.abs(cx - x));
          const side = Math.sign(cx - x);
          wires.push({ key: `path ${path.id}`, d: side ? `M${x} ${y}V${bus}H${cx - side * turn}Q${cx} ${bus} ${cx} ${bus + turn}V${bus + 18}` : `M${x} ${y}V${bus + 18}`, faded: off });
          items.push({ type: "tag", x: cx, y: bus + 30, path, faded: off });
          const end = place(path.steps, path.id, path.label, cx, bus + 90, off);
          return { cx, end, off, path, side, turn };
        });
        const low = Math.max(...ends.map((e) => e.end)) + 6;
        for (const e of ends) wires.push({ key: `join ${e.path.id}`, d: e.side ? `M${e.cx} ${e.end}V${low - e.turn}Q${e.cx} ${low} ${e.cx - e.side * e.turn} ${low}H${x}` : `M${e.cx} ${e.end}V${low}`, faded: e.off });
        y = low;
        last = `after the paths of ${step.title}`;
      }
      start = y;
      y += 48;
    });
    // Room for the plus that ends the list
    const end = list.length ? start + 48 : from - 20;
    if (id !== null || list.length) {
      const tail = start;
      wires.push({ key: `end ${id ?? ""}`, d: `M${x} ${tail}V${id === null ? tail + 14 : end}`, faded });
      items.push({ type: "plus", x, y: list.length ? tail + 24 : from - 32, list: id, index: list.length, label: `Add a step ${last}`, faded });
    }
    return id === null ? start + 40 : end;
  };
  const full = Math.max(width, span(steps) + (width < 480 ? 16 : 32));
  const height = place(steps, null, "", full / 2, 20, false);
  return { items, wires, w, full, height: height + 16 };
}

export function FlowBuilder({
  name = "Untitled workflow", steps, defaultSteps = [], onStepsChange, templates = TEMPLATES, triggers = TRIGGERS, status = {},
  selected, defaultSelected = null, onSelect, onRun, onStop, height = 420, className,
}: FlowBuilderProps) {
  const id = React.useId();
  const root = React.useRef<HTMLElement>(null);
  const view = React.useRef<HTMLDivElement>(null);
  const canvas = React.useRef<HTMLDivElement>(null);
  const menu = React.useRef<HTMLDivElement>(null);
  const [flow, setFlow] = useControlled(steps, defaultSteps, onStepsChange);
  const [picked, setPicked] = useControlled<string | null>(selected, defaultSelected, onSelect);
  const [past, setPast] = React.useState<FlowStep[][]>([]);
  const [adding, setAdding] = React.useState<{ list: string | null; index: number; label: string; left: number; top: number; up: boolean } | null>(null);
  const [said, setSaid] = React.useState("");
  const [times, setTimes] = React.useState<Record<string, { from: number; ms?: number }>>({});
  const next = React.useRef<string | null>(null);
  const width = useWidth(view) || 760;
  const running = Object.values(status).includes("running");
  const now = useClock(running, 200);
  useSeen(root);
  useFlip(canvas);

  const map = layout(flow, width, status);
  const placed = map.items.filter((i): i is Placed => i.type === "step");
  const chosen = placed.find((p) => p.step.id === picked);
  const nodeId = (step: string) => `${id}-${step}`;
  const counts = Object.entries(status);
  const failed = placed.find((p) => status[p.step.id] === "failed");
  const passed = placed.length > 0 && !running && !failed && placed.some((p) => status[p.step.id] === "done") && placed.every((p) => p.faded || status[p.step.id] === "done" || status[p.step.id] === "skipped");
  const result = running ? "Test is running" : failed ? `${failed.step.title} failed` : passed ? "Test passed" : "";

  // How long each step takes is measured from the status that comes in
  const feed = JSON.stringify(counts);
  React.useEffect(() => {
    setTimes((was) => {
      const at = Date.now();
      const out: typeof was = {};
      for (const [key, s] of Object.entries(status)) {
        if (s === "running") out[key] = was[key] && was[key].ms === undefined ? was[key] : { from: at };
        else if ((s === "done" || s === "failed") && was[key]) out[key] = { from: was[key].from, ms: was[key].ms ?? at - was[key].from };
      }
      return out;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `feed` stands for `status`
  }, [feed]);

  // Opens centred, and stays centred when paths make it wider
  React.useLayoutEffect(() => {
    const el = view.current;
    if (el) el.scrollLeft = (map.full - el.clientWidth) / 2;
  }, [map.full]);
  React.useLayoutEffect(() => {
    if (next.current === null) return;
    const to = document.getElementById(nodeId(next.current));
    next.current = null;
    to?.focus({ preventScroll: true });
    to?.scrollIntoView?.({ block: "nearest", inline: "nearest" });
  });
  React.useLayoutEffect(() => { if (adding) menu.current?.querySelector<HTMLElement>("[role=menuitem]")?.focus({ preventScroll: true }); }, [adding]);
  React.useEffect(() => {
    if (!adding) return;
    const away = (e: PointerEvent) => { if (!menu.current?.contains(e.target as Node)) setAdding(null); };
    document.addEventListener("pointerdown", away);
    return () => document.removeEventListener("pointerdown", away);
  }, [adding]);

  const commit = (to: FlowStep[], words: string, focus?: string | null) => {
    if (to === flow) return;
    setPast([...past.slice(-49), flow]);
    setFlow(to);
    setSaid(words);
    if (focus) next.current = focus;
  };
  const undo = () => {
    if (!past.length) return;
    setPast(past.slice(0, -1));
    setFlow(past[past.length - 1]);
    setSaid("Undone");
  };
  const add = (template: FlowTemplate) => {
    const step = build(template, flow);
    const { list, index } = adding ?? { list: null, index: 0 };
    setAdding(null);
    commit(edit(flow, list, (l) => [...l.slice(0, index), step, ...l.slice(index)]), `${step.title} added`, step.id);
  };
  // The trigger stays first, and goes only when it is the last one left
  const fixed = (p: Placed) => p.list === null && p.index === 0;
  const canRemove = (p: Placed) => !fixed(p) || flow.length === 1;
  const canMove = (p: Placed, by: number) => !fixed(p) && p.index + by >= (p.list === null ? 1 : 0) && p.index + by < p.count;
  const remove = (p: Placed) => {
    if (!canRemove(p)) return;
    if (picked === p.step.id) setPicked(null);
    commit(edit(flow, p.list, (l) => removed(l, p.step.id)), `${p.step.title} removed`, (placed[placed.indexOf(p) - 1] ?? placed[1])?.step.id);
  };
  const move = (p: Placed, by: number, focus = true) => { if (canMove(p, by)) commit(edit(flow, p.list, (l) => moved(l, p.index, by)), `${p.step.title} moved ${by < 0 ? "up" : "down"}`, focus ? p.step.id : null); };

  const openMenu = (p: Plus) => {
    const el = view.current!;
    const top = p.y - el.scrollTop;
    const tall = Math.min(height - 24, templates.length * 46 + 10);
    const up = top + 16 + tall > height && top - 16 - tall > -40;
    setAdding({ list: p.list, index: p.index, label: p.label, left: Math.min(el.clientWidth - 238, Math.max(8, p.x - el.scrollLeft - 115)), top: up ? top - 16 : Math.min(top + 16, Math.max(8, height - tall - 8)), up });
  };
  const closeMenu = () => {
    const at = adding;
    setAdding(null);
    [...root.current!.querySelectorAll<HTMLElement>("[data-plus]")].find((b) => b.getAttribute("aria-label") === at?.label)?.focus();
  };
  const menuKeys = (e: React.KeyboardEvent) => {
    const all = [...menu.current!.querySelectorAll<HTMLElement>("[role=menuitem]")];
    const i = all.indexOf(document.activeElement as HTMLElement);
    const to = { ArrowDown: (i + 1) % all.length, ArrowUp: (i + all.length - 1) % all.length, Home: 0, End: all.length - 1 }[e.key];
    if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); closeMenu(); } else if (e.key === "Tab") setAdding(null);
    if (to === undefined) return;
    e.preventDefault();
    e.stopPropagation();
    all[to].focus();
  };
  const stepKeys = (e: React.KeyboardEvent, p: Placed) => {
    const up = e.key === "ArrowUp";
    if (e.altKey && (up || e.key === "ArrowDown")) { e.preventDefault(); return move(p, up ? -1 : 1); }
    if (e.key === "Backspace" || e.key === "Delete") { e.preventDefault(); if (!e.repeat) remove(p); return; }
    const i = placed.indexOf(p);
    const to = { ArrowUp: i - 1, ArrowDown: i + 1, Home: 0, End: placed.length - 1 }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    const target = placed[to] && document.getElementById(nodeId(placed[to].step.id));
    target?.focus({ preventScroll: true });
    target?.scrollIntoView?.({ block: "nearest", inline: "nearest" });
  };

  const pan = React.useRef<{ x: number; y: number; left: number; top: number } | null>(null);
  // Only the first look comes in one after another; what is added later is there at once
  const enter = (i: number) => ({ "--i": said ? 0 : Math.min(i, 16) });

  return (
    <section
      ref={root} className={cx("ami ami-panel ami-flow", className)} aria-label={name}
      onKeyDown={(e) => {
        if ((e.metaKey || e.ctrlKey) && !e.shiftKey && e.key.toLowerCase() === "z") { e.preventDefault(); undo(); }
        if (e.key === "Escape" && picked !== null) { e.preventDefault(); setPicked(null); }
      }}
    >
      <Base />
      <PanelStyle />
      <MotionStyle />
      <style href="ami-flow-1" precedence="ami">{css}</style>
      <header className="ami-head">
        <h3>{name}</h3>
        <span key={result} className="ami-swap" data-bad={(!running && failed && true) || undefined}>{result || `${placed.length} ${placed.length === 1 ? "step" : "steps"}`}</span>
        <div className="ami-head__end">
          <button type="button" className="ami-btn" disabled={!past.length} aria-keyshortcuts="Meta+Z Control+Z" onClick={undo}><Icon name="undo" size={14} />Undo</button>
          {running && onStop ? <button type="button" className="ami-btn" onClick={onStop}><Icon name="stop" size={14} />Stop</button>
            : onRun && <button type="button" className="ami-btn" data-kind="primary" disabled={placed.length < 2 || running} onClick={onRun}><Icon name="play" size={14} />Run test</button>}
        </div>
      </header>
      <p className="ami-sr" role="status">{said}</p>
      <p className="ami-sr" role="status">{result}</p>
      <div className="ami-flow__frame">
        <div
          ref={view} className="ami-flow__view" role="region" aria-label={`${name}, steps`} tabIndex={0} style={{ height: flow.length ? height : undefined }}
          onScroll={() => adding && setAdding(null)}
          onPointerDown={(e) => {
            if (e.pointerType !== "mouse" || e.button || (e.target as HTMLElement).closest("button")) return;
            pan.current = { x: e.clientX, y: e.clientY, left: e.currentTarget.scrollLeft, top: e.currentTarget.scrollTop };
            e.currentTarget.setPointerCapture?.(e.pointerId);
          }}
          onPointerMove={(e) => { const p = pan.current; if (p) { e.currentTarget.scrollLeft = p.left - (e.clientX - p.x); e.currentTarget.scrollTop = p.top - (e.clientY - p.y); } }}
          onPointerUp={() => { pan.current = null; }} onPointerCancel={() => { pan.current = null; }}
        >
          {!flow.length ? (
            <div className="ami-flow__start">
              <h4>What starts this flow?</h4>
              <ul>{triggers.map((t, i) => <li key={i} className="ami-in" style={{ "--i": i } as React.CSSProperties}><button type="button" className="ami-btn" onClick={() => add(t)}><Icon name={t.icon ? GLYPHS[t.icon] : KIND_GLYPH[t.kind]} size={14} />{t.title}</button></li>)}</ul>
            </div>
          ) : (
            <div ref={canvas} style={{ width: map.full, height: map.height }}>
              <svg width={map.full} height={map.height} aria-hidden="true">
                {map.wires.map((l, i) => <path key={l.key} d={l.d} className="ami-draw" pathLength={1} style={enter(i) as React.CSSProperties} data-faded={l.faded || undefined} data-on={(l.into && ["running", "done", "failed"].includes(status[l.into])) || undefined} />)}
              </svg>
              {map.wires.map((l) => l.into && status[l.into] === "running" && <i key={l.key} className="ami-flow__light" style={{ offsetPath: `path("${l.d}")` }} />)}
              <ol aria-label="Steps">
                {map.items.map((item, i) => {
                  if (item.type === "tag") return <li key={`tag ${item.path.id}`} data-flip={`tag ${item.path.id}`} className="ami-flow__tag" style={{ left: item.x, top: item.y, maxWidth: map.w }} data-faded={item.faded || undefined}><span className="ami-pop-in" title={item.path.label} style={{ animationDelay: `${said ? 120 : 60 + Math.min(i, 16) * 45}ms` }}><span className="ami-sr">Path </span>{item.path.label}<span className="ami-sr">{item.faded ? ", skipped" : ""}</span></span></li>;
                  if (item.type === "plus") {
                    const open = adding?.list === item.list && adding.index === item.index;
                    return <li key={`plus ${item.list} ${item.index}`} className="ami-flow__plus" style={{ left: item.x, top: item.y }}><button type="button" data-plus="" className="ami-pop-in" aria-label={item.label} title={item.label} aria-haspopup="menu" aria-expanded={open} style={{ animationDelay: `${said ? 260 : 160 + Math.min(i, 16) * 45}ms` }} onPointerDown={(e) => { if (open) e.stopPropagation(); }} onClick={() => (open ? closeMenu() : openMenu(item))}><Icon name="plus" size={12} /></button></li>;
                  }
                  const { step } = item;
                  const raw = item.faded ? "skipped" : status[step.id] ?? "idle";
                  const state = raw === "idle" ? undefined : STATES[raw];
                  const time = times[step.id];
                  const ms = time && raw !== "skipped" ? time.ms ?? now - time.from : undefined;
                  return (
                    <li key={step.id} data-flip={step.id} style={{ left: item.x, top: item.y, width: map.w }}>
                      <button
                        type="button" id={nodeId(step.id)} className="ami-in" style={enter(i) as React.CSSProperties} data-kind={step.kind} data-status={raw} title={[step.title, step.detail].filter(Boolean).join(", ")}
                        aria-pressed={picked === step.id} aria-keyshortcuts="Alt+ArrowUp Alt+ArrowDown Backspace" onClick={() => setPicked(picked === step.id ? null : step.id)} onKeyDown={(e) => stepKeys(e, item)}
                      >
                        {raw === "running" && <em />}
                        <span className="ami-flow__glyph" aria-hidden="true"><Icon name={step.icon ? GLYPHS[step.icon] : KIND_GLYPH[step.kind]} size={14} /></span>
                        <span className="ami-flow__text">
                          <b>{step.title}</b><span className="ami-sr">, {KIND_WORD[step.kind]}{item.where ? `, in ${item.where}` : ""}, </span>
                          {state ? (
                            <span key={raw} className="ami-flow__state" data-status={raw}><Mark state={state.mark} /><span className={raw === "running" ? "ami-shimmer" : undefined}>{state.word}</span>{ms !== undefined && <span suppressHydrationWarning>{formatDuration(ms)}</span>}</span>
                          ) : <span>{step.detail ?? KIND_WORD[step.kind]}</span>}
                        </span>
                        {raw === "running" && <span className="ami-flow__sweep" aria-hidden="true" />}
                      </button>
                    </li>
                  );
                })}
              </ol>
            </div>
          )}
        </div>
        {adding && (
          <div ref={menu} role="menu" aria-label={adding.label} className="ami-pop ami-pop-in ami-flow__menu" data-up={adding.up || undefined} style={{ left: adding.left, top: adding.top, maxHeight: height - 24 }} onKeyDown={menuKeys}>
            {templates.map((t, i) => (
              <button key={i} type="button" role="menuitem" tabIndex={-1} onClick={() => add(t)}>
                <Icon name={t.icon ? GLYPHS[t.icon] : KIND_GLYPH[t.kind]} size={14} /><span><b>{t.title}</b>{t.detail && <span>{t.detail}</span>}</span>
              </button>
            ))}
          </div>
        )}
      </div>
      {chosen && (
        <div className="ami-flow__foot ami-pop-in" role="group" aria-label={`${chosen.step.title}, change`}>
          <div><b>{chosen.step.title}</b><span>{chosen.step.note ?? chosen.step.detail ?? KIND_WORD[chosen.step.kind]}</span></div>
          <button type="button" className="ami-btn" aria-disabled={!canMove(chosen, -1)} onClick={() => move(chosen, -1, false)}><Icon name="up" size={14} />Up</button>
          <button type="button" className="ami-btn" aria-disabled={!canMove(chosen, 1)} onClick={() => move(chosen, 1, false)}><Icon name="down" size={14} />Down</button>
          <button type="button" className="ami-btn" aria-disabled={!canRemove(chosen)} onClick={() => remove(chosen)}><Icon name="trash" size={14} />Remove</button>
        </div>
      )}
    </section>
  );
}

const css = `
.ami-flow { container-type: inline-size; }
.ami-flow .ami-head > span[data-bad] { color: var(--bad); }
.ami-flow__frame { position: relative; background: var(--bg); }
.ami-flow__view { overflow: auto; cursor: grab; overscroll-behavior: contain; }
.ami-flow__view:active { cursor: grabbing; }
.ami-flow__view:focus-visible { outline-offset: -2px; }
.ami-flow__view > div { position: relative; }
.ami-flow__view svg:not(.ami-icon, .ami-mark svg) { position: absolute; inset: 0; }
.ami-flow__view > div > svg path { fill: none; stroke: var(--strong); transition: d 320ms var(--ease), stroke 300ms; animation-duration: 420ms; }
.ami-flow__view > div > svg path[data-on] { stroke: var(--ink); }
.ami-flow__view > div > svg path[data-faded] { stroke: var(--line); }
.ami-flow__light { position: absolute; z-index: 1; left: 0; top: 0; width: 22px; height: 5px; border-radius: 3px; background: linear-gradient(90deg, transparent, var(--accent)); offset-anchor: right; opacity: 0; animation: ami-flow-go 420ms ease-in; pointer-events: none; }
.ami-flow ol > li { position: absolute; }
.ami-flow ol > li > button[data-kind] { position: relative; display: flex; align-items: center; gap: 10px; width: 100%; height: 62px; padding: 0 12px; border: 1px solid var(--strong); border-radius: 8px; background: var(--surface); text-align: left; overflow: hidden; cursor: pointer; transition: border-color 160ms, color 200ms; }
.ami-flow ol > li > button[data-kind="trigger"] { border-radius: 31px; padding-left: 14px; }
.ami-flow ol > li > button[data-kind]:hover { border-color: var(--ink); }
.ami-flow ol > li > button[aria-pressed="true"] { border-color: var(--accent); box-shadow: inset 0 0 0 1px var(--accent); }
.ami-flow ol > li > button[data-status="running"] { border-color: var(--accent); }
.ami-flow ol > li > button[data-status="failed"] { border-color: var(--bad); }
.ami-flow ol > li > button[data-status="skipped"] { border-color: var(--line); color: var(--muted); }
.ami-flow__glyph { flex: none; display: grid; place-items: center; width: 28px; height: 28px; border-radius: 6px; background: var(--fill); }
.ami-flow [data-kind="agent"] .ami-flow__glyph { border-radius: 50%; }
.ami-flow__text { display: grid; min-width: 0; line-height: 18px; }
.ami-flow__text > :not(.ami-sr) { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ami-flow b { font-weight: 500; }
.ami-flow__text > span:not(.ami-sr) { color: var(--muted); font-size: 12px; }
.ami-flow__text > .ami-flow__state { display: flex; align-items: center; gap: 6px; transform-origin: left; animation: ami-flow-pop 300ms var(--ease) backwards; }
.ami-flow__text > .ami-flow__state[data-status="failed"] { color: var(--bad); }
.ami-flow em { position: absolute; inset: 0; background: linear-gradient(color-mix(in srgb, var(--accent) 16%, transparent), transparent); animation: ami-flow-floor 620ms ease-out 300ms backwards; pointer-events: none; }
.ami-flow__sweep { position: absolute; left: 0; right: 0; bottom: 0; height: 2px; overflow: hidden; }
.ami-flow__sweep::after { content: ""; position: absolute; inset: 0 60% 0 0; background: var(--accent); animation: ami-flow-sweep 1.3s ease-in-out infinite; }
.ami-flow__tag { transform: translate(-50%, -50%); }
.ami-flow__tag > span { display: block; padding: 1px 8px; border: 1px solid var(--strong); border-radius: 4px; background: var(--surface); font-size: 12px; font-weight: 500; line-height: 20px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; transition: color 200ms, border-color 200ms; }
.ami-flow__tag[data-faded] > span { border-color: var(--line); color: var(--muted); text-decoration: line-through; }
.ami-flow__plus { width: 0; height: 0; }
.ami-flow__plus > button { position: absolute; display: grid; place-items: center; width: 22px; height: 22px; margin: -11px; padding: 0; border: 1px solid var(--strong); border-radius: 50%; background: var(--surface); color: var(--muted); cursor: pointer; transition: border-color 120ms, color 120ms, background-color 120ms; }
.ami-flow__plus > button::before { content: ""; position: absolute; inset: -7px; }
.ami-flow__plus > button:is(:hover, [aria-expanded="true"], :focus-visible) { border-color: var(--ink); background: var(--ink); color: var(--surface); }
@keyframes ami-flow-go { from { offset-distance: 0%; opacity: 1; } to { offset-distance: 100%; opacity: 1; } }
@keyframes ami-flow-floor { from { clip-path: inset(0 0 100%); } }
@keyframes ami-flow-pop { from { opacity: 0; transform: scale(0.8); } 65% { transform: scale(1.06); } }
@keyframes ami-flow-sweep { from { transform: translateX(-100%); } to { transform: translateX(250%); } }
.ami-flow__menu { position: absolute; z-index: 3; width: 230px; padding: 5px; overflow-y: auto; }
.ami-flow__menu[data-up] { translate: 0 -100%; }
.ami-flow__menu button { display: flex; align-items: center; gap: 11px; width: 100%; min-height: 46px; padding: 4px 10px; border: 0; border-radius: 8px; background: none; text-align: left; cursor: pointer; }
.ami-flow__menu button:is(:hover, :focus-visible) { background: var(--fill); }
.ami-flow__menu button:focus-visible { outline: none; }
.ami-flow__menu button > span { display: grid; line-height: 18px; }
.ami-flow__menu button b + span { color: var(--muted); font-size: 12px; }
.ami-flow__start { display: grid; justify-items: center; gap: 14px; padding: 48px 16px; text-align: center; cursor: default; }
.ami-flow__start h4 { font-size: 14px; font-weight: 600; }
.ami-flow__start ul { display: flex; flex-wrap: wrap; justify-content: center; gap: 8px; }
.ami-flow__foot { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; padding: 10px 10px 10px 16px; border-top: 1px solid var(--line); }
.ami-flow__foot > div { flex: 1 1 160px; display: grid; min-width: 0; }
.ami-flow__foot > div > * { overflow-wrap: anywhere; }
.ami-flow__foot > div > span { color: var(--muted); font-size: 12px; }
@media (pointer: coarse) { .ami-flow__plus > button::before { inset: -12px; } }
@container (max-width: 480px) { .ami-flow__foot > div { flex-basis: 100%; } .ami-flow ol > li > button[data-kind] { gap: 7px; padding: 0 8px; } .ami-flow ol > li > button[data-kind="trigger"] { padding-left: 11px; } .ami-flow__glyph { width: 22px; height: 22px; } .ami-flow .ami-flow__text > b:not(.ami-sr) { display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; line-height: 16px; white-space: normal; } }
`;
