"use client";

import * as React from "react";

/*
 * Model Fit: which local models run on this machine. Every bar is the memory a model needs, on
 * one scale, against one line for what is free. Self-contained; MIT, amami-ui.
 */

export type FitModel = {
  id: string;
  name: string;
  /** Billions of parameters */
  params: number;
  /** Context window, e.g. "128K" */
  context?: string;
  icon?: React.ReactNode;
  /** Memory in GB by quantization id; estimated from params without it */
  sizes?: Partial<Record<string, number>>;
};
export type FitQuant = { id: string; label: string; /** Per weight */ bits: number };
export type FitMachine = { name: string; detail?: string; /** GB */ total: number; /** GB left for models */ free: number; icon?: React.ReactNode };

export type ModelFitProps = {
  models: FitModel[];
  machine: FitMachine;
  quants?: FitQuant[];
  quant?: string;
  onQuantChange?: (quant: string) => void;
  title?: string;
  className?: string;
};

/* amami:shared core mark controlled panel face motion seen roll */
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

function useControlled<T>(value: T | undefined, initial: T, onChange?: (next: T) => void) {
  const [inner, setInner] = React.useState(initial);
  const set = (next: T) => {
    if (value === undefined) setInner(next);
    onChange?.(next);
  };
  return [value === undefined ? inner : value, set] as const;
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

const faceCss = `
.ami-face { flex: none; display: inline-grid; place-items: center; width: 26px; height: 26px; border: 1px solid var(--line); border-radius: 50%; background: var(--surface); color: var(--ink); font-size: 12px; font-weight: 600; line-height: 1; overflow: hidden; }
.ami-face > :is(svg, img) { width: 60%; height: 60%; }
`;

/** A round avatar: the given logo, or the name's first letter. Decorative; put the name beside it. */
function Face({ name, logo }: { name: string; logo?: React.ReactNode }) {
  return (
    <span className="ami-face" aria-hidden="true">
      <style href="ami-face-1" precedence="ami-base">{faceCss}</style>
      {logo ?? (Array.from(name.trim())[0] ?? "?").toUpperCase()}
    </span>
  );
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

const QUANTS: FitQuant[] = [
  { id: "q4", label: "Q4", bits: 4 }, { id: "q5", label: "Q5", bits: 5 },
  { id: "q8", label: "Q8", bits: 8 }, { id: "f16", label: "F16", bits: 16 },
];
const safe = (n: number | undefined) => (n !== undefined && Number.isFinite(n) && n > 0 ? n : 0);
const gb = (n: number) => `${n >= 99.95 ? Math.round(n) : +n.toFixed(1)} GB`;

type Fit = "fast" | "well" | "tight" | "no";
const WORD: Record<Fit, string> = { fast: "Runs fast", well: "Runs well", tight: "Tight", no: "Won't fit" };
const MARK: Record<Fit, MarkState> = { fast: "done", well: "done", tight: "waiting", no: "stopped" };

export function ModelFit({ models, machine, quants = QUANTS, quant, onQuantChange, title = "Model fit", className }: ModelFitProps) {
  const root = React.useRef<HTMLElement>(null);
  useSeen(root);
  const [picked, setPicked] = useControlled(quant, quants[0]?.id ?? "", onQuantChange);
  const q = quants.find((x) => x.id === picked) ?? quants[0];
  const free = safe(machine.free);
  const total = Math.max(safe(machine.total), free);
  // The scale belongs to the machine, so the line stays put when the quantization changes
  const scale = Math.max(total, 1);

  const rows = models.map((m) => {
    const given = q && safe(m.sizes?.[q.id]);
    const need = given || (safe(m.params) * safe(q?.bits)) / 8 + 0.6;
    const part = free ? need / free : Infinity;
    const fit: Fit = part > 1 ? "no" : part < 0.5 ? "fast" : part < 0.8 ? "well" : "tight";
    return { m, need, fit, guess: !given };
  });
  const fits = rows.filter((r) => r.fit !== "no").length;

  const onKeyDown = (e: React.KeyboardEvent, i: number) => {
    const n = quants.length;
    const next = { ArrowRight: (i + 1) % n, ArrowDown: (i + 1) % n, ArrowLeft: (i + n - 1) % n, ArrowUp: (i + n - 1) % n, Home: 0, End: n - 1 }[e.key];
    if (next === undefined) return;
    e.preventDefault();
    setPicked(quants[next].id);
    (e.currentTarget.parentElement?.children[next] as HTMLElement | undefined)?.focus();
  };

  return (
    <section ref={root} className={cx("ami ami-panel ami-fit", className)} aria-label={title}>
      <Base />
      <MotionStyle />
      <PanelStyle />
      <style href="ami-fit-1" precedence="ami">{css}</style>
      <header className="ami-head">
        <Face name={machine.name} logo={machine.icon} />
        <div className="ami-fit__machine">
          <h3 title={machine.name}>{machine.name}{machine.detail && <span> {machine.detail}</span>}</h3>
          <p>{gb(free)} free of {gb(total)}</p>
        </div>
        {quants.length > 1 && (
          <div className="ami-head__end">
            <div role="radiogroup" aria-label="Quantization" className="ami-seg">
              {quants.map((x, i) => <button key={x.id} type="button" role="radio" aria-checked={x === q} tabIndex={x === q ? 0 : -1} onClick={() => setPicked(x.id)} onKeyDown={(e) => onKeyDown(e, i)}>{x.label}</button>)}
            </div>
          </div>
        )}
      </header>

      {models.length === 0 ? <p className="ami-fit__none">Add models to see which ones run here.</p> : (
        <>
          <p className="ami-fit__sum ami-in" role="status"><Roll text={`${fits}`} /> of {models.length} {models.length === 1 ? "model fits" : "models fit"}{q && ` at ${q.label}`}</p>
          <ul>
            {rows.map(({ m, need, fit, guess }, i) => (
              <li key={m.id} className="ami-in" data-fit={fit} style={{ "--i": i + 1 } as React.CSSProperties}>
                <Face name={m.name} logo={m.icon} />
                <div className="ami-fit__name">
                  <b title={m.name}>{m.name}</b>
                  <span>{+safe(m.params).toFixed(1)}B{m.context && <span>{m.context} context</span>}</span>
                </div>
                <div className="ami-fit__bar" aria-hidden="true">
                  <span className="ami-grow-x" style={{ "--i": i * 2 + 2 } as React.CSSProperties}><i data-over={need > scale || undefined} style={{ width: `${Math.min(1, need / scale) * 100}%` }} /></span>
                  <u style={{ left: `${(free / scale) * 100}%` }} />
                </div>
                <p className="ami-fit__need">{guess && <span className="ami-sr">about </span>}<Roll text={gb(need)} /></p>
                <p key={fit} className="ami-fit__word ami-swap"><Mark state={MARK[fit]} /><span>{WORD[fit]}{fit === "no" && <span>, {gb(need - free)} short</span>}</span></p>
              </li>
            ))}
          </ul>
          <p className="ami-fit__key ami-in" style={{ "--i": models.length + 1 } as React.CSSProperties}><i aria-hidden="true" />{gb(free)} free for models{rows.some((r) => r.guess) && <span>Sizes are estimates from parameters and bits per weight</span>}</p>
        </>
      )}
    </section>
  );
}

const css = `
.ami-fit { container-type: inline-size; }
.ami-fit__machine { flex: 1 1 130px; min-width: 0; line-height: 1.3; }
.ami-fit__machine h3 { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ami-fit__machine :is(h3 span, p) { color: var(--muted); font-weight: 400; }
.ami-fit__machine p { font-size: 12px; }
.ami-fit__none { padding: 28px 16px; color: var(--muted); }
.ami-fit .ami-roll { line-height: 20px; }
.ami-fit__sum { padding: 14px 16px 4px; font-weight: 500; }
.ami-fit li { display: grid; grid-template: "face name word" auto "face bar need" auto / 26px minmax(0, 1fr) 88px; align-items: center; gap: 6px 12px; margin: 0 16px; padding: 11px 0; }
.ami-fit li + li { border-top: 1px solid var(--line); }
.ami-fit li .ami-face { align-self: start; margin-top: 4px; }
.ami-fit__name { grid-area: name; min-width: 0; line-height: 1.35; }
.ami-fit__name > * { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ami-fit__name b { font-weight: 500; }
.ami-fit__name > span { color: var(--muted); font-size: 12px; }
.ami-fit__name > span span { margin-left: 8px; }
.ami-fit__bar { grid-area: bar; position: relative; height: 8px; border-radius: 2px; background: var(--fill); }
.ami-fit__bar > span { display: block; height: 100%; }
.ami-fit__bar i { display: block; height: 100%; border-radius: 2px; background: var(--ink); transition: width 600ms var(--ease), background-color 400ms; }
.ami-fit [data-fit="tight"] .ami-fit__bar i { background: var(--warn); }
.ami-fit [data-fit="no"] .ami-fit__bar i { background: var(--strong); }
.ami-fit__bar i[data-over] { border-radius: 2px 0 0 2px; mask-image: linear-gradient(90deg, #000 85%, transparent); }
.ami-fit__bar u { position: absolute; top: -5px; bottom: -5px; margin-left: -1px; border-left: 2px dotted var(--ink); }
.ami-fit__need { grid-area: need; font-weight: 500; text-align: right; white-space: nowrap; }
.ami-fit__word { grid-area: word; justify-self: end; display: flex; align-items: center; gap: 6px; white-space: nowrap; }
.ami-fit__word > span > span { display: none; }
.ami-fit [data-fit="no"] :is(.ami-fit__word, .ami-fit__need) { color: var(--muted); }
.ami-fit__key { display: flex; flex-wrap: wrap; align-items: center; gap: 2px 8px; padding: 10px 16px 12px; border-top: 1px solid var(--line); color: var(--muted); font-size: 12px; }
.ami-fit__key i { height: 14px; border-left: 2px dotted var(--ink); }
.ami-fit__key span { margin-left: auto; }
@container (max-width: 619px) { .ami-fit__key span { margin-left: 0; } }
@container (min-width: 620px) {
  .ami-fit li { grid-template: "face name bar need word" auto / 26px 180px minmax(0, 1fr) 62px 168px; gap: 0 14px; }
  .ami-fit li .ami-face { align-self: center; margin: 0; }
  .ami-fit__word { justify-self: start; }
  .ami-fit__word > span > span { display: inline; }
}
`;
