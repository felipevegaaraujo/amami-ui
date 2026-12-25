"use client";

import * as React from "react";

/*
 * Root Cause Tree: a fault tree. The failure on top, what could have caused it below, gates that
 * say whether any or all of them are needed, and the proof for each. Self-contained; MIT, amami-ui.
 */

export type CauseStatus = "open" | "checking" | "ruled-out" | "confirmed";

export type Cause = {
  id: string;
  title: string;
  /** A small mark before the title */
  icon?: React.ReactNode;
  /** Files it touches */
  files?: string[];
  /** For its children: any one is enough (or), or only all of them together (and) */
  gate?: "or" | "and";
  /** A confirmed cause without children is a root cause */
  status?: CauseStatus;
  /** Why it was ruled out or confirmed, in a sentence */
  verdict?: string;
  evidence?: { kind: string; source?: string; content: string };
  /** When it was checked, ms into the investigation */
  at?: number;
  children?: Cause[];
};

export type RootCauseTreeProps = {
  /** The failure on top; its children are the first hypotheses */
  failure: Cause & { detail?: string };
  /** Shows Fix it and Retry from here on a root cause */
  onAction?: (cause: Cause, action: "fix" | "retry") => void;
  formatTime?: (ms: number) => string;
  title?: string;
  className?: string;
};

/* amami:shared core mark width panel motion seen morph */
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

type Node = { cause: Cause; parent?: Node; kids: Node[]; depth: number; slot: number };
type Spot = { x: number; y: number; w: number; h: number };

const WORDS = { open: "Not checked yet", checking: "Checking", "ruled-out": "Ruled out", confirmed: "Confirmed" };
const MARKED: Record<CauseStatus, MarkState> = { open: "queued", checking: "running", "ruled-out": "stopped", confirmed: "done" };
const clock = (ms: number) => { const s = Math.max(0, Math.round((ms || 0) / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };
const statusOf = (n: Node): CauseStatus => n.cause.status ?? "open";
const isRoot = (n: Node) => !!n.parent && !n.kids.length && statusOf(n) === "confirmed";
const GATES = {
  or: "M-10 8Q0 2 10 8C10 -2 5 -8 0 -11C-5 -8 -10 -2 -10 8Z",
  and: "M-10 8H10V-1A10 10 0 0 0 -10 -1Z",
};

/** Flattens the tree top down. An id that comes up again, as in a cycle, is left out. */
function flatten(failure: Cause) {
  const all: Node[] = [];
  const seen = new Set<string>();
  let leaves = 0;
  const walk = (cause: Cause, depth: number, parent?: Node): Node | undefined => {
    if (seen.has(cause.id)) return;
    seen.add(cause.id);
    const node: Node = { cause, parent, kids: [], depth, slot: 0 };
    all.push(node);
    node.kids = (cause.children ?? []).flatMap((c) => walk(c, depth + 1, node) ?? []);
    node.slot = node.kids.length ? (node.kids[0].slot + node.kids[node.kids.length - 1].slot) / 2 : leaves++;
    return node;
  };
  walk(failure, 0);
  return { all, leaves, depth: Math.max(...all.map((n) => n.depth)) };
}

/** A tree when every card gets 132px, else an indented list. */
function layout(all: Node[], leaves: number, depth: number, width: number) {
  const slot = Math.min(236, (width - 20) / leaves);
  const wide = slot >= 144;
  const spots = new Map<Node, Spot>();
  if (wide) {
    const from = (width - slot * leaves) / 2;
    for (const n of all) spots.set(n, { x: from + n.slot * slot + 6, y: 18 + n.depth * 142, w: slot - 12, h: 76 });
    return { wide, spots, height: 18 + depth * 142 + 76 + 20 };
  }
  const step = Math.min(20, Math.max(0, width - 24 - 170) / Math.max(1, depth));
  all.forEach((n, i) => spots.set(n, { x: 12 + n.depth * step, y: 12 + i * 80, w: width - 24 - n.depth * step, h: 72 }));
  return { wide, spots, height: 12 + all.length * 80 + 4 };
}

export function RootCauseTree({ failure, onAction, formatTime = clock, title = "Root cause", className }: RootCauseTreeProps) {
  const id = React.useId();
  const root = React.useRef<HTMLElement>(null);
  const box = React.useRef<HTMLDivElement>(null);
  const proof = React.useRef<HTMLDivElement>(null);
  const width = useWidth(box) || 760;
  const [picked, setPicked] = React.useState<string | null>(null);
  const [stop, setStop] = React.useState(failure.id);
  useSeen(root);
  useMorph(proof);

  const { all, leaves, depth } = flatten(failure);
  const { wide, spots, height } = layout(all, leaves, depth, width);
  const causes = all.filter((n) => n.parent);
  const roots = causes.filter(isRoot);
  // From each root cause up to the failure
  const way = new Map<Node, number>();
  for (const r of roots) for (let n: Node | undefined = r, i = 0; n; n = n.parent, i++) way.set(n, Math.min(i, way.get(n) ?? Infinity));
  const checking = causes.filter((n) => statusOf(n) === "checking");
  const chosen = all.find((n) => n.cause.id === picked);
  const shown = chosen ?? checking[checking.length - 1] ?? roots[0];
  const tab = all.some((n) => n.cause.id === stop) ? stop : failure.id;
  const checked = causes.filter((n) => ["ruled-out", "confirmed"].includes(statusOf(n))).length;
  const status = checking.length ? `Checking ${checking[checking.length - 1].cause.title}` : roots.length ? `${roots.length === 1 ? "Cause" : `${roots.length} causes`} found, ${checked} of ${causes.length} checked` : causes.length ? `${checked} of ${causes.length} checked` : "No hypothesis yet";

  const word = (n: Node) => (!n.parent ? failure.detail ?? "Failed" : isRoot(n) ? "Root cause" : WORDS[statusOf(n)]);
  const gate = (n: Node) => (n.kids.length > 1 ? (n.cause.gate === "and" ? "All together" : "Any one") : "");
  const keys = (e: React.KeyboardEvent, n: Node) => {
    if (e.key === "Enter" || e.key === " ") { e.preventDefault(); if (!e.repeat) setPicked(picked === n.cause.id ? null : n.cause.id); return; }
    const row = wide ? all.filter((o) => o.depth === n.depth).sort((a, b) => a.slot - b.slot) : all;
    const i = row.indexOf(n);
    const to = {
      ArrowUp: wide ? n.parent : row[i - 1], ArrowDown: wide ? n.kids[0] : row[i + 1],
      ArrowLeft: wide ? row[i - 1] : n.parent, ArrowRight: wide ? row[i + 1] : n.kids[0],
      Home: all[0], End: all[all.length - 1],
    }[e.key];
    if (!["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Home", "End"].includes(e.key)) return;
    e.preventDefault();
    if (to) document.getElementById(`${id}-${to.cause.id}`)?.focus();
  };

  const line = (n: Node) => {
    const a = spots.get(n.parent!)!;
    const b = spots.get(n)!;
    if (!wide) return { down: `M${a.x + 9} ${a.y + a.h}V${b.y + b.h / 2}H${b.x}`, up: `M${b.x} ${b.y + b.h / 2}H${a.x + 9}V${a.y + a.h}` };
    const px = a.x + a.w / 2;
    const cx = b.x + b.w / 2;
    const top = a.y + a.h + (n.parent!.kids.length > 1 ? 33 : 0);
    const mid = a.y + a.h + 48;
    return { down: `M${px} ${top}V${mid}H${cx}V${b.y}`, up: `M${cx} ${b.y}V${mid}H${px}V${top}` };
  };

  return (
    <section
      ref={root} className={cx("ami ami-panel ami-cause", className)} aria-label={title}
      onKeyDown={(e) => {
        if (e.key !== "Escape" || !chosen) return;
        e.preventDefault();
        document.getElementById(`${id}-${chosen.cause.id}`)?.focus();
        setPicked(null);
      }}
    >
      <Base />
      <PanelStyle />
      <MotionStyle />
      <style href="ami-cause-1" precedence="ami">{css}</style>
      <header className="ami-head"><h3>{title}</h3><span role="status">{status}</span></header>
      <div ref={box} className="ami-cause__field" style={{ height }} data-wide={wide || undefined}>
        <svg width={width} height={height} aria-hidden="true">
          {causes.map((n) => <path key={n.cause.id} d={line(n).down} data-status={statusOf(n)} className="ami-in" style={{ "--i": n.depth * 3 - 1 } as React.CSSProperties} />)}
          {causes.filter((n) => way.has(n)).map((n) => <path key={`up${n.cause.id}`} d={line(n).up} data-way="" className="ami-draw" pathLength={1} style={{ "--i": way.get(n)! * 9 } as React.CSSProperties} />)}
          {wide && all.filter((n) => n.kids.length > 1).map((n) => {
            const s = spots.get(n)!;
            return (
              <g key={n.cause.id} transform={`translate(${s.x + s.w / 2} ${s.y + s.h + 25})`} data-way={n.kids.some((k) => way.has(k)) || undefined}>
                <g className="ami-in" style={{ "--i": n.depth * 3 + 1 } as React.CSSProperties}>
                  <path d="M0 -25V-10" /><path data-gate="" d={GATES[n.cause.gate ?? "or"]} />
                  <text x="17" y="2">{gate(n)}</text>
                </g>
              </g>
            );
          })}
        </svg>
        <div role="tree" aria-label={`${title}, ${failure.title}`}>
          {all.map((n, i) => {
            const s = spots.get(n)!;
            const state = statusOf(n);
            const files = n.cause.files ?? [];
            return (
              <div
                key={n.cause.id} id={`${id}-${n.cause.id}`} role="treeitem" tabIndex={tab === n.cause.id ? 0 : -1} className="ami-in"
                aria-level={n.depth + 1} aria-setsize={n.parent?.kids.length ?? 1} aria-posinset={(n.parent?.kids.indexOf(n) ?? 0) + 1} aria-selected={shown === n} aria-expanded={n.kids.length ? true : undefined}
                data-status={n.parent ? state : "failure"} data-root={isRoot(n) || undefined} data-way={way.has(n) || undefined}
                style={{ left: s.x, top: s.y, width: s.w, height: s.h, "--i": n.depth * 3 + (i % 3) } as React.CSSProperties}
                onFocus={() => setStop(n.cause.id)} onKeyDown={(e) => keys(e, n)} onClick={() => setPicked(picked === n.cause.id ? null : n.cause.id)}
              >
                <span className="ami-cause__title" title={n.cause.title}>
                  {n.cause.icon && <span className="ami-cause__icon" aria-hidden="true">{n.cause.icon}</span>}
                  <span className={state === "checking" && n.parent ? "ami-shimmer" : undefined}>{n.cause.title}</span>
                </span>
                <span className="ami-cause__state">
                  <span key={`${state}${isRoot(n)}`} className="ami-swap"><Mark state={n.parent ? MARKED[state] : "failed"} />{word(n)}</span>
                  {gate(n) && <span className={wide ? "ami-sr" : "ami-cause__gate"}>{gate(n)}<span className="ami-sr"> of the {n.kids.length} below causes it</span></span>}
                  {wide && s.w > 200 && files.length > 0 && <span className="ami-cause__file ami-mono" title={files.join(", ")}>{files[0].slice(files[0].lastIndexOf("/") + 1)}{files.length > 1 && ` +${files.length - 1}`}</span>}
                </span>
              </div>
            );
          })}
        </div>
      </div>
      <div ref={proof} className="ami-cause__proof" aria-live="polite">
        {!shown ? <p>{causes.length ? "Pick a hypothesis to see what was found." : "Hypotheses show up here as the agent has them."}</p> : (
          <div key={shown.cause.id} className="ami-swap">
            <h4>{shown.cause.title}</h4>
            <p>{[word(shown), shown.cause.at !== undefined && ["ruled-out", "confirmed"].includes(statusOf(shown)) && `at ${formatTime(shown.cause.at)}`].filter(Boolean).join(" ")}</p>
            {shown.cause.verdict && <p className="ami-cause__why">{shown.cause.verdict}</p>}
            {!!shown.cause.files?.length && <ul aria-label="Files">{shown.cause.files.map((f) => <li key={f} className="ami-mono">{f}</li>)}</ul>}
            {shown.cause.evidence && (
              <figure>
                <figcaption>{shown.cause.evidence.kind}{shown.cause.evidence.source && <span className="ami-mono">{shown.cause.evidence.source}</span>}</figcaption>
                <pre tabIndex={0} role="region" aria-label={`${shown.cause.evidence.kind} for ${shown.cause.title}`}><code>{shown.cause.evidence.content}</code></pre>
              </figure>
            )}
            {onAction && isRoot(shown) && (
              <div>
                <button type="button" className="ami-btn" data-kind="primary" onClick={() => onAction(shown.cause, "fix")}>Fix it</button>
                <button type="button" className="ami-btn" onClick={() => onAction(shown.cause, "retry")}>Retry from here</button>
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}

const css = `
.ami-cause { container-type: inline-size; }
.ami-cause__field { position: relative; }
.ami-cause__field > svg { position: absolute; inset: 0; }
.ami-cause__field path { fill: none; stroke: var(--strong); transition: stroke 400ms; }
.ami-cause__field path[data-status="ruled-out"] { stroke-dasharray: 3 4; }
.ami-cause__field path[data-way] { stroke: var(--ink); stroke-width: 2; animation-duration: 560ms; }
.ami-cause__field path[data-gate] { fill: var(--surface); stroke: var(--ink); stroke-width: 1.25; }
.ami-cause__field g[data-way] path { stroke: var(--ink); stroke-width: 2; transition: stroke 300ms 900ms; }
.ami-cause__field g[data-way] path[data-gate] { stroke-width: 1.5; }
.ami-cause__field text { fill: var(--muted); font-size: 12px; }
.ami-cause [role="treeitem"] { position: absolute; display: flex; flex-direction: column; justify-content: center; gap: 4px; padding: 6px 12px; border: 1px solid var(--strong); border-radius: 8px; background: var(--surface); cursor: pointer; transition: border-color 300ms, background-color 300ms, color 300ms; }
.ami-cause [role="treeitem"]:hover { border-color: var(--ink); }
.ami-cause [role="treeitem"][aria-selected="true"] { background: var(--fill); }
.ami-cause [data-status="failure"] { border-color: var(--bad); }
.ami-cause [data-status="ruled-out"]:not(path) { border-style: dashed; color: var(--muted); }
.ami-cause [data-status="ruled-out"] .ami-cause__icon { filter: grayscale(1); }
.ami-cause [data-status="checking"]:not(path) { border-color: var(--accent); }
.ami-cause [data-root] { border-color: var(--ink); box-shadow: inset 0 0 0 1px var(--ink); }
.ami-cause__title { display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; font-weight: 500; line-height: 18px; overflow-wrap: anywhere; }
.ami-cause__icon { display: inline-grid; width: 14px; height: 14px; margin-right: 6px; vertical-align: -2px; }
.ami-cause__icon > * { width: 100%; height: 100%; }
.ami-cause__state { display: flex; align-items: center; justify-content: space-between; gap: 8px; min-width: 0; color: var(--muted); font-size: 12px; line-height: 16px; white-space: nowrap; }
.ami-cause__state > .ami-swap { display: inline-flex; align-items: center; gap: 6px; }
.ami-cause [data-status="failure"] .ami-cause__state { color: var(--bad); }
.ami-cause [data-root] .ami-cause__state > .ami-swap { color: var(--ink); font-weight: 500; }
.ami-cause__file { min-width: 0; font-size: 11px; overflow: hidden; text-overflow: ellipsis; }
.ami-cause__gate { color: var(--muted); }
.ami-cause__proof { border-top: 1px solid var(--line); background: var(--bg); }
.ami-cause__proof > * { padding: 14px 16px 16px; }
.ami-cause__proof p { color: var(--muted); }
.ami-cause__proof h4 { font-size: 14px; font-weight: 600; letter-spacing: -0.01em; overflow-wrap: anywhere; }
.ami-cause__proof .ami-cause__why { margin-top: 6px; color: var(--body); }
.ami-cause__proof ul { display: flex; flex-wrap: wrap; gap: 2px 14px; margin-top: 6px; color: var(--body); font-size: 13px; overflow-wrap: anywhere; }
.ami-cause figure { margin: 10px 0 0; border: 1px solid var(--line); border-radius: 8px; background: var(--surface); overflow: clip; }
.ami-cause figcaption { display: flex; flex-wrap: wrap; gap: 0 10px; padding: 6px 12px; border-bottom: 1px solid var(--line); color: var(--muted); font-size: 12px; }
.ami-cause pre { padding: 9px 12px; font-size: 13px; line-height: 1.55; overflow-x: auto; }
.ami-cause pre:focus-visible { outline-offset: -2px; }
.ami-cause__proof > div > div { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 12px; }
`;
