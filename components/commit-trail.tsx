"use client";

import * as React from "react";

/*
 * Commit Trail: a branch's history, one line per commit. Open one for who and what; merges fold
 * the commits they brought in; an agent's commit lands while you watch. Self-contained; MIT, amami-ui.
 */

export type CommitAuthor = { name: string; agent?: boolean; color?: string; avatar?: React.ReactNode };

export type TrailCommit = {
  /** The hash */
  id: string;
  /** One line; branch and file names in backticks */
  message: string;
  author: CommitAuthor;
  coAuthor?: CommitAuthor;
  time?: number | Date | string;
  /** feat, fix, refactor, perf, docs, test, chore, release, merge, or your own */
  kind?: string;
  /** A release or tag */
  tag?: string;
  files?: number;
  added?: number;
  removed?: number;
  body?: string;
  /** On a merge: the commits it brought in */
  commits?: TrailCommit[];
  /** Still being written */
  pending?: boolean;
};

export type CommitTrailLabels = {
  title: string; empty: string; committing: string; untitled: string; copy: string; copied: string; with: string; now: string;
  switchBranch: string; file: string; branch: string; older: string;
  commits: (n: number) => string; files: (n: number) => string; landed: (who: string, message: string) => string;
};

export type CommitTrailProps = {
  /** Newest first */
  commits: TrailCommit[];
  branches?: string[];
  branch?: string;
  defaultBranch?: string;
  onBranchChange?: (branch: string) => void;
  open?: string | null;
  defaultOpen?: string | null;
  onOpenChange?: (id: string | null) => void;
  /** Merges that show their commits */
  expanded?: string[];
  defaultExpanded?: string[];
  onExpandedChange?: (ids: string[]) => void;
  /** More about the names in messages */
  refs?: Record<string, string>;
  /** Rename a kind, or add your own */
  kinds?: Record<string, { label?: string; color?: string }>;
  hasMore?: boolean;
  maxHeight?: number;
  locale?: string;
  labels?: Partial<CommitTrailLabels>;
  className?: string;
};

/* amami:shared core mark clock controlled series panel icon motion seen */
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

// Six colours for telling things apart (agents, models, series). Fixed order, checked for
// colour-blind separation in both themes. Fills and lines only: text stays in --ink or --muted.
const seriesCss = `
.ami { --c1: #0070f3; --c2: #008573; --c3: #d98200; --c4: #eb367f; --c5: #7928ca; --c6: #5f8f00; --c0: #8f8f8f; }
:is(.dark, [data-theme="dark"]) .ami { --c1: #3291ff; --c2: #0f9482; --c3: #d98a1a; --c4: #eb367f; --c5: #9d5bd2; --c6: #7da32b; --c0: #7d7d7d; }
`;

function SeriesStyle() {
  return <style href="ami-series-2" precedence="ami-base">{seriesCss}</style>;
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

const LABELS: CommitTrailLabels = {
  title: "Commits", empty: "No commits yet", committing: "Committing", untitled: "No message", copy: "Copy hash", copied: "Copied", with: "with", now: "now",
  switchBranch: "Switch branch", file: "File", branch: "Branch", older: "Older commits",
  commits: (n) => `${n} ${n === 1 ? "commit" : "commits"}`, files: (n) => `${n} ${n === 1 ? "file" : "files"}`, landed: (who, message) => `${who} committed: ${message}`,
};
const KINDS: Record<string, { label: string; color: string }> = {
  feat: { label: "Feature", color: "var(--c2)" }, fix: { label: "Fix", color: "var(--c3)" }, refactor: { label: "Refactor", color: "var(--c5)" },
  perf: { label: "Speed", color: "var(--c6)" }, docs: { label: "Docs", color: "var(--c1)" }, release: { label: "Release", color: "var(--c4)" },
  test: { label: "Tests", color: "var(--c0)" }, chore: { label: "Chore", color: "var(--c0)" }, merge: { label: "Merge", color: "var(--c0)" },
};

const plain = (message: string) => message.replace(/`/g, "");
const toMs = (t: TrailCommit["time"]) => (t === undefined ? NaN : t instanceof Date ? t.getTime() : typeof t === "number" ? t : Date.parse(t));
function since(ms: number, words: CommitTrailLabels) {
  const m = Math.floor(ms / 60_000);
  if (m < 1) return words.now;
  const [n, unit] = m < 60 ? [m, "m"] : m < 1440 ? [m / 60, "h"] : m < 10_080 ? [m / 1440, "d"] : m < 43_200 ? [m / 10_080, "w"] : m < 525_600 ? [m / 43_200, "mo"] : [m / 525_600, "y"];
  return `${Math.floor(n as number)}${unit}`;
}

type Tip = { name: string; text: string; x: number; y: number };

/** The message, with names in backticks as chips. Long ones are cut inside a name before the words. */
function Message({ text, words, onTip }: { text: string; words: CommitTrailLabels; onTip: (el: HTMLElement | null, name: string) => void }) {
  if (!text.trim()) return <span className="ami-commits__msg">{words.untitled}</span>;
  const parts = text.split(/`([^`]+)`/);
  return (
    <span className="ami-commits__msg">
      {parts.map((p, i) => (i % 2
        ? <span key={i} className="ami-chip ami-mono" onPointerEnter={(e) => onTip(e.currentTarget, p)} onPointerLeave={() => onTip(null, p)}><Icon name={/\.\w+$/.test(p) ? "file" : "branch"} size={12} /><span>{p}</span></span>
        : p && <span key={i}>{p}</span>))}
    </span>
  );
}

function Branches({ list, value, words, onPick }: { list: string[]; value: string; words: CommitTrailLabels; onPick: (b: string) => void }) {
  const [open, setOpen] = React.useState(false);
  const box = React.useRef<HTMLDivElement>(null);
  const menu = React.useRef<HTMLDivElement>(null);
  const close = (back = true) => { setOpen(false); if (back) box.current?.querySelector("button")?.focus(); };
  React.useEffect(() => {
    if (!open) return;
    (menu.current?.querySelector<HTMLElement>("[aria-checked=true]") ?? menu.current?.querySelector("button"))?.focus();
    const away = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("pointerdown", away);
    return () => document.removeEventListener("pointerdown", away);
  }, [open]);
  const onKeyDown = (e: React.KeyboardEvent) => {
    if (!open) { if (e.key === "ArrowDown") { e.preventDefault(); setOpen(true); } return; }
    if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); return close(); }
    if (e.key === "Tab") return setOpen(false);
    const items = [...menu.current!.querySelectorAll("button")];
    const at = items.indexOf(document.activeElement as HTMLButtonElement);
    const to = { ArrowDown: (at + 1) % items.length, ArrowUp: (at - 1 + items.length) % items.length, Home: 0, End: items.length - 1 }[e.key];
    if (to !== undefined) { e.preventDefault(); items[to]?.focus(); }
  };
  return (
    <div ref={box} className="ami-commits__switch" onKeyDown={onKeyDown}>
      <button type="button" className="ami-btn" data-kind="quiet" aria-haspopup="menu" aria-expanded={open} aria-label={`${value}, ${words.switchBranch.toLowerCase()}`} onClick={() => setOpen(!open)}>
        <Icon name="branch" size={14} /><span>{value}</span><Icon name="down" size={14} />
      </button>
      {open && (
        <div ref={menu} className="ami-pop ami-pop-in" role="menu" aria-label={words.switchBranch}>
          {list.map((b) => (
            <button key={b} type="button" role="menuitemradio" aria-checked={b === value} tabIndex={-1} title={b} onClick={() => { close(); if (b !== value) onPick(b); }}>
              <span>{b}</span>{b === value && <Icon name="check" size={14} />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export function CommitTrail({
  commits, branches = [], branch, defaultBranch, onBranchChange, open, defaultOpen = null, onOpenChange, expanded, defaultExpanded = [], onExpandedChange,
  refs = {}, kinds = {}, hasMore = false, maxHeight, locale = "en-US", labels, className,
}: CommitTrailProps) {
  const id = React.useId();
  const root = React.useRef<HTMLElement>(null);
  const list = React.useRef<HTMLOListElement>(null);
  const words = { ...LABELS, ...labels };
  const [at, setAt] = useControlled<string>(branch, defaultBranch ?? branches[0] ?? "", onBranchChange);
  const [shown, setShown] = useControlled<string | null>(open, defaultOpen, onOpenChange);
  const [unfolded, setUnfolded] = useControlled<string[]>(expanded, defaultExpanded, onExpandedChange);
  const [tab, setTab] = React.useState<string | null>(null);
  const [copied, setCopied] = React.useState<string | null>(null);
  const [tip, setTip] = React.useState<Tip | null>(null);
  const rest = React.useRef<ReturnType<typeof setTimeout>>(undefined);
  const now = useClock(true, 30_000);
  useSeen(root);
  React.useEffect(() => () => clearTimeout(rest.current), []);

  // A commit that was being written and now isn't has landed
  const writing = React.useRef(new Set<string>());
  const [landed, setLanded] = React.useState<Record<string, true>>({});
  const [said, setSaid] = React.useState("");
  React.useEffect(() => {
    const news = commits.filter((c) => !c.pending && writing.current.has(c.id));
    writing.current = new Set(commits.filter((c) => c.pending).map((c) => c.id));
    if (!news.length) return;
    setLanded((l) => ({ ...l, ...Object.fromEntries(news.map((c) => [c.id, true as const])) }));
    setSaid(news.map((c) => words.landed(c.author.name, plain(c.message))).join(". "));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- words may be a new object on every render
  }, [commits]);

  const onTip = (el: HTMLElement | null, name: string) => {
    clearTimeout(rest.current);
    if (!el) return setTip(null);
    rest.current = setTimeout(() => {
      const r = el.getBoundingClientRect();
      setTip({ name, text: refs[name] ?? (/\.\w+$/.test(name) ? words.file : words.branch), x: r.left + r.width / 2, y: r.top - 6 });
    }, 400);
  };
  const press = (c: TrailCommit) => {
    if (c.commits?.length) setUnfolded(unfolded.includes(c.id) ? unfolded.filter((u) => u !== c.id) : [...unfolded, c.id]);
    else setShown(shown === c.id ? null : c.id);
  };
  const stops = () => [...(list.current?.querySelectorAll<HTMLElement>("[data-commit]") ?? [])].filter((b) => !b.closest("[inert]"));
  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const here = (e.target as HTMLElement).closest("li")?.querySelector<HTMLElement>("[data-commit]");
    if (e.key === "Escape") {
      const key = here?.dataset.commit;
      if (shown !== null) { e.preventDefault(); setShown(null); here?.focus(); }
      else if (key && unfolded.includes(key)) { e.preventDefault(); setUnfolded(unfolded.filter((u) => u !== key)); }
      return;
    }
    if (!(e.target as HTMLElement).matches("[data-commit]")) return;
    const all = stops();
    const i = all.indexOf(e.target as HTMLElement);
    const to = { ArrowDown: i + 1, ArrowUp: i - 1, Home: 0, End: all.length - 1 }[e.key];
    if (to !== undefined) { e.preventDefault(); all[Math.max(0, Math.min(all.length - 1, to))]?.focus(); }
  };
  const copy = (hash: string) => {
    void navigator.clipboard?.writeText(hash).then(() => { setCopied(hash); setTimeout(() => setCopied((c) => (c === hash ? null : c)), 1600); }, () => {});
  };

  const flat = commits.flatMap((c) => [c, ...(unfolded.includes(c.id) ? c.commits ?? [] : [])]).filter((c) => !c.pending);
  const stop = flat.some((c) => c.id === tab) ? tab : flat[0]?.id;

  const line = (c: TrailCommit, sub: boolean) => {
    const merge = !!c.commits?.length;
    const kind = c.kind ?? (merge ? "merge" : undefined);
    const look = kind ? { ...(KINDS[kind] ?? { label: kind, color: "var(--c0)" }), ...kinds[kind] } : null;
    const ms = toMs(c.time);
    const isOpen = merge ? unfolded.includes(c.id) : shown === c.id;
    const who = `${c.author.name}${c.coAuthor ? ` ${words.with} ${c.coAuthor.name}` : ""}`;
    const inner = (
      <>
        <Message text={c.message} words={words} onTip={onTip} />
        <span className="ami-sr">, {who}{merge && `, ${words.commits(c.commits!.length)}`}</span>
        {c.tag && <span className="ami-chip ami-commits__tag" title={c.tag}>{c.tag}</span>}
        {merge && <span className="ami-commits__fold"><Icon name={isOpen ? "up" : "down"} size={14} /></span>}
        <span className="ami-commits__end">
          {look && <span className="ami-commits__kind"><i style={{ background: look.color ?? "var(--c0)" }} />{look.label}</span>}
          {c.time !== undefined && <time dateTime={Number.isFinite(ms) ? new Date(ms).toISOString() : undefined} suppressHydrationWarning>{Number.isFinite(ms) ? since(now - ms, words) : String(c.time)}</time>}
        </span>
      </>
    );
    if (c.pending) {
      return (
        <div className="ami-commits__row">
          <span className="ami-sr">{c.author.name}: {words.committing}, </span>
          <Message text={c.message} words={words} onTip={onTip} />
          <span className="ami-commits__end ami-commits__busy" aria-hidden="true"><span className="ami-shimmer">{words.committing}</span></span>
        </div>
      );
    }
    const names = [...c.message.matchAll(/`([^`]+)`/g)].map((m) => m[1]).filter((n) => refs[n]);
    return (
      <>
        <button type="button" className="ami-commits__row" data-commit={c.id} tabIndex={c.id === stop ? 0 : -1} aria-expanded={isOpen} aria-controls={`${id}-${c.id}`} onFocus={() => setTab(c.id)} onClick={() => press(c)}>{inner}</button>
        {!merge && (
          <div id={`${id}-${c.id}`} className="ami-fold" data-open={isOpen || undefined} inert={!isOpen}>
            <div>
              <div className="ami-commits__more" data-sub={sub || undefined}>
                <p>
                  {[c.author, c.coAuthor].map((a, n) => a && (
                    <span key={n}>{n > 0 && `${words.with} `}{a.avatar ? <span className="ami-commits__face" aria-hidden="true">{a.avatar}</span> : a.agent && <span className="ami-commits__face" aria-hidden="true" style={{ color: a.color }}><Icon name="tool" size={12} /></span>}<b>{a.name}</b></span>
                  ))}
                  {Number.isFinite(ms) && <span suppressHydrationWarning>{new Date(ms).toLocaleString(locale, { dateStyle: "medium", timeStyle: "short" })}</span>}
                </p>
                {c.body && <p className="ami-commits__body">{c.body}</p>}
                {names.map((n) => <p key={n}><span className="ami-mono">{n}</span><span>{refs[n]}</span></p>)}
                <p>
                  {look && <span className="ami-commits__kind"><i style={{ background: look.color ?? "var(--c0)" }} />{look.label}</span>}
                  {c.files !== undefined && <span>{words.files(c.files)}</span>}
                  {c.added !== undefined && <span className="ami-commits__add">+{c.added}</span>}
                  {c.removed !== undefined && <span className="ami-commits__del">-{c.removed}</span>}
                  <button type="button" className="ami-btn" aria-label={copied === c.id ? `${words.copied} ${c.id.slice(0, 7)}` : `${words.copy} ${c.id.slice(0, 7)}`} onClick={() => copy(c.id)}>
                    <Icon name={copied === c.id ? "check" : "copy"} size={14} /><span className="ami-mono">{c.id.slice(0, 7)}</span>{copied === c.id && words.copied}
                  </button>
                </p>
              </div>
            </div>
          </div>
        )}
      </>
    );
  };

  const name = at || words.title;
  return (
    <section ref={root} className={cx("ami ami-panel ami-commits", className)} aria-label={at ? `${words.title}, ${at}` : words.title}>
      <Base />
      <SeriesStyle />
      <PanelStyle />
      <MotionStyle />
      <style href="ami-commits-1" precedence="ami">{css}</style>
      <header className="ami-head">
        {branches.length > 1 ? <Branches list={branches} value={name} words={words} onPick={(b) => { setAt(b); setShown(null); }} /> : <h3>{name}</h3>}
      </header>
      {!commits.length ? <p className="ami-commits__none">{words.empty}</p> : (
        <div className="ami-commits__box" style={{ maxHeight }} onScroll={() => onTip(null, "")}>
          <ol ref={list} key={at} aria-label={name} data-open={shown !== null || undefined} onKeyDown={onKeyDown}>
            {commits.map((c, i) => {
              const kids = c.commits ?? [];
              const isOpen = kids.length > 0 && unfolded.includes(c.id);
              const last = i === commits.length - 1;
              return (
                <li key={c.id} className="ami-in" style={{ "--i": Math.min(i, 12) } as React.CSSProperties} data-pending={c.pending || undefined} data-landed={landed[c.id]} data-on={shown === c.id || undefined} data-fork={isOpen || undefined} data-tail={(last && hasMore) || undefined}>
                  {(!last || hasMore) && <span className="ami-commits__rail" aria-hidden="true">{c.pending && !last && <i />}</span>}
                  <span key={c.pending ? "p" : "d"} className="ami-commits__mark"><Mark state={c.pending ? "running" : "done"} /></span>
                  {line(c, false)}
                  {kids.length > 0 && (
                    <div id={`${id}-${c.id}`} className="ami-fold" data-open={isOpen || undefined} inert={!isOpen}>
                      <div>
                        <div className="ami-commits__branch">
                          {isOpen && (
                            <svg viewBox="0 0 34 100" preserveAspectRatio="none" aria-hidden="true"><path className="ami-draw" pathLength={1} d="M25 0V100" /></svg>
                          )}
                          {isOpen && <svg className="ami-commits__bend" aria-hidden="true"><path className="ami-draw" pathLength={1} d="M7 0C7 10 25 4 25 16" /></svg>}
                          <ol aria-label={plain(c.message)}>
                            {kids.map((k) => <li key={k.id} data-on={shown === k.id || undefined}><i aria-hidden="true" />{line({ ...k, commits: undefined, pending: false }, true)}</li>)}
                          </ol>
                          {isOpen && !last && <svg className="ami-commits__bend" data-end="" aria-hidden="true"><path className="ami-draw" pathLength={1} d="M25 0C25 12 7 6 7 16" /></svg>}
                        </div>
                      </div>
                    </div>
                  )}
                </li>
              );
            })}
          </ol>
          {hasMore && <p className="ami-commits__older">{words.older}</p>}
        </div>
      )}
      {tip && <div className="ami-pop ami-commits__tip" aria-hidden="true" style={{ left: tip.x, top: tip.y }}><b className="ami-mono">{tip.name}</b>{tip.text}</div>}
      <span className="ami-sr" role="status">{said}</span>
    </section>
  );
}

const css = `
.ami-commits { --row: 32px; --sub: 26px; container-type: inline-size; max-width: 620px; overflow: visible; }
.ami-commits__switch { position: relative; min-width: 0; margin-left: -8px; }
.ami-commits__switch > .ami-btn { max-width: 100%; padding: 0 8px; font-weight: 600; letter-spacing: -0.02em; }
.ami-commits__switch > .ami-btn > span { overflow: hidden; text-overflow: ellipsis; }
.ami-commits__switch .ami-pop { position: absolute; z-index: 5; top: 36px; left: 0; display: grid; min-width: 200px; max-width: 260px; padding: 4px; transform-origin: top left; }
.ami-commits__switch .ami-pop button { display: flex; align-items: center; gap: 10px; min-height: 32px; padding: 0 9px; border: 0; border-radius: 8px; background: none; text-align: left; cursor: pointer; }
.ami-commits__switch .ami-pop button:is(:hover, :focus) { background: var(--fill); outline: none; }
.ami-commits__switch .ami-pop span { flex: 1; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ami-commits__none { padding: 18px 16px; color: var(--muted); }
.ami-commits__box { overflow: hidden auto; padding: 8px 10px 10px 16px; }
.ami-commits li { position: relative; }
.ami-commits__rail { position: absolute; left: 6.25px; top: calc(var(--row) / 2 + 9px); bottom: calc(var(--row) / -2 + 9px); width: 1.5px; background: var(--line); overflow: hidden; }
.ami-commits__rail::after { content: ""; position: absolute; inset: 0; background: var(--ink); transform-origin: bottom; transition: transform 500ms var(--ease); }
.ami-commits li[data-pending] > .ami-commits__rail::after { transform: scaleY(0); }
/* The straight line steps aside for the branch, only its two ends stay */
.ami-commits li[data-fork] > .ami-commits__rail { background: none; }
.ami-commits li[data-fork] > .ami-commits__rail::after { --end: calc(var(--row) / 2 - 9px); background: linear-gradient(var(--ink) var(--end), transparent var(--end) calc(100% - var(--end)), var(--ink) 0); }
.ami-commits li[data-tail] > .ami-commits__rail { bottom: -22px; background: none; }
.ami-commits li[data-tail] > .ami-commits__rail::after { background: repeating-linear-gradient(var(--strong) 0 3px, transparent 3px 7px); }
.ami-commits__rail i { position: absolute; left: 0; width: 100%; height: 70%; background: var(--accent); animation: ami-commits-up 1.8s ease-in infinite; }
.ami-commits__mark { position: absolute; left: 0; top: calc(var(--row) / 2 - 7px); display: grid; border-radius: 50%; }
.ami-commits li[data-pending] .ami-commits__mark::after { content: ""; position: absolute; inset: 0; border: 1.5px solid var(--accent); border-radius: 50%; opacity: 0; animation: ami-commits-ring 1.8s linear infinite; }
.ami-commits li[data-landed] .ami-commits__mark { animation: ami-commits-pop 360ms var(--ease); }
.ami-commits li[data-landed] .ami-commits__mark path { stroke-dasharray: 9; animation: ami-commits-check 360ms ease-out 140ms backwards; }
.ami-commits__row { display: flex; align-items: center; gap: 8px; width: calc(100% - 20px); height: var(--row); margin-left: 20px; padding: 0 6px 0 4px; border: 0; border-radius: 6px; background: none; text-align: left; }
button.ami-commits__row { cursor: pointer; }
button.ami-commits__row:hover { background: var(--fill); }
button.ami-commits__row:focus-visible { outline-offset: -2px; }
.ami-commits__msg { display: flex; align-items: center; flex: 0 1 auto; min-width: 0; white-space: pre; transition: color 200ms; }
.ami-commits__msg > span { flex: 0 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; }
.ami-commits__msg .ami-chip { flex-shrink: 3; min-width: 44px; padding: 0 5px; color: var(--body); line-height: 18px; }
.ami-commits__msg .ami-chip > span { overflow: hidden; text-overflow: ellipsis; }
.ami-commits ol[data-open] li:not([data-on]):not(:has([data-on])) .ami-commits__msg { color: var(--muted); }
.ami-commits li[data-on] > button .ami-commits__msg { font-weight: 500; }
.ami-commits__tag { flex: none; max-width: 80px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; display: block; }
.ami-commits__fold { display: grid; color: var(--muted); }
.ami-commits__end { display: flex; flex: none; align-items: center; gap: 10px; margin-left: auto; color: var(--muted); font-size: 12px; }
.ami-commits__end time { min-width: 26px; text-align: right; }
.ami-commits__busy { color: var(--accent); }
.ami-commits__kind { display: inline-flex; align-items: center; gap: 6px; }
.ami-commits__kind i { width: 7px; height: 7px; border-radius: 50%; }
.ami-commits__more { display: grid; gap: 8px; margin: 2px 0 10px 24px; padding: 2px 0; color: var(--body); font-size: 13px; }
.ami-commits__more[data-sub] { margin-left: 38px; }
.ami-commits__more p { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 12px; overflow-wrap: anywhere; }
.ami-commits__more p > span:last-child { color: var(--muted); }
.ami-commits__more b { color: var(--ink); font-weight: 500; }
.ami-commits__more .ami-commits__body { display: block; white-space: pre-line; }
.ami-commits__face { display: inline-grid; place-items: center; width: 14px; height: 14px; margin-right: 5px; vertical-align: -2px; overflow: hidden; }
.ami-commits__more .ami-btn { min-height: 28px; padding: 0 8px; font-size: 12px; }
.ami-commits__add { color: var(--good); }
.ami-commits__more .ami-commits__del { color: var(--bad); }
.ami-commits__branch { position: relative; padding: 4px 0 16px; }
.ami-commits__branch svg { position: absolute; left: 0; top: 16px; width: 34px; height: calc(100% - 32px); overflow: visible; fill: none; }
.ami-commits__branch path { stroke: var(--ink); stroke-width: 1.5; vector-effect: non-scaling-stroke; }
.ami-commits__branch .ami-draw { animation-duration: 260ms; animation-delay: 160ms; }
.ami-commits__branch .ami-commits__bend .ami-draw { animation-duration: 160ms; animation-delay: 0ms; }
.ami-commits__branch [data-end] .ami-draw { animation-delay: 420ms; }
.ami-commits__branch svg.ami-commits__bend { top: 0; height: 16px; }
.ami-commits__branch svg.ami-commits__bend[data-end] { top: auto; bottom: 0; }
.ami-commits__branch li > i { position: absolute; left: 21.5px; top: calc(var(--sub) / 2 - 3.5px); width: 7px; height: 7px; border-radius: 50%; background: var(--ink); box-shadow: 0 0 0 2px var(--surface); }
.ami-commits__branch .ami-commits__row { width: calc(100% - 34px); height: var(--sub); margin-left: 34px; font-size: 13px; }
.ami-commits__older { padding: 8px 0 2px 24px; color: var(--muted); font-size: 12px; }
.ami-commits__tip { position: fixed; z-index: 20; display: grid; max-width: 260px; padding: 6px 10px; border-radius: 8px; color: var(--muted); font-size: 12px; pointer-events: none; transform: translate(-50%, -100%); animation: ami-commits-tip 140ms ease-out; }
.ami-commits__tip b { color: var(--ink); font-weight: 500; overflow-wrap: anywhere; }
@keyframes ami-commits-tip { from { opacity: 0; } }
@keyframes ami-commits-up { from { top: 100%; } 60%, to { top: -100%; } }
@keyframes ami-commits-ring { 0%, 45% { opacity: 0; transform: none; } 50% { opacity: 0.7; } 80%, to { opacity: 0; transform: scale(1.7); } }
@keyframes ami-commits-pop { from { transform: scale(0.4); } 60% { transform: scale(1.18); } }
@keyframes ami-commits-check { from { stroke-dashoffset: 9; } to { stroke-dashoffset: 0; } }
@container (max-width: 420px) { .ami-commits__end .ami-commits__kind, .ami-commits__tag { display: none; } .ami-commits__box { padding-left: 12px; } }
@media (pointer: coarse) { .ami-commits { --row: 40px; --sub: 34px; } }
@media (prefers-reduced-motion: reduce) { .ami-commits__rail i { display: none; } }
`;
