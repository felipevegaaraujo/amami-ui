import * as React from "react";
// Shared regions. scripts/sync.mjs copies them into components; edit them here only.

// #region core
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
// #endregion

// #region mark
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
// #endregion

// #region clock
/** The current time, ticking every `every` ms while `active`. */
function useClock(active: boolean, every = 1000) {
  const [now, setNow] = React.useState(() => Date.now());
  React.useEffect(() => {
    if (!active) return;
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), every);
    return () => clearInterval(timer);
  }, [active, every]);
  return now;
}
// #endregion

// #region duration
function formatDuration(ms: number) {
  const safe = Math.max(0, Number.isFinite(ms) ? ms : 0);
  if (safe < 9950) return `${(safe / 1000).toFixed(1)}s`;
  const s = Math.round(safe / 1000);
  if (s < 60) return `${s}s`;
  if (s < 3600) return `${Math.floor(s / 60)}m ${s % 60}s`;
  return `${Math.floor(s / 3600)}h ${Math.floor((s % 3600) / 60)}m`;
}
// #endregion

// #region controlled
function useControlled<T>(value: T | undefined, initial: T, onChange?: (next: T) => void) {
  const [inner, setInner] = React.useState(initial);
  const set = (next: T) => {
    if (value === undefined) setInner(next);
    onChange?.(next);
  };
  return [value === undefined ? inner : value, set] as const;
}
// #endregion

// #region flip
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
// #endregion

// #region width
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
// #endregion

// #region count
/** 950, 12.4k, 1.2M */
function formatCount(n: number) {
  const safe = Number.isFinite(n) ? n : 0;
  const size = Math.abs(safe);
  if (size < 1000) return `${Math.round(safe)}`;
  const [by, unit] = size < 999_500 ? [1000, "k"] : size < 999_500_000 ? [1e6, "M"] : [1e9, "B"];
  const value = safe / by;
  return `${Math.abs(value) < 99.95 ? +value.toFixed(1) : Math.round(value)}${unit}`;
}
// #endregion

// #region money
/** $0.042, $1.20, $1,280 */
function formatMoney(n: number, currency = "$") {
  const size = Math.abs(Number.isFinite(n) ? n : 0);
  const digits = size === 0 || size >= 1000 ? 0 : size < 0.1 ? 3 : 2;
  return `${n < 0 ? "-" : ""}${currency}${size.toLocaleString("en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits })}`;
}
// #endregion

// #region ago
/** just now, 4m ago, 2h ago, 3d ago */
function formatAgo(at: number, now: number) {
  const m = Math.floor(Math.max(0, now - at) / 60_000);
  if (m < 1) return "just now";
  if (m < 60) return `${m}m ago`;
  if (m < 1440) return `${Math.floor(m / 60)}h ago`;
  return `${Math.floor(m / 1440)}d ago`;
}
// #endregion

// #region series
// Six colours for telling things apart (agents, models, series). Fixed order, checked for
// colour-blind separation in both themes. Fills and lines only: text stays in --ink or --muted.
const seriesCss = `
.ami { --c1: #0070f3; --c2: #008573; --c3: #d98200; --c4: #eb367f; --c5: #7928ca; --c6: #5f8f00; --c0: #8f8f8f; }
:is(.dark, [data-theme="dark"]) .ami { --c1: #3291ff; --c2: #0f9482; --c3: #d98a1a; --c4: #eb367f; --c5: #9d5bd2; --c6: #7da32b; --c0: #7d7d7d; }
`;

function SeriesStyle() {
  return <style href="ami-series-2" precedence="ami-base">{seriesCss}</style>;
}
// #endregion

// #region pick
/** Colour for the i-th thing; a seventh and later share the neutral "other". */
const series = (i: number) => `var(--c${i >= 0 && i < 6 ? i + 1 : 0})`;
// #endregion

// #region panel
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
// #endregion

// #region icon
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
// #endregion

// #region face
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
// #endregion

// #region act
/** One action at a time. A handler that throws or rejects changes nothing, and `failed` keeps its key. */
function useAct() {
  const lock = React.useRef(false);
  const [busy, setBusy] = React.useState<string | null>(null);
  const [failed, setFailed] = React.useState<string | null>(null);
  const run = async (key: string, work: () => unknown, done?: () => void) => {
    if (lock.current) return;
    lock.current = true;
    setFailed(null);
    try {
      const result = work();
      if (result instanceof Promise) {
        setBusy(key);
        await result;
      }
      done?.();
    } catch {
      setFailed(key);
    } finally {
      lock.current = false;
      setBusy(null);
    }
  };
  return { busy, failed, run };
}
// #endregion

// #region firm
/** For buttons that decide: the second click of a double click and a held Enter don't count. */
const firm = (act: () => void) => ({
  onClick: (e: React.MouseEvent) => { if (e.detail < 2) act(); },
  onKeyDown: (e: React.KeyboardEvent) => { if (e.repeat && e.key === "Enter") e.preventDefault(); },
});
// #endregion

// #region keep
/** When the focused element is removed, focus goes to `next()` instead of back to the page. */
function useKeepFocus(next: () => HTMLElement | null | undefined) {
  const held = React.useRef<Element | null>(null);
  React.useLayoutEffect(() => {
    if (!held.current || held.current.isConnected) return;
    held.current = null;
    next()?.focus();
  });
  return {
    onFocus: (e: React.FocusEvent) => { held.current = e.target; },
    onBlur: () => { held.current = null; },
  };
}
// #endregion

// #region motion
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
// #endregion

// #region seen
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
// #endregion

// #region roll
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
// #endregion

// #region tween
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
// #endregion

// #region morph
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
// #endregion

// #region real
const real = (n: unknown): n is number => typeof n === "number" && Number.isFinite(n);
// #endregion

// #region short
/** 950, 12.4k, 1.2M, 2.4B */
function short(n: number) {
  const size = Math.abs(n);
  const [by, unit] = size < 999.5 ? [1, ""] : size < 999_500 ? [1e3, "k"] : size < 999_500_000 ? [1e6, "M"] : size < 999_500_000_000 ? [1e9, "B"] : [1e12, "T"];
  const value = n / by;
  return `${+value.toFixed(Math.abs(value) < 10 && by === 1 ? 2 : Math.abs(value) < 99.95 ? 1 : 0)}${unit}`;
}
// #endregion

// #region chart
function ChartStyle() {
  return <style href="ami-chart-2" precedence="ami-base">{chartCss}</style>;
}

const chartCss = `
.ami-plot { container-type: inline-size; display: grid; grid-template-columns: auto minmax(0, 1fr); padding: 6px 5px 0 0; }
.ami-plot__y { display: grid; grid-template-rows: 100%; padding-right: 10px; color: var(--muted); font-size: 11px; text-align: right; }
.ami-plot__y span { position: relative; grid-area: 1 / 1; height: 0; line-height: 0; white-space: nowrap; }
:is(.ami-plot__y span, .ami-plot__area > hr) { transition: top 500ms var(--ease); }
.ami-plot__area { position: relative; grid-column: 2; min-width: 0; border-radius: 2px; touch-action: pan-y; }
.ami-plot__area > hr { position: absolute; left: 0; right: 0; height: 1px; margin: 0; border: 0; background: var(--line); }
.ami-plot__area > hr[data-zero] { background: var(--strong); }
.ami-plot__area > svg { position: absolute; inset: 0; width: 100%; height: 100%; overflow: visible; fill: none; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; pointer-events: none; }
.ami-plot__area > svg path { vector-effect: non-scaling-stroke; }
.ami-plot__guide { position: absolute; top: 0; bottom: 0; width: 1px; background: var(--strong); pointer-events: none; transition: left 160ms var(--ease); }
.ami-plot__dot { position: absolute; width: 12px; height: 12px; margin: -6px; border: 2px solid var(--surface); border-radius: 50%; pointer-events: none; transition: left 160ms var(--ease), top 160ms var(--ease); }
svg[data-easing] ~ .ami-plot__dot { transition: none; }
.ami-plot__none { position: absolute; inset: 0; display: grid; place-items: center; color: var(--muted); }
.ami-plot__x { position: relative; grid-column: 2; height: 24px; color: var(--muted); font-size: 11px; white-space: nowrap; }
.ami-plot__x span { position: absolute; top: 8px; line-height: 16px; transform: translateX(-50%); }
.ami-plot__x [data-edge] { min-width: max-content; text-align: center; transform: none; }
@container (max-width: 250px) { .ami-plot__x span:not([data-edge]) { display: none; } }
.ami-tip { position: absolute; z-index: 3; top: 0; left: 0; display: grid; gap: 3px; min-width: 120px; max-width: min(260px, 100%); padding: 8px 10px; border-radius: 8px; font-size: 12px; pointer-events: none; transition: left 160ms var(--ease), top 160ms var(--ease); animation: ami-tip 140ms var(--ease); }
@keyframes ami-tip { from { opacity: 0; } }
.ami-tip p { color: var(--muted); }
.ami-tip div { display: flex; align-items: center; gap: 7px; }
.ami-tip span { min-width: 0; overflow: hidden; color: var(--body); text-overflow: ellipsis; white-space: nowrap; }
.ami-tip b { margin-left: auto; padding-left: 10px; font-weight: 600; white-space: nowrap; }
.ami-legend { display: flex; flex-wrap: wrap; gap: 4px 16px; color: var(--body); font-size: 12px; }
.ami-legend li { display: flex; align-items: center; gap: 7px; min-width: 0; overflow-wrap: anywhere; }
:is(.ami-tip, .ami-legend) i { flex: none; width: 14px; height: 3px; border-radius: 2px; background: currentColor; }
:is(.ami-tip, .ami-legend) i[data-shape="dash"] { background: linear-gradient(90deg, currentColor 5px, transparent 5px 9px, currentColor 9px); }
:is(.ami-tip, .ami-legend) i[data-shape="box"] { width: 8px; height: 8px; }
`;
/* End of chart parts */
// #endregion

// #region charttip
type ChartKey = { label: React.ReactNode; color: string; shape?: "line" | "dash" | "box" };

type ChartRow = Partial<ChartKey> & { label: React.ReactNode; value: React.ReactNode };

/** The readout. Sits beside `x` (0 to 1 across its parent), or centred on it when `under` a mark, and stays inside. */
function ChartTip({ x, title, rows, under }: { x: number; title: React.ReactNode; rows: ChartRow[]; under?: boolean }) {
  const ref = React.useRef<HTMLDivElement>(null);
  const placed = React.useRef(false);
  React.useLayoutEffect(() => {
    const el = ref.current;
    const room = el?.parentElement?.clientWidth ?? 0;
    if (!el || !room) return;
    const [at, wide] = [x * room, el.offsetWidth];
    const side = under ? at - wide / 2 : at + 14 + wide <= room ? at + 14 : at - 14 - wide >= 0 ? at - 14 - wide : null;
    const want = side ?? at - wide / 2;
    // It opens in place and glides from there
    if (!placed.current) el.style.transition = "none";
    // No room beside the point: go above the plot rather than over it
    el.style.top = side === null ? `${-6 - el.offsetHeight}px` : "0px";
    el.style.left = `${Math.max(0, Math.min(room - wide, want))}px`;
    if (!placed.current) { void el.offsetWidth; el.style.transition = ""; placed.current = true; }
  });
  return (
    <div ref={ref} className="ami-pop ami-tip" aria-hidden="true">
      <p>{title}</p>
      {rows.map((r, i) => (
        <div key={i}>{r.color && <i data-shape={r.shape ?? "line"} style={{ color: r.color }} />}<span>{r.label}</span><b>{r.value}</b></div>
      ))}
    </div>
  );
}
// #endregion

// #region chartplot
/** Round ticks that hold lo to hi, at most five of them. Keeps zero in unless told not to. */
function chartScale(lo: number, hi: number, zero = true) {
  let min = zero ? Math.min(0, lo) : lo;
  let max = zero ? Math.max(0, hi) : hi;
  if (!(max > min)) { max += zero ? 1 : Math.abs(max) * 0.1 || 1; min -= zero ? 0 : Math.abs(min) * 0.1 || 1; }
  const power = 10 ** (Math.floor(Math.log10((max - min) / 4)));
  const step = [1, 2, 2.5, 5, 10, 20].map((n) => n * power).find((s) => Math.ceil(max / s - 1e-9) - Math.floor(min / s + 1e-9) <= 4) ?? 25 * power;
  const from = Math.floor(min / step + 1e-9);
  const to = Math.ceil(max / step - 1e-9);
  const ticks = Array.from({ length: to - from + 1 }, (_, i) => +((from + i) * step).toPrecision(12));
  /** Distance from the top in percent */
  const y = (n: number) => 100 - ((n / step - from) / (to - from)) * 100;
  return { ticks, y };
}

/** Which point is being read, by pointer, touch or arrow keys. */
function useReader({ count, band, value, onChange }: { count: number; band?: boolean; value?: number | null; onChange?: (i: number | null) => void }) {
  const [inner, setInner] = React.useState<number | null>(null);
  const [keyed, setKeyed] = React.useState(false);
  const pressed = React.useRef(false);
  const held = value === undefined ? inner : value;
  const at = held !== null && held >= 0 && held < count ? held : null;
  const set = (next: number | null, byKey = false) => {
    setKeyed(byKey);
    if (next === at) return;
    setInner(next);
    onChange?.(next);
  };
  const point = (e: React.PointerEvent<HTMLElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    const part = (e.clientX - box.left) / (box.width || 1);
    set(Math.max(0, Math.min(count - 1, band ? Math.floor(part * count) : Math.round(part * (count - 1)))));
  };
  const bind = count === 0 ? {} : {
    tabIndex: 0,
    onPointerDown: (e: React.PointerEvent<HTMLElement>) => { pressed.current = true; point(e); },
    onPointerMove: point,
    onPointerLeave: (e: React.PointerEvent<HTMLElement>) => { pressed.current = false; if (e.pointerType !== "touch") set(null); },
    onFocus: (e: React.FocusEvent) => { if (e.target === e.currentTarget && !pressed.current) set(at ?? count - 1, true); pressed.current = false; },
    onBlur: () => set(null),
    onKeyDown: (e: React.KeyboardEvent) => {
      if (e.target !== e.currentTarget || e.metaKey || e.ctrlKey || e.altKey) return;
      const to: Record<string, number> = { ArrowLeft: Math.max(0, (at ?? count) - 1), ArrowRight: Math.min(count - 1, (at ?? -1) + 1), Home: 0, End: count - 1 };
      if (e.key === "Escape" && at !== null) { e.preventDefault(); e.stopPropagation(); set(null); }
      else if (e.key in to) { e.preventDefault(); set(to[e.key], true); }
    },
  };
  return { at, keyed, bind };
}

/** Value axis, hairline grid, the marks and the labels under them. */
function ChartPlot({ name, height, scale, format, under = [], reader, say, children }: {
  name: string; height: number; scale?: ReturnType<typeof chartScale>; format?: (n: number) => string;
  under?: { at: number; text: React.ReactNode }[]; reader?: ReturnType<typeof useReader>; say?: string; children?: React.ReactNode;
}) {
  return (
    <div className="ami-plot">
      <ChartStyle />
      {scale && format && <div className="ami-plot__y" style={{ height }} aria-hidden="true">{scale.ticks.map((t) => <span key={t} style={{ top: `${scale.y(t)}%` }}>{format(t)}</span>)}</div>}
      <div className="ami-plot__area" style={{ height }} role="group" aria-label={name} {...reader?.bind}>
        {scale && format && scale.ticks.map((t) => <hr key={t} aria-hidden="true" data-zero={t === 0 || undefined} style={{ top: `${scale.y(t)}%` }} />)}
        {children}
        {reader && <span className="ami-sr" aria-live="polite">{reader.keyed && reader.at !== null ? say : ""}</span>}
      </div>
      {under.length > 0 && (
        <div className="ami-plot__x" aria-hidden="true">
          {under.map((u, i) => i === 0 || i === under.length - 1
            // Centred on its mark where there is room, else flush with the plot's edge
            ? <span key={i} data-edge="" style={{ [u.at > 0.5 ? "right" : "left"]: 0, width: `${2 * Math.min(u.at, 1 - u.at) * 100}%` }}>{u.text}</span>
            : <span key={i} style={{ left: `${u.at * 100}%` }}>{u.text}</span>)}
        </div>
      )}
    </div>
  );
}
// #endregion

// #region chartvalues
/** Every number as a table, for screen readers. */
function ChartValues({ caption, head, rows }: { caption: string; head: string[]; rows: Array<Array<React.ReactNode>> }) {
  return (
    <div className="ami-sr">
      <table>
        <caption>{caption}</caption>
        <thead><tr>{head.map((h, i) => <th key={i} scope="col">{h}</th>)}</tr></thead>
        <tbody>{rows.map((r, i) => <tr key={i}>{r.map((c, j) => (j ? <td key={j}>{c}</td> : <th key={j} scope="row">{c}</th>))}</tr>)}</tbody>
      </table>
    </div>
  );
}
// #endregion

// #region chartline
/** An SVG path through the values, broken where one is missing. x and y in percent. */
function chartLine(values: Array<number | null | undefined>, x: (i: number) => number, y: (n: number) => number) {
  let pen = false;
  return values.map((v, i) => {
    if (!real(v)) { pen = false; return ""; }
    const point = `${pen ? "L" : "M"}${+x(i).toFixed(3)} ${+y(v).toFixed(3)}`;
    const alone = !pen && !real(values[i + 1]);
    pen = true;
    return alone ? `${point}h0.01` : point;
  }).join("");
}
// #endregion

// #region chartglide
/** Eases chart lines (or rows of bars) to their new places, also between ranges of different length. Values in percent. */
function useGlide(to: Array<Array<number | null>>, ms = 500) {
  // The old shape, read at as many points as the new one has
  const fit = (from: typeof to) => to.map((line, s) => line.map((v, i) => {
    const old = (from[s] ?? []).filter(real);
    if (v === null || !old.length) return v;
    const at = line.length > 1 ? (i / (line.length - 1)) * (old.length - 1) : 0;
    const low = old[Math.floor(at)];
    return low + (old[Math.ceil(at)] - low) * (at % 1);
  }));
  const key = JSON.stringify(to);
  const [now, setNow] = React.useState({ key, lines: to });
  const last = React.useRef(to);
  React.useEffect(() => {
    const from = fit(last.current);
    const show = (lines: typeof to) => { last.current = lines; setNow({ key, lines }); };
    const quiet = !window.matchMedia || window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (quiet || JSON.stringify(from) === key) return show(to);
    let frame = 0;
    const start = performance.now();
    const step = (time: number) => {
      const t = Math.min(1, Math.max(0, (time - start) / ms));
      const eased = 1 - (1 - t) ** 3;
      show(t === 1 ? to : to.map((line, s) => line.map((v, i) => { const a = from[s][i]; return v === null || a === null ? v : a + (v - a) * eased; })));
      if (t < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `key` stands for `to`
  }, [key, ms]);
  // Right after new data comes in, still the old shape
  const lines = now.key === key ? now.lines : fit(now.lines);
  return { lines, easing: JSON.stringify(lines) !== key };
}
// #endregion

// #region chartlegend
function ChartLegend({ items }: { items: ChartKey[] }) {
  return (
    <ul className="ami-legend">
      {items.map((it, i) => <li key={i}><i data-shape={it.shape ?? "line"} style={{ color: it.color }} />{it.label}</li>)}
    </ul>
  );
}
// #endregion

// #region dictation
type HeardWords = ArrayLike<{ transcript: string }> & { isFinal?: boolean };
type Recognizer = {
  lang: string; continuous: boolean; interimResults: boolean; start: () => void; stop: () => void; abort: () => void;
  onresult: ((e: { results: ArrayLike<HeardWords> }) => void) | null; onerror: ((e: { error: string }) => void) | null; onend: (() => void) | null;
};

/** Puts a space between typed and spoken text where one is missing. */
const joinHeard = (typed: string, heard: string) => (typed && !/\s$/.test(typed) ? `${typed} ${heard}` : typed + heard);

/**
 * Speech to text where the browser has it; `ready` stays false everywhere else.
 * `onHeard` gets everything heard so far and how much of its end may still change.
 * `onDone` runs when listening ended by itself or by `stop`, not after `cancel` or an error.
 */
function useDictation({ continuous = false, onHeard, onDone }: { continuous?: boolean; onHeard: (heard: string, unsure: number) => void; onDone?: () => void }) {
  const [ready, setReady] = React.useState(false);
  const [on, setOn] = React.useState(false);
  const [error, setError] = React.useState("");
  const current = React.useRef<Recognizer | null>(null);
  const handlers = React.useRef({ onHeard, onDone });
  React.useEffect(() => { handlers.current = { onHeard, onDone }; });
  const find = () => {
    const w = window as unknown as Record<string, (new () => Recognizer) | undefined>;
    return w.SpeechRecognition ?? w.webkitSpeechRecognition;
  };
  const drop = () => {
    const r = current.current;
    current.current = null;
    if (r) { r.onresult = r.onerror = r.onend = null; r.abort(); }
  };
  React.useEffect(() => { setReady(!!find()); return drop; }, []);
  const start = () => {
    const Recognition = find();
    if (!Recognition || current.current) return;
    const r = new Recognition();
    let failed = false;
    r.lang = document.documentElement.lang || navigator.language;
    r.continuous = continuous;
    r.interimResults = true;
    r.onresult = (e) => {
      const parts = Array.from(e.results);
      const text = (list: HeardWords[]) => list.map((p) => p[0].transcript).join("");
      handlers.current.onHeard(text(parts), text(parts.filter((p) => !p.isFinal)).length);
    };
    r.onerror = (e) => {
      failed = true;
      if (e.error === "not-allowed" || e.error === "service-not-allowed") setError("The microphone is blocked. Allow it in your browser.");
      else if (e.error === "no-speech") setError("Nothing was heard. Try again or type.");
      else if (e.error !== "aborted") setError("Dictation stopped working. Try again or type.");
    };
    r.onend = () => { current.current = null; setOn(false); if (!failed) handlers.current.onDone?.(); };
    current.current = r;
    setError("");
    try { r.start(); setOn(true); } catch { drop(); setError("Dictation could not start. Try again or type."); }
  };
  return { ready, on, error, start, stop: () => current.current?.stop(), cancel: () => { drop(); setOn(false); } };
}
// #endregion

// #region refs
/** One ref for two owners. */
function useBothRefs(own: React.RefObject<HTMLElement | null>, theirs: React.Ref<HTMLElement> | undefined) {
  return React.useCallback((node: HTMLElement | null) => {
    own.current = node;
    const clean = typeof theirs === "function" ? theirs(node) : undefined;
    if (theirs && typeof theirs === "object") theirs.current = node;
    return () => {
      own.current = null;
      if (typeof clean === "function") clean();
      else if (typeof theirs === "function") theirs(null);
      else if (theirs) theirs.current = null;
    };
  }, [own, theirs]);
}
// #endregion

// #region child
type ChildProps = React.HTMLAttributes<HTMLElement> & { ref?: React.Ref<HTMLElement> };

/** The child's own handler first; if it calls preventDefault, ours stays out of it. */
const after = <E extends React.SyntheticEvent>(theirs: ((e: E) => void) | undefined, ours: (e: E) => void) => (e: E) => {
  theirs?.(e);
  if (!e.defaultPrevented) ours(e);
};
// #endregion

// #region stay
/** True while open and for `ms` after, so an overlay can leave with motion. */
function useStay(open: boolean, ms = 130) {
  const [held, setHeld] = React.useState(open);
  React.useLayoutEffect(() => {
    if (open) return setHeld(true);
    if (!window.matchMedia || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return setHeld(false);
    const timer = setTimeout(() => setHeld(false), ms);
    return () => clearTimeout(timer);
  }, [open, ms]);
  return open || held;
}
// #endregion

// #region layer
/**
 * Closing for anything that opens on top. Every open layer carries a rising number in the page, so
 * Escape reaches the newest one only, across components. Focus inside goes back to where it came from.
 */
function useLayer({ open, panel, trigger, back = trigger, onClose, modal = false }: {
  open: boolean; panel: React.RefObject<HTMLElement | null>; trigger: () => HTMLElement | null | undefined;
  /** Gets the focus back, when that isn't the trigger */ back?: () => HTMLElement | null | undefined;
  onClose: (why: "escape" | "press" | "focus") => void; /** Only Escape closes it */ modal?: boolean;
}) {
  const now = React.useRef({ trigger, back, onClose });
  React.useLayoutEffect(() => { now.current = { trigger, back, onClose }; });
  React.useLayoutEffect(() => {
    const el = panel.current;
    if (!open || !el) return;
    const layers = () => [...document.querySelectorAll<HTMLElement>("[data-ami-layer]")];
    const level = 1 + Math.max(0, ...layers().map((n) => Number(n.dataset.amiLayer)));
    el.dataset.amiLayer = `${level}`;
    const above = () => layers().filter((n) => n !== el && !n.contains(el) && (el.contains(n) || Number(n.dataset.amiLayer) > level));
    const ours = (t: EventTarget | null) => t instanceof Node && [el, now.current.trigger(), ...above()].some((n) => n?.contains(t));
    const key = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || e.defaultPrevented || e.isComposing || above().length) return;
      e.preventDefault();
      now.current.onClose("escape");
    };
    const press = (e: Event) => { if (!ours(e.target)) now.current.onClose("press"); };
    const focus = (e: Event) => { if (!ours(e.target)) now.current.onClose("focus"); };
    document.addEventListener("keydown", key);
    if (!modal) document.addEventListener("pointerdown", press, true);
    if (!modal) document.addEventListener("focusin", focus);
    return () => {
      document.removeEventListener("keydown", key);
      document.removeEventListener("pointerdown", press, true);
      document.removeEventListener("focusin", focus);
      delete el.dataset.amiLayer;
      if (!el.contains(document.activeElement)) return;
      const to = now.current.back();
      const home = () => { if (to?.isConnected) to.focus({ preventScroll: true }); };
      home();
      // A press outside, or React putting the focus back, may still leave it on the bare page
      setTimeout(() => { if (document.activeElement === document.body) home(); });
    };
  }, [open, panel, modal]);
}
// #endregion

// #region float
type FloatSide = "top" | "bottom" | "left" | "right";
type FloatAlign = "start" | "center" | "end";
type FloatBox = Pick<DOMRect, "left" | "top" | "right" | "bottom">;

/** Where a w by h panel goes: the wanted side, else the roomier one, always 8px inside the view. */
function placeFloat(a: FloatBox, w: number, h: number, view: { w: number; h: number }, side: FloatSide, align: FloatAlign, gap: number) {
  const edge = 8;
  const room = { top: a.top - gap - edge, bottom: view.h - a.bottom - gap - edge, left: a.left - gap - edge, right: view.w - a.right - gap - edge };
  const other = { top: "bottom", bottom: "top", left: "right", right: "left" } as const;
  const beside = (s: FloatSide) => s === "left" || s === "right";
  let at = side;
  if (room[at] < (beside(at) ? w : h) && room[other[at]] > room[at]) at = other[at];
  if (beside(at) && room[at] < w) at = room.bottom >= h || room.bottom >= room.top ? "bottom" : "top";
  const inside = (n: number, size: number, limit: number) => Math.max(edge, Math.min(n, limit - edge - size));
  const along = (from: number, to: number, size: number, limit: number) => {
    const spots = { start: from, center: (from + to - size) / 2, end: to - size };
    const fits = (n: number) => n >= edge && n + size <= limit - edge;
    const turned = align === "start" ? spots.end : spots.start;
    return inside(align !== "center" && !fits(spots[align]) && fits(turned) ? turned : spots[align], size, limit);
  };
  // Beside something, or at a bare point, it may slide along it and use the whole height
  const free = beside(at) || (a.top === a.bottom && a.left === a.right);
  const max = free ? view.h - 2 * edge : Math.max(room[at], Math.min(160, view.h - 2 * edge));
  const tall = Math.min(h, max);
  const x = at === "right" ? a.right + gap : at === "left" ? a.left - gap - w : along(a.left, a.right, w, view.w);
  const y = at === "bottom" ? a.bottom + gap : at === "top" ? a.top - gap - tall : along(a.top, a.bottom, tall, view.h);
  return { side: at, x: Math.round(inside(x, w, view.w)), y: Math.round(inside(y, tall, view.h)), max };
}

/** Lifts `panel` into the top layer and keeps it at its anchor while the page scrolls or either changes size. */
function useFloat({ shown, panel, anchor, side, align, gap }: {
  shown: boolean; panel: React.RefObject<HTMLElement | null>; anchor: () => Element | FloatBox | null | undefined; side: FloatSide; align: FloatAlign; gap: number;
}) {
  const find = React.useRef(anchor);
  React.useLayoutEffect(() => { find.current = anchor; });
  React.useLayoutEffect(() => {
    const el = panel.current;
    if (!shown || !el) return;
    // Without the popover API (old browsers, jsdom) it is a plain fixed box
    if (!el.showPopover) el.style.display = "block";
    else try { el.showPopover(); } catch { /* already up */ }
    const place = () => {
      const to = find.current();
      if (!to) return;
      const a = to instanceof Element ? to.getBoundingClientRect() : to;
      const rtl = getComputedStyle(to instanceof Element ? to : el).direction === "rtl" && side !== "left" && side !== "right";
      const line = rtl && align !== "center" ? (align === "start" ? "end" : "start") : align;
      const { clientWidth: w, clientHeight: h } = document.documentElement;
      const at = placeFloat(a, el.offsetWidth, el.scrollHeight + el.offsetHeight - el.clientHeight, { w, h }, side, line, gap);
      el.dataset.side = at.side;
      Object.assign(el.style, {
        left: `${at.x}px`, top: `${at.y}px`, maxHeight: `${at.max}px`,
        // Grows out of the middle of what it belongs to
        transformOrigin: `${Math.max(0, Math.min(el.offsetWidth, (a.left + a.right) / 2 - at.x))}px ${at.side === "top" ? "100%" : at.side === "bottom" ? "0" : `${Math.max(0, (a.top + a.bottom) / 2 - at.y)}px`}`,
      });
    };
    place();
    const watch = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(place);
    const to = find.current();
    if (to instanceof Element) watch?.observe(to);
    watch?.observe(el);
    window.addEventListener("scroll", place, { capture: true, passive: true });
    window.addEventListener("resize", place);
    return () => {
      watch?.disconnect();
      window.removeEventListener("scroll", place, true);
      window.removeEventListener("resize", place);
    };
  }, [shown, panel, side, align, gap]);
}

const floatCss = `
.ami-float { position: fixed; inset: auto; display: block; width: max-content; max-width: min(320px, calc(100vw - 16px)); height: auto; margin: 0; padding: 0; overflow: hidden auto; overscroll-behavior: contain; font-weight: 400; letter-spacing: normal; text-align: start; white-space: normal; cursor: default; animation: ami-float-in 180ms var(--ease) backwards; }
.ami-float[data-side="bottom"] { --dy: -4px; }
.ami-float[data-side="top"] { --dy: 4px; }
.ami-float[data-side="right"] { --dx: -4px; }
.ami-float[data-side="left"] { --dx: 4px; }
.ami-float[data-leaving] { pointer-events: none; animation: ami-float-out 120ms ease-in forwards; }
@keyframes ami-float-in { from { opacity: 0; transform: translate(var(--dx, 0), var(--dy, 0)) scale(0.96); } }
@keyframes ami-float-out { to { opacity: 0; transform: scale(0.98); } }
@media (prefers-reduced-motion: reduce) { .ami-float { animation: none !important; } }
`;
const FLOAT = "ami-float-1";

function FloatStyle() {
  return <style href={FLOAT} precedence="ami-base">{floatCss}</style>;
}
// #endregion

// #region menu
type MenuItem = {
  label: string;
  description?: string;
  /** A 16px glyph before the label */
  icon?: React.ReactNode;
  /** A mark in its own colours in place of the icon */
  logo?: React.ReactNode;
  /** Makes the item a choice with a check; leave it out for a plain action */
  checked?: boolean;
  /** One of a set, or on and off on its own */
  type?: "radio" | "checkbox";
  danger?: boolean;
  /** Only shown, e.g. "⌘R"; wire the keys up yourself */
  shortcut?: string;
  /** A hairline above, to start a group */
  divider?: boolean;
  disabled?: boolean;
  /** The menu stays open after the pick */
  keepOpen?: boolean;
  submenu?: MenuItem[];
  /** Makes the item a link */
  href?: string;
  onSelect?: (event: React.MouseEvent<HTMLElement>) => void;
};

type MenuPanelProps = {
  items: MenuItem[]; id: string; anchor: () => Element | FloatBox | null | undefined; side: FloatSide; align: FloatAlign; gap: number;
  /** What gets the focus on opening; "none" leaves it where it is */
  start: "first" | "last" | "menu" | "none";
  onPick: (item: MenuItem, event: React.MouseEvent<HTMLElement>) => void; onBack: () => void; onTab: () => void; onEnter?: () => void;
  panel?: React.RefObject<HTMLDivElement | null>; sub?: boolean; leaving?: boolean; title?: string; header?: React.ReactNode; empty?: React.ReactNode;
  label?: string; labelledBy?: string; width?: number | string; className?: string; style?: React.CSSProperties;
};

/** The menu itself: one highlight that glides, roving focus, type-ahead and submenus. */
function MenuPanel({ items, id, anchor, side, align, gap, start, onPick, onBack, onTab, onEnter, panel, sub = false, leaving = false, title, header, empty, label, labelledBy, width, className, style }: MenuPanelProps) {
  const own = React.useRef<HTMLDivElement>(null);
  const root = panel ?? own;
  const rows = React.useRef<Array<HTMLElement | null>>([]);
  const bar = React.useRef<HTMLElement>(null);
  const aim = React.useRef({ x: 0, timer: 0 });
  const typed = React.useRef({ text: "", at: 0 });
  const [at, setAt] = React.useState<number | null>(null);
  const [keyed, setKeyed] = React.useState(false);
  const [open, setOpen] = React.useState<{ i: number; keyed: boolean } | null>(null);
  const can = items.flatMap((it, i) => (it.disabled ? [] : [i]));
  const slots = items.some((it) => it.icon || it.logo);
  useFloat({ shown: true, panel: root, anchor, side, align, gap });

  const go = (i: number | undefined, byKey = true) => {
    if (i === undefined) return;
    setAt(i);
    setKeyed(byKey);
    rows.current[i]?.focus({ preventScroll: !byKey });
  };
  React.useLayoutEffect(() => {
    if (leaving || start === "none") return;
    if (start === "menu" || !can.length) root.current?.focus({ preventScroll: true });
    else go(start === "last" ? can[can.length - 1] : can.find((i) => items[i].checked && items[i].type !== "checkbox") ?? can[0]);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only when it opens
  }, [leaving]);
  React.useEffect(() => () => clearTimeout(aim.current.timer), []);
  // The highlight appears in place and glides from there
  React.useLayoutEffect(() => {
    const el = bar.current;
    const row = at === null ? null : rows.current[at];
    if (!el) return;
    if (!row) return el.removeAttribute("data-on");
    const fresh = !el.hasAttribute("data-on");
    if (fresh) el.style.transition = "none";
    el.style.transform = `translateY(${row.offsetTop}px)`;
    el.style.height = `${row.offsetHeight}px`;
    el.toggleAttribute("data-danger", !!items[at!]?.danger);
    if (fresh) { void el.offsetWidth; el.style.transition = ""; }
    el.setAttribute("data-on", "");
  });

  const hover = (e: React.PointerEvent, i: number) => {
    if (e.pointerType === "touch") return;
    const moved = e.clientX - aim.current.x;
    aim.current.x = e.clientX;
    const row = items[i];
    if (at === i && (!row.submenu || open?.i === i)) return;
    clearTimeout(aim.current.timer);
    const land = () => {
      if (row.disabled) { setAt(null); setOpen(null); return root.current?.focus({ preventScroll: true }); }
      go(i, false);
      if (open?.i !== i) setOpen(null);
      if (row.submenu) aim.current.timer = window.setTimeout(() => setOpen({ i, keyed: false }), 90);
    };
    // On the way into an open submenu the pointer may cross other rows
    const beside = open && root.current?.querySelector('[role="menu"]')?.getBoundingClientRect().left;
    const toward = typeof beside === "number" && open?.i !== i && (beside > e.clientX ? moved > 0 : moved < 0);
    if (toward) aim.current.timer = window.setTimeout(land, 160);
    else land();
  };
  const leave = () => {
    clearTimeout(aim.current.timer);
    if (open) return;
    if (root.current?.contains(document.activeElement)) root.current.focus({ preventScroll: true });
    setAt(null);
  };
  const click = (e: React.MouseEvent<HTMLElement>, i: number) => {
    e.stopPropagation();
    if (items[i].disabled) return e.preventDefault();
    clearTimeout(aim.current.timer);
    if (items[i].submenu) { setAt(i); setOpen({ i, keyed: e.detail === 0 }); }
    else onPick(items[i], e);
  };
  const onKeyDown = (e: React.KeyboardEvent) => {
    // Keys pressed in a submenu are its own
    if ((e.target as HTMLElement).closest('[role="menu"]') !== root.current) return;
    if (e.key === "Tab") return onTab();
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const [into, out] = getComputedStyle(e.currentTarget).direction === "rtl" ? ["ArrowLeft", "ArrowRight"] : ["ArrowRight", "ArrowLeft"];
    const spot = at === null ? -1 : can.indexOf(at);
    const typing = Date.now() - typed.current.at < 600 && typed.current.text !== "";
    if (e.key === "ArrowDown") go(can[(spot + 1) % can.length]);
    else if (e.key === "ArrowUp") go(can[(spot <= 0 ? can.length : spot) - 1]);
    else if (e.key === "Home") go(can[0]);
    else if (e.key === "End") go(can[can.length - 1]);
    else if (e.key === "Escape" || (sub && e.key === out)) onBack();
    else if (e.key === into && at !== null && items[at]?.submenu) setOpen({ i: at, keyed: true });
    else if (e.key === "Enter" || (e.key === " " && !typing)) { if (!e.repeat && at !== null) rows.current[at]?.click(); }
    else if (e.key.length === 1) {
      const text = (typing ? typed.current.text : "") + e.key.toLowerCase();
      typed.current = { text, at: Date.now() };
      // The same letter again walks on through its items
      const same = [...text].every((c) => c === text[0]);
      const from = Math.max(0, spot) + (same && spot >= 0 ? 1 : 0);
      const find = same ? text[0] : text;
      go([...can.slice(from), ...can.slice(0, from)].find((i) => items[i].label.toLowerCase().startsWith(find)));
    } else return;
    e.preventDefault();
    e.stopPropagation();
  };

  const into = open ? items[open.i] : undefined;
  return (
    <div
      ref={root} id={id} popover="manual" role="menu" tabIndex={-1} className={cx("ami-pop ami-float ami-menu", className)} style={{ width, ...style }}
      aria-label={title ? undefined : label} aria-labelledby={title ? `${id}-title` : label ? undefined : labelledBy}
      data-pointing={!keyed || undefined} data-leaving={leaving || undefined} inert={leaving} onKeyDown={onKeyDown} onPointerLeave={leave} onPointerEnter={onEnter}
    >
      <i ref={bar} className="ami-menu-bar" aria-hidden="true" />
      {header && <div className="ami-menu-header" role="presentation">{header}</div>}
      {title && <p id={`${id}-title`} className="ami-menu-title">{title}</p>}
      {!items.length && <p className="ami-menu-empty" role="menuitem" aria-disabled="true">{empty ?? "Nothing here yet"}</p>}
      {items.map((it, i) => {
        const Row = it.href !== undefined && !it.disabled ? "a" : "div";
        return (
          <React.Fragment key={i}>
            {it.divider && i > 0 && <hr />}
            <Row
              ref={(node: HTMLElement | null) => { rows.current[i] = node; }} href={Row === "a" ? it.href : undefined} tabIndex={-1} className="ami-menu-row"
              role={it.checked === undefined ? "menuitem" : it.type === "checkbox" ? "menuitemcheckbox" : "menuitemradio"} aria-checked={it.checked}
              aria-disabled={it.disabled || undefined} aria-haspopup={it.submenu ? "menu" : undefined} aria-expanded={it.submenu ? open?.i === i : undefined}
              aria-controls={open?.i === i ? `${id}-${i}` : undefined} data-danger={it.danger || undefined}
              onPointerMove={(e: React.PointerEvent) => hover(e, i)} onClick={(e: React.MouseEvent<HTMLElement>) => click(e, i)}
            >
              {slots && <span className="ami-menu-icon" aria-hidden="true">{it.logo ?? it.icon}</span>}
              <span className="ami-menu-label" title={it.label}>{it.label}{it.description && <small>{it.description}</small>}</span>
              {it.shortcut && <kbd>{it.shortcut}</kbd>}
              {it.checked !== undefined && <svg viewBox="0 0 16 16" aria-hidden="true">{it.checked && <path className="ami-draw" pathLength={1} d="M3 8.5 6.5 12 13 4.5" />}</svg>}
              {it.submenu && <svg viewBox="0 0 16 16" aria-hidden="true" data-more=""><path d="M6 4l4 4-4 4" /></svg>}
            </Row>
          </React.Fragment>
        );
      })}
      {open && into?.submenu && !leaving && (
        <MenuPanel
          key={open.i} sub items={into.submenu} id={`${id}-${open.i}`} label={into.label} side={typeof document !== "undefined" && document.dir === "rtl" ? "left" : "right"} align="start" gap={2} start={open.keyed ? "first" : "none"}
          anchor={() => {
            const row = rows.current[open.i]?.getBoundingClientRect();
            const box = root.current?.getBoundingClientRect();
            return row && box && { left: box.left, right: box.right, top: row.top - 5, bottom: row.bottom + 5 };
          }}
          onPick={onPick} onTab={onTab} onEnter={() => { clearTimeout(aim.current.timer); setAt(open.i); }}
          onBack={() => { setOpen(null); go(open.i); }}
        />
      )}
    </div>
  );
}

const menuCss = `
.ami-menu { min-width: 180px; padding: 4px; }
.ami-menu:focus-visible { outline: none; }
.ami-menu-bar { position: absolute; top: 0; left: 4px; right: 4px; border-radius: 8px; background: var(--fill); opacity: 0; transition: transform 160ms var(--ease), height 160ms var(--ease), background-color 160ms, opacity 120ms; }
.ami-menu-bar[data-on] { opacity: 1; }
.ami-menu-bar[data-danger] { background: color-mix(in srgb, var(--bad) 9%, var(--surface)); }
.ami-menu-header { position: relative; margin: -4px -4px 4px; padding: 10px 12px; border-bottom: 1px solid var(--line); }
.ami-menu-title { position: relative; padding: 6px 10px 4px; color: var(--muted); font-size: 12px; }
.ami-menu-empty { padding: 8px 10px; color: var(--muted); }
.ami-menu > hr { height: 1px; margin: 4px -4px; border: 0; background: var(--line); }
.ami-menu-row { position: relative; display: flex; align-items: center; gap: 8px; min-height: 32px; padding: 5px 10px; border-radius: 8px; color: var(--ink); text-decoration: none; outline-offset: -2px; cursor: pointer; user-select: none; -webkit-tap-highlight-color: transparent; }
.ami-menu[data-pointing] .ami-menu-row:focus-visible { outline: none; }
.ami-menu .ami-menu-row:focus-visible { outline-offset: -2px; }
.ami-menu-row[data-danger], .ami-menu-row[data-danger] .ami-menu-icon { color: var(--bad); }
.ami-menu-row[aria-disabled] { color: var(--muted); cursor: default; }
.ami-menu-row[aria-disabled] :is(.ami-menu-icon, kbd) { opacity: 0.55; }
.ami-menu-icon { flex: none; display: grid; place-items: center; width: 16px; height: 16px; color: var(--muted); }
.ami-menu-icon > svg { width: 16px; height: 16px; }
.ami-menu-label { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ami-menu-label > small { display: block; overflow: hidden; color: var(--muted); font-size: 12px; text-overflow: ellipsis; }
.ami-menu-row > kbd { flex: none; margin-left: 12px; color: var(--muted); font-family: inherit; font-size: 12px; }
.ami-menu-row > svg { flex: none; width: 14px; height: 14px; margin-left: 6px; fill: none; stroke: currentColor; stroke-width: 1.6; stroke-linecap: round; stroke-linejoin: round; }
.ami-menu-row > svg > .ami-draw { animation-duration: 280ms; }
.ami-menu-row > svg[data-more] { margin-right: -3px; color: var(--muted); }
:dir(rtl) > .ami-menu-row > svg[data-more] { transform: scaleX(-1); }
@media (pointer: coarse) { .ami-menu-row { min-height: 40px; } }
`;
const MENU = "ami-menu-1";

function MenuStyle() {
  return <style href={MENU} precedence="ami-base">{menuCss}</style>;
}
// #endregion

// #region leave
/**
 * Leaves a copy of `el` behind that animates out; the real one is already gone. The copy catches
 * clicks, so none lands on what comes up underneath before it can be seen.
 */
function leave(el: HTMLElement | null | undefined, host: HTMLElement | null, frames: Keyframe[], ms: number, change?: (copy: HTMLElement) => void) {
  if (!el?.animate || !host || !window.matchMedia || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const from = el.getBoundingClientRect();
  const box = host.getBoundingClientRect();
  const copy = el.cloneNode(true) as HTMLElement;
  for (const n of [copy, ...copy.querySelectorAll<HTMLElement>("*")]) {
    for (const name of ["id", "name", "data-act", "data-entry", "data-flag", "data-flip"]) n.removeAttribute(name);
    if (n.matches("button, input, textarea, [tabindex]")) n.tabIndex = -1;
  }
  copy.setAttribute("aria-hidden", "true");
  Object.assign(copy.style, {
    position: "absolute", zIndex: "3", margin: "0", width: `${from.width}px`, height: `${from.height}px`,
    left: `${from.left - box.left - host.clientLeft + host.scrollLeft}px`, top: `${from.top - box.top - host.clientTop + host.scrollTop}px`,
  });
  change?.(copy);
  host.append(copy);
  copy.getAnimations({ subtree: true }).forEach((a) => a.cancel());
  copy.animate(frames, { duration: ms, easing: "ease-in" }).onfinish = () => copy.remove();
}
// #endregion

// #region leaving
/**
 * The given items, plus the ones just taken out: those stay where they were for `ms`, so they can leave.
 * `late` names what arrived after the first render, and `turn` counts how often leavers were cleared.
 */
function useLeaving<T extends { id: string }>(items: T[], ms = 320) {
  const [shown, setShown] = React.useState({ list: items, late: [] as string[], turn: 0 });
  const here = new Set(items.map((x) => x.id));
  let list = [...items];
  shown.list.forEach((old, i) => {
    if (!here.has(old.id)) list.splice(i ? list.findIndex((x) => x.id === shown.list[i - 1].id) + 1 : 0, 0, old);
  });
  if (list.length > items.length && (!window.matchMedia || window.matchMedia("(prefers-reduced-motion: reduce)").matches)) list = items;
  if (list.length !== shown.list.length || list.some((x, i) => x !== shown.list[i])) {
    const before = new Set(shown.list.map((x) => x.id));
    const late = list.map((x) => x.id).filter((id) => !before.has(id) || shown.late.includes(id));
    setShown({ list, late, turn: shown.turn });
  }
  const gone = list.map((x) => x.id).filter((id) => !here.has(id));
  const key = gone.join("\n");
  React.useEffect(() => {
    if (!key) return;
    const ids = key.split("\n");
    const timer = setTimeout(() => setShown((s) => ({
      list: s.list.filter((x) => !ids.includes(x.id)), late: s.late.filter((id) => !ids.includes(id)), turn: s.turn + 1,
    })), ms);
    return () => clearTimeout(timer);
  }, [key, ms]);
  return { list, gone, late: shown.late, turn: shown.turn };
}
// #endregion

// #region tick
const tick = (ms: number) => {
  const s = +(ms / 1000).toFixed(1);
  return s < 60 ? `${s}s` : s < 3600 ? `${Math.floor(s / 60)}m${s % 60 ? ` ${s % 60}s` : ""}` : `${+(s / 3600).toFixed(1)}h`;
};
// #endregion
