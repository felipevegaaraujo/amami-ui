"use client";

import * as React from "react";

/*
 * Parallel Attempts: the same task tried several ways at once. The best score is used unless you
 * pick another. Self-contained; MIT, amami-ui.
 */

export type AttemptStatus = "running" | "done" | "failed";

export type Attempt = {
  id: string;
  /** Usually the model */
  name: string;
  /** What this attempt does differently */
  approach: string;
  model?: string;
  icon?: React.ReactNode;
  status: AttemptStatus;
  /** 0 to 1; a failed attempt keeps where it stopped */
  progress?: number;
  /** What it does right now */
  step?: string;
  /** 0 to 100, once done */
  score?: number;
  /** The outcome, or the error */
  note?: string;
  /** ms */
  took?: number;
  cost?: number;
};

export type ParallelAttemptsProps = {
  attempts: Attempt[];
  task?: string;
  /** Controlled; without it the best finished attempt is used until someone picks another */
  picked?: string | null;
  onPick?: (attempt: Attempt) => void;
  formatCost?: (amount: number) => string;
  title?: string;
  className?: string;
};

/* amami:shared core mark duration money panel face motion seen morph roll */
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

/** $0.042, $1.20, $1,280 */
function formatMoney(n: number, currency = "$") {
  const size = Math.abs(Number.isFinite(n) ? n : 0);
  const digits = size === 0 || size >= 1000 ? 0 : size < 0.1 ? 3 : 2;
  return `${n < 0 ? "-" : ""}${currency}${size.toLocaleString("en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits })}`;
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

const WORD: Record<AttemptStatus, string> = { running: "Running", done: "Done", failed: "Failed" };
const score = (a: Attempt) => (a.status === "done" && Number.isFinite(a.score) ? a.score! : -1);

export function ParallelAttempts({ attempts, task, picked, onPick, formatCost = formatMoney, title, className }: ParallelAttemptsProps) {
  const root = React.useRef<HTMLElement>(null);
  useSeen(root);
  useMorph(root);
  const [own, setOwn] = React.useState<string | null>(null);
  const done = attempts.filter((a) => a.status === "done");
  const running = attempts.filter((a) => a.status === "running").length;
  const best = done.reduce<Attempt | undefined>((top, a) => (score(a) > (top ? score(top) : -1) ? a : top), undefined);
  const used = picked !== undefined ? picked : done.some((a) => a.id === own) ? own : best?.id ?? null;
  const cost = attempts.reduce((n, a) => n + (Number.isFinite(a.cost) ? a.cost! : 0), 0);
  const heading = title ?? `Best of ${attempts.length}`;

  return (
    <section ref={root} className={cx("ami ami-panel ami-pa", className)} aria-label={heading}>
      <Base />
      <MotionStyle />
      <PanelStyle />
      <style href="ami-pa-1" precedence="ami">{css}</style>
      <header className="ami-head">
        <h3>{heading}</h3>
        {task && <span className="ami-pa__task">{task}</span>}
        <span className="ami-head__end">
          <span role="status">{attempts.length === 0 ? "No attempts yet" : running ? `${running} running, ${done.length} done` : done.length ? `${done.length} of ${attempts.length} finished${done.length < attempts.length ? `, ${attempts.length - done.length} failed` : ""}` : "Every attempt failed"}</span>
          {cost > 0 && <span className="ami-pa__cost">{formatCost(cost)}</span>}
        </span>
      </header>
      {attempts.length === 0 ? <p className="ami-pa__none">Attempts show up here as soon as they start.</p> : (
        <ul>
          {attempts.map((a, i) => {
            const at = Math.round(Math.min(1, Math.max(0, a.progress || 0)) * 100);
            return (
              <li key={a.id} className="ami-in" data-used={used === a.id || undefined} data-back={(used !== null && used !== a.id && a.status !== "running") || undefined} style={{ "--i": i } as React.CSSProperties}>
                <Face name={a.name} logo={a.icon} />
                <div className="ami-pa__who">
                  <h4><span title={a.name}>{a.name}</span>{best?.id === a.id && <span className="ami-chip ami-pop-in">Best</span>}</h4>
                  <p>{a.approach}</p>
                </div>
                <div key={a.status} className={cx("ami-pa__what", a.status !== "running" && "ami-swap")}>
                  <p data-status={a.status}><Mark state={a.status} /><span>{a.status === "running" ? a.step ?? WORD.running : a.note ?? WORD[a.status]}</span>{a.status === "running" && a.progress !== undefined && <span>{at}%</span>}</p>
                  {a.status === "running" ? (
                    <i aria-hidden="true"><i style={{ width: `${at}%` }} /></i>
                  ) : (
                    <p>{[a.took !== undefined && formatDuration(a.took), a.cost !== undefined && formatCost(a.cost)].filter(Boolean).map((x, i) => <span key={i}>{x}</span>)}</p>
                  )}
                </div>
                <p className="ami-pa__score">{score(a) >= 0 && <><b className="ami-pop-in"><Roll text={`${+a.score!.toFixed(1)}`} /></b><span>of 100</span></>}</p>
                {a.status === "done" && (
                  <button
                    type="button" className="ami-btn" data-kind={used === a.id ? "quiet" : undefined} aria-pressed={used === a.id}
                    onClick={() => { if (used === a.id) return; if (picked === undefined) setOwn(a.id); onPick?.(a); }}
                  >{used === a.id ? "In use" : "Use this one"}<span className="ami-sr">, {a.name}, {a.approach}</span></button>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

const css = `
.ami-pa { container-type: inline-size; }
.ami-pa__task { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ami-pa .ami-head__end { gap: 14px; padding-right: 6px; }
.ami-pa__cost { color: var(--muted); }
.ami-pa__none { padding: 28px 16px; color: var(--muted); }
.ami-pa li { position: relative; display: grid; grid-template: "face who score" auto "face what what" auto "face act act" auto / 26px minmax(0, 1fr) auto; gap: 6px 12px; padding: 13px 16px; }
.ami-pa li + li { border-top: 1px solid var(--line); }
.ami-pa li { transition: background-color 260ms; }
.ami-pa li[data-used] { background: var(--bg); }
.ami-pa :is(h4, .ami-pa__score b) { transition: color 260ms; }
.ami-pa li[data-back]:not(:hover) :is(h4, .ami-pa__score b) { color: var(--muted); }
.ami-pa li[data-used]::before { content: ""; position: absolute; left: 0; top: 0; bottom: 0; width: 2px; background: var(--ink); }
.ami-pa .ami-face { margin-top: 2px; }
.ami-pa__who { min-width: 0; }
.ami-pa h4 { display: flex; align-items: center; gap: 8px; font-size: 14px; font-weight: 500; }
.ami-pa h4 > span:first-child { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ami-pa h4 .ami-chip { flex: none; font-weight: 500; line-height: 16px; }
.ami-pa__who p { color: var(--muted); overflow-wrap: anywhere; }
.ami-pa__what { grid-area: what; display: grid; align-content: center; gap: 4px; min-width: 0; }
.ami-pa__what p { display: flex; align-items: flex-start; gap: 0 12px; color: var(--muted); font-size: 12px; }
.ami-pa__what p[data-status] { gap: 7px; color: var(--ink); font-size: 14px; }
.ami-pa__what .ami-mark { margin-top: 3px; }
.ami-pa__what p[data-status] > span:nth-child(2) { flex: 1; min-width: 0; overflow-wrap: anywhere; }
.ami-pa__what p:not([data-status]) { padding-left: 21px; }
.ami-pa__what > i { height: 3px; margin: 7px 0 7px 21px; border-radius: 2px; background: var(--fill); overflow: hidden; }
.ami-pa__what > i i { position: relative; display: block; height: 100%; border-radius: 2px; background: var(--accent); overflow: hidden; transition: width 600ms var(--ease); }
.ami-pa__what > i i::after { content: ""; position: absolute; inset: 0 auto 0 0; width: 36px; background: linear-gradient(90deg, transparent, var(--surface), transparent); opacity: 0.75; animation: ami-pa-shine 1.8s linear infinite; }
@keyframes ami-pa-shine { from { transform: translateX(-36px); } to { transform: translateX(420px); } }
@media (prefers-reduced-motion: reduce) { .ami-pa__what > i i::after { content: none; } }
.ami-pa__score { grid-area: score; display: grid; align-content: center; justify-items: end; }
.ami-pa__score b { font-size: 20px; font-weight: 600; line-height: 24px; letter-spacing: -0.03em; }
.ami-pa__score > span { color: var(--muted); font-size: 12px; }
.ami-pa li > .ami-btn { grid-area: act; justify-self: start; margin-left: 21px; }
.ami-pa li > .ami-btn[data-kind="quiet"] { padding: 0; cursor: default; }
.ami-pa li > .ami-btn[data-kind="quiet"]:hover { background: none; border-color: transparent; }
@container (min-width: 640px) {
  .ami-pa li { grid-template: "face who what score act" auto / 26px minmax(0, 1fr) minmax(0, 1fr) 52px 112px; gap: 0 16px; align-items: center; }
  .ami-pa .ami-face { margin: 0; }
  .ami-pa li > .ami-btn { justify-self: end; margin: 0; }
  .ami-pa li > .ami-btn[data-kind="quiet"] { padding: 0 12px; }
}
`;
