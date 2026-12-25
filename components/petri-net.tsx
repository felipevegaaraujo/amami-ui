"use client";

import * as React from "react";

/*
 * Petri Net: agents that work in parallel and wait for each other. A step can start once every
 * place before it holds a token; a person's step waits for them. Self-contained; MIT, amami-ui.
 */

export type PetriPlace = {
  id: string;
  label: string;
  /** Its spot on the grid; halves are fine */
  col: number;
  row: number;
  /** What it starts with */
  tokens?: number;
  kind?: "end";
};

export type PetriTransition = {
  id: string;
  label: string;
  col: number;
  row: number;
  /** Place ids; each gives one token */
  inputs: string[];
  /** Place ids; each gets one token */
  outputs: string[];
  agent?: { id: string; name: string };
  /** Makes it a step that waits for approval */
  person?: { name: string; photo?: string };
};

export type PetriNetProps = {
  name: string;
  places: PetriPlace[];
  transitions: PetriTransition[];
  /** Step ids to run in order; an array runs several together. A person's step still waits for them. */
  run?: (string | string[])[];
  /** Start over when the run is through */
  loop?: boolean;
  /** ms before a step starts; the work itself takes twice as long */
  pace?: number;
  onFire?: (transitionId: string) => void;
  className?: string;
};

/* amami:shared core mark width panel icon motion seen roll morph */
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

const R = 17;
const CARD = { w: 138, h: 62 };
const ROW = 108;
type Net = { tokens: Record<string, number>; busy: string[]; fired: string[]; step: number; left: string[] };
const group = (run: PetriNetProps["run"], i: number) => { const g = run?.[i]; return g === undefined ? [] : Array.isArray(g) ? g : [g]; };

/** Columns take the width of what is in them; spare room goes into the gaps. */
function layout(places: PetriPlace[], transitions: PetriTransition[], width: number) {
  const wide = new Map<number, number>();
  for (const p of places) wide.set(p.col, Math.max(wide.get(p.col) ?? 0, 72));
  for (const t of transitions) wide.set(t.col, Math.max(wide.get(t.col) ?? 0, CARD.w));
  const cols = [...wide.keys()].sort((a, b) => a - b);
  const sum = [...wide.values()].reduce((a, b) => a + b, 0);
  const gap = cols.length > 1 ? Math.min(84, Math.max(24, (width - 32 - sum) / (cols.length - 1))) : 0;
  const total = sum + gap * Math.max(0, cols.length - 1);
  const full = Math.max(width, total + 32);
  const x = new Map<number, number>();
  let at = (full - total) / 2;
  for (const c of cols) { x.set(c, at + wide.get(c)! / 2); at += wide.get(c)! + gap; }
  const rows = [...places, ...transitions].map((n) => n.row);
  const top = Math.min(...rows);
  const col = new Map([...places.map((p) => [`p${p.id}`, p] as const), ...transitions.map((t) => [`t${t.id}`, t] as const)]);
  const back = transitions.some((t) => t.inputs.some((p) => col.get(`p${p}`)!.col >= t.col) || t.outputs.some((p) => col.get(`p${p}`)!.col <= t.col));
  const pad = back ? 78 : 48;
  const pos = (n: { col: number; row: number }) => ({ x: x.get(n.col)!, y: pad + (n.row - top) * ROW });
  const height = pad + (Math.max(...rows) - top) * ROW + 58;

  const arcs = transitions.flatMap((t) => {
    const c = pos(t);
    const side = (ids: string[], out: boolean) => {
      const ends = ids.map((id) => ({ id, at: pos(col.get(`p${id}`)!) }));
      const direct = ends.filter((e) => (out ? e.at.x > c.x : e.at.x < c.x)).sort((a, b) => a.at.y - b.at.y);
      return ends.map(({ id, at: p }) => {
        const key = `${t.id}|${out ? "out" : "in"}|${id}`;
        const i = direct.findIndex((e) => e.id === id);
        if (i < 0) {
          // The place sits on the wrong side, so the line goes over the top
          const [from, to] = [[c.x + (out ? 20 : -20), c.y - CARD.h / 2], [p.x, p.y - R]];
          const lift = Math.min(from[1], to[1]) - 44;
          const [a, b] = out ? [from, to] : [to, from];
          return { key, t: t.id, out, d: `M${a[0]} ${a[1]}C${a[0]} ${lift} ${b[0]} ${lift} ${b[0]} ${b[1]}`, tip: `M${b[0]} ${b[1]}l-3.5 -6h7Z` };
        }
        const y = c.y + (i - (direct.length - 1) / 2) * Math.min(18, 44 / direct.length);
        const [a, b] = out ? [[c.x + CARD.w / 2, y], [p.x - R, p.y]] : [[p.x + R, p.y], [c.x - CARD.w / 2, y]];
        const mid = (a[0] + b[0]) / 2;
        return { key, t: t.id, out, d: `M${a[0]} ${a[1]}C${mid} ${a[1]} ${mid} ${b[1]} ${b[0]} ${b[1]}`, tip: `M${b[0]} ${b[1]}l-6 -3.5v7Z` };
      });
    };
    return [...side(t.inputs, false), ...side(t.outputs, true)];
  });
  return { pos, arcs, full, height };
}

export function PetriNet({ name, places, transitions, run, loop = false, pace = 650, onFire, className }: PetriNetProps) {
  const id = React.useId();
  const box = React.useRef<HTMLDivElement>(null);
  const act = React.useRef<HTMLButtonElement>(null);
  const width = useWidth(box) || 760;
  const root = React.useRef<HTMLElement>(null);
  const more = React.useRef<HTMLDivElement>(null);
  useSeen(root);
  useMorph(more);
  const spots = [...new Map(places.filter((p) => Number.isFinite(p.col) && Number.isFinite(p.row)).map((p) => [p.id, p])).values()];
  const known = new Set(spots.map((p) => p.id));
  const steps = [...new Map(transitions.filter((t) => Number.isFinite(t.col) && Number.isFinite(t.row)).map((t) => [t.id, {
    ...t, inputs: [...new Set(t.inputs)].filter((p) => known.has(p)), outputs: [...new Set(t.outputs)].filter((p) => known.has(p)),
  }])).values()];
  const fresh = (): Net => ({ tokens: Object.fromEntries(spots.map((p) => [p.id, Math.max(0, Math.floor(p.tokens ?? 0) || 0)])), busy: [], fired: [], step: 0, left: group(run, 0).filter((s) => steps.some((t) => t.id === s)) });
  const [net, setNet] = React.useState<Net>(fresh);
  const [playing, setPlaying] = React.useState(!!run?.length);
  const [open, setOpen] = React.useState<string | null>(null);
  const [lit, setLit] = React.useState<string | null>(null);
  const [said, setSaid] = React.useState("");
  const timers = React.useRef(new Set<ReturnType<typeof setTimeout>>());
  React.useEffect(() => { const all = timers.current; return () => all.forEach(clearTimeout); }, []);

  const ready = (t: PetriTransition) => t.inputs.length > 0 && t.inputs.every((p) => (net.tokens[p] ?? 0) > 0) && !net.busy.includes(t.id);
  const over = !!run && net.step >= run.length;
  const actor = (t: PetriTransition) => t.person?.name ?? t.agent?.name;

  const fire = (list: PetriTransition[]) => {
    // Two steps can want the same token; the first one gets it
    const tokens = { ...net.tokens };
    const go = list.filter((t) => {
      if (net.busy.includes(t.id) || !t.inputs.length || !t.inputs.every((p) => tokens[p] > 0)) return false;
      t.inputs.forEach((p) => { tokens[p]--; });
      return true;
    });
    if (!go.length) return;
    const ids = go.map((t) => t.id);
    setNet({ ...net, tokens, busy: [...net.busy, ...ids] });
    setSaid(go.map((t) => `${actor(t) ?? t.label} started ${t.label}`).join(". "));
    ids.forEach((t) => onFire?.(t));
    const timer = setTimeout(() => {
      timers.current.delete(timer);
      setNet((n) => {
        const next = { ...n.tokens };
        go.forEach((t) => t.outputs.forEach((p) => { next[p] = (next[p] ?? 0) + 1; }));
        return { ...n, tokens: next, busy: n.busy.filter((b) => !ids.includes(b)), fired: [...new Set([...n.fired, ...ids])], left: n.left.filter((l) => !ids.includes(l)) };
      });
      setSaid(go.map((t) => `${t.label} is done`).join(". "));
    }, Math.max(0, pace) * 2);
    timers.current.add(timer);
  };
  const reset = () => {
    timers.current.forEach(clearTimeout);
    timers.current.clear();
    setNet(fresh());
    setSaid("");
  };

  // Each pass of this effect takes the run one step further
  React.useEffect(() => {
    if (!run || !playing) return;
    if (over) {
      if (!loop) return setPlaying(false);
      const again = setTimeout(reset, pace * 4);
      return () => clearTimeout(again);
    }
    if (!net.left.length) {
      if (net.busy.length) return;
      return setNet((n) => ({ ...n, step: n.step + 1, left: group(run, n.step + 1).filter((s) => steps.some((t) => t.id === s)) }));
    }
    const go = steps.filter((t) => net.left.includes(t.id) && !t.person && ready(t));
    if (!go.length) return;
    const timer = setTimeout(() => fire(go), Math.max(0, pace));
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [net, playing, over, loop, pace]);

  const stateOf = (t: PetriTransition): { mark: MarkState; word: string; kind: string } => {
    const held = t.inputs.filter((p) => net.tokens[p] > 0).length;
    if (net.busy.includes(t.id)) return { mark: "running", word: "Working", kind: "busy" };
    if (ready(t)) return t.person ? { mark: "waiting", word: "Needs approval", kind: "ask" } : { mark: "queued", word: "Can start", kind: "ready" };
    if (net.fired.includes(t.id)) return { mark: "done", word: "Done", kind: "done" };
    return { mark: "queued", word: `${held} of ${t.inputs.length} ready`, kind: "wait" };
  };
  const { pos, arcs, full, height } = steps.length + spots.length ? layout(spots, steps, width) : { pos: () => ({ x: 0, y: 0 }), arcs: [], full: width, height: 0 };
  const asking = steps.find((t) => t.person && ready(t));
  const chosen = steps.find((t) => t.id === open) ?? asking;
  // Tokens ride in as a step starts, and out so that they land as it ends
  const moving = arcs.filter((a) => net.busy.includes(a.t));
  const wait = { "--wait": `${Math.max(0, pace * 2 - 640)}ms` } as React.CSSProperties;
  const focus = lit ?? open;
  const labelOf = (p: string) => spots.find((s) => s.id === p)!.label;
  const close = () => { if (open !== null) document.getElementById(`${id}-${open}`)?.focus(); setOpen(null); };

  return (
    <section
      ref={root} className={cx("ami ami-panel ami-petri", className)} aria-label={name}
      onKeyDown={(e) => { if (e.key === "Escape" && open !== null) { e.preventDefault(); close(); } }}
    >
      <Base />
      <PanelStyle />
      <MotionStyle />
      <style href="ami-petri-1" precedence="ami">{css}</style>
      <header className="ami-head">
        <h3>{name}</h3>
        <span><Roll text={`${net.fired.length}`} /> of {steps.length} steps done</span>
        <div className="ami-head__end">
          {!!run?.length && !over && <button type="button" className="ami-btn" onClick={() => setPlaying(!playing)}><Icon name={playing ? "pause" : "play"} size={14} />{playing ? "Pause" : "Play"}</button>}
          {steps.length > 0 && <button type="button" className="ami-btn" onClick={() => { reset(); setPlaying(!!run?.length); }}><Icon name="retry" size={14} />Reset</button>}
        </div>
      </header>
      <p className="ami-sr" role="status">{asking && !net.busy.length ? `${asking.label} waits for ${asking.person!.name}` : said}</p>
      <div ref={box} className="ami-petri__scroll" role="region" aria-label={`${name}, diagram`} tabIndex={0}>
        {!height ? <p className="ami-petri__empty">Steps and what they wait for show up here.</p> : (
          <div style={{ width: full, height }}>
            <svg width={full} height={height} aria-hidden="true">
              {arcs.map((a, i) => {
                const t = steps.find((s) => s.id === a.t)!;
                const live = net.busy.includes(a.t);
                return <g key={a.key} data-live={live || undefined} data-ask={(!a.out && stateOf(t).kind === "ask") || undefined} data-on={focus === a.t || undefined}><path className="ami-draw" pathLength={1} d={a.d} style={{ "--i": 3 + i } as React.CSSProperties} /><path className="ami-in" data-tip="" d={a.tip} style={{ "--i": 12 + i * 1.5 } as React.CSSProperties} /></g>;
              })}
            </svg>
            <svg className="ami-petri__over" aria-hidden="true">
              {moving.map((a) => <path key={a.key} d={a.d} pathLength={1} data-out={a.out || undefined} style={wait} />)}
              {arcs.filter((a) => !a.out && asking?.id === a.t && !net.busy.includes(a.t)).map((a) => <path key={`ask ${a.key}`} d={a.d} pathLength={1} data-ask="" />)}
            </svg>
            {moving.map((a) => <i key={a.key} className="ami-petri__token" aria-hidden="true" data-out={a.out || undefined} style={{ ...wait, offsetPath: `path("${a.d}")` }} />)}
            <ul aria-label="Places">
              {spots.map((p, i) => {
                const n = net.tokens[p.id] ?? 0;
                const { x, y } = pos(p);
                return (
                  <li key={p.id} className="ami-in" style={{ left: x, top: y, "--i": i * 1.5 } as React.CSSProperties} data-end={p.kind} data-full={n > 0 || undefined} title={p.label}>
                    <span className="ami-petri__place" aria-hidden="true">
                      {p.kind === "end" && n > 0 ? <Icon name="check" /> : n > 4 ? n : Array.from({ length: n }, (_, k) => <i key={k} />)}
                    </span>
                    <span className="ami-petri__name">{p.label}</span>
                    <span className="ami-sr">, {n} {n === 1 ? "token" : "tokens"}</span>
                  </li>
                );
              })}
            </ul>
            <ol aria-label="Steps">
              {steps.map((t, i) => {
                const { x, y } = pos(t);
                const s = stateOf(t);
                return (
                  <li key={t.id}>
                    <button
                      id={`${id}-${t.id}`} type="button" aria-expanded={open === t.id} data-state={s.kind} title={t.label}
                      className="ami-in" style={{ left: x - CARD.w / 2, top: y - CARD.h / 2, width: CARD.w, height: CARD.h, "--i": 2 + i * 1.5 } as React.CSSProperties}
                      onClick={(e) => { const next = open === t.id ? null : t.id; setOpen(next); if (next && e.detail === 0) requestAnimationFrame(() => act.current?.focus()); }}
                      onPointerEnter={() => setLit(t.id)} onPointerLeave={() => setLit(null)} onFocus={() => setLit(t.id)} onBlur={() => setLit(null)}
                    >
                      <b className={s.kind === "busy" ? "ami-shimmer" : undefined}>{t.label}</b>
                      <span className="ami-petri__who">{t.person?.photo && <img src={t.person.photo} alt="" />}{actor(t)}</span>
                      <span className="ami-petri__state"><Mark state={s.mark} />{s.word}</span>
                    </button>
                  </li>
                );
              })}
            </ol>
          </div>
        )}
      </div>
      <div ref={more}>
      {chosen && (
        <div key={chosen.id} role="region" aria-labelledby={`${id}-open`} className="ami-petri__detail">
          <div>
            <h4 id={`${id}-open`}>{chosen.label}</h4>
            <span>{chosen.person && ready(chosen) ? `${chosen.person.name} has to approve this` : [actor(chosen), stateOf(chosen).word].filter(Boolean).join(", ")}</span>
            <div className="ami-head__end">
              {ready(chosen) && <button ref={act} type="button" className="ami-btn" data-kind="primary" onClick={() => { document.getElementById(`${id}-${chosen.id}`)?.focus(); fire([chosen]); }}>{chosen.person ? "Approve" : "Start"}</button>}
              {open !== null && <button type="button" className="ami-btn" onClick={close}>Close</button>}
            </div>
          </div>
          <dl>
            <div><dt>Needs</dt><dd>{chosen.inputs.length ? chosen.inputs.map((p) => <span key={p}><Mark state={net.tokens[p] > 0 ? "done" : "queued"} />{labelOf(p)}<span className="ami-sr">, {net.tokens[p] > 0 ? "there" : "missing"}</span></span>) : "Nothing, so it never starts"}</dd></div>
            {chosen.outputs.length > 0 && <div><dt>Gives</dt><dd>{chosen.outputs.map((p) => <span key={p}>{labelOf(p)}</span>)}</dd></div>}
          </dl>
        </div>
      )}
      </div>
    </section>
  );
}

const css = `
.ami-petri__empty { padding: 20px 16px; color: var(--muted); }
.ami-petri__scroll { overflow-x: auto; }
.ami-petri__scroll:focus-visible { outline-offset: -2px; }
.ami-petri__scroll > div { position: relative; }
.ami-petri__scroll svg { display: block; }
.ami-petri__scroll > div > svg { position: absolute; inset: 0; }
.ami-petri__scroll g path { fill: none; stroke: var(--strong); stroke-width: 1.25; transition: stroke 160ms; }
.ami-petri__scroll g path[data-tip] { fill: var(--strong); stroke: none; }
.ami-petri__scroll g[data-on] { --go: var(--ink); }
.ami-petri__scroll g[data-ask] { --go: var(--warn); }
.ami-petri__scroll g[data-live] { --go: color-mix(in srgb, var(--accent) 45%, var(--strong)); }
.ami-petri__scroll g:is([data-on], [data-ask], [data-live]) path { stroke: var(--go); stroke-width: 1.75; }
.ami-petri__scroll g:is([data-on], [data-ask], [data-live]) path[data-tip] { fill: var(--go); stroke: none; }
.ami-petri__scroll > div > .ami-petri__over { width: 100%; height: 100%; pointer-events: none; }
.ami-petri__over path { fill: none; stroke: var(--accent); stroke-width: 3; stroke-dasharray: 0.26 1.6; stroke-dashoffset: 0.26; animation: ami-petri-light 1.1s ease-in-out infinite; }
.ami-petri__over path[data-out] { animation: ami-petri-light 640ms ease-in-out var(--wait) backwards; }
.ami-petri__over path[data-ask] { stroke: var(--warn); animation-duration: 2.8s; }
.ami-petri__token { position: absolute; top: 0; left: 0; width: 9px; height: 9px; border-radius: 50%; background: var(--ink); opacity: 0; animation: ami-petri-ride 560ms ease-in-out; pointer-events: none; }
.ami-petri__token[data-out] { animation: ami-petri-ride 640ms ease-in-out var(--wait); }
.ami-petri__scroll button:is([data-state="busy"], [data-state="ask"])::after { content: ""; position: absolute; inset: 0; border-radius: 7px; background: linear-gradient(100deg, transparent, color-mix(in srgb, var(--accent) 16%, transparent), transparent) 255% 0 / 60% 100% no-repeat; animation: ami-petri-sheen 1.7s ease-in-out infinite; pointer-events: none; }
.ami-petri__scroll button[data-state="ask"]::after { background-image: linear-gradient(100deg, transparent, color-mix(in srgb, var(--warn) 20%, transparent), transparent); animation-duration: 3.2s; }
.ami-petri__scroll button[data-state="ask"] img { animation: ami-petri-beat 1.8s ease-in-out infinite; }
@keyframes ami-petri-light { from { stroke-dashoffset: 0.26; } to { stroke-dashoffset: -1; } }
@keyframes ami-petri-ride { from { offset-distance: 0%; opacity: 1; } to { offset-distance: 100%; opacity: 1; } }
@keyframes ami-petri-sheen { from { background-position: 255% 0; } to { background-position: -155% 0; } }
@keyframes ami-petri-beat { 50% { transform: scale(1.18); } }
.ami-petri__scroll ul > li { position: absolute; width: 0; height: 0; }
.ami-petri__place { position: absolute; left: -${R}px; top: -${R}px; display: flex; flex-wrap: wrap; align-items: center; align-content: center; justify-content: center; gap: 3px; width: ${R * 2}px; height: ${R * 2}px; padding: 7px; border: 1.25px solid var(--strong); border-radius: 50%; background: var(--surface); font-size: 12px; font-weight: 500; }
.ami-petri__scroll li[data-full] .ami-petri__place { border-color: var(--ink); }
.ami-petri__scroll li[data-end] .ami-petri__place { box-shadow: inset 0 0 0 3px var(--surface), inset 0 0 0 4px var(--strong); }
.ami-petri__scroll li[data-end][data-full] .ami-petri__place { background: var(--ink); color: var(--surface); box-shadow: none; }
.ami-petri__place i { width: 7px; height: 7px; border-radius: 50%; background: var(--ink); animation: ami-petri-in 240ms var(--ease); }
.ami-petri__place .ami-icon { margin: -7px; animation: ami-petri-in 320ms var(--ease); }
@keyframes ami-petri-in { from { transform: scale(0); } }
.ami-petri__name { position: absolute; top: ${R + 5}px; left: -44px; width: 88px; font-size: 12px; line-height: 15px; text-align: center; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ami-petri__scroll button { position: absolute; display: grid; align-content: center; padding: 0 11px; border: 1px solid var(--line); border-radius: 8px; background: var(--surface); line-height: 1.35; text-align: left; cursor: pointer; }
.ami-petri__scroll button:is(:hover, [aria-expanded="true"]) { border-color: var(--ink); }
.ami-petri__scroll button[data-state="busy"] { border-color: var(--accent); }
.ami-petri__scroll button[data-state="ask"] { border-color: var(--warn); }
.ami-petri__scroll button > * { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ami-petri__scroll button b { font-weight: 500; }
.ami-petri__who, .ami-petri__state { color: var(--muted); font-size: 12px; }
.ami-petri__who img { width: 14px; height: 14px; margin-right: 5px; border-radius: 50%; object-fit: cover; vertical-align: -3px; }
.ami-petri__state { display: flex; align-items: center; gap: 5px; }
.ami-petri__state .ami-mark { width: 12px; height: 12px; }
.ami-petri__scroll button[data-state="ask"] .ami-petri__state { color: var(--warn); }
.ami-petri__detail > * { animation: ami-swap 260ms var(--ease); }
.ami-petri__detail { padding: 10px 10px 14px 16px; border-top: 1px solid var(--line); background: var(--bg); }
.ami-petri__detail > div { display: flex; flex-wrap: wrap; align-items: center; gap: 2px 10px; min-height: 32px; }
.ami-petri__detail h4 { min-width: 0; font-size: 14px; font-weight: 600; overflow-wrap: anywhere; }
.ami-petri__detail > div > span, .ami-petri__detail dt { color: var(--muted); }
.ami-petri__detail dl { display: flex; flex-wrap: wrap; gap: 6px 32px; margin-top: 6px; }
.ami-petri__detail dt { font-size: 12px; }
.ami-petri__detail dd { display: flex; flex-wrap: wrap; gap: 2px 14px; }
.ami-petri__detail dd > span { display: inline-flex; align-items: center; gap: 6px; }
`;
