"use client";

import * as React from "react";

/*
 * Agent Handoff: work passed from agent to agent. At every step, what went along and what
 * was lost on the way, and why. Self-contained; MIT, amami-ui.
 */

export type HandoffAgent = { id: string; name: string; model?: string; avatar?: React.ReactNode; description?: string };
export type HandoffItem = {
  id: string;
  label: string;
  kind?: "file" | "source" | "fact" | "decision" | "note";
  lost?: boolean;
  why?: string;
};
export type Handoff = { id: string; from: string; to: string; task: string; items: HandoffItem[] };
export type HandoffTask = {
  id: string;
  title: string;
  logo?: React.ReactNode;
  status: "todo" | "working" | "done" | "warning";
  agent?: string;
  note?: string;
};

export type AgentHandoffProps = {
  /** In relay order */
  agents: HandoffAgent[];
  handoffs: Handoff[];
  tasks: HandoffTask[];
  /** Give the task to a later agent; tasks only move on, never back */
  onAssign?: (task: HandoffTask, agent: HandoffAgent) => void;
  /** Adds "Add back" to lost items */
  onRestore?: (handoff: Handoff, item: HandoffItem) => void;
  className?: string;
};

/* amami:shared core mark flip keep panel motion seen */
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

/** When the focused element is removed, focus goes to `next()` instead of back to the page. */
function useKeepFocus(next: () => HTMLElement | null | undefined) {
  const held = React.useRef<Element | null>(null);
  React.useLayoutEffect(() => {
    if (!held.current || held.current.isConnected) return;
    held.current = null;
    next()?.focus();
  });
  return {
    onFocus: (e: React.FocusEvent) => { held.current = e.target; },
    onBlur: () => { held.current = null; },
  };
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
/* amami:end */

const KINDS = { file: "File", source: "Source", fact: "Fact", decision: "Decision", note: "Note" } as const;
const MARK: Record<HandoffTask["status"], MarkState> = { todo: "queued", working: "running", done: "done", warning: "waiting" };
const WORDS = { todo: "To do", working: "Working", done: "Done", warning: "Needs a look" } as const;

export function AgentHandoff({ agents, handoffs, tasks, onAssign, onRestore, className }: AgentHandoffProps) {
  const id = React.useId();
  const root = React.useRef<HTMLDivElement>(null);
  useSeen(root);
  useFlip(root);
  // Cards that opened or closed have moved the others; new glide names make the next glide start from there
  const [turn, setTurn] = React.useState(0);
  const at = React.useRef<string | undefined>(undefined);
  const keep = useKeepFocus(() => [...root.current?.querySelectorAll<HTMLElement>("[data-keep]") ?? []].find((n) => n.dataset.keep === at.current)?.querySelector<HTMLElement>("button, select"));
  // Gaps take turns at first; a later handoff starts at once
  const [first] = React.useState(() => new Set(handoffs.map((h) => h.id)));
  // A task that glides over from another agent is not a new one, so it doesn't fade in again
  const [home] = React.useState(() => new Map(tasks.map((t) => [t.id, t.agent])));
  const [open, setOpen] = React.useState<string[]>([]);
  const [dragged, setDragged] = React.useState<string | null>(null);
  const order = (agent?: string) => agents.findIndex((a) => a.id === agent);
  const taskOf = (h: Handoff) => tasks.find((t) => t.title === h.task);
  const later = (task: HandoffTask) => (task.status === "done" ? [] : agents.slice(order(task.agent) + 1));
  const drag = tasks.find((t) => t.id === dragged);
  const upNext = tasks.find((t) => t.status === "todo" && !t.agent);

  const passOn = (task: HandoffTask) => {
    const options = onAssign ? later(task) : [];
    if (!options.length) return null;
    return (
      <label className="ami-handoff__pass">
        <span className="ami-sr">Pass {task.title} on to</span>
        <select
          value=""
          onChange={(e) => {
            const agent = agents.find((a) => a.id === e.target.value);
            if (agent) onAssign!(task, agent);
          }}
        >
          <option value="" disabled>{task.agent ? "Pass on" : "Give to"}</option>
          {options.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
        </select>
      </label>
    );
  };

  const renderTask = (task: HandoffTask) => (
    <li
      key={task.id} className={cx("ami-handoff__task", (!home.has(task.id) || home.get(task.id) === task.agent) && "ami-in")} data-keep={`task ${task.id}`} data-flip={`${turn} task ${task.id}`} data-grabbed={dragged === task.id || undefined} data-status={task.status}
      draggable={!!onAssign && later(task).length > 0}
      onDragStart={(e) => { e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", task.title); setDragged(task.id); }}
      onDragEnd={() => setDragged(null)}
    >
      <Mark key={task.status} state={MARK[task.status]} />
      <div>
        <b>{task.logo && <span className="ami-handoff__logo" aria-hidden="true">{task.logo}</span>}{task.title}</b>
        <span key={task.agent ? (task.note ?? task.status) : ""} className="ami-swap">{task.agent ? (task.note ?? WORDS[task.status]) : "Up next"}</span>
      </div>
      {passOn(task)}
    </li>
  );

  return (
    <div
      ref={root} className={cx("ami ami-handoff", className)} onBlur={keep.onBlur}
      onFocus={(e) => { keep.onFocus(e); at.current = e.target.closest<HTMLElement>("[data-keep]")?.dataset.keep; }}
      onTransitionEnd={(e) => { if (e.propertyName === "grid-template-rows") setTurn(turn + 1); }}
    >
      <Base />
      <PanelStyle />
      <MotionStyle />
      <style href="ami-handoff-2" precedence="ami">{css}</style>
      <ol>
        {agents.map((agent, i) => {
          const own = tasks.filter((t) => t.agent === agent.id);
          if (i === 0 && upNext) own.push(upNext);
          const arriving = handoffs.filter((h) => h.to === agent.id).reverse();
          const target = !!drag && later(drag).some((a) => a.id === agent.id);
          return (
            <React.Fragment key={agent.id}>
              {i > 0 && (
                <li className="ami-handoff__gap" style={{ "--i": arriving[0] && first.has(arriving[0].id) ? i : 0 } as React.CSSProperties}>
                  {arriving[0] && <span key={arriving[0].id} className="ami-handoff__light" aria-hidden="true"><i /></span>}
                  <ul aria-label={`Handed to ${agent.name}`}>
                    {arriving.map((h) => {
                      const lost = h.items.filter((x) => x.lost);
                      const kept = h.items.length - lost.length;
                      const isOpen = open.includes(h.id);
                      const task = taskOf(h);
                      const panel = `${id}-${h.id}`;
                      return (
                        <li key={h.id} className="ami-handoff__pack ami-in" data-keep={`pack ${h.id}`} data-flip={`${turn} pack ${h.id}`}>
                          <button
                            type="button" aria-expanded={isOpen} aria-controls={panel}
                            onClick={() => setOpen(isOpen ? open.filter((x) => x !== h.id) : [...open, h.id])}
                          >
                            <b>{h.task}</b>
                            {order(h.from) !== i - 1 && <span>From {agents.find((a) => a.id === h.from)?.name ?? h.from}</span>}
                            {/* One stitch per item: solid went along, hollow was lost */}
                            <span className="ami-handoff__stitches" aria-hidden="true">{h.items.map((x) => <i key={x.id} data-lost={x.lost || undefined} />)}</span>
                            <span key={kept} className="ami-swap">{kept} passed on{lost.length > 0 && <>, <em>{lost.length} lost</em></>}</span>
                          </button>
                          <div className="ami-fold" data-open={isOpen || undefined}><div><ul id={panel} aria-label={`Items of ${h.task}`}>
                            {h.items.map((x) => (
                              <li key={x.id} data-lost={x.lost || undefined}>
                                <span>{x.lost ? <s>{x.label}</s> : x.label}{x.lost && <span className="ami-sr"> (lost)</span>}</span>
                                {x.lost ? x.why && <small>{x.why}</small> : x.kind && <small>{KINDS[x.kind]}</small>}
                                {x.lost && onRestore && (
                                  <button type="button" className="ami-btn" aria-label={`Add back ${x.label}`} onClick={() => onRestore(h, x)}>Add back</button>
                                )}
                              </li>
                            ))}
                            {task && <li><small>Now with {agents.find((a) => a.id === task.agent)?.name ?? "nobody"}</small></li>}
                          </ul></div></div>
                        </li>
                      );
                    })}
                  </ul>
                </li>
              )}
              <li
                className="ami-handoff__agent" data-target={target || undefined} data-past={(drag && !target) || undefined}
                onDragOver={(e) => { if (target) { e.preventDefault(); e.dataTransfer.dropEffect = "move"; } }}
                onDrop={(e) => { if (!target) return; e.preventDefault(); onAssign?.(drag!, agent); setDragged(null); }}
              >
                <div className="ami-handoff__who">
                  {agent.avatar && <span className="ami-handoff__logo" aria-hidden="true">{agent.avatar}</span>}
                  <h3>{agent.name}</h3>
                  {agent.model && <span>{agent.model}</span>}
                </div>
                {agent.description && <p>{agent.description}</p>}
                {own.length > 0 ? <ul aria-label={`Tasks with ${agent.name}`}>{own.map(renderTask)}</ul> : <p className="ami-handoff__idle ami-swap">Waiting for work</p>}
              </li>
            </React.Fragment>
          );
        })}
      </ol>
    </div>
  );
}

const css = `
.ami-handoff { container-type: inline-size; width: 100%; }
.ami-handoff > ol { display: flex; align-items: flex-start; }
.ami-handoff__agent { flex: 1.25 1 0; min-width: 0; padding: 11px 13px 12px; border: 1px solid var(--line); border-radius: 12px; background: var(--surface); outline: 2px solid transparent; outline-offset: 2px; transition: opacity 160ms, outline-color 160ms, transform 200ms var(--ease); }
.ami-handoff__agent[data-target] { outline-color: var(--accent); transform: translateY(-3px); }
.ami-handoff__agent[data-past] { opacity: 0.55; }
.ami-handoff__who { display: flex; flex-wrap: wrap; align-items: baseline; gap: 0 7px; }
.ami-handoff__who h3 { font-size: 14px; font-weight: 600; overflow-wrap: anywhere; }
.ami-handoff__who > span:last-child, .ami-handoff__agent > p { color: var(--muted); font-size: 12px; }
.ami-handoff__logo { display: inline-grid; flex: none; width: 15px; height: 15px; margin-right: 6px; vertical-align: -2px; }
.ami-handoff__logo svg { width: 100%; height: 100%; }
.ami-handoff__who .ami-handoff__logo { margin: 0; align-self: center; }
.ami-handoff__agent > ul { margin-top: 9px; }
.ami-handoff__agent > .ami-handoff__idle { margin-top: 9px; padding-top: 8px; border-top: 1px dashed var(--line); }
.ami-handoff__task { display: grid; grid-template-columns: 14px minmax(0, 1fr); gap: 5px 9px; padding: 8px 0 2px; border-top: 1px solid var(--line); }
.ami-handoff__task[data-grabbed] { opacity: 0.45; }
.ami-handoff__task[draggable="true"] { cursor: grab; }
.ami-handoff__task > .ami-mark { margin-top: 3px; }
.ami-handoff__task b { display: block; font-weight: 500; line-height: 1.35; overflow-wrap: anywhere; }
.ami-handoff__task div > span { color: var(--muted); font-size: 12px; }
.ami-handoff__task[data-status="warning"] div > span { color: var(--warn); }
.ami-handoff__pass { grid-column: 2; }
.ami-handoff__pass select { max-width: 100%; min-height: 28px; padding: 2px 5px; border: 1px solid var(--line); border-radius: 6px; background: var(--surface); font-size: 13px; cursor: pointer; }
/* The gap is a line; packs sit on it */
.ami-handoff__gap { position: relative; flex: 1 1 0; min-width: 0; min-height: 44px; padding: 38px 11px 0; }
.ami-handoff__gap::before { content: ""; position: absolute; left: 0; right: 0; top: 22px; border-top: 1px solid var(--strong); }
.ami-handoff__gap::after { content: ""; position: absolute; right: 1px; top: 18.5px; border: 4px solid transparent; border-left: 6px solid var(--strong); border-right: 0; }
.ami-handoff__gap > ul { display: grid; gap: 7px; }
.ami-handoff__pack { min-width: 0; border-radius: 6px; background: var(--bg); animation-delay: calc(var(--i, 0) * 150ms + 260ms); }
/* A light runs along the line to the next agent whenever something is handed over */
.ami-handoff__light { position: absolute; left: 0; right: 0; top: 21.5px; height: 2px; overflow: hidden; }
.ami-handoff__light i { display: block; width: 45%; height: 100%; background: linear-gradient(90deg, transparent, var(--accent)); transform: translateX(-101%); animation: ami-handoff-run 800ms ease-in-out calc(var(--i, 0) * 150ms); }
.ami-handoff[data-unseen] .ami-handoff__light i { animation-play-state: paused; }
.ami-handoff__pack > button { display: block; width: 100%; padding: 8px 10px; border: 0; border-radius: 6px; background: none; text-align: left; font-size: 13px; cursor: pointer; }
.ami-handoff__pack > button:hover { background: var(--bg); }
.ami-handoff__pack > button > * { display: block; }
.ami-handoff__pack b { font-weight: 500; overflow-wrap: anywhere; }
.ami-handoff__pack > button > span { color: var(--muted); font-size: 12px; }
.ami-handoff__pack em { font-style: normal; color: var(--bad); }
.ami-handoff__pack > button > .ami-handoff__stitches { display: flex; flex-wrap: wrap; gap: 2px; margin: 5px 0 4px; }
.ami-handoff__stitches i { transition: background-color 240ms, border-color 240ms; width: 6px; height: 6px; border-radius: 50%; background: var(--ink); }
.ami-handoff__stitches i[data-lost] { background: none; border: 1px solid var(--bad); }
.ami-handoff__pack .ami-fold ul { padding: 0 10px 9px; font-size: 13px; }
.ami-handoff__pack .ami-fold ul > li { padding: 5px 0; border-top: 1px solid var(--line); overflow-wrap: anywhere; }
.ami-handoff__pack small { display: block; color: var(--muted); font-size: 12px; }
.ami-handoff__pack li[data-lost] s { color: var(--bad); }
.ami-handoff__pack li .ami-btn { margin-top: 5px; min-height: 28px; font-size: 13px; }
@keyframes ami-handoff-run { to { transform: translateX(225%); } }
@keyframes ami-handoff-fall { from { transform: translateY(-101%); } to { transform: translateY(225%); } }
@container (max-width: 760px) {
  .ami-handoff > ol { flex-direction: column; align-items: stretch; }
  .ami-handoff__agent { flex: none; }
  .ami-handoff__gap { flex: none; min-height: 26px; padding: 9px 0 13px 42px; }
  .ami-handoff__gap::before { left: 20px; right: auto; top: 0; bottom: 0; border-top: 0; border-left: 1px solid var(--strong); }
  .ami-handoff__light { left: 19.5px; right: auto; top: 0; bottom: 0; width: 2px; height: auto; }
  .ami-handoff__light i { width: 100%; height: 45%; background: linear-gradient(transparent, var(--accent)); transform: translateY(-101%); animation-name: ami-handoff-fall; }
  .ami-handoff__gap::after { left: 16.5px; right: auto; top: auto; bottom: 1px; border: 4px solid transparent; border-top: 6px solid var(--strong); border-bottom: 0; }
}
@media (pointer: coarse) { .ami-handoff__pass select { min-height: 40px; font-size: 16px; } }
`;
