"use client";

import * as React from "react";

/*
 * Comments Panel: comments beside a document. A comment that starts with /edit is a change the
 * assistant can run. Self-contained; MIT, amami-ui.
 */

export type CommentAuthor = { name: string; avatar?: string };
export type PanelComment = {
  id: string;
  author: CommentAuthor;
  createdAt: string | number | Date;
  /** Text that starts with /edit becomes a change you can run */
  text: string;
  resolved?: boolean;
};

export type CommentsPanelProps = {
  /** New comments show at once; add them here with the same id when they are saved */
  comments: PanelComment[];
  currentUser: CommentAuthor;
  /** Return a promise: Running shows until it settles, a rejection offers another try */
  onRunEdit?: (comment: PanelComment) => void | Promise<unknown>;
  onAdd?: (comment: PanelComment) => void;
  onResolve?: (comment: PanelComment, resolved: boolean) => void;
  onClose?: () => void;
  title?: string;
  className?: string;
};

/* amami:shared core mark clock ago face motion seen flip panel icon */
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

/** just now, 4m ago, 2h ago, 3d ago */
function formatAgo(at: number, now: number) {
  const m = Math.floor(Math.max(0, now - at) / 60_000);
  if (m < 1) return "just now";
  if (m < 60) return `${m}m ago`;
  if (m < 1440) return `${Math.floor(m / 60)}h ago`;
  return `${Math.floor(m / 1440)}d ago`;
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

const TABS = [["open", "Open"], ["edits", "Edits"], ["resolved", "Resolved"]] as const;
type Tab = (typeof TABS)[number][0];
const EMPTY: Record<Tab, string> = {
  open: "No open comments. Write one below.", edits: "Start a comment with /edit to suggest a change.", resolved: "Comments you resolve land here.",
};
const EDIT = /^\/edit(\s+|$)/i;
const time = (at: PanelComment["createdAt"]) => new Date(at).getTime() || 0;

function Photo({ author }: { author: CommentAuthor }) {
  const [broken, setBroken] = React.useState(false);
  return <Face name={author.name} logo={author.avatar && !broken ? <img src={author.avatar} alt="" onError={() => setBroken(true)} /> : undefined} />;
}

export function CommentsPanel({ comments, currentUser, onRunEdit, onAdd, onResolve, onClose, title = "Comments", className }: CommentsPanelProps) {
  const id = React.useId();
  const list = React.useRef<HTMLDivElement>(null);
  const tabs = React.useRef<HTMLDivElement>(null);
  const made = React.useRef(0);
  const toEnd = React.useRef(false);
  const alive = React.useRef(true);
  const [tab, setTab] = React.useState<Tab>("open");
  const [order, setOrder] = React.useState<"old" | "new">("old");
  const [text, setText] = React.useState("");
  const [added, setAdded] = React.useState<PanelComment[]>([]);
  const [marks, setMarks] = React.useState<Record<string, boolean>>({});
  const [runs, setRuns] = React.useState<Record<string, "running" | "done" | "failed">>({});
  const [said, setSaid] = React.useState("");
  const now = useClock(true, 30_000);
  const root = React.useRef<HTMLElement>(null);
  const rows = React.useRef<HTMLDivElement>(null);
  useSeen(root);
  useFlip(rows);

  React.useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  React.useEffect(() => {
    if (!toEnd.current || !list.current) return;
    toEnd.current = false;
    list.current.scrollTop = order === "old" ? list.current.scrollHeight : 0;
  });

  const all = [...comments, ...added.filter((a) => !comments.some((c) => c.id === a.id))]
    .map((c) => ({ ...c, resolved: marks[c.id] ?? c.resolved ?? false }));
  const inTab = (c: PanelComment, t: Tab) => (t === "resolved" ? !!c.resolved : !c.resolved && (t === "open" || EDIT.test(c.text)));
  const shown = all.filter((c) => inTab(c, tab)).sort((a, b) => (order === "old" ? 1 : -1) * (time(a.createdAt) - time(b.createdAt)));

  const add = () => {
    const body = text.trim();
    if (!body) return;
    const comment = { id: `${id}-${Date.now()}-${++made.current}`, author: currentUser, createdAt: Date.now(), text: body };
    setAdded((a) => [...a, comment]);
    setText("");
    setTab(tab === "edits" && EDIT.test(body) ? "edits" : "open");
    toEnd.current = true;
    setSaid("Comment added");
    onAdd?.(comment);
  };
  const run = async (comment: PanelComment) => {
    setRuns((r) => ({ ...r, [comment.id]: "running" }));
    let end: "done" | "failed" = "done";
    try { await onRunEdit?.(comment); } catch { end = "failed"; }
    if (!alive.current) return;
    setRuns((r) => ({ ...r, [comment.id]: end }));
    setSaid(end === "done" ? "Change applied" : "The change could not be applied");
  };
  const resolve = (comment: PanelComment) => {
    const next = !comment.resolved;
    setMarks((m) => ({ ...m, [comment.id]: next }));
    setSaid(next ? "Resolved" : "Reopened");
    onResolve?.(comment, next);
    // The comment leaves this tab, so the list takes the focus
    list.current?.focus({ preventScroll: true });
  };
  const onTabKey = (e: React.KeyboardEvent) => {
    const at = TABS.findIndex(([t]) => t === tab);
    const to = { ArrowRight: (at + 1) % 3, ArrowLeft: (at + 2) % 3, Home: 0, End: 2 }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    setTab(TABS[to][0]);
    tabs.current?.querySelectorAll("button")[to].focus();
  };

  return (
    <section ref={root} className={cx("ami ami-comments ami-panel", className)} aria-label={title}>
      <Base />
      <PanelStyle />
      <MotionStyle />
      <style href="ami-comments-1" precedence="ami">{css}</style>
      <header className="ami-head">
        <h3>{title}</h3>
        <div className="ami-head__end">
          <select aria-label="Order" value={order} onChange={(e) => setOrder(e.target.value as "old" | "new")}>
            <option value="old">Oldest first</option>
            <option value="new">Newest first</option>
          </select>
          {onClose && <button type="button" className="ami-btn ami-comments__close" data-kind="quiet" aria-label={`Close ${title.toLowerCase()}`} onClick={onClose}><Icon name="x" /></button>}
        </div>
      </header>
      <div ref={tabs} role="tablist" aria-label="Filter" className="ami-comments__tabs" onKeyDown={onTabKey}>
        {TABS.map(([t, name]) => (
          <button key={t} id={`${id}-${t}`} type="button" role="tab" aria-selected={tab === t} aria-controls={`${id}-list`} tabIndex={tab === t ? 0 : -1} onClick={() => setTab(t)}>
            {name} <span key={all.filter((c) => inTab(c, t)).length} className="ami-swap">{all.filter((c) => inTab(c, t)).length}</span>
          </button>
        ))}
      </div>
      <div ref={list} id={`${id}-list`} role="tabpanel" aria-labelledby={`${id}-${tab}`} tabIndex={0} className="ami-comments__list">
        <div key={tab} ref={rows}>
        {shown.map((c, i) => {
          const edit = EDIT.test(c.text);
          const state = runs[c.id];
          return (
            <div key={c.id} data-flip={c.id}>
            <article className="ami-in" style={{ "--i": Math.min(i, 8) } as React.CSSProperties} aria-label={`${edit ? "Edit" : "Comment"} by ${c.author.name}`}>
              <Photo author={c.author} />
              <div>
                <header>
                  <b title={c.author.name}>{c.author.name}</b>
                  <time dateTime={time(c.createdAt) ? new Date(c.createdAt).toISOString() : undefined} suppressHydrationWarning>{formatAgo(time(c.createdAt), now)}</time>
                  <button type="button" className="ami-btn" data-kind="quiet" aria-label={`${c.resolved ? "Reopen" : "Resolve"} comment by ${c.author.name}`} onClick={() => resolve(c)}>
                    {c.resolved ? "Reopen" : "Resolve"}
                  </button>
                </header>
                {edit ? (
                  <div className="ami-comments__edit">
                    <p dir="auto"><span className="ami-mono">/edit</span> {c.text.replace(EDIT, "") || "Nothing to change yet."}</p>
                    {(onRunEdit || state) && (
                      <div>
                        {state === "done" ? <span className="ami-swap"><Mark state="done" />Applied</span> : (
                          <>
                            <button type="button" className="ami-btn" aria-disabled={state === "running"} onClick={() => { if (state !== "running") void run(c); }}>
                              {state === "running" ? <span className="ami-shimmer">Running</span> : state === "failed" ? "Try again" : "Run edit"}
                            </button>
                            {state && <Mark state={state} />}
                            {state === "failed" && <span className="ami-swap">Could not be applied</span>}
                          </>
                        )}
                      </div>
                    )}
                  </div>
                ) : <p dir="auto">{c.text}</p>}
              </div>
            </article>
            </div>
          );
        })}
        {!shown.length && <p className="ami-comments__empty ami-in">{EMPTY[tab]}</p>}
        </div>
      </div>
      <form onSubmit={(e) => { e.preventDefault(); add(); }}>
        <textarea
          className="ami-input" rows={2} dir="auto" value={text} aria-label="Write a comment" placeholder="Comment, or /edit to suggest a change"
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key !== "Enter" || e.shiftKey || e.nativeEvent.isComposing || e.keyCode === 229) return;
            e.preventDefault();
            add();
          }}
        />
        <button type="submit" className="ami-btn" data-kind="primary" disabled={!text.trim()}>{EDIT.test(text) ? "Suggest" : "Comment"}</button>
      </form>
      <span role="status" className="ami-sr">{said}</span>
    </section>
  );
}

const css = `
.ami-comments { display: flex; flex-direction: column; max-width: 420px; }
.ami-comments select { min-height: 32px; padding: 0 4px; border: 1px solid transparent; border-radius: 6px; background: var(--surface); color: var(--muted); cursor: pointer; }
.ami-comments select:hover { border-color: var(--strong); }
.ami-comments__close { width: 32px; padding: 0; }
.ami-comments__tabs { display: flex; gap: 20px; padding: 0 16px; border-bottom: 1px solid var(--line); }
.ami-comments__tabs button { min-height: 40px; margin-bottom: -1px; padding: 0; border: 0; border-bottom: 2px solid transparent; background: none; color: var(--muted); cursor: pointer; transition: border-color 200ms, color 200ms; }
.ami-comments__tabs button:hover { color: var(--ink); }
.ami-comments__tabs button[aria-selected="true"] { border-color: var(--ink); color: var(--ink); font-weight: 500; }
.ami-comments__tabs span { margin-left: 2px; color: var(--muted); font-weight: 400; }
.ami-comments__list { min-height: 200px; max-height: 420px; overflow-y: auto; overscroll-behavior: contain; }
.ami-comments__list:focus-visible { outline-offset: -3px; }
.ami-comments article { display: grid; grid-template-columns: 26px minmax(0, 1fr); gap: 10px; padding: 12px 8px 14px 16px; }
.ami-comments [data-flip] + [data-flip] { border-top: 1px solid var(--line); }
.ami-comments article .ami-face { margin-top: 3px; }
.ami-comments .ami-face > img { width: 100%; height: 100%; object-fit: cover; }
.ami-comments article header { display: flex; align-items: center; gap: 8px; min-height: 32px; }
.ami-comments article header b { overflow: hidden; font-weight: 600; text-overflow: ellipsis; white-space: nowrap; }
.ami-comments time { color: var(--muted); font-size: 12px; white-space: nowrap; }
.ami-comments article header .ami-btn { margin-left: auto; padding: 0 8px; color: var(--muted); font-weight: 400; }
.ami-comments article header .ami-btn:hover { color: var(--ink); }
.ami-comments article p { padding-right: 8px; color: var(--body); line-height: 1.5; white-space: pre-wrap; overflow-wrap: anywhere; }
.ami-comments__edit { margin: 2px 8px 0 0; border: 1px solid var(--line); border-radius: 8px; }
.ami-comments__edit > p { padding: 8px 12px !important; }
.ami-comments__edit .ami-mono { color: var(--accent); }
.ami-comments__edit > div { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; padding: 6px 12px 6px 6px; border-top: 1px solid var(--line); }
.ami-comments__edit > div > span:not(.ami-mark) { display: inline-flex; align-items: center; gap: 6px; min-height: 32px; padding-left: 6px; }
.ami-comments__empty { padding: 20px 16px; color: var(--muted); }
.ami-comments form { display: grid; justify-items: end; gap: 8px; padding: 12px; border-top: 1px solid var(--line); }
.ami-comments textarea { display: block; resize: none; line-height: 1.5; }
@media (pointer: coarse) { .ami-comments__tabs button { min-height: 44px; } }
`;
