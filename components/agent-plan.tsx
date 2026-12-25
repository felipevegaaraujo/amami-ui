"use client";

import * as React from "react";

/*
 * Agent Plan: the steps an agent wants to take. Rename, reorder, add or remove them first,
 * then watch the same list run. Self-contained; MIT, amami-ui.
 */

export type PlanStepStatus = "pending" | "running" | "done" | "failed" | "skipped";
export type PlanStatus = "draft" | "running" | "done";

export type PlanStep = {
  /** Stable; focus, timers and movement follow it */
  id: string;
  title: string;
  detail?: string;
  tool?: string;
  status?: PlanStepStatus;
  /** ms; measured from when the step turned active if left out */
  duration?: number;
  error?: string;
};

export type AgentPlanProps = {
  steps?: PlanStep[];
  defaultSteps?: PlanStep[];
  status?: PlanStatus;
  onChange?: (steps: PlanStep[]) => void;
  /** Gets the steps in their final order; set status to "running" here */
  onRun?: (steps: PlanStep[]) => void;
  onCancel?: () => void;
  onRetry?: (stepId: string) => void;
  title: string;
  estimate?: string;
  className?: string;
};

/* amami:shared core mark clock duration controlled flip */
const cx = (...names: Array<string | false | null | undefined>) => names.filter(Boolean).join(" ");

const baseCss = `
.ami {
  --bg: var(--ami-bg, #eef1f0);
  --surface: var(--ami-surface, #ffffff);
  --ink: var(--ami-ink, #2a1d1a);
  --muted: var(--ami-muted, #685c58);
  --line: var(--ami-line, #d6dcda);
  --strong: var(--ami-line-strong, #9da8a4);
  --indigo: var(--ami-indigo, #2c4a8f);
  --sea: var(--ami-sea, #0b6f66);
  --amber: var(--ami-amber, #875000);
  --red: var(--ami-red, #ad2f1d);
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
  --bg: var(--ami-bg, #17110f);
  --surface: var(--ami-surface, #221a18);
  --ink: var(--ami-ink, #eee8e5);
  --muted: var(--ami-muted, #b0a39e);
  --line: var(--ami-line, #3c312d);
  --strong: var(--ami-line-strong, #75655f);
  --indigo: var(--ami-indigo, #9ab3f2);
  --sea: var(--ami-sea, #5fcabc);
  --amber: var(--ami-amber, #e6ae52);
  --red: var(--ami-red, #f59380);
}
.ami *, .ami *::before, .ami *::after { box-sizing: border-box; }
.ami :where(h3, h4, p, ul, ol, dl, dd, pre) { margin: 0; padding: 0; }
.ami :where(ul, ol) { list-style: none; }
.ami :where(button, input, textarea, select) { font: inherit; color: inherit; letter-spacing: inherit; }
.ami :focus-visible { outline: 2px solid var(--indigo); outline-offset: 2px; }
.ami-sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
.ami-btn {
  display: inline-flex; align-items: center; justify-content: center; gap: 6px;
  min-height: 30px; padding: 3px 11px; border: 1px solid var(--strong); border-radius: 5px;
  background: var(--surface); font-weight: 500; white-space: nowrap; cursor: pointer;
  transition: background-color 120ms, border-color 120ms;
}
.ami-btn:hover { background: var(--bg); border-color: var(--ink); }
.ami-btn[data-kind="primary"] { background: var(--ink); border-color: var(--ink); color: var(--surface); }
.ami-btn[data-kind="primary"]:hover { background: color-mix(in srgb, var(--ink) 86%, var(--surface)); }
.ami-btn[data-kind="quiet"] { border-color: transparent; background: transparent; }
.ami-btn[data-kind="quiet"]:hover { background: color-mix(in srgb, var(--ink) 8%, transparent); }
.ami-btn:is(:disabled, [aria-disabled="true"]) { opacity: 0.55; cursor: default; }
@media (pointer: coarse) { .ami-btn { min-height: 40px; } }
@media (prefers-reduced-motion: reduce) {
  .ami *, .ami *::before, .ami *::after { animation: none !important; transition: none !important; }
}
`;

/** Every component renders this first; React 19 keeps a single copy in <head>. */
function Base() {
  return <style href="ami-base-1" precedence="ami-base">{baseCss}</style>;
}

type MarkState = "queued" | "running" | "waiting" | "done" | "failed" | "stopped";

// Nine threads per state, row by row. Shape carries the meaning; colour only backs it up.
const MARKS: Record<MarkState, string> = {
  queued: "000010000",
  running: "010111010",
  waiting: "101101101",
  done: "111111111",
  failed: "101010101",
  stopped: "000111000",
};

const markCss = `
.ami-mark { display: inline-block; flex: none; width: 11px; height: 11px; color: var(--muted); }
.ami-mark svg { display: block; width: 100%; height: 100%; fill: currentColor; }
.ami-mark rect[data-off] { opacity: 0.2; }
.ami-mark[data-state="running"] { color: var(--sea); }
.ami-mark[data-state="waiting"] { color: var(--amber); }
.ami-mark[data-state="failed"] { color: var(--red); }
.ami-mark[data-state="done"] { color: var(--ink); }
.ami-mark[data-state="running"] rect:not([data-off]) { animation: ami-weave 1.2s steps(1) infinite; }
.ami-mark[data-state="running"] rect:nth-child(6) { animation-delay: 0.3s; }
.ami-mark[data-state="running"] rect:nth-child(8) { animation-delay: 0.6s; }
.ami-mark[data-state="running"] rect:nth-child(4) { animation-delay: 0.9s; }
.ami-mark[data-state="running"] rect:nth-child(5) { animation: none; }
@keyframes ami-weave { 0% { opacity: 0.25; } 25%, 100% { opacity: 1; } }
`;

function Mark({ state }: { state: MarkState }) {
  return (
    <span className="ami-mark" data-state={state} aria-hidden="true">
      <style href="ami-mark-1" precedence="ami-base">{markCss}</style>
      <svg viewBox="0 0 11 11">
        {[...MARKS[state]].map((on, i) => (
          <rect key={i} x={(i % 3) * 4} y={Math.floor(i / 3) * 4} width="3" height="3" data-off={on === "0" ? "" : undefined} />
        ))}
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

function useControlled<T>(value: T | undefined, initial: T, onChange?: (next: T) => void) {
  const [inner, setInner] = React.useState(initial);
  const set = (next: T) => {
    if (value === undefined) setInner(next);
    onChange?.(next);
  };
  return [value === undefined ? inner : value, set] as const;
}

/** Glides every [data-flip] element inside `root` from where it was to where it is. */
function useFlip(root: React.RefObject<HTMLElement | null>) {
  const last = React.useRef({ width: 0, at: new Map<string, { x: number; y: number }>() });
  const running = React.useRef(new Map<string, Animation>());
  React.useLayoutEffect(() => {
    const el = root.current;
    if (!el) return;
    const quiet = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    const nodes = [...el.querySelectorAll<HTMLElement>("[data-flip]")];
    const box = el.getBoundingClientRect();
    const place = (n: HTMLElement) => {
      const r = n.getBoundingClientRect();
      return { x: r.left - box.left, y: r.top - box.top };
    };
    // Where things visibly are, before in-flight glides are dropped
    const seen = new Map<string, { x: number; y: number }>();
    for (const n of nodes) {
      const id = n.dataset.flip!;
      if (running.current.has(id)) seen.set(id, place(n));
    }
    running.current.forEach((a) => a.cancel());
    running.current.clear();
    const at = new Map(nodes.map((n) => [n.dataset.flip!, place(n)]));
    if (!quiet && last.current.width === box.width) {
      for (const n of nodes) {
        const id = n.dataset.flip!;
        const from = seen.get(id) ?? last.current.at.get(id);
        const to = at.get(id)!;
        if (!from || !n.animate || Math.abs(from.x - to.x) + Math.abs(from.y - to.y) < 1) continue;
        const glide = n.animate(
          [{ transform: `translate(${from.x - to.x}px, ${from.y - to.y}px)` }, { transform: "none" }],
          { duration: 320, easing: "cubic-bezier(0.2, 0.8, 0.2, 1)" },
        );
        glide.onfinish = () => running.current.delete(id);
        running.current.set(id, glide);
      }
    }
    last.current = { width: box.width, at };
  });
}
/* amami:end */

const MARK: Record<PlanStepStatus, MarkState> = { pending: "queued", running: "running", done: "done", failed: "failed", skipped: "stopped" };
const WORDS: Record<PlanStepStatus, string> = { pending: "Not started", running: "Running", done: "Done", failed: "Failed", skipped: "Skipped" };

export function AgentPlan({
  steps: given, defaultSteps = [], status = "draft", onChange, onRun, onCancel, onRetry, title, estimate, className,
}: AgentPlanProps) {
  const id = React.useId();
  const list = React.useRef<HTMLOListElement>(null);
  const add = React.useRef<HTMLInputElement>(null);
  const [steps, setSteps] = useControlled(given, defaultSteps, onChange);
  const [editing, setEditing] = React.useState<string | null>(null);
  const [draft, setDraft] = React.useState("");
  const [fresh, setFresh] = React.useState("");
  const [grabbed, setGrabbed] = React.useState<string | null>(null);
  const [said, setSaid] = React.useState("");
  const refocus = React.useRef<string | null>(null);
  const times = React.useRef(new Map<string, { from: number; took?: number }>());
  const review = status === "draft";
  const now = useClock(status === "running");
  useFlip(list);

  // Steps without a duration are timed from the moment they turn running
  React.useEffect(() => {
    for (const s of steps) {
      const t = times.current.get(s.id);
      if (s.status === "running" && (!t || t.took !== undefined)) times.current.set(s.id, { from: Date.now() });
      else if ((s.status === "done" || s.status === "failed") && t && t.took === undefined) t.took = Date.now() - t.from;
      else if (!s.status || s.status === "pending") times.current.delete(s.id);
    }
  }, [steps]);

  React.useEffect(() => {
    if (!refocus.current) return;
    list.current?.querySelectorAll<HTMLElement>("[data-step]").forEach((n) => n.dataset.step === refocus.current && n.focus());
    refocus.current = null;
  });

  const finished = steps.filter((s) => s.status === "done" || s.status === "skipped").length;
  const failed = steps.find((s) => s.status === "failed");
  const active = steps.find((s) => s.status === "running");
  const news = failed ? `Failed: ${failed.title}` : status === "done" ? "Plan finished" : active ? `Running: ${active.title}` : "";

  const move = (from: number, to: number, keyboard = false) => {
    if (to < 0 || to >= steps.length || from === to) return;
    const next = [...steps];
    const [step] = next.splice(from, 1);
    next.splice(to, 0, step);
    if (keyboard) refocus.current = step.id;
    setSteps(next);
    setSaid(`Moved "${step.title}" to position ${to + 1} of ${steps.length}`);
  };
  const remove = (i: number) => {
    refocus.current = (steps[i + 1] ?? steps[i - 1])?.id ?? null;
    if (!refocus.current) add.current?.focus();
    setSteps(steps.filter((_, x) => x !== i));
    setSaid(`Removed "${steps[i].title}"`);
  };
  const save = (step: PlanStep, back: boolean) => {
    if (editing !== step.id) return;
    const name = draft.trim();
    if (back) refocus.current = step.id;
    setEditing(null);
    if (!name || name === step.title) return;
    setSteps(steps.map((s) => (s.id === step.id ? { ...s, title: name } : s)));
    setSaid(`Renamed to "${name}"`);
  };
  const append = () => {
    const name = fresh.trim();
    if (!name) return;
    setSteps([...steps, { id: `step-${Date.now().toString(36)}-${steps.length}`, title: name }]);
    setFresh("");
    setSaid(`Added "${name}"`);
  };

  const onStepKey = (e: React.KeyboardEvent, i: number) => {
    const rows = [...(list.current?.querySelectorAll<HTMLElement>("[data-step]") ?? [])];
    const by = e.key === "ArrowUp" ? -1 : e.key === "ArrowDown" ? 1 : 0;
    if (by) {
      e.preventDefault();
      if (e.altKey) move(i, i + by, true);
      else rows[i + by]?.focus();
    } else if (e.key === "Delete") {
      e.preventDefault();
      remove(i);
    }
  };

  const onDrag = (e: React.PointerEvent) => {
    if (!grabbed || !list.current) return;
    const rows = [...list.current.children] as HTMLElement[];
    const y = e.clientY - list.current.getBoundingClientRect().top;
    const from = steps.findIndex((s) => s.id === grabbed);
    // Layout positions, not painted ones, so rows still gliding don't confuse the target
    const top = list.current.offsetTop;
    const to = rows.filter((r, i) => i !== from && r.offsetTop - top + r.offsetHeight / 2 < y).length;
    move(from, to);
  };

  const timeOf = (s: PlanStep) => {
    if (s.duration !== undefined) return s.duration;
    const t = times.current.get(s.id);
    return t && (t.took ?? (s.status === "running" ? now - t.from : undefined));
  };
  const total = steps.reduce((n, s) => n + (timeOf(s) ?? 0), 0);

  return (
    <section className={cx("ami ami-plan", className)} aria-labelledby={`${id}-title`} data-status={status}>
      <Base />
      <style href="ami-plan-1" precedence="ami">{css}</style>
      <header>
        <h3 id={`${id}-title`}>{title}</h3>
        <p>{review ? `${steps.length} ${steps.length === 1 ? "step" : "steps"}${estimate ? `, ${estimate}` : ""}` : `${finished} of ${steps.length} done`}</p>
        <span className="ami-plan__weft" aria-hidden="true">{steps.map((s) => <i key={s.id} data-status={s.status ?? "pending"} />)}</span>
      </header>
      <ol ref={list} aria-labelledby={`${id}-title`}>
        {steps.map((step, i) => {
          const state = step.status ?? "pending";
          const time = review ? undefined : timeOf(step);
          return (
            <li key={step.id} data-flip={step.id} data-status={state} data-grabbed={grabbed === step.id || undefined} aria-current={!review && state === "running" ? "step" : undefined}>
              {review ? <span className="ami-plan__num" aria-hidden="true">{i + 1}</span> : <Mark state={MARK[state]} />}
              <div className="ami-plan__text">
                {review && editing === step.id ? (
                  <input
                    autoFocus aria-label={`Rename step ${i + 1}`} value={draft} onChange={(e) => setDraft(e.target.value)}
                    onFocus={(e) => e.target.select()} onBlur={() => save(step, false)}
                    onKeyDown={(e) => {
                      if (e.nativeEvent.isComposing) return;
                      if (e.key === "Enter") { e.preventDefault(); save(step, true); }
                      if (e.key === "Escape") { e.preventDefault(); refocus.current = step.id; setEditing(null); }
                    }}
                  />
                ) : review ? (
                  <button
                    type="button" data-step={step.id} aria-describedby={`${id}-keys`} aria-keyshortcuts="Alt+ArrowUp Alt+ArrowDown Delete"
                    onClick={() => { setDraft(step.title); setEditing(step.id); }} onKeyDown={(e) => onStepKey(e, i)}
                  >
                    {step.title}
                  </button>
                ) : (
                  <span>{step.title}<span className="ami-sr">, {WORDS[state]}</span></span>
                )}
                {step.detail && <p>{step.detail}</p>}
                {!review && state === "failed" && (
                  <div className="ami-plan__error">
                    {step.error && <p>{step.error}</p>}
                    {onRetry && <button type="button" className="ami-btn" onClick={() => onRetry(step.id)}>Retry from here</button>}
                  </div>
                )}
              </div>
              {step.tool && <span className="ami-plan__tool">{step.tool}</span>}
              {time !== undefined && <span className="ami-plan__time">{formatDuration(time)}</span>}
              {review && (
                <span className="ami-plan__tools">
                  <button type="button" aria-label={`Remove ${step.title}`} onClick={() => remove(i)}>
                    <svg viewBox="0 0 14 14" aria-hidden="true"><path d="M3.5 3.5l7 7M10.5 3.5l-7 7" /></svg>
                  </button>
                  <span
                    className="ami-plan__grip" aria-hidden="true"
                    onPointerDown={(e) => { if (e.button) return; e.preventDefault(); e.currentTarget.setPointerCapture(e.pointerId); setGrabbed(step.id); }}
                    onPointerMove={onDrag} onPointerUp={() => setGrabbed(null)} onPointerCancel={() => setGrabbed(null)}
                  >
                    <svg viewBox="0 0 14 14"><path d="M2 5h10M2 9h10" /></svg>
                  </span>
                </span>
              )}
            </li>
          );
        })}
      </ol>
      {review && (
        <form className="ami-plan__add" onSubmit={(e) => { e.preventDefault(); append(); }}>
          <input ref={add} aria-label="Add a step" placeholder="Add a step" value={fresh} onChange={(e) => setFresh(e.target.value)} />
          {fresh.trim() && <button type="submit" className="ami-btn">Add</button>}
        </form>
      )}
      <footer>
        {review ? (
          <>
            {onCancel && <button type="button" className="ami-btn" onClick={onCancel}>Cancel</button>}
            {onRun && <button type="button" className="ami-btn" data-kind="primary" disabled={!steps.length} onClick={() => onRun(steps)}>Run plan</button>}
          </>
        ) : (
          <>
            <span>{failed ? "Stopped at a failed step" : status === "done" ? `Done in ${formatDuration(total)}` : `Running for ${formatDuration(total)}`}</span>
            {status === "done" && onRun && <button type="button" className="ami-btn" onClick={() => onRun(steps)}>Run again</button>}
          </>
        )}
      </footer>
      <span id={`${id}-keys`} className="ami-sr">Enter renames. Alt with the arrow keys moves. Delete removes.</span>
      <span className="ami-sr" role="status">{review ? said : news}</span>
    </section>
  );
}

const css = `
.ami-plan { container-type: inline-size; position: relative; width: 100%; max-width: 480px; border: 1px solid var(--line); border-radius: 11px; background: var(--surface); overflow: clip; }
.ami-plan > header { display: grid; grid-template-columns: 1fr auto; align-items: baseline; gap: 3px 14px; padding: 14px 16px 12px; }
.ami-plan h3 { font-size: 15px; font-weight: 700; line-height: 1.35; overflow-wrap: anywhere; }
.ami-plan > header p { color: var(--muted); white-space: nowrap; }
.ami-plan__weft { grid-column: 1 / -1; display: flex; gap: 2px; margin-top: 6px; }
.ami-plan__weft i { flex: 1; height: 4px; background: var(--line); transition: background-color 240ms; }
.ami-plan__weft i[data-status="done"] { background: var(--ink); }
.ami-plan__weft i[data-status="running"] { background: repeating-linear-gradient(90deg, var(--sea) 0 3px, transparent 3px 5px); }
.ami-plan__weft i[data-status="failed"] { background: var(--red); }
.ami-plan > ol { border-top: 1px solid var(--line); }
.ami-plan li { position: relative; display: flex; align-items: flex-start; gap: 11px; padding: 9px 12px 9px 16px; background: var(--surface); }
.ami-plan li + li { border-top: 1px solid var(--line); }
.ami-plan li[data-grabbed] { z-index: 1; background: var(--bg); }
.ami-plan li > .ami-mark { margin: 5px 1px 0; }
.ami-plan__num { flex: none; min-width: 13px; color: var(--muted); }
.ami-plan__text { flex: 1; min-width: 0; }
.ami-plan__text > button { display: block; max-width: 100%; margin: -2px -5px; padding: 2px 5px; border: 0; border-radius: 4px; background: none; font-weight: 500; text-align: left; overflow-wrap: anywhere; cursor: text; }
.ami-plan__text > button:hover { background: var(--bg); }
.ami-plan__text > span { font-weight: 500; overflow-wrap: anywhere; }
.ami-plan:not([data-status="draft"]) li[data-status="pending"] .ami-plan__text { color: var(--muted); }
.ami-plan__text > input { display: block; width: calc(100% + 10px); margin: -3px -6px; padding: 2px 5px; border: 1px solid var(--indigo); border-radius: 4px; background: var(--surface); font-weight: 500; }
.ami-plan__text > p { color: var(--muted); font-size: 13px; overflow-wrap: anywhere; }
.ami-plan__error { margin-top: 3px; color: var(--red); }
.ami-plan__error .ami-btn { margin-top: 7px; color: var(--ink); }
.ami-plan__tool, .ami-plan__time { flex: none; color: var(--muted); font-size: 12.5px; line-height: 20px; white-space: nowrap; }
.ami-plan__tool { max-width: 34%; overflow: hidden; text-overflow: ellipsis; }
.ami-plan__time { color: var(--ink); }
.ami-plan__tools { display: flex; flex: none; margin: -4px -4px -4px -3px; }
.ami-plan__tools > * { display: grid; place-items: center; width: 26px; height: 28px; padding: 0; border: 0; border-radius: 4px; background: none; color: var(--muted); }
.ami-plan__tools > button { cursor: pointer; }
.ami-plan__tools > *:hover { background: var(--bg); color: var(--ink); }
.ami-plan__grip { cursor: grab; touch-action: none; }
.ami-plan li[data-grabbed] .ami-plan__grip { cursor: grabbing; }
.ami-plan__tools svg { width: 14px; height: 14px; fill: none; stroke: currentColor; stroke-width: 1.4; }
.ami-plan__add { display: flex; gap: 8px; min-height: 44px; padding: 6px 12px 6px 34px; border-top: 1px solid var(--line); }
.ami-plan__add input { flex: 1; min-width: 0; padding: 3px 6px; border: 0; border-radius: 4px; background: none; }
.ami-plan__add input::placeholder { color: var(--muted); opacity: 1; }
.ami-plan > footer { display: flex; justify-content: flex-end; align-items: center; gap: 8px; min-height: 48px; padding: 8px 12px 8px 16px; border-top: 1px solid var(--line); background: var(--bg); }
.ami-plan > footer > span { flex: 1; color: var(--muted); }
@container (max-width: 380px) { .ami-plan__tool { display: none; } }
@media (pointer: coarse) { .ami-plan__tools > * { width: 38px; height: 38px; } }
`;
