"use client";

import * as React from "react";

/*
 * Agent Tree: who started whom. An orchestrator and its sub-agents with status, time and
 * cost; costs add up along each branch and branches fold. Self-contained; MIT, amami-ui.
 */

export type TreeAgentStatus = "queued" | "running" | "waiting" | "done" | "failed" | "stopped";

export type TreeAgent = {
  id: string;
  name: string;
  task: string;
  model?: string;
  avatar?: React.ReactNode;
  tools?: React.ReactNode[];
  status: TreeAgentStatus;
  /** What a waiting agent needs you to decide */
  ask?: string;
  /** What went wrong for a failed one */
  error?: string;
  /** The agent's own cost; branches are added up for you */
  cost?: number;
  started?: number;
  ended?: number;
  children?: TreeAgent[];
};

export type TreeAction = "approve" | "reject" | "retry" | "dismiss";

export type AgentTreeProps = {
  root: TreeAgent;
  collapsed?: string[];
  defaultCollapsed?: string[];
  onCollapsedChange?: (collapsed: string[]) => void;
  onResolve?: (agent: TreeAgent, action: TreeAction) => void;
  /** Makes the cards clickable */
  onSelect?: (agent: TreeAgent) => void;
  /** The clock for running times; without it the tree ticks while an agent runs */
  now?: number;
  formatCost?: (amount: number) => string;
  title?: string;
  className?: string;
};

/* amami:shared core mark clock duration controlled flip width */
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
  .ami *, .ami *::before, .ami *::after { animation: none !important; transition: none !important; }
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

const WORDS: Record<TreeAgentStatus, string> = {
  queued: "Queued", running: "Running", waiting: "Needs you", done: "Done", failed: "Failed", stopped: "Stopped",
};
const COLUMN = 206;
const dollars = (n: number) => `$${n.toFixed(2)}`;
const flatten = (a: TreeAgent): TreeAgent[] => [a, ...(a.children ?? []).flatMap(flatten)];
const branchCost = (a: TreeAgent): number => flatten(a).reduce((sum, x) => sum + (x.cost ?? 0), 0);

export function AgentTree({
  root, collapsed, defaultCollapsed = [], onCollapsedChange, onResolve, onSelect, now,
  formatCost = dollars, title = "Agents", className,
}: AgentTreeProps) {
  const [folded, setFolded] = useControlled(collapsed, defaultCollapsed, onCollapsedChange);
  const all = flatten(root);
  const count = (s: TreeAgentStatus) => all.filter((a) => a.status === s).length;
  const clock = useClock(now === undefined && count("running") > 0);
  const time = now ?? clock;
  const body = React.useRef<HTMLDivElement>(null);
  const width = useWidth(body);
  useFlip(body);

  const kids = folded.includes(root.id) ? 0 : (root.children?.length ?? 0);
  const wide = kids > 1 && width >= Math.max(560, kids * COLUMN);
  const summary = [
    `${all.length} ${all.length === 1 ? "agent" : "agents"}`,
    count("running") && `${count("running")} running`,
    count("waiting") && `${count("waiting")} ${count("waiting") === 1 ? "needs" : "need"} you`,
    count("failed") && `${count("failed")} failed`,
  ].filter(Boolean).join(", ");

  const renderAgent = (agent: TreeAgent) => {
    const children = agent.children ?? [];
    const open = !folded.includes(agent.id);
    const below = flatten(agent).length - 1;
    const muted = agent.status === "queued" || agent.status === "stopped";
    const cost = branchCost(agent);
    const name = (
      <>
        {agent.name}
        <span className="ami-sr">, {WORDS[agent.status]}</span>
      </>
    );
    return (
      <li key={agent.id} data-muted={muted || undefined}>
        <div className="ami-tree__card" data-flip={agent.id} data-status={agent.status}>
          <div className="ami-tree__top">
            {agent.avatar && <span className="ami-tree__avatar" aria-hidden="true">{agent.avatar}</span>}
            <h4 title={agent.name}>
              {onSelect ? <button type="button" onClick={() => onSelect(agent)}>{name}</button> : name}
            </h4>
            {agent.model && <span className="ami-tree__model" title={agent.model}>{agent.model}</span>}
          </div>
          <p className="ami-tree__task" title={agent.task}>
            {!!agent.tools?.length && (
              <span className="ami-tree__tools" aria-hidden="true">{agent.tools.map((t, i) => <span key={i}>{t}</span>)}</span>
            )}
            {agent.task}
          </p>
          {agent.status === "waiting" && (agent.ask || onResolve) && (
            <div className="ami-tree__note">
              {agent.ask && <p>{agent.ask}</p>}
              {onResolve && (
                <div>
                  <button type="button" className="ami-btn" data-kind="primary" aria-label={`Approve ${agent.name}`} onClick={() => onResolve(agent, "approve")}>Approve</button>
                  <button type="button" className="ami-btn" aria-label={`Reject ${agent.name}`} onClick={() => onResolve(agent, "reject")}>Reject</button>
                </div>
              )}
            </div>
          )}
          {agent.status === "failed" && (agent.error || onResolve) && (
            <div className="ami-tree__note">
              {agent.error && <p>{agent.error}</p>}
              {onResolve && (
                <div>
                  <button type="button" className="ami-btn" aria-label={`Retry ${agent.name}`} onClick={() => onResolve(agent, "retry")}>Retry</button>
                  <button type="button" className="ami-btn" data-kind="quiet" aria-label={`Dismiss ${agent.name}`} onClick={() => onResolve(agent, "dismiss")}>Dismiss</button>
                </div>
              )}
            </div>
          )}
          <div className="ami-tree__foot">
            <Mark state={agent.status} />
            <span className="ami-tree__word" aria-hidden="true">{WORDS[agent.status]}</span>
            {agent.started !== undefined && (agent.ended !== undefined || agent.status === "running") && (
              <span suppressHydrationWarning>{formatDuration((agent.ended ?? time) - agent.started)}</span>
            )}
            {cost > 0 && <span className="ami-tree__cost" title={children.length ? "Whole branch" : undefined}>{formatCost(cost)}</span>}
          </div>
          {children.length > 0 && (
            <button
              type="button" className="ami-tree__fold" aria-expanded={open}
              aria-label={`${open ? "Hide" : "Show"} ${below} ${below === 1 ? "sub-agent" : "sub-agents"} of ${agent.name}`}
              onClick={() => setFolded(open ? [...folded, agent.id] : folded.filter((x) => x !== agent.id))}
            >
              {open ? "−" : `+${below}`}
            </button>
          )}
        </div>
        {children.length > 0 && open && <ul>{children.map(renderAgent)}</ul>}
      </li>
    );
  };

  return (
    <section className={cx("ami ami-tree", className)} aria-label={title}>
      <Base />
      <style href="ami-tree-2" precedence="ami">{css}</style>
      <header>
        <h3>{title}</h3>
        <span role="status">{summary}</span>
        <span className="ami-tree__total">{formatCost(branchCost(root))}</span>
      </header>
      <div ref={body} className="ami-tree__body" data-wide={wide || undefined}>
        <ul>{renderAgent(root)}</ul>
      </div>
    </section>
  );
}

const css = `
.ami-tree { width: 100%; border: 1px solid var(--line); border-radius: 12px; background: var(--surface); }
.ami-tree > header { display: flex; flex-wrap: wrap; align-items: baseline; gap: 2px 12px; padding: 12px 16px; border-bottom: 1px solid var(--line); }
.ami-tree > header h3 { font-size: 14px; font-weight: 600; }
.ami-tree > header span { color: var(--muted); }
.ami-tree > header .ami-tree__total { margin-left: auto; color: var(--ink); font-weight: 500; }
.ami-tree__body { padding: 16px; }
.ami-tree__card { position: relative; padding: 10px 12px 9px; border: 1px solid var(--line); border-radius: 8px; background: var(--surface); animation: ami-tree-in 260ms var(--ease); }
.ami-tree__card[data-status="waiting"] { border-color: var(--warn); }
.ami-tree__card[data-status="failed"] { border-color: var(--bad); }
.ami-tree li[data-muted] > .ami-tree__card { background: transparent; border-style: dashed; border-color: var(--strong); }
.ami-tree__card:has(h4 button:hover) { border-color: var(--ink); }
.ami-tree__top { display: flex; align-items: baseline; gap: 7px; }
.ami-tree__avatar { align-self: center; display: grid; width: 16px; height: 16px; }
.ami-tree__avatar svg { width: 100%; height: 100%; }
.ami-tree h4 { min-width: 0; font-size: 14px; font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ami-tree h4 button { padding: 0; border: 0; background: none; font-weight: inherit; cursor: pointer; }
.ami-tree h4 button::after { content: ""; position: absolute; inset: 0; border-radius: 8px; }
.ami-tree h4 button:focus-visible { outline: none; }
.ami-tree h4 button:focus-visible::after { outline: 2px solid var(--accent); outline-offset: 2px; }
.ami-tree h4:has(:focus-visible) { overflow: visible; }
.ami-tree__model { flex: 1 1 0; min-width: 30px; text-align: right; color: var(--muted); font-size: 12px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ami-tree__task { display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; overflow-wrap: anywhere; line-height: 1.4; }
.ami-tree__tools { display: inline-flex; gap: 3px; margin-right: 6px; vertical-align: -2px; }
.ami-tree__tools svg { width: 14px; height: 14px; display: block; }
.ami-tree__note { position: relative; z-index: 1; margin: 7px 0 3px; font-size: 13px; }
.ami-tree__note p { overflow-wrap: anywhere; }
.ami-tree__card[data-status="waiting"] .ami-tree__note p { color: var(--warn); }
.ami-tree__card[data-status="failed"] .ami-tree__note p { color: var(--bad); }
.ami-tree__note div { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 7px; }
.ami-tree__foot { display: flex; align-items: center; gap: 7px; margin-top: 6px; color: var(--muted); font-size: 12px; white-space: nowrap; }
.ami-tree__word { color: var(--ink); }
.ami-tree__cost { margin-left: auto; color: var(--ink); }
.ami-tree__fold { position: absolute; z-index: 2; left: 9px; bottom: -11px; min-width: 21px; height: 21px; padding: 0 5px; border: 1px solid var(--strong); border-radius: 4px; background: var(--surface); font-size: 12px; font-weight: 500; line-height: 1; cursor: pointer; }
.ami-tree__fold::before { content: ""; position: absolute; inset: -7px; }
.ami-tree__fold:hover { border-color: var(--ink); }
.ami-tree__card:has(> .ami-tree__fold) { padding-bottom: 15px; }

/* Lines. Indented: one runs down the parent's left edge, each child joins from the side. */
.ami-tree li > ul { padding: 18px 0 0 38px; }
.ami-tree li > ul > li { position: relative; }
.ami-tree li > ul > li + li { padding-top: 12px; }
.ami-tree li > ul > li::before { content: ""; position: absolute; left: -19px; top: -18px; bottom: 0; border-left: 1px solid var(--strong); }
.ami-tree li > ul > li:last-child::before { bottom: auto; height: 40px; }
.ami-tree li > ul > li:last-child:not(:first-child)::before { height: 52px; }
.ami-tree li > ul > li::after { content: ""; position: absolute; left: -19px; top: 22px; width: 19px; border-top: 1px solid var(--strong); }
.ami-tree li > ul > li + li::after { top: 34px; }
.ami-tree li[data-muted]::after { border-top-style: dashed !important; }

/* Wide: the first level sits side by side under a centred root. */
.ami-tree__body[data-wide] > ul > li > .ami-tree__card { width: 280px; max-width: 100%; margin: 0 auto; }
.ami-tree__body[data-wide] > ul > li > .ami-tree__card > .ami-tree__fold { left: calc(50% - 11px); }
.ami-tree__body[data-wide] > ul > li > ul { position: relative; display: flex; margin: 0 -7px; padding: 38px 0 0; }
.ami-tree__body[data-wide] > ul > li > ul::before { content: ""; position: absolute; top: 0; left: 50%; height: 24px; border-left: 1px solid var(--strong); }
.ami-tree__body[data-wide] > ul > li > ul > li { flex: 1 1 0; min-width: 0; padding: 0 7px; }
.ami-tree__body[data-wide] > ul > li > ul > li::before { left: 50%; top: -14px; bottom: auto; height: 14px; }
.ami-tree__body[data-wide] > ul > li > ul > li::after { left: 0; top: -14px; width: 100%; border-top-style: solid !important; }
.ami-tree__body[data-wide] > ul > li > ul > li:first-child::after { left: 50%; width: 50%; }
.ami-tree__body[data-wide] > ul > li > ul > li:last-child::after { width: 50%; }
.ami-tree__body[data-wide] > ul > li > ul > li > ul { padding-left: 26px; }
.ami-tree__body[data-wide] > ul > li > ul > li > ul > li::before { left: -13px; }
.ami-tree__body[data-wide] > ul > li > ul > li > ul > li::after { left: -13px; width: 13px; }
@keyframes ami-tree-in { from { opacity: 0; } }
`;
