"use client";

import * as React from "react";

/*
 * Guardrail Funnel: an agent's traffic narrowing through its checks. Each stage shows what it
 * let through, stopped and changed; pick one to see what it caught. Self-contained; MIT, amami-ui.
 */

export type GuardrailExample = {
  id: string;
  text: string;
  /** The part of the text the rule matched */
  match?: string;
  /** Shown in place of the match; the original is never rendered */
  replace?: string;
  rule?: string;
  at?: string;
  code?: boolean;
  /** Label of a button on the example, e.g. "Allow once" */
  action?: string;
  /** What was done about it; takes the button's place */
  resolved?: string;
};
export type GuardrailStage = {
  id: string;
  label: string;
  hint?: string;
  passed: number;
  blocked?: number;
  changed?: number;
  /** "blocked" unless another word fits: denied, rejected */
  verb?: string;
  changedVerb?: string;
  examples?: GuardrailExample[];
  /** What the stage is made of, when it has no examples */
  parts?: { id: string; label: string; value: number; note?: string }[];
};

export type GuardrailFunnelProps = {
  /** In order: first what came in, last what got out */
  stages: GuardrailStage[];
  title?: string;
  agent?: string;
  ranges?: string[];
  range?: string;
  onRangeChange?: (range: string) => void;
  live?: boolean;
  defaultStage?: string;
  onStageChange?: (id: string) => void;
  /** Return a promise to lock the button until it settles */
  onAction?: (stageId: string, exampleId: string) => void | Promise<unknown>;
  className?: string;
};

/* amami:shared core mark panel act firm keep motion seen roll tween */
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

/** One action at a time. A handler that throws or rejects changes nothing, and `failed` keeps its key. */
function useAct() {
  const lock = React.useRef(false);
  const [busy, setBusy] = React.useState<string | null>(null);
  const [failed, setFailed] = React.useState<string | null>(null);
  const run = async (key: string, work: () => unknown, done?: () => void) => {
    if (lock.current) return;
    lock.current = true;
    setFailed(null);
    try {
      const result = work();
      if (result instanceof Promise) {
        setBusy(key);
        await result;
      }
      done?.();
    } catch {
      setFailed(key);
    } finally {
      lock.current = false;
      setBusy(null);
    }
  };
  return { busy, failed, run };
}

/** For buttons that decide: the second click of a double click and a held Enter don't count. */
const firm = (act: () => void) => ({
  onClick: (e: React.MouseEvent) => { if (e.detail < 2) act(); },
  onKeyDown: (e: React.KeyboardEvent) => { if (e.repeat && e.key === "Enter") e.preventDefault(); },
});

/** When the focused element is removed, focus goes to `next()` instead of back to the page. */
function useKeepFocus(next: () => HTMLElement | null | undefined) {
  const held = React.useRef<Element | null>(null);
  React.useLayoutEffect(() => {
    if (!held.current || held.current.isConnected) return;
    held.current = null;
    next()?.focus();
  });
  return {
    onFocus: (e: React.FocusEvent) => { held.current = e.target; },
    onBlur: () => { held.current = null; },
  };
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
/* amami:end */

const count = (n?: number) => (n !== undefined && Number.isFinite(n) ? Math.max(0, n) : 0);
const whole = (n: number) => Math.round(n).toLocaleString("en-US");
const share = (n: number, of: number) => {
  const p = of ? (n / of) * 100 : 0;
  return p === 0 ? "0%" : p < 0.1 ? "under 0.1%" : `${p < 10 ? +p.toFixed(1) : Math.round(p)}%`;
};

function Caught({ example: x }: { example: GuardrailExample }) {
  const parts = x.match ? x.text.split(x.match) : [x.text];
  return (
    <p className={x.code ? "ami-mono" : undefined}>
      {parts.map((part, i) => <React.Fragment key={i}>{i > 0 && <mark data-masked={x.replace !== undefined || undefined}>{x.replace ?? x.match}</mark>}{part}</React.Fragment>)}
    </p>
  );
}

export function GuardrailFunnel({
  stages, title = "Guardrails", agent, ranges = [], range, onRangeChange, live = false, defaultStage, onStageChange, onAction, className,
}: GuardrailFunnelProps) {
  const id = React.useId();
  const root = React.useRef<HTMLElement>(null);
  const panel = React.useRef<HTMLDivElement>(null);
  const [span, setSpan] = React.useState(range ?? ranges[0]);
  const [picked, setPicked] = React.useState<string | null>(defaultStage ?? null);
  const [looking, setLooking] = React.useState<string | null>(null);
  const { busy, failed, run } = useAct();
  const keep = useKeepFocus(() => panel.current);

  const find = (key: string | null) => stages.find((s) => s.id === key);
  const chosen = find(picked) ?? stages.find((s) => count(s.blocked) || count(s.changed)) ?? stages[0];
  const stage = find(looking) ?? chosen;
  const entered = (s: GuardrailStage) => count(s.passed) + count(s.blocked);
  const widest = Math.max(1, ...stages.map(entered));
  const now = range ?? span;
  const pct = (n: number) => (n / widest) * 100;
  useSeen(root);
  const sizes = useTween(stages.flatMap((s) => [pct(entered(s)), pct(count(s.passed)), pct(Math.min(count(s.changed), count(s.passed)))]), 600);

  const pickRange = (next: string) => {
    if (next === now) return;
    setSpan(next);
    onRangeChange?.(next);
  };
  const onRangeKey = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const by = { ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1 }[e.key];
    if (!by) return;
    e.preventDefault();
    const next = (Math.max(0, ranges.indexOf(now)) + by + ranges.length) % ranges.length;
    pickRange(ranges[next]);
    e.currentTarget.querySelectorAll<HTMLElement>("[role=radio]")[next]?.focus();
  };
  const pick = (s: GuardrailStage) => { setPicked(s.id); setLooking(null); onStageChange?.(s.id); };
  const onStageKey = (e: React.KeyboardEvent, at: number) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === "Enter" || e.key === " ") { e.preventDefault(); if (!e.repeat) pick(stages[at]); return; }
    const last = stages.length - 1;
    const to = e.key === "Escape" ? stages.indexOf(chosen) : { ArrowDown: Math.min(last, at + 1), ArrowUp: Math.max(0, at - 1), Home: 0, End: last }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    setLooking(stages[to].id);
    root.current?.querySelectorAll<HTMLElement>("[role=option]")[to]?.focus();
  };

  const sum = (s: GuardrailStage) => [
    count(s.blocked) > 0 && `${whole(count(s.blocked))} ${s.verb ?? "blocked"}`,
    count(s.changed) > 0 && `${whole(count(s.changed))} ${s.changedVerb ?? "redacted"}`,
  ].filter(Boolean).join(", ");

  return (
    <section ref={root} className={cx("ami ami-panel ami-guard", className)} aria-label={title} {...keep}>
      <Base />
      <PanelStyle />
      <MotionStyle />
      <style href="ami-guard-2" precedence="ami">{css}</style>
      <header className="ami-head">
        <h3>{title}</h3>
        {agent && <span>{agent}</span>}
        <div className="ami-head__end">
          {live && <span className="ami-guard__live"><Mark state="running" />Live</span>}
          {ranges.length > 1 && (
            <div className="ami-seg" role="radiogroup" aria-label="Time range" onKeyDown={onRangeKey}>
              {ranges.map((r, i) => (
                <button key={r} type="button" role="radio" aria-checked={r === now} tabIndex={r === now || (!ranges.includes(now) && i === 0) ? 0 : -1} onClick={() => pickRange(r)}>{r}</button>
              ))}
            </div>
          )}
        </div>
      </header>
      {stage ? (
        <div className="ami-guard__body">
          <div className="ami-guard__stages">
            <div role="listbox" aria-label="Stages">
              {stages.map((s, i) => {
                const [inWidth, out, changed] = sizes.slice(i * 3, i * 3 + 3);
                const next = stages[i + 1] ? Math.min(out, sizes[i * 3 + 3]) : null;
                return (
                  <div
                    key={s.id} role="option" aria-selected={s === stage} tabIndex={s === stage ? 0 : -1}
                    onClick={() => pick(s)} onKeyDown={(e) => onStageKey(e, i)}
                  >
                    <span className="ami-guard__label"><b>{s.label}</b>{s.hint && <small>{s.hint}</small>}</span>
                    <svg viewBox="0 0 100 56" preserveAspectRatio="none" aria-hidden="true">
                      <g className="ami-guard__band ami-grow-x" style={{ "--i": i * 2 } as React.CSSProperties}>
                      {next !== null && <path className="ami-guard__taper" d={`M${50 - out / 2} 42H${50 + out / 2}L${50 + next / 2} 56H${50 - next / 2}Z`} />}
                      {i > 0 && <rect className="ami-guard__taper" x={50 - inWidth / 2} y={0} width={inWidth} height={14} />}
                      {count(s.blocked) > 0 && <rect x={50 - inWidth / 2} y={14} width={inWidth} height={28} data-kind="blocked" />}
                      <rect x={50 - out / 2} y={14} width={out} height={28} data-kind="passed" />
                      {changed > 0 && <rect x={50 - changed / 2} y={14} width={changed} height={28} data-kind="changed" />}
                      {live && (
                        <>
                          <clipPath id={`${id}-band-${i}`}><rect x={50 - inWidth / 2} y={14} width={inWidth} height={28} /></clipPath>
                          <g clipPath={`url(#${id}-band-${i})`}><rect className="ami-guard__sheen" x={-14} y={14} width={12} height={28} style={{ animationDelay: `${1.2 + i * 0.35}s` }} /></g>
                        </>
                      )}
                      </g>
                    </svg>
                    <span className="ami-guard__nums"><b><Roll text={whole(count(s.passed))} /><span className="ami-sr"> passed, {share(count(s.passed), widest)} of all</span></b>{sum(s) && <small key={sum(s)} className="ami-swap">{sum(s)}</small>}</span>
                  </div>
                );
              })}
            </div>
            <p className="ami-guard__legend" aria-hidden="true"><span data-kind="passed">Passed</span><span data-kind="blocked">Stopped</span><span data-kind="changed">Changed, then passed</span></p>
          </div>
          <div ref={panel} tabIndex={-1} className="ami-guard__panel" role="region" aria-labelledby={`${id}-stage`} aria-live="polite">
            <div key={stage.id} className="ami-guard__what ami-swap">
            <h4 id={`${id}-stage`}>{stage.label}</h4>
            <p>
              {count(stage.blocked) > 0 ? `${share(count(stage.blocked), entered(stage))} of what reached it was ${stage.verb ?? "blocked"}`
                : count(stage.changed) > 0 ? `${share(count(stage.changed), count(stage.passed))} was ${stage.changedVerb ?? "redacted"}, then let through`
                  : `${share(count(stage.passed), widest)} of everything that came in`}
            </p>
            {stage.examples?.length ? (
              <ul>
                {stage.examples.map((x) => {
                  const key = `${stage.id}/${x.id}`;
                  return (
                    <li key={x.id}>
                      <Caught example={x} />
                      <div>
                        {x.rule && <span>{x.rule}</span>}
                        {x.at && <span>{x.at}</span>}
                        {x.resolved ? <span className="ami-guard__resolved"><Mark state="done" />{x.resolved}</span> : x.action && onAction && (
                          <button type="button" className="ami-btn" aria-disabled={busy !== null} title={x.action} {...firm(() => void run(key, () => onAction(stage.id, x.id)))}>
                            {busy === key && <Mark state="running" />}{x.action}
                          </button>
                        )}
                      </div>
                      {failed === key && <p className="ami-guard__error" role="alert">That didn't go through. It is still {stage.verb ?? "blocked"}, so try again.</p>}
                    </li>
                  );
                })}
              </ul>
            ) : stage.parts?.length ? (
              <dl>
                {stage.parts.map((p, i) => (
                  <div key={p.id}>
                    <dt>{p.label}{p.note && <small>{p.note}</small>}</dt><dd>{whole(count(p.value))}</dd>
                    <i className="ami-grow-x" style={{ width: `${Math.min(100, stage.passed ? (count(p.value) / stage.passed) * 100 : 0)}%`, "--i": i * 2 } as React.CSSProperties} aria-hidden="true" />
                  </div>
                ))}
              </dl>
            ) : <p className="ami-guard__none">{sum(stage) ? "No examples were kept." : "Nothing was stopped or changed here."}</p>}
            </div>
          </div>
        </div>
      ) : <p className="ami-guard__empty">Each check shows up here with what it let through and what it stopped.</p>}
    </section>
  );
}

const css = `
.ami-guard { container-type: inline-size; }
.ami-guard__live { display: inline-flex; align-items: center; gap: 6px; padding-right: 4px; }
.ami-guard__body { display: grid; grid-template-columns: minmax(0, 1fr) 320px; }
.ami-guard__stages { padding: 8px 0; }
.ami-guard [role="option"] { position: relative; display: grid; grid-template-columns: 164px minmax(0, 1fr) 118px; align-items: center; height: 56px; padding: 0 14px 0 16px; cursor: pointer; }
.ami-guard [role="option"]:hover { background: var(--bg); }
.ami-guard [aria-selected="true"], .ami-guard [aria-selected="true"]:hover { background: var(--fill); }
.ami-guard [role="option"]:focus-visible { z-index: 1; outline-offset: -2px; border-radius: 6px; }
.ami-guard__label, .ami-guard__nums { position: relative; min-width: 0; line-height: 1.35; }
.ami-guard :is(.ami-guard__label, .ami-guard__nums) :is(b, small) { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ami-guard__label b, .ami-guard__nums b { font-weight: 500; }
.ami-guard small { color: var(--muted); font-size: 12px; }
.ami-guard__label { padding-right: 12px; }
.ami-guard__nums { padding-left: 12px; text-align: right; }
.ami-guard svg:not(.ami-mark svg) { display: block; width: 100%; height: 56px; }
.ami-guard__taper { fill: color-mix(in srgb, var(--strong) 34%, transparent); }
.ami-guard rect[data-kind="passed"] { fill: var(--strong); }
.ami-guard rect[data-kind="blocked"] { fill: var(--bad); }
.ami-guard rect[data-kind="changed"] { fill: var(--ink); }
.ami-guard svg .ami-guard__band { transform-origin: 50% 50%; }
.ami-guard .ami-guard__sheen { fill: color-mix(in srgb, var(--surface) 34%, transparent); animation: ami-guard-sheen 5s ease-in-out infinite; }
@keyframes ami-guard-sheen { 45%, 100% { transform: translateX(130px); } }
@media (prefers-reduced-motion: reduce) { .ami-guard .ami-guard__sheen { display: none; } }
.ami-guard__legend { display: flex; flex-wrap: wrap; gap: 4px 16px; padding: 10px 16px 6px; color: var(--muted); font-size: 12px; }
.ami-guard__legend span::before { content: ""; display: inline-block; width: 10px; height: 10px; margin-right: 6px; border-radius: 1px; background: var(--strong); vertical-align: -1px; }
.ami-guard__legend [data-kind="blocked"]::before { background: var(--bad); }
.ami-guard__legend [data-kind="changed"]::before { background: var(--ink); }
.ami-guard__panel { min-width: 0; padding: 14px 16px; border-left: 1px solid var(--line); }
.ami-guard__panel h4 { font-size: 14px; font-weight: 600; letter-spacing: -0.02em; overflow-wrap: anywhere; }
.ami-guard__what > p { color: var(--muted); }
.ami-guard__panel li { padding: 11px 0; border-top: 1px solid var(--line); }
.ami-guard__panel li > p { display: -webkit-box; overflow: hidden; overflow-wrap: anywhere; -webkit-box-orient: vertical; -webkit-line-clamp: 3; }
.ami-guard__panel ul, .ami-guard__panel dl { margin-top: 12px; }
.ami-guard mark { background: none; color: inherit; font-weight: 500; text-decoration: underline; text-decoration-color: var(--bad); text-decoration-thickness: 1.5px; text-underline-offset: 3px; }
.ami-guard mark[data-masked] { padding: 0 4px; border-radius: 3px; background: var(--ink); color: var(--surface); text-decoration: none; }
.ami-guard__panel li > div { display: flex; flex-wrap: wrap; align-items: center; gap: 2px 12px; min-height: 28px; margin-top: 4px; color: var(--muted); font-size: 12px; }
.ami-guard__panel li .ami-btn { min-height: 28px; max-width: 60%; margin-left: auto; padding: 0 9px; overflow: hidden; color: var(--ink); }
.ami-guard__resolved { display: inline-flex; align-items: center; gap: 5px; margin-left: auto; color: var(--ink); }
.ami-guard__panel .ami-guard__error { color: var(--bad); }
.ami-guard__panel dl > div { position: relative; display: flex; justify-content: space-between; gap: 12px; padding: 7px 0 9px; border-bottom: 1px solid var(--line); }
.ami-guard__panel dt small { display: block; }
.ami-guard__panel dl i { position: absolute; bottom: -1px; left: 0; height: 2px; background: var(--ink); }
.ami-guard__panel .ami-guard__none { margin-top: 12px; }
.ami-guard__empty { padding: 18px 16px; color: var(--muted); }
@container (max-width: 820px) {
  .ami-guard__body { grid-template-columns: minmax(0, 1fr); }
  .ami-guard__panel { border-top: 1px solid var(--line); border-left: 0; }
}
@container (max-width: 520px) {
  .ami-guard [role="option"] { grid-template-columns: minmax(0, 1fr) auto; height: auto; padding-block: 8px; }
  .ami-guard .ami-guard__label small { display: none; }
  .ami-guard .ami-guard__nums { display: flex; align-items: baseline; gap: 8px; }
  .ami-guard__nums small { order: -1; }
  .ami-guard svg:not(.ami-mark svg) { grid-area: 2 / 1 / auto / -1; height: 28px; margin: -3px 0; }
  .ami-guard__taper { display: none; }
}
`;
