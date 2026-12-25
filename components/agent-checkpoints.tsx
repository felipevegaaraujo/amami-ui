"use client";

import * as React from "react";

/*
 * Agent Checkpoints: a run as a line of saved points. Rewind to one and a new attempt bends out
 * of it; the attempt it left stays, in gray. Self-contained; MIT, amami-ui.
 */

export type Checkpoint = {
  id: string;
  title: string;
  /** A small mark before the title, e.g. the logo of the tool it worked with */
  icon?: React.ReactNode;
  /** The checkpoint it follows; the one before it in the list when left out */
  parent?: string;
  status?: "running" | "done" | "failed" | "stopped";
  /** Milliseconds into the run */
  at?: number;
  files?: number;
  cost?: number;
};

export type AgentCheckpointsProps = {
  /** In the order they were taken. Never remove one after a rewind. */
  checkpoints: Checkpoint[];
  /** The one the agent stands on; the last when left out */
  head?: string;
  /** Add a new checkpoint with this one as its parent, and move `head` to it */
  onRewind?: (checkpoint: Checkpoint) => void;
  /** What the run is for */
  task?: string;
  formatTime?: (ms: number) => string;
  formatCost?: (amount: number) => string;
  title?: string;
  className?: string;
};

/* amami:shared core mark money panel firm motion roll flip morph seen */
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
/* amami:end */

const ROW = 40;
const EDGE = 15;
const FOLD = 14;
const WORDS = { running: "Working", done: "Done", failed: "Failed", stopped: "Stopped" } as const;
const clock = (ms: number) => {
  const s = Math.max(0, Math.floor((Number.isFinite(ms) ? ms : 0) / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
};

/** The first child keeps its parent's lane, every later one opens a new attempt. */
function layout(checkpoints: Checkpoint[]) {
  const at = new Map<string, number>();
  const used = new Set<number>();
  let lanes = 0;
  const rows: { point: Checkpoint; up: number; lane: number; opens: boolean }[] = [];
  for (const point of checkpoints) {
    if (at.has(point.id)) continue;
    // Only an earlier checkpoint can be a parent, so a loop can't form
    const up = (point.parent !== undefined ? at.get(point.parent) : undefined) ?? rows.length - 1;
    const opens = up < 0 || used.has(up);
    const lane = opens ? lanes++ : rows[up].lane;
    used.add(up);
    at.set(point.id, rows.length);
    rows.push({ point, up, lane, opens });
  }
  return { rows, lanes: Math.max(1, lanes), at };
}

export function AgentCheckpoints({
  checkpoints, head, onRewind, task, formatTime = clock, formatCost = formatMoney, title = "Checkpoints", className,
}: AgentCheckpointsProps) {
  const root = React.useRef<HTMLElement>(null);
  const box = React.useRef<HTMLDivElement>(null);
  const list = React.useRef<HTMLOListElement>(null);
  const [tab, setTab] = React.useState<string | null>(null);
  const { rows, lanes, at } = React.useMemo(() => layout(checkpoints), [checkpoints]);
  const here = (head !== undefined ? at.get(head) : undefined) ?? rows.length - 1;
  const way = new Set<number>();
  for (let i = here; i >= 0; i = rows[i].up) way.add(i);
  useSeen(root);
  useMorph(box);
  useFlip(list);

  // The first ones come in one after another, later ones at once
  const [first] = React.useState(() => new Set(rows.map((r) => r.point.id)));
  const wait = (i: number) => ({ "--i": first.has(rows[i].point.id) ? Math.min(i, 14) : 0 }) as React.CSSProperties;

  const long = rows.length > FOLD;
  React.useEffect(() => {
    const el = box.current;
    if (!el || here < 0) return;
    const y = here * ROW;
    if (y < el.scrollTop || y + ROW > el.scrollTop + el.clientHeight) el.scrollTop = y - el.clientHeight / 2;
  }, [here, rows.length]);

  const stop = tab !== null && at.has(tab) ? at.get(tab)! : Math.max(0, here);
  const onKeyDown = (e: React.KeyboardEvent, i: number) => {
    const to = { ArrowUp: i - 1, ArrowDown: i + 1, Home: 0, End: rows.length - 1 }[e.key];
    if (to === undefined || e.metaKey || e.ctrlKey || e.altKey) return;
    e.preventDefault();
    list.current?.querySelectorAll<HTMLElement>("[data-row]")[Math.max(0, Math.min(rows.length - 1, to))]?.focus();
  };

  const gap = lanes > 1 ? Math.min(16, 64 / (lanes - 1)) : 0;
  const x = (lane: number) => EDGE + lane * gap;
  const y = (i: number) => i * ROW + ROW / 2;
  const wide = x(lanes - 1) + EDGE;
  const cost = rows.reduce((sum, r) => sum + (Number.isFinite(r.point.cost) ? r.point.cost! : 0), 0);
  const count = `${rows.length} ${rows.length === 1 ? "checkpoint" : "checkpoints"}`;

  return (
    <section ref={root} className={cx("ami ami-panel ami-ckpt", className)} aria-label={title}>
      <Base />
      <PanelStyle />
      <MotionStyle />
      <style href="ami-ckpt-1" precedence="ami">{css}</style>
      <header className="ami-head">
        <h3>{title}</h3>
        {task && <span className="ami-ckpt__task" title={task}>{task}</span>}
        <span className="ami-head__end ami-ckpt__sum">
          <span><Roll text={`${rows.length}`} /> saved</span>
          {cost > 0 && <span className="ami-ckpt__cost"><Roll text={formatCost(cost)} /></span>}
        </span>
      </header>
      <span className="ami-sr" role="status">{count}</span>
      {!rows.length && <p className="ami-ckpt__none">Checkpoints show up here as the agent saves its work.</p>}
      <div ref={box} className="ami-ckpt__box" hidden={!rows.length} style={{ maxHeight: FOLD * ROW }} {...(long && !onRewind && { tabIndex: 0, role: "region", "aria-label": title })}>
        <div className="ami-ckpt__in">
          <svg width={wide} height={rows.length * ROW} aria-hidden="true">
            {rows.map((r, i) => ({ r, i })).sort((a, b) => Number(way.has(a.i)) - Number(way.has(b.i))).map(({ r, i }) => {
              if (r.up < 0) return null;
              const [x1, y1, x2, y2] = [x(rows[r.up].lane), y(r.up), x(r.lane), y(i)];
              return (
                <path
                  key={r.point.id} className="ami-draw" pathLength={1} style={wait(i)} data-on={way.has(i) || undefined}
                  d={x1 === x2 ? `M${x1} ${y1}V${y2}` : `M${x1} ${y1}C${x1} ${y1 + 22} ${x2} ${y1 + ROW - 22} ${x2} ${y1 + ROW}V${y2}`}
                />
              );
            })}
          </svg>
          <ol ref={list}>
            {rows.map(({ point, lane, opens }, i) => {
              const status = point.status ?? "done";
              const current = i === here;
              const left = !way.has(i);
              const attempt = opens && lanes > 1 ? `Attempt ${lane + 1}` : "";
              const body = (
                <>
                  <span className="ami-ckpt__what" data-flip={point.id}>
                    {point.icon && <span className="ami-ckpt__icon" aria-hidden="true">{point.icon}</span>}
                    <span className={cx("ami-ckpt__title", status === "running" && "ami-shimmer")} title={point.title}>{point.title}</span>
                    {attempt && <span className="ami-ckpt__attempt">{attempt}</span>}
                  </span>
                  <span className="ami-sr">
                    {!attempt && lanes > 1 && `, attempt ${lane + 1}`}, {WORDS[status]}{current ? ", current" : left ? ", left behind" : ""}
                  </span>
                  <span className="ami-ckpt__meta">
                    {status !== "done" && <b data-status={status} aria-hidden="true">{WORDS[status]}</b>}
                    {!!point.files && <span className="ami-ckpt__files">{point.files} {point.files === 1 ? "file" : "files"}</span>}
                    {point.at !== undefined && <span className="ami-ckpt__time">{formatTime(point.at)}</span>}
                  </span>
                </>
              );
              return (
                <li key={point.id} className="ami-in" style={{ ...wait(i), height: ROW }} data-left={left || undefined} data-current={current || undefined}>
                  <span className="ami-ckpt__dot" data-flip={`dot-${point.id}`} style={{ left: x(lane) }}>
                    {status === "done" ? <i /> : <Mark state={status} />}
                  </span>
                  {onRewind ? (
                    <button
                      type="button" data-row="" className="ami-ckpt__row" style={{ paddingLeft: wide }} tabIndex={i === stop ? 0 : -1} aria-current={current ? "step" : undefined}
                      onFocus={() => setTab(point.id)}
                      onClick={(e) => { if (e.detail === 0 && !current) onRewind(point); }}
                      onKeyDown={(e) => { if (e.repeat && (e.key === "Enter" || e.key === " ")) e.preventDefault(); else onKeyDown(e, i); }}
                    >
                      {body}
                    </button>
                  ) : <div className="ami-ckpt__row" style={{ paddingLeft: wide }} aria-current={current ? "step" : undefined}>{body}</div>}
                  {onRewind && !current && (
                    <button type="button" className="ami-btn ami-ckpt__back" tabIndex={-1} aria-label={`Rewind to ${point.title}`} {...firm(() => onRewind(point))}>Rewind</button>
                  )}
                </li>
              );
            })}
          </ol>
        </div>
      </div>
    </section>
  );
}

const css = `
.ami-ckpt { container-type: inline-size; max-width: 640px; }
.ami-ckpt__task { flex: 1 1 0; min-width: 60px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ami-ckpt .ami-ckpt__sum { gap: 14px; padding-right: 6px; color: var(--muted); white-space: nowrap; }
.ami-ckpt__cost { color: var(--ink); }
.ami-ckpt__none { padding: 18px 16px; color: var(--muted); }
.ami-ckpt__box { overflow: hidden auto; box-sizing: content-box; padding: 6px; }
.ami-ckpt__box[hidden] { display: none; }
.ami-ckpt__in { position: relative; }
.ami-ckpt__in > svg { position: absolute; z-index: 1; top: 0; left: 0; overflow: visible; pointer-events: none; }
.ami-ckpt__in path { fill: none; stroke: var(--strong); stroke-width: 1.5; transition: stroke 320ms, d 320ms var(--ease); }
.ami-ckpt__in path[data-on] { stroke: var(--ink); }
.ami-ckpt li { position: relative; --plate: var(--surface); }
.ami-ckpt li:is([data-current], :hover:has(> button)) { --plate: var(--fill); }
.ami-ckpt__dot { position: absolute; z-index: 2; top: 50%; display: grid; place-items: center; width: 18px; height: 18px; margin: -9px; pointer-events: none; }
.ami-ckpt__dot > * { position: relative; animation: ami-ckpt-pop 420ms var(--ease) calc(var(--i, 0) * 45ms + 260ms) backwards; }
.ami-ckpt__dot > .ami-mark { border-radius: 50%; background: var(--plate); box-shadow: 0 0 0 2px var(--plate); }
.ami-ckpt__dot > i { width: 9px; height: 9px; border: 2px solid var(--ink); border-radius: 50%; background: var(--ink); transition: background-color 320ms, border-color 320ms; }
.ami-ckpt li[data-left] .ami-ckpt__dot > i { border-color: var(--strong); background: var(--surface); }
.ami-ckpt li[data-left] .ami-ckpt__dot > .ami-mark { color: var(--muted); }
.ami-ckpt li[data-current] .ami-ckpt__dot > i { width: 11px; height: 11px; border-color: var(--accent); background: var(--accent); box-shadow: 0 0 0 3px color-mix(in srgb, var(--accent) 22%, var(--surface)); }
.ami-ckpt__dot::after { content: ""; position: absolute; inset: 2px; border: 1.5px solid var(--accent); border-radius: 50%; opacity: 0; animation: ami-ckpt-glint 700ms ease-out calc(var(--i, 0) * 45ms + 420ms); }
.ami-ckpt[data-unseen] .ami-ckpt__dot > *, .ami-ckpt[data-unseen] .ami-ckpt__dot::after { animation-play-state: paused; }
.ami-ckpt__row { display: flex; align-items: center; gap: 12px; width: 100%; height: 100%; padding: 0 10px 0 0; border: 0; border-radius: 6px; background: none; text-align: left; }
button.ami-ckpt__row:focus-visible { outline-offset: -2px; }
.ami-ckpt li[data-current] .ami-ckpt__row { background: var(--fill); }
.ami-ckpt li:hover button.ami-ckpt__row { background: var(--fill); }
.ami-ckpt__what { flex: 1; display: flex; align-items: center; gap: 8px; min-width: 0; }
.ami-ckpt__icon { display: grid; place-items: center; width: 16px; height: 16px; flex: none; color: var(--muted); overflow: hidden; }
.ami-ckpt__title { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; transition: color 320ms; }
.ami-ckpt li[data-current] .ami-ckpt__title { font-weight: 500; }
.ami-ckpt li[data-left] .ami-ckpt__title { color: var(--muted); }
.ami-ckpt__attempt { flex: none; padding: 0 6px; border: 1px solid var(--line); border-radius: 4px; background: var(--surface); color: var(--muted); font-size: 12px; }
.ami-ckpt__meta { flex: none; display: flex; align-items: center; gap: 14px; color: var(--muted); font-size: 12px; }
.ami-ckpt__meta b { font-weight: 400; }
.ami-ckpt li:not([data-left]) .ami-ckpt__meta b[data-status="failed"] { color: var(--bad); }
.ami-ckpt li:not([data-left]) .ami-ckpt__meta b[data-status="running"] { color: var(--accent); }
.ami-ckpt__time { min-width: 32px; text-align: right; }
.ami-ckpt__back { position: absolute; top: 6px; right: 6px; min-height: 28px; font-size: 12px; opacity: 0; pointer-events: none; }
.ami-ckpt li:is(:hover, :focus-within) .ami-ckpt__back { opacity: 1; pointer-events: auto; }
.ami-ckpt li:is(:hover, :focus-within) .ami-ckpt__row:not([aria-current]) .ami-ckpt__meta { visibility: hidden; }
@keyframes ami-ckpt-pop { from { opacity: 0; transform: scale(0.2); } 60% { transform: scale(1.25); } }
@keyframes ami-ckpt-glint { from { opacity: 0.9; transform: scale(0.6); } to { opacity: 0; transform: scale(1.7); } }
@container (max-width: 440px) {
  .ami-ckpt__task, .ami-ckpt__files { display: none; }
  .ami-ckpt__meta { gap: 10px; }
}
@container (max-width: 340px) { .ami-ckpt__meta b ~ .ami-ckpt__time { display: none; } .ami-ckpt__attempt { display: none; } }
`;
