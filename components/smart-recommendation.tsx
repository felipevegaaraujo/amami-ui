"use client";

import * as React from "react";

/*
 * Smart Recommendation: one suggestion with why and how sure, other choices behind it, and
 * accept with undo. Self-contained; MIT, amami-ui.
 */

export type Recommendation = {
  id: string;
  label: string;
  /** Why it fits, in a line or two */
  reason: string;
  /** How sure: 0 to 3 */
  signal: number;
};

export type SmartRecommendationProps = {
  /** The first is recommended, the rest are alternatives */
  options: Recommendation[];
  /** Return a promise to wait for it; a rejection leaves the choice open */
  onAccept?: (option: Recommendation) => unknown;
  onUndo?: (option: Recommendation) => unknown;
  /** Starts unfolded */
  defaultOpen?: boolean;
  title?: string;
  className?: string;
};

/* amami:shared core mark panel icon act firm keep motion */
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
/* amami:end */

const SIGNALS = ["No signal", "Weak signal", "Fair signal", "Strong signal"];
const level = (signal: number) => Math.min(3, Math.max(0, Math.round(signal) || 0));

function Signal({ value }: { value: number }) {
  return (
    <span className="ami-suggest__signal">
      <span aria-hidden="true">{[1, 2, 3].map((n) => <i key={n} data-on={n <= value || undefined} style={{ height: 2 + n * 3 }} />)}</span>
      {SIGNALS[value]}
    </span>
  );
}

export function SmartRecommendation({ options, onAccept, onUndo, defaultOpen = true, title = "Smart recommendation", className }: SmartRecommendationProps) {
  const id = React.useId();
  const root = React.useRef<HTMLElement>(null);
  const button = React.useRef<HTMLButtonElement>(null);
  const menu = React.useRef<HTMLDivElement>(null);
  const [open, setOpen] = React.useState(defaultOpen);
  const [picked, setPicked] = React.useState<string | null>(null);
  const [accepted, setAccepted] = React.useState<string | null>(null);
  const [choosing, setChoosing] = React.useState(false);
  const [said, setSaid] = React.useState("");
  const { busy, failed, run } = useAct();
  const keep = useKeepFocus(() => root.current?.querySelector<HTMLElement>("[data-act]"));
  const option = options.find((o) => o.id === picked) ?? options[0];
  const taken = !!option && accepted === option.id;

  const close = React.useCallback((back: boolean) => {
    if (back) button.current?.focus();
    const el = menu.current;
    const quiet = !el?.animate || !window.matchMedia || window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (quiet) return setChoosing(false);
    el.style.pointerEvents = "none";
    el.animate([{ opacity: 1 }, { opacity: 0, transform: "translateY(-4px) scale(0.98)" }], { duration: 120, easing: "ease-in", fill: "forwards" }).onfinish = () => setChoosing(false);
  }, []);

  // In the top layer, next to its button, inside the window
  React.useLayoutEffect(() => {
    const el = menu.current;
    const from = button.current;
    if (!choosing || !el || !from) return;
    el.showPopover?.();
    const place = () => {
      const at = from.getBoundingClientRect();
      const below = innerHeight - at.bottom - 14;
      const above = at.top - 14;
      const up = below < Math.min(el.scrollHeight, 320) && above > below;
      el.style.maxHeight = `${Math.max(96, Math.min(320, up ? above : below))}px`;
      el.style.left = `${Math.max(8, Math.min(at.left, innerWidth - el.offsetWidth - 8))}px`;
      el.style.top = `${up ? at.top - 6 - el.offsetHeight : at.bottom + 6}px`;
    };
    place();
    el.querySelector<HTMLElement>("[aria-checked=true]")?.focus({ preventScroll: true });
    const outside = (e: PointerEvent) => {
      if (!el.contains(e.target as Node) && !from.contains(e.target as Node)) close(false);
    };
    addEventListener("pointerdown", outside, true);
    addEventListener("scroll", place, true);
    addEventListener("resize", place);
    return () => {
      removeEventListener("pointerdown", outside, true);
      removeEventListener("scroll", place, true);
      removeEventListener("resize", place);
    };
  }, [choosing, close]);

  const onMenuKey = (e: React.KeyboardEvent) => {
    const items = [...(menu.current?.querySelectorAll<HTMLElement>("[role=menuitemradio]") ?? [])];
    const at = items.indexOf(document.activeElement as HTMLElement);
    const to = { ArrowDown: (at + 1) % items.length, ArrowUp: (at - 1 + items.length) % items.length, Home: 0, End: items.length - 1 }[e.key];
    if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); close(true); }
    else if (e.key === "Tab") close(true);
    else if (to !== undefined) { e.preventDefault(); items[to]?.focus(); }
  };
  const choose = (o: Recommendation) => { setPicked(o.id); close(true); };
  const accept = () => option && void run("accept", () => onAccept?.(option), () => { setPicked(option.id); setAccepted(option.id); setSaid(`Accepted: ${option.label}`); });
  const undo = () => option && void run("undo", () => onUndo?.(option), () => { setAccepted(null); setSaid(`Undone: ${option.label}`); });

  return (
    <section ref={root} className={cx("ami ami-panel ami-suggest", className)} aria-label={title} {...keep}>
      <Base />
      <PanelStyle />
      <MotionStyle />
      <style href="ami-suggest-1" precedence="ami">{css}</style>
      <h3>
        <button type="button" className="ami-suggest__head" aria-expanded={open} aria-controls={`${id}-body`} onClick={() => setOpen(!open)}>
          <span>{title}</span>
          {!open && option && <span className="ami-suggest__brief ami-swap">{taken && <Mark state="done" />}<span>{taken && "Accepted: "}{option.label}</span></span>}
          <Icon name="down" size={14} />
        </button>
      </h3>
      <div id={`${id}-body`} className="ami-fold" data-open={open || undefined} inert={!open}>
        <div>
          {option ? (
            <>
              <div className="ami-suggest__main">
                <div key={option.id} className="ami-swap">
                  <h4>{option.label}</h4>
                  <p>{option.reason}</p>
                </div>
                <Signal value={level(option.signal)} />
              </div>
              {failed && <p className="ami-suggest__error" role="alert">That didn't go through, so nothing changed. Try again.</p>}
              <footer>
                {taken ? (
                  <>
                    <span className="ami-suggest__taken ami-swap"><Mark state="done" />Accepted</span>
                    <button key="undo" type="button" className="ami-btn" data-act="undo" aria-disabled={busy !== null || undefined} {...firm(undo)}>{busy ? <Mark state="running" /> : <Icon name="undo" size={14} />}Undo</button>
                  </>
                ) : (
                  <>
                    {options.length > 1 && (
                      <button
                        ref={button} type="button" className="ami-btn" data-kind="quiet" aria-haspopup="menu" aria-expanded={choosing} aria-disabled={busy !== null || undefined}
                        onClick={() => { if (choosing) close(true); else if (!busy) setChoosing(true); }}
                      >
                        Alternatives<Icon name="down" size={14} />
                      </button>
                    )}
                    <button key="accept" type="button" className="ami-btn" data-kind="primary" data-act="accept" aria-disabled={busy !== null || undefined} {...firm(accept)}>{busy && <Mark state="running" />}Accept</button>
                  </>
                )}
              </footer>
            </>
          ) : <p className="ami-suggest__none">No suggestion right now. The next one shows up here.</p>}
        </div>
      </div>
      {choosing && option && (
        <div ref={menu} popover="manual" role="menu" aria-label="Alternatives" className="ami-pop ami-suggest__menu ami-pop-in" onKeyDown={onMenuKey}>
          {options.map((o, i) => (
            <button key={o.id} type="button" role="menuitemradio" aria-checked={o.id === option.id} tabIndex={-1} onClick={() => choose(o)}>
              <span className="ami-suggest__tick">{o.id === option.id && <Icon name="check" size={14} />}</span>
              <span>{o.label}{i === 0 && <small>Recommended</small>}</span>
              <Signal value={level(o.signal)} />
            </button>
          ))}
        </div>
      )}
      <span className="ami-sr" role="status">{said}</span>
    </section>
  );
}

const css = `
.ami-suggest { position: relative; container-type: inline-size; max-width: 480px; }
.ami-suggest > h3 { margin: 0; font-size: 14px; font-weight: 600; }
.ami-suggest__head { display: flex; align-items: center; gap: 12px; width: 100%; min-height: 48px; padding: 8px 16px; border: 0; border-radius: 11px; background: none; letter-spacing: -0.02em; text-align: start; cursor: pointer; }
.ami-suggest__head:hover > .ami-icon { color: var(--ink); }
.ami-suggest__head:focus-visible { outline-offset: -3px; }
.ami-suggest__head > .ami-icon { margin-inline-start: auto; color: var(--muted); transition: transform 260ms var(--ease); }
.ami-suggest__head[aria-expanded="true"] > .ami-icon { transform: rotate(180deg); }
.ami-suggest__head > span:first-child { flex: none; max-width: 60%; overflow-wrap: anywhere; }
.ami-suggest__brief { display: flex; align-items: center; gap: 6px; min-width: 0; color: var(--muted); font-weight: 400; letter-spacing: 0; }
.ami-suggest__brief > span:last-child { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ami-suggest__main { display: flex; flex-direction: column; align-items: flex-start; gap: 12px; padding: 4px 16px 16px; }
.ami-suggest h4 { font-size: 20px; font-weight: 600; line-height: 26px; letter-spacing: -0.03em; overflow-wrap: anywhere; }
.ami-suggest__main p { margin-top: 4px; color: var(--body); overflow-wrap: anywhere; }
.ami-suggest__signal { display: inline-flex; flex: none; align-items: center; gap: 8px; color: var(--muted); font-size: 12px; white-space: nowrap; }
.ami-suggest__signal > span { display: flex; align-items: flex-end; gap: 2px; }
.ami-suggest__signal i { width: 3px; border-radius: 1px; background: var(--strong); transition: background-color 260ms; }
.ami-suggest__signal i[data-on] { background: var(--ink); }
.ami-suggest__error { padding: 0 16px 12px; color: var(--bad); }
.ami-suggest footer { display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 10px 12px; border-top: 1px solid var(--line); }
.ami-suggest footer [data-kind="quiet"] { margin-inline-start: -6px; }
.ami-suggest footer [data-act="accept"] { margin-inline-start: auto; }
.ami-suggest__taken { display: inline-flex; align-items: center; gap: 8px; padding-inline-start: 4px; font-weight: 500; }
.ami-suggest__menu { position: fixed; inset: auto; z-index: 50; width: max-content; min-width: 240px; max-width: min(360px, calc(100vw - 16px)); margin: 0; padding: 4px; overflow-y: auto; }
.ami-suggest__menu > button { display: flex; align-items: center; gap: 8px; width: 100%; min-height: 40px; padding: 6px 10px 6px 8px; border: 0; border-radius: 8px; background: none; text-align: start; cursor: pointer; }
.ami-suggest__menu > button:is(:hover, :focus) { background: var(--fill); }
.ami-suggest__menu > button:focus-visible { outline-offset: -2px; }
.ami-suggest__menu > button > span:nth-child(2) { flex: 1; min-width: 0; overflow-wrap: anywhere; }
.ami-suggest__menu small { display: block; color: var(--muted); font-size: 12px; }
.ami-suggest__menu .ami-suggest__signal { margin-inline-start: 12px; }
.ami-suggest__tick { display: grid; flex: none; place-items: center; width: 16px; height: 16px; }
.ami-suggest__none { padding: 2px 16px 18px; color: var(--muted); }
`;
