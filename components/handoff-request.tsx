"use client";

import * as React from "react";

/*
 * Handoff Request: a conversation the agents couldn't finish. Who is waiting, for how long,
 * who tried, and one button to take it over. Self-contained; MIT, amami-ui.
 */

export type HandoffAgent = { id: string; name: string; logo?: React.ReactNode; color?: string };

export type HandoffRequestProps = {
  /** The person waiting */
  customer: string;
  topic?: string;
  icon?: React.ReactNode;
  ticket?: string | number;
  channel?: string;
  channelIcon?: React.ReactNode;
  /** When the agents asked for a person */
  waitingSince: number | Date;
  /** In the order they tried */
  agents?: HandoffAgent[];
  taken?: boolean;
  defaultTaken?: boolean;
  /** Return a promise to lock the card until it settles; a rejection leaves things as they were */
  onTakeOver?: () => void | Promise<unknown>;
  onHandBack?: () => void | Promise<unknown>;
  className?: string;
};

/* amami:shared core mark clock panel act firm */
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
/* amami:end */

const pad = (n: number) => String(n).padStart(2, "0");
const timer = (ms: number) => {
  const s = Math.max(0, Math.floor((Number.isFinite(ms) ? ms : 0) / 1000));
  return s < 3600 ? `${Math.floor(s / 60)}:${pad(s % 60)}` : `${Math.floor(s / 3600)}:${pad(Math.floor(s / 60) % 60)}:${pad(s % 60)}`;
};
const spoken = (ms: number) => {
  const m = Math.floor(Math.max(0, Number.isFinite(ms) ? ms : 0) / 60_000);
  const [n, unit] = m < 60 ? [m, "minute"] : [Math.floor(m / 60), "hour"];
  return n < 1 ? "less than a minute" : `${n} ${unit}${n === 1 ? "" : "s"}`;
};
const names = (list: string[]) => (list.length < 2 ? list.join("") : `${list.slice(0, -1).join(", ")} and ${list[list.length - 1]}`);

export function HandoffRequest({
  customer, topic = "Support", icon, ticket, channel = "Live chat", channelIcon, waitingSince, agents = [],
  taken, defaultTaken = false, onTakeOver, onHandBack, className,
}: HandoffRequestProps) {
  const id = React.useId();
  const [inner, setInner] = React.useState(defaultTaken);
  const [said, setSaid] = React.useState("");
  const { busy, failed, run } = useAct();
  const mine = taken ?? inner;
  const now = useClock(true);
  // Only known when it was taken over while this card was up
  const [since, setSince] = React.useState<number | null>(null);
  const was = React.useRef(mine);
  React.useEffect(() => {
    if (was.current === mine) return;
    was.current = mine;
    setSince(mine ? Date.now() : null);
  }, [mine]);

  const toggle = () => {
    setSaid("");
    void run(mine ? "back" : "take", () => (mine ? onHandBack : onTakeOver)?.(), () => {
      setInner(!mine);
      setSaid(mine ? `${customer} is back with the agents.` : `You have the conversation with ${customer}.`);
    });
  };
  const word = busy ? (busy === "take" ? "Joining" : "Leaving") : mine ? "Hand back" : "Take over";
  const from = mine ? since : +waitingSince;
  const tried = agents.map((a) => a.name);

  return (
    <div role="group" aria-labelledby={`${id}-name`} aria-busy={busy !== null || undefined} className={cx("ami ami-panel ami-takeover", className)}>
      <Base />
      <PanelStyle />
      <style href="ami-takeover-1" precedence="ami">{css}</style>
      <div className="ami-takeover__top">
        <div>
          <h3 id={`${id}-name`} title={customer}>{customer}</h3>
          <p>
            <span className="ami-takeover__channel">{channelIcon && <i aria-hidden="true">{channelIcon}</i>}{channel}</span>
            {ticket !== undefined && ticket !== "" && <span className="ami-takeover__ticket"><span className="ami-sr">Ticket </span>#{ticket}</span>}
          </p>
        </div>
        <div className="ami-takeover__clock" data-mine={mine || undefined}>
          <span><Mark state={mine ? "running" : "waiting"} />{mine ? "With you" : "Waiting"}</span>
          {from !== null && (
            <>
              <b aria-hidden="true" suppressHydrationWarning>{timer(now - from)}</b>
              <span className="ami-sr" suppressHydrationWarning> for {spoken(now - from)}</span>
            </>
          )}
        </div>
      </div>
      <dl>
        <div><dt>About</dt><dd>{icon && <i aria-hidden="true">{icon}</i>}{topic}</dd></div>
        {agents.length > 0 && (
          <div>
            <dt>Tried by</dt>
            <dd>
              <span className="ami-takeover__faces" aria-hidden="true">
                {agents.slice(0, 4).map((a) => <span key={a.id} title={a.name} style={a.color ? { borderColor: a.color } : undefined}>{a.logo ?? (a.name.trim()[0] ?? "?").toUpperCase()}</span>)}
              </span>
              <span className="ami-takeover__names">{names(tried.length > 4 ? [...tried.slice(0, 3), `${tried.length - 3} more`] : tried)}</span>
            </dd>
          </div>
        )}
      </dl>
      {failed && (
        <p className="ami-takeover__error" role="alert">
          {failed === "take" ? `Couldn't take it over. ${customer} is still waiting, so try again.` : "Couldn't hand it back. It's still with you, so try again."}
        </p>
      )}
      <footer>
        <button type="button" className="ami-btn" data-kind={mine ? undefined : "primary"} aria-disabled={busy !== null} aria-label={busy ? `${word} the conversation with ${customer}` : mine ? `Hand back ${customer} to the agents` : `Take over the conversation with ${customer}`} {...firm(toggle)}>
          {busy && <Mark state="running" />}{word}
        </button>
      </footer>
      <span className="ami-sr" role="status">{said}</span>
    </div>
  );
}

const css = `
.ami-takeover { container-type: inline-size; max-width: 400px; }
.ami-takeover__top { display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; padding: 14px 16px; }
.ami-takeover__top > div:first-child { min-width: 0; }
.ami-takeover h3 { overflow: hidden; font-size: 16px; font-weight: 600; letter-spacing: -0.02em; line-height: 1.35; text-overflow: ellipsis; white-space: nowrap; }
.ami-takeover__top p { display: flex; gap: 10px; color: var(--muted); }
.ami-takeover__channel { display: inline-flex; align-items: center; gap: 6px; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ami-takeover__ticket { flex: none; }
.ami-takeover i { flex: none; display: inline-grid; place-items: center; width: 16px; height: 16px; font-style: normal; }
.ami-takeover__clock { flex: none; display: grid; justify-items: end; }
.ami-takeover__clock > span { display: inline-flex; align-items: center; gap: 6px; line-height: 22px; }
.ami-takeover__clock b { color: var(--warn); font-weight: 500; }
.ami-takeover__clock[data-mine] b { color: var(--muted); }
.ami-takeover dl { display: grid; gap: 6px; margin: 0 16px; padding: 11px 0 13px; border-top: 1px solid var(--line); }
.ami-takeover dl > div { display: grid; grid-template-columns: 62px minmax(0, 1fr); align-items: start; gap: 10px; }
.ami-takeover dt { color: var(--muted); }
.ami-takeover dd { display: flex; align-items: flex-start; gap: 8px; overflow-wrap: anywhere; }
.ami-takeover__faces { flex: none; display: flex; }
.ami-takeover__faces > span { display: grid; place-items: center; width: 22px; height: 22px; margin-top: -1px; border: 1px solid var(--strong); border-radius: 50%; background: var(--surface); overflow: hidden; font-size: 11px; font-weight: 500; }
.ami-takeover__faces > span + span { margin-left: -6px; }
.ami-takeover__names { min-width: 0; }
.ami-takeover__error { padding: 0 16px 12px; color: var(--bad); }
.ami-takeover footer { padding: 10px 12px; border-top: 1px solid var(--line); }
.ami-takeover footer .ami-btn { width: 100%; }
@media (pointer: coarse) { .ami-takeover footer .ami-btn { min-height: 44px; } }
`;
