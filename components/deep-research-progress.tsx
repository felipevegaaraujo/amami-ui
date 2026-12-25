"use client";

import * as React from "react";

/*
 * Deep Research Progress: the pages an agent reads on the left, the report it writes from
 * them on the right, and a line from the page being read to its section. Self-contained; MIT, amami-ui.
 */

export type ResearchSource = {
  id: string;
  title: string;
  domain: string;
  logo?: React.ReactNode;
  status: "queued" | "reading" | "read" | "skipped";
  /** What it found, in the page's own words */
  quote?: string;
  /** The part of the quote to mark */
  mark?: string;
  /** Ids of the sections it feeds */
  sections?: string[];
};
export type ResearchSection = {
  id: string;
  title: string;
  status: "queued" | "writing" | "done";
  summary?: string;
  words?: number;
  /** Source ids */
  cites?: string[];
  /** The agent was asked to look further here */
  deeper?: boolean;
};

export type DeepResearchProgressProps = {
  question: string;
  sources: ResearchSource[];
  sections: ResearchSection[];
  agent?: { id: string; name: string; model?: string; logo?: React.ReactNode };
  /** Seconds since it started */
  elapsed?: number;
  status?: "running" | "done" | "stopped";
  onStop?: () => void;
  onDeeper?: (sectionId: string) => void;
  onOpen?: () => void;
  /** The source list never shows fewer rows than this */
  rows?: number;
  className?: string;
};

/* amami:shared core mark width panel icon face firm motion seen roll */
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

const READ = { queued: ["queued", "Next"], reading: ["running", "Reading"], read: ["done", "Read"], skipped: ["stopped", "Skipped"] } as const;
const WRITE = { queued: "queued", writing: "running", done: "done" } as const;
const ROW = 50;
const clock = (s: number) => { const n = Math.max(0, Math.floor(Number.isFinite(s) ? s : 0)); return `${Math.floor(n / 60)}:${String(n % 60).padStart(2, "0")}`; };
const plural = (n: number, one: string) => `${one}${n === 1 ? "" : "s"}`;

export function DeepResearchProgress({
  question, sources, sections, agent = { id: "research", name: "Research agent" }, elapsed, status = "running", onStop, onDeeper, onOpen, rows = 4, className,
}: DeepResearchProgressProps) {
  const id = React.useId();
  const root = React.useRef<HTMLElement>(null);
  const body = React.useRef<HTMLDivElement>(null);
  const list = React.useRef<HTMLUListElement>(null);
  const report = React.useRef<HTMLOListElement>(null);
  const width = useWidth(body);
  const [openId, setOpenId] = React.useState<string | null>(null);
  const [stop, setStop] = React.useState<string | null>(null);
  const [link, setLink] = React.useState<{ d: string; x: number; y: number; away: boolean } | null>(null);
  const early = React.useRef(new Set(sources.map((s) => s.id)));
  const cited = React.useRef(new Set(sections.flatMap((s) => (s.cites ?? []).map((c) => `${s.id}/${c}`))));
  useSeen(root);

  const live = status === "running";
  const wide = width >= 640;
  const reading = live ? sources.find((s) => s.status === "reading") : undefined;
  const goal = reading && sections.find((s) => reading.sections?.includes(s.id) && s.status !== "done");
  const read = sources.filter((s) => s.status === "read").length;
  const written = sections.filter((s) => s.status === "done").length;
  const words = sections.reduce((n, s) => n + (Number.isFinite(s.words) ? s.words! : 0), 0);
  const cites = new Set(sections.flatMap((s) => s.cites ?? [])).size;
  const tab = sources.some((s) => s.id === stop) ? stop : reading?.id ?? sources[0]?.id;

  const measure = React.useCallback(() => {
    const box = body.current;
    const from = list.current?.querySelector<HTMLElement>("[data-reading]");
    const to = report.current?.querySelector<HTMLElement>("[data-goal]");
    let next: typeof link = null;
    if (wide && box && list.current && from && to) {
      const base = box.getBoundingClientRect();
      const view = list.current.getBoundingClientRect();
      const a = from.getBoundingClientRect();
      const b = to.getBoundingClientRect();
      const mid = a.top + a.height / 2;
      // A row that is scrolled away keeps its line at the edge it left by
      const y = Math.min(view.bottom - 1, Math.max(view.top + 1, mid)) - base.top;
      const v = b.top + 21 - base.top;
      const x = view.right - base.left;
      const z = b.left - base.left;
      const m = Math.round((x + z) / 2) + 0.5;
      const r = Math.min(8, Math.abs(v - y) / 2, (z - x) / 2);
      const s = Math.sign(v - y);
      next = { d: r < 1 ? `M${x} ${y}H${z}` : `M${x} ${y}H${m - r}Q${m} ${y} ${m} ${y + r * s}V${v - r * s}Q${m} ${v} ${m + r} ${v}H${z}`, x: z, y: v, away: mid < view.top || mid > view.bottom };
    }
    setLink((old) => (JSON.stringify(old) === JSON.stringify(next) ? old : next));
  }, [wide]);
  React.useLayoutEffect(measure);
  React.useEffect(() => {
    if (typeof ResizeObserver === "undefined" || !report.current) return;
    const watch = new ResizeObserver(measure);
    watch.observe(report.current);
    if (list.current) watch.observe(list.current);
    return () => watch.disconnect();
  }, [measure]);

  // The page being read stays in view, unless someone is looking around in the list
  React.useEffect(() => {
    const box = list.current;
    const row = box?.querySelector<HTMLElement>("[data-reading]");
    if (!box || !row || box.contains(document.activeElement) || box.matches(":hover")) return;
    const top = row.offsetTop - (box.clientHeight - row.offsetHeight) / 2;
    const still = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    box.scrollTo?.({ top, behavior: still ? "auto" : "smooth" });
  }, [reading?.id]);

  const quote = (s: ResearchSource) => {
    const at = s.mark ? s.quote!.indexOf(s.mark) : -1;
    return at < 0 ? s.quote : <>{s.quote!.slice(0, at)}<mark>{s.mark}</mark>{s.quote!.slice(at + s.mark!.length)}</>;
  };
  const says = !live ? (status === "done" ? "The report is ready" : "Research stopped") : reading ? `Reading ${reading.title}${goal ? ` for ${goal.title}` : ""}` : sections.find((s) => s.status === "writing") ? `Writing ${sections.find((s) => s.status === "writing")!.title}` : "";

  return (
    <section ref={root} className={cx("ami ami-panel ami-research", className)} aria-label={`Deep research: ${question}`} data-live={live || undefined}>
      <Base />
      <PanelStyle />
      <MotionStyle />
      <style href="ami-research-1" precedence="ami">{css}</style>
      <header className="ami-head">
        <Face name={agent.name} logo={agent.logo} />
        <h3>{agent.name}</h3>
        {agent.model && <span>{agent.model}</span>}
        <span className="ami-head__end">
          <span key={status} className="ami-swap">{status === "done" ? <><Mark state="done" />Ready</> : status === "stopped" ? <><Mark state="stopped" />Stopped</> : <><Mark state="running" />{elapsed !== undefined ? clock(elapsed) : "Working"}</>}</span>
          {live && onStop && <button type="button" className="ami-btn" {...firm(onStop)}><Icon name="stop" size={14} />Stop</button>}
          {status === "done" && onOpen && <button type="button" className="ami-btn ami-swap" data-kind="primary" onClick={onOpen}>Open report</button>}
        </span>
      </header>
      <div ref={body} className="ami-research__body" data-wide={wide || undefined}>
        <div className="ami-research__left" style={{ minHeight: Math.min(sources.length, Math.max(1, rows) + 0.5) * ROW }}>
          <ul
            ref={list} aria-label="Sources" onScroll={measure}
            onKeyDown={(e) => {
              const keys = [...e.currentTarget.querySelectorAll<HTMLElement>("button")];
              const here = keys.indexOf(e.target as HTMLElement);
              const to = { ArrowDown: here + 1, ArrowUp: here - 1, Home: 0, End: keys.length - 1 }[e.key];
              if (e.key === "Escape" && openId) { e.preventDefault(); setOpenId(null); }
              if (to === undefined) return;
              e.preventDefault();
              keys[to]?.focus();
            }}
          >
            {sources.map((s, i) => {
              const open = openId === s.id;
              const now = s === reading;
              return (
                <li key={s.id} className="ami-in" style={{ "--i": early.current.has(s.id) ? i : 0 } as React.CSSProperties}>
                  <button type="button" data-reading={now || undefined} data-status={s.status} tabIndex={s.id === tab ? 0 : -1} aria-expanded={open} aria-controls={`${id}-${i}`} onFocus={() => setStop(s.id)} onClick={() => setOpenId(open ? null : s.id)}>
                    <Face name={s.domain} logo={s.logo} />
                    <span className={now ? "ami-shimmer" : undefined}><b title={s.title}>{s.title}</b><small>{s.domain}</small></span>
                    <Mark state={s.status === "reading" && !live ? "stopped" : READ[s.status][0]} />
                    <span className="ami-sr">, {s.status === "reading" && !live ? "Stopped" : READ[s.status][1]}</span>
                  </button>
                  <div id={`${id}-${i}`} className="ami-fold" data-open={open || undefined}>
                    <div><p className="ami-research__quote">{s.quote ? quote(s) : s.status === "queued" ? "Not read yet." : s.status === "skipped" ? "Skipped, nothing here for this report." : "Nothing quoted from here yet."}</p></div>
                  </div>
                </li>
              );
            })}
            {!sources.length && <li className="ami-research__none">Pages show up here as the agent finds them.</li>}
          </ul>
        </div>
        <ol ref={report} aria-label="Report">
          {sections.map((s, i) => {
            const now = live && s.status === "writing";
            const from = (s.cites ?? []).map((c) => sources.find((x) => x.id === c)).filter((x) => !!x);
            return (
              <li key={s.id} data-goal={s === goal || undefined} data-status={s.status} className="ami-in" style={{ "--i": i + 1 } as React.CSSProperties}>
                <div>
                  <Mark state={s.status === "writing" && !live ? "stopped" : WRITE[s.status]} />
                  <h4 className={now ? "ami-shimmer" : undefined}>{s.title}</h4>
                  {s.deeper ? <span className="ami-chip ami-swap">Digging deeper</span> : live && onDeeper && s.status !== "done" && <button type="button" className="ami-btn" aria-label={`Dig deeper: ${s.title}`} onClick={() => onDeeper(s.id)}>Dig deeper</button>}
                </div>
                {s.summary && <p className="ami-swap">{s.summary}</p>}
                {(from.length > 0 || !!s.words || (s === goal && !wide)) && (
                  <small>
                    {from.length > 0 && <span className="ami-research__cites">{from.slice(0, 5).map((x) => <span key={x.id} className={cited.current.has(`${s.id}/${x.id}`) ? undefined : "ami-research__drop"} title={x.title}><Face name={x.domain} logo={x.logo} /></span>)}</span>}
                    {from.length > 0 && <span>{from.length} {plural(from.length, "source")}</span>}
                    {!!s.words && <span><Roll text={s.words.toLocaleString("en-US")} /> {plural(s.words, "word")}</span>}
                    {s === goal && !wide && <span className="ami-shimmer">Reading {reading!.domain}</span>}
                  </small>
                )}
              </li>
            );
          })}
          {!sections.length && <li className="ami-research__none">The outline shows up here once the agent has one.</li>}
        </ol>
        {link && (
          <svg aria-hidden="true">
            <path key={`${reading?.id}>${goal?.id}`} className="ami-draw" pathLength={1} d={link.d} data-away={link.away || undefined} />
            <path key={`run-${reading?.id}`} data-run pathLength={1} d={link.d} />
            <circle key={`dot-${reading?.id}`} cx={link.x} cy={link.y} r={3} />
          </svg>
        )}
      </div>
      <footer>
        <span><Icon name="link" size={14} /><Roll text={String(read)} /> of {sources.length} read</span>
        <span><Icon name="copy" size={14} /><Roll text={String(cites)} /> cited</span>
        <span><Icon name="edit" size={14} /><Roll text={words.toLocaleString("en-US")} /> {plural(words, "word")}</span>
        <span className="ami-research__ring">
          <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><circle cx="8" cy="8" r="6" /><circle cx="8" cy="8" r="6" pathLength={1} style={{ strokeDashoffset: 1 - (sections.length ? written / sections.length : 0) }} /></svg>
          {written} of {sections.length} sections written
        </span>
      </footer>
      <span className="ami-sr" role="status">{says}</span>
    </section>
  );
}

const css = `
.ami-research { container-type: inline-size; }
.ami-research .ami-head { gap: 4px 10px; }
.ami-research .ami-head__end > span { display: inline-flex; align-items: center; gap: 7px; }
.ami-research__body { position: relative; }
.ami-research__body[data-wide] { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1.2fr); gap: 52px; }
.ami-research__body > svg { position: absolute; inset: 0; width: 100%; height: 100%; fill: none; pointer-events: none; }
.ami-research__body > svg path { stroke: var(--accent); stroke-width: 1.5; }
.ami-research__body > svg path[data-away] { stroke: color-mix(in srgb, var(--accent) 45%, var(--surface)); }
.ami-research__body > svg path[data-run] { stroke-width: 3.5; stroke-linecap: round; stroke-dasharray: 0.08 2; stroke-dashoffset: 0.09; animation: ami-research-run 1.8s ease-in-out 700ms infinite backwards; }
.ami-research__body > svg circle { fill: var(--accent); animation: ami-research-dot 260ms var(--ease) 600ms backwards; }
.ami-research__left { position: relative; border-right: 1px solid var(--line); }
.ami-research__left > ul { padding: 0; overflow-y: auto; }
.ami-research__body[data-wide] .ami-research__left > ul { position: absolute; inset: 0; }
.ami-research__body:not([data-wide]) .ami-research__left { min-height: 0 !important; border-right: 0; border-bottom: 1px solid var(--line); }
.ami-research__body:not([data-wide]) .ami-research__left > ul { position: relative; max-height: 225px; }
.ami-research li > button { display: flex; align-items: center; gap: 10px; width: 100%; height: ${ROW}px; padding: 0 14px 0 16px; border: 0; background: transparent; text-align: left; cursor: pointer; transition: background-color 200ms; }
.ami-research li > button:is(:hover, [aria-expanded="true"]) { background: var(--bg); }
.ami-research li > button[data-reading] { background: color-mix(in srgb, var(--accent) 7%, var(--surface)); }
.ami-research li > button:focus-visible { outline-offset: -2px; border-radius: 6px; }
.ami-research li > button > span:not(.ami-face, .ami-mark, .ami-sr) { flex: 1; min-width: 0; line-height: 1.35; }
.ami-research b { display: block; overflow: hidden; font-weight: 500; text-overflow: ellipsis; white-space: nowrap; }
.ami-research li > button:is([data-status="queued"], [data-status="skipped"]) b { color: var(--muted); font-weight: 400; }
.ami-research small { color: var(--muted); font-size: 12px; }
.ami-research__quote { padding: 4px 16px 12px 52px; color: var(--body); font-size: 13px; overflow-wrap: anywhere; }
.ami-research__quote mark { background: color-mix(in srgb, var(--accent) 16%, var(--surface)); color: var(--ink); }
.ami-research ol { padding: 10px 14px 10px 0; }
.ami-research__body:not([data-wide]) ol { padding: 8px 12px 10px; }
.ami-research ol > li { padding: 5px 0 10px 14px; border-left: 2px solid transparent; }
.ami-research__body:not([data-wide]) ol > li { padding-left: 6px; }
.ami-research__body[data-wide] ol > li[data-goal] { border-color: var(--accent); }
.ami-research ol > li > div { display: flex; align-items: center; gap: 10px; min-height: 32px; }
.ami-research h4 { flex: 1; min-width: 0; font-size: 14px; font-weight: 500; overflow-wrap: anywhere; }
.ami-research ol > li[data-status="queued"] h4 { color: var(--muted); font-weight: 400; }
.ami-research ol .ami-btn { min-height: 28px; padding: 0 9px; font-size: 12px; }
.ami-research ol p { padding-left: 24px; color: var(--body); overflow-wrap: anywhere; }
.ami-research ol small { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 12px; min-height: 24px; padding-left: 24px; }
.ami-research__cites { display: inline-flex; }
.ami-research__cites > span { display: grid; }
.ami-research__cites > span + span { margin-left: -6px; }
.ami-research__cites .ami-face { width: 20px; height: 20px; font-size: 11px; box-shadow: 0 0 0 1px var(--surface); }
.ami-research__drop { animation: ami-research-drop 460ms var(--ease) backwards; }
.ami-research__none { padding: 14px 16px; color: var(--muted); }
.ami-research > footer { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 18px; padding: 10px 16px; border-top: 1px solid var(--line); color: var(--muted); font-size: 12px; }
.ami-research > footer > span { display: inline-flex; align-items: center; gap: 6px; }
.ami-research > footer > span .ami-roll { color: var(--ink); }
.ami-research__ring { margin-left: auto; }
.ami-research__ring circle { fill: none; stroke: var(--line); stroke-width: 2.5; }
.ami-research__ring circle + circle { stroke: var(--ink); stroke-dasharray: 1; transform: rotate(-90deg); transform-origin: center; transition: stroke-dashoffset 600ms var(--ease); }
@keyframes ami-research-run { 0% { opacity: 0; stroke-dashoffset: 0.09; } 20%, 70% { opacity: 1; } to { opacity: 0; stroke-dashoffset: -1; } }
@keyframes ami-research-dot { from { r: 0; } }
@keyframes ami-research-drop { from { opacity: 0; transform: translate(-26px, -10px) scale(0.6); } }
@media (prefers-reduced-motion: reduce) { .ami-research__body > svg path[data-run] { display: none; } }
@media (pointer: coarse) { .ami-research ol .ami-btn { min-height: 40px; } }
@container (max-width: 420px) { .ami-research__ring { margin-left: 0; } }
`;
