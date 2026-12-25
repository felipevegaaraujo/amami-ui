"use client";

import * as React from "react";

/*
 * Agent Task Card: a task in two lines that unfolds into its subtasks on one line. Where a
 * try failed, the line forks and goes on beside it. Self-contained; MIT, amami-ui.
 */

export type TaskPriority = "urgent" | "high" | "medium" | "low";
export type TaskStatus = "todo" | "in-progress" | "in-review" | "done";
export type TaskAgent = { id: string; name: string; logo?: React.ReactNode };

export type TaskSubtask = {
  id: string;
  label: string;
  done?: boolean;
  /** Id of the agent on it */
  agent?: string;
  working?: boolean;
  /** 0 to 1, for the working subtask */
  progress?: number;
  /** Short lines that take turns while it works */
  activity?: React.ReactNode[];
  /** Why a try failed */
  retry?: string;
  retries?: number;
};

export type TaskMenuItem = { id: string; label: string; danger?: boolean; onSelect?: () => void };

export type AgentTaskCardProps = {
  title: string;
  icon?: React.ReactNode;
  subtasks: TaskSubtask[];
  agents?: TaskAgent[];
  priority?: TaskPriority;
  /** Seconds the agents have worked on it */
  runtime?: number;
  status?: TaskStatus;
  menu?: TaskMenuItem[];
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  className?: string;
};

/* amami:shared core mark duration controlled flip panel icon face motion seen morph */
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

const PRIORITIES = { urgent: "Urgent", high: "High", medium: "Medium", low: "Low" } as const;
const STATUSES = { todo: "To do", "in-progress": "In progress", "in-review": "In review", done: "Done" } as const;
const BARS = { urgent: 3, high: 3, medium: 2, low: 1 } as const;
const nth = (i: number) => ({ "--i": i }) as React.CSSProperties;
const LANE = 15;
const MAX_LANES = 4;
const clamp = (n: number) => Math.min(1, Math.max(0, Number.isFinite(n) ? n : 0));

function Activity({ lines }: { lines: React.ReactNode[] }) {
  const [at, setAt] = React.useState(0);
  React.useEffect(() => {
    if (lines.length < 2) return;
    const timer = setInterval(() => setAt((n) => n + 1), 2600);
    return () => clearInterval(timer);
  }, [lines.length]);
  return <span key={at} className="ami-task__now ami-swap">{lines[at % lines.length]}</span>;
}

function Menu({ items, title }: { items: TaskMenuItem[]; title: string }) {
  const root = React.useRef<HTMLDivElement>(null);
  const [open, setOpen] = React.useState(false);
  const list = () => [...(root.current?.querySelectorAll<HTMLElement>("[role=menuitem]") ?? [])];
  const close = () => { setOpen(false); root.current?.querySelector("button")?.focus(); };
  React.useEffect(() => {
    if (!open) return;
    list()[0]?.focus();
    const away = (e: PointerEvent) => { if (!root.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("pointerdown", away);
    return () => document.removeEventListener("pointerdown", away);
  }, [open]);
  return (
    <div
      ref={root} className="ami-task__menu"
      onBlur={(e) => { if (open && e.relatedTarget && !e.currentTarget.contains(e.relatedTarget)) setOpen(false); }}
      onKeyDown={(e) => {
        if (!open) return;
        const all = list();
        const at = all.indexOf(document.activeElement as HTMLElement);
        const to = { ArrowDown: (at + 1) % all.length, ArrowUp: (at - 1 + all.length) % all.length, Home: 0, End: all.length - 1 }[e.key];
        if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); close(); }
        if (to !== undefined) { e.preventDefault(); all[to]?.focus(); }
      }}
    >
      <button type="button" className="ami-btn" data-kind="quiet" aria-label={`Actions for ${title}`} aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen(!open)}><Icon name="more" /></button>
      {open && (
        <div role="menu" aria-label={`Actions for ${title}`} className="ami-pop">
          {items.map((m) => (
            <button key={m.id} type="button" role="menuitem" tabIndex={-1} data-danger={m.danger || undefined} onClick={() => { close(); m.onSelect?.(); }}>{m.label}</button>
          ))}
        </div>
      )}
    </div>
  );
}

export function AgentTaskCard({
  title, icon, subtasks, agents = [], priority = "medium", runtime, status = "todo", menu, open, defaultOpen = false, onOpenChange, className,
}: AgentTaskCardProps) {
  const id = React.useId();
  const root = React.useRef<HTMLElement>(null);
  const toggle = React.useRef<HTMLButtonElement>(null);
  const [shown, setShown] = useControlled(open, defaultOpen, onOpenChange);

  useSeen(root);
  useMorph(root);
  useFlip(root);

  const finished = subtasks.filter((s) => s.done).length;
  const share = subtasks.length ? subtasks.reduce((n, s) => n + (s.done ? 1 : s.working ? clamp(s.progress ?? 0) : 0), 0) / subtasks.length : status === "done" ? 1 : 0;
  // 100% only when it really is
  const percent = share >= 1 ? 100 : Math.min(99, Math.round(share * 100));
  const time = runtime !== undefined ? formatDuration(runtime * 1000) : undefined;

  const prio = (
    <span className="ami-task__prio" data-flip="prio" data-urgent={priority === "urgent" || undefined}>
      <svg viewBox="0 0 12 12" aria-hidden="true">{[0, 1, 2].map((i) => <path key={i} d={`M${2 + i * 4} 10.5V${7.5 - i * 2.5}`} data-on={i < BARS[priority] || undefined} />)}</svg>
      {PRIORITIES[priority]}<span className="ami-sr"> priority</span>
    </span>
  );
  const clock = <span className="ami-task__clock" data-flip="clock">{time !== undefined && <Icon name="clock" size={13} />}{time ?? STATUSES[status]}</span>;

  // Each retried subtask moves the line one lane to the right
  let lane = 0;
  let y = 0;
  const rows = subtasks.map((s) => {
    const from = lane;
    if (s.retry && lane < MAX_LANES - 1) lane++;
    const extra = Number(!!s.retry) + Number(!!s.working && !s.done && !!s.activity?.length);
    const row = { s, from, lane, forked: lane !== from, y: y + 15, height: 32 + extra * 18 };
    y += row.height;
    return row;
  });
  const x = (l: number) => 8 + l * LANE;
  const inset = x(lane) + 18;

  return (
    <article
      ref={root}
      className={cx("ami ami-card ami-task", className)} aria-label={title}
      onKeyDown={(e) => { if (e.key === "Escape" && shown) { e.preventDefault(); setShown(false); toggle.current?.focus(); } }}
    >
      <Base />
      <PanelStyle />
      <MotionStyle />
      <style href="ami-task-1" precedence="ami">{css}</style>
      <div className="ami-task__top">
        <button ref={toggle} type="button" className="ami-task__head" aria-expanded={shown} aria-controls={id} onClick={() => setShown(!shown)}>
          {icon && <span className="ami-task__icon" aria-hidden="true">{icon}</span>}
          <span className="ami-task__title" title={title}>{title}</span>
          <span className="ami-task__chev" data-open={shown || undefined}><Icon name="down" size={14} /></span>
          <span className="ami-task__line">
            <span className="ami-task__bar" aria-hidden="true"><i className="ami-grow-x" data-live={subtasks.some((s) => s.working && !s.done) || undefined} data-done={percent === 100 || undefined} style={{ width: `${share * 100}%` }} /></span>
            <span>{percent}%</span>
            {!shown && prio}
            {!shown && clock}
            {agents.length > 0 && !shown && (
              <span className="ami-task__faces">
                {agents.slice(0, 3).map((a) => <span key={a.id} data-flip={`face-${a.id}`}><Face name={a.name} logo={a.logo} /></span>)}
                <span className="ami-sr">Agents: {agents.map((a) => a.name).join(", ")}</span>
              </span>
            )}
          </span>
        </button>
        {!!menu?.length && <Menu items={menu} title={title} />}
      </div>
      <div id={id}>
        {shown && (
          <div className="ami-task__more">
            {rows.length ? (
              <div className="ami-task__work">
                <svg width={inset} height={y} aria-hidden="true">
                  {rows.map((r, i) => {
                    const next = rows[i + 1];
                    return (
                      <g key={r.s.id}>
                        {r.forked && <path className="ami-draw" pathLength={1} style={nth(i * 2)} d={`M${x(r.from)} ${r.y - 15}V${r.y + 5}`} />}
                        {r.forked && <path d={`M${x(r.from) - 3} ${r.y + 2}l6 6m0-6l-6 6`} data-miss="" className="ami-swap" style={{ animationDelay: `${i * 140 + 300}ms` }} />}
                        {r.forked && <path className="ami-draw" pathLength={1} style={nth(i * 2 + 1)} d={`M${x(r.from)} ${r.y - 13}C${x(r.from)} ${r.y - 3} ${x(r.lane)} ${r.y - 16} ${x(r.lane)} ${r.y - 7}`} />}
                        {next && (next.s.done || next.s.working
                          ? <path className="ami-draw" pathLength={1} style={nth(i * 2 + 1)} d={`M${x(r.lane)} ${r.y + 7}V${next.y - (next.forked ? 13 : 7)}`} />
                          : <path className="ami-swap" style={{ animationDelay: `${i * 140}ms` }} data-ahead="" d={`M${x(r.lane)} ${r.y + 7}V${next.y - 7}`} />)}
                      </g>
                    );
                  })}
                </svg>
                <ul>
                  {rows.map(({ s, lane: l, height }, i) => {
                    const agent = agents.find((a) => a.id === s.agent);
                    const state = s.done ? "done" : s.working ? "running" : "queued";
                    return (
                      <li key={s.id} className="ami-in" style={{ height, paddingLeft: inset, ...nth(i) }} data-state={state}>
                        <span className="ami-task__dot" style={{ left: x(l) - 7 }}><Mark key={state} state={state} /></span>
                        <span className={cx("ami-task__label", state === "running" && "ami-shimmer")} title={s.label}>{s.label}</span>
                        <span className="ami-sr">{state === "done" ? "done" : state === "running" ? "in progress" : "not started"}</span>
                        {agent && <span className="ami-task__who" title={agent.name}>{agent.name}</span>}
                        {s.retry && <span className="ami-task__note" title={s.retry}>{(s.retries ?? 1) > 1 ? `Retried ${s.retries} times: ` : "Retried: "}{s.retry}</span>}
                        {state === "running" && !!s.activity?.length && <span className="ami-task__note" aria-hidden="true"><Activity lines={s.activity} /></span>}
                      </li>
                    );
                  })}
                </ul>
              </div>
            ) : <p>Subtasks show up here once the agents have a plan.</p>}
            <dl>
              <div><dt>Priority</dt><dd>{prio}</dd></div>
              {time !== undefined && <div><dt>Runtime</dt><dd>{clock}</dd></div>}
              <div><dt>Status</dt><dd>{STATUSES[status]}{subtasks.length > 0 && `, ${finished} of ${subtasks.length} subtasks done`}</dd></div>
              {agents.length > 0 && <div><dt>Agents</dt><dd>{agents.map((a) => <span key={a.id} className="ami-task__agent"><span data-flip={`face-${a.id}`}><Face name={a.name} logo={a.logo} /></span><span className="ami-swap">{a.name}</span></span>)}</dd></div>}
            </dl>
          </div>
        )}
      </div>
    </article>
  );
}

const css = `
.ami-task { container-type: inline-size; position: relative; width: 100%; max-width: 440px; }
.ami-task:hover { border-color: var(--strong); }
.ami-task__top { display: flex; align-items: flex-start; }
.ami-task__head { flex: 1; display: grid; grid-template-columns: auto minmax(0, 1fr) auto; align-items: center; gap: 5px 8px; min-width: 0; padding: 12px 14px; border: 0; border-radius: 8px; background: none; text-align: left; cursor: pointer; }
.ami-task__icon { display: grid; place-items: center; width: 16px; height: 20px; }
.ami-task__icon svg { max-width: 100%; }
.ami-task__title { grid-column: 2; min-width: 0; font-weight: 600; letter-spacing: -0.02em; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ami-task__head > .ami-task__title:first-child { grid-column: 1 / 3; }
.ami-task__chev { display: grid; color: var(--muted); transition: transform 200ms var(--ease); }
.ami-task__chev[data-open] { transform: rotate(180deg); }
.ami-task__line { grid-column: 1 / -1; display: flex; align-items: center; gap: 12px; min-height: 22px; color: var(--muted); font-size: 12px; white-space: nowrap; }
.ami-task__bar { flex: 1 1 40px; min-width: 24px; max-width: 120px; height: 5px; border-radius: 3px; background: var(--fill); overflow: hidden; }
.ami-task__bar i { display: block; height: 100%; border-radius: 2px; background: var(--accent); transition: width 320ms var(--ease); }
.ami-task__bar i[data-live] { position: relative; overflow: hidden; }
.ami-task__bar i[data-live]::after { content: ""; position: absolute; inset: 0; background: linear-gradient(90deg, transparent, var(--surface), transparent); opacity: 0.6; transform: translateX(-100%); animation: ami-sheen 2.2s ease-in-out infinite; }
.ami-task__bar i[data-done] { background: var(--ink); }
.ami-task__bar + span { min-width: 30px; margin-left: -4px; color: var(--ink); }
.ami-task__faces { display: flex; margin-left: auto; }
.ami-task__faces .ami-face { width: 22px; height: 22px; font-size: 11px; }
.ami-task__faces > span { display: flex; }
.ami-task__faces > span + span:not(.ami-sr) { margin-left: -6px; }
.ami-task__prio, .ami-task__clock { display: inline-flex; align-items: center; gap: 6px; }
.ami-task__prio > svg { width: 12px; height: 12px; fill: none; stroke: var(--strong); stroke-width: 2.4; stroke-linecap: round; }
.ami-task__prio [data-on] { stroke: var(--ink); }
.ami-task__prio[data-urgent] { color: var(--bad); }
.ami-task__prio[data-urgent] [data-on] { stroke: var(--bad); }
.ami-task__menu { position: relative; margin: 6px 6px 0 -8px; }
.ami-task__menu > .ami-btn { width: 32px; padding: 0; }
.ami-task__menu > .ami-pop { position: absolute; z-index: 5; right: 0; top: calc(100% + 4px); min-width: 160px; padding: 5px; }
.ami-task__menu [role="menuitem"] { display: block; width: 100%; min-height: 32px; padding: 4px 10px; border: 0; border-radius: 6px; background: none; text-align: left; white-space: nowrap; cursor: pointer; }
.ami-task__menu [role="menuitem"]:is(:hover, :focus) { background: var(--fill); }
.ami-task__menu [data-danger] { color: var(--bad); }
.ami-task__more { padding: 12px 14px 14px; border-top: 1px solid var(--line); }
.ami-task__more > p { color: var(--muted); }
.ami-task__work { position: relative; }
.ami-task__work > svg { position: absolute; left: 0; top: 0; fill: none; stroke: var(--strong); stroke-width: 1.2; stroke-linecap: round; }
.ami-task__work [data-ahead] { stroke-dasharray: 2 3; }
.ami-task__work [data-miss] { stroke: var(--bad); stroke-width: 1.5; }
.ami-task__work li { position: relative; display: grid; grid-template-columns: minmax(0, 1fr) auto; grid-auto-rows: 18px; align-content: start; gap: 0 10px; padding-top: 5px; }
.ami-task__dot { position: absolute; top: 8px; display: grid; background: var(--surface); }
.ami-task__label { line-height: 20px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ami-task__work li > :is(.ami-task__label, .ami-task__who) { height: 20px; }
.ami-task__work li[data-state="queued"] .ami-task__label { color: var(--muted); }
.ami-task__work li[data-state="running"] .ami-task__label { font-weight: 500; }
.ami-task__who { grid-column: 2; max-width: 110px; color: var(--muted); font-size: 12px; line-height: 20px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ami-task__note { grid-column: 1 / -1; margin-top: 2px; color: var(--muted); font-size: 12px; line-height: 18px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ami-task__now { display: inline-block; }
.ami-task__dot .ami-mark[data-state="done"] { animation: ami-task-pop 320ms var(--ease); }
.ami-task dl { display: grid; gap: 8px; margin-top: 12px; padding-top: 12px; border-top: 1px solid var(--line); }
.ami-task dl > div { display: grid; grid-template-columns: 62px minmax(0, 1fr); gap: 10px; }
.ami-task dl > div > dt { color: var(--muted); }
.ami-task dd { display: flex; flex-wrap: wrap; gap: 4px 12px; min-width: 0; }
.ami-task__agent { display: inline-flex; align-items: center; gap: 6px; min-width: 0; overflow-wrap: anywhere; }
.ami-task__agent .ami-face { width: 20px; height: 20px; font-size: 11px; }
@keyframes ami-task-pop { from { transform: scale(0.4); } 60% { transform: scale(1.2); } }
@container (max-width: 300px) { .ami-task__line { gap: 9px; } }
`;
