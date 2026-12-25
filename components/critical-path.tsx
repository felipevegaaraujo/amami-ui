"use client";

import * as React from "react";

/*
 * Critical Path: the chain of steps that decided when a run ended, in solid ink among the ones
 * with time to spare. Make a step faster or move it and see when the run would have ended.
 * Self-contained; MIT, amami-ui.
 */

export type CriticalKind = "llm" | "tool" | "agent";

export type CriticalLane = { id: string; name: string; model?: string; logo?: React.ReactNode };

export type CriticalSpan = {
  id: string;
  name: string;
  /** Id of the agent that ran it; an agent runs its spans one after another */
  lane: string;
  kind: CriticalKind;
  /** In ms */
  duration: number;
  /** When it really started, in ms from the start of the run; as soon as possible by default */
  start?: number;
  /** Ids of the spans it waits for */
  deps?: string[];
  logo?: React.ReactNode;
  detail?: string;
  failed?: boolean;
};

export type CriticalWhatIf = {
  durations: Record<string, number>;
  lanes: Record<string, string>;
  end: number;
  baseEnd: number;
  /** Ids on the critical path, in order */
  critical: string[];
};

export type CriticalPathProps = {
  lanes: CriticalLane[];
  spans: CriticalSpan[];
  title?: string;
  /** How much one key press or button changes a span, in ms */
  step?: number;
  /** A quiet line under the timeline until the first edit */
  hint?: React.ReactNode | false;
  onChange?: (whatIf: CriticalWhatIf) => void;
  formatDuration?: (ms: number) => string;
  className?: string;
};

/* amami:shared core duration width panel */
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

function formatDuration(ms: number) {
  const safe = Math.max(0, Number.isFinite(ms) ? ms : 0);
  if (safe < 9950) return `${(safe / 1000).toFixed(1)}s`;
  const s = Math.round(safe / 1000);
  if (s < 60) return `${s}s`;
  if (s < 3600) return `${Math.floor(s / 60)}m ${s % 60}s`;
  return `${Math.floor(s / 3600)}h ${Math.floor((s % 3600) / 60)}m`;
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
/* amami:end */

const KINDS: Record<CriticalKind, string> = { llm: "Model call", tool: "Tool call", agent: "Agent step" };
const ROW = 50;
const SHORTEST = 100;

const STEPS = [0.1, 0.2, 0.5, 1, 2, 5, 10, 15, 30, 60, 120, 300, 600, 1200, 1800, 3600, 7200, 14400, 43200, 86400];
/** A round range that holds `ms`, cut into at most `most` steps: the axis trace-waterfall uses. */
function axis(ms: number, most = 5) {
  const step = (STEPS.find((s) => ms <= s * 1000 * most) ?? Math.ceil(ms / most / 864e5) * 86400) * 1000;
  const count = Math.max(1, Math.ceil(ms / step));
  return { range: step * count, ticks: Array.from({ length: count + 1 }, (_, i) => i * step) };
}
const tick = (ms: number) => {
  const s = +(ms / 1000).toFixed(1);
  return s < 60 ? `${s}s` : s < 3600 ? `${Math.floor(s / 60)}m${s % 60 ? ` ${s % 60}s` : ""}` : `${+(s / 3600).toFixed(1)}h`;
};

const Grid = ({ at, now }: { at: string[]; now?: string }) => (
  <span className="ami-crit__grid" aria-hidden="true">
    {at.map((left) => <i key={left} style={{ left }} suppressHydrationWarning />)}
    {now !== undefined && <i data-now="" style={{ left: now }} suppressHydrationWarning />}
  </span>
);

type Edits = { durations: Record<string, number>; lanes: Record<string, string> };
type Placed = { span: CriticalSpan; lane: string; start: number; end: number; slack: number };
const NONE: Edits = { durations: {}, lanes: {} };
const length = (n: number) => (Number.isFinite(n) ? Math.max(0, n) : 0);

/** Puts spans in an order where each one comes after what it waits for; loops are cut where they close. */
function order(spans: CriticalSpan[], lanes: CriticalLane[]) {
  const known = new Map(spans.filter((s) => lanes.some((l) => l.id === s.lane)).map((s) => [s.id, s]));
  const begin = new Map<string, number>();
  const guess = (s: CriticalSpan): number => {
    if (!begin.has(s.id)) {
      begin.set(s.id, s.start ?? 0);
      if (s.start === undefined) begin.set(s.id, Math.max(0, ...(s.deps ?? []).flatMap((d) => known.get(d) ?? []).map((d) => guess(d) + length(d.duration))));
    }
    return begin.get(s.id)!;
  };
  const sorted = [...known.values()].sort((a, b) => guess(a) - guess(b));
  const out: CriticalSpan[] = [];
  const seen = new Set<string>();
  const visit = (s: CriticalSpan) => {
    if (seen.has(s.id)) return;
    seen.add(s.id);
    s.deps?.forEach((d) => { const dep = known.get(d); if (dep) visit(dep); });
    out.push(s);
  };
  sorted.forEach(visit);
  return out;
}

/** Start, end and slack of every span. `waits` holds the time a span idled after it could have started. */
function schedule(spans: CriticalSpan[], edits: Edits, waits?: Map<string, number>) {
  const at = new Map<string, Placed>();
  const next = new Map<string, string[]>();
  const lags = new Map<string, number>();
  const tail = new Map<string, string>();
  for (const span of spans) {
    const lane = edits.lanes[span.id] ?? span.lane;
    const before = [...new Set([...(span.deps ?? []), tail.get(lane) ?? ""])].filter((d) => at.has(d));
    const free = Math.max(0, ...before.map((d) => at.get(d)!.end));
    const lag = waits ? waits.get(span.id) ?? 0 : Math.max(0, length(span.start ?? free) - free);
    lags.set(span.id, lag);
    before.forEach((d) => next.set(d, [...(next.get(d) ?? []), span.id]));
    at.set(span.id, { span, lane, start: free + lag, end: free + lag + length(edits.durations[span.id] ?? span.duration), slack: 0 });
    tail.set(lane, span.id);
  }
  const end = Math.max(0, ...[...at.values()].map((p) => p.end));
  for (const p of [...at.values()].reverse()) {
    p.slack = Math.min(end - p.end, ...(next.get(p.span.id) ?? []).map((n) => at.get(n)!.start - lags.get(n)! + at.get(n)!.slack - p.end));
  }
  return { at, end, lags, critical: [...at.values()].filter((p) => p.slack < 1).map((p) => p.span.id) };
}

export function CriticalPath({
  lanes, spans, title = "Agent run", step = 500, hint = "Drag the end of a step to see when the run would have ended.",
  onChange, formatDuration: format = formatDuration, className,
}: CriticalPathProps) {
  const id = React.useId();
  const root = React.useRef<HTMLElement>(null);
  const nodes = React.useRef(new Map<string, HTMLButtonElement>());
  const [edits, setEdits] = React.useState<Edits>(NONE);
  const [openId, setOpenId] = React.useState<string | null>(null);
  const [entry, setEntry] = React.useState<string | null>(null);
  const [said, setSaid] = React.useState("");
  const drag = React.useRef<{ x: number; from: number; most: number; perPx: number; edits: Edits } | null>(null);
  const moved = React.useRef<string | null>(null);
  const [held, setHeld] = React.useState<number | null>(null);
  const width = useWidth(root) || 720;
  const narrow = width < 560;
  const head = narrow ? 24 : 0;
  const plot = Math.max(60, width - (narrow ? 56 : 210));

  const list = order(spans, lanes);
  const base = schedule(list, NONE);
  const run = schedule(list, edits, base.lags);
  const { range, ticks } = axis(Math.max(1000, held ?? Math.max(run.end, base.end) * 1.04), narrow ? 4 : 7);
  const x = (ms: number) => (Math.min(ms, range) / range) * plot;
  const gain = base.end - run.end;
  const edited = Object.keys(edits.durations).length + Object.keys(edits.lanes).length > 0;
  const placed = [...run.at.values()];
  const inLane = (lane?: string) => placed.filter((p) => p.lane === lane).sort((a, b) => a.start - b.start);
  const nameOf = (lane: string) => lanes.find((l) => l.id === lane)?.name ?? "";
  const middle = (lane: string) => lanes.findIndex((l) => l.id === lane) * (ROW + head) + head + ROW / 2;
  const stop = run.at.has(entry ?? "") ? entry : placed[0]?.span.id;
  const opened = openId ? run.at.get(openId) : undefined;
  const change = Math.abs(gain) < 1 ? "" : `${format(Math.abs(gain))} ${gain > 0 ? "earlier" : "later"}`;

  // A moved step is drawn in another lane, so it needs its focus back
  React.useLayoutEffect(() => {
    if (moved.current) nodes.current.get(moved.current)?.focus();
    moved.current = null;
  }, [edits]);

  const settle = (next: Edits) => {
    const after = schedule(list, next, base.lags);
    const delta = base.end - after.end;
    setEdits(next);
    setSaid(`Run ends ${Math.abs(delta) < 1 ? "at the same time" : `${format(Math.abs(delta))} ${delta > 0 ? "earlier" : "later"}`}. Critical path: ${after.critical.map((c) => after.at.get(c)!.span.name).join(", ")}.`);
    onChange?.({ ...next, end: after.end, baseEnd: base.end, critical: after.critical });
  };
  const resize = (from: Edits, span: CriticalSpan, ms: number): Edits => {
    const durations = { ...from.durations, [span.id]: Math.max(Math.min(SHORTEST, length(span.duration)), ms) };
    if (Math.abs(durations[span.id] - span.duration) < 1) delete durations[span.id];
    return { ...from, durations };
  };
  const move = (span: CriticalSpan, lane?: string) => {
    if (!lane) return;
    const next = { ...edits.lanes, [span.id]: lane };
    if (lane === span.lane) delete next[span.id];
    settle({ ...edits, lanes: next });
  };
  const shift = (p: Placed, lane?: string) => {
    moved.current = lane ? p.span.id : null;
    move(p.span, lane);
  };
  const nudge = (p: Placed, by: number) => settle(resize(edits, p.span, p.end - p.start + by));
  const reset = () => {
    settle(NONE);
    if (stop) nodes.current.get(stop)?.focus();
  };
  const close = () => {
    if (openId) nodes.current.get(openId)?.focus();
    setOpenId(null);
  };

  const onKeyDown = (e: React.KeyboardEvent, p: Placed) => {
    const mine = inLane(p.lane);
    const at = mine.indexOf(p);
    const row = lanes.findIndex((l) => l.id === p.lane);
    const go = (to?: Placed) => { if (to) nodes.current.get(to.span.id)?.focus(); };
    const across = (dir: 1 | -1) => {
      let r = row + dir;
      while (lanes[r] && !inLane(lanes[r].id).length) r += dir;
      const off = (q: Placed) => Math.abs(q.start + q.end - p.start - p.end);
      go(inLane(lanes[r]?.id).sort((a, b) => off(a) - off(b))[0]);
    };
    const keys: Record<string, () => void> = {
      ArrowRight: () => (e.shiftKey ? nudge(p, step) : go(mine[at + 1])),
      ArrowLeft: () => (e.shiftKey ? nudge(p, -step) : go(mine[at - 1])),
      ArrowDown: () => (e.altKey ? shift(p, lanes[row + 1]?.id) : across(1)),
      ArrowUp: () => (e.altKey ? shift(p, lanes[row - 1]?.id) : across(-1)),
      Home: () => go(mine[0]), End: () => go(mine[mine.length - 1]),
      r: () => { if (edited) reset(); }, Escape: () => setOpenId(null),
    };
    if (!keys[e.key] || e.metaKey || e.ctrlKey) return;
    e.preventDefault();
    keys[e.key]();
  };

  const grip = (p: Placed) => ({
    onPointerDown: (e: React.PointerEvent<HTMLElement>) => {
      if (e.button) return;
      e.preventDefault();
      e.currentTarget.setPointerCapture?.(e.pointerId);
      // The axis holds still while dragging, so the end stays under the pointer
      drag.current = { x: e.clientX, from: p.end - p.start, most: range - run.end + p.slack, perPx: range / plot, edits };
      setHeld(range);
    },
    onPointerMove: (e: React.PointerEvent) => {
      const d = drag.current;
      if (d) setEdits(resize(d.edits, p.span, d.from + Math.min(d.most, (e.clientX - d.x) * d.perPx)));
    },
    onPointerUp: () => {
      if (!drag.current) return;
      drag.current = null;
      setHeld(null);
      settle(edits);
    },
    onPointerCancel: () => {
      if (drag.current) setEdits(drag.current.edits);
      drag.current = null;
      setHeld(null);
    },
    onClick: (e: React.MouseEvent) => e.stopPropagation(),
  });

  return (
    <section ref={root} className={cx("ami ami-panel ami-crit", className)} aria-label={title} data-narrow={narrow || undefined} data-dragging={held !== null || undefined}>
      <Base />
      <PanelStyle />
      <style href="ami-crit-1" precedence="ami">{css}</style>
      <header className="ami-head">
        <h3>{title}</h3>
        <span>{edited ? "Would end" : "Ended"} after {format(run.end)}</span>
        {change && <span data-gain={gain > 0 ? "good" : "bad"}>{change}</span>}
        <div className="ami-head__end">
          <button type="button" className="ami-btn" disabled={!edited} onClick={reset}>Reset</button>
        </div>
      </header>
      <span className="ami-sr" role="status">{said}</span>
      {lanes.length ? (
        <>
          <div className="ami-crit__axis" aria-hidden="true">
            <div>{ticks.map((t) => <span key={t} style={{ left: `${(t / range) * 100}%` }}>{tick(t)}</span>)}</div>
          </div>
          <div className="ami-crit__body">
            <svg className="ami-crit__links" aria-hidden="true" width={plot} height={lanes.length * (ROW + head)}>
              {[...placed].sort((a, b) => b.slack - a.slack).flatMap((p) => (p.span.deps ?? []).map((d) => {
                const from = run.at.get(d);
                if (!from || from.end > p.start + 0.5) return null;
                const [y1, y2] = [middle(from.lane), middle(p.lane)];
                const hot = from.slack < 1 && p.slack < 1;
                if (y1 === y2) return <path key={`${d}-${p.span.id}`} data-hot={hot || undefined} d={`M${x(from.end)} ${y1}H${x(p.start)}`} />;
                const dir = y2 > y1 ? 1 : -1;
                const tip = y2 - dir * 14;
                const land = x(p.start) + 5;
                return (
                  <g key={`${d}-${p.span.id}`} data-hot={hot || undefined}>
                    <path d={`M${Math.max(1, x(from.end) - 5)} ${y1 + dir * 13}V${tip - dir * 8}H${land}V${tip}`} />
                    <path data-head="" d={`M${land - 3} ${tip - dir * 5}h6L${land} ${tip}z`} />
                  </g>
                );
              }))}
            </svg>
            {lanes.map((lane) => (
              <div key={lane.id} className="ami-crit__lane">
                <div className="ami-crit__name">
                  <span className="ami-crit__face" aria-hidden="true">{lane.logo ?? lane.name.trim().charAt(0).toUpperCase()}</span>
                  <b title={lane.name}>{lane.name}</b>
                  {lane.model && <span>{lane.model}</span>}
                </div>
                <div className="ami-crit__track" role="group" aria-label={lane.name}>
                  <Grid at={ticks.map((t) => `${(t / range) * 100}%`)} />
                  {inLane(lane.id).map((p) => {
                    const { span } = p;
                    const w = Math.max(4, x(p.end) - x(p.start) - 1);
                    const was = span.duration !== p.end - p.start && span.id in edits.durations;
                    return (
                      <button
                        key={span.id} type="button" className="ami-crit__bar" data-critical={p.slack < 1 || undefined} data-failed={span.failed || undefined}
                        ref={(n) => { if (n) nodes.current.set(span.id, n); else nodes.current.delete(span.id); }}
                        style={{ left: x(p.start), width: w }} title={span.name} tabIndex={stop === span.id ? 0 : -1}
                        aria-label={`${span.name}, ${lane.name}, ${format(p.end - p.start)}${was ? `, was ${format(span.duration)}` : ""}${span.failed ? ", failed" : ""}, ${p.slack < 1 ? "on the critical path" : `${format(p.slack)} to spare`}`}
                        aria-expanded={openId === span.id} aria-controls={openId === span.id ? `${id}-open` : undefined}
                        onFocus={() => setEntry(span.id)} onKeyDown={(e) => onKeyDown(e, p)} onClick={() => setOpenId(openId === span.id ? null : span.id)}
                      >
                        {w > 44 && <span>{span.name}</span>}
                        <i {...grip(p)} />
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
            <div className="ami-crit__ends" aria-hidden="true">
              {change && <i data-was="" style={{ left: x(base.end) }} />}
              <i style={{ left: x(run.end) }} />
            </div>
          </div>
        </>
      ) : <p className="ami-crit__empty">Steps show up here once the run has some.</p>}
      {opened ? (
        <div id={`${id}-open`} role="group" aria-labelledby={`${id}-title`} className="ami-crit__detail" onKeyDown={(e) => { if (e.key === "Escape") { e.preventDefault(); close(); } }}>
          <h4 id={`${id}-title`}>{opened.span.name}</h4>
          {opened.span.detail && <p>{opened.span.detail}</p>}
          <dl>
            <div><dt>{KINDS[opened.span.kind] ?? "Step"}</dt><dd>{nameOf(opened.lane)}</dd></div>
            <div><dt>Took</dt><dd>{format(opened.end - opened.start)}{opened.span.id in edits.durations && <span> was {format(opened.span.duration)}</span>}</dd></div>
            <div><dt>Time to spare</dt><dd>{opened.slack < 1 ? "None, it sets the end" : format(opened.slack)}</dd></div>
          </dl>
          <div className="ami-crit__edit">
            <button type="button" className="ami-btn" onClick={() => nudge(opened, -step)}>{format(step)} faster</button>
            <button type="button" className="ami-btn" onClick={() => nudge(opened, step)}>{format(step)} slower</button>
            <label>Run by
              <select className="ami-input" value={opened.lane} onChange={(e) => move(opened.span, e.target.value)}>
                {lanes.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
              </select>
            </label>
            <button type="button" className="ami-btn" data-kind="quiet" onClick={close}>Close</button>
          </div>
        </div>
      ) : lanes.length > 0 && (
        <footer className="ami-crit__foot">
          <span data-key="critical">Sets the end of the run</span><span data-key="">Has time to spare</span>
          {hint && !edited && !narrow && <span className="ami-crit__hint">{hint}</span>}
        </footer>
      )}
    </section>
  );
}

const css = `
.ami-crit { --left: 176px; --end: 34px; position: relative; }
.ami-crit[data-narrow] { --left: 28px; --end: 28px; }
.ami-crit[data-dragging] { user-select: none; }
.ami-crit [data-gain="good"] { color: var(--good); }
.ami-crit [data-gain="bad"] { color: var(--bad); }
.ami-crit__axis { position: relative; height: 24px; border-bottom: 1px solid var(--line); }
.ami-crit__axis > div { position: absolute; inset: 0 var(--end) 0 var(--left); }
.ami-crit__axis span { position: absolute; bottom: 4px; transform: translateX(-50%); color: var(--muted); font-size: 12px; line-height: 16px; white-space: nowrap; }
.ami-crit__grid { position: absolute; inset: 0; pointer-events: none; }
.ami-crit__grid i { position: absolute; top: 0; bottom: 0; border-left: 1px solid var(--line); }
.ami-crit__grid i[data-now] { border-left: 1px dashed var(--accent); }
.ami-crit__body { position: relative; }
.ami-crit__lane { display: grid; grid-template-columns: var(--left) minmax(0, 1fr); padding-right: var(--end); }
.ami-crit__name { display: grid; grid-template-columns: 24px minmax(0, 1fr); align-content: center; gap: 0 10px; padding: 0 12px 0 16px; line-height: 18px; white-space: nowrap; }
.ami-crit__name > :not(.ami-crit__face) { grid-column: 2; overflow: hidden; text-overflow: ellipsis; }
.ami-crit__name b { font-weight: 500; }
.ami-crit__name b:last-child { grid-row: span 2; align-self: center; }
.ami-crit__name > span:last-child:not(.ami-crit__face) { color: var(--muted); font-size: 12px; }
.ami-crit__face { grid-row: 1 / span 2; align-self: center; display: grid; place-items: center; width: 24px; height: 24px; border: 1px solid var(--line); border-radius: 50%; background: var(--bg); font-size: 12px; font-weight: 500; overflow: hidden; }
.ami-crit__face > :is(svg, img) { width: 14px; height: 14px; }
.ami-crit__track { position: relative; height: ${ROW}px; }
.ami-crit__bar { position: absolute; z-index: 1; top: ${ROW / 2 - 13}px; display: flex; align-items: center; height: 26px; padding: 0; border: 1px solid var(--strong); border-radius: 4px; background: var(--fill); font-size: 12px; font-weight: 500; text-align: left; white-space: nowrap; cursor: pointer; transition: left 260ms var(--ease), width 260ms var(--ease), background-color 260ms; }
.ami-crit[data-dragging] .ami-crit__bar { transition: background-color 160ms; }
.ami-crit__bar:hover { border-color: var(--ink); }
.ami-crit__bar[data-critical] { border-color: var(--ink); background: var(--ink); color: var(--surface); }
.ami-crit__bar[data-failed] { border-color: var(--bad); box-shadow: inset 3px 0 var(--bad); }
.ami-crit__bar > span { min-width: 0; padding: 0 9px 0 8px; overflow: hidden; text-overflow: ellipsis; }
.ami-crit__bar > i { position: absolute; top: -1px; right: -5px; bottom: -1px; width: 11px; cursor: ew-resize; touch-action: none; }
.ami-crit__bar > i::after { content: ""; position: absolute; top: 7px; bottom: 7px; right: 7px; width: 1px; background: currentColor; opacity: 0; transition: opacity 120ms; }
.ami-crit__bar:is(:hover, :focus-visible) > i::after { opacity: 0.7; }
.ami-crit__links { position: absolute; top: 0; left: var(--left); overflow: visible; pointer-events: none; fill: none; stroke: var(--strong); }
.ami-crit__links [data-head] { fill: var(--strong); stroke: none; }
.ami-crit__links [data-hot] { stroke: var(--ink); }
.ami-crit__links [data-hot] [data-head] { fill: var(--ink); }
.ami-crit__ends { position: absolute; inset: 0 var(--end) 0 var(--left); pointer-events: none; }
.ami-crit__ends i { position: absolute; top: 0; bottom: 0; border-left: 1px solid var(--ink); transition: left 260ms var(--ease); }
.ami-crit__ends i[data-was] { border-left: 1px dashed var(--muted); }
.ami-crit[data-dragging] .ami-crit__ends i { transition: none; }
.ami-crit__foot { display: flex; flex-wrap: wrap; gap: 4px 18px; padding: 10px 16px; border-top: 1px solid var(--line); color: var(--muted); font-size: 12px; }
.ami-crit__foot [data-key]::before { content: ""; display: inline-block; width: 12px; height: 8px; margin-right: 7px; border: 1px solid var(--strong); border-radius: 2px; background: var(--fill); }
.ami-crit__foot [data-key="critical"]::before { border-color: var(--ink); background: var(--ink); }
.ami-crit__hint { margin-left: auto; }
.ami-crit__empty { padding: 20px 16px; color: var(--muted); }
.ami-crit__detail { padding: 12px 16px 14px; border-top: 1px solid var(--line); background: var(--bg); }
.ami-crit__detail h4 { font-size: 14px; font-weight: 600; overflow-wrap: anywhere; }
.ami-crit__detail p { color: var(--body); }
.ami-crit__detail dl { display: flex; flex-wrap: wrap; gap: 8px 26px; margin-top: 8px; }
.ami-crit__detail dt { color: var(--muted); font-size: 12px; }
.ami-crit__detail dd span { color: var(--muted); }
.ami-crit__edit { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin-top: 12px; }
.ami-crit__edit label { display: inline-flex; align-items: center; gap: 8px; color: var(--muted); white-space: nowrap; }
.ami-crit__edit select { width: auto; color: var(--ink); }
.ami-crit[data-narrow] .ami-crit__lane { grid-template-columns: minmax(0, 1fr); padding: 0 var(--end); }
.ami-crit[data-narrow] .ami-crit__name { display: flex; align-items: end; justify-content: space-between; height: 24px; margin: 0 -14px; padding: 0; }
.ami-crit[data-narrow] .ami-crit__name > * { background: var(--surface); position: relative; }
.ami-crit[data-narrow] .ami-crit__face { display: none; }
@media (pointer: coarse) { .ami-crit__bar > i { right: -12px; width: 24px; } .ami-crit__bar > i::after { right: 14px; opacity: 0.7; } }
`;
