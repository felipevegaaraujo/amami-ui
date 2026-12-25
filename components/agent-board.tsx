"use client";

import * as React from "react";

/*
 * Agent Board: your agents, the projects they work on and what comes out, in rows joined by
 * one line per piece of work. Self-contained; MIT, amami-ui.
 */

export type BoardAgent = { id: string; name: string; logo?: React.ReactNode; status?: "working" | "idle" };
export type BoardProject = {
  id: string;
  name: string;
  source?: { name: string; logo?: React.ReactNode };
  /** Set while a person has to act */
  needs?: { agent?: string; text: string };
};
export type BoardOutput = { id: string; name: string; icon?: React.ReactNode };
export type BoardLead = { id: string; name: string; logo?: React.ReactNode; agents: string[] };
export type BoardDestination = { id: string; name: string; icon?: React.ReactNode; from: string[] };
export type BoardUpdate = { id: string; agent: string; project: string; text: string; output?: string; ref?: string };

export type AgentBoardProps = {
  agents: BoardAgent[];
  projects: BoardProject[];
  outputs?: BoardOutput[];
  /** Who hands the agents work, in a row above them */
  leads?: BoardLead[];
  /** Where the outputs end up, in a row below them */
  destinations?: BoardDestination[];
  /** Oldest first */
  updates: BoardUpdate[];
  onReview?: (project: BoardProject) => void;
  onOpen?: (card: { kind: "agent" | "project" | "output"; id: string }) => void;
  /** Id of an agent, project or output to trace */
  highlight?: string | null;
  onHighlight?: (id: string | null) => void;
  title?: string;
  className?: string;
};

/* amami:shared core mark controlled width series pick panel face motion seen roll */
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

function useControlled<T>(value: T | undefined, initial: T, onChange?: (next: T) => void) {
  const [inner, setInner] = React.useState(initial);
  const set = (next: T) => {
    if (value === undefined) setInner(next);
    onChange?.(next);
  };
  return [value === undefined ? inner : value, set] as const;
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

const GAP = 12;
const DROP = 54;
const STRIP = 16;
const nth = (i: number) => ({ "--i": i }) as React.CSSProperties;

type Link = { key: string; a: number; b: number; agent?: string; works: Set<string> };

export function AgentBoard({
  agents, projects, outputs = [], leads = [], destinations = [], updates, onReview, onOpen, highlight, onHighlight, title = "Agent board", className,
}: AgentBoardProps) {
  const id = React.useId();
  const root = React.useRef<HTMLElement>(null);
  const body = React.useRef<HTMLDivElement>(null);
  const width = useWidth(body);
  const [traced, setTraced] = useControlled<string | null>(highlight, null, onHighlight);
  useSeen(root);

  const tone = (agent?: string) => series(agents.findIndex((a) => a.id === agent));
  const real = updates.filter((u) => agents.some((a) => a.id === u.agent) && projects.some((p) => p.id === u.project));
  const last = real[real.length - 1];

  // Only what arrives after the first render runs along the lines
  const [spark, setSpark] = React.useState<BoardUpdate | null>(null);
  const [said, setSaid] = React.useState("");
  const known = React.useRef(last?.id);
  React.useEffect(() => {
    if (!last || known.current === last.id) return;
    known.current = last.id;
    setSpark(last);
    setSaid(`${agents.find((a) => a.id === last.agent)?.name}: ${last.text} in ${projects.find((p) => p.id === last.project)?.name}`);
    const timer = setTimeout(() => setSpark(null), 1900);
    return () => clearTimeout(timer);
  }, [last, agents, projects]);

  // What the traced card has to do with everything else
  const hit = traced === null ? undefined : real.filter((u) => [u.agent, u.project, u.output].includes(traced));
  const lit = hit && new Set<string>([traced!, ...hit.flatMap((u) => [u.agent, u.project, u.output ?? ""])]);
  const quiet = (key: string) => (lit && !lit.has(key)) || undefined;

  const rows = [
    { name: "Leads", items: leads.map((x) => x.id) },
    { name: "Agents", items: agents.map((x) => x.id) },
    { name: "Projects", items: projects.map((x) => x.id) },
    { name: "Outputs", items: outputs.map((x) => x.id) },
    { name: "Destinations", items: destinations.map((x) => x.id) },
  ];
  const join = (above: string[], below: string[], pairs: { from: string; to: string; agent?: string; work: string }[]) => {
    const links = new Map<string, Link>();
    for (const p of pairs) {
      const [a, b] = [above.indexOf(p.from), below.indexOf(p.to)];
      if (a < 0 || b < 0) continue;
      const key = `${p.from}>${p.to}>${p.agent ?? ""}`;
      const link = links.get(key) ?? { key, a, b, agent: p.agent, works: new Set<string>() };
      link.works.add(p.work);
      links.set(key, link);
    }
    // Spread the ends along each card so lines don't pile up on one point
    const all = [...links.values()];
    const x = (index: number, count: number) => { const w = (width - GAP * (count - 1)) / count; return index * (w + GAP) + w / 2; };
    const port = (link: Link, side: "a" | "b") => {
      const other = side === "a" ? "b" : "a";
      const same = all.filter((l) => l[side] === link[side]).sort((p, q) => p[other] - q[other] || p.key.localeCompare(q.key));
      const count = side === "a" ? above.length : below.length;
      const step = Math.min(14, ((width - GAP * (count - 1)) / count - 28) / same.length);
      return x(link[side], count) + (same.indexOf(link) - (same.length - 1) / 2) * step;
    };
    return all.map((link) => ({ ...link, d: `M${port(link, "a")} 0C${port(link, "a")} ${DROP * 0.55} ${port(link, "b")} ${DROP * 0.45} ${port(link, "b")} ${DROP}` }));
  };
  const strips = [
    join(rows[0].items, rows[1].items, leads.flatMap((l) => l.agents.map((a) => ({ from: l.id, to: a, work: a })))),
    join(rows[1].items, rows[2].items, real.map((u) => ({ from: u.agent, to: u.project, agent: u.agent, work: u.id }))),
    join(rows[2].items, rows[3].items, real.flatMap((u) => (u.output ? [{ from: u.project, to: u.output, agent: u.agent, work: u.id }] : []))),
    join(rows[3].items, rows[4].items, destinations.flatMap((d) => d.from.map((o) => ({ from: o, to: d.id, work: o })))),
  ];
  const carries = (row: number, link: Link, u: BoardUpdate) => link.works.has(row === 0 ? u.agent : row === 3 ? u.output ?? "" : u.id);

  const trace = (key: string) => ({
    onPointerEnter: (e: React.PointerEvent) => { if (e.pointerType !== "touch") setTraced(key); },
    onPointerLeave: () => { if (traced !== null) setTraced(null); },
    onFocus: () => setTraced(key),
    onBlur: () => setTraced(null),
  });
  const box = (kind: "agent" | "project" | "output", key: string, label: string, children: React.ReactNode) => onOpen
    ? <button type="button" className="ami-board__open" aria-label={label} onClick={() => onOpen({ kind, id: key })}>{children}</button>
    : <div className="ami-board__open" tabIndex={0} role="group" aria-label={label}>{children}</div>;
  const recent = real.slice(-STRIP);

  const strip = (row: number) => width >= 640 && rows[row].items.length > 0 && rows[row + 1].items.length > 0 && (
    <svg className="ami-board__lines" width={width} height={DROP} aria-hidden="true">
      {strips[row].map((l, i) => {
        const on = !hit || hit.some((u) => carries(row, l, u));
        return <path key={l.key} className="ami-draw" pathLength={1} d={l.d} data-on={hit ? on : undefined} style={{ stroke: on && l.agent ? tone(l.agent) : undefined, ...nth(row * 4 + i) }} />;
      })}
      {spark && strips[row].filter((l) => carries(row, l, spark) && (l.agent === undefined || l.agent === spark.agent)).map((l) => (
        <path key={`${spark.id}-${l.key}`} className="ami-board__spark" pathLength={1} d={l.d} style={{ stroke: tone(spark.agent), animationDelay: `${(row - (leads.length ? 0 : 1)) * 430}ms` }} />
      ))}
    </svg>
  );

  return (
    <section ref={root} className={cx("ami ami-board", className)} aria-label={title} onKeyDown={(e) => { if (e.key === "Escape") setTraced(null); }}>
      <Base />
      <SeriesStyle />
      <PanelStyle />
      <MotionStyle />
      <style href="ami-board-1" precedence="ami">{css}</style>
      <div ref={body} data-lines={width >= 640 || undefined}>
        {leads.length > 0 && (
          <ul aria-label="Leads" style={{ "--n": leads.length } as React.CSSProperties}>
            {leads.map((l, i) => <li key={l.id} className="ami-card ami-in" style={nth(i)} data-quiet={(hit && !hit.some((u) => l.agents.includes(u.agent))) || undefined}><div className="ami-board__open"><span className="ami-board__name"><Face name={l.name} logo={l.logo} /><b title={l.name}>{l.name}</b></span></div></li>)}
          </ul>
        )}
        {strip(0)}
        {agents.length ? (
          <ul aria-label="Agents" style={{ "--n": agents.length } as React.CSSProperties}>
            {agents.map((a, i) => {
              const mine = real.filter((u) => u.agent === a.id);
              const now = mine[mine.length - 1];
              return (
                <li key={a.id} className="ami-card ami-in" style={nth(i + 1)} data-quiet={quiet(a.id)} {...trace(a.id)}>
                  {box("agent", a.id, `${a.name}${a.status ? `: ${a.status}` : ""}, ${mine.length} ${mine.length === 1 ? "update" : "updates"}${now ? `, latest ${now.text}` : ""}`, (
                    <>
                      <span className="ami-board__name"><Face name={a.name} logo={a.logo} /><b title={a.name}>{a.name}</b>{a.status === "working" ? <Mark state="running" /> : a.status === "idle" ? <Mark state="queued" /> : null}</span>
                      <span className="ami-board__strip" aria-hidden="true">
                        {recent.map((u) => <i key={u.id} className={u.agent === a.id ? "ami-grow-y" : undefined} data-mine={u.agent === a.id || undefined} style={u.agent === a.id ? { background: tone(a.id) } : undefined} />)}
                      </span>
                      <span className="ami-board__sub"><Roll text={`${mine.length}`} /> {mine.length === 1 ? "update" : "updates"}</span>
                    </>
                  ))}
                </li>
              );
            })}
          </ul>
        ) : <p className="ami-board__empty">Your agents line up here once they start.</p>}
        {strip(1)}
        {projects.length > 0 && (
          <ul aria-label="Projects" data-row="projects" style={{ "--n": projects.length } as React.CSSProperties}>
            {projects.map((p, i) => {
              const now = real.filter((u) => u.project === p.id).pop();
              return (
                <li key={p.id} className="ami-card ami-in" style={nth(i + 4)} data-quiet={quiet(p.id)} data-needs={p.needs ? "" : undefined} {...trace(p.id)}>
                  {box("project", p.id, `${p.name}${p.needs ? `, needs you: ${p.needs.text}` : now ? `: ${now.text}` : ""}`, (
                    <>
                      <span className="ami-board__name">{p.source?.logo && <span className="ami-board__logo" aria-hidden="true">{p.source.logo}</span>}<b title={p.name}>{p.name}</b></span>
                      {p.source && <span className="ami-board__sub">{p.source.name}</span>}
                      {p.needs ? <span key="needs" className="ami-board__text ami-swap" title={p.needs.text}><strong>Needs you</strong> {p.needs.text}</span>
                        : <span key={now?.id} className="ami-board__text ami-swap" style={spark && spark.id === now?.id ? { animationDelay: "430ms" } : undefined} title={now?.text}>{now?.text ?? "Nothing yet"}</span>}
                    </>
                  ))}
                  {p.needs && onReview && <button type="button" className="ami-btn" aria-label={`Review ${p.name}`} onClick={() => onReview(p)}>Review</button>}
                </li>
              );
            })}
          </ul>
        )}
        {strip(2)}
        {outputs.length > 0 && (
          <ul aria-label="Outputs" style={{ "--n": outputs.length } as React.CSSProperties}>
            {outputs.map((o, i) => {
              const made = real.filter((u) => u.output === o.id);
              const ref = made.filter((u) => u.ref).pop()?.ref;
              return (
                <li key={o.id} className="ami-card ami-in" style={nth(i + 8)} data-quiet={quiet(o.id)} {...trace(o.id)}>
                  {box("output", o.id, `${o.name}: ${made.length}${ref ? `, latest ${ref}` : ""}`, (
                    <>
                      <span className="ami-board__name">{o.icon && <span className="ami-board__logo" aria-hidden="true">{o.icon}</span>}<b title={o.name}>{o.name}</b><span className="ami-board__count"><Roll text={`${made.length}`} /></span></span>
                      <span className="ami-board__sub">{ref ? <>Latest <span key={ref} className="ami-mono ami-swap ami-board__ref">{ref}</span></> : "Nothing yet"}</span>
                    </>
                  ))}
                </li>
              );
            })}
          </ul>
        )}
        {strip(3)}
        {destinations.length > 0 && (
          <ul aria-label="Destinations" style={{ "--n": destinations.length } as React.CSSProperties}>
            {destinations.map((d, i) => <li key={d.id} className="ami-card ami-in" style={nth(i + 10)} data-quiet={(hit && !hit.some((u) => u.output && d.from.includes(u.output))) || undefined}><div className="ami-board__open"><span className="ami-board__name">{d.icon && <span className="ami-board__logo" aria-hidden="true">{d.icon}</span>}<b title={d.name}>{d.name}</b></span></div></li>)}
          </ul>
        )}
      </div>
      <span id={id} role="status" className="ami-sr">{said}</span>
    </section>
  );
}

const css = `
.ami-board { container-type: inline-size; width: 100%; }
.ami-board > div > ul { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; }
.ami-board > div > ul + ul { margin-top: 20px; }
.ami-board > div > ul[data-row="projects"] { grid-template-columns: minmax(0, 1fr); }
.ami-board > [data-lines] > ul { grid-template-columns: repeat(var(--n), minmax(0, 1fr)) !important; gap: ${GAP}px; margin: 0 !important; }
.ami-board li { display: flex; flex-direction: column; transition: border-color 200ms; }
.ami-board li:hover { border-color: var(--strong); }
.ami-board li[data-needs] { border-color: var(--warn); }
.ami-board__open { flex: 1; display: grid; align-content: start; gap: 3px; width: 100%; min-width: 0; padding: 10px 12px; border: 0; border-radius: 8px; background: none; text-align: left; }
button.ami-board__open { cursor: pointer; }
.ami-board__name { display: flex; align-items: center; gap: 8px; min-width: 0; min-height: 24px; }
.ami-board__name > b { min-width: 0; font-weight: 600; letter-spacing: -0.01em; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; transition: color 200ms; }
.ami-board__name > .ami-mark { margin-left: auto; }
.ami-board__count { margin-left: auto; font-weight: 600; }
.ami-board li[data-quiet] b { color: var(--muted); }
.ami-board__logo { flex: none; display: grid; place-items: center; width: 16px; height: 16px; }
.ami-board__logo > * { max-width: 100%; max-height: 100%; }
.ami-board__sub { color: var(--muted); font-size: 12px; }
.ami-board__ref { display: inline-block; color: var(--ink); }
.ami-board__text { display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; color: var(--body); line-height: 1.4; overflow: hidden; }
.ami-board__text strong { color: var(--warn); font-weight: 500; }
.ami-board [data-lines] [data-row="projects"] .ami-board__text { min-height: 2.8em; }
.ami-board li > .ami-btn { margin: 0 12px 12px; }
.ami-board__strip { display: flex; align-items: flex-end; gap: 2px; height: 16px; }
.ami-board__strip i { flex: 1 1 0; max-width: 7px; height: 3px; border-radius: 1px; background: var(--line); transition: opacity 200ms; }
.ami-board__strip i[data-mine] { height: 100%; }
.ami-board li[data-quiet] .ami-board__strip { opacity: 0.4; }
.ami-board__lines { display: block; fill: none; stroke: var(--strong); stroke-width: 1.4; overflow: visible; }
.ami-board__lines > path { transition: d 320ms var(--ease), opacity 200ms, stroke-width 200ms; }
.ami-board__lines > [data-on="false"] { opacity: 0.35; }
.ami-board__lines > [data-on="true"] { stroke-width: 2.2; }
.ami-board__lines > .ami-board__spark { stroke-width: 3.4; stroke-linecap: round; stroke-dasharray: 0.16 2; stroke-dashoffset: 0.18; opacity: 0; animation: ami-board-run 560ms linear; }
.ami-board__empty { padding: 20px 14px; border: 1px dashed var(--strong); border-radius: 8px; color: var(--muted); }
@keyframes ami-board-run { from { stroke-dashoffset: 0.16; opacity: 1; } to { stroke-dashoffset: -1; opacity: 1; } }
`;
