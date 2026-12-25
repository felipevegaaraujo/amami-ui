"use client";

import * as React from "react";

/*
 * Case Model: an open case as a CMMN case plan. Work starts as soon as what it needs is there: a
 * diamond on a card is its entry condition, dashed cards are optional. Self-contained; MIT, amami-ui.
 */

export type CaseStage = { id: string; label: string };
/** A document or data in the case file; `at` is when it comes in, ms after the case opens */
export type CaseItem = { id: string; label: string; at?: number };

export type CaseTask = {
  id: string;
  stage: string;
  label: string;
  /** A person's task waits for approval */
  kind: "agent" | "person" | "tool";
  by: string;
  photo?: string;
  logo?: React.ReactNode;
  /** The items, tasks and milestones it waits for, all of them */
  entry?: string[];
  /** Runs only once somebody plans it */
  optional?: boolean;
  /** How long it runs, ms */
  takes?: number;
};

export type CaseMilestone = { id: string; stage: string; label: string; entry?: string[] };

export type CaseFile = {
  id: string;
  name: string;
  detail?: string;
  stages: CaseStage[];
  items?: CaseItem[];
  tasks: CaseTask[];
  milestones?: CaseMilestone[];
  /** Optional tasks planned from the start */
  planned?: string[];
};

export type CaseModelProps = Partial<Omit<CaseFile, "id">> & {
  /** Several cases as tabs; without it one case is given by the other props */
  cases?: CaseFile[];
  defaultCase?: string;
  onCaseChange?: (caseId: string) => void;
  /** A person's task approves itself after a moment, as in a demo */
  autoApprove?: boolean;
  /** Open the case again once it's closed */
  loop?: boolean;
  onApprove?: (taskId: string) => void;
  onPlan?: (taskId: string) => void;
  className?: string;
};

/* amami:shared core mark duration width panel icon motion seen */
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
/* amami:end */

type Run = { t: number; started: Record<string, number>; done: Record<string, number>; planned: string[] };
type Part = { id: string; stage: string; label: string; entry: string[]; task?: CaseTask };
type Card = Part & { x: number; y: number; w: number; h: number; stageAt: number };

/** Lets time pass and starts and finishes whatever is due. */
function advance(file: CaseFile, run: Run, ms: number, autoApprove: boolean): Run {
  const next = { ...run, t: run.t + ms, started: { ...run.started }, done: { ...run.done } };
  const known = new Set([...(file.items ?? []), ...file.tasks, ...(file.milestones ?? [])].map((x) => x.id));
  const there = (id: string) => !known.has(id) || next.done[id] !== undefined;
  for (const i of file.items ?? []) if (next.done[i.id] === undefined && (i.at ?? 0) <= next.t) next.done[i.id] = next.t;
  for (let changed = true; changed;) {
    changed = false;
    for (const t of file.tasks) {
      if (next.started[t.id] === undefined) {
        if ((t.optional && !next.planned.includes(t.id)) || !(t.entry ?? []).every(there)) continue;
        next.started[t.id] = next.t;
        changed = true;
      } else if (next.done[t.id] === undefined && (t.kind !== "person" || autoApprove) && next.t - next.started[t.id] >= (t.takes ?? 2800)) {
        next.done[t.id] = next.t;
        changed = true;
      }
    }
    for (const m of file.milestones ?? []) {
      const needs = m.entry?.length ? m.entry : file.tasks.filter((t) => t.stage === m.stage && !t.optional).map((t) => t.id);
      if (next.done[m.id] === undefined && needs.every(there)) { next.done[m.id] = next.t; changed = true; }
    }
  }
  return next;
}

const TASK = 78;
const STONE = 40;

/** Stages side by side, or under each other when narrow. Lines run in their own tracks beside the cards. */
function layout(file: CaseFile, width: number) {
  const parts: Part[] = [...file.tasks.map((t) => ({ ...t, entry: t.entry ?? [], task: t })), ...(file.milestones ?? []).map((m) => ({ ...m, entry: m.entry ?? [] }))];
  const known = new Map(parts.map((p) => [p.id, p]));
  const stages = file.stages.map((s) => ({ ...s, parts: parts.filter((p) => p.stage === s.id) }));
  const wide = width >= stages.length * 236;
  const colOf = (p: Part) => (wide ? stages.findIndex((s) => s.id === p.stage) : 0);
  const listed = new Set(stages.flatMap((s) => s.parts));

  const links = [...listed].flatMap((to) => {
    const from = [...new Set(to.entry)].flatMap((e) => { const p = known.get(e); return p && listed.has(p) && p !== to ? [p] : []; });
    const list = stages.find((s) => s.id === to.stage)!.parts;
    const next = from.length === 1 && list[list.indexOf(to) - 1] === from[0];
    return from.map((f) => ({ key: `${f.id}|${to.id}`, from: f, to, kind: next ? "next" as const : colOf(f) === colOf(to) ? "same" as const : colOf(to) === colOf(f) + 1 ? "side" as const : "far" as const }));
  });
  // Lines that skip a stage run above the cards, one lane per source
  const lanes = [...new Set(links.filter((l) => l.kind === "far").map((l) => l.from))];
  const top = 36 + (wide ? lanes.length * 9 : 0);
  const y = new Map<Part, number>();
  const boxes: { id: string; label: string; x: number; y: number; w: number; h: number }[] = [];
  let down = 0;
  for (const s of stages) {
    let at = down + top;
    for (const p of s.parts) { y.set(p, at); at += (p.task ? TASK : STONE) + 22; }
    const h = Math.max(at - down - 6, 64);
    boxes.push({ id: s.id, label: s.label, x: 0, y: down, w: 0, h });
    if (!wide) down += h + 14;
  }
  const h = (p: Part) => (p.task ? TASK : STONE);
  const inY = (p: Part) => y.get(p)! + h(p) / 2;
  const outY = (p: Part) => y.get(p)! + h(p) - 13;
  const laneY = (p: Part) => 32 + lanes.indexOf(p) * 9;

  // Each source gets one track in every gutter it passes; tracks that never meet share a place
  const cols = wide ? stages.length : 1;
  const nets = Array.from({ length: cols + 1 }, () => new Map<string, [number, number]>());
  const reach = (g: number, net: string, ...ys: number[]) => {
    const was = nets[g].get(net);
    nets[g].set(net, [Math.min(...ys, was?.[0] ?? Infinity), Math.max(...ys, was?.[1] ?? -Infinity)]);
  };
  for (const l of links) {
    const [a, b] = [colOf(l.from), colOf(l.to)];
    if (l.kind === "same") reach(b, `in|${l.from.id}`, outY(l.from), inY(l.to));
    if (l.kind === "side") reach(b, `out|${l.from.id}`, inY(l.from), inY(l.to));
    if (l.kind === "far") { reach(a + 1, `out|${l.from.id}`, inY(l.from), laneY(l.from)); reach(b, `far|${l.from.id}`, laneY(l.from), inY(l.to)); }
  }
  const tracks = nets.map((gutter) => {
    const ends: number[] = [];
    const at = new Map<string, number>();
    for (const [net, [from, to]] of [...gutter].sort((a, b) => a[1][0] - b[1][0])) {
      let i = ends.findIndex((e) => e < from - 6);
      if (i < 0) i = ends.length;
      ends[i] = to;
      at.set(net, i);
    }
    return { at, n: ends.length };
  });
  const gutterW = tracks.map((t, i) => (i === cols ? (t.n ? 8 + t.n * 8 : 0) : 14 + t.n * 8));
  const room = width - 2 - gutterW.reduce((a, b) => a + b, 0) - cols * 12 - (cols - 1) * 12;
  const w = Math.min(270, Math.max(150, room / Math.max(1, cols)));
  const extra = Math.max(0, room - w * cols) / Math.max(1, cols);
  const left: number[] = [];
  let x = 1;
  for (let c = 0; c < cols; c++) { left.push(x); x += gutterW[c] + w + extra + 12 + 12; }
  left.push(x - 12);
  boxes.forEach((b, i) => { const c = wide ? i : 0; b.x = left[c]; b.w = gutterW[c] + w + extra + 12; });
  if (wide) { const tall = Math.max(...boxes.map((b) => b.h)); boxes.forEach((b) => { b.h = tall; }); }
  const cards = [...listed].map((p): Card => ({ ...p, x: left[colOf(p)] + gutterW[colOf(p)], y: y.get(p)!, w: w + extra, h: h(p), stageAt: stages.findIndex((s) => s.id === p.stage) }));
  const card = new Map(cards.map((c) => [c.id, c]));
  const trackX = (g: number, net: string) => left[g] + 7 + tracks[g].at.get(net)! * 8;
  const lines = links.map((l) => {
    const a = card.get(l.from.id)!;
    const b = card.get(l.to.id)!;
    const to = l.kind === "next" ? [b.x + 24, b.y] : [b.x, b.y + b.h / 2];
    const g = colOf(l.to);
    const right = a.x + a.w;
    const mid = a.y + a.h / 2;
    const d = l.kind === "next" ? `M${a.x + 24} ${a.y + a.h}V${b.y}`
      : l.kind === "same" ? `M${a.x} ${a.y + a.h - 13}H${trackX(g, `in|${a.id}`)}V${to[1]}H${b.x}`
        : l.kind === "side" ? `M${right} ${mid}H${trackX(g, `out|${a.id}`)}V${to[1]}H${b.x}`
          : `M${right} ${mid}H${trackX(colOf(l.from) + 1, `out|${a.id}`)}V${laneY(l.from)}H${trackX(g, `far|${a.id}`)}V${to[1]}H${b.x}`;
    return { key: l.key, from: a.id, to: b.id, d, next: l.kind === "next" };
  });
  const top0 = new Set(lines.filter((l) => l.next).map((l) => l.to));
  return { cards, lines, boxes, inset: wide ? 12 : gutterW[0], top: top0, full: Math.max(width, left[cols] + gutterW[cols] + 1), height: Math.max(0, ...boxes.map((b) => b.y + b.h)) + 1 };
}

type PlanProps = { file: CaseFile; root: React.RefObject<HTMLElement | null>; autoApprove: boolean; loop: boolean } & Pick<CaseModelProps, "onApprove" | "onPlan">;

function Plan({ file, root, autoApprove, loop, onApprove, onPlan }: PlanProps) {
  const id = React.useId();
  const box = React.useRef<HTMLDivElement>(null);
  const first = React.useRef<HTMLButtonElement>(null);
  const width = useWidth(box) || 760;
  const fresh = () => advance(file, { t: 0, started: {}, done: {}, planned: file.planned ?? [] }, 0, autoApprove);
  const [run, setRun] = React.useState<Run>(fresh);
  const [playing, setPlaying] = React.useState(true);
  const [open, setOpen] = React.useState<string | null>(null);

  const { cards, lines, boxes, inset, top, full, height } = layout(file, width);
  const required = [...file.tasks.filter((t) => !t.optional || run.planned.includes(t.id)), ...(file.milestones ?? [])];
  const finished = required.filter((r) => run.done[r.id] !== undefined).length;
  const closed = required.length > 0 && finished === required.length;
  const working = file.tasks.filter((t) => run.started[t.id] !== undefined && run.done[t.id] === undefined);
  const moving = working.some((t) => t.kind !== "person" || autoApprove) || (file.items ?? []).some((i) => run.done[i.id] === undefined);
  const chosen = cards.find((c) => c.id === open);

  React.useEffect(() => {
    if (!playing || open !== null) return;
    if (closed && loop) { const again = setTimeout(() => setRun(fresh()), 4000); return () => clearTimeout(again); }
    if (!moving) return;
    const timer = setInterval(() => {
      if (!root.current?.hasAttribute("data-unseen")) setRun((r) => advance(file, r, 200, autoApprove));
    }, 200);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playing, open, closed, loop, moving, file, autoApprove]);
  React.useEffect(() => { if (open !== null) first.current?.focus({ preventScroll: true }); }, [open]);

  const names = new Map([...(file.items ?? []), ...file.tasks, ...(file.milestones ?? [])].map((x) => [x.id, x.label]));
  const waits = (p: Part) => p.entry.filter((e) => names.has(e) && run.done[e] === undefined);
  const stateOf = (c: Part): { mark: MarkState; word: string; key: string } => {
    if (run.done[c.id] !== undefined) return { mark: "done", word: c.task ? "Done" : "Reached", key: "done" };
    if (!c.task) return { mark: "queued", word: "Not reached", key: "wait" };
    if (run.started[c.id] !== undefined) return c.task.kind === "person" ? { mark: "waiting", word: "Needs approval", key: "ask" } : { mark: "running", word: "Working", key: "work" };
    if (c.task.optional && !run.planned.includes(c.id)) return { mark: "queued", word: "Optional", key: "option" };
    return { mark: "queued", word: `Waits for ${waits(c).length}`, key: "wait" };
  };
  const latest = Object.entries({ ...run.started, ...run.done }).filter(([, t]) => t > 0).sort((a, b) => b[1] - a[1])[0]?.[0];
  const said = latest === undefined ? "" : run.done[latest] === undefined ? `${names.get(latest)} started` : (file.items ?? []).some((i) => i.id === latest) ? `${names.get(latest)} came in` : `${names.get(latest)} ${file.tasks.some((t) => t.id === latest) ? "is done" : "reached"}`;
  const close = () => { if (open !== null) document.getElementById(`${id}-${open}`)?.focus(); setOpen(null); };
  const approve = (task: string) => { onApprove?.(task); close(); setRun((r) => advance(file, { ...r, done: { ...r.done, [task]: r.t } }, 0, autoApprove)); };
  const plan = (task: string) => { onPlan?.(task); close(); setRun((r) => advance(file, { ...r, planned: [...r.planned, task] }, 0, autoApprove)); };

  return (
    <div onKeyDown={(e) => { if (e.key === "Escape" && open !== null) { e.preventDefault(); close(); } }}>
      <header className="ami-head">
        <h3>{file.name}</h3>
        {file.detail && <span>{file.detail}</span>}
        <div className="ami-head__end">
          <span className="ami-case__sum">{closed ? "Closed" : `${finished} of ${required.length} done`}</span>
          {required.length > 0 && !closed && <button type="button" className="ami-btn" onClick={() => setPlaying(!playing)}><Icon name={playing ? "pause" : "play"} size={14} />{playing ? "Pause" : "Play"}</button>}
          {required.length > 0 && <button type="button" className="ami-btn" aria-label="Restart" onClick={() => { setOpen(null); setRun(fresh()); setPlaying(true); }}><Icon name="retry" size={14} /><span className="ami-case__word">Restart</span></button>}
        </div>
      </header>
      <p className="ami-sr" role="status">{closed ? "The case is closed" : said}</p>
      <div className="ami-swap">
        {!!file.items?.length && (
          <div className="ami-case__file">
            <span id={`${id}-file`}>Case file</span>
            <ul aria-labelledby={`${id}-file`}>
              {file.items.map((i) => {
                const here = run.done[i.id] !== undefined;
                return <li key={`${i.id}${here}`} data-here={here || undefined} data-new={(here && run.done[i.id] > 0) || undefined}><svg width="12" height="14" viewBox="0 0 12 14" aria-hidden="true"><path d="M.75.75H7.5L11.25 4.5V13.25H.75ZM7.5.75V4.5H11.25" /></svg>{i.label}{!here && <span>not in yet</span>}</li>;
              })}
            </ul>
          </div>
        )}
        <div className="ami-case__scroll" role="region" aria-label={`${file.name}, case plan`} tabIndex={0}>
          <div ref={box} />
          {!boxes.length ? <p className="ami-case__empty">The stages of the case and their tasks show up here.</p> : (
            <div style={{ width: full, height }}>
              <svg width={full} height={height} aria-hidden="true">
                {boxes.map((b) => <path key={b.id} data-stage="" d={`M${b.x + 10} ${b.y}H${b.x + b.w - 10}L${b.x + b.w} ${b.y + 10}V${b.y + b.h - 10}L${b.x + b.w - 10} ${b.y + b.h}H${b.x + 10}L${b.x} ${b.y + b.h - 10}V${b.y + 10}Z`} />)}
                {lines.map((l) => <path key={l.key} d={l.d} data-on={run.done[l.from] === undefined ? undefined : run.started[l.to] !== undefined && run.done[l.to] === undefined ? "live" : ""} data-lit={open === l.to || open === l.from || undefined} />)}
              </svg>
              {lines.map((l) => run.done[l.from] > 0 && <i key={`${l.key}${run.done[l.from]}`} className="ami-case__light" style={{ offsetPath: `path("${l.d}")` }} />)}
              {boxes.map((b, s) => (
                <section key={b.id} aria-labelledby={`${id}-s${b.id}`}>
                  <h4 id={`${id}-s${b.id}`} style={{ left: b.x + inset, top: b.y + 7, maxWidth: b.w - inset - 12 }}>{b.label}</h4>
                  <ul>
                    {cards.filter((c) => c.stageAt === s).map((c, i) => {
                      const state = stateOf(c);
                      const met = c.entry.every((e) => !names.has(e) || run.done[e] !== undefined);
                      return (
                        <li key={c.id} className="ami-in" style={{ left: c.x, top: c.y, width: c.w, height: c.h, "--i": s * 2 + i } as React.CSSProperties}>
                          <button type="button" id={`${id}-${c.id}`} aria-expanded={open === c.id} data-kind={c.task ? c.task.kind : "milestone"} data-state={state.key} data-optional={c.task?.optional || undefined} title={c.label} onClick={() => (open === c.id ? close() : setOpen(c.id))}>
                            {run.started[c.id] > 0 && <em key={run.started[c.id]} data-side={top.has(c.id) ? "top" : "left"} />}
                            {!c.task && <span key={state.key} className="ami-case__tick"><Mark state={state.mark} /></span>}
                            <b className={state.key === "work" ? "ami-shimmer" : undefined}>{c.label}</b>
                            {c.task ? <span className="ami-case__line"><span key={state.key} className="ami-swap" data-state={state.key}><Mark state={state.mark} />{state.word}</span><span>{c.task.by}</span></span> : <span className="ami-sr">, milestone, {state.word}</span>}
                            {c.task?.optional && state.key !== "option" && <span className="ami-sr">, optional</span>}
                          </button>
                          {c.entry.length > 0 && <span className="ami-case__gate" aria-hidden="true" data-side={top.has(c.id) ? "top" : "left"} data-met={met || undefined} />}
                        </li>
                      );
                    })}
                  </ul>
                </section>
              ))}
            </div>
          )}
        </div>
      </div>
      {chosen ? (() => {
        const state = stateOf(chosen);
        const from = run.started[chosen.id];
        return (
          <div role="dialog" aria-labelledby={`${id}-open`} className="ami-case__card ami-pop-in" key={chosen.id}>
            <div className="ami-case__top">
              {chosen.task && (chosen.task.photo || chosen.task.logo) && <span className="ami-case__photo" aria-hidden="true">{chosen.task.photo ? <img src={chosen.task.photo} alt="" /> : chosen.task.logo}</span>}
              <div><h4 id={`${id}-open`}>{chosen.label}</h4><p>{[boxes[chosen.stageAt].label, chosen.task?.by, state.word, chosen.task && run.done[chosen.id] !== undefined && from !== undefined && `took ${formatDuration(run.done[chosen.id] - from)}`].filter(Boolean).join(", ")}</p></div>
              <button ref={first} type="button" className="ami-btn" onClick={close}>Close</button>
            </div>
            {chosen.entry.some((e) => names.has(e)) ? (
              <><p>It starts once all of these are there:</p><ul>{chosen.entry.filter((e) => names.has(e)).map((e) => <li key={e}><Mark state={run.done[e] !== undefined ? "done" : "queued"} />{names.get(e)}<span>{run.done[e] !== undefined ? "There" : "Not yet"}</span></li>)}</ul></>
            ) : <p>{chosen.task ? "It can start as soon as the case opens." : "Reached once every task of the stage is done."}</p>}
            {(state.key === "ask" || state.key === "option") && (
              <div>
                {state.key === "ask" && <button type="button" className="ami-btn" data-kind="primary" onClick={() => approve(chosen.id)}>Approve</button>}
                {state.key === "option" && <button type="button" className="ami-btn" data-kind="primary" onClick={() => plan(chosen.id)}>Plan task</button>}
              </div>
            )}
          </div>
        );
      })() : cards.length > 0 && <p className="ami-case__key"><span data-gate="">Waits for something</span><span data-gate="met">Everything is there</span>{cards.some((c) => c.task?.optional) && <span data-dash="">Optional</span>}</p>}
    </div>
  );
}

export function CaseModel({
  cases, defaultCase, onCaseChange, name = "Case", detail, stages = [], items, tasks = [], milestones, planned,
  autoApprove = true, loop = false, onApprove, onPlan, className,
}: CaseModelProps) {
  const root = React.useRef<HTMLElement>(null);
  const [picked, setPicked] = React.useState(defaultCase);
  useSeen(root);
  const list: CaseFile[] = cases ?? [{ id: "case", name, detail, stages, items, tasks, milestones, planned }];
  const file = list.find((c) => c.id === picked) ?? list[0] ?? { id: "none", name, stages: [], tasks: [] };
  const pick = (to: CaseFile, tab: HTMLElement | undefined) => { setPicked(to.id); if (to !== file) onCaseChange?.(to.id); tab?.focus(); };
  const tabs = list.length > 1 && (
    <div
      role="tablist" aria-label="Cases" className="ami-case__tabs"
      onKeyDown={(e) => {
        const all = [...e.currentTarget.querySelectorAll<HTMLElement>("[role=tab]")];
        const i = list.indexOf(file);
        const to = { ArrowRight: (i + 1) % list.length, ArrowLeft: (i + list.length - 1) % list.length, Home: 0, End: list.length - 1 }[e.key];
        if (to === undefined) return;
        e.preventDefault();
        pick(list[to], all[to]);
      }}
    >
      {list.map((c) => <button key={c.id} type="button" role="tab" title={c.detail} aria-selected={c === file} tabIndex={c === file ? 0 : -1} onClick={(e) => pick(c, e.currentTarget)}><Icon name="folder" size={14} /><span>{c.name}</span></button>)}
    </div>
  );
  return (
    <section ref={root} className={cx("ami ami-panel ami-case", className)} aria-label={file.name}>
      <Base />
      <PanelStyle />
      <MotionStyle />
      <style href="ami-case-1" precedence="ami">{css}</style>
      {tabs}
      {/* A case that opens starts fresh */}
      <Plan key={file.id} file={file} root={root} autoApprove={autoApprove} loop={loop} onApprove={onApprove} onPlan={onPlan} />
    </section>
  );
}

const css = `
.ami-case { container-type: inline-size; }
.ami-case__tabs { display: flex; gap: 2px; padding: 8px 10px 0; border-bottom: 1px solid var(--line); background: var(--bg); overflow-x: auto; scrollbar-width: none; }
.ami-case__tabs button { position: relative; flex: 0 1 auto; display: inline-flex; align-items: center; gap: 7px; min-width: 44px; min-height: 34px; margin-bottom: -1px; padding: 0 12px; border: 1px solid transparent; border-radius: 8px 8px 0 0; background: none; color: var(--muted); font-weight: 500; cursor: pointer; transition: color 200ms, background-color 260ms, border-color 260ms; }
.ami-case__tabs button > span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ami-case__tabs button:hover { color: var(--ink); }
.ami-case__tabs button:focus-visible { outline-offset: -3px; }
.ami-case__tabs button[aria-selected="true"] { flex-shrink: 0.4; border-color: var(--line); border-bottom-color: var(--surface); background: var(--surface); color: var(--ink); }
.ami-case__tabs button[aria-selected="true"] > * { animation: ami-in 300ms var(--ease) backwards; }
.ami-case__sum { color: var(--muted); }
.ami-case__file { display: flex; flex-wrap: wrap; align-items: baseline; gap: 6px 14px; padding: 12px 16px 0; }
.ami-case__file > span { color: var(--muted); font-size: 12px; }
.ami-case__file ul { display: flex; flex-wrap: wrap; gap: 4px 16px; }
.ami-case__file li { display: inline-flex; align-items: center; gap: 7px; color: var(--muted); }
.ami-case__file li[data-here] { color: var(--ink); }
.ami-case__file li[data-new] { animation: ami-case-drift 620ms var(--ease) backwards; }
.ami-case__file li > span { font-size: 12px; }
.ami-case__file path { fill: none; stroke: currentColor; stroke-linejoin: round; }
.ami-case__file li:not([data-here]) path { stroke-dasharray: 2 2; }
.ami-case__empty { padding: 4px 0 8px; color: var(--muted); }
.ami-case__scroll { margin: 12px 0 0; padding: 0 16px 16px; overflow-x: auto; }
.ami-case__scroll:focus-visible { outline-offset: -2px; }
.ami-case__scroll > div:last-child { position: relative; }
.ami-case__scroll > div > svg { position: absolute; inset: 0; }
.ami-case__scroll > div > svg path { fill: none; stroke: var(--muted); stroke-width: 1.25; stroke-dasharray: 1.5 3.5; transition: stroke 300ms, stroke-width 200ms; }
.ami-case__scroll path[data-stage] { fill: var(--bg); stroke: var(--strong); stroke-width: 1; stroke-dasharray: none; }
.ami-case__scroll path[data-on] { stroke: var(--ink); stroke-width: 1.5; }
.ami-case__scroll path[data-on="live"] { stroke: var(--accent); }
.ami-case__scroll path[data-lit] { stroke: var(--accent); stroke-width: 2; }
.ami-case__light { position: absolute; z-index: 1; left: 0; top: 0; width: 22px; height: 5px; border-radius: 3px; background: linear-gradient(90deg, transparent, var(--accent)); offset-anchor: right; opacity: 0; animation: ami-case-go 620ms ease-in-out; pointer-events: none; }
.ami-case__scroll h4 { position: absolute; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 12px; font-weight: 500; }
.ami-case__scroll li { position: absolute; }
.ami-case__scroll li > button { position: relative; display: flex; flex-direction: column; justify-content: center; gap: 5px; width: 100%; height: 100%; padding: 6px 12px; border: 1px solid var(--strong); border-radius: 8px; background: var(--surface); text-align: left; overflow: hidden; cursor: pointer; transition: border-color 200ms; }
.ami-case__scroll li > button:is(:hover, [aria-expanded="true"]) { border-color: var(--ink); }
.ami-case__scroll li > button[data-state="work"] { border-color: var(--accent); }
.ami-case__scroll li > button[data-state="ask"] { border-color: var(--warn); }
.ami-case__scroll li > button[data-optional] { border-style: dashed; }
.ami-case__scroll li > button[data-kind="milestone"] { flex-direction: row; justify-content: flex-start; align-items: center; gap: 8px; border-radius: 20px; }
.ami-case__scroll b { display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; font-weight: 500; line-height: 18px; overflow: hidden; overflow-wrap: anywhere; }
.ami-case__scroll [data-kind="milestone"] b { -webkit-line-clamp: 1; }
.ami-case__scroll [data-state="wait"] b, .ami-case__scroll [data-state="option"] b { color: var(--body); }
.ami-case__line { display: flex; justify-content: space-between; gap: 8px; color: var(--muted); font-size: 12px; line-height: 16px; white-space: nowrap; }
.ami-case__line > :first-child { display: inline-flex; align-items: center; gap: 6px; }
.ami-case__line > [data-state="ask"] { color: var(--warn); }
.ami-case__line > :last-child { min-width: 0; overflow: hidden; text-overflow: ellipsis; }
.ami-case__tick { display: inline-flex; animation: ami-case-pop 420ms var(--ease) backwards; }
.ami-case__gate { position: absolute; left: -5.5px; top: calc(50% - 5.5px); width: 11px; height: 11px; border: 1.25px solid var(--ink); background: var(--surface); transform: rotate(45deg); transition: background-color 260ms 420ms; pointer-events: none; }
.ami-case__gate[data-side="top"] { left: 18.5px; top: -5.5px; }
.ami-case__gate[data-met] { background: var(--ink); }
.ami-case em { --hide: inset(0 100% 0 0); --gone: inset(0 0 0 100%); position: absolute; inset: 0; background: color-mix(in srgb, var(--accent) 16%, transparent); clip-path: inset(50%); animation: ami-case-fill 900ms ease-in-out 420ms backwards; pointer-events: none; }
.ami-case em[data-side="top"] { --hide: inset(0 0 100%); --gone: inset(100% 0 0); }
@keyframes ami-case-fill { from { clip-path: var(--hide); } 50% { clip-path: inset(0); } to { clip-path: var(--gone); } }
@keyframes ami-case-go { from { offset-distance: 0%; opacity: 1; } to { offset-distance: 100%; opacity: 1; } }
@keyframes ami-case-drift { from { opacity: 0; transform: translate(14px, -10px) rotate(2deg); } }
@keyframes ami-case-pop { from { opacity: 0; transform: scale(0.5); } 65% { transform: scale(1.2); } }
.ami-case__card { padding: 10px 10px 14px 16px; border-top: 1px solid var(--line); background: var(--bg); color: var(--body); }
.ami-case__top { display: flex; align-items: flex-start; gap: 10px; margin-bottom: 6px; }
.ami-case__top > div { flex: 1; min-width: 0; }
.ami-case__top h4 { color: var(--ink); font-size: 14px; font-weight: 600; overflow-wrap: anywhere; }
.ami-case__top p { color: var(--muted); }
.ami-case__photo { flex: none; width: 32px; height: 32px; }
.ami-case__photo > * { width: 100%; height: 100%; border-radius: 50%; object-fit: cover; }
.ami-case__card ul { margin-top: 3px; }
.ami-case__card li { display: flex; align-items: center; gap: 8px; padding: 2px 0; }
.ami-case__card li > span:last-child { color: var(--muted); font-size: 12px; }
.ami-case__card > div:last-child:not(.ami-case__top) { margin-top: 10px; }
.ami-case__key { display: flex; flex-wrap: wrap; gap: 2px 18px; padding: 10px 16px; border-top: 1px solid var(--line); color: var(--muted); font-size: 12px; }
.ami-case__key [data-gate]::before { content: ""; display: inline-block; width: 8px; height: 8px; margin: 0 9px 0 3px; border: 1.25px solid var(--ink); transform: rotate(45deg); }
.ami-case__key [data-gate="met"]::before { background: var(--ink); }
.ami-case__key [data-dash]::before { content: ""; display: inline-block; width: 16px; height: 10px; margin-right: 7px; border: 1px dashed var(--muted); border-radius: 3px; vertical-align: -1px; }
@container (max-width: 480px) { .ami-case__word { display: none; } .ami-case__scroll { padding-inline: 10px; } .ami-case__file { padding-inline: 12px; } }
`;
