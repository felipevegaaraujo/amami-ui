"use client";

import * as React from "react";

/*
 * Source Map: the fields a model filled in, each tied by a line to the exact words it came
 * from. What isn't in the text says so. Self-contained; MIT, amami-ui.
 */

export type FieldOrigin = { source: string; logo?: React.ReactNode; call?: string; record?: string };
export type SourceField = {
  id: string;
  label: string;
  type?: string;
  value?: string | number | boolean | null;
  /** The exact words in the text */
  quote?: string;
  /** Where the agent looked it up, when it isn't in the text */
  from?: FieldOrigin;
  /** Marked wrong by a person, with the right value if there is one */
  flag?: { fixed?: string | number | boolean };
};
export type SourceDoc = { id: string; title: string; text: string; fields: SourceField[]; source?: { name: string; logo?: React.ReactNode }; meta?: string };

export type SourceMapProps = {
  /** Shown one after another */
  docs: SourceDoc[];
  model?: { id: string; name: string; subtitle?: string };
  /** Fills the fields and moves on by itself. Off, everything is there and the arrows step through */
  autoPlay?: boolean;
  selected?: string | null;
  onSelect?: (field: SourceField | null, doc: SourceDoc) => void;
  /** Each time a field fills, with how many are filled now */
  onFill?: (count: number, doc: SourceDoc) => void;
  className?: string;
};

/* amami:shared core width series pick panel icon face motion seen */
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
/* amami:end */

const STEP = 620;
const HOLD = 5200;
const show = (v: SourceField["value"]) => (v === undefined || v === null ? "" : String(v));

/** Finds each quote in the text; the same words twice go to the next free place. */
function locate(text: string, fields: SourceField[]) {
  const spots = new Map<string, { start: number; end: number }>();
  const taken: { start: number; end: number }[] = [];
  for (const f of fields) {
    const quote = f.quote?.trim();
    if (!quote) continue;
    for (const [hay, needle] of [[text, quote], [text.toLowerCase(), quote.toLowerCase()]]) {
      let at = hay.length === text.length ? hay.indexOf(needle) : -1;
      while (at >= 0 && taken.some((t) => at < t.end && at + needle.length > t.start)) at = hay.indexOf(needle, at + 1);
      if (at < 0) continue;
      const spot = { start: at, end: at + needle.length };
      taken.push(spot);
      spots.set(f.id, spot);
      break;
    }
  }
  return spots;
}

type Line = { id: string; d: string; hidden: boolean };

export function SourceMap({ docs, model, autoPlay = true, selected, onSelect, onFill, className }: SourceMapProps) {
  const id = React.useId();
  const root = React.useRef<HTMLElement>(null);
  const stage = React.useRef<HTMLDivElement>(null);
  const text = React.useRef<HTMLDivElement>(null);
  const width = useWidth(stage);
  const [at, setAt] = React.useState(0);
  const [playing, setPlaying] = React.useState(autoPlay);
  const [filled, setFilled] = React.useState(autoPlay ? 0 : Infinity);
  const [point, setPoint] = React.useState<string | null>(null);
  const [own, setOwn] = React.useState<string | null>(null);
  const [held, setHeld] = React.useState(false);
  const [lines, setLines] = React.useState<Line[]>([]);
  useSeen(root);

  const index = docs.length ? Math.min(at, docs.length - 1) : 0;
  const doc = docs[index];
  const fields = doc ? [...new Map(doc.fields.map((f) => [f.id, f])).values()] : [];
  const spots = doc ? locate(doc.text, fields) : new Map<string, { start: number; end: number }>();
  const count = Math.min(filled, fields.length);
  const ready = (f: SourceField) => fields.indexOf(f) < count;
  const pinned = selected !== undefined ? selected : own;
  const lit = point ?? pinned;
  const wide = width >= 640;
  const found = fields.filter((f) => spots.has(f.id)).length;
  const done = !!doc && count === fields.length;
  // Numbers follow the text, not the list
  const order = [...spots].sort((a, b) => a[1].start - b[1].start).map(([k]) => k);

  const go = (to: number, all: boolean) => {
    setAt((to + docs.length) % docs.length);
    setFilled(all ? Infinity : 0);
    setOwn(null);
    setPoint(null);
  };
  React.useEffect(() => {
    if (!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    setPlaying(false);
    setFilled(Infinity);
  }, []);
  const waits = held || !!pinned;
  React.useEffect(() => {
    if (!playing || !doc) return;
    if (done && (docs.length < 2 || waits)) { if (docs.length < 2) setPlaying(false); return; }
    const timer = setTimeout(() => (done ? go(index + 1, false) : setFilled(count + 1)), done ? HOLD : count ? STEP : 900);
    return () => clearTimeout(timer);
  });
  const told = React.useRef("");
  React.useEffect(() => {
    if (!doc || !count || told.current === `${doc.id}/${count}`) return;
    told.current = `${doc.id}/${count}`;
    onFill?.(count, doc);
  });

  // From the end of the words, under the rest of their line, to the field
  const measure = React.useCallback(() => {
    const box = stage.current;
    const paper = text.current;
    if (!box || !paper) return;
    const next: Line[] = [];
    if (wide) {
      const base = box.getBoundingClientRect();
      const page = paper.getBoundingClientRect();
      const starts: { id: string; x: number; y: number; to: DOMRect }[] = [];
      for (const mark of paper.querySelectorAll<HTMLElement>("mark[data-field]")) {
        const row = [...box.querySelectorAll<HTMLElement>("[data-row]")].find((r) => r.dataset.row === mark.dataset.field);
        const rects = mark.getClientRects();
        if (row && rects.length) starts.push({ id: mark.dataset.field!, x: rects[rects.length - 1].right, y: rects[rects.length - 1].bottom, to: row.getBoundingClientRect() });
      }
      for (const s of starts) {
        // Lines that share a line of text run a little below each other
        const lane = starts.filter((o) => Math.abs(o.y - s.y) < 2 && o.x > s.x).length;
        const hidden = s.y < page.top + 4 || s.y > page.bottom - 2;
        const y = (hidden ? (s.y < page.top + 4 ? page.top + 2 : page.bottom - 2) : s.y + lane * 2.5) - base.top;
        const edge = page.right - base.left;
        const x = hidden ? edge : s.x - base.left;
        const z = s.to.left - base.left;
        const v = s.to.top + s.to.height / 2 - base.top;
        const m = (edge + z) / 2;
        next.push({ id: s.id, hidden, d: `M${x.toFixed(1)} ${y.toFixed(1)}H${edge.toFixed(1)}C${m.toFixed(1)} ${y.toFixed(1)} ${m.toFixed(1)} ${v.toFixed(1)} ${z.toFixed(1)} ${v.toFixed(1)}` });
      }
    }
    setLines((old) => (JSON.stringify(old) === JSON.stringify(next) ? old : next));
  }, [wide]);
  React.useLayoutEffect(measure);
  React.useEffect(() => {
    let alive = true;
    void document.fonts?.ready.then(() => { if (alive) measure(); });
    return () => { alive = false; };
  }, [measure]);

  const reveal = (field: string) => {
    const paper = text.current;
    const mark = [...(paper?.querySelectorAll<HTMLElement>("mark") ?? [])].find((m) => m.dataset.field === field);
    if (!paper || !mark) return;
    const a = mark.getBoundingClientRect();
    const b = paper.getBoundingClientRect();
    if (a.top < b.top + 8 || a.bottom > b.bottom - 8) {
      const still = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
      paper.scrollTo?.({ top: paper.scrollTop + a.top - b.top - paper.clientHeight / 2, behavior: still ? "auto" : "smooth" });
    }
  };
  const pick = (f: SourceField) => {
    const next = pinned === f.id ? null : f.id;
    if (selected === undefined) setOwn(next);
    if (next) reveal(f.id);
    onSelect?.(next ? f : null, doc);
  };
  const dye = (f: string) => ({ "--dye": series(fields.findIndex((x) => x.id === f)) }) as React.CSSProperties;

  const pieces: React.ReactNode[] = [];
  if (doc) {
    let last = 0;
    for (const f of order) {
      const { start, end } = spots.get(f)!;
      const on = ready(fields.find((x) => x.id === f)!);
      pieces.push(doc.text.slice(last, start), (
        <mark key={f} data-field={on ? f : undefined} data-lit={(on && lit === f) || undefined} data-dim={(lit && lit !== f) || undefined} style={dye(f)} onPointerEnter={() => on && setPoint(f)} onPointerLeave={() => setPoint(null)}>
          {doc.text.slice(start, end)}{on && <sup aria-hidden="true">{order.indexOf(f) + 1}</sup>}
        </mark>
      ));
      last = end;
    }
    pieces.push(doc.text.slice(last));
  }

  return (
    <section ref={root} className={cx("ami ami-srcmap", className)} aria-label={doc ? `Fields from ${doc.title}` : "Fields"} data-wide={wide || undefined}>
      <Base />
      <PanelStyle />
      <SeriesStyle />
      <MotionStyle />
      <style href="ami-srcmap-1" precedence="ami">{css}</style>
      <div className="ami-srcmap__bar">
        {model && <><Face name={model.name} /><h3>{model.name}</h3>{model.subtitle && <span>{model.subtitle}</span>}</>}
        {doc && <span key={`${doc.id}${done}`} className={done ? "ami-swap" : "ami-shimmer"}>{done ? `${found} of ${fields.length} found in the text` : `Reading, ${count} of ${fields.length}`}</span>}
        <span className="ami-head__end">
          {docs.length > 1 && !playing && (
            <>
              <button type="button" className="ami-btn" data-kind="quiet" aria-label="Previous document" onClick={() => go(index - 1, true)}><Icon name="left" size={14} /></button>
              <span>{index + 1} of {docs.length}</span>
              <button type="button" className="ami-btn" data-kind="quiet" aria-label="Next document" onClick={() => go(index + 1, true)}><Icon name="right" size={14} /></button>
            </>
          )}
          {fields.length > 0 && <button type="button" className="ami-btn" onClick={() => { if (!playing && done) go(docs.length > 1 ? index + 1 : index, false); setPlaying(!playing); }}><Icon name={playing ? "pause" : "play"} size={14} />{playing ? "Pause" : "Play"}</button>}
        </span>
      </div>
      <div
        ref={stage} className="ami-srcmap__stage" onPointerEnter={() => setHeld(true)} onPointerLeave={() => setHeld(false)}
        onKeyDown={(e) => { if (e.key === "Escape" && pinned) { if (selected === undefined) setOwn(null); onSelect?.(null, doc); } }}
      >
        {!doc ? <p className="ami-srcmap__none">Documents show up here with the fields read from them.</p> : (
          <>
            <article key={doc.id} className="ami-card ami-swap">
              <header>
                <h4 title={doc.title}>{doc.title}</h4>
                <p>{doc.source && <span>{doc.source.logo}{doc.source.name}</span>}{doc.meta && <span>{doc.meta}</span>}</p>
              </header>
              <div ref={text} className="ami-srcmap__text" tabIndex={0} role="region" aria-label={`Text of ${doc.title}`} dir="auto" onScroll={measure}>{pieces}</div>
            </article>
            <ul key={`${doc.id}-fields`} aria-label="Fields" className="ami-swap">
              {fields.map((f) => {
                const on = ready(f);
                const here = spots.has(f.id);
                return (
                  <li key={f.id}>
                    <button
                      type="button" data-row={f.id} data-state={!on ? "wait" : here ? "text" : f.from ? "from" : "none"} data-lit={(on && lit === f.id) || undefined} aria-pressed={pinned === f.id} style={dye(f.id)}
                      onClick={() => on && pick(f)} onPointerEnter={() => on && setPoint(f.id)} onPointerLeave={() => setPoint(null)}
                      onFocus={() => { setHeld(true); if (on) { setPoint(f.id); reveal(f.id); } }} onBlur={() => { setHeld(false); setPoint(null); }}
                    >
                      <span className="ami-srcmap__key"><b className="ami-mono" title={f.label}>{f.label}</b>{f.type && <small>{f.type}</small>}</span>
                      <span className="ami-srcmap__value">
                        {on && (
                          <span className="ami-swap" title={show(f.flag?.fixed ?? f.value)}>
                            {!here && !f.from ? <span className="ami-srcmap__miss">Not in the text</span> : f.flag ? <><s>{show(f.value)}</s>{f.flag.fixed !== undefined && <> <strong>{show(f.flag.fixed)}</strong></>}<span className="ami-sr">, marked wrong</span></> : show(f.value)}
                          </span>
                        )}
                      </span>
                      {on && here && <sup><span className="ami-sr">, from the text, mark </span>{order.indexOf(f.id) + 1}</sup>}
                      {on && !here && f.from && <small className="ami-srcmap__from ami-swap">{f.from.logo}Looked up in {f.from.source}{f.from.call && <code title={f.from.record}>{f.from.call}</code>}</small>}
                    </button>
                  </li>
                );
              })}
              {!fields.length && <li className="ami-srcmap__none">No fields were asked for.</li>}
            </ul>
            {wide && (
              <svg key={`${doc.id}-lines`} aria-hidden="true">
                {[...lines].sort((a, b) => Number(a.id === lit) - Number(b.id === lit)).map((l) => <path key={l.id} className="ami-draw" pathLength={1} d={l.d} style={dye(l.id)} data-lit={l.id === lit || undefined} data-dim={(lit && l.id !== lit) || undefined} data-away={l.hidden || undefined} />)}
              </svg>
            )}
          </>
        )}
      </div>
      <span id={`${id}-said`} className="ami-sr" role="status">{done ? `${doc.title}: ${found} of ${fields.length} fields found in the text` : ""}</span>
    </section>
  );
}

const css = `
.ami-srcmap { width: 100%; container-type: inline-size; }
.ami-srcmap__bar { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 10px; min-height: 32px; margin-bottom: 12px; }
.ami-srcmap h3 { font-size: 14px; font-weight: 600; letter-spacing: -0.02em; }
.ami-srcmap__bar span:not(.ami-face) { color: var(--muted); }
.ami-srcmap__bar .ami-head__end { gap: 4px; }
.ami-srcmap__bar .ami-head__end > span { font-size: 12px; }
.ami-srcmap__bar .ami-btn[data-kind="quiet"] { width: 32px; padding: 0; }
.ami-srcmap__stage { position: relative; display: grid; gap: 12px; }
.ami-srcmap[data-wide] .ami-srcmap__stage { grid-template-columns: minmax(0, 1.2fr) minmax(0, 1fr); align-items: center; gap: 84px; }
.ami-srcmap__stage > svg { position: absolute; inset: 0; width: 100%; height: 100%; overflow: visible; fill: none; pointer-events: none; }
.ami-srcmap path { stroke: var(--dye); stroke-width: 1.25; animation-duration: 600ms; transition: stroke 160ms; }
.ami-srcmap path[data-dim], .ami-srcmap path[data-away]:not([data-lit]) { stroke: color-mix(in srgb, var(--dye) 25%, var(--bg)); }
.ami-srcmap path[data-lit] { stroke-width: 2; }
.ami-srcmap article > header { padding: 11px 16px; border-bottom: 1px solid var(--line); }
.ami-srcmap h4 { overflow: hidden; font-size: 14px; font-weight: 500; text-overflow: ellipsis; white-space: nowrap; }
.ami-srcmap header p { display: flex; flex-wrap: wrap; gap: 0 12px; color: var(--muted); font-size: 12px; }
.ami-srcmap header p > span { display: inline-flex; align-items: center; gap: 5px; }
.ami-srcmap__text { max-height: 300px; padding: 12px 16px 16px; overflow-y: auto; color: var(--body); line-height: 2; white-space: pre-wrap; overflow-wrap: anywhere; }
.ami-srcmap__text:focus-visible { outline-offset: -2px; border-radius: 0 0 8px 8px; }
.ami-srcmap mark { padding: 1px 0; background: transparent; color: inherit; transition: background-color 260ms, color 260ms; }
.ami-srcmap mark[data-field] { background: color-mix(in srgb, var(--dye) 13%, var(--surface)); box-shadow: 0 1px 0 var(--dye); color: var(--ink); }
.ami-srcmap mark[data-field][data-dim] { background: transparent; box-shadow: 0 1px 0 color-mix(in srgb, var(--dye) 25%, var(--surface)); }
.ami-srcmap mark[data-lit] { background: color-mix(in srgb, var(--dye) 26%, var(--surface)); }
.ami-srcmap sup { font-size: 11px; font-weight: 600; line-height: 0; }
.ami-srcmap mark sup { padding-left: 2px; }
.ami-srcmap[data-wide] sup { display: none; }
.ami-srcmap ul { display: grid; gap: 6px; }
.ami-srcmap li > button { position: relative; display: flex; flex-wrap: wrap; align-items: center; gap: 0 10px; width: 100%; min-height: 40px; padding: 6px 12px; border: 1px solid var(--line); border-radius: 8px; background: var(--surface); text-align: left; cursor: pointer; transition: border-color 160ms; }
.ami-srcmap li > button[data-state="text"] { border-left: 2px solid var(--dye); }
.ami-srcmap li > button:is([data-state="none"], [data-state="wait"]) { border-style: dashed; cursor: default; }
.ami-srcmap li > button:is([data-lit], [aria-pressed="true"]):not([data-state="none"]) { border-color: var(--dye); }
.ami-srcmap li > button[data-state="from"]:is([data-lit], [aria-pressed="true"]) { border-color: var(--ink); }
.ami-srcmap__key { flex: 0 1 auto; display: flex; align-items: baseline; gap: 7px; min-width: 0; }
.ami-srcmap__key b { overflow: hidden; font-weight: 400; color: var(--body); text-overflow: ellipsis; white-space: nowrap; }
.ami-srcmap small { color: var(--muted); font-size: 12px; }
.ami-srcmap__value { flex: 1; min-width: 40%; font-weight: 500; text-align: right; }
.ami-srcmap__value > span { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ami-srcmap__value s { color: var(--muted); font-weight: 400; }
.ami-srcmap__value strong { font-weight: 500; }
.ami-srcmap__miss { color: var(--muted); font-weight: 400; }
.ami-srcmap__from { flex-basis: 100%; display: flex; flex-wrap: wrap; align-items: center; justify-content: flex-end; gap: 0 8px; }
.ami-srcmap__from code { overflow-wrap: anywhere; }
.ami-srcmap__none { color: var(--muted); }
@container (max-width: 380px) { .ami-srcmap__key small { display: none; } }
`;
