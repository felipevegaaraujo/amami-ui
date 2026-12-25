"use client";

import * as React from "react";

/*
 * Cost Waterfall: what a run cost and which step spent it. Every bar starts where the one
 * before ended, so the long ones are where the money went. Self-contained; MIT, amami-ui.
 */

export type CostStepKind = "agent" | "llm" | "tool";
export type CostStepStatus = "running" | "done" | "failed";
export type CostMode = "cost" | "tokens";

export type CostStep = {
  id: string;
  name: string;
  kind: CostStepKind;
  status: CostStepStatus;
  model?: string;
  detail?: string;
  icon?: React.ReactNode;
  tokensIn?: number;
  tokensOut?: number;
  /** Its own cost; sub-agents add their children up. Below zero is a credit */
  cost?: number;
  /** In ms */
  duration?: number;
  input?: string;
  output?: string;
  error?: string;
  children?: CostStep[];
};

export type CostWaterfallProps = {
  steps: CostStep[];
  task?: string;
  /** Overrides the state in the bar */
  status?: CostStepStatus;
  mode?: CostMode;
  defaultMode?: CostMode;
  onModeChange?: (mode: CostMode) => void;
  collapsed?: string[];
  defaultCollapsed?: string[];
  onCollapsedChange?: (collapsed: string[]) => void;
  openId?: string | null;
  defaultOpenId?: string | null;
  onOpenChange?: (id: string | null, step?: CostStep) => void;
  /** The rows scroll past this height, in px */
  maxHeight?: number;
  formatCost?: (amount: number) => string;
  title?: string;
  className?: string;
};

/* amami:shared core duration controlled width count money series panel motion seen roll morph */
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

function useControlled<T>(value: T | undefined, initial: T, onChange?: (next: T) => void) {
  const [inner, setInner] = React.useState(initial);
  const set = (next: T) => {
    if (value === undefined) setInner(next);
    onChange?.(next);
  };
  return [value === undefined ? inner : value, set] as const;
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

/** $0.042, $1.20, $1,280 */
function formatMoney(n: number, currency = "$") {
  const size = Math.abs(Number.isFinite(n) ? n : 0);
  const digits = size === 0 || size >= 1000 ? 0 : size < 0.1 ? 3 : 2;
  return `${n < 0 ? "-" : ""}${currency}${size.toLocaleString("en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits })}`;
}

// Six colours for telling things apart (agents, models, series). Fixed order, checked for
// colour-blind separation in both themes. Fills and lines only: text stays in --ink or --muted.
const seriesCss = `
.ami { --c1: #0070f3; --c2: #008573; --c3: #d98200; --c4: #eb367f; --c5: #7928ca; --c6: #5f8f00; --c0: #8f8f8f; }
:is(.dark, [data-theme="dark"]) .ami { --c1: #3291ff; --c2: #0f9482; --c3: #d98a1a; --c4: #eb367f; --c5: #9d5bd2; --c6: #7da32b; --c0: #7d7d7d; }
`;

function SeriesStyle() {
  return <style href="ami-series-2" precedence="ami-base">{seriesCss}</style>;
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

const KINDS: Record<CostStepKind, string> = { agent: "Sub-agent", llm: "Model call", tool: "Tool call" };
const TEXTS: Record<CostStepKind, [string, string]> = { agent: ["Task", "Result"], llm: ["Prompt", "Response"], tool: ["Input", "Output"] };
const STATES: Record<CostStepStatus, string> = { running: "Live", done: "Done", failed: "Failed" };
const money = (n: number) => formatMoney(n);
const num = (n?: number) => (Number.isFinite(n) ? n! : 0);
const tokensOf = (s: CostStep) => Math.max(0, num(s.tokensIn)) + Math.max(0, num(s.tokensOut));

type Row = { step: CostStep; level: number; parent?: string; from: number; to: number; own: number };

/** Round ticks that hold everything from `low` to `high`. */
function scale(low: number, high: number, most: number) {
  const raw = Math.max(high - low, 1e-9) / most;
  const pow = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].find((m) => m * pow >= raw * 0.9999)! * pow;
  const first = Math.floor(low / step + 1e-6);
  const last = Math.max(first + 1, Math.ceil(high / step - 1e-6));
  return { step, from: first * step, to: last * step, ticks: Array.from({ length: last - first + 1 }, (_, i) => (first + i) * step) };
}

const Grid = ({ at, keys, now }: { at: string[]; keys: number[]; now?: string }) => (
  <span className="ami-cost__grid" aria-hidden="true">
    {at.map((left, i) => <i key={keys[i]} style={{ left }} suppressHydrationWarning />)}
    {now !== undefined && <i data-now="" style={{ left: now }} suppressHydrationWarning />}
  </span>
);

export function CostWaterfall({
  steps, task, status, mode, defaultMode = "cost", onModeChange, collapsed, defaultCollapsed = [], onCollapsedChange,
  openId, defaultOpenId = null, onOpenChange, maxHeight, formatCost = money, title = "Run cost", className,
}: CostWaterfallProps) {
  const id = React.useId();
  const root = React.useRef<HTMLElement>(null);
  const nodes = React.useRef(new Map<string, HTMLDivElement>());
  useSeen(root);
  useMorph(root);
  const width = useWidth(root) || 720;
  const narrow = width < 560;
  const [measure, setMeasure] = useControlled(mode, defaultMode, onModeChange);
  const [folded, setFolded] = useControlled(collapsed, defaultCollapsed, onCollapsedChange);
  const [active, setActive] = React.useState<string | null>(null);
  // Set by "Most expensive", whose row may only exist after its parents unfold
  const [jump, setJump] = React.useState<string | null>(null);

  const all: Row[] = [];
  let cursor = 0;
  let [low, high] = [0, 0];
  const walk = (step: CostStep, level: number, parent?: string) => {
    const row: Row = { step, level, parent, from: cursor, to: cursor, own: measure === "cost" ? num(step.cost) : tokensOf(step) };
    all.push(row);
    cursor += row.own;
    low = Math.min(low, cursor);
    high = Math.max(high, cursor);
    step.children?.forEach((c) => walk(c, level + 1, step.id));
    row.to = cursor;
  };
  steps.forEach((s) => walk(s, 1));
  const total = cursor;
  const byId = new Map(all.map((r) => [r.step.id, r]));
  const parents = (row?: Row): string[] => (row?.parent ? [row.parent, ...parents(byId.get(row.parent))] : []);
  const rows = all.filter((r) => !parents(r).some((p) => folded.includes(p)));

  const [open, setOpen] = useControlled<string | null>(openId, defaultOpenId, (next) => onOpenChange?.(next, next ? byId.get(next)?.step : undefined));
  const selected = open ? byId.get(open)?.step : undefined;
  const top = all.reduce<Row | undefined>((best, r) => (r.own > (best?.own ?? 0) ? r : best), undefined);
  const entry = rows.some((r) => r.step.id === active) ? active : rows[0]?.step.id;
  const state = status ?? (all.some((r) => r.step.status === "running") ? "running" : "done");

  const show = (n: number) => (measure === "cost" ? formatCost(n) : formatCount(n));
  const axis = scale(low, high || (measure === "cost" ? 0.01 : 100), narrow ? 3 : 5);
  const places = axis.step >= 1 ? 0 : Math.max(2, -Math.floor(Math.log10(axis.step) + 1e-9)) + (/^2\.5/.test((axis.step / 10 ** Math.floor(Math.log10(axis.step) + 1e-9)).toFixed(1)) && axis.step < 0.1 ? 1 : 0);
  const label = (n: number) => (measure === "cost" && formatCost === money ? `${n < 0 ? "-" : ""}$${n ? Math.abs(n).toFixed(places) : 0}` : show(n));
  const pct = (n: number) => `${((n - axis.from) / (axis.to - axis.from)) * 100}%`;
  const span = (a: number, b: number) => ({ left: pct(Math.min(a, b)), width: `max(2px, ${(Math.abs(b - a) / (axis.to - axis.from)) * 100}%)` });
  const marks = axis.ticks.map(pct);

  React.useEffect(() => {
    if (!jump) return;
    nodes.current.get(jump)?.focus();
    setJump(null);
  }, [jump]);

  const go = (next?: string) => { if (next) nodes.current.get(next)?.focus(); };
  const fold = (step: CostStep) => setFolded(folded.includes(step.id) ? folded.filter((x) => x !== step.id) : [...folded, step.id]);
  const toggle = (step: CostStep) => setOpen(open === step.id ? null : step.id);
  const close = () => {
    const row = open ? byId.get(open) : undefined;
    setOpen(null);
    go(rows.includes(row!) ? row!.step.id : parents(row).find((p) => rows.some((r) => r.step.id === p)));
  };
  const showTop = () => {
    if (!top) return;
    const above = parents(top);
    if (folded.some((f) => above.includes(f))) setFolded(folded.filter((f) => !above.includes(f)));
    if (open !== top.step.id) setOpen(top.step.id);
    setJump(top.step.id);
  };

  const onKeyDown = (e: React.KeyboardEvent, { step, parent }: Row) => {
    const at = rows.findIndex((r) => r.step.id === step.id);
    const branch = !!step.children?.length;
    const isFolded = folded.includes(step.id);
    const keys: Record<string, () => void> = {
      ArrowDown: () => go(rows[at + 1]?.step.id), ArrowUp: () => go(rows[at - 1]?.step.id),
      Home: () => go(rows[0].step.id), End: () => go(rows[rows.length - 1].step.id),
      ArrowRight: () => { if (branch) { if (isFolded) fold(step); else go(step.children![0].id); } },
      ArrowLeft: () => { if (branch && !isFolded) fold(step); else go(parent); },
      Enter: () => toggle(step), " ": () => toggle(step), Escape: () => { if (open) close(); },
    };
    if (!keys[e.key] || e.metaKey || e.ctrlKey || e.altKey) return;
    e.preventDefault();
    keys[e.key]();
  };

  return (
    <section ref={root} className={cx("ami ami-panel ami-cost", className)} aria-label={title} data-narrow={narrow || undefined}>
      <Base />
      <MotionStyle />
      <PanelStyle />
      <SeriesStyle />
      <style href="ami-cost-2" precedence="ami">{css}</style>
      <header className="ami-head">
        <h3>{title}</h3>
        {task && <span className="ami-cost__task" title={task}>{task}</span>}
        <div className="ami-head__end">
          <span role="status" data-status={state}>{STATES[state]}</span>
          <b className="ami-cost__sum"><Roll text={show(total)} />{measure === "tokens" && " tokens"}</b>
          <div role="group" aria-label="Measure" className="ami-seg">
            {(["cost", "tokens"] as const).map((m) => (
              <button key={m} type="button" aria-pressed={measure === m} onClick={() => setMeasure(m)}>{m === "cost" ? "Cost" : "Tokens"}</button>
            ))}
          </div>
        </div>
      </header>
      {rows.length ? (
        <>
          <div className="ami-cost__axis" aria-hidden="true">
            <div>{axis.ticks.map((t) => <span key={t} style={{ left: pct(t) }}>{label(t)}</span>)}</div>
          </div>
          <div className="ami-cost__rows" style={{ maxHeight }}>
            <div role="tree" aria-label={`${title}, by ${measure}`}>
              {rows.map((row, i) => {
                const { step, level, from, to } = row;
                const branch = !!step.children?.length;
                const isFolded = folded.includes(step.id);
                const value = to - from;
                return (
                  <div
                    key={step.id} role="treeitem" aria-level={level} aria-expanded={branch ? !isFolded : undefined}
                    aria-selected={open === step.id} tabIndex={entry === step.id ? 0 : -1}
                    ref={(n) => { if (n) nodes.current.set(step.id, n); else nodes.current.delete(step.id); }}
                    className="ami-cost__row ami-in" data-kind={step.kind} data-status={step.status} style={{ "--i": Math.min(i, 12) } as React.CSSProperties}
                    onFocus={() => setActive(step.id)} onKeyDown={(e) => onKeyDown(e, row)} onClick={() => toggle(step)}
                  >
                    <div className="ami-cost__name" style={{ paddingLeft: (level - 1) * 14 }}>
                      <span className="ami-cost__fold" data-branch={branch || undefined} data-open={!isFolded || undefined} onClick={(e) => { if (!branch) return; e.stopPropagation(); fold(step); }}>
                        {branch && <svg viewBox="0 0 10 10"><path d="M3.5 2 7 5 3.5 8" /></svg>}
                      </span>
                      {step.icon && <span className="ami-cost__icon">{step.icon}</span>}
                      <b title={step.name}>{step.name}</b>
                      <span className="ami-sr">, {KINDS[step.kind]}, {step.status},</span>
                      {(step.detail ?? step.model) && <span className="ami-cost__more">{step.detail ?? step.model}</span>}
                    </div>
                    <div className="ami-cost__nums">
                      <span data-credit={value < 0 || undefined} className={step.status === "running" ? "ami-shimmer" : undefined}>{value ? show(value) : "–"}</span>
                      <span>{step.duration !== undefined ? formatDuration(step.duration) : ""}</span>
                    </div>
                    <div className="ami-cost__lane">
                      <Grid at={marks} keys={axis.ticks} />
                      <span className="ami-cost__bar ami-grow-x" data-credit={value < 0 || undefined} style={span(from, to)} />
                      {(!branch || isFolded) && i < rows.length - 1 && <i className="ami-cost__link ami-in" style={{ left: pct(to) }} />}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
          {top && (
            <button type="button" className="ami-cost__top" onClick={showTop}>
              <span>{measure === "cost" ? "Most expensive" : "Most tokens"}</span>
              <b>{top.step.name}</b>
              <span>{show(top.own)}{total > 0 && `, ${Math.round((top.own / total) * 100)}% of the run`}</span>
            </button>
          )}
        </>
      ) : <p className="ami-cost__empty">Steps show up here as the run spends money.</p>}
      {selected && (
        <div role="region" aria-labelledby={`${id}-open`} key={selected.id} className="ami-cost__detail ami-swap" onKeyDown={(e) => { if (e.key === "Escape") { e.preventDefault(); close(); } }}>
          <div>
            <h4 id={`${id}-open`}>{selected.name}</h4>
            <span>{KINDS[selected.kind]}{selected.model && `, ${selected.model}`}</span>
            <button type="button" className="ami-btn" onClick={close}>Close</button>
          </div>
          <dl>
            {selected.cost !== undefined && <div><dt>{selected.children?.length ? "Its own cost" : "Cost"}</dt><dd>{formatCost(num(selected.cost))}</dd></div>}
            {num(selected.tokensIn) > 0 && <div><dt>Tokens in</dt><dd>{selected.tokensIn!.toLocaleString("en")}</dd></div>}
            {num(selected.tokensOut) > 0 && <div><dt>Tokens out</dt><dd>{selected.tokensOut!.toLocaleString("en")}</dd></div>}
            {selected.duration !== undefined && <div><dt>Took</dt><dd>{formatDuration(selected.duration)}</dd></div>}
          </dl>
          {([[TEXTS[selected.kind][0], selected.input], [TEXTS[selected.kind][1], selected.output], ["Error", selected.error]] as const).map(([name, text]) =>
            text ? <div key={name} className="ami-cost__text" data-error={name === "Error" || undefined}><span>{name}</span><pre tabIndex={0} role="group" aria-label={name}>{text}</pre></div> : null,
          )}
        </div>
      )}
    </section>
  );
}

const css = `
.ami-cost { --left: 384px; --end: 34px; --nums: 132px; }
.ami-cost[data-narrow] { --left: 28px; --end: 28px; }
.ami-cost__task { flex: 1 1 100px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ami-cost [role="status"] { color: var(--muted); }
.ami-cost [role="status"][data-status="running"] { color: var(--accent); }
.ami-cost [role="status"][data-status="failed"] { color: var(--bad); }
.ami-cost__sum { margin-right: 4px; font-weight: 600; }
.ami-cost__axis { position: relative; height: 24px; border-bottom: 1px solid var(--line); }
.ami-cost__axis > div { position: absolute; inset: 0 var(--end) 0 var(--left); }
.ami-cost__axis span { transition: left 320ms var(--ease); position: absolute; bottom: 4px; transform: translateX(-50%); color: var(--muted); font-size: 12px; line-height: 16px; white-space: nowrap; }
.ami-cost__grid { position: absolute; inset: 0; pointer-events: none; }
.ami-cost__grid i { position: absolute; top: 0; bottom: 0; border-left: 1px solid var(--line); transition: left 320ms var(--ease); }
.ami-cost__grid i[data-now] { border-left: 1px dashed var(--accent); transition: left 250ms linear; }
.ami-cost__rows { overflow-y: auto; }
.ami-cost__row { display: grid; grid-template-columns: calc(var(--left) - var(--nums)) var(--nums) minmax(0, 1fr); align-items: center; min-height: 32px; padding-right: var(--end); cursor: pointer; }
.ami-cost__row:hover, .ami-cost__row[aria-selected="true"] { background: var(--bg); }
.ami-cost__row:focus-visible { outline-offset: -2px; border-radius: 4px; }
.ami-cost__name { display: flex; align-items: center; gap: 6px; min-width: 0; margin-left: 10px; white-space: nowrap; }
.ami-cost__name b { flex: 0 1 auto; min-width: 48px; font-weight: 500; overflow: hidden; text-overflow: ellipsis; }
.ami-cost__row[data-kind="agent"] b { font-weight: 600; }
.ami-cost__more { flex: 1 1 0; min-width: 0; color: var(--muted); font-size: 12px; overflow: hidden; text-overflow: ellipsis; }
.ami-cost__fold { flex: none; display: grid; place-items: center; width: 18px; height: 22px; border-radius: 3px; }
.ami-cost__fold[data-branch]:hover { background: var(--fill); }
.ami-cost__fold svg { width: 10px; height: 10px; fill: none; stroke: currentColor; stroke-width: 1.5; transition: transform 160ms; }
.ami-cost__fold[data-open] svg { transform: rotate(90deg); }
.ami-cost__icon { flex: none; display: grid; width: 14px; height: 14px; }
.ami-cost__icon > :is(svg, img) { width: 100%; height: 100%; }
.ami-cost__nums { display: flex; justify-content: flex-end; gap: 8px; padding-right: 18px; font-size: 12px; white-space: nowrap; }
.ami-cost__nums > span { min-width: 48px; text-align: right; }
.ami-cost__nums > span:last-child { color: var(--muted); }
.ami-cost__nums [data-credit] { color: var(--good); }
.ami-cost__lane { position: relative; align-self: stretch; min-height: 14px; }
.ami-cost__bar { position: absolute; top: 50%; height: 12px; margin-top: -6px; border-radius: 2px; background: var(--dye); transition: left 320ms var(--ease), width 320ms var(--ease); }
.ami-cost__link { position: absolute; z-index: 1; top: calc(50% + 6px); height: calc(100% - 12px); border-left: 1px solid var(--strong); transition: left 320ms var(--ease); }
.ami-cost [data-kind="agent"] { --dye: var(--ink); }
.ami-cost [data-kind="llm"] { --dye: var(--c1); }
.ami-cost [data-kind="tool"] { --dye: var(--c2); }
.ami-cost [data-status="failed"]:not([data-kind="agent"]) { --dye: var(--bad); }
.ami-cost__bar[data-credit] { --dye: var(--good) !important; }
/* A sub-agent holds other steps, so it is a bracket, not a block */
.ami-cost__row[data-kind="agent"] .ami-cost__bar { height: 9px; margin-top: -4.5px; border-radius: 0; background: linear-gradient(var(--dye), var(--dye)) center / 100% 1px no-repeat; border-inline: 2px solid var(--dye); }
.ami-cost__row[data-status="running"]:not([data-kind="agent"]) .ami-cost__bar { overflow: hidden; }
.ami-cost__row[data-status="running"]:not([data-kind="agent"]) .ami-cost__bar::after { content: ""; position: absolute; inset: 0; background: linear-gradient(90deg, transparent, var(--surface), transparent); opacity: 0.6; animation: ami-sheen 1.6s ease-in-out infinite; }
.ami-cost__top { display: flex; flex-wrap: wrap; align-items: baseline; gap: 0 10px; width: 100%; padding: 10px 16px; border: 0; border-top: 1px solid var(--line); background: none; color: var(--muted); text-align: left; cursor: pointer; }
.ami-cost__top:hover { background: var(--bg); }
.ami-cost__top:focus-visible { outline-offset: -2px; }
.ami-cost__top b { color: var(--ink); font-weight: 500; }
.ami-cost__empty { padding: 20px 16px; color: var(--muted); }
.ami-cost__detail { padding: 12px 16px 16px; border-top: 1px solid var(--line); background: var(--bg); }
.ami-cost__detail > div:first-child { display: flex; align-items: center; gap: 10px; }
.ami-cost__detail h4 { min-width: 0; font-size: 14px; font-weight: 600; overflow-wrap: anywhere; }
.ami-cost__detail > div:first-child span { color: var(--muted); }
.ami-cost__detail .ami-btn { margin-left: auto; }
.ami-cost__detail dl { display: flex; flex-wrap: wrap; gap: 8px 26px; margin-top: 8px; }
.ami-cost__detail dt, .ami-cost__text > span { color: var(--muted); font-size: 12px; }
.ami-cost__text { margin-top: 10px; }
.ami-cost__text pre { max-height: 160px; overflow: auto; font: inherit; white-space: pre-wrap; overflow-wrap: anywhere; }
.ami-cost__text[data-error] pre { color: var(--bad); }
.ami-cost[data-narrow] .ami-cost__row { grid-template-columns: minmax(0, 1fr) auto; padding: 5px 0 0; }
.ami-cost[data-narrow] .ami-cost__nums { padding-right: 14px; }
.ami-cost[data-narrow] .ami-cost__lane { grid-column: 1 / -1; height: 22px; margin: 0 28px; }
.ami-cost[data-narrow] .ami-cost__link { display: none; }
.ami-cost__bar[data-credit] { transform-origin: right; }
@media (prefers-reduced-motion: reduce) { .ami-cost__row[data-status="running"] .ami-cost__bar::after { content: none !important; } }
`;
