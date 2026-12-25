"use client";

import * as React from "react";

/*
 * Repo Map: every file a tile as large as its lines, with the agents working on it. Files fill
 * with the colour of who edits them; two agents in one file stand out. Self-contained; MIT, amami-ui.
 */

export type RepoEdit = { agent: string; added?: number; removed?: number };
export type RepoFile = {
  path: string;
  lines: number;
  /** Who changed it and how much, oldest first */
  edits?: RepoEdit[];
};
export type RepoAgent = {
  id: string;
  name: string;
  /** Any CSS colour; the next free one when left out */
  color?: string;
  /** Path of the file it is in */
  file?: string;
  action?: "edit" | "read";
  task?: string;
};

export type RepoMapProps = {
  /** In a steady order: neighbours stay next to each other */
  files: RepoFile[];
  agents: RepoAgent[];
  title?: string;
  branch?: string;
  /** How many folder levels group the files */
  depth?: number;
  /** Of the map in px; taller on narrow screens when left out */
  height?: number;
  className?: string;
};

/* amami:shared core mark width series pick panel icon motion seen */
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

// Six colours for telling things apart (agents, models, series). Fixed order, checked for
// colour-blind separation in both themes. Fills and lines only: text stays in --ink or --muted.
const seriesCss = `
.ami { --c1: #0070f3; --c2: #008573; --c3: #d98200; --c4: #eb367f; --c5: #7928ca; --c6: #5f8f00; --c0: #8f8f8f; }
:is(.dark, [data-theme="dark"]) .ami { --c1: #3291ff; --c2: #0f9482; --c3: #d98a1a; --c4: #eb367f; --c5: #9d5bd2; --c6: #7da32b; --c0: #7d7d7d; }
`;

function SeriesStyle() {
  return <style href="ami-series-2" precedence="ami-base">{seriesCss}</style>;
}

/** Colour for the i-th thing; a seventh and later share the neutral "other". */
const series = (i: number) => `var(--c${i >= 0 && i < 6 ? i + 1 : 0})`;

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
/* amami:end */

type Box = { x: number; y: number; w: number; h: number };
const HEAD = 20;
const count = (n: number | undefined) => (n !== undefined && Number.isFinite(n) ? Math.max(0, Math.round(n)) : 0);
const base = (path: string) => path.split("/").pop() || path;

/** Halves the list by weight, again and again. The order stays, so neighbours stay neighbours. */
function divide<T extends { weight: number }>(items: T[], box: Box, place: (item: T, box: Box) => void) {
  if (!items.length) return;
  if (items.length === 1) return place(items[0], box);
  const total = items.reduce((sum, i) => sum + i.weight, 0);
  let cut = 1;
  let part = items[0].weight;
  while (cut < items.length - 1 && Math.abs(part + items[cut].weight - total / 2) <= Math.abs(part - total / 2)) part += items[cut++].weight;
  const share = part / total;
  const wide = box.w >= box.h;
  divide(items.slice(0, cut), wide ? { ...box, w: box.w * share } : { ...box, h: box.h * share }, place);
  divide(items.slice(cut), wide ? { ...box, x: box.x + box.w * share, w: box.w * (1 - share) } : { ...box, y: box.y + box.h * share, h: box.h * (1 - share) }, place);
}

function layout(files: RepoFile[], depth: number, w: number, h: number) {
  const sum = files.reduce((s, f) => s + count(f.lines), 0);
  const folders = new Map<string, { name: string; weight: number; files: { file: RepoFile; weight: number }[] }>();
  for (const file of files) {
    const name = file.path.split("/").slice(0, -1).slice(0, Math.max(1, depth)).join("/") || "Top level";
    const folder = folders.get(name) ?? { name, weight: 0, files: [] };
    // Even an empty file gets a tile one can find
    const weight = Math.max(count(file.lines), sum * 0.006, 1);
    folder.files.push({ file, weight });
    folder.weight += weight;
    folders.set(name, folder);
  }
  const groups: { name: string; box: Box }[] = [];
  const tiles: { file: RepoFile; folder: string; box: Box }[] = [];
  divide([...folders.values()], { x: 0, y: 0, w, h }, (folder, box) => {
    const head = box.h > 54 && box.w > 48 ? HEAD : 0;
    groups.push({ name: folder.name, box: { ...box, h: head } });
    divide(folder.files, { x: box.x, y: box.y + head, w: box.w, h: box.h - head }, (f, b) => tiles.push({ file: f.file, folder: folder.name, box: b }));
  });
  return { groups, tiles };
}

export function RepoMap({ files, agents, title = "Repository", branch, depth = 2, height, className }: RepoMapProps) {
  const root = React.useRef<HTMLElement>(null);
  const map = React.useRef<HTMLUListElement>(null);
  const measured = useWidth(map);
  const wide = measured || 720;
  const high = height ?? (wide < 480 ? 440 : 380);
  const [shown, setShown] = React.useState<string | null>(null);
  const [stop, setStop] = React.useState<string | null>(null);
  const [only, setOnly] = React.useState<string | null>(null);
  const [said, setSaid] = React.useState("");
  useSeen(root);

  const list = React.useMemo(() => files.filter((f, i) => files.findIndex((o) => o.path === f.path) === i), [files]);
  const { groups, tiles } = React.useMemo(() => layout(list, depth, wide, high), [list, depth, wide, high]);
  const crew = agents.filter((a, i) => agents.findIndex((o) => o.id === a.id) === i).map((a, i) => ({ ...a, dye: a.color ?? series(i) }));
  const dye = (id: string | undefined) => crew.find((a) => a.id === id)?.dye ?? "var(--c0)";
  const name = (id: string) => crew.find((a) => a.id === id)?.name ?? id;
  const inFile = (path: string) => crew.filter((a) => a.file === path);
  const writers = (path: string) => inFile(path).filter((a) => a.action !== "read");
  const clashes = tiles.filter((t) => writers(t.file.path).length > 1);
  const looked = only !== null && crew.some((a) => a.id === only) ? only : null;
  const touched = (f: RepoFile, id: string) => (f.edits ?? []).some((e) => e.agent === id) || inFile(f.path).some((a) => a.id === id);

  // Tell where an agent went
  const last = React.useRef<Map<string, string | undefined> | null>(null);
  const spots = agents.map((a) => `${a.id}:${a.file}`).join("\n");
  React.useEffect(() => {
    const old = last.current;
    last.current = new Map(agents.map((a) => [a.id, a.file]));
    if (!old) return;
    const moved = agents.filter((a) => a.file && old.get(a.id) !== a.file);
    if (moved.length) setSaid(moved.map((a) => `${a.name} is ${a.action === "read" ? "reading" : "editing"} ${a.file}`).join(". "));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `spots` stands for `agents`
  }, [spots]);

  const at = tiles.some((t) => t.file.path === stop) ? stop : tiles[0]?.file.path;
  const open = tiles.find((t) => t.file.path === shown);
  const onKeyDown = (e: React.KeyboardEvent, i: number) => {
    if (e.key === "Escape" && shown !== null) { e.preventDefault(); e.stopPropagation(); setShown(null); return; }
    const to = { ArrowRight: i + 1, ArrowDown: i + 1, ArrowLeft: i - 1, ArrowUp: i - 1, Home: 0, End: tiles.length - 1 }[e.key];
    if (to === undefined || e.metaKey || e.ctrlKey || e.altKey) return;
    e.preventDefault();
    map.current?.querySelectorAll<HTMLElement>("button")[Math.max(0, Math.min(tiles.length - 1, to))]?.focus();
  };
  const place = (b: Box): React.CSSProperties => ({ left: `${(b.x / wide) * 100}%`, top: b.y, width: `${(b.w / wide) * 100}%`, height: b.h });
  const tally = (f: RepoFile) => {
    const by = new Map<string, { added: number; removed: number }>();
    for (const e of f.edits ?? []) {
      const sum = by.get(e.agent) ?? { added: 0, removed: 0 };
      by.set(e.agent, { added: sum.added + count(e.added), removed: sum.removed + count(e.removed) });
    }
    return [...by];
  };
  const list2 = (names: string[]) => (names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`);

  return (
    <section ref={root} className={cx("ami ami-panel ami-repo", className)} aria-label={title} onKeyDown={(e) => { if (e.key === "Escape" && looked) setOnly(null); }}>
      <Base />
      <SeriesStyle />
      <PanelStyle />
      <MotionStyle />
      <style href="ami-repo-1" precedence="ami">{css}</style>
      <header className="ami-head">
        <h3>{title}</h3>
        {branch && <span className="ami-repo__branch ami-mono" title={branch}><Icon name="branch" size={14} /><span>{branch}</span></span>}
        <span className="ami-head__end ami-repo__state">
          {clashes.length > 0
            ? <span key="clash" className="ami-swap"><Mark state="waiting" />{clashes.length === 1 ? `2 agents in ${base(clashes[0].file.path)}` : `${clashes.length} files with 2 agents`}</span>
            : <span key="ok">{list.length} {list.length === 1 ? "file" : "files"}</span>}
        </span>
      </header>
      {!tiles.length && <p className="ami-repo__none">The files show up here, each as large as its lines.</p>}
      <div className="ami-repo__map" hidden={!tiles.length} style={{ height: high }}>
        <div aria-hidden="true">
          {groups.map((g) => g.box.h > 0 && <span key={g.name} className="ami-repo__folder" style={place(g.box)} title={g.name}>{g.name}</span>)}
        </div>
        <ul ref={map} aria-label={`Files in ${title}`} onPointerLeave={() => setShown(null)}>
          {tiles.map(({ file, box }, i) => {
            const here = inFile(file.path);
            const busy = writers(file.path);
            const clash = busy.length > 1;
            const sums = tally(file);
            const added = sums.reduce((n, [, s]) => n + s.added, 0);
            const removed = sums.reduce((n, [, s]) => n + s.removed, 0);
            const off = looked !== null && !touched(file, looked);
            const tint = file.edits?.at(-1)?.agent;
            const w = box.w - 2;
            const label = [
              `${file.path}, ${count(file.lines)} lines`, clash && "conflict",
              busy.length > 0 && `${list2(busy.map((a) => a.name))} editing`,
              here.length > busy.length && `${list2(here.filter((a) => a.action === "read").map((a) => a.name))} reading`,
              ...sums.map(([id, s]) => `${name(id)} added ${s.added} and removed ${s.removed}`),
            ].filter(Boolean).join(", ");
            return (
              <li key={file.path} className="ami-in" style={{ ...place(box), "--i": Math.min(i, 16) } as React.CSSProperties}>
                <button
                  type="button" tabIndex={file.path === at ? 0 : -1} data-off={off || undefined} data-clash={clash || undefined}
                  data-read={(!busy.length && here.length > 0) || undefined} data-tint={(tint !== undefined && !off) || undefined}
                  style={{ "--dye": dye(tint) } as React.CSSProperties}
                  onFocus={() => { setStop(file.path); setShown(file.path); }} onBlur={() => setShown(null)} onPointerEnter={() => setShown(file.path)} onClick={() => setShown(file.path)}
                  onKeyDown={(e) => onKeyDown(e, i)}
                >
                  <span className="ami-sr">{label}</span>
                  {busy[0] && !off && <i key={busy[0].id} className="ami-repo__fill" style={{ background: `color-mix(in srgb, ${busy[0].dye} 26%, var(--surface))` }} />}
                  {w > 34 && box.h > 22 && <span className="ami-repo__name" aria-hidden="true">{base(file.path)}</span>}
                  {w > 60 && box.h > 42 && (added > 0 || removed > 0) && <span className="ami-repo__sum" aria-hidden="true">+{added} -{removed}</span>}
                </button>
              </li>
            );
          })}
        </ul>
        {crew.map((a) => {
          const tile = tiles.find((t) => t.file.path === a.file);
          if (!tile) return null;
          const mates = inFile(tile.file.path);
          const b = tile.box;
          const x = Math.max(b.x + 1, b.x + b.w - 27 - mates.findIndex((m) => m.id === a.id) * 18);
          const y = Math.max(b.y + 1, b.y + b.h - 27);
          return (
            <span key={a.id} className="ami-repo__who" aria-hidden="true" data-off={(looked !== null && looked !== a.id) || undefined} style={{ transform: `translate(${(x / wide) * 100}cqw, ${y}px)`, "--dye": a.dye } as React.CSSProperties}>
              <span key={a.file} data-writes={a.action !== "read" || undefined}>{(Array.from(a.name.trim())[0] ?? "?").toUpperCase()}</span>
            </span>
          );
        })}
        {open && (
          <div
            className="ami-pop ami-repo__card ami-pop-in" key={open.file.path} aria-hidden="true"
            style={{ left: `clamp(4px, ${((open.box.x + open.box.w / 2) / wide) * 100}% - 120px, 100% - 244px)`, ...(open.box.y + open.box.h / 2 < high / 2 ? { top: Math.min(high - 90, open.box.y + open.box.h + 5) } : { bottom: Math.min(high - 90, high - open.box.y + 5) }) }}
          >
            <b className="ami-mono">{open.file.path}</b>
            <span>{count(open.file.lines)} lines</span>
            {inFile(open.file.path).map((a) => <span key={a.id}><i style={{ background: a.dye }} />{a.name} {a.action === "read" ? "is reading" : "is editing"}</span>)}
            {tally(open.file).map(([id, s]) => <span key={id}><i style={{ background: dye(id) }} />{name(id)}<em>+{s.added} -{s.removed}</em></span>)}
          </div>
        )}
      </div>
      {crew.length > 0 && (
        <ul className="ami-repo__crew" aria-label="Agents">
          {crew.map((a) => {
            const n = list.filter((f) => (f.edits ?? []).some((e) => e.agent === a.id)).length;
            return (
              <li key={a.id}>
                <button type="button" aria-pressed={looked === a.id} onClick={() => setOnly(looked === a.id ? null : a.id)}>
                  <i style={{ background: a.dye }} />
                  <b>{a.name}</b>
                  <span className="ami-repo__doing"><span key={`${a.file}${a.task}`} className="ami-swap">{a.task ?? (a.file ? `${a.action === "read" ? "Reading" : "Editing"} ${base(a.file)}` : "Not in a file")}</span></span>
                  <span>{n} {n === 1 ? "file" : "files"}<span className="ami-sr"> changed</span></span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
      <span className="ami-sr" role="status">{said}</span>
    </section>
  );
}

const css = `
.ami-repo { container-type: inline-size; }
.ami-repo__branch { display: flex; align-items: center; gap: 5px; min-width: 0; }
.ami-repo__branch > span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ami-repo .ami-repo__state { padding-right: 6px; color: var(--muted); }
.ami-repo__state > span { display: flex; align-items: center; gap: 7px; }
.ami-repo__state > .ami-swap { color: var(--ink); }
.ami-repo__none { padding: 18px 16px; color: var(--muted); }
.ami-repo__map { position: relative; margin: 8px; container-type: inline-size; }
.ami-repo__map[hidden] { display: none; }
.ami-repo__folder { position: absolute; padding: 2px 5px 0; color: var(--muted); font-size: 12px; line-height: 17px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ami-repo__map li { position: absolute; padding: 1px; }
.ami-repo__map button { position: relative; display: flex; flex-direction: column; align-items: flex-start; width: 100%; height: 100%; padding: 4px 6px; border: 1px solid var(--line); border-radius: 4px; background: var(--bg); font-size: 12px; line-height: 16px; text-align: left; overflow: hidden; cursor: default; transition: background-color 400ms, border-color 200ms; }
.ami-repo__map button[data-tint] { border-color: color-mix(in srgb, var(--dye) 45%, var(--surface)); background: color-mix(in srgb, var(--dye) 12%, var(--surface)); }
.ami-repo__map button[data-read] { border: 1px dashed var(--muted); }
.ami-repo__map button[data-clash] { border: 2px solid var(--warn); padding: 3px 5px; }
.ami-repo__map button[data-clash]::before { content: ""; position: absolute; inset: 0; background: var(--warn); opacity: 0; animation: ami-repo-blink 1.1s ease-in-out infinite alternate; }
.ami-repo__map button:hover { border-color: var(--strong); }
.ami-repo__map button[data-clash]:hover { border-color: var(--warn); }
.ami-repo__map button:focus-visible { outline-offset: -2px; }
.ami-repo__map button[data-off] { color: var(--muted); }
.ami-repo__fill { position: absolute; inset: 0; transform-origin: bottom; animation: ami-repo-rise 700ms var(--ease) backwards; }
.ami-repo__fill::after { content: ""; position: absolute; inset: 0; background: linear-gradient(100deg, transparent 30%, var(--surface) 50%, transparent 70%); opacity: 0.5; transform: translateX(-100%); animation: ami-sheen 2s ease-in-out 700ms infinite; }
.ami-repo__name { position: relative; max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ami-repo__sum { position: relative; max-width: 100%; color: var(--body); overflow: hidden; white-space: nowrap; }
.ami-repo__who { position: absolute; z-index: 2; top: 0; left: 0; pointer-events: none; transition: transform 700ms cubic-bezier(0.4, 0, 0.15, 1), opacity 200ms; }
.ami-repo__who[data-off] { opacity: 0.25; }
.ami-repo__who > span { position: relative; display: grid; place-items: center; width: 24px; height: 24px; border: 2px solid var(--dye); border-radius: 50%; background: var(--surface); font-size: 12px; font-weight: 600; line-height: 1; animation: ami-repo-hop 700ms ease-in-out; }
.ami-repo__who > span[data-writes]::after { content: ""; position: absolute; inset: -2px; border: 2px solid var(--dye); border-radius: 50%; opacity: 0; animation: ami-repo-ping 1.6s ease-out 700ms infinite; }
.ami-repo__card { position: absolute; z-index: 4; display: grid; gap: 3px; width: 240px; padding: 8px 10px; border-radius: 8px; color: var(--body); font-size: 12px; pointer-events: none; }
.ami-repo__card b { color: var(--ink); font-weight: 500; overflow-wrap: anywhere; }
.ami-repo__card span { display: flex; align-items: center; gap: 6px; }
.ami-repo__card em { margin-left: auto; font-style: normal; }
.ami-repo :is(.ami-repo__card, .ami-repo__crew) i { flex: none; width: 8px; height: 8px; border-radius: 50%; }
.ami-repo__crew { padding: 6px 8px; border-top: 1px solid var(--line); }
.ami-repo__crew button { display: flex; align-items: center; gap: 9px; width: 100%; min-height: 32px; padding: 0 8px; border: 0; border-radius: 6px; background: none; text-align: left; cursor: pointer; }
.ami-repo__crew button:is(:hover, [aria-pressed="true"]) { background: var(--fill); }
.ami-repo__crew b { flex: none; font-weight: 500; }
.ami-repo__crew button > span { flex: none; color: var(--muted); font-size: 12px; }
.ami-repo__crew button > .ami-repo__doing { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
@keyframes ami-repo-rise { from { transform: scaleY(0); } }
@keyframes ami-repo-blink { to { opacity: 0.22; } }
@keyframes ami-repo-hop { 45% { transform: translateY(-9px) scale(1.08); } }
@keyframes ami-repo-ping { from { opacity: 0.7; transform: none; } 70%, to { opacity: 0; transform: scale(1.7); } }
@media (pointer: coarse) { .ami-repo__crew button { min-height: 40px; } }
@media (prefers-reduced-motion: reduce) { .ami-repo__fill::after { display: none; } }
`;
