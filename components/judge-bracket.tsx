"use client";

import * as React from "react";

/*
 * Judge Bracket: a judge compares answers two at a time until one is left. Open a match to read
 * both answers and why one won. Self-contained; MIT, amami-ui.
 */

export type Contender = {
  id: string;
  /** What makes this attempt different */
  name: string;
  icon?: React.ReactNode;
  /** A quiet line like "118 words" */
  meta?: string;
  output?: string;
};

export type Verdict = {
  winner: string;
  reason?: string;
  /** For the upper and the lower contender */
  scores?: [number, number];
};

export type JudgeBracketProps = {
  /** In seed order; neighbours meet first. Any number: spare places are byes */
  contenders: Contender[];
  /** By match, "round:match" from 0, e.g. "0:2" is the third match of the first round */
  verdicts?: Record<string, Verdict>;
  /** The match being judged, same key */
  judging?: string;
  judge?: string;
  task?: string;
  /** Shows the button that uses the winner */
  onPick?: (winner: Contender) => void;
  title?: string;
  className?: string;
};

/* amami:shared core mark width panel firm motion seen morph */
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

/** For buttons that decide: the second click of a double click and a held Enter don't count. */
const firm = (act: () => void) => ({
  onClick: (e: React.MouseEvent) => { if (e.detail < 2) act(); },
  onKeyDown: (e: React.KeyboardEvent) => { if (e.repeat && e.key === "Enter") e.preventDefault(); },
});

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

/** undefined is not known yet, null is an empty place */
type Side = Contender | null | undefined;
type Match = { key: string; round: number; at: number; sides: [Side, Side]; winner: Side; verdict?: Verdict; bye: boolean };

const BOX = 66;
const GAP = 14;
const LANE = 32;

function build(contenders: Contender[], verdicts: Record<string, Verdict>): Match[][] {
  if (contenders.length < 2) return [];
  const size = 2 ** Math.ceil(Math.log2(contenders.length));
  let slots: Side[] = Array.from({ length: size }, (_, i) => contenders[i] ?? null);
  const rounds: Match[][] = [];
  for (let round = 0; slots.length > 1; round++) {
    const matches = Array.from({ length: slots.length / 2 }, (_, at): Match => {
      const key = `${round}:${at}`;
      const sides: [Side, Side] = [slots[at * 2], slots[at * 2 + 1]];
      const [a, b] = sides;
      const bye = a === null || b === null;
      const verdict = verdicts[key];
      // A verdict only counts once both are known, and for one of them
      const winner = bye ? (a === null ? b : a) : a && b && verdict ? sides.find((s) => s!.id === verdict.winner) : undefined;
      return { key, round, at, sides, winner, verdict: winner && !bye ? verdict : undefined, bye };
    });
    rounds.push(matches);
    slots = matches.map((m) => m.winner);
  }
  return rounds;
}
const roundName = (round: number, total: number) => (round === total - 1 ? "Final" : round === total - 2 ? "Semi-finals" : round === total - 3 ? "Quarter-finals" : `Round ${round + 1}`);

export function JudgeBracket({ contenders, verdicts = {}, judging, judge, task, onPick, title = "Judge", className }: JudgeBracketProps) {
  const id = React.useId();
  const root = React.useRef<HTMLElement>(null);
  const panel = React.useRef<HTMLDivElement>(null);
  useSeen(root);
  useMorph(panel);
  const body = React.useRef<HTMLDivElement>(null);
  const nodes = React.useRef(new Map<string, HTMLButtonElement>());
  const width = useWidth(body);
  const [picked, setPicked] = React.useState<string | null>(null);

  const rounds = build(contenders, verdicts);
  const all = rounds.flat();
  const real = all.filter((m) => !m.bye);
  const decided = real.filter((m) => m.verdict);
  const champion = contenders.length === 1 ? contenders[0] : rounds.at(-1)?.[0].winner ?? undefined;
  const active = real.find((m) => m.key === judging && !m.verdict && m.sides[0] && m.sides[1]);
  const shown = real.find((m) => m.key === picked) ?? active ?? decided.at(-1) ?? real[0];

  const col = rounds.length ? (width - (rounds.length - 1) * LANE) / rounds.length : 0;
  const wide = width > 0 && col >= 150;
  const step = BOX + GAP;
  const y = (m: { round: number; at: number }) => (m.at + 0.5) * step * 2 ** m.round - step / 2 + BOX / 2;
  const height = rounds.length ? rounds[0].length * step - GAP : 0;

  const go = (e: React.KeyboardEvent, m: Match) => {
    if (e.key === "Escape" && picked !== null) { e.preventDefault(); setPicked(null); return; }
    const to = {
      ArrowRight: rounds[m.round + 1]?.[m.at >> 1],
      ArrowLeft: rounds[m.round - 1]?.slice(m.at * 2, m.at * 2 + 2).find((x) => !x.bye),
      ArrowDown: rounds[m.round].slice(m.at + 1).find((x) => !x.bye),
      ArrowUp: rounds[m.round].slice(0, m.at).findLast((x) => !x.bye),
    }[e.key];
    if (!e.key.startsWith("Arrow")) return;
    e.preventDefault();
    if (to) nodes.current.get(to.key)?.focus();
  };
  const sideName = (s: Side) => (s ? s.name : s === null ? "No opponent" : "To be decided");

  const renderMatch = (m: Match) => {
    if (m.bye) {
      const only = m.sides.find(Boolean);
      return only ? <div className="ami-jb__bye"><b title={only.name}>{only.name}</b><span>Goes straight on</span></div> : null;
    }
    const now = active?.key === m.key;
    return (
      <button
        type="button" className="ami-card ami-jb__match" data-now={now || undefined} aria-pressed={shown?.key === m.key} aria-controls={`${id}-open`}
        ref={(n) => { if (n) nodes.current.set(m.key, n); else nodes.current.delete(m.key); }}
        onClick={() => setPicked(picked === m.key ? null : m.key)} onKeyDown={(e) => go(e, m)}
      >
        <span className="ami-sr">{roundName(m.round, rounds.length)}, match {m.at + 1}: </span>
        {m.sides.map((s, i) => {
          const won = !!s && m.winner?.id === s.id;
          return (
            <span key={i} className="ami-jb__side" data-won={won || undefined} data-known={!!s || undefined}>
              {s?.icon && <span className="ami-jb__icon" aria-hidden="true">{s.icon}</span>}
              <span key={s?.id ?? "open"} className={cx("ami-jb__name", now && "ami-shimmer", m.round > 0 && s && "ami-jb__arrive")}>{sideName(s)}</span>
              {won && m.round === rounds.length - 1 && <svg className="ami-jb__cup" viewBox="0 0 16 16" aria-hidden="true"><path d="M5 3h6v3.5a3 3 0 0 1-6 0zM5 4H3v1a2 2 0 0 0 2 2M11 4h2v1a2 2 0 0 1-2 2M8 9.5V12M5.5 13h5" /></svg>}
              {m.verdict?.scores && <span className="ami-jb__score">{m.verdict.scores.every(Number.isInteger) ? m.verdict.scores[i] : m.verdict.scores[i].toFixed(1)}</span>}
              {won ? <><Mark state="done" /><span className="ami-sr">won{i ? "" : ","} </span></> : now && i === 0 ? <><Mark state="running" /><span className="ami-sr">being judged, </span></> : i === 0 && <span className="ami-sr">, </span>}
            </span>
          );
        })}
      </button>
    );
  };

  const state = champion ? `${champion.name} wins` : active ? `Judging, ${decided.length} of ${real.length} decided` : real.length ? `${decided.length} of ${real.length} decided` : "Nothing to judge yet";
  return (
    <section ref={root} className={cx("ami ami-panel ami-jb", className)} aria-label={title}>
      <Base />
      <MotionStyle />
      <PanelStyle />
      <style href="ami-jb-1" precedence="ami">{css}</style>
      <header className="ami-head">
        <h3>{title}</h3>
        {task && <span className="ami-jb__task">{task}</span>}
        <span className="ami-head__end">
          <span role="status" className="ami-jb__state"><Mark state={champion ? "done" : active ? "running" : "queued"} />{state}</span>
          {champion && onPick && <button type="button" className="ami-btn" data-kind="primary" {...firm(() => onPick(champion))}>Use the winner</button>}
        </span>
      </header>

      {rounds.length === 0 ? (
        <p className="ami-jb__none">{contenders.length ? "One answer has nothing to be compared with." : "Answers show up here, two at a time, once there are some to compare."}</p>
      ) : (
        <div className="ami-jb__pad">
          <div ref={body} className="ami-jb__body" data-wide={wide || undefined} style={wide ? { height: height + 26 } : undefined}>
            {wide && (
              <svg width={width} height={height} aria-hidden="true">
                {rounds.slice(0, -1).flat().map((m) => {
                  if (m.winner === null) return null;
                  const x0 = m.round * (col + LANE) + col;
                  const y0 = y(m);
                  // Ends at the place in the next match it feeds, not at its middle
                  const y1 = y({ round: m.round + 1, at: m.at >> 1 }) + (m.at % 2 ? BOX / 4 : -BOX / 4);
                  const s = Math.sign(y1 - y0) || 1;
                  const r = Math.min(8, Math.abs(y1 - y0) / 2);
                  const mid = x0 + LANE / 2;
                  const d = `M${x0} ${y0}H${mid - r}Q${mid} ${y0} ${mid} ${y0 + s * r}V${y1 - s * r}Q${mid} ${y1} ${mid + r} ${y1}H${x0 + LANE}`;
                  return (
                    <g key={m.key}>
                      {m.winner ? <path className="ami-draw" pathLength={1} d={d} /> : <path data-open="" d={d} />}
                      {champion && m.winner?.id === champion.id && <path className="ami-draw" pathLength={1} data-way="" d={d} style={{ "--i": 5 + m.round * 8 } as React.CSSProperties} />}
                    </g>
                  );
                })}
              </svg>
            )}
            {rounds.map((matches, r) => (
              <div key={r} role="group" aria-labelledby={`${id}-r${r}`}>
                <h4 id={`${id}-r${r}`} style={wide ? { position: "absolute", top: 0, left: r * (col + LANE) } : undefined}>{roundName(r, rounds.length)}</h4>
                <ul>
                  {matches.filter((m) => !m.bye || m.sides.some(Boolean)).map((m) => (
                    <li key={m.key} className="ami-in" style={{ "--i": r * 2 + m.at, ...(wide && { position: "absolute", left: r * (col + LANE), top: 26 + y(m) - BOX / 2, width: col, height: BOX }) } as React.CSSProperties}>{renderMatch(m)}</li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      )}

      {shown && (
        <div ref={panel} id={`${id}-open`} role="region" aria-label="Match" className="ami-jb__open">
          <p className="ami-jb__why" aria-live="polite">
            <b>{roundName(shown.round, rounds.length)}, match {shown.at + 1}</b>
            <span key={`${shown.key}${!!shown.verdict}`} className="ami-swap">{shown.verdict ? shown.verdict.reason ?? `${shown.winner?.name} won.` : shown === active ? `${judge ?? "The judge"} is reading both.` : "Not judged yet."}</span>
            {judge && shown.verdict && <span className="ami-jb__by">Judged by {judge}</span>}
          </p>
          <div key={shown.key} className="ami-jb__pair ami-swap">
            {shown.sides.map((s, i) => (
              <div key={i}>
                <p>
                  <b>{sideName(s)}</b>
                  {s?.meta && <span>{s.meta}</span>}
                  {s && shown.winner?.id === s.id && <span className="ami-jb__won"><Mark state="done" />Won</span>}
                </p>
                {s ? <blockquote>{s.output ?? "No text for this answer."}</blockquote> : <blockquote>Waits for the round before.</blockquote>}
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}

const css = `
.ami-jb { container-type: inline-size; }
.ami-jb__task { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ami-jb__state { display: flex; align-items: center; gap: 6px; min-height: 32px; padding-right: 6px; }
.ami-jb__none { padding: 28px 16px; color: var(--muted); }
.ami-jb__pad { padding: 14px 16px 16px; background: var(--bg); }
.ami-jb__body { position: relative; display: grid; gap: 14px; }
.ami-jb__body[data-wide] { display: block; }
.ami-jb__body h4 { color: var(--muted); font-size: 12px; font-weight: 400; }
.ami-jb__body ul { display: grid; gap: 8px; margin-top: 6px; }
.ami-jb__body[data-wide] ul { display: block; margin: 0; }
.ami-jb__body > svg { position: absolute; left: 0; top: 26px; }
.ami-jb__body > svg path { fill: none; stroke: var(--strong); stroke-width: 1.25; }
.ami-jb__body > svg path[data-open] { stroke-dasharray: 3 4; }
.ami-jb__body > svg path[data-way] { stroke: var(--ink); stroke-width: 1.75; }
.ami-jb__match { display: grid; grid-template-rows: 1fr 1fr; width: 100%; height: ${BOX}px; padding: 0; text-align: left; cursor: pointer; }
.ami-jb__match:is(:hover, [aria-pressed="true"]) { border-color: var(--strong); }
.ami-jb__match[aria-pressed="true"] { border-color: var(--ink); }
.ami-jb__side { display: flex; align-items: center; gap: 8px; min-width: 0; padding: 0 10px; color: var(--muted); transition: color 400ms; }
.ami-jb__side + .ami-jb__side { border-top: 1px solid var(--line); }
.ami-jb__match:not(:has([data-won])) [data-known], .ami-jb__side[data-won] { color: var(--ink); }
.ami-jb__side[data-won] .ami-jb__name { font-weight: 500; }
.ami-jb__icon { flex: none; width: 14px; height: 14px; }
.ami-jb__icon svg { display: block; width: 100%; height: 100%; }
.ami-jb__name { flex: 1 1 0; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ami-jb__arrive { animation: ami-jb-arrive 480ms var(--ease) backwards; }
.ami-jb__arrive.ami-shimmer { animation: ami-jb-arrive 480ms var(--ease) backwards, ami-shimmer 2.2s linear infinite; }
@keyframes ami-jb-arrive { from { opacity: 0; transform: translateX(-28px); } }
[data-unseen] .ami-jb__arrive { animation-play-state: paused; }
.ami-jb__cup { flex: none; width: 16px; height: 16px; fill: none; stroke: currentColor; stroke-width: 1.4; stroke-linecap: round; stroke-linejoin: round; animation: ami-pop-in 320ms var(--ease) 900ms backwards; }
.ami-jb__side > .ami-mark { order: 2; }
.ami-jb__side > .ami-mark[data-state="done"] { animation: ami-pop-in 260ms var(--ease) backwards; }
.ami-jb__side:not(:has(.ami-mark)) .ami-jb__score { margin-right: 22px; }
.ami-jb__bye { display: grid; align-content: center; height: 100%; min-height: 48px; padding: 0 10px; border: 1px dashed var(--strong); border-radius: 8px; }
.ami-jb__bye b { overflow: hidden; font-weight: 400; text-overflow: ellipsis; white-space: nowrap; }
.ami-jb__bye span { color: var(--muted); font-size: 12px; }
.ami-jb__open { padding: 12px 16px 16px; border-top: 1px solid var(--line); }
.ami-jb__why { display: flex; flex-wrap: wrap; gap: 2px 10px; }
.ami-jb__why b { font-weight: 600; }
.ami-jb__why span { color: var(--body); }
.ami-jb__why .ami-jb__by { margin-left: auto; color: var(--muted); font-size: 12px; line-height: 20px; }
.ami-jb__pair { display: grid; gap: 14px 24px; margin-top: 12px; }
.ami-jb__pair > div { min-width: 0; padding-top: 10px; border-top: 1px solid var(--line); }
.ami-jb__pair p { display: flex; flex-wrap: wrap; align-items: center; gap: 0 10px; }
.ami-jb__pair p b { font-weight: 500; }
.ami-jb__pair p span { color: var(--muted); font-size: 12px; }
.ami-jb__pair p .ami-jb__won { display: inline-flex; align-items: center; gap: 5px; margin-left: auto; color: var(--ink); }
.ami-jb blockquote { margin: 4px 0 0; color: var(--body); overflow-wrap: anywhere; white-space: pre-line; }
@container (min-width: 560px) { .ami-jb__pair { grid-template-columns: 1fr 1fr; } }
`;
