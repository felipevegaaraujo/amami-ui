"use client";

import * as React from "react";

/*
 * Thinking State: what an assistant is doing right now, one line per step, with the sources it
 * opened. Folds to "Worked for 8s" once done. Self-contained; MIT, amami-ui.
 */

export type ThinkingSource = {
  label: string;
  href?: string;
  /** Shown on hover; the address by default */
  tooltip?: string;
  icon?: React.ReactNode;
};

export type ThinkingStep = {
  kind: "search" | "step";
  label: string;
  sources?: ThinkingSource[];
  /** Behind a "+N more" chip */
  moreSources?: ThinkingSource[];
};

export type ThinkingStateProps = {
  steps: ThinkingStep[];
  doneLabel?: string;
  /** Pause between two steps, in ms */
  stepMs?: number;
  /** Starts over a few seconds after finishing */
  loop?: boolean;
  onDone?: (seconds: number) => void;
  className?: string;
};

/* amami:shared core mark clock duration icon */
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

/** The current time, ticking every `every` ms while `active`. */
function useClock(active: boolean, every = 1000) {
  const [now, setNow] = React.useState(() => Date.now());
  React.useEffect(() => {
    if (!active) return;
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), every);
    return () => clearInterval(timer);
  }, [active, every]);
  return now;
}

function formatDuration(ms: number) {
  const safe = Math.max(0, Number.isFinite(ms) ? ms : 0);
  if (safe < 9950) return `${(safe / 1000).toFixed(1)}s`;
  const s = Math.round(safe / 1000);
  if (s < 60) return `${s}s`;
  if (s < 3600) return `${Math.floor(s / 60)}m ${s % 60}s`;
  return `${Math.floor(s / 3600)}h ${Math.floor((s % 3600) / 60)}m`;
}

// Drawn for amami-ui on a 16px grid.
const ICONS = {
  check: "M3 8.5 6.5 12 13 4.5", x: "M4 4l8 8M12 4l-8 8", plus: "M8 3v10M3 8h10", minus: "M3 8h10",
  down: "M4 6l4 4 4-4", up: "M4 10l4-4 4 4", right: "M6 4l4 4-4 4", left: "M10 4 6 8l4 4",
  search: "M7 3a4 4 0 1 0 0 8 4 4 0 0 0 0-8M10 10l3.5 3.5", more: "M3 8h.01M8 8h.01M13 8h.01",
  undo: "M6 3 3 6l3 3M3 6h6.5a3.5 3.5 0 0 1 0 7H6", redo: "M10 3l3 3-3 3M13 6H6.5a3.5 3.5 0 0 0 0 7H10",
  copy: "M6 6h7v7H6zM10 6V3H3v7h3", edit: "M3 13v-2.5L10.5 3 13 5.5 5.5 13zM9 4.5 11.5 7", trash: "M3 4.5h10M6 4.5V3h4v1.5M4.5 4.5 5 13h6l.5-8.5",
  play: "M5 3.5v9l7-4.5z", pause: "M5.5 3.5v9M10.5 3.5v9", stop: "M4 4h8v8H4z", retry: "M12.5 6A5 5 0 1 0 13 9M13 3v3.5H9.5",
  file: "M4 2.5h5L12 5.5v8H4zM9 2.5v3h3", folder: "M2.5 4h4L8 5.5h5.5V13h-11z", link: "M6.5 9.5l3-3M7 5l1.5-1.5a2.8 2.8 0 0 1 4 4L11 9M9 11l-1.5 1.5a2.8 2.8 0 0 1-4-4L5 7",
  open: "M9 3h4v4M13 3 7.5 8.5M7 4H3v9h9V9", lock: "M4 7h8v6H4zM5.5 7V5a2.5 2.5 0 0 1 5 0v2", user: "M8 3a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5M3 13.5c.5-2.5 2.5-3.5 5-3.5s4.5 1 5 3.5",
  tool: "M9.5 6.5 3 13M13 5.5a3 3 0 1 1-2.5-2.5L9 4.5 11.5 7z", branch: "M4.5 5v6M4.5 5a1 1 0 1 0 0-2 1 1 0 0 0 0 2M4.5 13a1 1 0 1 0 0-2 1 1 0 0 0 0 2M11.5 6a1 1 0 1 0 0-2 1 1 0 0 0 0 2M11.5 6c0 3-7 1.5-7 5",
  send: "M8 13V3.5M4 7l4-4 4 4", mic: "M8 2.5a1.8 1.8 0 0 0-1.8 1.8v3.4a1.8 1.8 0 0 0 3.6 0V4.3A1.8 1.8 0 0 0 8 2.5M4 7.5a4 4 0 0 0 8 0M8 11.5v2", clip: "M12.5 7.5 8 12a3 3 0 0 1-4.2-4.2l5-5a2 2 0 0 1 2.8 2.8l-5 5",
  grip: "M6 4h.01M10 4h.01M6 8h.01M10 8h.01M6 12h.01M10 12h.01", sort: "M5 3v10M2.5 10.5 5 13l2.5-2.5M11 13V3M8.5 5.5 11 3l2.5 2.5", filter: "M2.5 4h11M4.5 8h7M6.5 12h3",
  warn: "M8 2.5 14 13H2zM8 6.5v3M8 11.3h.01", info: "M8 2.5a5.5 5.5 0 1 0 0 11 5.5 5.5 0 0 0 0-11M8 7.5v3.2M8 5.3h.01", clock: "M8 2.5a5.5 5.5 0 1 0 0 11 5.5 5.5 0 0 0 0-11M8 5v3.2l2 1.3", settings: "M2.5 5h6M11.5 5h2M2.5 11h2M7.5 11h6M10 3.5v3M6 9.5v3",
} as const;

function Icon({ name, size = 16 }: { name: keyof typeof ICONS; size?: number }) {
  return (
    <svg className="ami-icon" width={size} height={size} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth={name === "more" || name === "grip" ? 2 : 1.4} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ flex: "none" }}>
      <path d={ICONS[name]} />
    </svg>
  );
}
/* amami:end */

function Sources({ step }: { step: ThinkingStep }) {
  const [all, setAll] = React.useState(false);
  const first = React.useRef<HTMLLIElement>(null);
  const more = step.moreSources ?? [];
  const kept = step.sources ?? [];
  // The chip that was pressed is gone, so the first new source takes the focus
  React.useEffect(() => { if (all) first.current?.querySelector<HTMLElement>("a, span")?.focus(); }, [all]);
  if (!kept.length && !more.length) return null;
  return (
    <ul className="ami-thinking__sources" aria-label={`Sources for ${step.label}`}>
      {(all ? [...kept, ...more] : kept).map((s, i) => (
        <li key={i} ref={i === kept.length ? first : undefined}>
          {s.href
            ? <a href={s.href} target="_blank" rel="noreferrer" title={s.tooltip ?? s.href}>{s.icon}<span>{s.label}</span></a>
            : <span title={s.tooltip} tabIndex={i === kept.length ? -1 : undefined}>{s.icon}<span>{s.label}</span></span>}
        </li>
      ))}
      {more.length > 0 && !all && <li><button type="button" onClick={() => setAll(true)}>+{more.length} more</button></li>}
    </ul>
  );
}

export function ThinkingState({ steps, doneLabel = "Finished thinking", stepMs = 1300, loop = false, onDone, className }: ThinkingStateProps) {
  const id = React.useId();
  const [round, setRound] = React.useState(0);
  const [at, setAt] = React.useState(0);
  const [open, setOpen] = React.useState(true);
  const [span, setSpan] = React.useState<{ from: number; to?: number }>({ from: 0 });
  const finished = steps.length > 0 && at >= steps.length;
  const working = steps.length > 0 && !finished;
  const now = useClock(working, 100);
  const took = span.from ? (span.to ?? now) - span.from : 0;

  const finish = React.useRef(() => {});
  React.useEffect(() => {
    finish.current = () => {
      const to = Date.now();
      setSpan((s) => ({ ...s, to }));
      onDone?.(Math.max(0, to - span.from) / 1000);
    };
  });
  React.useEffect(() => { setSpan({ from: Date.now() }); }, [round]);
  React.useEffect(() => {
    if (!steps.length) return;
    if (at < steps.length) {
      const timer = setTimeout(() => {
        setAt(at + 1);
        if (at + 1 >= steps.length) finish.current();
      }, Math.max(0, stepMs));
      return () => clearTimeout(timer);
    }
    if (!loop) return;
    const timer = setTimeout(() => { setAt(0); setRound((r) => r + 1); }, 4000);
    return () => clearTimeout(timer);
  }, [at, steps.length, stepMs, loop]);

  const visible = steps.slice(0, at + 1);
  return (
    <section className={cx("ami ami-thinking", className)} aria-label="Thinking">
      <Base />
      <style href="ami-thinking-1" precedence="ami">{css}</style>
      <button type="button" className="ami-thinking__head" aria-expanded={open} aria-controls={`${id}-steps`} onClick={() => setOpen(!open)}>
        <Mark state={working ? "running" : finished ? "done" : "queued"} />
        <b>{working ? "Thinking" : finished ? "Worked for" : "Not started"}</b>
        {steps.length > 0 && <span suppressHydrationWarning>{formatDuration(took)}</span>}
        <Icon name={open ? "up" : "down"} size={14} />
      </button>
      {open && (
        <ol id={`${id}-steps`}>
          {visible.map((step, i) => {
            const live = i === at;
            return (
              <li key={`${round}-${i}`} data-live={live || undefined}>
                <span className="ami-thinking__dot" aria-hidden="true">{step.kind === "search" && <Icon name="search" size={14} />}</span>
                <div><p>{step.label}</p><Sources step={step} /></div>
              </li>
            );
          })}
          {finished && <li><span className="ami-thinking__dot" aria-hidden="true"><Icon name="check" size={14} /></span><div><p>{doneLabel}</p></div></li>}
          {!steps.length && <li><span className="ami-thinking__dot" /><div><p>Steps will appear here.</p></div></li>}
        </ol>
      )}
      <span role="status" className="ami-sr">{finished ? doneLabel : steps[at]?.label ?? ""}</span>
    </section>
  );
}

const css = `
.ami-thinking { width: 100%; max-width: 560px; }
.ami-thinking__head { display: inline-flex; align-items: center; gap: 8px; min-height: 32px; padding: 0 8px 0 0; border: 0; border-radius: 6px; background: none; cursor: pointer; }
.ami-thinking__head:hover .ami-icon { color: var(--ink); }
.ami-thinking__head b { font-weight: 600; letter-spacing: -0.02em; }
.ami-thinking__head > span:not(.ami-mark), .ami-thinking__head .ami-icon { color: var(--muted); }
.ami-thinking ol { padding-top: 6px; }
.ami-thinking ol > li { position: relative; display: grid; grid-template-columns: 14px minmax(0, 1fr); gap: 10px; padding: 4px 0; color: var(--body); animation: ami-thinking-in 260ms var(--ease); }
.ami-thinking ol > li:not(:last-child)::after { content: ""; position: absolute; left: 6.5px; top: 25px; bottom: -4px; border-left: 1px solid var(--line); }
.ami-thinking ol > li[data-live] { color: var(--ink); }
.ami-thinking ol > li[data-live] p { font-weight: 500; }
.ami-thinking ol p { overflow-wrap: anywhere; }
.ami-thinking__dot { display: grid; place-items: center; width: 14px; height: 20px; color: var(--muted); }
.ami-thinking__dot:empty::before { content: ""; width: 5px; height: 5px; border-radius: 50%; background: var(--strong); }
.ami-thinking [data-live] .ami-thinking__dot { color: var(--accent); }
.ami-thinking [data-live] .ami-thinking__dot:empty::before { background: var(--accent); }
.ami-thinking__sources { display: flex; flex-wrap: wrap; gap: 6px; padding: 6px 0 4px; }
.ami-thinking__sources li { min-width: 0; max-width: 100%; }
.ami-thinking__sources li > * { display: inline-flex; align-items: center; gap: 5px; max-width: 100%; min-height: 24px; padding: 0 8px; border: 1px solid var(--line); border-radius: 6px; background: var(--surface); color: var(--ink); font-size: 12px; text-decoration: none; }
.ami-thinking__sources li > * > span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ami-thinking__sources :is(a, button):hover { border-color: var(--strong); }
.ami-thinking__sources button { color: var(--muted); cursor: pointer; }
@keyframes ami-thinking-in { from { opacity: 0; transform: translateY(4px); } }
@media (pointer: coarse) { .ami-thinking__sources li > * { min-height: 36px; } .ami-thinking__head { min-height: 44px; } }
`;
