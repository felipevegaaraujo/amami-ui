"use client";

import * as React from "react";

/*
 * Experiment Card: a test in two lines that opens to its variants, one metric at a time, and the
 * winner you pick. Self-contained; MIT, amami-ui.
 */

export type ExperimentTone = "red" | "amber" | "green" | "blue" | "violet" | "gray";
export type ExperimentMetric = { id: string; label: string; format?: (value: number) => string; lowerIsBetter?: boolean };
export type ExperimentVariant = {
  id: string;
  /** The short letter in front */
  key: string;
  name: string;
  /** What the others are measured against; the first variant by default */
  control?: boolean;
  visitors?: number;
  /** One number per metric id */
  values: Partial<Record<string, number>>;
  /** 0 to 100 per metric id, from your statistics */
  confidence?: Partial<Record<string, number>>;
  color?: string;
};

export type ExperimentCardProps = {
  title: string;
  variants: ExperimentVariant[];
  metrics: ExperimentMetric[];
  metric?: string;
  defaultMetric?: string;
  onMetricChange?: (id: string) => void;
  winner?: string | null;
  defaultWinner?: string | null;
  onWinnerChange?: (id: string | null) => void;
  status?: { label: string; tone?: ExperimentTone };
  /** Next to the status, e.g. "Day 9 of 14" */
  note?: string;
  /** Shown once a winner is picked */
  action?: { label: string | ((variant: ExperimentVariant) => string); onClick: (variant: ExperimentVariant) => void };
  hint?: React.ReactNode;
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  className?: string;
};

/* amami:shared core controlled count series pick panel icon firm motion seen roll flip */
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

/** 950, 12.4k, 1.2M */
function formatCount(n: number) {
  const safe = Number.isFinite(n) ? n : 0;
  const size = Math.abs(safe);
  if (size < 1000) return `${Math.round(safe)}`;
  const [by, unit] = size < 999_500 ? [1000, "k"] : size < 999_500_000 ? [1e6, "M"] : [1e9, "B"];
  const value = safe / by;
  return `${Math.abs(value) < 99.95 ? +value.toFixed(1) : Math.round(value)}${unit}`;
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
/* amami:end */

const TONES: Record<ExperimentTone, string> = { red: "var(--bad)", amber: "var(--warn)", green: "var(--good)", blue: "var(--accent)", violet: "var(--c5)", gray: "var(--c0)" };
const plain = (n: number) => n.toLocaleString("en-US", { maximumFractionDigits: 2 });

export function ExperimentCard({
  title, variants, metrics, metric, defaultMetric, onMetricChange, winner, defaultWinner = null, onWinnerChange,
  status, note, action, hint = "Pick a winner", open, defaultOpen = false, onOpenChange, className,
}: ExperimentCardProps) {
  const id = React.useId();
  const root = React.useRef<HTMLElement>(null);
  const seg = React.useRef<HTMLDivElement>(null);
  useSeen(root);
  // The pill lives in the picked metric and glides over from the last one
  useFlip(seg);
  const head = React.useRef<HTMLButtonElement>(null);
  const [shown, setShown] = useControlled(open, defaultOpen, onOpenChange);
  const [metricId, setMetric] = useControlled(metric, defaultMetric ?? metrics[0]?.id ?? "", onMetricChange);
  const [won, setWon] = useControlled<string | null>(winner, defaultWinner, onWinnerChange);

  const m = metrics.find((x) => x.id === metricId) ?? metrics[0];
  const format = m?.format ?? plain;
  const control = variants.find((v) => v.control) ?? variants[0];
  // Nobody saw it, so there is nothing to compare however the numbers look
  const value = (v?: ExperimentVariant) => {
    const n = m && v && v.visitors !== 0 ? v.values[m.id] : undefined;
    return n !== undefined && Number.isFinite(n) ? n : undefined;
  };
  const base = value(control);
  const change = (v: ExperimentVariant) => {
    const n = value(v);
    return v === control || n === undefined || !base ? undefined : ((n - base) / Math.abs(base)) * 100;
  };
  const better = (a: number, b: number) => (m?.lowerIsBetter ? a < b : a > b);
  const known = variants.filter((v) => value(v) !== undefined);
  const lead = known.reduce<ExperimentVariant | undefined>((top, v) => (!top || better(value(v)!, value(top)!) ? v : top), undefined);
  const tied = !!lead && known.filter((v) => value(v) === value(lead)).length > 1;
  const signed = (n: number) => `${n > 0 ? "+" : n < 0 ? "−" : ""}${Math.abs(n).toFixed(1)}%`;
  const leadBy = lead && change(lead);
  const news = known.length < 2 || !lead ? "Not enough data yet" : tied ? "No difference so far" : `${lead.key} leads${leadBy !== undefined ? `, ${signed(leadBy)}` : ""}`;
  const max = Math.max(0, ...known.map((v) => value(v)!));
  const winning = variants.find((v) => v.id === won);

  // One tab stop per group, arrows move inside it
  const arrows = (e: React.KeyboardEvent, i: number, n: number, then?: (i: number) => void) => {
    const by = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (!by) return;
    e.preventDefault();
    const next = (i + by + n) % n;
    e.currentTarget.closest("[role=radiogroup]")?.querySelectorAll<HTMLElement>("[role=radio]")[next]?.focus();
    then?.(next);
  };

  return (
    <section ref={root}
      className={cx("ami ami-panel ami-exp", className)} aria-label={title}
      onKeyDown={(e) => { if (e.key === "Escape" && shown) { e.preventDefault(); setShown(false); head.current?.focus(); } }}
    >
      <Base />
      <MotionStyle />
      <PanelStyle />
      <SeriesStyle />
      <style href="ami-exp-1" precedence="ami">{css}</style>
      <button ref={head} type="button" className="ami-exp__head" aria-expanded={shown} aria-controls={`${id}-body`} onClick={() => setShown(!shown)}>
        <span className="ami-exp__title">{title}</span>
        <span className="ami-exp__sub">
          {status && <span className="ami-exp__status"><i style={{ background: TONES[status.tone ?? "gray"] }} />{status.label}</span>}
          {note && <span>{note}</span>}
          <span className="ami-exp__news">{winning ? `${winning.key} picked` : news}</span>
        </span>
        <Icon name={shown ? "up" : "down"} />
      </button>
      <div id={`${id}-body`} className="ami-fold" data-open={shown || undefined} inert={!shown}>
        <div>
          <div className="ami-exp__body">
            {metrics.length > 1 && (
              <div ref={seg} role="radiogroup" aria-label="Metric" className="ami-seg">
                {metrics.map((x, i) => (
                  <button key={x.id} type="button" role="radio" aria-checked={x === m} tabIndex={x === m ? 0 : -1} onClick={() => setMetric(x.id)} onKeyDown={(e) => arrows(e, i, metrics.length, (n) => setMetric(metrics[n].id))}>{x === m && <i data-flip="pill" aria-hidden="true" />}<span>{x.label}</span></button>
                ))}
              </div>
            )}
            {variants.length === 0 ? <p className="ami-exp__none">Variants show up here once the test has some.</p> : (
              <div role="radiogroup" aria-label="Winner" className="ami-exp__list">
                {variants.map((v, i) => {
                  const n = value(v);
                  const delta = change(v);
                  const sure = m ? v.confidence?.[m.id] : undefined;
                  const on = won === v.id;
                  return (
                    <button
                      key={v.id} type="button" role="radio" aria-checked={on} tabIndex={on || (!winning && i === 0) ? 0 : -1}
                      onClick={() => setWon(on ? null : v.id)} onKeyDown={(e) => arrows(e, i, variants.length)}
                    >
                      <span className="ami-exp__key">{on ? <><span className="ami-pop-in"><Icon name="check" size={14} /></span><span className="ami-sr">{v.key}</span></> : v.key}</span>
                      <span className="ami-exp__name" title={v.name}>{v.name}</span>
                      <b>{n === undefined ? "No data" : <Roll text={format(n)} />}</b>
                      <span className="ami-exp__bar" aria-hidden="true"><i style={{ width: `${max > 0 && n ? Math.max(0, n / max) * 100 : 0}%`, background: v.color ?? series(i) }} /></span>
                      <span className="ami-exp__facts">
                        <span>{v === control ? "Control" : delta === undefined ? "No comparison" : <><span data-good={delta === 0 ? undefined : better(delta, 0)}><Roll text={signed(delta)} /></span> on {control.key}</>}</span>
                        {v !== control && delta !== undefined && sure !== undefined && <span>{sure}% confidence</span>}
                        {v.visitors !== undefined && <span>{formatCount(v.visitors)} {v.visitors === 1 ? "visitor" : "visitors"}</span>}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
          <footer>
            <span role="status" key={won ?? ""} className="ami-swap">{winning ? `${winning.key} is the winner` : hint}</span>
            {winning && action && <button type="button" className="ami-btn ami-pop-in" data-kind="primary" {...firm(() => action.onClick(winning))}>{typeof action.label === "string" ? action.label : action.label(winning)}</button>}
          </footer>
        </div>
      </div>
    </section>
  );
}

const css = `
.ami-exp { max-width: 440px; }
.ami-exp__head { display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: center; gap: 2px 12px; width: 100%; padding: 13px 16px; border: 0; border-radius: 12px; background: none; text-align: left; cursor: pointer; }
.ami-exp__head:hover { background: var(--bg); }
.ami-exp__head:focus-visible { outline-offset: -2px; }
.ami-exp__title { font-weight: 600; letter-spacing: -0.02em; overflow-wrap: anywhere; }
.ami-exp__head .ami-icon { grid-area: 1 / 2 / 3; color: var(--muted); }
.ami-exp__sub { grid-column: 1; display: flex; flex-wrap: wrap; gap: 0 12px; color: var(--muted); }
.ami-exp__status { display: inline-flex; align-items: center; gap: 6px; }
.ami-exp__status i { width: 7px; height: 7px; border-radius: 50%; }
.ami-exp__news { color: var(--ink); }
.ami-exp__body { padding: 12px 8px 8px; border-top: 1px solid var(--line); }
.ami-exp__body .ami-seg { max-width: 100%; margin: 0 8px 8px; overflow-x: auto; }
.ami-exp__body .ami-seg button { position: relative; border-color: transparent; background: none; }
.ami-exp .ami-seg button > span { position: relative; }
.ami-exp .ami-seg i { position: absolute; inset: -1px; border: 1px solid var(--line); border-radius: 6px; background: var(--surface); }
.ami-exp .ami-fold > div { opacity: 0; transition: opacity 320ms; }
.ami-exp .ami-fold[data-open] > div { opacity: 1; }
.ami-exp__key svg { display: block; }
.ami-exp__none { padding: 8px; color: var(--muted); }
.ami-exp__list { display: grid; gap: 2px; }
.ami-exp__list button { display: grid; grid-template: "key name value" auto "key bar bar" auto "key facts facts" auto / 24px minmax(0, 1fr) auto; gap: 0 10px; padding: 9px 8px; border: 0; border-radius: 6px; background: none; text-align: left; cursor: pointer; }
.ami-exp__list button:is(:hover, [aria-checked="true"]) { background: var(--bg); }
.ami-exp__list button:focus-visible { outline-offset: -2px; }
.ami-exp__key { grid-area: key; display: grid; place-items: center; width: 24px; height: 24px; border: 1px solid var(--strong); border-radius: 50%; font-size: 12px; font-weight: 500; }
[aria-checked="true"] > .ami-exp__key { border-color: var(--ink); background: var(--ink); color: var(--surface); }
.ami-exp__name { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ami-exp__list b { font-weight: 600; line-height: 20px; }
.ami-exp__facts .ami-roll { line-height: 18px; }
.ami-exp__bar { grid-area: bar; height: 4px; margin: 5px 0 4px; border-radius: 2px; background: var(--fill); }
.ami-exp__bar i { display: block; height: 100%; border-radius: 2px; transition: width 600ms var(--ease); }
.ami-exp__facts { grid-area: facts; display: flex; flex-wrap: wrap; gap: 0 14px; color: var(--muted); font-size: 12px; }
.ami-exp__facts [data-good="true"] { color: var(--good); }
.ami-exp__facts [data-good="false"] { color: var(--bad); }
.ami-exp footer { display: flex; align-items: center; justify-content: space-between; gap: 12px; min-height: 48px; padding: 7px 8px 7px 16px; border-top: 1px solid var(--line); }
.ami-exp footer > span { color: var(--muted); }
`;
