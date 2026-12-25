"use client";

import * as React from "react";

/*
 * Agent Router: requests come in on the left, a router reads each one and hands it to the agent
 * that fits, or to a person when it isn't sure. Self-contained; MIT, amami-ui.
 */

export type RouterAgent = {
  id: string;
  name: string;
  model?: string;
  status?: "idle" | "active";
  /** What it is doing right now */
  activity?: string;
  /** How busy it is, 0 to 1 */
  load?: number;
  /** Requests waiting for it */
  queue?: number;
  /** A person, who gets what the router isn't sure about */
  human?: boolean;
  logo?: React.ReactNode;
};

export type RouterRequest = {
  id: string;
  title: string;
  from?: string;
  /** Where it came in: email, chat, ticket, call, slack or your own word */
  channel?: string;
  icon?: React.ReactNode;
  /** The first line of the message */
  preview?: string;
  status: "new" | "routing" | "routed" | "escalated" | "done";
  /** The agent it went to */
  to?: string;
  /** How sure the router is, 0 to 1 */
  confidence?: number;
  /** By agent id, 0 to 1 */
  scores?: Record<string, number>;
  reason?: string;
  tags?: (string | { label: string })[];
};

export type AgentRouterProps = {
  router: RouterAgent;
  agents: RouterAgent[];
  /** Newest first */
  requests: RouterRequest[];
  /** How many requests show */
  max?: number;
  /** Lets people send an open request to another agent */
  onReroute?: (request: RouterRequest, agentId: string) => void;
  onSelect?: (request: RouterRequest) => void;
  title?: string;
  className?: string;
};

/* amami:shared core mark flip width panel icon face motion seen roll */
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

const WORDS: Record<RouterRequest["status"], { mark: MarkState; word: string }> = {
  new: { mark: "queued", word: "New" }, routing: { mark: "running", word: "Being read" }, routed: { mark: "done", word: "Routed" },
  escalated: { mark: "waiting", word: "Needs a person" }, done: { mark: "done", word: "Done" },
};
const percent = (n: number) => `${Math.round(Math.min(1, Math.max(0, Number.isFinite(n) ? n : 0)) * 100)}%`;
type Box = { x: number; y: number; w: number; h: number };

/** An elbow with round corners from a, across at x or along at y, to b. */
function elbow(ax: number, ay: number, mid: number, bx: number, by: number) {
  if (Math.abs(ay - by) < 1) return `M${ax} ${ay}H${bx}`;
  const s = by > ay ? 1 : -1;
  const r = Math.min(8, Math.abs(by - ay) / 2, Math.abs(mid - ax), Math.abs(bx - mid));
  return `M${ax} ${ay}H${mid - r}Q${mid} ${ay} ${mid} ${ay + r * s}V${by - r * s}Q${mid} ${by} ${mid + r} ${by}H${bx}`;
}

/** Three columns, or one with everything hanging off a line on the left. */
function layout(requests: number, agents: number, width: number) {
  const wide = width >= 700;
  const RH = 62;
  const AH = 66;
  const stack = (n: number, h: number) => n * h + Math.max(0, n - 1) * 10;
  if (wide) {
    const side = Math.min(300, (width - 32 - 190 - 96) / 2);
    const height = Math.max(stack(requests, RH), stack(agents, AH), 104) + 40;
    const mid = height / 2;
    const router: Box = { x: 16 + side + (width - 32 - side * 2 - 190) / 2, y: mid - 52, w: 190, h: 104 };
    const list = (n: number, h: number, x: number): Box[] => Array.from({ length: n }, (_, i) => ({ x, y: mid - stack(n, h) / 2 + i * (h + 10), w: side, h }));
    const from = list(requests, RH, 16);
    const to = list(agents, AH, width - 16 - side);
    const lane = [(16 + side + router.x) / 2, (router.x + router.w + width - 16 - side) / 2];
    return {
      wide, height, router, from, to,
      into: from.map((b) => elbow(b.x + b.w, b.y + b.h / 2, lane[0], router.x, mid)),
      out: to.map((b) => elbow(router.x + router.w, mid, lane[1], b.x, b.y + b.h / 2)),
    };
  }
  const from = Array.from({ length: requests }, (_, i): Box => ({ x: 34, y: 12 + i * (RH + 8), w: width - 46, h: RH }));
  const router: Box = { x: 12, y: 12 + requests * (RH + 8) + 14, w: width - 24, h: 92 };
  const to = Array.from({ length: agents }, (_, i): Box => ({ x: 34, y: router.y + router.h + 22 + i * (AH + 8), w: width - 46, h: AH }));
  return {
    wide, router, from, to, height: router.y + router.h + 22 + agents * (AH + 8) + 6,
    into: from.map((b) => `M${b.x} ${b.y + b.h / 2}H30Q22 ${b.y + b.h / 2} 22 ${b.y + b.h / 2 + 8}V${router.y}`),
    out: to.map((b) => `M22 ${router.y + router.h}V${b.y + b.h / 2 - 8}Q22 ${b.y + b.h / 2} 30 ${b.y + b.h / 2}H${b.x}`),
  };
}

export function AgentRouter({ router, agents, requests, max = 4, onReroute, onSelect, title = "Agent router", className }: AgentRouterProps) {
  const id = React.useId();
  const root = React.useRef<HTMLElement>(null);
  const box = React.useRef<HTMLDivElement>(null);
  const width = useWidth(box) || 760;
  const [open, setOpen] = React.useState<string | null>(null);
  const [only, setOnly] = React.useState<string | null>(null);
  const [stop, setStop] = React.useState(0);
  // Only what changes after the first look sends a light down its line
  const key = (r: RouterRequest) => `${r.id}|${r.status}|${r.to ?? ""}`;
  const [before] = React.useState(() => new Set(requests.map(key)));
  useSeen(root);
  useFlip(box);

  const staff = [...new Map(agents.map((a) => [a.id, a])).values()];
  const all = [...new Map(requests.map((r) => [r.id, r])).values()];
  const shown = all.slice(0, Math.max(1, Math.floor(max) || 1));
  const map = layout(shown.length, staff.length, width);
  const slot = (r: RouterRequest) => staff.findIndex((a) => a.id === r.to);
  const placed = (r: RouterRequest) => (r.status === "routed" || r.status === "escalated" || r.status === "done") && slot(r) >= 0;
  const reading = all.find((r) => r.status === "routing");
  const latest = reading ?? shown.find((r) => r.confidence !== undefined);
  const chosen = all.find((r) => r.id === open);
  const count = (...s: RouterRequest["status"][]) => all.filter((r) => s.includes(r.status)).length;
  const status = [count("routing") && `${count("routing")} being read`, count("escalated") && `${count("escalated")} ${count("escalated") === 1 ? "needs" : "need"} a person`, `${count("routed", "done")} routed`].filter(Boolean).join(", ");
  const nameOf = (a?: string) => staff.find((s) => s.id === a)?.name;
  const told = all.find(placed);

  const clear = (r: RouterRequest) => (chosen ? chosen === r : only === null || r.to === only);
  const onIn = (i: number) => shown[i].status === "routing" || (chosen === shown[i]) || (only !== null && shown[i].to === only);
  const onOut = (i: number) => (chosen ? placed(chosen) && slot(chosen) === i : only !== null ? staff[i].id === only : told ? slot(told) === i : false);
  const close = () => { const i = shown.findIndex((r) => r.id === open); setOpen(null); (box.current?.querySelectorAll<HTMLElement>("[data-stop]")[Math.max(0, i)])?.focus(); };
  const move = (e: React.KeyboardEvent) => {
    const stops = [...box.current!.querySelectorAll<HTMLElement>("[data-stop]")];
    const i = stops.indexOf(document.activeElement as HTMLElement);
    const cross = !map.wide ? undefined : e.key === "ArrowRight" && i < shown.length ? Math.min(stops.length - 1, shown.length + i) : e.key === "ArrowLeft" && i >= shown.length ? Math.max(0, Math.min(shown.length - 1, i - shown.length)) : i;
    const to = { ArrowDown: i + 1, ArrowUp: i - 1, ArrowRight: cross ?? i + 1, ArrowLeft: cross ?? i - 1, Home: 0, End: stops.length - 1 }[e.key];
    if (i < 0 || to === undefined) return;
    e.preventDefault();
    stops[Math.min(stops.length - 1, Math.max(0, to))]?.focus();
  };
  const tab = (i: number) => ({ "data-stop": "", tabIndex: i === Math.min(stop, shown.length + staff.length - 1) ? 0 : -1, onFocus: () => setStop(i) });
  const at = (b: Box, i: number) => ({ left: b.x, top: b.y, width: b.w, height: b.h, "--i": i }) as React.CSSProperties;
  const light = (r: RouterRequest, d: string, late = false) => !before.has(key(r)) && <i key={`${key(r)}${late}`} className="ami-dispatch__light" data-person={r.status === "escalated" || undefined} style={{ offsetPath: `path("${d}")` }} />;

  return (
    <section
      ref={root} className={cx("ami ami-panel ami-dispatch", className)} aria-label={title}
      onKeyDown={(e) => {
        if (e.key !== "Escape" || (!chosen && only === null)) return;
        e.preventDefault();
        if (chosen) close(); else setOnly(null);
      }}
    >
      <Base />
      <PanelStyle />
      <MotionStyle />
      <style href="ami-dispatch-1" precedence="ami">{css}</style>
      <header className="ami-head"><h3>{title}</h3><span>{all.length ? status : "Nothing has come in yet"}</span></header>
      <p className="ami-sr" role="status">{told ? `${told.title}: ${told.status === "escalated" ? "needs a person, " : ""}goes to ${nameOf(told.to)}` : ""}</p>
      <div ref={box} className="ami-dispatch__map" style={{ height: map.height }} onKeyDown={move}>
        <svg width={width} height={map.height} aria-hidden="true">
          {map.into.map((d, i) => <path key={`in${i}`} className="ami-draw" pathLength={1} style={{ "--i": 3 } as React.CSSProperties} d={d} />)}
          {map.out.map((d, i) => <path key={`out${i}`} className="ami-draw" pathLength={1} style={{ "--i": 8 } as React.CSSProperties} d={d} />)}
          {map.into.map((d, i) => onIn(i) && <path key={`onin${shown[i].id}`} data-on={shown[i].status === "routing" ? "live" : ""} d={d} />)}
          {map.out.map((d, i) => onOut(i) && <path key={`onout${i}`} data-on="" d={d} />)}
        </svg>
        {shown.map((r, i) => r.status === "routing" && light(r, map.into[i]))}
        {shown.map((r) => placed(r) && light(r, map.out[slot(r)], true))}
        <ul aria-label="Requests">
          {shown.map((r, i) => (
            <li key={r.id} data-flip={r.id} className="ami-in" style={at(map.from[i], before.has(key(r)) ? i : 0)}>
              <button type="button" {...tab(i)} aria-expanded={chosen === r} data-dim={!clear(r) || undefined} onClick={() => { setOnly(null); if (chosen === r) return setOpen(null); setOpen(r.id); onSelect?.(r); }}>
                <span className="ami-dispatch__title" title={r.title}>{r.icon && <span aria-hidden="true">{r.icon}</span>}<b>{r.title}</b></span>
                <span key={key(r)} className="ami-dispatch__line ami-swap" data-status={r.status}>
                  <Mark state={WORDS[r.status].mark} />
                  <span className={r.status === "routing" ? "ami-shimmer" : undefined}>{r.status === "routed" && nameOf(r.to) ? `To ${nameOf(r.to)}` : WORDS[r.status].word}</span>
                  {r.confidence !== undefined && r.status !== "new" && r.status !== "routing" && <span>{percent(r.confidence)} sure</span>}
                </span>
              </button>
            </li>
          ))}
        </ul>
        <div className="ami-dispatch__hub ami-in" style={at(map.router, 4)} data-live={!!reading || undefined}>
          {reading && !before.has(key(reading)) && <em key={key(reading)} data-side={map.wide ? "left" : "top"} />}
          <span className="ami-dispatch__who"><Face name={router.name} logo={router.logo} /><span><b>{router.name}</b>{router.model && <span>{router.model}</span>}</span></span>
          <span className={cx("ami-dispatch__doing", reading && "ami-shimmer")} title={reading?.title}>{reading ? `Reading “${reading.title}”` : router.activity ?? "Waiting for the next one"}</span>
          <span className="ami-dispatch__bar" aria-hidden="true"><i style={{ transform: `scaleX(${reading ? 0 : Math.min(1, Math.max(0, latest?.confidence ?? 0))})` }} /></span>
        </div>
        <ul aria-label="Who takes them">
          {staff.map((a, i) => {
            const got = shown.find((r) => placed(r) && slot(r) === i);
            const waiting = a.human ? Math.max(a.queue ?? 0, all.filter((r) => r.status === "escalated" && r.to === a.id).length) : a.queue ?? 0;
            return (
              <li key={a.id} className="ami-in" style={at(map.to[i], 6 + i)}>
                <button type="button" {...tab(shown.length + i)} aria-pressed={only === a.id} data-person={(a.human && waiting > 0) || undefined} data-dim={((only !== null && only !== a.id) || (chosen && chosen.to !== a.id)) || undefined} onClick={() => { setOpen(null); setOnly(only === a.id ? null : a.id); }}>
                  {got && !before.has(key(got)) && <em key={key(got)} data-side="left" data-person={a.human || undefined} />}
                  {a.human && !a.logo ? <span className="ami-dispatch__person"><Icon name="user" /></span> : <Face name={a.name} logo={a.logo} />}
                  <span className="ami-dispatch__text"><b title={a.name}>{a.name}</b><span title={a.activity}>{a.activity ?? a.model ?? (a.human ? "Person" : "Ready")}</span></span>
                  <span className="ami-dispatch__queue">{waiting > 0 && <><Roll text={`${waiting}`} /> waiting</>}</span>
                  {a.load !== undefined && <span className="ami-dispatch__bar"><i aria-hidden="true" style={{ transform: `scaleX(${Math.min(1, Math.max(0, a.load || 0))})` }} /><span className="ami-sr">, {percent(a.load)} busy</span></span>}
                </button>
              </li>
            );
          })}
        </ul>
        {!all.length && map.wide && <p className="ami-dispatch__empty">Requests show up here as they come in.</p>}
      </div>
      {chosen && (
        <div role="dialog" aria-labelledby={`${id}-open`} className="ami-dispatch__detail ami-pop-in" key={chosen.id}>
          <div className="ami-dispatch__top"><h4 id={`${id}-open`}>{chosen.title}</h4><button type="button" className="ami-btn" onClick={close}>Close</button></div>
          {(chosen.from || chosen.channel || !!chosen.tags?.length) && <p className="ami-dispatch__from">{[chosen.from && `From ${chosen.from}`, chosen.channel && `by ${chosen.channel}`].filter(Boolean).join(" ")}{chosen.tags?.map((t, i) => <span key={i} className="ami-chip">{typeof t === "string" ? t : t.label}</span>)}</p>}
          {chosen.preview && <p>{chosen.preview}</p>}
          {chosen.reason && nameOf(chosen.to) && <p><b>Why {nameOf(chosen.to)}</b> {chosen.reason}</p>}
          <ul aria-label={onReroute ? "Send it to" : "Scores"}>
            {[...staff].sort((a, b) => (chosen.scores?.[b.id] ?? -1) - (chosen.scores?.[a.id] ?? -1)).map((a, i) => {
              const score = chosen.scores?.[a.id];
              const mine = chosen.to === a.id;
              return (
                <li key={a.id} data-on={mine || undefined}>
                  <span>{a.name}</span>
                  <span className="ami-dispatch__bar" aria-hidden="true">{score !== undefined && <i className="ami-grow-x" style={{ "--i": i * 2, transform: `scaleX(${Math.min(1, Math.max(0, score || 0))})` } as React.CSSProperties} />}</span>
                  <span>{score !== undefined ? percent(score) : ""}</span>
                  {onReroute && (mine ? <span className="ami-dispatch__here">Has it</span> : <button type="button" className="ami-btn" aria-label={`Send to ${a.name}`} onClick={() => { onReroute(chosen, a.id); }}>Send</button>)}
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </section>
  );
}

const css = `
.ami-dispatch { container-type: inline-size; }
.ami-dispatch__map { position: relative; }
.ami-dispatch__map > svg { position: absolute; inset: 0; }
.ami-dispatch__map > svg path { fill: none; stroke: var(--strong); }
.ami-dispatch__map > svg path[data-on] { stroke: var(--ink); stroke-width: 1.5; animation: ami-swap 260ms ease-out backwards; }
.ami-dispatch__map > svg path[data-on="live"] { stroke: var(--accent); }
.ami-dispatch__light { position: absolute; z-index: 1; left: 0; top: 0; width: 34px; height: 5px; border-radius: 3px; background: linear-gradient(90deg, transparent, var(--accent) 70%, transparent); opacity: 0; animation: ami-dispatch-go 760ms ease-in-out; pointer-events: none; }
.ami-dispatch__light[data-person] { background: linear-gradient(90deg, transparent, var(--warn) 70%, transparent); }
.ami-dispatch__map li, .ami-dispatch__hub { position: absolute; }
.ami-dispatch__map li > button, .ami-dispatch__hub { border: 1px solid var(--line); border-radius: 8px; background: var(--surface); text-align: left; overflow: hidden; }
.ami-dispatch__map li > button { position: relative; display: grid; width: 100%; height: 100%; padding: 6px 12px; align-content: center; cursor: pointer; transition: border-color 160ms, color 160ms; }
.ami-dispatch__map li > button:is(:hover, [aria-expanded="true"], [aria-pressed="true"]) { border-color: var(--ink); }
.ami-dispatch__map li > button[data-person] { border-color: var(--warn); }
.ami-dispatch__map li > button[data-dim] { color: var(--muted); }
.ami-dispatch__title { display: flex; align-items: center; gap: 6px; min-width: 0; }
.ami-dispatch__title > span { display: inline-grid; flex: none; width: 14px; height: 14px; }
.ami-dispatch b { font-weight: 500; }
.ami-dispatch__title b, .ami-dispatch__text > *, .ami-dispatch__who > span > *, .ami-dispatch__doing { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ami-dispatch__line { display: flex; align-items: center; gap: 6px; min-width: 0; color: var(--muted); font-size: 12px; white-space: nowrap; }
.ami-dispatch__line > span:nth-child(2) { min-width: 0; overflow: hidden; text-overflow: ellipsis; }
.ami-dispatch__line > span:nth-child(3) { margin-left: auto; }
.ami-dispatch__line[data-status="escalated"] > span:nth-child(2) { color: var(--warn); }
.ami-dispatch__hub { display: flex; flex-direction: column; justify-content: center; gap: 5px; padding: 8px 14px; border-color: var(--ink); }
.ami-dispatch__who { display: flex; align-items: center; gap: 9px; min-width: 0; line-height: 17px; }
.ami-dispatch__who > span:last-child { display: grid; min-width: 0; }
.ami-dispatch__who b + span, .ami-dispatch__doing, .ami-dispatch__text > span, .ami-dispatch__queue { color: var(--muted); font-size: 12px; }
.ami-dispatch__bar { position: relative; display: block; height: 3px; border-radius: 2px; background: var(--fill); }
.ami-dispatch__bar > i { position: absolute; inset: 0; border-radius: 2px; background: var(--ink); transform-origin: left; transition: transform 700ms var(--ease); }
.ami-dispatch__map ul:last-of-type li > button { grid-template-columns: 26px minmax(0, 1fr) auto; align-items: center; gap: 6px 10px; }
.ami-dispatch__person { display: grid; place-items: center; width: 26px; height: 26px; }
.ami-dispatch__text { display: grid; min-width: 0; line-height: 17px; }
.ami-dispatch__queue { align-self: start; white-space: nowrap; }
.ami-dispatch__map li .ami-dispatch__bar { grid-column: 2 / -1; }
.ami-dispatch em { --hide: inset(0 100% 0 0); --gone: inset(0 0 0 100%); position: absolute; inset: 0; background: color-mix(in srgb, var(--accent) 16%, transparent); clip-path: inset(50%); animation: ami-dispatch-fill 800ms ease-in-out 640ms backwards; pointer-events: none; }
.ami-dispatch em[data-side="top"] { --hide: inset(0 0 100%); --gone: inset(100% 0 0); }
.ami-dispatch em[data-person] { background: color-mix(in srgb, var(--warn) 18%, transparent); }
@keyframes ami-dispatch-go { from { offset-distance: 0%; opacity: 1; } to { offset-distance: 100%; opacity: 1; } }
@keyframes ami-dispatch-fill { from { clip-path: var(--hide); } 50% { clip-path: inset(0); } to { clip-path: var(--gone); } }
.ami-dispatch__empty { position: absolute; left: 16px; top: 50%; width: 30%; color: var(--muted); transform: translateY(-50%); }
.ami-dispatch__detail { padding: 10px 10px 14px 16px; border-top: 1px solid var(--line); background: var(--bg); color: var(--body); }
.ami-dispatch__top { display: flex; align-items: flex-start; justify-content: space-between; gap: 10px; }
.ami-dispatch h4 { min-width: 0; padding-top: 5px; color: var(--ink); font-size: 14px; font-weight: 600; overflow-wrap: anywhere; }
.ami-dispatch__detail p { margin-top: 3px; }
.ami-dispatch__detail p b { color: var(--ink); }
.ami-dispatch__from { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 8px; color: var(--muted); font-size: 12px; }
.ami-dispatch__detail ul { display: grid; gap: 4px; max-width: 520px; margin-top: 10px; }
.ami-dispatch__detail li { display: grid; grid-template-columns: minmax(0, 1fr) minmax(40px, 1.4fr) 38px 64px; align-items: center; gap: 12px; min-height: 30px; }
.ami-dispatch__detail li > span:nth-child(3) { color: var(--muted); font-size: 12px; text-align: right; }
.ami-dispatch__detail li[data-on] > :first-child { color: var(--ink); font-weight: 500; }
.ami-dispatch__detail .ami-dispatch__bar > i { background: var(--strong); }
.ami-dispatch__detail li[data-on] .ami-dispatch__bar > i { background: var(--ink); }
.ami-dispatch__detail li .ami-btn { min-height: 28px; padding: 0 10px; }
.ami-dispatch__here { color: var(--muted); font-size: 12px; text-align: center; }
`;
