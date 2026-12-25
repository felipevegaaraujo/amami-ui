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

/* amami:shared core clock duration controlled series motion seen roll leaving */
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
/* amami:end */

const KINDS: Record<TraceKind, string> = { agent: "Agent", subagent: "Sub-agent", llm: "Model call", tool: "Tool call" };
const STATES: Record<TraceStatus, string> = { running: "Live", done: "Done", failed: "Failed" };
const dollars = (n: number) => `$${n.toFixed(n < 1 ? 3 : 2)}`;
const STEPS = [1, 2, 5, 10, 15, 30, 60, 120, 300, 600, 1200, 1800, 3600, 7200, 14400, 43200, 86400];

type Row = { id: string; span: TraceSpan; level: number; parent?: string };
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

type Part = { id: string; node: React.ReactNode };

/** Parts that open and close in height as they come and go. */
function Folds({ parts }: { parts: Part[] }) {
  const { list, gone, late } = useLeaving(parts);
  return list.map((p) => (
    <div key={p.id} className="ami-trace__part" data-late={late.includes(p.id) || undefined} data-gone={gone.includes(p.id) || undefined} inert={gone.includes(p.id)}>
      <div>{p.node}</div>
    </div>
  ));
}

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

  const box = React.useRef<HTMLElement>(null);
  useSeen(box);
  const rows = React.useMemo(() => {
    const rows: Row[] = [];
    const walk = (span: TraceSpan, level: number, parent?: string) => {
      rows.push({ id: span.id, span, level, parent });
      if (!folded.includes(span.id)) span.children?.forEach((c) => walk(c, level + 1, span.id));
    };
    walk(root, 1);
    return rows;
  }, [root, folded]);
  const { list, gone, late } = useLeaving(rows, 530);
  const entry = rows.some((r) => r.span.id === active) ? active : root.id;
  const selected = spans.find((s) => s.id === open);

  const slowest = markSlowest
    ? spans.filter((s) => (s.kind === "llm" || s.kind === "tool") && s.status !== "running" && s.end !== undefined)
      .sort((a, b) => endOf(b) - b.start - (endOf(a) - a.start))[0]?.id
    : undefined;
  const { range } = axis(Math.max(minRange, 1, time));
  const marks = React.useMemo(() => axis(range).ticks.map((at) => ({ id: String(at), at })), [range]);
  const scale = useLeaving(marks, 420);
  // While the axis changes its range, everything on it moves with the same easing
  const [fit, setFit] = React.useState({ range, busy: false });
  if (fit.range !== range) setFit({ range, busy: true });
  React.useEffect(() => {
    if (!fit.busy) return;
    const timer = setTimeout(() => setFit((f) => ({ ...f, busy: false })), 560);
    return () => clearTimeout(timer);
  }, [fit]);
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
    <section ref={box} data-scaling={fit.busy || undefined} className={cx("ami ami-trace", className)} aria-label={title}>
      <Base />
      <SeriesStyle />
      <MotionStyle />
      <style href="ami-trace-2" precedence="ami">{css}</style>
      <header>
        <h3>{title}</h3>
        <span className="ami-trace__goal">{root.input ?? root.name}</span>
        <span className="ami-trace__totals">
          <span role="status" data-status={root.status}><span key={root.status} className="ami-swap">{STATES[root.status]}</span></span>
          <span className={live ? "ami-shimmer" : undefined} suppressHydrationWarning>{formatDuration(endOf(root) - root.start)}</span>
          {totals.cost > 0 && <span className={live ? "ami-shimmer" : undefined}><Roll text={formatCost(totals.cost)} /></span>}
        </span>
      </header>
      <div className="ami-trace__axis" aria-hidden="true">
        <div>{scale.list.map((t) => <span key={t.id} data-late={scale.late.includes(t.id) || undefined} data-gone={scale.gone.includes(t.id) || undefined} style={{ left: pct(t.at) }}>{tick(t.at)}</span>)}</div>
      </div>
      <div className="ami-trace__rows">
        <div className="ami-trace__grid" aria-hidden="true">
          {scale.list.map((t) => <i key={t.id} data-late={scale.late.includes(t.id) || undefined} data-gone={scale.gone.includes(t.id) || undefined} style={{ left: pct(t.at) }} />)}
          {live && <i data-now="" style={{ left: pct(time) }} />}
        </div>
        <div role="tree" aria-label={`${title}: ${root.name}`}>
          {list.map((row, i) => {
            const { span, level } = row;
            const branch = !!span.children?.length;
            const isFolded = folded.includes(span.id);
            const end = endOf(span);
            const cost = sum(span, "cost");
            const took = formatDuration(end - span.start);
            const out = gone.indexOf(span.id);
            const isLate = late.includes(span.id);
            const turn = { "--i": isLate ? 0 : Math.min(i, 12), "--out": Math.min(gone.length - 1 - out, 6) } as React.CSSProperties;
            return (
              <div key={span.id} role="none" className="ami-trace__slot" style={turn} inert={out >= 0} data-late={isLate || undefined} data-gone={out >= 0 || undefined}><div role="none"><div
                role="treeitem" aria-level={level} aria-expanded={branch ? !isFolded : undefined}
                aria-selected={open === span.id} tabIndex={entry === span.id ? 0 : -1}
                ref={(n) => { if (n) nodes.current.set(span.id, n); else nodes.current.delete(span.id); }}
                className="ami-trace__row ami-in" data-kind={span.kind} data-status={span.status}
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
                  <span className={span.status === "running" ? "ami-shimmer" : undefined} suppressHydrationWarning>{took}</span>
                  <span>{cost > 0 ? formatCost(cost) : ""}</span>
                </div>
                <div className="ami-trace__lane">
                  <span className="ami-trace__bar" style={{ left: pct(span.start), width: `max(3px, calc(${pct(end)} - ${pct(span.start)}))` }} />
                  {isFolded && all(span).slice(1).filter((s) => s.kind === "llm" || s.kind === "tool").map((s) => (
                    <span key={s.id} className="ami-trace__inner ami-swap" data-kind={s.kind} data-status={s.status} style={{ left: pct(s.start), width: `max(2px, calc(${pct(endOf(s))} - ${pct(s.start)}))` }} />
                  ))}
                </div>
              </div></div></div>
            );
          })}
        </div>
      </div>
      <Folds parts={[selected ? { id: "detail", node: (
        <div
          role="region" aria-labelledby={`${id}-open`} className="ami-trace__detail"
          onKeyDown={(e) => { if (e.key === "Escape") { e.preventDefault(); close(); } }}
        >
          <div key={`${selected.id}-head`} className="ami-swap">
            <h4 id={`${id}-open`}>{selected.name}</h4>
            <span>{KINDS[selected.kind]}{selected.model && `, ${selected.model}`}</span>
            <button type="button" className="ami-btn" onClick={close}>Close</button>
          </div>
          <dl key={`${selected.id}-facts`} className="ami-swap">
            <div><dt>Started</dt><dd>{formatDuration(selected.start)} in</dd></div>
            <div><dt>Took</dt><dd suppressHydrationWarning>{formatDuration(endOf(selected) - selected.start)}</dd></div>
            {sum(selected, "cost") > 0 && <div><dt>Cost</dt><dd>{formatCost(sum(selected, "cost"))}</dd></div>}
            {sum(selected, "tokensIn") > 0 && <div><dt>Tokens in</dt><dd>{sum(selected, "tokensIn").toLocaleString("en")}</dd></div>}
            {sum(selected, "tokensOut") > 0 && <div><dt>Tokens out</dt><dd>{sum(selected, "tokensOut").toLocaleString("en")}</dd></div>}
          </dl>
          {([["Input", selected.input], ["Output", selected.output], ["Error", selected.error]] as const).map(([name, text]) =>
            text ? <div key={`${selected.id}-${name}`} className="ami-trace__text ami-swap" data-error={name === "Error" || undefined}><span>{name}</span><pre tabIndex={0} aria-label={name}>{text}</pre></div> : null,
          )}
        </div>
      ) } : { id: "key", node: (
        <footer>
          <span data-kind="agent">Agent</span><span data-kind="llm">Model call</span><span data-kind="tool">Tool call</span>
          {totals.tokens > 0 && <span className="ami-trace__tokens">{totals.tokens.toLocaleString("en")} tokens</span>}
        </footer>
      ) }]} />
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
.ami-trace__axis span { position: absolute; bottom: 4px; transform: translateX(-50%); color: var(--muted); font-size: 12px; white-space: nowrap; }
.ami-trace__rows { position: relative; padding: 5px 0; }
.ami-trace__grid { position: absolute; inset: 0 34px 0 calc(var(--left) + var(--nums)); pointer-events: none; }
.ami-trace__grid i { position: absolute; top: 0; bottom: 0; border-left: 1px solid var(--line); }
.ami-trace__grid i[data-now] { border-left: 1px dashed var(--accent); transition: left 250ms linear; }
.ami-trace__row { position: relative; display: grid; grid-template-columns: var(--left) var(--nums) minmax(0, 1fr); align-items: center; min-height: 31px; padding-right: 34px; cursor: pointer; }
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
.ami-trace__bar, .ami-trace__inner { position: absolute; top: 50%; height: 12px; margin-top: -6px; border-radius: 2px; background: var(--dye); transition: width 250ms linear; overflow: hidden; }
.ami-trace__bar { transform-origin: left; animation: ami-grow-x 600ms var(--ease) calc(var(--i, 0) * 45ms + 120ms) backwards; }
.ami-trace[data-unseen] .ami-trace__bar { animation-play-state: paused; }
.ami-trace[data-scaling] :is(.ami-trace__bar, .ami-trace__inner, .ami-trace__axis span, .ami-trace__grid i) { transition: left 500ms var(--ease), width 500ms var(--ease), opacity 300ms; }
.ami-trace :is(.ami-trace__axis span, .ami-trace__grid i)[data-late] { animation: ami-trace-in 400ms; }
.ami-trace :is(.ami-trace__axis span, .ami-trace__grid i)[data-gone] { opacity: 0; }
.ami-trace :is([data-kind="agent"], [data-kind="subagent"]) { --dye: var(--ink); }
.ami-trace [data-kind="llm"] { --dye: var(--c1); }
.ami-trace [data-kind="tool"] { --dye: var(--c2); }
.ami-trace [data-kind][data-status="failed"]:not([data-kind="agent"], [data-kind="subagent"]) { --dye: var(--bad); }
/* Agents hold other work, so they are a bracket, not a block */
.ami-trace__row:is([data-kind="agent"], [data-kind="subagent"]) .ami-trace__bar { height: 9px; margin-top: -4.5px; border-radius: 0; background: linear-gradient(var(--dye), var(--dye)) center / 100% 1px no-repeat; border-inline: 2px solid var(--dye); }
.ami-trace__row[data-status="running"] .ami-trace__bar::after { content: ""; position: absolute; inset: 0 0 0 auto; width: min(28px, 100%); background: linear-gradient(90deg, transparent, var(--surface)); }
.ami-trace__row:is([data-kind="agent"], [data-kind="subagent"])[data-status="running"] .ami-trace__bar { border-right-style: dotted; }
.ami-trace__row:is([data-kind="agent"], [data-kind="subagent"])[data-status="running"] .ami-trace__bar::after { content: none; }
.ami-trace__row[data-status="running"]:is([data-kind="llm"], [data-kind="tool"]) .ami-trace__bar::before { content: ""; position: absolute; inset: 0; background: linear-gradient(90deg, transparent, var(--surface), transparent); opacity: 0.5; transform: translateX(-100%); animation: ami-sheen 1.6s ease-in-out infinite; }
.ami-trace__inner { height: 7px; margin-top: -3.5px; border-radius: 1px; }
.ami-trace footer { display: flex; flex-wrap: wrap; gap: 4px 18px; padding: 10px 16px; border-top: 1px solid var(--line); color: var(--muted); font-size: 12px; }
.ami-trace footer [data-kind]::before { content: ""; display: inline-block; width: 12px; height: 8px; margin-right: 7px; border-radius: 1px; background: var(--dye); }
.ami-trace footer [data-kind="agent"]::before { height: 1px; border-radius: 0; vertical-align: 4px; }
.ami-trace__tokens { margin-left: auto; }
.ami-trace__detail { padding: 12px 16px 16px; border-top: 1px solid var(--line); background: var(--bg); }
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
/* Rows open and close in the layout itself, so whatever sits below or hangs on them moves along */
:is(.ami-trace__slot, .ami-trace__part) { display: grid; grid-template-columns: minmax(0, 1fr); grid-template-rows: 1fr; }
:is(.ami-trace__slot, .ami-trace__part) > div { min-width: 0; min-height: 0; }
:is(.ami-trace__slot, .ami-trace__part)[data-late] { animation: ami-trace-open 300ms var(--ease); }
:is(.ami-trace__slot, .ami-trace__part)[data-late] > div { animation: ami-trace-clip 300ms; }
:is(.ami-trace__slot, .ami-trace__part)[data-gone] { grid-template-rows: 0fr; opacity: 0; pointer-events: none; animation: ami-trace-close 280ms var(--ease) calc(var(--out, 0) * 35ms) backwards; }
:is(.ami-trace__slot, .ami-trace__part)[data-gone] > div { overflow: clip; }
@keyframes ami-trace-open { from { grid-template-rows: 0fr; padding-top: 0; opacity: 0; } }
@keyframes ami-trace-close { from { grid-template-rows: 1fr; opacity: 1; } }
@keyframes ami-trace-clip { from, to { overflow: clip; } }
@container (max-width: 720px) {
  .ami-trace__axis > div { inset-inline: 28px; }
  .ami-trace__grid { display: none; }
  .ami-trace__row { grid-template-columns: minmax(0, 1fr) auto; padding: 5px 0 7px; }
  .ami-trace__nums { padding-right: 14px; }
  .ami-trace__lane { grid-column: 1 / -1; height: 14px; margin: 3px 28px 0; }
}
@container (max-width: 380px) { .ami-trace__more, .ami-trace__nums em { display: none; } }
`;
