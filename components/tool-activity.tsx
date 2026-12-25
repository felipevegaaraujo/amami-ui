"use client";

import * as React from "react";

/*
 * Tool Activity: which tools an agent used, day by day. A row per tool, a column per day, and
 * a dot that is bigger the more it was used. MIT, amami-ui.
 */

export type ActivityTool = { id: string; name: string; color?: string };
/** Counts are per tool id */
export type ActivityDay = { label: string; counts: Record<string, number> };

export type ToolActivityProps = {
  tools: ActivityTool[];
  /** Oldest first; the last one is today */
  days: ActivityDay[];
  /** What a count is */
  unit?: string;
  title?: string;
  actionLabel?: string;
  onAction?: () => void;
  className?: string;
};

/* amami:shared core width series pick panel motion seen roll */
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
/* amami:end */

const whole = (n: number) => n.toLocaleString("en-US");

export function ToolActivity({
  tools, days, unit = "calls", title = "Tool activity", actionLabel = "Open", onAction, className,
}: ToolActivityProps) {
  const plot = React.useRef<HTMLDivElement>(null);
  const width = useWidth(plot);
  const root = React.useRef<HTMLElement>(null);
  useSeen(root);
  // The first dots come in a wave; one that lights up later pops at once
  const [settled, setSettled] = React.useState(false);
  React.useEffect(() => { const t = setTimeout(() => setSettled(true), 1600); return () => clearTimeout(t); }, []);
  const [at, setAt] = React.useState<{ tool: number; day: number } | null>(null);

  const get = (tool: ActivityTool, day?: ActivityDay) => {
    const n = day?.counts?.[tool.id];
    return n !== undefined && Number.isFinite(n) && n > 0 ? n : 0;
  };
  const most = Math.max(1, ...tools.flatMap((t) => days.map((d) => get(t, d))));
  const onDay = (d?: ActivityDay) => tools.reduce((sum, t) => sum + get(t, d), 0);
  const total = days.reduce((sum, d) => sum + onDay(d), 0);
  const cell = (width || 560) / Math.max(1, days.length);
  const largest = Math.max(4, Math.min(22, cell - 2));
  const widest = Math.max(2, ...days.map((d) => d.label.length)) * 7 + 10;
  const every = Math.max(1, Math.ceil(widest / cell));

  // The data may have shrunk since the dot was picked
  const pick = at && tools[at.tool] && days[at.day] ? at : null;
  const readout = pick
    ? `${tools[pick.tool].name}, ${pick.day === days.length - 1 ? "today" : days[pick.day].label}: ${whole(get(tools[pick.tool], days[pick.day]))} ${unit}`
    : days.length ? `${whole(onDay(days[days.length - 1]))} today` : "";

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") return setAt(null);
    const from = pick ?? { tool: 0, day: days.length - 1 };
    const move = { ArrowLeft: [0, -1], ArrowRight: [0, 1], ArrowUp: [-1, 0], ArrowDown: [1, 0], Home: [0, -Infinity], End: [0, Infinity] }[e.key];
    if (!move) return;
    e.preventDefault();
    setAt({
      tool: Math.min(tools.length - 1, Math.max(0, from.tool + move[0])),
      day: Math.min(days.length - 1, Math.max(0, from.day + move[1])),
    });
  };

  return (
    <section ref={root} className={cx("ami ami-panel ami-tools", className)} aria-label={title}>
      <Base />
      <PanelStyle />
      <MotionStyle />
      <SeriesStyle />
      <style href="ami-tools-2" precedence="ami">{css}</style>
      <header className="ami-head">
        <h3>{title}</h3>
        {onAction && <span className="ami-head__end"><button type="button" className="ami-btn" onClick={onAction}>{actionLabel}</button></span>}
      </header>
      <div className="ami-tools__sum">
        <p><b><Roll text={whole(total)} /></b> {unit} in {days.length} {days.length === 1 ? "day" : "days"}</p>
        <p role="status">{readout}</p>
      </div>
      {tools.length === 0 || days.length === 0 ? <p className="ami-tools__empty">Tools show up here once the agent uses one.</p> : (
        <div
          className="ami-tools__field" data-picking={pick ? "" : undefined} role="group" tabIndex={0} aria-label={`${unit} per tool and day. Use the arrow keys to read each one`}
          onKeyDown={onKeyDown} onFocus={(e) => { if (e.currentTarget.matches(":focus-visible") && !pick) setAt({ tool: 0, day: days.length - 1 }); }}
          onBlur={() => setAt(null)} onPointerLeave={() => setAt(null)}
        >
          {tools.map((t, row) => {
            const sum = days.reduce((n, d) => n + get(t, d), 0);
            return (
              <div key={t.id} className="ami-tools__row" data-on={pick?.tool === row || undefined} style={{ "--dye": t.color ?? series(row) } as React.CSSProperties}>
                <span className="ami-tools__name" title={t.name}>{t.name}</span>
                <div ref={row === 0 ? plot : undefined} className="ami-tools__dots" aria-hidden="true">
                  {days.map((d, col) => {
                    const n = get(t, d);
                    // Area, not width, follows the count
                    const size = n ? Math.max(4, Math.sqrt(n / most) * largest) : 3;
                    return (
                      <span key={col} data-col={pick?.day === col || undefined} onPointerEnter={() => setAt({ tool: row, day: col })}>
                        <i key={n ? "on" : "off"} className="ami-in" data-none={n ? undefined : ""} data-hit={(pick?.tool === row && pick.day === col) || undefined} style={{ width: size, height: size, "--i": settled ? 0 : row + col } as React.CSSProperties} />
                      </span>
                    );
                  })}
                </div>
                <span className="ami-tools__total"><Roll text={whole(sum)} /></span>
              </div>
            );
          })}
          <div className="ami-tools__row ami-tools__days" aria-hidden="true">
            <span className="ami-tools__name" />
            <div className="ami-tools__dots">
              {days.map((d, col) => {
                const today = col === days.length - 1;
                return <span key={col}>{(pick ? pick.day === col : (days.length - 1 - col) % every === 0) && <b data-today={today || undefined}>{d.label}</b>}</span>;
              })}
            </div>
            <span className="ami-tools__total" />
          </div>
        </div>
      )}
    </section>
  );
}

const css = `
.ami-tools { container-type: inline-size; }
.ami-tools__sum { display: flex; flex-wrap: wrap; align-items: baseline; justify-content: space-between; gap: 0 16px; padding: 14px 16px 8px; color: var(--muted); }
.ami-tools__sum b { margin-right: 4px; color: var(--ink); font-size: 28px; font-weight: 600; line-height: 1.2; letter-spacing: -0.04em; }
.ami-tools__sum p:last-child { min-height: 21px; color: var(--ink); overflow-wrap: anywhere; }
.ami-tools__empty { padding: 4px 16px 20px; color: var(--muted); }
.ami-tools__field { margin: 0 6px 8px; padding: 0 10px 4px; border-radius: 8px; }
.ami-tools__field:focus-visible { outline-offset: 0; }
.ami-tools__row { display: grid; grid-template-columns: 116px minmax(0, 1fr) 52px; align-items: center; }
.ami-tools__name { padding-right: 12px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ami-tools__total { text-align: right; }
.ami-tools__row[data-on] :is(.ami-tools__name, .ami-tools__total) { font-weight: 600; }
.ami-tools__dots { display: flex; }
.ami-tools__dots > span { flex: 1 1 0; min-width: 0; display: grid; place-items: center; height: 32px; }
.ami-tools__dots > span[data-col] { background: linear-gradient(var(--strong), var(--strong)) center / 1px 100% no-repeat; }
.ami-tools__dots i { border-radius: 50%; background: var(--dye); transition: width 240ms var(--ease), height 240ms var(--ease), opacity 160ms; animation-name: ami-tools-pop; animation-duration: 340ms; animation-timing-function: cubic-bezier(0.3, 1.5, 0.5, 1); }
.ami-tools__field[data-picking] .ami-tools__row:not([data-on]) .ami-tools__dots > span:not([data-col]) i { opacity: 0.25; }
.ami-tools__dots i[data-none] { background: var(--strong); }
.ami-tools__dots i[data-hit] { outline: 2px solid var(--surface); box-shadow: 0 0 0 3px var(--ink); }
.ami-tools__days .ami-tools__dots > span { height: 24px; }
.ami-tools__days b { color: var(--muted); font-size: 12px; font-weight: 400; white-space: nowrap; }
.ami-tools__days b[data-today] { color: var(--ink); font-weight: 500; }
@container (max-width: 520px) {
  .ami-tools__row { grid-template-columns: minmax(0, 1fr) auto; }
  .ami-tools__row .ami-tools__dots { grid-row: 2; grid-column: 1 / -1; }
  .ami-tools__row:not(.ami-tools__days) { padding-top: 6px; }
  .ami-tools__days > .ami-tools__name { display: none; }
}
@keyframes ami-tools-pop { from { opacity: 0; transform: scale(0); } }
`;
