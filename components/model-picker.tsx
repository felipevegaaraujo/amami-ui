"use client";

import * as React from "react";

/*
 * Model Picker: models side by side on speed, quality and cost, plus the few settings that go
 * with them, and what the choice means for wait and price. Self-contained; MIT, amami-ui.
 */

export type ModelEffort = "low" | "medium" | "high";
export type PickerModel = {
  id: string;
  name: string;
  description?: string;
  icon?: React.ReactNode;
  /** Strengths from 1 to 5; leave all three out for a router and the row says "Varies" */
  speed?: number;
  quality?: number;
  /** 5 is the most expensive */
  cost?: number;
  /** Time to the first token without thinking */
  latencyMs?: number;
  /** Dollars per million output tokens */
  pricePerM?: number;
};

export type ModelPickerProps = {
  models: PickerModel[];
  value?: string;
  defaultValue?: string;
  onChange?: (id: string) => void;
  thinking?: boolean;
  defaultThinking?: boolean;
  onThinkingChange?: (on: boolean) => void;
  webSearch?: boolean;
  defaultWebSearch?: boolean;
  onWebSearchChange?: (on: boolean) => void;
  /** Shown while thinking is on */
  effort?: ModelEffort;
  defaultEffort?: ModelEffort;
  onEffortChange?: (effort: ModelEffort) => void;
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  align?: "start" | "end";
  side?: "bottom" | "top";
  className?: string;
};

/* amami:shared core duration controlled motion roll morph panel icon */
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
/* amami:end */

const EFFORTS: ModelEffort[] = ["low", "medium", "high"];
const EFFORT_NAMES = { low: "Low", medium: "Medium", high: "High" };
/** How much longer the first token takes while thinking */
const WAIT = { low: 1.6, medium: 2.5, high: 4 };
const SCALES = [["speed", "Speed"], ["quality", "Quality"], ["cost", "Cost"]] as const;

/** Stays true for a moment after `open` ends, so the menu can leave. */
function useLinger(open: boolean, ms = 140) {
  const [leaving, setLeaving] = React.useState(false);
  const was = React.useRef(open);
  React.useLayoutEffect(() => {
    if (was.current === open) return;
    was.current = open;
    if (open || !window.matchMedia || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return setLeaving(false);
    setLeaving(true);
  }, [open]);
  React.useEffect(() => {
    if (!leaving) return;
    const timer = setTimeout(() => setLeaving(false), ms);
    return () => clearTimeout(timer);
  }, [leaving, ms]);
  return leaving && !open;
}

function Meter({ value }: { value?: number }) {
  const level = Math.max(0, Math.min(5, Math.round(value ?? 0))) || 0;
  return <span className="ami-models__meter" aria-hidden="true">{[1, 2, 3, 4, 5].map((n) => <i key={n} data-on={n <= level || undefined} style={{ "--n": n } as React.CSSProperties} />)}</span>;
}

export function ModelPicker({
  models, value, defaultValue, onChange, thinking, defaultThinking = false, onThinkingChange, webSearch, defaultWebSearch = false, onWebSearchChange,
  effort, defaultEffort = "medium", onEffortChange, open, defaultOpen = false, onOpenChange, align = "start", side = "bottom", className,
}: ModelPickerProps) {
  const id = React.useId();
  const root = React.useRef<HTMLDivElement>(null);
  const trigger = React.useRef<HTMLButtonElement>(null);
  const list = React.useRef<HTMLDivElement>(null);
  const [picked, setPicked] = useControlled(value, defaultValue ?? models[0]?.id ?? "", onChange);
  const [thinks, setThinks] = useControlled(thinking, defaultThinking, onThinkingChange);
  const [searches, setSearches] = useControlled(webSearch, defaultWebSearch, onWebSearchChange);
  const [level, setLevel] = useControlled(effort, defaultEffort, onEffortChange);
  const [shown, setShown] = useControlled(open, defaultOpen, onOpenChange);
  const [at, setAt] = React.useState<number | null>(null);
  const leaving = useLinger(shown);
  const extras = React.useRef<HTMLDivElement>(null);
  useMorph(extras, 240);
  const chosen = Math.max(0, models.findIndex((m) => m.id === picked));
  const active = at !== null && at < models.length ? at : chosen;
  const model = models[chosen];
  const look = models[active];

  const close = React.useRef(() => {});
  React.useEffect(() => { close.current = () => { setAt(null); setShown(false); }; });
  React.useEffect(() => {
    if (!shown) return;
    const outside = (e: Event) => { if (!root.current?.contains(e.target as Node)) close.current(); };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("focusin", outside);
    return () => { document.removeEventListener("pointerdown", outside); document.removeEventListener("focusin", outside); };
  }, [shown]);

  const wanted = React.useRef(false);
  React.useEffect(() => { if (shown && wanted.current) list.current?.focus({ preventScroll: true }); wanted.current = false; }, [shown]);
  const show = () => { wanted.current = true; setAt(null); setShown(true); };
  const leave = () => { trigger.current?.focus(); setAt(null); setShown(false); };
  const pick = (i: number) => { if (!models[i]) return; setPicked(models[i].id); leave(); };

  const onListKey = (e: React.KeyboardEvent) => {
    const to = { ArrowDown: Math.min(active + 1, models.length - 1), ArrowUp: Math.max(active - 1, 0), Home: 0, End: models.length - 1 }[e.key];
    if (to !== undefined) setAt(to);
    else if (e.key === "Enter" || e.key === " ") pick(active);
    else return;
    e.preventDefault();
  };
  const onEffortKey = (e: React.KeyboardEvent) => {
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (!step) return;
    e.preventDefault();
    const next = EFFORTS[(EFFORTS.indexOf(level) + step + 3) % 3];
    setLevel(next);
    e.currentTarget.querySelector<HTMLElement>(`[data-level="${next}"]`)?.focus();
  };

  const wait = look?.latencyMs === undefined ? undefined : look.latencyMs * (thinks ? WAIT[level] : 1);
  const facts = look && [
    wait !== undefined && ["First token", formatDuration(wait), "about ", ""],
    look.pricePerM !== undefined && ["Output", `$${look.pricePerM}`, "", " per 1M tokens"],
  ].filter((x): x is string[] => !!x);

  return (
    <div
      ref={root} className={cx("ami ami-models", className)}
      onKeyDown={(e) => { if (e.key === "Escape" && shown) { e.stopPropagation(); e.preventDefault(); leave(); } }}
    >
      <Base />
      <PanelStyle />
      <MotionStyle />
      <style href="ami-models-1" precedence="ami">{css}</style>
      <button
        ref={trigger} type="button" className="ami-btn" aria-haspopup="dialog" aria-expanded={shown} aria-controls={shown ? `${id}-pop` : undefined}
        onClick={() => (shown ? leave() : show())} onKeyDown={(e) => { if (e.key === "ArrowDown") { e.preventDefault(); show(); } }}
      >
        {model?.icon}<span className="ami-sr">Model: </span><span key={model?.id} className="ami-models__name ami-swap">{model?.name ?? "No models"}</span>
        {thinks && model && <span className="ami-models__on ami-swap">Thinking<span className="ami-sr"> on</span></span>}
        <Icon name="down" size={12} />
      </button>
      {(shown || leaving) && (
        <div id={`${id}-pop`} role="dialog" aria-label="Model settings" className="ami-pop ami-models__pop" data-align={align} data-side={side} data-leaving={leaving || undefined} inert={leaving} aria-hidden={leaving || undefined}>
          <div className="ami-models__scales" aria-hidden="true"><span>Model</span>{SCALES.map(([key, name]) => <span key={key}>{name}</span>)}</div>
          {models.length ? (
            <div ref={list} role="listbox" aria-label="Model" tabIndex={0} data-pointing={at !== null || undefined} aria-activedescendant={`${id}-${active}`} onKeyDown={onListKey} onPointerLeave={() => setAt(null)}>
              {models.map((m, i) => {
                const varies = m.speed === undefined && m.quality === undefined && m.cost === undefined;
                return (
                  <div key={m.id} id={`${id}-${i}`} role="option" aria-selected={i === chosen} data-at={i === active || undefined} onPointerMove={() => { if (at !== i) setAt(i); }} onClick={() => pick(i)}>
                    <span>
                      <span className="ami-models__title">{m.icon}<b title={m.name}>{m.name}</b>{i === chosen && <Icon name="check" size={14} />}</span>
                      {m.description && <small title={m.description}>{m.description}</small>}
                    </span>
                    {varies ? <small className="ami-models__varies">Varies</small> : SCALES.map(([key]) => <Meter key={key} value={m[key]} />)}
                    {!varies && <span className="ami-sr">, {SCALES.map(([key, name]) => `${name.toLowerCase()} ${m[key] ?? "unknown"} of 5`).join(", ")}</span>}
                  </div>
                );
              })}
            </div>
          ) : <p className="ami-models__empty">No models to pick from yet.</p>}
          {!!facts?.length && (
            <div role="status"><dl>{facts.map(([k, v, before, after]) => <div key={k}><dt>{k}</dt><dd>{before}<Roll text={v} />{after}</dd></div>)}</dl></div>
          )}
          <div ref={extras} className="ami-models__set">
            <button type="button" role="switch" aria-checked={thinks} onClick={() => setThinks(!thinks)}>Extended thinking<i /></button>
            {thinks && (
              <div className="ami-models__effort ami-in">
                <span id={`${id}-effort`}>Effort</span>
                <div role="radiogroup" aria-labelledby={`${id}-effort`} className="ami-seg" onKeyDown={onEffortKey}>
                  <i aria-hidden="true" style={{ transform: `translateX(${EFFORTS.indexOf(level) * 100}%)` }} />
                  {EFFORTS.map((e) => <button key={e} type="button" role="radio" data-level={e} aria-checked={level === e} tabIndex={level === e ? 0 : -1} onClick={() => setLevel(e)}>{EFFORT_NAMES[e]}</button>)}
                </div>
              </div>
            )}
            <button type="button" role="switch" aria-checked={searches} onClick={() => setSearches(!searches)}>Web search<i /></button>
          </div>
        </div>
      )}
    </div>
  );
}

const css = `
.ami-models { position: relative; display: inline-block; max-width: 100%; }
.ami-models > .ami-btn { max-width: 100%; }
.ami-models__name { overflow: hidden; text-overflow: ellipsis; }
.ami-models__on { color: var(--muted); font-weight: 400; }
.ami-models__pop { position: absolute; z-index: 20; top: calc(100% + 6px); left: 0; width: 360px; max-width: calc(100vw - 32px); overflow: hidden; transform-origin: top left; animation: ami-models-open 180ms var(--ease) backwards; }
.ami-models__pop[data-leaving] { animation: ami-models-close 140ms ease-in forwards; }
@keyframes ami-models-open { from { opacity: 0; transform: scale(0.94); } }
@keyframes ami-models-close { to { opacity: 0; transform: scale(0.96); } }
.ami-models__pop[data-side="top"] { transform-origin: bottom left; }
.ami-models__pop[data-align="end"] { transform-origin: top right; }
.ami-models__pop[data-side="top"][data-align="end"] { transform-origin: bottom right; }
.ami-models__pop[data-align="end"] { right: 0; left: auto; }
.ami-models__pop[data-side="top"] { top: auto; bottom: calc(100% + 6px); }
.ami-models__scales, .ami-models [role="option"] { display: grid; grid-template-columns: minmax(0, 1fr) repeat(3, 44px); align-items: center; gap: 0 12px; }
.ami-models__scales { padding: 10px 16px 4px; color: var(--muted); font-size: 12px; }
.ami-models [role="listbox"] { max-height: 320px; padding: 0 4px 4px; border-radius: 8px; overflow-y: auto; }
.ami-models [role="listbox"]:focus-visible { outline: none; }
.ami-models [role="listbox"]:focus-visible [data-at] { outline: 2px solid var(--accent); outline-offset: -2px; }
.ami-models [role="option"] { min-height: 48px; padding: 6px 12px; border-radius: 8px; cursor: pointer; transition: background-color 160ms, color 160ms; }
.ami-models [data-pointing] [role="option"]:not([data-at]) { color: var(--muted); }
.ami-models [data-pointing] [role="option"]:not([data-at]) i[data-on] { background: var(--muted); }
.ami-models [data-at] .ami-models__meter i[data-on] { animation: ami-models-fill 200ms var(--ease) calc(var(--n) * 45ms) backwards; }
@keyframes ami-models-fill { from { background-color: var(--strong); transform: scaleY(0.5); } }
.ami-models [role="option"][data-at] { background: var(--fill); }
.ami-models__title { display: flex; align-items: center; gap: 6px; }
.ami-models__title b { overflow: hidden; font-weight: 500; text-overflow: ellipsis; white-space: nowrap; }
.ami-models small { display: block; overflow: hidden; color: var(--muted); font-size: 12px; text-overflow: ellipsis; white-space: nowrap; }
.ami-models__varies { grid-column: 2 / -1; }
.ami-models__meter { display: flex; gap: 2px; }
.ami-models__meter i { flex: 1; height: 10px; border-radius: 1px; background: var(--line); transition: background-color 160ms; }
.ami-models [data-at] .ami-models__meter i { background: var(--strong); }
.ami-models .ami-models__meter i[data-on] { background: var(--ink); }
.ami-models__empty { padding: 4px 16px 14px; color: var(--muted); }
.ami-models dl { display: flex; flex-wrap: wrap; gap: 4px 20px; padding: 10px 16px; border-top: 1px solid var(--line); background: var(--bg); font-size: 12px; }
.ami-models dl div { display: flex; gap: 6px; }
.ami-models dt { color: var(--muted); }
.ami-models__set { padding: 4px; border-top: 1px solid var(--line); }
.ami-models__set > button { display: flex; align-items: center; justify-content: space-between; width: 100%; min-height: 36px; padding: 4px 12px; border: 0; border-radius: 8px; background: none; cursor: pointer; }
.ami-models__set > button:hover { background: var(--fill); }
.ami-models__set > button:focus-visible { outline-offset: -2px; }
.ami-models__set > button > i { position: relative; width: 28px; height: 16px; border-radius: 8px; background: var(--muted); transition: background-color 160ms; }
.ami-models__set > button > i::after { content: ""; position: absolute; top: 2px; left: 2px; width: 12px; height: 12px; border-radius: 50%; background: var(--surface); transition: transform 160ms var(--ease); }
.ami-models__set > [aria-checked="true"] > i { background: var(--ink); }
.ami-models__set > [aria-checked="true"] > i::after { transform: translateX(12px); }
.ami-models__effort .ami-seg { position: relative; display: grid; grid-template-columns: repeat(3, 1fr); gap: 0; }
.ami-models__effort .ami-seg > i { position: absolute; top: 2px; bottom: 2px; left: 2px; width: calc((100% - 4px) / 3); border: 1px solid var(--line); border-radius: 6px; background: var(--surface); transition: transform 240ms var(--ease); }
.ami-models__effort .ami-seg button { position: relative; padding: 0 7px; border-color: transparent !important; background: none !important; transition: color 200ms; }
.ami-models__effort { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 4px 12px; padding: 2px 12px 6px; color: var(--muted); }
@media (max-width: 380px) { .ami-models__scales, .ami-models [role="option"] { grid-template-columns: minmax(0, 1fr) repeat(3, 40px); gap: 0 8px; } }
@media (pointer: coarse) { .ami-models__set > button { min-height: 44px; } }
`;
