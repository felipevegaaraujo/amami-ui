"use client";

import * as React from "react";

/*
 * Compact Breakdown: a total and the ranked parts it is made of, in one small card.
 * Parts keep their colour and trade places when the period changes. Self-contained; MIT, amami-ui.
 */

export type BreakdownItem = {
  /** Keep it the same across periods; the label is used when left out */
  id?: string;
  label: string;
  value: number;
  color?: string;
};

export type CompactBreakdownProps = {
  /** The parts of the shown period, in any order */
  items: BreakdownItem[];
  title?: string;
  periods?: { id: string; label: string }[];
  period?: string;
  defaultPeriod?: string;
  /** Pass the matching items and delta back in */
  onPeriodChange?: (id: string) => void;
  /** Percent against the period before */
  delta?: number;
  format?: (value: number) => string;
  totalLabel?: string;
  /** Replaces "Largest: …"; null hides it */
  footer?: React.ReactNode | null;
  className?: string;
};

/* amami:shared core controlled flip pick series panel */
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

function useControlled<T>(value: T | undefined, initial: T, onChange?: (next: T) => void) {
  const [inner, setInner] = React.useState(initial);
  const set = (next: T) => {
    if (value === undefined) setInner(next);
    onChange?.(next);
  };
  return [value === undefined ? inner : value, set] as const;
}

/** Glides every [data-flip] element inside `root` from where it was to where it is. */
function useFlip(root: React.RefObject<HTMLElement | null>) {
  const last = React.useRef({ width: 0, at: new Map<string, { x: number; y: number }>() });
  const running = React.useRef(new Map<string, Animation>());
  React.useLayoutEffect(() => {
    const el = root.current;
    if (!el) return;
    const quiet = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    const nodes = [...el.querySelectorAll<HTMLElement>("[data-flip]")];
    const box = el.getBoundingClientRect();
    const place = (n: HTMLElement) => {
      const r = n.getBoundingClientRect();
      return { x: r.left - box.left, y: r.top - box.top };
    };
    // Where things visibly are, before in-flight glides are dropped
    const seen = new Map<string, { x: number; y: number }>();
    for (const n of nodes) {
      const id = n.dataset.flip!;
      if (running.current.has(id)) seen.set(id, place(n));
    }
    running.current.forEach((a) => a.cancel());
    running.current.clear();
    const at = new Map(nodes.map((n) => [n.dataset.flip!, place(n)]));
    if (!quiet && last.current.width === box.width) {
      for (const n of nodes) {
        const id = n.dataset.flip!;
        const from = seen.get(id) ?? last.current.at.get(id);
        const to = at.get(id)!;
        if (!from || !n.animate || Math.abs(from.x - to.x) + Math.abs(from.y - to.y) < 1) continue;
        const glide = n.animate(
          [{ transform: `translate(${from.x - to.x}px, ${from.y - to.y}px)` }, { transform: "none" }],
          { duration: 320, easing: "cubic-bezier(0.2, 0.8, 0.2, 1)" },
        );
        glide.onfinish = () => running.current.delete(id);
        running.current.set(id, glide);
      }
    }
    last.current = { width: box.width, at };
  });
}

/** Colour for the i-th thing; a seventh and later share the neutral "other". */
const series = (i: number) => `var(--c${i >= 0 && i < 6 ? i + 1 : 0})`;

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
/* amami:end */

const whole = (n: number) => Math.round(n).toLocaleString("en-US");
const percent = (part: number) => (part > 0 && part < 0.01 ? "<1%" : `${Math.round(part * 100)}%`);

export function CompactBreakdown({
  items, title = "Breakdown", periods = [], period, defaultPeriod, onPeriodChange, delta, format = whole, totalLabel = "Total", footer, className,
}: CompactBreakdownProps) {
  const id = React.useId();
  const list = React.useRef<HTMLUListElement>(null);
  const [picked, setPicked] = useControlled(period, defaultPeriod ?? periods[0]?.id ?? "", onPeriodChange);
  const [over, setOver] = React.useState<string | null>(null);
  // Colour and place on the bar belong to the part, in the order parts were first seen
  const seen = React.useRef(new Map<string, number>());
  const parts = items.map((it) => {
    const key = it.id ?? it.label;
    if (!seen.current.has(key)) seen.current.set(key, seen.current.size);
    const slot = seen.current.get(key)!;
    return { ...it, key, slot, value: Number.isFinite(it.value) ? Math.max(0, it.value) : 0, color: it.color ?? series(slot) };
  });
  const total = parts.reduce((n, p) => n + p.value, 0);
  const share = (n: number) => (total ? n / total : 0);
  const ranked = [...parts].sort((a, b) => b.value - a.value);
  const shown = parts.find((p) => p.key === over);
  const change = delta !== undefined && Number.isFinite(delta) ? delta : undefined;
  useFlip(list);

  const onKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const at = periods.findIndex((p) => p.id === picked);
    const last = periods.length - 1;
    const to = { ArrowRight: at >= last ? 0 : at + 1, ArrowDown: at >= last ? 0 : at + 1, ArrowLeft: at <= 0 ? last : at - 1, ArrowUp: at <= 0 ? last : at - 1, Home: 0, End: last }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    setPicked(periods[to].id);
    e.currentTarget.querySelectorAll("button")[to].focus();
  };

  return (
    <section className={cx("ami ami-panel ami-parts", className)} aria-labelledby={id}>
      <Base />
      <PanelStyle />
      <SeriesStyle />
      <style href="ami-parts-1" precedence="ami">{css}</style>
      <header>
        <h3 id={id}>{title}</h3>
        {periods.length > 1 && (
          <div className="ami-seg" role="radiogroup" aria-label="Period" onKeyDown={onKeyDown}>
            {periods.map((p, i) => {
              const on = p.id === picked;
              return <button key={p.id} type="button" role="radio" aria-checked={on} tabIndex={on || (i === 0 && !periods.some((x) => x.id === picked)) ? 0 : -1} onClick={() => setPicked(p.id)}>{p.label}</button>;
            })}
          </div>
        )}
      </header>
      <div className="ami-parts__total">
        <p>
          <b>{format(shown ? shown.value : total)}</b>
          {!shown && change !== undefined && <span data-change={Math.sign(change)}>{change > 0 ? "+" : change < 0 ? "−" : ""}{+Math.abs(change).toFixed(1)}%</span>}
        </p>
        <p>{shown ? `${shown.label}, ${percent(share(shown.value))}` : totalLabel}</p>
      </div>
      <div className="ami-parts__bar" aria-hidden="true">
        {[...parts].sort((a, b) => a.slot - b.slot).filter((p) => p.value > 0).map((p) => (
          <i key={p.key} data-quiet={(over !== null && over !== p.key) || undefined} style={{ flexGrow: share(p.value), background: p.color }} onPointerEnter={() => setOver(p.key)} onPointerLeave={() => setOver(null)} />
        ))}
      </div>
      {ranked.length ? (
        <ul ref={list} aria-label={`${title}, largest first`} onPointerLeave={() => setOver(null)}>
          {ranked.map((p) => (
            <li
              key={p.key} data-flip={p.key} data-over={over === p.key || undefined} tabIndex={0}
              onPointerEnter={() => setOver(p.key)} onFocus={() => setOver(p.key)} onBlur={() => setOver(null)}
            >
              <i style={{ background: p.color }} />
              <span title={p.label}>{p.label}</span>
              <b>{format(p.value)}</b>
              <span className="ami-parts__share">{percent(share(p.value))}</span>
            </li>
          ))}
        </ul>
      ) : <p className="ami-parts__none">Nothing to show for this period.</p>}
      {footer !== null && (footer !== undefined || total > 0) && <footer>{footer ?? `Largest: ${ranked[0].label}`}</footer>}
    </section>
  );
}

const css = `
.ami-parts { max-width: 360px; container-type: inline-size; }
.ami-parts > header { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 6px 12px; min-height: 52px; padding: 9px 10px 0 16px; }
.ami-parts h3 { min-width: 0; font-size: 14px; font-weight: 600; letter-spacing: -0.02em; overflow-wrap: anywhere; }
.ami-parts__total { padding: 4px 16px 14px; }
.ami-parts__total p:first-child { display: flex; flex-wrap: wrap; align-items: baseline; gap: 0 8px; }
.ami-parts__total b { font-size: 28px; font-weight: 600; line-height: 36px; letter-spacing: -0.04em; font-variant-numeric: normal; overflow-wrap: anywhere; }
.ami-parts__total p:last-child { overflow: hidden; color: var(--muted); text-overflow: ellipsis; white-space: nowrap; }
.ami-parts__total [data-change] { color: var(--muted); font-weight: 500; }
.ami-parts__total [data-change="1"] { color: var(--good); }
.ami-parts__total [data-change="-1"] { color: var(--bad); }
.ami-parts__bar { display: flex; gap: 2px; height: 8px; margin: 0 16px; border-radius: 4px; overflow: hidden; background: var(--fill); }
.ami-parts__bar i { flex: 0 1 0; min-width: 2px; transition: flex-grow 320ms var(--ease), opacity 160ms; }
.ami-parts__bar i[data-quiet] { opacity: 0.3; }
.ami-parts ul { padding: 10px 8px; }
.ami-parts li { display: grid; grid-template-columns: 8px minmax(0, 1fr) auto 40px; align-items: center; gap: 10px; min-height: 32px; padding: 0 8px; border-radius: 6px; }
.ami-parts li:focus-visible { outline-offset: -2px; }
.ami-parts li[data-over] { background: var(--fill); }
.ami-parts li i { width: 8px; height: 8px; border-radius: 2px; }
.ami-parts li span { overflow: hidden; color: var(--body); text-overflow: ellipsis; white-space: nowrap; }
.ami-parts li b { font-weight: 500; }
.ami-parts li .ami-parts__share { color: var(--muted); text-align: right; }
.ami-parts li[data-over] .ami-parts__share { color: var(--body); }
.ami-parts__none { padding: 16px; color: var(--muted); }
.ami-parts footer { padding: 10px 16px; border-top: 1px solid var(--line); color: var(--muted); font-size: 12px; }
@container (max-width: 250px) { .ami-parts li { grid-template-columns: 8px minmax(0, 1fr) auto; } .ami-parts li .ami-parts__share { display: none; } }
@media (pointer: coarse) { .ami-parts li { min-height: 40px; } }
`;
