"use client";

import * as React from "react";

/*
 * Agent Finder: a multi-agent run to browse like files. Every agent is a folder, its sub-agents
 * inside, every tool call a document to look into. Self-contained; MIT, amami-ui.
 */

export type FinderFile = {
  id: string;
  name: string;
  /** From the name's ending when left out */
  type?: string;
  logo?: React.ReactNode;
  tool?: string;
  detail?: string;
  size?: string;
  duration?: string;
  updated?: string;
  failed?: boolean;
  /** What the tool was sent, and what came back */
  request?: string;
  response?: string;
};
export type FinderAgent = {
  id: string;
  name: string;
  status?: "running" | "waiting" | "failed" | "done" | "idle";
  model?: string;
  logo?: React.ReactNode;
  task?: string;
  tokens?: number;
  cost?: number;
  updated?: string;
  /** 0 to 1; without it a running agent's bar has no end */
  progress?: number;
  children?: FinderAgent[];
  files?: FinderFile[];
};
export type FinderAction =
  | "open" | "info" | "quick-look" | "pause" | "start" | "restart" | "duplicate" | "copy-id" | "retry" | "copy-request" | "copy-response" | "remove";
export type FinderPositions = Record<string, { x: number; y: number }>;

export type AgentFinderProps = {
  /** What the top folder holds */
  agents: FinderAgent[];
  title?: string;
  subtitle?: string;
  defaultView?: "icons" | "list";
  onOpen?: (agent: FinderAgent) => void;
  onOpenFile?: (file: FinderFile, agent: FinderAgent) => void;
  onSelect?: (agent: FinderAgent | null, file?: FinderFile) => void;
  /** Something was picked in the menu; acting on it is up to you */
  onAction?: (action: FinderAction, agent: FinderAgent, file?: FinderFile) => void;
  /** Icons were moved: where every icon of the folder sits, by id, in px */
  onArrange?: (positions: FinderPositions, folder: FinderAgent | null) => void;
  className?: string;
};

/* amami:shared core mark width count money panel icon motion seen */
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

/** 950, 12.4k, 1.2M */
function formatCount(n: number) {
  const safe = Number.isFinite(n) ? n : 0;
  const size = Math.abs(safe);
  if (size < 1000) return `${Math.round(safe)}`;
  const [by, unit] = size < 999_500 ? [1000, "k"] : size < 999_500_000 ? [1e6, "M"] : [1e9, "B"];
  const value = safe / by;
  return `${Math.abs(value) < 99.95 ? +value.toFixed(1) : Math.round(value)}${unit}`;
}

/** $0.042, $1.20, $1,280 */
function formatMoney(n: number, currency = "$") {
  const size = Math.abs(Number.isFinite(n) ? n : 0);
  const digits = size === 0 || size >= 1000 ? 0 : size < 0.1 ? 3 : 2;
  return `${n < 0 ? "-" : ""}${currency}${size.toLocaleString("en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits })}`;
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
/* amami:end */

type Item = { key: string; id: string; agent: FinderAgent; file?: FinderFile };
type Look = { kind: "look" | "info"; item: Item };

const HIGH = 118;
const STATES = {
  running: ["running", "Working"], waiting: ["waiting", "Waiting"], failed: ["failed", "Failed"], done: ["done", "Done"], idle: ["queued", "Idle"],
} as const;
const ending = (f: FinderFile) => f.type ?? (f.name.includes(".") ? f.name.split(".").pop()! : "file");
const plural = (n: number, one: string) => `${n} ${one}${n === 1 ? "" : "s"}`;
const holds = (a: FinderAgent) => [a.children?.length && plural(a.children.length, "sub-agent"), a.files?.length && plural(a.files.length, "document")].filter(Boolean).join(", ") || "Empty";
const nameOf = (i: Item) => (i.file ?? i.agent).name;
const wordOf = (i: Item) => (i.file ? (i.file.failed ? "failed" : "") : i.agent.status && i.agent.status !== "idle" ? STATES[i.agent.status][1] : "");
const labelOf = (i: Item) => [nameOf(i), i.file && `${ending(i.file)} document`, wordOf(i), !i.file && holds(i.agent)].filter(Boolean).join(", ");

function inside(folder: FinderAgent | null, agents: FinderAgent[]): Item[] {
  const seen = new Set<string>();
  const items: Item[] = [
    ...(folder ? folder.children ?? [] : agents).map((agent) => ({ key: `a:${agent.id}`, id: agent.id, agent })),
    ...(folder?.files ?? []).map((file) => ({ key: `f:${folder!.id}/${file.id}`, id: file.id, agent: folder!, file })),
  ];
  return items.filter((i) => !seen.has(i.key) && seen.add(i.key));
}

function Folder({ agent }: { agent: FinderAgent }) {
  const live = agent.status === "running";
  const at = agent.progress === undefined || !Number.isFinite(agent.progress) ? null : Math.min(1, Math.max(0, agent.progress));
  return (
    <span className="ami-finder__folder" data-live={live || undefined}>
      <svg viewBox="0 0 64 48" width="64" height="48"><path d="M2 8a4 4 0 0 1 4-4h15l6 6h31a4 4 0 0 1 4 4v28a4 4 0 0 1-4 4H6a4 4 0 0 1-4-4z" /><path d="M2 17h60" /></svg>
      <span>{agent.logo ?? (Array.from(agent.name.trim())[0] ?? "?").toUpperCase()}</span>
      {live && <i className={at === null ? "ami-sheen" : undefined}>{at !== null && <b style={{ transform: `scaleX(${at})` }} />}</i>}
    </span>
  );
}
function Page({ file }: { file: FinderFile }) {
  return (
    <span className="ami-finder__page" data-failed={file.failed || undefined}>
      <svg viewBox="0 0 40 50" width="40" height="50"><path d="M3 5a3 3 0 0 1 3-3h20l11 11v32a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3z" /><path d="M26 2v11h11" /></svg>
      {file.logo ? <span>{file.logo}</span> : <span className="ami-mono">{ending(file).slice(0, 4)}</span>}
    </span>
  );
}

/** Everything known about an agent or a document, for the side pane and the dialogs. */
function Facts({ item, body }: { item: Item; body?: boolean }) {
  const { agent, file } = item;
  const rows = file
    ? [["From", agent.name], ["Tool", file.tool], ["Took", file.duration], ["Size", file.size], ["Changed", file.updated], ["Result", file.failed ? "Failed" : undefined]]
    : [["Status", agent.status && STATES[agent.status][1]], ["Task", agent.task], ["Model", agent.model], ["Tokens", agent.tokens === undefined ? undefined : agent.tokens.toLocaleString("en-US")], ["Cost", agent.cost === undefined ? undefined : formatMoney(agent.cost)], ["Changed", agent.updated], ["Holds", holds(agent)]];
  return (
    <>
      {file?.detail && <p className="ami-finder__detail">{file.detail}</p>}
      <dl>{rows.filter(([, v]) => v).map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
      {body && file && ([["Sent", file.request], ["Came back", file.response]] as const).map(([k, v]) => (
        <div key={k} className="ami-finder__io"><h4>{k}</h4>{v ? <pre className="ami-mono" tabIndex={0} role="region" aria-label={k}>{v}</pre> : <p>Nothing recorded</p>}</div>
      ))}
    </>
  );
}

function Sheet({ look, onClose }: { look: Look; onClose: () => void }) {
  const ref = React.useRef<HTMLDialogElement>(null);
  React.useEffect(() => {
    const el = ref.current;
    if (!el || el.open) return;
    if (el.showModal) el.showModal(); else el.setAttribute("open", "");
  }, []);
  const { file, agent } = look.item;
  return (
    <dialog
      ref={ref} className="ami ami-finder__sheet" data-kind={look.kind} aria-label={`${look.kind === "look" ? "Quick look" : "Info"}: ${nameOf(look.item)}`}
      onCancel={(e) => { e.preventDefault(); onClose(); }} onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
      onKeyDown={(e) => { e.stopPropagation(); if (e.key === "Escape" || (e.key === " " && look.kind === "look" && !(e.target as HTMLElement).closest("button"))) { e.preventDefault(); onClose(); } }}
    >
      <div>
        <header>{file ? <Page file={file} /> : <Folder agent={agent} />}<h3>{nameOf(look.item)}</h3><button type="button" className="ami-btn" data-kind="quiet" aria-label="Close" onClick={onClose}><Icon name="x" /></button></header>
        <Facts item={look.item} body />
      </div>
    </dialog>
  );
}

export function AgentFinder({ agents, title = "Run", subtitle, defaultView = "icons", onOpen, onOpenFile, onSelect, onAction, onArrange, className }: AgentFinderProps) {
  const root = React.useRef<HTMLElement>(null);
  const area = React.useRef<HTMLDivElement>(null);
  const wide = useWidth(area) || 620;
  const [view, setView] = React.useState(defaultView);
  const [trail, setTrail] = React.useState<{ paths: string[][]; at: number }>({ paths: [[]], at: 0 });
  const [picked, setPicked] = React.useState<string | null>(null);
  const [stop, setStop] = React.useState<string | null>(null);
  const [unfolded, setUnfolded] = React.useState<string[]>([]);
  const [moved, setMoved] = React.useState<Record<string, FinderPositions>>({});
  const [drag, setDrag] = React.useState<{ key: string; x: number; y: number } | null>(null);
  const [menu, setMenu] = React.useState<{ item: Item; x: number; y: number } | null>(null);
  const [look, setLook] = React.useState<Look | null>(null);
  const grip = React.useRef<{ key: string; dx: number; dy: number; x: number; y: number } | null>(null);
  const press = React.useRef<ReturnType<typeof setTimeout>>(undefined);
  const wantsFocus = React.useRef(false);
  useSeen(root);
  React.useEffect(() => () => clearTimeout(press.current), []);

  // Walk down the path; what no longer exists ends it
  const chain: FinderAgent[] = [];
  for (const id of trail.paths[trail.at]) {
    const next = (chain.at(-1)?.children ?? (chain.length ? [] : agents)).find((a) => a.id === id);
    if (!next) break;
    chain.push(next);
  }
  const folder = chain.at(-1) ?? null;
  const items = inside(folder, agents);
  const place = folder?.id ?? "";

  const rows: { item: Item; level: number; open?: boolean }[] = [];
  const walk = (list: Item[], level: number, up: Set<string>) => list.forEach((item) => {
    const full = !item.file && !up.has(item.id) && !!((item.agent.children?.length ?? 0) + (item.agent.files?.length ?? 0));
    const open = full && unfolded.includes(item.key);
    rows.push({ item, level, open: full ? open : undefined });
    if (open) walk(inside(item.agent, agents), level + 1, new Set([...up, item.id]));
  });
  if (view === "list") walk(items, 1, new Set());
  const shown = view === "list" ? rows.map((r) => r.item) : items;
  const current = shown.find((i) => i.key === picked);
  const tab = shown.some((i) => i.key === stop) ? stop : shown[0]?.key;
  const node = (key: string | null | undefined) => (key ? area.current?.querySelector<HTMLElement>(`[data-item=${JSON.stringify(key)}]`) : null);

  // Where each icon sits: where it was put, else the next free place in the grid
  // Three to a row on a phone
  const CELL = { w: wide < 340 ? 92 : 104, h: HIGH };
  const columns = Math.max(1, Math.floor((wide - 8) / CELL.w));
  const spot = (n: number) => ({ x: 4 + (n % columns) * Math.max(CELL.w, Math.min(124, (wide - 8) / columns)), y: 8 + Math.floor(n / columns) * CELL.h });
  const put = moved[place] ?? {};
  const spots: FinderPositions = {};
  const near = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.abs(a.x - b.x) < CELL.w * 0.6 && Math.abs(a.y - b.y) < CELL.h * 0.6;
  const fit = (p: { x: number; y: number }) => ({ x: Math.max(0, Math.min(wide - CELL.w, p.x)), y: Math.max(0, p.y) });
  const free = (taken: FinderPositions) => { for (let n = 0; ; n++) if (n > 999 || !Object.values(taken).some((p) => near(p, spot(n)))) return spot(n); };
  items.forEach((i) => { if (put[i.key]) spots[i.key] = fit(put[i.key]); });
  items.forEach((i, n) => { if (!spots[i.key]) spots[i.key] = Object.keys(put).length ? free(spots) : spot(n); });
  const high = Math.max(CELL.h, ...Object.values(spots).map((p) => p.y + CELL.h)) + 12;

  const arrange = (key: string, to: { x: number; y: number }) => {
    const at = fit(to);
    const next: FinderPositions = { ...spots, [key]: at };
    // Whoever sat there makes room
    for (const i of items) if (i.key !== key && near(next[i.key], at)) { const { [i.key]: _, ...others } = next; next[i.key] = near(spots[key], at) ? free(others) : spots[key]; }
    setMoved({ ...moved, [place]: next });
    onArrange?.(Object.fromEntries(items.map((i) => [i.id, next[i.key]])), folder);
  };

  const pick = (item: Item | null) => {
    if ((item?.key ?? null) === picked) return;
    setPicked(item?.key ?? null);
    onSelect?.(item?.agent ?? null, item?.file);
  };
  const go = (path: string[], back?: string) => {
    setTrail({ paths: [...trail.paths.slice(0, trail.at + 1), path], at: trail.at + 1 });
    setPicked(null); setStop(back ?? null); setMenu(null);
    wantsFocus.current = true;
  };
  const step = (by: number) => {
    const at = trail.at + by;
    if (at < 0 || at >= trail.paths.length) return;
    setTrail({ ...trail, at }); setPicked(null); setStop(null); setMenu(null);
  };
  const up = () => { if (folder) go(chain.slice(0, -1).map((a) => a.id), `a:${folder.id}`); };
  const pathTo = (item: Item): string[] => {
    const find = (list: FinderAgent[], path: string[]): string[] | null => {
      if (path.length > 40) return null;
      for (const a of list) { if (a === item.agent) return [...path, a.id]; const deep = find(a.children ?? [], [...path, a.id]); if (deep) return deep; }
      return null;
    };
    return find(folder ? folder.children ?? [] : agents, chain.map((a) => a.id)) ?? [...chain.map((a) => a.id), item.id];
  };
  const open = (item: Item) => {
    if (item.file) { setLook({ kind: "look", item }); onOpenFile?.(item.file, item.agent); }
    else { go(pathTo(item)); onOpen?.(item.agent); }
  };
  React.useEffect(() => {
    if (!wantsFocus.current) return;
    wantsFocus.current = false;
    (node(tab) ?? area.current)?.focus();
  });

  const actions = ({ agent, file }: Item): [FinderAction, string][] => (file
    ? [["open", "Open"], ["quick-look", "Quick look"], ["info", "Get info"], ...(file.request ? [["copy-request", "Copy what was sent"] as [FinderAction, string]] : []), ...(file.response ? [["copy-response", "Copy what came back"] as [FinderAction, string]] : []), ["retry", "Run again"], ["remove", "Remove"]]
    : [["open", "Open"], ["info", "Get info"], agent.status === "running" ? ["pause", "Pause"] : agent.status === "done" || agent.status === "failed" ? ["restart", "Restart"] : ["start", "Start"], ["duplicate", "Duplicate"], ["copy-id", "Copy id"], ["remove", "Remove"]]);
  const act = (action: FinderAction, item: Item) => {
    setMenu(null);
    node(item.key)?.focus();
    if (action === "open") open(item);
    else if (action === "info" || action === "quick-look") setLook({ kind: action === "info" ? "info" : "look", item });
    const copy = { "copy-id": item.id, "copy-request": item.file?.request, "copy-response": item.file?.response }[action as "copy-id"];
    if (copy) void navigator.clipboard?.writeText(copy).catch(() => {});
    onAction?.(action, item.agent, item.file);
  };
  const openMenu = (item: Item, x: number, y: number) => {
    const box = root.current!.getBoundingClientRect();
    const tall = actions(item).length * 32 + 10;
    pick(item);
    setMenu({ item, x: Math.max(4, Math.min(box.width - 196, x - box.left)), y: Math.max(4, Math.min(box.height - tall - 4, y - box.top)) });
  };
  React.useEffect(() => {
    if (!menu) return;
    root.current?.querySelector<HTMLElement>("[role=menuitem]")?.focus();
    const away = (e: PointerEvent) => { if (!(e.target as Element).closest?.("[role=menu]")) setMenu(null); };
    document.addEventListener("pointerdown", away);
    return () => document.removeEventListener("pointerdown", away);
  }, [menu]);
  const onMenuKey = (e: React.KeyboardEvent) => {
    e.stopPropagation();
    if (e.key === "Escape" || e.key === "Tab") { e.preventDefault(); setMenu(null); node(menu?.item.key)?.focus(); return; }
    const all = [...e.currentTarget.querySelectorAll<HTMLElement>("[role=menuitem]")];
    const at = all.indexOf(document.activeElement as HTMLElement);
    let to = { ArrowDown: (at + 1) % all.length, ArrowUp: (at - 1 + all.length) % all.length, Home: 0, End: all.length - 1 }[e.key];
    if (to === undefined && /^\S$/.test(e.key)) to = [...all.keys()].map((n) => (at + 1 + n) % all.length).find((n) => all[n].textContent?.toLowerCase().startsWith(e.key.toLowerCase()));
    if (to !== undefined) { e.preventDefault(); all[to]?.focus(); }
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    const item = shown.find((i) => i.key === (e.target as HTMLElement).dataset.item);
    const key = e.key;
    const done = () => { e.preventDefault(); e.stopPropagation(); };
    if (((e.metaKey || e.ctrlKey) && key === "ArrowUp") || key === "Backspace") { done(); return up(); }
    if ((e.metaKey || e.ctrlKey) && (key === "[" || key === "]")) { done(); return step(key === "[" ? -1 : 1); }
    if (!item) return;
    if (key === "ContextMenu" || (key === "F10" && e.shiftKey)) { done(); const r = (e.target as HTMLElement).getBoundingClientRect(); return openMenu(item, r.left + 30, r.top + 40); }
    if (key === "Enter") { done(); if (!e.repeat) open(item); return; }
    if (key === " ") { done(); return setLook({ kind: item.file ? "look" : "info", item }); }
    if (e.metaKey || e.ctrlKey) return;
    const focus = (to: Item | undefined) => { done(); if (to) { node(to.key)?.focus(); pick(to); } };
    if (key === "Home" || key === "End") {
      const order = view === "list" ? shown : [...items].sort((a, b) => Math.round((spots[a.key].y - spots[b.key].y) / 40) || spots[a.key].x - spots[b.key].x);
      return focus(order.at(key === "Home" ? 0 : -1));
    }
    const way = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[key];
    if (!way) return;
    if (view === "list") {
      const n = shown.indexOf(item);
      if (way[1]) return focus(shown[n + way[1]]);
      const row = rows[n];
      if (way[0] > 0 && row.open === false) { done(); setUnfolded([...unfolded, item.key]); }
      else if (way[0] < 0 && row.open) { done(); setUnfolded(unfolded.filter((k) => k !== item.key)); }
      else if (way[0] < 0) focus(rows.slice(0, n).findLast((r) => r.level < row.level)?.item);
      return;
    }
    const from = spots[item.key];
    if (e.altKey) { done(); return arrange(item.key, { x: from.x + way[0] * CELL.w, y: from.y + way[1] * CELL.h }); }
    // The nearest icon that way, wherever it was put
    let best: Item | undefined;
    let least = Infinity;
    for (const i of items) {
      const [dx, dy] = [spots[i.key].x - from.x, spots[i.key].y - from.y];
      const ahead = dx * way[0] + dy * way[1];
      const beside = Math.abs(way[0] ? dy : dx);
      if (i === item || ahead < 8 || beside > ahead * 2 + 30) continue;
      if (ahead + beside * 2 < least) { least = ahead + beside * 2; best = i; }
    }
    focus(best);
  };

  const bind = (item: Item) => ({
    "data-item": item.key, tabIndex: item.key === tab ? 0 : -1, "aria-selected": item.key === picked, "aria-label": labelOf(item),
    onFocus: () => setStop(item.key), onDoubleClick: () => open(item), onClick: () => pick(item),
    onContextMenu: (e: React.MouseEvent) => { e.preventDefault(); clearTimeout(press.current); openMenu(item, e.clientX, e.clientY); },
  });
  const lift = (item: Item) => ({
    onPointerDown: (e: React.PointerEvent<HTMLElement>) => {
      if (e.button !== 0) return;
      grip.current = { key: item.key, x: e.clientX, y: e.clientY, dx: spots[item.key].x - e.clientX, dy: spots[item.key].y - e.clientY };
      if (e.pointerType !== "touch") return e.currentTarget.setPointerCapture?.(e.pointerId);
      const { clientX, clientY } = e;
      clearTimeout(press.current);
      press.current = setTimeout(() => { grip.current = null; openMenu(item, clientX, clientY); }, 500);
    },
    onPointerMove: (e: React.PointerEvent<HTMLElement>) => {
      const g = grip.current;
      if (!g || (!drag && Math.hypot(e.clientX - g.x, e.clientY - g.y) < 5)) return;
      clearTimeout(press.current);
      // On a touch screen the same move scrolls the page
      if (e.pointerType === "touch") { grip.current = null; return; }
      setDrag({ key: g.key, x: e.clientX + g.dx, y: e.clientY + g.dy });
    },
    onPointerUp: () => { clearTimeout(press.current); if (drag) arrange(drag.key, drag); grip.current = null; setDrag(null); },
    onPointerCancel: () => { clearTimeout(press.current); grip.current = null; setDrag(null); },
  });

  const side = current ?? (folder ? { key: "", id: folder.id, agent: folder } : null);
  return (
    <section ref={root} className={cx("ami ami-panel ami-finder", className)} aria-label={title}>
      <Base />
      <PanelStyle />
      <MotionStyle />
      <style href="ami-finder-1" precedence="ami">{css}</style>
      <header className="ami-head">
        <span className="ami-finder__steps">
          <button type="button" className="ami-btn" data-kind="quiet" aria-label="Back" disabled={trail.at === 0} onClick={() => step(-1)}><Icon name="left" /></button>
          <button type="button" className="ami-btn" data-kind="quiet" aria-label="Forward" disabled={trail.at === trail.paths.length - 1} onClick={() => step(1)}><Icon name="right" /></button>
        </span>
        <h3 title={folder?.name ?? title}>{folder?.name ?? title}</h3>
        {(folder ? folder.task : subtitle) && <span className="ami-finder__under">{folder ? folder.task : subtitle}</span>}
        <span className="ami-head__end">
          <span className="ami-seg" role="group" aria-label="View">
            <button type="button" aria-pressed={view === "icons"} onClick={() => setView("icons")}>Icons</button>
            <button type="button" aria-pressed={view === "list"} onClick={() => setView("list")}>List</button>
          </span>
        </span>
      </header>
      <div className="ami-finder__body">
        <div ref={area} className="ami-finder__area" tabIndex={-1} onKeyDown={onKeyDown} onClick={(e) => { if (!(e.target as HTMLElement).closest("[data-item]")) pick(null); }}>
          {!items.length ? <p className="ami-finder__none">{folder ? "This agent has no documents yet." : "Agents show up here as folders once the run starts."}</p> : view === "icons" ? (
            <div key={place} className="ami-finder__icons" role="listbox" aria-label={folder?.name ?? title} style={{ height: high }}>
              {items.map((item, n) => {
                const at = drag?.key === item.key ? drag : spots[item.key];
                const word = item.file ? (item.file.failed ? "Failed" : "") : wordOf(item);
                return (
                  <div key={item.key} role="option" className="ami-finder__icon" data-drag={drag?.key === item.key || undefined} style={{ transform: `translate(${at.x}px, ${at.y}px)`, width: CELL.w }} {...bind(item)} {...lift(item)} aria-label={undefined}>
                    <span className="ami-sr">{labelOf(item)}</span>
                    <span className="ami-finder__pop" style={{ "--i": Math.min(n, 14) } as React.CSSProperties} aria-hidden="true">
                      {item.file ? <Page file={item.file} /> : <Folder agent={item.agent} />}
                      <b title={nameOf(item)}>{nameOf(item)}</b>
                      {word && <span className="ami-finder__word">{!item.file && item.agent.status && <Mark state={STATES[item.agent.status][0]} />}{word}</span>}
                    </span>
                  </div>
                );
              })}
            </div>
          ) : (
            <table key={place} className="ami-finder__list" role="treegrid" aria-label={folder?.name ?? title}>
              <thead><tr><th scope="col">Name</th><th scope="col">Status</th><th scope="col">Model or tool</th><th scope="col">Tokens or size</th></tr></thead>
              <tbody>
                {rows.map(({ item, level, open: isOpen }, n) => (
                  <tr key={`${level}${item.key}`} className="ami-in" style={{ "--i": Math.min(n, 14) } as React.CSSProperties} aria-level={level} aria-expanded={isOpen} {...bind(item)}>
                    <td>
                      <span className="ami-finder__cell" style={{ paddingLeft: (level - 1) * 18 }}>
                        <span className="ami-finder__fold" data-open={isOpen || undefined} onClick={(e) => { if (isOpen === undefined) return; e.stopPropagation(); setUnfolded(isOpen ? unfolded.filter((k) => k !== item.key) : [...unfolded, item.key]); }} onDoubleClick={(e) => e.stopPropagation()}>{isOpen !== undefined && <Icon name="right" size={12} />}</span>
                        <Icon name={item.file ? "file" : "folder"} /><span title={nameOf(item)}>{nameOf(item)}</span>
                      </span>
                    </td>
                    <td><span className="ami-finder__word">{item.file ? item.file.failed ? <><Mark state="failed" /><span>Failed</span></> : <span>{item.file.duration}</span> : item.agent.status && <><Mark state={STATES[item.agent.status][0]} /><span>{STATES[item.agent.status][1]}</span></>}</span></td>
                    <td><span title={item.file ? item.file.tool : item.agent.model}>{item.file ? item.file.tool : item.agent.model}</span></td>
                    <td>{item.file ? item.file.size : item.agent.tokens !== undefined && formatCount(item.agent.tokens)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
        <aside className="ami-finder__side" aria-label="Preview">
          {side ? (
            <div key={side.key || side.id} className="ami-swap">
              {side.file ? <Page file={side.file} /> : <Folder agent={side.agent} />}
              <h4>{nameOf(side)}</h4>
              <Facts item={side} />
              <button type="button" className="ami-btn" onClick={() => setLook({ kind: side.file ? "look" : "info", item: side })}>{side.file ? "Quick look" : "Get info"}</button>
            </div>
          ) : <p>Pick a folder or a document to see what it is.</p>}
        </aside>
      </div>
      {menu && (
        <div className="ami-pop ami-pop-in ami-finder__menu" role="menu" aria-label={nameOf(menu.item)} style={{ left: menu.x, top: menu.y }} onKeyDown={onMenuKey}>
          {actions(menu.item).map(([action, text]) => <button key={action} type="button" role="menuitem" tabIndex={-1} onClick={() => act(action, menu.item)}>{text}</button>)}
        </div>
      )}
      {look && <Sheet key={`${look.kind}${look.item.key}`} look={look} onClose={() => { setLook(null); requestAnimationFrame(() => (node(look.item.key) ?? area.current)?.focus()); }} />}
    </section>
  );
}

const css = `
.ami-finder { position: relative; container-type: inline-size; }
.ami-finder .ami-head { padding-left: 8px; }
.ami-finder__steps { display: flex; }
.ami-finder__steps .ami-btn { padding: 0 7px; }
.ami-finder__under { flex: 1 1 0; min-width: 60px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ami-finder__body { display: flex; }
.ami-finder__area { flex: 1; min-width: 0; height: 320px; overflow: hidden auto; outline: none; }
.ami-finder__none { padding: 18px 16px; color: var(--muted); }
.ami-finder__icons { position: relative; min-height: 100%; }
.ami-finder__icon { position: absolute; top: 0; left: 0; padding: 2px; border-radius: 8px; cursor: default; user-select: none; transition: transform 320ms var(--ease); }
.ami-finder__icon[data-drag] { z-index: 2; opacity: 0.85; cursor: grabbing; transition: none; }
.ami-finder__icon:focus-visible { outline-offset: -1px; }
.ami-finder__pop { display: grid; justify-items: center; gap: 3px; animation: ami-finder-pop 320ms var(--ease) calc(var(--i, 0) * 40ms) backwards; }
.ami-finder[data-unseen] .ami-finder__pop { animation-play-state: paused; }
.ami-finder__pop > b { display: -webkit-box; max-width: 100%; padding: 1px 6px; border-radius: 5px; font-size: 12px; font-weight: 500; line-height: 15px; text-align: center; overflow: hidden; overflow-wrap: anywhere; -webkit-box-orient: vertical; -webkit-line-clamp: 2; }
.ami-finder__icon[aria-selected="true"] :is(.ami-finder__folder, .ami-finder__page) { background: var(--fill); }
.ami-finder__icon[aria-selected="true"] b { background: var(--accent); color: var(--surface); }
.ami-finder__word { display: inline-flex; align-items: center; gap: 5px; color: var(--muted); font-size: 12px; line-height: 16px; }
.ami-finder__word .ami-mark { width: 12px; height: 12px; }
:is(.ami-finder__folder, .ami-finder__page) { position: relative; display: grid; place-items: center; width: 76px; height: 58px; border-radius: 8px; }
:is(.ami-finder__folder, .ami-finder__page) svg { fill: var(--surface); stroke: var(--strong); stroke-width: 1.4; stroke-linejoin: round; }
.ami-finder__folder > svg path:first-child { fill: var(--bg); }
.ami-finder__folder > span { position: absolute; top: 23px; display: grid; place-items: center; height: 18px; color: var(--ink); font-size: 13px; font-weight: 600; line-height: 1; }
.ami-finder__folder[data-live] > span { animation: ami-finder-live 800ms ease-in-out infinite alternate; }
.ami-finder__folder > span > svg { width: 16px; height: 16px; fill: currentColor; stroke: none; }
.ami-finder__folder > i { position: absolute; bottom: 13px; left: 16px; right: 16px; height: 3px; border-radius: 2px; background: var(--line); overflow: hidden; }
.ami-finder__folder > i b { position: absolute; inset: 0; background: var(--accent); transform-origin: left; transition: transform 600ms var(--ease); }
.ami-finder__page > span { position: absolute; top: 28px; display: grid; place-items: center; height: 14px; color: var(--muted); font-size: 11px; line-height: 14px; }
.ami-finder__page[data-failed] svg { stroke: var(--bad); }
.ami-finder__page[data-failed] ~ .ami-finder__word { color: var(--bad); }
.ami-finder__list { width: 100%; border-collapse: collapse; table-layout: fixed; }
.ami-finder__list th { position: sticky; z-index: 1; top: 0; height: 30px; background: var(--surface); color: var(--muted); font-size: 12px; font-weight: 400; }
.ami-finder__list :is(th, td) { height: 32px; padding: 0 8px; border-bottom: 1px solid var(--line); text-align: left; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ami-finder__list :is(th, td):first-child { width: 44%; padding-left: 10px; }
.ami-finder__list :is(th, td):last-child { width: 110px; padding-right: 16px; text-align: right; }
.ami-finder__list td:nth-child(n + 3) { color: var(--muted); font-size: 12px; }
.ami-finder__list tbody tr { cursor: default; }
.ami-finder__list tbody tr:hover { background: var(--bg); }
.ami-finder__list tbody tr[aria-selected="true"] { background: var(--fill); }
.ami-finder__list tr:focus-visible { outline-offset: -2px; }
.ami-finder__cell { display: flex; align-items: center; gap: 7px; min-width: 0; }
.ami-finder__cell > span:last-child { overflow: hidden; text-overflow: ellipsis; }
.ami-finder__cell .ami-icon { color: var(--muted); }
.ami-finder__fold { display: grid; place-items: center; flex: none; width: 18px; height: 22px; }
.ami-finder__fold svg { transition: transform 200ms var(--ease); }
.ami-finder__fold[data-open] svg { transform: rotate(90deg); }
.ami-finder__side { display: none; width: 250px; height: 320px; padding: 16px; border-left: 1px solid var(--line); overflow: auto; }
.ami-finder__side > p { color: var(--muted); }
.ami-finder__side > div { display: grid; justify-items: start; gap: 8px; }
.ami-finder__side > div > :is(.ami-finder__folder, .ami-finder__page) { justify-self: center; }
.ami-finder__side h4 { justify-self: center; font-size: 14px; font-weight: 600; text-align: center; overflow-wrap: anywhere; }
.ami-finder dl { display: grid; gap: 5px; width: 100%; font-size: 12px; }
.ami-finder dl div { display: flex; justify-content: space-between; gap: 14px; }
.ami-finder dt { flex: none; color: var(--muted); }
.ami-finder dd { min-width: 0; text-align: right; overflow-wrap: anywhere; }
.ami-finder__detail { color: var(--body); font-size: 13px; overflow-wrap: anywhere; }
.ami-finder__menu { position: absolute; z-index: 5; display: grid; width: 192px; padding: 4px; transform-origin: top left; }
.ami-finder__menu button { min-height: 32px; padding: 0 10px; border: 0; border-radius: 8px; background: none; text-align: left; cursor: pointer; }
.ami-finder__menu button:is(:hover, :focus) { outline: none; background: var(--fill); }
.ami-finder__sheet { width: min(520px, calc(100vw - 32px)); max-height: min(640px, calc(100dvh - 32px)); margin: auto; padding: 0; border: 1px solid var(--line); border-radius: 12px; background: var(--surface); box-shadow: var(--float); overflow: auto; animation: ami-finder-look 220ms var(--ease); }
.ami-finder__sheet[data-kind="info"] { width: min(340px, calc(100vw - 32px)); animation-name: ami-finder-info; }
.ami-finder__sheet::backdrop { background: rgb(0 0 0 / 0.3); animation: ami-finder-dim 200ms ease-out; }
.ami-finder__sheet > div { display: grid; gap: 14px; padding: 12px 16px 18px; }
.ami-finder__sheet header { display: flex; align-items: center; gap: 8px; }
.ami-finder__sheet header .ami-btn { margin-left: auto; padding: 0 8px; }
.ami-finder__sheet h3 { min-width: 0; font-size: 14px; font-weight: 600; overflow-wrap: anywhere; }
.ami-finder__io h4 { margin-bottom: 5px; color: var(--muted); font-size: 12px; font-weight: 400; }
.ami-finder__io pre { max-height: 180px; padding: 9px 11px; border: 1px solid var(--line); border-radius: 6px; background: var(--bg); font-size: 12.5px; line-height: 1.6; overflow: auto; white-space: pre; }
@keyframes ami-finder-pop { from { opacity: 0; transform: scale(0.6); } }
@keyframes ami-finder-live { to { opacity: 0.45; } }
@keyframes ami-finder-look { from { opacity: 0; transform: scale(0.9); } }
@keyframes ami-finder-info { from { opacity: 0; transform: translateY(30px); } }
@keyframes ami-finder-dim { from { opacity: 0; } }
@container (min-width: 800px) { .ami-finder__side { display: block; } }
@container (max-width: 560px) { .ami-finder__under, .ami-finder__list :is(th, td):nth-child(3) { display: none; } }
@container (max-width: 400px) { .ami-finder__list :is(th, td):nth-child(4) { display: none; } .ami-finder__list :is(th, td):first-child { width: 64%; } }
@media (prefers-reduced-motion: reduce) { .ami-finder__sheet, .ami-finder__sheet::backdrop { animation: none; } }
`;
