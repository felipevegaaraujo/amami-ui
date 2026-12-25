"use client";

import * as React from "react";

/*
 * Context Compaction: a context window filling up entry by entry, then folding its oldest
 * entries into one short summary. Unused room is dotted. Self-contained; MIT, amami-ui.
 */

export type ContextEntryKind = "system" | "tools" | "user" | "assistant" | "tool" | "file" | "summary";
export type ContextApp = { name: string; icon?: React.ReactNode };

export type ContextEntry = {
  id: string;
  kind: ContextEntryKind;
  label: string;
  tokens: number;
  /** On a summary: ids of the entries it took the place of */
  replaces?: string[];
  /** On a summary: tokens those entries held */
  before?: number;
  /** On a summary: how many entries it holds */
  count?: number;
  /** The apps an entry brings in, e.g. the servers behind the tool definitions */
  apps?: ContextApp[];
  /** How many apps there are when `apps` lists only some */
  total?: number;
};

export type ContextCompactionProps = {
  /** What sits in the window, oldest first */
  entries: ContextEntry[];
  /** Window size in tokens */
  limit: number;
  /** Share of the limit where it compacts by itself */
  threshold?: number;
  /** Ids being compacted right now */
  compacting?: string[];
  title?: string;
  model?: string;
  /** Shows Compact now. Return a promise to lock the button until it settles */
  onCompact?: () => void | Promise<unknown>;
  /** Rows before the list scrolls */
  rows?: number;
  className?: string;
};

/* amami:shared core mark flip count panel icon act firm motion seen roll */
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

/** 950, 12.4k, 1.2M */
function formatCount(n: number) {
  const safe = Number.isFinite(n) ? n : 0;
  const size = Math.abs(safe);
  if (size < 1000) return `${Math.round(safe)}`;
  const [by, unit] = size < 999_500 ? [1000, "k"] : size < 999_500_000 ? [1e6, "M"] : [1e9, "B"];
  const value = safe / by;
  return `${Math.abs(value) < 99.95 ? +value.toFixed(1) : Math.round(value)}${unit}`;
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

/** One action at a time. A handler that throws or rejects changes nothing, and `failed` keeps its key. */
function useAct() {
  const lock = React.useRef(false);
  const [busy, setBusy] = React.useState<string | null>(null);
  const [failed, setFailed] = React.useState<string | null>(null);
  const run = async (key: string, work: () => unknown, done?: () => void) => {
    if (lock.current) return;
    lock.current = true;
    setFailed(null);
    try {
      const result = work();
      if (result instanceof Promise) {
        setBusy(key);
        await result;
      }
      done?.();
    } catch {
      setFailed(key);
    } finally {
      lock.current = false;
      setBusy(null);
    }
  };
  return { busy, failed, run };
}

/** For buttons that decide: the second click of a double click and a held Enter don't count. */
const firm = (act: () => void) => ({
  onClick: (e: React.MouseEvent) => { if (e.detail < 2) act(); },
  onKeyDown: (e: React.KeyboardEvent) => { if (e.repeat && e.key === "Enter") e.preventDefault(); },
});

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
/* amami:end */

const KINDS: Record<ContextEntryKind, { word: string; icon: keyof typeof ICONS }> = {
  system: { word: "System", icon: "settings" }, tools: { word: "Tools", icon: "tool" }, user: { word: "You", icon: "user" },
  assistant: { word: "Reply", icon: "edit" }, tool: { word: "Tool result", icon: "open" }, file: { word: "File", icon: "file" },
  summary: { word: "Summary", icon: "filter" },
};
const size = (n: number) => (Number.isFinite(n) && n > 0 ? n : 0);
const many = (n: number) => `${n} ${n === 1 ? "entry" : "entries"}`;
const ROW = 40;

export function ContextCompaction({
  entries, limit, threshold = 0.8, compacting, title = "Context", model, onCompact, rows = 7, className,
}: ContextCompactionProps) {
  const id = React.useId();
  const root = React.useRef<HTMLElement>(null);
  const list = React.useRef<HTMLUListElement>(null);
  const bar = React.useRef<HTMLDivElement>(null);
  const [lit, setLit] = React.useState<string | null>(null);
  const [openId, setOpenId] = React.useState<string | null>(null);
  const [stop, setStop] = React.useState<string | null>(null);
  const [held, setHeld] = React.useState<Record<string, ContextEntry[]>>({});
  const [said, setSaid] = React.useState("");
  // Entries that just went into a summary, on their way up to it
  const [ghosts, setGhosts] = React.useState<{ to: number; rows: { e: ContextEntry; top: number }[] } | null>(null);
  // Only the entries of the first view come in one after another
  const early = React.useRef(new Map(entries.map((e, i) => [e.id, i])));
  const view = React.useRef({ tops: new Map<string, number>(), scroll: 0, height: 0 });
  const { busy, failed, run } = useAct();
  useSeen(root);

  const used = entries.reduce((s, e) => s + size(e.tokens), 0);
  const room = Math.max(size(limit), 1);
  // Past the limit the bar shows everything and the limit moves inside it
  const scale = Math.max(room, used);
  const share = used / room;
  const working = new Set(compacting);
  const folding = entries.filter((e) => working.has(e.id));
  const shown = lit ?? openId;
  const tabId = entries.some((e) => e.id === stop) ? stop : entries[entries.length - 1]?.id;

  // Remember what a new summary took in, and shrink its slice from their size to its own
  const last = React.useRef<ContextEntry[]>(entries);
  React.useLayoutEffect(() => {
    const before = last.current;
    last.current = entries;
    if (before === entries) return;
    const still = !window.matchMedia || window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const known = new Set(before.map((e) => e.id));
    const fresh = entries.filter((e) => !known.has(e.id));
    for (const sum of fresh) {
      if (sum.kind !== "summary") continue;
      const took = before.filter((e) => sum.replaces?.includes(e.id));
      if (!took.length) continue;
      const was = sum.before ?? took.reduce((s, e) => s + size(e.tokens), 0);
      setHeld((h) => ({ ...h, [sum.id]: took }));
      setSaid(`${many(sum.count ?? took.length)} folded into a summary, from ${formatCount(was)} to ${formatCount(size(sum.tokens))} tokens`);
      const slice = [...(bar.current?.querySelectorAll<HTMLElement>("[data-slice]") ?? [])].find((n) => n.dataset.slice === sum.id);
      if (slice?.animate && !still) {
        const { tops, scroll, height } = view.current;
        const rows = took.flatMap((e) => (tops.has(e.id) ? [{ e, top: tops.get(e.id)! - scroll }] : []));
        const row = [...(list.current?.querySelectorAll<HTMLElement>("[data-flip]") ?? [])].find((n) => n.dataset.flip === sum.id);
        setGhosts({ rows, to: row?.offsetTop ?? 0 });
        const next = list.current?.offsetHeight ?? height;
        if (next !== height) list.current?.animate([{ height: `${height}px`, overflow: "clip" }, { height: `${next}px`, overflow: "clip" }], { duration: 460, easing: "cubic-bezier(0.2, 0.8, 0.2, 1)" });
        slice.animate([{ width: `${Math.min(100, (was / scale) * 100)}%` }, { width: slice.style.width }], { duration: 520, easing: "cubic-bezier(0.2, 0.8, 0.2, 1)" });
      }
    }
    const box = list.current;
    if (fresh.length && box && !box.contains(document.activeElement) && !box.matches(":hover")) box.scrollTop = box.scrollHeight;
  }, [entries, scale]);
  React.useLayoutEffect(() => {
    const el = list.current;
    if (el) view.current = { tops: new Map([...el.querySelectorAll<HTMLElement>("[data-flip]")].map((n) => [n.dataset.flip!, n.offsetTop])), scroll: el.scrollTop, height: el.offsetHeight };
  });
  React.useEffect(() => {
    if (!ghosts) return;
    const timer = setTimeout(() => setGhosts(null), 460);
    return () => clearTimeout(timer);
  }, [ghosts]);
  React.useLayoutEffect(() => { if (list.current) list.current.scrollTop = list.current.scrollHeight; }, []);

  // After the scrolling above, so it sees where rows really end up
  useFlip(list);

  let at = 0;
  const slices = entries.map((e) => {
    const from = at;
    at += size(e.tokens);
    return { e, left: (from / scale) * 100, width: (size(e.tokens) / scale) * 100 };
  });
  const mark = (Math.min(1, Math.max(0, threshold)) * room / scale) * 100;

  return (
    <section ref={root} className={cx("ami ami-panel ami-squeeze", className)} aria-label={title}>
      <Base />
      <PanelStyle />
      <MotionStyle />
      <style href="ami-squeeze-1" precedence="ami">{css}</style>
      <header className="ami-head">
        <h3>{title}</h3>
        {model && <span>{model}</span>}
        <span className="ami-squeeze__used" data-level={share > 1 ? "over" : share >= threshold ? "high" : undefined}>
          <b><Roll text={formatCount(used)} /></b> of {formatCount(size(limit))}, <Roll text={`${Math.round(share * 100)}%`} />
        </span>
      </header>
      <div className="ami-squeeze__top">
        <div
          ref={bar} className="ami-squeeze__bar ami-dots" role="meter" aria-label={`${title} used`}
          aria-valuemin={0} aria-valuemax={room} aria-valuenow={Math.min(used, room)} aria-valuetext={`${formatCount(used)} of ${formatCount(size(limit))} tokens`}
        >
          {slices.map(({ e, left, width }) => (
            <i
              key={e.id} className={working.has(e.id) ? "ami-shimmer" : undefined} data-slice={e.id} data-kind={e.kind} data-lit={shown === e.id || undefined} data-busy={working.has(e.id) || undefined}
              style={{ left: `${left}%`, width: `${width}%` }} onPointerEnter={() => setLit(e.id)} onPointerLeave={() => setLit(null)}
            ><u className="ami-grow-x" style={{ "--i": early.current.get(e.id) ?? 0 } as React.CSSProperties} /></i>
          ))}
        </div>
        <div className="ami-squeeze__mark" style={{ left: `${mark}%` }} aria-hidden="true" />
        <p className="ami-squeeze__note" style={{ paddingRight: `${100 - mark}%` }}>
          <span key={folding.length ? "busy" : "rest"} className="ami-swap">{folding.length ? <><Mark state="running" />Compacting {many(folding.length)}</> : `Compacts at ${Math.round(threshold * 100)}%`}</span>
        </p>
      </div>
      {entries.length ? (
        <ul
          ref={list} aria-label="Entries, oldest first" style={{ maxHeight: Math.max(1, rows) * ROW + 24 }}
          onKeyDown={(e) => {
            const keys = [...e.currentTarget.querySelectorAll<HTMLElement>("[data-row]")];
            const here = keys.indexOf(e.target as HTMLElement);
            if (here < 0) return;
            const to = { ArrowDown: here + 1, ArrowUp: here - 1, Home: 0, End: keys.length - 1 }[e.key];
            if (e.key === "Escape" && openId) { e.preventDefault(); setOpenId(null); }
            if (to === undefined) return;
            e.preventDefault();
            keys[to]?.focus();
          }}
        >
          {entries.map((e, i) => {
            const open = openId === e.id;
            const inside = held[e.id];
            const was = e.before ?? inside?.reduce((s, x) => s + size(x.tokens), 0);
            const count = e.count ?? e.replaces?.length ?? inside?.length;
            const apps = e.apps ?? [];
            const rest = Math.max(0, (e.total ?? apps.length) - apps.length);
            return (
              <li key={e.id} data-flip={e.id} data-kind={e.kind} data-busy={working.has(e.id) || undefined}>
                <button
                  type="button" data-row className="ami-in" style={{ "--i": Math.max(0, (early.current.get(e.id) ?? 0) - Math.max(0, early.current.size - rows)) } as React.CSSProperties} data-lit={shown === e.id || undefined} tabIndex={e.id === tabId ? 0 : -1} aria-expanded={open} aria-controls={`${id}-${i}`}
                  onPointerEnter={() => setLit(e.id)} onPointerLeave={() => setLit(null)}
                  onFocus={() => { setLit(e.id); setStop(e.id); }} onBlur={() => setLit(null)}
                  onClick={() => setOpenId(open ? null : e.id)}
                >
                  <Icon name={KINDS[e.kind]?.icon ?? "file"} size={14} />
                  <span className="ami-sr">{KINDS[e.kind]?.word}: </span>
                  <span className={cx("ami-squeeze__label", working.has(e.id) && "ami-shimmer")}>{e.label}</span>
                  {was !== undefined && e.kind === "summary" && <span className="ami-squeeze__was">was {formatCount(was)}</span>}
                  <span className="ami-squeeze__tokens">{formatCount(size(e.tokens))}<span className="ami-sr"> tokens{working.has(e.id) && ", compacting"}</span></span>
                </button>
                <div id={`${id}-${i}`} className="ami-fold" data-open={open || undefined}>
                  <div>
                    <div className="ami-squeeze__more">
                      <p>{KINDS[e.kind]?.word}, {size(e.tokens).toLocaleString("en-US")} tokens, {((size(e.tokens) / room) * 100).toFixed(1)}% of the window.
                        {e.kind === "summary" && count !== undefined && ` Stands in for ${many(count)}${was ? ` of ${formatCount(was)} tokens` : ""}.`}
                      </p>
                      {inside && <ul>{inside.map((x) => <li key={x.id}><span>{x.label}</span><span>{formatCount(size(x.tokens))}</span></li>)}</ul>}
                      {apps.length > 0 && (
                        <p className="ami-squeeze__apps">
                          {apps.map((a, n) => <span key={n} className="ami-chip">{a.icon}{a.name}</span>)}
                          {rest > 0 && <span>and {rest} more</span>}
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              </li>
            );
          })}
          {ghosts && (
            <li className="ami-squeeze__ghosts" aria-hidden="true">
              {ghosts.rows.map(({ e, top }) => (
                <div key={e.id} style={{ top, "--by": `${ghosts.to - top}px` } as React.CSSProperties}>
                  <Icon name={KINDS[e.kind]?.icon ?? "file"} size={14} /><span className="ami-squeeze__label">{e.label}</span><span>{formatCount(size(e.tokens))}</span>
                </div>
              ))}
            </li>
          )}
        </ul>
      ) : <p className="ami-squeeze__none">Messages, files and tool results show up here as the agent reads them.</p>}
      {onCompact && (
        <footer>
          <span role={failed ? "alert" : undefined}>{failed ? "Compacting didn't work. Try again." : <><Roll text={formatCount(Math.max(0, room - used))} /> free</>}</span>
          <button type="button" className="ami-btn" aria-disabled={!!busy || folding.length > 0 || !entries.length} {...firm(() => { if (!folding.length && entries.length) void run("compact", onCompact); })}>Compact now</button>
        </footer>
      )}
      <span className="ami-sr" role="status">{said}</span>
    </section>
  );
}

const css = `
.ami-squeeze { container-type: inline-size; }
.ami-squeeze__used { margin-left: auto; padding-right: 6px; }
.ami-squeeze__used b { color: var(--ink); font-weight: 600; }
.ami-squeeze__used[data-level="high"], .ami-squeeze__used[data-level="high"] b { color: var(--warn); }
.ami-squeeze__used[data-level="over"], .ami-squeeze__used[data-level="over"] b { color: var(--bad); }
.ami-squeeze__top { position: relative; margin: 16px 16px 6px; }
.ami-squeeze__bar { position: relative; height: 28px; border-radius: 4px; overflow: hidden; }
.ami-squeeze__bar i { position: absolute; top: 0; bottom: 0; border-right: 1px solid var(--surface); transition: left 420ms var(--ease), width 420ms var(--ease); }
.ami-squeeze__bar u { display: block; height: 100%; background: color-mix(in srgb, var(--ink) 24%, var(--surface)); transition: background-color 160ms; }
.ami-squeeze__bar i:is([data-kind="system"], [data-kind="tools"]) u { background: color-mix(in srgb, var(--ink) 52%, var(--surface)); }
.ami-squeeze__bar i[data-kind="summary"] u { background: var(--accent); }
.ami-squeeze__bar i[data-busy] u { background: color-mix(in srgb, var(--accent) 60%, var(--surface)); }
.ami-squeeze__bar i[data-lit] u { background: var(--ink); }
.ami-squeeze__mark { position: absolute; top: -5px; height: 52px; border-left: 1px dashed var(--ink); pointer-events: none; }
.ami-squeeze__note { margin-top: 5px; color: var(--muted); font-size: 12px; text-align: right; white-space: nowrap; }
.ami-squeeze__note span { display: inline-flex; align-items: center; gap: 6px; padding-right: 7px; }
.ami-squeeze__note .ami-mark { padding: 0; }
.ami-squeeze > ul { position: relative; padding: 6px; overflow-y: auto; }
.ami-squeeze__ghosts { position: absolute; inset: 0; overflow: hidden; pointer-events: none; }
.ami-squeeze__ghosts > div { position: absolute; left: 6px; right: 6px; display: flex; align-items: center; gap: 10px; height: ${ROW}px; padding: 0 10px; color: var(--muted); pointer-events: none; animation: ami-squeeze-fold 460ms var(--ease) forwards; }
.ami-squeeze button[data-row] { display: flex; align-items: center; gap: 10px; width: 100%; min-height: ${ROW}px; padding: 0 10px; border: 0; border-radius: 6px; background: transparent; text-align: left; cursor: pointer; }
.ami-squeeze button[data-row][data-lit] { background: var(--fill); }
.ami-squeeze button[data-row]:focus-visible { outline-offset: -2px; }
.ami-squeeze button[data-row] > svg { color: var(--muted); }
.ami-squeeze li[data-kind="summary"] > button > svg, .ami-squeeze li[data-busy] > button > svg { color: var(--accent); }
.ami-squeeze li[data-kind="summary"] .ami-squeeze__label { font-weight: 500; }
.ami-squeeze__label { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ami-squeeze__was { color: var(--muted); font-size: 12px; white-space: nowrap; }
.ami-squeeze__tokens { min-width: 44px; text-align: right; }
.ami-squeeze__more { padding: 2px 10px 12px 34px; color: var(--muted); font-size: 12px; }
.ami-squeeze__more > ul { margin-top: 6px; border-top: 1px solid var(--line); }
.ami-squeeze__more li { display: flex; justify-content: space-between; gap: 12px; padding: 4px 0; border-bottom: 1px solid var(--line); }
.ami-squeeze__more li span:first-child { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ami-squeeze__apps { display: flex; flex-wrap: wrap; align-items: center; gap: 5px; margin-top: 7px !important; }
.ami-squeeze__apps .ami-chip { color: var(--ink); }
.ami-squeeze__none { padding: 10px 16px 18px; color: var(--muted); }
.ami-squeeze > footer { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px; padding: 9px 10px 9px 16px; border-top: 1px solid var(--line); color: var(--muted); }
.ami-squeeze > footer .ami-btn { color: var(--ink); }
@keyframes ami-squeeze-fold { to { opacity: 0; transform: translateY(var(--by)); } }
@container (max-width: 400px) { .ami-squeeze__was { display: none; } }
`;
