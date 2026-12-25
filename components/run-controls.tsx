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

/* amami:shared core mark controlled motion seen leaving */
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

/**
 * The given items, plus the ones just taken out: those stay where they were for `ms`, so they can leave.
 * `late` names what arrived after the first render, and `turn` counts how often leavers were cleared.
 */
function useLeaving<T extends { id: string }>(items: T[], ms = 320) {
  const [shown, setShown] = React.useState({ list: items, late: [] as string[], turn: 0 });
  const here = new Set(items.map((x) => x.id));
  let list = [...items];
  shown.list.forEach((old, i) => {
    if (!here.has(old.id)) list.splice(i ? list.findIndex((x) => x.id === shown.list[i - 1].id) + 1 : 0, 0, old);
  });
  if (list.length > items.length && (!window.matchMedia || window.matchMedia("(prefers-reduced-motion: reduce)").matches)) list = items;
  if (list.length !== shown.list.length || list.some((x, i) => x !== shown.list[i])) {
    const before = new Set(shown.list.map((x) => x.id));
    const late = list.map((x) => x.id).filter((id) => !before.has(id) || shown.late.includes(id));
    setShown({ list, late, turn: shown.turn });
  }
  const gone = list.map((x) => x.id).filter((id) => !here.has(id));
  const key = gone.join("\n");
  React.useEffect(() => {
    if (!key) return;
    const ids = key.split("\n");
    const timer = setTimeout(() => setShown((s) => ({
      list: s.list.filter((x) => !ids.includes(x.id)), late: s.late.filter((id) => !ids.includes(id)), turn: s.turn + 1,
    })), ms);
    return () => clearTimeout(timer);
  }, [key, ms]);
  return { list, gone, late: shown.late, turn: shown.turn };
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

/** The newest words of growing text fade in; everything before them is plain. */
function fresh(text: string, start: number) {
  let at = text.lastIndexOf(" ", Math.max(0, text.length - 90)) + 1;
  const out: React.ReactNode[] = [text.slice(0, at)];
  for (const word of text.slice(at).match(/^\s+|\S+\s*/g) ?? []) {
    out.push(<span key={`w${start + at}`} className="ami-swap">{word}</span>);
    at += word.length;
  }
  return out;
}

export function RunControls({
  agent = { id: "agent", name: "Agent" }, prompt, answer = "", status = "idle", steers = [], queue = [],
  mode, defaultMode = "act", onModeChange, permission, defaultPermission = "ask", onPermissionChange,
  context, took, onSend, onSteer, onQueue, onUnqueue, onStop, onResume, onRetry, onDismiss, placeholder, className,
}: RunControlsProps) {
  const id = React.useId();
  const field = React.useRef<HTMLTextAreaElement>(null);
  const scroller = React.useRef<HTMLDivElement>(null);
  const root = React.useRef<HTMLElement>(null);
  useSeen(root);
  const waiting = useLeaving(queue);
  // A new prompt, or an answer that starts over, is a new turn
  const empty = !answer;
  const [turn, setTurn] = React.useState({ prompt, empty, n: 0 });
  if (turn.prompt !== prompt || turn.empty !== empty) setTurn({ prompt, empty, n: turn.n + (turn.prompt !== prompt || empty ? 1 : 0) });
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
    if (answer[at] === " ") at++;
    pieces.push(answer.slice(from, at), <span key={i} className="ami-run__steer ami-in"><span>You added</span> {s.text}</span>);
    from = at;
  });
  pieces.push(...(running ? fresh(answer.slice(from), from) : [answer.slice(from)]));

  const words = status === "stopped" ? countWords(answer) : 0;
  const clock = took === undefined ? "" : ` in ${Math.floor(took / 60)}:${String(Math.floor(took % 60)).padStart(2, "0")}`;
  const state = {
    idle: "Ready", running: answer ? "Writing" : "Thinking", stopped: `Stopped at ${words} ${words === 1 ? "word" : "words"}`,
    error: "The connection dropped. What it wrote is kept.", done: `Done${clock}`,
  }[status];
  const full = context === undefined ? undefined : Math.round(Math.min(Math.max(context, 0), 1) * 100);

  return (
    <section
      ref={root} className={cx("ami ami-run", className)} aria-label={agent.name}
      onKeyDown={(e) => { if (e.key === "Escape" && running && onStop && !e.nativeEvent.isComposing) { e.preventDefault(); onStop(); } }}
    >
      <Base />
      <MotionStyle />
      <style href="ami-run-2" precedence="ami">{css}</style>
      <div className="ami-run__turn">
        <header>
          <Mark key={status} state={MARK[status]} />
          <h3 title={agent.name}>{agent.name}</h3>
          <span role="status"><span key={state} className={running ? "ami-shimmer" : "ami-swap"}>{state}</span>{queue.length > 0 && <span className="ami-sr">, {queue.length} queued</span>}</span>
          <div>
            {(status === "stopped" || status === "error") && onDismiss && <button type="button" className="ami-btn ami-swap" data-kind="quiet" onClick={onDismiss}>Dismiss</button>}
            {(status === "stopped" || status === "error" || status === "done") && onRetry && <button type="button" className="ami-btn ami-swap" onClick={onRetry}>Retry</button>}
            {(status === "stopped" || status === "error") && onResume && <button type="button" className="ami-btn ami-swap" data-kind="primary" onClick={onResume}>Resume</button>}
          </div>
        </header>
        <div
          ref={scroller} className="ami-run__scroll" tabIndex={0} role="region" aria-label="Current turn"
          onScroll={(e) => { const el = e.currentTarget; stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 24; }}
        >
          {prompt ? (
            <React.Fragment key={turn.n}>
              <p className="ami-run__prompt ami-in" dir="auto">{prompt}</p>
              <div className="ami-run__answer" dir="auto">{pieces}{running && <i aria-hidden="true" />}</div>
            </React.Fragment>
          ) : (
            <p className="ami-run__start ami-swap">Ask {agent.name} for something. You can stop or steer it while it works.</p>
          )}
        </div>
      </div>
      {waiting.list.length > 0 && (
        <ul className="ami-run__queue" aria-label="Queued messages">
          {waiting.list.map((q) => (
            <li key={q.id} className="ami-run__row" data-late={waiting.late.includes(q.id) || undefined} data-gone={waiting.gone.includes(q.id) || undefined} inert={waiting.gone.includes(q.id)}><div><div>
              <span title={q.text}>{q.text}</span>
              {onUnqueue && <button type="button" className="ami-btn" data-kind="quiet" aria-label={`Remove "${q.text}" from the queue`} onClick={() => { onUnqueue(q.id); field.current?.focus(); }}>Remove</button>}
            </div></div></li>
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
            {running && ready && onQueue && <button type="button" className="ami-btn ami-swap" onClick={() => submit(onQueue)}>Queue</button>}
            {running && onStop && <button type="button" className="ami-btn ami-swap" aria-keyshortcuts="Escape" onClick={onStop}>Stop</button>}
            {(!running || (ready && onSteer)) && (
              <button key={running ? "steer" : "send"} type="submit" className="ami-btn ami-swap" data-kind="primary" disabled={!ready || !primary}>{running ? "Steer" : "Send"}</button>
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
.ami-run { container-type: inline-size; position: relative; width: 100%; max-width: 620px; }
.ami-run__turn { border: 1px solid var(--line); border-radius: 12px; background: var(--surface); }
.ami-run__turn > header { display: flex; align-items: center; flex-wrap: wrap; gap: 0 9px; min-height: 45px; padding: 6px 8px 6px 13px; border-bottom: 1px solid var(--line); }
.ami-run h3 { max-width: 45%; font-size: 14px; font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ami-run__turn > header > span[role] { color: var(--muted); }
.ami-run__turn > header > div { display: flex; gap: 6px; margin-left: auto; }
.ami-run__scroll { height: 212px; padding: 13px; overflow-y: auto; overscroll-behavior: contain; border-radius: 0 0 6px 6px; }
.ami-run__scroll:focus-visible { outline-offset: -3px; }
.ami-run__prompt { width: fit-content; max-width: 85%; margin: 0 0 12px auto; padding: 7px 11px; border-radius: 7px 7px 1px 7px; background: var(--ink); color: var(--surface); white-space: pre-wrap; overflow-wrap: anywhere; }
.ami-run__answer { max-width: 68ch; line-height: 1.6; white-space: pre-wrap; overflow-wrap: anywhere; }
.ami-run__answer > i { display: inline-block; width: 2px; height: 15px; margin-left: 2px; vertical-align: -3px; background: var(--ink); animation: ami-run-caret 700ms ease-in-out infinite alternate; }
.ami-run__steer { display: block; width: fit-content; max-width: 100%; margin: 7px 0; padding: 4px 9px; border: 1px dashed var(--accent); border-radius: 4px; line-height: 1.45; }
.ami-run__steer > span { color: var(--accent); font-weight: 500; }
.ami-run__start { color: var(--muted); }
.ami-run__queue { max-height: 148px; overflow-y: auto; padding: 0 3px 0 12px; }
/* Rows open and close in the layout itself, so whatever sits below or hangs on them moves along */
.ami-run__row { display: grid; grid-template-columns: minmax(0, 1fr); grid-template-rows: 1fr; }
.ami-run__row > div { min-width: 0; min-height: 0; }
.ami-run__row[data-late] { animation: ami-run-open 300ms var(--ease); }
.ami-run__row[data-late] > div { animation: ami-run-clip 300ms; }
.ami-run__row[data-gone] { grid-template-rows: 0fr; opacity: 0; pointer-events: none; animation: ami-run-close 280ms var(--ease) calc(var(--out, 0) * 35ms) backwards; }
.ami-run__row[data-gone] > div { overflow: clip; }
@keyframes ami-run-open { from { grid-template-rows: 0fr; padding-top: 0; opacity: 0; } }
@keyframes ami-run-close { from { grid-template-rows: 1fr; opacity: 1; } }
@keyframes ami-run-clip { from, to { overflow: clip; } }
.ami-run__queue li > div > div { display: flex; align-items: center; gap: 8px; min-height: 36px; padding-top: 3px; }
.ami-run__queue li + li { border-top: 1px solid var(--line); }
.ami-run__queue li > div > div > span { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ami-run__queue .ami-btn { color: var(--muted); }
.ami-run form { margin-top: 8px; border: 1px solid var(--line); border-radius: 12px; background: var(--surface); }
.ami-run form:has(textarea:focus-visible) { border-color: var(--accent); box-shadow: 0 0 0 1px var(--accent); }
.ami-run textarea { display: block; width: 100%; padding: 11px 13px 5px; border: 0; background: none; resize: none; line-height: 1.5; outline: none; }
.ami-run textarea:focus-visible { outline: none; }
.ami-run textarea::placeholder { color: var(--muted); opacity: 1; }
.ami-run__bar { display: flex; align-items: center; flex-wrap: wrap; gap: 7px 9px; padding: 5px 7px 7px; }
.ami-run fieldset { display: flex; gap: 2px; margin: 0; padding: 2px; border: 0; border-radius: 8px; background: var(--fill); min-width: 0; }
.ami-run fieldset label { position: relative; cursor: pointer; }
.ami-run fieldset input { position: absolute; inset: 0; margin: 0; opacity: 0; cursor: pointer; }
.ami-run fieldset span { transition: color 160ms, background-color 160ms, border-color 160ms; }
.ami-run fieldset span { display: block; padding: 3px 9px; border: 1px solid transparent; border-radius: 6px; color: var(--muted); font-weight: 500; line-height: 20px; }
.ami-run fieldset input:checked + span { border-color: var(--line); background: var(--surface); color: var(--ink); }
.ami-run fieldset input:focus-visible + span { outline: 2px solid var(--accent); outline-offset: 2px; }
.ami-run select { min-height: 30px; padding: 3px 5px; border: 1px solid transparent; border-radius: 6px; background: var(--surface); cursor: pointer; }
.ami-run select:hover { border-color: var(--strong); }
.ami-run select[data-full] { color: var(--bad); }
.ami-run__context { color: var(--muted); font-size: 12px; }
.ami-run__context[data-high] { color: var(--warn); }
.ami-run__bar > div { display: flex; gap: 6px; margin-left: auto; }
@keyframes ami-run-caret { to { opacity: 0.3; } }
@container (max-width: 440px) { .ami-run__context > span { display: none; } }
@media (pointer: coarse) { .ami-run textarea { font-size: 16px; } .ami-run fieldset span { padding-block: 9px; } .ami-run select { min-height: 40px; } }
`;
