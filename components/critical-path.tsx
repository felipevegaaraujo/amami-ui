"use client";

import * as React from "react";

/*
 * Critical Path: the chain of steps that decided when a run ended, in solid ink among the ones
 * with time to spare. Make a step faster or move it and see when the run would have ended.
 * Self-contained; MIT, amami-ui.
 */

export type CriticalKind = "llm" | "tool" | "agent";

export type CriticalLane = { id: string; name: string; model?: string; logo?: React.ReactNode };

export type CriticalSpan = {
  id: string;
  name: string;
  /** Id of the agent that ran it; an agent runs its spans one after another */
  lane: string;
  kind: CriticalKind;
  /** In ms */
  duration: number;
  /** When it really started, in ms from the start of the run; as soon as possible by default */
  start?: number;
  /** Ids of the spans it waits for */
  deps?: string[];
  logo?: React.ReactNode;
  detail?: string;
  failed?: boolean;
};

export type CriticalWhatIf = {
  durations: Record<string, number>;
  lanes: Record<string, string>;
  end: number;
  baseEnd: number;
  /** Ids on the critical path, in order */
  critical: string[];
};

export type CriticalPathProps = {
  lanes: CriticalLane[];
  spans: CriticalSpan[];
  title?: string;
  /** How much one key press or button changes a span, in ms */
  step?: number;
  /** A quiet line under the timeline until the first edit */
  hint?: React.ReactNode | false;
  onChange?: (whatIf: CriticalWhatIf) => void;
  formatDuration?: (ms: number) => string;
  className?: string;
};

/* amami:shared core duration width panel face motion seen roll tween morph tick */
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

/** Eases a list of numbers to its new values, for chart points and bar sizes. Extra points start at the last one. */
function useTween(to: number[], ms = 500) {
  const key = to.join();
  const [now, setNow] = React.useState(to);
  const at = React.useRef(to);
  React.useEffect(() => {
    const from = at.current;
    const quiet = !window.matchMedia || window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const show = (next: number[]) => { at.current = next; setNow(next); };
    if (quiet || !from.length || from.join() === key) return show(to);
    let frame = 0;
    const start = performance.now();
    const step = (time: number) => {
      const t = Math.min(1, Math.max(0, (time - start) / ms));
      const eased = 1 - (1 - t) ** 3;
      show(to.map((v, i) => { const a = from[i] ?? from[from.length - 1]; return t === 1 || !Number.isFinite(a) ? v : a + (v - a) * eased; }));
      if (t < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `key` stands for `to`
  }, [key, ms]);
  // Never hand out a list of the wrong length
  return now.length === to.length ? now : to;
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

const tick = (ms: number) => {
  const s = +(ms / 1000).toFixed(1);
  return s < 60 ? `${s}s` : s < 3600 ? `${Math.floor(s / 60)}m${s % 60 ? ` ${s % 60}s` : ""}` : `${+(s / 3600).toFixed(1)}h`;
};
/* amami:end */

const KINDS: Record<CriticalKind, string> = { llm: "Model call", tool: "Tool call", agent: "Agent step" };
const ROW = 50;
const SHORTEST = 100;

const STEPS = [0.1, 0.2, 0.5, 1, 2, 5, 10, 15, 30, 60, 120, 300, 600, 1200, 1800, 3600, 7200, 14400, 43200, 86400];
/** A round range that holds `ms`, cut into at most `most` steps: the axis trace-waterfall uses. */
function axis(ms: number, most = 5) {
  const step = (STEPS.find((s) => ms <= s * 1000 * most) ?? Math.ceil(ms / most / 864e5) * 86400) * 1000;
  const count = Math.max(1, Math.ceil(ms / step));
  return { range: step * count, ticks: Array.from({ length: count + 1 }, (_, i) => i * step) };
}
const Grid = ({ at, keys, now }: { at: string[]; keys: number[]; now?: string }) => (
  <span className="ami-crit__grid" aria-hidden="true">
    {at.map((left, i) => <i key={keys[i]} style={{ left }} suppressHydrationWarning />)}
    {now !== undefined && <i data-now="" style={{ left: now }} suppressHydrationWarning />}
  </span>
);

type Edits = { durations: Record<string, number>; lanes: Record<string, string> };
type Placed = { span: CriticalSpan; lane: string; start: number; end: number; slack: number };
const NONE: Edits = { durations: {}, lanes: {} };
const length = (n: number) => (Number.isFinite(n) ? Math.max(0, n) : 0);

/** Puts spans in an order where each one comes after what it waits for; loops are cut where they close. */
function order(spans: CriticalSpan[], lanes: CriticalLane[]) {
  const known = new Map(spans.filter((s) => lanes.some((l) => l.id === s.lane)).map((s) => [s.id, s]));
  const begin = new Map<string, number>();
  const guess = (s: CriticalSpan): number => {
    if (!begin.has(s.id)) {
      begin.set(s.id, s.start ?? 0);
      if (s.start === undefined) begin.set(s.id, Math.max(0, ...(s.deps ?? []).flatMap((d) => known.get(d) ?? []).map((d) => guess(d) + length(d.duration))));
    }
    return begin.get(s.id)!;
  };
  const sorted = [...known.values()].sort((a, b) => guess(a) - guess(b));
  const out: CriticalSpan[] = [];
  const seen = new Set<string>();
  const visit = (s: CriticalSpan) => {
    if (seen.has(s.id)) return;
    seen.add(s.id);
    s.deps?.forEach((d) => { const dep = known.get(d); if (dep) visit(dep); });
    out.push(s);
  };
  sorted.forEach(visit);
  return out;
}

/** Start, end and slack of every span. `waits` holds the time a span idled after it could have started. */
function schedule(spans: CriticalSpan[], edits: Edits, waits?: Map<string, number>) {
  const at = new Map<string, Placed>();
  const next = new Map<string, string[]>();
  const lags = new Map<string, number>();
  const tail = new Map<string, string>();
  for (const span of spans) {
    const lane = edits.lanes[span.id] ?? span.lane;
    const before = [...new Set([...(span.deps ?? []), tail.get(lane) ?? ""])].filter((d) => at.has(d));
    const free = Math.max(0, ...before.map((d) => at.get(d)!.end));
    const lag = waits ? waits.get(span.id) ?? 0 : Math.max(0, length(span.start ?? free) - free);
    lags.set(span.id, lag);
    before.forEach((d) => next.set(d, [...(next.get(d) ?? []), span.id]));
    at.set(span.id, { span, lane, start: free + lag, end: free + lag + length(edits.durations[span.id] ?? span.duration), slack: 0 });
    tail.set(lane, span.id);
  }
  const end = Math.max(0, ...[...at.values()].map((p) => p.end));
  for (const p of [...at.values()].reverse()) {
    p.slack = Math.min(end - p.end, ...(next.get(p.span.id) ?? []).map((n) => at.get(n)!.start - lags.get(n)! + at.get(n)!.slack - p.end));
  }
  return { at, end, lags, critical: [...at.values()].filter((p) => p.slack < 1).map((p) => p.span.id) };
}

export function CriticalPath({
  lanes, spans, title = "Agent run", step = 500, hint = "Drag the end of a step to see when the run would have ended.",
  onChange, formatDuration: format = formatDuration, className,
}: CriticalPathProps) {
  const id = React.useId();
  const root = React.useRef<HTMLElement>(null);
  const nodes = React.useRef(new Map<string, HTMLButtonElement>());
  const [edits, setEdits] = React.useState<Edits>(NONE);
  const [openId, setOpenId] = React.useState<string | null>(null);
  const [entry, setEntry] = React.useState<string | null>(null);
  const [said, setSaid] = React.useState("");
  const drag = React.useRef<{ x: number; from: number; most: number; perPx: number; edits: Edits } | null>(null);
  const moved = React.useRef<string | null>(null);
  const [held, setHeld] = React.useState<{ id: string; range: number } | null>(null);
  // Bars only make an entrance until the first edit
  const [touched, setTouched] = React.useState(false);
  useSeen(root);
  useMorph(root);
  const width = useWidth(root) || 720;
  const narrow = width < 560;
  const head = narrow ? 24 : 0;
  const plot = Math.max(60, width - (narrow ? 56 : 210));

  const list = order(spans, lanes);
  const base = schedule(list, NONE);
  const run = schedule(list, edits, base.lags);
  const middleOf = (lane: string) => lanes.findIndex((l) => l.id === lane) * (ROW + head) + head + ROW / 2;
  const { range, ticks } = axis(Math.max(1000, held?.range ?? Math.max(run.end, base.end) * 1.04), narrow ? 4 : 7);
  const gain = base.end - run.end;
  const edited = Object.keys(edits.durations).length + Object.keys(edits.lanes).length > 0;
  const placed = [...run.at.values()];
  const inLane = (lane?: string) => placed.filter((p) => p.lane === lane).sort((a, b) => a.start - b.start);
  // Two eases at different speeds: the further along the chain a step is, the later it follows
  const goal = [range, run.end, ...placed.flatMap((p) => [p.start, p.end, middleOf(p.lane)])];
  const quick = useTween(goal, held ? 80 : 260);
  const slow = useTween(goal, held ? 200 : 600);
  const reach = quick[0];
  const x = (ms: number) => (Math.min(ms, reach) / reach) * plot;
  const rank = new Map(placed.map((p, i) => [p.span.id, i]));
  const spot = (p: Placed) => {
    const i = rank.get(p.span.id) ?? 0;
    const late = i / Math.max(1, placed.length - 1);
    const [start, end, y] = [2, 3, 4].map((n) => (held?.id === p.span.id ? goal[i * 3 + n] : quick[i * 3 + n] * (1 - late) + slow[i * 3 + n] * late));
    return { start, end, y };
  };
  const nameOf = (lane: string) => lanes.find((l) => l.id === lane)?.name ?? "";
  const stop = run.at.has(entry ?? "") ? entry : placed[0]?.span.id;
  const opened = openId ? run.at.get(openId) : undefined;
  const change = Math.abs(gain) < 1 ? "" : `${format(Math.abs(gain))} ${gain > 0 ? "earlier" : "later"}`;

  // A moved step is drawn in another lane, so it needs its focus back
  React.useLayoutEffect(() => {
    if (moved.current) nodes.current.get(moved.current)?.focus();
    moved.current = null;
  }, [edits]);

  const settle = (next: Edits) => {
    const after = schedule(list, next, base.lags);
    const delta = base.end - after.end;
    setTouched(true);
    setEdits(next);
    setSaid(`Run ends ${Math.abs(delta) < 1 ? "at the same time" : `${format(Math.abs(delta))} ${delta > 0 ? "earlier" : "later"}`}. Critical path: ${after.critical.map((c) => after.at.get(c)!.span.name).join(", ")}.`);
    onChange?.({ ...next, end: after.end, baseEnd: base.end, critical: after.critical });
  };
  const resize = (from: Edits, span: CriticalSpan, ms: number): Edits => {
    const durations = { ...from.durations, [span.id]: Math.max(Math.min(SHORTEST, length(span.duration)), ms) };
    if (Math.abs(durations[span.id] - span.duration) < 1) delete durations[span.id];
    return { ...from, durations };
  };
  const move = (span: CriticalSpan, lane?: string) => {
    if (!lane) return;
    const next = { ...edits.lanes, [span.id]: lane };
    if (lane === span.lane) delete next[span.id];
    settle({ ...edits, lanes: next });
  };
  const shift = (p: Placed, lane?: string) => {
    moved.current = lane ? p.span.id : null;
    move(p.span, lane);
  };
  const nudge = (p: Placed, by: number) => settle(resize(edits, p.span, p.end - p.start + by));
  const reset = () => {
    settle(NONE);
    if (stop) nodes.current.get(stop)?.focus();
  };
  const close = () => {
    if (openId) nodes.current.get(openId)?.focus();
    setOpenId(null);
  };

  const onKeyDown = (e: React.KeyboardEvent, p: Placed) => {
    const mine = inLane(p.lane);
    const at = mine.indexOf(p);
    const row = lanes.findIndex((l) => l.id === p.lane);
    const go = (to?: Placed) => { if (to) nodes.current.get(to.span.id)?.focus(); };
    const across = (dir: 1 | -1) => {
      let r = row + dir;
      while (lanes[r] && !inLane(lanes[r].id).length) r += dir;
      const off = (q: Placed) => Math.abs(q.start + q.end - p.start - p.end);
      go(inLane(lanes[r]?.id).sort((a, b) => off(a) - off(b))[0]);
    };
    const keys: Record<string, () => void> = {
      ArrowRight: () => (e.shiftKey ? nudge(p, step) : go(mine[at + 1])),
      ArrowLeft: () => (e.shiftKey ? nudge(p, -step) : go(mine[at - 1])),
      ArrowDown: () => (e.altKey ? shift(p, lanes[row + 1]?.id) : across(1)),
      ArrowUp: () => (e.altKey ? shift(p, lanes[row - 1]?.id) : across(-1)),
      Home: () => go(mine[0]), End: () => go(mine[mine.length - 1]),
      r: () => { if (edited) reset(); }, Escape: () => setOpenId(null),
    };
    if (!keys[e.key] || e.metaKey || e.ctrlKey) return;
    e.preventDefault();
    keys[e.key]();
  };

  const grip = (p: Placed) => ({
    onPointerDown: (e: React.PointerEvent<HTMLElement>) => {
      if (e.button) return;
      e.preventDefault();
      e.currentTarget.setPointerCapture?.(e.pointerId);
      // The axis holds still while dragging, so the end stays under the pointer
      drag.current = { x: e.clientX, from: p.end - p.start, most: range - run.end + p.slack, perPx: range / plot, edits };
      setHeld({ id: p.span.id, range });
      setTouched(true);
    },
    onPointerMove: (e: React.PointerEvent) => {
      const d = drag.current;
      if (d) setEdits(resize(d.edits, p.span, d.from + Math.min(d.most, (e.clientX - d.x) * d.perPx)));
    },
    onPointerUp: () => {
      if (!drag.current) return;
      drag.current = null;
      setHeld(null);
      settle(edits);
    },
    onPointerCancel: () => {
      if (drag.current) setEdits(drag.current.edits);
      drag.current = null;
      setHeld(null);
    },
    onClick: (e: React.MouseEvent) => e.stopPropagation(),
  });

  return (
    <section ref={root} className={cx("ami ami-panel ami-crit", className)} aria-label={title} data-narrow={narrow || undefined} data-dragging={held !== null || undefined}>
      <Base />
      <MotionStyle />
      <PanelStyle />
      <style href="ami-crit-2" precedence="ami">{css}</style>
      <header className="ami-head">
        <h3>{title}</h3>
        <span>{edited ? "Would end" : "Ended"} after <Roll text={format(run.end)} /></span>
        {change && <span className="ami-swap" data-gain={gain > 0 ? "good" : "bad"}>{change}</span>}
        <div className="ami-head__end">
          <button type="button" className="ami-btn" disabled={!edited} onClick={reset}>Reset</button>
        </div>
      </header>
      <span className="ami-sr" role="status">{said}</span>
      {lanes.length ? (
        <>
          <div className="ami-crit__axis" aria-hidden="true">
            <div>{ticks.map((t) => <span key={t} style={{ left: `${(t / reach) * 100}%` }}>{tick(t)}</span>)}</div>
          </div>
          <div className="ami-crit__body">
            <svg className="ami-crit__links" aria-hidden="true" width={plot} height={lanes.length * (ROW + head)}>
              {[...placed].sort((a, b) => b.slack - a.slack).flatMap((p) => [...(p.span.deps ?? [])].sort((a, b) => (run.at.get(b)?.slack ?? 0) - (run.at.get(a)?.slack ?? 0)).map((d) => {
                const from = run.at.get(d);
                if (!from || from.end > p.start + 0.5) return null;
                const [a, b] = [spot(from), spot(p)];
                const [y1, y2] = [a.y, b.y];
                const later = { "--i": (rank.get(p.span.id) ?? 0) + 2, "--k": run.critical.indexOf(p.span.id) } as React.CSSProperties;
                const hot = from.slack < 1 && p.slack < 1;
                if (Math.abs(y1 - y2) < 1) return <path key={`${d}-${p.span.id}`} className="ami-draw" pathLength={1} style={later} data-hot={hot || undefined} d={`M${x(a.end)} ${y1}H${x(b.start)}`} />;
                const dir = y2 > y1 ? 1 : -1;
                const tip = y2 - dir * 14;
                const land = x(b.start) + 5;
                return (
                  <g key={`${d}-${p.span.id}`} data-hot={hot || undefined} style={later}>
                    <path className="ami-draw" pathLength={1} d={`M${Math.max(1, x(a.end) - 5)} ${y1 + dir * 13}V${tip - dir * 8}H${land}V${tip}`} />
                    <path data-head="" className="ami-crit__head" d={`M${land - 3} ${tip - dir * 5}h6L${land} ${tip}z`} />
                  </g>
                );
              }))}
            </svg>
            {lanes.map((lane) => (
              <div key={lane.id} className="ami-crit__lane">
                <div className="ami-crit__name">
                  <Face name={lane.name} logo={lane.logo} />
                  <b title={lane.name}>{lane.name}</b>
                  {lane.model && <span>{lane.model}</span>}
                </div>
                <div className="ami-crit__track" role="group" aria-label={lane.name}>
                  <Grid keys={ticks} at={ticks.map((t) => `${(t / reach) * 100}%`)} />
                  {inLane(lane.id).map((p) => {
                    const { span } = p;
                    const at = spot(p);
                    const w = Math.max(4, x(at.end) - x(at.start) - 1);
                    const was = span.duration !== p.end - p.start && span.id in edits.durations;
                    return (
                      <button
                        key={span.id} type="button" className={cx("ami-crit__bar", !touched && "ami-wipe")} data-critical={p.slack < 1 || undefined} data-failed={span.failed || undefined}
                        ref={(n) => { if (n) nodes.current.set(span.id, n); else nodes.current.delete(span.id); }}
                        style={{ left: x(at.start), width: w, transform: Math.abs(at.y - middleOf(p.lane)) > 0.5 ? `translateY(${at.y - middleOf(p.lane)}px)` : undefined, "--i": rank.get(span.id), "--k": Math.max(0, run.critical.indexOf(span.id)) } as React.CSSProperties} title={span.name} tabIndex={stop === span.id ? 0 : -1}
                        aria-label={`${span.name}, ${lane.name}, ${format(p.end - p.start)}${was ? `, was ${format(span.duration)}` : ""}${span.failed ? ", failed" : ""}, ${p.slack < 1 ? "on the critical path" : `${format(p.slack)} to spare`}`}
                        aria-expanded={openId === span.id} aria-controls={openId === span.id ? `${id}-open` : undefined}
                        onFocus={() => setEntry(span.id)} onKeyDown={(e) => onKeyDown(e, p)} onClick={() => setOpenId(openId === span.id ? null : span.id)}
                      >
                        {w > 38 && <span>{span.name}</span>}
                        <i {...grip(p)} />
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
            <div className="ami-crit__ends" aria-hidden="true">
              {change && <i data-was="" style={{ left: x(base.end) }} />}
              <i style={{ left: x(slow[1]) }} />
            </div>
          </div>
        </>
      ) : <p className="ami-crit__empty">Steps show up here once the run has some.</p>}
      {opened ? (
        <div id={`${id}-open`} key={opened.span.id} role="group" aria-labelledby={`${id}-title`} className="ami-crit__detail ami-swap" onKeyDown={(e) => { if (e.key === "Escape") { e.preventDefault(); close(); } }}>
          <h4 id={`${id}-title`}>{opened.span.name}</h4>
          {opened.span.detail && <p>{opened.span.detail}</p>}
          <dl>
            <div><dt>{KINDS[opened.span.kind] ?? "Step"}</dt><dd>{nameOf(opened.lane)}</dd></div>
            <div><dt>Took</dt><dd>{format(opened.end - opened.start)}{opened.span.id in edits.durations && <span> was {format(opened.span.duration)}</span>}</dd></div>
            <div><dt>Time to spare</dt><dd>{opened.slack < 1 ? "None, it sets the end" : format(opened.slack)}</dd></div>
          </dl>
          <div className="ami-crit__edit">
            <button type="button" className="ami-btn" onClick={() => nudge(opened, -step)}>{format(step)} faster</button>
            <button type="button" className="ami-btn" onClick={() => nudge(opened, step)}>{format(step)} slower</button>
            <label>Run by
              <select className="ami-input" value={opened.lane} onChange={(e) => move(opened.span, e.target.value)}>
                {lanes.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
              </select>
            </label>
            <button type="button" className="ami-btn" data-kind="quiet" onClick={close}>Close</button>
          </div>
        </div>
      ) : lanes.length > 0 && (
        <footer className="ami-crit__foot">
          <span data-key="critical">Sets the end of the run</span><span data-key="">Has time to spare</span>
          {hint && !edited && !narrow && <span className="ami-crit__hint">{hint}</span>}
        </footer>
      )}
    </section>
  );
}

const css = `
.ami-crit { --left: 176px; --end: 34px; position: relative; }
.ami-crit[data-narrow] { --left: 28px; --end: 28px; }
.ami-crit[data-dragging] { user-select: none; }
.ami-crit [data-gain="good"] { color: var(--good); }
.ami-crit [data-gain="bad"] { color: var(--bad); }
.ami-crit__axis { position: relative; height: 24px; border-bottom: 1px solid var(--line); }
.ami-crit__axis > div { position: absolute; inset: 0 var(--end) 0 var(--left); }
.ami-crit__axis span { position: absolute; bottom: 4px; transform: translateX(-50%); color: var(--muted); font-size: 12px; line-height: 16px; white-space: nowrap; }
.ami-crit__grid { position: absolute; inset: 0; pointer-events: none; }
.ami-crit__grid i { position: absolute; top: 0; bottom: 0; border-left: 1px solid var(--line); }
.ami-crit__grid i[data-now] { border-left: 1px dashed var(--accent); transition: left 250ms linear; }
.ami-crit__body { position: relative; }
.ami-crit__lane { display: grid; grid-template-columns: var(--left) minmax(0, 1fr); padding-right: var(--end); }
.ami-crit__name { display: grid; grid-template-columns: 26px minmax(0, 1fr); align-content: center; gap: 0 10px; padding: 0 12px 0 16px; line-height: 18px; white-space: nowrap; }
.ami-crit__name > :not(.ami-face) { grid-column: 2; overflow: hidden; text-overflow: ellipsis; }
.ami-crit__name b { font-weight: 500; }
.ami-crit__name b:last-child { grid-row: span 2; align-self: center; }
.ami-crit__name > span:last-child:not(.ami-face) { color: var(--muted); font-size: 12px; }
.ami-crit__name .ami-face { grid-row: 1 / span 2; align-self: center; }
.ami-crit__track { position: relative; height: ${ROW}px; }
.ami-crit__bar { position: absolute; z-index: 1; top: ${ROW / 2 - 13}px; display: flex; align-items: center; height: 26px; padding: 0; border: 1px solid var(--strong); border-radius: 4px; background: var(--fill); font-size: 12px; font-weight: 500; text-align: left; white-space: nowrap; cursor: pointer; transition: background-color 200ms calc(var(--k, 0) * 60ms), color 200ms calc(var(--k, 0) * 60ms); }
.ami-crit__bar:hover { border-color: var(--ink); }
.ami-crit__bar[data-critical] { border-color: var(--ink); background: var(--ink); color: var(--surface); }
.ami-crit__bar[data-failed] { border-color: var(--bad); box-shadow: inset 3px 0 var(--bad); }
.ami-crit__bar > span { min-width: 0; padding: 0 9px 0 8px; overflow: hidden; text-overflow: ellipsis; }
.ami-crit__bar > i { position: absolute; top: -1px; right: -5px; bottom: -1px; width: 11px; cursor: ew-resize; touch-action: none; }
.ami-crit__bar > i::after { content: ""; position: absolute; top: 7px; bottom: 7px; right: 7px; width: 1px; background: currentColor; opacity: 0; transition: opacity 120ms; }
.ami-crit__bar:is(:hover, :focus-visible) > i::after { opacity: 0.7; }
.ami-crit__links { position: absolute; top: 0; left: var(--left); overflow: visible; pointer-events: none; fill: none; stroke: var(--strong); }
.ami-crit__links [data-head] { fill: var(--strong); stroke: none; }
.ami-crit__links [data-hot] { stroke: var(--ink); }
.ami-crit__links [data-hot] [data-head] { fill: var(--ink); }
.ami-crit__ends { position: absolute; inset: 0 var(--end) 0 var(--left); pointer-events: none; }
.ami-crit__ends i { position: absolute; top: 0; bottom: 0; border-left: 1px solid var(--ink); }
.ami-crit__ends i[data-was] { border-left: 1px dashed var(--muted); }
.ami-crit__foot { display: flex; flex-wrap: wrap; gap: 4px 18px; padding: 10px 16px; border-top: 1px solid var(--line); color: var(--muted); font-size: 12px; }
.ami-crit__foot [data-key]::before { content: ""; display: inline-block; width: 12px; height: 8px; margin-right: 7px; border: 1px solid var(--strong); border-radius: 2px; background: var(--fill); }
.ami-crit__foot [data-key="critical"]::before { border-color: var(--ink); background: var(--ink); }
.ami-crit__hint { margin-left: auto; }
.ami-crit__empty { padding: 20px 16px; color: var(--muted); }
.ami-crit__detail { padding: 12px 16px 14px; border-top: 1px solid var(--line); background: var(--bg); }
.ami-crit__detail h4 { font-size: 14px; font-weight: 600; overflow-wrap: anywhere; }
.ami-crit__detail p { color: var(--body); }
.ami-crit__detail dl { display: flex; flex-wrap: wrap; gap: 8px 26px; margin-top: 8px; }
.ami-crit__detail dt { color: var(--muted); font-size: 12px; }
.ami-crit__detail dd span { color: var(--muted); }
.ami-crit__edit { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin-top: 12px; }
.ami-crit__edit label { display: inline-flex; align-items: center; gap: 8px; color: var(--muted); white-space: nowrap; }
.ami-crit__edit select { width: auto; color: var(--ink); }
.ami-crit[data-narrow] .ami-crit__lane { grid-template-columns: minmax(0, 1fr); padding: 0 var(--end); }
.ami-crit[data-narrow] .ami-crit__name { display: flex; align-items: end; justify-content: space-between; height: 24px; margin: 0 -14px; padding: 0; }
.ami-crit[data-narrow] .ami-crit__name > * { background: var(--surface); position: relative; }
.ami-crit[data-narrow] .ami-face { display: none; }
@media (pointer: coarse) { .ami-crit__bar > i { right: -12px; width: 24px; } .ami-crit__bar > i::after { right: 14px; opacity: 0.7; } }
.ami-crit__links path { transition: stroke 200ms calc(var(--k, 0) * 60ms), fill 200ms calc(var(--k, 0) * 60ms); }
.ami-crit__head { animation: ami-crit-head 200ms calc(var(--i, 0) * 70ms + 500ms) backwards; }
[data-unseen] .ami-crit__head { animation-play-state: paused; }
@keyframes ami-crit-head { from { opacity: 0; } }
`;
