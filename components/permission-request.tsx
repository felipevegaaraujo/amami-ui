"use client";

import * as React from "react";

/*
 * Permission Request: an agent asks for one right. Who, what will happen, and for how long;
 * then it folds into a line you can take back. Self-contained; MIT, amami-ui.
 */

export type PermissionScope = "once" | "timed" | "always";
export type PermissionRisk = "safe" | "risky" | "destructive";
export type PermissionDecision = { allow: boolean; scope: PermissionScope; at: number; until?: number };
export type PermissionPreview = { id: string; label: string; meta?: string; icon?: React.ReactNode };

export type PermissionRequestProps = {
  agent: { name: string; model?: string; avatar?: React.ReactNode };
  /** Read after "wants to", e.g. "push to main" */
  action: string;
  target?: string;
  toolIcon?: React.ReactNode;
  /** Destructive rights can't be given for always */
  risk?: PermissionRisk;
  reason?: string;
  /** Exactly what will happen: files, recipients, amounts */
  preview?: PermissionPreview[];
  previewTitle?: string;
  previewLimit?: number;
  scopes?: PermissionScope[];
  scope?: PermissionScope;
  defaultScope?: PermissionScope;
  onScopeChange?: (scope: PermissionScope) => void;
  /** Minutes a timed grant holds */
  duration?: number;
  decision?: PermissionDecision | null;
  defaultDecision?: PermissionDecision | null;
  /** null means not allowed, ask again. Return a promise to lock the card; a rejection changes nothing */
  onDecisionChange?: (decision: PermissionDecision | null) => void | Promise<unknown>;
  now?: number;
  className?: string;
};

/* amami:shared core mark clock controlled panel icon face act firm keep motion seen morph */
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
/* amami:end */

const ALL: PermissionScope[] = ["once", "timed", "always"];
const span = (minutes: number) => {
  const [n, unit] = minutes >= 1440 && minutes % 1440 === 0 ? [minutes / 1440, "day"] : minutes >= 60 && minutes % 60 === 0 ? [minutes / 60, "hour"] : [minutes, "minute"];
  return `${n} ${unit}${n === 1 ? "" : "s"}`;
};
const left = (ms: number) => {
  const m = Math.ceil(ms / 60_000);
  return m >= 60 ? `${Math.floor(m / 60)}h${m % 60 ? ` ${m % 60}m` : ""} left` : m > 1 ? `${m}m left` : `${Math.ceil(ms / 1000)}s left`;
};

export function PermissionRequest({
  agent, action, target, toolIcon, risk = "risky", reason, preview = [], previewTitle = "What will happen", previewLimit = 3,
  scopes = ALL, scope, defaultScope = "once", onScopeChange, duration = 60, decision, defaultDecision = null, onDecisionChange, now, className,
}: PermissionRequestProps) {
  const id = React.useId();
  const root = React.useRef<HTMLDivElement>(null);
  const [inner, setInner] = React.useState(defaultDecision);
  const [chosen, setChosen] = useControlled(scope, defaultScope, onScopeChange);
  const [all, setAll] = React.useState(false);
  const { busy, failed, run } = useAct();
  useSeen(root);
  useMorph(root);
  const made = decision === undefined ? inner : decision;
  const clock = useClock(now === undefined && !!made?.allow && made.until !== undefined);
  const time = now ?? clock;

  const offered = ALL.filter((s) => scopes.includes(s) && !(risk === "destructive" && s === "always"));
  const how = offered.includes(chosen) ? chosen : offered[0] ?? "once";
  const words: Record<PermissionScope, string> = { once: "once", timed: `for ${span(duration)}`, always: "always" };
  const names: Record<PermissionScope, string> = { once: "Once", timed: `For ${span(duration)}`, always: "Always" };
  const title = `${agent.name} wants to ${action}`;
  const expired = !!made?.allow && made.until !== undefined && time >= made.until;
  const rows = all ? preview : preview.slice(0, previewLimit);
  const more = preview.length - rows.length;
  const off = busy !== null;

  const keep = useKeepFocus(() => root.current?.querySelector<HTMLElement>("[data-next]"));
  const decide = (next: PermissionDecision | null) =>
    void run(next ? (next.allow ? "allow" : "deny") : "undo", () => onDecisionChange?.(next), () => setInner(next));
  const answer = (allow: boolean) => {
    const at = now ?? Date.now();
    decide({ allow, scope: how, at, ...(allow && how === "timed" && { until: at + duration * 60_000 }) });
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (off || e.repeat || e.defaultPrevented) return;
    const target = e.target as HTMLElement;
    if (e.key === "Escape") {
      e.preventDefault();
      answer(false);
    } else if (e.key === "Enter" && risk !== "destructive" && (target === e.currentTarget || target.getAttribute("role") === "radio")) {
      // Other buttons keep their own Enter; a destructive right needs the Allow button itself
      e.preventDefault();
      answer(true);
    }
  };
  const onRadioKey = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const by = { ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1 }[e.key];
    if (!by || off) return;
    e.preventDefault();
    const next = (offered.indexOf(how) + by + offered.length) % offered.length;
    setChosen(offered[next]);
    e.currentTarget.querySelectorAll<HTMLElement>("[role=radio]")[next]?.focus();
  };

  const word = !made ? "" : !made.allow ? "Denied" : expired ? "Expired" : made.scope === "timed" && made.until !== undefined ? `Allowed for ${span(Math.max(1, Math.round((made.until - made.at) / 60_000)))}` : `Allowed ${made.scope === "always" ? "always" : "once"}`;
  const error = failed && (
    <p className="ami-permission__error" role="alert">
      {failed === "undo" ? "That didn't go through. The permission is unchanged." : "Your answer didn't go through. Nothing is allowed yet, so try again."}
    </p>
  );

  return (
    <div ref={root} className={cx("ami ami-panel ami-permission", className)} {...keep}>
      <Base />
      <PanelStyle />
      <MotionStyle />
      <style href="ami-permission-2" precedence="ami">{css}</style>
      {made ? (
        <>
          <div className="ami-permission__done">
            <span key={word} className="ami-permission__pop"><Mark state={made.allow && !expired ? "done" : "stopped"} /></span>
            <div>
              <b>{word}</b>
              {made.allow && !expired && made.until !== undefined && <span suppressHydrationWarning>{left(made.until - time)}</span>}
              <p>{agent.name}, {action}{target && ` on ${target}`}</p>
            </div>
            <button type="button" className="ami-btn" data-next aria-disabled={off} {...firm(() => decide(null))}>
              {off && <Mark state="running" />}{!made.allow ? "Change" : expired ? "Ask again" : "Revoke"}
            </button>
            {made.allow && !expired && made.until !== undefined && (
              <i className="ami-permission__drain" aria-hidden="true" suppressHydrationWarning style={{ transform: `scaleX(${Math.min(1, Math.max(0, (made.until - time) / Math.max(1, made.until - made.at)))})` }} />
            )}
          </div>
          {error}
        </>
      ) : (
        <div role="dialog" aria-labelledby={`${id}-title`} aria-describedby={reason ? `${id}-reason` : undefined} aria-busy={off || undefined} tabIndex={-1} onKeyDown={onKeyDown}>
          <div className="ami-permission__top">
            <Face name={agent.name} logo={agent.avatar} />
            <div>
              <h3 id={`${id}-title`}>{title}</h3>
              {(target || agent.model) && (
                <p>
                  {target && <span>{toolIcon && <i aria-hidden="true">{toolIcon}</i>}{target}</span>}
                  {agent.model && <span>{agent.model}</span>}
                </p>
              )}
            </div>
            {risk !== "safe" && <span className="ami-permission__risk" data-risk={risk}><Icon name="warn" size={13} />{risk === "risky" ? "Risky" : "Destructive"}</span>}
          </div>
          {reason && <p id={`${id}-reason`} className="ami-permission__reason">{reason}</p>}
          {preview.length > 0 && (
            <div className="ami-permission__preview">
              <h4>{previewTitle}</h4>
              <ul>
                {rows.map((p, i) => (
                  <li key={p.id} className="ami-in" style={{ "--i": 1 + (i < previewLimit ? i : i - previewLimit) } as React.CSSProperties}>{p.icon && <i aria-hidden="true">{p.icon}</i>}<span>{p.label}</span>{p.meta && <small>{p.meta}</small>}</li>
                ))}
              </ul>
              {more > 0 && <button type="button" onClick={() => setAll(true)}>{more} more</button>}
            </div>
          )}
          {offered.length > 1 && (
            <div className="ami-permission__scope">
              <span id={`${id}-scope`}>Allow it</span>
              <div role="radiogroup" aria-labelledby={`${id}-scope`} className="ami-seg" onKeyDown={onRadioKey}>
                {offered.map((s) => (
                  <button key={s} type="button" role="radio" aria-checked={how === s} aria-disabled={off} tabIndex={how === s ? 0 : -1} onClick={() => !off && setChosen(s)}>{names[s]}</button>
                ))}
              </div>
            </div>
          )}
          {error}
          <footer>
            <button type="button" className="ami-btn" data-next aria-keyshortcuts="Escape" aria-disabled={off} {...firm(() => answer(false))}>{busy === "deny" && <Mark state="running" />}Deny</button>
            <button type="button" className="ami-btn" data-kind="primary" data-risk={risk} aria-disabled={off} {...firm(() => answer(true))}>
              {busy === "allow" && <Mark state="running" />}<span>Allow <span key={how} className="ami-permission__how ami-swap">{words[how]}</span></span>
            </button>
          </footer>
        </div>
      )}
      <span className="ami-sr" role="status">{word && `${word}: ${agent.name}, ${action}`}</span>
    </div>
  );
}

const css = `
.ami-permission { container-type: inline-size; max-width: 440px; }
.ami-permission [role="dialog"]:focus-visible { outline-offset: -2px; border-radius: 11px; }
.ami-permission__top { display: flex; flex-wrap: wrap; align-items: flex-start; gap: 4px 11px; padding: 14px 16px 0; }
.ami-permission__how { display: inline-block; }
.ami-permission__top > div { flex: 1 1 160px; min-width: 0; }
.ami-permission h3 { font-size: 14px; font-weight: 600; letter-spacing: -0.02em; overflow-wrap: anywhere; }
.ami-permission__top p { display: flex; flex-wrap: wrap; gap: 0 12px; color: var(--muted); font-size: 12px; overflow-wrap: anywhere; }
.ami-permission__top p > span { display: inline-flex; align-items: center; gap: 5px; min-width: 0; }
.ami-permission i { flex: none; display: grid; place-items: center; width: 14px; height: 14px; font-style: normal; }
.ami-permission__risk { display: inline-flex; align-items: center; gap: 5px; color: var(--warn); font-size: 12px; line-height: 20px; }
.ami-permission__risk[data-risk="destructive"] { color: var(--bad); }
.ami-permission__reason { padding: 10px 16px 0; color: var(--body); overflow-wrap: anywhere; }
.ami-permission__preview { margin: 14px 16px 0; padding-top: 10px; border-top: 1px solid var(--line); }
.ami-permission h4 { margin-bottom: 3px; font-size: 12px; font-weight: 500; }
.ami-permission__preview li { display: flex; align-items: center; gap: 9px; padding: 4px 0; }
.ami-permission__preview li span { flex: 1; min-width: 0; overflow-wrap: anywhere; }
.ami-permission__preview li small { flex: none; color: var(--muted); font-size: 12px; }
.ami-permission__preview button { padding: 4px 0; border: 0; background: none; color: var(--accent); cursor: pointer; }
.ami-permission__scope { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 6px 12px; padding: 14px 16px 0; }
.ami-permission__scope > span { color: var(--muted); }
.ami-permission__error { padding: 12px 16px 0; color: var(--bad); }
.ami-permission__done + .ami-permission__error { padding: 0 16px 12px; }
.ami-permission footer { display: flex; justify-content: flex-end; gap: 8px; margin-top: 14px; padding: 10px 12px; border-top: 1px solid var(--line); }
.ami-permission .ami-btn[data-risk="destructive"] { border-color: var(--bad); background: var(--surface); color: var(--bad); }
.ami-permission .ami-btn[data-risk="destructive"]:hover { background: var(--fill); }
.ami-permission__done { position: relative; display: flex; align-items: flex-start; gap: 10px; padding: 11px 12px 11px 16px; animation: ami-permission-in 200ms; }
.ami-permission__pop { display: flex; margin-top: 3px; animation: ami-permission-pop 320ms var(--ease) 80ms backwards; }
.ami-permission .ami-permission__drain { position: absolute; inset: auto 0 0; display: block; width: auto; height: 2px; background: var(--accent); transform-origin: left; transition: transform 1s linear; }
.ami-permission__done > div { flex: 1; min-width: 0; }
.ami-permission__done b { margin-right: 10px; font-weight: 500; }
.ami-permission__done span, .ami-permission__done p { color: var(--muted); font-size: 12px; overflow-wrap: anywhere; }
@keyframes ami-permission-in { from { opacity: 0; } }
@keyframes ami-permission-pop { 0% { transform: scale(0); } 60% { transform: scale(1.18); } }
@container (max-width: 340px) {
  .ami-permission footer .ami-btn { flex: 1 1 auto; }
  .ami-permission__scope .ami-seg { width: 100%; }
  .ami-permission__scope .ami-seg button { flex: 1 1 auto; padding: 0 6px; }
}
`;
