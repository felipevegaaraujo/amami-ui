"use client";

import * as React from "react";

/*
 * Review Center: work through what agents want to do, riskiest first, one item at a time,
 * with the parts they were unsure about marked. Single keys decide. Self-contained; MIT, amami-ui.
 */

export type ReviewRisk = "high" | "medium" | "low";
/** Plain text, or pieces where some carry a note about what the agent is unsure of */
export type ReviewText = string | (string | { text: string; note: string; source?: string })[];
export type ReviewFile = { path: string; added?: number; removed?: number; /** Unified diff */ diff?: ReviewText; /** First line number */ start?: number };
export type ReviewStep = { title: string; tool?: string; icon?: React.ReactNode; detail?: ReviewText };
export type ReviewItem = {
  id: string;
  title: string;
  agent: string;
  model?: string;
  icon?: React.ReactNode;
  type: string;
  risk: ReviewRisk;
  /** 0 to 1 */
  confidence: number;
  /** When it started waiting, epoch ms */
  createdAt: number;
  reasoning?: string;
  fields?: { label: string; value: ReviewText }[];
  body?: ReviewText;
  bodyLabel?: string;
  /** "code" shows the body as a diff */
  format?: "text" | "code";
  files?: ReviewFile[];
  steps?: ReviewStep[];
  sources?: string[];
};
export type ReviewResult = {
  decision: "approved" | "rejected";
  reason?: string;
  /** Only when edited */
  text?: string;
  fields?: { label: string; value: string }[];
};
export type ReviewFilter = "all" | "high" | "unsure";
export type ReviewCenterHandle = {
  approve: () => void;
  reject: (reason?: string) => void;
  edit: () => void;
  /** Approve with the edits */
  save: () => void;
  cancel: () => void;
  skip: () => void;
  next: () => void;
  previous: () => void;
  undo: () => void;
  /** Focus the n-th marked part */
  peek: (index: number) => void;
  select: (id: string) => void;
};

export type ReviewCenterProps = {
  items: ReviewItem[];
  /** Return a promise to lock the item until it settles; a rejection keeps it in the queue */
  onDecide?: (item: ReviewItem, result: ReviewResult) => void | Promise<unknown>;
  onUndo?: (item: ReviewItem, result: ReviewResult) => void | Promise<unknown>;
  onSkip?: (item: ReviewItem) => void;
  /** How many were reviewed before */
  reviewed?: number;
  total?: number;
  /** How long an item may wait, in ms */
  sla?: number;
  now?: number;
  lowConfidence?: number;
  reasons?: string[];
  order?: "risk" | "oldest" | "given";
  filter?: ReviewFilter;
  defaultFilter?: ReviewFilter;
  onFilterChange?: (filter: ReviewFilter) => void;
  ref?: React.Ref<ReviewCenterHandle>;
  title?: string;
  className?: string;
};

/* amami:shared core mark clock controlled panel icon act firm keep roll flip leave */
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

const RISKS: Record<ReviewRisk, number> = { high: 0, medium: 1, low: 2 };
const FILTERS: [ReviewFilter, string][] = [["all", "All"], ["high", "High risk"], ["unsure", "Unsure"]];
const REASONS = ["Wrong info", "Tone", "Not allowed", "Other"];
type Piece = { text: string; flag?: number };
type Flag = { note: string; source?: string };
const plain = (t: ReviewText) => (typeof t === "string" ? t : t.map((p) => (typeof p === "string" ? p : p.text)).join(""));
const waited = (ms: number) => {
  const m = Math.max(0, Math.floor((Number.isFinite(ms) ? ms : 0) / 60_000));
  return m < 60 ? `${m}m` : m < 1440 ? `${Math.floor(m / 60)}h ${m % 60}m` : `${Math.floor(m / 1440)}d`;
};

/** Diff lines with numbers; file headers are dropped and @@ lines restart the count. */
function toLines(pieces: Piece[], start: number) {
  const lines: Piece[][] = [[]];
  for (const p of pieces) p.text.split("\n").forEach((text, i) => {
    if (i) lines.push([]);
    if (text) lines[lines.length - 1].push({ ...p, text });
  });
  let n = start;
  return lines.flatMap((line) => {
    const text = line.map((p) => p.text).join("");
    if (/^(diff |index |--- |\+\+\+ )/.test(text)) return [];
    const hunk = /^@@ .*?\+(\d+)/.exec(text);
    if (hunk) { n = Number(hunk[1]); return [{ type: "hunk", line, n: undefined }]; }
    const type = text[0] === "+" ? "add" : text[0] === "-" ? "del" : "same";
    return [{ type, line, n: type === "del" ? undefined : n++ }];
  });
}

export function ReviewCenter({
  items, onDecide, onUndo, onSkip, reviewed = 0, total, sla = 1_800_000, now, lowConfidence = 0.7, reasons = REASONS,
  order = "risk", filter, defaultFilter = "all", onFilterChange, ref, title = "Review center", className,
}: ReviewCenterProps) {
  const id = React.useId();
  const root = React.useRef<HTMLElement>(null);
  const article = React.useRef<HTMLDivElement>(null);
  const list = React.useRef<HTMLUListElement>(null);
  useFlip(list);
  const [first] = React.useState(() => new Set(items.map((i) => i.id)));
  // Which way the next item comes in, and how long after the last one left
  const [way, setWay] = React.useState({ by: 1, wait: 0 });
  const [peeked, setPeeked] = React.useState(0);
  const [shown, setShown] = useControlled(filter, defaultFilter, onFilterChange);
  const [currentId, setCurrentId] = React.useState<string | null>(null);
  const [mode, setMode] = React.useState<{ id: string; kind: "edit" | "reject" } | null>(null);
  const [draft, setDraft] = React.useState<{ text?: string; fields: string[] }>({ fields: [] });
  const [decided, setDecided] = React.useState<{ item: ReviewItem; result: ReviewResult }[]>([]);
  const [skipped, setSkipped] = React.useState<string[]>([]);
  const [said, setSaid] = React.useState("");
  const { busy, failed, run } = useAct();
  const clock = useClock(now === undefined, 10_000);
  const time = now ?? clock;
  const off = busy !== null;

  const unsure = (i: ReviewItem) => i.confidence < lowConfidence;
  const waiting = items.filter((i) => !decided.some((d) => d.item.id === i.id));
  if (order !== "given") waiting.sort((a, b) => (order === "risk" ? RISKS[a.risk] - RISKS[b.risk] : 0) || a.createdAt - b.createdAt);
  const queue = waiting.filter((i) => shown === "all" || (shown === "high" ? i.risk === "high" : unsure(i)));
  const item = queue.find((i) => i.id === currentId) ?? queue[0];
  const at = item ? queue.indexOf(item) : -1;
  // A riskier arrival must not replace the item being read
  React.useEffect(() => { if (item && item.id !== currentId) setCurrentId(item.id); });
  const kind = mode && mode.id === item?.id ? mode.kind : null;
  const done = reviewed + decided.length;
  const all = Math.max(done, total ?? reviewed + decided.length + waiting.length);
  const last = decided[decided.length - 1];
  const editable = !!item && (item.body !== undefined || !!item.fields?.length);

  const keep = useKeepFocus(() => article.current);
  React.useEffect(() => {
    const row = list.current?.querySelector<HTMLElement>("[aria-current]");
    const box = list.current;
    if (!row || !box) return;
    if (row.offsetTop < box.scrollTop) box.scrollTop = row.offsetTop;
    else if (row.offsetTop + row.offsetHeight > box.scrollTop + box.clientHeight) box.scrollTop = row.offsetTop + row.offsetHeight - box.clientHeight;
  }, [item?.id]);

  // Marked parts are numbered in reading order, their notes listed under the proposal
  const flags: Flag[] = [];
  const pieces = (t: ReviewText): Piece[] => (typeof t === "string" ? [{ text: t }] : t.map((p) => (typeof p === "string" ? { text: p } : { text: p.text, flag: flags.push({ note: p.note, source: p.source }) })));
  const render = (list: Piece[]) => list.map((p, i) => (p.flag ? <mark key={i} tabIndex={0} data-flag={p.flag} onFocus={() => setPeeked(p.flag!)} onBlur={() => setPeeked(0)} aria-describedby={`${id}-note-${p.flag}`}>{p.text}<sup aria-hidden="true">{p.flag}</sup></mark> : p.text));

  const finish = (result: ReviewResult) => {
    if (!item) return;
    const next = queue[at + 1] ?? queue[at - 1];
    void run(item.id, () => onDecide?.(item, result), () => {
      const good = result.decision === "approved";
      leave(article.current, article.current?.parentElement ?? null, [{ opacity: 1, transform: "none" }, { opacity: 0, transform: "translateY(-10px)" }], 150);
      leave(list.current?.querySelector<HTMLElement>("[aria-current]")?.parentElement, list.current, [{ opacity: 1 }, { opacity: 1, offset: 0.5 }, { opacity: 0 }], 300, (row) => {
        const time = row.querySelector("button > span > :last-child");
        if (time) time.textContent = good ? "✓ Approved" : "✕ Rejected";
      });
      setWay({ by: 1, wait: 80 });
      const tint = good ? "var(--ink)" : "var(--bad)";
      requestAnimationFrame(() => {
        if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
        root.current?.querySelector<HTMLElement>(`[data-act="${good ? "approve" : "reject"}"]`)?.animate?.([{ boxShadow: `0 0 0 3px color-mix(in srgb, ${tint} 45%, transparent)` }, { boxShadow: "0 0 0 7px transparent" }], 420);
      });
      setDecided((d) => [...d, { item, result }]);
      setCurrentId(next?.id ?? null);
      setMode(null);
      setSaid(`${result.decision === "approved" ? "Approved" : "Rejected"}: ${item.title}. ${waiting.length - 1} left.`);
    });
  };
  const approve = () => finish({ decision: "approved" });
  const reject = (reason?: string) => {
    if (!item || off) return;
    if (reason !== undefined || !reasons.length) finish({ decision: "rejected", ...(reason !== undefined && { reason }) });
    else setMode({ id: item.id, kind: "reject" });
  };
  const edit = () => {
    if (!item || !editable || off) return;
    setDraft({ text: item.body === undefined ? undefined : plain(item.body), fields: (item.fields ?? []).map((f) => plain(f.value)) });
    setMode({ id: item.id, kind: "edit" });
  };
  const save = () => {
    if (!item || kind !== "edit") return;
    const text = item.body !== undefined && draft.text !== plain(item.body) ? draft.text : undefined;
    const changed = item.fields?.some((f, i) => plain(f.value) !== draft.fields[i]);
    finish({ decision: "approved", ...(text !== undefined && { text }), ...(changed && { fields: item.fields!.map((f, i) => ({ label: f.label, value: draft.fields[i] })) }) });
  };
  const cancel = () => { if (!off) setMode(null); };
  const move = (by: number) => {
    const next = queue[at + by];
    if (next && !off) { setWay({ by, wait: 0 }); setCurrentId(next.id); setMode(null); }
  };
  const skip = () => {
    if (!item || off) return;
    setSkipped((s) => (s.includes(item.id) ? s : [...s, item.id]));
    setCurrentId((queue[at + 1] ?? queue[0]).id);
    setMode(null);
    setSaid(`Skipped: ${item.title}`);
    onSkip?.(item);
  };
  const undo = () => {
    if (!last) return;
    void run("undo", () => onUndo?.(last.item, last.result), () => {
      setDecided((d) => d.filter((x) => x !== last));
      setCurrentId(last.item.id);
      setMode(null);
      setSaid(`Back in the queue: ${last.item.title}`);
    });
  };
  const peek = (n: number) => article.current?.querySelectorAll<HTMLElement>("[data-flag]")[n]?.focus();
  const nextFlag = () => {
    const all = [...(article.current?.querySelectorAll<HTMLElement>("[data-flag]") ?? [])];
    all[(all.indexOf(document.activeElement as HTMLElement) + 1) % all.length]?.focus();
  };
  React.useImperativeHandle(ref, () => ({
    approve, reject, edit, save, cancel, skip, undo, peek,
    next: () => move(1), previous: () => move(-1), select: (x) => { if (!off) { setCurrentId(x); setMode(null); } },
  }));

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.defaultPrevented || e.altKey) return;
    const mod = e.metaKey || e.ctrlKey;
    const key = e.key.toLowerCase();
    const typing = (e.target as HTMLElement).matches("input, textarea, select, [contenteditable]");
    const act = (work: () => void) => { e.preventDefault(); if (!e.repeat) work(); };
    if (e.key === "Escape" && kind) return act(cancel);
    if (e.key === "Enter" && mod && kind === "edit") return act(save);
    if (typing) return;
    if (key === "z") return act(undo);
    if (mod || kind === "edit") return;
    if (kind === "reject" && /^[1-9]$/.test(e.key) && reasons[Number(e.key) - 1] !== undefined) return act(() => reject(reasons[Number(e.key) - 1]));
    // Arrows inside a diff scroll it
    if (e.key.startsWith("Arrow") && (e.target as HTMLElement).closest("pre")) return;
    if (key === "j" || e.key === "ArrowDown") { e.preventDefault(); move(1); }
    else if (key === "k" || e.key === "ArrowUp") { e.preventDefault(); move(-1); }
    else if (key === "a" && !kind) act(approve);
    else if (key === "e" && !kind) act(edit);
    else if (key === "r" && !kind) act(() => reject());
    else if (key === "s") act(skip);
    else if (key === "f") act(nextFlag);
  };

  const diff = (text: ReviewText, label: string, start = 1) => (
    <pre className="ami-review__diff ami-mono" tabIndex={0} role="region" aria-label={label}>
      {toLines(pieces(text), start).map((l, i) => (
        <span key={i} data-type={l.type}><span aria-hidden="true">{l.n ?? ""}</span>{l.type === "add" ? <span className="ami-sr">Added: </span> : l.type === "del" && <span className="ami-sr">Removed: </span>}{render(l.line)}{"\n"}</span>
      ))}
    </pre>
  );
  const hint = (key: string) => <kbd aria-hidden="true">{key}</kbd>;

  const proposal = item && (
    <>
      {kind === "edit" ? (
        <div className="ami-review__form">
          {item.fields?.map((f, i) => (
            <label key={i}>{f.label}<input className="ami-input" autoFocus={i === 0} readOnly={off} value={draft.fields[i] ?? ""} onChange={(e) => { const value = e.target.value; setDraft((d) => ({ ...d, fields: d.fields.map((x, n) => (n === i ? value : x)) })); }} /></label>
          ))}
          {item.body !== undefined && (
            <label>{item.bodyLabel ?? "Text"}<textarea className={cx("ami-input", item.format === "code" && "ami-mono")} autoFocus={!item.fields?.length} readOnly={off} rows={7} value={draft.text ?? ""} onChange={(e) => { const text = e.target.value; setDraft((d) => ({ ...d, text })); }} /></label>
          )}
        </div>
      ) : (
        <>
          {!!item.fields?.length && <dl>{item.fields.map((f, i) => <div key={i}><dt>{f.label}</dt><dd>{render(pieces(f.value))}</dd></div>)}</dl>}
          {item.body !== undefined && (
            <div className="ami-review__body">
              {item.bodyLabel && <h5>{item.bodyLabel}</h5>}
              {item.format === "code" ? diff(item.body, item.bodyLabel ?? "Proposed change") : <p>{render(pieces(item.body))}</p>}
            </div>
          )}
        </>
      )}
      {item.files?.map((f) => (
        <div key={f.path} className="ami-review__file">
          <p><span className="ami-mono">{f.path}</span><span>{f.added !== undefined && `+${f.added}`} {f.removed !== undefined && `-${f.removed}`}</span></p>
          {f.diff !== undefined && diff(f.diff, `Changes in ${f.path}`, f.start)}
        </div>
      ))}
      {!!item.steps?.length && (
        <ol className="ami-review__steps">
          {item.steps.map((s, i) => <li key={i}><span aria-hidden="true">{s.icon ?? i + 1}</span><div><b>{s.title}</b>{s.tool && <span className="ami-mono">{s.tool}</span>}{s.detail !== undefined && <p>{render(pieces(s.detail))}</p>}</div></li>)}
        </ol>
      )}
    </>
  );

  return (
    <section ref={root} className={cx("ami ami-panel ami-review", className)} aria-label={title} tabIndex={-1} onKeyDown={onKeyDown} {...keep}>
      <Base />
      <PanelStyle />
      <style href="ami-review-2" precedence="ami">{css}</style>
      <header className="ami-head">
        <h3>{title}</h3>
        <span><Roll text={`${done}`} /> of {all} reviewed</span>
        <div className="ami-head__end">
          {last && <button type="button" className="ami-btn" data-kind="quiet" aria-keyshortcuts="Z" aria-disabled={off} {...firm(undo)}>{busy === "undo" ? <Mark state="running" /> : <Icon name="undo" size={14} />}Undo</button>}
          <div className="ami-seg" role="group" aria-label="Show">
            {FILTERS.map(([key, label]) => <button key={key} type="button" aria-pressed={shown === key} onClick={() => { if (!off) { setShown(key); setMode(null); } }}>{label}</button>)}
          </div>
        </div>
      </header>
      <div className="ami-review__bar" aria-hidden="true"><i style={{ transform: `scaleX(${all ? done / all : 0})` }} /></div>
      {failed === "undo" && <p className="ami-review__error" role="alert">Couldn't take that back. The decision still stands, so try again.</p>}
      {item ? (
        <div className="ami-review__work">
          <ul ref={list} aria-label="Waiting for review">
            {queue.map((q) => {
              const age = time - q.createdAt;
              const late = age > sla;
              return (
                <li key={q.id} data-flip={q.id} className={first.has(q.id) ? undefined : "ami-review__new"}>
                  <button type="button" aria-current={q === item || undefined} onClick={() => { if (!off) { setCurrentId(q.id); setMode(null); } }}>
                    <b>{q.title}</b>
                    <span>
                      <span data-risk={q.risk}>{q.risk[0].toUpperCase() + q.risk.slice(1)} risk</span>
                      {unsure(q) && <span>Unsure</span>}
                      {skipped.includes(q.id) && <span>Skipped</span>}
                      <span data-late={late ? "late" : age > sla * 0.75 ? "soon" : undefined} suppressHydrationWarning>{waited(age)}{late && ", late"}</span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
          <div className="ami-review__item" aria-busy={off || undefined}>
            <div ref={article} key={item.id} tabIndex={-1} role="group" aria-labelledby={`${id}-title`} className="ami-review__scroll" style={{ "--from": `${way.by * 12}px`, "--wait": `${way.wait}ms` } as React.CSSProperties}>
              <p className="ami-review__who">
                {item.icon && <i aria-hidden="true">{item.icon}</i>}
                <b>{item.agent}</b>{item.model && <span>{item.model}</span>}<span>{item.type}</span>
                <span data-unsure={unsure(item) || undefined}>{Math.round((Number.isFinite(item.confidence) ? item.confidence : 0) * 100)}% sure</span>
              </p>
              <h4 id={`${id}-title`}>{item.title}</h4>
              {item.reasoning && <p className="ami-review__why">{item.reasoning}</p>}
              {proposal}
              {flags.length > 0 && kind !== "edit" && (
                <div className="ami-review__flags">
                  <h5>Not sure about</h5>
                  <ol>{flags.map((f, i) => <li key={i} id={`${id}-note-${i + 1}`} data-on={peeked === i + 1 || undefined}><span aria-hidden="true">{i + 1}</span><p>{f.note}{f.source && <small>{f.source}</small>}</p></li>)}</ol>
                </div>
              )}
              {!!item.sources?.length && <p className="ami-review__sources">Based on {item.sources.join(", ")}</p>}
            </div>
            {failed === item.id && <p className="ami-review__error" role="alert">That didn't go through, so it is still waiting. Try again.</p>}
            {kind === "reject" ? (
              <div className="ami-review__foot" role="group" aria-label="Why reject it?">
                <span>Why?</span>
                {reasons.map((r, i) => <button key={r} type="button" className="ami-btn" autoFocus={i === 0} aria-disabled={off} aria-keyshortcuts={i < 9 ? `${i + 1}` : undefined} {...firm(() => reject(r))}>{r}{i < 9 && hint(`${i + 1}`)}</button>)}
                <button type="button" className="ami-btn" data-kind="quiet" aria-keyshortcuts="Escape" onClick={cancel}>Cancel</button>
              </div>
            ) : kind === "edit" ? (
              <div className="ami-review__foot">
                <button type="button" className="ami-btn" aria-keyshortcuts="Escape" aria-disabled={off} onClick={cancel}>Cancel</button>
                <button type="button" className="ami-btn" data-kind="primary" aria-keyshortcuts="Meta+Enter Control+Enter" aria-disabled={off} {...firm(save)}>{off && <Mark state="running" />}Approve with edits</button>
              </div>
            ) : (
              <div className="ami-review__foot">
                <button type="button" className="ami-btn" data-kind="quiet" aria-keyshortcuts="S" aria-disabled={off} {...firm(skip)}>Skip{hint("S")}</button>
                {editable && <button type="button" className="ami-btn" data-kind="quiet" aria-keyshortcuts="E" aria-disabled={off} onClick={edit}>Edit{hint("E")}</button>}
                <button type="button" className="ami-btn" data-act="reject" aria-keyshortcuts="R" aria-disabled={off} {...firm(() => reject())}>Reject{hint("R")}</button>
                <button type="button" className="ami-btn" data-kind="primary" data-act="approve" aria-keyshortcuts="A" aria-disabled={off} {...firm(approve)}>{busy === item.id && <Mark state="running" />}Approve{hint("A")}</button>
              </div>
            )}
          </div>
        </div>
      ) : (
        <div ref={article} tabIndex={-1} className="ami-review__none">
          {waiting.length ? `Nothing matches this filter. ${waiting.length} still ${waiting.length === 1 ? "waits" : "wait"} under All.` : decided.length ? "All reviewed. New items show up here." : "What your agents want to do shows up here for review."}
        </div>
      )}
      <span className="ami-sr" role="status">{said}</span>
    </section>
  );
}

const css = `
.ami-review { container-type: inline-size; }
.ami-review:focus, .ami-review [role="group"]:focus, .ami-review__none:focus { outline: none; }
.ami-review__work { display: grid; grid-template-columns: 280px minmax(0, 1fr); }
.ami-review__work > ul { position: relative; max-height: 620px; padding: 6px; border-right: 1px solid var(--line); overflow-y: auto; }
.ami-review__work > ul button { display: grid; gap: 1px; width: 100%; padding: 8px 10px; border: 0; border-radius: 6px; background: none; text-align: left; cursor: pointer; }
.ami-review__work > ul button:hover { background: var(--bg); }
.ami-review__work > ul button[aria-current] { background: var(--fill); }
.ami-review__work > ul b { overflow: hidden; font-weight: 500; text-overflow: ellipsis; white-space: nowrap; }
.ami-review__work > ul button > span { display: flex; gap: 10px; color: var(--muted); font-size: 12px; white-space: nowrap; }
.ami-review__work > ul [data-risk="high"] { color: var(--bad); }
.ami-review [data-late] { color: var(--warn); }
.ami-review [data-late="late"] { color: var(--bad); }
.ami-review__work > ul button > span > :last-child { margin-left: auto; }
.ami-review__item { position: relative; display: flex; flex-direction: column; min-width: 0; min-height: 420px; }
.ami-review__scroll { flex: 1; padding: 14px 18px 18px; background: var(--surface); animation: ami-review-in 260ms var(--ease) var(--wait, 0ms) backwards; }
.ami-review__who { display: flex; flex-wrap: wrap; align-items: center; gap: 0 12px; color: var(--muted); font-size: 12px; }
.ami-review__who b { color: var(--ink); font-weight: 500; }
.ami-review__who i { display: grid; place-items: center; width: 16px; height: 16px; font-style: normal; }
.ami-review__who [data-unsure] { color: var(--warn); }
.ami-review h4 { margin-top: 5px; font-size: 18px; font-weight: 600; letter-spacing: -0.03em; line-height: 1.3; overflow-wrap: anywhere; }
.ami-review__why { max-width: 64ch; margin-top: 4px; color: var(--body); overflow-wrap: anywhere; }
.ami-review dl { margin-top: 14px; padding: 6px 0; border-block: 1px solid var(--line); }
.ami-review dl > div { display: grid; grid-template-columns: minmax(80px, 22%) minmax(0, 1fr); gap: 14px; padding: 4px 0; }
.ami-review dt, .ami-review h5 { margin: 0; color: var(--muted); font-size: 14px; font-weight: 400; }
.ami-review dd { overflow-wrap: anywhere; }
.ami-review__body { margin-top: 14px; }
.ami-review__body p { max-width: 68ch; margin-top: 3px; white-space: pre-wrap; overflow-wrap: anywhere; }
.ami-review mark { border-bottom: 1.5px solid var(--warn); background: color-mix(in srgb, var(--warn) 9%, var(--surface)); color: var(--ink); }
.ami-review mark:focus-visible { border-radius: 2px; }
.ami-review sup { margin-left: 2px; font-size: 11px; font-weight: 500; line-height: 0; }
.ami-review__file { margin-top: 14px; }
.ami-review__file > p { display: flex; justify-content: space-between; gap: 12px; margin-bottom: 5px; overflow-wrap: anywhere; }
.ami-review__file > p > span:last-child { flex: none; color: var(--muted); font-size: 12px; }
.ami-review__diff { padding: 8px 0; border: 1px solid var(--line); border-radius: 6px; background: var(--bg); overflow: auto; font-size: 12.5px; line-height: 1.65; }
.ami-review__diff > span { display: block; width: max-content; min-width: 100%; padding-right: 12px; color: var(--body); }
.ami-review__diff > span > span:first-child { display: inline-block; width: 40px; margin-right: 10px; padding-right: 8px; color: var(--muted); text-align: right; user-select: none; }
.ami-review__diff > [data-type="add"] { color: var(--good); }
.ami-review__diff > [data-type="del"] { color: var(--bad); }
.ami-review__diff > [data-type="hunk"] { color: var(--muted); }
.ami-review__steps { margin-top: 14px; }
.ami-review__steps li, .ami-review__flags li { display: flex; gap: 10px; padding: 5px 0; }
.ami-review__steps li > span, .ami-review__flags li > span { flex: none; display: grid; place-items: center; width: 20px; height: 20px; border: 1px solid var(--line); border-radius: 50%; font-size: 12px; }
.ami-review__steps b { margin-right: 10px; font-weight: 500; }
.ami-review__steps .ami-mono { color: var(--muted); }
.ami-review__steps p { color: var(--body); overflow-wrap: anywhere; }
.ami-review__flags { margin-top: 16px; }
.ami-review__flags li > span { border: 0; border-bottom: 1.5px solid var(--warn); border-radius: 0; font-weight: 500; }
.ami-review__flags p { min-width: 0; overflow-wrap: anywhere; }
.ami-review__flags small { margin-left: 10px; color: var(--muted); font-size: 12px; }
.ami-review__sources { margin-top: 14px; color: var(--muted); font-size: 12px; overflow-wrap: anywhere; }
.ami-review__form { display: grid; gap: 10px; margin-top: 14px; }
.ami-review__form label { display: grid; gap: 4px; font-size: 12px; font-weight: 500; }
.ami-review__form .ami-input { font-size: 14px; font-weight: 400; resize: vertical; }
.ami-review__error { padding: 10px 18px; color: var(--bad); }
.ami-review__foot { position: sticky; bottom: 0; display: flex; flex-wrap: wrap; align-items: center; justify-content: flex-end; gap: 8px; padding: 10px 12px; border-top: 1px solid var(--line); background: var(--surface); }
.ami-review__foot > span { margin-right: auto; padding-left: 6px; }
.ami-review kbd { font: inherit; font-size: 12px; font-weight: 400; }
.ami-review__none { padding: 48px 16px; color: var(--muted); text-align: center; }
@keyframes ami-review-in { from { opacity: 0; transform: translateY(var(--from, 12px)); } }
.ami-review__bar { height: 2px; margin-top: -1px; background: var(--line); }
.ami-review__bar i { display: block; height: 100%; background: var(--ink); transform-origin: left; transition: transform 500ms var(--ease); }
.ami-review__new { border-radius: 6px; animation: ami-review-new 1.4s ease-out backwards; }
@keyframes ami-review-new { from { opacity: 0; background: var(--fill); } 25% { opacity: 1; background: color-mix(in srgb, var(--accent) 12%, var(--surface)); } }
.ami-review__flags li[data-on] { animation: ami-review-note 260ms var(--ease); background: var(--bg); border-radius: 6px; }
@keyframes ami-review-note { from { opacity: 0.4; transform: scale(0.97); } }
@container (max-width: 680px) {
  .ami-review__work { grid-template-columns: minmax(0, 1fr); }
  .ami-review__work > ul { max-height: 168px; border-right: 0; border-bottom: 1px solid var(--line); }
  .ami-review__item { min-height: 0; }
}
@container (max-width: 440px) {
  .ami-review__scroll { padding: 12px 14px 16px; }
  .ami-review kbd { display: none; }
  .ami-review__foot .ami-btn { flex: 1 1 auto; padding: 0 8px; }
}
@media (pointer: coarse) { .ami-review kbd { display: none; } }
`;
