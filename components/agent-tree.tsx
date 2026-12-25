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

/* amami:shared core mark clock duration controlled width firm motion seen roll */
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

/** For buttons that decide: the second click of a double click and a held Enter don't count. */
const firm = (act: () => void) => ({
  onClick: (e: React.MouseEvent) => { if (e.detail < 2) act(); },
  onKeyDown: (e: React.KeyboardEvent) => { if (e.repeat && e.key === "Enter") e.preventDefault(); },
});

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

const WORDS: Record<TreeAgentStatus, string> = {
  queued: "Queued", running: "Running", waiting: "Needs you", done: "Done", failed: "Failed", stopped: "Stopped",
};
const COLUMN = 206;
const dollars = (n: number) => `$${n.toFixed(2)}`;
const flatten = (a: TreeAgent): TreeAgent[] => [a, ...(a.children ?? []).flatMap(flatten)];
const branchCost = (a: TreeAgent): number => flatten(a).reduce((sum, x) => sum + (x.cost ?? 0), 0);

/**
 * The given items, plus the ones just taken out: those stay where they were for `ms`, so they can leave.
 * `late` names what arrived after the first render, and `turn` counts how often leavers were cleared.
 */
function useLeaving<T extends { id: string }>(items: T[], ms = 320) {
  const [shown, setShown] = React.useState({ list: items, late: [] as string[], turn: 0 });
  const here = new Set(items.map((x) => x.id));
  let list = [...items];
  shown.list.forEach((old, i) => {
    if (!here.has(old.id)) list.splice(i ? list.findIndex((x) => x.id === shown.list[i - 1].id) + 1 : 0, 0, old);
  });
  if (list.length > items.length && (!window.matchMedia || window.matchMedia("(prefers-reduced-motion: reduce)").matches)) list = items;
  if (list.length !== shown.list.length || list.some((x, i) => x !== shown.list[i])) {
    const before = new Set(shown.list.map((x) => x.id));
    const late = list.map((x) => x.id).filter((id) => !before.has(id) || shown.late.includes(id));
    setShown({ list, late, turn: shown.turn });
  }
  const gone = list.map((x) => x.id).filter((id) => !here.has(id));
  const key = gone.join("\n");
  React.useEffect(() => {
    if (!key) return;
    const ids = key.split("\n");
    const timer = setTimeout(() => setShown((s) => ({
      list: s.list.filter((x) => !ids.includes(x.id)), late: s.late.filter((id) => !ids.includes(id)), turn: s.turn + 1,
    })), ms);
    return () => clearTimeout(timer);
  }, [key, ms]);
  return { list, gone, late: shown.late, turn: shown.turn };
}

type Part = { id: string; node: React.ReactNode };

/** Parts that open and close in height as they come and go. */
function Folds({ parts }: { parts: Part[] }) {
  const { list, gone, late } = useLeaving(parts);
  return list.map((p) => (
    <div key={p.id} className="ami-tree__part" data-late={late.includes(p.id) || undefined} data-gone={gone.includes(p.id) || undefined} inert={gone.includes(p.id)}>
      <div>{p.node}</div>
    </div>
  ));
}

/** One level of agents. A new one opens up under its line; one that goes folds back into it, the lowest first. */
function Level({ items, depth, render }: { items: TreeAgent[]; depth: number; render: (agent: TreeAgent, depth: number) => React.ReactNode }) {
  const { list, gone, late } = useLeaving(items, 530);
  if (!list.length) return null;
  return (
    <ul>
      {list.map((a, i) => {
        const out = gone.indexOf(a.id);
        const isLate = late.includes(a.id);
        const turn = { "--wait": `${isLate ? 0 : depth * 170 + Math.min(i, 8) * 80}ms`, "--out": Math.min(gone.length - 1 - out, 6) } as React.CSSProperties;
        return (
          <li
            key={a.id} className="ami-tree__row" style={turn} inert={out >= 0} data-gone={out >= 0 || undefined}
            data-late={isLate || undefined} data-muted={a.status === "queued" || a.status === "stopped" || undefined}
          >
            <div>{render(a, depth)}</div>
          </li>
        );
      })}
    </ul>
  );
}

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
  const box = React.useRef<HTMLElement>(null);
  useSeen(box);

  const kids = root.children?.length ?? 0;
  const wide = kids > 1 && width >= Math.max(560, kids * COLUMN);
  const summary = [
    `${all.length} ${all.length === 1 ? "agent" : "agents"}`,
    count("running") && `${count("running")} running`,
    count("waiting") && `${count("waiting")} ${count("waiting") === 1 ? "needs" : "need"} you`,
    count("failed") && `${count("failed")} failed`,
  ].filter(Boolean).join(", ");

  const renderAgent = (agent: TreeAgent, depth: number): React.ReactNode => {
    const children = agent.children ?? [];
    const open = !folded.includes(agent.id);
    const below = flatten(agent).length - 1;
    const climbing = flatten(agent).some((a) => a.status === "running");
    const ask = agent.status === "waiting" && (agent.ask || onResolve);
    const fault = agent.status === "failed" && (agent.error || onResolve);
    const cost = branchCost(agent);
    const name = (
      <>
        {agent.name}
        <span className="ami-sr">, {WORDS[agent.status]}</span>
      </>
    );
    return (
      <>
        <div className="ami-tree__card ami-in" data-status={agent.status}>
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
          <Folds parts={!ask && !fault ? [] : [{ id: agent.status, node: ask ? (
            <div className="ami-tree__note">
              {agent.ask && <p>{agent.ask}</p>}
              {onResolve && (
                <div>
                  <button type="button" className="ami-btn" data-kind="primary" aria-label={`Approve ${agent.name}`} {...firm(() => onResolve(agent, "approve"))}>Approve</button>
                  <button type="button" className="ami-btn" aria-label={`Reject ${agent.name}`} {...firm(() => onResolve(agent, "reject"))}>Reject</button>
                </div>
              )}
            </div>
          ) : (
            <div className="ami-tree__note">
              {agent.error && <p>{agent.error}</p>}
              {onResolve && (
                <div>
                  <button type="button" className="ami-btn" aria-label={`Retry ${agent.name}`} {...firm(() => onResolve(agent, "retry"))}>Retry</button>
                  <button type="button" className="ami-btn" data-kind="quiet" aria-label={`Dismiss ${agent.name}`} {...firm(() => onResolve(agent, "dismiss"))}>Dismiss</button>
                </div>
              )}
            </div>
          ) }]} />
          <div className="ami-tree__foot">
            <Mark key={agent.status} state={agent.status} />
            <span key={`${agent.status}-word`} className="ami-tree__word ami-swap" aria-hidden="true">{WORDS[agent.status]}</span>
            {agent.started !== undefined && (agent.ended !== undefined || agent.status === "running") && (
              <span suppressHydrationWarning>{formatDuration((agent.ended ?? time) - agent.started)}</span>
            )}
            {cost > 0 && <span className="ami-tree__cost" title={children.length ? "Whole branch" : undefined}><span className={climbing ? "ami-shimmer" : undefined}><Roll text={formatCost(cost)} /></span></span>}
          </div>
          {children.length > 0 && (
            <button
              type="button" className="ami-tree__fold" aria-expanded={open}
              aria-label={`${open ? "Hide" : "Show"} ${below} ${below === 1 ? "sub-agent" : "sub-agents"} of ${agent.name}`}
              onClick={() => setFolded(open ? [...folded, agent.id] : folded.filter((x) => x !== agent.id))}
            >
              <span key={String(open)} className="ami-swap">{open ? "−" : `+${below}`}</span>
            </button>
          )}
        </div>
        <Level items={open ? children : []} depth={depth + 1} render={renderAgent} />
      </>
    );
  };

  return (
    <section ref={box} className={cx("ami ami-tree", className)} aria-label={title}>
      <Base />
      <MotionStyle />
      <style href="ami-tree-2" precedence="ami">{css}</style>
      <header>
        <h3>{title}</h3>
        <span role="status">{summary}</span>
        <span className="ami-tree__total"><span className={count("running") ? "ami-shimmer" : undefined}><Roll text={formatCost(branchCost(root))} /></span></span>
      </header>
      <div ref={body} className="ami-tree__body" data-wide={wide || undefined}>
        <Level items={[root]} depth={0} render={renderAgent} />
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
.ami-tree__card { position: relative; padding: 10px 12px 9px; border: 1px solid var(--line); border-radius: 8px; background: var(--surface); transition: border-color 240ms, background-color 240ms; animation-delay: calc(var(--wait) + 140ms); }
.ami-tree__card[data-status="waiting"] { border-color: var(--warn); }
.ami-tree__card[data-status="failed"] { border-color: var(--bad); }
.ami-tree li[data-muted] > div > .ami-tree__card { background: transparent; border-style: dashed; border-color: var(--strong); }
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
.ami-tree li > div > ul { padding: 18px 0 0 38px; }
.ami-tree li > div > ul > li { position: relative; }
.ami-tree li > div > ul > li + li { padding-top: 12px; }
.ami-tree li > div > ul > li::before { content: ""; position: absolute; left: -19px; top: -18px; bottom: 0; border-left: 1px solid var(--strong); }
.ami-tree li > div > ul > li:last-child::before { bottom: auto; height: 40px; }
.ami-tree li > div > ul > li:last-child:not(:first-child)::before { height: 52px; }
.ami-tree li > div > ul > li::after { content: ""; position: absolute; left: -19px; top: 22px; width: 19px; border-top: 1px solid var(--strong); }
.ami-tree li > div > ul > li + li::after { top: 34px; }
.ami-tree li[data-muted]::after { border-top-style: dashed !important; }

/* Wide: the first level sits side by side under a centred root. */
.ami-tree__body[data-wide] > ul > li > div > .ami-tree__card { width: 280px; max-width: 100%; margin: 0 auto; }
.ami-tree__body[data-wide] > ul > li > div > .ami-tree__card > .ami-tree__fold { left: calc(50% - 11px); }
.ami-tree__body[data-wide] > ul > li > div > ul { position: relative; display: flex; margin: 0 -7px; padding: 38px 0 0; }
.ami-tree__body[data-wide] > ul > li > div > ul::before { content: ""; position: absolute; top: 0; left: 50%; height: 24px; border-left: 1px solid var(--strong); }
.ami-tree__body[data-wide] > ul > li > div > ul > li { flex: 1 1 0; min-width: 0; padding: 0 7px; }
.ami-tree__body[data-wide] > ul > li > div > ul > li::before { left: 50%; top: -14px; bottom: auto; height: 14px; }
.ami-tree__body[data-wide] > ul > li > div > ul > li::after { left: 0; top: -14px; width: 100%; border-top-style: solid !important; }
.ami-tree__body[data-wide] > ul > li > div > ul > li:first-child::after { left: 50%; width: 50%; }
.ami-tree__body[data-wide] > ul > li > div > ul > li:last-child::after { width: 50%; }
.ami-tree__body[data-wide] > ul > li > div > ul > li > div > ul { padding-left: 26px; }
.ami-tree__body[data-wide] > ul > li > div > ul > li > div > ul > li::before { left: -13px; }
.ami-tree__body[data-wide] > ul > li > div > ul > li > div > ul > li::after { left: -13px; width: 13px; }
/* Rows open and close in the layout itself, so whatever sits below or hangs on them moves along */
:is(.ami-tree__row, .ami-tree__part) { display: grid; grid-template-columns: minmax(0, 1fr); grid-template-rows: 1fr; }
:is(.ami-tree__row, .ami-tree__part) > div { min-width: 0; min-height: 0; }
:is(.ami-tree__row, .ami-tree__part)[data-late] { animation: ami-tree-open 340ms var(--ease); }
:is(.ami-tree__row, .ami-tree__part)[data-late] > div { animation: ami-tree-clip 340ms; }
:is(.ami-tree__row, .ami-tree__part)[data-gone] { grid-template-rows: 0fr; opacity: 0; pointer-events: none; animation: ami-tree-close 280ms var(--ease) calc(var(--out, 0) * 35ms) backwards; }
:is(.ami-tree__row, .ami-tree__part)[data-gone] > div { overflow: clip; }
@keyframes ami-tree-open { from { grid-template-rows: 0fr; padding-top: 0; opacity: 0; } }
@keyframes ami-tree-close { from { grid-template-rows: 1fr; opacity: 1; } }
@keyframes ami-tree-clip { from, to { overflow: clip; } }
.ami-tree .ami-tree__row.ami-tree__row[data-gone] { padding-top: 0; transition: padding-top 280ms var(--ease); }
.ami-tree ul:has(> li:not([data-gone])) > .ami-tree__row[data-gone] { flex-grow: 0.001; transition: flex-grow 280ms var(--ease), padding-top 280ms var(--ease); }
.ami-tree li > div > ul { transition: padding-top 300ms var(--ease); animation: ami-tree-pad 340ms var(--ease); }
.ami-tree li > div > ul:not(:has(> li:not([data-gone]))) { padding-top: 0; }
/* The line leaves the parent's dot first, then reaches the card */
.ami-tree li > div > ul::before, .ami-tree li > div > ul > li::before { transform-origin: top; animation: ami-tree-down 260ms var(--ease) var(--wait, 0ms) backwards; }
.ami-tree li > div > ul > li::after { transform-origin: left; animation: ami-grow-x 260ms var(--ease) calc(var(--wait) + 120ms) backwards; }
.ami-tree[data-unseen] :is(li, ul)::before, .ami-tree[data-unseen] li::after { animation-play-state: paused; }
@keyframes ami-tree-down { from { transform: scaleY(0); } }
@keyframes ami-tree-pad { from { padding-top: 0; } }
.ami-tree .ami-mark[data-state="done"] [data-solid] + path { stroke-dasharray: 10; animation: ami-tree-check 420ms var(--ease) 120ms backwards; }
@keyframes ami-tree-check { from { stroke-dashoffset: 10; } }
`;
