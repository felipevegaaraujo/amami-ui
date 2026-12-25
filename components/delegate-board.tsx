"use client";

import * as React from "react";

/*
 * Delegate Board: hand tasks to agents. Every agent's queue is a bar of time on one scale,
 * so you see who is free first before you let go. Self-contained; MIT, amami-ui.
 */

export type DelegateMode = "auto" | "manual";

export type DelegateAgent = {
  id: string;
  name: string;
  model?: string;
  avatar?: React.ReactNode;
  /** Minutes left on the task it runs now */
  current?: number;
  /** Cost per minute of work */
  rate?: number;
};

export type DelegateTask = {
  id: string;
  title: string;
  /** Minutes */
  estimate: number;
  tools?: string[];
  /** Left out: unassigned. The first task of an agent is the one it runs */
  agentId?: string | null;
};

export type DelegateBoardProps = {
  agents: DelegateAgent[];
  tasks: DelegateTask[];
  /** null puts it back to unassigned. Without a handler the board moves tasks itself */
  onAssign?: (taskId: string, agentId: string | null) => void;
  mode?: DelegateMode;
  defaultMode?: DelegateMode;
  onModeChange?: (mode: DelegateMode) => void;
  /** A hand-off you propose; the agent previews it */
  suggestion?: { taskId: string; agentId: string } | null;
  now?: number;
  formatCost?: (amount: number) => string;
  title?: string;
  className?: string;
};

/* amami:shared core mark clock controlled flip money panel icon face motion seen roll morph */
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

const mins = (n: number) => (n < 60 ? `${Math.round(n)} min` : `${Math.floor(n / 60)} h${Math.round(n % 60) ? ` ${Math.round(n % 60)} min` : ""}`);
const clockTime = (ms: number) => new Date(ms).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
const size = (n: number) => (Number.isFinite(n) ? Math.max(0, n) : 0);
const nth = (i: number) => ({ "--i": i }) as React.CSSProperties;

export function DelegateBoard({
  agents, tasks, onAssign, mode, defaultMode = "manual", onModeChange, suggestion, now, formatCost = formatMoney, title = "Delegate", className,
}: DelegateBoardProps) {
  const id = React.useId();
  const root = React.useRef<HTMLElement>(null);
  const body = React.useRef<HTMLDivElement>(null);
  const [picked, setPicked] = useControlled(mode, defaultMode, onModeChange);
  const ticking = useClock(now === undefined, 30_000);
  const time = now ?? ticking;
  const [moves, setMoves] = React.useState<{ id: string; agentId: string | null }[]>([]);
  // One task in hand, by key press, tap or drag, and the agent it is over
  const [held, setHeld] = React.useState<{ id: string; over: string | null; at?: { x: number; y: number } } | null>(null);
  const [said, setSaid] = React.useState("");
  const press = React.useRef<{ id: string; x: number; y: number } | null>(null);
  const dragged = React.useRef(false);
  const dropped = React.useRef<{ id: string; x: number; y: number } | null>(null);
  const refocus = React.useRef<string | null>(null);
  useSeen(root);
  useMorph(body);
  useFlip(body);

  const moved = new Set(moves.map((m) => m.id));
  const all = onAssign ? tasks : [...tasks.filter((t) => !moved.has(t.id)), ...moves.flatMap((m) => { const t = tasks.find((x) => x.id === m.id); return t ? [{ ...t, agentId: m.agentId }] : []; })];
  const known = new Set(agents.map((a) => a.id));
  const pile = all.filter((t) => !t.agentId || !known.has(t.agentId));
  const crew = agents.map((agent) => {
    const queue = all.filter((t) => t.agentId === agent.id);
    const parts = queue.map((t, i) => ({ task: t, minutes: i === 0 && agent.current !== undefined ? size(agent.current) : size(t.estimate) }));
    const busy = queue.length ? parts.reduce((n, p) => n + p.minutes, 0) : size(agent.current ?? 0);
    return { agent, parts, busy, cost: agent.rate === undefined ? undefined : agent.rate * busy };
  });
  const freest = crew.reduce<(typeof crew)[number] | undefined>((best, c) => (!best || c.busy < best.busy ? c : best), undefined);

  const task = all.find((t) => t.id === held?.id);
  const hint = task ? undefined : suggestion ? pile.find((t) => t.id === suggestion.taskId) : undefined;
  const target = task ? held!.over : hint ? suggestion!.agentId : null;
  const coming = task ?? hint;
  // One scale for all bars, with room for what you are about to add
  const scale = Math.max(30, ...crew.map((c) => c.busy + (coming && target === c.agent.id && !c.parts.some((p) => p.task.id === coming.id) ? size(coming.estimate) : 0)));

  const assign = (key: string, agentId: string | null, keyboard = false) => {
    const what = all.find((t) => t.id === key);
    setHeld(null);
    if (!what || (what.agentId && known.has(what.agentId) ? what.agentId : null) === agentId) return;
    if (keyboard) {
      const at = pile.findIndex((t) => t.id === key);
      refocus.current = (agentId === null || at < 0 ? undefined : pile[at + 1] ?? pile[at - 1])?.id ?? key;
    }
    if (onAssign) onAssign(key, agentId);
    else setMoves((m) => [...m.filter((x) => x.id !== key), { id: key, agentId }]);
    setSaid(agentId === null ? `${what.title} is unassigned again` : `${what.title} given to ${agents.find((a) => a.id === agentId)?.name}`);
  };
  React.useLayoutEffect(() => {
    if (!refocus.current) return;
    const next = [...(root.current?.querySelectorAll<HTMLElement>("[data-task]") ?? [])].find((n) => n.dataset.task === refocus.current);
    (next ?? root.current?.querySelector<HTMLElement>("[role=switch]"))?.focus();
    refocus.current = null;
  });
  // A dropped task lands from where you let go, not from the pile
  React.useLayoutEffect(() => {
    const from = dropped.current;
    dropped.current = null;
    if (!from || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    const node = [...(root.current?.querySelectorAll<HTMLElement>("[data-flip]") ?? [])].find((n) => n.dataset.flip === from.id);
    const r = node?.getBoundingClientRect();
    if (r) node?.animate?.([{ transform: `translate(${from.x - r.left - 18}px, ${from.y - r.top - r.height / 2}px) scale(1.06) rotate(-1.5deg)`, transformOrigin: "left" }, { transform: "none", transformOrigin: "left" }], { duration: 360, easing: "cubic-bezier(0.2, 0.8, 0.2, 1)" });
  });

  const latest = React.useRef(assign);
  React.useEffect(() => { latest.current = assign; });
  const nextId = picked === "auto" ? pile[0]?.id : undefined;
  const nextAgent = freest?.agent.id;
  const busyHands = held !== null;
  React.useEffect(() => {
    if (!nextId || !nextAgent || busyHands) return;
    const timer = setTimeout(() => latest.current(nextId, nextAgent), 1000);
    return () => clearTimeout(timer);
  }, [nextId, nextAgent, busyHands]);

  // Follow the pointer on the window: it leaves the task at once
  React.useEffect(() => {
    const under = (e: PointerEvent) => {
      for (const n of root.current?.querySelectorAll<HTMLElement>("[data-drop]") ?? []) {
        const r = n.getBoundingClientRect();
        if (e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom) return n.dataset.drop!;
      }
      return undefined;
    };
    const move = (e: PointerEvent) => {
      const from = press.current;
      if (!from || !root.current || (!dragged.current && Math.hypot(e.clientX - from.x, e.clientY - from.y) < 6)) return;
      dragged.current = true;
      const box = root.current.getBoundingClientRect();
      setHeld({ id: from.id, over: under(e) || null, at: { x: e.clientX - box.left, y: e.clientY - box.top } });
    };
    const up = (e: PointerEvent) => {
      const from = press.current;
      press.current = null;
      if (!from || !dragged.current) return;
      const drop = under(e);
      dropped.current = { id: from.id, x: e.clientX, y: e.clientY };
      if (drop === undefined) setHeld(null);
      else latest.current(from.id, drop || null);
      setTimeout(() => { dragged.current = false; }, 0);
    };
    const cancel = () => { press.current = null; dragged.current = false; setHeld(null); };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", cancel);
    return () => { window.removeEventListener("pointermove", move); window.removeEventListener("pointerup", up); window.removeEventListener("pointercancel", cancel); };
  }, []);

  const describe = (key: string, agentId: string | null) => {
    const c = crew.find((x) => x.agent.id === agentId);
    const t = all.find((x) => x.id === key);
    return c && t ? `${c.agent.name}, done at ${clockTime(time + (c.busy + (t.agentId === agentId ? 0 : size(t.estimate))) * 60_000)}` : "";
  };
  const pick = (t: DelegateTask) => {
    const over = (t.agentId && agents.find((a) => a.id !== t.agentId)?.id) || freest?.agent.id || null;
    setHeld({ id: t.id, over });
    setSaid(`Picked up ${t.title}. ${describe(t.id, over)}. Up and down to choose, Enter to hand it over`);
  };
  const taskProps = (t: DelegateTask) => ({
    type: "button" as const, "data-task": t.id, "aria-pressed": held?.id === t.id, "aria-describedby": `${id}-how`,
    onPointerDown: (e: React.PointerEvent) => {
      // A finger on the card scrolls the page; the grip drags
      if (e.button !== 0 || (e.pointerType === "touch" && !(e.target as Element).closest("[data-grip]"))) return;
      press.current = { id: t.id, x: e.clientX, y: e.clientY };
    },
    onClick: (e: React.MouseEvent) => {
      e.stopPropagation();
      if (dragged.current) return;
      if (held?.id !== t.id) pick(t);
      else if (held.over) assign(t.id, held.over, true);
    },
    onKeyDown: (e: React.KeyboardEvent) => {
      if (/^[1-9]$/.test(e.key) && agents[+e.key - 1] && !e.metaKey && !e.ctrlKey && !e.altKey) { e.preventDefault(); return assign(t.id, agents[+e.key - 1].id, true); }
      if (held?.id !== t.id) return;
      if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); setHeld(null); setSaid(`${t.title} put back`); }
      if (e.key === "Backspace" || e.key === "Delete") { e.preventDefault(); assign(t.id, null, true); }
      if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
      e.preventDefault();
      const at = agents.findIndex((a) => a.id === held.over);
      const over = agents[(at + (e.key === "ArrowDown" ? 1 : -1) + agents.length) % agents.length]?.id ?? null;
      setHeld({ id: t.id, over });
      setSaid(describe(t.id, over));
    },
  });

  return (
    <section
      ref={root} className={cx("ami ami-panel ami-dele", className)} aria-label={title} data-dragging={!!held?.at || undefined}
      onBlur={(e) => { if (held && !held.at && e.relatedTarget && !e.currentTarget.contains(e.relatedTarget)) setHeld(null); }}
    >
      <Base />
      <PanelStyle />
      <MotionStyle />
      <style href="ami-dele-1" precedence="ami">{css}</style>
      <header className="ami-head">
        <h3>{title}</h3>
        <span>{pile.length ? <><Roll text={`${pile.length}`} /> to hand out</> : "Everything is handed out"}</span>
        <div className="ami-head__end">
          <button type="button" role="switch" aria-checked={picked === "auto"} className="ami-dele__auto" title="Give each task to whoever is free first" onClick={() => setPicked(picked === "auto" ? "manual" : "auto")}><i aria-hidden="true" />Auto</button>
        </div>
      </header>
      <div ref={body} className="ami-dele__body">
        <section aria-labelledby={`${id}-pile`} data-drop="" data-over={(held?.at && held.over === null) || undefined}>
          <h4 id={`${id}-pile`}>Unassigned</h4>
          {pile.length ? (
            <ul>
              {pile.map((t, i) => (
                <li key={t.id} data-flip={t.id} className="ami-in" style={nth(i)}>
                  <button {...taskProps(t)} className="ami-dele__task" data-hint={hint?.id === t.id || undefined} data-gone={(held?.id === t.id && !!held.at) || undefined}>
                    <span data-grip="" aria-hidden="true"><Icon name="grip" /></span>
                    <span>{t.title}<small>{mins(size(t.estimate))}{!!t.tools?.length && <span>{t.tools.join(", ")}</span>}</small></span>
                  </button>
                </li>
              ))}
            </ul>
          ) : <p className="ami-dele__empty ami-swap">New tasks land here.</p>}
        </section>
        <section aria-labelledby={`${id}-crew`}>
          <h4 id={`${id}-crew`}>Agents</h4>
          {!agents.length && <p className="ami-dele__empty">Add an agent to hand work to.</p>}
          <ul>
            {crew.map(({ agent, parts, busy, cost }, i) => {
              const over = !!coming && target === agent.id;
              const own = coming && parts.some((p) => p.task.id === coming.id);
              const extra = over && !own ? size(coming.estimate) : 0;
              return (
                <li key={agent.id} data-drop={agent.id} data-over={over || undefined} className="ami-in" style={nth(i + 1)} onClick={() => { if (held && !held.at) assign(held.id, agent.id, true); }}>
                  <div className="ami-dele__who">
                    <Face name={agent.name} logo={agent.avatar} />
                    <b title={agent.name}>{agent.name}</b>
                    {i < 9 && <kbd aria-hidden="true">{i + 1}</kbd>}
                    <span className="ami-dele__model">{agent.model}{agent.model && agent.rate !== undefined && ", "}{agent.rate !== undefined && `${formatCost(agent.rate)} a minute`}</span>
                    <span className="ami-dele__free" data-preview={extra > 0 || undefined} suppressHydrationWarning>{busy + extra > 0 ? <>Busy until <Roll text={clockTime(time + (busy + extra) * 60_000)} /></> : "Free now"}</span>
                  </div>
                  <div className="ami-dele__rail"><div className="ami-dele__time" style={{ width: `${Math.max(busy + extra > 0 ? 12 : 0, ((busy + extra) / scale) * 100)}%` }}>
                    {!parts.length && busy > 0 && <span className="ami-dele__run" style={{ flexGrow: busy }}><Mark state="running" /><span>Busy</span></span>}
                    {parts.length > 0 && (
                      <ul aria-label={`Queue of ${agent.name}`} style={{ flexGrow: busy }}>
                        {parts.map(({ task: t, minutes }, k) => (
                          <li key={t.id} data-flip={t.id} style={{ flexGrow: Math.max(1, minutes) }}>
                            {k === 0 ? <span className="ami-dele__run" title={`${t.title}, ${mins(minutes)} left`}><Mark state="running" /><span>{t.title}</span><span className="ami-sr">, running, {mins(minutes)} left</span></span>
                              : <button {...taskProps(t)} title={`${t.title}, ${mins(minutes)}`} data-gone={(held?.id === t.id && !!held.at) || undefined}><span>{t.title}</span><span className="ami-sr">, {mins(minutes)}</span></button>}
                          </li>
                        ))}
                      </ul>
                    )}
                    {extra > 0 && <span className="ami-dele__ghost ami-pop-in" style={{ flexGrow: extra }}><span>{coming!.title}</span></span>}
                  </div></div>
                  <p className="ami-dele__sum">
                    {busy > 0 ? <span>{mins(busy)} of work</span> : <span>Nothing queued</span>}
                    {cost !== undefined && cost > 0 && <span>{formatCost(cost)}</span>}
                    {extra > 0 && <span data-preview="">plus {mins(extra)}{agent.rate !== undefined && `, ${formatCost(agent.rate * extra)}`}</span>}
                  </p>
                </li>
              );
            })}
          </ul>
        </section>
      </div>
      {task && held?.at && <div className="ami-dele__drag" aria-hidden="true" style={{ transform: `translate(${held.at.x}px, ${held.at.y}px)` }}><span className="ami-pop">{task.title}</span></div>}
      <span id={`${id}-how`} hidden>Drag it onto an agent, press its number, or press Enter and choose with the arrow keys</span>
      <span role="status" className="ami-sr">{said}</span>
    </section>
  );
}

const css = `
.ami-dele { container-type: inline-size; position: relative; }
.ami-dele[data-dragging] { user-select: none; }
.ami-dele[data-dragging] * { cursor: grabbing !important; }
.ami-dele__auto { display: inline-flex; align-items: center; gap: 8px; min-height: 32px; padding: 0 6px; border: 0; border-radius: 6px; background: none; font-weight: 500; cursor: pointer; }
.ami-dele__auto i { display: flex; width: 30px; height: 18px; padding: 2px; border-radius: 9px; background: var(--muted); }
.ami-dele__auto i::before { content: ""; width: 14px; height: 14px; border-radius: 50%; background: var(--surface); transition: transform 160ms var(--ease); }
.ami-dele__auto[aria-checked="true"] i { background: var(--ink); }
.ami-dele__auto[aria-checked="true"] i::before { transform: translateX(12px); }
.ami-dele__body > section { min-width: 0; padding: 12px; transition: background-color 160ms; }
.ami-dele__body > section + section { border-top: 1px solid var(--line); }
.ami-dele__body > section[data-over] { background: var(--bg); }
.ami-dele h4 { padding: 0 4px 8px; font-size: 14px; font-weight: 500; }
.ami-dele__body > section > ul { display: grid; gap: 6px; }
.ami-dele__task { display: flex; align-items: center; gap: 6px; width: 100%; min-height: 50px; padding: 6px 12px 6px 4px; border: 1px solid var(--line); border-radius: 8px; background: var(--surface); text-align: left; overflow-wrap: anywhere; cursor: grab; user-select: none; }
.ami-dele__task:hover { border-color: var(--strong); }
.ami-dele__task:is([aria-pressed="true"], [data-hint]) { border-color: var(--accent); }
.ami-dele__task > span:last-child { min-width: 0; }
.ami-dele__task small { display: flex; flex-wrap: wrap; gap: 0 10px; color: var(--muted); font-size: 12px; }
.ami-dele [data-grip] { flex: none; display: grid; place-items: center; width: 24px; align-self: stretch; color: var(--muted); touch-action: none; }
.ami-dele [data-gone] { border-style: dashed; }
.ami-dele__body > section > ul > [data-drop] { min-width: 0; padding: 10px 10px 8px; border: 1px solid var(--line); border-radius: 8px; transition: border-color 160ms; }
.ami-dele__body > section > ul > [data-over] { border-color: var(--accent); }
.ami-dele__who { display: flex; align-items: center; gap: 8px; min-width: 0; white-space: nowrap; }
.ami-dele__who b { min-width: 0; font-weight: 600; overflow: hidden; text-overflow: ellipsis; }
.ami-dele__who kbd { padding: 0 5px; border: 1px solid var(--line); border-radius: 4px; color: var(--muted); font-size: 12px; line-height: 16px; }
.ami-dele__model { flex: 1 1 0; min-width: 0; color: var(--muted); font-size: 12px; overflow: hidden; text-overflow: ellipsis; }
.ami-dele__free { flex: none; margin-left: auto; }
.ami-dele [data-preview] { color: var(--accent); }
.ami-dele__rail { margin-top: 9px; border-radius: 6px; background: var(--bg); }
.ami-dele__time { display: flex; gap: 3px; height: 30px; transition: width 320ms var(--ease); }
.ami-dele__time > ul { display: flex; gap: 3px; min-width: 0; flex: 1 1 0; }
.ami-dele__time li { flex: 1 1 0; min-width: 0; display: flex; }
.ami-dele__time :is(button, .ami-dele__run, .ami-dele__ghost) { flex: 1 1 0; display: flex; align-items: center; gap: 6px; min-width: 0; height: 30px; padding: 0 8px; border: 1px solid var(--line); border-radius: 6px; background: var(--surface); font-size: 12px; text-align: left; }
.ami-dele__time :is(button, .ami-dele__run, .ami-dele__ghost) > span:not(.ami-mark, .ami-sr) { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ami-dele__time .ami-dele__run { background: var(--fill); }
.ami-dele__time button { cursor: grab; user-select: none; }
.ami-dele__time button:hover { border-color: var(--strong); }
.ami-dele__time button[aria-pressed="true"] { border-color: var(--accent); }
.ami-dele__time .ami-dele__ghost { border: 1px dashed var(--accent); color: var(--accent); }
.ami-dele__sum { display: flex; flex-wrap: wrap; gap: 0 14px; min-height: 18px; margin-top: 6px !important; color: var(--muted); font-size: 12px; }
.ami-dele__empty { padding: 14px 12px; border: 1px dashed var(--strong); border-radius: 8px; color: var(--muted); }
.ami-dele__drag { position: absolute; z-index: 5; top: 0; left: 0; pointer-events: none; }
.ami-dele__drag > span { display: block; max-width: 220px; margin: -20px 0 0 -18px; padding: 8px 12px; border-radius: 8px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; transform: rotate(-1.5deg) scale(1.03); animation: ami-dele-lift 160ms var(--ease); }
@keyframes ami-dele-lift { from { transform: none; box-shadow: none; } }
@container (min-width: 620px) {
  .ami-dele__body { display: grid; grid-template-columns: minmax(0, 260px) minmax(0, 1fr); }
  .ami-dele__body > section + section { border-top: 0; border-left: 1px solid var(--line); }
}
@container (max-width: 420px) { .ami-dele__model, .ami-dele__who kbd, .ami-dele__run > .ami-mark { display: none; } }
@media (pointer: coarse) { .ami-dele__who kbd { display: none; } }
`;
