"use client";

import * as React from "react";

/*
 * Agent Workbench: one agent at work. Who asked, what it was given, the tools it can use, and a
 * light on the line it uses right now. Self-contained; MIT, amami-ui.
 */

export type WorkbenchDetail = { label: string; value: string };
export type WorkbenchUser = { name: string; message: string; photo?: string; avatar?: React.ReactNode };
export type WorkbenchAgent = { id: string; name: string; subtitle?: string; details?: WorkbenchDetail[] };
export type WorkbenchTool = {
  id: string;
  name: string;
  logo?: React.ReactNode;
  /** What it may do, and where */
  scope?: string;
  /** What it did last, and when */
  last?: string;
  when?: string;
  details?: WorkbenchDetail[];
};
export type WorkbenchFile = { id: string; name: string; logo?: React.ReactNode; meta?: string; details?: WorkbenchDetail[] };
export type WorkbenchStep = {
  id: string;
  text: string;
  /** A tool's id, "files" or "user" */
  at?: string;
  running?: boolean;
};

export type AgentWorkbenchProps = {
  user: WorkbenchUser;
  agent: WorkbenchAgent;
  /** The first four are shown */
  tools?: WorkbenchTool[];
  files?: WorkbenchFile[];
  /** Oldest first; the last three are shown */
  steps?: WorkbenchStep[];
  /** Id of the file it reads right now */
  reading?: string;
  done?: boolean;
  title?: string;
  className?: string;
};

/* amami:shared core mark panel icon face motion seen */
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

type Wire = { id: string; d: string; from: [number, number]; to: [number, number] };

/** Down, across and down again, with round corners. */
function bend([x1, y1]: [number, number], [x2, y2]: [number, number]) {
  const mid = (y1 + y2) / 2;
  const r = Math.min(9, Math.abs(x2 - x1) / 2, Math.abs(y2 - y1) / 2);
  const way = Math.sign(x2 - x1);
  if (r < 1) return `M${x1} ${y1}V${y2}`;
  return `M${x1} ${y1}V${mid - r}Q${x1} ${mid} ${x1 + r * way} ${mid}H${x2 - r * way}Q${x2} ${mid} ${x2} ${mid + r}V${y2}`;
}

function Person({ user }: { user: WorkbenchUser }) {
  const [broken, setBroken] = React.useState<string | null>(null);
  const photo = user.photo && broken !== user.photo ? <img className="ami-bench__photo" src={user.photo} alt="" onError={() => setBroken(user.photo!)} /> : undefined;
  return <Face name={user.name} logo={user.avatar ?? photo} />;
}

export function AgentWorkbench({ user, agent, tools = [], files = [], steps = [], reading, done = false, title = "Agent at work", className }: AgentWorkbenchProps) {
  const id = React.useId();
  const root = React.useRef<HTMLElement>(null);
  const [wires, setWires] = React.useState<Wire[]>([]);
  const [open, setOpen] = React.useState<{ key: string; x: number; y: number; out?: boolean } | null>(null);
  const timer = React.useRef<ReturnType<typeof setTimeout>>(undefined);
  useSeen(root);

  const shown = tools.length > 4 ? tools.slice(0, 3) : tools;
  const rest = tools.length - shown.length;
  const running = done ? undefined : steps.findLast((s) => s.running);
  const at = running?.at ?? (running && reading ? "files" : undefined);
  const lit = at !== undefined && rest > 0 && !shown.some((t) => t.id === at) && tools.some((t) => t.id === at) ? "+" : at;
  const [mark, word]: [MarkState, string] = done ? ["done", "Done"] : running ? ["running", "Working"] : steps.length ? ["queued", "Ready"] : ["queued", "Waiting"];

  React.useLayoutEffect(() => {
    const el = root.current;
    if (!el) return;
    const draw = () => {
      const box = el.getBoundingClientRect();
      const node = (key: string) => {
        const r = el.querySelector(`[data-node=${JSON.stringify(key)}]`)?.getBoundingClientRect();
        return r && { left: r.left - box.left - el.clientLeft, right: r.right - box.left - el.clientLeft, top: r.top - box.top - el.clientTop, bottom: r.bottom - box.top - el.clientTop, x: r.left + r.width / 2 - box.left - el.clientLeft };
      };
      const [me, asker, given] = [node("agent"), node("user"), node("files")];
      const next: Wire[] = [];
      if (me && me.right > 0) {
        const y = me.top + 27;
        const flat = (key: string, a: number, b: number) => next.push({ id: key, from: [a, y], to: [b, y], d: `M${a} ${y}H${b}` });
        if (asker) flat("user", asker.right, me.left);
        if (given) flat("files", me.right, given.left);
        const ends = el.querySelectorAll<HTMLElement>("[data-tool]");
        ends.forEach((t, i) => {
          const r = node(t.dataset.node!)!;
          // Lines leave the agent side by side, so they never run over each other
          const from: [number, number] = [ends.length === 1 ? r.x : me.x + (i - (ends.length - 1) / 2) * 26, me.bottom];
          next.push({ id: t.dataset.tool!, from, to: [r.x, r.top], d: bend(from, [r.x, r.top]) });
        });
      }
      setWires((old) => (JSON.stringify(old) === JSON.stringify(next) ? old : next));
    };
    draw();
    if (typeof ResizeObserver === "undefined") return;
    const watch = new ResizeObserver(draw);
    el.querySelectorAll("[data-node]").forEach((n) => watch.observe(n));
    watch.observe(el);
    return () => watch.disconnect();
  }, [shown.length, rest, files.length > 0]); // eslint-disable-line react-hooks/exhaustive-deps -- sizes are watched

  const close = (back?: boolean) => {
    if (!open || open.out) return;
    if (back) root.current?.querySelector<HTMLElement>(`[data-key=${JSON.stringify(open.key)}]`)?.focus();
    setOpen({ ...open, out: true });
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setOpen((o) => (o?.out ? null : o)), 110);
  };
  React.useEffect(() => () => clearTimeout(timer.current), []);
  React.useEffect(() => {
    if (!open || open.out) return;
    const away = (e: PointerEvent) => { if (!(e.target as Element).closest?.(".ami-bench__info, [data-key]")) close(); };
    document.addEventListener("pointerdown", away);
    return () => document.removeEventListener("pointerdown", away);
  });
  const toggle = (e: React.MouseEvent<HTMLElement>, key: string) => {
    if (open?.key === key && !open.out) return close();
    const box = root.current!.getBoundingClientRect();
    const r = e.currentTarget.getBoundingClientRect();
    setOpen({ key, x: Math.max(8, Math.min(box.width - 272, r.left - box.left)), y: r.bottom - box.top + 6 });
  };
  const opener = (key: string) => ({ "data-key": key, "aria-expanded": open?.key === key && !open.out, "aria-controls": open?.key === key ? `${id}-info` : undefined, onClick: (e: React.MouseEvent<HTMLElement>) => toggle(e, key) });

  const info = (() => {
    if (!open) return null;
    const [kind, ...parts] = open.key.split(":");
    const key = parts.join(":");
    const did = (list: WorkbenchStep[]) => list.map((s) => s.text || (s.running ? "Working…" : "Done"));
    if (kind === "agent") return { name: agent.name, details: [...(agent.details ?? []), { label: "Now", value: running?.text || word }, { label: "Steps", value: `${steps.length}` }, { label: "Tools used", value: tools.filter((t) => steps.some((s) => s.at === t.id)).map((t) => t.name).join(", ") || "None yet" }], did: [] };
    const tool = kind === "tool" ? tools.find((t) => t.id === key) : undefined;
    if (tool) return { name: tool.name, details: [...(tool.scope ? [{ label: "Access", value: tool.scope }] : []), ...(tool.details ?? [])], did: did(steps.filter((s) => s.at === tool.id)) };
    const file = files.find((f) => f.id === key);
    return file ? { name: file.name, details: [...(file.meta ? [{ label: "Size", value: file.meta }] : []), ...(file.details ?? [])], did: [] } : null;
  })();

  return (
    <section ref={root} className={cx("ami ami-panel ami-bench", className)} aria-label={title} onKeyDown={(e) => { if (e.key === "Escape" && open && !open.out) { e.stopPropagation(); close(true); } }}>
      <Base />
      <PanelStyle />
      <MotionStyle />
      <style href="ami-bench-1" precedence="ami">{css}</style>
      <svg className="ami-bench__wires" aria-hidden="true">
        {wires.map((w, i) => (
          <g key={w.id} data-lit={lit === w.id || undefined}>
            <path className="ami-draw" pathLength={1} style={{ "--i": i } as React.CSSProperties} d={w.d} />
            {lit === w.id && [0.4, 0.24, 0.1].map((l) => <path key={l} className="ami-bench__light" pathLength={1} d={w.d} style={{ "--l": l } as React.CSSProperties} />)}
            {[w.from, w.to].map(([x, y], k) => <circle key={k} cx={x} cy={y} r="3.5" />)}
          </g>
        ))}
      </svg>
      <div className="ami-bench__top" data-files={files.length > 0 || undefined}>
        <div className="ami-card ami-bench__user ami-in" data-node="user">
          <p><Person user={user} /><b title={user.name}>{user.name}</b></p>
          <p className="ami-bench__ask" title={user.message}>{user.message}</p>
        </div>
        <div className="ami-card ami-bench__agent ami-in" data-node="agent" style={{ "--i": 1 } as React.CSSProperties}>
          <button type="button" className="ami-bench__me" data-live={!!running || undefined} {...opener("agent:")}>
            <Face name={agent.name} />
            <span><b title={agent.name}>{agent.name}</b>{agent.subtitle && <span title={agent.subtitle}>{agent.subtitle}</span>}</span>
            <span className="ami-sr">, details</span>
            <span className="ami-bench__state"><Mark state={mark} /><span key={word} className="ami-swap">{word}</span></span>
          </button>
          <ol aria-label="Latest steps" aria-live="polite">
            {steps.slice(-3).reverse().map((s) => {
              const live = s === running;
              return <li key={s.id} data-live={live || undefined} title={s.text}><span className={live ? "ami-shimmer" : undefined}>{s.text || (live ? "Working…" : "Done")}</span></li>;
            })}
            {!steps.length && <li>Waiting for a request</li>}
          </ol>
        </div>
        {files.length > 0 && (
          <div className="ami-card ami-bench__files ami-in" data-node="files" style={{ "--i": 2 } as React.CSSProperties}>
            <p><Icon name="folder" /><b>Files</b></p>
            <ul>
              {files.slice(0, 4).map((f) => (
                <li key={f.id}>
                  <button type="button" data-lit={(reading === f.id && !done) || undefined} title={f.name} {...opener(`file:${f.id}`)}>
                    <span className="ami-bench__logo" aria-hidden="true">{f.logo ?? <Icon name="file" size={14} />}</span>
                    <span>{f.name}</span>
                    <span className="ami-sr">{reading === f.id && !done && ", reading now"}, details</span>
                    {f.meta && <span className="ami-bench__meta">{f.meta}</span>}
                  </button>
                </li>
              ))}
              {files.length > 4 && <li className="ami-bench__meta">+{files.length - 4} more</li>}
            </ul>
          </div>
        )}
      </div>
      {tools.length > 0 && (
        <ul className="ami-bench__tools" style={{ "--n": shown.length + (rest ? 1 : 0) } as React.CSSProperties} aria-label="Tools">
          {shown.map((t, i) => {
            const live = lit === t.id;
            const used = steps.some((s) => s.at === t.id);
            return (
              <li key={t.id} className="ami-in" style={{ "--i": i + 3 } as React.CSSProperties}>
                <button type="button" className="ami-card" data-node={`tool:${t.id}`} data-tool={t.id} data-lit={live || undefined} {...opener(`tool:${t.id}`)}>
                  <span className="ami-bench__name">
                    <span className="ami-bench__logo" aria-hidden="true">{t.logo ?? <Icon name="tool" size={14} />}</span>
                    <b title={t.name}>{t.name}</b>
                    <span className="ami-sr">, </span>
                    <span className="ami-bench__meta">{live ? "Calling" : used ? "Used" : "Ready"}</span>
                  </span>
                  {t.scope && <span className="ami-bench__scope" title={t.scope}><span className="ami-sr">, </span>{t.scope}</span>}
                  <span key={live ? running!.id : t.last} className="ami-bench__last ami-swap" title={live ? running!.text : t.last}>
                    <span className="ami-sr">, </span><span className={live ? "ami-shimmer" : undefined}>{live ? running!.text || "Working…" : t.last ?? "Nothing yet"}</span>
                    {!live && t.last && t.when && <span className="ami-bench__meta">{t.when}</span>}
                  </span>
                  <span className="ami-sr">, details</span>
                </button>
              </li>
            );
          })}
          {rest > 0 && <li className="ami-in" style={{ "--i": 6 } as React.CSSProperties}><div className="ami-card ami-bench__rest" data-node="tool:+" data-tool="+">+{rest} more tools<span title={tools.slice(3).map((t) => t.name).join(", ")}>{tools.slice(3).map((t) => t.name).join(", ")}</span></div></li>}
        </ul>
      )}
      {open && info && (
        <div key={open.key} id={`${id}-info`} className="ami-pop ami-bench__info" role="group" aria-label={`${info.name}, details`} data-out={open.out || undefined} style={{ left: open.x, top: open.y }}>
          <b>{info.name}</b>
          <dl>{info.details.map((d, i) => <div key={i}><dt>{d.label}</dt><dd>{d.value}</dd></div>)}</dl>
          {info.did.length > 0 && <><p>For this request</p><ul>{info.did.map((d, i) => <li key={i}>{d}</li>)}</ul></>}
          {!info.details.length && !info.did.length && <p>Nothing more to show.</p>}
        </div>
      )}
    </section>
  );
}

const css = `
.ami-bench { position: relative; container-type: inline-size; padding: 16px; overflow: visible; background: var(--bg); }
.ami-bench__wires { position: absolute; z-index: 1; inset: 0; width: 100%; height: 100%; pointer-events: none; fill: none; }
.ami-bench__wires path { stroke: var(--strong); stroke-width: 1.5; }
.ami-bench__wires circle { fill: var(--surface); stroke: var(--strong); stroke-width: 1.5; transition: stroke 200ms; }
.ami-bench__wires g[data-lit] circle { stroke: var(--accent); }
.ami-bench__wires .ami-bench__light { stroke: var(--accent); stroke-width: 2; stroke-linecap: round; stroke-opacity: 0.45; stroke-dasharray: var(--l) 3; animation: ami-bench-light 1.8s cubic-bezier(0.45, 0, 0.35, 1) infinite; }
.ami-bench__top { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1.5fr); align-items: start; gap: 36px; }
.ami-bench__top[data-files] { grid-template-columns: minmax(0, 1fr) minmax(0, 1.5fr) minmax(0, 1fr); }
.ami-bench__top b, .ami-bench__name b { overflow: hidden; font-weight: 500; text-overflow: ellipsis; white-space: nowrap; }
.ami-bench__user { padding: 14px; }
.ami-bench__user > p:first-child, .ami-bench__files > p { display: flex; align-items: center; gap: 9px; min-width: 0; height: 26px; }
.ami-bench .ami-face > img.ami-bench__photo { width: 100%; height: 100%; object-fit: cover; }
.ami-bench__ask { display: -webkit-box; margin-top: 8px; color: var(--body); overflow: hidden; overflow-wrap: anywhere; -webkit-box-orient: vertical; -webkit-line-clamp: 4; }
.ami-bench__me { display: flex; align-items: center; gap: 10px; width: 100%; min-height: 54px; padding: 8px 14px; border: 0; border-radius: 7px 7px 0 0; background: none; text-align: left; cursor: pointer; }
.ami-bench__me:hover { background: var(--fill); }
.ami-bench__me > span:nth-child(2) { display: grid; flex: 1; min-width: 0; line-height: 1.3; }
.ami-bench__me > span:nth-child(2) > span { color: var(--muted); font-size: 12px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ami-bench__me[data-live] .ami-face { border-color: var(--accent); animation: ami-bench-pulse 900ms ease-in-out infinite alternate; }
.ami-bench__state { display: flex; flex: none; align-items: center; gap: 6px; font-size: 12px; }
.ami-bench ol { height: 100px; padding: 8px 14px; border-top: 1px solid var(--line); overflow: hidden; }
.ami-bench ol li { height: 28px; color: var(--muted); font-size: 13px; line-height: 28px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; animation: ami-bench-down 320ms var(--ease) backwards; }
.ami-bench ol li[data-live] { color: var(--ink); font-weight: 500; }
.ami-bench__files { padding: 14px 6px 8px; }
.ami-bench__files > p { padding: 0 8px; }
.ami-bench__files ul { margin-top: 4px; }
.ami-bench__files button { display: flex; align-items: center; gap: 8px; width: 100%; min-height: 28px; padding: 0 8px; border: 0; border-radius: 6px; background: none; font-size: 13px; text-align: left; cursor: pointer; transition: background-color 200ms; }
.ami-bench__files button:hover { background: var(--fill); }
.ami-bench__files button[data-lit] { background: color-mix(in srgb, var(--accent) 12%, var(--surface)); }
.ami-bench__files button > span:nth-child(2) { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ami-bench__files li.ami-bench__meta { padding: 4px 8px 2px 30px; }
.ami-bench__logo { display: grid; flex: none; place-items: center; width: 16px; height: 16px; color: var(--muted); overflow: hidden; }
.ami-bench__meta { flex: none; color: var(--muted); font-size: 12px; font-weight: 400; }
.ami-bench__tools { display: grid; grid-template-columns: repeat(var(--n), minmax(0, 260px)); justify-content: center; gap: 12px; margin-top: 44px; }
.ami-bench__tools .ami-card { display: grid; align-content: start; gap: 2px; width: 100%; height: 100%; padding: 12px 14px; text-align: left; }
.ami-bench__tools button { cursor: pointer; transition: border-color 200ms; }
.ami-bench__tools button:hover { border-color: var(--strong); }
.ami-bench__tools button[data-lit] { border-color: var(--accent); }
.ami-bench__name { display: flex; align-items: center; gap: 8px; min-width: 0; }
.ami-bench__name b { flex: 1; }
.ami-bench__scope { color: var(--muted); font-size: 12px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ami-bench__last { display: flex; gap: 8px; margin-top: 6px; color: var(--body); font-size: 12px; }
.ami-bench__last > span:nth-child(2) { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ami-bench__tools .ami-bench__rest { font-weight: 500; }
.ami-bench__rest span { color: var(--muted); font-size: 12px; font-weight: 400; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ami-bench__info { position: absolute; z-index: 6; width: 264px; max-width: calc(100% - 16px); padding: 12px 14px; font-size: 12px; animation: ami-pop-in 180ms var(--ease); }
.ami-bench__info[data-out] { opacity: 0; transform: translateY(-3px); transition: opacity 100ms, transform 100ms; }
.ami-bench__info > b { font-size: 14px; font-weight: 600; overflow-wrap: anywhere; }
.ami-bench__info dl { display: grid; gap: 4px; margin-top: 6px; }
.ami-bench__info dl div { display: flex; justify-content: space-between; gap: 14px; }
.ami-bench__info dt { flex: none; color: var(--muted); }
.ami-bench__info dd { min-width: 0; text-align: right; overflow-wrap: anywhere; }
.ami-bench__info p { margin-top: 10px; color: var(--muted); }
.ami-bench__info li { padding-top: 3px; overflow-wrap: anywhere; }
@keyframes ami-bench-down { from { opacity: 0; transform: translateY(-14px); } }
@keyframes ami-bench-pulse { to { transform: scale(0.9); } }
@keyframes ami-bench-light { 0% { stroke-dashoffset: var(--l); } 75% { stroke-dashoffset: calc(var(--l) - 1); stroke-opacity: 0.45; } 90%, 100% { stroke-dashoffset: calc(var(--l) - 1); stroke-opacity: 0; } }
@container (max-width: 660px) {
  .ami-bench__wires { display: none; }
  .ami-bench__top, .ami-bench__top[data-files], .ami-bench__tools { grid-template-columns: minmax(0, 1fr); gap: 10px; }
  .ami-bench__tools { margin-top: 10px; }
}
@media (pointer: coarse) { .ami-bench__files button { min-height: 40px; } }
@media (prefers-reduced-motion: reduce) { .ami-bench__wires .ami-bench__light { display: none; } }
`;
