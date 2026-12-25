"use client";

import * as React from "react";

/*
 * Agent Consensus: several agents answer one question. A line runs from each agent to its answer,
 * and whoever disagrees says why. Self-contained; MIT, amami-ui.
 */

export type ConsensusAgent = { id: string; name: string; color?: string };
export type ConsensusOption = { id: string; label: string; detail?: string; icon?: React.ReactNode };
/** An agent's latest pick; no option while it is still thinking */
export type ConsensusVote = { agent: string; option?: string; reason?: string };

export type AgentConsensusProps = {
  agents: ConsensusAgent[];
  options: ConsensusOption[];
  votes: ConsensusVote[];
  /** More than this share of all agents makes a consensus; 1 means everyone */
  quorum?: number;
  /** Shown while the debate runs */
  round?: number;
  question?: string;
  title?: string;
  className?: string;
};

/* amami:shared core mark width series pick panel motion seen roll morph */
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

const AGENT = 44;
const OPTION = 62;
const GAP = 10;
type Line = { key: string; agent: string; dye: string; d: string };

/** Lines that were there a moment ago, kept while they pull back into their agent. */
function useLeaving(lines: Line[]) {
  const before = React.useRef<Line[]>([]);
  const [leaving, setLeaving] = React.useState<Line[]>([]);
  const keys = lines.map((l) => l.key).join();
  const latest = React.useRef(lines);
  React.useLayoutEffect(() => { latest.current = lines; });
  React.useLayoutEffect(() => {
    const gone = before.current.filter((b) => !latest.current.some((l) => l.key === b.key));
    before.current = latest.current;
    setLeaving(gone);
    if (!gone.length) return;
    const timer = setTimeout(() => setLeaving([]), 420);
    return () => clearTimeout(timer);
  }, [keys]);
  // Follow a resize, so a line pulls back from where it was last drawn
  React.useLayoutEffect(() => { before.current = latest.current; });
  return leaving;
}

export function AgentConsensus({ agents, options, votes, quorum = 0.5, round, question, title = "Consensus", className }: AgentConsensusProps) {
  const root = React.useRef<HTMLElement>(null);
  const body = React.useRef<HTMLDivElement>(null);
  const foot = React.useRef<HTMLDivElement>(null);
  const width = useWidth(body);
  useSeen(root);
  useMorph(foot);
  const n = agents.length;
  const voters = agents.map((a, i) => {
    const vote = votes.findLast((v) => v.agent === a.id);
    return { ...a, dye: a.color ?? series(i), reason: vote?.reason, pick: options.findIndex((o) => o.id === vote?.option) };
  });
  const answered = voters.filter((v) => v.pick >= 0).length;
  const tally = options.map((_, i) => voters.filter((v) => v.pick === i));
  const top = tally.reduce((m, t) => Math.max(m, t.length), 0);
  const leaders = tally.filter((t) => t.length === top).length;
  const share = Number.isFinite(quorum) ? Math.min(1, Math.max(0, quorum)) : 0.5;
  const agreed = top > 0 && leaders === 1 && (share >= 1 ? top === n : top / n > share) ? tally.findIndex((t) => t.length === top) : -1;
  const state = n === 0 ? "No agents yet"
    : agreed >= 0 ? (top === n ? `All ${n} agree` : `${top} of ${n} agree`)
    : answered < n ? `${round !== undefined ? `Round ${round}, ` : ""}${answered} of ${n} answered` : "No consensus";
  const against = agreed >= 0 ? voters.filter((v) => v.pick >= 0 && v.pick !== agreed && v.reason) : [];

  const wide = width >= 540 && n > 0 && options.length > 0;
  const hA = n * AGENT + Math.max(0, n - 1) * GAP;
  const hO = options.length * OPTION + Math.max(0, options.length - 1) * GAP;
  const height = Math.max(hA, hO);
  const left = Math.min(230, width * 0.32);
  const right = width - Math.min(320, width * 0.42);
  const yA = (i: number) => (height - hA) / 2 + i * (AGENT + GAP) + AGENT / 2;
  const topO = (i: number) => (height - hO) / 2 + i * (OPTION + GAP);
  // Lines land side by side on an answer, in the order of the agents
  const yO = (i: number, at: number) => {
    const many = tally[i].length;
    const step = Math.min(10, (OPTION - 20) / Math.max(1, many - 1));
    return topO(i) + OPTION / 2 + (at - (many - 1) / 2) * step;
  };
  const place = (box: React.CSSProperties): React.CSSProperties | undefined => (wide ? { position: "absolute", ...box } : undefined);
  const lines = !wide ? [] : voters.flatMap((v, i) => {
    if (v.pick < 0) return [];
    const y0 = yA(i);
    const y1 = yO(v.pick, tally[v.pick].findIndex((t) => t.id === v.id));
    const mid = (left + right) / 2;
    return [{ key: `${v.id}>${options[v.pick].id}`, agent: v.id, dye: v.dye, y0, y1, off: agreed >= 0 && v.pick !== agreed, d: `M${left} ${y0}C${mid} ${y0} ${mid} ${y1} ${right} ${y1}` }];
  });
  const leaving = useLeaving(lines);

  return (
    <section ref={root} className={cx("ami ami-panel ami-cns", className)} aria-label={title}>
      <Base />
      <MotionStyle />
      <PanelStyle />
      <SeriesStyle />
      <style href="ami-cns-1" precedence="ami">{css}</style>
      <header className="ami-head">
        <h3>{title}</h3>
        {question && <span className="ami-cns__ask">{question}</span>}
        <span className="ami-head__end"><span role="status"><span key={state} className="ami-cns__state ami-swap"><Mark state={agreed >= 0 ? "done" : n && answered < n ? "running" : n ? "stopped" : "queued"} />{state}</span></span></span>
      </header>
      <div className="ami-cns__pad">
        <div ref={body} className="ami-cns__body" style={wide ? { height } : undefined}>
          {wide && (
            <svg width={width} height={height} aria-hidden="true">
              {leaving.map((l) => <path key={l.key} className="ami-cns__back" pathLength={1} d={l.d} style={{ color: l.dye }} />)}
              {lines.map((l) => (
                <g key={l.key} style={{ color: l.dye }}>
                  {l.off ? <path className="ami-swap" data-off="" d={l.d} /> : <path className="ami-draw" pathLength={1} d={l.d} />}
                  <path className="ami-cns__spark" pathLength={1} d={l.d} />
                  <circle cx={left} cy={l.y0} r="3" /><circle className="ami-cns__land" cx={right} cy={l.y1} r="3" />
                </g>
              ))}
            </svg>
          )}
          {n === 0 && <p className="ami-cns__none">Agents show up here with the answer they pick.</p>}
          <ul aria-label="Agents">
            {voters.map((v, i) => (
              <li key={v.id} className="ami-card ami-cns__agent" style={place({ left: 0, width: left, top: yA(i) - AGENT / 2, height: AGENT })}>
                <i style={{ background: v.dye }} aria-hidden="true" />
                <b title={v.name}>{v.name}</b>
                {v.pick < 0 ? <span className="ami-cns__think"><Mark state="running" /><span className="ami-shimmer">Thinking</span></span>
                  : <span key={v.pick} className={wide ? "ami-sr" : "ami-cns__pick ami-swap"}><span className="ami-sr">picks </span>{options[v.pick].label}</span>}
              </li>
            ))}
          </ul>
          <ul aria-label="Answers">
            {options.map((o, i) => (
              <li key={o.id} className="ami-card ami-cns__option" data-won={agreed === i || undefined} data-back={(agreed >= 0 && agreed !== i) || undefined} style={place({ left: right, right: 0, top: topO(i), height: OPTION })}>
                <span className="ami-cns__label">{o.icon && <span aria-hidden="true">{o.icon}</span>}<b title={o.label}>{o.label}</b></span>
                {o.detail && <span className="ami-cns__detail">{o.detail}</span>}
                <span className="ami-cns__votes">
                  <span><Roll text={`${tally[i].length}`} /> {tally[i].length === 1 ? "vote" : "votes"}</span>
                  {agreed === i ? <span className="ami-pop-in"><Mark state="done" />Consensus</span> : !wide && tally[i].length > 0 && <span aria-hidden="true">{tally[i].map((v) => <i key={v.id} className="ami-pop-in" style={{ background: v.dye }} />)}</span>}
                </span>
              </li>
            ))}
          </ul>
        </div>
      </div>
      <div ref={foot}>
        {against.length > 0 && (
          <div className="ami-cns__against ami-swap">
            <h4>Still disagrees</h4>
            <ul>{against.map((v) => <li key={v.id}><i style={{ background: v.dye }} aria-hidden="true" /><p><b>{v.name}</b> prefers {options[v.pick].label}: {v.reason}</p></li>)}</ul>
          </div>
        )}
      </div>
    </section>
  );
}

const css = `
.ami-cns { container-type: inline-size; }
.ami-cns__ask { min-width: 0; overflow-wrap: anywhere; }
.ami-cns__state { display: flex; align-items: center; gap: 6px; padding-right: 6px; }
.ami-cns__pad { padding: 16px; background: var(--bg); }
.ami-cns__body { position: relative; display: grid; gap: 18px; }
.ami-cns__body > ul { display: grid; gap: 8px; }
.ami-cns__body > svg { position: absolute; inset: 0; }
.ami-cns__body > svg path { fill: none; stroke: currentColor; stroke-width: 1.75; }
.ami-cns__body > svg path[data-off] { stroke-dasharray: 3 4; }
.ami-cns__body > svg circle { fill: currentColor; stroke: var(--surface); stroke-width: 1.5; }
.ami-cns__body > svg .ami-cns__spark { stroke-width: 4; stroke-linecap: round; stroke-dasharray: 0.05 2; opacity: 0; animation: ami-cns-spark 900ms var(--ease); }
@keyframes ami-cns-spark { from { stroke-dashoffset: 0.05; opacity: 1; } 70% { opacity: 1; } to { stroke-dashoffset: -0.95; opacity: 0; } }
.ami-cns__land { transform-box: fill-box; transform-origin: center; animation: ami-cns-land 300ms var(--ease) 420ms backwards; }
@keyframes ami-cns-land { from { opacity: 0; transform: scale(0.2); } }
/* At rest it is gone: the line pulls back and is then removed */
.ami-cns__body > svg .ami-cns__back { stroke-dasharray: 1; stroke-dashoffset: 1; animation: ami-cns-back 400ms ease-in; }
@keyframes ami-cns-back { from { stroke-dashoffset: 0; } }
@media (prefers-reduced-motion: reduce) { .ami-cns__body > svg .ami-cns__back { display: none; } }
[data-unseen] :is(.ami-cns__spark, .ami-cns__land) { animation-play-state: paused; }
.ami-cns .ami-roll { line-height: 20px; }
.ami-cns__none { color: var(--muted); }
.ami-cns__agent { display: flex; align-items: center; gap: 9px; min-height: 44px; padding: 0 12px; }
.ami-cns li i { flex: none; width: 8px; height: 8px; border-radius: 50%; }
.ami-cns li .ami-roll i { width: auto; height: auto; border-radius: 0; }
.ami-cns__agent b { flex: 1 1 auto; min-width: 0; overflow: hidden; font-weight: 500; text-overflow: ellipsis; white-space: nowrap; }
.ami-cns__think { display: flex; align-items: center; gap: 6px; color: var(--muted); font-size: 12px; }
.ami-cns__pick { max-width: 55%; overflow: hidden; color: var(--body); text-overflow: ellipsis; white-space: nowrap; }
.ami-cns__option { display: grid; grid-template-columns: minmax(0, 1fr) auto; align-content: center; gap: 0 12px; min-height: 62px; padding: 8px 14px; transition: border-color 320ms, background-color 320ms, color 320ms; }
.ami-cns__option[data-won] { border-color: var(--ink); }
.ami-cns__option[data-back] { background: transparent; color: var(--muted); }
.ami-cns__label { display: flex; align-items: center; gap: 7px; min-width: 0; }
.ami-cns__label b { overflow: hidden; font-weight: 500; text-overflow: ellipsis; white-space: nowrap; }
.ami-cns__label svg { display: block; width: 14px; height: 14px; }
.ami-cns__detail { grid-row: 2; min-width: 0; overflow: hidden; color: var(--muted); font-size: 12px; text-overflow: ellipsis; white-space: nowrap; }
.ami-cns__votes { grid-area: 1 / 2 / 3; display: grid; align-content: center; justify-items: end; white-space: nowrap; }
.ami-cns__votes > span + span { display: flex; align-items: center; gap: 5px; min-height: 18px; font-size: 12px; }
.ami-cns__against { padding: 12px 16px 14px; border-top: 1px solid var(--line); }
.ami-cns__against h4 { font-size: 14px; font-weight: 600; }
.ami-cns__against li { display: flex; gap: 9px; margin-top: 5px; }
.ami-cns__against li i { margin-top: 6px; }
.ami-cns__against p { min-width: 0; color: var(--body); overflow-wrap: anywhere; }
.ami-cns__against p b { color: var(--ink); font-weight: 500; }
`;
