"use client";

import * as React from "react";

/*
 * Run Window: the hours an agent may work, as a block you slide along a ruler. Drag it or its
 * ends, or use the arrow keys; a thin line is now. MIT, amami-ui.
 */

export type RunWindowProps = {
  /** The ruler, in minutes from midnight. It may run past 1440 */
  range: [number, number];
  start: number;
  end: number;
  now?: number;
  /** Makes the window movable */
  onChange?: (start: number, end: number) => void;
  /** Minutes it snaps to */
  step?: number;
  agent?: { id?: string; name: string; logo?: React.ReactNode };
  /** What runs */
  label?: string;
  title?: string;
  actionLabel?: string;
  onAction?: () => void;
  className?: string;
};

/* amami:shared core mark width panel face motion seen */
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

const faceCss = `
.ami-face { flex: none; display: inline-grid; place-items: center; width: 26px; height: 26px; border: 1px solid var(--line); border-radius: 50%; background: var(--surface); color: var(--ink); font-size: 12px; font-weight: 600; line-height: 1; overflow: hidden; }
.ami-face > :is(svg, img) { width: 60%; height: 60%; }
`;

/** A round avatar: the given logo, or the name's first letter. Decorative; put the name beside it. */
function Face({ name, logo }: { name: string; logo?: React.ReactNode }) {
  return (
    <span className="ami-face" aria-hidden="true">
      <style href="ami-face-1" precedence="ami-base">{faceCss}</style>
      {logo ?? (Array.from(name.trim())[0] ?? "?").toUpperCase()}
    </span>
  );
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
/* amami:end */

const TICKS = [5, 15, 30, 60, 120, 180, 360, 720, 1440];
const clock = (m: number) => {
  const t = ((Math.round(m) % 1440) + 1440) % 1440;
  return `${`${Math.floor(t / 60)}`.padStart(2, "0")}:${`${t % 60}`.padStart(2, "0")}`;
};
const length = (m: number) => {
  const t = Math.max(0, Math.round(m));
  const rest = t % 60;
  return t < 60 ? `${t}m` : `${Math.floor(t / 60)}h${rest ? ` ${rest}m` : ""}`;
};
type Part = "window" | "start" | "end";

export function RunWindow({
  range, start, end, now, onChange, step = 5, agent, label = "Run", title = "Run window", actionLabel = "Open", onAction, className,
}: RunWindowProps) {
  const track = React.useRef<HTMLDivElement>(null);
  const width = useWidth(track);
  const root = React.useRef<HTMLElement>(null);
  useSeen(root);
  const drag = React.useRef<{ part: Part; x: number; from: number; to: number } | null>(null);
  const [held, setHeld] = React.useState(false);

  const by = step > 0 ? step : 5;
  const low = Number.isFinite(range[0]) ? range[0] : 0;
  const high = Math.max(low + by * 2, Number.isFinite(range[1]) ? range[1] : low);
  const span = high - low;
  const least = by * 2;
  const clamp = (n: number, a: number, b: number) => Math.min(b, Math.max(a, Number.isFinite(n) ? n : a));
  const from = clamp(start, low, high - least);
  const to = clamp(end, from + least, high);
  const pct = (m: number) => ((m - low) / span) * 100;

  const move = (part: Part, a: number, b: number, minutes: number) => {
    const snap = (n: number) => Math.round(n / by) * by;
    let next: [number, number];
    if (part === "window") {
      const s = clamp(snap(a + minutes), low, high - (b - a));
      next = [s, s + b - a];
    } else if (part === "start") next = [clamp(snap(a + minutes), low, b - least), b];
    else next = [a, clamp(snap(b + minutes), a + least, high)];
    if (next[0] !== from || next[1] !== to) onChange?.(...next);
  };

  const slider = (part: Part) => {
    const words = { window: `${label} window`, start: "Starts", end: "Ends" }[part];
    return {
      role: "slider", tabIndex: 0, "aria-label": words, "aria-orientation": "horizontal" as const, "aria-disabled": !onChange || undefined,
      "aria-valuemin": part === "end" ? from + least : low,
      "aria-valuemax": part === "end" ? high : part === "start" ? to - least : high - (to - from),
      "aria-valuenow": part === "end" ? to : from,
      "aria-valuetext": part === "window" ? `${clock(from)} to ${clock(to)}` : clock(part === "start" ? from : to),
      ...(onChange && {
        onKeyDown: (e: React.KeyboardEvent) => {
          const sign = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key];
          if (!sign && e.key !== "Home" && e.key !== "End") return;
          e.preventDefault();
          move(part, from, to, sign ? sign * (e.shiftKey ? Math.max(30, by) : by) : e.key === "Home" ? -span : span);
        },
        onPointerDown: (e: React.PointerEvent) => {
          if (e.button !== 0) return;
          e.currentTarget.setPointerCapture?.(e.pointerId);
          drag.current = { part, x: e.clientX, from, to };
          setHeld(true);
        },
        onPointerMove: (e: React.PointerEvent) => {
          const d = drag.current;
          const px = track.current?.clientWidth;
          if (d && px) move(d.part, d.from, d.to, ((e.clientX - d.x) / px) * span);
        },
        onPointerUp: () => { drag.current = null; setHeld(false); },
        onPointerCancel: () => { drag.current = null; setHeld(false); },
      }),
    };
  };

  const px = width || 600;
  const every = TICKS.find((t) => (t / span) * px >= 54) ?? TICKS[TICKS.length - 1];
  const ticks: number[] = [];
  for (let t = Math.ceil(low / every) * every; t <= high && ticks.length < 60; t += every) ticks.push(t);
  const blockPx = ((to - from) / span) * px;
  const joined = blockPx < 96;
  // The label for a narrow window leans inwards at the ends of the ruler
  const middle = Math.min(px - 44, Math.max(44, ((pct(from) + pct(to)) / 200) * px));
  const inside = now !== undefined && now >= from && now < to;
  const state = now === undefined ? null
    : now < from ? { mark: "queued" as const, text: `Starts in ${length(from - now)}` }
    : inside ? { mark: "running" as const, text: `Running, ${length(to - now)} left` }
    : { mark: "done" as const, text: `Ended at ${clock(to)}` };

  return (
    <section ref={root} className={cx("ami ami-panel ami-window", className)} aria-label={title}>
      <Base />
      <PanelStyle />
      <MotionStyle />
      <style href="ami-window-2" precedence="ami">{css}</style>
      <header className="ami-head">
        <h3>{title}</h3>
        {state && <span className="ami-window__state" role="status"><span key={state.mark} className="ami-window__state ami-swap"><Mark state={state.mark} />{state.text}</span></span>}
        {onAction && <span className="ami-head__end"><button type="button" className="ami-btn" onClick={onAction}>{actionLabel}</button></span>}
      </header>
      <div className="ami-window__body">
        <div ref={track} className="ami-window__track" data-held={held || undefined}>
          <div className="ami-window__times" aria-hidden="true">
            {joined ? <span style={{ left: `${(middle / px) * 100}%`, transform: "translateX(-50%)" }}>{clock(from)} to {clock(to)}</span> : (
              <>
                <span style={{ left: `${pct(from)}%` }}>{clock(from)}</span>
                <span style={{ right: `${100 - pct(to)}%` }}>{clock(to)}</span>
              </>
            )}
          </div>
          <div className="ami-window__lane ami-dots">
            {ticks.map((t) => <i key={t} style={{ left: `${pct(t)}%` }} />)}
            <div className="ami-window__block ami-wipe" data-movable={onChange ? "" : undefined} style={{ left: `${pct(from)}%`, width: `${pct(to) - pct(from)}%` }} {...slider("window")}>
              {inside && <span className="ami-window__past ami-sheen" style={{ width: `${((now - from) / (to - from)) * 100}%` }} />}
              {agent && blockPx > 60 && (
                <span className="ami-window__agent" data-late={inside && now - from < to - now ? "" : undefined}>
                  <Face name={agent.name} logo={agent.logo} />
                  {blockPx > 130 && <b>{agent.name}</b>}
                </span>
              )}
            </div>
            {onChange && <div className="ami-window__grip" style={{ left: `${pct(from)}%` }} {...slider("start")} />}
            {onChange && <div className="ami-window__grip" style={{ left: `${pct(to)}%` }} {...slider("end")} />}
            {now !== undefined && now >= low && now <= high && <span className="ami-window__now" style={{ left: `${pct(now)}%` }} />}
          </div>
          <div className="ami-window__ruler" aria-hidden="true">
            {ticks.map((t) => <span key={t} style={{ left: `${pct(t)}%` }}>{clock(t)}</span>)}
          </div>
        </div>
        <p><b>{label}</b><span>{length(to - from)}{onChange && ", drag to move"}</span></p>
      </div>
    </section>
  );
}

const css = `
.ami-window__state { display: inline-flex; align-items: center; gap: 7px; }
.ami-window__body { padding: 14px 24px 16px; }
.ami-window__times { position: relative; height: 24px; font-weight: 600; }
.ami-window__times span { position: absolute; white-space: nowrap; }
.ami-window__lane { position: relative; height: 56px; border-block: 1px solid var(--line); }
.ami-window__lane > i { position: absolute; top: 0; bottom: 0; border-left: 1px solid var(--line); }
.ami-window__block { position: absolute; top: 5px; bottom: 5px; display: flex; align-items: center; overflow: hidden; border: 1px solid var(--ink); border-radius: 8px; background: var(--surface); }
.ami-window__block[data-movable] { cursor: grab; touch-action: none; }
.ami-window__track[data-held] .ami-window__block { cursor: grabbing; }
.ami-window__track:not([data-held]) :is(.ami-window__block, .ami-window__grip) { transition: left 200ms var(--ease), width 200ms var(--ease); }
.ami-window__past { transition: width 900ms linear; position: absolute; inset: 0 auto 0 0; background: var(--fill); }
.ami-window__agent { position: relative; display: flex; align-items: center; gap: 8px; min-width: 0; padding: 0 16px; user-select: none; }
/* The name keeps clear of the line for now */
.ami-window__agent[data-late] { margin-left: auto; }
.ami-window__agent .ami-face { width: 22px; height: 22px; }
.ami-window__agent b { font-weight: 500; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ami-window__grip { position: absolute; z-index: 1; top: 5px; bottom: 5px; width: 20px; margin-left: -10px; border-radius: 6px; cursor: ew-resize; touch-action: none; }
.ami-window__grip::before { content: ""; position: absolute; left: 7px; top: 50%; width: 6px; height: 18px; margin-top: -9px; border: 1px solid var(--ink); border-radius: 3px; background: var(--surface); }
.ami-window__grip:hover::before { background: var(--ink); }
.ami-window__now { position: absolute; z-index: 1; top: -5px; bottom: -5px; width: 1px; background: var(--accent); pointer-events: none; }
.ami-window__now::before { content: ""; position: absolute; top: -3px; left: -2px; width: 5px; height: 5px; border-radius: 50%; background: var(--accent); }
.ami-window__ruler { position: relative; height: 26px; color: var(--muted); font-size: 12px; }
.ami-window__ruler span { position: absolute; top: 6px; transform: translateX(-50%); }
.ami-window__body > p { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 0 14px; margin-top: 10px; }
.ami-window__body > p b { font-weight: 500; }
.ami-window__body > p span { color: var(--muted); }
.ami-window__now { transition: left 900ms linear; }
.ami-window__block.ami-wipe { animation-duration: 600ms; }
.ami-window__past.ami-sheen::after { animation-duration: 2.6s; }
.ami-window__track:not([data-held]) .ami-window__times span { transition: left 200ms var(--ease), right 200ms var(--ease); }
`;
