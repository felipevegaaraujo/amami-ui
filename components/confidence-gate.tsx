"use client";

import * as React from "react";

/*
 * Confidence Gate: recent decisions stacked by how sure the model was, and a line you drag to
 * say which ones it may take alone. Self-contained; MIT, amami-ui.
 */

export type GateDecision = {
  id: string;
  /** How sure the model was, 0 to 1 */
  score: number;
  /** Known afterwards; left out while unknown */
  correct?: boolean;
  source?: { name: string; logo?: React.ReactNode };
  title: string;
  text?: string;
  output: { name: string; value: string };
};
export type GateRoute = { label: string; via?: string; logo?: React.ReactNode };

export type ConfidenceGateProps = {
  /** Oldest first; the last one is the newest */
  decisions: GateDecision[];
  model: { id?: string; name: string; subtitle?: string };
  auto?: GateRoute;
  review?: GateRoute;
  threshold?: number;
  defaultThreshold?: number;
  onThresholdChange?: (threshold: number) => void;
  /** The lowest score on the scale */
  min?: number;
  /** How many of the latest decisions count */
  window?: number;
  className?: string;
};

/* amami:shared core controlled width panel motion seen roll */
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

const share = (n: number, of: number) => (of ? `${Math.round((n / of) * 100)}%` : "0%");

export function ConfidenceGate({
  decisions, model, auto = { label: "On its own" }, review = { label: "Human review" },
  threshold, defaultThreshold = 0.85, onThresholdChange, min = 0.5, window: size = 80, className,
}: ConfidenceGateProps) {
  const id = React.useId();
  const chart = React.useRef<HTMLDivElement>(null);
  const width = useWidth(chart);
  const root = React.useRef<HTMLElement>(null);
  useSeen(root);
  // The first squares fall column by column, later ones as they arrive
  const [first] = React.useState(() => new Set(decisions.map((d) => d.id)));
  const [raw, setRaw] = useControlled(threshold, defaultThreshold, onThresholdChange);

  // Whole hundredths, so no decision falls between two columns
  const low = Math.min(99, Math.max(0, Math.round((Number.isFinite(min) ? min : 0.5) * 100)));
  const clamp = (n: number) => Math.min(100, Math.max(low, Math.round(n)));
  const line = clamp((Number.isFinite(raw) ? raw : 0.85) * 100);
  const columns = 101 - low;
  const recent = size > 0 ? decisions.slice(-size) : [];
  const points = recent.map((d) => ({ d, at: clamp((Number.isFinite(d.score) ? d.score : 0) * 100) }));
  const alone = points.filter((p) => p.at >= line);
  const checked = points.length - alone.length;
  const known = alone.filter((p) => p.d.correct !== undefined);
  const right = known.filter((p) => p.d.correct).length;
  const caught = points.filter((p) => p.at < line && p.d.correct === false).length;

  const stack = new Map<number, number>();
  const cells = points.map((p) => {
    const row = stack.get(p.at) ?? 0;
    stack.set(p.at, row + 1);
    return { ...p, row };
  });
  const height = width < 460 ? 92 : 132;
  const cell = width / columns;
  const tallest = Math.max(1, ...stack.values());
  const rise = Math.min(Math.max(cell, 7), height / tallest);
  const newest = points[points.length - 1];

  const set = (n: number) => { const next = clamp(n); if (next !== line) setRaw(next / 100); };
  const fromPointer = (e: React.PointerEvent) => {
    const box = chart.current!.getBoundingClientRect();
    if (box.width) set(low + ((e.clientX - box.left) / box.width) * columns);
  };
  const at = ((line - low) / columns) * 100;

  return (
    <section ref={root} className={cx("ami ami-panel ami-confidence", className)} aria-label={`Confidence gate for ${model.name}`}>
      <Base />
      <PanelStyle />
      <MotionStyle />
      <style href="ami-confidence-2" precedence="ami">{css}</style>
      <header className="ami-head">
        <h3>{model.name}</h3>
        {model.subtitle && <span>{model.subtitle}</span>}
        <span className="ami-head__end ami-confidence__last">Last {points.length} {points.length === 1 ? "decision" : "decisions"}</span>
      </header>
      <div className="ami-confidence__routes">
        {[{ route: review, n: checked }, { route: auto, n: alone.length }].map(({ route, n }, i) => (
          <div key={i}>
            <h4>{route.logo && <i aria-hidden="true">{route.logo}</i>}{route.label}</h4>
            <b><Roll text={share(n, points.length)} /></b>
            <p><Roll text={`${n}`} /> {n === 1 ? "decision" : "decisions"}{route.via && `, ${route.via}`}</p>
          </div>
        ))}
      </div>
      <div className="ami-confidence__chart">
        <div
          ref={chart} className="ami-confidence__plot"
          onPointerDown={(e) => {
            if (e.button !== 0) return;
            e.preventDefault();
            e.currentTarget.setPointerCapture?.(e.pointerId);
            e.currentTarget.querySelector("input")?.focus({ preventScroll: true });
            fromPointer(e);
          }}
          onPointerMove={(e) => { if (e.currentTarget.hasPointerCapture?.(e.pointerId)) fromPointer(e); }}
        >
          <input
            type="range" min={low / 100} max={1} step={0.01} value={line / 100} onChange={(e) => set(Number(e.target.value) * 100)}
            aria-label="Lowest score it may act on alone" aria-valuetext={`${line}%, ${share(alone.length, points.length)} runs on its own`}
          />
          <svg width={width} height={height} aria-hidden="true">
            {width > 0 && cells.map(({ d, at: score, row }) => (
              <g key={d.id} style={{ transform: `translate(${(score - low) * cell + 0.5}px, ${height - (row + 1) * rise + 0.5}px)` }}><rect
                rx={1} style={{ animationDelay: first.has(d.id) ? `${(score - low) * 9}ms` : "0ms" }}
                width={Math.max(1, cell - 1.5)} height={Math.max(1, rise - 1.5)}
                data-side={score >= line ? "auto" : "review"} data-wrong={d.correct === false || undefined}
              /></g>
            ))}
          </svg>
          <div className="ami-confidence__line" style={{ left: `${at}%` }} aria-hidden="true">
            <span style={{ transform: `translateX(-${at}%)` }}>{line}%</span>
          </div>
          {!points.length && <p>Decisions stack up here by how sure the model was.</p>}
        </div>
        <div className="ami-confidence__scale" aria-hidden="true"><span>{low}% sure</span><span>100% sure</span></div>
      </div>
      <dl>
        <div><dt>Right on its own</dt><dd>{known.length ? <Roll text={share(right, known.length)} /> : "Not known yet"}</dd></div>
        <div><dt><i data-mark="missed" aria-hidden="true" />Mistakes let through</dt><dd><Roll text={`${known.length - right}`} /></dd></div>
        <div><dt><i data-mark="caught" aria-hidden="true" />Mistakes caught in review</dt><dd><Roll text={`${caught}`} /></dd></div>
      </dl>
      {newest && (
        <div className="ami-confidence__new">
          <h4 id={`${id}-new`}>Newest</h4>
          <div key={newest.d.id}>
            <b className="ami-swap">{newest.d.title}</b>
            {newest.d.text && <p className="ami-swap" style={{ animationDelay: "70ms" }}>{newest.d.text}</p>}
            <p className="ami-confidence__out ami-swap" style={{ animationDelay: "140ms" }}>
              {newest.d.source && <span>{newest.d.source.logo && <i aria-hidden="true">{newest.d.source.logo}</i>}{newest.d.source.name}</span>}
              <span className="ami-mono">{newest.d.output.name}: {newest.d.output.value}</span>
              <span>{newest.at}% sure, {newest.at >= line ? auto.label.toLowerCase() : review.label.toLowerCase()}</span>
            </p>
          </div>
        </div>
      )}
      <span className="ami-sr" role="status">
        {newest && `${newest.d.title}, ${newest.at}% sure, ${newest.at >= line ? auto.label : review.label}`}
      </span>
    </section>
  );
}

const css = `
.ami-confidence { container-type: inline-size; max-width: 760px; }
.ami-confidence .ami-confidence__last { padding-right: 6px; color: var(--muted); font-size: 12px; }
.ami-confidence h4 { display: flex; align-items: center; gap: 6px; font-size: 14px; font-weight: 500; }
.ami-confidence h4 i, .ami-confidence__out i { flex: none; display: inline-grid; place-items: center; width: 16px; height: 16px; font-style: normal; }
.ami-confidence__routes { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; padding: 16px 16px 6px; }
.ami-confidence__routes > div { min-width: 0; }
.ami-confidence__routes > div:last-child { text-align: right; }
.ami-confidence__routes > div:last-child h4 { justify-content: flex-end; }
.ami-confidence__routes b { display: block; font-size: 30px; font-weight: 600; letter-spacing: -0.04em; line-height: 1.2; }
.ami-confidence__routes p { color: var(--muted); font-size: 12px; overflow-wrap: anywhere; }
.ami-confidence__chart { padding: 30px 16px 14px; }
.ami-confidence__plot { position: relative; border-bottom: 1px solid var(--strong); cursor: ew-resize; touch-action: pan-y; user-select: none; }
.ami-confidence__plot svg { display: block; }
.ami-confidence__plot input { position: absolute; inset: 0; width: 100%; height: 100%; margin: 0; opacity: 0; pointer-events: none; }
.ami-confidence__plot > p { position: absolute; inset: 40px 12px auto; color: var(--muted); text-align: center; }
.ami-confidence__plot g { transition: transform 320ms var(--ease); }
.ami-confidence rect { stroke-width: 1; transition: fill 160ms, stroke 160ms; animation: ami-confidence-drop 420ms var(--ease) backwards; }
[data-unseen] .ami-confidence__plot rect { animation-play-state: paused; }
@keyframes ami-confidence-drop { from { opacity: 0; transform: translateY(-36px); } }
.ami-confidence rect[data-side="auto"] { fill: var(--ink); stroke: var(--ink); }
.ami-confidence rect[data-side="review"] { fill: var(--surface); stroke: var(--strong); }
.ami-confidence rect[data-side="auto"][data-wrong] { fill: var(--bad); stroke: var(--bad); }
.ami-confidence rect[data-side="review"][data-wrong] { stroke: var(--bad); }
.ami-confidence__line { position: absolute; inset: -8px auto 0; width: 0; border-left: 2px solid var(--accent); margin-left: -1px; pointer-events: none; }
.ami-confidence__line span { position: absolute; bottom: 100%; left: 0; padding: 1px 6px; border-radius: 4px; background: var(--ink); color: var(--surface); font-size: 12px; font-weight: 500; }
.ami-confidence input:focus-visible ~ .ami-confidence__line span { outline: 2px solid var(--accent); outline-offset: 2px; }
.ami-confidence__scale { display: flex; justify-content: space-between; padding-top: 5px; color: var(--muted); font-size: 12px; }
.ami-confidence dl { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); border-top: 1px solid var(--line); }
.ami-confidence dl > div { padding: 11px 16px; }
.ami-confidence dl > div + div { border-left: 1px solid var(--line); }
.ami-confidence dt { color: var(--muted); font-size: 12px; }
.ami-confidence dt i { display: inline-block; width: 9px; height: 9px; margin-right: 6px; border: 1px solid var(--bad); border-radius: 1px; }
.ami-confidence dt i[data-mark="missed"] { background: var(--bad); }
.ami-confidence dd { font-weight: 600; }
.ami-confidence__new { display: grid; grid-template-columns: 64px minmax(0, 1fr); gap: 8px; padding: 12px 16px 14px; border-top: 1px solid var(--line); }
.ami-confidence__new h4 { align-items: flex-start; color: var(--muted); font-weight: 400; }
.ami-confidence__new b { display: block; font-weight: 500; overflow-wrap: anywhere; }
.ami-confidence__new p { display: -webkit-box; overflow: hidden; color: var(--body); overflow-wrap: anywhere; -webkit-box-orient: vertical; -webkit-line-clamp: 3; }
.ami-confidence__new .ami-confidence__out { display: flex; flex-wrap: wrap; gap: 2px 14px; margin-top: 4px; color: var(--muted); font-size: 12px; }
.ami-confidence__out > span { display: inline-flex; align-items: center; gap: 5px; }
@container (max-width: 460px) {
  .ami-confidence dl { grid-template-columns: minmax(0, 1fr); padding: 6px 0; }
  .ami-confidence dl > div { display: flex; justify-content: space-between; gap: 12px; padding: 4px 16px; }
  .ami-confidence dl > div + div { border-left: 0; }
  .ami-confidence__new { grid-template-columns: minmax(0, 1fr); gap: 2px; }
}
`;
