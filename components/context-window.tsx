"use client";

import * as React from "react";

/*
 * Context Window: the window as a field of cells, filled part by part, with dots for the room
 * that's left. Parts open to their files; long ones can be compacted. Self-contained; MIT, amami-ui.
 */

export type ContextItem = { id: string; label: string; tokens: number };
export type ContextPart = {
  id: string;
  label: string;
  /** Leave out when the part has items: their sum counts */
  tokens?: number;
  items?: ContextItem[];
  /** Always in the window */
  locked?: boolean;
  /** Shows Compact. A number is the share that remains when the component compacts by itself, 0.2 by default */
  compact?: boolean | number;
  color?: string;
};

export type ContextWindowProps = {
  /** They fill the field in this order */
  parts: ContextPart[];
  limit: number;
  title?: string;
  model?: string;
  modelIcon?: React.ReactNode;
  /** With it the card shows exactly what you pass; without it removing (and Undo) lives in the card */
  onRemoveItem?: (partId: string, itemId: string) => void;
  /** Return a promise to show the part as busy until it settles */
  onCompact?: (partId: string) => void | Promise<void>;
  action?: { label: string; onClick: () => void };
  /** Share of the limit from which it warns */
  warnAt?: number;
  cells?: number;
  /** Cells per row; by default it follows the width */
  columns?: number;
  className?: string;
};

/* amami:shared core mark width count series pick panel icon act firm keep motion seen roll */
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

/** 950, 12.4k, 1.2M */
function formatCount(n: number) {
  const safe = Number.isFinite(n) ? n : 0;
  const size = Math.abs(safe);
  if (size < 1000) return `${Math.round(safe)}`;
  const [by, unit] = size < 999_500 ? [1000, "k"] : size < 999_500_000 ? [1e6, "M"] : [1e9, "B"];
  const value = safe / by;
  return `${Math.abs(value) < 99.95 ? +value.toFixed(1) : Math.round(value)}${unit}`;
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

/** When the focused element is removed, focus goes to `next()` instead of back to the page. */
function useKeepFocus(next: () => HTMLElement | null | undefined) {
  const held = React.useRef<Element | null>(null);
  React.useLayoutEffect(() => {
    if (!held.current || held.current.isConnected) return;
    held.current = null;
    next()?.focus();
  });
  return {
    onFocus: (e: React.FocusEvent) => { held.current = e.target; },
    onBlur: () => { held.current = null; },
  };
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
/* amami:end */

const size = (n: number | undefined) => (n !== undefined && Number.isFinite(n) && n > 0 ? n : 0);

/** Cells per part: every part with tokens gets one, the rest by largest remainder, never more than there are. */
function share(tokens: number[], limit: number, cells: number) {
  const used = tokens.reduce((a, b) => a + b, 0);
  const each = Math.max(limit, used, 1) / cells;
  const out = tokens.map((t) => (t > 0 ? Math.max(1, Math.floor(t / each)) : 0));
  let left = Math.min(cells, Math.round(used / each)) - out.reduce((a, b) => a + b, 0);
  const byRest = tokens.map((t, i) => ({ i, rest: t / each - out[i] })).filter((x) => x.rest > 0).sort((a, b) => b.rest - a.rest);
  for (const { i } of byRest) if (left > 0) { out[i]++; left--; }
  for (; left < 0; left++) {
    const big = out.indexOf(Math.max(...out));
    if (out[big] <= 1) break;
    out[big]--;
  }
  return out;
}

/** The items as shown, with those just removed still in their old places. */
function withGhosts(items: ContextItem[], ghosts: { item: ContextItem; at: number }[]) {
  const out = items.map((item) => ({ item, leaving: false }));
  for (const g of ghosts) if (!items.some((it) => it.id === g.item.id)) out.splice(g.at, 0, { item: g.item, leaving: true });
  return out;
}

export function ContextWindow({
  parts, limit, title = "Context window", model, modelIcon, onRemoveItem, onCompact, action, warnAt = 0.8, cells = 216, columns, className,
}: ContextWindowProps) {
  const id = React.useId();
  const root = React.useRef<HTMLElement>(null);
  const field = React.useRef<HTMLDivElement>(null);
  const width = useWidth(field);
  const [hover, setHover] = React.useState<string | null>(null);
  const [open, setOpen] = React.useState<string[]>([]);
  const [gone, setGone] = React.useState<{ part: string; item: ContextItem }[]>([]);
  // What a part was when it was compacted here; it counts until the part changes
  const [small, setSmall] = React.useState<Record<string, { was: number; now?: number }>>({});
  const [fresh, setFresh] = React.useState<string | null>(null);
  // Removed items stay a moment to fold away
  const [ghosts, setGhosts] = React.useState<{ part: string; item: ContextItem; at: number }[]>([]);
  const [note, setNote] = React.useState<{ text: string; undo?: boolean } | null>(null);
  const { busy, failed, run } = useAct();
  useSeen(root);
  React.useEffect(() => {
    if (!ghosts.length) return;
    const timer = setTimeout(() => setGhosts([]), 280);
    return () => clearTimeout(timer);
  }, [ghosts]);
  React.useEffect(() => {
    if (!fresh) return;
    const timer = setTimeout(() => setFresh(null), 2600);
    return () => clearTimeout(timer);
  }, [fresh]);
  const keep = useKeepFocus(() => root.current?.querySelector<HTMLElement>("[data-undo]") ?? root.current?.querySelector<HTMLElement>("[data-part][aria-expanded=true]") ?? root.current);

  const shown = parts.map((p, i) => {
    const items = p.items?.filter((it) => !gone.some((g) => g.part === p.id && g.item.id === it.id));
    const full = items ? items.reduce((s, it) => s + size(it.tokens), 0) : size(p.tokens);
    const cut = small[p.id];
    return { ...p, items, full, tokens: cut?.now !== undefined && cut.was === full ? cut.now : full, done: !!cut && (cut.now !== undefined ? cut.was === full : full < cut.was), dye: p.color ?? (p.locked ? "var(--ink)" : series(i - parts.slice(0, i).filter((x) => x.locked).length)) };
  });
  const used = shown.reduce((s, p) => s + p.tokens, 0);
  const room = Math.max(1, size(limit));
  const part = shown.find((p) => p.id === hover);
  const level = used / room >= 0.95 ? "full" : used / room >= warnAt ? "high" : undefined;
  const total = Math.max(1, Math.round(cells));
  const counts = share(shown.map((p) => p.tokens), room, total);
  const owner = counts.flatMap((n, i) => Array.from({ length: n }, () => shown[i]));
  const across = columns ?? (width === 0 ? 36 : width < 380 ? 24 : width < 640 ? 36 : 54);

  const remove = (p: string, item: ContextItem) => {
    setGhosts((g) => [...g, { part: p, item, at: shown.find((x) => x.id === p)?.items?.findIndex((x) => x.id === item.id) ?? 0 }]);
    if (onRemoveItem) return onRemoveItem(p, item.id);
    setGone((g) => [...g, { part: p, item }]);
    setNote({ text: `Removed ${item.label}, ${formatCount(size(item.tokens))} freed`, undo: true });
  };
  const undo = () => {
    const last = gone[gone.length - 1];
    if (!last) return;
    setGone((g) => g.slice(0, -1));
    setGhosts([]);
    setOpen((o) => (o.includes(last.part) ? o : [...o, last.part]));
    setNote({ text: `${last.item.label} is back` });
  };
  const compact = (p: (typeof shown)[number]) => {
    if (onCompact) return void run(p.id, () => onCompact(p.id), () => { setSmall((s) => ({ ...s, [p.id]: { was: p.full } })); setFresh(p.id); setNote({ text: `Compacted ${p.label}` }); });
    const now = Math.round(p.full * (typeof p.compact === "number" ? Math.min(1, Math.max(0, p.compact)) : 0.2));
    setSmall((s) => ({ ...s, [p.id]: { was: p.full, now } }));
    setFresh(p.id);
    setNote({ text: `Compacted ${p.label}, ${formatCount(p.full - now)} freed` });
  };
  const left = room - used;
  const words = failed ? "Compacting didn't work. Try again." : busy ? `Compacting ${shown.find((p) => p.id === busy)?.label ?? ""}` : note?.text
    ?? (left < 0 ? `${formatCount(-left)} over the limit` : level === "full" ? `Almost full, ${formatCount(left)} left` : `${formatCount(left)} left`);

  return (
    <section ref={root} tabIndex={-1} className={cx("ami ami-panel ami-room", className)} aria-label={title} {...keep}>
      <Base />
      <PanelStyle />
      <SeriesStyle />
      <MotionStyle />
      <style href="ami-room-1" precedence="ami">{css}</style>
      <header className="ami-head">
        <h3>{title}</h3>
        {model && <span className="ami-room__model">{modelIcon && <i aria-hidden="true">{modelIcon}</i>}{model}</span>}
      </header>
      <p className="ami-sr">{formatCount(used)} of {formatCount(size(limit))} tokens used</p>
      <div className="ami-room__sum" data-level={part ? undefined : level} aria-hidden="true">
        <b><Roll text={formatCount(part ? part.tokens : used)} /></b>
        <span key={part?.id ?? ""} className="ami-swap">{part ? `${part.label}, ${((part.tokens / room) * 100).toFixed(1)}% of the window` : `of ${formatCount(size(limit))}, ${Math.round((used / room) * 100)}% used`}</span>
      </div>
      <div ref={field} className="ami-room__field ami-wipe" data-pointed={part ? "" : undefined} aria-hidden="true" style={{ gridTemplateColumns: `repeat(${across}, minmax(0, 1fr))` }}>
        {Array.from({ length: total }, (_, i) => {
          const p = owner[i];
          return (
            <i
              key={i} data-full={p ? "" : undefined} data-busy={(p && busy === p.id) || undefined} data-dim={(p && part && part.id !== p.id) || undefined}
              style={{ "--dye": p?.dye, "--at": `${Math.round((i / total) * 420)}ms`, "--wave": `${(i % across) * 30}ms` } as React.CSSProperties}
              onPointerEnter={p && (() => setHover(p.id))} onPointerLeave={p && (() => setHover(null))}
            />
          );
        })}
      </div>
      {!shown.length && <p className="ami-room__none">Nothing is in the window yet. Files and messages appear here as they're added.</p>}
      <ul className="ami-room__parts">
        {shown.map((p, i) => {
          const isOpen = open.includes(p.id);
          const row = (
            <>
              <i style={{ background: p.dye }} aria-hidden="true" />
              <span className="ami-room__label">{p.label}</span>
              {p.items && <span className="ami-room__count">{p.items.length}<span className="ami-sr"> {p.items.length === 1 ? "item" : "items"}</span></span>}
              {p.items && <Icon name="down" size={12} />}
            </>
          );
          return (
            <li key={p.id} data-on={hover === p.id || undefined} onPointerEnter={() => setHover(p.id)} onPointerLeave={() => setHover(null)}>
              <div className="ami-room__row">
                {p.items ? (
                  <button type="button" data-part aria-expanded={isOpen} aria-controls={`${id}-${i}`} onFocus={() => setHover(p.id)} onBlur={() => setHover(null)} onClick={() => setOpen(isOpen ? open.filter((x) => x !== p.id) : [...open, p.id])}>{row}</button>
                ) : <div data-part>{row}</div>}
                {p.locked && <span className="ami-room__kept"><Icon name="lock" size={12} />Always kept</span>}
                {p.compact && (p.done
                  ? fresh === p.id && <span className="ami-room__kept ami-room__done"><Icon name="check" size={12} />Compacted</span>
                  : p.tokens > 0 && <button type="button" className="ami-btn" aria-label={`Compact ${p.label}`} aria-disabled={busy !== null} {...firm(() => { if (!busy) compact(p); })}>{busy === p.id && <Mark state="running" />}Compact</button>)}
                <span className="ami-room__tokens"><Roll text={formatCount(p.tokens)} /><span className="ami-sr"> tokens</span></span>
              </div>
              {p.items && (
                <div id={`${id}-${i}`} className="ami-fold" data-open={isOpen || undefined}>
                  <ul>
                    {withGhosts(p.items, ghosts.filter((g) => g.part === p.id)).map(({ item: it, leaving }) => (
                      <li key={it.id} className="ami-room__item" data-leaving={leaving || undefined} inert={leaving}>
                        <div>
                          <span className="ami-room__label" title={it.label}>{it.label}</span>
                          <span>{formatCount(size(it.tokens))}</span>
                          {p.locked ? null : <button type="button" className="ami-btn" data-kind="quiet" aria-label={`Remove ${it.label}`} onClick={() => remove(p.id, it)}><Icon name="x" size={12} /></button>}
                        </div>
                      </li>
                    ))}
                    {!p.items.length && <li className="ami-room__empty">Nothing left here</li>}
                  </ul>
                </div>
              )}
            </li>
          );
        })}
      </ul>
      <footer>
        <span role="status" data-level={!note && !busy ? level : undefined}><span key={words} className="ami-swap">{words}</span></span>
        {note?.undo && gone.length > 0 && <button type="button" className="ami-btn" data-undo onClick={undo}><Icon name="undo" size={14} />Undo</button>}
        {action && <button type="button" className="ami-btn" onClick={action.onClick}>{action.label}</button>}
      </footer>
    </section>
  );
}

const css = `
.ami-room { container-type: inline-size; }
.ami-room:focus { outline: none; }
.ami-room__model { display: inline-flex; align-items: center; gap: 6px; }
.ami-room__model i { display: grid; width: 12px; height: 12px; }
.ami-room__model svg { width: 100%; height: 100%; }
.ami-room__sum { display: flex; flex-wrap: wrap; align-items: baseline; gap: 0 9px; padding: 14px 16px 10px; color: var(--muted); }
.ami-room__sum b { color: var(--ink); font-size: 30px; font-weight: 600; line-height: 1.2; letter-spacing: -0.04em; }
.ami-room__sum > span { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ami-room__sum[data-level] > span, .ami-room footer [data-level] { color: var(--warn); }
.ami-room__sum[data-level="full"] > span, .ami-room footer [data-level="full"] { color: var(--bad); }
.ami-room__field { display: grid; margin: 0 15px 12px; }
.ami-room__field i { position: relative; aspect-ratio: 1; background: radial-gradient(circle, var(--strong) 1.2px, transparent 1.6px); }
.ami-room__field i::before { content: ""; position: absolute; inset: 1px; border-radius: 2px; background: var(--dye, var(--strong)); opacity: 0; transform: scale(0.3); transition: opacity 180ms var(--at), transform 260ms var(--ease) var(--at), background-color 180ms var(--at); }
.ami-room__field i[data-full]::before { opacity: 1; transform: none; }
.ami-room__field[data-pointed] i::before { transition-delay: 0ms; }
.ami-room__field i[data-dim]::before { background: color-mix(in srgb, var(--dye) 22%, var(--surface)); }
.ami-room__field i[data-busy]::before { animation: ami-room-busy 700ms ease-in-out var(--wave) infinite alternate; }
.ami-room__parts > li { border-top: 1px solid var(--line); }
.ami-room__row { display: flex; align-items: center; gap: 10px; min-height: 42px; padding-right: 16px; }
.ami-room__row > [data-part] { flex: 1; display: flex; align-items: center; gap: 9px; min-width: 0; min-height: 42px; padding: 0 0 0 16px; border: 0; background: transparent; text-align: left; }
.ami-room__row > button[data-part] { cursor: pointer; }
.ami-room__parts > li[data-on] > .ami-room__row { background: var(--bg); }
.ami-room__row > button[data-part]:focus-visible { outline-offset: -2px; border-radius: 6px; }
.ami-room__row > [data-part] > i { flex: none; width: 9px; height: 9px; border-radius: 2px; }
.ami-room__row [data-part] svg { color: var(--muted); transition: transform 160ms; }
.ami-room__row [aria-expanded="true"] svg { transform: rotate(180deg); }
.ami-room__label { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ami-room__count, .ami-room__kept { color: var(--muted); font-size: 12px; }
.ami-room__kept { display: inline-flex; align-items: center; gap: 5px; white-space: nowrap; }
.ami-room__row .ami-btn { min-height: 26px; padding: 0 9px; font-size: 12px; }
.ami-room__tokens { min-width: 46px; text-align: right; }
.ami-room__parts ul { padding: 0 10px 0 34px; }
.ami-room__parts ul { padding-bottom: 0; }
.ami-room__item { display: grid; grid-template-rows: 1fr; transition: grid-template-rows 260ms var(--ease), opacity 200ms; animation: ami-room-item 260ms var(--ease) backwards; }
.ami-room__item[data-leaving] { grid-template-rows: 0fr; opacity: 0; }
.ami-room__item > div { display: flex; align-items: center; gap: 6px; min-height: 0; overflow: hidden; color: var(--body); }
.ami-room__item > div > span { line-height: 32px; }
.ami-room__item:last-child > div { margin-bottom: 8px; }
.ami-room__done { animation: ami-room-done 2600ms ease both; }
.ami-room__done svg { color: var(--good); }
.ami-room__parts ul .ami-room__label { flex: 1; }
.ami-room__parts ul .ami-btn { min-height: 26px; padding: 0 6px; color: var(--muted); }
.ami-room__parts ul .ami-room__empty { padding: 6px 0 10px; color: var(--muted); }
.ami-room__none { padding: 0 16px 16px; color: var(--muted); }
.ami-room > footer { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; min-height: 50px; padding: 8px 10px 8px 16px; border-top: 1px solid var(--line); color: var(--muted); }
.ami-room > footer .ami-btn { color: var(--ink); }
.ami-room > footer > span { flex: 1; min-width: 120px; overflow-wrap: anywhere; }
@keyframes ami-room-item { from { grid-template-rows: 0fr; opacity: 0; } }
@keyframes ami-room-done { 0% { opacity: 0; transform: scale(0.9); } 8%, 82% { opacity: 1; transform: none; } to { opacity: 0; } }
@keyframes ami-room-busy { to { opacity: 0.35; } }
@media (pointer: coarse) { .ami-room__row .ami-btn, .ami-room__parts ul .ami-btn { min-height: 40px; min-width: 40px; } }
@container (max-width: 340px) { .ami-room__kept { font-size: 0; gap: 0; } }
`;
