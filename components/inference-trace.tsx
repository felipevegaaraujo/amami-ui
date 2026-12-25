"use client";

import * as React from "react";

/*
 * Inference Trace: one request to a local model on one time axis, from loading the weights to the
 * last token, with the wait for the first token marked. Self-contained; MIT, amami-ui.
 */

export type TraceStepKind = "load" | "tokenize" | "prefill" | "cache" | "decode" | "stream" | "other";

/** Times in ms from the request */
export type TraceStep = {
  id: string;
  label: string;
  detail?: string;
  kind?: TraceStepKind;
  start: number;
  /** Left out while it runs */
  end?: number;
};

export type InferenceTraceProps = {
  model: { name: string; detail?: string; icon?: React.ReactNode };
  steps: TraceStep[];
  /** Ms since the request; running steps reach up to it */
  now?: number;
  /** Length of the axis in ms, so it stays still while the request runs */
  span?: number;
  /** When the first token came, in ms */
  firstToken?: number;
  tokens?: number;
  /** Tokens per second */
  speed?: number;
  title?: string;
  className?: string;
};

/* amami:shared core mark series panel face motion seen */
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

// Six colours for telling things apart (agents, models, series). Fixed order, checked for
// colour-blind separation in both themes. Fills and lines only: text stays in --ink or --muted.
const seriesCss = `
.ami { --c1: #0070f3; --c2: #008573; --c3: #d98200; --c4: #eb367f; --c5: #7928ca; --c6: #5f8f00; --c0: #8f8f8f; }
:is(.dark, [data-theme="dark"]) .ami { --c1: #3291ff; --c2: #0f9482; --c3: #d98a1a; --c4: #eb367f; --c5: #9d5bd2; --c6: #7da32b; --c0: #7d7d7d; }
`;

function SeriesStyle() {
  return <style href="ami-series-2" precedence="ami-base">{seriesCss}</style>;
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

const DYE: Record<TraceStepKind, string> = {
  load: "var(--c3)", tokenize: "var(--c0)", prefill: "var(--c1)", cache: "color-mix(in srgb, var(--c1) 45%, var(--surface))",
  decode: "var(--c2)", stream: "color-mix(in srgb, var(--c2) 45%, var(--surface))", other: "var(--c0)",
};
const safe = (n: number | undefined) => (n !== undefined && Number.isFinite(n) ? Math.max(0, n) : undefined);
const STEPS = [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 2000, 5000, 10_000, 15_000, 30_000, 60_000, 120_000, 300_000, 600_000, 900_000, 1_800_000, 3_600_000];

function time(ms: number) {
  if (ms < 999.5) return `${Math.round(ms)} ms`;
  if (ms < 59_950) return `${+(ms / 1000).toFixed(ms < 9950 ? 2 : 1)} s`;
  const s = Math.round(ms / 1000);
  return s % 60 ? `${Math.floor(s / 60)} min ${s % 60} s` : `${s / 60} min`;
}

export function InferenceTrace({ model, steps, now, span, firstToken, tokens, speed, title = "Inference trace", className }: InferenceTraceProps) {
  const root = React.useRef<HTMLElement>(null);
  useSeen(root);
  const known = steps.filter((s, i) => steps.findIndex((x) => x.id === s.id) === i).map((s) => {
    const start = safe(s.start) ?? 0;
    const end = safe(s.end);
    return { ...s, start, end: end === undefined ? undefined : Math.max(start, end) };
  });
  const clock = safe(now) ?? Math.max(0, ...known.map((s) => s.end ?? s.start));
  const rows = known.map((s) => {
    const state: MarkState = s.start > clock ? "queued" : s.end !== undefined && s.end <= clock ? "done" : "running";
    // A step that ends after now has only got as far as now
    const to = state === "done" ? s.end! : Math.max(s.start, clock);
    return { ...s, state, to, took: to - s.start };
  });
  const begun = rows.filter((r) => r.state !== "queued");
  const done = rows.length > 0 && rows.every((r) => r.state === "done");
  const total = Math.max(0, ...begun.map((r) => r.to));
  const first = safe(firstToken);
  const range = Math.max(safe(span) ?? 0, total, first ?? 0, 1);
  const step = STEPS.find((s) => range / s <= 5) ?? Math.ceil(range / 5 / 3_600_000) * 3_600_000;
  const ticks = Array.from({ length: Math.floor(range / step + 1e-9) + 1 }, (_, i) => i * step);
  const pct = (ms: number) => (Math.min(ms, range) / range) * 100;
  const marked = first !== undefined && first <= clock;
  const state = done ? "Done" : begun.length ? "Generating" : "Waiting";

  return (
    <section ref={root} className={cx("ami ami-panel ami-itrace", className)} aria-label={title}>
      <Base />
      <MotionStyle />
      <PanelStyle />
      <SeriesStyle />
      <style href="ami-itrace-1" precedence="ami">{css}</style>
      <header className="ami-head">
        <Face name={model.name} logo={model.icon} />
        <div className="ami-itrace__model"><h3 title={model.name}>{model.name}</h3>{model.detail && <p>{model.detail}</p>}</div>
        <span className="ami-head__end">
          <span role="status"><span key={state} className="ami-itrace__state ami-pop-in"><Mark state={done ? "done" : begun.length ? "running" : "queued"} />{state}</span></span>
        </span>
      </header>

      {rows.length === 0 ? <p className="ami-itrace__none">Steps show up here once a request starts.</p> : (
        <div className="ami-itrace__chart">
          <div className="ami-itrace__grid" aria-hidden="true">
            {ticks.map((t) => <i key={t} style={{ left: `${pct(t)}%` }}><span data-edge={pct(t) > 94 || undefined}>{t ? time(t) : "0"}</span></i>)}
            {marked && <i data-first="" className="ami-swap" style={{ left: `${pct(first)}%` }}><span data-edge={pct(first) > 60 || undefined}>First token</span></i>}
          </div>
          <ol>
            {rows.map((r, i) => (
              <li key={r.id} className="ami-in" data-state={r.state} style={{ "--i": i } as React.CSSProperties}>
                <span className="ami-itrace__label"><b title={r.label}>{r.label}</b>{r.detail && <span>{r.detail}</span>}</span>
                <span className="ami-itrace__lane" aria-hidden="true">
                  <span className="ami-itrace__grow" style={{ "--i": i } as React.CSSProperties}>
                    {r.state !== "queued" && <i style={{ left: `${pct(r.start)}%`, width: `max(2px, ${pct(r.to) - pct(r.start)}%)`, background: DYE[r.kind ?? "other"] ?? DYE.other }} />}
                  </span>
                </span>
                <span className="ami-itrace__took">{r.state === "queued" ? "Waiting" : time(r.took)}{r.state === "running" && <span className="ami-sr">, still running</span>}</span>
              </li>
            ))}
          </ol>
        </div>
      )}

      <dl className="ami-itrace__sum">
        <div><dt>Time to first token</dt><dd>{marked ? time(first) : "Not yet"}</dd></div>
        <div><dt>Speed</dt><dd>{safe(speed) && (first === undefined || marked) ? <>{speed!.toFixed(1)} <span>tokens/s</span></> : "Not yet"}</dd></div>
        <div><dt>Output</dt><dd>{Math.round(safe(tokens) ?? 0).toLocaleString("en-US")} <span>tokens</span></dd></div>
        <div><dt>{done ? "Total time" : "Time so far"}</dt><dd>{time(total)}</dd></div>
      </dl>
    </section>
  );
}

const css = `
.ami-itrace { container-type: inline-size; --name: 0px; --took: 0px; }
.ami-itrace__model { flex: 1 1 0; min-width: 0; line-height: 1.3; }
.ami-itrace__model > * { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ami-itrace__model p { color: var(--muted); font-size: 12px; }
.ami-itrace__state { display: flex; align-items: center; gap: 6px; padding-right: 6px; }
.ami-itrace__none { padding: 28px 16px; color: var(--muted); }
.ami-itrace__chart { position: relative; padding: 30px 16px 26px; }
.ami-itrace__grid { position: absolute; top: 0; bottom: 0; left: calc(16px + var(--name)); right: calc(16px + var(--took)); }
.ami-itrace__grid i { position: absolute; top: 28px; bottom: 26px; border-left: 1px solid var(--line); font-style: normal; }
.ami-itrace__grid span { position: absolute; bottom: 100%; left: 0; padding-bottom: 3px; color: var(--muted); font-size: 12px; white-space: nowrap; transform: translateX(-50%); }
.ami-itrace__grid i:first-child span { transform: none; }
.ami-itrace__grid span[data-edge] { left: auto; right: 0; transform: none; }
.ami-itrace__grid i[data-first] { border-left: 1px dashed var(--ink); }
.ami-itrace__grid i[data-first] span { top: 100%; bottom: auto; left: -1px; padding: 3px 0 0; color: var(--ink); transform: none; }
.ami-itrace__grid i[data-first] span[data-edge] { left: auto; }
.ami-itrace ol { position: relative; }
.ami-itrace li { display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: center; gap: 3px 12px; padding: 6px 0; }
.ami-itrace__label { display: flex; align-items: baseline; gap: 8px; min-width: 0; white-space: nowrap; }
.ami-itrace__label > * { overflow: hidden; text-overflow: ellipsis; background: var(--surface); }
.ami-itrace__label b { font-weight: 500; }
.ami-itrace__label span { min-width: 0; color: var(--muted); font-size: 12px; }
.ami-itrace li[data-state="queued"] b { color: var(--muted); font-weight: 400; }
.ami-itrace__lane { grid-column: 1 / -1; grid-row: 2; position: relative; height: 12px; }
/* The whole lane opens from the start of the axis, so bars grow along the time they took */
.ami-itrace__grow { position: absolute; inset: 0; animation: ami-itrace-grow 800ms var(--ease) calc(var(--i) * 70ms) backwards; }
@keyframes ami-itrace-grow { from { transform: scaleX(0); } }
.ami-itrace__grow { transform-origin: left; }
.ami-itrace__grow i { position: absolute; top: 0; bottom: 0; border-radius: 2px; overflow: hidden; transition: width 120ms linear; }
.ami-itrace li[data-state="running"] .ami-itrace__grow i { border-radius: 2px 0 0 2px; }
.ami-itrace li[data-state="running"] .ami-itrace__grow i::before { content: ""; position: absolute; inset: 0 auto 0 0; width: 48px; background: linear-gradient(90deg, transparent, var(--surface), transparent); opacity: 0.45; animation: ami-itrace-sheen 1.6s linear infinite; }
.ami-itrace li[data-state="running"] .ami-itrace__grow i::after { content: ""; position: absolute; inset: 0 0 0 auto; width: 2px; background: var(--ink); animation: ami-itrace-blink 1s ease-in-out infinite; }
@keyframes ami-itrace-sheen { from { transform: translateX(-48px); } to { transform: translateX(600px); } }
@keyframes ami-itrace-blink { 50% { opacity: 0.15; } }
[data-unseen] :is(.ami-itrace__grow, .ami-itrace__grow i::before) { animation-play-state: paused; }
@media (prefers-reduced-motion: reduce) { .ami-itrace li[data-state="running"] .ami-itrace__grow i::before { content: none; } }
.ami-itrace__took { background: var(--surface); font-size: 12px; text-align: right; white-space: nowrap; }
.ami-itrace li[data-state="queued"] .ami-itrace__took { color: var(--muted); }
.ami-itrace__sum { display: grid; grid-template-columns: 1fr 1fr; gap: 12px 24px; padding: 14px 16px; border-top: 1px solid var(--line); }
.ami-itrace__sum dt { color: var(--muted); font-size: 12px; }
.ami-itrace__sum dd { font-weight: 600; }
.ami-itrace__sum dd span { color: var(--muted); font-weight: 400; }
@container (min-width: 560px) {
  .ami-itrace__chart { --name: 212px; --took: 84px; }
  .ami-itrace li { grid-template-columns: 200px minmax(0, 1fr) 72px; min-height: 32px; padding: 0; }
  .ami-itrace__lane { grid-area: auto; }
  .ami-itrace__sum { grid-template-columns: repeat(4, minmax(0, 1fr)); }
}
`;
