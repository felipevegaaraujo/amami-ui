"use client";

import * as React from "react";

/*
 * Diff Timeline: what an agent changed in a pull request, edit by edit. Lines added and removed
 * climb over the run; each file and each edit's diff sit below. Self-contained; MIT, amami-ui.
 */

export type DiffEdit = {
  /** Seconds from the start of the run */
  at: number;
  file: string;
  added: number;
  removed: number;
  /** Changed lines as in a patch: "+ new", "- old", "  same" */
  diff?: string[];
};

export type DiffTimelineProps = {
  agent: { id: string; name: string };
  /** Quiet text after the name, e.g. the pull request */
  context?: string;
  edits: DiffEdit[];
  /** Seconds since the run started; later edits stay hidden */
  elapsed?: number;
  /** Still writing */
  live?: boolean;
  /** Seconds the axis shows */
  duration?: number;
  /** File rows before the list scrolls */
  maxRows?: number;
  className?: string;
};

/* amami:shared core mark width panel motion seen roll tween tick */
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

const tick = (ms: number) => {
  const s = +(ms / 1000).toFixed(1);
  return s < 60 ? `${s}s` : s < 3600 ? `${Math.floor(s / 60)}m${s % 60 ? ` ${s % 60}s` : ""}` : `${+(s / 3600).toFixed(1)}h`;
};
/* amami:end */

const TALL = 132;
const LEFT = 48;
const RIGHT = 34;
const stamp = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
const lines = (n: number) => (Number.isFinite(n) ? Math.max(0, Math.round(n)) : 0);
const counts = (e: { added: number; removed: number }) => `${e.added.toLocaleString("en")} added, ${e.removed.toLocaleString("en")} removed`;

const STEPS = [0.1, 0.2, 0.5, 1, 2, 5, 10, 15, 30, 60, 120, 300, 600, 1200, 1800, 3600, 7200, 14400, 43200, 86400];
/** A round range that holds `ms`, cut into at most `most` steps: the axis trace-waterfall uses. */
function axis(ms: number, most = 5) {
  const step = (STEPS.find((s) => ms <= s * 1000 * most) ?? Math.ceil(ms / most / 864e5) * 86400) * 1000;
  const count = Math.max(1, Math.ceil(ms / step));
  return { range: step * count, ticks: Array.from({ length: count + 1 }, (_, i) => i * step) };
}
const Counts = ({ added, removed }: { added: number; removed: number }) => (
  <span className="ami-diffs__counts" aria-label={counts({ added, removed })} role="img">
    <span data-sign={added ? "add" : undefined}><Roll text={`+${added.toLocaleString("en")}`} /></span>
    <span data-sign={removed ? "cut" : undefined}><Roll text={`−${removed.toLocaleString("en")}`} /></span>
  </span>
);

const Path = ({ file }: { file: string }) => {
  const cut = file.lastIndexOf("/") + 1;
  return <span className="ami-diffs__path ami-mono" title={file}><span>{file.slice(0, cut)}</span><b>{file.slice(cut)}</b></span>;
};

export function DiffTimeline({ agent, context, edits, elapsed, live = false, duration, maxRows = 7, className }: DiffTimelineProps) {
  const root = React.useRef<HTMLElement>(null);
  const [picked, setPicked] = React.useState<number | null>(null);
  const [file, setFile] = React.useState<string | null>(null);
  const [focused, setFocused] = React.useState(false);
  useSeen(root);
  const width = useWidth(root) || 720;
  const plot = Math.max(60, width - LEFT - RIGHT);

  const all = edits.filter((e) => Number.isFinite(e.at)).map((e) => ({ ...e, added: lines(e.added), removed: lines(e.removed) })).sort((a, b) => a.at - b.at);
  const last = all[all.length - 1]?.at ?? 0;
  const time = elapsed ?? last;
  const seen = all.filter((e) => e.at <= time);
  const sum = (list: DiffEdit[], key: "added" | "removed") => list.reduce((n, e) => n + e[key], 0);

  // Both scales come from every edit, so nothing moves while the run plays
  const { range, ticks } = axis(Math.max(1, duration ?? Math.max(last, time)) * 1000, width < 560 ? 3 : 7);
  const most = Math.max(4, sum(all, "added"), sum(all, "removed"));
  const pow = 10 ** Math.floor(Math.log10(most / 3));
  const rise = [1, 2, 5, 10].find((m) => m * pow * 3 >= most)! * pow;
  const x = (s: number) => (Math.min(Math.max(s * 1000, 0), range) / range) * plot;
  const y = (n: number) => TALL - (n / (rise * 3)) * TALL;
  // A new edit starts at the height of the one before and climbs to its own
  const climb = (key: "added" | "removed") => seen.map((_, i) => sum(seen.slice(0, i + 1), key));
  const heights = { added: useTween(climb("added"), 600), removed: useTween(climb("removed"), 600) };
  const line = (key: "added" | "removed") => `M0 ${TALL}${seen.map((e, i) => `H${x(e.at)}V${y(heights[key][i])}`).join("")}H${x(time)}`;

  const at = picked !== null && picked < seen.length ? picked : seen.length - 1;
  const edit = seen[at];
  const files = [...new Set(seen.map((e) => e.file))].map((name) => {
    const mine = seen.filter((e) => e.file === name);
    return { name, edits: mine.length, added: sum(mine, "added"), removed: sum(mine, "removed") };
  });
  const widest = Math.max(1, ...files.map((f) => f.added + f.removed));
  const writing = live ? seen[seen.length - 1]?.file : undefined;
  const tall = Math.min(6, Math.max(0, ...all.map((e) => e.diff?.length ?? 0)));

  const onKeyDown = (e: React.KeyboardEvent) => {
    const to = { ArrowLeft: at - 1, ArrowRight: at + 1, Home: 0, End: seen.length - 1 }[e.key];
    if (e.key === "Escape") setPicked(null);
    if (to === undefined || !seen.length || e.metaKey || e.ctrlKey || e.altKey) return;
    e.preventDefault();
    setPicked(Math.min(seen.length - 1, Math.max(0, to)));
  };
  const onPointerMove = (e: React.PointerEvent<HTMLElement>) => {
    const px = e.clientX - e.currentTarget.getBoundingClientRect().left;
    let best = -1;
    seen.forEach((s, i) => { if (best < 0 || Math.abs(x(s.at) - px) <= Math.abs(x(seen[best].at) - px)) best = i; });
    if (best >= 0) setPicked(best);
  };

  return (
    <section ref={root} className={cx("ami ami-panel ami-diffs", className)} aria-label={[agent.name, context].filter(Boolean).join(", ")} data-narrow={width < 480 || undefined}>
      <Base />
      <MotionStyle />
      <PanelStyle />
      <style href="ami-diffs-2" precedence="ami">{css}</style>
      <header className="ami-head">
        <h3>{agent.name}</h3>
        {context && <span>{context}</span>}
        <span role="status" className="ami-diffs__status">
          {writing ? <><Mark state="running" />Writing {writing.slice(writing.lastIndexOf("/") + 1)}</> : `${seen.length} ${seen.length === 1 ? "edit" : "edits"} in ${files.length} ${files.length === 1 ? "file" : "files"}`}
        </span>
        <div className="ami-head__end ami-diffs__sum"><Counts added={sum(seen, "added")} removed={sum(seen, "removed")} /></div>
      </header>
      {edit ? (
        <>
          <div
            className="ami-diffs__chart" role="group" tabIndex={0} aria-label={`Lines changed over time, ${seen.length} edits. Use the arrow keys to step through them.`}
            onKeyDown={onKeyDown} onFocus={() => setFocused(true)} onBlur={() => { setFocused(false); setPicked(null); }}
          >
            <div className="ami-diffs__plot" aria-hidden="true" onPointerMove={onPointerMove} onPointerDown={onPointerMove} onPointerLeave={() => { if (!focused) setPicked(null); }}>
              {[0, 1, 2, 3].map((n) => <span key={n} className="ami-diffs__y" style={{ top: y(n * rise) }}>{(n * rise).toLocaleString("en")}</span>)}
              {ticks.map((t) => <span key={t} className="ami-diffs__x" style={{ left: x(t / 1000) }}>{tick(t)}</span>)}
              <svg width={plot} height={TALL + 8}>
                {[0, 1, 2, 3].map((n) => <path key={n} d={`M0 ${y(n * rise)}H${plot}`} />)}
                {live && <path data-now="" d={`M${x(time)} 0V${TALL}`} />}
                {picked !== null && <path data-pick="" d={`M${x(edit.at)} 0V${TALL}`} />}
                <path className="ami-draw" pathLength={1} data-sign="cut" d={line("removed")} />
                <path className="ami-draw" pathLength={1} data-sign="add" d={line("added")} />
                {live && (["removed", "added"] as const).map((key) => <circle key={key} className="ami-diffs__ring" data-sign={key === "added" ? "add" : "cut"} cx={x(time)} cy={y(heights[key][seen.length - 1])} r="3" />)}
                {seen.map((e, i) => <path key={i} data-edit={file === e.file || i === at ? "on" : ""} d={`M${x(e.at)} ${TALL + 2}v5`} />)}
                <circle className="ami-in" data-sign="cut" cx={x(edit.at)} cy={y(heights.removed[at])} r="3" />
                <circle className="ami-in" data-sign="add" cx={x(edit.at)} cy={y(heights.added[at])} r="3" />
              </svg>
            </div>
          </div>
          <div className="ami-diffs__edit" aria-live={focused && picked !== null ? "polite" : "off"}>
            <p key={at} className="ami-swap">
              <span>{stamp(edit.at)}</span><Path file={edit.file} /><Counts added={edit.added} removed={edit.removed} />
            </p>
            {tall > 0 && (
              <pre className="ami-mono" style={{ height: tall * 20 + 10 }} tabIndex={0} role="group" aria-label={`Changed lines in ${edit.file}`}>
                {edit.diff?.length
                  ? edit.diff.map((l, i) => <span key={`${at}-${i}`} className="ami-swap" data-sign={l[0] === "+" ? "add" : l[0] === "-" ? "cut" : undefined}>{l || " "}{"\n"}</span>)
                  : <span>No lines were recorded for this edit.</span>}
              </pre>
            )}
          </div>
          <ul className="ami-diffs__files" aria-label="Files" style={{ maxHeight: Math.max(1, maxRows) * 32 + 12, "--now": `${files.findIndex((f) => f.name === edit.file) * 32}px` } as React.CSSProperties} tabIndex={files.length > maxRows ? 0 : undefined}>
            {files.map((f, i) => (
              <li key={f.name} className="ami-diffs__file" style={{ "--i": i } as React.CSSProperties} onPointerEnter={() => setFile(f.name)} onPointerLeave={() => setFile(null)}>
                <Path file={f.name} />
                <span className="ami-diffs__bar ami-grow-x" aria-hidden="true"><i data-sign="add" style={{ width: `${(f.added / widest) * 100}%` }} /><i data-sign="cut" style={{ width: `${(f.removed / widest) * 100}%` }} /></span>
                <Counts added={f.added} removed={f.removed} />
              </li>
            ))}
          </ul>
        </>
      ) : <p className="ami-diffs__empty">Edits show up here as the agent writes.</p>}
    </section>
  );
}

const css = `
.ami-diffs { position: relative; }
.ami-diffs .ami-diffs__status { display: inline-flex; align-items: center; gap: 6px; min-width: 0; }
.ami-diffs__sum { padding-right: 6px; font-weight: 600; }
.ami-diffs__counts { display: inline-flex; gap: 8px; color: var(--muted); white-space: nowrap; }
.ami-diffs__counts [data-sign="add"] { color: var(--good); }
.ami-diffs__counts [data-sign="cut"] { color: var(--bad); }
.ami-diffs__chart { padding: 18px ${RIGHT}px 32px ${LEFT}px; }
.ami-diffs__chart:focus-visible { outline-offset: -3px; border-radius: 8px; }
.ami-diffs__plot { position: relative; height: ${TALL}px; touch-action: pan-y; }
.ami-diffs__plot svg { display: block; overflow: visible; fill: none; stroke: var(--line); }
.ami-diffs__plot path[data-sign], .ami-diffs__plot circle { stroke: var(--dye); stroke-width: 1.75; stroke-linejoin: round; }
.ami-diffs__plot circle { fill: var(--surface); }
.ami-diffs [data-sign="add"] { --dye: var(--good); }
.ami-diffs [data-sign="cut"] { --dye: var(--bad); }
.ami-diffs__plot path[data-now] { stroke: var(--accent); stroke-dasharray: 3 3; }
.ami-diffs__plot path[data-pick] { stroke: var(--strong); }
.ami-diffs__plot path[data-edit] { stroke: var(--strong); stroke-width: 1.5; }
.ami-diffs__plot path[data-edit="on"] { stroke: var(--ink); stroke-width: 2.5; }
.ami-diffs__x, .ami-diffs__y { position: absolute; color: var(--muted); font-size: 12px; line-height: 16px; white-space: nowrap; }
.ami-diffs__x { top: ${TALL + 11}px; transform: translateX(-50%); }
.ami-diffs__y { right: calc(100% + 8px); transform: translateY(-50%); }
.ami-diffs__edit { border-top: 1px solid var(--line); background: var(--bg); }
.ami-diffs__edit > p { display: flex; align-items: center; gap: 12px; padding: 9px 16px; }
.ami-diffs__edit > p > span:first-child { color: var(--muted); }
.ami-diffs__edit > p > :last-child { margin-left: auto; }
.ami-diffs__edit pre { padding: 0 0 10px; overflow: auto; line-height: 20px; }
.ami-diffs__edit pre span { display: block; width: max-content; min-width: 100%; padding: 0 16px; }
.ami-diffs__edit pre [data-sign] { background: color-mix(in srgb, var(--dye) 9%, var(--bg)); }
.ami-diffs__path { display: flex; min-width: 0; white-space: nowrap; }
.ami-diffs__path > span { flex: 0 1 auto; min-width: 0; color: var(--muted); overflow: hidden; text-overflow: ellipsis; }
.ami-diffs__path b { flex: 0 1 auto; font-weight: 500; overflow: hidden; text-overflow: ellipsis; }
.ami-diffs__files { position: relative; padding: 6px 0; border-top: 1px solid var(--line); overflow-y: auto; }
.ami-diffs__file { position: relative; animation: ami-diffs-rise 460ms var(--ease) calc(var(--i, 0) * 45ms) backwards; }
[data-unseen] .ami-diffs__file { animation-play-state: paused; }
.ami-diffs__files::before { content: ""; position: absolute; top: 6px; height: 32px; transform: translateY(var(--now)); left: 0; right: 0; background: var(--bg); transition: transform 320ms var(--ease); }
.ami-diffs__files li { display: grid; grid-template-columns: minmax(0, 1.2fr) minmax(0, 1fr) 96px; align-items: center; gap: 16px; height: 32px; padding: 0 16px; }
.ami-diffs__files li:hover { background: color-mix(in srgb, var(--ink) 4%, transparent); }
.ami-diffs__files .ami-diffs__counts { justify-content: flex-end; }
.ami-diffs__bar { display: flex; gap: 1px; }
.ami-diffs__bar i { height: 6px; border-radius: 1px; background: var(--dye); transition: width 320ms var(--ease); }
.ami-diffs__empty { padding: 20px 16px; color: var(--muted); }
.ami-diffs[data-narrow] .ami-diffs__files li { grid-template-columns: minmax(0, 1fr) 64px 76px; gap: 10px; }
.ami-diffs[data-narrow] .ami-diffs__path > span { display: none; }
.ami-diffs__plot .ami-diffs__ring { transform-box: fill-box; transform-origin: center; animation: ami-diffs-ring 1.6s ease-out infinite; }
@keyframes ami-diffs-rise { from { opacity: 0; filter: blur(4px); transform: translateY(10px); } }
@keyframes ami-diffs-ring { from { transform: scale(0.8); } to { transform: scale(2.6); opacity: 0; } }
`;
