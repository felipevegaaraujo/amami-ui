"use client";

import * as React from "react";

/*
 * Multi-Agent Run: one goal split between several leads, in a list that never grows. It keeps
 * the newest work in view until you scroll away, and one button stops all of it. MIT, amami-ui.
 */

export type RunAgentState = "queued" | "working" | "done";
export type RunAgent = { id: string; name: string; logo?: React.ReactNode; task?: string; state?: RunAgentState };
export type AgentRun = {
  id: string;
  title: string;
  lead: { id: string; name: string; logo?: React.ReactNode };
  agents: RunAgent[];
  /** What came of it, shown once all of its agents are done */
  result?: string;
};

export type MultiAgentRunProps = {
  title: string;
  /** New ones at the end */
  runs: AgentRun[];
  state?: "running" | "done" | "stopped";
  startedAt?: number | Date;
  endedAt?: number | Date;
  stats?: { label: string; value: React.ReactNode; icon?: React.ReactNode }[];
  /** Height of the list in px, at least 120 */
  height?: number;
  onStop?: () => void;
  onRestart?: () => void;
  className?: string;
};

/* amami:shared core mark clock duration panel icon face motion seen roll */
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

const STATES = { running: ["Running", "running"], done: ["Done", "done"], stopped: ["Stopped", "stopped"] } as const;
const WORDS: Record<RunAgentState, string> = { queued: "Queued", working: "Working", done: "Done" };
const MARK: Record<RunAgentState, MarkState> = { queued: "queued", working: "running", done: "done" };

export function MultiAgentRun({
  title, runs, state = "running", startedAt, endedAt, stats = [], height = 336, onStop, onRestart, className,
}: MultiAgentRunProps) {
  const id = React.useId();
  const root = React.useRef<HTMLElement>(null);
  const list = React.useRef<HTMLDivElement>(null);
  const top = React.useRef(0);
  useSeen(root);
  // A long run that is already there stands still; only what comes later arrives
  const [calm] = React.useState(() => new Set(runs.reduce((n, r) => n + r.agents.length, 0) > 60 ? runs.flatMap((r) => [r.id, ...r.agents.map((a) => `${r.id}/${a.id}`)]) : []));
  const follow = React.useRef(true);
  const [away, setAway] = React.useState(false);
  const [folded, setFolded] = React.useState<string[]>([]);
  const clock = useClock(state === "running" && startedAt !== undefined && endedAt === undefined);
  const [word, mark] = STATES[state];
  const agents = runs.flatMap((r) => r.agents);
  const through = agents.filter((a) => a.state === "done").length;

  const toEnd = (glide = true) => {
    const el = list.current;
    const still = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    el?.scrollTo?.({ top: el.scrollHeight, behavior: glide && !still ? "smooth" : "auto" });
  };
  React.useEffect(() => {
    const inner = list.current?.firstElementChild;
    const stay = () => { if (follow.current) toEnd(); };
    if (follow.current) toEnd(false);
    if (!inner || typeof ResizeObserver === "undefined") return;
    const watch = new ResizeObserver(stay);
    watch.observe(inner);
    return () => watch.disconnect();
  }, []);
  const setFollow = (on: boolean) => { follow.current = on; setAway(!on); };

  return (
    <section ref={root} className={cx("ami ami-panel ami-multi", className)} aria-labelledby={id}>
      <Base />
      <PanelStyle />
      <MotionStyle />
      <style href="ami-multi-2" precedence="ami">{css}</style>
      <header className="ami-head">
        <h3 id={id}>{title}</h3>
        <span className="ami-head__end ami-multi__state" role="status"><span key={word} className="ami-multi__word ami-swap"><Mark state={mark} />{word}</span></span>
      </header>
      <div className="ami-multi__frame">
        <div
          ref={list} className="ami-multi__list" style={{ height: Math.max(120, height) }} tabIndex={0} role="region" aria-label={`Agents working on ${title}`}
          onScroll={(e) => {
            // Gliding down is ours; only a scroll upwards means the reader wants to stay
            const el = e.currentTarget;
            const end = el.scrollHeight - el.scrollTop - el.clientHeight < 24;
            const up = el.scrollTop < top.current - 1;
            top.current = el.scrollTop;
            if (end ? !follow.current : up && follow.current) setFollow(end);
          }}
          onFocus={(e) => { if (e.target !== e.currentTarget && e.target.matches(":focus-visible") && e.currentTarget.scrollHeight > e.currentTarget.clientHeight) setFollow(false); }}
        >
          <ul>
            {runs.map((run) => {
              const open = !folded.includes(run.id);
              const ready = run.agents.length > 0 && run.agents.every((a) => a.state === "done");
              const done = run.agents.filter((a) => a.state === "done").length;
              return (
                <li key={run.id} data-calm={calm.has(run.id) || undefined}><div>
                  <button
                    type="button" className="ami-multi__lead" aria-expanded={open}
                    onClick={() => setFolded(open ? [...folded, run.id] : folded.filter((x) => x !== run.id))}
                  >
                    <Face name={run.lead.name} logo={run.lead.logo} />
                    <span className="ami-multi__name">
                      <b title={run.title}>{run.title}</b>
                      <span key={ready && run.result ? "result" : "lead"} className="ami-swap" title={ready && run.result ? run.result : undefined}>{ready && run.result ? run.result : `Led by ${run.lead.name}`}</span>
                    </span>
                    <span className="ami-multi__count">{run.agents.length > 0 ? `${done} of ${run.agents.length}` : "Planning"}</span>
                    <Icon name="down" size={14} />
                  </button>
                  {run.agents.length > 0 && (
                    <div className="ami-fold" data-open={open || undefined} inert={!open}><ul>
                      {run.agents.map((a, i) => {
                        const at = a.state ?? "queued";
                        const halted = state === "stopped" && at === "working";
                        return (
                          <li key={a.id} data-state={at} data-calm={calm.has(`${run.id}/${a.id}`) || undefined} className="ami-in" style={{ "--i": i + 3 } as React.CSSProperties}>
                            <span key={halted ? "halted" : at} className="ami-multi__mark ami-pop-in"><Mark state={halted ? "stopped" : MARK[at]} /></span>
                            <b title={a.name}>{a.logo && <span aria-hidden="true">{a.logo}</span>}{a.name}</b>
                            <span className="ami-sr">, {halted ? "Stopped" : WORDS[at]}: </span>
                            <span className={at === "working" && !halted ? "ami-shimmer" : undefined} title={a.task}>{a.task}</span>
                          </li>
                        );
                      })}
                    </ul></div>
                  )}
                </div></li>
              );
            })}
          </ul>
          {runs.length === 0 && <p>Leads show up here as they take on a part of the goal.</p>}
        </div>
        {away && <button type="button" className="ami-btn ami-multi__jump" onClick={() => { setFollow(true); toEnd(); list.current?.focus(); }}><Icon name="down" size={14} />Newest</button>}
      </div>
      <footer>
        <dl>
          {startedAt !== undefined && <div><dt>Time</dt><dd suppressHydrationWarning>{formatDuration(+(endedAt ?? clock) - +startedAt)}</dd></div>}
          <div><dt>Finished</dt><dd><Roll text={`${through} of ${agents.length}`} /></dd></div>
          {stats.map((s) => <div key={s.label}><dt>{s.icon}{s.label}</dt><dd>{typeof s.value === "string" ? <Roll text={s.value} /> : s.value}</dd></div>)}
        </dl>
        {state === "running"
          ? onStop && <button type="button" className="ami-btn" onClick={onStop}><Icon name="stop" size={14} />Stop</button>
          : onRestart && <button type="button" className="ami-btn" onClick={() => { setFollow(true); onRestart(); }}><Icon name="retry" size={14} />Run again</button>}
      </footer>
    </section>
  );
}

const css = `
.ami-multi { max-width: 480px; }
.ami-multi__state { flex-wrap: nowrap; padding-right: 6px; }
.ami-multi .ami-head > .ami-multi__state { gap: 7px; color: var(--ink); }
.ami-multi__frame { position: relative; }
.ami-multi__list { overflow-y: auto; }
.ami-multi__list:focus-visible { outline-offset: -2px; }
.ami-multi__list > p { padding: 20px 16px; color: var(--muted); }
.ami-multi__list > ul > li { display: grid; grid-template-rows: 1fr; animation: ami-multi-open 280ms var(--ease) backwards; }
.ami-multi__list > ul > li > div { min-height: 0; padding: 4px 0 8px; overflow: hidden; }
.ami-multi__word { display: inline-flex; align-items: center; gap: 7px; }
.ami-multi__mark { display: grid; flex: none; }
.ami-multi li .ami-face { border-color: var(--strong); }
.ami-multi__lead > .ami-icon { transition: transform 260ms var(--ease); }
.ami-multi__lead[aria-expanded="true"] > .ami-icon { transform: rotate(180deg); }
.ami-multi__list > ul > li + li > div { border-top: 1px solid var(--line); }
.ami-multi__lead { display: flex; align-items: center; gap: 10px; width: 100%; padding: 8px 16px; border: 0; background: none; text-align: left; line-height: 1.35; cursor: pointer; }
.ami-multi__lead:hover b { text-decoration: underline; text-underline-offset: 3px; }
.ami-multi__lead:focus-visible { outline-offset: -3px; border-radius: 8px; }
.ami-multi__lead > .ami-icon { color: var(--muted); }
.ami-multi__name { flex: 1; min-width: 0; }
.ami-multi__name > * { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ami-multi__name b { font-weight: 600; }
.ami-multi__name span { color: var(--muted); }
.ami-multi__count { color: var(--muted); font-size: 12px; white-space: nowrap; }
.ami-multi li ul { margin-left: 28px; padding: 0 16px 0 0; }
.ami-multi li li { position: relative; display: flex; align-items: center; gap: 8px; min-height: 30px; padding-left: 24px; white-space: nowrap; }
.ami-multi li li::before { content: ""; position: absolute; left: 0; top: 0; width: 18px; height: 15px; border: solid var(--strong); border-width: 0 0 1px 1px; border-bottom-left-radius: 7px; }
.ami-multi li li:not(:last-child)::after { content: ""; position: absolute; left: 0; top: 0; bottom: 0; border-left: 1px solid var(--strong); }
.ami-multi li li b { flex: 0 1 auto; min-width: 48px; font-weight: 500; overflow: hidden; text-overflow: ellipsis; }
.ami-multi li li b svg { width: 14px; height: 14px; margin-right: 6px; vertical-align: -2px; }
.ami-multi li li > span:last-child { flex: 1 1 0; min-width: 0; color: var(--muted); overflow: hidden; text-overflow: ellipsis; }
.ami-multi li li[data-state="working"] > span:last-child { color: var(--ink); }
.ami-multi__jump { position: absolute; bottom: 10px; left: 50%; transform: translateX(-50%); box-shadow: var(--float); }
.ami-multi > footer { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 10px 16px; border-top: 1px solid var(--line); }
.ami-multi dl { display: flex; flex-wrap: wrap; gap: 6px 22px; min-width: 0; line-height: 1.35; }
.ami-multi dt { display: flex; align-items: center; gap: 4px; color: var(--muted); font-size: 12px; }
.ami-multi dt svg { width: 12px; height: 12px; }
.ami-multi dd { font-weight: 500; white-space: nowrap; }
.ami-multi li li::before, .ami-multi li li::after { animation: ami-multi-line 200ms linear calc(var(--i, 0) * 45ms) backwards; }
.ami-multi [data-calm], .ami-multi li[data-calm]::before, .ami-multi li[data-calm]::after { animation: none !important; }
@keyframes ami-multi-open { from { grid-template-rows: 0fr; opacity: 0; } }
@keyframes ami-multi-line { from { clip-path: inset(0 0 100% 0); } to { clip-path: inset(0); } }
`;
