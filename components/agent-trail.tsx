"use client";

import * as React from "react";

/*
 * Agent Trail: the steps of one task as a quiet line. The current step branches into what the
 * agent does inside it; steps that need a yes show it early. Self-contained; MIT, amami-ui.
 */

export type TrailState = "done" | "running" | "pending" | "waiting" | "failed" | "declined";

export type TrailSubstep = {
  id?: string;
  title: string;
  state?: "done" | "running" | "pending";
  /** A short fact: a file, a diff, a count */
  detail?: string;
};

export type TrailStep = {
  id: string;
  title: string;
  state: TrailState;
  /** How long a done step took: ms, or your own text */
  duration?: number | string;
  /** What a running step does right now, in one word */
  status?: string;
  /** Date.now() when it started, for a live timer */
  startedAt?: number;
  /** Needs a yes before it runs */
  gate?: boolean;
  tool?: { logo: React.ReactNode; name: string };
  substeps?: TrailSubstep[];
  /** What a waiting step asks for */
  ask?: string;
};

export type AgentTrailLabels = {
  title: string; running: string; approval: string; waiting: string; failed: string; declined: string; done: string;
  pending: string; empty: string; untitled: string; earlier: string; more: string; fewer: string; approve: string; decline: string;
};

export type AgentTrailProps = {
  steps: TrailStep[];
  /** The task; without it there is no header */
  title?: string;
  agent?: { name: string; logo?: React.ReactNode };
  /** Steps that show their sub-steps; the running one when left out */
  expanded?: string[];
  onExpandedChange?: (ids: string[]) => void;
  onApprove?: (step: TrailStep) => void;
  onDecline?: (step: TrailStep) => void;
  labels?: Partial<AgentTrailLabels>;
  className?: string;
};

/* amami:shared core mark clock duration panel icon face firm keep motion roll seen */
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

const LABELS: AgentTrailLabels = {
  title: "Steps", running: "Working", approval: "Approval", waiting: "Needs you", failed: "Failed", declined: "Declined", done: "Done",
  pending: "Not started", empty: "No steps yet", untitled: "Untitled step", earlier: "earlier", more: "more", fewer: "Show fewer", approve: "Approve", decline: "Decline",
};
const STATES: Record<TrailState, MarkState> = { done: "done", running: "running", pending: "queued", waiting: "waiting", failed: "failed", declined: "stopped" };

const coarse = "(pointer: coarse)";
/** Rows are taller where people use a finger. */
function useCoarse() {
  return React.useSyncExternalStore(
    (tell) => {
      const query = window.matchMedia?.(coarse);
      query?.addEventListener("change", tell);
      return () => query?.removeEventListener("change", tell);
    },
    () => window.matchMedia?.(coarse).matches ?? false,
    () => false,
  );
}

function Timer({ from }: { from: number }) {
  const now = useClock(true);
  return <span className="ami-trail__time" suppressHydrationWarning>{formatDuration(Math.floor(Math.max(0, now - from) / 1000) * 1000).replace(".0s", "s")}</span>;
}

function Substeps({ step, tall, words, open }: { step: TrailStep; tall: boolean; words: AgentTrailLabels; open: boolean }) {
  const [all, setAll] = React.useState(false);
  const subs = step.substeps ?? [];
  const live = step.state === "running" ? subs.findIndex((s) => s.state === "running") : -1;
  const folds = subs.length > 6;
  const from = !folds || all ? 0 : Math.max(0, Math.min(subs.length - 5, (live < 0 ? subs.length - 1 : live) - 3));
  const to = !folds || all ? subs.length : from + 5;
  type Row = { sub: TrailSubstep; i: number } | { fold: string };
  const rows: Row[] = [
    ...(from > 0 ? [{ fold: `+${from} ${words.earlier}` }] : []),
    ...subs.slice(from, to).map((sub, k) => ({ sub, i: from + k })),
    ...(to < subs.length ? [{ fold: `+${subs.length - to} ${words.more}` }] : []),
    ...(folds && all ? [{ fold: words.fewer }] : []),
  ];
  const high = tall ? 28 : 24;
  const y = (n: number) => 4 + n * high + high / 2;
  const line = (n: number) => `M7 0C7 9 25 5 25 ${y(0)}V${y(n)}`;
  const at = rows.findIndex((r) => "sub" in r && r.i === live);
  return (
    <div className="ami-trail__subs" style={{ "--sub": `${high}px` } as React.CSSProperties}>
      <svg width="34" height={y(rows.length - 1) + high / 2} aria-hidden="true">
        <path d={line(rows.length - 1)} />
        {at >= 0 && open && [0.34, 0.2, 0.08].map((l) => <path key={l} className="ami-trail__light" pathLength={1} d={line(at)} style={{ "--l": l } as React.CSSProperties} />)}
      </svg>
      <ul>
        {rows.map((r, n) => "sub" in r ? (
          <li key={r.sub.id ?? `s${r.i}`} data-state={r.sub.state ?? "done"} data-lit={n === at || undefined} aria-current={r.i === live ? "step" : undefined} className="ami-in" style={{ "--i": n } as React.CSSProperties}>
            <i aria-hidden="true" />
            <span title={r.sub.title} className={r.i === live ? "ami-shimmer" : undefined}>{r.sub.title}</span>
            {/* Long facts keep their end */}
            {r.sub.detail && <span className="ami-trail__fact" title={r.sub.detail}><bdi>{r.sub.detail}</bdi></span>}
          </li>
        ) : (
          <li key={n === 0 ? "earlier" : "later"}><button type="button" onClick={() => setAll(!all)}>{r.fold}</button></li>
        ))}
      </ul>
    </div>
  );
}

export function AgentTrail({ steps, title, agent, expanded, onExpandedChange, onApprove, onDecline, labels, className }: AgentTrailProps) {
  const id = React.useId();
  const root = React.useRef<HTMLElement>(null);
  const tall = useCoarse();
  const words = { ...LABELS, ...labels };
  const [turned, setTurned] = React.useState<Record<string, boolean>>({});
  const [asking, setAsking] = React.useState<string | null>(null);
  const [said, setSaid] = React.useState("");
  const row = tall ? 40 : 32;
  useSeen(root);

  const list = steps.filter((s, i) => steps.findIndex((o) => o.id === s.id) === i);
  const name = (s: TrailStep) => s.title.trim() || words.untitled;
  const isOpen = (s: TrailStep) => !!s.substeps?.length && (expanded ? expanded.includes(s.id) : turned[s.id] ?? s.state === "running");
  const toggle = (s: TrailStep) => {
    const next = !isOpen(s);
    setTurned((t) => ({ ...t, [s.id]: next }));
    onExpandedChange?.([...list.filter((o) => o !== s && isOpen(o)).map((o) => o.id), ...(next ? [s.id] : [])]);
  };

  // Say what finished, failed or waits; and remember which checks are new, so only those draw
  const before = React.useRef<Map<string, TrailState> | null>(null);
  const [fresh, setFresh] = React.useState<Record<string, true>>({});
  const states = list.map((s) => `${s.id}:${s.state}`).join("\n");
  React.useEffect(() => {
    const old = before.current;
    before.current = new Map(list.map((s) => [s.id, s.state]));
    if (!old) return;
    const news = list.filter((s) => old.get(s.id) !== s.state && ["done", "failed", "waiting"].includes(s.state));
    if (!news.length) return;
    setFresh((f) => ({ ...f, ...Object.fromEntries(news.map((s) => [s.id, true as const])) }));
    setSaid(news.map((s) => `${name(s)}: ${words[s.state as "done"]}`).join(". "));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `states` stands for `list`
  }, [states]);

  const keep = useKeepFocus(() => root.current?.querySelector<HTMLElement>("ol"));
  const focus = (key: string) => requestAnimationFrame(() => root.current?.querySelector<HTMLElement>(`[data-act="${key}"]`)?.focus());
  const answer = (step: TrailStep, act?: (s: TrailStep) => void) => { setAsking(null); act?.(step); root.current?.querySelector<HTMLElement>("ol")?.focus(); };

  const done = list.filter((s) => s.state === "done").length;
  return (
    <section ref={root} className={cx("ami ami-panel ami-trail", className)} aria-label={title ?? words.title} style={{ "--row": `${row}px` } as React.CSSProperties} {...keep}>
      <Base />
      <PanelStyle />
      <MotionStyle />
      <style href="ami-trail-1" precedence="ami">{css}</style>
      {title && (
        <header className="ami-head">
          <h3>{title}</h3>
          <span className="ami-head__end ami-trail__who">
            {agent && <span title={agent.name}><Face name={agent.name} logo={agent.logo} /><span>{agent.name}</span></span>}
            <span><span className="ami-sr">{done} of {list.length} steps done</span><span aria-hidden="true"><Roll text={`${done}/${list.length}`} /></span></span>
          </span>
        </header>
      )}
      {!list.length ? <p className="ami-trail__none">{words.empty}</p> : (
        <ol aria-label={title ?? words.title} tabIndex={-1}>
          {list.map((step, i) => {
            const { state } = step;
            const open = isOpen(step);
            const subs = !!step.substeps?.length;
            const gated = step.gate && state === "pending";
            const time = step.duration === undefined ? "" : typeof step.duration === "string" ? step.duration : formatDuration(step.duration).replace(".0s", "s");
            const asks = state === "waiting" && !!(onApprove || onDecline);
            const word = state === "running" ? step.status || words.running : gated ? words.approval : words[state];
            const main = (
              <>
                {step.tool && <span className="ami-trail__tool" aria-hidden="true">{step.tool.logo}</span>}
                <span className="ami-trail__title" title={name(step)}>{name(step)}</span>
                <span className="ami-sr">, {word}{state === "done" && time && `, ${time}`}{step.tool && `, in ${step.tool.name}`}</span>
                {subs && <Icon name={open ? "up" : "down"} size={14} />}
              </>
            );
            return (
              <li key={step.id} data-state={state} data-gate={gated || undefined} data-fresh={fresh[step.id]} aria-current={state === "running" ? "step" : undefined} className="ami-in" style={{ "--i": Math.min(i, 12) } as React.CSSProperties}>
                <span className="ami-trail__rail" aria-hidden="true" />
                <div className="ami-trail__row">
                  <span key={state} className="ami-trail__mark"><Mark state={STATES[state]} /></span>
                  {subs
                    ? <button type="button" className="ami-trail__main" aria-expanded={open} aria-controls={`${id}-${step.id}`} onClick={() => toggle(step)}>{main}</button>
                    : <div className="ami-trail__main">{main}</div>}
                  {asks ? (
                    <button type="button" className="ami-trail__ask" data-act={`ask-${step.id}`} aria-expanded={asking === step.id} aria-label={`${words.waiting}: ${name(step)}`} onClick={() => { const on = asking !== step.id; setAsking(on ? step.id : null); if (on) focus(`yes-${step.id}`); }}>
                      {words.waiting}
                    </button>
                  ) : (
                    <span className="ami-trail__end" aria-hidden="true">
                      {state === "done" ? time : (state !== "pending" || gated) && <span key={word} className={state === "running" ? "ami-trail__live" : "ami-swap"}><span className={state === "running" ? "ami-shimmer" : undefined}>{word}</span></span>}
                      {state === "running" && step.startedAt !== undefined && <Timer from={step.startedAt} />}
                    </span>
                  )}
                </div>
                {asks && (
                  <div className="ami-fold" data-open={asking === step.id || undefined} inert={asking !== step.id}>
                    <div>
                      <div className="ami-trail__answer" role="group" aria-label={name(step)} onKeyDown={(e) => { if (e.key === "Escape") { e.stopPropagation(); setAsking(null); focus(`ask-${step.id}`); } }}>
                        {step.ask && <p>{step.ask}</p>}
                        <div>
                          {onApprove && <button type="button" className="ami-btn" data-kind="primary" data-act={`yes-${step.id}`} {...firm(() => answer(step, onApprove))}>{words.approve}</button>}
                          {onDecline && <button type="button" className="ami-btn" data-act={onApprove ? undefined : `yes-${step.id}`} {...firm(() => answer(step, onDecline))}>{words.decline}</button>}
                        </div>
                      </div>
                    </div>
                  </div>
                )}
                {subs && (
                  <div id={`${id}-${step.id}`} className="ami-fold" data-open={open || undefined} inert={!open}>
                    <div><Substeps step={step} tall={tall} words={words} open={open} /></div>
                  </div>
                )}
              </li>
            );
          })}
        </ol>
      )}
      <span className="ami-sr" role="status">{said}</span>
    </section>
  );
}

const css = `
.ami-trail { container-type: inline-size; max-width: 520px; }
.ami-trail .ami-trail__who { flex-wrap: nowrap; min-width: 0; gap: 12px; padding-right: 6px; color: var(--muted); }
.ami-trail__who > span:first-child:not(:last-child) { display: flex; align-items: center; gap: 7px; min-width: 0; }
.ami-trail__who > span > span:last-child { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ami-trail__who .ami-face { width: 20px; height: 20px; font-size: 11px; }
.ami-trail__none { padding: 18px 16px; color: var(--muted); }
.ami-trail ol { padding: 8px 16px 10px; outline: none; }
.ami-trail ol > li { position: relative; }
.ami-trail__rail { position: absolute; left: 6.25px; top: calc(var(--row) / 2 + 9px); bottom: calc(var(--row) / -2 + 9px); width: 1.5px; background: var(--line); }
.ami-trail__rail::after { content: ""; position: absolute; inset: 0; background: var(--ink); transform: scaleY(0); transform-origin: top; transition: transform 500ms var(--ease); }
.ami-trail li[data-state="done"] > .ami-trail__rail::after { transform: none; }
.ami-trail ol > li:last-child > .ami-trail__rail { display: none; }
.ami-trail__row { display: flex; align-items: center; gap: 10px; height: var(--row); }
.ami-trail__mark { display: grid; flex: none; border-radius: 50%; }
.ami-trail li[data-gate] .ami-trail__mark .ami-mark { color: var(--warn); }
.ami-trail li[data-fresh] .ami-trail__mark { animation: ami-trail-pop 360ms var(--ease); }
.ami-trail li[data-fresh][data-state="done"] .ami-trail__mark path { stroke-dasharray: 9; animation: ami-trail-check 360ms ease-out 140ms backwards; }
.ami-trail__main { display: flex; flex: 1; align-items: center; gap: 7px; min-width: 0; height: 100%; padding: 0; border: 0; border-radius: 6px; background: none; text-align: left; }
button.ami-trail__main { cursor: pointer; }
button.ami-trail__main:focus-visible { outline-offset: -1px; }
.ami-trail__main .ami-icon { color: var(--muted); }
button.ami-trail__main:hover .ami-icon { color: var(--ink); }
.ami-trail__title { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; transition: color 240ms; }
.ami-trail li:is([data-state="pending"], [data-state="declined"]) .ami-trail__title { color: var(--muted); }
.ami-trail li[data-state="declined"] .ami-trail__title { text-decoration: line-through; }
.ami-trail li:is([data-state="running"], [data-state="waiting"]) .ami-trail__title { font-weight: 500; }
.ami-trail__tool { display: grid; place-items: center; flex: none; width: 14px; height: 14px; overflow: hidden; }
.ami-trail li[data-state="pending"] .ami-trail__tool { opacity: 0.5; }
.ami-trail__end { display: flex; flex: none; gap: 8px; max-width: 40%; color: var(--muted); font-size: 12px; white-space: nowrap; }
.ami-trail__end > span:first-child:not(:last-child) { overflow: hidden; text-overflow: ellipsis; }
.ami-trail li[data-state="running"] .ami-trail__live { color: var(--accent); }
.ami-trail li[data-state="failed"] .ami-trail__end { color: var(--bad); }
.ami-trail li[data-gate] .ami-trail__end { color: var(--warn); }
.ami-trail__live { animation: ami-swap 260ms var(--ease) backwards; }
.ami-trail__time { min-width: 24px; text-align: right; }
.ami-trail__ask { flex: none; min-height: 24px; padding: 0 9px; border: 1px solid var(--warn); border-radius: 6px; background: var(--surface); color: var(--warn); font-size: 12px; font-weight: 500; cursor: pointer; }
.ami-trail__ask:hover { background: var(--fill); }
.ami-trail__answer { padding: 4px 2px 12px 24px; }
.ami-trail__answer p { margin-bottom: 10px; color: var(--body); overflow-wrap: anywhere; }
.ami-trail__answer > div { display: flex; flex-wrap: wrap; gap: 8px; }
.ami-trail__subs { position: relative; padding: 4px 0 6px; }
.ami-trail__subs svg { position: absolute; top: 0; left: 0; fill: none; overflow: visible; }
.ami-trail__subs path { stroke: var(--strong); stroke-width: 1.5; }
.ami-trail__subs path.ami-trail__light { stroke: var(--accent); stroke-width: 2; stroke-linecap: round; stroke-dasharray: var(--l) 3; stroke-opacity: 0.4; animation: ami-trail-light 2.4s cubic-bezier(0.5, 0, 0.3, 1) infinite; }
.ami-trail__subs li { display: flex; align-items: center; gap: 10px; height: var(--sub); padding-left: 38px; color: var(--body); font-size: 13px; }
.ami-trail__subs li > i { position: absolute; left: 21.5px; width: 7px; height: 7px; border: 1.5px solid var(--strong); border-radius: 50%; background: var(--strong); box-shadow: 0 0 0 2px var(--surface); }
.ami-trail__subs li[data-state="pending"] > i { background: var(--surface); }
.ami-trail__subs li[data-state="pending"] { color: var(--muted); }
.ami-trail__subs li[data-state="running"] > i { border-color: var(--accent); background: var(--accent); }
.ami-trail__subs li[data-lit] { color: var(--ink); }
.ami-trail__subs li[data-lit] > i::after { content: ""; position: absolute; inset: -1.5px; border: 1.5px solid var(--accent); border-radius: 50%; opacity: 0; animation: ami-trail-ring 2.4s linear infinite; }
.ami-trail__subs li > span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ami-trail__subs .ami-trail__fact { flex: none; max-width: 40%; margin-left: auto; color: var(--muted); font-size: 12px; direction: rtl; }
.ami-trail__subs button { padding: 0 4px; margin-left: -4px; border: 0; border-radius: 4px; background: none; color: var(--muted); cursor: pointer; }
.ami-trail__subs button:hover { color: var(--ink); }
@container (max-width: 340px) { .ami-trail__who .ami-face + span { position: absolute; width: 1px; height: 1px; clip-path: inset(50%); } }
@keyframes ami-trail-pop { from { transform: scale(0.4); } 60% { transform: scale(1.18); } }
@keyframes ami-trail-check { from { stroke-dashoffset: 9; } to { stroke-dashoffset: 0; } }
@keyframes ami-trail-light { 0% { stroke-dashoffset: var(--l); } 55% { stroke-dashoffset: calc(var(--l) - 1); stroke-opacity: 0.4; } 68%, 100% { stroke-dashoffset: calc(var(--l) - 1); stroke-opacity: 0; } }
@keyframes ami-trail-ring { 0%, 52% { opacity: 0; transform: none; } 56% { opacity: 0.8; } 80%, 100% { opacity: 0; transform: scale(2.4); } }
@media (prefers-reduced-motion: reduce) { .ami-trail__subs path.ami-trail__light { display: none; } }
`;
