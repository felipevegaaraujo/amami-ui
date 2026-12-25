"use client";

import * as React from "react";

/*
 * Stat Card: one number, how it changed and room for a small chart. The whole card can be
 * a link or a button. Self-contained; MIT, amami-ui.
 */

export type StatCardProps = {
  label: string;
  /** A number goes through format; a string is shown as it is */
  value: number | string;
  format?: (n: number) => string;
  /** Percent against the period before */
  change?: number;
  /** Gets the absolute value */
  changeFormat?: (n: number) => string;
  /** e.g. "vs last week" */
  changeLabel?: string;
  /** A rise is bad news */
  lowerIsBetter?: boolean;
  icon?: React.ReactNode;
  chart?: React.ReactNode;
  /** The chart under the number, or to its right */
  layout?: "stacked" | "inline";
  footer?: React.ReactNode;
  /** Placeholders for the number, change and chart; the card keeps its size */
  loading?: boolean;
  /** Makes the whole card a link */
  href?: string;
  /** Makes the whole card a button */
  onClick?: () => void;
  /** Extra attributes for the link or button, e.g. role="tab" and aria-selected */
  hitProps?: React.HTMLAttributes<HTMLElement>;
  /** A small control in the corner; stays clickable on a link card */
  action?: React.ReactNode;
  /** One card of a set is picked */
  selected?: boolean;
  className?: string;
  /** Set --ami-stat-chart to the chart's height so loading takes the same room (40px) */
  style?: React.CSSProperties;
};

/* amami:shared core panel motion seen roll */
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

function plain(n: number) {
  if (!Number.isFinite(n)) return "No data";
  return Math.abs(n) < 10_000
    ? n.toLocaleString("en-US", { maximumFractionDigits: 2 })
    : n.toLocaleString("en-US", { notation: "compact", maximumFractionDigits: 1 }).replace("K", "k");
}

export function StatCard({
  label, value, format = plain, change, changeFormat = (n) => `${+n.toFixed(1)}%`, changeLabel, lowerIsBetter = false, icon, chart,
  layout = "stacked", footer, loading = false, href, onClick, hitProps, action, selected, className, style,
}: StatCardProps) {
  const id = React.useId();
  const root = React.useRef<HTMLDivElement>(null);
  useSeen(root);
  const shown = typeof value === "number" ? format(value) : value;
  const moved = change !== undefined && Number.isFinite(change) ? change : undefined;
  const good = moved ? (moved > 0) !== lowerIsBetter : undefined;
  const words = moved === undefined ? "" : moved === 0 ? "no change" : `${moved > 0 ? "up" : "down"} ${changeFormat(Math.abs(moved))}`;
  const name = loading ? `${label}, loading` : [label, shown, [words, changeLabel].filter(Boolean).join(" ")].filter(Boolean).join(", ");
  const hit = { ...hitProps, className: cx("ami-stat__hit", hitProps?.className), "aria-label": hitProps?.["aria-label"] ?? name };

  return (
    <div ref={root} className={cx("ami ami-stat", className)} style={style} role="group" aria-labelledby={`${id}-label`} aria-busy={loading || undefined} data-layout={layout} data-selected={selected}>
      <Base />
      <PanelStyle />
      <MotionStyle />
      <style href="ami-stat-2" precedence="ami">{css}</style>
      {href !== undefined ? <a {...hit} href={href} onClick={onClick} /> : onClick && <button {...hit} type="button" aria-pressed={hitProps?.role ? undefined : selected} onClick={onClick} />}
      <div className="ami-stat__top">
        {icon && <span className="ami-stat__icon" aria-hidden="true">{icon}</span>}
        <span id={`${id}-label`} className="ami-stat__label" title={label}>{label}</span>
        {action && <span className="ami-stat__action">{action}</span>}
      </div>
      <div className="ami-stat__main">
        <div className="ami-stat__text">
          <p className="ami-stat__value">{loading ? <i className="ami-stat__wait ami-sheen" /> : typeof shown === "string" ? <Roll text={shown} /> : shown}</p>
          {(loading || moved !== undefined || changeLabel) && (
            <p className="ami-stat__change">
              {loading ? <i className="ami-stat__wait ami-sheen" /> : (
                <>
                  {moved !== undefined && (
                    <span data-good={good}>
                      {moved !== 0 && <svg viewBox="0 0 10 10" aria-hidden="true"><path d={moved > 0 ? "M5 8.5v-7M2 4.5l3-3 3 3" : "M5 1.5v7M2 5.5l3 3 3-3"} /></svg>}
                      <span className="ami-sr">{moved > 0 ? "up " : moved < 0 ? "down " : ""}</span>
                      {moved === 0 ? "No change" : <Roll text={changeFormat(Math.abs(moved))} />}
                    </span>
                  )}
                  {changeLabel && <span title={changeLabel}>{changeLabel}</span>}
                </>
              )}
            </p>
          )}
        </div>
        {chart && <div className="ami-stat__chart">{loading ? <i className="ami-stat__wait ami-sheen" /> : chart}</div>}
      </div>
      {footer && <div className="ami-stat__footer">{footer}</div>}
    </div>
  );
}

const css = `
.ami-stat { position: relative; display: flex; flex-direction: column; width: 100%; min-width: 0; padding: 14px 16px; border: 1px solid var(--line); border-radius: 12px; background: var(--surface); }
.ami-stat:has(.ami-stat__hit):hover { border-color: var(--strong); }
.ami-stat { transition: border-color 160ms, box-shadow 160ms; }
.ami-stat[data-selected="true"] { border-color: var(--ink); box-shadow: inset 0 0 0 1px var(--ink); }
.ami-stat__hit { position: absolute; inset: -1px; border: 0; border-radius: 12px; background: none; cursor: pointer; }
.ami-stat__top { display: flex; align-items: center; gap: 8px; min-height: 24px; color: var(--body); }
.ami-stat__icon { display: flex; flex: none; color: var(--muted); }
.ami-stat__icon svg { width: 16px; height: 16px; }
.ami-stat__label { min-width: 0; overflow: hidden; font-weight: 500; text-overflow: ellipsis; white-space: nowrap; }
.ami-stat__action { position: relative; margin: -4px -6px -4px auto; }
.ami-stat__main { display: grid; gap: 12px; flex: 1; align-content: space-between; }
.ami-stat[data-layout="inline"] .ami-stat__main { grid-template-columns: minmax(0, auto) minmax(72px, 45%); align-items: end; justify-content: space-between; }
.ami-stat__text, .ami-stat__chart { min-width: 0; }
.ami-stat__value { min-height: 36px; font-size: 28px; font-weight: 600; line-height: 36px; letter-spacing: -0.04em; overflow-wrap: anywhere; }
.ami-stat__change { display: flex; gap: 6px; min-height: 18px; color: var(--muted); font-size: 12px; line-height: 18px; }
.ami-stat__change > span { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ami-stat__change > span:first-child { flex: none; }
.ami-stat__change svg { width: 10px; height: 10px; margin-right: 3px; fill: none; stroke: currentColor; stroke-width: 1.5; stroke-linecap: round; stroke-linejoin: round; }
.ami-stat__change [data-good] { font-weight: 500; }
.ami-stat__change [data-good="true"] { color: var(--good); }
.ami-stat__change [data-good="false"] { color: var(--bad); }
.ami-stat__chart { position: relative; }
.ami-stat__wait { display: block; border-radius: 4px; }
.ami-stat__value > i { width: 96px; height: 28px; margin-top: 4px; }
.ami-stat__change > i { width: 128px; height: 12px; margin-top: 3px; }
.ami-stat__chart > i { height: var(--ami-stat-chart, 40px); }
.ami-stat__footer { position: relative; margin: 14px -16px -14px; padding: 9px 16px; border-top: 1px solid var(--line); color: var(--muted); font-size: 12px; }
`;
