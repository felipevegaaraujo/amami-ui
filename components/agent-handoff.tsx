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

/* amami:shared core mark */
const cx = (...names: Array<string | false | null | undefined>) => names.filter(Boolean).join(" ");

const baseCss = `
.ami {
  --bg: var(--ami-bg, #eef1f0);
  --surface: var(--ami-surface, #ffffff);
  --ink: var(--ami-ink, #2a1d1a);
  --muted: var(--ami-muted, #685c58);
  --line: var(--ami-line, #d6dcda);
  --strong: var(--ami-line-strong, #9da8a4);
  --indigo: var(--ami-indigo, #2c4a8f);
  --sea: var(--ami-sea, #0b6f66);
  --amber: var(--ami-amber, #875000);
  --red: var(--ami-red, #ad2f1d);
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
  --bg: var(--ami-bg, #17110f);
  --surface: var(--ami-surface, #221a18);
  --ink: var(--ami-ink, #eee8e5);
  --muted: var(--ami-muted, #b0a39e);
  --line: var(--ami-line, #3c312d);
  --strong: var(--ami-line-strong, #75655f);
  --indigo: var(--ami-indigo, #9ab3f2);
  --sea: var(--ami-sea, #5fcabc);
  --amber: var(--ami-amber, #e6ae52);
  --red: var(--ami-red, #f59380);
}
.ami *, .ami *::before, .ami *::after { box-sizing: border-box; }
.ami :where(h3, h4, p, ul, ol, dl, dd, pre) { margin: 0; padding: 0; }
.ami :where(ul, ol) { list-style: none; }
.ami :where(button, input, textarea, select) { font: inherit; color: inherit; letter-spacing: inherit; }
.ami :focus-visible { outline: 2px solid var(--indigo); outline-offset: 2px; }
.ami-sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
.ami-btn {
  display: inline-flex; align-items: center; justify-content: center; gap: 6px;
  min-height: 30px; padding: 3px 11px; border: 1px solid var(--strong); border-radius: 5px;
  background: var(--surface); font-weight: 500; white-space: nowrap; cursor: pointer;
  transition: background-color 120ms, border-color 120ms;
}
.ami-btn:hover { background: var(--bg); border-color: var(--ink); }
.ami-btn[data-kind="primary"] { background: var(--ink); border-color: var(--ink); color: var(--surface); }
.ami-btn[data-kind="primary"]:hover { background: color-mix(in srgb, var(--ink) 86%, var(--surface)); }
.ami-btn[data-kind="quiet"] { border-color: transparent; background: transparent; }
.ami-btn[data-kind="quiet"]:hover { background: color-mix(in srgb, var(--ink) 8%, transparent); }
.ami-btn:is(:disabled, [aria-disabled="true"]) { opacity: 0.55; cursor: default; }
@media (pointer: coarse) { .ami-btn { min-height: 40px; } }
@media (prefers-reduced-motion: reduce) {
  .ami *, .ami *::before, .ami *::after { animation: none !important; transition: none !important; }
}
`;

/** Every component renders this first; React 19 keeps a single copy in <head>. */
function Base() {
  return <style href="ami-base-1" precedence="ami-base">{baseCss}</style>;
}

type MarkState = "queued" | "running" | "waiting" | "done" | "failed" | "stopped";

// Nine threads per state, row by row. Shape carries the meaning; colour only backs it up.
const MARKS: Record<MarkState, string> = {
  queued: "000010000",
  running: "010111010",
  waiting: "101101101",
  done: "111111111",
  failed: "101010101",
  stopped: "000111000",
};

const markCss = `
.ami-mark { display: inline-block; flex: none; width: 11px; height: 11px; color: var(--muted); }
.ami-mark svg { display: block; width: 100%; height: 100%; fill: currentColor; }
.ami-mark rect[data-off] { opacity: 0.2; }
.ami-mark[data-state="running"] { color: var(--sea); }
.ami-mark[data-state="waiting"] { color: var(--amber); }
.ami-mark[data-state="failed"] { color: var(--red); }
.ami-mark[data-state="done"] { color: var(--ink); }
.ami-mark[data-state="running"] rect:not([data-off]) { animation: ami-weave 1.2s steps(1) infinite; }
.ami-mark[data-state="running"] rect:nth-child(6) { animation-delay: 0.3s; }
.ami-mark[data-state="running"] rect:nth-child(8) { animation-delay: 0.6s; }
.ami-mark[data-state="running"] rect:nth-child(4) { animation-delay: 0.9s; }
.ami-mark[data-state="running"] rect:nth-child(5) { animation: none; }
@keyframes ami-weave { 0% { opacity: 0.25; } 25%, 100% { opacity: 1; } }
`;

function Mark({ state }: { state: MarkState }) {
  return (
    <span className="ami-mark" data-state={state} aria-hidden="true">
      <style href="ami-mark-1" precedence="ami-base">{markCss}</style>
      <svg viewBox="0 0 11 11">
        {[...MARKS[state]].map((on, i) => (
          <rect key={i} x={(i % 3) * 4} y={Math.floor(i / 3) * 4} width="3" height="3" data-off={on === "0" ? "" : undefined} />
        ))}
      </svg>
    </span>
  );
}
/* amami:end */

const KINDS = { file: "File", source: "Source", fact: "Fact", decision: "Decision", note: "Note" } as const;
const MARK: Record<HandoffTask["status"], MarkState> = { todo: "queued", working: "running", done: "done", warning: "waiting" };
const WORDS = { todo: "To do", working: "Working", done: "Done", warning: "Needs a look" } as const;

export function AgentHandoff({ agents, handoffs, tasks, onAssign, onRestore, className }: AgentHandoffProps) {
  const id = React.useId();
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
      key={task.id} className="ami-handoff__task" data-status={task.status}
      draggable={!!onAssign && later(task).length > 0}
      onDragStart={(e) => { e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", task.title); setDragged(task.id); }}
      onDragEnd={() => setDragged(null)}
    >
      <Mark state={MARK[task.status]} />
      <div>
        <b>{task.logo && <span className="ami-handoff__logo" aria-hidden="true">{task.logo}</span>}{task.title}</b>
        <span>{task.agent ? (task.note ?? WORDS[task.status]) : "Up next"}</span>
      </div>
      {passOn(task)}
    </li>
  );

  return (
    <div className={cx("ami ami-handoff", className)}>
      <Base />
      <style href="ami-handoff-1" precedence="ami">{css}</style>
      <ol>
        {agents.map((agent, i) => {
          const own = tasks.filter((t) => t.agent === agent.id);
          if (i === 0 && upNext) own.push(upNext);
          const arriving = handoffs.filter((h) => h.to === agent.id).reverse();
          const target = !!drag && later(drag).some((a) => a.id === agent.id);
          return (
            <React.Fragment key={agent.id}>
              {i > 0 && (
                <li className="ami-handoff__gap">
                  <ul aria-label={`Handed to ${agent.name}`}>
                    {arriving.map((h) => {
                      const lost = h.items.filter((x) => x.lost);
                      const kept = h.items.length - lost.length;
                      const isOpen = open.includes(h.id);
                      const task = taskOf(h);
                      const panel = `${id}-${h.id}`;
                      return (
                        <li key={h.id} className="ami-handoff__pack">
                          <button
                            type="button" aria-expanded={isOpen} aria-controls={panel}
                            onClick={() => setOpen(isOpen ? open.filter((x) => x !== h.id) : [...open, h.id])}
                          >
                            <b>{h.task}</b>
                            {order(h.from) !== i - 1 && <span>From {agents.find((a) => a.id === h.from)?.name ?? h.from}</span>}
                            {/* One stitch per item: solid went along, hollow was lost */}
                            <span className="ami-handoff__stitches" aria-hidden="true">{h.items.map((x) => <i key={x.id} data-lost={x.lost || undefined} />)}</span>
                            <span>{kept} passed on{lost.length > 0 && <>, <em>{lost.length} lost</em></>}</span>
                          </button>
                          <ul id={panel} hidden={!isOpen} aria-label={`Items of ${h.task}`}>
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
                          </ul>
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
                {own.length > 0 ? <ul aria-label={`Tasks with ${agent.name}`}>{own.map(renderTask)}</ul> : <p className="ami-handoff__idle">Waiting for work</p>}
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
.ami-handoff__agent { flex: 1.25 1 0; min-width: 0; padding: 11px 13px 12px; border: 1px solid var(--strong); border-radius: 8px; background: var(--surface); transition: opacity 160ms; }
.ami-handoff__agent[data-target] { outline: 2px dashed var(--indigo); outline-offset: 2px; }
.ami-handoff__agent[data-past] { opacity: 0.55; }
.ami-handoff__who { display: flex; flex-wrap: wrap; align-items: baseline; gap: 0 7px; }
.ami-handoff__who h3 { font-size: 15px; font-weight: 700; overflow-wrap: anywhere; }
.ami-handoff__who > span:last-child, .ami-handoff__agent > p { color: var(--muted); font-size: 12.5px; }
.ami-handoff__logo { display: inline-grid; flex: none; width: 15px; height: 15px; margin-right: 6px; vertical-align: -2px; }
.ami-handoff__logo svg { width: 100%; height: 100%; }
.ami-handoff__who .ami-handoff__logo { margin: 0; align-self: center; }
.ami-handoff__agent > ul { margin-top: 9px; }
.ami-handoff__agent > .ami-handoff__idle { margin-top: 9px; padding-top: 8px; border-top: 1px dashed var(--line); }
.ami-handoff__task { display: grid; grid-template-columns: 11px minmax(0, 1fr); gap: 5px 9px; padding: 8px 0 2px; border-top: 1px solid var(--line); }
.ami-handoff__task[draggable="true"] { cursor: grab; }
.ami-handoff__task > .ami-mark { margin-top: 5px; }
.ami-handoff__task b { display: block; font-weight: 500; line-height: 1.35; overflow-wrap: anywhere; }
.ami-handoff__task div > span { color: var(--muted); font-size: 12.5px; }
.ami-handoff__task[data-status="warning"] div > span { color: var(--amber); }
.ami-handoff__pass { grid-column: 2; }
.ami-handoff__pass select { max-width: 100%; min-height: 28px; padding: 2px 5px; border: 1px solid var(--strong); border-radius: 5px; background: var(--surface); font-size: 13px; cursor: pointer; }
/* The gap is a thread; packs are tied onto it */
.ami-handoff__gap { position: relative; flex: 1 1 0; min-width: 0; min-height: 44px; padding: 38px 11px 0; }
.ami-handoff__gap::before { content: ""; position: absolute; left: 0; right: 0; top: 22px; border-top: 1px solid var(--strong); }
.ami-handoff__gap::after { content: ""; position: absolute; right: 1px; top: 18.5px; border: 4px solid transparent; border-left: 6px solid var(--strong); border-right: 0; }
.ami-handoff__gap > ul { display: grid; gap: 7px; }
.ami-handoff__pack { min-width: 0; border-radius: 6px; background: var(--bg); animation: ami-handoff-in 360ms var(--ease); }
.ami-handoff__pack > button { display: block; width: 100%; padding: 8px 10px; border: 0; border-radius: 6px; background: none; text-align: left; font-size: 13px; cursor: pointer; }
.ami-handoff__pack > button:hover { background: color-mix(in srgb, var(--ink) 6%, transparent); }
.ami-handoff__pack > button > * { display: block; }
.ami-handoff__pack b { font-weight: 500; overflow-wrap: anywhere; }
.ami-handoff__pack > button > span { color: var(--muted); font-size: 12.5px; }
.ami-handoff__pack em { font-style: normal; color: var(--red); }
.ami-handoff__pack > button > .ami-handoff__stitches { display: flex; flex-wrap: wrap; gap: 2px; margin: 5px 0 4px; }
.ami-handoff__stitches i { width: 9px; height: 5px; background: var(--ink); }
.ami-handoff__stitches i[data-lost] { background: none; border: 1px solid var(--red); }
.ami-handoff__pack > ul { padding: 0 10px 9px; font-size: 13px; }
.ami-handoff__pack > ul > li { padding: 5px 0; border-top: 1px solid var(--line); overflow-wrap: anywhere; }
.ami-handoff__pack small { display: block; color: var(--muted); font-size: 12.5px; }
.ami-handoff__pack li[data-lost] s { color: var(--red); }
.ami-handoff__pack li .ami-btn { margin-top: 5px; min-height: 28px; font-size: 13px; }
@keyframes ami-handoff-in { from { opacity: 0; transform: translateX(-14px); } }
@container (max-width: 760px) {
  .ami-handoff > ol { flex-direction: column; align-items: stretch; }
  .ami-handoff__agent { flex: none; }
  .ami-handoff__gap { flex: none; min-height: 26px; padding: 9px 0 13px 42px; }
  .ami-handoff__gap::before { left: 20px; right: auto; top: 0; bottom: 0; border-top: 0; border-left: 1px solid var(--strong); }
  .ami-handoff__gap::after { left: 16.5px; right: auto; top: auto; bottom: 1px; border: 4px solid transparent; border-top: 6px solid var(--strong); border-bottom: 0; }
}
@media (pointer: coarse) { .ami-handoff__pass select { min-height: 40px; font-size: 16px; } }
`;
