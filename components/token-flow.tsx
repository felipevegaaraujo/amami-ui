"use client";

import * as React from "react";

/*
 * Token Flow: where a run's tokens came from, which model read them and what became of them.
 * Every band is as wide as what it carries, at both ends. Self-contained; MIT, amami-ui.
 */

export type TokenApp = { name: string; /** A one-colour logo on a 24px grid */ path?: string; icon?: React.ReactNode };
export type TokenSource = {
  id: string;
  label: string;
  kind?: "system" | "user" | "agent" | "tool" | "file" | "memory";
  color?: string;
  /** Takes the place of the kind's icon */
  avatar?: React.ReactNode;
  apps?: TokenApp[];
  /** How many apps there are when `apps` lists only some */
  total?: number;
};
export type TokenModel = { id: string; label: string; logo?: React.ReactNode; /** Blended $ per million tokens */ price?: number };
export type TokenOutcome = { id: string; label: string; tone?: "delivered" | "retried" | "wasted"; color?: string };
/** From a source to a model, or from a model to an outcome. The same pair twice is added up */
export type TokenLink = { from: string; to: string; tokens: number; cost?: number };
export type TokenUnit = "tokens" | "cost";

export type TokenFlowProps = {
  sources: TokenSource[];
  models: TokenModel[];
  outcomes: TokenOutcome[];
  links: TokenLink[];
  /** The last run's totals */
  previous?: { tokens?: number; cost?: number };
  unit?: TokenUnit;
  defaultUnit?: TokenUnit;
  onUnitChange?: (unit: TokenUnit) => void;
  /** The run is still going */
  streaming?: boolean;
  title?: string;
  /** Height of the wide diagram in px; it grows when a column needs more */
  height?: number;
  className?: string;
};

/* amami:shared core controlled width count money series pick panel icon motion seen roll */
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

/** Colour for the i-th thing; a seventh and later share the neutral "other". */
const series = (i: number) => `var(--c${i >= 0 && i < 6 ? i + 1 : 0})`;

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
/* amami:end */

const KINDS = { system: "settings", user: "user", agent: "branch", tool: "tool", file: "file", memory: "clock" } as const;
const TONES = { delivered: ["var(--c0)", "check"], retried: ["var(--warn)", "retry"], wasted: ["var(--bad)", "x"] } as const;
const amount = (n: number | undefined) => (n !== undefined && Number.isFinite(n) && n > 0 ? n : 0);

type Flow = { key: string; from: string; to: string; side: 0 | 1; tokens: number; cost: number };
type Node = { id: string; col: number; tokens: number; cost: number };

/** Eases keyed sets of numbers to their new values. A key that wasn't there before starts at `fresh`. */
function useEase(to: Map<string, number[]>, fresh: (key: string, to: number[]) => number[], ms = 480) {
  const key = JSON.stringify([...to]);
  const [now, setNow] = React.useState(to);
  const at = React.useRef(to);
  React.useEffect(() => {
    const from = at.current;
    const still = !window.matchMedia || window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const show = (next: Map<string, number[]>) => { at.current = next; setNow(next); };
    if (still || !from.size) return show(to);
    const start = performance.now();
    let frame = requestAnimationFrame(function step(time) {
      const t = Math.min(1, Math.max(0, (time - start) / ms));
      const eased = 1 - (1 - t) ** 3;
      show(new Map([...to].map(([k, v]) => { const a = from.get(k) ?? fresh(k, v); return [k, v.map((n, i) => a[i] + (n - a[i]) * eased)]; })));
      if (t < 1) frame = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(frame);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `key` stands for `to`
  }, [key, ms]);
  return (k: string) => now.get(k) ?? (now.size ? fresh(k, to.get(k)!) : to.get(k)!);
}

/** Puts each column in the order that makes its bands cross least, keeping the given one when it is as good. */
function untangle(cols: string[][], flows: Flow[]) {
  const crossings = (order: string[][]) => {
    let sum = 0;
    for (const side of [0, 1] as const) {
      const f = flows.filter((x) => x.side === side).map((x) => ({ a: order[side].indexOf(x.from), b: order[side + 1].indexOf(x.to), w: x.tokens }));
      f.forEach((x, i) => f.slice(i + 1).forEach((y) => { if ((x.a - y.a) * (x.b - y.b) < 0) sum += Math.min(x.w, y.w); }));
    }
    return sum;
  };
  const sort = (order: string[][], col: number, by: number) => {
    const mean = (id: string) => {
      const mine = flows.filter((f) => (f.from === id && order[by].includes(f.to)) || (f.to === id && order[by].includes(f.from)));
      const all = mine.reduce((s, f) => s + f.tokens, 0);
      return all ? mine.reduce((s, f) => s + order[by].indexOf(f.from === id ? f.to : f.from) * f.tokens, 0) / all : order[col].indexOf(id);
    };
    const next = [...order];
    next[col] = order[col].map((id, i) => ({ id, i, at: mean(id) })).sort((a, b) => a.at - b.at || a.i - b.i).map((x) => x.id);
    return next;
  };
  let best = cols;
  let least = crossings(cols);
  let now = cols;
  for (const [col, by] of [[1, 0], [2, 1], [0, 1], [1, 2], [2, 1], [0, 1]]) {
    now = sort(now, col, by);
    const n = crossings(now);
    if (n < least) { best = now; least = n; }
  }
  return best;
}

/**
 * Places nodes along one axis. A band is never thinner than `thin`, and that floor counts towards
 * the room everything shares, so the same band is equally wide at both ends.
 */
function place(cols: string[][], flows: Flow[], value: (f: Flow) => number, length: number, gap: number, slot: number, thin: number) {
  const wide = (f: Flow, k: number) => (value(f) > 0 ? Math.max(thin, value(f) * k) : 0);
  const sizes = (k: number) => new Map(cols.flatMap((ids) => ids.map((id) => {
    const add = (list: Flow[]) => list.reduce((s, f) => s + wide(f, k), 0);
    return [id, Math.max(add(flows.filter((f) => f.to === id)), add(flows.filter((f) => f.from === id)))] as const;
  })));
  const need = (size: Map<string, number>, ids: string[]) => ids.reduce((s, id) => s + Math.max(slot, size.get(id)!), 0) + gap * Math.max(0, ids.length - 1);
  const full = Math.max(length, ...cols.map((ids) => need(sizes(0), ids)));
  let low = 0;
  let high = full / Math.max(1e-9, ...[0, 1].map((s) => flows.filter((f) => f.side === s).reduce((a, f) => a + value(f), 0)));
  for (let i = 0; i < 40; i++) {
    const mid = (low + high) / 2;
    if (cols.every((ids) => need(sizes(mid), ids) <= full + 0.01)) low = mid; else high = mid;
  }
  const size = sizes(low);
  const at = new Map<string, number>();
  for (const ids of cols) {
    const spare = full - need(size, ids);
    const more = ids.length > 1 ? Math.min(gap * 2, spare / (ids.length - 1)) : 0;
    let y = (spare - more * (ids.length - 1)) / 2;
    for (const id of ids) {
      const room = Math.max(slot, size.get(id)!);
      at.set(id, y + (room - size.get(id)!) / 2);
      y += room + gap + more;
    }
  }
  // Bands dock in the order of what they lead to
  const ends = new Map<string, number[]>();
  for (const id of cols.flat()) {
    for (const out of [false, true]) {
      const mine = flows.filter((f) => (out ? f.from : f.to) === id);
      const order = cols[(mine[0]?.side ?? 0) + (out ? 1 : 0)] ?? [];
      const other = (f: Flow) => order.indexOf(out ? f.to : f.from);
      let y = at.get(id)! + (size.get(id)! - mine.reduce((s, f) => s + wide(f, low), 0)) / 2;
      for (const f of [...mine].sort((a, b) => other(a) - other(b))) {
        const w = wide(f, low);
        const e = ends.get(f.key) ?? [0, 0, w];
        e[out ? 0 : 1] = y + w / 2;
        ends.set(f.key, e);
        y += w;
      }
    }
  }
  return { length: full, ends, nodes: new Map(cols.flat().map((id) => [id, [at.get(id)!, size.get(id)!]])) };
}

export function TokenFlow({
  sources, models, outcomes, links, previous, unit, defaultUnit = "tokens", onUnitChange, streaming = false, title = "Token flow", height = 360, className,
}: TokenFlowProps) {
  const root = React.useRef<HTMLElement>(null);
  const box = React.useRef<HTMLDivElement>(null);
  const width = useWidth(box) || 900;
  const [by, setBy] = useControlled<TokenUnit>(unit, defaultUnit, onUnitChange);
  const [hover, setHover] = React.useState<string | null>(null);
  const [pinned, setPinned] = React.useState<string | null>(null);
  useSeen(root);

  const inModels = new Map(models.map((m) => [`m/${m.id}`, m]));
  const flows: Flow[] = [];
  for (const l of links) {
    const side = sources.some((s) => s.id === l.from) && inModels.has(`m/${l.to}`) ? 0 : inModels.has(`m/${l.from}`) && outcomes.some((o) => o.id === l.to) ? 1 : null;
    if (side === null || !amount(l.tokens)) continue;
    const from = side ? `m/${l.from}` : `s/${l.from}`;
    const to = side ? `o/${l.to}` : `m/${l.to}`;
    const price = inModels.get(side ? from : to)?.price;
    const cost = l.cost !== undefined ? amount(l.cost) : (amount(l.tokens) / 1e6) * amount(price);
    const same = flows.find((f) => f.from === from && f.to === to);
    if (same) { same.tokens += l.tokens; same.cost += cost; } else flows.push({ key: `${from}>${to}`, from, to, side, tokens: l.tokens, cost });
  }
  const sum = (list: Flow[], what: TokenUnit) => list.reduce((s, f) => s + f[what], 0);
  const node = (id: string, col: number): Node => {
    const into = flows.filter((f) => f.to === id);
    const out = flows.filter((f) => f.from === id);
    return { id, col, tokens: Math.max(sum(into, "tokens"), sum(out, "tokens")), cost: Math.max(sum(into, "cost"), sum(out, "cost")) };
  };
  const all = [...sources.map((s) => node(`s/${s.id}`, 0)), ...models.map((m) => node(`m/${m.id}`, 1)), ...outcomes.map((o) => node(`o/${o.id}`, 2))].filter((n) => n.tokens > 0);
  const nodes = new Map(all.map((n) => [n.id, n]));
  const cols = untangle([0, 1, 2].map((c) => [...new Set(all.filter((n) => n.col === c).map((n) => n.id))]), flows);
  const priced = flows.some((f) => f.cost > 0);
  const what: TokenUnit = priced ? by : "tokens";
  const totals = { tokens: sum(flows.filter((f) => f.side === 0), "tokens"), cost: sum(flows.filter((f) => f.side === 0), "cost") };
  const show = (n: { tokens: number; cost: number }) => (what === "cost" ? formatMoney(n.cost) : formatCount(n.tokens));

  // Wide: left to right with names beside the bars. Narrow: top to bottom, names in a list below
  const tall = width < 620;
  const dense = cols.some((c) => c.length > 7);
  const spots = place(cols, flows, (f) => f[what], tall ? width : height, tall ? 4 : 10, tall ? 2 : dense ? 24 : 40, 1);
  const eased = useEase(new Map([...spots.ends, ...spots.nodes]), (_, v) => (v.length === 3 ? [v[0], v[1], 0] : [v[0] + v[1] / 2, 0]));
  const side = Math.min(190, Math.max(140, width * 0.2));
  const hub = tall ? 22 : 148;
  const lanes = tall ? [[8, 88], [88 + hub, 190]] : [[side + 14, (width - hub) / 2], [(width + hub) / 2, width - side - 14]];
  const name = (id: string) => (id[0] === "s" ? sources.find((s) => `s/${s.id}` === id)?.label : id[0] === "m" ? inModels.get(id)?.label : outcomes.find((o) => `o/${o.id}` === id)?.label) ?? id;
  const dye = (id: string) => {
    if (id[0] === "s") { const i = sources.findIndex((s) => `s/${s.id}` === id); return sources[i].color ?? series(i); }
    const o = outcomes.find((x) => `o/${x.id}` === id);
    return o?.color ?? TONES[o?.tone ?? "delivered"][0];
  };

  const focus = nodes.get(hover ?? "") ?? nodes.get(pinned ?? "");
  // The whole path of the focused node: what feeds it and where that goes on to
  const lit = new Set(focus ? flows.filter((f) => f.from === focus.id || f.to === focus.id).map((f) => f.key) : []);
  const on = (id: string) => !focus || id === focus.id || flows.some((f) => lit.has(f.key) && (f.from === id || f.to === id));
  const describe = (n: Node) => {
    const out = flows.filter((f) => f.from === n.id).sort((a, b) => b.tokens - a.tokens);
    const into = flows.filter((f) => f.to === n.id).sort((a, b) => b.tokens - a.tokens);
    const list = (f: Flow[], end: "from" | "to") => f.map((x) => `${name(x[end])} ${show(x)}`).join(", ");
    return { into: n.col > 0 && into.length ? `From ${list(into, "from")}` : "", out: n.col < 2 && out.length ? `To ${list(out, "to")}` : "" };
  };
  const share = (n: Node) => `${Math.round((n[what] / Math.max(totals[what], 1e-9)) * 100)}%`;
  const before = previous?.[what];
  const change = !streaming && before ? Math.round((totals[what] / before - 1) * 100) : null;

  const move = (e: React.KeyboardEvent, id: string) => {
    const n = nodes.get(id)!;
    const column = cols[n.col];
    const at = column.indexOf(id);
    const near = (col: number) => {
      const mid = (x: string) => { const [y, h] = spots.nodes.get(x)!; return y + h / 2; };
      return [...(cols[col] ?? [])].sort((a, b) => Math.abs(mid(a) - mid(id)) - Math.abs(mid(b) - mid(id)))[0];
    };
    const to = { ArrowDown: column[at + 1], ArrowUp: column[at - 1], ArrowLeft: near(n.col - 1), ArrowRight: near(n.col + 1), Home: cols[0][0], End: cols[2][cols[2].length - 1] }[e.key];
    if (["ArrowDown", "ArrowUp", "ArrowLeft", "ArrowRight", "Home", "End"].includes(e.key)) e.preventDefault();
    if (to) root.current?.querySelector<HTMLElement>(`[data-node="${to.replace(/["\\]/g, "\\$&")}"]`)?.focus();
  };
  const button = (id: string) => {
    const n = nodes.get(id)!;
    const [y, h] = eased(id);
    const source = sources.find((s) => `s/${s.id}` === id);
    const outcome = outcomes.find((o) => `o/${o.id}` === id);
    const words = describe(n);
    const room = Math.max(h, dense ? 24 : 40);
    return (
      <button
        key={id} type="button" data-node={id} data-col={n.col} data-off={!on(id) || undefined} aria-pressed={pinned === id}
        style={tall ? undefined : { top: y + h / 2 - room / 2, height: room, [n.col === 2 ? "right" : "left"]: n.col === 1 ? (width - hub) / 2 : 0, width: n.col === 1 ? hub : side }}
        onPointerEnter={() => setHover(id)} onPointerLeave={() => setHover(null)} onFocus={() => setHover(id)} onBlur={() => setHover(null)}
        onClick={() => setPinned(pinned === id ? null : id)} onKeyDown={(e) => move(e, id)}
      >
        {tall && n.col !== 1 && <u style={{ background: dye(id) }} aria-hidden="true" />}
        <i aria-hidden="true">
          {source ? source.avatar ?? (source.kind && <Icon name={KINDS[source.kind]} size={14} />)
            : outcome ? <Icon name={TONES[outcome.tone ?? "delivered"][1]} size={14} />
              : inModels.get(id)?.logo ?? (Array.from(name(id))[0] ?? "?").toUpperCase()}
        </i>
        <span title={name(id)}>{name(id)}</span>
        <b><Roll text={show(n)} /></b>
        <span className="ami-sr">, {share(n)} of all{words.into && `. ${words.into}`}{words.out && `. ${words.out}`}</span>
      </button>
    );
  };
  const band = (f: Flow) => {
    const [a, b, w] = eased(f.key);
    const [x, z] = lanes[f.side];
    const m = (x + z) / 2;
    return { d: tall ? `M${a} ${x}C${a} ${m} ${b} ${m} ${b} ${z}` : `M${x} ${a}C${m} ${a} ${m} ${b} ${z} ${b}`, strokeWidth: w, style: { "--dye": dye(f.side ? f.to : f.from) } as React.CSSProperties };
  };
  const bar = (id: string) => {
    const n = nodes.get(id)!;
    const [y, h] = eased(id);
    if (n.col === 1) {
      const fits = h > name(id).length * 7 + 10 ? name(id) : h > 16 ? Array.from(name(id))[0] : "";
      return tall ? <g key={id}><rect x={y} y={88} width={h} height={hub} rx={3} data-hub /><text x={y + h / 2} y={103}>{fits}</text></g> : null;
    }
    const edge = n.col ? (tall ? 192 : width - side - 12) : tall ? 0 : side + 6;
    return tall ? <rect key={id} x={y} y={edge} width={h} height={6} fill={dye(id)} /> : <rect key={id} x={edge} y={y} width={6} height={h} fill={dye(id)} />;
  };
  const apps = focus?.col === 0 ? sources.find((s) => `s/${s.id}` === focus.id) : undefined;
  const price = focus?.col === 1 ? inModels.get(focus.id)?.price : undefined;
  const size = { width, height: tall ? 198 : spots.length };

  return (
    <section ref={root} className={cx("ami ami-panel ami-tflow", className)} aria-label={title} data-tall={tall || undefined} onKeyDown={(e) => { if (e.key === "Escape") { setPinned(null); setHover(null); } }}>
      <Base />
      <PanelStyle />
      <SeriesStyle />
      <MotionStyle />
      <style href="ami-tflow-1" precedence="ami">{css}</style>
      <header className="ami-head">
        <h3>{title}</h3>
        {priced && (
          <div className="ami-seg ami-head__end" role="radiogroup" aria-label="Show" onKeyDown={(e) => {
            if (!/^Arrow/.test(e.key)) return;
            e.preventDefault();
            setBy(what === "cost" ? "tokens" : "cost");
            e.currentTarget.querySelector<HTMLElement>("[aria-checked=false]")?.focus();
          }}>
            {(["tokens", "cost"] as const).map((u) => <button key={u} type="button" role="radio" aria-checked={what === u} tabIndex={what === u ? 0 : -1} onClick={() => setBy(u)}>{u === "cost" ? "Cost" : "Tokens"}</button>)}
          </div>
        )}
      </header>
      <p className="ami-tflow__sum">
        <b><Roll text={what === "cost" ? formatMoney(totals.cost) : formatCount(totals.tokens)} /></b>
        <span>{what === "cost" ? "spent" : "tokens read"}{streaming && " so far"}</span>
        {change !== null && <span data-good={change < 0 || undefined} data-bad={change > 0 || undefined}>{change === 0 ? "Same as last run" : `${Math.abs(change)}% ${change < 0 ? "less" : "more"} than last run`}</span>}
      </p>
      <div ref={box} className="ami-tflow__box" style={tall || !flows.length ? undefined : { height: spots.length }}>
        {flows.length > 0 && (
          <>
            <svg {...size} className="ami-wipe" aria-hidden="true">
              {flows.map((f) => <path key={f.key} {...band(f)} data-lit={lit.has(f.key) || undefined} data-off={(focus && !lit.has(f.key)) || undefined} onPointerEnter={() => setHover(f.side ? f.to : f.from)} onPointerLeave={() => setHover(null)} />)}
              {cols.flat().map(bar)}
            </svg>
            <svg {...size} className="ami-tflow__wave" data-live={streaming || undefined} aria-hidden="true">{flows.map((f) => <path key={f.key} {...band(f)} />)}</svg>
          </>
        )}
        {tall ? cols.map((ids, c) => ids.length > 0 && <div key={c} role="group" aria-label={["From", "Models", "Became"][c]}><h4 aria-hidden="true">{["From", "Models", "Became"][c]}</h4>{ids.map(button)}</div>) : cols.flat().map(button)}
        {!flows.length && <p className="ami-tflow__none">Bands show up here once a model has read its first tokens.</p>}
      </div>
      {focus && flows.length > 0 ? (
        <div className="ami-tflow__read" key={focus.id}>
          <p className="ami-swap"><b>{name(focus.id)}</b><span>{formatCount(focus.tokens)} tokens</span>{priced && <span>{formatMoney(focus.cost)}</span>}<span>{share(focus)} of all</span>{price !== undefined && <span>{formatMoney(price / 1000)} per 1k</span>}</p>
          <p className="ami-swap">{[describe(focus).into, describe(focus).out].filter(Boolean).map((t) => <span key={t}>{t}</span>)}
            {apps?.apps?.length ? <span className="ami-tflow__apps">{apps.apps.map((a) => <span key={a.name} className="ami-chip">{a.icon ?? (a.path && <svg viewBox="0 0 24 24" width="12" height="12" fill="currentColor" aria-hidden="true"><path d={a.path} /></svg>)}{a.name}</span>)}{(apps.total ?? 0) > apps.apps.length && ` and ${apps.total! - apps.apps.length} more`}</span> : null}
          </p>
        </div>
      ) : flows.length > 0 && <div className="ami-tflow__read"><p><span>Point at a name to follow its tokens. Click to keep it.</span></p></div>}
    </section>
  );
}

const css = `
.ami-tflow { container-type: inline-size; }
.ami-tflow .ami-seg { gap: 2px; }
.ami-tflow__sum { display: flex; flex-wrap: wrap; align-items: baseline; gap: 0 12px; padding: 14px 16px 6px; color: var(--muted); }
.ami-tflow__sum > b { color: var(--ink); font-size: 30px; font-weight: 600; line-height: 1.2; letter-spacing: -0.04em; }
.ami-tflow__sum > [data-good] { color: var(--good); }
.ami-tflow__sum > [data-bad] { color: var(--bad); }
.ami-tflow__box { position: relative; margin: 10px 16px 16px; }
.ami-tflow__box > svg { display: block; overflow: visible; }
.ami-tflow__box:not(:has(> div)) > svg { position: absolute; inset: 0; }
.ami-tflow path[style] { fill: none; stroke: color-mix(in srgb, var(--dye) 24%, var(--surface)); transition: stroke 200ms; }
.ami-tflow path[data-lit] { stroke: color-mix(in srgb, var(--dye) 52%, var(--surface)); }
.ami-tflow path[data-off] { stroke: color-mix(in srgb, var(--dye) 9%, var(--surface)); }
.ami-tflow rect[data-hub] { fill: var(--ink); }
.ami-tflow text { fill: var(--surface); font-size: 12px; font-weight: 500; text-anchor: middle; }
/* One wave when it comes into view, and again and again while the run is going */
.ami-tflow__box > .ami-tflow__wave { position: absolute; top: 0; left: 0; pointer-events: none; opacity: 0; mask: linear-gradient(90deg, transparent 38%, #000 50%, transparent 62%) 100% 0 / 300% 100%; animation: ami-tflow-wave 2.4s ease-in-out 500ms 1; }
.ami-tflow__box > .ami-tflow__wave[data-live] { animation: ami-tflow-wave 1.8s ease-in-out infinite; }
[data-unseen] .ami-tflow__wave { animation-play-state: paused !important; }
.ami-tflow__wave path[style] { stroke: color-mix(in srgb, var(--dye) 50%, var(--surface)); }
.ami-tflow button[data-node] { display: grid; grid-template-columns: auto minmax(0, auto); align-content: center; justify-content: start; gap: 0 7px; padding: 0 8px; border: 0; border-radius: 6px; background: transparent; line-height: 1.35; text-align: left; cursor: pointer; }
.ami-tflow__box:not(:has(> div)) > button[data-node] { position: absolute; }
.ami-tflow button[data-node] > i { grid-row: 1; display: grid; place-items: center; min-width: 14px; height: 19px; color: var(--muted); font-size: 12px; font-style: normal; font-weight: 600; }
.ami-tflow button[data-node] > i > :is(svg, img) { width: 14px; height: 14px; }
.ami-tflow button[data-node] > span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ami-tflow button[data-node] > b { grid-column: 2; color: var(--muted); font-size: 12px; font-weight: 400; }
.ami-tflow button[data-node]:is(:hover, [aria-pressed="true"]) > :is(span, b) { color: var(--ink); }
.ami-tflow button[data-node][aria-pressed="true"] > span { font-weight: 600; }
.ami-tflow button[data-node][data-off] > span { color: var(--muted); }
.ami-tflow button[data-col="0"] { justify-content: end; }
.ami-tflow button[data-col="0"] > b { justify-self: end; }
.ami-tflow button[data-col="1"] { justify-content: center; border: 1px solid var(--strong); border-radius: 8px; background: var(--surface); padding: 0 11px; transition: border-color 160ms; }
.ami-tflow button[data-col="1"]:is(:hover, [aria-pressed="true"]) { border-color: var(--ink); }
.ami-tflow__read { min-height: 66px; padding: 11px 16px; border-top: 1px solid var(--line); color: var(--muted); }
.ami-tflow__read p { display: flex; flex-wrap: wrap; align-items: center; gap: 0 14px; }
.ami-tflow__read b { color: var(--ink); font-weight: 600; }
.ami-tflow__apps { display: inline-flex; flex-wrap: wrap; align-items: center; gap: 5px; }
.ami-tflow__apps .ami-chip { color: var(--ink); }
.ami-tflow__none { color: var(--muted); }
.ami-tflow[data-tall] .ami-tflow__box > div { margin-top: 12px; }
.ami-tflow h4 { padding-bottom: 2px; color: var(--muted); font-size: 12px; font-weight: 500; }
.ami-tflow[data-tall] button[data-node] { display: flex; align-items: center; justify-content: flex-start; gap: 8px; width: 100%; min-height: 34px; padding: 0; border: 0; border-top: 1px solid var(--line); border-radius: 0; }
.ami-tflow[data-tall] button[data-node] > b { margin-left: auto; color: var(--ink); font-size: 14px; }
.ami-tflow[data-tall] button[data-node] > u { flex: none; width: 8px; height: 8px; border-radius: 2px; }
@keyframes ami-tflow-wave { 0% { opacity: 0; mask-position: 100% 0; } 25%, 75% { opacity: 1; } 100% { opacity: 0; mask-position: 0 0; } }
@media (pointer: coarse) { .ami-tflow[data-tall] button[data-node] { min-height: 44px; } }
`;
