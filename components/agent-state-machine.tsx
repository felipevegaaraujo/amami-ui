"use client";

import * as React from "react";

/*
 * Agent State Machine: every state an agent can be in, every way from one to the next and how
 * often the run took it. The state it is in now is marked. Self-contained; MIT, amami-ui.
 */

export type MachineState = {
  id: string;
  label: string;
  kind?: "normal" | "waiting" | "error" | "final";
  description?: string;
  tools?: { name: string; logo?: React.ReactNode }[];
  /** ms spent here so far */
  time?: number;
  visits?: number;
  /** Pins it to the grid; placed by its distance from the first state when left out */
  col?: number;
  row?: number;
};

export type MachineTransition = {
  id?: string;
  from: string;
  to: string;
  /** What triggers it */
  label: string;
  count?: number;
  detail?: string;
};

export type MachineSelection = { state: MachineState } | { transition: MachineTransition } | null;

export type AgentStateMachineProps = {
  /** The run starts in the first one */
  states: MachineState[];
  transitions: MachineTransition[];
  current?: string;
  agent?: { id?: string; name: string; model?: string; logo?: React.ReactNode };
  /** Shows Approve while the agent is in a waiting state */
  onApprove?: (state: MachineState) => void;
  onReject?: (state: MachineState) => void;
  onSelect?: (selected: MachineSelection) => void;
  formatTime?: (ms: number) => string;
  title?: string;
  className?: string;
};

/* amami:shared core mark width panel motion seen roll morph */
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

const clock = (ms: number) => {
  const s = Math.round(ms / 1000);
  return s < 60 ? `${s}s` : `${Math.floor(s / 60)}m ${String(s % 60).padStart(2, "0")}s`;
};
const real = (n?: number): n is number => n !== undefined && Number.isFinite(n) && n >= 0;

type Pt = [number, number];
type Edge = MachineTransition & { key: string };
type Face = "start" | "end" | "hi" | "lo";
type Chip = { x: number; y: number; w: number; full: boolean };
type Wire = { edge: Edge; d: string; tip: string; chip: Chip };

/** Columns by distance from the first state, final states last. Pinned states keep their cell. */
function grid(states: MachineState[], edges: Edge[]) {
  const depth = new Map<string, number>([[states[0].id, 0]]);
  for (const id of depth.keys()) for (const e of edges) if (e.from === id && !depth.has(e.to)) depth.set(e.to, depth.get(id)! + 1);
  const deepest = Math.max(...states.filter((s) => s.kind !== "final").map((s) => depth.get(s.id) ?? 0), 0);
  for (const s of states) {
    if (!depth.has(s.id)) depth.set(s.id, deepest + 1);
    if (s.kind === "final") depth.set(s.id, Math.max(depth.get(s.id)!, deepest + 1));
  }
  const cells = new Map<string, { col: number; row: number }>();
  const taken = new Set<string>();
  for (const s of [...states].sort((a, b) => Number(real(b.col) && real(b.row)) - Number(real(a.col) && real(a.row)))) {
    const col = Math.round(real(s.col) ? s.col : depth.get(s.id)!);
    let row = Math.round(real(s.row) ? s.row : 0);
    while (taken.has(`${col} ${row}`)) row++;
    taken.add(`${col} ${row}`);
    cells.set(s.id, { col, row });
  }
  const used = [...new Set([...cells.values()].map((c) => c.col))].sort((a, b) => a - b);
  for (const c of cells.values()) c.col = used.indexOf(c.col);
  return cells;
}

/** `m` runs along the columns, `c` across them. Narrow containers get one column, top to bottom. */
function layout(states: MachineState[], edges: Edge[], width: number) {
  const cells = grid(states, edges);
  const wideCols = Math.max(...[...cells.values()].map((c) => c.col)) + 1;
  const flat = width >= wideCols * 136 + (wideCols - 1) * 76 + 64;
  if (!flat) [...cells.values()].sort((a, b) => a.col - b.col || a.row - b.row).forEach((c, i) => { c.col = i; c.row = 0; });
  const cols = flat ? wideCols : cells.size;
  const rows = Math.max(...[...cells.values()].map((c) => c.row)) + 1;
  const cell = (id: string) => cells.get(id)!;
  const free = (id: string, side: "hi" | "lo") => ![...cells.values()].some((o) => o.col === cell(id).col && (side === "hi" ? o.row < cell(id).row : o.row > cell(id).row));

  // How each edge runs, and which faces of its two cards it uses
  const plans = edges.map((edge) => {
    const [a, b] = [cell(edge.from), cell(edge.to)];
    const dc = b.col - a.col;
    if (edge.from === edge.to) return { edge, how: "loop" as const, faces: (free(edge.from, "hi") ? ["hi", "hi"] : ["lo", "lo"]) as Face[] };
    if (Math.abs(dc) === 1) return { edge, how: "gap" as const, faces: (dc > 0 ? ["end", "start"] : ["start", "end"]) as Face[] };
    if (dc === 0) return { edge, how: "stack" as const, faces: (b.row > a.row ? ["lo", "hi"] : ["hi", "lo"]) as Face[] };
    const side = free(edge.from, "hi") && free(edge.to, "hi") ? "hi" : free(edge.from, "lo") && free(edge.to, "lo") ? "lo" : free(edge.from, "hi") || free(edge.to, "hi") ? "hi" : "lo";
    return { edge, how: "track" as const, faces: [side, side] as Face[] };
  });
  const tracks = new Map<string, number>();
  const long = plans.filter((p) => p.how === "track").map((p) => ({ key: p.edge.key, side: p.faces[0], lo: Math.min(cell(p.edge.from).col, cell(p.edge.to).col), hi: Math.max(cell(p.edge.from).col, cell(p.edge.to).col) })).sort((a, b) => a.hi - a.lo - (b.hi - b.lo));
  for (const t of long) {
    let n = 0;
    while (long.some((o) => o !== t && tracks.get(o.key) === n && o.side === t.side && o.lo <= t.hi && t.lo <= o.hi)) n++;
    tracks.set(t.key, n);
  }
  const step = flat ? 30 : 18;
  const loops = (side: Face) => (plans.some((p) => p.how === "loop" && p.faces[0] === side) ? (flat ? 30 : 32) : 0);
  const outer = (side: Face, n: number) => loops(side) + (flat ? 24 : 16) + n * step;
  const pad = (side: Face) => {
    const n = long.filter((t) => t.side === side).map((t) => tracks.get(t.key)!);
    return (n.length ? outer(side, Math.max(...n)) : loops(side)) + (flat ? 28 : 16);
  };

  const inner = width - pad("hi") - pad("lo");
  const [mSize, cSize] = flat ? [136, 56] : [54, Math.min(200, (inner - (rows - 1) * 14) / rows)];
  const cGap = flat ? 44 : 14;
  const mGap = flat ? Math.min(150, (width - 64 - cols * mSize) / Math.max(1, cols - 1)) : 46;
  const m0 = flat ? Math.max(40, (width - cols * mSize - (cols - 1) * mGap) / 2 + 8) : 34;
  const c0 = flat ? pad("hi") : pad("hi") + (inner - rows * cSize - (rows - 1) * cGap) / 2;
  const span = { hi: c0, lo: c0 + rows * cSize + (rows - 1) * cGap };
  const box = (id: string) => ({ m: m0 + cell(id).col * (mSize + mGap), c: c0 + cell(id).row * (cSize + cGap) });
  const height = flat ? span.lo + pad("lo") : m0 + cols * mSize + (cols - 1) * mGap + 20;
  const at = (m: number, c: number): Pt => (flat ? [m, c] : [c, m]);
  const cards = states.map((state) => {
    const b = box(state.id);
    const [x, y] = at(b.m, b.c);
    const [w, h] = at(mSize, cSize);
    return { state, x, y, w, h };
  });

  // Every end gets its own point on the face, ordered so neighbours don't cross
  const ports = new Map<string, { key: string; sort: number }[]>();
  const add = (id: string, face: Face, key: string, sort: number) => ports.set(`${id}|${face}`, [...(ports.get(`${id}|${face}`) ?? []), { key, sort }]);
  plans.forEach((p, i) => ([[p.edge.from, p.edge.to, 0], [p.edge.to, p.edge.from, 1]] as const).forEach(([me, other, end]) => {
    const [mine, theirs] = [cell(me), cell(other)];
    const tie = i / 1000;
    const sort = p.how === "loop" ? end / 2000 : p.how === "gap" ? theirs.row + tie : p.how === "stack" ? tie : (theirs.col < mine.col ? -1000 : 1000) - theirs.col + tie;
    add(me, p.faces[end], `${p.edge.key}|${end}`, sort);
  }));
  const port = (id: string, face: Face, key: string): Pt => {
    const list = [...ports.get(`${id}|${face}`)!].sort((a, b) => a.sort - b.sort);
    const long = face === "hi" || face === "lo";
    const room = long ? mSize : cSize;
    const off = (list.findIndex((x) => x.key === key) - (list.length - 1) / 2) * Math.min(24, (room - 14) / list.length);
    const b = box(id);
    return long ? [b.m + mSize / 2 + off, face === "hi" ? b.c : b.c + cSize] : [face === "end" ? b.m + mSize : b.m, b.c + cSize / 2 + off];
  };

  const lines = plans.map((p) => {
    const [a, b] = [port(p.edge.from, p.faces[0], `${p.edge.key}|0`), port(p.edge.to, p.faces[1], `${p.edge.key}|1`)];
    if (p.how === "gap" && cell(p.edge.from).row === cell(p.edge.to).row) a[1] = b[1] = (a[1] + b[1]) / 2;
    const n = (q: Pt) => at(...q).map((v) => Math.round(v * 10) / 10).join(" ");
    const way = p.faces[0] === "hi" ? -1 : 1;
    let pts: Pt[];
    let d: string;
    let last: Pt;
    if (p.how === "gap" || p.how === "stack") {
      const mid: [Pt, Pt] = p.how === "gap" ? [[(a[0] + b[0]) / 2, a[1]], [(a[0] + b[0]) / 2, b[1]]] : [[a[0], (a[1] + b[1]) / 2], [b[0], (a[1] + b[1]) / 2]];
      d = `M${n(a)}C${n(mid[0])} ${n(mid[1])} ${n(b)}`;
      pts = Array.from({ length: 21 }, (_, i) => {
        const t = i / 20;
        const u = 1 - t;
        return [0, 1].map((k) => u ** 3 * a[k] + 3 * u * u * t * mid[0][k] + 3 * u * t * t * mid[1][k] + t ** 3 * b[k]) as Pt;
      });
      last = mid[1];
    } else {
      const c = p.how === "loop" ? a[1] + way * (flat ? 22 : 24) : (way < 0 ? span.hi : span.lo) + way * outer(p.faces[0], tracks.get(p.edge.key)!);
      const r = Math.min(8, Math.abs(b[0] - a[0]) / 2) * Math.sign(b[0] - a[0]);
      d = `M${n(a)}L${n([a[0], c - way * 8])}Q${n([a[0], c])} ${n([a[0] + r, c])}L${n([b[0] - r, c])}Q${n([b[0], c])} ${n([b[0], c - way * 8])}L${n(b)}`;
      pts = Array.from({ length: 21 }, (_, i) => [a[0] + ((b[0] - a[0]) * i) / 20, c]);
      last = [b[0], c];
    }
    const [tx, ty] = at(...b);
    const [lx, ly] = at(...last);
    const [ux, uy] = [Math.sign(Math.round(tx - lx)), Math.sign(Math.round(ty - ly))];
    const [dx, dy] = Math.abs(tx - lx) > Math.abs(ty - ly) ? [ux, 0] : [0, uy];
    const tip = `M${tx} ${ty}L${tx - dx * 6 - dy * 3.5} ${ty - dy * 6 - dx * 3.5}L${tx - dx * 6 + dy * 3.5} ${ty - dy * 6 + dx * 3.5}Z`;
    return { edge: p.edge, d, tip, pts: pts.map((q) => at(...q)) };
  });

  // Each label takes the first spot on its line that is clear; without one it shrinks to the count
  const placed: { x: number; y: number; w: number }[] = [];
  const hits = (x: number, y: number, w: number) =>
    x - w / 2 < 4 || x + w / 2 > width - 4
    || cards.some((k) => Math.abs(x - k.x - k.w / 2) < (w + k.w) / 2 + 3 && Math.abs(y - k.y - k.h / 2) < 10 + k.h / 2 + 3)
    || placed.some((k) => Math.abs(x - k.x) < (w + k.w) / 2 + 3 && Math.abs(y - k.y) < 22);
  const wires: Wire[] = lines.map((l) => {
    const text = `${l.edge.label}${real(l.edge.count) ? ` ${short(l.edge.count)}` : ""}`;
    const small = real(l.edge.count) ? Math.max(20, short(l.edge.count).length * 7 + 10) : 14;
    let best: (Chip & { cost: number }) | undefined;
    for (const [w, full] of [[Math.min(150, text.length * 6.3 + 14), !!l.edge.label], [small, false]] as const) {
      if (best?.cost === 0) break;
      for (const i of [10, 9, 11, 8, 12, 7, 13, 6, 14, 5, 15, 4, 16, 3, 17]) {
        const [x, y] = l.pts[i];
        if (hits(x, y, w)) continue;
        const cost = lines.filter((o) => o !== l && o.pts.some((q) => Math.abs(q[0] - x) < w / 2 + 2 && Math.abs(q[1] - y) < 12)).length + (full ? 0 : 0.5);
        if (!best || cost < best.cost) best = { x, y, w, full, cost };
      }
    }
    const chip = best ?? { x: l.pts[10][0], y: l.pts[10][1], w: small, full: false };
    placed.push(chip);
    return { edge: l.edge, d: l.d, tip: l.tip, chip };
  });
  const s = box(states[0].id);
  const start = [at(s.m - 24, s.c + cSize / 2), at(s.m, s.c + cSize / 2)];
  return { cards, wires, height, start };
}
const short = (n: number) => (n < 10_000 ? `${n.toLocaleString("en-US")}×` : `${Math.floor(n / 1000)}K×`);

export function AgentStateMachine({
  states, transitions, current, agent, onApprove, onReject, onSelect, formatTime = clock, title, className,
}: AgentStateMachineProps) {
  const id = React.useId();
  const box = React.useRef<HTMLDivElement>(null);
  const approve = React.useRef<HTMLButtonElement>(null);
  const width = useWidth(box) || 760;
  const root = React.useRef<HTMLElement>(null);
  const more = React.useRef<HTMLDivElement>(null);
  useSeen(root);
  useMorph(more);
  const [open, setOpen] = React.useState<string | null>(null);
  const [lit, setLit] = React.useState<string | null>(null);

  const list = [...new Map(states.map((s) => [s.id, s])).values()];
  const byId = new Map(list.map((s) => [s.id, s]));
  const edges: Edge[] = [...new Map(transitions.filter((t) => byId.has(t.from) && byId.has(t.to)).map((t) => {
    const key = t.id ?? JSON.stringify([t.from, t.to, t.label]);
    return [key, { ...t, key }] as const;
  })).values()];
  // A count that went up means the agent just took that way
  const counts = JSON.stringify(edges.map((e) => [e.key, e.count ?? 0]));
  const was = React.useRef(counts);
  const [ran, setRan] = React.useState<string[]>([]);
  React.useEffect(() => {
    if (was.current === counts) return;
    const old = new Map(JSON.parse(was.current) as [string, number][]);
    was.current = counts;
    setRan((JSON.parse(counts) as [string, number][]).filter(([key, n]) => n > (old.get(key) ?? n)).map(([key]) => key));
  }, [counts]);
  const map = list.length ? layout(list, edges, width) : null;
  const now = current !== undefined ? byId.get(current) : undefined;
  const state = open?.startsWith("s") ? byId.get(open.slice(1)) : undefined;
  const edge = open?.startsWith("t") ? edges.find((e) => e.key === open.slice(1)) : undefined;
  const shown = edge ? undefined : state ?? now;
  const name = title ?? agent?.name ?? "Agent";

  const pick = (next: string | null, byKey = false) => {
    if (!next && open) document.getElementById(`${id}-${open}`)?.focus();
    setOpen(next);
    const s = next?.startsWith("s") ? byId.get(next.slice(1)) : undefined;
    const t = next?.startsWith("t") ? edges.find((e) => e.key === next.slice(1)) : undefined;
    onSelect?.(s ? { state: s } : t ? { transition: transitions.find((x) => x.from === t.from && x.to === t.to && x.label === t.label)! } : null);
    if (next && byKey) requestAnimationFrame(() => approve.current?.focus());
  };
  const toggle = (key: string) => ({
    id: `${id}-${key}`, "aria-expanded": open === key,
    onClick: (e: React.MouseEvent) => pick(open === key ? null : key, e.detail === 0),
    onPointerEnter: () => setLit(key), onPointerLeave: () => setLit(null), onFocus: () => setLit(key), onBlur: () => setLit(null),
  });
  const answer = (run: (s: MachineState) => void, s: MachineState) => {
    run(s);
    document.getElementById(`${id}-s${s.id}`)?.focus();
    setOpen(null);
    if (open) onSelect?.(null);
  };
  const focus = lit ?? open;
  const isLit = (e: Edge) => !focus || (focus[0] === "t" ? e.key === focus.slice(1) : e.from === focus.slice(1) || e.to === focus.slice(1));
  const facts = (s: MachineState) => [real(s.time) && formatTime(s.time), real(s.visits) && s.visits > 0 && short(s.visits)].filter(Boolean) as string[];
  const nameOf = (s: string) => byId.get(s)!.label;
  const markOf = (s: MachineState): MarkState | null => {
    if (s.id !== current) return s.kind === "final" ? "stopped" : null;
    return s.kind === "waiting" ? "waiting" : s.kind === "error" ? "failed" : s.kind === "final" ? "done" : "running";
  };

  return (
    <section
      ref={root} className={cx("ami ami-panel ami-machine", className)} aria-label={name}
      onKeyDown={(e) => { if (e.key === "Escape" && open) { e.preventDefault(); pick(null); } }}
    >
      <Base />
      <PanelStyle />
      <MotionStyle />
      <style href="ami-machine-1" precedence="ami">{css}</style>
      <header className="ami-head">
        {agent?.logo && <span className="ami-machine__logo" aria-hidden="true">{agent.logo}</span>}
        <h3>{name}</h3>
        {agent?.model && <span>{agent.model}</span>}
        <span role="status" className="ami-head__end ami-machine__now">{now && <><Mark state={markOf(now)!} /><span key={now.id} className="ami-swap">{now.label}</span></>}</span>
      </header>
      {!map && <p className="ami-machine__empty">The diagram appears once the agent has states.</p>}
      <div ref={box} className="ami-machine__field" style={{ height: map?.height }}>
        {map && (
          <>
            <svg width={width} height={map.height} aria-hidden="true">
              <path data-start="" className="ami-draw" pathLength={1} d={`M${map.start[0].join(" ")}L${map.start[1].join(" ")}`} />
              <circle className="ami-in" cx={map.start[0][0]} cy={map.start[0][1]} r={4} />
              {map.wires.map((w, i) => (
                <g key={w.edge.key} data-used={(w.edge.count ?? 0) > 0 || undefined} data-off={!isLit(w.edge) || undefined}>
                  <path className="ami-draw" pathLength={1} d={w.d} style={{ "--i": 4 + i } as React.CSSProperties} /><path className="ami-in" data-tip="" d={w.tip} style={{ "--i": 12 + i * 1.5 } as React.CSSProperties} />
                </g>
              ))}
            </svg>
            <svg className="ami-machine__over" aria-hidden="true">
              {map.wires.filter((w) => ran.includes(w.edge.key)).map((w) => <g key={`${w.edge.key} ${w.edge.count}`}><path pathLength={1} d={w.d} /><path pathLength={1} d={w.d} data-head="" /></g>)}
            </svg>
            <ol aria-label="States">
              {map.cards.map(({ state: s, x, y, w, h }, i) => {
                const mark = markOf(s);
                return (
                  <li key={s.id}>
                    <button type="button" {...toggle(`s${s.id}`)} title={s.label} className="ami-in" style={{ left: x, top: y, width: w, height: h, "--i": i * 1.5 } as React.CSSProperties} data-now={s.id === current ? s.kind ?? "normal" : undefined} data-new={!(real(s.visits) && s.visits > 0) && s.id !== current ? "" : undefined}>
                      <span className="ami-machine__label">{mark && <Mark state={mark} />}<b dir="auto" className={mark === "running" ? "ami-shimmer" : undefined}>{s.label}</b></span>
                      {facts(s).length > 0 && <span className="ami-machine__facts" aria-hidden="true">{facts(s).map((f, k) => <span key={k}><Roll text={f} /></span>)}</span>}
                      <span className="ami-sr">{s.id === current ? ", now" : ""}{real(s.visits) ? `, entered ${s.visits} ${s.visits === 1 ? "time" : "times"}` : ""}{real(s.time) ? `, ${formatTime(s.time)}` : ""}</span>
                    </button>
                  </li>
                );
              })}
            </ol>
            <ul aria-label="Transitions">
              {map.wires.map(({ edge: e, chip }, i) => (
                <li key={e.key}>
                  <button
                    type="button" {...toggle(`t${e.key}`)} className="ami-machine__chip ami-in" data-used={(e.count ?? 0) > 0 || undefined} title={e.label}
                    style={{ left: chip.x - chip.w / 2, top: chip.y - 10, width: chip.w, "--i": 12 + i * 1.5 } as React.CSSProperties}
                  >
                    {chip.full && <span>{e.label}</span>}
                    {real(e.count) ? <b aria-hidden="true"><Roll text={short(e.count)} /></b> : !chip.full && <i />}
                    <span className="ami-sr">{chip.full ? "" : e.label}: {nameOf(e.from)} to {nameOf(e.to)}{real(e.count) ? `, ${e.count} ${e.count === 1 ? "time" : "times"}` : ""}</span>
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
      <div ref={more}>
      {(edge || shown) && (
        <div key={edge ? `t${edge.key}` : `s${shown!.id}`} role="region" aria-labelledby={`${id}-open`} className="ami-machine__detail">
          <div>
            <h4 id={`${id}-open`}>{edge ? edge.label : shown!.label}</h4>
            {edge && <span>{nameOf(edge.from)} to {nameOf(edge.to)}{real(edge.count) && `, ${edge.count} ${edge.count === 1 ? "time" : "times"}`}</span>}
            {shown && facts(shown).length > 0 && <span>{[real(shown.time) && formatTime(shown.time), real(shown.visits) && `entered ${shown.visits} ${shown.visits === 1 ? "time" : "times"}`].filter(Boolean).join(", ")}</span>}
            {open && <button type="button" className="ami-btn" onClick={() => pick(null)}>Close</button>}
          </div>
          {(edge?.detail ?? shown?.description) && <p>{edge ? edge.detail : shown!.description}</p>}
          {!!shown?.tools?.length && <p>Uses {shown.tools.map((t) => <span key={t.name} className="ami-machine__tool">{t.logo && <span className="ami-machine__logo" aria-hidden="true">{t.logo}</span>}{t.name}</span>)}</p>}
          {shown && edges.some((e) => e.from === shown.id) && (
            <ul>{edges.filter((e) => e.from === shown.id).map((e) => <li key={e.key}><span>{e.label}</span><b>{e.to === shown.id ? "Try again" : nameOf(e.to)}</b>{real(e.count) && <span>{short(e.count)}</span>}</li>)}</ul>
          )}
          {shown && shown.id === current && shown.kind === "waiting" && (onApprove || onReject) && (
            <div className="ami-machine__actions">
              {onApprove && <button ref={approve} type="button" className="ami-btn" data-kind="primary" onClick={() => answer(onApprove, shown)}>Approve</button>}
              {onReject && <button type="button" className="ami-btn" onClick={() => answer(onReject, shown)}>Reject</button>}
            </div>
          )}
        </div>
      )}
      </div>
    </section>
  );
}

const css = `
.ami-machine__logo { flex: none; display: inline-grid; place-items: center; width: 16px; height: 16px; }
.ami-machine__logo svg { display: block; max-width: 100%; max-height: 100%; }
.ami-head > .ami-machine__now { flex-wrap: nowrap; gap: 7px; padding-right: 6px; color: var(--ink); font-weight: 500; }
.ami-machine__empty { padding: 20px 16px; color: var(--muted); }
.ami-machine__field { position: relative; }
.ami-machine__field > svg { position: absolute; inset: 0; }
.ami-machine__field > svg path { fill: none; stroke: var(--strong); stroke-width: 1.25; }
.ami-machine__field > svg [data-tip] { fill: var(--strong); stroke: none; }
.ami-machine__field > svg [data-used] path { stroke: var(--ink); }
.ami-machine__field > svg [data-used] [data-tip] { fill: var(--ink); stroke: none; }
.ami-machine__field > svg circle { fill: var(--ink); }
.ami-machine__field > svg path[data-start] { stroke: var(--ink); }
.ami-machine__field > .ami-machine__over { width: 100%; height: 100%; pointer-events: none; }
.ami-machine__field > .ami-machine__over path { stroke: var(--accent); stroke-width: 3; stroke-dasharray: 0.3 1.6; stroke-dashoffset: 0.3; opacity: 0.35; animation: ami-machine-run 900ms ease-in-out; }
.ami-machine__field > .ami-machine__over path[data-head] { stroke-dasharray: 0.1 1.8; opacity: 1; animation-name: ami-machine-head; }
@keyframes ami-machine-run { from { stroke-dashoffset: 0.3; } to { stroke-dashoffset: -1; } }
@keyframes ami-machine-head { from { stroke-dashoffset: 0.1; } to { stroke-dashoffset: -1.2; } }
@keyframes ami-machine-breathe { 50% { opacity: 1; } }
.ami-machine__field button[data-now="waiting"]::after { content: ""; position: absolute; inset: -5px; border: 3px solid color-mix(in srgb, var(--warn) 28%, transparent); border-radius: 12px; opacity: 0; animation: ami-machine-breathe 2.2s ease-in-out infinite; pointer-events: none; }
.ami-machine__field g { transition: opacity 160ms; }
.ami-machine__field g[data-off] { opacity: 0.15; }
.ami-machine__field button { position: absolute; border: 1px solid var(--strong); background: var(--surface); cursor: pointer; transition: border-color 240ms, box-shadow 240ms; }
.ami-machine__field button:is(:hover, [aria-expanded="true"]) { border-color: var(--ink); }
.ami-machine__field ol button { display: flex; flex-direction: column; align-items: center; justify-content: center; padding: 0 7px; border-radius: 8px; }
.ami-machine__field ol button[data-new] { border-color: var(--line); }
.ami-machine__field ol button[data-new] b { color: var(--muted); }
.ami-machine__field button[data-now] { border-color: var(--accent); box-shadow: inset 0 0 0 1px var(--accent); }
.ami-machine__field button[data-now="waiting"] { border-color: var(--warn); box-shadow: inset 0 0 0 1px var(--warn); }
.ami-machine__field button[data-now="error"] { border-color: var(--bad); box-shadow: inset 0 0 0 1px var(--bad); }
.ami-machine__field button[data-now="final"] { border-color: var(--ink); box-shadow: inset 0 0 0 1px var(--ink); }
.ami-machine__label { display: flex; align-items: center; gap: 6px; max-width: 100%; }
.ami-machine__label b { font-weight: 500; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ami-machine__facts { display: flex; gap: 8px; color: var(--muted); font-size: 12px; line-height: 1.3; }
.ami-machine__field .ami-machine__chip { display: flex; align-items: center; justify-content: center; gap: 5px; height: 20px; padding: 0 5px; border-color: transparent; border-radius: 4px; color: var(--muted); font-size: 12px; line-height: 1; }
.ami-machine__chip > span:not(.ami-sr) { min-width: 0; padding: 3px 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ami-machine__chip b { font-weight: 500; }
.ami-machine__chip[data-used] { color: var(--ink); }
.ami-machine__chip > i { flex: none; width: 6px; height: 6px; border-radius: 50%; background: var(--muted); }
.ami-machine__detail > * { animation: ami-swap 260ms var(--ease); }
.ami-machine__detail { padding: 10px 10px 14px 16px; border-top: 1px solid var(--line); background: var(--bg); }
.ami-machine__detail > div:first-child { display: flex; flex-wrap: wrap; align-items: center; gap: 2px 10px; min-height: 32px; }
.ami-machine__detail h4 { min-width: 0; font-size: 14px; font-weight: 600; overflow-wrap: anywhere; }
.ami-machine__detail > div:first-child > span { color: var(--muted); }
.ami-machine__detail > div:first-child > .ami-btn { margin-left: auto; }
.ami-machine__detail > p { color: var(--body); overflow-wrap: anywhere; }
.ami-machine__tool { display: inline-flex; align-items: center; gap: 5px; margin-left: 6px; color: var(--ink); vertical-align: bottom; }
.ami-machine__detail ul { display: grid; grid-template-columns: fit-content(50%) fit-content(40%) auto; justify-content: start; gap: 3px 16px; margin-top: 6px; }
.ami-machine__detail li { display: contents; }
.ami-machine__detail li > :first-child { grid-column: 1; }
.ami-machine__detail li b { grid-column: 2; font-weight: 500; }
.ami-machine__detail li span { color: var(--muted); }
.ami-machine__actions { display: flex; gap: 8px; margin-top: 12px; }
`;
