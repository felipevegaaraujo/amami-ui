"use client";

import * as React from "react";

/*
 * Decision Tree: an agent at a fork shows each way on and what it would change. You pick a
 * branch or write your own. Self-contained; MIT, amami-ui.
 */

/** A plain line, or pieces of one where some carry the agent's note */
export type DecisionText = string | (string | { text: string; note: string; source?: string })[];

export type DecisionOption = {
  label: string;
  /** What this branch leads to, one line each */
  effects?: DecisionText[];
  /** The agent's own preference */
  pick?: boolean;
};

export type Decision = {
  id: string;
  question: string;
  context?: string;
  agent: string;
  model?: string;
  icon?: React.ReactNode;
  risk?: "high" | "medium" | "low";
  /** Two to four */
  options: DecisionOption[];
};

export type DecisionChoice = { index: number; option: DecisionOption } | { other: string };

export type DecisionTreeHandle = {
  /** Lights a branch, or none with null */
  hover: (index: number | null) => void;
  choose: (index: number) => void;
  /** Opens "Something else" with this text */
  setOther: (text: string) => void;
  send: () => void;
  next: () => void;
  previous: () => void;
  /** Shows the next note */
  peek: () => void;
};

export type DecisionTreeProps = {
  /** Everything waiting for a call */
  decisions: Decision[];
  /** Return text to show the agent's answer under the branch */
  onChoose?: (decision: Decision, choice: DecisionChoice) => string | void | Promise<string | void>;
  /** Offers a branch for your own instruction */
  allowOther?: boolean;
  title?: string;
  className?: string;
  ref?: React.Ref<DecisionTreeHandle>;
};

/* amami:shared core mark panel icon act firm motion seen morph */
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

const RISKS = { high: "High risk", medium: "Some risk", low: "Low risk" };

export function DecisionTree({ decisions, onChoose, allowOther = true, title = "Decisions", className, ref }: DecisionTreeProps) {
  const id = React.useId();
  const root = React.useRef<HTMLElement>(null);
  const tree = React.useRef<HTMLDivElement>(null);
  const heading = React.useRef<HTMLHeadingElement>(null);
  const field = React.useRef<HTMLTextAreaElement>(null);
  const after = React.useRef<HTMLDivElement>(null);
  const [gone, setGone] = React.useState<string[]>([]);
  const [at, setAt] = React.useState<string | null>(null);
  // The one just decided stays on screen until you go on, even when the list drops it
  const [made, setMade] = React.useState<{ decision: Decision; choice: DecisionChoice; reply?: string } | null>(null);
  const [lit, setLit] = React.useState<number | null>(null);
  const [other, setOther] = React.useState<string | null>(null);
  const [note, setNote] = React.useState<string | null>(null);
  const { busy, failed, run } = useAct();
  useSeen(root);
  useMorph(tree);

  const left = decisions.filter((d) => !gone.includes(d.id));
  const index = Math.max(0, left.findIndex((d) => d.id === at));
  const now = made?.decision ?? left[index];
  const chosen = made && ("other" in made.choice ? now!.options.length : made.choice.index);

  const refocus = (to: React.RefObject<HTMLElement | null>) => {
    if (root.current?.contains(document.activeElement)) requestAnimationFrame(() => to.current?.focus({ preventScroll: true }));
  };
  const show = (decision?: Decision) => {
    setMade(null); setOther(null); setNote(null); setLit(null);
    setAt(decision?.id ?? null);
    refocus(heading);
  };
  const go = (by: number) => {
    if (busy) return;
    if (made) return show(left[index]);
    const to = left[index + by];
    if (to) show(to);
  };
  const decide = (choice: DecisionChoice) => {
    if (!now || made) return;
    let reply: string | void;
    void run("choose", () => {
      const result = onChoose?.(now, choice);
      return result instanceof Promise ? result.then((r) => { reply = r; }) : (reply = result);
    }, () => {
      setAt((left[index + 1] ?? left[index - 1])?.id ?? null);
      setGone((g) => [...g, now.id]);
      setMade({ decision: now, choice, reply: reply || undefined });
      setOther(null);
      refocus(after);
    });
  };
  const choose = (i: number) => { const option = now?.options[i]; if (option) decide({ index: i, option }); };
  const send = () => { const text = other?.trim(); if (text) decide({ other: text }); };
  const openOther = (text = "") => { if (made || busy) return; setOther(text); requestAnimationFrame(() => field.current?.focus()); };
  const notes = (now?.options ?? []).flatMap((o, i) => (o.effects ?? []).flatMap((e, j) => (typeof e === "string" ? [] : e.flatMap((p, k) => (typeof p === "string" ? [] : [`${i}-${j}-${k}`])))));
  const peek = () => setNote(notes.length ? notes[(notes.indexOf(note ?? "") + 1) % notes.length] : null);
  React.useImperativeHandle(ref, () => ({ hover: setLit, choose, setOther: openOther, send, next: () => go(1), previous: () => go(-1), peek }));

  const keys = (e: React.KeyboardEvent) => {
    if (e.key === "Escape" && (note !== null || other !== null)) {
      e.preventDefault();
      if (note !== null) return setNote(null);
      setOther(null);
      requestAnimationFrame(() => root.current?.querySelector<HTMLElement>("[data-other]")?.focus());
      return;
    }
    if (!now || e.metaKey || e.ctrlKey || e.altKey || (e.target as HTMLElement).closest("textarea")) return;
    const n = Number(e.key);
    const act = n >= 1 && n <= now.options.length ? () => choose(n - 1)
      : allowOther && n === now.options.length + 1 ? () => openOther()
        : { ArrowRight: () => go(1), j: () => go(1), ArrowLeft: () => go(-1), k: () => go(-1), f: peek }[e.key];
    if (!act || e.repeat) return;
    e.preventDefault();
    act();
  };

  const effect = (text: DecisionText, key: string) => {
    if (typeof text === "string") return text;
    return text.map((p, k) => {
      if (typeof p === "string") return p;
      const mine = `${key}-${k}`;
      return (
        <React.Fragment key={k}>
          <button type="button" className="ami-fork__flag" aria-expanded={note === mine} aria-describedby={note === mine ? `${id}-${mine}` : undefined} onClick={() => setNote(note === mine ? null : mine)}>{p.text}</button>
          {note === mine && <span className="ami-fork__note ami-pop-in" id={`${id}-${mine}`}>{p.note}{p.source && <span> From {p.source}.</span>}</span>}
        </React.Fragment>
      );
    });
  };
  const branch = (i: number) => ({ "--i": i } as React.CSSProperties);

  return (
    <section ref={root} className={cx("ami ami-panel ami-fork", className)} aria-label={title} onKeyDown={keys}>
      <Base />
      <PanelStyle />
      <MotionStyle />
      <style href="ami-fork-1" precedence="ami">{css}</style>
      <header className="ami-head">
        <h3>{title}</h3>
        <span role="status">{left.length ? `${left.length} ${left.length === 1 ? "needs" : "need"} you` : "Nothing needs you"}</span>
        {!made && left.length > 1 && (
          <div className="ami-head__end">
            <button type="button" className="ami-btn ami-fork__nav" aria-label="Previous decision" aria-keyshortcuts="ArrowLeft K" aria-disabled={index === 0} onClick={() => go(-1)}><Icon name="left" /></button>
            <button type="button" className="ami-btn ami-fork__nav" aria-label="Next decision" aria-keyshortcuts="ArrowRight J" aria-disabled={index === left.length - 1} onClick={() => go(1)}><Icon name="right" /></button>
          </div>
        )}
      </header>
      <div ref={tree}>
        {!now ? <p className="ami-fork__empty">{gone.length ? "All decided. New questions show up here." : "When an agent is unsure how to go on, its question shows up here."}</p> : (
          <div className="ami-fork__tree" key={now.id} data-lit={lit !== null || made ? "" : undefined}>
            <div className="ami-fork__question ami-in">
              <p className="ami-fork__who">{now.icon && <span aria-hidden="true">{now.icon}</span>}<b>{now.agent}</b>{now.model && <span>{now.model}</span>}{now.risk && now.risk !== "low" && <span data-risk={now.risk}>{RISKS[now.risk]}</span>}</p>
              <h4 ref={heading} tabIndex={-1}>{now.question}</h4>
              {now.context && <p>{now.context}</p>}
            </div>
            <ol aria-label="Ways to go on">
              {now.options.map((o, i) => (
                <li key={i} style={branch(i)} data-lit={(lit === i || chosen === i) || undefined} data-made={chosen === i || undefined} data-out={(made && chosen !== i) || undefined} onPointerEnter={() => setLit(i)} onPointerLeave={() => setLit(null)}>
                  <button type="button" className="ami-fork__way" aria-keyshortcuts={`${i + 1}`} aria-disabled={!!busy || !!made} aria-pressed={made ? chosen === i : undefined} {...firm(() => choose(i))}>
                    <kbd aria-hidden="true">{made && chosen === i ? <span className="ami-pop-in"><Icon name="check" size={13} /></span> : i + 1}</kbd>
                    <span><b>{o.label}</b>{o.pick && <span>Agent’s pick</span>}</span>
                  </button>
                  {!!o.effects?.length && <ul>{o.effects.map((e, j) => <li key={j}>{effect(e, `${i}-${j}`)}</li>)}</ul>}
                </li>
              ))}
              {allowOther && (!made || "other" in made.choice) && (
                <li style={branch(now.options.length)} data-lit={(other !== null || !!made) || undefined} data-made={!!made || undefined}>
                  {made && "other" in made.choice ? <p className="ami-fork__way" data-said=""><kbd aria-hidden="true"><Icon name="check" size={13} /></kbd><span><b>{made.choice.other}</b></span></p>
                    : other === null ? (
                      <button type="button" className="ami-fork__way" data-other="" aria-keyshortcuts={`${now.options.length + 1}`} aria-disabled={!!busy} onClick={() => openOther()}>
                        <kbd aria-hidden="true">{now.options.length + 1}</kbd><span><b>Something else…</b></span>
                      </button>
                    ) : (
                      <form className="ami-pop-in" onSubmit={(e) => { e.preventDefault(); send(); }}>
                        <textarea
                          ref={field} className="ami-input" rows={2} aria-label="Tell the agent what to do instead" placeholder="Tell the agent what to do instead" value={other}
                          onChange={(e) => setOther(e.target.value)}
                          onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); if (!e.repeat) send(); } }}
                        />
                        <div><button type="submit" className="ami-btn" data-kind="primary" disabled={!other.trim() || !!busy}>Send</button><button type="button" className="ami-btn" onClick={() => { setOther(null); refocus(heading); }}>Cancel</button></div>
                      </form>
                    )}
                </li>
              )}
            </ol>
          </div>
        )}
        <div role="status" className="ami-fork__foot">
          {busy && <p><Mark state="running" /><span className="ami-shimmer">Telling {now?.agent ?? "the agent"}</span></p>}
          {failed && <p><Mark state="failed" />That didn’t reach the agent. Pick again to retry.</p>}
          {made && (
            <div ref={after} tabIndex={-1} className="ami-in">
              <Mark state="done" /><p>{made.reply ?? `${made.decision.agent} goes on with this.`}</p>
              <button type="button" className="ami-btn" onClick={() => go(1)}>{left.length ? "Next decision" : "Done"}</button>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

const css = `
.ami-fork { container-type: inline-size; }
.ami-fork__nav { width: 32px; padding: 0; }
.ami-fork__empty { padding: 20px 16px; color: var(--muted); }
.ami-fork__tree { display: grid; grid-template-columns: minmax(0, 0.8fr) minmax(0, 2fr); padding: 16px; }
.ami-fork__question { align-self: center; padding: 14px; border: 1px solid var(--ink); border-radius: 8px; background: var(--surface); }
.ami-fork__who { display: flex; flex-wrap: wrap; align-items: center; gap: 0 8px; margin-bottom: 6px; color: var(--muted); font-size: 12px; }
.ami-fork__who b { color: var(--ink); font-weight: 500; }
.ami-fork__who > span[aria-hidden] { display: inline-grid; width: 14px; height: 14px; }
.ami-fork__who [data-risk="high"] { color: var(--bad); }
.ami-fork__who [data-risk="medium"] { color: var(--warn); }
.ami-fork h4 { font-size: 16px; font-weight: 600; letter-spacing: -0.02em; line-height: 1.3; text-wrap: balance; }
.ami-fork h4:focus-visible { outline: none; }
.ami-fork__question > h4 + p { margin-top: 6px; color: var(--body); }
.ami-fork__tree > ol { position: relative; align-self: center; min-width: 0; padding-left: 44px; }
.ami-fork__tree > ol::before { content: ""; position: absolute; left: 0; top: 50%; width: 22px; border-top: 1px solid var(--ink); transform-origin: left; animation: ami-grow-x 200ms ease-in 220ms backwards; }
.ami-fork__tree > ol > li { --wire: var(--strong); --at: calc(560ms + var(--i) * 80ms); position: relative; display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1.25fr); align-items: center; padding: 5px 0; }
.ami-fork__tree > ol > li::before { content: ""; position: absolute; left: -22px; top: 50%; width: 22px; border-top: 1px solid var(--wire); transform-origin: left; transition: border-color 160ms; animation: ami-grow-x 200ms var(--ease) var(--at) backwards; }
.ami-fork__tree > ol > li::after { content: ""; position: absolute; left: -22px; top: 0; bottom: 0; border-left: 1px solid var(--strong); animation: ami-fork-fade 240ms ease-out 400ms backwards; }
.ami-fork__tree > ol > li:first-child::after { top: 50%; transform-origin: bottom; }
.ami-fork__tree > ol > li:last-child::after { bottom: 50%; transform-origin: top; }
.ami-fork__tree > ol > li:is([data-lit], :focus-within) { --wire: var(--ink); }
.ami-fork__tree > ol > li[data-out], .ami-fork__tree[data-lit] > ol > li:not([data-lit], :focus-within) { --wire: var(--line); }
.ami-fork__way { display: flex; align-items: flex-start; gap: 10px; width: 100%; min-height: 46px; padding: 11px 12px; border: 1px solid var(--strong); border-radius: 8px; background: var(--surface); text-align: left; cursor: pointer; transition: border-color 160ms, color 160ms; animation: ami-in 360ms var(--ease) calc(var(--at) + 100ms) backwards; }
.ami-fork__way:is(:hover, :focus-visible), .ami-fork li[data-lit] > .ami-fork__way { border-color: var(--ink); }
.ami-fork__way[aria-disabled="true"], .ami-fork__way[data-said] { cursor: default; }
.ami-fork li[data-out] > .ami-fork__way, .ami-fork__tree[data-lit] li:not([data-lit], :focus-within) > .ami-fork__way { border-color: var(--line); color: var(--muted); }
.ami-fork__way kbd { flex: none; display: grid; place-items: center; width: 20px; height: 20px; border-radius: 4px; background: var(--fill); color: var(--ink); font-family: inherit; font-size: 12px; transition: background-color 160ms; }
.ami-fork__way kbd > * { display: grid; }
.ami-fork__way[aria-pressed="true"] kbd, .ami-fork__way[data-said] kbd { background: var(--ink); color: var(--surface); }
.ami-fork__way > span { display: grid; min-width: 0; overflow-wrap: anywhere; line-height: 20px; }
.ami-fork__way b { font-weight: 500; }
.ami-fork__way b + span { color: var(--muted); font-size: 12px; line-height: 17px; }
.ami-fork__way[data-other] { border-style: dashed; }
.ami-fork__tree > ol ul { position: relative; margin-left: 34px; padding: 3px 0 3px 12px; border-left: 1px solid var(--wire); color: var(--body); transition: border-color 160ms, color 160ms; animation: ami-fork-fade 300ms ease-out calc(var(--at) + 420ms) backwards; }
.ami-fork__tree > ol ul::before { content: ""; position: absolute; right: 100%; top: 50%; width: 34px; border-top: 1px solid var(--wire); transform-origin: left; animation: ami-grow-x 220ms var(--ease) calc(var(--at) + 260ms) backwards; }
.ami-fork__tree > ol > li[data-made] > ul::before { height: 0; animation: ami-fork-go 460ms var(--ease) backwards; }
@keyframes ami-fork-fade { from { opacity: 0; } }
@keyframes ami-fork-go { from { transform: scaleX(0); border-top-width: 3px; } }
[data-unseen] .ami-fork__tree :is(*, *::before, *::after) { animation-play-state: paused; }
.ami-fork ul > li { padding: 2px 0; overflow-wrap: anywhere; }
.ami-fork li[data-out] ul, .ami-fork__tree[data-lit] li:not([data-lit], :focus-within) > ul { color: var(--muted); }
.ami-fork__flag { display: inline; padding: 0; border: 0; background: none; color: var(--warn); font: inherit; text-align: left; text-decoration: underline dotted; text-underline-offset: 3px; cursor: pointer; }
.ami-fork__flag:hover { text-decoration-style: solid; }
.ami-fork__note { display: block; margin: 4px 0 4px; padding: 8px 10px; border-radius: 6px; background: var(--fill); color: var(--ink); font-size: 12px; }
.ami-fork form { grid-column: 1 / -1; display: grid; gap: 8px; }
.ami-fork textarea { display: block; min-height: 54px; max-height: 96px; resize: none; field-sizing: content; }
.ami-fork form > div { display: flex; gap: 8px; }
.ami-fork__foot > * { display: flex; align-items: center; gap: 9px; padding: 11px 10px 11px 16px; border-top: 1px solid var(--line); color: var(--body); }
.ami-fork__foot > div { background: var(--bg); }
.ami-fork__foot > div:focus-visible { outline: none; }
.ami-fork__foot .ami-btn { flex: none; margin-left: auto; }
@container (max-width: 680px) {
  .ami-fork__tree { grid-template-columns: minmax(0, 1fr); padding: 12px; }
  .ami-fork__tree > ol { padding: 6px 0 0 26px; justify-self: stretch; }
  .ami-fork__tree > ol::before { left: 10px; top: 0; width: 0; height: 6px; border-top: 0; border-left: 1px solid var(--strong); }
  .ami-fork__tree > ol > li { grid-template-columns: minmax(0, 1fr); }
  .ami-fork__tree > ol > li::before { left: -16px; top: 28px; width: 16px; }
  .ami-fork__tree > ol > li::after, .ami-fork__tree > ol > li:first-child::after { left: -16px; top: 0; }
  .ami-fork__tree > ol > li:last-child::after { bottom: auto; height: 28px; }
  .ami-fork__tree > ol ul { margin: 0 0 4px 21px; padding: 6px 0 0 14px; }
  .ami-fork__tree > ol ul::before { display: none; }
}
`;
