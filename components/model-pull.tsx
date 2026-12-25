"use client";

import * as React from "react";

/*
 * Model Pull: a local model on its way in. One figure for the whole download, a bar per layer, and
 * the steps left until it is ready. Self-contained; MIT, amami-ui.
 */

export type PullPhase = "pulling" | "verifying" | "loading" | "ready" | "failed";
export type PullLayerStatus = "queued" | "pulling" | "verifying" | "done" | "failed";

/** Sizes in bytes */
export type PullLayer = {
  id: string;
  label: string;
  /** e.g. "1 of 2" */
  part?: string;
  kind?: "weights" | "tokenizer" | "template" | "license" | "config" | (string & {});
  digest?: string;
  size: number;
  done: number;
  /** Follows from `done` without it */
  status?: PullLayerStatus;
};

export type ModelPullProps = {
  model: { name: string; detail?: string; icon?: React.ReactNode };
  layers: PullLayer[];
  phase: PullPhase;
  /** Bytes per second */
  speed?: number;
  /** Seconds left */
  eta?: number;
  /** 0 to 1, while loading into memory */
  loaded?: number;
  error?: string;
  /** Shows Run once it is ready */
  onRun?: () => void;
  /** Shows Retry when it failed */
  onRetry?: () => void;
  title?: string;
  className?: string;
};

/* amami:shared core mark duration panel face motion seen roll */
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

function formatDuration(ms: number) {
  const safe = Math.max(0, Number.isFinite(ms) ? ms : 0);
  if (safe < 9950) return `${(safe / 1000).toFixed(1)}s`;
  const s = Math.round(safe / 1000);
  if (s < 60) return `${s}s`;
  if (s < 3600) return `${Math.floor(s / 60)}m ${s % 60}s`;
  return `${Math.floor(s / 3600)}h ${Math.floor((s % 3600) / 60)}m`;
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

const STEPS = [["pulling", "Download"], ["verifying", "Check"], ["loading", "Load"], ["ready", "Ready"]] as const;
const PHASE: Record<PullPhase, string> = { pulling: "Downloading", verifying: "Checking", loading: "Loading into memory", ready: "Ready", failed: "Failed" };
const LAYER: Record<PullLayerStatus, [MarkState, string]> = { queued: ["queued", "Waiting"], pulling: ["running", "Downloading"], verifying: ["running", "Checking"], done: ["done", "Downloaded"], failed: ["failed", "Failed"] };
const safe = (n: number | undefined) => (n !== undefined && Number.isFinite(n) ? Math.max(0, n) : 0);

const UNITS = ["B", "KB", "MB", "GB", "TB"];
function unitOf(n: number) {
  let u = 0;
  while (u < 4 && n >= 999.5 * 1000 ** u) u++;
  return u;
}
const inUnit = (n: number, u: number) => { const v = n / 1000 ** u; return `${v < 99.95 ? +v.toFixed(1) : Math.round(v)}`; };
const bytes = (n: number) => `${inUnit(n, unitOf(n))} ${UNITS[unitOf(n)]}`;
/** Both in the unit of the whole: "1.1 of 2.4 GB" */
const partOf = (done: number, size: number) => `${inUnit(done, unitOf(size))} of ${bytes(size)}`;
const left = (s: number) => (s < 1 ? "Almost done" : `${s < 60 ? `${Math.ceil(s)}s` : formatDuration(s * 1000)} left`);

export function ModelPull({ model, layers, phase, speed, eta, loaded, error = "Download stopped", onRun, onRetry, title = "Model pull", className }: ModelPullProps) {
  const root = React.useRef<HTMLElement>(null);
  useSeen(root);
  const rows = layers.filter((l, i) => layers.findIndex((x) => x.id === l.id) === i).map((l) => {
    const size = safe(l.size);
    const done = Math.min(size, safe(l.done));
    const status: PullLayerStatus = l.status ?? (done >= size && size > 0 ? "done" : done > 0 ? "pulling" : "queued");
    return { ...l, size, done, status };
  });
  const size = rows.reduce((n, l) => n + l.size, 0);
  const got = rows.reduce((n, l) => n + l.done, 0);
  const share = phase === "ready" ? 1 : phase === "loading" ? Math.min(1, safe(loaded)) : size ? got / size : 0;
  // 100% only when every byte is here
  const percent = share >= 1 ? 100 : Math.floor(share * 100);
  const checked = phase === "loading" || phase === "ready";
  // A failed pull stops at the step it hadn't finished
  const at = phase === "failed" ? (size > 0 && got >= size ? 1 : 0) : STEPS.findIndex(([id]) => id === phase);

  return (
    <section ref={root} className={cx("ami ami-panel ami-pull", className)} aria-label={title}>
      <Base />
      <MotionStyle />
      <PanelStyle />
      <style href="ami-pull-1" precedence="ami">{css}</style>
      <header className="ami-head">
        <Face name={model.name} logo={model.icon} />
        <div className="ami-pull__model"><h3 title={model.name}>{model.name}</h3><p>{model.detail && <span>{model.detail}</span>}<span>{size ? bytes(size) : "Size not known yet"}</span></p></div>
        <span className="ami-head__end">
          <span role="status"><span key={phase} className="ami-pull__state ami-pop-in"><Mark state={phase === "ready" ? "done" : phase === "failed" ? "failed" : "running"} />{PHASE[phase]}</span></span>
          {phase === "ready" && onRun && <button type="button" className="ami-btn ami-pop-in" data-kind="primary" onClick={onRun}>Run</button>}
          {phase === "failed" && onRetry && <button type="button" className="ami-btn ami-pop-in" data-kind="primary" onClick={onRetry}>Retry</button>}
        </span>
      </header>

      <div className="ami-pull__all">
        <p>
          <b><Roll text={`${percent}%`} /></b>
          {phase === "failed" ? <span data-bad="">{error}</span>
            : phase === "pulling" ? <><span>{size ? partOf(got, size) : ""}</span>{safe(speed) > 0 && <span>{bytes(speed!)}/s</span>}{eta !== undefined && Number.isFinite(eta) && <span>{left(eta)}</span>}</>
            : <span key={phase} className="ami-swap">{phase === "verifying" ? "All here, comparing digests" : phase === "loading" ? "in memory" : "Checked and loaded"}</span>}
        </p>
        <div className="ami-pull__bar" data-phase={phase} aria-hidden="true"><i style={{ width: `${share * 100}%` }} /></div>
      </div>

      {rows.length === 0 ? <p className="ami-pull__none">Layers show up here once the download starts.</p> : (
        <ul className="ami-pull__layers">
          {rows.map((l, i) => {
            const [mark, word] = LAYER[l.status];
            const moving = l.status === "pulling" || l.status === "failed";
            return (
              <li key={l.id} className="ami-in" data-status={l.status} style={{ "--i": i } as React.CSSProperties}>
                <span key={mark} className={mark === "done" ? "ami-pop-in" : undefined}><Mark state={mark} /></span>
                <span className="ami-pull__name"><b title={l.label}>{l.label}</b>{l.part && <span>{l.part}</span>}{l.digest && <code title={l.digest}>{l.digest}</code>}</span>
                <span className="ami-pull__size">{moving && l.size ? partOf(l.done, l.size) : bytes(l.size)}</span>
                <span key={`${word}${checked}`} className="ami-pull__word ami-swap">{l.status === "done" && checked ? "Checked" : word}</span>
                {(l.kind === "weights" || moving) && <span className="ami-pull__bar" data-phase={l.status} aria-hidden="true"><i style={{ width: `${l.size ? (l.done / l.size) * 100 : 0}%` }} /></span>}
              </li>
            );
          })}
        </ul>
      )}

      <ol className="ami-pull__steps" aria-label="Steps">
        {STEPS.map(([id, label], i) => {
          const state: MarkState = phase === "ready" || i < at ? "done" : i > at ? "queued" : phase === "failed" ? "failed" : "running";
          return <li key={id} aria-current={i === at ? "step" : undefined} data-state={state}><span key={state} className="ami-pop-in"><Mark state={state} /></span>{label}<span className="ami-sr">, {state === "queued" ? "not started" : state}</span></li>;
        })}
      </ol>
    </section>
  );
}

const css = `
.ami-pull { container-type: inline-size; }
.ami-pull__model { flex: 1 1 130px; min-width: 0; line-height: 1.3; }
.ami-pull__model > * { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ami-pull__model p { color: var(--muted); font-size: 12px; }
.ami-pull__model p span + span { margin-left: 10px; }
.ami-pull__state { display: flex; align-items: center; gap: 6px; min-height: 32px; padding-right: 6px; }
.ami-pull span:has(> .ami-mark):not(.ami-pull__state) { display: grid; }
.ami-pull__all { padding: 14px 16px 16px; }
.ami-pull__all p { display: flex; flex-wrap: wrap; align-items: baseline; gap: 0 14px; color: var(--muted); }
.ami-pull__all b { color: var(--ink); font-size: 28px; font-weight: 600; line-height: 36px; letter-spacing: -0.04em; }
.ami-pull__all [data-bad] { color: var(--bad); }
.ami-pull__bar { display: block; height: 4px; border-radius: 2px; background: var(--fill); overflow: hidden; }
.ami-pull__bar i { position: relative; display: block; height: 100%; border-radius: 2px; background: var(--accent); overflow: hidden; transition: width 450ms linear, background-color 300ms; }
.ami-pull__bar:is([data-phase="done"], [data-phase="ready"], [data-phase="verifying"]) i { background: var(--ink); }
.ami-pull__bar[data-phase="failed"] i { background: var(--bad); }
.ami-pull__bar:is([data-phase="pulling"], [data-phase="loading"], [data-phase="verifying"]) i::after { content: ""; position: absolute; inset: 0 auto 0 0; width: 64px; background: linear-gradient(90deg, transparent, var(--surface), transparent); opacity: 0.7; animation: ami-pull-sheen 1.8s linear infinite; }
.ami-pull__bar[data-phase="verifying"] i::after { width: 25%; opacity: 0.45; animation: ami-pull-check 1.1s ease-in-out infinite; }
@keyframes ami-pull-sheen { from { transform: translateX(-64px); } to { transform: translateX(900px); } }
@keyframes ami-pull-check { from { transform: translateX(-100%); } to { transform: translateX(400%); } }
@media (prefers-reduced-motion: reduce) { .ami-pull__bar i::after { content: none !important; } }
.ami-pull__all .ami-pull__bar { height: 8px; margin-top: 6px; border-radius: 4px; }
.ami-pull__none { padding: 0 16px 20px; color: var(--muted); }
.ami-pull__layers { padding: 0 16px; }
.ami-pull__layers li { display: grid; grid-template-columns: 14px minmax(0, 1fr) auto; align-items: center; gap: 0 10px; padding: 9px 0; border-top: 1px solid var(--line); }
.ami-pull__name { display: flex; align-items: baseline; gap: 8px; min-width: 0; white-space: nowrap; }
.ami-pull__name > * { overflow: hidden; text-overflow: ellipsis; }
.ami-pull__name b { font-weight: 500; }
.ami-pull__name span { flex: none; color: var(--muted); font-size: 12px; }
.ami-pull__name code { display: none; min-width: 0; color: var(--muted); font-size: 12px; }
.ami-pull__size { white-space: nowrap; }
.ami-pull__word { grid-column: 2; color: var(--muted); font-size: 12px; }
.ami-pull [data-status="failed"] .ami-pull__word { color: var(--bad); }
.ami-pull__layers .ami-pull__bar { grid-column: 2 / -1; margin-top: 6px; }
.ami-pull__steps { display: flex; flex-wrap: wrap; gap: 6px 18px; padding: 12px 16px; border-top: 1px solid var(--line); }
.ami-pull__steps li { display: flex; align-items: center; gap: 6px; color: var(--muted); transition: color 260ms; }
.ami-pull__steps li:is([aria-current], [data-state="done"]) { color: var(--ink); }
@container (max-width: 379px) { .ami-pull__steps { justify-content: space-between; gap: 6px; font-size: 12px; } .ami-pull__steps li { gap: 4px; } }
@container (min-width: 560px) {
  .ami-pull__layers li { grid-template-columns: 14px minmax(0, 1fr) 96px 112px; }
  .ami-pull__name code { display: inline; }
  .ami-pull__size { grid-area: 1 / 4; text-align: right; }
  .ami-pull__word { grid-area: 1 / 3; }
}
`;
