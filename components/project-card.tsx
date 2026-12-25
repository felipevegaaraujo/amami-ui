"use client";

import * as React from "react";

/*
 * Project Card: a project in two lines that opens to its subtasks, people and status. The ring has
 * one segment per subtask, and pointing at one thing shows what belongs to it. Self-contained; MIT, amami-ui.
 */

export type ProjectTask = {
  id: string;
  label: string;
  done?: boolean;
  /** A member's name */
  assignee?: string;
};
export type ProjectTone = "red" | "amber" | "green" | "blue" | "violet" | "gray";
export type ProjectOption = { id: string; label: string; tone?: ProjectTone; /** Takes the place of the drawn sign */ icon?: React.ReactNode };
export type ProjectMember = { name: string; /** Image URL */ avatar?: string };

export type ProjectCardProps = {
  title: string;
  tasks: ProjectTask[];
  /** Gets the full list after a tick. With it the card shows exactly the tasks you pass. */
  onTasksChange?: (tasks: ProjectTask[]) => void;
  /** Id of the chosen status */
  status?: string;
  statuses?: ProjectOption[];
  onStatusChange?: (id: string) => void;
  /** Ready to show, such as "Oct 24" */
  due?: string;
  members?: ProjectMember[];
  action?: { label: string; onClick: () => void };
  /** The line at the foot while nothing is pointed at */
  hint?: React.ReactNode;
  /** Taps and the keyboard always toggle */
  trigger?: "hover" | "click";
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  className?: string;
};

/* amami:shared core controlled motion panel icon face */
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
/* amami:end */

const STATUSES: ProjectOption[] = [
  { id: "todo", label: "To do", tone: "gray" }, { id: "progress", label: "In progress", tone: "blue" },
  { id: "review", label: "In review", tone: "amber" }, { id: "done", label: "Done", tone: "green" },
];
const TONES: Record<ProjectTone, string> = { red: "var(--bad)", amber: "var(--warn)", green: "var(--good)", blue: "var(--accent)", violet: "var(--ami-violet, #7928ca)", gray: "var(--muted)" };

/** A pie that fills from the first status to the last */
function Sign({ option, part }: { option?: ProjectOption; part: number }) {
  if (option?.icon) return <span className="ami-project__sign" aria-hidden="true">{option.icon}</span>;
  return (
    <svg className="ami-project__sign" width="14" height="14" viewBox="0 0 16 16" fill="none" stroke={TONES[option?.tone ?? "gray"]} aria-hidden="true">
      <circle cx="8" cy="8" r="6" strokeWidth="1.6" />
      <circle cx="8" cy="8" r="2" strokeWidth="4" pathLength={1} strokeDasharray={`${part} 2`} transform="rotate(-90 8 8)" />
    </svg>
  );
}

export function ProjectCard({
  title, tasks, onTasksChange, status, statuses = STATUSES, onStatusChange, due, members = [], action, hint, trigger = "hover", open, defaultOpen = false, onOpenChange, className,
}: ProjectCardProps) {
  const id = React.useId();
  const root = React.useRef<HTMLDivElement>(null);
  const head = React.useRef<HTMLButtonElement>(null);
  const picker = React.useRef<HTMLButtonElement>(null);
  const [shown, setShown] = useControlled(open, defaultOpen, onOpenChange);
  const [ticks, setTicks] = React.useState<Record<string, boolean>>({});
  const [chosen, setChosen] = React.useState(status);
  const [choosing, setChoosing] = React.useState(false);
  const [task, setTask] = React.useState<string | null>(null);
  const [over, setOver] = React.useState<string | null>(null);
  const [kept, setKept] = React.useState<string | null>(null);
  const pointer = React.useRef("");
  const timer = React.useRef<ReturnType<typeof setTimeout>>(undefined);
  React.useEffect(() => { setChosen(status); }, [status]);

  const list = onTasksChange ? tasks : tasks.map((t) => ({ ...t, done: ticks[t.id] ?? t.done }));
  const done = list.filter((t) => t.done).length;
  const at = Math.max(0, statuses.findIndex((s) => s.id === chosen));
  const now = statuses[at] as ProjectOption | undefined;
  const partOf = (i: number) => (statuses.length > 1 ? i / (statuses.length - 1) : 0);
  const person = over ?? kept;
  const fades = (t: ProjectTask) => (person ? t.assignee !== person : false);

  const change = (next: boolean) => {
    clearTimeout(timer.current);
    if (next === shown) return;
    if (!next) { setChoosing(false); setTask(null); setOver(null); }
    setShown(next);
  };
  const latest = React.useRef(change);
  React.useEffect(() => { latest.current = change; });
  React.useEffect(() => () => clearTimeout(timer.current), []);
  React.useEffect(() => {
    if (!shown) return;
    const outside = (e: PointerEvent) => { if (e.pointerType !== "mouse" && !root.current?.contains(e.target as Node)) latest.current(false); };
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, [shown]);

  const tick = (t: ProjectTask) => {
    setTicks((all) => ({ ...all, [t.id]: !t.done }));
    onTasksChange?.(list.map((x) => (x.id === t.id ? { ...x, done: !t.done } : x)));
  };
  const choose = (next: string) => { if (next !== now?.id) { setChosen(next); onStatusChange?.(next); } };
  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key !== "Escape" || !shown) return;
    e.preventDefault();
    e.stopPropagation();
    if (choosing) { picker.current?.focus(); setChoosing(false); }
    else { head.current?.focus(); change(false); }
  };

  const about = list.find((t) => t.id === task);
  const theirs = list.filter((t) => t.assignee === person);
  const left = list.length - done;
  const line = about ? `${about.assignee ?? "Nobody yet"}, ${about.done ? "done" : "open"}`
    : person ? (theirs.length ? `${person}, ${theirs.filter((t) => t.done).length} of ${theirs.length} done` : `${person}, nothing here`)
    : hint ?? (!list.length ? "No subtasks yet" : left ? `${left} left` : "All done");
  const gap = list.length < 2 ? 0 : Math.min(0.4, list.length * 0.035);

  return (
    <div
      ref={root} className={cx("ami ami-panel ami-project", className)} data-open={shown || undefined} onKeyDown={onKeyDown}
      onPointerDownCapture={(e) => { pointer.current = e.pointerType; }}
      onPointerEnter={(e) => { if (trigger === "hover" && e.pointerType === "mouse") { clearTimeout(timer.current); timer.current = setTimeout(() => latest.current(true), 60); } }}
      onPointerLeave={(e) => { if (trigger === "hover" && e.pointerType === "mouse") { clearTimeout(timer.current); timer.current = setTimeout(() => latest.current(false), 180); } }}
    >
      <Base />
      <PanelStyle />
      <MotionStyle />
      <style href="ami-project-1" precedence="ami">{css}</style>
      <div className="ami-project__head">
        <button
          ref={head} type="button" aria-expanded={shown} aria-controls={`${id}-more`}
          // With the mouse, being here has opened it already
          onClick={(e) => { if (trigger === "hover" && e.detail > 0 && pointer.current === "mouse") change(true); else change(!shown); }}
        >
          <span className="ami-project__ring" aria-hidden="true">
            <svg viewBox="0 0 40 40" width="40" height="40" fill="none">
              {list.length === 0 && <circle cx="20" cy="20" r="17" stroke="var(--line)" strokeWidth="3" />}
              {list.map((t, i) => (
                <circle key={t.id} cx="20" cy="20" r="17" pathLength={list.length} data-done={t.done || undefined} data-at={t.id === task || undefined} data-fade={fades(t) || undefined}
                  strokeDasharray={`${1 - gap} ${list.length - 1 + gap}`} strokeDashoffset={-(i + gap / 2)} transform="rotate(-90 20 20)" />
              ))}
            </svg>
            <b key={done}>{done}</b>
          </span>
          <span className="ami-project__lines">
            <strong title={title}>{title}</strong>
            <span className="ami-sr">, {done} of {list.length} done, </span>
            <span className="ami-project__meta">{now && <span key={now.id} className="ami-swap"><Sign option={now} part={partOf(at)} />{now.label}</span>}{due && <span><span className="ami-sr">, </span><span className="ami-project__due">Due </span>{due}</span>}</span>
          </span>
        </button>
        {members.length > 0 && (
          <div className="ami-project__people" role="group" aria-label="People" inert={!shown}>
            {members.map((m) => (
              <button key={m.name} type="button" aria-pressed={kept === m.name} aria-label={`Only ${m.name}`} title={m.name} data-fade={(person && person !== m.name) || undefined}
                onPointerEnter={(e) => { if (e.pointerType === "mouse") setOver(m.name); }} onPointerLeave={() => setOver(null)} onFocus={(e) => { if (e.currentTarget.matches(":focus-visible")) setOver(m.name); }} onBlur={() => setOver(null)}
                onClick={() => setKept(kept === m.name ? null : m.name)}><Face name={m.name} logo={m.avatar && <img src={m.avatar} alt="" />} /></button>
            ))}
          </div>
        )}
      </div>
      <div id={`${id}-more`} className="ami-fold" data-open={shown || undefined} inert={!shown}>
        <div>
          {now && (
            <div className="ami-project__status">
              <button ref={picker} type="button" aria-expanded={choosing} aria-controls={`${id}-status`} onClick={() => setChoosing(!choosing)}><span>Status</span>{" "}<span key={now.id} className="ami-swap"><Sign option={now} part={partOf(at)} />{now.label}</span><Icon name="down" size={12} /></button>
              <div id={`${id}-status`} className="ami-fold" data-open={choosing || undefined} inert={!choosing}>
                <div role="radiogroup" aria-label="Status">
                  {statuses.map((s, i) => <label key={s.id}><input type="radio" name={`${id}-s`} checked={i === at} onChange={() => choose(s.id)} onClick={(e) => { if (e.detail > 0) setChoosing(false); }} /><Sign option={s} part={partOf(i)} />{s.label}{i === at && <Icon name="check" size={14} />}</label>)}
                </div>
              </div>
            </div>
          )}
          {list.length > 0 && (
            <ul>
              {list.map((t) => (
                <li key={t.id} data-fade={fades(t) || undefined} onPointerEnter={(e) => { if (e.pointerType === "mouse") setTask(t.id); }} onPointerLeave={() => setTask(null)}>
                  <label>
                    <input type="checkbox" checked={!!t.done} onChange={() => tick(t)} onFocus={(e) => { if (e.currentTarget.matches(":focus-visible")) setTask(t.id); }} onBlur={() => setTask(null)} />
                    <i aria-hidden="true"><svg viewBox="0 0 16 16" width="12" height="12" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path pathLength={1} d="M3.5 8.5 6.5 11.5 12.5 5" /></svg></i>
                    <span title={t.label}>{t.label}</span>
                  </label>
                  {t.assignee && <span className="ami-project__who" data-on={task === t.id || undefined} title={t.assignee}><Face name={t.assignee} logo={(() => { const src = members.find((m) => m.name === t.assignee)?.avatar; return src && <img src={src} alt="" />; })()} /></span>}
                </li>
              ))}
            </ul>
          )}
          <div className="ami-project__foot">
            <p aria-live="polite"><span key={typeof line === "string" ? line : "hint"}>{line}</span></p>
            {action && <button type="button" className="ami-btn" onClick={action.onClick}>{action.label}</button>}
          </div>
        </div>
      </div>
    </div>
  );
}

const css = `
.ami-project { container-type: inline-size; max-width: 320px; transition: border-color 200ms; }
.ami-project:is([data-open], :hover) { border-color: var(--strong); }
.ami-project__head { display: flex; align-items: center; padding-right: 12px; }
.ami-project__head > button { flex: 1; display: flex; align-items: center; gap: 12px; min-width: 0; padding: 12px 8px 12px 12px; border: 0; border-radius: 11px; background: none; text-align: left; cursor: pointer; }
.ami-project button:focus-visible { outline-offset: -2px; }
.ami-project__ring { position: relative; flex: none; display: grid; place-items: center; width: 40px; height: 40px; }
.ami-project__ring svg { position: absolute; inset: 0; }
.ami-project__ring circle { stroke: var(--strong); stroke-width: 3; transition: stroke 240ms, stroke-width 200ms var(--ease); }
.ami-project__ring circle[data-done] { stroke: var(--ink); }
.ami-project__ring circle[data-fade] { stroke: var(--line); }
.ami-project__ring circle[data-at] { stroke-width: 6; }
.ami-project__ring b { font-size: 13px; font-weight: 600; animation: ami-project-pop 320ms cubic-bezier(0.3, 1.6, 0.5, 1) backwards; }
@keyframes ami-project-pop { from { transform: scale(0.5); opacity: 0; } }
.ami-project__lines { display: block; min-width: 0; }
.ami-project__lines > strong { display: block; overflow: hidden; font-weight: 600; letter-spacing: -0.02em; text-overflow: ellipsis; white-space: nowrap; }
.ami-project__meta { display: flex; gap: 10px; color: var(--muted); font-size: 12px; white-space: nowrap; }
.ami-project__meta > span:first-child { display: inline-flex; align-items: center; gap: 5px; }
.ami-project__sign { flex: none; display: inline-flex; width: 14px; height: 14px; }
.ami-project__people { flex: none; display: flex; }
.ami-project__people button { padding: 0; border: 0; border-radius: 50%; background: none; cursor: pointer; transition: transform 200ms var(--ease); }
.ami-project__people button + button { margin-left: -7px; }
.ami-project__people .ami-face { display: grid; box-shadow: 0 0 0 2px var(--surface); transition: color 200ms, background-color 200ms; }
.ami-project .ami-face > img { width: 100%; height: 100%; object-fit: cover; }
.ami-project__people :is(button:hover, [aria-pressed="true"]) { z-index: 1; transform: translateY(-2px); }
.ami-project__people [aria-pressed="true"] .ami-face { background: var(--ink); color: var(--surface); }
.ami-project__people [data-fade] .ami-face { color: var(--muted); }
.ami-project > .ami-fold > div { opacity: 0; transition: opacity 260ms; }
.ami-project > .ami-fold[data-open] > div { opacity: 1; }
.ami-project__status { padding: 4px; border-top: 1px solid var(--line); }
.ami-project__status > button { display: flex; align-items: center; gap: 8px; width: 100%; min-height: 32px; padding: 0 8px; border: 0; border-radius: 8px; background: none; cursor: pointer; }
.ami-project__status > button:hover { background: var(--fill); }
.ami-project__status > button > span:first-child { flex: 1; color: var(--muted); text-align: left; }
.ami-project__status > button > span:nth-child(2) { display: inline-flex; align-items: center; gap: 6px; }
.ami-project__status > button > svg { color: var(--muted); transition: transform 200ms var(--ease); }
.ami-project__status > [aria-expanded="true"] > svg { transform: rotate(180deg); }
.ami-project [role="radiogroup"] label { display: flex; align-items: center; gap: 8px; min-height: 32px; padding: 0 8px; border-radius: 8px; cursor: pointer; }
.ami-project [role="radiogroup"] label:hover { background: var(--fill); }
.ami-project label > .ami-icon { margin-left: auto; }
.ami-project input { position: absolute; width: 1px; height: 1px; margin: 0; opacity: 0; }
.ami-project label:has(:focus-visible) { outline: 2px solid var(--accent); outline-offset: -2px; }
.ami-project ul { padding: 4px; border-top: 1px solid var(--line); }
.ami-project li { display: flex; align-items: center; border-radius: 8px; transition: background-color 160ms; }
.ami-project li:hover { background: var(--fill); }
.ami-project li > label { flex: 1; display: flex; align-items: center; gap: 10px; min-width: 0; min-height: 34px; padding: 0 8px; border-radius: 8px; cursor: pointer; }
.ami-project li > label > span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; transition: color 200ms; }
.ami-project li > label > i { flex: none; display: grid; place-items: center; width: 18px; height: 18px; border: 1.5px solid var(--strong); border-radius: 50%; color: var(--surface); transition: background-color 200ms, border-color 200ms; }
.ami-project li path { stroke-dasharray: 1; stroke-dashoffset: 1; transition: stroke-dashoffset 280ms var(--ease); }
.ami-project li :checked + i { border-color: var(--ink); background: var(--ink); }
.ami-project li :checked + i path { stroke-dashoffset: 0; }
.ami-project li :not(:checked) + i path { opacity: 0; }
.ami-project li :checked ~ span, .ami-project li[data-fade] > label > span { color: var(--muted); }
.ami-project li[data-fade] > label > i { border-color: var(--line); }
.ami-project li[data-fade] :checked + i { background: var(--strong); }
.ami-project__who { flex: none; display: flex; margin-right: 6px; opacity: 0; transform: translateX(6px); transition: opacity 200ms, transform 200ms var(--ease); }
.ami-project__who[data-on] { opacity: 1; transform: none; }
.ami-project__who .ami-face { width: 22px; height: 22px; font-size: 11px; }
.ami-project__foot { display: flex; align-items: center; gap: 8px; min-height: 44px; padding: 5px 6px 5px 14px; border-top: 1px solid var(--line); background: var(--bg); color: var(--body); }
.ami-project__foot p { flex: 1; min-width: 0; overflow: hidden; }
.ami-project__foot p > span { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; animation: ami-project-line 220ms var(--ease) backwards; }
@keyframes ami-project-line { from { opacity: 0; transform: translateY(7px); } }
.ami-project__foot .ami-btn { color: var(--ink); }
@container (max-width: 290px) { .ami-project__due { display: none; } .ami-project__people button + button { margin-left: -9px; } }
@media (hover: none) { .ami-project__who { opacity: 1; transform: none; } }
@media (pointer: coarse) { .ami-project :is(li > label, [role="radiogroup"] label, .ami-project__status > button) { min-height: 44px; } }
`;
