"use client";

import * as React from "react";

/*
 * Tool Call Card: one tool call as one line, with a live timer, that opens to what was sent and
 * what came back. ToolCallGroup sums several up. Self-contained; MIT, amami-ui.
 */

export type ToolCallStatus = "running" | "success" | "error";
export type ToolCallCardProps = {
  /** As the agent calls it, e.g. "search_web" */
  name: string;
  status: ToolCallStatus;
  summary?: React.ReactNode;
  icon?: React.ReactNode;
  /** Objects are laid out, JSON strings are read first; leave it out to hide the section */
  args?: unknown;
  result?: unknown;
  /** Shown when the call failed */
  error?: string;
  /** Milliseconds since 1970; else the timer starts when the card turns running */
  startedAt?: number;
  /** Final time in ms; else what was measured while it ran */
  duration?: number;
  defaultOpen?: boolean;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  /** Opens on a failure and closes on the next run, unless someone opened or closed it by hand */
  openOnError?: boolean;
  onRetry?: () => void;
  /** Longer code is cut at this height with a Show all button */
  maxCodeHeight?: number;
  className?: string;
};
export type ToolCallGroupProps = {
  /** ToolCallCards as direct children; their icon, status and duration make up the header */
  children?: React.ReactNode;
  label?: string;
  runningLabel?: string;
  duration?: number;
  defaultOpen?: boolean;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  className?: string;
};

/* amami:shared core mark clock duration controlled motion panel icon */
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

function useControlled<T>(value: T | undefined, initial: T, onChange?: (next: T) => void) {
  const [inner, setInner] = React.useState(initial);
  const set = (next: T) => {
    if (value === undefined) setInner(next);
    onChange?.(next);
  };
  return [value === undefined ? inner : value, set] as const;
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

type Payload = { text: string; json: boolean };
/** What to show for any value: laid out JSON where it is JSON, else the plain text. Never throws. */
function payload(value: unknown): Payload {
  let from = value;
  if (typeof value === "string") {
    if (!/^\s*[[{]/.test(value)) return { text: value, json: false };
    try { from = JSON.parse(value); } catch { return { text: value, json: false }; }
  }
  const above: unknown[] = [];
  try {
    const text = JSON.stringify(from, function (this: unknown, _, v: unknown) {
      if (typeof v === "bigint") return `${v}`;
      if (typeof v !== "object" || v === null) return v;
      // Only a real loop, not the same object twice
      while (above.length && above[above.length - 1] !== this) above.pop();
      if (above.includes(v)) return "[circular]";
      above.push(v);
      return v;
    }, 2);
    if (text !== undefined) return { text, json: true };
  } catch { /* a getter or toJSON that throws */ }
  try { return { text: String(from), json: false }; } catch { return { text: "Can't be shown", json: false }; }
}

/** Keys quiet, values in ink, numbers and words like true bold. */
function Json({ text }: { text: string }) {
  const parts: React.ReactNode[] = [];
  let last = 0;
  for (const m of text.matchAll(/("(?:\\.|[^"\\])*")(\s*:)?|-?\b\d[\d.eE+-]*\b|\b(?:true|false|null)\b/g)) {
    parts.push(text.slice(last, m.index), <span key={m.index} data-t={m[2] ? "key" : m[1] ? "text" : "value"}>{m[1] ?? m[0]}</span>);
    last = m.index + (m[1] ?? m[0]).length;
  }
  return <>{parts}{text.slice(last)}</>;
}

function Code({ title, value, height }: { title: "Arguments" | "Result"; value: unknown; height: number }) {
  const id = React.useId();
  const { text, json } = React.useMemo(() => payload(value), [value]);
  const pre = React.useRef<HTMLPreElement>(null);
  const [full, setFull] = React.useState(0);
  const [all, setAll] = React.useState(false);
  const [copied, setCopied] = React.useState<"" | "yes" | "no">("");
  React.useLayoutEffect(() => {
    const el = pre.current;
    if (!el) return;
    const measure = () => setFull(el.scrollHeight);
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const watch = new ResizeObserver(measure);
    watch.observe(el);
    return () => watch.disconnect();
  }, [text]);
  React.useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(""), 1400);
    return () => clearTimeout(timer);
  }, [copied]);
  const copy = async () => { try { await navigator.clipboard.writeText(text); setCopied("yes"); } catch { setCopied("no"); } };
  const long = full > height + 24;
  return (
    <div className="ami-call__part">
      <div>
        <h4 id={`${id}-title`}>{title}</h4>
        {copied === "no" && <span role="status">Copying is blocked</span>}
        <button type="button" aria-label={copied === "yes" ? "Copied" : `Copy ${title.toLowerCase()}`} onClick={() => void copy()}>
          {copied === "yes"
            ? <svg key="yes" className="ami-swap" width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path className="ami-draw" pathLength={1} d={ICONS.check} /></svg>
            : <span key="copy" className="ami-swap"><Icon name="copy" size={14} /></span>}
        </button>
      </div>
      <pre ref={pre} id={id} className="ami-mono" data-cut={(long && !all) || undefined} style={long ? { maxHeight: all ? full : height } : undefined}>{json ? <Json text={text} /> : text || "Empty"}</pre>
      {long && <button type="button" className="ami-btn" data-kind="quiet" aria-expanded={all} aria-controls={id} onClick={() => setAll(!all)}>{all ? "Show less" : "Show all"}</button>}
    </div>
  );
}

/** Time since `running` turned true, and what it was when it ended. */
function useRunTime(running: boolean, startedAt?: number) {
  const now = useClock(running, 100);
  const [began, setBegan] = React.useState<number | null>(null);
  const [took, setTook] = React.useState<number | undefined>();
  const start = React.useRef<number | null>(null);
  const given = React.useRef(startedAt);
  React.useEffect(() => { given.current = startedAt; });
  React.useEffect(() => {
    if (!running) return;
    start.current = Date.now();
    setBegan(start.current);
    return () => { setTook(Date.now() - (given.current ?? start.current!)); };
  }, [running]);
  return { live: Math.max(0, now - (startedAt ?? began ?? now)), took };
}

const InGroup = React.createContext(false);

export function ToolCallCard({
  name, status, summary, icon, args, result, error, startedAt, duration, defaultOpen = false, open, onOpenChange, openOnError = true, onRetry, maxCodeHeight = 220, className,
}: ToolCallCardProps) {
  const id = React.useId();
  const inGroup = React.useContext(InGroup);
  const [inner, setInner] = React.useState(defaultOpen || (status === "error" && openOnError));
  const shown = open ?? inner;
  const byHand = React.useRef(false);
  const before = React.useRef(status);
  React.useEffect(() => {
    if (before.current === status) return;
    const was = before.current;
    before.current = status;
    if (!openOnError || byHand.current) return;
    if (status === "error") setInner(true);
    else if (was === "error") setInner(defaultOpen);
  }, [status, openOnError, defaultOpen]);
  const running = status === "running";
  const { live, took } = useRunTime(running, startedAt);
  const time = duration ?? took;
  const toggle = () => { byHand.current = true; setInner(!shown); onOpenChange?.(!shown); };
  const message = error || "The tool failed without a message.";
  return (
    <div className={cx("ami ami-call", !inGroup && "ami-card", className)} data-status={status}>
      <Base />
      <PanelStyle />
      <MotionStyle />
      <style href="ami-call-1" precedence="ami">{css}</style>
      <button type="button" className="ami-call__head" aria-expanded={shown} aria-controls={`${id}-body`} onClick={toggle}>
        <span className="ami-call__tile" aria-hidden="true">{icon ?? <Icon name="tool" />}</span>
        <span className="ami-call__what"><span className="ami-mono">{name}</span> {summary && <span className="ami-call__summary">{summary}</span>}</span>
        <span key={status} className="ami-call__status ami-swap" data-status={status}>
          {running ? <><Mark state="running" /><span className="ami-sr">Running</span><span aria-hidden="true" suppressHydrationWarning>{formatDuration(live)}</span></>
            : status === "error" ? <><Mark state="failed" />Failed</>
            : <><svg viewBox="0 0 16 16" aria-hidden="true"><path className="ami-draw" pathLength={1} d={ICONS.check} /></svg><span className="ami-sr">Finished</span>{time !== undefined && <span>{formatDuration(time)}</span>}</>}
        </span>
        <Icon name="down" size={14} />
      </button>
      <div id={`${id}-body`} className="ami-fold ami-call__fold" data-open={shown || undefined} inert={!shown}>
        <div>
          <div className="ami-call__body">
            {args !== undefined && <Code title="Arguments" value={args} height={maxCodeHeight} />}
            {status === "error" && (
              <div className="ami-call__error"><p>{message}</p>{onRetry && <button type="button" className="ami-btn" onClick={onRetry}><Icon name="retry" size={14} />Retry</button>}</div>
            )}
            {result !== undefined ? <Code title="Result" value={result} height={maxCodeHeight} />
              : running ? <p className="ami-call__wait"><span className="ami-shimmer">Waiting for the result</span></p>
              : status === "success" && args === undefined && <p className="ami-call__wait">It returned nothing.</p>}
          </div>
        </div>
      </div>
      <span className="ami-sr" role="status">{name} {running ? "running" : status === "error" ? `failed: ${message}` : "finished"}</span>
    </div>
  );
}

export function ToolCallGroup({ children, label, runningLabel = "Using tools", duration, defaultOpen = false, open, onOpenChange, className }: ToolCallGroupProps) {
  const id = React.useId();
  const [shown, setShown] = useControlled(open, defaultOpen, onOpenChange);
  const calls = React.Children.toArray(children).filter((c): c is React.ReactElement<ToolCallCardProps> => React.isValidElement(c));
  const running = calls.some((c) => c.props.status === "running");
  const failed = calls.filter((c) => c.props.status === "error").length;
  const { took } = useRunTime(running);
  const known = calls.map((c) => c.props.duration).filter((d) => d !== undefined);
  const time = duration ?? (known.length ? known.reduce((a, b) => a + b, 0) : took);
  const title = running ? runningLabel : label ?? `Used ${calls.length} ${calls.length === 1 ? "tool" : "tools"}`;
  const tiles = calls.slice(-4);
  return (
    <div className={cx("ami ami-card ami-calls", className)}>
      <Base />
      <PanelStyle />
      <MotionStyle />
      <style href="ami-call-1" precedence="ami">{css}</style>
      <button type="button" className="ami-call__head" aria-expanded={shown} aria-controls={`${id}-body`} onClick={() => setShown(!shown)}>
        {tiles.length > 0 && <span className="ami-calls__tiles" aria-hidden="true">{tiles.map((c) => <span key={c.key} className="ami-call__tile">{c.props.icon ?? <Icon name="tool" />}</span>)}</span>}
        <span key={title} className="ami-calls__title ami-swap"><span className={running ? "ami-shimmer" : undefined}>{title}</span></span>
        <span className="ami-call__status">{failed > 0 && <><Mark state="failed" />{failed} failed</>}{!running && time !== undefined && <span>{formatDuration(time)}</span>}</span>
        <Icon name="down" size={14} />
      </button>
      <div id={`${id}-body`} className="ami-fold ami-call__fold" data-open={shown || undefined} inert={!shown}>
        <div><InGroup.Provider value={true}><div className="ami-calls__list">{calls.length ? children : <p className="ami-call__wait">No tools were used.</p>}</div></InGroup.Provider></div>
      </div>
      <span className="ami-sr" role="status">{title}</span>
    </div>
  );
}

const css = `
.ami-call, .ami-calls { container-type: inline-size; width: 100%; min-width: 0; overflow: clip; }
.ami-call__head { display: flex; align-items: center; gap: 10px; width: 100%; min-height: 44px; padding: 7px 12px 7px 8px; border: 0; border-radius: 8px; background: none; text-align: start; cursor: pointer; transition: background-color 120ms; }
.ami-call__head:hover { background: var(--fill); }
.ami-call__head:focus-visible { outline-offset: -2px; }
.ami-call__what { flex: 1; display: flex; align-items: baseline; gap: 10px; min-width: 0; }
.ami-call__what > .ami-mono { flex: 0 1 auto; min-width: 64px; overflow: hidden; font-weight: 500; text-overflow: ellipsis; white-space: nowrap; }
.ami-call__tile { flex: none; display: grid; place-items: center; width: 28px; height: 28px; border: 1px solid var(--line); border-radius: 6px; background: var(--surface); color: var(--body); }
.ami-call__tile > svg { width: 15px; height: 15px; }
.ami-call__summary { flex: 1 1 0; min-width: 0; overflow: hidden; color: var(--muted); text-overflow: ellipsis; white-space: nowrap; }
.ami-call__status { flex: none; display: flex; align-items: center; gap: 6px; margin-left: auto; color: var(--muted); font-size: 12px; white-space: nowrap; }
.ami-call__status[data-status="error"] { color: var(--bad); }
.ami-call__status > svg { width: 14px; height: 14px; fill: none; stroke: var(--ink); stroke-width: 1.7; stroke-linecap: round; stroke-linejoin: round; }
.ami-call__head > .ami-icon { color: var(--muted); transition: transform 260ms var(--ease); }
.ami-call__head[aria-expanded="true"] > .ami-icon { transform: rotate(180deg); }
.ami-call__fold > div { opacity: 0; transition: opacity 260ms; }
.ami-call__fold[data-open] > div { opacity: 1; }
.ami-call__body { display: grid; gap: 12px; padding: 4px 12px 12px; }
.ami-call__part { min-width: 0; }
.ami-call__part > div { display: flex; align-items: center; gap: 8px; min-height: 28px; color: var(--muted); font-size: 12px; }
.ami-call__part h4 { margin-right: auto; font-size: 12px; font-weight: 400; }
.ami-call__part > div > button { display: grid; place-items: center; width: 26px; height: 26px; margin-right: -4px; padding: 0; border: 0; border-radius: 6px; background: none; color: var(--muted); cursor: pointer; }
.ami-call__part > div > button:hover { background: var(--fill); color: var(--ink); }
.ami-call__part > div > button > span { display: grid; }
.ami-call pre { padding: 9px 11px; overflow: hidden; border: 1px solid var(--line); border-radius: 6px; background: var(--bg); color: var(--muted); font-size: 12.5px; line-height: 1.6; white-space: pre-wrap; overflow-wrap: anywhere; transition: max-height 320ms var(--ease); }
.ami-call pre:not(:has([data-t])) { color: var(--body); }
.ami-call pre[data-cut] { mask: linear-gradient(#000 calc(100% - 56px), transparent); }
.ami-call [data-t="text"] { color: var(--ink); }
.ami-call [data-t="value"] { color: var(--ink); font-weight: 600; }
.ami-call__part > .ami-btn { min-height: 28px; margin-top: 4px; margin-left: -8px; padding: 0 8px; color: var(--muted); font-size: 12px; }
.ami-call__error { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px 12px; padding: 8px 8px 8px 11px; border: 1px solid color-mix(in srgb, var(--bad) 35%, var(--line)); border-radius: 6px; }
.ami-call__error > p { flex: 1 1 160px; min-width: 0; color: var(--bad); overflow-wrap: anywhere; }
.ami-call__error > .ami-btn { min-height: 28px; padding: 0 10px; }
.ami-call__wait { color: var(--muted); }
.ami-calls__tiles { display: flex; }
.ami-calls__tiles > .ami-call__tile { animation: ami-call-tile 320ms var(--ease) backwards; }
.ami-calls__tiles > .ami-call__tile + .ami-call__tile { margin-left: -6px; }
@keyframes ami-call-tile { from { opacity: 0; transform: scale(0.5); } }
.ami-calls__title { min-width: 0; overflow: hidden; font-weight: 500; text-overflow: ellipsis; white-space: nowrap; }
.ami-calls__list > * { border-top: 1px solid var(--line); }
.ami-calls__list > .ami-call__wait { padding: 10px 12px; }
.ami-calls .ami-call .ami-call__head { border-radius: 0; }
@container (max-width: 400px) { .ami-calls__tiles > :not(:last-child) { display: none; } .ami-calls__tiles > .ami-call__tile:last-child { margin-left: 0; } .ami-call__what { display: grid; gap: 0; } .ami-call__summary { font-size: 12px; } }
@media (pointer: coarse) { .ami-call__part > div > button { width: 36px; height: 36px; } }
`;
