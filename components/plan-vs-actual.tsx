"use client";

import * as React from "react";

/*
 * Plan vs Actual: a run against its plan. Each step's bar sits in the dashed box it was planned
 * to fill; what runs over turns amber and moves the finish. Self-contained; MIT, amami-ui.
 */

export type PlanStep = {
  id: string;
  title: string;
  /** How long it was planned to take, in ms */
  plan: number;
  /** Ids of the steps that finish first */
  deps?: string[];
  /** When it really started, in ms from the start of the run; left out while it waits */
  start?: number;
  /** Left out until it is done */
  end?: number;
  icon?: React.ReactNode;
};

export type PlanVsActualProps = {
  /** A step comes after the steps it waits for */
  steps: PlanStep[];
  /** Where the run is, in ms from its start */
  now?: number;
  task?: string;
  formatTime?: (ms: number) => string;
  title?: string;
  className?: string;
};

/* amami:shared core mark width panel motion seen roll */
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
/* amami:end */

const stamp = (ms: number) => {
  const s = Math.round(Math.max(0, ms) / 1000);
  return s < 3600 ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}` : `${Math.floor(s / 3600)}:${String(Math.floor((s % 3600) / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
};
const gap = (ms: number) => {
  const s = Math.round(Math.abs(ms) / 1000);
  return s < 60 ? `${s}s` : s < 3600 ? `${Math.floor(s / 60)}m${s % 60 ? ` ${s % 60}s` : ""}` : `${Math.floor(s / 3600)}h ${Math.floor((s % 3600) / 60)}m`;
};
const ROW = 36;
const length = (n: number) => (Number.isFinite(n) ? Math.max(0, n) : 0);

const STEPS = [0.1, 0.2, 0.5, 1, 2, 5, 10, 15, 30, 60, 120, 300, 600, 1200, 1800, 3600, 7200, 14400, 43200, 86400];
/** A round range that holds `ms`, cut into at most `most` steps: the axis trace-waterfall uses. */
function axis(ms: number, most = 5) {
  const step = (STEPS.find((s) => ms <= s * 1000 * most) ?? Math.ceil(ms / most / 864e5) * 86400) * 1000;
  const count = Math.max(1, Math.ceil(ms / step));
  return { range: step * count, ticks: Array.from({ length: count + 1 }, (_, i) => i * step) };
}

const Grid = ({ at, keys, now }: { at: string[]; keys: number[]; now?: string }) => (
  <span className="ami-versus__grid" aria-hidden="true">
    {at.map((left, i) => <i key={keys[i]} style={{ left }} suppressHydrationWarning />)}
    {now !== undefined && <i data-now="" style={{ left: now }} suppressHydrationWarning />}
  </span>
);

type Row = { step: PlanStep; state: "done" | "running" | "queued"; planStart: number; planEnd: number; start: number; end: number; deps: string[] };

/** Planned and expected times. A step waits for its deps; loops are cut where they close. */
function work(steps: PlanStep[], now: number) {
  const byId = new Map(steps.map((s) => [s.id, s]));
  const rows = new Map<string, Row>();
  const busy = new Set<string>();
  const visit = (step: PlanStep): Row => {
    const known = rows.get(step.id);
    if (known) return known;
    busy.add(step.id);
    const before = (step.deps ?? []).flatMap((d) => (byId.has(d) && !busy.has(d) ? visit(byId.get(d)!) : []));
    busy.delete(step.id);
    const plan = length(step.plan);
    const planStart = Math.max(0, ...before.map((r) => r.planEnd));
    const state = step.start === undefined ? "queued" : step.end === undefined ? "running" : "done";
    const start = step.start ?? Math.max(now, ...before.map((r) => r.end));
    const end = state === "done" ? Math.max(start, step.end!) : state === "running" ? Math.max(now, start + plan) : start + plan;
    const row: Row = { step, state, planStart, planEnd: planStart + plan, start, end, deps: before.map((r) => r.step.id) };
    rows.set(step.id, row);
    return row;
  };
  return [...byId.values()].map(visit);
}

export function PlanVsActual({ steps, now = 0, task, formatTime = stamp, title = "Plan vs actual", className }: PlanVsActualProps) {
  const root = React.useRef<HTMLElement>(null);
  const [active, setActive] = React.useState<string | null>(null);
  useSeen(root);
  const width = useWidth(root) || 720;
  const narrow = width < 560;
  const plot = Math.max(60, width - 334);

  const rows = work(steps, length(now));
  const planned = Math.max(0, ...rows.map((r) => r.planEnd));
  const expected = Math.max(0, ...rows.map((r) => r.end));
  const over = rows.length > 0 && rows.every((r) => r.state === "done");
  const late = expected - planned;
  const { range, ticks } = axis(Math.max(1000, planned, expected, now), narrow ? 3 : 6);
  const pct = (ms: number) => `${(Math.min(Math.max(ms, 0), range) / range) * 100}%`;
  const box = (from: number, to: number) => ({ left: pct(from), width: `calc(${pct(to)} - ${pct(from)})` });

  const titles = (ids: string[]) => ids.map((id) => rows.find((r) => r.step.id === id)?.step.title).join(", ");
  const after = (id: string) => rows.filter((r) => r.deps.includes(id)).map((r) => r.step.id);
  const chosen = rows.find((r) => r.step.id === active);
  const near = chosen ? [...chosen.deps, ...after(chosen.step.id)] : [];
  const drift = (r: Row) => {
    const plan = r.planEnd - r.planStart;
    const took = r.state === "running" ? now - r.start : r.end - r.start;
    const by = Math.round((took - plan) / 1000);
    if (r.state === "queued" || (r.state === "running" && by <= 0) || by === 0) return null;
    return { by, text: `${by > 0 ? "+" : "−"}${gap(took - plan)}` };
  };
  const say = (r: Row) => {
    const plan = `planned ${formatTime(r.planEnd - r.planStart)}`;
    if (r.state === "queued") return `waiting, expected to start at ${formatTime(r.start)}, ${plan}`;
    if (r.state === "running") return `running for ${formatTime(now - r.start)}, ${plan}`;
    return `done in ${formatTime(r.end - r.start)}, ${plan}`;
  };

  return (
    <section ref={root} className={cx("ami ami-panel ami-versus", className)} aria-label={title} data-narrow={narrow || undefined}>
      <Base />
      <MotionStyle />
      <PanelStyle />
      <style href="ami-versus-2" precedence="ami">{css}</style>
      <header className="ami-head">
        <h3>{title}</h3>
        {task && !narrow && <span>{task}</span>}
        {rows.length > 0 && (
          <div className="ami-head__end ami-versus__finish">
            <b key={late > 499 ? "late" : late < -499 ? "early" : "on"} className="ami-swap" data-late={late > 499 || undefined}>{Math.abs(late) < 500 ? "On plan" : `${gap(late)} ${late > 0 ? "behind" : "ahead"}`}</b>
            <span>{over ? "Finished" : "Finishes"} <Roll text={formatTime(expected)} /></span><span>Planned {formatTime(planned)}</span>
          </div>
        )}
      </header>
      {rows.length ? (
        <>
          <div className="ami-versus__axis" aria-hidden="true">
            <div>{ticks.map((t) => <span key={t} style={{ left: pct(t) }}>{formatTime(t)}</span>)}</div>
          </div>
          <div className="ami-versus__body">
            <ul>
              {rows.map((r, i) => {
                const { step } = r;
                const late = { "--i": i * 2 } as React.CSSProperties;
                const off = drift(r);
                const due = r.start + r.planEnd - r.planStart;
                const reach = r.state === "running" ? Math.max(r.start, now) : r.end;
                return (
                  <li
                    key={step.id} className="ami-in" style={{ "--i": i } as React.CSSProperties} tabIndex={0} data-on={active === step.id || undefined} data-near={near.includes(step.id) || undefined}
                    onFocus={() => setActive(step.id)} onBlur={() => setActive(null)} onPointerEnter={() => setActive(step.id)} onPointerLeave={() => setActive(null)}
                  >
                    <div className="ami-versus__name">
                      <Mark state={r.state} />
                      {step.icon && <span className="ami-versus__icon" aria-hidden="true">{step.icon}</span>}
                      <b title={step.title}>{step.title}</b>
                      <span className="ami-sr">, {say(r)}{r.deps.length > 0 && `, waits for ${titles(r.deps)}`}</span>
                    </div>
                    <div className="ami-versus__nums">
                      {off && <span data-late={off.by > 0 || undefined}><span className="ami-sr">{off.by > 0 ? "Over plan: " : "Under plan: "}</span>{off.text}</span>}
                      <span aria-hidden="true" data-waiting={r.state === "queued" || undefined}>{r.state === "queued" ? `at ${formatTime(r.start)}` : formatTime(reach - r.start)}</span>
                    </div>
                    <div className="ami-versus__lane" aria-hidden="true">
                      <Grid keys={ticks} at={ticks.map(pct)} now={over ? undefined : pct(now)} />
                      <i className="ami-versus__ghost ami-wipe" style={{ ...box(r.planStart, r.planEnd), "--i": i * 0.6 } as React.CSSProperties} />
                      {r.state === "queued"
                        ? <i className="ami-versus__next ami-grow-x" style={{ ...box(r.start, r.end), ...late }} />
                        : <i className="ami-versus__bar ami-grow-x" data-live={r.state === "running" || undefined} style={{ ...box(r.start, Math.min(reach, due)), ...late }} />}
                      {r.state !== "queued" && reach > due && <i className="ami-versus__bar ami-grow-x" data-over="" data-live={r.state === "running" || undefined} style={{ ...box(due, reach), "--i": i * 2 + 6 } as React.CSSProperties} />}
                    </div>
                  </li>
                );
              })}
            </ul>
            {chosen && !narrow && (
              <svg key={chosen.step.id} className="ami-versus__links" aria-hidden="true" width={plot} height={rows.length * ROW}>
                {near.map((other) => {
                  const [a, b] = chosen.deps.includes(other) ? [other, chosen.step.id] : [chosen.step.id, other];
                  const [i, j] = [a, b].map((id) => rows.findIndex((r) => r.step.id === id));
                  const [x1, x2] = [(rows[i].end / range) * plot, (rows[j].start / range) * plot + 5];
                  const [y1, y2] = [i * ROW + ROW / 2, j * ROW + ROW / 2];
                  const dir = y2 > y1 ? 1 : -1;
                  return (
                    <g key={other}>
                      <path className="ami-draw" pathLength={1} d={`M${Math.max(1, x1 - 4)} ${y1 + dir * 6}V${y2 - dir * 16}H${x2}V${y2 - dir * 11}`} />
                      <path className="ami-versus__tip" d={`M${x2 - 3} ${y2 - dir * 11}h6L${x2} ${y2 - dir * 6}z`} />
                    </g>
                  );
                })}
              </svg>
            )}
            <div className="ami-versus__lines" aria-hidden="true">
              {late > 499 && <i data-late="" style={box(planned, expected)} />}
              <i data-line="plan" style={{ left: pct(planned) }} />
              <i data-line="real" style={{ left: pct(expected) }} />
            </div>
          </div>
          <footer className="ami-versus__foot" aria-hidden="true">
            {chosen ? (
              <><b key={chosen.step.id} className="ami-swap">{chosen.step.title}</b><span>{chosen.deps.length ? `Waits for ${titles(chosen.deps)}` : "Waits for nothing"}</span>{after(chosen.step.id).length > 0 && <span>Holds up {titles(after(chosen.step.id))}</span>}</>
            ) : (
              <><span data-key="plan">Planned</span><span data-key="bar">Actual</span><span data-key="over">Over plan</span><span data-key="next">Expected</span></>
            )}
          </footer>
        </>
      ) : <p className="ami-versus__empty">Steps show up here once the agent has a plan.</p>}
    </section>
  );
}

const css = `
.ami-versus { --left: 300px; --end: 34px; --nums: 104px; position: relative; }
.ami-versus[data-narrow] { --left: 28px; --end: 28px; }
.ami-versus__finish { gap: 2px 14px; padding-right: 6px; }
.ami-versus__finish span { color: var(--muted); }
.ami-versus__finish b { font-weight: 600; }
.ami-versus b[data-late], .ami-versus__nums [data-late] { color: var(--warn); }
.ami-versus__axis { position: relative; height: 24px; border-bottom: 1px solid var(--line); }
.ami-versus__axis > div { position: absolute; inset: 0 var(--end) 0 var(--left); }
.ami-versus__axis span { transition: left 320ms var(--ease); position: absolute; bottom: 4px; transform: translateX(-50%); color: var(--muted); font-size: 12px; line-height: 16px; white-space: nowrap; }
.ami-versus__grid { position: absolute; inset: 0; pointer-events: none; }
.ami-versus__grid i { position: absolute; top: 0; bottom: 0; border-left: 1px solid var(--line); transition: left 320ms var(--ease); }
.ami-versus__grid i[data-now] { border-left: 1px dashed var(--accent); transition: left 250ms linear; }
.ami-versus__body { position: relative; }
.ami-versus li { display: grid; grid-template-columns: calc(var(--left) - var(--nums)) var(--nums) minmax(0, 1fr); align-items: center; height: 36px; padding-right: var(--end); }
.ami-versus li:is([data-on], [data-near]) { background: var(--bg); }
.ami-versus li:focus-visible { outline-offset: -2px; border-radius: 4px; }
.ami-versus__name { display: flex; align-items: center; gap: 10px; min-width: 0; padding-left: 16px; white-space: nowrap; }
.ami-versus__name b { font-weight: 500; overflow: hidden; text-overflow: ellipsis; }
.ami-versus__icon { flex: none; display: grid; width: 14px; height: 14px; }
.ami-versus__icon > :is(svg, img) { width: 100%; height: 100%; }
.ami-versus__nums { display: flex; justify-content: flex-end; gap: 10px; padding-right: 18px; font-size: 12px; white-space: nowrap; }
.ami-versus__nums > span:first-child:not(:last-child):not([data-late]), .ami-versus__nums [data-waiting] { color: var(--muted); }
.ami-versus__lane { position: relative; align-self: stretch; min-width: 0; }
.ami-versus__lane > i { position: absolute; top: 50%; min-width: 3px; border-radius: 2px; transition: left 320ms var(--ease), width 250ms linear; }
.ami-versus__ghost { height: 20px; margin-top: -10px; border: 1px dashed var(--c, var(--muted)); }
.ami-versus__bar { height: 10px; margin-top: -5px; background: var(--ink); }
.ami-versus__bar[data-live] { background: var(--accent); }
.ami-versus__bar[data-over] { border-radius: 0 2px 2px 0 !important; background: var(--warn); }
.ami-versus__next { height: 10px; margin-top: -5px; background: var(--strong); }
.ami-versus__lines { position: absolute; inset: 0 var(--end) 0 var(--left); pointer-events: none; }
.ami-versus__lines i { position: absolute; top: 0; bottom: 0; transition: left 320ms var(--ease); }
.ami-versus__lines [data-line] { border-left: 1px solid var(--ink); }
.ami-versus__lines [data-line="plan"] { border-left: 1px dashed var(--muted); }
.ami-versus__lines [data-late] { background: color-mix(in srgb, var(--warn) 9%, transparent); }
.ami-versus__foot { display: flex; flex-wrap: wrap; align-items: center; gap: 2px 18px; min-height: 40px; padding: 9px 16px; border-top: 1px solid var(--line); color: var(--muted); font-size: 12px; line-height: 20px; }
.ami-versus__foot b { color: var(--ink); font-weight: 500; }
.ami-versus__foot [data-key]::before { content: ""; display: inline-block; width: 14px; height: 8px; margin-right: 7px; border-radius: 2px; background: var(--ink); }
.ami-versus__foot [data-key="plan"]::before { border: 1px dashed var(--muted); background: none; }
.ami-versus__foot [data-key="over"]::before { background: var(--warn); }
.ami-versus__foot [data-key="next"]::before { background: var(--strong); }
.ami-versus__empty { padding: 20px 16px; color: var(--muted); }
.ami-versus[data-narrow] li { grid-template-columns: minmax(0, 1fr) auto; height: 58px; padding: 6px 0 0; }
.ami-versus[data-narrow] .ami-versus__name { padding-left: 14px; }
.ami-versus[data-narrow] .ami-versus__nums { padding-right: 14px; }
.ami-versus[data-narrow] .ami-versus__lane { grid-column: 1 / -1; height: 28px; margin: 0 28px; }
.ami-versus[data-narrow] .ami-versus__lines { display: none; }
.ami-versus[data-narrow] .ami-versus__finish { margin-left: 0; }
.ami-versus[data-narrow] .ami-versus__foot { min-height: 62px; align-content: center; }
.ami-versus__bar[data-live] { transition: left 320ms var(--ease), width 250ms linear; }
.ami-versus__bar[data-live]:last-child { overflow: hidden; }
.ami-versus__bar[data-live]:last-child::after { content: ""; position: absolute; inset: 0; background: linear-gradient(90deg, transparent, var(--surface), transparent); opacity: 0.6; animation: ami-sheen 1.6s ease-in-out infinite; }
.ami-versus__links { position: absolute; z-index: 1; top: 0; left: var(--left); overflow: visible; pointer-events: none; fill: none; stroke: var(--ink); }
.ami-versus__links .ami-draw { animation-duration: 420ms; }
.ami-versus__links .ami-versus__tip { fill: var(--ink); stroke: none; animation: ami-versus-tip 160ms 300ms backwards; }
@keyframes ami-versus-tip { from { opacity: 0; } }
@media (prefers-reduced-motion: reduce) { .ami-versus__bar[data-live]::after { content: none !important; } }
`;
