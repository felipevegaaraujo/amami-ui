"use client";

import * as React from "react";

/*
 * Token Budget: one bar per run against the most a run may use. What went over is the only
 * red on the chart, and a runaway run is cut instead of flattening the rest. Self-contained; MIT, amami-ui.
 */

export type BudgetRun = { id: string; tokens: number; model?: string; label?: string };
export type BudgetModel = { id: string; name: string; color?: string };

export type TokenBudgetProps = {
  /** Oldest first; the last one is the latest */
  runs: BudgetRun[];
  /** Tokens a run should stay under */
  limit: number;
  models?: BudgetModel[];
  title?: string;
  icon?: React.ReactNode;
  actionLabel?: string;
  onAction?: () => void;
  formatTokens?: (n: number) => string;
  className?: string;
};

/* amami:shared core width count series pick panel motion seen roll tween */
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

/** 950, 12.4k, 1.2M */
function formatCount(n: number) {
  const safe = Number.isFinite(n) ? n : 0;
  const size = Math.abs(safe);
  if (size < 1000) return `${Math.round(safe)}`;
  const [by, unit] = size < 999_500 ? [1000, "k"] : size < 999_500_000 ? [1e6, "M"] : [1e9, "B"];
  const value = safe / by;
  return `${Math.abs(value) < 99.95 ? +value.toFixed(1) : Math.round(value)}${unit}`;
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

/** Colour for the i-th thing; a seventh and later share the neutral "other". */
const series = (i: number) => `var(--c${i >= 0 && i < 6 ? i + 1 : 0})`;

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

/** Eases a list of numbers to its new values, for chart points and bar sizes. Extra points start at the last one. */
function useTween(to: number[], ms = 500) {
  const key = to.join();
  const [now, setNow] = React.useState(to);
  const at = React.useRef(to);
  React.useEffect(() => {
    const from = at.current;
    const quiet = !window.matchMedia || window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const show = (next: number[]) => { at.current = next; setNow(next); };
    if (quiet || !from.length || from.join() === key) return show(to);
    let frame = 0;
    const start = performance.now();
    const step = (time: number) => {
      const t = Math.min(1, Math.max(0, (time - start) / ms));
      const eased = 1 - (1 - t) ** 3;
      show(to.map((v, i) => { const a = from[i] ?? from[from.length - 1]; return t === 1 || !Number.isFinite(a) ? v : a + (v - a) * eased; }));
      if (t < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `key` stands for `to`
  }, [key, ms]);
  // Never hand out a list of the wrong length
  return now.length === to.length ? now : to;
}
/* amami:end */

const HEIGHT = 190;

export function TokenBudget({
  runs, limit, models = [], title = "Token budget", icon, actionLabel = "Open", onAction, formatTokens = formatCount, className,
}: TokenBudgetProps) {
  const root = React.useRef<HTMLElement>(null);
  const plot = React.useRef<HTMLDivElement>(null);
  const width = useWidth(plot) || 600;
  const [at, setAt] = React.useState<string | null>(null);

  const all = runs.filter((r) => Number.isFinite(r.tokens) && r.tokens >= 0);
  // Bars keep a readable width, so a narrow card shows the latest stretch
  const live = all.slice(-Math.max(4, Math.floor(width / 9)));
  const cap = Number.isFinite(limit) && limit > 0 ? limit : 0;
  const sorted = live.map((r) => r.tokens).sort((a, b) => a - b);
  const usual = sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.9))] ?? 0;
  const goal = Math.max(1, Math.max(usual, cap) * 1.18);
  // The scale eases, so bars, limit and label move together
  const [top] = useTween([goal]);
  useSeen(root);
  const early = React.useRef(new Map(live.map((r, i) => [r.id, i])));
  const over = live.filter((r) => cap && r.tokens > cap).length;
  const colors = new Map(models.map((m, i) => [m.id, m.color ?? series(i)]));
  const named = (r: BudgetRun) => models.find((m) => m.id === r.model)?.name ?? r.model;
  const step = live.length ? width / Math.max(live.length, 12) : width;
  const thick = Math.min(22, Math.max(3, step * 0.68));
  const y = (n: number) => (Math.min(n, top) / top) * HEIGHT;
  const here = live.findIndex((r) => r.id === at);
  const run = live[here] ?? live[live.length - 1];
  const others = live.some((r) => !colors.has(r.model ?? ""));

  const describe = (r: BudgetRun) => {
    const extra = r.tokens - cap;
    return [r.label ?? r.id, named(r), `${formatTokens(r.tokens)} tokens`, cap ? (extra > 0 ? `${formatTokens(extra)} over` : `${Math.round((r.tokens / cap) * 100)}% of the limit`) : null].filter(Boolean).join(", ");
  };
  const byPointer = (e: React.PointerEvent) => {
    const x = e.clientX - e.currentTarget.getBoundingClientRect().left;
    const i = live.length - 1 - Math.floor((width - x) / step);
    setAt(live[Math.min(live.length - 1, Math.max(0, i))]?.id ?? null);
  };

  return (
    <section ref={root} className={cx("ami ami-panel ami-budget", className)} aria-label={title}>
      <Base />
      <PanelStyle />
      <SeriesStyle />
      <MotionStyle />
      <style href="ami-budget-1" precedence="ami">{css}</style>
      <header className="ami-head">
        {icon && <i aria-hidden="true">{icon}</i>}
        <h3>{title}</h3>
        {live.length > 0 && cap > 0 && <span>{over ? `${over} of ${live.length} runs went over` : `All ${live.length} runs stayed under`}</span>}
        {onAction && <span className="ami-head__end"><button type="button" className="ami-btn" onClick={onAction}>{actionLabel}</button></span>}
      </header>
      {!live.length ? <p className="ami-budget__none">Each run adds a bar here once it finishes.</p> : (
        <>
          <p className="ami-budget__read" aria-hidden="true">
            <b data-over={(cap > 0 && run.tokens > cap) || undefined}><Roll text={formatTokens(run.tokens)} /></b>
            <span>{run.label ?? run.id}</span>
            {named(run) && <span>{named(run)}</span>}
            {cap > 0 && <span>{run.tokens > cap ? `${formatTokens(run.tokens - cap)} over` : `${Math.round((run.tokens / cap) * 100)}% of the limit`}</span>}
          </p>
          <div
            ref={plot} className="ami-budget__plot" style={{ height: HEIGHT }} tabIndex={0} role="slider" aria-label="Runs" aria-orientation="horizontal"
            aria-valuemin={1} aria-valuemax={live.length} aria-valuenow={live.indexOf(run) + 1} aria-valuetext={describe(run)}
            onPointerMove={byPointer} onPointerDown={byPointer} onPointerLeave={() => setAt(null)} onBlur={() => setAt(null)}
            onKeyDown={(e) => {
              const now = live.indexOf(run);
              const to = { ArrowLeft: now - 1, ArrowRight: now + 1, Home: 0, End: live.length - 1 }[e.key];
              if (e.key === "Escape") setAt(null);
              if (to === undefined) return;
              e.preventDefault();
              setAt(live[Math.min(live.length - 1, Math.max(0, to))].id);
            }}
          >
            {live.map((r, i) => {
              const dye = colors.get(r.model ?? "") ?? "var(--c0)";
              const cut = r.tokens > goal;
              const base = cap ? y(Math.min(r.tokens, cap)) : y(r.tokens);
              return (
                <div key={r.id} className="ami-budget__bar" data-dim={(here >= 0 && r !== run) || undefined} data-cut={cut || undefined} style={{ transform: `translateX(${-((live.length - 1 - i) * step + (step - thick) / 2)}px)`, width: thick, height: Math.max(1, y(r.tokens)), "--dye": dye } as React.CSSProperties}><div className="ami-grow-y" style={{ "--i": early.current.get(r.id) ?? 0 } as React.CSSProperties}>
                  {cap > 0 && r.tokens > cap && <i data-over style={{ height: Math.max(1, y(r.tokens) - base - 1) }} />}
                  <i style={{ height: Math.max(1, base) }} />
                </div></div>
              );
            })}
            {cap > 0 && <div className="ami-budget__limit" style={{ bottom: y(cap) }}><span>Limit<b>{formatTokens(cap)}</b></span></div>}
          </div>
          <footer>
            {models.filter((m) => live.some((r) => r.model === m.id)).map((m) => <span key={m.id} style={{ "--dye": colors.get(m.id) } as React.CSSProperties}>{m.name}</span>)}
            {others && models.length > 0 && <span style={{ "--dye": "var(--c0)" } as React.CSSProperties}>Other</span>}
            {over > 0 && <span style={{ "--dye": "var(--bad)" } as React.CSSProperties}>Over the limit</span>}
            <span data-end>{live.length < all.length ? `Latest ${live.length} of ${all.length} runs` : "Latest run on the right"}</span>
          </footer>
        </>
      )}
    </section>
  );
}

const css = `
.ami-budget { container-type: inline-size; }
.ami-budget > header > i { display: grid; width: 16px; height: 16px; font-style: normal; }
.ami-budget__none { padding: 18px 16px; color: var(--muted); }
.ami-budget__read { display: flex; flex-wrap: wrap; align-items: baseline; gap: 0 12px; padding: 14px 16px 16px; color: var(--muted); }
.ami-budget__read b { min-width: 74px; color: var(--ink); font-size: 28px; font-weight: 600; line-height: 1.2; letter-spacing: -0.04em; }
.ami-budget__read b[data-over] { color: var(--bad); }
.ami-budget__plot { position: relative; margin: 0 16px 0 68px; border-bottom: 1px solid var(--strong); touch-action: pan-y; }
.ami-budget__plot:focus-visible { outline-offset: 5px; border-radius: 2px; }
.ami-budget__bar { position: absolute; right: 0; bottom: 0; transition: transform 420ms var(--ease); }
.ami-budget__bar > div { display: flex; flex-direction: column; justify-content: flex-end; gap: 1px; height: 100%; overflow: hidden; border-radius: 2px 2px 0 0; }
.ami-budget__bar i { flex: none; background: var(--dye); transition: background-color 160ms; }
.ami-budget__bar i[data-over] { background: var(--bad); }
.ami-budget__bar[data-dim] i { background: color-mix(in srgb, var(--dye) 30%, var(--surface)); }
.ami-budget__bar[data-dim] i[data-over] { background: color-mix(in srgb, var(--bad) 30%, var(--surface)); }
/* The bar goes on past the top of the chart */
.ami-budget__bar[data-cut]::after { content: ""; position: absolute; top: 7px; left: -2px; right: -2px; height: 3px; background: var(--surface); transform: skewY(-14deg); }
.ami-budget__limit { position: absolute; left: 0; right: 0; border-top: 1px dashed var(--ink); pointer-events: none; }
.ami-budget__limit span { position: absolute; right: 100%; top: -17px; width: 52px; padding-right: 8px; color: var(--muted); font-size: 12px; line-height: 16px; text-align: right; }
.ami-budget__limit b { display: block; color: var(--ink); font-weight: 500; }
.ami-budget > footer { display: flex; flex-wrap: wrap; gap: 4px 16px; padding: 10px 16px 14px; color: var(--muted); font-size: 12px; }
.ami-budget > footer [style]::before { content: ""; display: inline-block; width: 8px; height: 8px; margin-right: 6px; border-radius: 2px; background: var(--dye); }
.ami-budget > footer [data-end] { margin-left: auto; }
`;
