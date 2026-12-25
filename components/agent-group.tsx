"use client";

import * as React from "react";

/*
 * Agent Group: a lead and its helpers as one small stack of faces. It unfolds into who was
 * handed what, and the last thing one of them said to another. MIT, amami-ui.
 */

export type GroupAgentState = "queued" | "working" | "done";
export type GroupAgent = {
  id: string;
  name: string;
  logo?: React.ReactNode;
  /** What the lead handed it */
  task?: string;
  state?: GroupAgentState;
};
/** An id outside the group, a person say, is shown as written */
export type GroupMessage = { from: string; to: string; text: string };

export type AgentGroupProps = {
  title: string;
  lead: GroupAgent;
  agents: GroupAgent[];
  message?: GroupMessage;
  /** Faces in the pill before "+2", the lead's included: 2 to 6 */
  max?: number;
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  className?: string;
};

/* amami:shared core mark controlled panel icon */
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

const WORDS: Record<GroupAgentState, string> = { queued: "Queued", working: "Working", done: "Done" };
const MARK: Record<GroupAgentState, MarkState> = { queued: "queued", working: "running", done: "done" };

const Face = ({ agent }: { agent: GroupAgent }) => (
  <span className="ami-group__face" aria-hidden="true">{agent.logo ?? agent.name.trim().charAt(0).toUpperCase()}</span>
);

export function AgentGroup({
  title, lead, agents, message, max = 4, open, defaultOpen = false, onOpenChange, className,
}: AgentGroupProps) {
  const id = React.useId();
  const root = React.useRef<HTMLDivElement>(null);
  const moveFocus = React.useRef(false);
  const [shown, setShown] = useControlled(open, defaultOpen, onOpenChange);
  const toggle = (next: boolean) => { moveFocus.current = true; setShown(next); };
  React.useEffect(() => {
    if (!moveFocus.current) return;
    moveFocus.current = false;
    root.current?.querySelector<HTMLElement>("[data-toggle]")?.focus();
  }, [shown]);

  const working = agents.filter((a) => a.state === "working").length;
  const done = agents.filter((a) => a.state === "done").length;
  const status = !agents.length ? "No helpers yet" : done === agents.length ? "All done" : working ? `${working} working` : `${done} of ${agents.length} done`;
  const everyone = [lead, ...agents];
  const faces = everyone.slice(0, Math.min(6, Math.max(2, max)));
  const nameOf = (who: string) => everyone.find((a) => a.id === who)?.name ?? who;

  return (
    <div ref={root} className={cx("ami ami-group", className)}>
      <Base />
      <PanelStyle />
      <style href="ami-group-1" precedence="ami">{css}</style>
      {!shown ? (
        <button type="button" data-toggle="" className="ami-group__pill" aria-expanded={false} onClick={() => toggle(true)}>
          <span className="ami-sr">{title}, {lead.name} leads {agents.length}: </span>
          <span className="ami-group__stack" aria-hidden="true">
            {faces.map((a) => <Face key={a.id} agent={a} />)}
            {everyone.length > faces.length && <span className="ami-group__face">+{everyone.length - faces.length}</span>}
          </span>
          <span>{status}</span>
          <span className="ami-sr">, show the group</span>
        </button>
      ) : (
        <div
          className="ami-panel ami-group__card" role="group" aria-labelledby={id}
          onKeyDown={(e) => { if (e.key === "Escape") { e.preventDefault(); toggle(false); } }}
        >
          <header>
            <div>
              <h3 id={id} title={title}>{title}</h3>
              <span role="status">{status}</span>
            </div>
            <button type="button" data-toggle="" className="ami-btn" data-kind="quiet" aria-expanded aria-label={`Fold ${title}`} onClick={() => toggle(false)}><Icon name="x" /></button>
          </header>
          <div className="ami-group__lead"><Face agent={lead} /><b title={lead.name}>{lead.name}</b><span>Lead</span></div>
          {agents.length > 0 ? (
            <ul tabIndex={agents.length > 8 ? 0 : undefined} aria-label={`Helpers of ${lead.name}`}>
              {agents.map((a) => {
                const state = a.state ?? "queued";
                return (
                  <li key={a.id}>
                    <Face agent={a} />
                    <div>
                      <b title={a.name}>{a.name}</b>
                      {a.task && <p title={a.task}>{a.task}</p>}
                    </div>
                    <span className="ami-group__state"><Mark state={MARK[state]} />{WORDS[state]}</span>
                  </li>
                );
              })}
            </ul>
          ) : <p className="ami-group__none">{lead.name} has not handed anything out yet.</p>}
          {message && (
            <p className="ami-group__message">
              <span>{nameOf(message.from)} to {nameOf(message.to)}</span>
              <q key={message.text}>{message.text}</q>
            </p>
          )}
        </div>
      )}
    </div>
  );
}

const css = `
.ami-group { container-type: inline-size; width: 100%; }
.ami-group__face { flex: none; display: grid; place-items: center; width: 26px; height: 26px; border: 1px solid var(--line); border-radius: 50%; background: var(--surface); font-size: 12px; font-weight: 600; }
.ami-group__face svg { width: 15px; height: 15px; }
.ami-group__pill { display: inline-flex; align-items: center; gap: 10px; max-width: 100%; height: 38px; padding: 0 14px 0 5px; border: 1px solid var(--line); border-radius: 19px; background: var(--surface); font-weight: 500; white-space: nowrap; cursor: pointer; transition: border-color 120ms; }
.ami-group__pill:hover { border-color: var(--strong); }
.ami-group__stack { display: flex; }
.ami-group__stack .ami-group__face { border-color: var(--strong); outline: 2px solid var(--surface); }
.ami-group__stack .ami-group__face + .ami-group__face { margin-left: -7px; }
.ami-group__card { max-width: 400px; animation: ami-group-in 220ms var(--ease); }
.ami-group__card > header { display: flex; align-items: flex-start; gap: 10px; padding: 12px 10px 10px 16px; }
.ami-group__card > header > div { flex: 1; min-width: 0; }
.ami-group__card > header span { color: var(--muted); }
.ami-group__card > header .ami-btn { width: 32px; padding: 0; color: var(--muted); }
.ami-group h3 { font-size: 14px; font-weight: 600; letter-spacing: -0.02em; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ami-group__lead { display: flex; align-items: center; gap: 10px; padding: 0 16px; }
.ami-group__lead > span:last-child { color: var(--muted); font-size: 12px; }
.ami-group :is(li, .ami-group__lead) b { display: block; min-width: 0; font-weight: 500; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ami-group__card ul { max-height: 432px; overflow-y: auto; padding: 0 16px 12px 29px; }
.ami-group__card ul:focus-visible { outline-offset: -2px; }
/* One line leaves the lead and turns into each helper */
.ami-group li { position: relative; display: flex; align-items: center; gap: 10px; min-height: 52px; padding: 10px 0 0 24px; }
.ami-group li::before { content: ""; position: absolute; left: 0; top: 0; height: 32px; width: 24px; border: solid var(--strong); border-width: 0 0 1px 1px; border-bottom-left-radius: 8px; }
.ami-group li:not(:last-child)::after { content: ""; position: absolute; left: 0; top: 0; bottom: 0; border-left: 1px solid var(--strong); }
.ami-group li > div { flex: 1; min-width: 0; line-height: 1.35; }
.ami-group li p { color: var(--muted); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ami-group__state { display: inline-flex; align-items: center; gap: 6px; font-size: 12px; white-space: nowrap; }
.ami-group__none { padding: 10px 16px 16px; color: var(--muted); }
.ami-group__message { padding: 10px 16px 12px; border-top: 1px solid var(--line); }
.ami-group__message span { display: block; color: var(--muted); font-size: 12px; }
.ami-group__message q { quotes: none; overflow-wrap: anywhere; animation: ami-group-in 260ms; }
@container (max-width: 380px) {
  .ami-group li p { display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; white-space: normal; }
}
@keyframes ami-group-in { from { opacity: 0; } }
`;
