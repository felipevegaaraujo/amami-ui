"use client";

import * as React from "react";

/*
 * Memory Graph: an agent between what it remembers and the tools it can use. A light runs
 * along a line when something is used or learned. Self-contained; MIT, amami-ui.
 */

export type Memory = {
  id: string;
  text: string;
  /** Where it came from, in a line */
  source?: string;
  tag?: string;
  artifact?: { name: string; kind?: string; logo?: React.ReactNode; href?: string };
  /** Id of the tool it was learned through */
  via?: string;
  /** Id of the memory it takes the place of */
  replaces?: string;
  outdated?: boolean;
  related?: string[];
  learned?: number;
  uses?: number;
  disabled?: boolean;
};
export type MemoryTool = {
  id: string;
  name: string;
  logo?: React.ReactNode;
  access?: string;
  scope?: string;
  /** What it did last */
  note?: string;
  used?: number;
  calls?: number;
  disabled?: boolean;
};

export type MemoryGraphProps = {
  agent: { id: string; name: string; subtitle?: string; logo?: React.ReactNode };
  memories: Memory[];
  tools: MemoryTool[];
  /** Ids of the tools in use and the memories recalled right now */
  using?: string[];
  recalling?: string[];
  onToggle?: (kind: "memory" | "tool", id: string, enabled: boolean) => void;
  /** Adds Forget to a memory's details */
  onForget?: (memory: Memory) => void;
  /** Adds Undo after onForget; without it Forget asks once more */
  onRestore?: (memory: Memory) => void;
  /** Tools that could be connected */
  catalog?: MemoryTool[];
  onAddTool?: (tool: MemoryTool) => void;
  onAddFiles?: (files: File[]) => void;
  onSelect?: (memory: Memory | null) => void;
  title?: string;
  now?: number;
  formatDate?: (ms: number) => string;
  className?: string;
};

/* amami:shared core clock width ago panel icon face firm keep motion seen roll morph */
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

/** just now, 4m ago, 2h ago, 3d ago */
function formatAgo(at: number, now: number) {
  const m = Math.floor(Math.max(0, now - at) / 60_000);
  if (m < 1) return "just now";
  if (m < 60) return `${m}m ago`;
  if (m < 1440) return `${Math.floor(m / 60)}h ago`;
  return `${Math.floor(m / 1440)}d ago`;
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

const SPOTS = 6;
const ROW = 62;
const HUB = 222;
const EDGE = 26;
const real = (n: number | undefined): n is number => n !== undefined && Number.isFinite(n);
const day = (ms: number) => new Date(ms).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
/** Middle spots first, so the ones already there never move. */
const offset = (i: number) => (i % 2 ? 1 : -1) * (Math.floor(i / 2) + 0.5);

type Card = { key: string; kind: "memory" | "tool" | "more"; id: string; name: string; y: number; memory?: Memory; tool?: MemoryTool };

export function MemoryGraph({
  agent, memories, tools, using = [], recalling = [], onToggle, onForget, onRestore, catalog, onAddTool, onAddFiles, onSelect,
  title = "Memory", now, formatDate = day, className,
}: MemoryGraphProps) {
  const id = React.useId();
  const root = React.useRef<HTMLElement>(null);
  const map = React.useRef<HTMLDivElement>(null);
  const panel = React.useRef<HTMLDivElement>(null);
  const width = useWidth(map);
  const clock = useClock(now === undefined, 60_000);
  const time = now ?? clock;
  const [openKey, setOpenKey] = React.useState<string | null>(null);
  const [point, setPoint] = React.useState<string | null>(null);
  const [stop, setStop] = React.useState<Record<string, string>>({});
  const [sure, setSure] = React.useState(false);
  const [lost, setLost] = React.useState<Memory | null>(null);
  const [lights, setLights] = React.useState<{ n: number; key: string; inward: boolean; wait: number }[]>([]);
  const [said, setSaid] = React.useState("");
  useSeen(root);
  useMorph(panel);
  const back = React.useRef<string | null>(null);
  const focusCard = (key: string) => root.current?.querySelector<HTMLElement>(`[data-card="${key.replace(/["\\]/g, "\\$&")}"]`)?.focus();
  const keep = useKeepFocus(() => root.current?.querySelector<HTMLElement>("[data-undo]") ?? root.current?.querySelector<HTMLElement>("[data-card]") ?? root.current);

  const outdated = new Set(memories.filter((m) => m.outdated).map((m) => m.id).concat(memories.flatMap((m) => m.replaces ?? [])));
  // Every card keeps its spot: a new one takes the first that is free, also one that was left
  const seats = React.useRef(new Map<string, number>());
  const taken = new Map<string, number>();
  const line = <T extends { id: string }>(list: T[], kind: "memory" | "tool", name: (x: T) => string): Card[] => {
    const all = [...new Map(list.map((x) => [x.id, x])).values()];
    const over = all.length > SPOTS;
    const shown = all.slice(0, over ? SPOTS - 1 : SPOTS);
    const used = new Set<number>();
    const seat = (key: string, i: number) => { taken.set(key, i); used.add(i); };
    for (const x of shown) {
      const i = seats.current.get(`${kind}/${x.id}`);
      if (i !== undefined && !used.has(i) && !(over && i === SPOTS - 1)) seat(`${kind}/${x.id}`, i);
    }
    for (const x of shown) {
      if (taken.has(`${kind}/${x.id}`)) continue;
      let i = 0;
      while (used.has(i)) i++;
      seat(`${kind}/${x.id}`, i);
    }
    const cards = shown.map((x): Card => ({ key: `${kind}/${x.id}`, kind, id: x.id, name: name(x), y: offset(taken.get(`${kind}/${x.id}`)!), [kind]: x }));
    if (over) cards.push({ key: `more/${kind}`, kind: "more", id: kind, name: `${all.length - SPOTS + 1} more`, y: offset(SPOTS - 1) });
    return cards.sort((a, b) => a.y - b.y);
  };
  const left = line(memories, "memory", (m) => m.text);
  const right = line(tools, "tool", (t) => t.name);
  const cards = [...left, ...right];
  React.useEffect(() => { seats.current = taken; });
  const live = (c: Card) => (c.memory ? recalling.includes(c.id) && !c.memory.disabled : c.tool ? using.includes(c.id) && !c.tool.disabled : false);

  // Lights: out to a tool that starts being used, in from a tool (or the agent) to a new memory
  const known = React.useRef({ using: new Set<string>(), ids: new Set([...memories.map((m) => `memory/${m.id}`), ...tools.map((t) => `tool/${t.id}`)]) });
  const active = using.join("\n");
  const ids = [...memories.map((m) => `memory/${m.id}`), ...tools.map((t) => `tool/${t.id}`)].join("\n");
  React.useEffect(() => {
    const was = known.current;
    const has = new Set(ids ? ids.split("\n") : []);
    known.current = { using: new Set(using), ids: has };
    const next: typeof lights = [];
    const news: string[] = [];
    const add = (key: string, inward: boolean, wait = 0) => next.push({ n: performance.now() + next.length / 100, key, inward, wait });
    for (const t of tools) if (using.includes(t.id) && !was.using.has(t.id) && !t.disabled) { add(`tool/${t.id}`, false); news.push(`Using ${t.name}`); }
    for (const m of memories) {
      if (was.ids.has(`memory/${m.id}`)) continue;
      const via = tools.some((t) => t.id === m.via);
      if (via) add(`tool/${m.via}`, true);
      add(`memory/${m.id}`, false, via ? 650 : 0);
      news.push(`Learned: ${m.text}`);
    }
    for (const t of tools) if (!was.ids.has(`tool/${t.id}`)) { add(`tool/${t.id}`, false); news.push(`Connected ${t.name}`); }
    if (news.length) setSaid(news.join(". "));
    if (next.length) setLights((l) => [...l, ...next]);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- runs when the lists change, not their objects
  }, [active, ids]);
  React.useEffect(() => {
    if (!lights.length) return;
    const timer = setTimeout(() => setLights([]), 1900);
    return () => clearTimeout(timer);
  }, [lights]);
  React.useEffect(() => {
    if (!lost) return;
    const timer = setTimeout(() => setLost(null), 8000);
    return () => clearTimeout(timer);
  }, [lost]);
  const goal = React.useRef(false);
  React.useLayoutEffect(() => {
    if (!goal.current) return;
    goal.current = false;
    panel.current?.querySelector<HTMLElement>("[data-first]")?.focus();
  });

  const canAdd = !!(onAddTool && catalog?.length) || !!onAddFiles;
  const more = openKey?.startsWith("more/");
  const memory = openKey?.startsWith("memory/") ? memories.find((m) => `memory/${m.id}` === openKey) : undefined;
  const tool = openKey?.startsWith("tool/") ? tools.find((t) => `tool/${t.id}` === openKey) : undefined;
  const adding = openKey === "agent" && canAdd;
  const shows = !!memory || !!tool || !!more || adding;

  const open = (key: string | null) => {
    const from = memory;
    if (key) back.current = key;
    setOpenKey(key);
    setSure(false);
    goal.current = !!key;
    const m = key ? memories.find((x) => `memory/${x.id}` === key) : undefined;
    if (m) onSelect?.(m); else if (from) onSelect?.(null);
  };
  const close = () => {
    const key = back.current;
    open(null);
    if (key) focusCard(cards.some((c) => c.key === key) || key === "agent" ? key : `more/${key.split("/")[0]}`);
  };
  const forget = (m: Memory) => {
    if (!onRestore && !sure) return setSure(true);
    open(null);
    if (onRestore) setLost(m);
    onForget?.(m);
  };

  const wide = width >= 680;
  const rows = Math.max(4, Math.max(0, ...cards.map((c) => (Math.abs(c.y) + 0.5) * 2)));
  const height = rows * ROW + 20;
  const mid = height / 2;
  const card = Math.min(236, (width - HUB) / 2 - EDGE - 64);
  const path = (c: Card) => {
    const side = c.kind === "tool" || c.key === "more/tool" ? 1 : -1;
    const x = width / 2 + side * (HUB / 2);
    const z = side < 0 ? EDGE + card : width - EDGE - card;
    const y = mid + c.y * 13;
    const m = (x + z) / 2;
    return `M${x} ${y}C${m} ${y} ${m} ${mid + c.y * ROW} ${z} ${mid + c.y * ROW}`;
  };
  const here = left.find((c) => c.key === (point ?? openKey))?.memory;
  const ties = here ? left.filter((c) => c.id !== here.id && c.memory && (here.related?.includes(c.id) || c.memory.related?.includes(here.id) || here.replaces === c.id || c.memory.replaces === here.id)) : [];
  const arc = (c: Card) => {
    const a = mid + left.find((x) => x.id === here!.id)!.y * ROW;
    const b = mid + c.y * ROW;
    return `M${EDGE} ${a}C${EDGE - 22} ${a} ${EDGE - 22} ${b} ${EDGE} ${b}`;
  };
  const learning = lights.some((l) => l.key.startsWith("memory/"));
  const busy = [
    ...tools.filter((t) => using.includes(t.id) && !t.disabled).map((t) => t.name),
  ];
  const recalled = memories.filter((m) => recalling.includes(m.id) && !m.disabled).length;
  const status = learning ? "Learning something new" : busy.length ? `Using ${busy.join(" and ")}` : recalled ? `Recalling ${recalled} ${recalled === 1 ? "memory" : "memories"}` : agent.subtitle;
  const working = learning || busy.length > 0 || recalled > 0;

  const state = (c: Card) => {
    if (c.memory) return c.memory.disabled ? "Off" : live(c) ? "Recalled now" : outdated.has(c.id) ? "Outdated" : c.memory.source ?? c.memory.artifact?.name;
    if (c.tool) return c.tool.disabled ? "Off" : live(c) ? "In use" : [c.tool.access, c.tool.scope].filter(Boolean).join(", ") || (real(c.tool.used) ? `Used ${formatAgo(c.tool.used, time)}` : undefined);
    return c.id === "memory" ? "memories" : "tools";
  };
  const move = (e: React.KeyboardEvent, side: Card[], c?: Card) => {
    const at = c ? side.indexOf(c) : 0;
    const go = (list: Card[]) => [...list].sort((a, b) => Math.abs(a.y - (c?.y ?? 0)) - Math.abs(b.y - (c?.y ?? 0)))[0]?.key;
    const to = {
      ArrowDown: c && side[at + 1]?.key, ArrowUp: c && side[at - 1]?.key, Home: c && side[0]?.key, End: c && side[side.length - 1]?.key,
      ArrowLeft: !c ? go(left) : side === right ? (canAdd ? "agent" : go(left)) : undefined, ArrowRight: !c ? go(right) : side === left ? (canAdd ? "agent" : go(right)) : undefined,
    }[e.key];
    if (!/^(Arrow|Home|End)/.test(e.key)) return;
    e.preventDefault();
    if (to) focusCard(to);
  };
  const column = (side: Card[], name: string) => (
    <ul aria-label={name}>
      {side.map((c, i) => {
        const tab = side.some((x) => x.key === stop[name]) ? stop[name] : side[0].key;
        const lit = lights.find((l) => l.key === c.key && !l.inward);
        return (
          <li key={c.key} style={wide ? { top: mid + c.y * ROW - 26, width: card, [side === left ? "left" : "right"]: EDGE } : undefined}>
            <button
              type="button" data-card={c.key} className="ami-in" style={{ "--i": lit ? (lit.wait + 500) / 45 : i } as React.CSSProperties} tabIndex={c.key === tab ? 0 : -1} aria-expanded={openKey === c.key} aria-controls={`${id}-panel`}
              data-live={live(c) || undefined} data-off={c.memory?.disabled || c.tool?.disabled || (c.memory && outdated.has(c.id)) || undefined} data-tied={ties.includes(c) || undefined}
              onClick={() => (openKey === c.key ? close() : open(c.key))} onKeyDown={(e) => move(e, side, c)}
              onFocus={() => { setStop((s) => ({ ...s, [name]: c.key })); setPoint(c.key); }} onBlur={() => setPoint(null)} onPointerEnter={() => setPoint(c.key)} onPointerLeave={() => setPoint(null)}
            >
              {c.tool && <Face name={c.name} logo={c.tool.logo} />}
              <span><b title={c.name}>{c.name}</b>{state(c) && <small key={state(c)} className={live(c) ? "ami-shimmer" : undefined}>{state(c)}</small>}</span>
              {lit && <i key={lit.n} style={{ animationDelay: `${lit.wait + 500}ms` }} />}
            </button>
          </li>
        );
      })}
    </ul>
  );
  const flip = (kind: "memory" | "tool", x: { id: string; disabled?: boolean }, name: string) => onToggle && (
    <button type="button" role="switch" className="ami-knows__switch" aria-checked={!x.disabled} aria-label={`Use ${name}`} onClick={() => onToggle(kind, x.id, !!x.disabled)}><i aria-hidden="true" /></button>
  );
  const facts = (list: [string, React.ReactNode][]) => <dl>{list.filter(([, v]) => v !== undefined && v !== "").map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>;
  const names = (list: string[] | undefined) => list?.map((x) => memories.find((m) => m.id === x)?.text).filter(Boolean).join(", ") || undefined;
  const rest = more ? (openKey === "more/memory" ? memories : tools).slice(SPOTS - 1) : [];

  return (
    <section ref={root} tabIndex={-1} className={cx("ami ami-panel ami-knows", className)} aria-label={title} {...keep} onKeyDown={(e) => { if (e.key === "Escape" && shows) { e.preventDefault(); close(); } }}>
      <Base />
      <PanelStyle />
      <MotionStyle />
      <style href="ami-knows-1" precedence="ami">{css}</style>
      <header className="ami-head">
        <h3>{title}</h3>
        <span><Roll text={String(memories.length)} /> {memories.length === 1 ? "memory" : "memories"}, <Roll text={String(tools.length)} /> {tools.length === 1 ? "tool" : "tools"}</span>
      </header>
      <div ref={map} className="ami-knows__map" data-wide={wide || undefined} style={wide ? { height } : undefined}>
        <div className="ami-knows__layer" style={wide ? { height } : undefined}>
        {wide && (
          <svg width={width} height={height} aria-hidden="true">
            {cards.map((c, i) => (
              <g key={c.key} data-live={live(c) || undefined} data-lit={(point ?? openKey) === c.key || undefined} data-off={c.memory?.disabled || c.tool?.disabled || (c.memory && outdated.has(c.id)) || undefined}>
                <path className="ami-draw" pathLength={1} style={{ "--i": i / 2 } as React.CSSProperties} d={path(c)} />
                {live(c) && <path data-dash d={path(c)} />}
              </g>
            ))}
            {ties.map((c) => <path key={c.key} data-tie className="ami-draw" pathLength={1} d={arc(c)} />)}
            {lights.map((l) => { const c = cards.find((x) => x.key === l.key); return c && <path key={l.n} data-light={l.inward ? "in" : "out"} pathLength={1} d={path(c)} style={{ animationDelay: `${l.wait}ms` }} />; })}
          </svg>
        )}
        {React.createElement(canAdd ? "button" : "div", {
          className: "ami-knows__agent", style: wide ? { width: HUB, top: mid, left: "50%" } : undefined,
          ...(canAdd && { type: "button", "data-card": "agent", "aria-expanded": adding, "aria-controls": `${id}-panel`, onClick: () => (adding ? close() : open("agent")), onKeyDown: (e: React.KeyboardEvent) => move(e, []) }),
        },
          <Face name={agent.name} logo={agent.logo} />,
          <span><b>{agent.name}</b>{status && <small key={status} className={working ? "ami-shimmer" : "ami-swap"}>{status}</small>}</span>,
          canAdd && <Icon name="plus" size={14} />,
        )}
        {left.length > 0 && column(left, "Memories")}
        {right.length > 0 && column(right, "Tools")}
        </div>
        {!cards.length && <p className="ami-knows__none">What {agent.name} learns and the tools it gets show up around it.</p>}
      </div>
      <div ref={panel} id={`${id}-panel`} className="ami-knows__panel">
        {shows && (
          <div key={openKey} className="ami-swap" role="group" aria-label={memory?.text ?? tool?.name ?? (adding ? `Add to ${agent.name}` : "More")}>
            <header>
              <h4>{memory?.text ?? tool?.name ?? (adding ? `Add to ${agent.name}` : openKey === "more/memory" ? "More memories" : "More tools")}</h4>
              {memory && flip("memory", memory, memory.text)}
              {tool && flip("tool", tool, tool.name)}
              <button type="button" className="ami-btn" data-kind="quiet" data-first aria-label="Close" onClick={close}><Icon name="x" size={14} /></button>
            </header>
            {memory && facts([
              ["Source", memory.source], ["From", memory.artifact && (memory.artifact.href ? <a href={memory.artifact.href}>{memory.artifact.name}</a> : memory.artifact.name)],
              ["Learned", real(memory.learned) ? formatDate(memory.learned) : undefined], ["Through", tools.find((t) => t.id === memory.via)?.name], ["Used", real(memory.uses) ? `${memory.uses} ${memory.uses === 1 ? "time" : "times"}` : undefined],
              ["Kind", memory.tag], ["Takes the place of", names(memory.replaces ? [memory.replaces] : [])], ["Goes with", names(memory.related)], ["State", memory.disabled ? "Off, not used" : outdated.has(memory.id) ? "Outdated" : undefined],
            ])}
            {tool && facts([
              ["Access", tool.access], ["Where", tool.scope], ["Last did", tool.note], ["Last used", real(tool.used) ? <span suppressHydrationWarning>{formatAgo(tool.used, time)}</span> : undefined],
              ["Calls", real(tool.calls) ? tool.calls.toLocaleString("en-US") : undefined], ["State", tool.disabled ? "Off, not used" : undefined],
            ])}
            {memory && onForget && <button type="button" className="ami-btn" aria-label={`${sure ? "Forget for good" : "Forget"}: ${memory.text}`} {...firm(() => forget(memory))}><Icon name="trash" size={14} />{sure ? "Forget for good" : "Forget"}</button>}
            {more && <ul>{rest.map((x) => { const kind = openKey === "more/memory" ? "memory" : "tool"; const name = "text" in x ? x.text : x.name; return <li key={x.id}><button type="button" onClick={() => open(`${kind}/${x.id}`)}><span>{name}</span><Icon name="right" size={12} /></button></li>; })}</ul>}
            {adding && (
              <div className="ami-knows__add">
                {onAddFiles && (
                  <label onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); const files = [...e.dataTransfer.files]; if (files.length) { onAddFiles(files); close(); } }}>
                    <Icon name="file" size={14} />Drop files here or choose some
                    <input type="file" multiple className="ami-sr" onChange={(e) => { const files = [...(e.target.files ?? [])]; if (files.length) { onAddFiles(files); close(); } }} />
                  </label>
                )}
                {onAddTool && catalog?.filter((t) => !tools.some((x) => x.id === t.id)).map((t) => <button key={t.id} type="button" className="ami-btn" onClick={() => { onAddTool(t); close(); }}>{t.logo ?? <Icon name="plus" size={14} />}Connect {t.name}</button>)}
              </div>
            )}
          </div>
        )}
        {lost && <p className="ami-knows__undo ami-swap"><span role="status">Forgot “{lost.text}”</span><button type="button" className="ami-btn" data-undo onClick={() => { onRestore?.(lost); setLost(null); }}><Icon name="undo" size={14} />Undo</button></p>}
      </div>
      <span className="ami-sr" role="status">{said}</span>
    </section>
  );
}

const css = `
.ami-knows { container-type: inline-size; }
.ami-knows:focus { outline: none; }
.ami-knows__map { position: relative; }
/* Everything is placed from the middle, so growing by a row glides instead of jumping */
.ami-knows__map[data-wide] { overflow: hidden; transition: height 360ms var(--ease); }
.ami-knows__map[data-wide] .ami-knows__layer { position: absolute; top: 50%; left: 0; width: 100%; transform: translateY(-50%); }
.ami-knows__layer > svg { position: absolute; inset: 0; fill: none; }
.ami-knows path { stroke: var(--strong); stroke-width: 1.25; transition: stroke 200ms; }
.ami-knows g[data-off] path { stroke: var(--line); }
.ami-knows g[data-lit] path { stroke: var(--ink); }
.ami-knows g[data-live] path { stroke: var(--accent); }
.ami-knows g path[data-dash] { stroke: var(--surface); stroke-width: 2; stroke-dasharray: 3 21; animation: ami-knows-dash 1.2s linear infinite; }
.ami-knows path[data-tie] { stroke: var(--ink); animation-duration: 420ms; }
.ami-knows path[data-light] { stroke: var(--accent); stroke-width: 3; stroke-linecap: round; stroke-dasharray: 0.16 2; stroke-dashoffset: 0.17; opacity: 0; animation: ami-knows-light 800ms ease-in-out; }
.ami-knows path[data-light="in"] { animation-direction: reverse; }
.ami-knows :is(li > button, .ami-knows__agent) { position: relative; display: flex; align-items: center; gap: 10px; width: 100%; height: 52px; padding: 0 12px; border: 1px solid var(--line); border-radius: 8px; background: var(--surface); text-align: left; }
.ami-knows li > button, .ami-knows button.ami-knows__agent { cursor: pointer; transition: border-color 160ms, background-color 160ms; }
.ami-knows li > button:is(:hover, [data-tied]), .ami-knows button.ami-knows__agent:hover { border-color: var(--strong); background: var(--bg); }
.ami-knows li > button[aria-expanded="true"], .ami-knows__agent[aria-expanded="true"] { border-color: var(--ink) !important; }
.ami-knows li > button[data-live] { border-color: var(--accent); background: color-mix(in srgb, var(--accent) 6%, var(--surface)); }
.ami-knows li > button[data-off] { border-style: dashed; }
.ami-knows li > button[data-off] b { color: var(--muted); font-weight: 400; }
.ami-knows li > button > i { position: absolute; inset: -1px; border: 1.5px solid var(--accent); border-radius: 8px; opacity: 0; pointer-events: none; animation: ami-knows-glow 1000ms ease-out; }
.ami-knows__map :is(button, .ami-knows__agent) > span:not(.ami-face) { flex: 1; min-width: 0; line-height: 1.35; }
.ami-knows__map b { display: block; overflow: hidden; font-weight: 500; text-overflow: ellipsis; white-space: nowrap; }
.ami-knows__map small { display: block; overflow: hidden; color: var(--muted); font-size: 12px; text-overflow: ellipsis; white-space: nowrap; }
.ami-knows__agent { border-color: var(--strong) !important; }
.ami-knows__agent b { font-weight: 600; }
.ami-knows__map[data-wide] .ami-knows__agent { position: absolute; height: 74px; transform: translate(-50%, -50%); }
.ami-knows__map[data-wide] li { position: absolute; }
.ami-knows__map:not([data-wide]) { padding: 12px; }
.ami-knows__map:not([data-wide]) ul { position: relative; display: grid; gap: 6px; margin: 0 0 0 13px; padding: 10px 0 0 18px; }
.ami-knows__map:not([data-wide]) ul::before { content: attr(aria-label); color: var(--muted); font-size: 12px; }
.ami-knows__map:not([data-wide]) li { position: relative; }
/* Everything hangs off the agent's left edge */
.ami-knows__map:not([data-wide]) ul::after { content: ""; position: absolute; top: 0; bottom: 26px; left: 0; border-left: 1px solid var(--strong); }
.ami-knows__map:not([data-wide]) ul:not(:last-of-type)::after { bottom: 0; }
.ami-knows__map:not([data-wide]) li::before { content: ""; position: absolute; top: 26px; left: -18px; width: 18px; border-top: 1px solid var(--strong); }
.ami-knows__none { padding: 18px 16px; color: var(--muted); }
.ami-knows__map[data-wide] .ami-knows__none { position: absolute; bottom: 0; }
.ami-knows__panel > div { padding: 10px 10px 14px 16px; border-top: 1px solid var(--line); }
.ami-knows__panel > div > header { display: flex; align-items: center; gap: 8px; }
.ami-knows__panel h4 { flex: 1; min-width: 0; font-size: 14px; font-weight: 600; letter-spacing: -0.02em; overflow-wrap: anywhere; }
.ami-knows__panel > div > header .ami-btn { width: 32px; padding: 0; }
.ami-knows dl { display: flex; flex-wrap: wrap; gap: 8px 28px; margin: 4px 0 12px; }
.ami-knows dl > div { min-width: 0; }
.ami-knows dt { color: var(--muted); font-size: 12px; }
.ami-knows dd { overflow-wrap: anywhere; }
.ami-knows a { color: var(--accent); }
.ami-knows__panel li button { display: flex; align-items: center; justify-content: space-between; gap: 10px; width: 100%; min-height: 36px; height: auto; padding: 0 8px 0 0; border: 0; border-top: 1px solid var(--line); border-radius: 0; background: transparent; }
.ami-knows__add { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 6px; }
.ami-knows__add label { display: flex; align-items: center; justify-content: center; gap: 7px; flex: 1 1 100%; min-height: 60px; border: 1px dashed var(--strong); border-radius: 8px; color: var(--body); cursor: pointer; }
.ami-knows__add label:hover { background: var(--bg); }
.ami-knows__add label:has(:focus-visible) { outline: 2px solid var(--accent); outline-offset: 2px; }
.ami-knows__switch { display: grid; place-items: center; min-width: 38px; min-height: 32px; padding: 0; border: 0; border-radius: 6px; background: transparent; cursor: pointer; }
.ami-knows__switch i { position: relative; width: 30px; height: 18px; border-radius: 9px; background: var(--muted); transition: background-color 160ms; }
.ami-knows__switch i::after { content: ""; position: absolute; top: 2px; left: 2px; width: 14px; height: 14px; border-radius: 50%; background: var(--surface); transition: transform 160ms var(--ease); }
.ami-knows__switch[aria-checked="true"] i { background: var(--ink); }
.ami-knows__switch[aria-checked="true"] i::after { transform: translateX(12px); }
.ami-knows__undo { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 9px 10px 9px 16px; border-top: 1px solid var(--line); color: var(--muted); }
.ami-knows__undo > span { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ami-knows__undo .ami-btn { color: var(--ink); }
@keyframes ami-knows-dash { from { stroke-dashoffset: 24; } to { stroke-dashoffset: 0; } }
@keyframes ami-knows-light { 0% { opacity: 0; stroke-dashoffset: 0.17; } 25%, 75% { opacity: 1; } to { opacity: 0; stroke-dashoffset: -1; } }
@keyframes ami-knows-glow { 0% { opacity: 0; } 25% { opacity: 1; } to { opacity: 0; } }
@media (pointer: coarse) { .ami-knows__switch, .ami-knows__panel > div > header .ami-btn { min-width: 44px; min-height: 44px; } .ami-knows__panel li button { min-height: 44px; } }
`;
