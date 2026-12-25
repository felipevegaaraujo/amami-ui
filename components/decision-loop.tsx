"use client";

import * as React from "react";

/*
 * Decision Loop: how a model's choice becomes an action. The event, the choice and its score,
 * the rules in plain code, then the action or a person, and what came of it. Self-contained; MIT, amami-ui.
 */

export type LoopEvent = {
  id: string;
  title: string;
  text?: string;
  source?: { name: string; logo?: React.ReactNode };
  fields?: { label: string; value: string }[];
  /** The action the model chose, and a score for every option it weighed, 0 to 1 */
  decision: { choice: string; scores: Record<string, number> };
  /** Set it once it's known whether the model was right */
  outcome?: "right" | "wrong";
};

export type LoopAction = { id: string; label: string; via?: string; logo?: React.ReactNode; count?: number };

export type LoopRule = {
  id: string;
  /** The rule as it reads in code */
  code: string;
  /** Why it exists; shown when it fails */
  why?: string;
  test: (event: LoopEvent) => boolean;
};

export type DecisionLoopProps = {
  events: LoopEvent[];
  actions: LoopAction[];
  /** Checked in order after the threshold; the first that fails sends the event to a person */
  rules?: LoopRule[];
  model: { id: string; name: string; subtitle?: string; details?: { label: string; value: string; icon?: React.ReactNode }[] };
  review?: { label: string; via?: string; count?: number };
  /** How sure the model must be to act alone, 0.5 to 0.95 */
  threshold?: number;
  defaultThreshold?: number;
  onThresholdChange?: (threshold: number) => void;
  /** Takes the events one after another, once */
  autoPlay?: boolean;
  /** An event got to an action, by id, or to "review" */
  onRoute?: (event: LoopEvent, to: string) => void;
  title?: string;
  className?: string;
};

/* amami:shared core mark controlled count panel icon face motion seen roll */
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

function useControlled<T>(value: T | undefined, initial: T, onChange?: (next: T) => void) {
  const [inner, setInner] = React.useState(initial);
  const set = (next: T) => {
    if (value === undefined) setInner(next);
    onChange?.(next);
  };
  return [value === undefined ? inner : value, set] as const;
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

const ROW = 54;
const REVIEW: NonNullable<DecisionLoopProps["review"]> = { label: "Human review" };
const clamp = (n: number) => Math.min(0.95, Math.max(0.5, Number.isFinite(n) ? n : 0.85));
const score = (n: number) => (Number.isFinite(n) ? n : 0).toFixed(2);

/** Waits, and keeps waiting while the component has not been scrolled to yet. */
function later(root: React.RefObject<HTMLElement | null>, work: () => void, ms: number) {
  let timer = setTimeout(function check() {
    if (root.current?.hasAttribute("data-unseen")) timer = setTimeout(check, 200);
    else work();
  }, ms);
  return () => clearTimeout(timer);
}

export function DecisionLoop({
  events, actions, rules = [], model, review = REVIEW, threshold, defaultThreshold = 0.85, onThresholdChange, autoPlay = true, onRoute, title = "Decision loop", className,
}: DecisionLoopProps) {
  const root = React.useRef<HTMLElement>(null);
  const [limit, setLimit] = useControlled(threshold, defaultThreshold, onThresholdChange);
  const min = clamp(limit);
  // Steps of one event: 0 it comes in, 1 the model chooses, then one per rule, then it lands
  const [play, setPlay] = React.useState({ event: 0, step: 0, on: autoPlay });
  useSeen(root);
  const index = Math.min(play.event, Math.max(0, events.length - 1));
  const event = events[index] as LoopEvent | undefined;

  const judge = (e: LoopEvent) => {
    const known = actions.some((a) => a.id === e.decision.choice);
    const checks: boolean[] = [(e.decision.scores[e.decision.choice] ?? 0) >= min];
    for (const rule of rules) {
      if (!checks[checks.length - 1]) break;
      let ok = false;
      try { ok = !!rule.test(e); } catch { /* A rule that breaks doesn't hold */ }
      checks.push(ok);
    }
    return { checks, to: known && checks.every(Boolean) ? e.decision.choice : "review" };
  };
  const verdict = event ? judge(event) : { checks: [], to: "review" };
  const end = 2 + verdict.checks.length;
  const step = Math.min(play.step, end);
  const landed = !!event && step >= end;
  const last = index >= events.length - 1;
  const route = React.useRef(onRoute);
  React.useEffect(() => { route.current = onRoute; });

  React.useEffect(() => {
    if (!autoPlay || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) setPlay((p) => ({ ...p, step: Infinity, on: false }));
  }, [autoPlay]);
  React.useEffect(() => {
    if (!play.on || !event) return;
    if (landed && last) return setPlay((p) => ({ ...p, on: false }));
    return later(root, () => {
      if (step + 1 === end) route.current?.(event, verdict.to);
      setPlay((p) => (landed ? { ...p, event: index + 1, step: 0 } : { ...p, step: step + 1 }));
    }, landed ? 2600 : step === 0 ? 900 : step === 1 ? 1100 : 480);
    // The verdict follows from the event and the threshold
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [play.on, event, landed, last, step, end, index, verdict.to]);

  const past = events.slice(0, landed ? index + 1 : index);
  const went = past.map((e) => judge(e).to);
  const known = past.filter((e) => e.outcome);
  const right = known.filter((e) => e.outcome === "right").length;
  const ends: LoopAction[] = [...actions, { id: "review", ...review }];
  const target = Math.max(0, ends.findIndex((a) => a.id === verdict.to));
  const labelOf = (id: string) => actions.find((a) => a.id === id)?.label ?? id;
  const scores = event ? Object.entries(event.decision.scores).sort((a, b) => b[1] - a[1]) : [];
  const chose = step >= 2;
  const change = (by: number) => { const next = clamp(Math.round((min + by) * 100) / 100); if (next !== min) setLimit(next); };
  const go = (to: number) => setPlay({ event: to, step: Infinity, on: false });
  const wire = (y: number) => (y === 24 ? "M0 24H44" : `M0 24H16Q22 24 22 30V${y - 6}Q22 ${y} 28 ${y}H44`);
  const checks = [{ id: "\u0000limit", code: `score >= ${score(min)}`, why: "Not sure enough to act alone" }, ...rules];
  const light = play.on && <i key={index} />;

  return (
    <section ref={root} className={cx("ami ami-panel ami-loop", className)} aria-label={title}>
      <Base />
      <PanelStyle />
      <MotionStyle />
      <style href="ami-loop-1" precedence="ami">{css}</style>
      <header className="ami-head">
        <h3>{title}</h3>
        {events.length > 0 && <span>Event {index + 1} of {events.length}</span>}
        {event && (
          <div className="ami-head__end">
            <button type="button" className="ami-btn" onClick={() => setPlay(play.on ? { ...play, on: false } : landed ? { event: last ? 0 : index + 1, step: 0, on: true } : { event: index, step, on: true })}>
              <Icon name={play.on ? "pause" : landed && last ? "retry" : "play"} size={14} />{play.on ? "Pause" : landed && last ? "Replay" : "Play"}
            </button>
            {!play.on && events.length > 1 && (
              <>
                <button type="button" className="ami-btn ami-loop__nav ami-pop-in" aria-label="Previous event" disabled={index === 0} onClick={() => go(index - 1)}><Icon name="left" /></button>
                <button type="button" className="ami-btn ami-loop__nav ami-pop-in" aria-label="Next event" disabled={last} onClick={() => go(index + 1)}><Icon name="right" /></button>
              </>
            )}
          </div>
        )}
      </header>
      <p className="ami-sr" role="status">{landed ? `${event.title}: ${labelOf(event.decision.choice)} at ${score(event.decision.scores[event.decision.choice])}, goes to ${ends[target].label}` : ""}</p>
      {!event ? <p className="ami-loop__empty">Events and where they go show up here.</p> : (
        <div className="ami-loop__flow">
          <article className="ami-card" data-on={(play.on && step === 0) || undefined}>
            <div className="ami-loop__event" key={event.id}>
              <p className="ami-loop__kind">{event.source ? <>{event.source.logo && <span aria-hidden="true">{event.source.logo}</span>}{event.source.name}</> : "Event"}</p>
              <h4>{event.title}</h4>
              {event.text && <p className="ami-loop__text">{event.text}</p>}
              {!!event.fields?.length && <dl>{event.fields.map((f) => <div key={f.label}><dt>{f.label}</dt><dd>{f.value}</dd></div>)}</dl>}
            </div>
          </article>
          <span className="ami-loop__wire" data-on={step >= 1 || undefined} aria-hidden="true">{step >= 1 && light}</span>
          <article className="ami-card" data-on={(play.on && step === 1) || undefined}>
            <p className="ami-loop__kind">{model.subtitle ?? "Model"}{step === 1 && <Mark state="running" />}</p>
            <h4>{model.name}</h4>
            <ul aria-label="Scores">
              {scores.map(([choice, value]) => (
                <li key={choice} data-pick={(chose && choice === event.decision.choice) || undefined}>
                  <span>{labelOf(choice)}</span>{chose && <span className="ami-swap">{score(value)}</span>}
                  <span className="ami-loop__bar" aria-hidden="true"><i style={{ transform: `scaleX(${chose ? Math.min(1, Math.max(0, value || 0)) : 0})` }} /><b style={{ left: `${min * 100}%` }} /></span>
                </li>
              ))}
            </ul>
            {!!model.details?.length && <details><summary>About the model</summary><dl>{model.details.map((d) => <div key={d.label}><dt>{d.label}</dt><dd>{d.value}</dd></div>)}</dl></details>}
          </article>
          <span className="ami-loop__wire" data-on={step >= 2 || undefined} aria-hidden="true">{step >= 2 && light}</span>
          <article className="ami-card" data-on={(play.on && step >= 2 && !landed) || undefined}>
            <p className="ami-loop__kind">Plain code</p>
            <h4>Rules</h4>
            <ol>
              {checks.map((c, i) => {
                const state = step - 2 > i && verdict.checks[i] !== undefined ? (verdict.checks[i] ? "done" : "failed") : step - 2 === i && step < end ? "running" : "queued";
                return (
                  <li key={c.id}>
                    <span key={state} className="ami-loop__tick" data-state={state}><Mark state={state} /></span>
                    <code>{c.code}</code>
                    <span className="ami-sr">{{ done: "holds", failed: "fails", running: "being checked", queued: "not checked" }[state]}</span>
                    {i === 0 && (
                      <span className="ami-loop__limit">
                        <button type="button" aria-label="Lower" title="Lower the threshold" aria-disabled={min <= 0.5} onClick={() => change(-0.05)}><Icon name="minus" size={14} /></button>
                        <button type="button" aria-label="Raise" title="Raise the threshold" aria-disabled={min >= 0.95} onClick={() => change(0.05)}><Icon name="plus" size={14} /></button>
                      </span>
                    )}
                    {state === "failed" && c.why && <p className="ami-swap">{c.why}</p>}
                  </li>
                );
              })}
            </ol>
          </article>
          <svg className="ami-loop__fan" width="44" height={ends.length * ROW} aria-hidden="true">
            {ends.map((a, i) => <path key={a.id} d={wire(i * ROW + 24)} />)}
            {landed && <path key={`${index}${target}`} data-on="" className="ami-draw" pathLength={1} d={wire(target * ROW + 24)} />}
          </svg>
          <span className="ami-loop__wire" data-last="" data-on={landed || undefined} aria-hidden="true">{landed && light}</span>
          <ul className="ami-loop__ends" aria-label="Where it goes">
            {ends.map((a, i) => (
              <li key={a.id} data-on={(landed && target === i) || undefined} data-person={i === ends.length - 1 || undefined}>
                {i === ends.length - 1 ? <Icon name="user" /> : <Face name={a.label} logo={a.logo} />}
                <span className="ami-loop__name"><b title={a.label}>{a.label}</b>{a.via && <span title={a.via}>{a.via}</span>}</span>
                <span className="ami-loop__count"><Roll text={formatCount((a.count ?? 0) + went.filter((w) => w === a.id).length)} /><span className="ami-sr"> so far{landed && target === i ? ", this one went here" : ""}</span></span>
              </li>
            ))}
          </ul>
          <p className="ami-loop__back"><span>{known.length ? `Results go back to the model: right ${right} of ${known.length} times` : "Results go back to the model"}</span></p>
        </div>
      )}
    </section>
  );
}

const css = `
.ami-loop { container-type: inline-size; }
.ami-loop__empty { padding: 20px 16px; color: var(--muted); }
.ami-loop__nav { width: 32px; padding: 0; }
.ami-loop__flow { display: grid; grid-template-columns: minmax(0, 1.05fr) 32px minmax(0, 1fr) 32px minmax(0, 1.05fr) 44px minmax(0, 1.15fr); padding: 20px 16px 16px; }
.ami-loop article { position: relative; padding: 12px 14px 14px; overflow: hidden; }
.ami-loop article[data-on]::after, .ami-loop__ends > li[data-on]::after { content: ""; position: absolute; inset: 0; background: color-mix(in srgb, var(--accent) 12%, transparent); clip-path: inset(0 0 0 100%); animation: ami-loop-fill 1000ms ease-in-out; pointer-events: none; }
.ami-loop__event { animation: ami-loop-in 420ms var(--ease) 160ms backwards; }
.ami-loop__kind { display: flex; align-items: center; gap: 6px; min-height: 18px; margin-bottom: 3px; color: var(--muted); font-size: 12px; }
.ami-loop__kind > span[aria-hidden]:not(.ami-mark) { display: inline-grid; width: 14px; height: 14px; }
.ami-loop__kind > .ami-mark { margin-left: auto; }
.ami-loop h4 { font-size: 14px; font-weight: 600; letter-spacing: -0.01em; line-height: 1.35; overflow-wrap: anywhere; }
.ami-loop__text { margin-top: 4px; color: var(--body); }
.ami-loop dl { display: flex; flex-wrap: wrap; gap: 4px 18px; margin-top: 10px; }
.ami-loop dt { color: var(--muted); font-size: 12px; }
.ami-loop dd { font-weight: 500; }
.ami-loop__wire { position: relative; height: 24px; border-bottom: 1px solid var(--strong); transition: border-color 300ms; }
.ami-loop__wire::after { content: ""; position: absolute; right: 0; bottom: -3.5px; border: 3px solid transparent; border-left: 5px solid var(--strong); border-right: 0; }
.ami-loop__wire[data-on] { border-color: var(--ink); }
.ami-loop__wire[data-on]::after { border-left-color: var(--ink); }
.ami-loop__wire > i { position: absolute; left: 0; bottom: -3px; width: 16px; height: 5px; border-radius: 3px; background: linear-gradient(90deg, transparent, var(--accent)); opacity: 0; animation: ami-loop-light 460ms ease-in-out; }
.ami-loop__wire[data-last] { display: none; }
.ami-loop__fan { display: block; }
.ami-loop__fan path { fill: none; stroke: var(--line); }
.ami-loop__fan path[data-on] { stroke: var(--ink); stroke-width: 1.5; animation-duration: 520ms; }
.ami-loop__tick { display: inline-flex; }
.ami-loop__tick:is([data-state="done"], [data-state="failed"]) { animation: ami-loop-pop 320ms var(--ease) backwards; }
@keyframes ami-loop-fill { from { clip-path: inset(0 100% 0 0); } 55% { clip-path: inset(0); } to { clip-path: inset(0 0 0 100%); } }
@keyframes ami-loop-in { from { opacity: 0; filter: blur(6px); } }
@keyframes ami-loop-light { from { opacity: 1; transform: none; } to { opacity: 1; transform: translateX(16px); } }
@keyframes ami-loop-drop { from { opacity: 1; transform: rotate(90deg); } to { opacity: 1; transform: translateY(8px) rotate(90deg); } }
@keyframes ami-loop-pop { from { opacity: 0; transform: scale(0.4); } 70% { transform: scale(1.2); } }
[data-unseen] :is(.ami-loop article::after, .ami-loop__event) { animation-play-state: paused; }
.ami-loop article > ul { display: grid; gap: 8px; margin-top: 10px; }
.ami-loop article > ul > li { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 3px 8px; min-height: 17px; color: var(--muted); font-size: 12px; line-height: 17px; transition: color 300ms; }
.ami-loop article > ul > li[data-pick] { color: var(--ink); font-weight: 500; }
.ami-loop__bar { position: relative; grid-column: 1 / -1; height: 4px; border-radius: 2px; background: var(--fill); }
.ami-loop__bar i { position: absolute; inset: 0; border-radius: 2px; background: var(--strong); transform-origin: left; transition: transform 600ms var(--ease), background-color 300ms; }
.ami-loop li[data-pick] .ami-loop__bar i { background: var(--ink); }
.ami-loop__bar b { position: absolute; top: -2px; bottom: -2px; border-left: 1px solid var(--muted); transition: left 260ms var(--ease); }
.ami-loop details { margin-top: 12px; color: var(--body); font-size: 12px; }
.ami-loop summary { color: var(--muted); cursor: pointer; }
.ami-loop article ol { display: grid; gap: 6px; margin-top: 10px; }
.ami-loop article ol > li { display: flex; flex-wrap: wrap; align-items: center; gap: 0 8px; min-height: 26px; }
.ami-loop article ol code { flex: 1; min-width: 0; font-size: 12px; overflow-wrap: anywhere; }
.ami-loop article ol p { width: 100%; padding-left: 22px; color: var(--bad); font-size: 12px; }
.ami-loop__limit { display: flex; }
.ami-loop__limit button { display: grid; place-items: center; width: 26px; height: 26px; padding: 0; border: 1px solid var(--line); border-radius: 6px 0 0 6px; background: var(--surface); cursor: pointer; }
.ami-loop__limit button + button { margin-left: -1px; border-radius: 0 6px 6px 0; }
.ami-loop__limit button:hover { background: var(--fill); }
.ami-loop__limit button[aria-disabled="true"] { color: var(--strong); cursor: default; }
.ami-loop__limit button:focus-visible { position: relative; z-index: 1; }
.ami-loop__ends { display: flex; flex-direction: column; }
.ami-loop__ends > li { position: relative; flex: none; display: flex; align-items: center; gap: 9px; height: 48px; margin-bottom: 6px; padding: 0 12px; border: 1px solid var(--line); border-radius: 8px; overflow: hidden; transition: border-color 300ms 260ms; }
.ami-loop__ends > li[data-on] { border-color: var(--ink); }
.ami-loop__ends > li[data-on]::after { animation-delay: 320ms; }
.ami-loop__ends > li[data-person][data-on] { border-color: var(--warn); }
.ami-loop__ends > li > .ami-icon { width: 26px; padding: 0 5px; }
.ami-loop__name { display: grid; flex: 1; min-width: 0; line-height: 17px; }
.ami-loop__name > * { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ami-loop__name b { font-weight: 500; }
.ami-loop__name > span, .ami-loop__count { color: var(--muted); font-size: 12px; }
.ami-loop__ends::after { content: ""; flex: 1; width: 50%; min-height: 0; margin-top: -6px; border-right: 1px dashed var(--strong); }
.ami-loop__back { position: relative; grid-column: 3 / -1; display: flex; justify-content: center; height: 22px; margin-bottom: 10px; color: var(--muted); font-size: 12px; }
.ami-loop__back::before { content: ""; position: absolute; top: 0; bottom: 0; left: 24px; right: calc((100% - 76px) * 0.1797); border: 1px dashed var(--strong); border-top: 0; border-radius: 0 0 8px 8px; }
.ami-loop__back::after { content: ""; position: absolute; top: 0; left: 21px; border: 3.5px solid transparent; border-bottom: 5px solid var(--strong); border-top: 0; }
.ami-loop__back span { position: relative; align-self: flex-end; margin-bottom: -9px; padding: 0 10px; background: var(--surface); line-height: 18px; }
@container (max-width: 760px) {
  .ami-loop__flow { display: block; padding: 14px 12px; }
  .ami-loop__fan { display: none; }
  .ami-loop__wire, .ami-loop__wire[data-last] { display: block; width: 0; height: 18px; margin-left: 24px; border-bottom: 0; border-left: 1px solid var(--strong); }
  .ami-loop__wire::after { right: auto; left: -3.5px; bottom: 0; border: 3px solid transparent; border-top: 5px solid var(--strong); border-bottom: 0; }
  .ami-loop__wire[data-on]::after { border-left-color: transparent; border-top-color: var(--ink); }
  .ami-loop__wire > i { left: -5.5px; bottom: auto; top: 2px; width: 10px; animation-name: ami-loop-drop; }
  .ami-loop__ends::after { display: none; }
  .ami-loop__back { display: block; height: auto; margin: 6px 0 0; }
  .ami-loop__back::before, .ami-loop__back::after { display: none; }
  .ami-loop__back span { padding: 0; }
}
`;
