"use client";

import * as React from "react";

/*
 * Belief Trail: how an agent's answer to a yes-or-no question moves with every source it
 * reads. One scale from no to yes, one line running down it. Self-contained; MIT, amami-ui.
 */

export type BeliefSource = {
  id: string;
  title: string;
  /** Where it comes from: a site, an app */
  domain?: string;
  /** The source's logo, about 14px */
  icon?: React.ReactNode;
  href?: string;
  /** How sure the agent is afterwards that the answer is yes, 0 to 100. Leave it out while it reads. */
  belief?: number;
  /** Why it moved, in a sentence */
  note?: string;
};

export type BeliefTrailProps = {
  /** In reading order */
  sources: BeliefSource[];
  /** How many sources the agent plans to read; the ones to come keep their place */
  expected?: number;
  /** How sure it was before reading anything */
  prior?: number;
  labels?: { no: string; yes: string };
  agent?: { id: string; name: string };
  question?: string;
  title?: string;
  className?: string;
};

/* amami:shared core mark panel series motion seen */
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

// Six colours for telling things apart (agents, models, series). Fixed order, checked for
// colour-blind separation in both themes. Fills and lines only: text stays in --ink or --muted.
const seriesCss = `
.ami { --c1: #0070f3; --c2: #008573; --c3: #d98200; --c4: #eb367f; --c5: #7928ca; --c6: #5f8f00; --c0: #8f8f8f; }
:is(.dark, [data-theme="dark"]) .ami { --c1: #3291ff; --c2: #0f9482; --c3: #d98a1a; --c4: #eb367f; --c5: #9d5bd2; --c6: #7da32b; --c0: #7d7d7d; }
`;

function SeriesStyle() {
  return <style href="ami-series-2" precedence="ami-base">{seriesCss}</style>;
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

const LABELS = { no: "No", yes: "Yes" };
const clamp = (n: number) => Math.min(100, Math.max(0, n));
const signed = (n: number) => (n === 0 ? "0" : `${n > 0 ? "+" : "−"}${Math.abs(n)}`);
type Piece = { way: string; from: number; to: number };
const way = (n: number) => (n > 0 ? "yes" : n < 0 ? "no" : "flat");

/** Half a row of the trail. It draws downwards with a spark at its tip; the lower half of the row above goes first. */
function Half({ piece, end, wait }: { piece: Piece; end: "top" | "bottom"; wait: number }) {
  return (
    <span className="ami-belief__half" data-end={end} style={{ "--wait": `${wait}ms`, "--from": `${piece.from}%`, "--to": `${piece.to}%` } as React.CSSProperties}>
      <svg viewBox="0 0 100 50" preserveAspectRatio="none"><path data-way={piece.way} d={`M${piece.from} 0L${piece.to} 50`} /></svg>
      {piece.way !== "wait" && <b />}
    </span>
  );
}

export function BeliefTrail({
  sources, expected, prior = 50, labels = LABELS, agent, question, title = "Belief trail", className,
}: BeliefTrailProps) {
  const root = React.useRef<HTMLElement>(null);
  useSeen(root);
  const start = Number.isFinite(prior) ? clamp(prior) : 50;
  const unique = sources.filter((s, i) => sources.findIndex((o) => o.id === s.id) === i);
  let now = start;
  const rows = unique.map((source) => {
    const before = now;
    const read = source.belief !== undefined;
    // A broken number keeps the belief from before
    if (Number.isFinite(source.belief)) now = clamp(source.belief!);
    return { source, read, before, after: now, shift: Math.round(now) - Math.round(before) };
  });
  // What was there at first comes in one after another, what follows comes in at once
  const [first] = React.useState(rows.length);
  const beat = (i: number) => (i < first ? i * 220 : 0);
  const plan = Number.isFinite(expected) ? Math.max(0, Math.floor(expected!)) : 0;
  const total = Math.max(plan, rows.length);
  const toCome = Math.min(40, total - rows.length);
  const readCount = rows.filter((r) => r.read).length;
  const settled = rows.length > 0 && readCount === total;
  const final = Math.round(now);
  const answer = final === 50 ? "Undecided" : final > 50 ? labels.yes : labels.no;
  const sure = `${Math.max(final, 100 - final)}% sure`;
  const status = settled ? (final === 50 ? answer : `${answer}, ${sure}`) : total ? `Read ${readCount} of ${total}` : "Nothing read yet";

  return (
    <section ref={root} className={cx("ami ami-panel ami-belief", className)} aria-label={title}>
      <Base />
      <PanelStyle />
      <SeriesStyle />
      <MotionStyle />
      <style href="ami-belief-1" precedence="ami">{css}</style>
      <header className="ami-head">
        <h3>{title}</h3>
        <span role="status">{status}</span>
        {agent && <span className="ami-head__end ami-belief__agent">{agent.name}</span>}
      </header>
      {question && <p className="ami-belief__question">{question}</p>}
      {total === 0 ? <p className="ami-belief__empty">Sources show up here as the agent reads them.</p> : (
        <>
          <div className="ami-belief__row ami-belief__scale" aria-hidden="true">
            <span>Source</span>
            <span><span data-way="no">{labels.no}</span><span data-way="yes">{labels.yes}</span></span>
            <span>Shift</span>
          </div>
          <ol>
            {rows.map(({ source, read, before, after, shift }, i) => {
              const next = rows[i + 1];
              const top = i === 0 ? before : (before + after) / 2;
              return (
                <li key={source.id} className="ami-belief__row ami-in" style={{ "--i": i < first ? i : 0 } as React.CSSProperties}>
                  <div className="ami-belief__text">
                    <span className="ami-belief__title">
                      {source.icon && <span className="ami-belief__icon" aria-hidden="true">{source.icon}</span>}
                      <span className={read ? undefined : "ami-shimmer"}>{source.href ? <a href={source.href}>{source.title}</a> : source.title}</span>
                    </span>
                    {source.domain && <span className="ami-belief__meta">{source.domain}</span>}
                    {source.note && <p className="ami-swap">{source.note}</p>}
                  </div>
                  <div className="ami-belief__track" aria-hidden="true">
                    {read && <span className="ami-belief__rung" style={{ "--wait": `${beat(i) + 420}ms` } as React.CSSProperties} />}
                    <Half key={read ? "read" : "wait"} end="top" wait={beat(i) + (read ? 200 : 260)} piece={read ? { way: way(shift), from: top, to: after } : { way: "wait", from: before, to: before }} />
                    {read && next && <Half key={next.read ? "on" : "next"} end="bottom" wait={beat(i + 1)} piece={next.read ? { way: way(next.shift), from: after, to: (after + next.after) / 2 } : { way: "wait", from: after, to: after }} />}
                    {read && !next && <Half key={settled ? "end" : "later"} end="bottom" wait={beat(i + 1)} piece={{ way: settled ? "flat" : "wait", from: after, to: after }} />}
                    {i === 0 && <i data-start="" style={{ left: `${before}%` }} />}
                    <i key={read ? "dot" : "reading"} data-way={read ? way(shift) : "wait"} style={{ left: `${after}%`, "--wait": `${beat(i) + 400}ms` } as React.CSSProperties} />
                  </div>
                  <span className="ami-belief__shift">
                    {read ? (
                      <>
                        <span aria-hidden="true" className="ami-swap">{signed(shift)}</span>
                        <span className="ami-sr">{shift === 0 ? "Did not move it" : `Moved ${Math.abs(shift)} points toward ${shift > 0 ? labels.yes : labels.no}`}, now at {Math.round(after)} of 100</span>
                      </>
                    ) : <><Mark state="running" /><span className="ami-sr">Reading</span></>}
                  </span>
                </li>
              );
            })}
            {Array.from({ length: toCome }, (_, i) => (
              <li key={`next${i}`} className="ami-belief__row" data-next="">
                <span className="ami-belief__text">Source {rows.length + i + 1}, not read yet</span>
                <span className="ami-belief__track" aria-hidden="true" />
              </li>
            ))}
          </ol>
          <div className="ami-belief__row ami-belief__verdict" data-settled={settled || undefined}>
            <span className="ami-belief__text">{settled ? <><b>{answer}</b>{final !== 50 && <span className="ami-swap">{sure}</span>}</> : "The verdict lands here"}</span>
            <span className="ami-belief__track" aria-hidden="true">
              {settled && <><Half end="top" wait={beat(rows.length) + 200} piece={{ way: "flat", from: now, to: now }} /><i data-way="end" style={{ left: `${now}%`, "--wait": `${beat(rows.length) + 440}ms` } as React.CSSProperties} /></>}
            </span>
          </div>
        </>
      )}
    </section>
  );
}

const css = `
.ami-belief { container-type: inline-size; }
.ami-belief__agent { padding-right: 6px; color: var(--muted); }
.ami-belief__question { padding: 14px 16px 2px; font-size: 16px; font-weight: 500; letter-spacing: -0.02em; line-height: 1.35; text-wrap: balance; }
.ami-belief__empty { padding: 20px 16px; color: var(--muted); }
.ami-belief__row { display: grid; grid-template-columns: minmax(0, 1fr) clamp(84px, 42%, 420px) 40px; column-gap: 16px; align-items: center; padding: 0 16px; }
.ami-belief__scale { padding-top: 12px; padding-bottom: 4px; color: var(--muted); font-size: 12px; }
.ami-belief__scale > :nth-child(2) { display: flex; justify-content: space-between; }
.ami-belief__scale [data-way]::before { content: ""; display: inline-block; width: 7px; height: 7px; margin-right: 5px; border-radius: 50%; background: var(--c4); }
.ami-belief__scale [data-way="yes"]::before { background: var(--c1); }
.ami-belief__scale > :last-child { text-align: right; }
.ami-belief ol > li + li > .ami-belief__text { border-top: 1px solid var(--line); }
.ami-belief__text { align-self: stretch; display: flex; flex-direction: column; justify-content: center; min-width: 0; min-height: 52px; padding: 9px 0; }
.ami-belief__title { display: flex; align-items: flex-start; gap: 7px; font-weight: 500; line-height: 1.35; overflow-wrap: anywhere; }
.ami-belief__title > :last-child { min-width: 0; }
.ami-belief__icon { flex: none; display: inline-grid; place-items: center; width: 14px; height: 19px; }
.ami-belief__icon > :is(svg, img) { max-width: 14px; max-height: 14px; }
.ami-belief a { color: inherit; text-decoration: underline; text-decoration-color: var(--strong); text-underline-offset: 3px; }
.ami-belief a:hover { color: var(--accent); text-decoration-color: currentColor; }
.ami-belief__meta { color: var(--muted); font-size: 12px; }
.ami-belief__text p { margin-top: 1px; color: var(--body); font-size: 13px; line-height: 1.4; }
.ami-belief__track { position: relative; align-self: stretch; margin: 0 6px; background: linear-gradient(var(--line), var(--line)) 50% 0 / 1px 100% no-repeat; }
.ami-belief__track::before, .ami-belief__track::after { content: ""; position: absolute; inset: 0 auto 0 0; border-left: 1px solid var(--line); }
.ami-belief__track::after { inset: 0 0 0 auto; }
.ami-belief__half { position: absolute; z-index: 1; inset: 0 0 50%; }
.ami-belief__half[data-end="bottom"] { inset: 50% 0 0; }
.ami-belief__half svg { display: block; width: 100%; height: 100%; overflow: visible; animation: ami-belief-down 260ms linear var(--wait) backwards; }
.ami-belief__half b { position: absolute; width: 7px; height: 7px; margin: -3.5px; border-radius: 50%; background: var(--ink); opacity: 0; animation: ami-belief-spark 260ms linear var(--wait); }
.ami-belief__rung { position: absolute; inset: 50% 0 auto; border-top: 1px dashed var(--line); transform-origin: left; animation: ami-grow-x 500ms var(--ease) var(--wait) backwards; }
@keyframes ami-belief-down { from { clip-path: inset(0 -12px 100%); } to { clip-path: inset(0 -12px 0); } }
@keyframes ami-belief-spark { from { top: 0; left: var(--from); opacity: 1; } to { top: 100%; left: var(--to); opacity: 1; } }
@keyframes ami-belief-land { from { scale: 0; } 60% { scale: 1.35; } }
@keyframes ami-belief-pulse { 50% { box-shadow: 0 0 0 5px color-mix(in srgb, var(--accent) 20%, transparent); } }
[data-unseen] .ami-belief__track * { animation-play-state: paused; }
.ami-belief__track path { fill: none; stroke: var(--c0); stroke-width: 2; vector-effect: non-scaling-stroke; stroke-linecap: round; }
.ami-belief__track path[data-way="yes"] { stroke: var(--c1); }
.ami-belief__track path[data-way="no"] { stroke: var(--c4); }
.ami-belief__track path[data-way="wait"] { stroke: var(--strong); stroke-dasharray: 3 4; stroke-width: 1.5; }
.ami-belief__track i { position: absolute; z-index: 2; top: 50%; width: 11px; height: 11px; border: 2px solid var(--surface); border-radius: 50%; background: var(--c0); transform: translate(-50%, -50%); animation: ami-belief-land 360ms var(--ease) var(--wait, 0ms) backwards; }
.ami-belief__track i[data-way="yes"] { background: var(--c1); }
.ami-belief__track i[data-way="no"] { background: var(--c4); }
.ami-belief__track i[data-way="wait"] { width: 9px; height: 9px; border: 1.5px solid var(--accent); background: var(--surface); animation: ami-belief-pulse 1.8s ease-in-out infinite; }
.ami-belief__track i[data-start] { top: 0; width: 7px; height: 7px; border: 1.5px solid var(--c0); background: var(--surface); }
.ami-belief__track i[data-way="end"] { width: 13px; height: 13px; background: var(--ink); }
.ami-belief__shift { display: flex; justify-content: flex-end; font-weight: 500; }
.ami-belief li[data-next] { color: var(--muted); }
.ami-belief__verdict { border-top: 1px solid var(--line); color: var(--muted); }
.ami-belief__verdict > .ami-belief__text { flex-direction: row; justify-content: flex-start; align-items: baseline; gap: 10px; align-self: center; min-height: 0; padding: 14px 0; }
.ami-belief__verdict b { color: var(--ink); font-size: 28px; font-weight: 600; letter-spacing: -0.04em; line-height: 1.15; transform-origin: left; animation: ami-belief-land 420ms var(--ease) 200ms backwards; }
.ami-belief__verdict[data-settled] .ami-belief__text > span { color: var(--body); }
@container (max-width: 480px) {
  .ami-belief__row { grid-template-columns: minmax(0, 1fr) 88px 28px; column-gap: 10px; padding-inline: 12px; }
  .ami-belief__question { padding-inline: 12px; }
  .ami-belief__verdict > .ami-belief__text { flex-wrap: wrap; column-gap: 8px; }
}
`;
