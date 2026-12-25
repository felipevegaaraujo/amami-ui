"use client";

import * as React from "react";

/*
 * Decision Card: an agent's question above the composer. Numbered answers, a yes or no, or
 * your own words, all from the keyboard. Self-contained; MIT, amami-ui.
 */

export type DecisionOption = {
  id: string;
  title: string;
  summary?: string;
  recommended?: boolean;
  /** Shown on the tile of a "pick" */
  preview?: React.ReactNode;
};
export type Decision = {
  id: string;
  question: string;
  /** What the question is about */
  task?: string;
  /** Rows to choose from, tiles with a preview, or a yes or no */
  kind?: "decision" | "pick" | "approval";
  options?: DecisionOption[];
  /** For an approval */
  facts?: { label: string; value: React.ReactNode }[];
};
export type DecisionAnswer = { option: string } | { text: string } | "approve" | "decline";

const LABELS = {
  needsYou: "Needs you", later: "Later", show: "Show", recommended: "Recommended", approve: "Approve", decline: "Decline",
  own: "Or say it in your own words", send: "Send", previous: "Previous question", next: "Next question",
  failed: "Your answer didn't go through. The question is still open, so try again.",
  waiting: (n: number) => `${n} ${n === 1 ? "decision" : "decisions"} waiting`,
  of: (i: number, n: number) => `${i} of ${n}`,
};
export type DecisionCardLabels = typeof LABELS;

export type DecisionCardProps = {
  /** Oldest first; drop an answered one in onDecide */
  decisions: Decision[];
  /** Return a promise to lock the card until it settles; a rejection keeps the question open */
  onDecide?: (id: string, answer: DecisionAnswer) => void | Promise<unknown>;
  onLater?: (id: string) => void;
  defaultFolded?: boolean;
  /** Change it to unfold the card and move focus into it */
  reveal?: number;
  labels?: Partial<DecisionCardLabels>;
  className?: string;
};

/* amami:shared core mark panel icon act firm keep motion morph leave */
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

/**
 * Leaves a copy of `el` behind that animates out; the real one is already gone. The copy catches
 * clicks, so none lands on what comes up underneath before it can be seen.
 */
function leave(el: HTMLElement | null | undefined, host: HTMLElement | null, frames: Keyframe[], ms: number, change?: (copy: HTMLElement) => void) {
  if (!el?.animate || !host || !window.matchMedia || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const from = el.getBoundingClientRect();
  const box = host.getBoundingClientRect();
  const copy = el.cloneNode(true) as HTMLElement;
  for (const n of [copy, ...copy.querySelectorAll<HTMLElement>("*")]) {
    for (const name of ["id", "name", "data-act", "data-entry", "data-flag", "data-flip"]) n.removeAttribute(name);
    if (n.matches("button, input, textarea, [tabindex]")) n.tabIndex = -1;
  }
  copy.setAttribute("aria-hidden", "true");
  Object.assign(copy.style, {
    position: "absolute", zIndex: "3", margin: "0", width: `${from.width}px`, height: `${from.height}px`,
    left: `${from.left - box.left - host.clientLeft + host.scrollLeft}px`, top: `${from.top - box.top - host.clientTop + host.scrollTop}px`,
  });
  change?.(copy);
  host.append(copy);
  copy.getAnimations({ subtree: true }).forEach((a) => a.cancel());
  copy.animate(frames, { duration: ms, easing: "ease-in" }).onfinish = () => copy.remove();
}
/* amami:end */

export function DecisionCard({ decisions, onDecide, onLater, defaultFolded = false, reveal, labels, className }: DecisionCardProps) {
  const id = React.useId();
  const t = { ...LABELS, ...labels };
  const root = React.useRef<HTMLDivElement>(null);
  const [folded, setFolded] = React.useState(defaultFolded);
  const [shownId, setShownId] = React.useState<string | null>(null);
  const [row, setRow] = React.useState<{ id: string; at: number } | null>(null);
  const [drafts, setDrafts] = React.useState<Record<string, string>>({});
  const [said, setSaid] = React.useState("");
  // Answered here but still in the props
  const [gone, setGone] = React.useState<string[]>([]);
  const { busy, failed, run } = useAct();

  React.useEffect(() => {
    setGone((g) => (g.every((x) => decisions.some((d) => d.id === x)) ? g : g.filter((x) => decisions.some((d) => d.id === x))));
  }, [decisions]);

  const open = decisions.filter((d) => !gone.includes(d.id));
  const current = open.find((d) => d.id === shownId) ?? open[0];
  // Stay on the question being read when others come or go
  React.useEffect(() => { if (current && current.id !== shownId) setShownId(current.id); });
  const index = current ? open.indexOf(current) : -1;
  const kind = current?.kind ?? "decision";
  const options = kind === "approval" ? [] : current?.options ?? [];
  const best = Math.max(0, options.findIndex((o) => o.recommended));
  const active = row && row.id === current?.id && row.at < options.length ? row.at : best;
  const draft = current ? drafts[current.id] ?? "" : "";
  const off = busy !== null;

  const entry = () => root.current?.querySelector<HTMLElement>("[data-entry]") ?? root.current?.querySelector<HTMLElement>("input");
  const field = () => root.current?.querySelector<HTMLElement>("input");
  const keep = useKeepFocus(entry);

  // Folding, unfolding and paging swap what is on screen, so focus moves after that render
  const move = React.useRef(false);
  React.useLayoutEffect(() => {
    if (!move.current) return;
    move.current = false;
    entry()?.focus();
  });
  useMorph(root);
  const [pulse, setPulse] = React.useState(0);
  const seen = React.useRef(reveal);
  React.useEffect(() => {
    if (seen.current === reveal) return;
    seen.current = reveal;
    setFolded(false);
    setPulse((n) => n + 1);
    entry()?.focus();
    move.current = true;
  }, [reveal]);

  const answer = (value: DecisionAnswer, words: string) => {
    if (!current) return;
    const next = open[index + 1] ?? open[index - 1];
    void run(current.id, () => onDecide?.(current.id, value), () => {
      if (!next) leave(root.current?.querySelector<HTMLElement>(".ami-panel"), root.current, [{ opacity: 1 }, { opacity: 0 }], 300);
      setGone((g) => [...g, current.id]);
      setShownId(next?.id ?? null);
      setSaid(`${words}. ${t.waiting(open.length - 1)}`);
    });
  };
  const choose = (o: DecisionOption) => answer({ option: o.id }, o.title);
  const later = () => {
    if (!current || off) return;
    move.current = true;
    setFolded(true);
    setSaid(t.waiting(open.length));
    onLater?.(current.id);
  };
  const page = (by: number) => { const next = open[index + by]; if (next && !off) setShownId(next.id); };
  const goTo = (at: number) => {
    if (!current) return;
    setRow({ id: current.id, at });
    root.current?.querySelectorAll<HTMLElement>("[role=option]")[at]?.focus();
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey || off || e.nativeEvent.isComposing) return;
    if (e.key === "Escape") { e.preventDefault(); later(); return; }
    const typing = (e.target as HTMLElement).tagName === "INPUT";
    if (typing) {
      if (e.key === "ArrowUp" && !draft && options.length) { e.preventDefault(); goTo(options.length - 1); }
      return;
    }
    if (!/^[1-9]$/.test(e.key) || !options.length || e.repeat) return;
    const n = Number(e.key) - 1;
    if (n < options.length) { e.preventDefault(); choose(options[n]); }
    else if (n === options.length) { e.preventDefault(); field()?.focus(); }
  };
  const onRowKey = (e: React.KeyboardEvent, at: number) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === "Enter" || e.key === " ") { e.preventDefault(); if (!e.repeat) choose(options[at]); return; }
    const by = { ArrowDown: 1, ArrowUp: -1, ...(kind === "pick" && { ArrowRight: 1, ArrowLeft: -1 }) }[e.key];
    const to = e.key === "Home" ? 0 : e.key === "End" ? options.length - 1 : by === undefined ? undefined : at + by;
    if (to === undefined) return;
    e.preventDefault();
    if (to >= options.length) field()?.focus();
    else if (to >= 0) goTo(to);
  };

  return (
    <div ref={root} className={cx("ami ami-decide", className)} {...keep}>
      <Base />
      <PanelStyle />
      <MotionStyle />
      <style href="ami-decide-2" precedence="ami">{css}</style>
      {current && folded && (
        <div className="ami-panel ami-decide__folded">
          <Mark state="waiting" />
          <span>{t.waiting(open.length)}</span>
          <button type="button" className="ami-btn" data-entry aria-expanded={false} onClick={() => { move.current = true; setFolded(false); }}>{t.show}</button>
        </div>
      )}
      {current && !folded && (
        <div className="ami-panel" data-pulse={pulse ? pulse % 2 : undefined} role="group" aria-labelledby={`${id}-question`} aria-busy={off || undefined} onKeyDown={onKeyDown}>
          <div className="ami-decide__head">
            <Mark state="waiting" />
            <span><b>{t.needsYou}</b>{current.task && <span>{current.task}</span>}</span>
            {open.length > 1 && (
              <span className="ami-decide__pager">
                <button type="button" className="ami-btn" data-kind="quiet" aria-label={t.previous} aria-disabled={index === 0 || off} onClick={() => page(-1)}><Icon name="left" size={14} /></button>
                {t.of(index + 1, open.length)}
                <button type="button" className="ami-btn" data-kind="quiet" aria-label={t.next} aria-disabled={index === open.length - 1 || off} onClick={() => page(1)}><Icon name="right" size={14} /></button>
              </span>
            )}
            <button type="button" className="ami-btn" data-kind="quiet" aria-keyshortcuts="Escape" aria-disabled={off} onClick={later}>{t.later}</button>
          </div>
          <div key={current.id} className="ami-decide__body ami-in">
            <h3 id={`${id}-question`}>{current.question}</h3>
            {kind === "approval" ? (
              <>
                {!!current.facts?.length && <dl>{current.facts.map((f, i) => <div key={i}><dt>{f.label}</dt><dd>{f.value}</dd></div>)}</dl>}
                <div className="ami-decide__yesno">
                  <button type="button" className="ami-btn" data-kind="primary" data-entry aria-disabled={off} {...firm(() => answer("approve", t.approve))}>{t.approve}</button>
                  <button type="button" className="ami-btn" aria-disabled={off} {...firm(() => answer("decline", t.decline))}>{t.decline}</button>
                </div>
              </>
            ) : options.length > 0 && (
              <div role="listbox" aria-labelledby={`${id}-question`} data-tiles={kind === "pick" || undefined}>
                {options.map((o, i) => (
                  <div
                    key={o.id} role="option" aria-selected={i === active} aria-disabled={off || undefined} aria-keyshortcuts={i < 9 ? `${i + 1}` : undefined}
                    tabIndex={i === active ? 0 : -1} data-entry={i === active ? "" : undefined}
                    onClick={(e) => { if (e.detail < 2) choose(o); }} onKeyDown={(e) => onRowKey(e, i)} onFocus={() => setRow({ id: current.id, at: i })}
                  >
                    {kind === "pick" && o.preview && <div className="ami-decide__preview" aria-hidden="true">{o.preview}</div>}
                    <span className="ami-decide__key" aria-hidden="true">{i + 1}</span>
                    <span className="ami-decide__text">
                      <b>{o.title}</b>
                      {o.recommended && <span className="ami-chip">{t.recommended}</span>}
                      {o.summary && <small>{o.summary}</small>}
                    </span>
                  </div>
                ))}
              </div>
            )}
            {failed === current.id && <p className="ami-decide__error" role="alert">{t.failed}</p>}
            <form onSubmit={(e) => { e.preventDefault(); if (draft.trim()) answer({ text: draft.trim() }, draft.trim()); }}>
              <input
                className="ami-input" aria-label={t.own} placeholder={t.own} value={draft} readOnly={off}
                onChange={(e) => setDrafts((d) => ({ ...d, [current.id]: e.target.value }))}
              />
              {(draft.trim() || off) && <button type="submit" className="ami-btn" aria-disabled={off}>{off && <Mark state="running" />}{t.send}</button>}
            </form>
          </div>
        </div>
      )}
      <span className="ami-sr" role="status">{said}</span>
    </div>
  );
}

const css = `
.ami-decide { container-type: inline-size; position: relative; width: 100%; max-width: 680px; }
.ami-decide__folded { display: flex; align-items: center; gap: 9px; padding: 7px 8px 7px 14px; }
.ami-decide__folded > span:nth-child(2) { flex: 1; min-width: 0; }
.ami-decide__head { display: flex; align-items: center; gap: 9px; min-height: 42px; padding: 4px 6px 4px 14px; border-bottom: 1px solid var(--line); font-size: 12px; }
.ami-decide__head > span:nth-child(2) { display: flex; flex: 1; gap: 10px; min-width: 0; }
.ami-decide__head b { flex: none; font-weight: 500; }
.ami-decide__head span > span { min-width: 0; overflow: hidden; color: var(--muted); text-overflow: ellipsis; white-space: nowrap; }
.ami-decide__pager { display: flex; align-items: center; gap: 2px; color: var(--muted); white-space: nowrap; }
.ami-decide__head .ami-btn { min-height: 28px; padding: 0 8px; }
.ami-decide__pager .ami-btn { padding: 0 6px; }
.ami-decide__body { padding: 14px; }
.ami-decide [data-pulse="1"] { animation: ami-decide-pulse 700ms ease-out; }
.ami-decide [data-pulse="0"] { animation: ami-decide-again 700ms ease-out; }
.ami-decide h3 { margin-bottom: 11px; font-size: 16px; font-weight: 600; letter-spacing: -0.02em; line-height: 1.35; overflow-wrap: anywhere; }
.ami-decide [role="listbox"] { border: 1px solid var(--line); border-radius: 8px; overflow: clip; }
.ami-decide [role="option"] { display: flex; align-items: flex-start; gap: 11px; padding: 9px 12px; cursor: pointer; }
.ami-decide [role="option"] + [role="option"] { border-top: 1px solid var(--line); }
.ami-decide [role="option"]:is(:hover, [aria-selected="true"]) { background: var(--bg); }
.ami-decide [role="option"]:hover { background: var(--fill); }
.ami-decide [role="option"]:focus-visible { outline-offset: -2px; border-radius: 8px; }
.ami-decide__key { flex: none; display: grid; place-items: center; width: 20px; height: 20px; border: 1px solid var(--strong); border-radius: 4px; background: var(--surface); font-size: 12px; }
.ami-decide [aria-selected="true"] .ami-decide__key { border-color: var(--ink); background: var(--ink); color: var(--surface); }
.ami-decide__text { flex: 1; min-width: 0; overflow-wrap: anywhere; }
.ami-decide__text b { margin-right: 8px; font-weight: 500; }
.ami-decide__text small { display: block; color: var(--muted); font-size: 14px; }
.ami-decide [data-tiles] { display: grid; grid-template-columns: repeat(auto-fit, minmax(130px, 1fr)); gap: 8px; border: 0; border-radius: 0; overflow: visible; }
.ami-decide [data-tiles] > [role="option"] { flex-wrap: wrap; align-content: flex-start; gap: 9px; padding: 9px; border: 1px solid var(--line); border-radius: 8px; }
.ami-decide [data-tiles] > [aria-selected="true"] { border-color: var(--ink); }
.ami-decide__preview { width: 100%; overflow: hidden; border-radius: 4px; }
.ami-decide dl { padding: 3px 0; border-block: 1px solid var(--line); }
.ami-decide dl > div { display: grid; grid-template-columns: minmax(80px, 26%) minmax(0, 1fr); gap: 12px; padding: 4px 0; }
.ami-decide dt { color: var(--muted); }
.ami-decide dd { overflow-wrap: anywhere; }
.ami-decide__yesno { display: flex; gap: 8px; margin-top: 12px; }
.ami-decide__error { margin-top: 10px; color: var(--bad); }
.ami-decide form { display: flex; gap: 8px; margin-top: 10px; }
.ami-decide form .ami-input { flex: 1; min-width: 0; }
@keyframes ami-decide-pulse { 30% { background: var(--fill); } }
@keyframes ami-decide-again { 30% { background: var(--fill); } }
@container (max-width: 420px) {
  .ami-decide [data-tiles] { grid-template-columns: minmax(0, 1fr); }
  .ami-decide [data-tiles] > [role="option"] { flex-wrap: nowrap; }
  .ami-decide__preview { flex: none; width: 64px; }
  .ami-decide__yesno .ami-btn { flex: 1; }
  .ami-decide__head > span:nth-child(2) { display: grid; gap: 0; line-height: 1.35; }
}
@media (pointer: coarse) { .ami-decide [role="option"] { min-height: 44px; } }
`;
