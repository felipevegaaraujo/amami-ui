"use client";

import * as React from "react";

/*
 * Run Controls: one composer for a working agent. Stop it, resume, retry, steer it
 * mid-answer or queue what comes next. Self-contained; MIT, amami-ui.
 */

export type RunStatus = "idle" | "running" | "stopped" | "error" | "done";
export type RunMode = "chat" | "act";
export type RunPermission = "ask" | "edits" | "full";

export type RunControlsProps = {
  agent?: { id: string; name: string };
  prompt?: string;
  /** The answer so far */
  answer?: string;
  status?: RunStatus;
  /** Notes sent while it ran, with the character they landed on */
  steers?: { at: number; text: string }[];
  queue?: { id: string; text: string }[];
  mode?: RunMode;
  defaultMode?: RunMode;
  onModeChange?: (mode: RunMode) => void;
  permission?: RunPermission;
  defaultPermission?: RunPermission;
  onPermissionChange?: (permission: RunPermission) => void;
  /** Share of the context window in use, 0 to 1 */
  context?: number;
  /** Seconds the run took */
  took?: number;
  onSend?: (text: string) => void;
  /** Enter while it runs */
  onSteer?: (text: string) => void;
  /** Alt+Enter while it runs */
  onQueue?: (text: string) => void;
  onUnqueue?: (id: string) => void;
  onStop?: () => void;
  onResume?: () => void;
  onRetry?: () => void;
  onDismiss?: () => void;
  placeholder?: string;
  className?: string;
};

/* amami:shared core mark controlled */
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

function useControlled<T>(value: T | undefined, initial: T, onChange?: (next: T) => void) {
  const [inner, setInner] = React.useState(initial);
  const set = (next: T) => {
    if (value === undefined) setInner(next);
    onChange?.(next);
  };
  return [value === undefined ? inner : value, set] as const;
}
/* amami:end */

const MARK: Record<RunStatus, MarkState> = { idle: "queued", running: "running", stopped: "stopped", error: "failed", done: "done" };
const PERMISSIONS: Record<RunPermission, string> = { ask: "Ask first", edits: "Allow edits", full: "Full access" };

/** Counts words in any script; falls back to spaces. */
function countWords(text: string) {
  if (typeof Intl === "undefined" || !("Segmenter" in Intl)) return text.split(/\s+/).filter(Boolean).length;
  let n = 0;
  for (const part of new Intl.Segmenter(undefined, { granularity: "word" }).segment(text)) if (part.isWordLike) n++;
  return n;
}

export function RunControls({
  agent = { id: "agent", name: "Agent" }, prompt, answer = "", status = "idle", steers = [], queue = [],
  mode, defaultMode = "act", onModeChange, permission, defaultPermission = "ask", onPermissionChange,
  context, took, onSend, onSteer, onQueue, onUnqueue, onStop, onResume, onRetry, onDismiss, placeholder, className,
}: RunControlsProps) {
  const id = React.useId();
  const field = React.useRef<HTMLTextAreaElement>(null);
  const scroller = React.useRef<HTMLDivElement>(null);
  const stick = React.useRef(true);
  const [text, setText] = React.useState("");
  const [picked, setPicked] = useControlled(mode, defaultMode, onModeChange);
  const [allowed, setAllowed] = useControlled(permission, defaultPermission, onPermissionChange);
  const running = status === "running";
  const ready = text.trim().length > 0;

  React.useLayoutEffect(() => {
    const el = field.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 160)}px`;
  }, [text]);

  // Follow the answer, unless someone scrolled up to read
  React.useLayoutEffect(() => {
    const el = scroller.current;
    if (el && stick.current) el.scrollTop = el.scrollHeight;
  }, [answer, status, steers.length]);

  const submit = (handler?: (text: string) => void) => {
    if (!ready || !handler) return;
    handler(text.trim());
    setText("");
    field.current?.focus();
  };
  const primary = running ? onSteer : onSend;

  const pieces: React.ReactNode[] = [];
  let from = 0;
  [...steers].sort((a, b) => a.at - b.at).forEach((s, i) => {
    let at = Math.min(Math.max(s.at, from), answer.length);
    // Land after the word being written, not inside it
    while (at > 0 && at < answer.length && /\S/.test(answer[at]) && /[\p{Script=Latin}\p{N}\p{P}]/u.test(answer[at - 1])) at++;
    pieces.push(answer.slice(from, at), <span key={i} className="ami-run__steer"><span>You added</span> {s.text}</span>);
    from = at;
  });
  pieces.push(answer.slice(from));

  const words = status === "stopped" ? countWords(answer) : 0;
  const clock = took === undefined ? "" : ` in ${Math.floor(took / 60)}:${String(Math.floor(took % 60)).padStart(2, "0")}`;
  const state = {
    idle: "Ready", running: answer ? "Writing" : "Thinking", stopped: `Stopped at ${words} ${words === 1 ? "word" : "words"}`,
    error: "The connection dropped. What it wrote is kept.", done: `Done${clock}`,
  }[status];
  const full = context === undefined ? undefined : Math.round(Math.min(Math.max(context, 0), 1) * 100);

  return (
    <section
      className={cx("ami ami-run", className)} aria-label={agent.name}
      onKeyDown={(e) => { if (e.key === "Escape" && running && onStop && !e.nativeEvent.isComposing) { e.preventDefault(); onStop(); } }}
    >
      <Base />
      <style href="ami-run-1" precedence="ami">{css}</style>
      <div className="ami-run__turn">
        <header>
          <Mark state={MARK[status]} />
          <h3 title={agent.name}>{agent.name}</h3>
          <span role="status">{state}{queue.length > 0 && <span className="ami-sr">, {queue.length} queued</span>}</span>
          <div>
            {(status === "stopped" || status === "error") && onDismiss && <button type="button" className="ami-btn" data-kind="quiet" onClick={onDismiss}>Dismiss</button>}
            {(status === "stopped" || status === "error" || status === "done") && onRetry && <button type="button" className="ami-btn" onClick={onRetry}>Retry</button>}
            {(status === "stopped" || status === "error") && onResume && <button type="button" className="ami-btn" data-kind="primary" onClick={onResume}>Resume</button>}
          </div>
        </header>
        <div
          ref={scroller} className="ami-run__scroll" tabIndex={0} role="region" aria-label="Current turn"
          onScroll={(e) => { const el = e.currentTarget; stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 24; }}
        >
          {prompt ? (
            <>
              <p className="ami-run__prompt" dir="auto">{prompt}</p>
              <div className="ami-run__answer" dir="auto">{pieces}{running && <i aria-hidden="true" />}</div>
            </>
          ) : (
            <p className="ami-run__start">Ask {agent.name} for something. You can stop or steer it while it works.</p>
          )}
        </div>
      </div>
      {queue.length > 0 && (
        <ul className="ami-run__queue" aria-label="Queued messages">
          {queue.map((q) => (
            <li key={q.id}>
              <span title={q.text}>{q.text}</span>
              {onUnqueue && <button type="button" className="ami-btn" data-kind="quiet" aria-label={`Remove "${q.text}" from the queue`} onClick={() => onUnqueue(q.id)}>Remove</button>}
            </li>
          ))}
        </ul>
      )}
      <form onSubmit={(e) => { e.preventDefault(); submit(primary); }}>
        <textarea
          ref={field} rows={1} dir="auto" value={text} onChange={(e) => setText(e.target.value)}
          aria-label={running ? `Steer ${agent.name}` : `Message ${agent.name}`} aria-describedby={`${id}-keys`}
          placeholder={placeholder ?? (running ? "Steer it, or queue what's next" : `Message ${agent.name}`)}
          onKeyDown={(e) => {
            if (e.key !== "Enter" || e.shiftKey || e.nativeEvent.isComposing) return;
            e.preventDefault();
            submit(running && e.altKey ? onQueue : primary);
          }}
        />
        <div className="ami-run__bar">
          <fieldset>
            <legend className="ami-sr">Mode</legend>
            {(["chat", "act"] as const).map((m) => (
              <label key={m}>
                <input type="radio" name={`${id}-mode`} checked={picked === m} onChange={() => setPicked(m)} />
                <span>{m === "chat" ? "Chat" : "Act"}</span>
              </label>
            ))}
          </fieldset>
          {picked === "act" && (
            <select aria-label="Permissions" value={allowed} data-full={allowed === "full" || undefined} onChange={(e) => setAllowed(e.target.value as RunPermission)}>
              {Object.entries(PERMISSIONS).map(([value, name]) => <option key={value} value={value}>{name}</option>)}
            </select>
          )}
          {full !== undefined && <span className="ami-run__context" data-high={full >= 80 || undefined}>{full}%<span> context</span></span>}
          <div>
            {running && ready && onQueue && <button type="button" className="ami-btn" onClick={() => submit(onQueue)}>Queue</button>}
            {running && onStop && <button type="button" className="ami-btn" aria-keyshortcuts="Escape" onClick={onStop}>Stop</button>}
            {(!running || (ready && onSteer)) && (
              <button type="submit" className="ami-btn" data-kind="primary" disabled={!ready || !primary}>{running ? "Steer" : "Send"}</button>
            )}
          </div>
        </div>
      </form>
      <span id={`${id}-keys`} className="ami-sr">
        {running ? "Enter steers, Alt Enter queues, Escape stops." : "Enter sends."} Shift Enter adds a line.
      </span>
    </section>
  );
}

const css = `
.ami-run { container-type: inline-size; position: relative; width: 100%; max-width: 620px; padding: 5px; border-radius: 11px; background: var(--bg); }
.ami-run__turn { border: 1px solid var(--line); border-radius: 7px; background: var(--surface); }
.ami-run__turn > header { display: flex; align-items: center; flex-wrap: wrap; gap: 0 9px; min-height: 45px; padding: 6px 8px 6px 13px; border-bottom: 1px solid var(--line); }
.ami-run h3 { max-width: 45%; font-size: 14px; font-weight: 700; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ami-run__turn > header > span[role] { color: var(--muted); }
.ami-run__turn > header > div { display: flex; gap: 6px; margin-left: auto; }
.ami-run__scroll { height: 212px; padding: 13px; overflow-y: auto; overscroll-behavior: contain; border-radius: 0 0 6px 6px; }
.ami-run__scroll:focus-visible { outline-offset: -3px; }
.ami-run__prompt { width: fit-content; max-width: 85%; margin: 0 0 12px auto; padding: 7px 11px; border-radius: 7px 7px 1px 7px; background: var(--ink); color: var(--surface); white-space: pre-wrap; overflow-wrap: anywhere; }
.ami-run__answer { max-width: 68ch; line-height: 1.6; white-space: pre-wrap; overflow-wrap: anywhere; }
.ami-run__answer > i { display: inline-block; width: 7px; height: 14px; margin-left: 2px; vertical-align: -2px; background: repeating-linear-gradient(var(--sea) 0 3px, transparent 3px 5px); animation: ami-run-caret 1s steps(2) infinite; }
.ami-run__steer { display: block; width: fit-content; max-width: 100%; margin: 7px 0; padding: 4px 9px; border: 1px dashed var(--indigo); border-radius: 4px; line-height: 1.45; animation: ami-run-in 260ms var(--ease); }
.ami-run__steer > span { color: var(--indigo); font-weight: 500; }
.ami-run__start { color: var(--muted); }
.ami-run__queue { max-height: 148px; overflow-y: auto; padding: 5px 3px 0 12px; }
.ami-run__queue li { display: flex; align-items: center; gap: 8px; min-height: 33px; animation: ami-run-in 220ms var(--ease); }
.ami-run__queue li + li { border-top: 1px solid var(--line); }
.ami-run__queue li > span { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ami-run__queue .ami-btn { color: var(--muted); }
.ami-run form { margin-top: 5px; border: 1px solid var(--strong); border-radius: 7px; background: var(--surface); }
.ami-run form:has(textarea:focus-visible) { border-color: var(--indigo); box-shadow: 0 0 0 1px var(--indigo); }
.ami-run textarea { display: block; width: 100%; padding: 11px 13px 5px; border: 0; background: none; resize: none; line-height: 1.5; outline: none; }
.ami-run textarea::placeholder { color: var(--muted); opacity: 1; }
.ami-run__bar { display: flex; align-items: center; flex-wrap: wrap; gap: 7px 9px; padding: 5px 7px 7px; }
.ami-run fieldset { display: flex; margin: 0; padding: 0; border: 0; min-width: 0; }
.ami-run fieldset label { position: relative; cursor: pointer; }
.ami-run fieldset input { position: absolute; inset: 0; margin: 0; opacity: 0; cursor: pointer; }
.ami-run fieldset span { display: block; padding: 4px 10px; border: 1px solid var(--strong); line-height: 20px; }
.ami-run fieldset label:first-of-type span { border-radius: 5px 0 0 5px; }
.ami-run fieldset label:last-of-type span { border-radius: 0 5px 5px 0; margin-left: -1px; }
.ami-run fieldset input:checked + span { background: var(--ink); border-color: var(--ink); color: var(--surface); }
.ami-run fieldset input:focus-visible + span { outline: 2px solid var(--indigo); outline-offset: 2px; }
.ami-run select { min-height: 30px; padding: 3px 5px; border: 1px solid transparent; border-radius: 5px; background: var(--surface); cursor: pointer; }
.ami-run select:hover { border-color: var(--strong); }
.ami-run select[data-full] { color: var(--red); }
.ami-run__context { color: var(--muted); font-size: 12.5px; }
.ami-run__context[data-high] { color: var(--amber); }
.ami-run__bar > div { display: flex; gap: 6px; margin-left: auto; }
@keyframes ami-run-caret { to { opacity: 0.3; } }
@keyframes ami-run-in { from { opacity: 0; transform: translateY(4px); } }
@container (max-width: 440px) { .ami-run__context > span { display: none; } }
@media (pointer: coarse) { .ami-run textarea { font-size: 16px; } .ami-run fieldset span { padding-block: 9px; } .ami-run select { min-height: 40px; } }
`;
