"use client";

import * as React from "react";

/*
 * Thinking Loader: one line that says what the model is doing until the answer starts, then how
 * long it took. Self-contained; MIT, amami-ui.
 */

export type ThinkingLoaderProps = {
  phases?: string[];
  /** Time per phase in ms while `phase` is left out */
  interval?: number;
  /** Position in `phases`, tied to real events; stops the timer */
  phase?: number;
  /** Start over after the last phase instead of holding it */
  loop?: boolean;
  /** Back to false starts over */
  done?: boolean;
  /** A function gets the seconds since the loader started */
  doneLabel?: string | ((seconds: number) => string);
  size?: "sm" | "md";
  variant?: "pill" | "plain";
} & Omit<React.ComponentPropsWithRef<"span">, "children">;

/* amami:shared core motion */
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
/* amami:end */

const PHASES = ["Thinking", "Searching the web", "Reading sources", "Writing response"];
const RAYS = Array.from({ length: 8 }, (_, i) => i);
const thought = (s: number) => `Thought for ${s}s`;

/** Glides the element from its old width to its new one when its content changes. */
function useWidthGlide(ref: React.RefObject<HTMLElement | null>, ms = 340) {
  const last = React.useRef<number | null>(null);
  const running = React.useRef<Animation | null>(null);
  React.useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const from = running.current?.playState === "running" ? el.getBoundingClientRect().width : last.current;
    running.current?.cancel();
    const to = el.getBoundingClientRect().width;
    last.current = to;
    if (from === null || Math.abs(from - to) < 1 || !el.animate || !window.matchMedia || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    el.dataset.gliding = "";
    running.current = el.animate([{ width: `${from}px` }, { width: `${to}px` }], { duration: ms, easing: "cubic-bezier(0.2, 0.8, 0.2, 1)" });
    running.current.onfinish = () => { delete el.dataset.gliding; };
  });
}

export function ThinkingLoader({
  phases = PHASES, interval = 2200, phase, loop = false, done = false, doneLabel = thought, size = "md", variant = "pill", className, ...rest
}: ThinkingLoaderProps) {
  const [step, setStep] = React.useState(0);
  const count = phases.length;
  const at = Math.max(0, Math.min(count - 1, phase ?? step)) || 0;
  const wait = Number.isFinite(interval) ? Math.max(200, interval) : 2200;

  React.useEffect(() => { if (!done) setStep(0); }, [done]);
  React.useEffect(() => {
    if (done || phase !== undefined || count < 2 || (!loop && step >= count - 1)) return;
    const timer = setTimeout(() => setStep((s) => (s + 1) % count), wait);
    return () => clearTimeout(timer);
  }, [done, phase, count, loop, step, wait]);

  const started = React.useRef<number | null>(null);
  React.useEffect(() => { if (!done) started.current = Date.now(); }, [done]);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- measured once, when it gets done
  const seconds = React.useMemo(() => Math.max(1, Math.round((Date.now() - (started.current ?? Date.now())) / 1000)), [done]);
  const text = done ? (typeof doneLabel === "function" ? doneLabel(seconds) : doneLabel) : phases[at] ?? "Thinking";

  // The label before this one, which rolls out while the new one rolls in
  const turn = React.useRef({ now: text, was: "", n: 0 });
  if (turn.current.now !== text) turn.current = { now: text, was: turn.current.now, n: turn.current.n + 1 };
  const { was, n } = turn.current;
  const label = React.useRef<HTMLSpanElement>(null);
  useWidthGlide(label);

  return (
    <span role="status" aria-live="polite" {...rest} className={cx("ami ami-loader", className)} data-size={size} data-variant={variant} data-done={done || undefined}>
      <Base />
      <MotionStyle />
      <style href="ami-loader-1" precedence="ami">{css}</style>
      <svg viewBox="0 0 16 16" aria-hidden="true">
        <g>{RAYS.map((i) => <path key={i} d="M8 4.4V1.9" transform={`rotate(${i * 45} 8 8)`} style={{ "--ray": i } as React.CSSProperties} />)}</g>
        {done && <path className="ami-draw" pathLength={1} d="M3 8.5 6.5 12 13 4.5" />}
      </svg>
      <span ref={label} className="ami-loader__label">
        {was && <span key={`${n}-was`} data-was="" aria-hidden="true">{was}</span>}
        <span key={n} data-now={n || undefined}><span className={done ? undefined : "ami-shimmer"}>{text}</span></span>
      </span>
    </span>
  );
}

const css = `
.ami-loader { display: inline-flex; align-items: center; gap: 8px; max-width: 100%; height: 34px; vertical-align: middle; }
.ami-loader[data-size="sm"] { gap: 6px; height: 28px; font-size: 13px; }
.ami-loader[data-variant="pill"] { padding: 0 14px 0 11px; border: 1px solid var(--line); border-radius: 17px; background: var(--surface); }
.ami-loader[data-variant="pill"][data-size="sm"] { padding: 0 11px 0 9px; }
.ami-loader > svg { flex: none; width: 16px; height: 16px; fill: none; stroke: currentColor; stroke-width: 1.6; stroke-linecap: round; stroke-linejoin: round; }
.ami-loader[data-size="sm"] > svg { width: 14px; height: 14px; }
.ami-loader g { transform-origin: 8px 8px; transition: transform 240ms var(--ease), opacity 240ms; }
.ami-loader[data-done] g { opacity: 0; transform: scale(0.2); }
.ami-loader g path { opacity: calc(0.25 + var(--ray) * 0.1); animation: ami-loader-ray 960ms linear calc(var(--ray) * 120ms - 960ms) infinite; }
.ami-loader[data-done] g path { animation-play-state: paused; }
.ami-loader svg > path { animation-duration: 420ms; animation-delay: 120ms; }
@keyframes ami-loader-ray { from { opacity: 1; } to { opacity: 0.2; } }
.ami-loader__label { position: relative; display: block; min-width: 0; overflow: clip; overflow-clip-margin: 2px; line-height: 20px; white-space: nowrap; }
.ami-loader__label > span { display: block; width: max-content; max-width: 100%; overflow: hidden; text-overflow: ellipsis; }
.ami-loader__label > span > span { display: inline; }
.ami-loader__label > span > .ami-shimmer { display: block; overflow: hidden; text-overflow: ellipsis; }
.ami-loader__label[data-gliding] > span, .ami-loader__label[data-gliding] .ami-shimmer { max-width: none; text-overflow: clip; }
.ami-loader__label > [data-now] { animation: ami-loader-in 340ms var(--ease) backwards; }
.ami-loader__label > [data-was] { position: absolute; top: 0; left: 0; max-width: none; opacity: 0; animation: ami-loader-out 340ms var(--ease); }
@keyframes ami-loader-in { from { opacity: 0; filter: blur(3px); transform: translateY(20px); } }
@keyframes ami-loader-out { from { opacity: 1; } to { opacity: 0; filter: blur(3px); transform: translateY(-20px); } }
`;
