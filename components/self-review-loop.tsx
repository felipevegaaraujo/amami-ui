"use client";

import * as React from "react";

/*
 * Self-Review Loop: a writer rewrites until a critic lets it pass. The line climbs round by round
 * towards the score it needs. Self-contained; MIT, amami-ui.
 */

export type ReviewPhase = "writing" | "reviewing" | "done";
export type ReviewAgent = { id: string; name: string; color?: string };

export type ReviewRound = {
  id: string;
  /** What the writer did */
  draft: string;
  /** What the critic found */
  critique?: string;
  /** The critic's score, 0 to 100 */
  score?: number;
  phase?: ReviewPhase;
};

export type SelfReviewLoopProps = {
  /** Oldest first */
  rounds: ReviewRound[];
  writer?: ReviewAgent;
  critic?: ReviewAgent;
  /** The score a round needs to pass */
  threshold?: number;
  /** How many rounds the loop may take, 1 to 12 */
  maxRounds?: number;
  task?: string;
  title?: string;
  className?: string;
};

/* amami:shared core mark width series panel motion seen roll morph */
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

/** Grows and shrinks the element smoothly when its content changes height. */
function useMorph(ref: React.RefObject<HTMLElement | null>, ms = 300) {
  const last = React.useRef<{ height: number; width: number } | null>(null);
  const running = React.useRef<Animation | null>(null);
  React.useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const seen = running.current?.playState === "running" ? el.offsetHeight : last.current?.height;
    running.current?.cancel();
    const next = { height: el.offsetHeight, width: el.offsetWidth };
    const still = !window.matchMedia || window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!still && seen !== undefined && last.current?.width === next.width && Math.abs(seen - next.height) > 1 && el.animate) {
      running.current = el.animate(
        [{ height: `${seen}px`, overflow: "clip" }, { height: `${next.height}px`, overflow: "clip" }],
        { duration: ms, easing: "cubic-bezier(0.2, 0.8, 0.2, 1)" },
      );
    }
    last.current = next;
  });
}
/* amami:end */

const clamp = (n: number) => Math.min(100, Math.max(0, n));
const H = 148;
const TOP = 12;
const FOOT = 24;

export function SelfReviewLoop({
  rounds, writer = { id: "writer", name: "Writer" }, critic = { id: "critic", name: "Critic" },
  threshold = 85, maxRounds = 5, task, title = "Self-review", className,
}: SelfReviewLoopProps) {
  const root = React.useRef<HTMLElement>(null);
  const plot = React.useRef<HTMLDivElement>(null);
  const list = React.useRef<HTMLDivElement>(null);
  const width = useWidth(plot);
  useSeen(root);
  useMorph(list);
  const pass = clamp(Number.isFinite(threshold) ? threshold : 85);
  const limit = Math.min(12, Math.max(1, Math.floor(maxRounds) || 1));
  const slots = Math.max(limit, rounds.length);

  const rows = rounds.map((r) => ({
    ...r, phase: r.phase ?? "done",
    score: (r.phase ?? "done") === "done" && r.score !== undefined && Number.isFinite(r.score) ? clamp(r.score) : undefined,
  }));
  const scored = rows.flatMap((r, i) => (r.score === undefined ? [] : [{ i, score: r.score }]));
  const passedAt = rows.findIndex((r) => r.score !== undefined && r.score >= pass);
  const last = rows.at(-1);
  const busy = passedAt < 0 && !!last && last.phase !== "done";
  const over = passedAt < 0 && !busy && rounds.length >= limit;
  const best = scored.reduce<number | undefined>((top, s) => (top === undefined || s.score > top ? s.score : top), undefined);
  const state = passedAt >= 0 ? `Passed in ${passedAt + 1} ${passedAt ? "rounds" : "round"}`
    : busy ? `Round ${rows.length} of ${limit}, ${last!.phase}`
    : over ? `Stopped after ${rounds.length} ${rounds.length === 1 ? "round" : "rounds"}, not passed`
    : rows.length ? `Round ${rows.length} of ${limit} scored` : "Not started";
  const waiting = passedAt < 0 && rows.length ? Math.max(0, limit - rows.length) : 0;

  const x = (i: number) => ((i + 0.5) / slots) * width;
  const y = (s: number) => TOP + (1 - s / 100) * (H - TOP - FOOT);
  const from = scored.at(-1);

  return (
    <section
      ref={root} className={cx("ami ami-panel ami-srl", className)} aria-label={title}
      style={{ "--writer": writer.color ?? "var(--c1)", "--critic": critic.color ?? "var(--c5)" } as React.CSSProperties}
    >
      <Base />
      <MotionStyle />
      <PanelStyle />
      <SeriesStyle />
      <style href="ami-srl-1" precedence="ami">{css}</style>
      <header className="ami-head">
        <h3>{title}</h3>
        {task && <span className="ami-srl__task">{task}</span>}
        <span className="ami-head__end"><span role="status"><span key={state} className="ami-srl__state ami-swap"><Mark state={passedAt >= 0 ? "done" : busy ? "running" : over ? "stopped" : "queued"} />{state}</span></span></span>
      </header>
      <div className="ami-srl__body">
        <div className="ami-srl__chart">
          <p><b>{best === undefined ? "No score" : <Roll text={`${+best.toFixed(1)}`} />}</b><span>{best === undefined ? "yet" : "best of 100"}, needs {+pass.toFixed(1)} to pass</span></p>
          <div ref={plot} style={{ height: H }} aria-hidden="true">
            {width > 0 && (
              <svg width={width} height={H}>
                <path className="ami-srl__base" d={`M0 ${y(0)}H${width}`} />
                <path className="ami-srl__pass" d={`M0 ${y(pass)}H${width}`} />
                {passedAt >= 0 && <path className="ami-srl__good ami-draw" pathLength={1} style={{ "--i": 9 } as React.CSSProperties} d={`M${x(passedAt)} ${y(rows[passedAt].score!)}V${y(pass)}H${width}`} />}
                <text x={0} y={pass > 85 ? y(pass) + 15 : y(pass) - 6}>Pass {+pass.toFixed(1)}</text>
                {scored.slice(1).map((s, n) => <path key={s.i} className="ami-srl__line ami-draw" pathLength={1} d={`M${x(scored[n].i)} ${y(scored[n].score)}L${x(s.i)} ${y(s.score)}`} />)}
                {/* The round being worked on has no score yet, so its light leads to where it will land */}
                {busy && from && <path key={last!.phase} className="ami-srl__spark" data-who={last!.phase} pathLength={1} d={`M${x(from.i)} ${y(from.score)}H${x(rows.length - 1)}`} />}
                {Array.from({ length: slots }, (_, i) => {
                  const s = rows[i]?.score;
                  const now = busy && i === rows.length - 1;
                  return (
                    <g key={i}>
                      {s !== undefined ? <circle className="ami-srl__dot" cx={x(i)} cy={y(s)} r={i === passedAt ? 5 : 3.5} data-pass={i === passedAt || undefined} /> : <path className="ami-srl__tick" data-now={now || undefined} d={`M${x(i)} ${y(0)}v-6`} />}
                      <text x={x(i)} y={H - 6} textAnchor="middle" data-now={now || undefined}>{i + 1}</text>
                    </g>
                  );
                })}
              </svg>
            )}
          </div>
        </div>
        <div ref={list} className="ami-srl__list">
          {rows.length === 0 ? <p className="ami-srl__none">Rounds show up here once {writer.name} starts.</p> : (
            <ol>
              {rows.map((r, i) => {
                const before = scored.findLast((s) => s.i < i)?.score;
                const gain = r.score !== undefined && before !== undefined ? +(r.score - before).toFixed(1) : 0;
                return (
                  <li key={r.id} className="ami-in" style={{ "--i": i } as React.CSSProperties}>
                    <span className="ami-srl__n"><span className="ami-sr">Round </span>{i + 1}</span>
                    <div key={r.phase} className="ami-swap">
                      <p data-who="writer"><b>{writer.name}</b> {r.draft}</p>
                      {r.phase !== "done" ? <p className="ami-srl__now"><Mark state="running" /><span className="ami-shimmer">{r.phase === "writing" ? `${writer.name} is writing` : `${critic.name} is reading`}</span></p>
                        : r.critique && <p data-who="critic"><b>{critic.name}</b> {r.critique}</p>}
                    </div>
                    {r.phase === "done" && (
                      <p className="ami-srl__score ami-pop-in">
                        {r.score === undefined ? "No score" : <><b>{+r.score.toFixed(1)}<span className="ami-sr"> of 100</span></b>{i === passedAt ? <span>Passed</span> : gain !== 0 && <span data-good={gain > 0}>{gain > 0 ? "+" : "−"}{Math.abs(gain)}</span>}</>}
                      </p>
                    )}
                  </li>
                );
              })}
            </ol>
          )}
          {waiting > 0 && (
            <div className="ami-srl__left">
              {waiting} {waiting === 1 ? "round" : "rounds"} left if it doesn't pass
              {busy && <span aria-hidden="true">{Array.from({ length: waiting }, (_, i) => <i key={i} className="ami-sheen" />)}</span>}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

const css = `
.ami-srl { container-type: inline-size; }
.ami-srl__task { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ami-srl__state { display: flex; align-items: center; gap: 6px; padding-right: 6px; }
.ami-srl__chart { min-width: 0; padding: 14px 16px 10px; }
.ami-srl__chart p { display: flex; flex-wrap: wrap; align-items: baseline; gap: 0 8px; margin-bottom: 8px; }
.ami-srl__chart p b { font-size: 28px; font-weight: 600; line-height: 36px; letter-spacing: -0.04em; }
.ami-srl__chart p > span { color: var(--muted); }
.ami-srl__chart svg { display: block; overflow: visible; }
.ami-srl__chart path { fill: none; }
.ami-srl__base { stroke: var(--line); }
.ami-srl__pass { stroke: var(--strong); stroke-dasharray: 3 4; }
.ami-srl__good { stroke: var(--good); stroke-width: 1.5; }
.ami-srl__line { stroke: var(--ink); stroke-width: 1.5; }
.ami-srl__spark { stroke: var(--critic); stroke-width: 2; stroke-linecap: round; stroke-dasharray: 0.16 1; stroke-dashoffset: 0.16; animation: ami-srl-run 1.4s linear infinite; }
.ami-srl__spark[data-who="writing"] { stroke: var(--writer); }
@keyframes ami-srl-run { to { stroke-dashoffset: -1; } }
@media (prefers-reduced-motion: reduce) { .ami-srl__spark { display: none; } }
.ami-srl__tick { stroke: var(--strong); }
.ami-srl__tick[data-now] { stroke: var(--accent); stroke-width: 2; }
.ami-srl__dot { fill: var(--surface); stroke: var(--ink); stroke-width: 1.5; transform-box: fill-box; transform-origin: center; animation: ami-srl-land 360ms var(--ease) 480ms backwards; }
.ami-srl__dot[data-pass] { fill: var(--ink); }
@keyframes ami-srl-land { from { opacity: 0; transform: scale(0.2); } }
[data-unseen] .ami-srl__dot { animation-play-state: paused; }
.ami-srl__chart text { fill: var(--muted); font-size: 12px; }
.ami-srl__chart text[data-now] { fill: var(--accent); font-weight: 500; }
.ami-srl__list { min-width: 0; padding: 0 16px 6px; border-top: 1px solid var(--line); }
.ami-srl li { display: grid; grid-template-columns: 16px minmax(0, 1fr) auto; gap: 0 10px; padding: 11px 0; }
.ami-srl li + li { border-top: 1px solid var(--line); }
.ami-srl__n { color: var(--muted); }
.ami-srl li p { overflow-wrap: anywhere; }
.ami-srl li div p { color: var(--body); }
.ami-srl li div p + p { margin-top: 3px; }
.ami-srl li div p b { color: var(--ink); font-weight: 500; }
.ami-srl p[data-who]::before { content: ""; display: inline-block; width: 7px; height: 7px; margin: 0 7px 1px 0; border-radius: 50%; background: var(--writer); }
.ami-srl p[data-who="critic"]::before { background: var(--critic); }
.ami-srl li .ami-srl__now { display: flex; align-items: center; gap: 6px; color: var(--ink); }
.ami-srl__score { display: grid; justify-items: end; align-content: start; color: var(--muted); font-size: 12px; }
.ami-srl__score b { color: var(--ink); font-size: 14px; font-weight: 600; }
.ami-srl__score [data-good="true"] { color: var(--good); }
.ami-srl__score [data-good="false"] { color: var(--bad); }
.ami-srl__left { padding: 10px 0 10px 26px; border-top: 1px solid var(--line); color: var(--muted); }
.ami-srl__left > span { display: grid; gap: 8px; margin-top: 8px; }
.ami-srl__left i { display: block; width: 70%; height: 8px; border-radius: 4px; }
.ami-srl__left i:nth-child(even) { width: 52%; }
.ami-srl__none { padding: 14px 0; color: var(--muted); }
@container (min-width: 700px) {
  .ami-srl__body { display: grid; grid-template-columns: minmax(0, 5fr) minmax(0, 6fr); }
  .ami-srl__list { border-top: 0; border-left: 1px solid var(--line); }
}
`;
