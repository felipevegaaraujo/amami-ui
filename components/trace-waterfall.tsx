"use client";

import * as React from "react";

/*
 * Trace Waterfall: where a run's time and money went. Every agent, model call and tool call
 * is a bar on one timeline, live while the run is. Self-contained; MIT, amami-ui.
 */

export type TraceKind = "agent" | "subagent" | "llm" | "tool";
export type TraceStatus = "running" | "done" | "failed";

export type TraceSpan = {
  id: string;
  name: string;
  kind: TraceKind;
  status: TraceStatus;
  /** ms from the start of the run */
  start: number;
  /** Left out while it runs */
  end?: number;
  detail?: string;
  icon?: React.ReactNode;
  model?: string;
  tokensIn?: number;
  tokensOut?: number;
  /** Its own cost; parents add their children up */
  cost?: number;
  input?: string;
  output?: string;
  error?: string;
  children?: TraceSpan[];
};

export type TraceWaterfallProps = {
  root: TraceSpan;
  /** The clock in ms from the start of the run */
  now?: number;
  /** Epoch ms; without `now` the component keeps its own clock from here */
  startedAt?: number;
  collapsed?: string[];
  defaultCollapsed?: string[];
  onCollapsedChange?: (collapsed: string[]) => void;
  openId?: string | null;
  defaultOpenId?: string | null;
  onOpenChange?: (id: string | null, span?: TraceSpan) => void;
  markSlowest?: boolean;
  /** Shortest time the axis shows, in ms */
  minRange?: number;
  formatCost?: (amount: number) => string;
  title?: string;
  className?: string;
};

/* amami:shared core clock duration controlled series */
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

// Six colours for telling things apart (agents, models, series). Fixed order, checked for
// colour-blind separation in both themes. Fills and lines only: text stays in --ink or --muted.
const seriesCss = `
.ami { --c1: #0070f3; --c2: #008573; --c3: #d98200; --c4: #eb367f; --c5: #7928ca; --c6: #5f8f00; --c0: #8f8f8f; }
:is(.dark, [data-theme="dark"]) .ami { --c1: #3291ff; --c2: #0f9482; --c3: #d98a1a; --c4: #eb367f; --c5: #9d5bd2; --c6: #7da32b; --c0: #7d7d7d; }
`;

function SeriesStyle() {
  return <style href="ami-series-2" precedence="ami-base">{seriesCss}</style>;
}
/* amami:end */

const KINDS: Record<TraceKind, string> = { agent: "Agent", subagent: "Sub-agent", llm: "Model call", tool: "Tool call" };
const STATES: Record<TraceStatus, string> = { running: "Live", done: "Done", failed: "Failed" };
const dollars = (n: number) => `$${n.toFixed(n < 1 ? 3 : 2)}`;
const STEPS = [1, 2, 5, 10, 15, 30, 60, 120, 300, 600, 1200, 1800, 3600, 7200, 14400, 43200, 86400];

type Row = { span: TraceSpan; level: number; parent?: string };
const all = (s: TraceSpan): TraceSpan[] => [s, ...(s.children ?? []).flatMap(all)];
const sum = (s: TraceSpan, key: "cost" | "tokensIn" | "tokensOut") => all(s).reduce((n, x) => n + (x[key] ?? 0), 0);

/** A round range that holds `ms`, cut into at most five steps. */
function axis(ms: number) {
  const step = (STEPS.find((s) => ms <= s * 5000) ?? Math.ceil(ms / 5000 / 86400) * 86400) * 1000;
  const count = Math.max(1, Math.ceil(ms / step));
  return { range: step * count, ticks: Array.from({ length: count + 1 }, (_, i) => i * step) };
}
const tick = (ms: number) => {
  const s = ms / 1000;
  return s < 60 ? `${s}s` : s < 3600 ? `${Math.floor(s / 60)}m${s % 60 ? ` ${s % 60}s` : ""}` : `${+(s / 3600).toFixed(1)}h`;
};

export function TraceWaterfall({
  root, now, startedAt, collapsed, defaultCollapsed = [], onCollapsedChange, openId, defaultOpenId = null,
  onOpenChange, markSlowest = true, minRange = 10_000, formatCost = dollars, title = "Trace", className,
}: TraceWaterfallProps) {
  const id = React.useId();
  const spans = all(root);
  const live = spans.some((s) => s.status === "running");
  const clock = useClock(now === undefined && startedAt !== undefined && live, 250);
  const known = Math.max(0, ...spans.map((s) => s.end ?? s.start));
  const time = live ? Math.max(known, now ?? (startedAt !== undefined ? clock - startedAt : 0)) : known;
  const endOf = (s: TraceSpan) => Math.max(s.start, s.end ?? (s.status === "running" ? time : s.start));

  const [folded, setFolded] = useControlled(collapsed, defaultCollapsed, onCollapsedChange);
  const [open, setOpen] = useControlled<string | null>(openId, defaultOpenId, (next) => onOpenChange?.(next, spans.find((s) => s.id === next)));
  const [active, setActive] = React.useState(root.id);
  const nodes = React.useRef(new Map<string, HTMLDivElement>());

  const rows: Row[] = [];
  const walk = (span: TraceSpan, level: number, parent?: string) => {
    rows.push({ span, level, parent });
    if (!folded.includes(span.id)) span.children?.forEach((c) => walk(c, level + 1, span.id));
  };
  walk(root, 1);
  const entry = rows.some((r) => r.span.id === active) ? active : root.id;
  const selected = spans.find((s) => s.id === open);

  const slowest = markSlowest
    ? spans.filter((s) => (s.kind === "llm" || s.kind === "tool") && s.status !== "running" && s.end !== undefined)
      .sort((a, b) => endOf(b) - b.start - (endOf(a) - a.start))[0]?.id
    : undefined;
  const { range, ticks } = axis(Math.max(minRange, 1, time));
  const pct = (ms: number) => `${(Math.min(Math.max(ms, 0), range) / range) * 100}%`;

  const go = (next?: string) => {
    if (!next) return;
    setActive(next);
    nodes.current.get(next)?.focus();
  };
  const fold = (span: TraceSpan) =>
    setFolded(folded.includes(span.id) ? folded.filter((x) => x !== span.id) : [...folded, span.id]);
  const close = () => {
    const back = open;
    setOpen(null);
    if (back) nodes.current.get(back)?.focus();
  };

  const onKeyDown = (e: React.KeyboardEvent, { span, parent }: Row) => {
    const at = rows.findIndex((r) => r.span.id === span.id);
    const branch = !!span.children?.length;
    const isFolded = folded.includes(span.id);
    const keys: Record<string, () => void> = {
      ArrowDown: () => go(rows[at + 1]?.span.id),
      ArrowUp: () => go(rows[at - 1]?.span.id),
      Home: () => go(rows[0].span.id),
      End: () => go(rows[rows.length - 1].span.id),
      ArrowRight: () => { if (branch) { if (isFolded) fold(span); else go(span.children![0].id); } },
      ArrowLeft: () => { if (branch && !isFolded) fold(span); else go(parent); },
      Enter: () => setOpen(open === span.id ? null : span.id),
      " ": () => setOpen(open === span.id ? null : span.id),
      Escape: () => { if (open) close(); },
    };
    const run = keys[e.key];
    if (!run || e.metaKey || e.ctrlKey || e.altKey) return;
    e.preventDefault();
    run();
  };

  const totals = { cost: sum(root, "cost"), tokens: sum(root, "tokensIn") + sum(root, "tokensOut") };

  return (
    <section className={cx("ami ami-trace", className)} aria-label={title}>
      <Base />
      <SeriesStyle />
      <style href="ami-trace-2" precedence="ami">{css}</style>
      <header>
        <h3>{title}</h3>
        <span className="ami-trace__goal">{root.input ?? root.name}</span>
        <span className="ami-trace__totals">
          <span role="status" data-status={root.status}>{STATES[root.status]}</span>
          <span suppressHydrationWarning>{formatDuration(endOf(root) - root.start)}</span>
          {totals.cost > 0 && <span>{formatCost(totals.cost)}</span>}
        </span>
      </header>
      <div className="ami-trace__axis" aria-hidden="true">
        <div>{ticks.map((t) => <span key={t} style={{ left: pct(t) }}>{tick(t)}</span>)}</div>
      </div>
      <div className="ami-trace__rows">
        <div className="ami-trace__grid" aria-hidden="true">
          {ticks.map((t) => <i key={t} style={{ left: pct(t) }} />)}
          {live && <i data-now="" style={{ left: pct(time) }} />}
        </div>
        <div role="tree" aria-label={`${title}: ${root.name}`}>
          {rows.map((row) => {
            const { span, level } = row;
            const branch = !!span.children?.length;
            const isFolded = folded.includes(span.id);
            const end = endOf(span);
            const cost = sum(span, "cost");
            const took = formatDuration(end - span.start);
            return (
              <div
                key={span.id} role="treeitem" aria-level={level} aria-expanded={branch ? !isFolded : undefined}
                aria-selected={open === span.id} tabIndex={entry === span.id ? 0 : -1}
                ref={(n) => { if (n) nodes.current.set(span.id, n); else nodes.current.delete(span.id); }}
                className="ami-trace__row" data-kind={span.kind} data-status={span.status}
                onFocus={() => setActive(span.id)} onKeyDown={(e) => onKeyDown(e, row)}
                onClick={() => setOpen(open === span.id ? null : span.id)}
              >
                <div className="ami-trace__name" style={{ paddingLeft: (level - 1) * 14 }}>
                  <span
                    className="ami-trace__fold" data-branch={branch || undefined} data-open={!isFolded || undefined}
                    onClick={(e) => { if (!branch) return; e.stopPropagation(); fold(span); }}
                  >
                    {branch && <svg viewBox="0 0 10 10"><path d="M3.5 2 7 5 3.5 8" /></svg>}
                  </span>
                  {span.icon && <span className="ami-trace__icon">{span.icon}</span>}
                  <b title={span.name}>{span.name}</b>
                  <span className="ami-sr">, {KINDS[span.kind]}, {span.status},</span>
                  {span.detail && <span className="ami-trace__more" title={span.detail}>{span.detail}</span>}
                </div>
                <div className="ami-trace__nums">
                  {slowest === span.id && <em>Slowest</em>}
                  <span suppressHydrationWarning>{took}</span>
                  <span>{cost > 0 ? formatCost(cost) : ""}</span>
                </div>
                <div className="ami-trace__lane">
                  <span className="ami-trace__bar" style={{ left: pct(span.start), width: `max(3px, calc(${pct(end)} - ${pct(span.start)}))` }} />
                  {isFolded && all(span).slice(1).filter((s) => s.kind === "llm" || s.kind === "tool").map((s) => (
                    <span key={s.id} className="ami-trace__inner" data-kind={s.kind} data-status={s.status} style={{ left: pct(s.start), width: `max(2px, calc(${pct(endOf(s))} - ${pct(s.start)}))` }} />
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </div>
      {selected ? (
        <div
          role="region" aria-labelledby={`${id}-open`} className="ami-trace__detail"
          onKeyDown={(e) => { if (e.key === "Escape") { e.preventDefault(); close(); } }}
        >
          <div>
            <h4 id={`${id}-open`}>{selected.name}</h4>
            <span>{KINDS[selected.kind]}{selected.model && `, ${selected.model}`}</span>
            <button type="button" className="ami-btn" onClick={close}>Close</button>
          </div>
          <dl>
            <div><dt>Started</dt><dd>{formatDuration(selected.start)} in</dd></div>
            <div><dt>Took</dt><dd suppressHydrationWarning>{formatDuration(endOf(selected) - selected.start)}</dd></div>
            {sum(selected, "cost") > 0 && <div><dt>Cost</dt><dd>{formatCost(sum(selected, "cost"))}</dd></div>}
            {sum(selected, "tokensIn") > 0 && <div><dt>Tokens in</dt><dd>{sum(selected, "tokensIn").toLocaleString("en")}</dd></div>}
            {sum(selected, "tokensOut") > 0 && <div><dt>Tokens out</dt><dd>{sum(selected, "tokensOut").toLocaleString("en")}</dd></div>}
          </dl>
          {([["Input", selected.input], ["Output", selected.output], ["Error", selected.error]] as const).map(([name, text]) =>
            text ? <div key={name} className="ami-trace__text" data-error={name === "Error" || undefined}><span>{name}</span><pre tabIndex={0} aria-label={name}>{text}</pre></div> : null,
          )}
        </div>
      ) : (
        <footer>
          <span data-kind="agent">Agent</span><span data-kind="llm">Model call</span><span data-kind="tool">Tool call</span>
          {totals.tokens > 0 && <span className="ami-trace__tokens">{totals.tokens.toLocaleString("en")} tokens</span>}
        </footer>
      )}
    </section>
  );
}

const css = `
.ami-trace { --left: 264px; --nums: 176px; container-type: inline-size; width: 100%; border: 1px solid var(--line); border-radius: 12px; background: var(--surface); overflow: clip; }
.ami-trace > header { display: flex; align-items: baseline; flex-wrap: wrap; gap: 2px 12px; padding: 12px 16px; }
.ami-trace > header h3 { font-size: 14px; font-weight: 600; }
.ami-trace__goal { flex: 1 1 160px; min-width: 0; color: var(--muted); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ami-trace__totals { display: flex; gap: 14px; }
.ami-trace [data-status="running"][role="status"] { color: var(--accent); }
.ami-trace [data-status="failed"][role="status"] { color: var(--bad); }
.ami-trace__axis { position: relative; height: 24px; border-bottom: 1px solid var(--line); }
.ami-trace__axis > div { position: absolute; inset: 0 34px 0 calc(var(--left) + var(--nums)); }
.ami-trace__axis span { position: absolute; bottom: 4px; transform: translateX(-50%); color: var(--muted); font-size: 12px; white-space: nowrap; transition: left 320ms var(--ease); }
.ami-trace__rows { position: relative; padding: 5px 0; }
.ami-trace__grid { position: absolute; inset: 0 34px 0 calc(var(--left) + var(--nums)); pointer-events: none; }
.ami-trace__grid i { position: absolute; top: 0; bottom: 0; border-left: 1px solid var(--line); transition: left 320ms var(--ease); }
.ami-trace__grid i[data-now] { border-left: 1px dashed var(--accent); transition: left 250ms linear; }
.ami-trace__row { position: relative; display: grid; grid-template-columns: var(--left) var(--nums) minmax(0, 1fr); align-items: center; min-height: 31px; padding-right: 34px; cursor: pointer; animation: ami-trace-in 220ms; }
.ami-trace__row:hover, .ami-trace__row[aria-selected="true"] { background: var(--bg); }
.ami-trace__row:focus-visible { outline-offset: -2px; border-radius: 4px; }
.ami-trace__name { display: flex; align-items: center; gap: 6px; min-width: 0; margin-left: 10px; white-space: nowrap; }
.ami-trace__name b { flex: 0 1 auto; min-width: 48px; font-weight: 500; overflow: hidden; text-overflow: ellipsis; }
.ami-trace__row:is([data-kind="agent"], [data-kind="subagent"]) b { font-weight: 600; }
.ami-trace__more { flex: 1 1 0; min-width: 0; color: var(--muted); font-size: 12px; overflow: hidden; text-overflow: ellipsis; }
.ami-trace__fold { position: relative; flex: none; display: grid; place-items: center; width: 18px; height: 22px; border-radius: 3px; }
.ami-trace__fold[data-branch]:hover { background: color-mix(in srgb, var(--ink) 12%, transparent); }
.ami-trace__fold svg { width: 10px; height: 10px; fill: none; stroke: currentColor; stroke-width: 1.5; transition: transform 160ms; }
.ami-trace__fold[data-open] svg { transform: rotate(90deg); }
.ami-trace__icon { flex: none; width: 14px; height: 14px; }
.ami-trace__icon svg { display: block; width: 100%; height: 100%; }
.ami-trace__nums { display: flex; justify-content: flex-end; align-items: center; gap: 8px; padding-right: 18px; font-size: 12px; white-space: nowrap; }
.ami-trace__nums > span { min-width: 44px; text-align: right; }
.ami-trace__nums > span:last-child { color: var(--muted); }
.ami-trace__nums em { font-style: normal; color: var(--warn); }
.ami-trace__lane { position: relative; height: 100%; min-height: 14px; }
.ami-trace__bar, .ami-trace__inner { position: absolute; top: 50%; height: 12px; margin-top: -6px; border-radius: 2px; background: var(--dye); transition: left 320ms var(--ease), width 250ms linear; }
.ami-trace :is([data-kind="agent"], [data-kind="subagent"]) { --dye: var(--ink); }
.ami-trace [data-kind="llm"] { --dye: var(--c1); }
.ami-trace [data-kind="tool"] { --dye: var(--c2); }
.ami-trace [data-kind][data-status="failed"]:not([data-kind="agent"], [data-kind="subagent"]) { --dye: var(--bad); }
/* Agents hold other work, so they are a bracket, not a block */
.ami-trace__row:is([data-kind="agent"], [data-kind="subagent"]) .ami-trace__bar { height: 9px; margin-top: -4.5px; border-radius: 0; background: linear-gradient(var(--dye), var(--dye)) center / 100% 1px no-repeat; border-inline: 2px solid var(--dye); }
.ami-trace__row[data-status="running"] .ami-trace__bar::after { content: ""; position: absolute; inset: 0 0 0 auto; width: min(28px, 100%); background: linear-gradient(90deg, transparent, var(--surface)); }
.ami-trace__row:is([data-kind="agent"], [data-kind="subagent"])[data-status="running"] .ami-trace__bar { border-right-style: dotted; }
.ami-trace__row:is([data-kind="agent"], [data-kind="subagent"])[data-status="running"] .ami-trace__bar::after { content: none; }
.ami-trace__inner { height: 7px; margin-top: -3.5px; border-radius: 1px; }
.ami-trace > footer { display: flex; flex-wrap: wrap; gap: 4px 18px; padding: 10px 16px; border-top: 1px solid var(--line); color: var(--muted); font-size: 12px; }
.ami-trace > footer [data-kind]::before { content: ""; display: inline-block; width: 12px; height: 8px; margin-right: 7px; border-radius: 1px; background: var(--dye); }
.ami-trace > footer [data-kind="agent"]::before { height: 1px; border-radius: 0; vertical-align: 4px; }
.ami-trace__tokens { margin-left: auto; }
.ami-trace__detail { padding: 12px 16px 16px; border-top: 1px solid var(--line); background: var(--bg); animation: ami-trace-in 200ms; }
.ami-trace__detail > div:first-child { display: flex; align-items: center; gap: 10px; }
.ami-trace__detail h4 { min-width: 0; font-size: 14px; font-weight: 600; overflow-wrap: anywhere; }
.ami-trace__detail > div:first-child span { color: var(--muted); }
.ami-trace__detail .ami-btn { margin-left: auto; }
.ami-trace__detail dl { display: flex; flex-wrap: wrap; gap: 8px 26px; margin-top: 8px; }
.ami-trace__detail dt, .ami-trace__text > span { color: var(--muted); font-size: 12px; }
.ami-trace__text { margin-top: 10px; }
.ami-trace__text pre { max-height: 160px; overflow: auto; font: inherit; white-space: pre-wrap; overflow-wrap: anywhere; }
.ami-trace__text[data-error] pre { color: var(--bad); }
@keyframes ami-trace-in { from { opacity: 0; } }
@container (max-width: 720px) {
  .ami-trace__axis > div { inset-inline: 28px; }
  .ami-trace__grid { display: none; }
  .ami-trace__row { grid-template-columns: minmax(0, 1fr) auto; padding: 5px 0 7px; }
  .ami-trace__nums { padding-right: 14px; }
  .ami-trace__lane { grid-column: 1 / -1; height: 14px; margin: 3px 28px 0; }
}
@container (max-width: 380px) { .ami-trace__more, .ami-trace__nums em { display: none; } }
`;
