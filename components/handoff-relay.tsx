"use client";

import * as React from "react";

/*
 * Handoff Relay: one task passed from agent to agent, played back. A baton runs along the
 * track to whoever holds the task, with the log below. Self-contained; MIT, amami-ui.
 */

export type RelayAgent = {
  id: string;
  name: string;
  role?: string;
  model?: string;
  /** What it does while it holds the task */
  doing?: string;
  logo?: React.ReactNode;
};

export type RelayEvent = {
  /** ms from the start of the run */
  at: number;
  agent: string;
  text: string;
  /** Hands the task to this agent */
  to?: string;
  end?: "approved" | "failed";
  note?: string;
  cost?: number;
};

export type HandoffRelayProps = {
  /** In the order the task travels */
  agents: RelayAgent[];
  events: RelayEvent[];
  task?: string;
  /** Your own clock in ms; hides the controls */
  time?: number;
  autoPlay?: boolean;
  speed?: number;
  onHandoff?: (from: string, to: string) => void;
  onFinish?: () => void;
  formatCost?: (amount: number) => string;
  title?: string;
  className?: string;
};

/* amami:shared core mark money panel icon face motion seen roll morph */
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

/** $0.042, $1.20, $1,280 */
function formatMoney(n: number, currency = "$") {
  const size = Math.abs(Number.isFinite(n) ? n : 0);
  const digits = size === 0 || size >= 1000 ? 0 : size < 0.1 ? 3 : 2;
  return `${n < 0 ? "-" : ""}${currency}${size.toLocaleString("en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits })}`;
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

const stamp = (ms: number) => `${Math.floor(ms / 60_000)}:${String(Math.floor(ms / 1000) % 60).padStart(2, "0")}`;

export function HandoffRelay({
  agents, events, task, time, autoPlay = true, speed = 1, onHandoff, onFinish, formatCost = formatMoney, title = "Handoff relay", className,
}: HandoffRelayProps) {
  const id = React.useId();
  const root = React.useRef<HTMLElement>(null);
  const card = React.useRef<HTMLDivElement>(null);
  const log = React.useRef<HTMLOListElement>(null);
  const nodes = React.useRef(new Map<string, HTMLButtonElement>());
  const close = React.useRef<HTMLButtonElement>(null);
  const sorted = React.useMemo(() => [...events].sort((a, b) => a.at - b.at), [events]);
  const end = Math.max(0, sorted[sorted.length - 1]?.at ?? 0);
  const [clock, setClock] = React.useState(0);
  const [playing, setPlaying] = React.useState(autoPlay);
  const [openId, setOpenId] = React.useState<string | null>(null);
  const [active, setActive] = React.useState("");
  const at = React.useRef(-1);
  const calls = React.useRef({ onHandoff, onFinish });
  React.useEffect(() => { calls.current = { onHandoff, onFinish }; });

  useSeen(root);
  useMorph(card);

  const driven = time !== undefined;
  const now = driven ? time : clock;
  const moving = playing && !driven && sorted.length > 0;
  React.useEffect(() => {
    if (!moving) return;
    let last = performance.now();
    const timer = setInterval(() => {
      const tick = performance.now();
      const before = at.current;
      if (before >= end) return;
      const next = Math.min(end, Math.max(0, before) + (tick - last) * Math.max(0, speed));
      last = tick;
      at.current = next;
      setClock(next);
      for (const e of sorted) if (e.to && e.at > before && e.at <= next) calls.current.onHandoff?.(e.agent, e.to);
      if (next >= end) { setPlaying(false); calls.current.onFinish?.(); }
    }, 100);
    return () => clearInterval(timer);
  }, [moving, sorted, end, speed]);

  const seek = (ms: number, play: boolean) => { at.current = ms > 0 ? ms : -1; setClock(ms); setPlaying(play); };

  const past = sorted.filter((e) => e.at <= now);
  const known = (key?: string) => agents.findIndex((a) => a.id === key);
  const holder = Math.max(0, known(past.filter((e) => known(e.to) >= 0).pop()?.to));
  const reached = Math.max(0, ...past.flatMap((e) => [known(e.agent), known(e.to)]));
  const result = past.find((e) => e.end)?.end;
  const over = !!result || (sorted.length > 0 && now >= end);
  const cost = past.reduce((n, e) => n + (e.cost ?? 0), 0);
  const who = agents[holder];
  const opened = agents.find((a) => a.id === openId);
  const got = (key: string) => (known(key) === 0 ? 0 : sorted.find((e) => e.to === key)?.at);
  const doing = who?.doing ?? past.filter((e) => e.agent === who?.id).pop()?.text ?? "";
  const step = agents.length ? 100 / agents.length : 100;
  const entry = agents.some((a) => a.id === active) ? active : agents[0]?.id;

  React.useLayoutEffect(() => {
    const el = log.current;
    const still = !window.matchMedia || window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (el && !still && el.scrollTo) el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
    else if (el) el.scrollTop = el.scrollHeight;
  }, [past.length]);
  React.useEffect(() => { if (openId) close.current?.focus(); }, [openId]);
  const shut = () => { const back = openId; setOpenId(null); if (back) nodes.current.get(back)?.focus(); };

  return (
    <section
      ref={root}
      className={cx("ami ami-panel ami-relay", className)} aria-label={title}
      onKeyDown={(e) => { if (e.key === "Escape" && openId) { e.preventDefault(); shut(); } }}
    >
      <Base />
      <PanelStyle />
      <MotionStyle />
      <style href="ami-relay-1" precedence="ami">{css}</style>
      <header className="ami-head">
        <h3>{title}</h3>
        {task && <span className="ami-relay__task" title={task}>{task}</span>}
        <div className="ami-head__end">
          {cost > 0 && <span><Roll text={formatCost(cost)} /></span>}
          <span>{stamp(now)}{!driven && ` of ${stamp(end)}`}</span>
        </div>
      </header>
      {agents.length ? (
        <div className="ami-relay__scroll">
          <div className="ami-relay__track" role="group" aria-label="Agents" style={{ minWidth: agents.length * 71 }}>
            <span className="ami-relay__rail" aria-hidden="true" style={{ left: `${step / 2}%`, right: `${step / 2}%` }} />
            <span className="ami-relay__run" aria-hidden="true" data-live={(moving || (driven && !over)) || undefined} style={{ left: `${step / 2}%`, width: `${reached * step}%` }}><i /></span>
            {!over && <span className="ami-relay__baton" aria-hidden="true" style={{ left: `${(holder + 0.5) * step}%` }} />}
            {agents.map((a, i) => {
              const state = over && i === holder ? (result === "failed" ? "stopped here" : "finished it") : i === holder ? "has the task" : i <= reached ? "had the task" : "waiting";
              return (
                <button
                  key={a.id} ref={(n) => { if (n) nodes.current.set(a.id, n); else nodes.current.delete(a.id); }}
                  className="ami-in" style={{ "--i": i } as React.CSSProperties}
                  type="button" aria-expanded={openId === a.id} tabIndex={entry === a.id ? 0 : -1}
                  data-state={i === holder ? "holds" : i <= reached ? "past" : "ahead"}
                  onFocus={() => setActive(a.id)} onClick={() => setOpenId(openId === a.id ? null : a.id)}
                  onKeyDown={(e) => {
                    const to = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: agents.length - 1 }[e.key];
                    if (to === undefined || !agents[to]) return;
                    e.preventDefault();
                    nodes.current.get(agents[to].id)?.focus();
                  }}
                >
                  <Face name={a.name} logo={a.logo} />
                  <b title={a.name} className={i === holder && !over && (moving || driven) ? "ami-shimmer" : undefined}>{a.name}</b>
                  <span title={a.role}>{a.role}</span>
                  <span className="ami-sr">, {state}</span>
                </button>
              );
            })}
          </div>
        </div>
      ) : <p className="ami-relay__empty">Agents line up here once the run starts.</p>}
      <div ref={card}>{opened && (
        <div key={opened.id} className="ami-relay__card ami-pop-in" role="region" aria-labelledby={`${id}-card`}>
          <h4 id={`${id}-card`}>{opened.name}</h4>
          <dl>
            {opened.role && <div><dt>Role</dt><dd>{opened.role}</dd></div>}
            {opened.model && <div><dt>Model</dt><dd>{opened.model}</dd></div>}
            <div><dt>Got the task</dt><dd>{got(opened.id) === undefined ? "Never" : `At ${stamp(got(opened.id)!)}`}</dd></div>
            <div><dt>Steps</dt><dd>{sorted.filter((e) => e.agent === opened.id).length}</dd></div>
          </dl>
          <div>
            {!driven && got(opened.id) !== undefined && <button type="button" className="ami-btn" onClick={() => { seek(got(opened.id)!, false); shut(); }}>Jump to it</button>}
            <button ref={close} type="button" className="ami-btn" onClick={shut}>Close</button>
          </div>
        </div>
      )}</div>
      <ol ref={log} className="ami-relay__log" tabIndex={0} aria-label="Log">
        {past.map((e, i) => {
          const from = agents[known(e.agent)]?.name ?? e.agent;
          const to = e.to && (agents[known(e.to)]?.name ?? e.to);
          return (
            <li key={i} className="ami-in">
              <time>{stamp(e.at)}</time>
              <span><b>{to ? `${from} to ${to}` : from}</b> <span data-end={e.end}>{e.text}</span>{e.note && <small>{e.note}</small>}</span>
            </li>
          );
        })}
      </ol>
      <footer>
        {who && sorted.length > 0 && (
          <>
            <Mark state={result === "failed" ? "failed" : over ? "done" : moving || driven ? "running" : "stopped"} />
            <span key={result ?? who.id} className="ami-relay__now ami-swap"><b>{result === "failed" ? "Failed" : result ? "Approved" : over ? "Finished" : who.name}</b> <span>{over ? past[past.length - 1]?.note ?? "" : doing}</span></span>
          </>
        )}
        {!driven && sorted.length > 0 && (
          <span className="ami-relay__keys">
            {!over && now > 0 && <button type="button" className="ami-btn" data-kind="quiet" onClick={() => seek(0, true)}>Restart</button>}
            <button type="button" className="ami-btn" onClick={() => (now >= end ? seek(0, true) : setPlaying(!playing))}>
              <Icon name={now >= end ? "retry" : playing ? "pause" : "play"} size={14} />{now >= end ? "Replay" : playing ? "Pause" : "Play"}
            </button>
          </span>
        )}
      </footer>
      <span role="status" className="ami-sr">{who && past.length > 0 ? (over ? `${result === "failed" ? "Failed" : result ? "Approved" : "Finished"} at ${who.name}` : `${who.name} has the task`) : ""}</span>
    </section>
  );
}

const css = `
.ami-relay { container-type: inline-size; }
.ami-relay__task { flex: 1 1 120px; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ami-relay .ami-head__end { gap: 14px; padding-right: 6px; color: var(--muted); }
.ami-relay__scroll { overflow-x: auto; padding: 18px 8px 14px; }
.ami-relay__track { position: relative; display: flex; }
.ami-relay__rail, .ami-relay__run { position: absolute; top: 24px; height: 0; border-top: 1px solid var(--strong); }
.ami-relay__track > .ami-relay__run { height: 2px; border: 0; background: var(--ink); margin-top: -0.5px; transition: width 520ms var(--ease); }
.ami-relay__track > button { position: relative; flex: 1 1 0; display: grid; justify-items: center; min-width: 0; padding: 7px 4px 6px; border: 0; border-radius: 8px; background: none; cursor: pointer; }
.ami-relay__track > button:hover b { text-decoration: underline; text-underline-offset: 3px; }
.ami-relay__track > button:focus-visible { outline-offset: -2px; }
.ami-relay__track .ami-face { width: 36px; height: 36px; margin-bottom: 9px; border-color: var(--strong); font-size: 14px; transition: border-color 200ms, color 200ms; }
.ami-relay__track [data-state="ahead"] .ami-face { border-color: var(--line); background: var(--bg); color: var(--muted); }
.ami-relay__track [data-state="past"] .ami-face { border-color: var(--ink); }
.ami-relay__track [data-state="holds"] .ami-face { border-color: var(--ink); background: var(--ink); color: var(--surface); }
.ami-relay__track [data-state="holds"] .ami-face { animation: ami-relay-hop 420ms var(--ease) 260ms; }
.ami-relay__run { overflow: hidden; }
.ami-relay__run > i { position: absolute; inset: 0; background: linear-gradient(90deg, transparent, var(--accent)) no-repeat 0 0 / 60px 100%; transform: translateX(-60px); }
.ami-relay__run[data-live] > i { animation: ami-relay-spark 3.4s ease-in infinite; }
.ami-relay__track b { max-width: 100%; font-weight: 500; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ami-relay__track [data-state="holds"] b { font-weight: 600; }
.ami-relay__track [data-state="ahead"] b { color: var(--muted); font-weight: 400; }
.ami-relay__track button > span:not(.ami-face, .ami-sr) { max-width: 100%; color: var(--muted); font-size: 12px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ami-relay__baton { position: absolute; z-index: 1; top: -5px; width: 10px; height: 10px; margin-left: -5px; border-radius: 50%; background: var(--accent); pointer-events: none; transition: left 520ms var(--ease); }
.ami-relay__card { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 24px; padding: 12px 16px; border-top: 1px solid var(--line); }
.ami-relay h4 { font-size: 14px; font-weight: 600; }
.ami-relay__card dl { display: flex; flex-wrap: wrap; gap: 6px 24px; }
.ami-relay dt { color: var(--muted); font-size: 12px; }
.ami-relay__card > div { display: flex; gap: 8px; margin-left: auto; }
.ami-relay__log { position: relative; height: 146px; overflow-y: auto; padding: 8px 0; border-block: 1px solid var(--line); background: var(--bg); }
.ami-relay__log:focus-visible { outline-offset: -2px; }
.ami-relay__log li { display: grid; grid-template-columns: 30px minmax(0, 1fr); gap: 12px; padding: 3px 16px; }
.ami-relay__log time { color: var(--muted); font-size: 12px; line-height: 20px; }
.ami-relay__log b { margin-right: 6px; font-weight: 500; }
.ami-relay__log li > span > span { color: var(--body); }
.ami-relay__log small { margin-left: 10px; color: var(--muted); font-size: 12px; }
.ami-relay [data-end="approved"] { color: var(--good) !important; }
.ami-relay [data-end="failed"] { color: var(--bad) !important; }
.ami-relay > footer { display: flex; align-items: center; gap: 10px; min-height: 52px; padding: 9px 10px 9px 16px; }
.ami-relay__now { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ami-relay__now b { margin-right: 6px; font-weight: 500; }
.ami-relay__now span { color: var(--muted); }
.ami-relay__keys { flex: none; display: flex; gap: 6px; margin-left: auto; }
.ami-relay__empty { padding: 16px; color: var(--muted); }
@keyframes ami-relay-hop { 40% { transform: translateY(-5px) scale(1.06); } }
@keyframes ami-relay-spark { 0%, 45% { transform: translateX(-60px); } 100% { transform: translateX(100%); } }
@container (max-width: 420px) {
  .ami-relay__task { flex-basis: 100%; order: 3; }
  .ami-relay__track > button { padding-inline: 1px; }
  .ami-relay__track [data-state="holds"] .ami-face { animation: ami-relay-hop 420ms var(--ease) 260ms; }
.ami-relay__run { overflow: hidden; }
.ami-relay__run > i { position: absolute; inset: 0; background: linear-gradient(90deg, transparent, var(--accent)) no-repeat 0 0 / 60px 100%; transform: translateX(-60px); }
.ami-relay__run[data-live] > i { animation: ami-relay-spark 3.4s ease-in infinite; }
.ami-relay__track b { font-size: 13px; letter-spacing: -0.02em; }
  .ami-relay__keys [data-kind="quiet"] { display: none; }
}
`;
