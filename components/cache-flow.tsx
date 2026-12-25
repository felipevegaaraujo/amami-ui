"use client";

import * as React from "react";

/*
 * Cache Flow: requests on their way through a cache. What it can answer goes straight back,
 * the rest goes on to a model. Bands are as wide as their traffic. Self-contained; MIT, amami-ui.
 */

export type CacheSource = {
  id: string;
  name: string;
  logo?: React.ReactNode;
  /** Requests a second */
  rate: number;
  /** Share answered from the cache, 0 to 1 */
  hitRate: number;
};
export type CacheModel = {
  id: string;
  name: string;
  logo?: React.ReactNode;
  /** Share of the misses; evened out to add up to 1 */
  share: number;
  /** Share of its calls that fail, 0 to 1 */
  errorRate?: number;
};
export type CacheRange = { id: string; label: string; /** Read out instead of the label */ long?: string };

export type CacheFlowProps = {
  sources: CacheSource[];
  models: CacheModel[];
  title?: string;
  subtitle?: string;
  /** The assistant the traffic belongs to */
  agent?: string;
  /** Hit rate of the period before, 0 to 1 */
  previousHitRate?: number;
  /** The period switch shows with `ranges` or `onRangeChange`; the numbers are yours to change */
  ranges?: CacheRange[];
  range?: string;
  onRangeChange?: (id: string) => void;
  className?: string;
};

/* amami:shared core controlled width panel motion seen roll */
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
/* amami:end */

const RANGES: CacheRange[] = [{ id: "24h", label: "24h", long: "Last 24 hours" }, { id: "7d", label: "7d", long: "Last 7 days" }, { id: "30d", label: "30d", long: "Last 30 days" }];
const part = (n: number | undefined) => (n !== undefined && Number.isFinite(n) ? Math.min(1, Math.max(0, n)) : 0);
const amount = (n: number) => (Number.isFinite(n) && n > 0 ? n : 0);
const rate = (n: number) => (n === 0 ? "0" : n < 10 ? n.toFixed(1) : Math.round(n).toLocaleString("en-US"));
const pct = (n: number) => `${(n * 100).toFixed(1)}%`;

type Band = { key: string; from: string; to: string; value: number; tone: "in" | "hit" | "miss" | "ok" | "fail" };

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

export function CacheFlow({
  sources, models, title = "Semantic cache", subtitle, agent, previousHitRate, ranges, range, onRangeChange, className,
}: CacheFlowProps) {
  const root = React.useRef<HTMLElement>(null);
  const box = React.useRef<HTMLDivElement>(null);
  const width = useWidth(box) || 900;
  const periods = ranges ?? (onRangeChange ? RANGES : []);
  const [period, setPeriod] = useControlled(range, periods[0]?.id ?? "", onRangeChange);
  const [picked, setPicked] = React.useState<string | null>(null);
  const [hover, setHover] = React.useState<string | null>(null);
  useSeen(root);
  // Traffic stands still while nobody can see it
  React.useEffect(() => {
    const el = root.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const watch = new IntersectionObserver(([e]) => el.toggleAttribute("data-idle", !e.isIntersecting));
    watch.observe(el);
    return () => watch.disconnect();
  }, []);

  // Past six sources and four models the smallest go together
  const from = [...new Map(sources.map((s) => [s.id, { ...s, rate: amount(s.rate), hitRate: part(s.hitRate) }])).values()].filter((s) => s.rate > 0);
  if (from.length > 6) {
    const big = [...from].sort((a, b) => b.rate - a.rate).slice(0, 5);
    const rest = from.filter((s) => !big.includes(s));
    const sum = rest.reduce((a, s) => a + s.rate, 0);
    from.splice(0, from.length, ...from.filter((s) => big.includes(s)), { id: "\u0000others", name: `${rest.length} others`, rate: sum, hitRate: rest.reduce((a, s) => a + s.rate * s.hitRate, 0) / sum });
  }
  const weight = models.reduce((a, m) => a + amount(m.share), 0);
  const to = [...new Map(models.map((m) => [m.id, { ...m, share: weight ? amount(m.share) / weight : 1 / models.length, errorRate: part(m.errorRate) }])).values()].filter((m) => m.share > 0);
  if (to.length > 4) {
    const big = [...to].sort((a, b) => b.share - a.share).slice(0, 3);
    const rest = to.filter((m) => !big.includes(m));
    const sum = rest.reduce((a, m) => a + m.share, 0);
    to.splice(0, to.length, ...to.filter((m) => big.includes(m)), { id: "\u0000others", name: `${rest.length} others`, share: sum, errorRate: rest.reduce((a, m) => a + m.share * m.errorRate, 0) / sum });
  }

  const count = (list: typeof from) => {
    const all = list.reduce((a, s) => a + s.rate, 0);
    const hits = list.reduce((a, s) => a + s.rate * s.hitRate, 0);
    const misses = all - hits;
    return { all, hits, misses, fails: to.reduce((a, m) => a + misses * m.share * m.errorRate, 0) };
  };
  const total = count(from);
  const follow = from.find((s) => s.id === (hover ?? picked));
  const now = follow ? count([follow]) : total;
  const hit = now.all ? now.hits / now.all : 0;
  const change = !follow && previousHitRate !== undefined && Number.isFinite(previousHitRate) && total.all ? (hit - part(previousHitRate)) * 100 : null;

  const bands: Band[] = [
    ...from.map((s): Band => ({ key: `in/${s.id}`, from: `s/${s.id}`, to: "cache", value: s.rate, tone: "in" })),
    { key: "hit", from: "cache", to: "answers", value: total.hits, tone: "hit" as const },
    ...to.flatMap((m): Band[] => [
      { key: `miss/${m.id}`, from: "cache", to: `m/${m.id}`, value: total.misses * m.share, tone: "miss" },
      { key: `ok/${m.id}`, from: `m/${m.id}`, to: "answers", value: total.misses * m.share * (1 - m.errorRate), tone: "ok" },
      { key: `fail/${m.id}`, from: `m/${m.id}`, to: "errors", value: total.misses * m.share * m.errorRate, tone: "fail" },
    ]),
  ].filter((b) => b.value > 0);
  const failing = total.fails > 0;

  // One axis for the flow, one for the traffic. Narrow turns the drawing by a quarter.
  const tall = width < 640;
  const gap = tall ? 5 : 14;
  const slot = tall ? 3 : 40;
  const columns = [from.map((s) => `s/${s.id}`), ["cache"], ["pass", ...to.map((m) => `m/${m.id}`)], ["answers", ...(failing ? ["errors"] : [])]];
  const length = tall ? width : Math.max(280, ...columns.map((c) => c.length * slot + (c.length - 1) * gap));
  const thick = (b: Band, k: number) => Math.max(1, b.value * k);
  const extent = (id: string, k: number) => {
    if (id === "pass") return bands.filter((b) => b.tone === "hit").reduce((a, b) => a + thick(b, k), 0);
    const add = (end: "from" | "to") => bands.filter((b) => b[end] === id).reduce((a, b) => a + thick(b, k), 0);
    return Math.max(add("from"), add("to"));
  };
  const need = (ids: string[], k: number) => ids.reduce((a, id) => a + Math.max(id === "pass" ? 0 : slot, extent(id, k)), 0) + gap * (ids.length - 1);
  let k = 0;
  for (let low = 0, high = length / Math.max(total.all, 1e-9), i = 0; i < 40; i++) {
    const mid = (low + high) / 2;
    if (columns.every((ids) => need(ids, mid) <= length + 0.01)) { low = mid; k = mid; } else high = mid;
  }
  const spots = new Map<string, number[]>();
  for (const ids of columns) {
    let y = (length - need(ids, k)) / 2;
    for (const id of ids) {
      const size = extent(id, k);
      const room = Math.max(id === "pass" ? 0 : slot, size);
      spots.set(id, [y + (room - size) / 2, size]);
      y += room + gap;
    }
  }
  const ends = new Map<string, number[]>();
  for (const [id, [start, size]] of spots) {
    for (const end of ["from", "to"] as const) {
      const mine = bands.filter((b) => b[end] === id);
      let y = start + (size - mine.reduce((a, b) => a + thick(b, k), 0)) / 2;
      for (const b of mine) {
        const e = ends.get(b.key) ?? [0, 0, thick(b, k)];
        e[end === "from" ? 0 : 1] = y + thick(b, k) / 2;
        ends.set(b.key, e);
        y += thick(b, k);
      }
    }
  }
  const eased = useEase(new Map([...spots, ...ends]), (_, v) => (v.length === 3 ? [v[0], v[1], 0] : [v[0] + v[1] / 2, 0]));

  const label = Math.min(170, Math.max(120, width * 0.17));
  const card = Math.min(150, width * 0.17);
  const lines = tall ? [6, 72, 96, 168, 190, 256] : (() => {
    const left = label + 12;
    const right = width - label - 12;
    const free = (right - left - 96 - card) / 3;
    return [left, left + free, left + free + 96, left + free * 2 + 96, left + free * 2 + 96 + card, right];
  })();
  const shape = (b: Band) => {
    const [a, z] = eased(b.key);
    const [x, y] = b.tone === "in" ? [lines[0], lines[1]] : b.tone === "miss" ? [lines[2], lines[3]] : [b.tone === "hit" ? lines[2] : lines[4], lines[5]];
    const seg = (p: number, q: number, u: number, v: number) => { const m = (p + q) / 2; return tall ? `C${u} ${m} ${v} ${m} ${v} ${q}` : `C${m} ${u} ${m} ${v} ${q} ${v}`; };
    const start = tall ? `M${a} ${x}` : `M${x} ${a}`;
    if (b.tone !== "hit") return start + seg(x, y, a, z);
    // Hits go past the models in a lane of their own
    const [top, size] = eased("pass");
    const mid = top + size / 2;
    return `${start}${seg(x, lines[3], a, mid)}${tall ? `V${lines[4]}` : `H${lines[4]}`}${seg(lines[4], y, mid, z)}`;
  };
  // How much of a band belongs to the source being followed
  const mine = (b: Band) => {
    if (!follow) return 1;
    if (b.tone === "in") return b.from === `s/${follow.id}` ? 1 : 0;
    return b.tone === "hit" ? now.hits / total.hits : total.misses ? now.misses / total.misses : 0;
  };
  const spot = (id: string) => {
    const [y, h] = eased(id);
    const room = Math.max(slot, h);
    return { top: y + h / 2 - room / 2, height: room };
  };
  const load = (id: string) => bands.filter((b) => b.to === id).reduce((a, b) => a + b.value * (mine(b)), 0);
  const chip = (s: (typeof from)[number]) => (
    <button
      key={s.id} type="button" aria-pressed={picked === s.id} data-off={(follow && follow !== s) || undefined} style={tall ? undefined : { ...spot(`s/${s.id}`), width: label, left: 0 }}
      onClick={() => setPicked(picked === s.id ? null : s.id)} onPointerEnter={() => setHover(s.id)} onPointerLeave={() => setHover(null)} onFocus={() => setHover(s.id)} onBlur={() => setHover(null)}
    >
      {s.logo && <i aria-hidden="true">{s.logo}</i>}<span title={s.name}>{s.name}</span><small><Roll text={rate(s.rate)} />/s</small>
    </button>
  );
  const sentence = `${pct(total.all ? total.hits / total.all : 0)} answered from the cache. ${from.map((s) => `${s.name} ${rate(s.rate)} a second`).join(", ")}. ${rate(total.misses)} a second go to ${to.map((m) => m.name).join(", ") || "no model"}, ${rate(total.fails)} fail.`;

  return (
    <section ref={root} className={cx("ami ami-panel ami-cache", className)} aria-label={title} data-tall={tall || undefined} onKeyDown={(e) => { if (e.key === "Escape") { setPicked(null); setHover(null); } }}>
      <Base />
      <PanelStyle />
      <MotionStyle />
      <style href="ami-cache-1" precedence="ami">{css}</style>
      <header className="ami-head">
        <h3>{title}</h3>
        {(subtitle ?? agent) && <span>{subtitle ?? agent}</span>}
        {periods.length > 1 && (
          <div className="ami-seg ami-head__end" role="radiogroup" aria-label="Period" onKeyDown={(e) => {
            const by = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
            if (!by) return;
            e.preventDefault();
            const next = (periods.findIndex((r) => r.id === period) + by + periods.length) % periods.length;
            setPeriod(periods[next].id);
            e.currentTarget.querySelectorAll<HTMLElement>("[role=radio]")[next]?.focus();
          }}>
            {periods.map((r, i) => <button key={r.id} type="button" role="radio" title={r.long} aria-checked={r.id === period} tabIndex={r.id === period || (i === 0 && !periods.some((x) => x.id === period)) ? 0 : -1} onClick={() => setPeriod(r.id)}>{r.label}</button>)}
          </div>
        )}
      </header>
      <p className="ami-cache__sum">
        <b><Roll text={pct(hit)} /></b>
        <span key={follow?.id ?? ""} className="ami-swap">{follow ? `of ${follow.name} answered from the cache` : "answered from the cache"}</span>
        {change !== null && <span data-good={change >= 0.05 || undefined} data-bad={change <= -0.05 || undefined}>{Math.abs(change) < 0.05 ? "Same as before" : `${change > 0 ? "Up" : "Down"} ${Math.abs(change).toFixed(1)} points`}</span>}
      </p>
      {!from.length ? <div ref={box} className="ami-cache__none">Requests show up here as soon as a source sends some.</div> : (
        <div ref={box} className="ami-cache__box" style={tall ? undefined : { height: length }}>
          <svg width={width} height={tall ? 262 : length} role="img" aria-label={sentence} className="ami-wipe">
            {bands.map((b) => {
              const w = eased(b.key)[2];
              const d = shape(b);
              const own = mine(b);
              return (
                <g key={b.key} data-tone={b.tone} data-off={(follow && own === 0) || undefined}>
                  <path d={d} strokeWidth={w} />
                  {follow && own > 0 && own < 1 && <path data-own d={d} strokeWidth={Math.max(1, w * own)} />}
                  {own > 0 && <path data-packets d={d} strokeWidth={Math.max(1, w * own)} />}
                </g>
              );
            })}
            {tall && [{ id: "cache", name: "Cache", y: 72, h: 24 }, ...to.map((m) => ({ id: `m/${m.id}`, name: m.name, y: 168, h: 22 }))].map(({ id, name, y, h }) => {
              const [x, w] = eased(id);
              return <g key={id}><rect x={x} y={y} width={w} height={h} rx={3} /><text x={x + w / 2} y={y + h / 2 + 4}>{w > name.length * 7 + 8 ? name : w > 16 ? Array.from(name)[0] : ""}</text></g>;
            })}
            {[...from.map((s) => `s/${s.id}`), "answers", ...(failing ? ["errors"] : [])].map((id) => {
              const [y, h] = eased(id);
              const at = id[0] === "s" ? lines[0] - 6 : lines[5];
              return <rect key={id} data-end={id} {...(tall ? { x: y, y: at, width: h, height: 6 } : { x: at, y, width: 6, height: h })} />;
            })}
          </svg>
          {tall ? <div className="ami-cache__list" role="group" aria-label="Sources">{from.map(chip)}</div> : from.map(chip)}
          {!tall && (
            <>
              <div className="ami-cache__node" style={{ ...spot("cache"), left: lines[1], width: 96 }}><span>Cache</span><small><Roll text={rate(now.all)} />/s</small></div>
              {to.map((m) => <div key={m.id} className="ami-cache__node" style={{ ...spot(`m/${m.id}`), left: lines[3], width: card }}><span title={m.name}>{m.logo}{m.name}</span><small><Roll text={rate(load(`m/${m.id}`))} />/s</small></div>)}
              <div className="ami-cache__end" style={{ ...spot("answers"), width: label }}><span>Answered</span><small><Roll text={rate(now.all - now.fails)} />/s</small></div>
              {failing && <div className="ami-cache__end" style={{ ...spot("errors"), width: label }}><span>Errors</span><small><Roll text={rate(now.fails)} />/s</small></div>}
            </>
          )}
        </div>
      )}
      <dl>
        {([["From the cache", now.hits], ["To a model", now.misses], ["Failed", now.fails]] as const).map(([name, n], i) => (
          <div key={name} data-key={["hit", "miss", "fail"][i]}><dt>{name}</dt><dd><Roll text={rate(n)} /><small>/s</small></dd></div>
        ))}
      </dl>
    </section>
  );
}

const css = `
.ami-cache { container-type: inline-size; }
.ami-cache .ami-seg { gap: 2px; }
.ami-cache__sum { display: flex; flex-wrap: wrap; align-items: baseline; gap: 0 12px; padding: 14px 16px 6px; color: var(--muted); }
.ami-cache__sum > b { color: var(--ink); font-size: 30px; font-weight: 600; line-height: 1.2; letter-spacing: -0.04em; }
.ami-cache__sum > [data-good] { color: var(--good); }
.ami-cache__sum > [data-bad] { color: var(--bad); }
.ami-cache__none { padding: 6px 16px 18px; color: var(--muted); }
.ami-cache__box { position: relative; margin: 10px 16px 18px; }
.ami-cache__box > svg { display: block; overflow: visible; }
.ami-cache g { --dye: var(--ink); --tint: 13%; }
.ami-cache g[data-tone="hit"] { --dye: var(--accent); --tint: 17%; }
.ami-cache g[data-tone="fail"] { --dye: var(--bad); --tint: 60%; }
.ami-cache path { fill: none; stroke: color-mix(in srgb, var(--dye) var(--tint), var(--surface)); transition: stroke 200ms; }
.ami-cache g[data-off] path { stroke: color-mix(in srgb, var(--ink) 5%, var(--surface)); }
.ami-cache path[data-own] { stroke: color-mix(in srgb, var(--dye) 42%, var(--surface)); }
/* Requests on the move */
.ami-cache path[data-packets] { stroke: color-mix(in srgb, var(--dye) calc(var(--tint) + 14%), var(--surface)); stroke-dasharray: 3 25; animation: ami-cache-go 2.4s linear infinite; }
.ami-cache[data-idle] path[data-packets] { animation-play-state: paused; }
.ami-cache rect { fill: var(--ink); }
.ami-cache text { fill: var(--surface); font-size: 12px; font-weight: 500; text-anchor: middle; }
.ami-cache rect[data-end="errors"] { fill: var(--bad); }
.ami-cache__box > button, .ami-cache__node, .ami-cache__end { position: absolute; display: flex; flex-direction: column; justify-content: center; padding: 0 8px; line-height: 1.35; }
.ami-cache__box button { border: 0; border-radius: 6px; background: transparent; cursor: pointer; }
.ami-cache__box > button { align-items: flex-end; }
.ami-cache__box > button > span, .ami-cache__node > span { max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ami-cache__box small { color: var(--muted); font-size: 12px; }
.ami-cache__box button:is(:hover, [aria-pressed="true"]) small { color: var(--ink); }
.ami-cache__box button[aria-pressed="true"] > span { font-weight: 600; }
.ami-cache__box button[data-off] > span { color: var(--muted); }
.ami-cache__box button > i { display: grid; width: 16px; height: 16px; font-style: normal; }
.ami-cache__node { align-items: center; border: 1px solid var(--strong); border-radius: 8px; background: var(--surface); }
.ami-cache__node > span { display: flex; align-items: center; gap: 5px; font-weight: 500; }
.ami-cache__end { right: 0; }
.ami-cache > dl { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); border-top: 1px solid var(--line); }
.ami-cache dl > div { padding: 11px 16px 13px; }
.ami-cache dl > div + div { border-left: 1px solid var(--line); }
.ami-cache dt { display: flex; align-items: center; gap: 7px; color: var(--muted); font-size: 12px; }
.ami-cache dt::before { content: ""; width: 8px; height: 8px; border-radius: 2px; background: color-mix(in srgb, var(--ink) 34%, var(--surface)); }
.ami-cache [data-key="hit"] dt::before { background: var(--accent); }
.ami-cache [data-key="fail"] dt::before { background: var(--bad); }
.ami-cache dd { font-size: 18px; font-weight: 600; letter-spacing: -0.02em; }
.ami-cache dd > small { color: var(--muted); font-size: 12px; font-weight: 400; letter-spacing: 0; }
.ami-cache__list { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 12px; }
.ami-cache__list button { display: flex; align-items: center; gap: 7px; max-width: 100%; min-height: 30px; padding: 0 10px; border: 1px solid var(--line); }
.ami-cache__list button > span { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ami-cache__list button[aria-pressed="true"] { border-color: var(--ink); }
@keyframes ami-cache-go { from { stroke-dashoffset: 56; } to { stroke-dashoffset: 0; } }
@media (pointer: coarse) { .ami-cache__list button { min-height: 40px; } }
@container (max-width: 420px) {
  .ami-cache > dl { grid-template-columns: 1fr; padding: 6px 0; }
  .ami-cache dl > div { display: flex; align-items: center; justify-content: space-between; padding: 4px 16px; }
  .ami-cache dl > div + div { border: 0; }
  .ami-cache dd { font-size: 14px; }
}
`;
