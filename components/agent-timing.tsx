"use client";

import * as React from "react";

/*
 * Agent Timing: a run as a timing diagram. Each agent has a signal line that steps up while it
 * thinks and higher while it calls a tool; hand-offs drop straight between the lines.
 * Self-contained; MIT, amami-ui.
 */

export type TimingState = "thinking" | "tool" | "waiting";

export type TimingParticipant = { id: string; name: string; kind?: "person" | "agent" };

/** All times in seconds from the start of the run */
export type TimingSegment = {
  who: string;
  state: TimingState;
  start: number;
  /** Left out while it runs */
  end?: number;
  label?: string;
  id?: string;
};

export type TimingHandoff = { from: string; to: string; at: number; label?: string; id?: string };

export type AgentTimingProps = {
  participants: TimingParticipant[];
  segments: TimingSegment[];
  handoffs?: TimingHandoff[];
  /** Seconds since the run started; leave it out for a finished run */
  now?: number;
  /** Seconds the axis shows; the run's length by default */
  duration?: number;
  title?: string;
  className?: string;
};

/* amami:shared core duration width panel motion seen tick */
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

const tick = (ms: number) => {
  const s = +(ms / 1000).toFixed(1);
  return s < 60 ? `${s}s` : s < 3600 ? `${Math.floor(s / 60)}m${s % 60 ? ` ${s % 60}s` : ""}` : `${+(s / 3600).toFixed(1)}h`;
};
/* amami:end */

const STATES: Record<TimingState, string> = { thinking: "Thinking", tool: "Tool call", waiting: "Waiting" };
const ROW = 60;
const FLOOR = 50;
const LEVEL: Record<TimingState, number> = { thinking: 30, waiting: 30, tool: 10 };

const STEPS = [0.1, 0.2, 0.5, 1, 2, 5, 10, 15, 30, 60, 120, 300, 600, 1200, 1800, 3600, 7200, 14400, 43200, 86400];
/** A round range that holds `ms`, cut into at most `most` steps: the axis trace-waterfall uses. */
function axis(ms: number, most = 5) {
  const step = (STEPS.find((s) => ms <= s * 1000 * most) ?? Math.ceil(ms / most / 864e5) * 86400) * 1000;
  const count = Math.max(1, Math.ceil(ms / step));
  return { range: step * count, ticks: Array.from({ length: count + 1 }, (_, i) => i * step) };
}
const Grid = ({ at, keys, now }: { at: string[]; keys: number[]; now?: string }) => (
  <span className="ami-timing__grid" aria-hidden="true">
    {at.map((left, i) => <i key={keys[i]} style={{ left }} suppressHydrationWarning />)}
    {now !== undefined && <i data-now="" style={{ left: now }} suppressHydrationWarning />}
  </span>
);

const stamp = (s: number) => `${Math.floor(Math.max(0, s) / 60)}:${String(Math.floor(Math.max(0, s) % 60)).padStart(2, "0")}`;

type Step = TimingSegment & { key: string; from: number; to: number; live: boolean };

export function AgentTiming({
  participants, segments, handoffs = [], now, duration, title = "Agent timing", className,
}: AgentTimingProps) {
  const root = React.useRef<HTMLElement>(null);
  const nodes = React.useRef(new Map<string, HTMLButtonElement>());
  const [entry, setEntry] = React.useState<string | null>(null);
  const [focused, setFocused] = React.useState<string | null>(null);
  const [hovered, setHovered] = React.useState<string | null>(null);
  useSeen(root);
  const width = useWidth(root) || 720;
  const narrow = width < 560;
  const plot = Math.max(60, width - (narrow ? 56 : 194));
  const head = narrow ? 24 : 0;

  const last = Math.max(0, ...segments.map((s) => s.end ?? s.start), ...handoffs.map((h) => h.at));
  const time = now ?? last;
  const { range, ticks } = axis(Math.max(1, duration ?? Math.max(last, time)) * 1000, narrow ? 4 : 8);
  const x = (s: number) => (Math.min(Math.max(s * 1000, 0), range) / range) * plot;

  const rows = participants.map((who) => {
    let cursor = 0;
    const steps = segments
      .filter((s) => s.who === who.id && s.start <= time)
      .sort((a, b) => a.start - b.start)
      .map((s): Step => {
        const live = s.end === undefined || s.end > time;
        const from = Math.max(cursor, s.start);
        cursor = Math.max(from, live ? time : s.end!);
        return { ...s, key: s.id ?? `${s.who}-${s.start}`, from, to: cursor, live: live && now !== undefined };
      });
    return { who, steps };
  });
  const all = rows.flatMap((r) => r.steps);
  const passed = handoffs.filter((h) => h.at <= time && h.from !== h.to);
  const rowOf = (id: string) => participants.findIndex((p) => p.id === id);
  const floor = (row: number) => row * (ROW + head) + head + FLOOR;
  const nameOf = (id: string) => participants.find((p) => p.id === id)?.name ?? id;

  const waiting = all.find((s) => s.live && s.state === "waiting");
  const stop = all.some((s) => s.key === entry) ? entry : all[0]?.key;
  const shown = all.find((s) => s.key === (hovered ?? focused));
  const words = (s: Step) => [nameOf(s.who), STATES[s.state].toLowerCase(), s.label, `from ${stamp(s.start)} for ${formatDuration((s.to - s.from) * 1000)}`].filter(Boolean).join(", ");

  const go = (step?: Step) => {
    if (step) nodes.current.get(step.key)?.focus();
  };
  const onKeyDown = (e: React.KeyboardEvent, row: number, step: Step) => {
    const mine = rows[row].steps;
    const at = mine.indexOf(step);
    const vertical = (dir: 1 | -1) => {
      let r = row + dir;
      while (rows[r] && !rows[r].steps.length) r += dir;
      const mid = (step.from + step.to) / 2;
      const off = (s: Step) => Math.max(s.from - mid, mid - s.to, 0);
      return rows[r]?.steps.reduce((best, s) => (off(s) < off(best) ? s : best));
    };
    const keys: Record<string, () => void> = {
      ArrowRight: () => go(mine[at + 1]), ArrowLeft: () => go(mine[at - 1]),
      ArrowDown: () => go(vertical(1)), ArrowUp: () => go(vertical(-1)),
      Home: () => go(mine[0]), End: () => go(mine[mine.length - 1]), Escape: () => { setFocused(null); setHovered(null); },
    };
    if (!keys[e.key] || e.metaKey || e.ctrlKey || e.altKey) return;
    e.preventDefault();
    keys[e.key]();
  };

  return (
    <section ref={root} className={cx("ami ami-panel ami-timing", className)} aria-label={title} data-narrow={narrow || undefined}>
      <Base />
      <MotionStyle />
      <PanelStyle />
      <style href="ami-timing-2" precedence="ami">{css}</style>
      <header className="ami-head">
        <h3>{title}</h3>
        <span role="status" data-waiting={!!waiting || undefined}>
          {waiting ? waiting.label ?? "Waiting on you" : now === undefined ? "Finished" : "Running"}
        </span>
        <span className="ami-timing__clock">{stamp(time)}</span>
      </header>
      {participants.length ? (
        <>
          <div className="ami-timing__axis" aria-hidden="true">
            <div>{ticks.map((t) => <span key={t} style={{ left: `${(t / range) * 100}%` }}>{tick(t)}</span>)}</div>
          </div>
          <div className="ami-timing__body">
            <svg className="ami-timing__links" aria-hidden="true" width={plot} height={participants.length * (ROW + head)}>
              {passed.map((h, i) => {
                const [a, b] = [rowOf(h.from), rowOf(h.to)];
                if (a < 0 || b < 0) return null;
                const down = b > a ? 1 : -1;
                const at = x(h.at);
                const end = floor(b);
                return (
                  <g key={h.id ?? i} style={{ "--i": Math.round((at / plot) * 10) } as React.CSSProperties}>
                    <path className="ami-draw" pathLength={1} d={`M${at} ${floor(a)}V${end}`} />
                    <path data-head="" className="ami-timing__land" d={`M${at - 3.5} ${end - down * 6}L${at} ${end}L${at + 3.5} ${end - down * 6}z`} />
                    <circle cx={at} cy={floor(a)} r="2.5" />
                  </g>
                );
              })}
            </svg>
            {rows.map(({ who, steps }, row) => {
              const current = steps.find((s) => s.live);
              return (
                <div key={who.id} className="ami-timing__row" role="group" aria-label={who.name}>
                  <div className="ami-timing__name">
                    <b title={who.name}>{who.name}</b>
                    <span data-state={current?.state} key={current?.key ?? "idle"} className="ami-swap">{current ? STATES[current.state] : now === undefined || who.kind === "person" ? "" : "Idle"}</span>
                  </div>
                  <div className="ami-timing__track">
                    <Grid keys={ticks} at={ticks.map((t) => `${(t / range) * 100}%`)} now={now === undefined ? undefined : `${x(time) / plot * 100}%`} />
                    <i className="ami-timing__floor" style={{ width: `${(x(time) / plot) * 100}%` }} />
                    {steps.map((s) => {
                      const w = Math.max(3, x(s.to) - x(s.from) + 1);
                      return (
                        <button
                          key={s.key} type="button" className="ami-timing__step" data-state={s.state} data-live={s.live || undefined}
                          ref={(n) => { if (n) nodes.current.set(s.key, n); else nodes.current.delete(s.key); }}
                          style={{ left: `${(x(s.from) / plot) * 100}%`, width: `max(3px, calc(${((x(s.to) - x(s.from)) / plot) * 100}% + 1px))`, top: LEVEL[s.state], height: FLOOR - LEVEL[s.state], "--i": Math.round((x(s.from) / plot) * 10) } as React.CSSProperties}
                          tabIndex={stop === s.key ? 0 : -1} aria-label={words(s)}
                          onFocus={() => { setEntry(s.key); setFocused(s.key); }} onBlur={() => setFocused(null)}
                          onPointerEnter={() => setHovered(s.key)} onPointerLeave={() => setHovered(null)}
                          onKeyDown={(e) => onKeyDown(e, row, s)}
                        >
                          {w > 46 && <span>{s.label ?? STATES[s.state]}</span>}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
          <footer className="ami-timing__foot" aria-hidden="true">
            {shown ? (
              <>
                <b key={shown.key} className="ami-swap">{shown.label ?? STATES[shown.state]}</b>
                <span>{nameOf(shown.who)}</span><span>{STATES[shown.state]}</span>
                <span>From {stamp(shown.from)}, {formatDuration((shown.to - shown.from) * 1000)}{shown.live && " so far"}</span>
              </>
            ) : (
              <><span data-key="tool">Tool call</span><span data-key="thinking">Thinking</span><span data-key="waiting">Waiting</span><span data-key="handoff">Handoff</span></>
            )}
          </footer>
          <ul className="ami-sr" aria-label="Handoffs">
            {passed.map((h, i) => <li key={h.id ?? i}>{nameOf(h.from)} to {nameOf(h.to)} at {stamp(h.at)}{h.label && `: ${h.label}`}</li>)}
          </ul>
        </>
      ) : <p className="ami-timing__empty">Agents get a line here when the run starts.</p>}
    </section>
  );
}

const css = `
.ami-timing { --left: 160px; --end: 34px; position: relative; }
.ami-timing[data-narrow] { --left: 28px; --end: 28px; }
.ami-timing [data-waiting] { color: var(--warn); }
.ami-timing .ami-timing__clock { margin-left: auto; padding-right: 6px; color: var(--ink); }
.ami-timing__axis { position: relative; height: 24px; border-bottom: 1px solid var(--line); }
.ami-timing__axis > div { position: absolute; inset: 0 var(--end) 0 var(--left); }
.ami-timing__axis span { transition: left 320ms var(--ease); position: absolute; bottom: 4px; transform: translateX(-50%); color: var(--muted); font-size: 12px; line-height: 16px; white-space: nowrap; }
.ami-timing__grid { position: absolute; inset: 0; pointer-events: none; }
.ami-timing__grid i { position: absolute; top: 0; bottom: 0; border-left: 1px solid var(--line); transition: left 320ms var(--ease); }
.ami-timing__grid i[data-now] { border-left: 1px dashed var(--accent); transition: left 250ms linear; }
.ami-timing__body { position: relative; padding-bottom: 6px; }
.ami-timing__row { display: grid; grid-template-columns: var(--left) minmax(0, 1fr); padding-right: var(--end); }
.ami-timing__name { align-self: end; padding: 0 12px 2px 16px; line-height: 18px; white-space: nowrap; }
.ami-timing__name > * { display: block; overflow: hidden; text-overflow: ellipsis; }
.ami-timing__name b { font-weight: 500; }
.ami-timing__name span { min-height: 18px; color: var(--muted); font-size: 12px; }
.ami-timing__name [data-state="waiting"] { color: var(--warn); }
.ami-timing__track { position: relative; height: ${ROW}px; }
.ami-timing__floor { transition: width 250ms linear; position: absolute; left: 0; top: ${FLOOR - 1}px; border-top: 1px solid var(--strong); }
.ami-timing__step { animation: ami-timing-rise 420ms var(--ease) calc(var(--i, 0) * 70ms) backwards; position: absolute; z-index: 1; display: flex; padding: 0 0 0 5px; border: solid var(--ink); border-width: 1.5px 1px 0; border-radius: 0; background: var(--fill); font-size: 12px; line-height: 17px; text-align: left; white-space: nowrap; cursor: default; }
.ami-timing__step > span { min-width: 0; overflow: hidden; text-overflow: ellipsis; }
.ami-timing__step:hover { background: color-mix(in srgb, var(--ink) 14%, var(--surface)); }
.ami-timing__step[data-live] { border-color: var(--accent); border-right-style: dashed; background: color-mix(in srgb, var(--accent) 9%, var(--surface)); }
.ami-timing__step[data-state="waiting"] { border-color: var(--warn); border-style: dashed; background: color-mix(in srgb, var(--warn) 9%, var(--surface)); }
.ami-timing__links { position: absolute; top: 0; left: var(--left); overflow: visible; pointer-events: none; fill: none; stroke: var(--muted); }
.ami-timing__links :is(circle, [data-head]) { fill: var(--muted); stroke: none; }
.ami-timing__foot { display: flex; flex-wrap: wrap; align-items: center; gap: 2px 16px; min-height: 40px; padding: 9px 16px; border-top: 1px solid var(--line); color: var(--muted); font-size: 12px; line-height: 20px; }
.ami-timing__foot b { color: var(--ink); font-size: 14px; font-weight: 500; }
.ami-timing__foot [data-key]::before { content: ""; display: inline-block; width: 12px; height: 11px; margin-right: 7px; border: solid var(--ink); border-width: 1.5px 1px 0; background: var(--fill); vertical-align: -1px; }
.ami-timing__foot [data-key="thinking"]::before { height: 5px; }
.ami-timing__foot [data-key="waiting"]::before { height: 5px; border-color: var(--warn); border-style: dashed; }
.ami-timing__foot [data-key="handoff"]::before { width: 1px; height: 12px; border: 0; background: var(--muted); }
.ami-timing__empty { padding: 20px 16px; color: var(--muted); }
.ami-timing[data-narrow] .ami-timing__row { grid-template-columns: minmax(0, 1fr); padding: 0 var(--end); }
.ami-timing[data-narrow] .ami-timing__name { display: flex; align-items: end; justify-content: space-between; gap: 10px; height: 24px; margin: 0 -14px; padding: 0; }
.ami-timing[data-narrow] .ami-timing__name > * { position: relative; background: var(--surface); }
.ami-timing[data-narrow] .ami-timing__foot { min-height: 62px; align-content: center; }
/* A step glides up from the line to its level */
[data-unseen] :is(.ami-timing__step, .ami-timing__land) { animation-play-state: paused; }
.ami-timing__step > span { overflow: clip; }
.ami-timing__step[data-live] { transition: width 250ms linear; }
.ami-timing__step[data-live]::after { content: ""; position: absolute; top: -4px; right: -3px; width: 6px; height: 6px; border-radius: 50%; background: var(--accent); animation: ami-timing-ping 1.6s ease-out infinite; --ping: var(--accent); }
.ami-timing__step[data-live][data-state="waiting"]::after { background: var(--warn); --ping: var(--warn); }
.ami-timing__land { animation: ami-timing-land 200ms calc(var(--i, 0) * 70ms + 500ms) backwards; }
@keyframes ami-timing-rise { from { top: ${FLOOR}px; height: 0; border-top-color: transparent; color: transparent; } }
@keyframes ami-timing-land { from { opacity: 0; } }
@keyframes ami-timing-ping { from { box-shadow: 0 0 0 0 color-mix(in srgb, var(--ping) 50%, transparent); } 70%, to { box-shadow: 0 0 0 6px transparent; } }
`;
