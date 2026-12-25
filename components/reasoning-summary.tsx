"use client";

import * as React from "react";

/*
 * Reasoning Summary: where the time behind one answer went. A bar with one segment per step,
 * the kinds of work, the models and the sources. Self-contained; MIT, amami-ui.
 */

export type ReasonStep = {
  id: string;
  /** "search", "read", "analyze", "code", "test", "write", or one of your own from `kinds` */
  kind: string;
  label?: string;
  /** Id of the model that did it */
  model?: string;
  /** How long it took. Leave it out on a running step and it counts on its own. */
  ms?: number;
  running?: boolean;
};

export type ReasonModel = {
  id: string;
  name: string;
  logo?: React.ReactNode;
  effort?: "low" | "medium" | "high" | "max";
  role?: string;
  provider?: string;
  tokens?: { input?: number; output?: number };
  /** Dollars */
  cost?: number;
  /** Why it was picked */
  note?: string;
};

export type ReasonSource = { name: string; detail?: string; href?: string; logo?: React.ReactNode };
export type ReasonKind = { label: string; color: string; icon?: React.ReactNode };

export type ReasoningSummaryProps = {
  steps: ReasonStep[];
  models?: ReasonModel[];
  sources?: ReasonSource[];
  /** When there were more than you pass */
  sourceCount?: number;
  running?: boolean;
  /** How long it will likely take, in ms; the empty track shows what is left */
  estimate?: number;
  /** Your own kinds, or changes to the built-in ones */
  kinds?: Record<string, ReasonKind>;
  /** Steps are open from the start */
  defaultOpen?: boolean;
  className?: string;
};

/* amami:shared core mark clock duration series motion seen roll morph panel icon */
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

// Six colours for telling things apart (agents, models, series). Fixed order, checked for
// colour-blind separation in both themes. Fills and lines only: text stays in --ink or --muted.
const seriesCss = `
.ami { --c1: #0070f3; --c2: #008573; --c3: #d98200; --c4: #eb367f; --c5: #7928ca; --c6: #5f8f00; --c0: #8f8f8f; }
:is(.dark, [data-theme="dark"]) .ami { --c1: #3291ff; --c2: #0f9482; --c3: #d98a1a; --c4: #eb367f; --c5: #9d5bd2; --c6: #7da32b; --c0: #7d7d7d; }
`;

function SeriesStyle() {
  return <style href="ami-series-2" precedence="ami-base">{seriesCss}</style>;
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

/** Grows and shrinks the element smoothly when its content changes height. */
function useMorph(ref: React.RefObject<HTMLElement | null>, ms = 300) {
  const last = React.useRef<{ height: number; width: number } | null>(null);
  const running = React.useRef<Animation | null>(null);
  React.useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const seen = running.current?.playState === "running" ? el.offsetHeight : last.current?.height;
    running.current?.cancel();
    const next = { height: el.offsetHeight, width: el.offsetWidth };
    const still = !window.matchMedia || window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!still && seen !== undefined && last.current?.width === next.width && Math.abs(seen - next.height) > 1 && el.animate) {
      running.current = el.animate(
        [{ height: `${seen}px`, overflow: "clip" }, { height: `${next.height}px`, overflow: "clip" }],
        { duration: ms, easing: "cubic-bezier(0.2, 0.8, 0.2, 1)" },
      );
    }
    last.current = next;
  });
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
/* amami:end */

const KINDS: Record<string, ReasonKind> = {
  search: { label: "Searching", color: "var(--c1)" }, read: { label: "Reading", color: "var(--c6)" },
  analyze: { label: "Analyzing", color: "var(--c5)" }, code: { label: "Coding", color: "var(--c2)" },
  test: { label: "Testing", color: "var(--c3)" }, write: { label: "Writing", color: "var(--c4)" },
};
const EFFORTS = ["low", "medium", "high", "max"];
const own = <T,>(map: Record<string, T> | undefined, key: string) => (map && Object.hasOwn(map, key) ? map[key] : undefined);
const plural = (n: number, word: string) => `${n.toLocaleString("en-US")} ${word}${n === 1 ? "" : "s"}`;
const dollars = (n: number) => `$${n.toFixed(n < 0.1 ? 3 : 2)}`;

/** Arrow keys inside a group with one tab stop. */
function walk(e: React.KeyboardEvent<HTMLElement>, columns: number) {
  const items = [...e.currentTarget.querySelectorAll<HTMLElement>("[data-walk]")];
  const at = items.indexOf(e.target as HTMLElement);
  const to = { ArrowRight: at + 1, ArrowLeft: at - 1, ArrowDown: at + columns, ArrowUp: at - columns, Home: 0, End: items.length - 1 }[e.key];
  if (at < 0 || to === undefined) return;
  e.preventDefault();
  items[to]?.focus();
}

type Lit = { by: "kind" | "model" | "id"; is: string } | null;

export function ReasoningSummary({
  steps, models = [], sources = [], sourceCount, running = false, estimate, kinds, defaultOpen = false, className,
}: ReasoningSummaryProps) {
  const id = React.useId();
  const [open, setOpen] = React.useState<string | null>(defaultOpen ? "steps" : null);
  const [over, setOver] = React.useState<Lit>(null);
  const [pinned, setPinned] = React.useState<Lit>(null);
  const [stops, setStops] = React.useState({ kind: 0, model: 0 });
  const [since, setSince] = React.useState<Record<string, number>>({});
  const root = React.useRef<HTMLElement>(null);
  const time = React.useRef<HTMLDivElement>(null);
  useSeen(root);
  useMorph(time);
  const live = running || steps.some((s) => s.running);
  const now = useClock(live, 200);

  const counting = steps.filter((s) => s.running && s.ms === undefined).map((s) => s.id).join("\n");
  React.useEffect(() => {
    if (!counting) return;
    setSince((old) => Object.fromEntries(counting.split("\n").map((s) => [s, own(old, s) ?? Date.now()])));
  }, [counting]);
  const msOf = (s: ReasonStep) => {
    const ms = s.ms ?? (s.running && own(since, s.id) ? now - since[s.id] : 0);
    return Number.isFinite(ms) ? Math.max(0, ms) : 0;
  };
  const kindOf = (k: string): ReasonKind => own(kinds, k) ?? own(KINDS, k) ?? { label: k || "Other", color: "var(--c0)" };
  const sum = (list: ReasonStep[]) => list.reduce((n, s) => n + msOf(s), 0);

  const total = sum(steps);
  const rest = live && estimate ? Math.max(0, estimate - total) : 0;
  const used = [...new Set(steps.map((s) => s.kind))];
  const lit = over ?? pinned;
  const match = (s: ReasonStep) => !lit || s[lit.by] === lit.is;
  const point = (next: Lit) => ({ onPointerEnter: () => setOver(next), onPointerLeave: () => setOver(null), onFocus: () => setOver(next), onBlur: () => setOver(null) });
  const count = Math.max(sourceCount ?? 0, sources.length);
  const toggle = (key: string) => setOpen(open === key ? null : key);
  const named = `${live ? "Reasoning for" : "Reasoned for"} ${formatDuration(total)}`;

  return (
    <section
      ref={root} className={cx("ami ami-reason ami-panel", className)} aria-label="Reasoning summary"
      onKeyDown={(e) => {
        if (e.key !== "Escape" || !open) return;
        e.stopPropagation();
        e.currentTarget.querySelector<HTMLElement>('[aria-expanded="true"]')?.focus();
        setOpen(null);
      }}
    >
      <Base />
      <SeriesStyle />
      <PanelStyle />
      <MotionStyle />
      <style href="ami-reason-1" precedence="ami">{css}</style>
      <header>
        {live && <Mark state="running" />}
        <h3 key={live ? "on" : "off"} className={live ? undefined : "ami-swap"} suppressHydrationWarning>
          <span className={live ? "ami-shimmer" : undefined}>{live ? "Reasoning" : "Reasoned"}</span> for {live ? formatDuration(total) : <Roll text={formatDuration(total)} />}
        </h3>
        <span>{plural(steps.length, "step")}{models.length > 0 && `, ${plural(models.length, "model")}`}</span>
      </header>
      {steps.length ? (
        <div ref={time} className="ami-reason__time">
          <div className="ami-reason__bar" role="img" aria-label={`Time by kind: ${used.map((k) => `${kindOf(k).label} ${formatDuration(sum(steps.filter((s) => s.kind === k)))}`).join(", ")}`}>
            {steps.map((s) => (
              <i
                key={s.id} data-dim={!match(s) || undefined} data-live={(s.running && live) || undefined} title={`${s.label ?? kindOf(s.kind).label}, ${formatDuration(msOf(s))}`}
                style={{ flexGrow: msOf(s) || 0.001, background: kindOf(s.kind).color }} onPointerEnter={() => setOver({ by: "id", is: s.id })} onPointerLeave={() => setOver(null)}
              />
            ))}
            {rest > 0 && <i data-rest="" style={{ flexGrow: rest }} />}
          </div>
          <div className="ami-reason__kinds" role="group" aria-label="Kinds of work" onKeyDown={(e) => walk(e, 2)}>
            {used.map((k, i) => {
              const kind = kindOf(k);
              const on = pinned?.by === "kind" && pinned.is === k;
              return (
                <button
                  key={k} type="button" className="ami-in" style={{ "--i": i } as React.CSSProperties} data-walk="" tabIndex={Math.min(stops.kind, used.length - 1) === i ? 0 : -1} aria-pressed={on}
                  {...point({ by: "kind", is: k })} onFocus={() => { setOver({ by: "kind", is: k }); setStops((s) => ({ ...s, kind: i })); }}
                  onClick={() => setPinned(on ? null : { by: "kind", is: k })}
                >
                  <i style={{ background: kind.color }} />{kind.icon}<span title={kind.label}>{kind.label}</span>
                  <span suppressHydrationWarning>{formatDuration(sum(steps.filter((s) => s.kind === k)))}</span>
                </button>
              );
            })}
          </div>
        </div>
      ) : <p className="ami-reason__empty">{running ? "Getting started." : "Steps will appear here."}</p>}
      {models.length > 0 && (
        <ul className="ami-reason__models" aria-label="Models" onKeyDown={(e) => walk(e, 1)}>
          {models.map((m, i) => {
            const key = `model:${m.id}`;
            const facts = [
              m.provider && ["Made by", m.provider],
              m.tokens?.input !== undefined && ["Read", `${m.tokens.input.toLocaleString("en-US")} tokens`],
              m.tokens?.output !== undefined && ["Wrote", `${m.tokens.output.toLocaleString("en-US")} tokens`],
              m.cost !== undefined && ["Cost", dollars(m.cost)],
            ].filter((x): x is string[] => !!x);
            return (
              <li key={m.id} className="ami-in" style={{ "--i": used.length + i } as React.CSSProperties}>
                <button
                  type="button" data-walk="" tabIndex={Math.min(stops.model, models.length - 1) === i ? 0 : -1} aria-expanded={open === key} aria-controls={`${id}-${m.id}`}
                  {...point({ by: "model", is: m.id })} onFocus={() => { setOver({ by: "model", is: m.id }); setStops((s) => ({ ...s, model: i })); }} onClick={() => toggle(key)}
                >
                  <span className="ami-reason__logo" aria-hidden="true">{m.logo ?? [...m.name.trim()][0]?.toUpperCase() ?? "?"}</span>
                  <b title={m.name}>{m.name}</b>
                  <span className="ami-reason__role">{m.role}</span>
                  {m.effort && (
                    <span className="ami-reason__effort" title={`${m.effort} effort`}>
                      {EFFORTS.map((e, n) => <i key={e} data-on={n <= EFFORTS.indexOf(m.effort!) || undefined} style={{ height: 4 + n * 2.5 }} />)}
                      <span className="ami-sr">{m.effort} effort, </span>
                    </span>
                  )}
                  <span className="ami-reason__ms" suppressHydrationWarning>{formatDuration(sum(steps.filter((s) => s.model === m.id)))}</span>
                </button>
                <div id={`${id}-${m.id}`} className="ami-fold" data-open={open === key || undefined} inert={open !== key}>
                  <div>
                    <div className="ami-reason__facts">
                      {m.note && <p>{m.note}</p>}
                      {facts.length > 0 && <dl>{facts.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>}
                      {!m.note && !facts.length && <p>No details were recorded.</p>}
                    </div>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
      {(count > 0 || steps.length > 0) && (
        <footer>
          <div>
            {steps.length > 0 && <button type="button" className="ami-btn" data-kind="quiet" aria-expanded={open === "steps"} aria-controls={`${id}-steps`} onClick={() => toggle("steps")}>{plural(steps.length, "step")}<Icon name={open === "steps" ? "up" : "down"} size={14} /></button>}
            {count > 0 && <button type="button" className="ami-btn" data-kind="quiet" aria-expanded={open === "sources"} aria-controls={`${id}-sources`} onClick={() => toggle("sources")}>{plural(count, "source")}<Icon name={open === "sources" ? "up" : "down"} size={14} /></button>}
          </div>
          <div id={`${id}-steps`} className="ami-fold" data-open={open === "steps" || undefined} inert={open !== "steps"}>
            <ol>
              {steps.map((s) => (
                <li key={s.id} data-off={!match(s) || undefined}>
                  <i style={{ background: kindOf(s.kind).color }} /><span>{s.label ?? kindOf(s.kind).label}</span><span suppressHydrationWarning>{formatDuration(msOf(s))}</span>
                </li>
              ))}
            </ol>
          </div>
          <div id={`${id}-sources`} className="ami-fold" data-open={open === "sources" || undefined} inert={open !== "sources"}>
            <ul>
              {sources.map((s, i) => (
                <li key={i}>
                  <span className="ami-reason__logo" aria-hidden="true">{s.logo ?? [...s.name.trim()][0]?.toUpperCase() ?? "?"}</span>
                  <span>{s.href ? <a href={s.href} target="_blank" rel="noreferrer">{s.name}</a> : s.name}{s.detail && <small>{s.detail}</small>}</span>
                </li>
              ))}
              {count > sources.length && <li className="ami-reason__more">{sources.length ? `${(count - sources.length).toLocaleString("en-US")} more not listed` : "The sources were not listed."}</li>}
            </ul>
          </div>
        </footer>
      )}
      <span role="status" className="ami-sr">{live ? "Reasoning" : steps.length > 0 && `${named}, ${plural(steps.length, "step")}`}</span>
    </section>
  );
}

const css = `
.ami-reason { container-type: inline-size; max-width: 480px; }
.ami-reason > header { display: flex; flex-wrap: wrap; align-items: center; gap: 0 8px; padding: 14px 16px 0; }
.ami-reason h3 > span:first-child { display: inline-block; }
.ami-reason h3 { font-size: 14px; font-weight: 600; letter-spacing: -0.02em; }
.ami-reason > header > span:last-child { margin-left: auto; color: var(--muted); }
.ami-reason__empty { padding: 6px 16px 16px; color: var(--muted); }
.ami-reason__time { padding: 12px 16px; }
.ami-reason__bar { display: flex; gap: 2px; height: 12px; border-radius: 3px; overflow: hidden; }
.ami-reason__bar i { position: relative; flex: 1 1 0; min-width: 2px; overflow: hidden; transition: opacity 160ms, flex-grow 220ms linear; animation: ami-reason-open 700ms var(--ease) backwards; }
[data-unseen] .ami-reason__bar i { animation-play-state: paused; }
.ami-reason__bar i[data-live]::after { content: ""; position: absolute; inset: 0; background: linear-gradient(90deg, transparent, var(--surface), transparent); opacity: 0.45; transform: translateX(-100%); animation: ami-sheen 1.4s ease-in-out infinite; }
@keyframes ami-reason-open { from { flex-grow: 0; min-width: 0; } }
.ami-reason__bar i[data-dim] { opacity: 0.22; }
.ami-reason__bar i[data-rest] { background: var(--fill); }
.ami-reason__kinds { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0; margin: 8px -6px 0; }
.ami-reason__kinds button { display: flex; align-items: center; gap: 6px; min-width: 0; min-height: 30px; padding: 0 6px; border: 0; border-radius: 6px; background: none; text-align: left; cursor: pointer; transition: background-color 160ms; }
.ami-reason__kinds button:is(:hover, [aria-pressed="true"]) { background: var(--fill); }
.ami-reason__kinds i, .ami-reason ol i { flex: none; width: 8px; height: 8px; border-radius: 2px; }
.ami-reason__kinds span:nth-of-type(1) { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ami-reason__kinds span:last-child { margin-left: auto; color: var(--muted); }
.ami-reason__models { border-top: 1px solid var(--line); }
.ami-reason__models > li + li { border-top: 1px solid var(--line); }
.ami-reason__models button { display: flex; align-items: center; gap: 10px; width: 100%; min-height: 44px; padding: 6px 16px; border: 0; background: none; text-align: left; cursor: pointer; }
.ami-reason__models button:hover { background: var(--bg); }
.ami-reason__models button:focus-visible { outline-offset: -3px; }
.ami-reason__logo { display: grid; place-items: center; flex: none; width: 22px; height: 22px; border: 1px solid var(--line); border-radius: 6px; font-size: 12px; font-weight: 500; overflow: hidden; }
.ami-reason__models b { overflow: hidden; font-weight: 500; text-overflow: ellipsis; white-space: nowrap; }
.ami-reason__role { flex: 1 1 0; min-width: 0; overflow: hidden; color: var(--muted); text-overflow: ellipsis; white-space: nowrap; }
.ami-reason__effort { display: flex; align-items: flex-end; gap: 2px; flex: none; }
.ami-reason ol li { transition: color 160ms; }
.ami-reason__effort i { width: 3px; border-radius: 1px; background: var(--strong); }
.ami-reason__effort i[data-on] { background: var(--ink); }
.ami-reason__ms { min-width: 38px; text-align: right; }
.ami-reason__facts { display: grid; gap: 8px; padding: 0 16px 14px 48px; color: var(--body); }
.ami-reason dl { display: grid; grid-template-columns: repeat(auto-fit, minmax(96px, 1fr)); gap: 8px 16px; }
.ami-reason dt { color: var(--muted); font-size: 12px; }
.ami-reason dd { color: var(--ink); }
.ami-reason > footer { border-top: 1px solid var(--line); }
.ami-reason > footer > div:first-child { display: flex; flex-wrap: wrap; gap: 4px; padding: 6px 8px; }
.ami-reason > footer .ami-btn { padding: 0 8px; font-weight: 400; }
.ami-reason > footer .ami-icon { color: var(--muted); }
.ami-reason > footer li { display: flex; align-items: flex-start; gap: 10px; padding: 5px 16px; }
.ami-reason > footer li:last-child { margin-bottom: 10px; }
.ami-reason ol li > i { margin-top: 6px; }
.ami-reason ol li > span { min-width: 0; overflow-wrap: anywhere; }
.ami-reason ol li[data-off] { color: var(--muted); }
.ami-reason ol li > span:last-child { flex: none; margin-left: auto; color: var(--muted); }
.ami-reason small { display: block; color: var(--muted); font-size: 12px; }
.ami-reason a { color: inherit; text-decoration: underline; text-decoration-color: var(--strong); text-underline-offset: 3px; }
.ami-reason a:hover { text-decoration-color: currentColor; }
.ami-reason__more { color: var(--muted); }
@container (max-width: 350px) { .ami-reason__role { visibility: hidden; } }
@media (pointer: coarse) { .ami-reason__kinds button { min-height: 40px; } }
`;
