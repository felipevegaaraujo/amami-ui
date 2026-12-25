"use client";

import * as React from "react";

/*
 * Blocked on You: a day of agent work in lanes, with every stretch an agent stood still
 * because it needed you. Open one to see the question. Self-contained; MIT, amami-ui.
 */

export type BlockedAgent = { id: string; name: string; color?: string };
export type BlockedSpan = {
  id: string;
  agent: string;
  kind: "work" | "wait";
  title: string;
  start: number | Date;
  /** Left out while it runs or waits */
  end?: number | Date;
  /** The full question behind a wait */
  ask?: string;
};

export type BlockedOnYouProps = {
  agents: BlockedAgent[];
  spans: BlockedSpan[];
  /** Approve an open wait. Return a promise to lock it until it settles; a rejection keeps it waiting */
  onResolve?: (span: BlockedSpan) => void | Promise<unknown>;
  now?: number | Date;
  from?: number | Date;
  to?: number | Date;
  formatTime?: (t: number) => string;
  title?: string;
  className?: string;
};

/* amami:shared core mark clock width panel icon act firm keep motion seen flip morph */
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

/** For buttons that decide: the second click of a double click and a held Enter don't count. */
const firm = (act: () => void) => ({
  onClick: (e: React.MouseEvent) => { if (e.detail < 2) act(); },
  onKeyDown: (e: React.KeyboardEvent) => { if (e.repeat && e.key === "Enter") e.preventDefault(); },
});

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
/* amami:end */

const MIN = 60_000;
const STEPS = [1, 2, 5, 10, 15, 30, 60, 120, 180, 360, 720, 1440, 2880, 10080].map((m) => m * MIN);
/** 40s, 18m, 1h 56m */
const lasted = (ms: number) => {
  const m = Math.floor(ms / MIN);
  return m < 1 ? `${Math.max(0, Math.floor(ms / 1000))}s` : m < 60 ? `${m}m` : `${Math.floor(m / 60)}h ${m % 60}m`;
};
const hhmm = (t: number) => { const d = new Date(t); return `${d.getHours()}:${String(d.getMinutes()).padStart(2, "0")}`; };

type Bar = { span: BlockedSpan; start: number; end: number; open: boolean };

export function BlockedOnYou({
  agents, spans, onResolve, now, from, to, formatTime = hhmm, title = "Blocked on you", className,
}: BlockedOnYouProps) {
  const id = React.useId();
  const track = React.useRef<HTMLDivElement>(null);
  const list = React.useRef<HTMLUListElement>(null);
  const root = React.useRef<HTMLElement>(null);
  const width = useWidth(track);
  useSeen(root);
  useMorph(list);
  useFlip(list);
  const [openId, setOpenId] = React.useState<string | null>(null);
  // Answers the props don't show yet
  const [answered, setAnswered] = React.useState<Record<string, number>>({});
  const { busy, failed, run } = useAct();
  const clock = useClock(now === undefined);
  const time = now === undefined ? clock : +now;

  const bars: Bar[] = spans.flatMap((span) => {
    const start = +span.start;
    if (!agents.some((a) => a.id === span.agent) || !Number.isFinite(start) || start > time) return [];
    const given = span.end === undefined ? answered[span.id] : +span.end;
    const done = given !== undefined && Number.isFinite(given);
    return [{ span, start, end: Math.max(start, Math.min(done ? given : time, time)), open: !done }];
  });
  // The first bars enter one after another, later ones at once
  const entered = React.useRef(new Set(spans.map((s) => s.id)));
  const waits = bars.filter((b) => b.span.kind === "wait");
  const open = waits.filter((b) => b.open).length;
  const total = (list: Bar[]) => list.reduce((n, b) => n + b.end - b.start, 0);

  const first = from !== undefined && Number.isFinite(+from) ? +from : Math.min(time, ...bars.map((b) => b.start));
  const last = Math.max(first + 5 * MIN, to !== undefined && Number.isFinite(+to) ? +to : time + (time - first) * 0.04);
  const range = last - first;
  const pct = (t: number) => (Math.min(Math.max(t - first, 0), range) / range) * 100;
  const step = STEPS.find((s) => range / s <= Math.max(2, Math.floor((width || 640) / 90))) ?? Math.ceil(range / 5 / (1440 * MIN)) * 1440 * MIN;
  const midnight = new Date(first).setHours(0, 0, 0, 0);
  const ticks: number[] = [];
  for (let t = midnight + Math.ceil((first - midnight) / step) * step; t <= last; t += step) ticks.push(t);

  const waitButton = (key: string | null) => [...(list.current?.querySelectorAll<HTMLElement>("[data-wait]") ?? [])].find((n) => n.dataset.wait === key);
  const keep = useKeepFocus(() => list.current?.querySelector<HTMLElement>("[data-close]") ?? waitButton(openId));
  const close = () => {
    setOpenId(null);
    waitButton(openId)?.focus();
  };
  const resolve = (bar: Bar) =>
    void run(bar.span.id, () => onResolve?.(bar.span), () => setAnswered((a) => ({ ...a, [bar.span.id]: now === undefined ? Date.now() : +now })));

  const renderCard = (bar: Bar, name: string) => {
    const locked = busy === bar.span.id;
    return (
      <div
        id={`${id}-card`} role="dialog" aria-labelledby={`${id}-ask`} className="ami-blocked__card ami-pop-in" aria-busy={locked || undefined}
        onKeyDown={(e) => { if (e.key === "Escape") { e.preventDefault(); close(); } }}
      >
        <div className="ami-blocked__top">
          <Mark state={bar.open ? "waiting" : "done"} />
          <h4 id={`${id}-ask`}>{bar.span.title}</h4>
          <button type="button" data-close autoFocus={!(bar.open && onResolve)} aria-label="Close" onClick={close}><Icon name="x" size={14} /></button>
        </div>
        {bar.span.ask && <p>{bar.span.ask}</p>}
        <dl suppressHydrationWarning>
          <div><dt>Agent</dt><dd>{name}</dd></div>
          <div><dt>Asked</dt><dd>{formatTime(bar.start)}</dd></div>
          <div><dt>{bar.open ? "Waiting for" : "Waited"}</dt><dd>{lasted(bar.end - bar.start)}</dd></div>
          {!bar.open && <div><dt>Answered</dt><dd>{formatTime(bar.end)}</dd></div>}
        </dl>
        {failed === bar.span.id && <p className="ami-blocked__error" role="alert">That didn't go through. {name} is still waiting, so try again.</p>}
        {bar.open && onResolve && (
          <button type="button" className="ami-btn" data-kind="primary" autoFocus aria-disabled={busy !== null} {...firm(() => resolve(bar))}>
            {locked && <Mark state="running" />}Approve
          </button>
        )}
      </div>
    );
  };

  return (
    <section ref={root} className={cx("ami ami-panel ami-blocked", className)} aria-label={title} {...keep}>
      <Base />
      <PanelStyle />
      <MotionStyle />
      <style href="ami-blocked-2" precedence="ami">{css}</style>
      <header className="ami-head">
        <h3>{title}</h3>
        <span className="ami-blocked__now" role="status"><Mark state={open ? "waiting" : "done"} />{open ? `${open} waiting now` : "Nothing waits"}</span>
        {waits.length > 0 && <span className="ami-head__end ami-blocked__sum" suppressHydrationWarning>{lasted(total(waits))} lost to {waits.length} {waits.length === 1 ? "wait" : "waits"}</span>}
      </header>
      {agents.length ? (
        <div className="ami-blocked__body">
          <div className="ami-blocked__axis" aria-hidden="true">
            <div ref={track} className="ami-blocked__measure" />
            {ticks.map((t) => <span key={t} style={{ left: `${pct(t)}%` }} data-edge={pct(t) > 97 ? "end" : pct(t) < 4 ? "start" : undefined} suppressHydrationWarning>{formatTime(t)}</span>)}
          </div>
          <ul ref={list}>
            {agents.map((agent) => {
              const lane = bars.filter((b) => b.span.agent === agent.id);
              const lost = total(lane.filter((b) => b.span.kind === "wait"));
              const picked = lane.find((b) => b.span.id === openId && b.span.kind === "wait");
              return (
                <li key={agent.id} data-flip={agent.id}>
                  <div className="ami-blocked__name">
                    <b title={agent.name}>{agent.name}</b>
                    <span suppressHydrationWarning>{lost ? `waited ${lasted(lost)}` : lane.length ? "never waited" : "no work yet"}</span>
                  </div>
                  <div className="ami-blocked__lane">
                    {ticks.map((t) => <i key={t} style={{ left: `${pct(t)}%` }} suppressHydrationWarning />)}
                    {lane.map((b, i) => {
                      const from = pct(b.start);
                      const size = pct(b.end) - from;
                      const px = (size / 100) * width;
                      const place = { left: `${from}%`, width: `${size}%`, "--i": entered.current.has(b.span.id) ? i * 4 : 0 } as React.CSSProperties;
                      const long = lasted(b.end - b.start);
                      if (b.span.kind === "work") {
                        return (
                          <span key={b.span.id} className="ami-blocked__work ami-grow-x" data-open={b.open || undefined} style={{ ...place, ...(agent.color && { borderColor: agent.color }) }} title={b.span.title} suppressHydrationWarning>
                            <span className={px > 56 ? (b.open ? "ami-shimmer" : undefined) : "ami-sr"}>{b.span.title}</span>
                          </span>
                        );
                      }
                      return (
                        <button
                          key={b.span.id} type="button" className="ami-blocked__wait ami-grow-x" data-wait={b.span.id} data-open={b.open || undefined} style={place} suppressHydrationWarning
                          aria-expanded={openId === b.span.id} aria-controls={openId === b.span.id ? `${id}-card` : undefined} title={b.span.title}
                          aria-label={`${long}, ${agent.name} ${b.open ? "is waiting" : "waited"}: ${b.span.title}`}
                          onClick={() => setOpenId(openId === b.span.id ? null : b.span.id)}
                        >
                          <i aria-hidden="true" />
                          {px > 46 && <span suppressHydrationWarning>{long}</span>}
                        </button>
                      );
                    })}
                    <i className="ami-blocked__line" style={{ left: `${pct(time)}%` }} suppressHydrationWarning />
                  </div>
                  {picked && renderCard(picked, agent.name)}
                </li>
              );
            })}
          </ul>
        </div>
      ) : <p className="ami-blocked__none">Agents show up here with their work and every wait for you.</p>}
      {agents.length > 0 && (
        <footer aria-hidden="true"><span data-kind="work">Working</span><span data-kind="wait">Waiting for you</span></footer>
      )}
    </section>
  );
}

const css = `
.ami-blocked { container-type: inline-size; --name: 148px; }
.ami-blocked__now { display: inline-flex; align-items: center; gap: 6px; }
.ami-blocked .ami-blocked__now { color: var(--ink); }
.ami-blocked .ami-blocked__sum { padding-right: 6px; font-size: 12px; }
.ami-blocked__body { padding: 0 16px 0 0; }
.ami-blocked__axis { position: relative; height: 28px; margin-left: var(--name); color: var(--muted); font-size: 11px; }
.ami-blocked__measure { position: absolute; inset-inline: 0; }
.ami-blocked__axis span { position: absolute; top: 8px; transform: translateX(-50%); white-space: nowrap; }
.ami-blocked__axis span[data-edge="start"] { transform: none; }
.ami-blocked__axis span[data-edge="end"] { transform: translateX(-100%); }
.ami-blocked li { display: grid; grid-template-columns: var(--name) minmax(0, 1fr); align-items: center; }
.ami-blocked__name { min-width: 0; padding: 0 12px 0 16px; line-height: 1.35; }
.ami-blocked__name b { display: block; overflow: hidden; font-weight: 500; text-overflow: ellipsis; white-space: nowrap; }
.ami-blocked__name span { color: var(--muted); font-size: 12px; white-space: nowrap; }
.ami-blocked__lane { position: relative; height: 48px; }
.ami-blocked__lane > i { position: absolute; inset-block: 0; border-left: 1px solid var(--line); }
.ami-blocked__lane > .ami-blocked__line { z-index: 2; border-color: var(--ink); }
.ami-blocked__work, .ami-blocked__wait { position: absolute; top: 11px; height: 26px; min-width: 3px; border: 1px solid var(--strong); border-radius: 4px; background: var(--fill); font-size: 12px; }
.ami-blocked__work { display: flex; align-items: center; overflow: hidden; }
.ami-blocked__work > span:not(.ami-sr) { padding: 0 7px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ami-blocked__work[data-open] { border-right-style: dashed; border-right-color: var(--accent); border-radius: 4px 0 0 4px; }
.ami-blocked__wait { z-index: 1; display: grid; place-items: center; min-width: 8px; padding: 0; border-color: var(--warn); color: var(--ink); cursor: pointer; background: var(--surface); }
.ami-blocked__wait > i { position: absolute; inset: 0; overflow: hidden; border-radius: 3px; }
.ami-blocked__wait > i::before { content: ""; position: absolute; inset: 0 0 0 -17px; background: repeating-linear-gradient(135deg, color-mix(in srgb, var(--warn) 26%, var(--surface)) 0 1.5px, var(--surface) 1.5px 6px); }
.ami-blocked__wait[data-open] > i::before { animation: ami-blocked-march 1.6s linear infinite; }
.ami-blocked__wait[data-open]::after { content: ""; position: absolute; inset: -1px -3px -1px auto; width: 3px; background: var(--warn); animation: ami-blocked-edge 1.6s ease-in-out infinite; }
.ami-blocked__wait::before { content: ""; position: absolute; inset: -8px -3px; }
.ami-blocked__wait > span { position: relative; padding: 0 4px; border-radius: 3px; background: var(--surface); font-weight: 500; white-space: nowrap; }
.ami-blocked__wait[data-open] { border-right: 0; border-radius: 4px 0 0 4px; }
.ami-blocked__wait:is(:hover, [aria-expanded="true"]) { box-shadow: 0 0 0 1px var(--warn); }
.ami-blocked__card { grid-column: 2; margin: 2px 0 14px; padding: 12px; border: 1px solid var(--line); border-radius: 8px; max-width: 440px; }
.ami-blocked__top { display: flex; align-items: flex-start; gap: 9px; }
.ami-blocked__top .ami-mark { margin-top: 3px; }
.ami-blocked h4 { flex: 1; min-width: 0; font-size: 14px; font-weight: 600; overflow-wrap: anywhere; }
.ami-blocked__top button { display: grid; place-items: center; width: 28px; height: 28px; margin: -5px -5px 0 0; border: 0; border-radius: 6px; background: none; color: var(--muted); cursor: pointer; }
.ami-blocked__top button:hover { background: var(--fill); color: var(--ink); }
.ami-blocked__card p { color: var(--body); overflow-wrap: anywhere; }
.ami-blocked__card dl { display: flex; flex-wrap: wrap; gap: 6px 22px; margin: 10px 0 0; }
.ami-blocked__card dt { color: var(--muted); font-size: 12px; }
.ami-blocked__card .ami-btn { margin-top: 12px; }
.ami-blocked__card .ami-blocked__error { margin-top: 10px; color: var(--bad); }
.ami-blocked__none { padding: 18px 16px; color: var(--muted); }
.ami-blocked > footer { display: flex; gap: 18px; margin-top: 4px; padding: 10px 16px; border-top: 1px solid var(--line); color: var(--muted); font-size: 12px; }
.ami-blocked > footer span::before { content: ""; display: inline-block; width: 14px; height: 9px; margin-right: 7px; border: 1px solid var(--strong); border-radius: 2px; background: var(--fill); }
.ami-blocked > footer [data-kind="wait"]::before { border-color: var(--warn); background: repeating-linear-gradient(135deg, color-mix(in srgb, var(--warn) 40%, var(--surface)) 0 1px, var(--surface) 1px 4px); }
@keyframes ami-blocked-march { to { transform: translateX(16.97px); } }
@keyframes ami-blocked-edge { 50% { opacity: 0.35; } }
@container (max-width: 560px) {
  .ami-blocked__body { --name: 0px; padding-left: 16px; }
  .ami-blocked li { grid-template-columns: minmax(0, 1fr); padding-top: 4px; }
  .ami-blocked__name { display: flex; justify-content: space-between; gap: 10px; padding: 0; }
  .ami-blocked__lane { height: 42px; }
  .ami-blocked__work, .ami-blocked__wait { top: 6px; }
  .ami-blocked__card { grid-column: 1; max-width: none; }
}
`;
