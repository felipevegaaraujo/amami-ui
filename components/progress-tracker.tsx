"use client";

import * as React from "react";

/*
 * Progress Tracker: a short checklist whose bar fills as steps are ticked.
 * Self-contained; MIT, amami-ui.
 */

export type ProgressStep = { id: string; label: string; done?: boolean; icon?: React.ReactNode };

export type ProgressTrackerProps = {
  steps: ProgressStep[];
  title?: string;
  /** Ticks the open steps one by one and starts over, until someone clicks or types */
  autoPlay?: boolean;
  /** Pause between two automatic steps, in ms */
  interval?: number;
  /** Every step and its state, after a person ticks one; automatic ticks don't call it */
  onChange?: (steps: ProgressStep[]) => void;
  className?: string;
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

export function ProgressTracker({ steps, title = "Getting started", autoPlay = false, interval = 2200, onChange, className }: ProgressTrackerProps) {
  const id = React.useId();
  const root = React.useRef<HTMLElement>(null);
  useSeen(root);
  // Ticks made here count until the steps passed in say something else
  const given = steps.map((s) => `${s.id}:${s.done ? 1 : 0}`).join("|");
  const [made, setMade] = React.useState<{ given: string; done: string[] } | null>(null);
  const done = new Set(made?.given === given ? made.done : steps.filter((s) => s.done).map((s) => s.id));
  const count = steps.filter((s) => done.has(s.id)).length;
  const all = steps.length;

  const [playing, setPlaying] = React.useState(autoPlay);
  React.useEffect(() => setPlaying(autoPlay), [autoPlay]);
  const next = steps.find((s) => !done.has(s.id))?.id;
  React.useEffect(() => {
    if (!playing || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    const open = steps.filter((s) => !s.done);
    if (!open.length) return;
    const timer = setTimeout(() => {
      setMade(next === undefined ? null : { given, done: [...steps.filter((s) => done.has(s.id)).map((s) => s.id), next] });
    }, Math.max(200, interval));
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `given` and `count` stand for the steps and what is done
  }, [playing, interval, given, count, next]);

  const toggle = (step: ProgressStep) => {
    const now = steps.filter((s) => (s.id === step.id ? !done.has(s.id) : done.has(s.id))).map((s) => s.id);
    setMade({ given, done: now });
    onChange?.(steps.map((s) => ({ ...s, done: now.includes(s.id) })));
  };
  const stop = () => setPlaying(false);

  return (
    <section ref={root} className={cx("ami ami-steps", className)} aria-labelledby={`${id}-title`} onPointerDown={stop} onKeyDown={stop}>
      <Base />
      <PanelStyle />
      <MotionStyle />
      <style href="ami-steps-1" precedence="ami">{css}</style>
      <div className="ami-panel ami-in">
        <header>
          <h3 id={`${id}-title`}>{title}</h3>
          <span><Roll text={`${count}`} /> of {all}</span>
        </header>
        <div className="ami-steps__bar" role="progressbar" aria-labelledby={`${id}-title`} aria-valuemin={0} aria-valuemax={Math.max(1, all)} aria-valuenow={count} aria-valuetext={`${count} of ${all} done`}>
          <span className="ami-steps__fill" style={{ transform: `scaleX(${all ? count / all : 0})` }} />
          {/* A new key for every count plays the sweep again */}
          {made && count > 0 && <span key={count} className="ami-steps__sweep" style={{ width: `${(count / all) * 100}%` }} />}
        </div>
        {all ? (
          <ul>
            {steps.map((step, i) => (
              <li key={step.id} className="ami-in" style={{ "--i": i + 1 } as React.CSSProperties}>
                <button type="button" role="checkbox" aria-checked={done.has(step.id)} onClick={() => toggle(step)}>
                  <svg className="ami-steps__check" viewBox="0 0 18 18" aria-hidden="true">
                    <circle cx="9" cy="9" r="8" /><circle className="ami-steps__disc" cx="9" cy="9" r="8.5" /><path pathLength={1} d="M5.6 9.3 8 11.7l4.6-5.1" />
                  </svg>
                  {step.icon && <span className="ami-steps__icon" aria-hidden="true">{step.icon}</span>}
                  <span className="ami-steps__label"><span>{step.label}</span></span>
                </button>
              </li>
            ))}
          </ul>
        ) : <p className="ami-steps__none">Steps show up here once there are any.</p>}
      </div>
    </section>
  );
}

const css = `
.ami-steps { width: 100%; max-width: 440px; }
.ami-steps header { display: flex; align-items: baseline; justify-content: space-between; gap: 12px; padding: 16px 16px 10px; }
.ami-steps h3 { min-width: 0; font-size: 14px; font-weight: 600; letter-spacing: -0.02em; overflow-wrap: anywhere; }
.ami-steps header > span { flex: none; color: var(--muted); font-size: 12px; }
.ami-steps__bar { position: relative; height: 4px; margin: 0 16px 10px; border-radius: 2px; background: var(--fill); overflow: hidden; }
.ami-steps__fill { position: absolute; inset: 0; border-radius: 2px; background: var(--ink); transform-origin: left; transition: transform 600ms var(--ease); }
[dir="rtl"] .ami-steps__fill { transform-origin: right; }
[data-unseen] .ami-steps__fill { transform: scaleX(0) !important; }
.ami-steps__sweep { position: absolute; inset-block: 0; inset-inline-start: 0; overflow: hidden; }
.ami-steps__sweep::after { content: ""; position: absolute; inset-block: 0; left: 0; width: 56px; background: linear-gradient(90deg, transparent, color-mix(in srgb, var(--surface) 80%, transparent), transparent); transform: translateX(-60px); animation: ami-steps-sweep 900ms ease-out 160ms; }
@keyframes ami-steps-sweep { from { transform: translateX(-60px); } to { transform: translateX(440px); } }
.ami-steps ul { padding: 0 8px 8px; }
.ami-steps li button { display: flex; align-items: flex-start; gap: 10px; width: 100%; min-height: 36px; padding: 8px; border: 0; border-radius: 6px; background: none; text-align: start; line-height: 20px; cursor: pointer; }
.ami-steps li button:hover { background: var(--fill); }
.ami-steps li button:focus-visible { outline-offset: -2px; }
.ami-steps__check { flex: none; width: 18px; height: 18px; margin-top: 1px; overflow: visible; fill: none; stroke-width: 1.5; stroke-linecap: round; stroke-linejoin: round; }
.ami-steps__check > circle:first-child { stroke: var(--muted); transition: stroke 200ms; }
.ami-steps li button:hover .ami-steps__check > circle:first-child { stroke: var(--ink); }
.ami-steps__check > .ami-steps__disc { fill: var(--ink); transform: scale(0); transform-origin: 9px 9px; transition: transform 160ms ease-in; }
.ami-steps__check > path { stroke: var(--surface); stroke-width: 1.8; stroke-dasharray: 1; stroke-dashoffset: 1; opacity: 0; transition: stroke-dashoffset 120ms, opacity 0ms 120ms; }
[aria-checked="true"] > .ami-steps__check > .ami-steps__disc { transform: none; transition: transform 340ms cubic-bezier(0.3, 1.9, 0.5, 1); }
[aria-checked="true"] > .ami-steps__check > path { stroke-dashoffset: 0; opacity: 1; transition: stroke-dashoffset 260ms var(--ease) 180ms, opacity 0ms 180ms; }
.ami-steps__icon { display: grid; flex: none; place-items: center; width: 16px; height: 20px; color: var(--muted); }
.ami-steps__icon svg { width: 16px; height: 16px; }
.ami-steps__label { min-width: 0; overflow-wrap: anywhere; }
/* A flat line painted behind the inline text: it continues from one line of text to the next */
.ami-steps__label > span { background: linear-gradient(currentColor, currentColor) 0 55% / 0% 1px no-repeat; transition: background-size 360ms var(--ease), color 360ms; }
[aria-checked="true"] > .ami-steps__label > span { background-size: 100% 1px; color: var(--muted); }
.ami-steps__none { padding: 2px 16px 16px; color: var(--muted); }
@media (pointer: coarse) { .ami-steps li button { padding-block: 11px; } }
@media (prefers-reduced-motion: reduce) { .ami-steps__sweep { display: none; } }
`;
