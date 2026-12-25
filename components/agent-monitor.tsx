"use client";

import * as React from "react";

/*
 * Agent Monitor: one agent kept in view. What it is doing now, for how long and at what cost,
 * a strip showing where the time went, and the exact command when it needs you. MIT, amami-ui.
 */

export type AgentRunState = "idle" | "running" | "waiting" | "paused" | "finished" | "failed" | "cancelled";
export type AgentStepKind = "read" | "search" | "edit" | "run" | "think" | "web";

export type AgentRunStep = {
  id: string;
  label: string;
  kind?: AgentStepKind;
  /** Logo of the tool it used */
  icon?: React.ReactNode;
  state: "queued" | "running" | "done" | "failed";
  since?: number;
  /** How long it took, in ms */
  took?: number;
  tool?: string;
  detail?: string;
  output?: string;
};

export type AgentMonitorProps = {
  state?: AgentRunState;
  agent?: { name: string; role?: string; mark?: React.ReactNode };
  /** Oldest first */
  steps?: AgentRunStep[];
  /** Replaces the running step's label */
  current?: { label: string; kind?: AgentStepKind; icon?: React.ReactNode };
  since?: number;
  until?: number;
  /** Time spent paused in ms, left out of the clock */
  pausedFor?: number;
  cost?: number;
  ask?: { title: string; command?: string; icon?: React.ReactNode };
  outcome?: { added?: number; removed?: number; files?: number; note?: string };
  error?: string;
  onAllow?: () => void;
  onDecline?: () => void;
  onPause?: () => void;
  onResume?: () => void;
  onCancel?: () => void;
  onRetry?: () => void;
  onOpenLog?: () => void;
  defaultFolded?: boolean;
  className?: string;
};

/* amami:shared core mark clock duration panel icon face motion flip morph roll */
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

const STATES: Record<AgentRunState, { word: string; mark: MarkState }> = {
  idle: { word: "Idle", mark: "queued" }, running: { word: "Running", mark: "running" }, waiting: { word: "Needs you", mark: "waiting" },
  paused: { word: "Paused", mark: "stopped" }, finished: { word: "Finished", mark: "done" }, failed: { word: "Failed", mark: "failed" },
  cancelled: { word: "Cancelled", mark: "stopped" },
};
const dollars = (n: number) => `$${(Number.isFinite(n) ? n : 0).toFixed(2)}`;
const KIND_ICON = { read: "file", search: "search", edit: "edit", run: "play", think: "clock", web: "link" } as const;

/** Text that gives way to its successor: the old words leave upwards while the new ones arrive. */
function Change({ text }: { text: string }) {
  const [was, setWas] = React.useState("");
  React.useLayoutEffect(() => () => setWas(text), [text]);
  return (
    <span className="ami-monitor__change">
      <span key={text} title={text}>{text}</span>
      {was && was !== text && <i key={`${was}/${text}`} aria-hidden="true" data-old={was} />}
    </span>
  );
}

export function AgentMonitor({
  state = "idle", agent = { name: "Agent" }, steps = [], current, since, until, pausedFor = 0, cost, ask, outcome, error,
  onAllow, onDecline, onPause, onResume, onCancel, onRetry, onOpenLog, defaultFolded = false, className,
}: AgentMonitorProps) {
  const id = React.useId();
  const root = React.useRef<HTMLElement>(null);
  const list = React.useRef<HTMLOListElement>(null);
  const [lit, setLit] = React.useState<string | null>(null);
  const [folded, setFolded] = React.useState(defaultFolded);
  const [openId, setOpenId] = React.useState<string | null>(null);
  const now = useClock(state === "running");
  // Waiting and paused runs stand still at the moment they stopped
  const [held, setHeld] = React.useState<number | null>(null);
  React.useEffect(() => { setHeld(state === "waiting" || state === "paused" ? Date.now() : null); }, [state]);
  const time = until ?? held ?? now;
  useMorph(root);
  useFlip(list);

  const active = steps.find((s) => s.state === "running");
  const past = steps.filter((s) => s.state === "done" || s.state === "failed");
  const { word, mark } = STATES[state];
  const lookOf = (s: { icon?: React.ReactNode; kind?: AgentStepKind }) => s.icon ?? <Icon name={s.kind ? KIND_ICON[s.kind] : "tool"} size={14} />;
  const spent = (s: AgentRunStep) => Math.max(0, s.took ?? (s.state === "running" && s.since !== undefined ? time - s.since : 0));
  const strip = steps.filter((s) => spent(s) > 0);
  const changes = outcome && [
    outcome.files !== undefined && `${outcome.files} ${outcome.files === 1 ? "file" : "files"}`,
    outcome.added !== undefined && `+${outcome.added}`, outcome.removed !== undefined && `−${outcome.removed}`,
  ].filter(Boolean).join("  ");
  const headline = state === "waiting" ? ask?.title ?? "Waiting for your answer"
    : state === "failed" ? error ?? "The run stopped with an error"
    : state === "finished" ? outcome?.note ?? "All steps are done"
    : state === "cancelled" ? "Stopped before it was done"
    : state === "idle" ? "Nothing to do yet"
    : current?.label ?? active?.label ?? "Getting started";
  const clock = since !== undefined && state !== "idle" ? formatDuration(time - since - pausedFor) : undefined;

  const point = (step: string | null, scroll = false) => {
    setLit(step);
    if (!scroll || !step || !list.current) return;
    const row = [...list.current.children].find((n) => (n as HTMLElement).dataset.flip === step) as HTMLElement | undefined;
    if (row) list.current.scrollTop = Math.min(row.offsetTop - list.current.offsetTop, Math.max(list.current.scrollTop, row.offsetTop - list.current.offsetTop + row.offsetHeight - list.current.clientHeight));
  };

  // The pressed control may be gone after the state changes; keep focus on the card
  const act = (run?: () => void) => { run?.(); root.current?.focus(); };
  const fold = (next: boolean) => {
    setFolded(next);
    requestAnimationFrame(() => root.current?.querySelector<HTMLElement>(".ami-monitor__fold")?.focus());
  };
  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Escape" && openId) {
      e.preventDefault();
      root.current?.querySelector<HTMLElement>(`[aria-expanded="true"][data-step]`)?.focus();
      return setOpenId(null);
    }
    if (state !== "waiting" || e.target !== e.currentTarget || e.repeat) return;
    const run = e.key === "Enter" ? onAllow : e.key === "Escape" ? onDecline : undefined;
    if (!run) return;
    e.preventDefault();
    run();
  };

  return (
    <section
      ref={root} className={cx("ami ami-panel ami-monitor", className)} data-state={state}
      aria-label={`${agent.name}, ${word}: ${headline}`} tabIndex={state === "waiting" && !folded ? 0 : -1} onKeyDown={onKeyDown}
    >
      <Base />
      <PanelStyle />
      <MotionStyle />
      <style href="ami-monitor-2" precedence="ami">{css}</style>
      <header>
        <Face name={agent.name} logo={agent.mark} />
        <div>
          <h3 title={agent.name}>{agent.name}</h3>
          {folded ? <div className="ami-monitor__brief"><Change text={headline} /></div> : agent.role && <p title={agent.role}>{agent.role}</p>}
        </div>
        {folded && past.length + (active ? 1 : 0) > 0 && (
          <span className="ami-monitor__used" aria-hidden="true">
            {[...past, ...(active ? [active] : [])].slice(-4).map((s) => (
              <span key={s.id} className="ami-in" data-on={s === active || undefined} title={`${s.label}${s.took !== undefined ? `, ${formatDuration(s.took)}` : ""}`}>{lookOf(s)}</span>
            ))}
          </span>
        )}
        <span className="ami-monitor__state" role="status"><Mark key={mark} state={mark} /><Change text={word} /></span>
        <button type="button" className="ami-btn ami-monitor__fold" data-kind="quiet" aria-expanded={!folded} aria-label={`${folded ? "Show" : "Hide"} what ${agent.name} is doing`} onClick={() => fold(!folded)}>
          <Icon name={folded ? "down" : "up"} />
        </button>
      </header>
      {!folded && (
        <>
          <div className="ami-monitor__now">
            <p key={headline} className="ami-monitor__headline">{headline}</p>
            {state === "waiting" && ask?.command && (
              <pre className="ami-in" tabIndex={0} aria-label="Command it wants to run">{ask.icon}<code>{ask.command}</code></pre>
            )}
            {state === "finished" && changes && <p className="ami-monitor__changes">{changes}</p>}
            <dl>
              {clock && <div><dt>Time</dt><dd suppressHydrationWarning>{clock}</dd></div>}
              {cost !== undefined && <div><dt>Cost</dt><dd className={state === "running" ? "ami-shimmer" : undefined}><Roll text={dollars(cost)} /></dd></div>}
              {steps.length > 0 && <div><dt>Steps</dt><dd>{past.length} of {steps.length}</dd></div>}
            </dl>
          </div>
          {strip.length > 0 && (
            <div className="ami-monitor__strip" data-dim={lit || openId ? "" : undefined} data-over={state === "finished" || undefined} role="img" aria-label={`Time per step: ${strip.map((s) => `${s.label} ${formatDuration(spent(s))}`).join(", ")}`} suppressHydrationWarning>
              {strip.map((s) => <i key={s.id} className={s.state === "running" && state === "running" ? "ami-sheen" : undefined} data-state={s.state} data-lit={openId === s.id || lit === s.id || undefined} onPointerEnter={() => point(s.id, true)} onPointerLeave={() => point(null)} style={{ flexGrow: spent(s) }} suppressHydrationWarning />)}
              {state === "waiting" && <i data-state="waiting" />}
            </div>
          )}
          {past.length > 0 && (
            <ol ref={list} className="ami-monitor__steps" aria-label="Finished steps" tabIndex={0}>
              {past.toReversed().map((s) => {
                const open = openId === s.id;
                const more = !!(s.tool || s.detail || s.output);
                const row = (
                  <>
                    <span className="ami-monitor__icon" aria-hidden="true">{lookOf(s)}</span>
                    <span className="ami-monitor__label" title={s.label}>{s.label}</span>
                    {s.state === "failed" && <span className="ami-monitor__bad">Failed</span>}
                    {s.took !== undefined && <span className="ami-monitor__took">{formatDuration(s.took)}</span>}
                  </>
                );
                return (
                  <li key={s.id} data-flip={s.id} data-lit={lit === s.id || undefined} onPointerEnter={() => point(s.id)} onPointerLeave={() => point(null)}>
                    {more
                      ? <button type="button" data-step="" aria-expanded={open} aria-controls={`${id}-${s.id}`} onClick={() => setOpenId(open ? null : s.id)}>{row}</button>
                      : <div>{row}</div>}
                    {more && open && (
                      <div id={`${id}-${s.id}`} className="ami-monitor__info ami-pop-in">
                        {s.tool && <span className="ami-mono">{s.tool}</span>}
                        {s.detail && <p>{s.detail}</p>}
                        {s.output && <pre tabIndex={0} aria-label="Output"><code>{s.output}</code></pre>}
                      </div>
                    )}
                  </li>
                );
              })}
            </ol>
          )}
          <footer key={state} className="ami-swap">
            {state === "waiting" && onAllow && <button type="button" className="ami-btn" data-kind="primary" onClick={() => act(onAllow)}>Allow</button>}
            {state === "waiting" && onDecline && <button type="button" className="ami-btn" onClick={() => act(onDecline)}>Decline</button>}
            {state === "running" && onPause && <button type="button" className="ami-btn" onClick={() => act(onPause)}><Icon name="pause" size={14} />Pause</button>}
            {state === "paused" && onResume && <button type="button" className="ami-btn" data-kind="primary" onClick={() => act(onResume)}><Icon name="play" size={14} />Resume</button>}
            {(state === "running" || state === "paused") && onCancel && <button type="button" className="ami-btn" onClick={() => act(onCancel)}>Cancel</button>}
            {state === "failed" && onRetry && <button type="button" className="ami-btn" data-kind="primary" onClick={() => act(onRetry)}>Retry</button>}
            {onOpenLog && <button type="button" className="ami-btn" data-kind="quiet" onClick={onOpenLog}>Open log</button>}
          </footer>
        </>
      )}
    </section>
  );
}

const css = `
.ami-monitor { container-type: inline-size; max-width: 440px; }
.ami-monitor > header { display: flex; align-items: center; gap: 10px; min-height: 56px; padding: 8px 8px 8px 16px; }
.ami-monitor > header > div { flex: 1 1 0; min-width: 0; line-height: 1.35; }
.ami-monitor h3 { font-size: 14px; font-weight: 600; letter-spacing: -0.02em; }
.ami-monitor > header :is(h3, p) { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ami-monitor > header p { color: var(--muted); font-size: 12px; }
.ami-monitor__state { display: inline-flex; align-items: center; gap: 6px; white-space: nowrap; }
.ami-monitor[data-state="waiting"] .ami-monitor__state { color: var(--warn); }
.ami-monitor[data-state="failed"] .ami-monitor__state { color: var(--bad); }
.ami-monitor__brief { color: var(--muted); font-size: 12px; }
.ami-monitor__fold { width: 32px; padding: 0; color: var(--muted); }
.ami-monitor__now { padding: 14px 16px 16px; border-top: 1px solid var(--line); }
.ami-monitor__headline { font-size: 18px; font-weight: 600; line-height: 1.3; letter-spacing: -0.03em; overflow-wrap: anywhere; }
.ami-monitor__changes { margin-top: 4px; color: var(--body); white-space: pre-wrap; }
.ami-monitor pre { overflow-x: auto; border: 1px solid var(--line); border-radius: 6px; background: var(--bg); font-family: var(--mono); font-size: 13px; }
.ami-monitor__now pre { display: flex; align-items: center; gap: 8px; margin-top: 10px; padding: 9px 11px; }
.ami-monitor__now pre svg { flex: none; width: 14px; height: 14px; }
.ami-monitor dl { display: flex; gap: 28px; margin-top: 14px; }
.ami-monitor dt { color: var(--muted); font-size: 12px; }
.ami-monitor dd { font-weight: 500; }
.ami-monitor__strip { display: flex; gap: 2px; height: 6px; margin: 0 16px 14px; }
.ami-monitor__strip i { flex: 1 1 0; min-width: 3px; border-radius: 1px; background: var(--strong); transition: flex-grow 300ms linear, background-color 260ms, opacity 160ms; }
.ami-monitor__strip i[data-state="running"] { background: var(--accent); }
.ami-monitor__strip i[data-state="failed"] { background: var(--bad); }
.ami-monitor__strip[data-over] i { background: var(--ink); }
.ami-monitor__strip[data-dim] i:not([data-lit]) { opacity: 0.4; }
.ami-monitor__strip i[data-lit] { background: var(--ink); }
.ami-monitor__strip i[data-state="waiting"] { flex: 0 0 22px; background: var(--warn); animation: ami-monitor-breathe 2.2s ease-in-out infinite; }
.ami-monitor__steps { max-height: 216px; overflow-y: auto; padding: 5px 0; border-top: 1px solid var(--line); }
.ami-monitor__steps:focus-visible { outline-offset: -2px; }
.ami-monitor__steps li > :is(button, div:first-child) { display: flex; align-items: center; gap: 9px; width: 100%; min-height: 32px; padding: 4px 16px; border: 0; background: none; text-align: left; }
.ami-monitor__steps li > button { cursor: pointer; }
.ami-monitor__steps li[data-lit] > button { background: var(--fill); }
.ami-monitor__steps li > button:focus-visible { outline-offset: -2px; }
.ami-monitor__icon { flex: none; display: grid; place-items: center; width: 14px; height: 14px; color: var(--muted); }
.ami-monitor__icon svg { width: 14px; height: 14px; }
.ami-monitor__label { flex: 1 1 0; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ami-monitor__took { color: var(--muted); font-size: 12px; }
.ami-monitor__bad { color: var(--bad); font-size: 12px; }
.ami-monitor__info { padding: 2px 16px 10px 39px; color: var(--body); }
.ami-monitor__info .ami-mono { color: var(--muted); font-size: 12px; }
.ami-monitor__info p { overflow-wrap: anywhere; }
.ami-monitor__info pre { margin-top: 6px; padding: 7px 9px; font-size: 12px; }
.ami-monitor > footer { display: flex; flex-wrap: wrap; gap: 8px; padding: 10px 16px; border-top: 1px solid var(--line); }
.ami-monitor > footer:empty { display: none; }
.ami-monitor > footer [data-kind="quiet"] { margin-left: auto; }
.ami-monitor__change { position: relative; display: block; min-width: 0; }
.ami-monitor__change > span { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; animation: ami-monitor-arrive 300ms var(--ease) backwards; }
.ami-monitor__change > i { position: absolute; inset: 0; overflow: hidden; font-style: normal; white-space: nowrap; opacity: 0; pointer-events: none; animation: ami-monitor-leave 220ms ease-in; }
.ami-monitor__change > i::before { content: attr(data-old); }
@keyframes ami-monitor-arrive { from { opacity: 0; filter: blur(3px); transform: translateY(60%); } }
@keyframes ami-monitor-leave { from { opacity: 1; } to { opacity: 0; filter: blur(3px); transform: translateY(-60%); } }

.ami-monitor__used { display: flex; }
.ami-monitor__used > span { display: grid; place-items: center; width: 22px; height: 22px; margin-left: -5px; border: 1px solid var(--line); border-radius: 50%; background: var(--surface); color: var(--muted); transition: transform 160ms var(--ease), color 160ms; }
.ami-monitor__used > span:is([data-on], :hover) { color: var(--ink); }
.ami-monitor__used > span:hover { z-index: 1; transform: translateY(-3px); }
.ami-monitor__used svg { width: 12px; height: 12px; }
.ami-monitor__headline { animation: ami-monitor-arrive 320ms var(--ease) backwards; }
.ami-monitor__state > .ami-mark { animation: ami-pop-in 200ms var(--ease); }
.ami-monitor__steps > li { animation: ami-monitor-drop 320ms var(--ease) backwards; }
@keyframes ami-monitor-drop { from { opacity: 0; } }
@keyframes ami-monitor-breathe { 50% { opacity: 0.35; } }
@container (max-width: 330px) { .ami-monitor__used { display: none; } }
`;
