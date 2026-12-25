"use client";

import * as React from "react";

/*
 * Agent Loop: agents working in fixed steps, with every time the run went back drawn as a
 * counted line underneath. Self-contained; MIT, amami-ui.
 */

export type LoopStatus = "queued" | "running" | "done" | "failed";

export type LoopStep = {
  id: string;
  label: string;
  status: LoopStatus;
  agent?: { id?: string; name?: string };
  model?: string;
  logo?: React.ReactNode;
  summary?: string;
  /** ms */
  time?: number;
  tokens?: number;
  /** 0 to 1, for the running step */
  progress?: number;
  tools?: { name: string; logo?: React.ReactNode }[];
};

export type LoopBack = {
  id?: string;
  /** The run goes back from this step to an earlier one, or repeats it */
  from: string;
  to: string;
  /** 0 shows a way back that was never taken */
  count: number;
  label?: string;
  reasons?: string[];
};

export type LoopArtifact = {
  id: string;
  title: string;
  kind: "screenshot" | "log";
  step?: string;
  status?: "pass" | "fail";
  src?: string;
  /** Your own picture, instead of src */
  preview?: React.ReactNode;
  lines?: string[];
  meta?: string;
  logo?: React.ReactNode;
};

export type AgentLoopProps = {
  steps: LoopStep[];
  loops?: LoopBack[];
  artifacts?: LoopArtifact[];
  title?: string;
  subtitle?: string;
  logo?: React.ReactNode;
  /** 1 plus every time the run went back, when left out */
  iteration?: number;
  onSelect?: (picked: { step: LoopStep } | { loop: LoopBack } | { artifact: LoopArtifact } | null) => void;
  formatTime?: (ms: number) => string;
  children?: React.ReactNode;
  className?: string;
};

/* amami:shared core mark duration width count panel motion seen roll morph */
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

/** 950, 12.4k, 1.2M */
function formatCount(n: number) {
  const safe = Number.isFinite(n) ? n : 0;
  const size = Math.abs(safe);
  if (size < 1000) return `${Math.round(safe)}`;
  const [by, unit] = size < 999_500 ? [1000, "k"] : size < 999_500_000 ? [1e6, "M"] : [1e9, "B"];
  const value = safe / by;
  return `${Math.abs(value) < 99.95 ? +value.toFixed(1) : Math.round(value)}${unit}`;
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

const STATE = { queued: "waiting", running: "running", done: "done", failed: "failed" } as const;
const CARD = 94;
const nth = (i: number) => ({ "--i": i }) as React.CSSProperties;
const fine = (n?: number): n is number => n !== undefined && Number.isFinite(n);

export function AgentLoop({
  steps, loops = [], artifacts = [], title = "Agent loop", subtitle, logo, iteration, onSelect, formatTime = formatDuration, children, className,
}: AgentLoopProps) {
  const id = React.useId();
  const root = React.useRef<HTMLElement>(null);
  const body = React.useRef<HTMLDivElement>(null);
  const card = React.useRef<HTMLDivElement>(null);
  const nodes = React.useRef(new Map<string, HTMLButtonElement>());
  const width = useWidth(body);
  const [open, setOpen] = React.useState<string | null>(null);
  const [near, setNear] = React.useState<string | null>(null);
  const [active, setActive] = React.useState("");
  useSeen(root);
  useMorph(card);

  const list = steps.filter((s, i) => steps.findIndex((x) => x.id === s.id) === i);
  const at = (key?: string) => list.findIndex((s) => s.id === key);
  const backs = loops
    .map((l) => ({ ...l, key: l.id ?? `${l.from}>${l.to}>${l.label ?? ""}`, a: at(l.from), b: at(l.to), count: fine(l.count) ? Math.max(0, Math.round(l.count)) : 0 }))
    .filter((l, i, all) => l.a >= 0 && l.b >= 0 && l.b <= l.a && all.findIndex((x) => x.key === l.key) === i)
    .sort((p, q) => p.a - p.b - (q.a - q.b));

  // Short ways back sit closest to the cards; one that would cross another goes a level further out
  const levels: { from: number; to: number }[][] = [];
  const placed = backs.map((l) => {
    let level = levels.findIndex((taken) => taken.every((t) => l.b >= t.to || l.a <= t.from));
    if (level < 0) level = levels.push([]) - 1;
    levels[level].push({ from: l.b, to: l.a === l.b ? l.a + 0.5 : l.a });
    return { ...l, level };
  });

  const n = list.length;
  const gap = width >= 900 ? 26 : 18;
  const size = n ? (width - gap * (n - 1)) / n : 0;
  const stacked = width > 0 && (width < 560 || size < 112);
  const gutter = stacked && placed.length ? 22 + levels.length * 34 : 0;
  const pitch = stacked ? CARD + 18 : size + gap;
  const depth = levels.length ? 6 + levels.length * 34 : 0;
  // Ends spread along the card, incoming before outgoing
  const port = (step: number, key: string) => {
    const ends = placed.flatMap((l) => [...(l.b === step ? [{ key: `${l.key}<`, far: l.a, level: l.level }] : []), ...(l.a === step ? [{ key: `${l.key}>`, far: l.b - 100, level: -l.level }] : [])]).sort((p, q) => p.far - q.far || p.level - q.level);
    const room = stacked ? CARD : size;
    return step * pitch + room / 2 + (ends.findIndex((e) => e.key === key) - (ends.length - 1) / 2) * Math.min(26, (room - 20) / Math.max(1, ends.length));
  };
  const arcs = placed.map((l) => {
    const [p, q] = [port(l.a, `${l.key}>`), port(l.b, `${l.key}<`)];
    const [start, end] = [Math.max(p, q), Math.min(p, q)];
    const out = 24 + l.level * 34;
    const r = Math.min(9, (start - end) / 2);
    const x0 = width - gutter + 4;
    const back = q <= p;
    // Drawn from the step that failed to the one it went back to
    const d = stacked
      ? `M${x0} ${p}H${x0 + out - r}Q${x0 + out} ${p} ${x0 + out} ${back ? p - r : p + r}V${back ? q + r : q - r}Q${x0 + out} ${q} ${x0 + out - r} ${q}H${x0 + 2}`
      : `M${p} 4V${out - r}Q${p} ${out} ${back ? p - r : p + r} ${out}H${back ? q + r : q - r}Q${q} ${out} ${q} ${out - r}V6`;
    const tip = stacked ? `M${x0 + 5} ${q - 4}l-4 4 4 4` : `M${q - 4} 9l4-4 4 4`;
    return { ...l, d, tip, mid: (start + end) / 2, out, room: start - end - 26, x0 };
  });

  const running = list.find((s) => s.status === "running");
  const failed = list.find((s) => s.status === "failed");
  const state = running ? `Running ${running.label}` : failed ? `Failed at ${failed.label}` : n && list.every((s) => s.status === "done") ? "Done" : "Waiting to start";
  const mark = running ? "running" : failed ? "failed" : state === "Done" ? "done" : "queued";
  const round = iteration ?? 1 + backs.reduce((sum, l) => sum + l.count, 0);

  const pick = (key: string) => {
    const next = open === key ? null : key;
    setOpen(next);
    if (!onSelect) return;
    if (!next) return onSelect(null);
    const [kind, rest] = [next[0], next.slice(2)];
    const step = list.find((s) => s.id === rest);
    const loop = loops.find((l) => (l.id ?? `${l.from}>${l.to}>${l.label ?? ""}`) === rest);
    const artifact = artifacts.find((a) => a.id === rest);
    if (kind === "s" && step) onSelect({ step });
    if (kind === "l" && loop) onSelect({ loop });
    if (kind === "a" && artifact) onSelect({ artifact });
  };
  const shut = () => { const back = open; setOpen(null); onSelect?.(null); if (back) nodes.current.get(back)?.focus(); };
  const trigger = (key: string) => ({
    ref: (el: HTMLButtonElement | null) => { if (el) nodes.current.set(key, el); else nodes.current.delete(key); },
    type: "button" as const, "aria-expanded": open === key, "aria-controls": `${id}-card`, onClick: () => pick(key),
    onPointerEnter: () => setNear(key), onPointerLeave: () => setNear(null), onFocus: () => setNear(key), onBlur: () => setNear(null),
  });
  const point = near ?? open;
  // Pointing at a step brings out its ways back and what it made; at a way back, its two steps
  const touches = (key: string, l: { key: string; from: string; to: string }) => key === `l:${l.key}` || key === `s:${l.from}` || key === `s:${l.to}`;
  const faint = (hit: boolean) => (point !== null && !hit) || undefined;
  const entry = list.some((s) => s.id === active) ? active : list[0]?.id;

  const step = open?.startsWith("s:") ? list.find((s) => s.id === open.slice(2)) : undefined;
  const loop = open?.startsWith("l:") ? backs.find((l) => l.key === open.slice(2)) : undefined;
  const shown = open?.startsWith("a:") ? artifacts.find((a) => a.id === open.slice(2)) : undefined;
  const name = step?.label ?? shown?.title ?? (loop && `${list[loop.a].label} back to ${list[loop.b].label}`);
  const picture = (a: LoopArtifact) => a.preview ?? (a.src ? <img src={a.src} alt="" /> : <span>No picture</span>);

  return (
    <section ref={root} className={cx("ami ami-panel ami-aloop", className)} aria-label={title} onKeyDown={(e) => { if (e.key === "Escape" && open) { e.preventDefault(); shut(); } }}>
      <Base />
      <PanelStyle />
      <MotionStyle />
      <style href="ami-aloop-1" precedence="ami">{css}</style>
      <header className="ami-head">
        <h3>{title}</h3>
        {(logo || subtitle) && <span className="ami-aloop__sub">{logo}{subtitle}</span>}
        <div className="ami-head__end">
          {n > 0 && <span role="status" className="ami-aloop__state"><Mark state={mark} />{state}</span>}
          {n > 0 && <span className="ami-aloop__round">Round <Roll text={`${round}`} /></span>}
        </div>
      </header>
      <div className="ami-aloop__pad">
        <div ref={body} className="ami-aloop__body" data-stacked={stacked || undefined} style={{ paddingBottom: stacked ? 0 : depth, paddingRight: gutter }}>
          {n ? (
            <div role="group" aria-label="Steps" className="ami-aloop__steps" style={{ gap: stacked ? 18 : gap }}>
              {list.map((s, i) => {
                const key = `s:${s.id}`;
                const again = backs.filter((l) => l.b <= i && l.a >= i).reduce((sum, l) => sum + l.count, 0);
                const related = point === null || point === key || backs.some((l) => point === `l:${l.key}` && touches(key, l)) || artifacts.some((a) => point === `a:${a.id}` && a.step === s.id) || (point.startsWith("s:") && backs.some((l) => touches(point, l) && touches(key, l)));
                return (
                  <button
                    key={s.id} {...trigger(key)} className="ami-aloop__step ami-in" style={nth(i)} data-status={s.status} data-faint={faint(related)} tabIndex={entry === s.id ? 0 : -1}
                    onFocus={() => { setActive(s.id); setNear(key); }}
                    onKeyDown={(e) => {
                      const to = { ArrowRight: i + 1, ArrowDown: i + 1, ArrowLeft: i - 1, ArrowUp: i - 1, Home: 0, End: n - 1 }[e.key];
                      if (to === undefined) return;
                      e.preventDefault();
                      if (list[to]) nodes.current.get(`s:${list[to].id}`)?.focus();
                    }}
                  >
                    <span className="ami-aloop__top"><Mark key={s.status} state={s.status} /><b className={s.status === "running" ? "ami-shimmer" : undefined}>{s.label}</b>{s.logo && <span className="ami-aloop__logo">{s.logo}</span>}</span>
                    <span key={s.summary} className="ami-aloop__what ami-swap">{s.summary ?? (s.status === "queued" ? "Not started" : "")}</span>
                    <span className="ami-aloop__foot">
                      {fine(s.time) && <span>{formatTime(s.time)}</span>}
                      {fine(s.tokens) && <span>{formatCount(s.tokens)}<span className="ami-sr"> tokens</span></span>}
                      {!fine(s.time) && !fine(s.tokens) && <span>{s.model}</span>}
                    </span>
                    <span className="ami-sr">, step {i + 1} of {n}, {STATE[s.status]}{again > 0 && `, ran ${again + 1} times`}</span>
                    {s.status === "running" && <span className="ami-aloop__bar" data-open={!fine(s.progress) || undefined}><i style={fine(s.progress) ? { transform: `scaleX(${Math.min(1, Math.max(0, s.progress))})` } : undefined} /></span>}
                  </button>
                );
              })}
            </div>
          ) : <p className="ami-aloop__empty">Steps show up here once the run is planned.</p>}
          {width > 0 && n > 0 && (
            <>
              <svg className="ami-aloop__lines" aria-hidden="true" style={stacked ? { top: 0, width, height: n * pitch } : { top: CARD, width, height: depth }}>
                {arcs.map((l, i) => (
                  <g key={l.key} data-faint={faint(touches(point ?? "", l))} data-lit={(point !== null && touches(point, l)) || undefined} data-never={!l.count || undefined}>
                    {l.count ? <path className="ami-draw" pathLength={1} style={nth(i * 2 + 5)} d={l.d} /> : <path className="ami-in" style={nth(i * 2 + 5)} d={l.d} />}
                    <path className="ami-in" style={nth(i * 2 + 18)} d={l.tip} />
                    {l.count > 0 && <path key={l.count} className="ami-aloop__spark" pathLength={1} d={l.d} />}
                  </g>
                ))}
              </svg>
              {arcs.map((l, i) => (
                <button
                  key={l.key} {...trigger(`l:${l.key}`)} className="ami-aloop__count"
                  style={stacked ? { left: l.x0 + l.out, top: l.mid } : { left: l.mid, top: CARD + l.out, maxWidth: Math.max(56, l.room) }}
                  aria-label={`${l.label ?? "Went back"}, ${l.count} ×: ${list[l.a].label} back to ${list[l.b].label}, ${l.count} ${l.count === 1 ? "time" : "times"}`}
                >
                  <span className="ami-in" style={nth(i * 2 + 10)}>{!stacked && l.label && <span title={l.label}>{l.label}</span>}<b><Roll text={`${l.count}`} /> ×</b></span>
                </button>
              ))}
              {!stacked && list.slice(1).map((s, i) => <svg key={s.id} className="ami-aloop__next" aria-hidden="true" viewBox="0 0 8 10" style={{ left: (i + 1) * pitch - gap / 2 - 4, top: CARD / 2 - 5 }}><path d="M2 1.5 6 5 2 8.5" /></svg>)}
              {stacked && list.slice(1).map((s, i) => <svg key={s.id} className="ami-aloop__next" aria-hidden="true" viewBox="0 0 10 8" style={{ left: 18, top: (i + 1) * pitch - 13 }}><path d="M1.5 2 5 6 8.5 2" /></svg>)}
            </>
          )}
        </div>
      </div>
      <div id={`${id}-card`} ref={card}>
        {name && (
          <div key={open} className="ami-aloop__card ami-swap" role="region" aria-label={name}>
            <div className="ami-aloop__title"><h4>{name}</h4><button type="button" className="ami-btn" onClick={shut}>Close</button></div>
            {step && (
              <dl>
                {step.summary && <div><dt>Work</dt><dd>{step.summary}</dd></div>}
                {step.agent?.name && <div><dt>Agent</dt><dd>{step.agent.name}</dd></div>}
                {step.model && <div><dt>Model</dt><dd>{step.model}</dd></div>}
                {fine(step.time) && <div><dt>Time</dt><dd>{formatTime(step.time)}</dd></div>}
                {fine(step.tokens) && <div><dt>Tokens</dt><dd>{step.tokens.toLocaleString("en")}</dd></div>}
                {!!step.tools?.length && <div><dt>Tools</dt><dd>{step.tools.map((t) => t.name).join(", ")}</dd></div>}
              </dl>
            )}
            {loop && (loop.reasons?.length ? <ul>{loop.reasons.map((r, i) => <li key={i}>{r}</li>)}</ul> : <p>{loop.count ? `${loop.label ?? "The run went back"}, ${loop.count} ${loop.count === 1 ? "time" : "times"}.` : "The run has not gone back this way."}</p>)}
            {shown && (shown.kind === "log" ? <pre tabIndex={0} aria-label={`${shown.title}, all lines`}>{shown.lines?.join("\n") || "Empty log"}</pre> : <div className="ami-aloop__big" role="img" aria-label={shown.title}>{picture(shown)}</div>)}
          </div>
        )}
      </div>
      {artifacts.length > 0 && (
        <ul className="ami-aloop__made" aria-label="Artifacts">
          {artifacts.map((a, i) => {
            const from = list.find((s) => s.id === a.step);
            return (
              <li key={a.id} className="ami-in" style={nth(i + 6)}>
                <button {...trigger(`a:${a.id}`)} data-lit={(point !== null && point === `s:${a.step}`) || undefined}>
                  <span className="ami-aloop__view" aria-hidden="true">{a.kind === "log" ? <code>{a.lines?.slice(-4).join("\n")}</code> : picture(a)}</span>
                  <span className="ami-aloop__cap">{a.status && <><Mark state={a.status === "pass" ? "done" : "failed"} /><span className="ami-sr">{a.status === "pass" ? "Passed" : "Failed"},</span></>}{a.logo}<span title={a.title}>{a.title}</span><small>{a.meta ?? from?.label}</small></span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
      {children && <div className="ami-aloop__slot">{children}</div>}
    </section>
  );
}

const css = `
.ami-aloop__sub { display: inline-flex; align-items: center; gap: 6px; min-width: 0; overflow-wrap: anywhere; }
.ami-aloop .ami-head__end { gap: 14px; padding-right: 6px; }
.ami-aloop__state { display: inline-flex; align-items: center; gap: 7px; }
.ami-aloop__round { color: var(--muted); }
.ami-aloop__pad { padding: 16px; }
.ami-aloop__body { position: relative; }
.ami-aloop__steps { display: grid; grid-auto-flow: column; grid-auto-columns: minmax(0, 1fr); }
.ami-aloop__body[data-stacked] .ami-aloop__steps { grid-auto-flow: row; }
.ami-aloop__step { position: relative; display: grid; grid-template-rows: 20px 20px 1fr; gap: 3px; height: ${CARD}px; min-width: 0; padding: 11px 12px 10px; border: 1px solid var(--line); border-radius: 8px; background: var(--surface); text-align: left; white-space: nowrap; overflow: hidden; cursor: pointer; transition: border-color 160ms; }
.ami-aloop__step:is(:hover, [aria-expanded="true"]) { border-color: var(--ink); }
.ami-aloop__step[data-status="running"] { border-color: var(--accent); }
.ami-aloop__step[data-status="failed"] { border-color: var(--bad); }
.ami-aloop__step[data-status="queued"] { background: var(--bg); }
.ami-aloop__top { display: flex; align-items: center; gap: 8px; min-width: 0; }
.ami-aloop__top > b { min-width: 0; font-weight: 600; overflow: hidden; text-overflow: ellipsis; }
.ami-aloop__top > .ami-mark { animation: ami-aloop-pop 320ms var(--ease); }
.ami-aloop__logo { margin-left: auto; width: 16px; height: 16px; }
.ami-aloop__logo > * { max-width: 100%; max-height: 100%; }
.ami-aloop__what { color: var(--body); overflow: hidden; text-overflow: ellipsis; }
.ami-aloop__step[data-status="queued"] :is(.ami-aloop__what, b), .ami-aloop__step[data-faint] :is(.ami-aloop__what, b) { color: var(--muted); }
.ami-aloop__foot { display: flex; align-items: end; justify-content: space-between; gap: 8px; color: var(--muted); font-size: 12px; overflow: hidden; }
.ami-aloop__foot > span { min-width: 0; overflow: hidden; text-overflow: ellipsis; }
.ami-aloop__bar { position: absolute; inset: auto 0 0; height: 3px; background: var(--fill); overflow: hidden; }
.ami-aloop__bar > i { position: absolute; inset: 0; background: var(--accent); transform-origin: left; transition: transform 500ms var(--ease); }
.ami-aloop__bar[data-open] > i { width: 35%; animation: ami-aloop-sweep 1.6s ease-in-out infinite; }
.ami-aloop__bar::after { content: ""; position: absolute; inset: 0; background: linear-gradient(90deg, transparent, var(--surface), transparent); opacity: 0.6; transform: translateX(-100%); animation: ami-sheen 2.2s ease-in-out infinite; }
.ami-aloop__next { position: absolute; width: 8px; height: 10px; fill: none; stroke: var(--muted); stroke-width: 1.4; stroke-linecap: round; stroke-linejoin: round; }
.ami-aloop__lines { position: absolute; left: 0; pointer-events: none; fill: none; stroke: var(--muted); stroke-width: 1.4; overflow: visible; }
.ami-aloop__lines > g { transition: opacity 200ms; }
.ami-aloop__lines > g[data-faint] { opacity: 0.3; }
.ami-aloop__lines > g[data-lit] { stroke: var(--ink); stroke-width: 2; }
.ami-aloop__lines > g[data-never] { stroke: var(--strong); stroke-dasharray: 3 4; }
.ami-aloop__lines > g[data-never] > path + path { stroke-dasharray: none; }
.ami-aloop__lines .ami-aloop__spark { stroke: var(--accent); stroke-width: 3; stroke-linecap: round; stroke-dasharray: 0.12 2; stroke-dashoffset: 0.14; opacity: 0; animation: ami-aloop-run 1100ms ease-in-out 700ms; }
.ami-aloop__count { position: absolute; transform: translate(-50%, -50%); min-width: 0; padding: 0 5px; border: 0; background: var(--surface); font-size: 12px; white-space: nowrap; cursor: pointer; }
.ami-aloop__count > span { display: flex; justify-content: center; align-items: center; gap: 6px; min-height: 24px; padding: 0 8px; border: 1px solid var(--line); border-radius: 12px; background: var(--surface); }
.ami-aloop__count:is(:hover, [aria-expanded="true"]) > span { border-color: var(--ink); }
.ami-aloop__count > span > span { min-width: 0; color: var(--body); overflow: hidden; text-overflow: ellipsis; }
.ami-aloop__count b { flex: none; font-weight: 600; }
.ami-aloop__body[data-stacked] .ami-aloop__count { padding: 3px 0; }
.ami-aloop__body[data-stacked] .ami-aloop__count > span { padding: 0 5px; }
.ami-aloop__card { padding: 12px 16px 16px; border-top: 1px solid var(--line); background: var(--bg); }
.ami-aloop__title { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin-bottom: 8px; }
.ami-aloop h4 { min-width: 0; font-size: 14px; font-weight: 600; overflow-wrap: anywhere; }
.ami-aloop dl { display: grid; gap: 5px; }
.ami-aloop dl > div { display: grid; grid-template-columns: 72px minmax(0, 1fr); gap: 12px; }
.ami-aloop dt { color: var(--muted); }
.ami-aloop__card > ul { display: grid; gap: 4px; }
.ami-aloop__card > ul > li { padding-left: 16px; text-indent: -16px; }
.ami-aloop__card > ul > li::before { content: ""; display: inline-block; width: 4px; height: 4px; margin: 0 12px 3px 0; background: var(--ink); }
.ami-aloop pre { max-height: 220px; padding: 10px 12px; border: 1px solid var(--line); border-radius: 8px; background: var(--surface); font-size: 12px; line-height: 1.6; overflow: auto; }
.ami-aloop__big { display: grid; place-items: center; max-width: 420px; min-height: 120px; border: 1px solid var(--line); border-radius: 8px; background: var(--surface); overflow: hidden; }
.ami-aloop__big > :is(img, svg) { width: 100%; }
.ami-aloop__made { display: grid; grid-template-columns: repeat(auto-fill, minmax(120px, 1fr)); gap: 10px; padding: 12px 16px 16px; border-top: 1px solid var(--line); }
.ami-aloop__made button { display: block; width: 100%; padding: 0; border: 1px solid var(--line); border-radius: 8px; background: var(--surface); text-align: left; overflow: hidden; cursor: pointer; transition: border-color 160ms; }
.ami-aloop__made button:is(:hover, [aria-expanded="true"], [data-lit]) { border-color: var(--ink); }
.ami-aloop__view { display: grid; place-items: center; height: 76px; border-bottom: 1px solid var(--line); background: var(--bg); color: var(--muted); font-size: 12px; overflow: hidden; }
.ami-aloop__view > :is(img, svg) { width: 100%; height: 100%; object-fit: cover; object-position: top; }
.ami-aloop__view > code { align-self: end; justify-self: stretch; padding: 6px 9px; font-size: 11px; line-height: 1.5; white-space: pre; overflow: hidden; }
.ami-aloop__cap { display: flex; align-items: center; gap: 6px; padding: 7px 9px; font-size: 12px; white-space: nowrap; }
.ami-aloop__cap > span:not(.ami-mark, .ami-sr) { min-width: 0; overflow: hidden; text-overflow: ellipsis; }
.ami-aloop__cap > small { margin-left: auto; color: var(--muted); font-size: 12px; }
.ami-aloop__slot { padding: 12px 16px; border-top: 1px solid var(--line); }
.ami-aloop__empty { color: var(--muted); }
@keyframes ami-aloop-pop { from { transform: scale(0.5); } 60% { transform: scale(1.15); } }
@keyframes ami-aloop-sweep { from { transform: translateX(-100%); } to { transform: translateX(300%); } }
@keyframes ami-aloop-run { from { stroke-dashoffset: 0.12; opacity: 1; } to { stroke-dashoffset: -1; opacity: 1; } }
`;
