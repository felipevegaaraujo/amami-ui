"use client";

import * as React from "react";

/*
 * Decision Table: business rules as a DMN table. The request is checked against each rule in
 * turn, and the rule that matches gives the answer. Self-contained; MIT, amami-ui.
 */

export type DecisionValue = string | number | boolean | null | undefined;

export type DecisionInput = {
  id: string;
  label: string;
  type?: "string" | "number" | "boolean" | "date";
  /** Turns the request's value into text */
  format?: (value: any) => string;
  /** The column's weight against the others */
  width?: number;
};

export type DecisionOutput = { id: string; label: string; width?: number };
export type DecisionResult = string | { text: string; tone?: "ok" | "warn" | "bad" | "info"; logo?: React.ReactNode };

export type DecisionRule = {
  id: string;
  /** Conditions by input id, as DMN writes them: "< 50", "[50..500]", '"Gold", "Platinum"', 'not("Basic")'. None or "-" takes anything. */
  when: Record<string, string>;
  /** Results by output id */
  then: Record<string, DecisionResult>;
  note?: string;
};

export type DecisionRequest = {
  id: string;
  name: string;
  photo?: string;
  source?: string;
  detail?: string;
  values: Record<string, DecisionValue>;
};

export type DecisionTableProps = {
  name: string;
  inputs: DecisionInput[];
  outputs: DecisionOutput[];
  rules: DecisionRule[];
  /** Unique, First, Priority, Any or Collect. First stops at the first match, the others check every rule. */
  hitPolicy?: "U" | "F" | "P" | "A" | "C";
  /** A new id starts a new check */
  request?: DecisionRequest;
  agent?: { id: string; name: string };
  version?: string;
  /** Earlier requests; with onPick each one can be checked again */
  history?: DecisionRequest[];
  onPick?: (requestId: string) => void;
  /** Once per check, with the rules that matched */
  onDecide?: (ruleIds: string[]) => void;
  /** ms per rule while checking */
  pace?: number;
  className?: string;
};

/* amami:shared core mark panel icon face motion seen */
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
/* amami:end */

const POLICIES = {
  U: "Unique, only one rule may match", F: "First, the first match decides", P: "Priority, the most important match decides",
  A: "Any, matching rules must agree", C: "Collect, every match counts",
};
const TONES = { ok: "done", warn: "waiting", bad: "failed" } as const;

/** Splits "a", "b, c" at the commas that are not inside quotes or brackets. */
function parts(text: string) {
  const out: string[] = [];
  let depth = 0;
  let quoted = false;
  let from = 0;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (c === '"') quoted = !quoted;
    else if (quoted) continue;
    else if (c === "(") depth++;
    else if (c === ")") depth--;
    else if (c === "," && depth <= 0) { out.push(text.slice(from, i)); from = i + 1; }
  }
  return [...out, text.slice(from)].map((p) => p.trim()).filter(Boolean);
}
function literal(text: string): DecisionValue {
  const t = text.trim();
  const inner = /^(?:date\s*\(\s*)?"([^"]*)"\s*\)?$/.exec(t);
  if (inner) return inner[1];
  if (t === "true" || t === "false") return t === "true";
  if (t === "null") return null;
  return t !== "" && Number.isFinite(Number(t)) ? Number(t) : t;
}
/** Below, equal or above; null when the two can't be compared. */
function compare(a: DecisionValue, b: DecisionValue) {
  if (typeof a !== typeof b || (typeof a !== "number" && typeof a !== "string") || a !== a) return null;
  return a === b ? 0 : a < b! ? -1 : 1;
}
/** True, false, or null when the request doesn't say. */
function holds(condition: string | undefined, value: DecisionValue): boolean | null {
  const c = (condition ?? "").trim();
  if (c === "" || c === "-") return true;
  const not = /^not\s*\(([\s\S]*)\)$/.exec(c);
  if (not) { const inside = holds(not[1], value); return inside === null ? null : !inside; }
  const list = parts(c);
  if (list.length > 1) {
    const each = list.map((p) => holds(p, value));
    return each.includes(true) ? true : each.includes(null) ? null : false;
  }
  if (c === "null") return value === null || value === undefined;
  if (value === null || value === undefined) return null;
  const range = /^([[\](])\s*(.+?)\s*\.\.\s*(.+?)\s*([\])[])$/.exec(c);
  if (range) {
    const low = compare(value, literal(range[2]));
    const high = compare(value, literal(range[3]));
    if (low === null || high === null) return null;
    return (range[1] === "[" ? low >= 0 : low > 0) && (range[4] === "]" ? high <= 0 : high < 0);
  }
  const op = /^(<=|>=|!=|<|>|=)\s*(.+)$/.exec(c);
  const other = literal(op ? op[2] : c);
  if (!op || op[1] === "=" || op[1] === "!=") return (value === other) !== (op?.[1] === "!=");
  const by = compare(value, other);
  if (by === null) return null;
  return op[1] === "<" ? by < 0 : op[1] === "<=" ? by <= 0 : op[1] === ">" ? by > 0 : by >= 0;
}
const textOf = (r: DecisionResult | undefined) => (r === undefined ? "" : typeof r === "string" ? r : r.text);

/** Waits, and keeps waiting while the component has not been scrolled to yet. */
function later(root: React.RefObject<HTMLElement | null>, work: () => void, ms: number) {
  let timer = setTimeout(function check() {
    if (root.current?.hasAttribute("data-unseen")) timer = setTimeout(check, 200);
    else work();
  }, ms);
  return () => clearTimeout(timer);
}

export function DecisionTable({
  name, inputs, outputs, rules, hitPolicy = "F", request, agent, version, history = [], onPick, onDecide, pace = 420, className,
}: DecisionTableProps) {
  const id = React.useId();
  const root = React.useRef<HTMLElement>(null);
  const body = React.useRef<HTMLTableSectionElement>(null);
  const [check, setCheck] = React.useState<{ id?: string; at: number }>({ at: 0 });
  const [open, setOpen] = React.useState<string | null>(null);
  const [focus, setFocus] = React.useState(0);
  const decided = React.useRef<string | null>(null);
  const say = React.useRef(onDecide);
  React.useEffect(() => { say.current = onDecide; });
  useSeen(root);

  const valueOf = (input: DecisionInput): DecisionValue => {
    const v = request && Object.hasOwn(request.values, input.id) ? request.values[input.id] : undefined;
    return input.type === "number" && typeof v === "string" && v.trim() !== "" ? Number(v) : v;
  };
  const show = (input: DecisionInput) => {
    const v = valueOf(input);
    if (v === undefined || v === null || v !== v) return "Not given";
    return input.format ? input.format(v) : v === true ? "Yes" : v === false ? "No" : String(v);
  };
  const results = rules.map((rule) => {
    const cells = inputs.map((i) => holds(rule.when[i.id], valueOf(i)));
    return { cells, match: cells.every((c) => c === true), stop: cells.findIndex((c) => c !== true) };
  });
  const first = results.findIndex((r) => r.match);
  const end = hitPolicy === "F" && first >= 0 ? first + 1 : rules.length;
  const at = request ? (check.id === request.id ? Math.min(check.at, end) : 0) : -1;
  const finished = !!request && at >= end;
  const matches = finished ? rules.filter((_, i) => i < end && results[i].match) : [];
  const requestId = request?.id;

  React.useEffect(() => {
    if (requestId === undefined || at >= end) return;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return setCheck({ id: requestId, at: Infinity });
    return later(root, () => setCheck({ id: requestId, at: at + 1 }), Math.max(0, pace));
  }, [requestId, at, end, pace]);
  React.useEffect(() => {
    if (!finished) { decided.current = null; return; }
    if (decided.current === requestId) return;
    decided.current = requestId!;
    say.current?.(matches.map((r) => r.id));
  });

  const number = (r: DecisionRule) => rules.indexOf(r) + 1;
  const answer = [...new Set(matches.map((r) => outputs.map((o) => textOf(r.then[o.id])).filter(Boolean).join(", ")))].join("; ");
  const status = !request ? `${rules.length} ${rules.length === 1 ? "rule" : "rules"}`
    : !finished ? `Checking rule ${at + 1} of ${rules.length}`
      : !matches.length ? "No rule matched"
        : `${matches.length === 1 ? `Rule ${number(matches[0])} matched` : `Rules ${matches.map(number).join(", ")} matched`}${answer ? `: ${answer}` : ""}`;
  const toggle = (rule: DecisionRule, i: number) => { setFocus(i); setOpen(open === rule.id ? null : rule.id); };
  const move = (e: React.KeyboardEvent) => {
    if (e.key === "Escape" && open !== null) { e.preventDefault(); return setOpen(null); }
    const buttons = [...body.current!.querySelectorAll<HTMLElement>("[data-rule]")];
    const i = buttons.indexOf(document.activeElement as HTMLElement);
    const to = { ArrowDown: i + 1, ArrowUp: i - 1, Home: 0, End: buttons.length - 1 }[e.key];
    if (i < 0 || to === undefined) return;
    e.preventDefault();
    buttons[Math.min(buttons.length - 1, Math.max(0, to))].focus();
  };
  const stop = Math.min(focus, rules.length - 1);
  // The cells of a rule are checked one after another within its turn
  const beat = (cell: number) => ({ "--wait": `${(Math.max(0, pace) * cell) / Math.max(1, inputs.length)}ms` }) as React.CSSProperties;
  const looks = (cell: number) => !finished && !!request && !!results[at] && (results[at].stop < 0 || cell <= results[at].stop) && !["", "-"].includes((rules[at].when[inputs[cell].id] ?? "").trim());

  return (
    <section ref={root} className={cx("ami ami-panel ami-dmn", className)} aria-label={name}>
      <Base />
      <PanelStyle />
      <MotionStyle />
      <style href="ami-dmn-1" precedence="ami">{css}</style>
      <header className="ami-head">
        <h3>{name}</h3>
        {version && <span className="ami-chip">{version}</span>}
        <span role="status" className="ami-dmn__status">{request && <Mark state={finished ? (matches.length ? "done" : "stopped") : "running"} />}{status}</span>
        {agent && <span className="ami-head__end ami-dmn__agent">{agent.name}</span>}
      </header>
      {request && (
        <div className="ami-dmn__request" key={request.id}>
          <Face name={request.name} logo={request.photo ? <img src={request.photo} alt="" /> : undefined} />
          <div className="ami-swap"><b>{request.name}</b><span>{[request.detail, request.source].filter(Boolean).join(", ")}</span></div>
          <dl>{inputs.map((i, c) => <div key={i.id}><dt>{i.label}</dt><dd key={looks(c) ? at : "rest"} data-looks={looks(c) || undefined} style={beat(c)}>{show(i)}</dd></div>)}</dl>
        </div>
      )}
      {!rules.length ? <p className="ami-dmn__empty">Rules show up here, one per row.</p> : (
        <table role="table" aria-label={`${name}, rules`} onKeyDown={move}>
          <colgroup>
            <col style={{ width: 52 }} />
            {inputs.map((i) => <col key={i.id} style={{ width: `${(i.width ?? 1) * 10}%` }} />)}
            {outputs.map((o) => <col key={o.id} style={{ width: `${(o.width ?? 1.2) * 10}%` }} />)}
            <col className="ami-dmn__note" style={{ width: "16%" }} />
          </colgroup>
          <thead role="rowgroup">
            <tr role="row">
              <th role="columnheader" scope="col" title={POLICIES[hitPolicy]}><b aria-hidden="true">{hitPolicy}</b><span className="ami-sr">Rule. {POLICIES[hitPolicy]}</span></th>
              {inputs.map((i) => <th key={i.id} role="columnheader" scope="col">{i.label}</th>)}
              {outputs.map((o, k) => <th key={o.id} role="columnheader" scope="col" data-out={k === 0 ? "first" : ""}>{o.label}</th>)}
              <th role="columnheader" scope="col" className="ami-dmn__note">Note</th>
            </tr>
          </thead>
          <tbody ref={body} role="rowgroup">
            {rules.map((rule, r) => {
              const { cells, match, stop: failed } = results[r];
              const state = !request ? "idle" : r === at && !finished ? "checking" : r < at ? (match ? "match" : "miss") : "idle";
              const any = inputs.every((i) => ["", "-"].includes((rule.when[i.id] ?? "").trim()));
              const isOpen = open === rule.id;
              return (
                <React.Fragment key={rule.id}>
                  <tr role="row" className="ami-in" style={{ "--i": r } as React.CSSProperties} data-state={state} data-past={(finished && state === "idle") || undefined} data-any={any || undefined} onClick={() => toggle(rule, r)}>
                    <td role="cell">
                      <button type="button" data-rule="" aria-label={`Rule ${r + 1}${{ match: ", matched", miss: ", did not match", checking: ", being checked", idle: request && finished ? ", not needed" : "" }[state]}`} tabIndex={r === stop ? 0 : -1} aria-expanded={isOpen} aria-controls={isOpen ? `${id}-${r}` : undefined} onFocus={() => setFocus(r)}>{r + 1}</button>
                    </td>
                    {inputs.map((input, c) => {
                      const text = (rule.when[input.id] ?? "").trim() || "-";
                      const shown = state !== "idle" && text !== "-" && (failed < 0 || c <= failed);
                      return (
                        <td key={input.id} role="cell" data-label={input.label} data-any={text === "-" || undefined}>
                          <span className="ami-dmn__cell">
                            <span className="ami-dmn__when">{text === "-" ? <><span aria-hidden="true">{any && c === 0 ? <><i>-</i><em>Anything else</em></> : "-"}</span><span className="ami-sr">Anything</span></> : text}</span>
                            {shown && <span className="ami-dmn__hit" style={beat(c)} data-hit={cells[c] === true || undefined}>{cells[c] === null ? "?" : <Icon name={cells[c] ? "check" : "x"} size={13} />}<span className="ami-sr">{cells[c] === null ? "unknown" : cells[c] ? "true" : "false"}</span></span>}
                          </span>
                        </td>
                      );
                    })}
                    {outputs.map((o, k) => {
                      const out = rule.then[o.id];
                      const tone = typeof out === "object" ? out.tone : undefined;
                      return (
                        <td key={o.id} role="cell" data-out={k === 0 ? "first" : ""}>
                          {out !== undefined && <span className="ami-dmn__out">{typeof out === "object" && out.logo ? <span className="ami-dmn__logo" aria-hidden="true">{out.logo}</span> : tone && tone !== "info" && <Mark state={TONES[tone]} />}{textOf(out)}</span>}
                        </td>
                      );
                    })}
                    <td role="cell" className="ami-dmn__note">{rule.note}</td>
                  </tr>
                  {isOpen && (
                    <tr role="row" className="ami-dmn__why" id={`${id}-${r}`}>
                      <td role="cell" colSpan={inputs.length + outputs.length + 2}>
                        <div className="ami-pop-in">
                          {rule.note && <p>{rule.note}</p>}
                          {any ? <p>This rule takes every request that gets here.</p> : (
                            <ul>
                              {inputs.map((input, c) => ((rule.when[input.id] ?? "").trim() || "-") !== "-" && (
                                <li key={input.id}><span>{input.label}</span><span className="ami-mono">{rule.when[input.id]}</span>{request && <span>{cells[c] === null ? "The request doesn’t say" : `${show(input)}, ${cells[c] ? "fits" : "doesn’t fit"}`}</span>}</li>
                              ))}
                            </ul>
                          )}
                        </div>
                      </td>
                    </tr>
                  )}
                </React.Fragment>
              );
            })}
          </tbody>
        </table>
      )}
      {history.length > 0 && (
        <footer>
          <span id={`${id}-old`}>Requests</span>
          <ul aria-labelledby={`${id}-old`}>
            {history.map((h) => (
              <li key={h.id}>{onPick ? <button type="button" className="ami-btn" aria-pressed={h.id === request?.id} title={h.detail} onClick={() => onPick(h.id)}>{h.name}</button> : <span className="ami-chip">{h.name}</span>}</li>
            ))}
          </ul>
        </footer>
      )}
    </section>
  );
}

const css = `
.ami-dmn { container-type: inline-size; }
.ami-dmn__empty { padding: 20px 16px; color: var(--muted); }
.ami-dmn .ami-dmn__status { display: inline-flex; align-items: baseline; gap: 7px; color: var(--body); }
.ami-dmn__status .ami-mark { align-self: center; }
.ami-dmn__agent { padding-right: 6px; color: var(--muted); }
.ami-dmn__request { display: flex; flex-wrap: wrap; align-items: center; gap: 10px 12px; padding: 12px 16px; border-bottom: 1px solid var(--line); background: var(--bg); }
.ami-dmn__request > div { display: grid; min-width: 0; }
.ami-dmn__request b { font-weight: 500; }
.ami-dmn__request .ami-face img { width: 100%; height: 100%; object-fit: cover; }
.ami-dmn__request > div > span { color: var(--muted); font-size: 12px; }
.ami-dmn__request dl { display: flex; flex-wrap: wrap; gap: 6px 10px; margin-left: auto; }
.ami-dmn__request dl > div { padding: 0 6px; }
.ami-dmn__request dt { color: var(--muted); font-size: 12px; }
.ami-dmn__request dd { margin: 0 -6px; padding: 0 6px; border-radius: 4px; font-weight: 500; }
.ami-dmn dd[data-looks] { animation: ami-dmn-look 460ms ease-out var(--wait); }
.ami-dmn table { width: 100%; table-layout: fixed; border-collapse: collapse; }
.ami-dmn :is(th, td) { padding: 9px 12px; border-bottom: 1px solid var(--line); text-align: left; font-weight: 400; overflow-wrap: anywhere; }
.ami-dmn th { color: var(--muted); font-size: 12px; }
.ami-dmn tbody > tr:last-child > td { border-bottom: 0; }
.ami-dmn tr > :first-child:not([colspan]) { padding: 0 0 0 16px; }
.ami-dmn th b { display: inline-grid; place-items: center; width: 22px; height: 22px; border: 1px solid var(--strong); border-radius: 4px; color: var(--ink); font-weight: 600; }
.ami-dmn [data-out="first"] { border-left: 3px double var(--strong); }
.ami-dmn tr[data-state] { cursor: pointer; }
.ami-dmn tr[data-state] > td { transition: background-color 260ms, color 260ms; }
.ami-dmn tr[data-state]:hover > td { background: var(--fill); }
.ami-dmn [data-rule] { width: 22px; height: 26px; padding: 0; border: 0; border-radius: 4px; background: none; color: var(--muted); cursor: pointer; }
.ami-dmn__cell { display: flex; align-items: center; gap: 6px; }
.ami-dmn__when em { display: none; font-style: normal; }
.ami-dmn__when i { font-style: normal; }
.ami-dmn td[data-any] { color: var(--muted); }
.ami-dmn__hit { display: inline-flex; color: var(--muted); animation: ami-dmn-pop 260ms var(--ease) var(--wait) backwards; }
.ami-dmn tr:is([data-state="miss"], [data-past]) > td { color: var(--muted); }
.ami-dmn__out { display: inline-flex; align-items: center; gap: 7px; }
.ami-dmn__logo { display: inline-grid; width: 14px; height: 14px; }
.ami-dmn__logo > * { width: 100%; height: 100%; }
.ami-dmn tr:not([data-state="match"]) .ami-dmn__out .ami-mark { color: var(--muted); }
.ami-dmn tr[data-state="checking"] > td { background: color-mix(in srgb, var(--accent) 7%, var(--surface)); }
.ami-dmn tr[data-state="match"] > td { background: var(--fill); }
.ami-dmn tr[data-state="match"] { position: relative; }
.ami-dmn tr[data-state="match"] > td:first-child { box-shadow: inset 3px 0 var(--ink); }
.ami-dmn tr[data-state="match"] > td:first-child::after { content: ""; position: absolute; inset: 0; background: linear-gradient(90deg, transparent, color-mix(in srgb, var(--accent) 22%, transparent), transparent) no-repeat 0 0 / 40% 100%; opacity: 0; animation: ami-dmn-sweep 800ms ease-in-out; pointer-events: none; }
.ami-dmn tr[data-state="match"] .ami-dmn__out { font-weight: 500; transform-origin: left; animation: ami-dmn-pop 420ms var(--ease) 380ms backwards; }
.ami-dmn tr[data-state="match"] :is([data-rule], [data-hit]) { color: var(--ink); font-weight: 600; }
@keyframes ami-dmn-look { 0%, 60% { background: color-mix(in srgb, var(--accent) 20%, transparent); } }
@keyframes ami-dmn-pop { from { opacity: 0; transform: scale(0.6); } 70% { transform: scale(1.08); } }
@keyframes ami-dmn-sweep { from { opacity: 1; background-position: -70% 0; } to { opacity: 1; background-position: 170% 0; } }
.ami-dmn__note { color: var(--muted); font-size: 12px; }
.ami-dmn .ami-dmn__why > td { padding: 12px 16px 14px 52px; background: var(--bg); }
.ami-dmn__why p { color: var(--body); }
.ami-dmn__why li { display: grid; grid-template-columns: 110px minmax(0, 1fr) minmax(0, 1.4fr); gap: 0 12px; padding: 2px 0; }
.ami-dmn__why li > :first-child { color: var(--muted); }
.ami-dmn footer { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 12px; padding: 9px 16px; border-top: 1px solid var(--line); }
.ami-dmn footer > span { color: var(--muted); font-size: 12px; }
.ami-dmn footer ul { display: flex; flex-wrap: wrap; gap: 6px; }
.ami-dmn footer .ami-btn { min-height: 28px; padding: 0 10px; font-weight: 400; }
.ami-dmn footer .ami-btn[aria-pressed="true"] { border-color: var(--ink); }
@container (max-width: 800px) { .ami-dmn .ami-dmn__note { display: none; } }
@container (max-width: 560px) {
  .ami-dmn__request { padding-inline: 12px; }
  .ami-dmn__request dl { width: 100%; margin-left: 32px; }
  .ami-dmn table, .ami-dmn tbody { display: block; }
  .ami-dmn colgroup { display: none; }
  .ami-dmn thead { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
  .ami-dmn tr[data-state] { position: relative; display: grid; grid-template-columns: minmax(0, 1fr) auto; column-gap: 10px; padding: 10px 12px 10px 42px; border-bottom: 1px solid var(--line); transition: background-color 260ms; }
  .ami-dmn tr[data-state="match"] { background: var(--fill); box-shadow: inset 3px 0 var(--ink); }
  .ami-dmn tr[data-state="checking"] { background: color-mix(in srgb, var(--accent) 7%, var(--surface)); }
  .ami-dmn tbody > tr:last-child { border-bottom: 0; }
  .ami-dmn tr[data-state] > td, .ami-dmn tr[data-state]:hover > td { padding: 1px 0; border: 0; background: none; }
  .ami-dmn tr[data-state] > td:first-child { position: absolute; left: 12px; top: 8px; padding: 0; box-shadow: none; }
  .ami-dmn tr[data-state="match"] > td:first-child::after { content: none; }
  .ami-dmn tr[data-state] > td[data-label] { grid-column: 1; }
  .ami-dmn tr[data-state] > td[data-label]:not([data-any])::before { content: attr(data-label); display: block; color: var(--muted); font-size: 12px; }
  .ami-dmn tr[data-state] > td[data-any] { display: none; }
  .ami-dmn tr[data-any] > td[data-any]:nth-child(2) { display: block; }
  .ami-dmn tr[data-any] .ami-dmn__when i { display: none; }
  .ami-dmn tr[data-any] .ami-dmn__when em { display: inline; }
  .ami-dmn tr[data-state] > td[data-out] { grid-column: 2; text-align: right; }
  .ami-dmn tr[data-state] > td[data-out="first"] { grid-row: 1; }
  .ami-dmn .ami-dmn__why { display: block; border-bottom: 1px solid var(--line); }
  .ami-dmn .ami-dmn__why > td { display: block; padding: 10px 12px 12px 42px; }
  .ami-dmn__why li { grid-template-columns: minmax(0, 1fr); padding: 4px 0; }
}
`;
