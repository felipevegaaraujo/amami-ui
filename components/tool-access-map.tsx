"use client";

import * as React from "react";

/*
 * Tool Access Map: one agent, every tool of the run around it, and lines that say which it can
 * reach and which it used. Open a tool to read its calls and replay one. Self-contained; MIT, amami-ui.
 */

export type AccessTool = { id: string; name: string; icon?: React.ReactNode; description?: string };
export type ToolCall = {
  id: string;
  status: "running" | "done" | "failed";
  input?: unknown;
  output?: unknown;
  error?: string;
  /** ms from the start of the run */
  at?: number;
  /** ms */
  duration?: number;
  replay?: boolean;
};
export type AgentTool = { id: string; name?: string; icon?: React.ReactNode; /** Oldest first */ calls?: ToolCall[] };
export type MapAgent = {
  id: string;
  name: string;
  model?: string;
  avatar?: React.ReactNode;
  status: "queued" | "running" | "waiting" | "done" | "failed";
  task?: string;
  /** Every tool it may use */
  tools: AgentTool[];
};

export type ToolAccessMapProps = {
  agents: MapAgent[];
  /** Every tool of the run; by default those of all agents together */
  tools?: AccessTool[];
  agent?: string;
  defaultAgent?: string;
  onAgentChange?: (id: string) => void;
  /** Return a promise to lock the button until it settles */
  onReplay?: (call: ToolCall, input: unknown, tool: AccessTool, agent: MapAgent) => void | Promise<unknown>;
  formatTime?: (ms: number) => string;
  title?: string;
  className?: string;
};

/* amami:shared core mark duration controlled width panel icon act firm keep motion seen morph */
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

function useControlled<T>(value: T | undefined, initial: T, onChange?: (next: T) => void) {
  const [inner, setInner] = React.useState(initial);
  const set = (next: T) => {
    if (value === undefined) setInner(next);
    onChange?.(next);
  };
  return [value === undefined ? inner : value, set] as const;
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

const WORDS = { queued: "Queued", running: "Running", waiting: "Needs you", done: "Done", failed: "Failed" } as const;
const STATES = { running: "Running", done: "Done", failed: "Failed" } as const;
const clockTime = (ms: number) => `${Math.floor(ms / 60_000)}:${String(Math.floor(ms / 1000) % 60).padStart(2, "0")}`;
const show = (value: unknown) => {
  if (value === undefined) return "";
  if (typeof value === "string") return value;
  try { return JSON.stringify(value, null, 2) ?? String(value); } catch { return String(value); }
};
const ROW = 58;
const HUB = 188;

export function ToolAccessMap({
  agents, tools, agent, defaultAgent, onAgentChange, onReplay, formatTime = clockTime, title = "Tool access", className,
}: ToolAccessMapProps) {
  const id = React.useId();
  const map = React.useRef<HTMLDivElement>(null);
  const root = React.useRef<HTMLElement>(null);
  const panel = React.useRef<HTMLDivElement>(null);
  const width = useWidth(panel);
  useSeen(root);
  useMorph(panel);
  const [picked, setPicked] = useControlled(agent, defaultAgent ?? agents[0]?.id ?? "", onAgentChange);
  const [openId, setOpenId] = React.useState<string | null>(null);
  const [callId, setCallId] = React.useState<string | null>(null);
  const [draft, setDraft] = React.useState<{ id: string; text: string } | null>(null);
  const [wrong, setWrong] = React.useState(false);
  const { busy, failed, run } = useAct();

  const who = agents.find((a) => a.id === picked) ?? agents[0];
  const merged = new Map<string, AccessTool>();
  for (const t of tools ?? agents.flatMap((a) => a.tools)) if (!merged.has(t.id)) merged.set(t.id, { ...t, name: t.name ?? t.id });
  const all = [...merged.values()];
  const access = new Map(who?.tools.map((t) => [t.id, t]));
  const open = openId ? merged.get(openId) : undefined;
  const calls = (open && access.get(open.id)?.calls) ?? [];
  const call = calls.find((c) => c.id === callId) ?? calls[calls.length - 1];
  const editing = !!call && draft?.id === call.id;

  // The view swaps when a tool opens or closes, so focus follows once it is there
  const goal = React.useRef<string[]>([]);
  React.useLayoutEffect(() => {
    if (!goal.current.length) return;
    goal.current.map((x) => root.current?.querySelector<HTMLElement>(x)).find(Boolean)?.focus();
    goal.current = [];
  });
  const keep = useKeepFocus(() => root.current?.querySelector<HTMLElement>("[data-back]") ?? map.current);

  const openTool = (tool: AccessTool) => { setOpenId(tool.id); setCallId(null); setDraft(null); goal.current = ["[role=option][aria-selected=true]", "[data-back]"]; };
  const back = () => { goal.current = [`[data-tool=${JSON.stringify(openId)}]`]; setOpenId(null); setDraft(null); };
  const pickAgent = (at: number) => {
    const next = agents[(at + agents.length) % agents.length];
    setPicked(next.id);
    setOpenId(null);
    setDraft(null);
    root.current?.querySelectorAll<HTMLElement>("[role=tab]")[(at + agents.length) % agents.length]?.focus();
  };
  const stopEditing = () => { goal.current = ["[data-edit]"]; setDraft(null); setWrong(false); };
  const replay = () => {
    if (!call || !open || !who) return;
    let input = call.input;
    if (editing) {
      input = draft.text;
      if (typeof call.input !== "string" && call.input !== undefined) {
        try { input = JSON.parse(draft.text); } catch { setWrong(true); return; }
      }
    }
    void run(call.id, () => onReplay?.(call, input, open, who), () => { setDraft(null); setWrong(false); setCallId(null); });
  };

  // Wide: first half left, second half right, the agent between them
  const wide = width >= 600;
  const half = Math.ceil(all.length / 2);
  const height = Math.max(150, half * ROW + 24);
  const card = Math.min(220, (width - HUB) / 2 - 56);
  const place = (i: number) => {
    const left = i < half;
    const count = left ? half : all.length - half;
    return { left, y: height / 2 + ((left ? i : i - half) - (count - 1) / 2) * ROW };
  };
  const state = (tool: AccessTool) => {
    const mine = access.get(tool.id);
    const list = mine?.calls ?? [];
    const fails = list.filter((c) => c.status === "failed").length;
    const live = list.some((c) => c.status === "running");
    return {
      count: list.length,
      line: !mine ? "none" : live ? "live" : list.length ? "used" : "idle",
      words: !mine ? "No access" : live ? "Running" : !list.length ? "Not used yet" : `${list.length} ${list.length === 1 ? "call" : "calls"}${fails ? `, ${fails} failed` : ""}`,
      mark: live ? "running" as const : fails && list[list.length - 1].status === "failed" ? "failed" as const : null,
    };
  };
  const reachable = all.filter((t) => access.has(t.id)).length;
  const used = all.filter((t) => access.get(t.id)?.calls?.length).length;

  return (
    <section ref={root} className={cx("ami ami-panel ami-access", className)} aria-label={title} {...keep}>
      <Base />
      <PanelStyle />
      <MotionStyle />
      <style href="ami-access-2" precedence="ami">{css}</style>
      <header className="ami-head">
        <h3>{title}</h3>
        {who && <span role="status">{used} of {reachable} used</span>}
        {agents.length > 1 && (
          <div className="ami-seg" role="tablist" aria-label="Agents" onKeyDown={(e) => {
            const by = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
            if (by) { e.preventDefault(); pickAgent(agents.indexOf(who) + by); }
          }}>
            {agents.map((a, i) => <button key={a.id} type="button" role="tab" id={`${id}-tab-${i}`} aria-selected={a === who} aria-controls={`${id}-panel`} tabIndex={a === who ? 0 : -1} onClick={() => pickAgent(i)}>{a.name}</button>)}
          </div>
        )}
      </header>
      <div
        ref={panel} id={`${id}-panel`} role={agents.length > 1 ? "tabpanel" : undefined} aria-labelledby={agents.length > 1 ? `${id}-tab-${agents.indexOf(who)}` : undefined}
        onKeyDown={(e) => {
          if (e.key === "Escape" && open) { e.preventDefault(); if (editing) stopEditing(); else back(); }
          else if (e.key === "Enter" && (e.metaKey || e.ctrlKey) && editing) { e.preventDefault(); if (!e.repeat) replay(); }
        }}
      >
        <div ref={map} tabIndex={-1} className="ami-access__map" data-wide={wide || undefined} hidden={!!open} style={wide ? { height } : undefined}>
          {!who ? <p className="ami-access__none">Agents show up here with the tools they can reach.</p> : (
            <>
              {wide && (
                <svg width={width} height={height} aria-hidden="true">
                  {[...all.keys()].sort((a, b) => ["none", "idle", "used", "live"].indexOf(state(all[a]).line) - ["none", "idle", "used", "live"].indexOf(state(all[b]).line)).map((i) => {
                    const { left, y } = place(i);
                    const from = width / 2 + (left ? -HUB / 2 : HUB / 2);
                    const to = left ? 16 + card : width - 16 - card;
                    const mid = (from + to) / 2;
                    const d = `M${from} ${height / 2}C${mid} ${height / 2} ${mid} ${y} ${to} ${y}`;
                    const line = state(all[i]).line;
                    return (
                      <React.Fragment key={all[i].id}>
                        <path data-line="none" d={d} />
                        {line !== "none" && <path key={who.id} className="ami-draw" pathLength={1} data-line={line} d={d} />}
                        {line === "live" && <path className="ami-access__glint" pathLength={1} d={d} />}
                      </React.Fragment>
                    );
                  })}
                </svg>
              )}
              <div className="ami-access__agent ami-card" style={wide ? { width: HUB } : undefined}>
                <div key={who.id} className="ami-access__who ami-in">
                <div>{who.avatar && <i aria-hidden="true">{who.avatar}</i>}<b>{who.name}</b></div>
                {who.model && <span>{who.model}</span>}
                {who.task && <p>{who.task}</p>}
                <span className="ami-access__status"><Mark state={who.status} />{WORDS[who.status]}</span>
                </div>
              </div>
              <ul>
                {all.map((tool, i) => {
                  const s = state(tool);
                  const { left, y } = place(i);
                  const body = (
                    <>
                      <i aria-hidden="true">{access.get(tool.id)?.icon ?? tool.icon ?? <Icon name="tool" size={14} />}</i>
                      <span><b>{tool.name}</b><small key={s.words} className="ami-swap">{s.mark && <Mark state={s.mark} />}{s.words}</small></span>
                    </>
                  );
                  return (
                    <li key={tool.id} data-line={s.line} style={wide ? { top: y - 23, width: card, [left ? "left" : "right"]: 16 } : undefined}>
                      {s.count ? <button type="button" data-tool={tool.id} title={tool.description} onClick={() => openTool(tool)}>{body}<Icon name="right" size={14} /></button> : <div title={tool.description}>{body}</div>}
                    </li>
                  );
                })}
              </ul>
              {!all.length && <p className="ami-access__none">This run has no tools yet.</p>}
            </>
          )}
        </div>
        {open && who && (
          <div className="ami-access__calls ami-in">
            <div className="ami-access__bar">
              <button type="button" className="ami-btn" data-kind="quiet" data-back onClick={back}><Icon name="left" size={14} />All tools</button>
              <h4>{open.name}</h4>
              <span>{calls.length} {calls.length === 1 ? "call" : "calls"} by {who.name}</span>
            </div>
            <div className="ami-access__split">
              <div role="listbox" aria-label={`Calls to ${open.name}`} onKeyDown={(e) => {
                const at = call ? calls.indexOf(call) : 0;
                const to = { ArrowDown: at + 1, ArrowUp: at - 1, Home: 0, End: calls.length - 1 }[e.key];
                if (to === undefined) return;
                e.preventDefault();
                if (!calls[to]) return;
                setCallId(calls[to].id);
                setDraft(null);
                e.currentTarget.querySelectorAll<HTMLElement>("[role=option]")[to]?.focus();
              }}>
                {calls.map((c, i) => (
                  <div key={c.id} role="option" aria-selected={c === call} tabIndex={c === call ? 0 : -1} onClick={() => { setCallId(c.id); setDraft(null); setWrong(false); }}>
                    <Mark state={c.status} /><span>{c.replay ? "Replay" : `Call ${i + 1}`}<small>{STATES[c.status]}</small></span>
                    {c.at !== undefined && <time>{formatTime(c.at)}</time>}
                  </div>
                ))}
              </div>
              {call && (
                <div className="ami-access__call">
                  {editing ? (
                    <label>
                      Input
                      <textarea autoFocus className="ami-input ami-mono" rows={Math.min(12, Math.max(4, draft.text.split("\n").length))} aria-invalid={wrong || undefined} aria-describedby={wrong ? `${id}-wrong` : undefined} readOnly={busy !== null} value={draft.text} onChange={(e) => { setDraft({ id: call.id, text: e.target.value }); setWrong(false); }} />
                    </label>
                  ) : <><h5>Input</h5><pre className="ami-mono" tabIndex={0} role="region" aria-label="Input">{show(call.input) || "None"}</pre></>}
                  {wrong && editing && <p id={`${id}-wrong`} className="ami-access__error" role="alert">This isn't valid JSON yet. Check quotes and commas.</p>}
                  {!editing && (
                    <>
                      <h5>{call.error ? "Error" : "Output"}{call.duration !== undefined && <span>{formatDuration(call.duration)}</span>}</h5>
                      <pre className="ami-mono" data-error={call.error ? "" : undefined} tabIndex={0} role="region" aria-label={call.error ? "Error" : "Output"}>{call.error ?? (call.status === "running" ? "Waiting for the answer" : show(call.output) || "None")}</pre>
                    </>
                  )}
                  {failed === call.id && <p className="ami-access__error" role="alert">The replay didn't start. Try again.</p>}
                  {onReplay && (
                    <div className="ami-access__act">
                      {editing ? <button type="button" className="ami-btn" data-kind="quiet" aria-keyshortcuts="Escape" onClick={stopEditing}>Cancel</button>
                        : <button type="button" className="ami-btn" data-edit aria-disabled={busy !== null} onClick={() => { if (!busy) setDraft({ id: call.id, text: show(call.input) }); }}>Change input</button>}
                      <button type="button" className="ami-btn" data-kind="primary" aria-disabled={busy !== null} aria-keyshortcuts={editing ? "Meta+Enter Control+Enter" : undefined} {...firm(replay)}>
                        {busy === call.id ? <Mark state="running" /> : <Icon name="retry" size={14} />}{editing ? "Run with this input" : "Replay"}
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}

const css = `
.ami-access { container-type: inline-size; }
.ami-access > header .ami-seg { max-width: 100%; margin-left: auto; overflow-x: auto; }
.ami-access__map { position: relative; }
.ami-access__map[hidden] { display: none; }
.ami-access__map:focus { outline: none; }
.ami-access i { flex: none; display: grid; place-items: center; width: 18px; height: 18px; color: var(--muted); font-style: normal; }
.ami-access__map > svg { position: absolute; inset: 0; fill: none; }
.ami-access path[data-line] { stroke: var(--strong); stroke-width: 1; }
.ami-access path[data-line="used"] { stroke: var(--ink); stroke-width: 1.25; }
.ami-access path[data-line="live"] { stroke: var(--accent); stroke-width: 2; }
.ami-access path[data-line="none"] { stroke-dasharray: 3 4; }
.ami-access__agent { padding: 11px 13px; border-color: var(--strong); }
.ami-access__map[data-wide] .ami-access__agent { position: absolute; top: 50%; left: 50%; transform: translate(-50%, -50%); }
.ami-access__who > div { display: flex; align-items: center; gap: 7px; }
.ami-access__agent b { font-weight: 600; overflow-wrap: anywhere; }
.ami-access__who > span { color: var(--muted); font-size: 12px; }
.ami-access__agent p { margin: 2px 0 6px; color: var(--body); overflow-wrap: anywhere; }
.ami-access__agent .ami-access__status { display: flex; align-items: center; gap: 6px; color: var(--ink); }
.ami-access__map:not([data-wide]) { padding: 12px; }
.ami-access__map:not([data-wide]) ul { display: grid; grid-template-columns: repeat(auto-fill, minmax(190px, 1fr)); gap: 6px; margin-top: 10px; }
.ami-access__map[data-wide] li { position: absolute; }
.ami-access li > * { display: flex; align-items: center; gap: 9px; width: 100%; height: 46px; padding: 0 10px; border: 1px solid var(--line); border-radius: 8px; background: var(--surface); text-align: left; transition: background-color 260ms, border-color 260ms; }
.ami-access li b { transition: color 260ms; }
.ami-access li > button { cursor: pointer; }
.ami-access li > button:hover { border-color: var(--strong); background: var(--bg); }
.ami-access li[data-line="live"] > * { border-color: var(--accent); }
.ami-access li[data-line="none"] > * { border-style: dashed; background: var(--bg); }
.ami-access li > * > span { flex: 1; min-width: 0; line-height: 1.3; }
.ami-access li b { display: block; overflow: hidden; font-weight: 500; text-overflow: ellipsis; white-space: nowrap; }
.ami-access li:is([data-line="none"], [data-line="idle"]) b { color: var(--muted); font-weight: 400; }
.ami-access small { display: flex; align-items: center; gap: 5px; color: var(--muted); font-size: 12px; white-space: nowrap; }
.ami-access small .ami-mark { width: 12px; height: 12px; }
.ami-access__none { padding: 18px 16px; color: var(--muted); }
.ami-access__bar { display: flex; flex-wrap: wrap; align-items: center; gap: 2px 10px; padding: 8px 16px 8px 6px; border-bottom: 1px solid var(--line); }
.ami-access h4 { font-size: 14px; font-weight: 600; letter-spacing: -0.02em; overflow-wrap: anywhere; }
.ami-access__bar > span { color: var(--muted); }
.ami-access__split { display: grid; grid-template-columns: 210px minmax(0, 1fr); }
.ami-access [role="listbox"] { max-height: 420px; padding: 6px; border-right: 1px solid var(--line); overflow-y: auto; }
.ami-access [role="option"] { display: flex; align-items: center; gap: 10px; padding: 6px 10px; border-radius: 6px; cursor: pointer; }
.ami-access [role="option"]:hover { background: var(--bg); }
.ami-access [role="option"][aria-selected="true"] { background: var(--fill); }
.ami-access [role="option"] > span:not(.ami-mark) { flex: 1; line-height: 1.35; }
.ami-access time { color: var(--muted); font-size: 12px; }
.ami-access__call { min-width: 0; padding: 14px 16px; }
.ami-access h5, .ami-access label { margin: 0 0 5px; font-size: 12px; font-weight: 500; }
.ami-access h5 span { margin-left: 10px; color: var(--muted); font-weight: 400; }
.ami-access label { display: grid; gap: 5px; margin-bottom: 12px; }
.ami-access textarea { resize: vertical; font-size: 12.5px; font-weight: 400; line-height: 1.6; }
.ami-access pre { max-height: 190px; margin-bottom: 14px; padding: 9px 11px; border: 1px solid var(--line); border-radius: 6px; background: var(--bg); overflow: auto; font-size: 12.5px; line-height: 1.6; white-space: pre-wrap; overflow-wrap: anywhere; }
.ami-access pre[data-error], .ami-access__error { color: var(--bad); }
.ami-access__error { margin-bottom: 10px; }
.ami-access__act { display: flex; flex-wrap: wrap; justify-content: flex-end; gap: 8px; }
.ami-access__glint { stroke: color-mix(in srgb, var(--accent) 45%, var(--ink)); stroke-width: 2.5; stroke-dasharray: 0.16 1; stroke-dashoffset: 0.16; animation: ami-access-glint 1.7s ease-in-out infinite; }
@keyframes ami-access-glint { to { stroke-dashoffset: -1; } }
@media (prefers-reduced-motion: reduce) { .ami-access__glint { display: none; } }
@container (max-width: 560px) {
  .ami-access__split { grid-template-columns: minmax(0, 1fr); }
  .ami-access [role="listbox"] { max-height: 150px; border-right: 0; border-bottom: 1px solid var(--line); }
}
`;
