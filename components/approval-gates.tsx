"use client";

import * as React from "react";

/*
 * Approval Gates: everything a run needs a yes for, one card at a time, with what waits behind
 * it and what was decided below. Self-contained; MIT, amami-ui.
 */

export type GateKind = "tool" | "file" | "agent" | "message";
export type GateDecisionKind = "approved" | "edited" | "rejected";
export type GateStatus = "open" | GateDecisionKind;
export type GateDiff = { file: string; lines: { type: "add" | "del" | "same"; text: string }[] };

export type ApprovalGate = {
  id: string;
  agent: string;
  avatar?: React.ReactNode;
  kind: GateKind;
  /** Exactly what happens, e.g. "Email 1,284 trial users" */
  action: string;
  /** Why it needs a person, in one line */
  reason: string;
  status: GateStatus;
  /** When it was asked, e.g. "1m ago" */
  at?: string;
  /** The arguments, prompt or message */
  input?: string;
  diff?: GateDiff[];
  files?: string[];
  /** The steps before it */
  context?: string[];
  /** The steps that wait for it */
  holds?: string[];
  /** What the person changed or said */
  note?: string;
};

export type ApprovalGatesProps = {
  /** Every gate of the run, in the order they came up */
  gates: ApprovalGate[];
  task?: string;
  /** The run is still going */
  live?: boolean;
  /** Return a promise to lock the card until it settles; a rejection keeps the gate open */
  onDecide?: (id: string, decision: GateDecisionKind, value?: string) => void | Promise<unknown>;
  title?: string;
  className?: string;
};

/* amami:shared core mark panel icon act firm keep motion roll flip morph leave */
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

/** Glides every [data-flip] element inside `root` from where it was to where it is. */
function useFlip(root: React.RefObject<HTMLElement | null>) {
  const last = React.useRef({ width: 0, at: new Map<string, { x: number; y: number }>() });
  const running = React.useRef(new Map<string, Animation>());
  // Measuring itself can move things before the first paint: that is not a move to show
  const shown = React.useRef(false);
  React.useEffect(() => {
    const frame = requestAnimationFrame(() => { shown.current = true; });
    return () => cancelAnimationFrame(frame);
  }, []);
  React.useLayoutEffect(() => {
    const el = root.current;
    if (!el) return;
    const quiet = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    const nodes = [...el.querySelectorAll<HTMLElement>("[data-flip]")];
    const box = el.getBoundingClientRect();
    const place = (n: HTMLElement) => {
      const r = n.getBoundingClientRect();
      return { x: r.left - box.left, y: r.top - box.top };
    };
    // Where things visibly are, before in-flight glides are dropped
    const seen = new Map<string, { x: number; y: number }>();
    for (const n of nodes) {
      const id = n.dataset.flip!;
      if (running.current.has(id)) seen.set(id, place(n));
    }
    running.current.forEach((a) => a.cancel());
    running.current.clear();
    const at = new Map(nodes.map((n) => {
      const spot = place(n);
      // An entrance still under way is not where the element belongs
      if (n.classList.contains("ami-in") && typeof DOMMatrix !== "undefined") spot.y -= new DOMMatrix(getComputedStyle(n).transform).m42;
      return [n.dataset.flip!, spot];
    }));
    if (!quiet && shown.current && last.current.width === box.width) {
      for (const n of nodes) {
        const id = n.dataset.flip!;
        const from = seen.get(id) ?? last.current.at.get(id);
        const to = at.get(id)!;
        if (!from || !n.animate || Math.abs(from.x - to.x) + Math.abs(from.y - to.y) < 1) continue;
        const glide = n.animate(
          [{ transform: `translate(${from.x - to.x}px, ${from.y - to.y}px)` }, { transform: "none" }],
          { duration: 320, easing: "cubic-bezier(0.2, 0.8, 0.2, 1)" },
        );
        glide.onfinish = () => running.current.delete(id);
        running.current.set(id, glide);
      }
    }
    last.current = { width: box.width, at };
  });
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

const KINDS: Record<GateKind, string> = { tool: "Tool call", file: "File change", agent: "Sub-agent", message: "Message" };
const WORDS: Record<GateDecisionKind, string> = { approved: "Approved", edited: "Approved with changes", rejected: "Rejected" };
const SIGNS = { add: "+", del: "-", same: " " } as const;

function Evidence({ gate, bare }: { gate: ApprovalGate; bare?: boolean }) {
  return (
    <>
      {!bare && gate.input && <pre className="ami-gates__code ami-mono" tabIndex={0} role="region" aria-label="What it will send">{gate.input}</pre>}
      {gate.diff?.map((d, i) => (
        <div key={i} className="ami-gates__diff">
          <p className="ami-mono">{d.file}</p>
          <pre className="ami-gates__code ami-mono" tabIndex={0} role="region" aria-label={`Changes in ${d.file}`}>
            {d.lines.map((l, n) => (
              <span key={n} data-type={l.type}>
                <span aria-hidden="true">{SIGNS[l.type]} </span>
                {l.type !== "same" && <span className="ami-sr">{l.type === "add" ? "Added: " : "Removed: "}</span>}
                {l.text}{"\n"}
              </span>
            ))}
          </pre>
        </div>
      ))}
      {!!gate.files?.length && <ul className="ami-gates__files ami-mono">{gate.files.map((f, i) => <li key={i}>{f}</li>)}</ul>}
    </>
  );
}

export function ApprovalGates({ gates, task, live = false, onDecide, title = "Approvals", className }: ApprovalGatesProps) {
  const id = React.useId();
  const root = React.useRef<HTMLElement>(null);
  const [picked, setPicked] = React.useState<string | null>(null);
  const [draft, setDraft] = React.useState<{ id: string; value: string } | null>(null);
  const [openId, setOpenId] = React.useState<string | null>(null);
  const [said, setSaid] = React.useState("");
  // Decisions the props don't show yet, dropped once they do
  const [made, setMade] = React.useState<Record<string, { status: GateDecisionKind; note?: string }>>({});
  const { busy, failed, run } = useAct();
  const stack = React.useRef<HTMLDivElement>(null);
  const list = React.useRef<HTMLUListElement>(null);
  useMorph(stack);
  useFlip(list);

  React.useEffect(() => {
    setMade((m) => {
      const kept = Object.entries(m).filter(([key]) => gates.some((g) => g.id === key && g.status === "open"));
      return kept.length === Object.keys(m).length ? m : Object.fromEntries(kept);
    });
  }, [gates]);

  // Only rows decided while the card is up arrive with motion
  const settled = React.useRef(new Set<string>());
  Object.keys(made).forEach((key) => settled.current.add(key));
  const shown = gates.map((g) => (g.status === "open" && made[g.id] ? { ...g, ...made[g.id], note: made[g.id].note ?? g.note } : g));
  const open = shown.filter((g) => g.status === "open");
  const decided = shown.filter((g) => g.status !== "open").reverse();
  const gate = open.find((g) => g.id === picked) ?? open[0];
  // Stay on the request being read when others come or go
  React.useEffect(() => { if (gate && gate.id !== picked) setPicked(gate.id); });
  const at = gate ? open.indexOf(gate) : -1;
  const editing = !!gate && draft?.id === gate.id;
  const value = editing ? draft.value : "";
  const usable = value.trim() !== "" && value !== gate?.input;

  const button = (name: string) => root.current?.querySelector<HTMLElement>(`[data-act="${name}"]`);
  const keep = useKeepFocus(() => button("approve") ?? button("done"));

  const decide = (decision: GateDecisionKind, changed?: string) => {
    if (!gate) return;
    const next = open[at + 1] ?? open[at - 1];
    void run(gate.id, () => onDecide?.(gate.id, decision, changed), () => {
      const drop = [{ transform: "none", opacity: 1 }, { opacity: 1, offset: 0.4 }, { transform: "translateY(36px)", opacity: 0 }];
      const shake = [0, -6, 6, -4, 3, 0].map((x) => ({ transform: `translateX(${x}px)`, opacity: 1 }));
      leave(root.current?.querySelector<HTMLElement>("article"), root.current, decision === "rejected" ? [...shake, drop[2]] : drop, decision === "rejected" ? 420 : 240);
      setMade((m) => ({ ...m, [gate.id]: { status: decision, note: changed } }));
      setPicked(next?.id ?? null);
      setDraft(null);
      setSaid(`${WORDS[decision]}: ${gate.action}. ${open.length - 1} left.`);
    });
  };
  const move = (by: number) => {
    const next = open[at + by];
    if (!next || busy) return;
    setPicked(next.id);
    setDraft(null);
  };
  const stopEditing = () => {
    setDraft(null);
    requestAnimationFrame(() => button("edit")?.focus());
  };
  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.defaultPrevented || busy) return;
    if (editing) {
      if (e.key === "Escape") { e.preventDefault(); stopEditing(); }
      else if (e.key === "Enter" && (e.metaKey || e.ctrlKey) && !e.repeat) { e.preventDefault(); if (usable) decide("edited", value); }
      return;
    }
    // Arrows inside code scroll it
    if (e.metaKey || e.ctrlKey || e.altKey || (e.target as HTMLElement).closest("pre")) return;
    if (e.key === "ArrowLeft" || e.key === "ArrowRight") { e.preventDefault(); move(e.key === "ArrowLeft" ? -1 : 1); }
  };
  const off = busy !== null;

  return (
    <section ref={root} className={cx("ami ami-panel ami-gates", className)} aria-label={title} {...keep}>
      <Base />
      <PanelStyle />
      <MotionStyle />
      <style href="ami-gates-2" precedence="ami">{css}</style>
      <header className="ami-head">
        <h3>{title}</h3>
        {task && <span className="ami-gates__task">{task}</span>}
        <span className="ami-head__end ami-gates__state">
          <Mark state={open.length ? "waiting" : live ? "running" : gates.length ? "done" : "queued"} />
          {open.length ? <span><Roll text={`${open.length}`} /> {open.length === 1 ? "needs" : "need"} you</span> : live ? "Running" : gates.length ? "All decided" : "Nothing asked"}
        </span>
      </header>

      {gate ? (
        <div ref={stack} className="ami-gates__stack" role="group" aria-label={`${open.length} open, showing ${at + 1}`} onKeyDown={onKeyDown}>
          <article key={gate.id} className="ami-card" aria-labelledby={`${id}-action`} aria-busy={off || undefined}>
            <div className="ami-gates__who">
              {gate.avatar && <span className="ami-gates__avatar" aria-hidden="true">{gate.avatar}</span>}
              <b>{gate.agent}</b>
              <span>{KINDS[gate.kind]}</span>
              {gate.at && <span>{gate.at}</span>}
              {open.length > 1 && (
                <span className="ami-gates__pager">
                  <button type="button" className="ami-btn" data-kind="quiet" aria-label="Previous request" aria-disabled={at === 0 || off} onClick={() => move(-1)}><Icon name="left" size={14} /></button>
                  {at + 1} of {open.length}
                  <button type="button" className="ami-btn" data-kind="quiet" aria-label="Next request" aria-disabled={at === open.length - 1 || off} onClick={() => move(1)}><Icon name="right" size={14} /></button>
                </span>
              )}
            </div>
            <div className="ami-gates__ask">
              <h4 id={`${id}-action`}>{gate.action}</h4>
              <p>{gate.reason}</p>
            </div>
            <div className="ami-gates__proof">
              <Evidence gate={gate} bare={editing} />
              {editing && (
                <label className="ami-gates__edit">
                  {gate.input ? "Change it, then approve" : "What should change?"}
                  <textarea
                    autoFocus className="ami-input" rows={Math.min(8, Math.max(3, value.split("\n").length))} value={value} readOnly={off}
                    onChange={(e) => setDraft({ id: gate.id, value: e.target.value })}
                  />
                </label>
              )}
              {!!gate.context?.length && <div className="ami-gates__steps"><h5>Before this</h5><ul>{gate.context.map((s, i) => <li key={i}><Mark state="done" />{s}</li>)}</ul></div>}
              {!!gate.holds?.length && <div className="ami-gates__steps"><h5>Waiting for this</h5><ul>{gate.holds.map((s, i) => <li key={i}><Mark state="queued" />{s}</li>)}</ul></div>}
            </div>
            {failed === gate.id && <p className="ami-gates__error" role="alert">That didn't go through, so nothing was decided. Try again.</p>}
            <footer>
              {editing ? (
                <>
                  <button type="button" className="ami-btn" aria-keyshortcuts="Escape" aria-disabled={off} onClick={() => !off && stopEditing()}>Cancel</button>
                  <button type="button" className="ami-btn" data-kind="primary" aria-keyshortcuts="Meta+Enter Control+Enter" aria-disabled={off || !usable} {...firm(() => { if (usable) decide("edited", value); })}>
                    {off && <Mark state="running" />}Approve with changes
                  </button>
                </>
              ) : (
                <>
                  <button type="button" className="ami-btn" data-kind="quiet" data-act="edit" aria-disabled={off} onClick={() => !off && setDraft({ id: gate.id, value: gate.input ?? "" })}>Edit</button>
                  <button type="button" className="ami-btn" aria-disabled={off} {...firm(() => decide("rejected"))}>Reject</button>
                  <button type="button" className="ami-btn" data-kind="primary" data-act="approve" aria-disabled={off} {...firm(() => decide("approved"))}>
                    {off && <Mark state="running" />}Approve
                  </button>
                </>
              )}
            </footer>
          </article>
          {open.slice(1, 4).map((g, i) => <div key={i} className="ami-gates__behind" style={{ marginInline: (i + 1) * 10 }} aria-hidden="true" />)}
        </div>
      ) : (
        <p className="ami-gates__none ami-in" tabIndex={-1} data-act="done">
          {live ? "Nothing needs you right now. The next request shows up here." : gates.length ? "Every request has an answer." : "Requests that need a yes from you show up here."}
        </p>
      )}

      {decided.length > 0 && (
        <div className="ami-gates__decided">
          <h4>Decided <span>{decided.length}</span></h4>
          <ul ref={list}>
            {decided.map((g) => {
              const isOpen = openId === g.id;
              return (
                <li key={g.id} data-flip={g.id} className={made[g.id] || settled.current.has(g.id) ? "ami-in" : undefined}>
                  <button type="button" aria-expanded={isOpen} aria-controls={`${id}-${g.id}`} onClick={() => setOpenId(isOpen ? null : g.id)}>
                    <Mark state={g.status === "rejected" ? "stopped" : "done"} />
                    <span className="ami-gates__what">{g.action}</span>
                    <span className="ami-gates__word">{WORDS[g.status as GateDecisionKind]}</span>
                    <Icon name={isOpen ? "up" : "down"} size={14} />
                  </button>
                  <div id={`${id}-${g.id}`} hidden={!isOpen} className="ami-gates__detail">
                    <p>{g.agent}, {KINDS[g.kind].toLowerCase()}{g.at && `, asked ${g.at}`}</p>
                    <p>{g.reason}</p>
                    {g.note && <p className="ami-gates__note"><b>Your changes</b>{g.note}</p>}
                    <Evidence gate={g} />
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      )}
      <span className="ami-sr" role="status">{said}</span>
    </section>
  );
}

const css = `
.ami-gates { container-type: inline-size; max-width: 600px; }
.ami-gates__task { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ami-gates .ami-gates__state { gap: 6px; padding-right: 6px; color: var(--ink); }
.ami-gates { position: relative; }
.ami-gates__stack { padding: 12px; background: var(--bg); }
.ami-gates article { position: relative; z-index: 1; animation: ami-gates-in 320ms var(--ease) backwards; }
.ami-gates__behind { height: 7px; border: 1px solid var(--line); border-top: 0; border-radius: 0 0 8px 8px; background: var(--surface); animation: ami-gates-behind 360ms var(--ease) backwards; }
.ami-gates__who { display: flex; flex-wrap: wrap; align-items: center; gap: 2px 10px; min-height: 40px; padding: 5px 6px 5px 14px; border-bottom: 1px solid var(--line); color: var(--muted); font-size: 12px; }
.ami-gates__who b { color: var(--ink); font-weight: 500; }
.ami-gates__avatar { display: grid; place-items: center; width: 18px; height: 18px; border-radius: 50%; overflow: hidden; }
.ami-gates__pager { display: flex; align-items: center; gap: 2px; margin-left: auto; white-space: nowrap; }
.ami-gates__pager .ami-btn { min-height: 28px; padding: 0 6px; }
.ami-gates__ask { padding: 14px 14px 12px; }
.ami-gates__ask h4 { font-size: 16px; font-weight: 600; letter-spacing: -0.02em; line-height: 1.3; overflow-wrap: anywhere; }
.ami-gates__ask p { margin-top: 3px; color: var(--body); overflow-wrap: anywhere; }
.ami-gates__proof { display: grid; gap: 12px; padding: 0 14px 14px; }
.ami-gates__code { max-height: 200px; padding: 9px 11px; overflow: auto; border: 1px solid var(--line); border-radius: 6px; background: var(--bg); font-size: 12.5px; line-height: 1.6; white-space: pre; }
.ami-gates__diff p { margin-bottom: 5px; color: var(--muted); font-size: 12px; overflow-wrap: anywhere; }
.ami-gates__code [data-type] { display: block; width: max-content; min-width: 100%; color: var(--muted); }
.ami-gates__code [data-type="add"] { color: var(--good); }
.ami-gates__code [data-type="del"] { color: var(--bad); }
.ami-gates__files { font-size: 12.5px; overflow-wrap: anywhere; }
.ami-gates__edit { display: grid; gap: 6px; font-size: 12px; font-weight: 500; }
.ami-gates__edit textarea { resize: vertical; font-size: 14px; font-weight: 400; }
.ami-gates__steps h5 { margin: 0 0 4px; color: var(--muted); font-size: 12px; font-weight: 400; }
.ami-gates__steps li { display: flex; gap: 8px; padding: 2px 0; overflow-wrap: anywhere; }
.ami-gates__steps .ami-mark { margin-top: 3px; }
.ami-gates__error { padding: 0 14px 12px; color: var(--bad); }
.ami-gates article footer { display: flex; justify-content: flex-end; flex-wrap: wrap; gap: 8px; padding: 10px 12px; border-top: 1px solid var(--line); }
.ami-gates article footer [data-kind="quiet"] { margin-right: auto; }
.ami-gates__none { padding: 18px 16px; color: var(--muted); }
.ami-gates__decided { border-top: 1px solid var(--line); padding: 12px 8px 8px; }
.ami-gates__decided h4 { padding: 0 8px 4px; font-size: 14px; font-weight: 500; }
.ami-gates__decided h4 span { margin-left: 3px; color: var(--muted); font-weight: 400; }
.ami-gates__decided li > button { display: flex; align-items: center; gap: 10px; width: 100%; min-height: 36px; padding: 6px 8px; border: 0; border-radius: 6px; background: none; text-align: left; cursor: pointer; }
.ami-gates__decided li > button:hover { background: var(--fill); }
.ami-gates__what { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ami-gates__word { flex: none; color: var(--muted); font-size: 12px; }
.ami-gates__detail { display: grid; gap: 8px; padding: 2px 8px 12px 32px; color: var(--body); }
.ami-gates__detail[hidden] { display: none; }
.ami-gates__detail > p:first-child { color: var(--muted); font-size: 12px; }
.ami-gates__note { white-space: pre-wrap; overflow-wrap: anywhere; }
.ami-gates__note b { display: block; color: var(--ink); font-size: 12px; font-weight: 500; }
@keyframes ami-gates-in { from { transform: translateY(9px) scale(0.965); } }
@keyframes ami-gates-behind { from { opacity: 0; transform: translateY(-9px); } }
@container (max-width: 400px) {
  .ami-gates article footer .ami-btn { flex: 1 1 auto; }
  .ami-gates__decided li > button { flex-wrap: wrap; gap: 0 10px; }
  .ami-gates__what { flex-basis: 60%; white-space: normal; }
  .ami-gates__word { order: 1; width: 100%; padding-left: 24px; }
}
`;
