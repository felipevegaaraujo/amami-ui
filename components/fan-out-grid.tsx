"use client";

import * as React from "react";

/*
 * Fan-out Grid: one big job split over many workers, a cell per task. Finished work goes
 * quiet, so what failed or retries stands out. Self-contained; MIT, amami-ui.
 */

export type FanoutStatus = "queued" | "running" | "retrying" | "done" | "failed";

export type FanoutTask = {
  id: string;
  label: string;
  status: FanoutStatus;
  worker?: string;
  /** ms from the start of the job */
  start?: number;
  end?: number;
  cost?: number;
  /** 2 and more show in its details */
  attempts?: number;
  result?: string;
  error?: string;
};

export type FanoutGridProps = {
  /** All of them, in the order the cells show */
  tasks: FanoutTask[];
  /** What the whole job does */
  job?: string;
  /** How many run at once, for the time left; the running ones when left out */
  workers?: number;
  /** ms from the start of the job */
  now?: number;
  /** Shows Retry failed while tasks have failed */
  onRetry?: (ids: string[]) => void;
  onSelect?: (task: FanoutTask | null) => void;
  formatCost?: (amount: number) => string;
  title?: string;
  icon?: React.ReactNode;
  className?: string;
};

/* amami:shared core mark duration width panel */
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

const GAP = 3;
const STATES: Record<FanoutStatus, { word: string; mark: MarkState }> = {
  done: { word: "Done", mark: "done" }, running: { word: "Running", mark: "running" }, retrying: { word: "Retrying", mark: "waiting" },
  failed: { word: "Failed", mark: "failed" }, queued: { word: "Queued", mark: "queued" },
};
const ORDER = Object.keys(STATES) as FanoutStatus[];
const dollars = (n: number) => `$${n.toFixed(2)}`;
const real = (n?: number): n is number => n !== undefined && Number.isFinite(n);

export function FanoutGrid({
  tasks, job, workers, now = 0, onRetry, onSelect, formatCost = dollars, title = "Fan-out", icon, className,
}: FanoutGridProps) {
  const id = React.useId();
  const box = React.useRef<HTMLDivElement>(null);
  const width = (useWidth(box) || 760) - 32;
  const [only, setOnly] = React.useState<FanoutStatus | null>(null);
  const [active, setActive] = React.useState<string | null>(null);
  const [focused, setFocused] = React.useState(false);
  const [over, setOver] = React.useState<string | null>(null);
  const [picked, setPicked] = React.useState<string | null>(null);

  // The largest cell that keeps the whole job in sight
  const fits = (size: number) => Math.max(1, Math.floor((width + GAP) / (size + GAP)));
  const size = [22, 18, 14, 11].find((s) => Math.ceil(tasks.length / fits(s)) * (s + GAP) <= (width < 480 ? 300 : 190)) ?? 9;
  const cols = fits(size);

  const count = (s: FanoutStatus) => tasks.filter((t) => t.status === s).length;
  const done = count("done");
  const settled = done + count("failed");
  const share = tasks.length ? Math.floor((done / tasks.length) * 100) : 0;
  const cost = tasks.reduce((s, t) => s + (real(t.cost) ? t.cost : 0), 0);
  const times = tasks.flatMap((t) => (t.status === "done" && real(t.start) && real(t.end) ? [Math.max(0, t.end - t.start)] : []));
  const busy = count("running") + count("retrying");
  const lanes = Math.max(1, Math.min(tasks.length - settled, workers ?? busy));
  const left = times.length >= 3 && settled < tasks.length ? ((times.reduce((a, b) => a + b, 0) / times.length) * (tasks.length - settled - busy / 2)) / lanes : null;
  const failed = tasks.filter((t) => t.status === "failed").map((t) => t.id);

  const at = Math.max(0, tasks.findIndex((t) => t.id === active));
  const shown = tasks.find((t) => t.id === (over ?? picked ?? (focused ? tasks[at]?.id : null)));
  const pick = (next: FanoutTask | null) => { setPicked(next?.id ?? null); onSelect?.(next); };
  const onKeyDown = (e: React.KeyboardEvent) => {
    const to = ({ ArrowRight: at + 1, ArrowLeft: at - 1, ArrowDown: at + cols, ArrowUp: at - cols, Home: 0, End: tasks.length - 1 } as Record<string, number>)[e.key];
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (to !== undefined) {
      e.preventDefault();
      if (!tasks[to]) return;
      setActive(tasks[to].id);
      if (picked) pick(tasks[to]);
    } else if ((e.key === "Enter" || e.key === " ") && tasks[at]) {
      e.preventDefault();
      pick(picked === tasks[at].id ? null : tasks[at]);
    } else if (e.key === "Escape" && picked) {
      e.preventDefault();
      pick(null);
    }
  };
  const cellAt = (e: React.PointerEvent | React.MouseEvent) => (e.target as HTMLElement).closest<HTMLElement>("[data-task]")?.dataset.task ?? null;
  const took = shown && real(shown.start) && (real(shown.end) || shown.status === "running" || shown.status === "retrying") ? (shown.end ?? now) - shown.start : undefined;

  return (
    <section className={cx("ami ami-panel ami-fan", className)} aria-label={job ? `${title}, ${job}` : title}>
      <Base />
      <PanelStyle />
      <style href="ami-fan-1" precedence="ami">{css}</style>
      <header className="ami-head">
        {icon && <span className="ami-fan__icon" aria-hidden="true">{icon}</span>}
        <h3>{title}</h3>
        {job && <span>{job}</span>}
        {onRetry && failed.length > 0 && <div className="ami-head__end"><button type="button" className="ami-btn" onClick={() => onRetry(failed)}>Retry {failed.length} failed</button></div>}
      </header>
      <dl className="ami-fan__sums">
        <div><dt>Done</dt><dd>{done} <span>of {tasks.length}</span></dd></div>
        <div><dt>Time left</dt><dd>{tasks.length > 0 && settled === tasks.length ? "None" : left === null ? "Not known yet" : <>{formatDuration(Math.max(1000, left))}</>}</dd></div>
        <div><dt>Cost</dt><dd>{formatCost(cost)}</dd></div>
      </dl>
      <p className="ami-sr" role="status">{tasks.length > 0 && (settled === tasks.length ? `Finished, ${failed.length} failed` : `${Math.floor(share / 10) * 10}% done`)}</p>
      <div ref={box} className="ami-fan__field">
        {!tasks.length ? <p>Tasks fill this grid once the job is split up.</p> : (
          <div
            role="listbox" aria-label="Tasks" tabIndex={0} aria-activedescendant={focused ? `${id}-${tasks[at].id}` : undefined}
            style={{ gridTemplateColumns: `repeat(${cols}, ${size}px)`, gridAutoRows: size }}
            onKeyDown={onKeyDown} onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}
            onPointerMove={(e) => setOver(cellAt(e))} onPointerLeave={() => setOver(null)}
            onClick={(e) => { const t = tasks.find((x) => x.id === cellAt(e)); if (t) { setActive(t.id); pick(picked === t.id ? null : t); } }}
          >
            {tasks.map((t, i) => (
              <div
                key={t.id} id={`${id}-${t.id}`} role="option" aria-selected={picked === t.id} aria-label={`${t.label}, ${STATES[t.status].word}`}
                data-task={t.id} data-state={t.status} data-small={size < 14 || undefined} data-off={(only !== null && only !== t.status) || undefined} data-active={(focused && i === at) || undefined}
              />
            ))}
          </div>
        )}
      </div>
      <div className="ami-fan__detail" data-empty={!shown || undefined}>
        {shown ? (
          <>
            <Mark state={STATES[shown.status].mark} />
            <b title={shown.label}>{shown.label}</b>
            <span>{[STATES[shown.status].word, shown.worker, took !== undefined && formatDuration(took), (shown.attempts ?? 1) > 1 && `attempt ${shown.attempts}`, real(shown.cost) && formatCost(shown.cost)].filter(Boolean).join(", ")}</span>
            {(shown.error ?? shown.result) && <span className="ami-fan__text" data-bad={shown.error ? "" : undefined} title={shown.error ?? shown.result}>{shown.error ?? shown.result}</span>}
          </>
        ) : tasks.length > 0 && <span>Point at a cell to see its task.</span>}
      </div>
      <div role="group" aria-label="Show only" className="ami-fan__key">
        {ORDER.map((s) => (
          <button key={s} type="button" aria-pressed={only === s} disabled={!count(s) && only !== s} onClick={() => setOnly(only === s ? null : s)}>
            <i data-state={s} />{STATES[s].word} <span>{count(s)}</span>
          </button>
        ))}
      </div>
    </section>
  );
}

const css = `
.ami-fan { container-type: inline-size; }
.ami-fan__icon { display: grid; place-items: center; width: 16px; height: 16px; }
.ami-fan__icon svg { display: block; max-width: 100%; max-height: 100%; }
.ami-fan__sums { display: flex; flex-wrap: wrap; gap: 6px 40px; padding: 14px 16px 0; }
.ami-fan__sums dt { color: var(--muted); font-size: 12px; }
.ami-fan__sums dd { font-size: 20px; font-weight: 600; line-height: 1.3; letter-spacing: -0.03em; }
.ami-fan__sums dd span { color: var(--muted); font-weight: 400; }
.ami-fan__field { padding: 14px 16px; }
.ami-fan__field > p { color: var(--muted); }
.ami-fan__field > div { display: grid; gap: ${GAP}px; justify-content: start; }
.ami-fan__field > div:focus-visible { outline: none; }
.ami-fan__field [role="option"], .ami-fan__key i { position: relative; border-radius: 3px; border: 1px solid var(--strong); cursor: pointer; }
.ami-fan [data-state="done"]:is([role="option"], i) { border-color: transparent; background: var(--strong); }
.ami-fan [data-state="running"]:is([role="option"], i) { border: 2px solid var(--accent); background: color-mix(in srgb, var(--accent) 16%, var(--surface)); }
.ami-fan [data-state="retrying"]:is([role="option"], i) { border: 1.5px solid var(--warn); background: linear-gradient(135deg, var(--warn) 50%, var(--surface) 50%); }
.ami-fan [data-state="failed"]:is([role="option"], i) { border-color: transparent; background: var(--bad); }
.ami-fan [data-state="failed"]:is([role="option"]:not([data-small]), i)::before { content: ""; position: absolute; inset: 0; background: linear-gradient(var(--surface), var(--surface)) center / 55% 1.5px no-repeat, linear-gradient(var(--surface), var(--surface)) center / 1.5px 55% no-repeat; transform: rotate(45deg); }
.ami-fan__field [data-off] { opacity: 0.18; }
.ami-fan__field [role="option"]:is(:hover, [aria-selected="true"], [data-active]) { outline: 2px solid var(--ink); outline-offset: 1px; z-index: 1; }
.ami-fan__field :focus-visible [data-active] { outline-color: var(--accent); }
.ami-fan__detail { display: flex; align-items: center; gap: 0 10px; min-height: 44px; padding: 6px 16px; border-top: 1px solid var(--line); }
.ami-fan__detail[data-empty] { color: var(--muted); }
.ami-fan__detail b { flex: 0 1 auto; min-width: 60px; font-weight: 500; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ami-fan__detail span:not(.ami-mark) { color: var(--muted); white-space: nowrap; }
.ami-fan__detail .ami-fan__text { flex: 1; min-width: 0; color: var(--body); text-align: right; overflow: hidden; text-overflow: ellipsis; }
.ami-fan__detail .ami-fan__text[data-bad] { color: var(--bad); }
.ami-fan__key { display: flex; flex-wrap: wrap; gap: 2px; padding: 6px; border-top: 1px solid var(--line); }
.ami-fan__key button { display: inline-flex; align-items: center; gap: 7px; min-height: 32px; padding: 0 10px; border: 0; border-radius: 6px; background: none; cursor: pointer; }
.ami-fan__key button:is(:hover:not(:disabled), [aria-pressed="true"]) { background: var(--fill); }
.ami-fan__key button:disabled { color: var(--muted); cursor: default; }
.ami-fan__key button span { color: var(--muted); }
.ami-fan__key button[aria-pressed="true"] span { color: var(--ink); }
.ami-fan__key i { flex: none; width: 12px; height: 12px; }
@container (max-width: 520px) {
  .ami-fan__sums { gap: 6px 24px; }
  .ami-fan__sums dd { font-size: 16px; }
  .ami-fan__detail { flex-wrap: wrap; align-content: center; min-height: 82px; }
  .ami-fan__detail b { flex: 1; }
  .ami-fan__detail:not([data-empty]) span:not(.ami-mark) { flex: 1 1 100%; overflow: hidden; text-align: left; text-overflow: ellipsis; }
}
`;
