"use client";

import * as React from "react";

/*
 * Run Transit: one long job on its way from one place to another. Where it left, where it
 * lands, how far it is and how long is left. Self-contained; MIT, amami-ui.
 */

export type TransitStatus = "running" | "paused" | "done" | "failed";
export type TransitPlace = { code: string; label?: string };

export type RunTransitProps = {
  from: TransitPlace;
  to: TransitPlace;
  /** 0 to 1 */
  progress: number;
  /** Time left in ms, shown while it runs */
  eta?: number;
  /** Total time in ms, shown once it is done */
  took?: number;
  status?: TransitStatus;
  agent?: { id: string; name: string };
  title?: string;
  /** A small mark before the title */
  icon?: React.ReactNode;
  actionLabel?: string;
  /** Shows the button in the header */
  onAction?: () => void;
  className?: string;
};

/* amami:shared core mark duration panel */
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
  .ami *, .ami *::before, .ami *::after { animation: none !important; transition: none !important; }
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
/* amami:end */

const WORDS: Record<TransitStatus, string> = { running: "Running", paused: "Paused", done: "Done", failed: "Failed" };
const MARK: Record<TransitStatus, MarkState> = { running: "running", paused: "stopped", done: "done", failed: "failed" };

export function RunTransit({
  from, to, progress, eta, took, status = "running", agent, title = "Run transit", icon,
  actionLabel = "Open", onAction, className,
}: RunTransitProps) {
  const known = Number.isFinite(progress) ? Math.min(1, Math.max(0, progress)) : 0;
  const share = status === "done" ? 1 : known;
  // 99.6% is not there yet
  const percent = share === 1 ? 100 : Math.min(99, Math.round(share * 100));
  const time = (ms?: number) => (ms !== undefined && Number.isFinite(ms) ? formatDuration(Math.max(0, ms)) : "");
  const left = time(eta);
  const note =
    status === "done" ? (took !== undefined && time(took) ? `Took ${time(took)}` : "Arrived")
    : status === "running" ? (left ? `${left} left` : "")
    : status === "paused" ? (left ? `${left} left once it resumes` : "")
    : `Stopped at ${percent}%`;

  const place = (p: TransitPlace, side: "from" | "to") => (
    <p className="ami-transit__place" data-side={side}>
      <span className="ami-sr">{side === "from" ? "From " : "To "}</span>
      <b title={p.code}>{p.code}</b>
      {p.label && <span title={p.label}>{p.label}</span>}
    </p>
  );

  return (
    <section className={cx("ami ami-panel ami-transit", className)} aria-label={title}>
      <Base />
      <PanelStyle />
      <style href="ami-transit-1" precedence="ami">{css}</style>
      <header className="ami-head">
        {icon && <span className="ami-transit__icon" aria-hidden="true">{icon}</span>}
        <h3>{title}</h3>
        {onAction && <div className="ami-head__end"><button type="button" className="ami-btn" onClick={onAction}>{actionLabel}</button></div>}
      </header>
      <div className="ami-transit__body" data-status={status}>
        {place(from, "from")}
        <div
          className="ami-transit__track" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent}
          aria-label={`${agent ? `${agent.name}, ` : ""}${from.code} to ${to.code}`}
          aria-valuetext={[`${percent}%`, WORDS[status].toLowerCase(), note].filter(Boolean).join(", ")}
        >
          <i style={{ width: `${share * 100}%` }} />
          <span style={{ left: `${share * 100}%` }} />
        </div>
        {place(to, "to")}
      </div>
      <footer className="ami-transit__foot">
        <span role="status"><Mark state={MARK[status]} />{WORDS[status]}</span>
        {agent && <span className="ami-transit__agent" title={agent.name}>{agent.name}</span>}
        <span className="ami-transit__note">
          {status !== "failed" && <b>{percent}%</b>}
          {note && <span>{note}</span>}
        </span>
      </footer>
    </section>
  );
}

const css = `
.ami-transit { container-type: inline-size; }
.ami-transit__icon { display: grid; place-items: center; width: 16px; height: 16px; }
.ami-transit__icon svg { display: block; max-width: 100%; max-height: 100%; }
.ami-transit__body { --dye: var(--accent); display: grid; grid-template-columns: fit-content(32%) minmax(80px, 1fr) fit-content(32%); align-items: center; gap: 14px 28px; padding: 28px 24px 26px; }
.ami-transit__body[data-status="paused"] { --dye: var(--muted); }
.ami-transit__body[data-status="done"] { --dye: var(--ink); }
.ami-transit__body[data-status="failed"] { --dye: var(--bad); }
.ami-transit__place { display: grid; min-width: 0; }
.ami-transit__place[data-side="to"] { text-align: right; }
.ami-transit__place > :not(.ami-sr) { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ami-transit__place b { font-size: 24px; font-weight: 600; line-height: 1.25; letter-spacing: -0.04em; }
.ami-transit__place b + span { color: var(--muted); }
.ami-transit__track { position: relative; height: 14px; margin: 0 7px; }
.ami-transit__track::before, .ami-transit__track i { content: ""; position: absolute; top: 6px; left: 0; height: 2px; }
.ami-transit__track::before { right: 0; background: var(--strong); }
.ami-transit__track::after { content: ""; position: absolute; top: 3px; right: -4px; width: 8px; height: 8px; border: 2px solid var(--strong); border-radius: 50%; background: var(--surface); }
.ami-transit__track i { background: var(--dye); transition: width 320ms var(--ease); }
.ami-transit__track span { position: absolute; z-index: 1; top: 0; width: 14px; height: 14px; margin-left: -7px; border: 3px solid var(--surface); border-radius: 50%; background: var(--dye); box-shadow: 0 0 0 1.5px var(--dye); transition: left 320ms var(--ease); }
.ami-transit__foot { display: flex; flex-wrap: wrap; align-items: center; gap: 2px 14px; padding: 10px 16px; border-top: 1px solid var(--line); }
.ami-transit__foot [role="status"] { display: inline-flex; align-items: center; gap: 7px; font-weight: 500; }
.ami-transit__agent { min-width: 0; color: var(--muted); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ami-transit__note { display: flex; gap: 10px; margin-left: auto; color: var(--muted); }
.ami-transit__note b { color: var(--ink); font-weight: 500; }
@container (max-width: 520px) {
  .ami-transit__body { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 20px 16px; padding: 18px 16px 22px; }
  .ami-transit__track { grid-row: 2; grid-column: 1 / -1; }
  .ami-transit__place b { font-size: 20px; }
}
`;
