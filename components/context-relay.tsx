"use client";

import * as React from "react";

/*
 * Context Relay: when an agent's window is full it stops, writes a short note and a fresh
 * copy goes on with the open tasks. One lane per copy. Self-contained; MIT, amami-ui.
 */

export type RelayStatus = "working" | "handing-off" | "retired" | "idle" | "done";
export type RelayInstance = {
  id: string;
  name: string;
  model?: string;
  modelLogo?: React.ReactNode;
  status?: RelayStatus;
  activity?: string;
  /** Tokens in its window */
  used: number;
  limit: number;
};
export type RelayTask = {
  id: string;
  title: string;
  source?: string;
  kind?: "web" | "file" | "reviews" | "table";
  icon?: React.ReactNode;
  tokens?: number;
  tags?: (string | { label: string; color?: string })[];
  /** Id of the instance it belongs to; change it and the task moves over */
  owner: string;
  status: "queued" | "working" | "done";
};
export type RelayHandoff = { from: string; to: string; summary: string; tokens?: number };

export type ContextRelayProps = {
  /** One lane each, in order. Keep the old ones in as retired */
  instances: RelayInstance[];
  tasks: RelayTask[];
  handoffs?: RelayHandoff[];
  /** Lanes to keep room for */
  slots?: number;
  /** Share of the window from which it warns */
  warnAt?: number;
  title?: string;
  className?: string;
};

/* amami:shared core mark width count panel icon motion seen roll */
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

const STATUS = {
  working: ["running", "Working"], "handing-off": ["running", "Handing off"], retired: ["stopped", "Retired"], idle: ["queued", "Idle"], done: ["done", "Done"],
} as const;
const TASK = { queued: ["queued", "Queued"], working: ["running", "Working"], done: ["done", "Done"] } as const;
const KIND = { web: "link", file: "file", reviews: "user", table: "sort" } as const;
const size = (n: number | undefined) => (n !== undefined && Number.isFinite(n) && n > 0 ? n : 0);

/** Tasks that changed lanes lift, arc across and land one after another; the rest just close the gap. */
function useArc(root: React.RefObject<HTMLElement | null>) {
  const last = React.useRef({ width: 0, at: new Map<string, { x: number; y: number; lane: string }>() });
  const live = React.useRef<Animation[]>([]);
  React.useLayoutEffect(() => {
    const el = root.current;
    if (!el) return;
    const nodes = [...el.querySelectorAll<HTMLElement>("[data-move]")];
    const read = () => {
      const box = el.getBoundingClientRect();
      return new Map(nodes.map((n) => { const r = n.getBoundingClientRect(); return [n.dataset.move!, { x: r.left - box.left, y: r.top - box.top, lane: n.dataset.lane! }]; }));
    };
    const old = last.current;
    const still = !window.matchMedia || window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const running = live.current.some((a) => a.playState === "running");
    if (running && nodes.every((n) => old.at.get(n.dataset.move!)?.lane === n.dataset.lane)) return;
    live.current.forEach((a) => a.cancel());
    live.current = [];
    const at = read();
    last.current = { width: el.offsetWidth, at };
    if (still || old.width !== el.offsetWidth) return;
    let turn = 0;
    for (const n of nodes) {
      const from = old.at.get(n.dataset.move!);
      const to = at.get(n.dataset.move!)!;
      const x = from ? from.x - to.x : 0;
      const y = from ? from.y - to.y : 0;
      if (!from || !n.animate || Math.abs(x) + Math.abs(y) < 1) continue;
      const over = from.lane !== to.lane;
      live.current.push(n.animate(
        over
          ? [{ transform: `translate(${x}px, ${y}px)`, easing: "ease-out" }, { transform: `translate(${x / 2}px, ${y / 2 - 30}px) scale(1.03)`, easing: "ease-in-out" }, { transform: "none" }]
          : [{ transform: `translate(${x}px, ${y}px)` }, { transform: "none" }],
        { duration: over ? 620 : 320, delay: over ? 160 + turn++ * 110 : 0, easing: over ? "linear" : "cubic-bezier(0.2, 0.8, 0.2, 1)", fill: "backwards" },
      ));
    }
  });
}

export function ContextRelay({ instances, tasks, handoffs = [], slots = 0, warnAt = 0.8, title = "Context relay", className }: ContextRelayProps) {
  const root = React.useRef<HTMLElement>(null);
  const lanes = React.useRef<HTMLOListElement>(null);
  const width = useWidth(root);
  const early = React.useRef(new Map(instances.map((it, i) => [it.id, i])));
  useSeen(root);
  useArc(lanes);
  const count = Math.max(instances.length, Math.floor(slots) || 0);
  const wide = width > 0 && width / Math.max(1, count) >= 235;
  const name = (id: string) => instances.find((i) => i.id === id)?.name ?? id;
  const latest = handoffs[handoffs.length - 1];

  return (
    <section ref={root} className={cx("ami ami-baton", className)} aria-label={title} data-wide={wide || undefined}>
      <Base />
      <PanelStyle />
      <MotionStyle />
      <style href="ami-baton-1" precedence="ami">{css}</style>
      {!count && <p className="ami-baton__none">The first agent shows up here when the work starts.</p>}
      <ol ref={lanes} style={wide ? { gridTemplateColumns: `repeat(${count}, minmax(0, 1fr))` } : undefined}>
        {instances.map((it, i) => {
          const share = size(it.used) / Math.max(1, size(it.limit));
          const level = share >= 0.95 ? "full" : share >= warnAt ? "high" : undefined;
          const state = it.status ?? "working";
          const mine = tasks.filter((t) => t.owner === it.id);
          const next = instances[i + 1];
          const out = next && handoffs.find((h) => h.from === it.id && h.to === next.id);
          const joined = out ? "done" : state === "handing-off" ? "live" : "wait";
          const notes = handoffs.filter((h) => h.to === it.id);
          return (
            <li key={it.id}>
              <article className="ami-card ami-in" style={{ "--i": early.current.get(it.id) ?? 0 } as React.CSSProperties} data-state={state}>
                <header>
                  <h3 title={it.name}>{it.name}</h3>
                  <span key={state} className="ami-swap"><Mark state={STATUS[state][0]} />{STATUS[state][1]}</span>
                </header>
                {it.model && <p className="ami-baton__model">{it.modelLogo}{it.model}</p>}
                <div className="ami-baton__meter ami-dots" data-level={level} aria-hidden="true">
                  <i style={{ transform: `scaleX(${Math.min(1, share)})` }} />
                  <u style={{ left: `${warnAt * 100}%` }} />
                </div>
                <p className="ami-baton__used" data-level={level}><span className="ami-sr">Context </span><b><Roll text={formatCount(size(it.used))} /></b> of {formatCount(size(it.limit))}</p>
                <p key={it.activity} className={cx("ami-baton__now", state === "working" || state === "handing-off" ? "ami-shimmer" : "ami-swap")} title={it.activity}>{it.activity}</p>
              </article>
              {(next || i < count - 1 || state === "handing-off") && (
                <div className="ami-baton__join" data-state={joined} aria-hidden="true">
                  <i />{joined !== "wait" && <u />}
                  {out && <span className="ami-pop-in">{out.tokens !== undefined ? formatCount(out.tokens) : "Note"}</span>}
                </div>
              )}
              <ul aria-label={`Tasks of ${it.name}`}>
                {notes.map((h) => (
                  <li key={`note-${h.from}`} className="ami-baton__note">
                    <b>Note from {name(h.from)}</b>
                    {h.tokens !== undefined && <span>{formatCount(h.tokens)}<span className="ami-sr"> tokens</span></span>}
                    <p>{h.summary}</p>
                  </li>
                ))}
                {mine.map((t) => (
                  <li key={t.id} data-move={t.id} data-lane={it.id} data-task={t.status}>
                    <Mark state={TASK[t.status][0]} />
                    <span className="ami-sr">{TASK[t.status][1]}: </span>
                    <b title={t.title}>{t.title}</b>
                    {t.tokens !== undefined && <span>{formatCount(t.tokens)}<span className="ami-sr"> tokens</span></span>}
                    {(t.source || !!t.tags?.length) && (
                      <small>
                        {t.source && <span title={t.source}>{t.icon ?? (t.kind && <Icon name={KIND[t.kind]} size={12} />)}<span>{t.source}</span></span>}
                        {t.tags?.slice(0, 2).map((tag, n) => {
                          const { label, color } = typeof tag === "string" ? { label: tag, color: undefined } : tag;
                          return <span key={n} className="ami-chip">{color && <i style={{ background: color }} />}{label}</span>;
                        })}
                      </small>
                    )}
                  </li>
                ))}
                {!mine.length && <li className="ami-baton__idle">No tasks</li>}
              </ul>
            </li>
          );
        })}
        {Array.from({ length: count - instances.length }, (_, i) => (
          <li key={`slot-${i}`} className="ami-baton__slot"><div className="ami-dots"><span>Room for the next copy</span></div></li>
        ))}
      </ol>
      <span className="ami-sr" role="status">{latest ? `${name(latest.from)} handed off to ${name(latest.to)}` : ""}</span>
    </section>
  );
}

const css = `
.ami-baton { width: 100%; }
.ami-baton > ol { display: grid; gap: 28px; }
.ami-baton[data-wide] > ol { gap: 64px; }
.ami-baton > ol > li { position: relative; min-width: 0; }
.ami-baton article { position: relative; height: 138px; padding: 12px 14px; transition: background-color 320ms, border-color 320ms; }
.ami-baton article[data-state="retired"] { background: var(--bg); }
.ami-baton article[data-state="handing-off"] { border-color: var(--accent); }
.ami-baton article > header { display: flex; align-items: center; justify-content: space-between; gap: 10px; }
.ami-baton h3 { min-width: 0; overflow: hidden; font-size: 14px; font-weight: 600; letter-spacing: -0.02em; text-overflow: ellipsis; white-space: nowrap; }
.ami-baton article > header > span { display: inline-flex; align-items: center; gap: 6px; font-size: 12px; white-space: nowrap; }
.ami-baton__model { display: flex; align-items: center; gap: 5px; color: var(--muted); font-size: 12px; }
.ami-baton__meter { position: relative; height: 16px; margin: 12px 0 5px; border-radius: 3px; overflow: hidden; }
.ami-baton__meter i { position: absolute; inset: 0; background: var(--ink); transform-origin: left; transition: transform 900ms var(--ease), background-color 320ms; }
[data-unseen] .ami-baton__meter i { transform: scaleX(0) !important; }
.ami-baton__meter[data-level="high"] i { background: var(--warn); }
.ami-baton__meter[data-level="full"] i { background: var(--bad); }
.ami-baton article[data-state="retired"] .ami-baton__meter i { background: var(--strong); }
.ami-baton__meter u { position: absolute; top: 0; bottom: 0; width: 1px; background: var(--ink); outline: 1px solid var(--surface); }
.ami-baton__used { color: var(--muted); font-size: 12px; }
.ami-baton__used b { color: var(--ink); font-weight: 500; }
.ami-baton__used[data-level="high"] b { color: var(--warn); }
.ami-baton__used[data-level="full"] b { color: var(--bad); }
.ami-baton article[data-state="retired"] .ami-baton__used b { color: var(--ink); }
.ami-baton__now { margin-top: 3px; overflow: hidden; color: var(--body); text-overflow: ellipsis; white-space: nowrap; }
/* The way from one copy to the next: dashed while it waits, then drawn over */
.ami-baton__join { --dir: 90deg; --from: scaleX(0); --run: 64px 0; position: absolute; top: 0; left: 100%; width: 64px; height: 138px; color: var(--ink); }
.ami-baton__join > i, .ami-baton__join > i::before { position: absolute; left: 0; right: 0; top: 68px; height: 1px; }
.ami-baton__join > i { background: repeating-linear-gradient(var(--dir), var(--strong) 0 3px, transparent 3px 7px); }
.ami-baton__join > i::before { content: ""; inset: 0; background: currentColor; transform-origin: 0 0; transition: transform 700ms var(--ease), background-color 320ms; }
.ami-baton__join[data-state="wait"] > i::before { transform: var(--from); transition: none; }
.ami-baton__join[data-state="live"] { color: var(--accent); }
.ami-baton__join > u { position: absolute; right: -3px; top: 66px; width: 5px; height: 5px; border-radius: 50%; background: currentColor; animation: ami-baton-dot 260ms var(--ease) 520ms backwards; }
.ami-baton__join[data-state="live"]::after { content: ""; position: absolute; left: -4px; top: 66px; width: 9px; height: 5px; border-radius: 3px; background: var(--accent); animation: ami-baton-run 1.3s ease-in-out 700ms infinite backwards; }
.ami-baton__join > span { position: absolute; top: 59px; left: 50%; margin-left: -20px; width: 40px; background: var(--bg); font-size: 12px; line-height: 19px; text-align: center; animation-delay: 300ms; }
.ami-baton:not([data-wide]) .ami-baton__join { --dir: 180deg; --from: scaleY(0); --run: 0 28px; top: 138px; left: 0; right: 0; width: auto; height: 28px; }
.ami-baton:not([data-wide]) > ol > li { display: flex; flex-direction: column; }
.ami-baton:not([data-wide]) .ami-baton__join { position: relative; order: 2; top: 0; margin-bottom: -28px; }
.ami-baton:not([data-wide]) .ami-baton__join > i { top: 0; bottom: 0; left: 21px; right: auto; width: 1px; height: auto; }
.ami-baton:not([data-wide]) .ami-baton__join > i::before { height: auto; }
.ami-baton:not([data-wide]) .ami-baton__join > u { top: auto; right: auto; bottom: -3px; left: 19px; }
.ami-baton:not([data-wide]) .ami-baton__join::after { top: -2px !important; left: 17px !important; }
.ami-baton:not([data-wide]) .ami-baton__join > span { top: 4px; left: 32px; margin: 0; width: auto; }
.ami-baton > ol > li > ul { margin-top: 6px; }
.ami-baton > ol > li > ul > li { display: flex; flex-wrap: wrap; align-items: center; gap: 0 9px; padding: 9px 14px; border-bottom: 1px solid var(--line); background: var(--bg); }
.ami-baton li > b { flex: 1; min-width: 0; overflow: hidden; font-weight: 400; text-overflow: ellipsis; white-space: nowrap; transition: color 320ms; }
.ami-baton li > b + span { flex: none; color: var(--muted); font-size: 12px; }
.ami-baton li[data-task="done"] > b { color: var(--muted); }
.ami-baton small { flex-basis: 100%; display: flex; align-items: center; gap: 8px; min-width: 0; padding-left: 23px; color: var(--muted); font-size: 12px; }
.ami-baton small > span:not(.ami-chip) { display: flex; align-items: center; gap: 5px; min-width: 0; }
.ami-baton small > span > span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ami-baton small .ami-chip { flex: none; color: var(--ink); }
.ami-baton .ami-chip i { width: 7px; height: 7px; border-radius: 50%; }
.ami-baton > ol > li > ul > .ami-baton__note { margin: 6px 0 2px; padding: 9px 13px; border: 1px solid var(--ink); border-radius: 8px; background: var(--surface); animation: ami-baton-drop 460ms var(--ease) backwards; }
.ami-baton .ami-baton__note b { font-weight: 500; }
.ami-baton__note p { flex-basis: 100%; margin-top: 2px; color: var(--body); font-size: 13px; overflow-wrap: anywhere; }
.ami-baton > ol > li > ul > .ami-baton__idle { border: 0; color: var(--muted); }
.ami-baton__slot > div { display: grid; place-items: center; height: 138px; border: 1px dashed var(--strong); border-radius: 8px; color: var(--muted); font-size: 12px; }
.ami-baton__slot span { padding: 2px 8px; background: var(--bg); }
.ami-baton:not([data-wide]) .ami-baton__slot > div { height: 64px; }
.ami-baton__none { color: var(--muted); }
@keyframes ami-baton-drop { from { opacity: 0; transform: translateY(-22px); } }
@keyframes ami-baton-dot { from { transform: scale(0); } }
@keyframes ami-baton-run { 0% { opacity: 0; translate: 0 0; } 20%, 75% { opacity: 1; } 100% { opacity: 0; translate: var(--run); } }
`;
