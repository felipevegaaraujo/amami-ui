"use client";

import * as React from "react";

/*
 * Agent Task Queue: the jobs one agent works through, as a small stack that opens into a
 * list you can reorder. Self-contained; MIT, amami-ui.
 */

export type QueueJob = {
  id: string;
  title: string;
  text?: string;
  icon?: React.ReactNode;
  /** Seconds it takes */
  eta?: number;
  /** Tool calls it needs */
  tools?: number;
};

export type AgentTaskQueueProps = {
  /** In running order; the agent is on the first one */
  jobs: QueueJob[];
  agent: { id?: string; name: string; logo?: React.ReactNode };
  /** 0 to 1, for the first job */
  progress?: number;
  /** Seconds the first job has run */
  elapsed?: number;
  /** Jobs done today */
  done?: number;
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  /** The new order; without it the list is read-only */
  onJobsChange?: (jobs: QueueJob[]) => void;
  /** True while someone points at or tabs through the open list */
  onHoldChange?: (held: boolean) => void;
  label?: string;
  className?: string;
};

/* amami:shared core mark duration controlled flip panel icon face motion seen roll morph */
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

const clamp = (n: number) => Math.min(1, Math.max(0, Number.isFinite(n) ? n : 0));
const seconds = (s: number) => (s < 60 ? `${Math.round(s)}s` : formatDuration(s * 1000));

export function AgentTaskQueue({
  jobs, agent, progress = 0, elapsed, done, open, defaultOpen = false, onOpenChange, onJobsChange, onHoldChange, label = "Queue", className,
}: AgentTaskQueueProps) {
  const id = React.useId();
  const root = React.useRef<HTMLElement>(null);
  const list = React.useRef<HTMLOListElement>(null);
  const toggle = React.useRef<HTMLButtonElement>(null);
  const [shown, setShown] = useControlled(open, defaultOpen, onOpenChange);
  const [drag, setDrag] = React.useState<{ id: string; order: string[] } | null>(null);
  const [near, setNear] = React.useState({ over: false, focus: false });
  const [said, setSaid] = React.useState("");
  const refocus = React.useRef<string | null>(null);
  useSeen(root);
  useMorph(list);
  useFlip(list);

  // A finished job lifts off the pile before it is gone
  const [gone, setGone] = React.useState<QueueJob | null>(null);
  const front = React.useRef(jobs[0]);
  React.useLayoutEffect(() => {
    const was = front.current;
    front.current = jobs[0];
    if (was && !jobs.some((j) => j.id === was.id)) setGone(was);
  }, [jobs]);
  React.useEffect(() => {
    if (!gone) return;
    const timer = setTimeout(() => setGone(null), 380);
    return () => clearTimeout(timer);
  }, [gone]);

  const [first, ...rest] = jobs;
  const waiting = drag ? drag.order.flatMap((key) => rest.find((j) => j.id === key) ?? []) : rest;
  const share = clamp(progress);
  const editable = !!onJobsChange;

  const held = shown && !!first && (near.over || near.focus);
  const tell = React.useRef(onHoldChange);
  React.useEffect(() => { tell.current = onHoldChange; });
  React.useEffect(() => {
    if (!held) return;
    tell.current?.(true);
    return () => tell.current?.(false);
  }, [held]);

  // Moving a node in the DOM drops its focus
  React.useLayoutEffect(() => {
    if (!refocus.current) return;
    const grip = [...(list.current?.querySelectorAll<HTMLElement>("[data-grip]") ?? [])].find((n) => n.dataset.grip === refocus.current);
    (grip ?? toggle.current)?.focus();
    refocus.current = null;
  }, [jobs]);

  const commit = (next: QueueJob[], words: string) => {
    onJobsChange?.(first ? [first, ...next] : next);
    setSaid(words);
  };
  const place = (job: QueueJob, to: number) => {
    const from = rest.findIndex((j) => j.id === job.id);
    const at = Math.max(0, Math.min(rest.length - 1, to));
    if (from < 0 || at === from) return;
    const next = rest.filter((j) => j.id !== job.id);
    next.splice(at, 0, job);
    refocus.current = job.id;
    commit(next, `${job.title} moved to place ${at + 1} of ${rest.length}`);
  };
  const remove = (job: QueueJob) => {
    const at = rest.findIndex((j) => j.id === job.id);
    refocus.current = (rest[at + 1] ?? rest[at - 1])?.id ?? "none";
    commit(rest.filter((j) => j.id !== job.id), `${job.title} removed`);
  };

  const onMove = (e: PointerEvent) => {
    if (!drag || !list.current) return;
    const y = e.clientY - list.current.getBoundingClientRect().top;
    // offsetTop ignores the glide, so the target does not flicker
    const items = [...list.current.querySelectorAll<HTMLElement>("[data-job]")].filter((n) => n.dataset.job !== drag.id);
    const at = items.filter((n) => n.offsetTop + n.offsetHeight / 2 < y).length;
    const order = items.map((n) => n.dataset.job!);
    order.splice(at, 0, drag.id);
    if (order.join() !== drag.order.join()) setDrag({ id: drag.id, order });
  };
  const onDrop = () => {
    const job = rest.find((j) => j.id === drag?.id);
    if (drag && job) place(job, drag.order.indexOf(job.id));
    setDrag(null);
  };
  // Reordering moves the grip in the DOM, which ends pointer capture, so listen on the window
  const latest = React.useRef({ onMove, onDrop });
  React.useEffect(() => { latest.current = { onMove, onDrop }; });
  const dragging = !!drag;
  React.useEffect(() => {
    if (!dragging) return;
    const move = (e: PointerEvent) => latest.current.onMove(e);
    const up = () => latest.current.onDrop();
    const cancel = () => setDrag(null);
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", cancel);
    return () => { window.removeEventListener("pointermove", move); window.removeEventListener("pointerup", up); window.removeEventListener("pointercancel", cancel); };
  }, [dragging]);

  let ahead: number | undefined = first?.eta === undefined ? undefined : Math.max(0, first.eta - (elapsed ?? first.eta * share));
  const facts = (job: QueueJob, starts?: number) => (
    <span className="ami-tq__facts">
      {starts !== undefined && <span>{starts < 1 ? "Up next" : `Starts in ${seconds(starts)}`}</span>}
      {job.eta !== undefined && <span>Takes {seconds(job.eta)}</span>}
      {job.tools !== undefined && <span>{job.tools} tool {job.tools === 1 ? "call" : "calls"}</span>}
    </span>
  );

  return (
    <section ref={root} className={cx("ami ami-tq", className)} aria-label={`${label}: ${agent.name}`}>
      <Base />
      <PanelStyle />
      <MotionStyle />
      <style href="ami-tq-1" precedence="ami">{css}</style>
      <header>
        <Face name={agent.name} logo={agent.logo} />
        <h3>{agent.name}</h3>
        <span>{first ? <><Roll text={`${rest.length}`} /> waiting</> : "Free"}</span>
        {rest.length > 0 && <button ref={toggle} type="button" className="ami-btn" aria-expanded={shown} aria-controls={id} onClick={() => setShown(!shown)}>{shown ? "Stack" : "Show all"}</button>}
      </header>
      {first ? (
        <ol
          ref={list} id={id} data-open={shown || undefined} data-behind={Math.min(2, rest.length)}
          onPointerEnter={(e) => e.pointerType !== "touch" && setNear((n) => ({ ...n, over: true }))} onPointerLeave={() => setNear((n) => ({ ...n, over: false }))}
          onFocus={() => setNear((n) => ({ ...n, focus: true }))} onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setNear((n) => ({ ...n, focus: false })); }}
        >
          {gone && (
            <li key={`gone-${gone.id}`} className="ami-tq__first ami-tq__gone" aria-hidden="true">
              <Mark state="done" /><b>{gone.title}</b><span className="ami-tq__pct">Done</span>{gone.text && <p>{gone.text}</p>}
            </li>
          )}
          <li key={first.id} data-flip={first.id} className="ami-tq__first" aria-current="true">
            {share >= 1 ? <span className="ami-tq__check"><Mark state="done" /></span> : (
              <svg viewBox="0 0 20 20" className="ami-tq__ring" aria-hidden="true"><circle cx="10" cy="10" r="8" /><circle cx="10" cy="10" r="8" pathLength={100} strokeDasharray={`${share * 100} 100`} /></svg>
            )}
            <b title={first.title} className={share < 1 ? "ami-shimmer" : undefined}>{first.title}</b>
            <span className="ami-tq__pct">{share >= 1 ? "Done" : `${Math.min(99, Math.round(share * 100))}%`}</span>
            {first.text && <p>{first.text}</p>}
            <span className="ami-tq__facts">
              {elapsed !== undefined && <span>{seconds(elapsed)}{first.eta !== undefined && ` of about ${seconds(first.eta)}`}</span>}
              {elapsed === undefined && first.eta !== undefined && <span>Takes {seconds(first.eta)}</span>}
              {first.tools !== undefined && <span>{first.tools} tool {first.tools === 1 ? "call" : "calls"}</span>}
            </span>
          </li>
          {(shown ? waiting : waiting.slice(0, 2)).map((job, i) => {
            const starts = ahead;
            ahead = ahead === undefined || job.eta === undefined ? undefined : ahead + job.eta;
            return (
              <li key={job.id} className="ami-in" style={{ "--i": i + 1 } as React.CSSProperties} data-flip={job.id} data-job={job.id} data-place={i} data-drag={drag?.id === job.id || undefined} aria-hidden={!shown || undefined} inert={!shown}>
                {editable && shown && (
                  <button
                    type="button" className="ami-tq__grip" data-grip={job.id} aria-label={`Move ${job.title}`} aria-describedby={`${id}-how`}
                    onPointerDown={(e) => { if (e.button === 0) setDrag({ id: job.id, order: rest.map((j) => j.id) }); }}
                    onKeyDown={(e) => {
                      if (e.key === "Escape" && drag) { e.preventDefault(); setDrag(null); }
                      const to = { ArrowUp: i - 1, ArrowDown: i + 1, Home: 0, End: rest.length - 1 }[e.key];
                      if (to === undefined || drag) return;
                      e.preventDefault();
                      place(job, to);
                    }}
                  ><Icon name="grip" /></button>
                )}
                {job.icon && <span className="ami-tq__icon" aria-hidden="true">{job.icon}</span>}
                <span className="ami-tq__job"><span title={job.title}>{job.title}</span>{facts(job, starts)}</span>
                {editable && shown && (
                  <>
                    {i > 0 && <button type="button" className="ami-btn" data-kind="quiet" aria-label={`Run next: ${job.title}`} onClick={() => place(job, 0)}>Run next</button>}
                    <button type="button" className="ami-btn" data-kind="quiet" data-icon="" aria-label={`Remove ${job.title}`} onClick={() => remove(job)}><Icon name="x" size={14} /></button>
                  </>
                )}
              </li>
            );
          })}
        </ol>
      ) : <p className="ami-tq__empty">New jobs for {agent.name} land here.</p>}
      <footer>
        <span>{done !== undefined && <><Roll text={`${done}`} /> done today</>}</span>
        {held && onHoldChange && <span>Paused while you look</span>}
      </footer>
      <span id={`${id}-how`} hidden>Drag, or use the up and down arrows</span>
      <span role="status" className="ami-sr">{said || (first ? `${share >= 1 ? "Done" : "Working on"}: ${first.title}` : "")}</span>
    </section>
  );
}

const css = `
.ami-tq { container-type: inline-size; width: 100%; max-width: 420px; }
.ami-tq > header { display: flex; align-items: center; gap: 9px; min-height: 32px; margin-bottom: 10px; }
.ami-tq h3 { min-width: 0; font-size: 14px; font-weight: 600; letter-spacing: -0.02em; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ami-tq > header > span:not(.ami-face) { flex: none; color: var(--muted); }
.ami-tq > header .ami-btn { margin-left: auto; }
.ami-tq > ol { position: relative; isolation: isolate; }
.ami-tq > ol[data-behind="1"]:not([data-open]) { padding-bottom: 9px; }
.ami-tq > ol[data-behind="2"]:not([data-open]) { padding-bottom: 18px; }
.ami-tq li { border: 1px solid var(--line); border-radius: 8px; background: var(--surface); }
.ami-tq__first { position: relative; z-index: 3; display: grid; grid-template-columns: 20px minmax(0, 1fr) auto; align-items: center; gap: 4px 10px; min-height: 104px; align-content: start; padding: 12px 14px; }
.ami-tq > ol > .ami-tq__first { border-color: var(--strong); }
.ami-tq__first b { font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ami-tq__check { display: grid; place-items: center; animation: ami-tq-check 360ms var(--ease); }
.ami-tq__check > .ami-mark { width: 18px; height: 18px; }
.ami-tq__check path { stroke-dasharray: 10; animation: ami-tq-tick 420ms var(--ease) 120ms backwards; }
.ami-tq > ol > .ami-tq__gone { position: absolute; inset: 0 0 auto; z-index: 5; pointer-events: none; animation: ami-tq-gone 380ms var(--ease) forwards; }
@keyframes ami-tq-check { from { transform: scale(0.5); } 60% { transform: scale(1.15); } }
@keyframes ami-tq-tick { from { stroke-dashoffset: 10; } }
@keyframes ami-tq-gone { to { opacity: 0; transform: translateY(-26px) scale(0.98); } }
.ami-tq__first > :is(p, .ami-tq__facts) { grid-column: 2 / -1; }
.ami-tq__first > p { display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; color: var(--body); overflow: hidden; }
.ami-tq__pct { color: var(--muted); font-size: 12px; }
.ami-tq__ring { width: 20px; height: 20px; fill: none; stroke: var(--line); stroke-width: 2.4; transform: rotate(-90deg); }
.ami-tq__ring circle + circle { stroke: var(--accent); transition: stroke-dasharray 320ms linear; }
.ami-tq__facts { display: flex; flex-wrap: wrap; gap: 0 12px; color: var(--muted); font-size: 12px; }
.ami-tq > ol:not([data-open]) > [data-job] { position: absolute; bottom: 9px; left: 10px; right: 10px; height: 60px; overflow: hidden; z-index: 2; }
.ami-tq > ol:not([data-open]) > [data-job] > * { visibility: hidden; }
.ami-tq > ol:not([data-open]) > [data-place="1"] { bottom: 0; left: 20px; right: 20px; z-index: 1; }
.ami-tq > ol[data-behind="1"]:not([data-open]) > [data-job] { bottom: 0; }
.ami-tq > ol[data-open] { display: grid; gap: 6px; }
.ami-tq > ol[data-open] > [data-job] { display: flex; align-items: center; gap: 8px; min-width: 0; min-height: 54px; padding: 6px 6px 6px 14px; }
.ami-tq > ol[data-open] > [data-job]:has([data-grip]) { padding-left: 6px; }
.ami-tq > ol > [data-drag] { border-color: var(--accent); z-index: 4; }
.ami-tq__grip { flex: none; display: grid; place-items: center; width: 26px; height: 32px; padding: 0; border: 0; border-radius: 6px; background: none; color: var(--muted); cursor: grab; touch-action: none; user-select: none; }
.ami-tq__grip:hover { background: var(--fill); color: var(--ink); }
.ami-tq [data-drag] .ami-tq__grip { cursor: grabbing; }
.ami-tq__icon { flex: none; display: grid; place-items: center; width: 16px; }
.ami-tq__job { flex: 1; min-width: 0; }
.ami-tq__job > span:first-child { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ami-tq li .ami-btn { flex: none; min-height: 30px; padding: 0 8px; }
.ami-tq li .ami-btn[data-icon] { width: 30px; padding: 0; margin-left: -4px; }
.ami-tq > footer { display: flex; justify-content: space-between; gap: 12px; min-height: 18px; margin-top: 9px; color: var(--muted); font-size: 12px; }
.ami-tq__empty { padding: 20px 14px; border: 1px dashed var(--strong); border-radius: 8px; color: var(--muted); }
@container (max-width: 380px) {
  .ami-tq [data-job] .ami-tq__facts > span + span { display: none; }
  .ami-tq > ol[data-open] .ami-tq__job > span:first-child { white-space: normal; line-height: 1.35; }
}
@media (prefers-reduced-motion: reduce) { .ami-tq > ol > .ami-tq__gone { display: none; } }
@media (pointer: coarse) { .ami-tq li .ami-btn { min-height: 40px; } .ami-tq__grip { width: 34px; height: 40px; } }
`;
