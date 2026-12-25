"use client";

import * as React from "react";

/*
 * Comment Thread: one conversation on a selection, a cell or a line. An assistant in it says what
 * it did, with the details folded away. Self-contained; MIT, amami-ui.
 */

export type ThreadAuthor = { name: string; /** An image address or your own mark */ avatar?: React.ReactNode; assistant?: boolean };
export type ThreadMessage = {
  id: string;
  author: ThreadAuthor;
  createdAt: string | number | Date;
  text?: string;
  /** What the assistant did, in one line, e.g. "Changed 4 cells" */
  status?: string;
  /** Folds open under the status */
  details?: React.ReactNode;
};
export type CommentThreadProps = {
  /** Replies show at once; add them here with the same id when they are saved */
  messages: ThreadMessage[];
  currentUser: ThreadAuthor;
  assistant?: ThreadAuthor;
  /** Return a message, or a promise of one, to answer; return nothing to just post */
  onReply?: (text: string, message: ThreadMessage) => ThreadMessage | void | Promise<ThreadMessage | void>;
  onClose?: () => void;
  title?: string;
} & Omit<React.ComponentPropsWithRef<"section">, "children" | "title">;

/* amami:shared core mark clock ago face motion panel icon */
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

/** just now, 4m ago, 2h ago, 3d ago */
function formatAgo(at: number, now: number) {
  const m = Math.floor(Math.max(0, now - at) / 60_000);
  if (m < 1) return "just now";
  if (m < 60) return `${m}m ago`;
  if (m < 1440) return `${Math.floor(m / 60)}h ago`;
  return `${Math.floor(m / 1440)}d ago`;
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

const time = (at: ThreadMessage["createdAt"]) => new Date(at).getTime() || 0;

/** A plain mark for an assistant without a logo. */
export function AssistantMark() {
  return <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><circle cx="8" cy="8" r="6" /><circle cx="8" cy="8" r="2" fill="currentColor" stroke="none" /></svg>;
}

function Photo({ author }: { author: ThreadAuthor }) {
  const [broken, setBroken] = React.useState(false);
  const src = typeof author.avatar === "string" ? author.avatar : undefined;
  return <Face name={author.name} logo={src ? (broken ? undefined : <img src={src} alt="" onError={() => setBroken(true)} />) : author.avatar} />;
}

/** The text with every @name set off. Names of people in the thread may have spaces. */
function Mentions({ text, names }: { text: string; names: string[] }) {
  const known = [...new Set(names)].filter(Boolean).sort((a, b) => b.length - a.length).map((n) => n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  const parts = text.split(new RegExp(`(@(?:${[...known, "[\\p{L}\\p{N}_-]+"].join("|")}))`, "giu"));
  return <>{parts.map((p, i) => (i % 2 ? <b key={i}>{p}</b> : p))}</>;
}

function Status({ message }: { message: ThreadMessage }) {
  const id = React.useId();
  const [open, setOpen] = React.useState(false);
  if (!message.details) return <p className="ami-convo__status"><Mark state="done" />{message.status}</p>;
  return (
    <div className="ami-convo__status">
      <button type="button" aria-expanded={open} aria-controls={id} onClick={() => setOpen(!open)}><Mark state="done" /><span>{message.status}</span><Icon name="down" size={12} /></button>
      <div id={id} className="ami-fold" data-open={open || undefined} inert={!open}><div><div>{message.details}</div></div></div>
    </div>
  );
}

export function CommentThread({ messages, currentUser, assistant, onReply, onClose, title = "Comment", className, ...rest }: CommentThreadProps) {
  const id = React.useId();
  const list = React.useRef<HTMLDivElement>(null);
  const field = React.useRef<HTMLTextAreaElement>(null);
  const made = React.useRef(0);
  const alive = React.useRef(true);
  const [text, setText] = React.useState("");
  const [added, setAdded] = React.useState<ThreadMessage[]>([]);
  const [thinking, setThinking] = React.useState<string[]>([]);
  const [failed, setFailed] = React.useState<ThreadMessage | null>(null);
  const [said, setSaid] = React.useState("");
  const now = useClock(true, 30_000);
  React.useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);

  const all = [...messages, ...added.filter((a) => !messages.some((m) => m.id === a.id))].sort((a, b) => time(a.createdAt) - time(b.createdAt));
  const names = [...all.map((m) => m.author.name), currentUser.name, assistant?.name ?? ""];

  // Someone else's reply is read out, and the list follows if its end was in view
  const count = React.useRef(all.length);
  const atEnd = React.useRef(true);
  const total = all.length + thinking.length + (failed ? 1 : 0);
  React.useEffect(() => {
    const last = all[all.length - 1];
    if (all.length > count.current && last && last.author.name !== currentUser.name) setSaid(`${last.author.name}: ${last.text ?? last.status ?? ""}`);
    count.current = all.length;
    if (atEnd.current && list.current) list.current.scrollTop = list.current.scrollHeight;
    // eslint-disable-next-line react-hooks/exhaustive-deps -- when something was added or left
  }, [total]);

  const ask = async (message: ThreadMessage) => {
    setFailed(null);
    // A quick "nothing to add" must not flash a thinking line
    const slow = setTimeout(() => setThinking((t) => [...t, message.id]), 150);
    try {
      const answer = await onReply?.(message.text ?? "", message);
      if (alive.current && answer) setAdded((a) => [...a, answer]);
    } catch {
      if (alive.current) { setFailed(message); setSaid("No answer. Try again."); }
    } finally {
      clearTimeout(slow);
      if (alive.current) setThinking((t) => t.filter((x) => x !== message.id));
    }
  };
  const send = () => {
    const body = text.trim();
    if (!body) return;
    const message = { id: `${id}-${Date.now()}-${++made.current}`, author: currentUser, createdAt: Date.now(), text: body };
    atEnd.current = true;
    setAdded((a) => [...a, message]);
    setText("");
    setSaid("Reply posted");
    void ask(message);
  };

  return (
    <section aria-label={title} {...rest} className={cx("ami ami-panel ami-convo", className)}>
      <Base />
      <PanelStyle />
      <MotionStyle />
      <style href="ami-convo-1" precedence="ami">{css}</style>
      <header className="ami-head">
        <h3>{title}</h3>
        {onClose && <button type="button" className="ami-btn ami-convo__close" data-kind="quiet" aria-label={`Close ${title.toLowerCase()}`} onClick={onClose}><Icon name="x" /></button>}
      </header>
      <div
        ref={list} className="ami-convo__list" role="region" aria-label="Messages" tabIndex={0}
        onScroll={(e) => { const el = e.currentTarget; atEnd.current = el.scrollHeight - el.scrollTop - el.clientHeight < 24; }}
      >
        {all.map((m) => (
          <article key={m.id} className="ami-in" aria-label={`${m.author.name}${m.author.assistant ? ", assistant" : ""}`}>
            <Photo author={m.author} />
            <div>
              <header><b title={m.author.name}>{m.author.name}</b>{m.author.assistant && <span>Assistant</span>}<time dateTime={time(m.createdAt) ? new Date(m.createdAt).toISOString() : undefined} suppressHydrationWarning>{formatAgo(time(m.createdAt), now)}</time></header>
              {m.status && <Status message={m} />}
              {m.text && <p dir="auto"><Mentions text={m.text} names={names} /></p>}
            </div>
          </article>
        ))}
        {thinking.length > 0 && assistant && (
          <div className="ami-convo__wait ami-in"><Photo author={{ ...assistant }} /><span className="ami-shimmer">{assistant.name} is thinking</span></div>
        )}
        {failed && <div className="ami-convo__failed ami-in"><Mark state="failed" />No answer came back.<button type="button" className="ami-btn" onClick={() => { field.current?.focus(); void ask(failed); }}>Try again</button></div>}
        {!all.length && <p className="ami-convo__none">No replies yet. Write the first one below.</p>}
      </div>
      <form onSubmit={(e) => { e.preventDefault(); send(); }}>
        <textarea
          ref={field} className="ami-input" rows={1} dir="auto" aria-label="Reply" placeholder={assistant ? `Reply, or ask @${assistant.name}` : "Reply"} value={text} onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing && e.keyCode !== 229) { e.preventDefault(); if (!e.repeat) send(); } }}
        />
        <button type="submit" className="ami-btn" data-kind="primary" aria-label="Send reply" disabled={!text.trim()}><Icon name="send" /></button>
      </form>
      <span className="ami-sr" role="status">{said}</span>
    </section>
  );
}

const css = `
.ami-convo { display: flex; flex-direction: column; max-width: 380px; }
.ami-convo__close { width: 32px; margin-left: auto; padding: 0; }
.ami-convo__list { max-height: 380px; padding: 14px 16px; overflow-y: auto; overscroll-behavior: contain; }
.ami-convo__list:focus-visible { outline-offset: -3px; }
.ami-convo article { position: relative; display: grid; grid-template-columns: 26px minmax(0, 1fr); gap: 10px; }
.ami-convo article + :is(article, div) { margin-top: 16px; }
/* A line from one voice to the next */
.ami-convo article:has(+ :is(article, .ami-convo__wait))::before { content: ""; position: absolute; top: 31px; bottom: -11px; left: 12.5px; width: 1px; background: var(--line); }
.ami-convo .ami-face > img { width: 100%; height: 100%; object-fit: cover; }
.ami-convo article header { display: flex; align-items: center; gap: 8px; min-height: 26px; }
.ami-convo article header b { overflow: hidden; font-weight: 600; text-overflow: ellipsis; white-space: nowrap; }
.ami-convo article header :is(span, time) { flex: none; color: var(--muted); font-size: 12px; }
.ami-convo article p { color: var(--body); line-height: 1.5; white-space: pre-wrap; overflow-wrap: anywhere; }
.ami-convo article p > b { color: var(--ink); font-weight: 500; }
.ami-convo article .ami-convo__status { margin: 2px 0 6px; color: var(--ink); }
.ami-convo p.ami-convo__status { display: flex; align-items: center; gap: 7px; }
.ami-convo__status > button { display: inline-flex; align-items: center; gap: 7px; max-width: calc(100% + 6px); min-height: 26px; margin-left: -6px; padding: 2px 6px; border: 0; border-radius: 6px; background: none; text-align: start; cursor: pointer; }
.ami-convo__status > button:hover { background: var(--fill); }
.ami-convo__status > button > span:not(.ami-mark) { min-width: 0; overflow-wrap: anywhere; }
.ami-convo__status > button > svg { color: var(--muted); transition: transform 260ms var(--ease); }
.ami-convo__status > [aria-expanded="true"] > svg { transform: rotate(180deg); }
.ami-convo__status .ami-fold > div > div { margin: 4px 0 2px; padding: 8px 10px; border: 1px solid var(--line); border-radius: 6px; background: var(--bg); color: var(--body); font-size: 12px; overflow-wrap: anywhere; }
.ami-convo__wait { display: flex; align-items: center; gap: 10px; color: var(--muted); }
.ami-convo__failed { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 8px; padding-left: 6px; }
.ami-convo__failed .ami-btn { min-height: 28px; margin-left: auto; padding: 0 9px; }
.ami-convo__none { color: var(--muted); }
.ami-convo form { display: flex; align-items: flex-end; gap: 8px; padding: 10px; border-top: 1px solid var(--line); }
.ami-convo textarea { display: block; min-width: 0; max-height: 120px; resize: none; line-height: 1.55; field-sizing: content; }
.ami-convo form .ami-btn { flex: none; width: 34px; min-height: 34px; padding: 0; }
@media (pointer: coarse) { .ami-convo form .ami-btn { width: 42px; min-height: 42px; } .ami-convo__status > button { min-height: 36px; } }
`;
