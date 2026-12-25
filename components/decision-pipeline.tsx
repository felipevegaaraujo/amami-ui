"use client";

import * as React from "react";

/*
 * Decision Pipeline: one request through a chain of small, typed model calls. Each row asks one
 * question; the value it hands on sits on the line to the next. Self-contained; MIT, amami-ui.
 */

export type PipeStep = {
  id: string;
  label: string;
  /** extract, check, infer, route or your own; picks the icon */
  kind: string;
  /** The one question this step answers */
  ask?: string;
};

export type PipeResult = {
  value: string;
  /** How sure the model is, 0 to 1 */
  score?: number;
  /** What travels on the line to the next step; the value when left out */
  wire?: string;
  /** The model looked and found nothing */
  missing?: boolean;
  /** Replaces the step's question for this run */
  ask?: string;
  ms: number;
  /** In dollars */
  cost: number;
};

export type PipeAction = {
  label: string;
  /** How it ended, as "Refunded" */
  status: string;
  via?: string;
  logo?: React.ReactNode;
  /** Set when the run ends with a person instead of an action */
  person?: string;
};

export type PipeRun = {
  id: string;
  title: string;
  text?: string;
  source?: { name: string; logo?: React.ReactNode };
  /** By step id; a step without a result was skipped */
  results: Record<string, PipeResult>;
  action: PipeAction;
};

export type DecisionPipelineProps = {
  steps: PipeStep[];
  runs: PipeRun[];
  /** Plays the runs one after another, once */
  autoPlay?: boolean;
  title?: string;
  className?: string;
};

/* amami:shared core mark duration panel icon face motion seen roll */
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
/* amami:end */

const KINDS: Record<string, keyof typeof ICONS> = { extract: "file", check: "check", infer: "search", route: "branch" };
const time = (ms: number) => (!Number.isFinite(ms) || ms < 0 ? "0 ms" : ms < 10 ? `${ms.toFixed(2)} ms` : ms < 1000 ? `${Math.round(ms)} ms` : formatDuration(ms));
const money = (n: number) => {
  if (!Number.isFinite(n) || n <= 0) return "$0";
  if (n >= 0.01) return `$${n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  return `$${n.toFixed(7).replace(/0+$/, "").replace(/\.$/, "")}`;
};
const percent = (n: number) => `${Math.round(Math.min(1, Math.max(0, n)) * 100)}%`;
const calls = (n: number) => `${n} ${n === 1 ? "call" : "calls"}`;

/** Waits, and keeps waiting while the component has not been scrolled to yet. */
function later(root: React.RefObject<HTMLElement | null>, work: () => void, ms: number) {
  let timer = setTimeout(function check() {
    if (root.current?.hasAttribute("data-unseen")) timer = setTimeout(check, 200);
    else work();
  }, ms);
  return () => clearTimeout(timer);
}

export function DecisionPipeline({ steps, runs, autoPlay = true, title = "Decision pipeline", className }: DecisionPipelineProps) {
  const id = React.useId();
  const root = React.useRef<HTMLElement>(null);
  useSeen(root);
  // `at` is the step at work; past the last step the run is finished
  const [play, setPlay] = React.useState({ run: 0, at: 0, on: autoPlay });
  const [open, setOpen] = React.useState<string | null>(null);
  const index = Math.min(play.run, Math.max(0, runs.length - 1));
  const run = runs[index];
  const at = play.at;
  const finished = at >= steps.length;
  const last = index >= runs.length - 1;

  React.useEffect(() => {
    if (!autoPlay || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) setPlay((p) => ({ ...p, at: Infinity, on: false }));
  }, [autoPlay]);
  React.useEffect(() => {
    if (!play.on || open !== null || !run) return;
    if (finished && last) return setPlay((p) => ({ ...p, on: false }));
    const wait = finished ? 3200 : run.results[steps[at].id] ? 950 : 250;
    return later(root, () => setPlay((p) => (finished ? { ...p, run: index + 1, at: 0 } : { ...p, at: at + 1 })), wait);
  }, [play.on, open, run, finished, last, at, index, steps]);

  const go = (to: number) => { setOpen(null); setPlay({ run: to, at: Infinity, on: false }); };
  const results = run ? steps.map((s) => run.results[s.id]) : [];
  const used = results.slice(0, at).filter((r): r is PipeResult => !!r);
  const sum = (key: "ms" | "cost") => used.reduce((total, r) => total + (Number.isFinite(r[key]) ? r[key] : 0), 0);
  const totals = `${calls(used.length)} in ${time(sum("ms"))} for ${money(sum("cost"))}`;
  const wireOf = (r: PipeResult) => (r.missing ? "nothing" : r.wire ?? r.value);
  const row = (key: string) => ({
    "aria-expanded": open === key, "aria-controls": `${id}-${key}`, onClick: () => setOpen(open === key ? null : key),
  });

  if (!run || !steps.length) {
    return (
      <section ref={root} className={cx("ami ami-panel ami-pipe", className)} aria-label={title}>
        <Base /><PanelStyle /><style href="ami-pipe-1" precedence="ami">{css}</style>
        <header className="ami-head"><h3>{title}</h3></header>
        <p className="ami-pipe__empty">A request and the calls it goes through show up here.</p>
      </section>
    );
  }

  return (
    <section
      ref={root} className={cx("ami ami-panel ami-pipe", className)} aria-label={title}
      onKeyDown={(e) => {
        if (e.key !== "Escape" || open === null) return;
        e.preventDefault();
        e.currentTarget.querySelector<HTMLElement>('[aria-expanded="true"]')?.focus();
        setOpen(null);
      }}
    >
      <Base />
      <PanelStyle />
      <MotionStyle />
      <style href="ami-pipe-1" precedence="ami">{css}</style>
      <header className="ami-head">
        <h3>{title}</h3>
        {runs.length > 1 && <span>Request {index + 1} of {runs.length}</span>}
        <div className="ami-head__end">
          <button type="button" className="ami-btn" onClick={() => (play.on ? setPlay({ ...play, on: false }) : setPlay({ run: finished && last ? 0 : finished ? index + 1 : index, at: finished ? 0 : at, on: true }))}>
            <Icon name={play.on ? "pause" : finished && last ? "retry" : "play"} size={14} />{play.on ? "Pause" : finished && last ? "Replay" : "Play"}
          </button>
          {runs.length > 1 && !play.on && (
            <>
              <button type="button" className="ami-btn ami-pipe__nav ami-pop-in" aria-label="Previous request" disabled={index === 0} onClick={() => go(index - 1)}><Icon name="left" /></button>
              <button type="button" className="ami-btn ami-pipe__nav ami-pop-in" aria-label="Next request" disabled={last} onClick={() => go(index + 1)}><Icon name="right" /></button>
            </>
          )}
        </div>
      </header>
      <p className="ami-sr" role="status">{finished ? `${run.title}: ${run.action.label}, ${run.action.status}, ${totals}` : ""}</p>
      <div className="ami-pipe__in ami-swap" key={run.id}>
        <Face name={run.source?.name ?? run.title} logo={run.source?.logo} />
        <div>
          <h4>{run.title}</h4>
          {run.text && <p>{run.text}</p>}
        </div>
      </div>
      <ol>
        {steps.map((step, i) => {
          const r = results[i];
          const state = i > at ? "waiting" : i === at ? "working" : r ? "done" : "skipped";
          const before = results.slice(0, i).reverse().find(Boolean);
          const isOpen = open === step.id;
          return (
            <li key={step.id} className="ami-in" style={{ "--i": i } as React.CSSProperties} data-state={state} data-skip={!r || undefined}>
              <button type="button" className="ami-pipe__row" {...row(step.id)}>
                <span className="ami-pipe__node" aria-hidden="true">{state === "working" ? <Mark state="running" /> : <Icon name={KINDS[step.kind] ?? "tool"} size={14} />}</span>
                <span className="ami-pipe__step"><b>{step.label}</b>{(r?.ask ?? step.ask) && <span>{r?.ask ?? step.ask}</span>}</span>
                <span className="ami-pipe__value">
                  {state === "done" ? <span className={cx("ami-swap", !r.missing && "ami-mono")}>{r.missing ? "Nothing found" : r.value}</span>
                    : <span data-quiet="">{state === "skipped" ? "Skipped" : state === "working" ? "Working" : "Waiting"}</span>}
                </span>
                <span className="ami-pipe__sure">{state === "done" && r.score !== undefined && <span className="ami-swap">{percent(r.score)} sure</span>}</span>
                <span className="ami-pipe__time">{state === "done" && <span className="ami-swap">{time(r.ms)}</span>}</span>
                <span className="ami-pipe__cost">{state === "done" && <span className="ami-swap">{money(r.cost)}</span>}</span>
              </button>
              <div id={`${id}-${step.id}`} className="ami-fold" data-open={isOpen || undefined} inert={!isOpen}>
                <div>
                  <dl>
                    <div><dt>Came in</dt><dd className="ami-mono">{before ? wireOf(before) : run.text ?? run.title}</dd></div>
                    <div><dt>Went on</dt><dd className="ami-mono">{state === "done" ? wireOf(r) : state === "skipped" ? "This run didn’t need the step" : "Not there yet"}</dd></div>
                  </dl>
                </div>
              </div>
              <span className="ami-pipe__wire" data-live={(state === "done" && i + 1 === at && !finished) || undefined}>
                {state === "done" && <><span className="ami-sr">Hands on </span><code>{wireOf(r)}</code><i aria-hidden="true" /></>}
              </span>
            </li>
          );
        })}
        <li data-end="" className="ami-in" style={{ "--i": steps.length } as React.CSSProperties} data-state={finished ? "done" : "waiting"}>
          <div className="ami-pipe__row">
            <span className="ami-pipe__node" aria-hidden="true">{finished ? <Mark state={run.action.person ? "waiting" : "done"} /> : null}</span>
            {finished ? (
              <>
                <span className="ami-pipe__step"><b>{run.action.label}</b><span>{run.action.person ? `Goes to ${run.action.person}` : run.action.via && `Via ${run.action.via}`}</span></span>
                <span className="ami-pipe__value"><span>{run.action.logo && <span className="ami-pipe__logo" aria-hidden="true">{run.action.logo}</span>}{run.action.status}</span></span>
              </>
            ) : <span className="ami-pipe__step"><span>The result lands here</span></span>}
          </div>
        </li>
      </ol>
      <footer><span>{calls(used.length)}</span><span className="ami-pipe__time"><Roll text={time(sum("ms"))} /></span><span className="ami-pipe__cost"><Roll text={money(sum("cost"))} /></span></footer>
    </section>
  );
}

const css = `
.ami-pipe { container-type: inline-size; }
.ami-pipe__empty { padding: 20px 16px; color: var(--muted); }
.ami-pipe__nav { width: 32px; padding: 0; }
.ami-pipe__in { display: flex; gap: 12px; padding: 14px 16px 16px; }
.ami-pipe__in > div { min-width: 0; padding-top: 2px; }
.ami-pipe__in h4 { font-size: 14px; font-weight: 600; letter-spacing: -0.01em; overflow-wrap: anywhere; }
.ami-pipe__in p { color: var(--body); text-wrap: pretty; }
.ami-pipe ol { padding: 0 6px; }
.ami-pipe li { position: relative; }
.ami-pipe li::before { content: ""; position: absolute; top: 0; bottom: 0; left: 22.5px; border-left: 1px solid var(--ink); }
.ami-pipe li:first-child::before { top: -16px; }
.ami-pipe li:is([data-state="waiting"], [data-skip])::before { border-left: 1px dashed var(--strong); }
.ami-pipe li[data-end]::before { bottom: auto; height: 11px; }
.ami-pipe__row { position: relative; display: grid; grid-template-columns: 26px minmax(110px, 1.1fr) minmax(0, 1.2fr) 74px 68px 76px; gap: 0 12px; align-items: center; width: 100%; min-height: 48px; padding: 6px 10px; border: 0; border-radius: 8px; background: none; text-align: left; }
button.ami-pipe__row { cursor: pointer; }
button.ami-pipe__row:hover { background: var(--fill); }
.ami-pipe__node { position: relative; display: grid; place-items: center; width: 26px; height: 26px; border: 1px solid var(--strong); border-radius: 50%; background: var(--surface); color: var(--ink); }
.ami-pipe li[data-state="done"] .ami-pipe__node { border-color: var(--ink); }
.ami-pipe li[data-state="working"] .ami-pipe__node { border-color: var(--accent); }
.ami-pipe li[data-end] .ami-pipe__node { border-color: transparent; }
.ami-pipe li:is([data-state="waiting"], [data-state="skipped"]) .ami-pipe__node { border-color: var(--line); color: var(--muted); }
.ami-pipe__step { display: grid; min-width: 0; }
.ami-pipe__step b { font-weight: 500; overflow-wrap: anywhere; }
.ami-pipe__step > span { color: var(--muted); font-size: 12px; overflow-wrap: anywhere; }
.ami-pipe li[data-state="skipped"] .ami-pipe__step b { color: var(--muted); }
.ami-pipe__value { min-width: 0; overflow-wrap: anywhere; font-weight: 500; }
.ami-pipe__value [data-quiet] { color: var(--muted); font-weight: 400; }
.ami-pipe__logo { display: inline-grid; width: 14px; height: 14px; margin-right: 6px; vertical-align: -2px; }
.ami-pipe__logo > * { width: 100%; height: 100%; }
.ami-pipe__sure, .ami-pipe__time, .ami-pipe__cost { color: var(--muted); font-size: 12px; text-align: right; white-space: nowrap; }
.ami-pipe__wire { position: relative; display: flex; align-items: center; min-height: 26px; padding: 2px 12px 2px 48px; }
.ami-pipe__wire code { max-width: 100%; padding: 1px 7px; border: 1px solid var(--line); border-radius: 4px; background: var(--bg); font-size: 12px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ami-pipe__wire:has(code)::before { content: ""; position: absolute; left: 22.5px; width: 26px; border-top: 1px solid var(--ink); }
.ami-pipe__wire code { transform-origin: left; animation: ami-pipe-pop 360ms var(--ease) 120ms backwards; }
.ami-pipe__wire i { position: absolute; z-index: 1; left: 20px; top: -8px; width: 6px; height: 14px; border-radius: 3px; background: var(--accent); opacity: 0; animation: ami-pipe-light 520ms ease-in; }
.ami-pipe__node::before { content: ""; position: absolute; left: calc(50% - 3px); bottom: 100%; border: 3px solid transparent; border-top: 5px solid var(--ink); border-bottom: 0; }
.ami-pipe li[data-end] .ami-pipe__node::before { bottom: auto; top: -1px; }
.ami-pipe li[data-state="waiting"] .ami-pipe__node::before { border-top-color: var(--strong); }
.ami-pipe li[data-state="done"] .ami-pipe__node > * { animation: ami-pipe-pop 360ms var(--ease) backwards; }
.ami-pipe li[data-state="working"] > .ami-pipe__row::after { content: ""; position: absolute; inset: 0; border-radius: 8px; background: color-mix(in srgb, var(--accent) 12%, transparent); clip-path: inset(100% 0 0); animation: ami-pipe-fill 950ms ease-in-out; pointer-events: none; }
@keyframes ami-pipe-pop { from { opacity: 0; scale: 0.6; } 70% { scale: 1.06; } }
@keyframes ami-pipe-light { from { opacity: 1; transform: none; } 80% { opacity: 1; } to { opacity: 0; transform: translateY(26px); } }
@keyframes ami-pipe-fill { from { clip-path: inset(0 0 100%); } 55% { clip-path: inset(0); } to { clip-path: inset(100% 0 0); } }
[data-unseen] .ami-pipe__row::after { animation-play-state: paused; }
.ami-pipe__wire[data-live] code { border-color: var(--accent); }
.ami-pipe dl { margin: 0 10px 4px 48px; padding: 8px 12px; border-radius: 8px; background: var(--bg); }
.ami-pipe dl > div { display: grid; grid-template-columns: 70px minmax(0, 1fr); gap: 10px; padding: 2px 0; }
.ami-pipe dt { color: var(--muted); font-size: 12px; line-height: 20px; }
.ami-pipe dd { overflow-wrap: anywhere; }
.ami-pipe li[data-end] { padding-bottom: 6px; }
.ami-pipe footer { display: grid; grid-template-columns: 1fr 68px 76px; gap: 12px; padding: 10px 16px; border-top: 1px solid var(--line); }
.ami-pipe footer > span { color: var(--ink); font-size: 14px; font-weight: 500; }
@container (max-width: 620px) {
  .ami-pipe__row { grid-template-columns: 26px minmax(0, 1fr) auto; gap: 0 10px; }
  .ami-pipe__value { grid-column: 2 / -1; grid-row: 2; }
  .ami-pipe__row > .ami-pipe__time { grid-column: 3; grid-row: 1; }
  .ami-pipe__sure { grid-column: 3; grid-row: 2; }
  .ami-pipe__value:not(:nth-last-child(1)) { grid-column: 2; }
  .ami-pipe__row > .ami-pipe__cost { display: none; }
  .ami-pipe__node { align-self: start; margin-top: 4px; }
}
`;
