"use client";

import * as React from "react";

/*
 * Agent Org Chart: people and the agents they own, with the lines between them. An open
 * request colours the line up to the person who has to answer. Self-contained; MIT, amami-ui.
 */

export type OrgAgentStatus = "working" | "waiting" | "idle";

export type OrgNode = {
  id: string;
  kind: "person" | "agent";
  name: string;
  /** Whom it reports to; without one it sits at the top */
  parent?: string;
  /** People: what they do, and a photo */
  role?: string;
  avatar?: string;
  /** Agents: the model and its mark */
  model?: string;
  logo?: React.ReactNode;
  tools?: { name: string; logo?: React.ReactNode }[];
  status?: OrgAgentStatus;
  task?: string;
};

export type OrgEscalation = {
  id: string;
  /** The agent that asks */
  from: string;
  /** The nearest person above it when left out */
  to?: string;
  label?: string;
};

export type AgentOrgChartProps = {
  nodes: OrgNode[];
  /** Open requests; take one out to resolve it */
  escalations?: OrgEscalation[];
  onApprove?: (escalation: OrgEscalation) => void;
  onReply?: (escalation: OrgEscalation) => void;
  title?: string;
  className?: string;
};

/* amami:shared core mark width panel motion seen roll morph */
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

const CARD = 58;
const INDENT = 20;
const STATES: Record<OrgAgentStatus, { mark: MarkState; word: string }> = {
  working: { mark: "running", word: "Working" }, waiting: { mark: "waiting", word: "Waiting" }, idle: { mark: "queued", word: "Idle" },
};

type Branch = { node: OrgNode; up?: Branch; kids: Branch[]; level: number };
type Place = Branch & { x: number; y: number; w: number };

/** Children under their parents. Loops and missing parents end up at the top. */
function build(nodes: OrgNode[]) {
  const all = new Map(nodes.map((node) => [node.id, { node, kids: [], level: 1 } as Branch]));
  const roots: Branch[] = [];
  for (const b of all.values()) {
    let up = b.node.parent !== undefined ? all.get(b.node.parent) : undefined;
    for (let p = up; p; p = p.up) if (p === b) { up = undefined; break; }
    b.up = up;
    (up ? up.kids : roots).push(b);
  }
  const order: Branch[] = [];
  const walk = (b: Branch, level: number) => { b.level = level; order.push(b); b.kids.forEach((k) => walk(k, level + 1)); };
  roots.forEach((r) => walk(r, 1));
  return { all, roots, order };
}

/** Side by side where it fits, with the lowest level stacked under its owner; else one indented list. */
function layout(roots: Branch[], width: number) {
  const stacked = (b: Branch) => b.kids.length > 0 && b.kids.every((k) => !k.kids.length) && (b.level > 1 || b.kids.length > 4);
  const units = (b: Branch, w: number): number => (!b.kids.length ? w : stacked(b) ? w + INDENT : Math.max(w, b.kids.reduce((s, k) => s + units(k, w), 0) + (b.kids.length - 1) * 24));
  const inner = width - 32;
  const total = (w: number) => roots.reduce((s, r) => s + units(r, w), 0) + Math.max(0, roots.length - 1) * 24;
  const w = [232, 216, 200, 184, 168].find((n) => total(n) <= inner);
  const places: Place[] = [];
  const lines: { key: string; d: string }[] = [];
  let height = 0;
  const put = (b: Branch, x: number, y: number, size: number) => { places.push({ ...b, x, y, w: size }); height = Math.max(height, y + CARD); };
  const column = (b: Branch, x: number, y: number, size: (level: number) => number): number => {
    put(b, x, y, size(b.level));
    let next = y + CARD + 10;
    for (const k of b.kids) {
      const mid = next + CARD / 2;
      lines.push({ key: k.node.id, d: `M${x + 10} ${y + CARD}V${mid - 6}Q${x + 10} ${mid} ${x + 16} ${mid}H${x + INDENT}` });
      next = column(k, x + INDENT, next, size) + 10;
    }
    return next - 10;
  };
  if (w === undefined) {
    let y = 16;
    for (const r of roots) y = column(r, 16, y, (level) => Math.max(120, Math.min(400, inner) - (level - 1) * INDENT)) + 18;
  } else {
    /** Returns where the middle of the card is. */
    const tree = (b: Branch, x: number, y: number): number => {
      if (!b.kids.length || stacked(b)) { column(b, x, y, () => w); return x + w / 2; }
      const span = b.kids.reduce((s, k) => s + units(k, w), 0) + (b.kids.length - 1) * 24;
      let at = x + (units(b, w) - span) / 2;
      const top = y + CARD + 40;
      const mids = b.kids.map((k) => { const m = tree(k, at, top); at += units(k, w) + 24; return m; });
      const mid = (mids[0] + mids[mids.length - 1]) / 2;
      put(b, mid - w / 2, y, w);
      b.kids.forEach((k, i) => {
        const way = Math.sign(Math.round(mids[i] - mid)) * Math.min(6, Math.abs(mids[i] - mid) / 2);
        lines.push({ key: k.node.id, d: way ? `M${mid} ${y + CARD}V${top - 20 - 6}Q${mid} ${top - 20} ${mid + way} ${top - 20}H${mids[i] - way}Q${mids[i]} ${top - 20} ${mids[i]} ${top - 14}V${top}` : `M${mid} ${y + CARD}V${top}` });
      });
      return mid;
    };
    let x = 16 + (inner - total(w)) / 2;
    for (const r of roots) { tree(r, x, 20); x += units(r, w) + 24; }
  }
  return { places, lines, height: height + 20, list: w === undefined };
}

export function AgentOrgChart({ nodes, escalations = [], onApprove, onReply, title = "Org chart", className }: AgentOrgChartProps) {
  const id = React.useId();
  const box = React.useRef<HTMLDivElement>(null);
  const root = React.useRef<HTMLElement>(null);
  const strip = React.useRef<HTMLUListElement>(null);
  const more = React.useRef<HTMLDivElement>(null);
  const width = useWidth(box) || 760;
  // Requests that were open from the start wait for the chart to be drawn
  const [early] = React.useState(() => new Set(escalations.map((e) => e.id)));
  useSeen(root);
  useMorph(strip);
  useMorph(more);
  const [active, setActive] = React.useState<string | null>(null);
  const [open, setOpen] = React.useState<string | null>(null);
  const [lit, setLit] = React.useState<string | null>(null);

  const { all, roots, order } = build(nodes);
  const { places, lines, height, list } = layout(roots, width);
  const at = new Map(places.map((p) => [p.node.id, p]));
  const personAbove = (from: string) => {
    let b = all.get(from)?.up;
    while (b && b.node.kind !== "person") b = b.up;
    return b?.node.id;
  };
  const asks = escalations.filter((e) => all.has(e.from)).map((e) => ({ e, to: e.to !== undefined && all.has(e.to) ? e.to : personAbove(e.from) }));
  const chain = (from: string | null, to?: string) => {
    const ids: string[] = [];
    for (let b = from !== null ? all.get(from) : undefined; b?.up && b.node.id !== to; b = b.up) ids.push(b.node.id);
    return ids;
  };
  const hot = new Set(asks.flatMap(({ e, to }) => chain(e.from, to)));
  const path = new Set(chain(lit ?? open));
  const statusOf = (n: OrgNode): OrgAgentStatus => (asks.some(({ e }) => e.from === n.id) ? "waiting" : n.status ?? "idle");
  const owns = (b: Branch): number => b.kids.reduce((s, k) => s + (k.node.kind === "agent" ? 1 : 0) + owns(k), 0);
  const people = order.filter((b) => b.node.kind === "person").length;
  const entry = active !== null && all.has(active) ? active : order[0]?.node.id;
  const chosen = open !== null ? all.get(open) : undefined;

  const go = (next?: string) => { if (next !== undefined) { setActive(next); document.getElementById(`${id}-${next}`)?.focus(); } };
  const onKeyDown = (e: React.KeyboardEvent, b: Branch) => {
    const peers = order.filter((o) => o.level === b.level).sort((p, q) => at.get(p.node.id)!.x - at.get(q.node.id)!.x || at.get(p.node.id)!.y - at.get(q.node.id)!.y);
    const step = (from: Branch[], by: number) => from[from.findIndex((o) => o.node.id === b.node.id) + by]?.node.id;
    const up = b.up?.node.id;
    const down = b.kids[0]?.node.id;
    const keys: Record<string, () => void> = {
      ArrowUp: () => go(list ? step(order, -1) : up), ArrowDown: () => go(list ? step(order, 1) : down),
      ArrowLeft: () => go(list ? up : step(peers, -1)), ArrowRight: () => go(list ? down : step(peers, 1)),
      Home: () => go(order[0].node.id), End: () => go(order[order.length - 1].node.id),
    };
    if (!keys[e.key] || e.metaKey || e.ctrlKey || e.altKey) return;
    e.preventDefault();
    keys[e.key]();
  };
  const close = () => { const back = open; setOpen(null); if (back !== null) go(back); };
  const answer = (run: (e: OrgEscalation) => void, e: OrgEscalation) => { run(e); go(e.from); };

  return (
    <section
      ref={root} className={cx("ami ami-panel ami-org", className)} aria-label={title}
      onKeyDown={(e) => { if (e.key === "Escape" && chosen) { e.preventDefault(); close(); } }}
    >
      <Base />
      <PanelStyle />
      <MotionStyle />
      <style href="ami-org-1" precedence="ami">{css}</style>
      <header className="ami-head">
        <h3>{title}</h3>
        <span>{people} {people === 1 ? "person" : "people"}, {order.length - people} {order.length - people === 1 ? "agent" : "agents"}</span>
      </header>
      <div ref={box} className="ami-org__field" data-lit={path.size > 0 || undefined} style={{ height: order.length ? height : undefined }}>
        {!order.length ? <p className="ami-org__empty">People and their agents show up here.</p> : (
          <>
            <svg width={width} height={height} aria-hidden="true">
              {lines.map((l) => (
                <path key={l.key} d={l.d} pathLength={1} className="ami-draw" data-state={hot.has(l.key) ? "ask" : path.has(l.key) ? "on" : undefined} style={{ "--i": 2 + order.findIndex((b) => b.node.id === l.key) } as React.CSSProperties} />
              ))}
            </svg>
            <svg className="ami-org__over" aria-hidden="true">
              {lines.filter((l) => path.has(l.key) && !hot.has(l.key)).map((l) => <path key={l.key} d={l.d} />)}
              {asks.flatMap(({ e, to }) => chain(e.from, to).map((key, hop) => {
                const d = lines.find((l) => l.key === key)!.d;
                const wait = { "--wait": `${(early.has(e.id) ? 1100 : 0) + hop * 450}ms` } as React.CSSProperties;
                return <g key={e.id + key} style={wait}><path d={d} pathLength={1} data-ask="" /><path d={d} pathLength={1} data-light="" /></g>;
              }))}
            </svg>
            {asks.map(({ e, to }) => {
              const p = to !== undefined ? at.get(to) : undefined;
              return p && <span key={e.id} className="ami-org__ring" aria-hidden="true" style={{ left: p.x, top: p.y, width: p.w, height: CARD, "--wait": `${(early.has(e.id) ? 1100 : 0) + chain(e.from, to).length * 450}ms` } as React.CSSProperties} />;
            })}
            <div role="tree" aria-label={title}>
              {order.map((b, i) => {
                const n = b.node;
                const p = at.get(n.id)!;
                const peers = b.up?.kids ?? roots;
                const state = STATES[statusOf(n)];
                const requests = asks.filter((a) => a.to === n.id).length;
                const count = owns(b);
                return (
                  <button
                    key={n.id} id={`${id}-${n.id}`} type="button" role="treeitem" aria-level={b.level} aria-setsize={peers.length} aria-posinset={peers.indexOf(b) + 1}
                    aria-expanded={b.kids.length ? true : undefined} aria-selected={open === n.id} tabIndex={entry === n.id ? 0 : -1}
                    className="ami-in" style={{ left: p.x, top: p.y, width: p.w, height: CARD, "--i": i * 1.6 } as React.CSSProperties} data-asked={requests > 0 || undefined}
                    onKeyDown={(e) => onKeyDown(e, b)} onClick={() => { setActive(n.id); setOpen(open === n.id ? null : n.id); }}
                    onFocus={() => { setActive(n.id); setLit(n.id); }} onBlur={() => setLit(null)} onPointerEnter={() => setLit(n.id)} onPointerLeave={() => setLit(null)}
                  >
                    <span className="ami-org__face" data-kind={n.kind} aria-hidden="true">
                      {n.kind === "person" && n.avatar ? <img src={n.avatar} alt="" /> : n.kind === "agent" && n.logo ? n.logo : n.name.split(/\s+/).slice(0, n.kind === "person" ? 2 : 1).map((s) => [...s][0]).join("")}
                    </span>
                    <span className="ami-org__text">
                      <b title={n.name}>{n.name}</b>
                      {(n.kind === "person" ? n.role : n.model) && <span title={n.kind === "person" ? n.role : n.model}><span className="ami-sr">, </span>{n.kind === "person" ? n.role : n.model}</span>}
                    </span>
                    {n.kind === "agent" ? <><Mark state={state.mark} /><span className="ami-sr">, {state.word}</span></>
                      : requests > 0 ? <><span className="ami-org__ask" aria-hidden="true"><Roll text={`${requests}`} /></span><span className="ami-sr">{`, ${requests} ${requests === 1 ? "request" : "requests"} waiting`}</span></>
                      : count > 0 && <><span className="ami-org__count" aria-hidden="true"><Roll text={`${count}`} /></span><span className="ami-sr">{`, owns ${count} ${count === 1 ? "agent" : "agents"}`}</span></>}
                  </button>
                );
              })}
            </div>
          </>
        )}
      </div>
      <ul ref={strip} className="ami-org__asks" aria-label="Open requests" aria-live="polite">
        {asks.map(({ e, to }) => (
          <li key={e.id} className="ami-in" style={{ "--i": early.has(e.id) ? 0 : 6 } as React.CSSProperties}>
            <Mark state="waiting" />
            <p><b>{all.get(e.from)!.node.name}</b> asks {to !== undefined ? all.get(to)!.node.name : "for help, nobody owns it"}{e.label && <span>{e.label}</span>}</p>
            {(onReply || onApprove) && (
              <div>
                {onReply && <button type="button" className="ami-btn" aria-label={`Reply to ${all.get(e.from)!.node.name}`} onClick={() => onReply(e)}>Reply</button>}
                {onApprove && <button type="button" className="ami-btn" data-kind="primary" aria-label={`Approve ${all.get(e.from)!.node.name}`} onClick={() => answer(onApprove, e)}>Approve</button>}
              </div>
            )}
          </li>
        ))}
      </ul>
      <div ref={more}>
      {chosen && (
        <div key={chosen.node.id} role="region" aria-labelledby={`${id}-open`} className="ami-org__detail">
          <div>
            <h4 id={`${id}-open`}>{chosen.node.name}</h4>
            <span>{chosen.node.kind === "person" ? chosen.node.role : STATES[statusOf(chosen.node)].word}</span>
            <button type="button" className="ami-btn" onClick={close}>Close</button>
          </div>
          <dl>
            {chosen.node.task && <div><dt>Working on</dt><dd>{chosen.node.task}</dd></div>}
            {chosen.node.model && <div><dt>Model</dt><dd>{chosen.node.model}</dd></div>}
            {!!chosen.node.tools?.length && <div><dt>Tools</dt><dd>{chosen.node.tools.map((t) => <span key={t.name} className="ami-org__tool">{t.logo && <i aria-hidden="true">{t.logo}</i>}{t.name}</span>)}</dd></div>}
            {chosen.up && <div><dt>{chosen.node.kind === "agent" && chosen.up.node.kind === "person" ? "Owner" : "Reports to"}</dt><dd>{chosen.up.node.name}</dd></div>}
            {chosen.kids.length > 0 && <div><dt>Directly under it</dt><dd>{chosen.kids.map((k) => k.node.name).join(", ")}</dd></div>}
          </dl>
        </div>
      )}
      </div>
    </section>
  );
}

const css = `
.ami-org { container-type: inline-size; }
.ami-org__field { position: relative; }
.ami-org__empty { padding: 20px 16px; color: var(--muted); }
.ami-org__field > svg { position: absolute; inset: 0; }
.ami-org__field > .ami-org__over { width: 100%; height: 100%; pointer-events: none; }
.ami-org__field > svg path { fill: none; stroke: var(--strong); stroke-width: 1.25; transition: opacity 160ms; }
.ami-org__field[data-lit] > svg path:not([data-state], .ami-org__over path) { opacity: 0.45; }
.ami-org__field > .ami-org__over path { stroke: var(--ink); }
.ami-org__field > .ami-org__over path[data-ask] { stroke: var(--warn); stroke-width: 1.75; stroke-dasharray: 1; animation: ami-org-rise 520ms ease-in-out var(--wait) backwards; }
.ami-org__field > .ami-org__over path[data-light] { stroke: var(--warn); stroke-width: 3.5; stroke-dasharray: 0.2 1.6; stroke-dashoffset: 0.2; animation: ami-org-light 2.6s ease-in-out var(--wait) infinite backwards; }
.ami-org__ring { position: absolute; border: 1.5px solid var(--warn); border-radius: 9px; opacity: 0; animation: ami-org-ring 700ms ease-out var(--wait); pointer-events: none; }
[data-unseen] :is(.ami-org__over path, .ami-org__ring) { animation-play-state: paused; }
@keyframes ami-org-rise { from { stroke-dashoffset: -1; } to { stroke-dashoffset: 0; } }
@keyframes ami-org-light { from { stroke-dashoffset: -1; } 40%, to { stroke-dashoffset: 0.2; } }
@keyframes ami-org-ring { from { opacity: 0.9; } to { opacity: 0; transform: scale(1.07, 1.26); } }
@keyframes ami-org-sheen { from { background-position: 210% 0; } to { background-position: -110% 0; } }
.ami-org__field button { position: absolute; display: flex; align-items: center; gap: 10px; padding: 0 12px 0 10px; border: 1px solid var(--line); border-radius: 8px; background: var(--surface); text-align: left; cursor: pointer; transition: transform 160ms var(--ease), border-color 160ms; }
.ami-org__field button:hover { transform: translateY(-2px); }
.ami-org__field button:is(:hover, [aria-selected="true"]) { border-color: var(--ink); }
.ami-org__field button[data-asked] { border-color: var(--warn); }
.ami-org__face { flex: none; display: grid; place-items: center; width: 30px; height: 30px; border-radius: 50%; background: var(--fill); font-size: 12px; font-weight: 500; overflow: hidden; }
.ami-org__face[data-kind="agent"] { width: 26px; height: 26px; margin: 0 2px; border: 1px solid var(--line); border-radius: 6px; background: var(--surface); }
.ami-org__face img { width: 100%; height: 100%; object-fit: cover; }
.ami-org__face svg { display: block; max-width: 16px; max-height: 16px; }
.ami-org__text { display: grid; flex: 1; min-width: 0; }
.ami-org__text > * { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ami-org__text b { font-weight: 500; }
.ami-org__text > span { color: var(--muted); font-size: 12px; }
.ami-org__count { color: var(--muted); font-size: 12px; }
.ami-org__ask { display: grid; place-items: center; min-width: 20px; height: 20px; padding: 0 5px; border-radius: 10px; background: var(--warn); color: var(--surface); font-size: 12px; font-weight: 500; }
.ami-org__asks li { position: relative; display: flex; flex-wrap: wrap; align-items: center; gap: 8px 10px; min-height: 52px; padding: 9px 10px 9px 16px; border-top: 1px solid var(--line); }
.ami-org__asks li::after { content: ""; position: absolute; inset: 0; background: linear-gradient(100deg, transparent, color-mix(in srgb, var(--warn) 16%, transparent), transparent) 210% 0 / 50% 100% no-repeat; animation: ami-org-sheen 1.1s ease-in-out 700ms; pointer-events: none; }
.ami-org__asks p { flex: 1 1 180px; min-width: 0; overflow-wrap: anywhere; }
.ami-org__asks p b { font-weight: 500; }
.ami-org__asks p span { margin-left: 10px; color: var(--muted); }
.ami-org__asks li > div { display: flex; gap: 8px; margin-left: auto; }
.ami-org__detail > * { animation: ami-swap 260ms var(--ease); }
.ami-org__detail { padding: 10px 10px 14px 16px; border-top: 1px solid var(--line); background: var(--bg); }
.ami-org__detail > div { display: flex; flex-wrap: wrap; align-items: center; gap: 2px 10px; }
.ami-org__detail h4 { min-width: 0; font-size: 14px; font-weight: 600; overflow-wrap: anywhere; }
.ami-org__detail > div > span, .ami-org__detail dt { color: var(--muted); }
.ami-org__detail > div > .ami-btn { margin-left: auto; }
.ami-org__detail dl { display: flex; flex-wrap: wrap; gap: 6px 28px; margin-top: 6px; }
.ami-org__detail dt { font-size: 12px; }
.ami-org__detail dd { display: flex; flex-wrap: wrap; gap: 0 12px; overflow-wrap: anywhere; }
.ami-org__tool { display: inline-flex; align-items: center; gap: 5px; }
.ami-org__tool i { display: grid; width: 14px; height: 14px; }
@container (max-width: 520px) { .ami-org__asks p span { display: block; margin-left: 0; } }
`;
