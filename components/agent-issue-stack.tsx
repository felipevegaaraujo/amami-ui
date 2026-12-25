"use client";

import * as React from "react";

/*
 * Agent Issue Stack: what your agents are on, one issue at a time. It goes on by itself and
 * waits while you read. Self-contained; MIT, amami-ui.
 */

export type AgentIssue = {
  id: string;
  title: string;
  text?: string;
  icon?: React.ReactNode;
  /** Tint behind the icon */
  color?: string;
  ref?: { kind: "pr" | "merged" | "branch"; label: string };
  time?: string;
  priority?: "urgent" | "high" | "medium" | "low";
  /** Users it touches */
  users?: number;
  diff?: { add: number; del: number };
  owner?: { id: string; name: string; logo?: React.ReactNode; working?: boolean };
};

export type AgentIssueStackProps = {
  issues: AgentIssue[];
  variant?: "stack" | "cycle";
  autoPlay?: boolean;
  /** ms each issue stays in front, at least 1200 */
  interval?: number;
  label?: string;
  onChange?: (issue: AgentIssue, index: number) => void;
  className?: string;
};

/* amami:shared core mark flip count panel icon face motion seen */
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

/** 950, 12.4k, 1.2M */
function formatCount(n: number) {
  const safe = Number.isFinite(n) ? n : 0;
  const size = Math.abs(safe);
  if (size < 1000) return `${Math.round(safe)}`;
  const [by, unit] = size < 999_500 ? [1000, "k"] : size < 999_500_000 ? [1e6, "M"] : [1e9, "B"];
  const value = safe / by;
  return `${Math.abs(value) < 99.95 ? +value.toFixed(1) : Math.round(value)}${unit}`;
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

const PRIORITY = { urgent: ["Urgent", 3], high: ["High", 3], medium: ["Medium", 2], low: ["Low", 1] } as const;
const REFS = { pr: "Pull request", merged: "Merged pull request", branch: "Branch" } as const;

function Tile({ issue }: { issue: AgentIssue }) {
  return (
    <span className="ami-issue__tile" aria-hidden="true" style={issue.color ? { background: `color-mix(in srgb, ${issue.color} 14%, var(--surface))` } : undefined}>
      {issue.icon ?? <Icon name={issue.ref ? "branch" : "tool"} />}
    </span>
  );
}

function Body({ issue }: { issue: AgentIssue }) {
  const [word, bars] = PRIORITY[issue.priority ?? "medium"];
  return (
    <>
      <div className="ami-issue__top">
        <Tile issue={issue} />
        {issue.ref && <span className="ami-issue__ref ami-mono" title={`${REFS[issue.ref.kind]} ${issue.ref.label}`}><span className="ami-sr">{REFS[issue.ref.kind]} </span>{issue.ref.label}</span>}
        {issue.ref?.kind === "merged" && <span className="ami-issue__merged">Merged</span>}
        {issue.time && <span className="ami-issue__time">{issue.time}</span>}
      </div>
      <h3 title={issue.title}>{issue.title}</h3>
      <p>{issue.text}</p>
      <div className="ami-issue__foot">
        <span className="ami-issue__prio" data-urgent={issue.priority === "urgent" || undefined}>
          <svg viewBox="0 0 12 12" aria-hidden="true">{[0, 1, 2].map((i) => <path key={i} d={`M${2 + i * 4} 10.5V${7.5 - i * 2.5}`} data-on={i < bars || undefined} />)}</svg>
          {word}<span className="ami-sr"> priority</span>
        </span>
        {issue.users !== undefined && <span title={`${issue.users.toLocaleString("en")} users affected`}>{formatCount(issue.users)} {issue.users === 1 ? "user" : "users"}</span>}
        {issue.diff && <span><span className="ami-sr">Lines added and removed: </span><span data-add="">+{formatCount(issue.diff.add)}</span> <span data-del="">-{formatCount(issue.diff.del)}</span></span>}
        {issue.owner && (
          <span className="ami-issue__owner">
            {issue.owner.working ? <Mark state="running" /> : <Face name={issue.owner.name} logo={issue.owner.logo} />}
            <span>{issue.owner.name}{issue.owner.working && " is on it"}</span>
          </span>
        )}
      </div>
    </>
  );
}

export function AgentIssueStack({ issues, variant = "stack", autoPlay = true, interval = 3200, label = "Issues", onChange, className }: AgentIssueStackProps) {
  const section = React.useRef<HTMLElement>(null);
  const root = React.useRef<HTMLDivElement>(null);
  const [front, setFront] = React.useState({ id: "", index: 0 });
  const [stopped, setStopped] = React.useState(false);
  const [near, setNear] = React.useState({ over: false, focus: false });
  const [still, setStill] = React.useState(false);
  const swipe = React.useRef<number | null>(null);
  useSeen(section);
  useFlip(root);

  const n = issues.length;
  // Hold on to the issue, not its place, when the list changes
  const kept = issues.findIndex((i) => i.id === front.id);
  const at = kept >= 0 ? kept : Math.max(0, Math.min(front.index, n - 1));
  // The issue that just left the front slides off while the next one comes up
  const lead = React.useRef(issues[at]);
  const [gone, setGone] = React.useState<AgentIssue | null>(null);
  React.useLayoutEffect(() => {
    const was = lead.current;
    lead.current = issues[at];
    if (was && was.id !== issues[at]?.id && variant === "stack") setGone(was);
  }, [issues, at, variant]);
  React.useEffect(() => {
    if (!gone) return;
    const timer = setTimeout(() => setGone(null), 420);
    return () => clearTimeout(timer);
  }, [gone]);
  const paused = stopped || still || near.over || near.focus;

  const go = (to: number) => {
    if (n < 2) return;
    const index = ((to % n) + n) % n;
    setFront({ id: issues[index].id, index });
    onChange?.(issues[index], index);
  };
  const latest = React.useRef(go);
  React.useEffect(() => { latest.current = go; });

  React.useEffect(() => {
    const quiet = window.matchMedia?.("(prefers-reduced-motion: reduce)");
    const check = () => setStill(document.hidden || !!quiet?.matches);
    check();
    document.addEventListener("visibilitychange", check);
    quiet?.addEventListener?.("change", check);
    return () => { document.removeEventListener("visibilitychange", check); quiet?.removeEventListener?.("change", check); };
  }, []);
  React.useEffect(() => {
    if (!autoPlay || paused || n < 2) return;
    const timer = setTimeout(() => latest.current(at + 1), Math.max(1200, interval));
    return () => clearTimeout(timer);
  }, [autoPlay, paused, n, at, interval]);

  const issue = issues[at];
  if (!issue) {
    return (
      <section className={cx("ami ami-issue", className)} aria-label={label}>
        <Base /><PanelStyle /><MotionStyle /><style href="ami-issue-1" precedence="ami">{css}</style>
        <p className="ami-issue__empty">Issues show up here once an agent finds one.</p>
      </section>
    );
  }
  const cycle = variant === "cycle";
  const before = cycle && n > 2 ? issues[(at - 1 + n) % n] : undefined;
  const after = cycle && n > 1 ? issues[(at + 1) % n] : undefined;
  const strip = (x: AgentIssue, to: number) => (
    <button key={x.id} type="button" data-flip={x.id} className="ami-issue__strip ami-swap" onClick={() => { go(to); root.current?.focus(); }}>
      <Tile issue={x} /><span title={x.title}>{x.title}</span>{x.time && <span className="ami-issue__time">{x.time}</span>}
    </button>
  );

  return (
    <section
      ref={section}
      className={cx("ami ami-issue", className)} aria-roledescription="carousel" aria-label={label}
      onPointerEnter={(e) => e.pointerType !== "touch" && setNear((s) => ({ ...s, over: true }))} onPointerLeave={() => setNear((s) => ({ ...s, over: false }))}
      onFocus={() => setNear((s) => ({ ...s, focus: true }))} onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setNear((s) => ({ ...s, focus: false })); }}
      onKeyDown={(e) => {
        const to = { ArrowRight: at + 1, ArrowDown: at + 1, ArrowLeft: at - 1, ArrowUp: at - 1, Home: 0, End: n - 1 }[e.key];
        if (to === undefined || e.metaKey || e.ctrlKey || e.altKey) return;
        e.preventDefault();
        go(to);
      }}
    >
      <Base />
      <PanelStyle />
      <MotionStyle />
      <style href="ami-issue-1" precedence="ami">{css}</style>
      <div ref={root} className="ami-issue__view" tabIndex={0} role="group" aria-label={`${label}, use the arrow keys`} data-variant={variant} data-behind={cycle ? undefined : Math.min(2, n - 1)}>
        {!cycle && n > 2 && <i key={`b${issue.id}`} aria-hidden="true" />}
        {!cycle && n > 1 && <i key={`a${issue.id}`} aria-hidden="true" />}
        {before && strip(before, at - 1)}
        <article
          key={issue.id} data-flip={cycle ? issue.id : undefined} aria-roledescription="slide" aria-label={`${at + 1} of ${n}: ${issue.title}`}
          onPointerDown={(e) => { swipe.current = e.clientX; }}
          onPointerUp={(e) => { const d = swipe.current === null ? 0 : e.clientX - swipe.current; swipe.current = null; if (Math.abs(d) > 40) go(at + (d < 0 ? 1 : -1)); }}
          onPointerCancel={() => { swipe.current = null; }}
        >
          <Body issue={issue} />
        </article>
        {gone && !cycle && <div key={`gone-${gone.id}`} className="ami-issue__gone" aria-hidden="true"><Body issue={gone} /></div>}
        {after && strip(after, at + 1)}
      </div>
      {n > 1 && (
        <footer>
          <span>{at + 1} of {n}</span>
          {autoPlay && <button type="button" className="ami-btn" data-kind="quiet" aria-label={stopped ? "Play" : "Pause"} onClick={() => setStopped(!stopped)}><Icon name={stopped ? "play" : "pause"} size={14} /></button>}
          <button type="button" className="ami-btn" aria-label="Previous issue" onClick={() => go(at - 1)}><Icon name="left" size={14} /></button>
          <button type="button" className="ami-btn" aria-label="Next issue" onClick={() => go(at + 1)}><Icon name="right" size={14} /></button>
        </footer>
      )}
      <span className="ami-sr" aria-live="polite">{paused || !autoPlay ? `${at + 1} of ${n}: ${issue.title}` : ""}</span>
    </section>
  );
}

const css = `
.ami-issue { container-type: inline-size; width: 100%; max-width: 420px; }
.ami-issue__view { position: relative; border-radius: 8px; }
.ami-issue__view:focus-visible { outline-offset: 4px; }
.ami-issue__view[data-behind="1"] { padding-top: 8px; }
.ami-issue__view[data-behind="2"] { padding-top: 16px; }
.ami-issue__view > i { position: absolute; top: 0; left: 24px; right: 24px; height: 40px; border: 1px solid var(--line); border-radius: 8px; background: var(--surface); }
.ami-issue__view > i + i { top: 8px; left: 12px; right: 12px; }
.ami-issue__view[data-behind="1"] > i { left: 12px; right: 12px; }
.ami-issue__view > :is(article, .ami-issue__gone) { position: relative; display: grid; grid-template-rows: auto auto 40px auto; gap: 4px; min-height: 154px; padding: 12px 14px; border: 1px solid var(--strong); border-radius: 8px; background: var(--surface); touch-action: pan-y; }
.ami-issue__view[data-variant="stack"] > article { animation: ami-issue-up 420ms var(--ease); }
.ami-issue__view[data-variant="cycle"] > article { animation: ami-issue-open 380ms var(--ease); }
.ami-issue__view[data-variant="cycle"] > article > :not(.ami-issue__top) { animation: ami-swap 300ms var(--ease) 120ms backwards; }
.ami-issue__view > .ami-issue__gone { position: absolute; left: 0; right: 0; bottom: 0; pointer-events: none; animation: ami-issue-off 420ms var(--ease) forwards; }
.ami-issue__view > i { animation: ami-issue-back 420ms var(--ease); }
.ami-issue__top { display: flex; align-items: center; gap: 9px; min-width: 0; margin-bottom: 4px; }
.ami-issue__tile { flex: none; display: grid; place-items: center; width: 26px; height: 26px; border-radius: 6px; background: var(--fill); }
.ami-issue__tile svg { max-width: 16px; max-height: 16px; }
.ami-issue__ref { min-width: 0; font-size: 12px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ami-issue__merged { color: var(--muted); font-size: 12px; }
.ami-issue__time { flex: none; margin-left: auto; color: var(--muted); font-size: 12px; }
.ami-issue h3 { min-width: 0; font-size: 14px; font-weight: 600; letter-spacing: -0.02em; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ami-issue__view p { display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; color: var(--body); overflow: hidden; }
.ami-issue__foot { display: flex; align-items: center; gap: 14px; min-width: 0; min-height: 22px; margin-top: 4px; color: var(--muted); font-size: 12px; white-space: nowrap; }
.ami-issue__prio { display: inline-flex; align-items: center; gap: 6px; color: var(--ink); }
.ami-issue__prio svg { width: 12px; height: 12px; fill: none; stroke: var(--line); stroke-width: 2.4; stroke-linecap: round; }
.ami-issue__prio [data-on] { stroke: currentColor; }
.ami-issue__prio[data-urgent] { color: var(--bad); }
.ami-issue__foot [data-add] { color: var(--good); }
.ami-issue__foot [data-del] { color: var(--bad); }
.ami-issue__owner { display: inline-flex; align-items: center; gap: 6px; min-width: 0; margin-left: auto; }
.ami-issue__owner > span:last-child { overflow: hidden; text-overflow: ellipsis; }
.ami-issue__owner .ami-face { width: 20px; height: 20px; font-size: 11px; }
.ami-issue__view[data-variant="cycle"] { display: grid; gap: 6px; }
.ami-issue__strip { display: flex; align-items: center; gap: 9px; width: 100%; min-width: 0; min-height: 44px; padding: 6px 14px; border: 1px solid var(--line); border-radius: 8px; background: var(--surface); color: var(--muted); text-align: left; cursor: pointer; }
.ami-issue__strip:hover { border-color: var(--strong); color: var(--ink); }
.ami-issue__strip > span:nth-child(2) { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ami-issue > footer { display: flex; align-items: center; gap: 6px; margin-top: 9px; color: var(--muted); font-size: 12px; }
.ami-issue > footer > span { margin-right: auto; }
.ami-issue > footer .ami-btn { width: 32px; padding: 0; color: var(--ink); }
.ami-issue__empty { padding: 20px 14px; border: 1px dashed var(--strong); border-radius: 8px; color: var(--muted); }
@keyframes ami-issue-up { from { transform: translateY(-8px) scale(0.95); } }
@keyframes ami-issue-back { from { opacity: 0; transform: translateY(-8px) scale(0.96); } }
@keyframes ami-issue-off { to { opacity: 0; transform: translateY(34px); } }
@keyframes ami-issue-open { from { clip-path: inset(0 0 110px round 8px); } to { clip-path: inset(0 round 8px); } }
@container (max-width: 320px) { .ami-issue__strip .ami-issue__merged { color: var(--muted); font-size: 12px; }
.ami-issue__time { display: none; } .ami-issue__foot { gap: 10px; } }
@media (pointer: coarse) { .ami-issue > footer .ami-btn { width: 40px; } }
@media (prefers-reduced-motion: reduce) { .ami-issue__view > .ami-issue__gone { display: none; } }
`;
