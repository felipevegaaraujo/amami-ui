"use client";

import * as React from "react";

/*
 * Agent Inbox: background agent tasks grouped by what they need. Rows open to their last
 * steps and the one or two things you can do. Self-contained; MIT, amami-ui.
 */

export type AgentTaskStatus = "running" | "waiting" | "done" | "failed";
export type AgentInboxView = "board" | "list";

export type AgentTask = {
  id: string;
  title: string;
  description?: string;
  agent: string;
  status: AgentTaskStatus;
  startedAt?: number;
  /** Final time in ms for finished tasks */
  elapsed?: number;
  tools?: number;
  sources?: number;
  /** Oldest first */
  steps?: { label: string; time?: string }[];
};

export type AgentInboxProps = {
  tasks: AgentTask[];
  /** Without a handler the board moves the task itself */
  onApprove?: (task: AgentTask) => void;
  onReject?: (task: AgentTask) => void;
  onRetry?: (task: AgentTask) => void;
  /** Shows Open on running and done tasks */
  onOpen?: (task: AgentTask) => void;
  title?: string;
  action?: { label: string; onClick: () => void };
  view?: AgentInboxView;
  defaultView?: AgentInboxView;
  onViewChange?: (view: AgentInboxView) => void;
  className?: string;
};

/* amami:shared core mark clock duration controlled flip width */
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

/** The current time, ticking every `every` ms while `active`. */
function useClock(active: boolean, every = 1000) {
  const [now, setNow] = React.useState(() => Date.now());
  React.useEffect(() => {
    if (!active) return;
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), every);
    return () => clearInterval(timer);
  }, [active, every]);
  return now;
}

function formatDuration(ms: number) {
  const safe = Math.max(0, Number.isFinite(ms) ? ms : 0);
  if (safe < 9950) return `${(safe / 1000).toFixed(1)}s`;
  const s = Math.round(safe / 1000);
  if (s < 60) return `${s}s`;
  if (s < 3600) return `${Math.floor(s / 60)}m ${s % 60}s`;
  return `${Math.floor(s / 3600)}h ${Math.floor((s % 3600) / 60)}m`;
}

function useControlled<T>(value: T | undefined, initial: T, onChange?: (next: T) => void) {
  const [inner, setInner] = React.useState(initial);
  const set = (next: T) => {
    if (value === undefined) setInner(next);
    onChange?.(next);
  };
  return [value === undefined ? inner : value, set] as const;
}

/** Glides every [data-flip] element inside `root` from where it was to where it is. */
function useFlip(root: React.RefObject<HTMLElement | null>) {
  const last = React.useRef({ width: 0, at: new Map<string, { x: number; y: number }>() });
  const running = React.useRef(new Map<string, Animation>());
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
    const at = new Map(nodes.map((n) => [n.dataset.flip!, place(n)]));
    if (!quiet && last.current.width === box.width) {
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
/* amami:end */

const GROUPS = [
  { id: "you", label: "Needs you", empty: "Nothing is waiting for you.", has: ["waiting", "failed"] },
  { id: "running", label: "Running", empty: "No agent is working right now.", has: ["running"] },
  { id: "done", label: "Done", empty: "Finished tasks land here.", has: ["done"] },
] as const;
const WORDS = { running: "Running", waiting: "Needs approval", done: "Done", failed: "Failed" } as const;

export function AgentInbox({
  tasks, onApprove, onReject, onRetry, onOpen, title = "Agent inbox", action,
  view, defaultView = "board", onViewChange, className,
}: AgentInboxProps) {
  const id = React.useId();
  const body = React.useRef<HTMLDivElement>(null);
  const [picked, setPicked] = useControlled(view, defaultView, onViewChange);
  const [openId, setOpenId] = React.useState<string | null>(null);
  // Moves the board made by itself, dropped as soon as the task's own status changes
  const [moves, setMoves] = React.useState<Record<string, { was: AgentTaskStatus; status: AgentTaskStatus; startedAt?: number }>>({});
  const width = useWidth(body);
  useFlip(body);

  const shown = tasks.map((task): AgentTask => {
    const move = moves[task.id];
    if (!move || move.was !== task.status) return task;
    return { ...task, status: move.status, startedAt: move.startedAt ?? task.startedAt, elapsed: move.startedAt ? undefined : task.elapsed };
  });
  const active = shown.some((t) => t.startedAt !== undefined && t.elapsed === undefined && (t.status === "running" || t.status === "waiting"));
  const now = useClock(active);
  const board = picked === "board" && width >= 620;
  const need = shown.filter((t) => t.status === "waiting" || t.status === "failed").length;
  const running = shown.filter((t) => t.status === "running").length;

  const act = (task: AgentTask, handler: ((task: AgentTask) => void) | undefined, status: AgentTaskStatus, restart = false) => {
    if (handler) return handler(task);
    const source = tasks.find((t) => t.id === task.id)!;
    setMoves((m) => ({ ...m, [task.id]: { was: source.status, status, startedAt: restart ? Date.now() : m[task.id]?.startedAt } }));
  };

  const renderTask = (task: AgentTask) => {
    const open = openId === task.id;
    const panel = `${id}-${task.id}`;
    const time = task.elapsed ?? (task.startedAt !== undefined && (task.status === "running" || task.status === "waiting") ? now - task.startedAt : undefined);
    const facts = [
      task.tools !== undefined && `${task.tools} tool ${task.tools === 1 ? "call" : "calls"}`,
      task.sources !== undefined && `${task.sources} ${task.sources === 1 ? "source" : "sources"}`,
    ].filter(Boolean).join(", ");
    return (
      <li
        key={task.id} data-flip={task.id} data-open={open || undefined}
        onKeyDown={(e) => {
          if (e.key !== "Escape" || !open) return;
          e.preventDefault();
          setOpenId(null);
          e.currentTarget.querySelector("button")?.focus();
        }}
      >
        <button type="button" className="ami-inbox__row" aria-expanded={open} aria-controls={panel} onClick={() => setOpenId(open ? null : task.id)}>
          <Mark state={task.status} />
          <span className="ami-inbox__title">{task.title}</span>
          {task.description && <span className="ami-inbox__about">{task.description}</span>}
          <span className="ami-inbox__meta">
            <span data-status={task.status}>{WORDS[task.status]}</span>
            <span className="ami-inbox__agent">{task.agent}</span>
            {time !== undefined && <span suppressHydrationWarning>{formatDuration(time)}</span>}
          </span>
        </button>
        <div id={panel} className="ami-inbox__fold" inert={!open}>
          <div>
            <div className="ami-inbox__detail">
              {!!task.steps?.length && (
                <ol>{task.steps.map((s, i) => <li key={i}><span>{s.label}</span>{s.time && <time>{s.time}</time>}</li>)}</ol>
              )}
              {facts && <p>{facts}</p>}
              <div className="ami-inbox__actions">
                {task.status === "waiting" && (
                  <>
                    <button type="button" className="ami-btn" data-kind="primary" onClick={() => act(task, onApprove, "running")}>Approve</button>
                    <button type="button" className="ami-btn" onClick={() => act(task, onReject, "failed")}>Reject</button>
                  </>
                )}
                {task.status === "failed" && (
                  <button type="button" className="ami-btn" data-kind="primary" onClick={() => act(task, onRetry, "running", true)}>Retry</button>
                )}
                {onOpen && (task.status === "running" || task.status === "done") && (
                  <button type="button" className="ami-btn" onClick={() => onOpen(task)}>Open</button>
                )}
              </div>
            </div>
          </div>
        </div>
      </li>
    );
  };

  return (
    <section className={cx("ami ami-inbox", className)} aria-label={title}>
      <Base />
      <style href="ami-inbox-1" precedence="ami">{css}</style>
      <header>
        <h3>{title}</h3>
        <span role="status">{need} {need === 1 ? "needs" : "need"} you, {running} running</span>
        <div>
          {width >= 620 && (
            <div role="group" aria-label="Layout" className="ami-inbox__views">
              {(["board", "list"] as const).map((v) => (
                <button key={v} type="button" aria-pressed={picked === v} onClick={() => setPicked(v)}>{v === "board" ? "Board" : "List"}</button>
              ))}
            </div>
          )}
          {action && <button type="button" className="ami-btn" onClick={action.onClick}>{action.label}</button>}
        </div>
      </header>
      <div ref={body} className="ami-inbox__body" data-board={board || undefined}>
        {GROUPS.map((group) => {
          const items = shown.filter((t) => (group.has as readonly string[]).includes(t.status));
          return (
            <section key={group.id} aria-labelledby={`${id}-${group.id}`}>
              <h4 id={`${id}-${group.id}`}>{group.label} <span>{items.length}</span></h4>
              {items.length ? <ul>{items.map(renderTask)}</ul> : <p className="ami-inbox__empty">{group.empty}</p>}
            </section>
          );
        })}
      </div>
    </section>
  );
}

const css = `
.ami-inbox { width: 100%; border: 1px solid var(--line); border-radius: 11px; background: var(--bg); overflow: clip; }
.ami-inbox > header { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 12px; min-height: 52px; padding: 9px 10px 9px 16px; border-bottom: 1px solid var(--line); }
.ami-inbox > header h3 { font-size: 15px; font-weight: 700; }
.ami-inbox > header > span { color: var(--muted); }
.ami-inbox > header > div { display: flex; gap: 8px; margin-left: auto; }
.ami-inbox__views { display: flex; }
.ami-inbox__views button { min-height: 30px; padding: 3px 11px; border: 1px solid var(--strong); background: transparent; cursor: pointer; }
.ami-inbox__views button:first-child { border-radius: 5px 0 0 5px; }
.ami-inbox__views button:last-child { border-radius: 0 5px 5px 0; margin-left: -1px; }
.ami-inbox__views button[aria-pressed="true"] { background: var(--ink); border-color: var(--ink); color: var(--surface); }
.ami-inbox__views button:focus-visible { position: relative; z-index: 1; }
.ami-inbox__body[data-board] { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); }
.ami-inbox__body[data-board] > section + section { border-left: 1px solid var(--line); }
.ami-inbox__body > section { padding: 12px 10px 14px; }
.ami-inbox__body:not([data-board]) > section + section { padding-top: 0; }
.ami-inbox h4 { padding: 0 6px 8px; font-size: 14px; font-weight: 500; }
.ami-inbox h4 span { margin-left: 3px; color: var(--muted); font-weight: 400; }
.ami-inbox__empty { padding: 2px 6px; color: var(--muted); }
.ami-inbox__body > section > ul { display: grid; gap: 7px; }
.ami-inbox__body > section > ul > li { min-width: 0; border: 1px solid var(--line); border-radius: 7px; background: var(--surface); }
.ami-inbox__body > section > ul > li:hover { border-color: var(--strong); }
.ami-inbox__row { display: grid; grid-template-columns: 11px minmax(0, 1fr); gap: 2px 10px; width: 100%; padding: 10px 12px; border: 0; border-radius: 6px; background: none; text-align: left; cursor: pointer; }
.ami-inbox__row > .ami-mark { margin-top: 5px; }
.ami-inbox__title { font-weight: 700; overflow-wrap: anywhere; }
.ami-inbox__about, .ami-inbox__meta { grid-column: 2; color: var(--muted); }
.ami-inbox__about { display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; line-height: 1.4; }
.ami-inbox__meta { display: flex; gap: 10px; margin-top: 3px; font-size: 12.5px; white-space: nowrap; }
.ami-inbox__meta [data-status] { color: var(--ink); }
.ami-inbox__meta [data-status="waiting"] { color: var(--amber); }
.ami-inbox__meta [data-status="failed"] { color: var(--red); }
.ami-inbox__agent { min-width: 0; overflow: hidden; text-overflow: ellipsis; }
.ami-inbox__meta > span:nth-child(3) { margin-left: auto; }
.ami-inbox__fold { display: grid; grid-template-rows: 0fr; transition: grid-template-rows 260ms var(--ease); }
.ami-inbox__fold > div { min-height: 0; overflow: hidden; }
.ami-inbox li[data-open] > .ami-inbox__fold { grid-template-rows: 1fr; }
.ami-inbox__detail { padding: 2px 12px 12px 33px; }
.ami-inbox__detail ol li { position: relative; display: flex; flex-wrap: wrap; justify-content: space-between; gap: 0 10px; padding: 3px 0; }
.ami-inbox__detail ol li::before { content: ""; position: absolute; left: -18px; top: 11px; width: 3px; height: 3px; background: var(--ink); }
.ami-inbox__detail ol li + li::after { content: ""; position: absolute; left: -17px; bottom: calc(100% - 9px); height: calc(100% - 7px); border-left: 1px solid var(--line); }
.ami-inbox__detail :is(time, p) { color: var(--muted); font-size: 12.5px; }
.ami-inbox__actions { display: flex; flex-wrap: wrap; gap: 7px; margin-top: 8px; }
.ami-inbox__actions:empty { display: none; }
@media (pointer: coarse) { .ami-inbox__row { padding-block: 13px; } .ami-inbox__views button { min-height: 40px; } }
`;
