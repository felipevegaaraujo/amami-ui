"use client";

import * as React from "react";

/*
 * Memory Panel: everything an assistant remembers about someone, in plain sentences they can
 * edit, pause, forget and bring back. Self-contained; MIT, amami-ui.
 */

export type Memory = {
  id: string;
  text: string;
  category: string;
  /** Shown as given, e.g. "From chat" */
  source?: string;
  /** Shown as given, e.g. "Oct 12" */
  date?: string;
  paused?: boolean;
};

export type MemoryPanelProps = {
  memories: Memory[];
  /** Called with the full list after any change. With it the panel shows exactly what you pass */
  onChange?: (memories: Memory[]) => void;
  onAdd?: (memory: Memory) => void;
  onEdit?: (id: string, text: string) => void;
  onPause?: (id: string, paused: boolean) => void;
  onForget?: (id: string) => void;
  /** A forgotten memory came back with Undo, at its old place */
  onRestore?: (memory: Memory) => void;
  enabled?: boolean;
  defaultEnabled?: boolean;
  onEnabledChange?: (enabled: boolean) => void;
  /** Order of the groups, and the choices for a new memory */
  categories?: string[];
  title?: string;
  /** Height of the list in px before it scrolls */
  maxHeight?: number;
  /** How long Undo stays, in ms */
  undoFor?: number;
  /** Source given to memories added here */
  addedSource?: string;
  action?: { label: string; onClick: () => void };
  className?: string;
};

/* amami:shared core controlled panel icon keep motion seen roll morph */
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

const NEW = "\u0000new";
const same = (text: string) => text.trim().replace(/\s+/g, " ");

export function MemoryPanel({
  memories, onChange, onAdd, onEdit, onPause, onForget, onRestore, enabled, defaultEnabled = true, onEnabledChange,
  categories, title = "Memory", maxHeight = 360, undoFor = 5000, addedSource = "You added", action, className,
}: MemoryPanelProps) {
  const root = React.useRef<HTMLElement>(null);
  const tray = React.useRef<HTMLDivElement>(null);
  const [list, setList] = useControlled(onChange ? memories : undefined, memories, onChange);
  const [on, setOn] = useControlled(enabled, defaultEnabled, onEnabledChange);
  const [group, setGroup] = React.useState<string | null>(null);
  const [find, setFind] = React.useState("");
  const [draft, setDraft] = React.useState<{ id: string; text: string; category: string } | null>(null);
  const [lost, setLost] = React.useState<{ memory: Memory; at: number } | null>(null);
  // The forgotten row stays a moment to fold away
  const [ghost, setGhost] = React.useState<{ memory: Memory; at: number } | null>(null);
  const [back, setBack] = React.useState<string | null>(null);
  const [said, setSaid] = React.useState("");
  const early = React.useRef(new Map(memories.map((m, i) => [m.id, i])));
  useSeen(root);
  useMorph(tray);

  const goal = React.useRef<string | null>(null);
  React.useLayoutEffect(() => {
    if (!goal.current) return;
    const el = root.current?.querySelector<HTMLElement>(goal.current);
    if (!el) return;
    el.focus();
    goal.current = null;
  });
  const keep = useKeepFocus(() => root.current?.querySelector<HTMLElement>("[data-undo]") ?? root.current?.querySelector<HTMLElement>("[data-new]") ?? root.current);

  // Undo waits while the keyboard is on it
  const [waiting, setWaiting] = React.useState(false);
  React.useEffect(() => {
    if (!lost || waiting) return;
    const timer = setTimeout(() => setLost(null), undoFor);
    return () => clearTimeout(timer);
  }, [lost, undoFor, waiting]);
  React.useEffect(() => {
    if (!ghost) return;
    const timer = setTimeout(() => setGhost(null), 300);
    return () => clearTimeout(timer);
  }, [ghost]);

  const groups = [...new Set([...(categories ?? []), ...list.map((m) => m.category)])];
  const filled = groups.filter((g) => list.some((m) => m.category === g));
  const picked = group && filled.includes(group) ? group : null;
  const query = same(find).toLowerCase();
  const fits = (m: Memory) => m !== ghost?.memory && (!picked || m.category === picked) && (!query || m.text.toLowerCase().includes(query));
  const rows = [...list];
  if (ghost && !list.some((m) => m.id === ghost.memory.id)) rows.splice(Math.min(ghost.at, rows.length), 0, ghost.memory);
  const sections = [...new Set([...groups, ...rows.map((m) => m.category)])].filter((g) => rows.some((m) => m.category === g));
  const paused = list.filter((m) => m.paused).length;
  const row = (memory: string, part: string) => `[data-memory="${memory.replace(/["\\]/g, "\\$&")}"] [data-${part}]`;

  const forget = (memory: Memory) => {
    const at = list.indexOf(memory);
    // The row folds away inert, so focus moves on first
    root.current?.focus();
    goal.current = "[data-undo]";
    setBack(null);
    setLost({ memory, at });
    setGhost({ memory, at });
    setSaid("");
    setList(list.filter((m) => m.id !== memory.id));
    onForget?.(memory.id);
  };
  const restore = () => {
    if (!lost) return;
    const next = [...list];
    next.splice(Math.min(lost.at, next.length), 0, lost.memory);
    setList(next);
    onRestore?.(lost.memory);
    setLost(null);
    setGhost(null);
    setWaiting(false);
    setGroup(null);
    setFind("");
    setBack(lost.memory.id);
    setSaid("Brought back");
    // Focus also scrolls it into view
    goal.current = row(lost.memory.id, "forget");
  };
  const pause = (memory: Memory) => {
    setList(list.map((m) => (m.id === memory.id ? { ...m, paused: !m.paused } : m)));
    onPause?.(memory.id, !memory.paused);
  };
  const save = () => {
    const text = same(draft?.text ?? "");
    if (!draft || !text) return;
    if (draft.id === NEW) {
      const memory: Memory = { id: `memory-${Date.now().toString(36)}-${list.length}`, text, category: draft.category || "General", source: addedSource, date: new Date().toLocaleDateString("en-US", { month: "short", day: "numeric" }) };
      setList([...list, memory]);
      onAdd?.(memory);
      setSaid("Added");
      setGroup(null);
      setFind("");
      goal.current = "[data-new]";
    } else {
      if (list.find((m) => m.id === draft.id)?.text !== text) {
        setList(list.map((m) => (m.id === draft.id ? { ...m, text } : m)));
        onEdit?.(draft.id, text);
        setSaid("Saved");
      }
      goal.current = row(draft.id, "edit");
    }
    setDraft(null);
  };
  const cancel = () => {
    if (!draft) return;
    goal.current = draft.id === NEW ? "[data-new]" : row(draft.id, "edit");
    setDraft(null);
  };
  const editor = (label: string) => draft && (
    <form
      className="ami-memory__edit ami-swap" onSubmit={(e) => { e.preventDefault(); save(); }}
      onKeyDown={(e) => { if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); cancel(); } }}
    >
      <textarea
        className="ami-input" autoFocus onFocus={(e) => e.target.setSelectionRange(e.target.value.length, e.target.value.length)} rows={2} aria-label={label} placeholder="Something worth remembering, e.g. Works from Lisbon" value={draft.text}
        onChange={(e) => setDraft({ ...draft, text: e.target.value })}
        onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); save(); } }}
      />
      <div>
        {draft.id === NEW && groups.length > 0 && (
          <label>Group <select className="ami-input" value={draft.category} onChange={(e) => setDraft({ ...draft, category: e.target.value })}>{groups.map((g) => <option key={g}>{g}</option>)}</select></label>
        )}
        <button type="button" className="ami-btn" data-kind="quiet" onClick={cancel}>Cancel</button>
        <button type="submit" className="ami-btn" data-kind="primary" aria-disabled={!same(draft.text)}>{draft.id === NEW ? "Add" : "Save"}</button>
      </div>
    </form>
  );
  const chips = [null, ...filled];
  const line = lost ? `Forgot “${lost.memory.text}”` : said || (paused ? `${paused} paused` : "");

  return (
    <section ref={root} tabIndex={-1} className={cx("ami ami-panel ami-memory", className)} aria-label={title} {...keep}>
      <Base />
      <PanelStyle />
      <MotionStyle />
      <style href="ami-memory-1" precedence="ami">{css}</style>
      <header className="ami-head">
        <h3>{title}</h3>
        <span><Roll text={String(list.length)} /> {list.length === 1 ? "memory" : "memories"}</span>
        <button type="button" role="switch" className="ami-memory__switch" aria-checked={on} onClick={() => setOn(!on)}>Use memory<i aria-hidden="true" /></button>
      </header>
      <div className="ami-fold" data-open={!on || undefined}><div><p className="ami-memory__off">Memory is off. Nothing here is used or added until you turn it back on.</p></div></div>
      {list.length > 0 && (
        <div className="ami-memory__tools">
          {filled.length > 1 && (
            <div className="ami-seg" role="radiogroup" aria-label="Group" onKeyDown={(e) => {
              const by = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
              if (!by) return;
              e.preventDefault();
              const to = (chips.indexOf(picked) + by + chips.length) % chips.length;
              setGroup(chips[to]);
              e.currentTarget.querySelectorAll<HTMLElement>("[role=radio]")[to]?.focus();
            }}>
              {chips.map((g) => <button key={g ?? ""} type="button" role="radio" aria-checked={picked === g} tabIndex={picked === g ? 0 : -1} onClick={() => setGroup(g)}>{g ?? "All"}</button>)}
            </div>
          )}
          <input className="ami-input" type="search" aria-label="Search memories" placeholder="Search" value={find} onChange={(e) => setFind(e.target.value)} onKeyDown={(e) => { if (e.key === "Escape" && find) { e.preventDefault(); setFind(""); } }} />
        </div>
      )}
      <div className="ami-memory__list" style={{ maxHeight }} data-off={!on || undefined}>
        {sections.map((g) => {
          const mine = rows.filter((m) => m.category === g);
          const none = !mine.some(fits);
          return (
            <section key={g} aria-label={g} inert={none}>
              <div className="ami-memory__fold" data-hide={none || undefined}><h4>{g}</h4></div>
              <ul>
                {mine.map((m) => (
                  <li
                    key={m.id} className="ami-memory__fold" data-memory={m.id} data-paused={m.paused || undefined} data-hide={!fits(m) || undefined} data-gone={m === ghost?.memory || undefined}
                    data-late={!early.current.has(m.id) || back === m.id || undefined} inert={!fits(m)}
                  >
                    <div>
                      <div className="ami-memory__row ami-in" style={{ "--i": early.current.get(m.id) ?? 0 } as React.CSSProperties}>
                        {draft?.id === m.id ? editor("Edit memory") : (
                          <>
                            <div>
                              <p>{m.text}</p>
                              {(m.source || m.date || m.paused) && <small>{m.paused && <b className="ami-swap">Paused</b>}{m.source && <span>{m.source}</span>}{m.date && <span>{m.date}</span>}</small>}
                            </div>
                            <span>
                              <button type="button" className="ami-btn" data-kind="quiet" data-edit title="Edit" aria-label={`Edit “${m.text}”`} onClick={() => setDraft({ id: m.id, text: m.text, category: m.category })}><Icon name="edit" size={14} /></button>
                              <button type="button" className="ami-btn" data-kind="quiet" title={m.paused ? "Resume" : "Pause"} aria-label={`${m.paused ? "Resume" : "Pause"} “${m.text}”`} onClick={() => pause(m)}><i key={String(!!m.paused)} className="ami-swap"><Icon name={m.paused ? "play" : "pause"} size={14} /></i></button>
                              <button type="button" className="ami-btn" data-kind="quiet" data-forget title="Forget" aria-label={`Forget “${m.text}”`} onClick={() => forget(m)}><Icon name="trash" size={14} /></button>
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
        {!list.some(fits) && !ghost && <p className="ami-memory__none ami-swap">{list.length ? "No memory matches. Try another word or group." : "Nothing remembered yet. What the assistant learns about you will be listed here."}</p>}
      </div>
      <div ref={tray} className="ami-memory__tray">
        {draft?.id === NEW ? editor("New memory") : (
          <>
            <span role="status"><span key={line} className="ami-swap">{line}</span></span>
            {lost && <button type="button" className="ami-btn ami-swap" data-undo onFocus={() => setWaiting(true)} onBlur={() => setWaiting(false)} onClick={restore}><Icon name="undo" size={14} />Undo</button>}
            {!lost && action && <button type="button" className="ami-btn" data-kind="quiet" onClick={action.onClick}>{action.label}</button>}
            <button type="button" className="ami-btn" data-new onClick={() => { setSaid(""); setDraft({ id: NEW, text: "", category: picked ?? groups[0] ?? "" }); }}><Icon name="plus" size={14} />New memory</button>
          </>
        )}
      </div>
    </section>
  );
}

const css = `
.ami-memory { container-type: inline-size; }
.ami-memory:focus { outline: none; }
.ami-memory__switch { display: inline-flex; align-items: center; gap: 9px; min-height: 32px; margin-left: auto; padding: 0 6px; border: 0; border-radius: 6px; background: transparent; cursor: pointer; }
.ami-memory__switch i { position: relative; width: 30px; height: 18px; border-radius: 9px; background: var(--muted); transition: background-color 160ms; }
.ami-memory__switch i::after { content: ""; position: absolute; top: 2px; left: 2px; width: 14px; height: 14px; border-radius: 50%; background: var(--surface); transition: transform 160ms var(--ease); }
.ami-memory__switch[aria-checked="true"] i { background: var(--ink); }
.ami-memory__switch[aria-checked="true"] i::after { transform: translateX(12px); }
.ami-memory__off { padding: 10px 16px; border-bottom: 1px solid var(--line); background: var(--bg); color: var(--body); }
.ami-memory__tools { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px; padding: 10px 10px 2px; }
.ami-memory__tools .ami-seg { max-width: 100%; overflow-x: auto; }
.ami-memory__tools .ami-input { flex: 1; min-width: 120px; max-width: 240px; }
.ami-memory__list { padding: 2px 0 8px; overflow-y: auto; }
.ami-memory__fold { display: grid; grid-template-rows: 1fr; transition: grid-template-rows 280ms var(--ease), opacity 220ms, filter 220ms; }
.ami-memory__fold > * { min-height: 0; overflow: hidden; }
.ami-memory__fold[data-hide] { grid-template-rows: 0fr; opacity: 0; }
.ami-memory__fold[data-gone] { filter: blur(5px); }
.ami-memory__fold[data-late] { animation: ami-memory-open 280ms var(--ease) backwards; }
.ami-memory h4 { color: var(--muted); font-size: 12px; font-weight: 500; }
.ami-memory h4::before { content: ""; display: block; height: 14px; }
.ami-memory h4 { padding-inline: 16px; line-height: 21px; }
.ami-memory__row { display: flex; align-items: flex-start; gap: 8px; padding: 7px 8px 7px 16px; }
.ami-memory__row:hover { background: var(--bg); }
.ami-memory__row > div { flex: 1; min-width: 0; }
.ami-memory__row > span { flex: none; display: flex; }
.ami-memory__row p { overflow-wrap: anywhere; transition: color 200ms; }
.ami-memory li[data-paused] p, .ami-memory__list[data-off] li p { color: var(--muted); }
.ami-memory small { display: flex; flex-wrap: wrap; gap: 0 12px; color: var(--muted); font-size: 12px; }
.ami-memory small b { color: var(--ink); font-weight: 500; }
.ami-memory__row > span .ami-btn { width: 30px; min-height: 30px; padding: 0; color: var(--muted); }
.ami-memory__row > span .ami-btn:hover { color: var(--ink); }
.ami-memory__row > span .ami-btn:focus-visible { outline-offset: -2px; }
.ami-memory__row > span i { display: grid; }
.ami-memory__edit { flex: 1; min-width: 0; display: grid; gap: 8px; padding: 3px 8px 4px 3px; }
.ami-memory__edit textarea { resize: vertical; }
.ami-memory__edit > div { display: flex; flex-wrap: wrap; align-items: center; justify-content: flex-end; gap: 6px; }
.ami-memory__edit label { display: flex; align-items: center; gap: 8px; margin-right: auto; color: var(--muted); }
.ami-memory__edit select { width: auto; color: var(--ink); }
.ami-memory__none { padding: 18px 16px; color: var(--muted); }
.ami-memory__tray { display: flex; align-items: center; gap: 8px; min-height: 50px; padding: 8px 10px 8px 16px; border-top: 1px solid var(--line); }
.ami-memory__tray .ami-memory__edit { padding: 3px 0; }
.ami-memory__tray > span { flex: 1; min-width: 0; color: var(--muted); }
.ami-memory__tray > span > span { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
@keyframes ami-memory-open { from { grid-template-rows: 0fr; opacity: 0; } }
@container (max-width: 420px) { .ami-memory__tools .ami-input { max-width: none; } }
@media (pointer: coarse) { .ami-memory__row > span .ami-btn { width: 40px; min-height: 40px; } }
`;
