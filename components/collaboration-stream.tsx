"use client";

import * as React from "react";

/*
 * Collaboration Stream: what the agents of a run say to each other, who each message is for,
 * and which question waits for you. You can answer from below. Self-contained; MIT, amami-ui.
 */

export type StreamAgent = { id: string; name: string; model?: string; avatar?: React.ReactNode };
export type StreamKind = "ask" | "reply" | "handoff" | "share" | "question" | "spawn";
export type StreamAttachment = {
  label: string;
  kind?: "file" | "folder" | "table" | "link";
  /** Opens under the message */
  preview?: React.ReactNode;
  meta?: string;
};
export type StreamDetails = { facts?: { label: string; value: string }[]; items?: string[] };

export type StreamMessage = {
  id: string;
  /** An agent's id or "you" */
  from: string;
  /** An agent's id, "you" or "all" */
  to: string;
  kind: StreamKind;
  text: string;
  at?: string;
  /** The message it answers */
  replyTo?: string;
  /** Still being written */
  typing?: boolean;
  attachments?: StreamAttachment[];
  details?: StreamDetails;
};

export type CollaborationStreamProps = {
  agents: StreamAgent[];
  /** In the order they were sent */
  messages: StreamMessage[];
  /** What the run is about */
  task?: string;
  /** The run is still going */
  live?: boolean;
  selected?: string | null;
  onSelectedChange?: (id: string | null) => void;
  /** Shows only this agent's messages */
  focusAgent?: string | null;
  onFocusAgentChange?: (id: string | null) => void;
  /** Shows the composer. You add the message yourself. */
  onSend?: (message: { text: string; to: string[]; replyTo?: string }) => void;
  placeholder?: string;
  /** Names that get a mark in the text */
  logos?: Record<string, React.ReactNode>;
  /** px before the messages scroll */
  maxHeight?: number;
  title?: string;
  className?: string;
};

/* amami:shared core mark controlled series pick panel icon motion seen */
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

// Six colours for telling things apart (agents, models, series). Fixed order, checked for
// colour-blind separation in both themes. Fills and lines only: text stays in --ink or --muted.
const seriesCss = `
.ami { --c1: #0070f3; --c2: #008573; --c3: #d98200; --c4: #eb367f; --c5: #7928ca; --c6: #5f8f00; --c0: #8f8f8f; }
:is(.dark, [data-theme="dark"]) .ami { --c1: #3291ff; --c2: #0f9482; --c3: #d98a1a; --c4: #eb367f; --c5: #9d5bd2; --c6: #7da32b; --c0: #7d7d7d; }
`;

function SeriesStyle() {
  return <style href="ami-series-2" precedence="ami-base">{seriesCss}</style>;
}

/** Colour for the i-th thing; a seventh and later share the neutral "other". */
const series = (i: number) => `var(--c${i >= 0 && i < 6 ? i + 1 : 0})`;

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
/* amami:end */

const TAGS: Partial<Record<StreamKind, string>> = { handoff: "Handoff", question: "Question" };
const quote = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
/** Any word of the name begins with what was typed. */
const starts = (name: string, typed: string) => ` ${name}`.toLowerCase().includes(` ${typed.toLowerCase()}`);
const attachmentKind = (a: StreamAttachment) => a.kind ?? (a.label.endsWith("/") ? "folder" : "file");

export function CollaborationStream({
  agents, messages, task, live = false, selected, onSelectedChange, focusAgent, onFocusAgentChange, onSend,
  placeholder = "Message the agents", logos = {}, maxHeight = 520, title = "Agent chat", className,
}: CollaborationStreamProps) {
  const id = React.useId();
  const root = React.useRef<HTMLElement>(null);
  useSeen(root);
  // Messages that were there come up one after another, later ones as they arrive
  const [early] = React.useState(() => new Map(messages.map((m, i) => [m.id, i])));
  const [flash, setFlash] = React.useState<string | null>(null);
  const stream = React.useRef<HTMLDivElement>(null);
  const field = React.useRef<HTMLTextAreaElement>(null);
  const [picked, setPicked] = useControlled<string | null>(selected, null, onSelectedChange);
  const [agent, setAgent] = useControlled<string | null>(focusAgent, null, onFocusAgentChange);
  const [active, setActive] = React.useState<string | null>(null);
  const [preview, setPreview] = React.useState<string | null>(null);
  const [text, setText] = React.useState("");
  const [answering, setAnswering] = React.useState<string | null>(null);
  // The open @ menu: where the @ sits and what was typed after it
  const [menu, setMenu] = React.useState<{ at: number; query: string } | null>(null);
  const [option, setOption] = React.useState(0);

  const nameOf = (who: string) => (who === "you" ? "You" : who === "all" ? "everyone" : agents.find((a) => a.id === who)?.name ?? who);
  const dye = (who: string) => (who === "you" ? "var(--ink)" : series(agents.findIndex((a) => a.id === who)));
  const waits = (m: StreamMessage) => m.kind === "question" && m.to === "you" && !messages.some((r) => r.from === "you" && r.replyTo === m.id);
  const shown = agent === null ? messages : messages.filter((m) => m.from === agent || m.to === agent || m.to === "all");
  const entry = shown.some((m) => m.id === active) ? active : shown[shown.length - 1]?.id;
  const need = messages.filter(waits).length;
  const target = messages.find((m) => m.id === answering);
  const choices = menu ? agents.filter((a) => starts(a.name, menu.query)) : [];

  const atEnd = React.useRef(true);
  const lastId = shown[shown.length - 1]?.id;
  React.useEffect(() => {
    if (atEnd.current && stream.current) stream.current.scrollTop = stream.current.scrollHeight;
  }, [lastId, shown.length]);

  const names = [...agents.map((a) => `@${a.name}`), ...Object.keys(logos)].filter((n) => n.length > 1).sort((a, b) => b.length - a.length);
  const split = names.length ? new RegExp(`(${names.map(quote).join("|")})`, "g") : null;
  const rich = (value: string) => (split ? value.split(split) : [value]).map((part, i) =>
    part in logos ? <span key={i} className="ami-talk__brand"><i aria-hidden="true">{logos[part]}</i>{part}</span>
    : i % 2 ? <b key={i}>{part}</b> : part);

  const focus = (next?: string, softly = false) => {
    if (!next) return;
    setActive(next);
    const el = document.getElementById(`${id}-${next}`);
    el?.focus({ preventScroll: softly });
    const still = !softly || !window.matchMedia || window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el?.scrollIntoView?.({ block: "nearest", behavior: still ? "auto" : "smooth" });
  };
  const jump = (to: string) => { if (!shown.some((m) => m.id === to)) setAgent(null); setFlash(null); requestAnimationFrame(() => { focus(to, true); setFlash(to); }); };
  const onMessageKey = (e: React.KeyboardEvent, i: number) => {
    if (e.key === "Escape" && picked !== null) { e.preventDefault(); setPicked(null); focus(shown[i].id); return; }
    if (e.target !== e.currentTarget || e.metaKey || e.ctrlKey || e.altKey) return;
    const to = ({ ArrowDown: i + 1, ArrowUp: i - 1, Home: 0, End: shown.length - 1 } as Record<string, number>)[e.key];
    if (to !== undefined) { e.preventDefault(); focus(shown[Math.min(shown.length - 1, Math.max(0, to))].id); }
    else if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setPicked(picked === shown[i].id ? null : shown[i].id); }
  };
  const tabs = [null, ...agents.map((a) => a.id)];
  const onTabKey = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const i = tabs.indexOf(agent);
    const to = ({ ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: tabs.length - 1 } as Record<string, number>)[e.key];
    if (to === undefined || to < 0 || to >= tabs.length) return;
    e.preventDefault();
    setAgent(tabs[to]);
    (e.currentTarget.children[to] as HTMLElement).focus();
  };

  const findMenu = (value: string, caret: number) => {
    const hit = /(^|\s)@([^@\n]{0,30})$/.exec(value.slice(0, caret));
    const next = hit && agents.some((a) => starts(a.name, hit[2])) ? { at: caret - hit[2].length - 1, query: hit[2] } : null;
    setMenu(next);
    setOption(0);
  };
  const mention = (a: StreamAgent) => {
    if (!menu) return;
    const before = `${text.slice(0, menu.at)}@${a.name} `;
    setText(before + text.slice(menu.at + 1 + menu.query.length).replace(/^ /, ""));
    setMenu(null);
    requestAnimationFrame(() => { field.current?.focus(); field.current?.setSelectionRange(before.length, before.length); });
  };
  const openMenu = () => {
    if (menu) return setMenu(null);
    const caret = field.current?.selectionStart ?? text.length;
    const gap = caret && !/\s/.test(text[caret - 1]) ? " " : "";
    setText(`${text.slice(0, caret)}${gap}@${text.slice(caret)}`);
    setMenu({ at: caret + gap.length, query: "" });
    setOption(0);
    requestAnimationFrame(() => { field.current?.focus(); const c = caret + gap.length + 1; field.current?.setSelectionRange(c, c); });
  };
  const send = () => {
    const value = text.trim();
    if (!value || !onSend) return;
    // Longest names first, so "@Ann" is not found inside "@Anna"
    let rest = value;
    const named = [...agents].sort((a, b) => b.name.length - a.name.length).filter((a) => {
      const had = rest.includes(`@${a.name}`);
      rest = rest.split(`@${a.name}`).join(" ");
      return had;
    }).map((a) => a.id);
    onSend({ text: value, to: named.length ? named : target && target.from !== "you" ? [target.from] : ["all"], ...(target && { replyTo: target.id }) });
    setText("");
    setAnswering(null);
    setMenu(null);
    atEnd.current = true;
  };
  const onFieldKey = (e: React.KeyboardEvent) => {
    if (e.nativeEvent.isComposing) return;
    if (menu && choices.length) {
      const move = ({ ArrowDown: 1, ArrowUp: -1 } as Record<string, number>)[e.key];
      if (move) { e.preventDefault(); return setOption((option + move + choices.length) % choices.length); }
      if (e.key === "Enter" || e.key === "Tab") { e.preventDefault(); return mention(choices[option]); }
    }
    if (e.key === "Escape" && (menu || answering)) { e.preventDefault(); if (menu) setMenu(null); else setAnswering(null); }
    else if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); }
  };
  const answer = (m: StreamMessage) => { setAnswering(m.id); field.current?.focus(); };

  return (
    <section ref={root} className={cx("ami ami-panel ami-talk", className)} aria-label={task ? `${title}, ${task}` : title}>
      <Base />
      <SeriesStyle />
      <PanelStyle />
      <MotionStyle />
      <style href="ami-talk-1" precedence="ami">{css}</style>
      <header className="ami-head">
        <h3>{task ?? title}</h3>
        <span role="status">{need > 0 ? `${need} ${need === 1 ? "question waits" : "questions wait"} for you` : live ? "Live" : ""}</span>
      </header>
      {agents.length > 1 && (
        <div role="toolbar" aria-label="Show messages of" className="ami-talk__tabs" onKeyDown={onTabKey}>
          {tabs.map((t) => (
            <button key={t ?? ""} type="button" aria-pressed={agent === t} tabIndex={agent === t ? 0 : -1} onClick={() => setAgent(t)}>
              {t !== null && <i style={{ background: dye(t) }} />}{t === null ? "Everyone" : nameOf(t)}
            </button>
          ))}
        </div>
      )}
      <div
        ref={stream} role="log" aria-label={title} aria-live={live ? "polite" : "off"} className="ami-talk__log" data-picked={shown.some((m) => m.id === picked) || undefined} tabIndex={shown.length ? -1 : 0} style={{ maxHeight }}
        onScroll={(e) => { const el = e.currentTarget; atEnd.current = el.scrollTop + el.clientHeight >= el.scrollHeight - 24; }}
      >
        {!shown.length && <p className="ami-talk__empty">{messages.length ? "Nothing from this agent yet." : "Messages show up here once the agents start."}</p>}
        {shown.map((m, i) => {
          const from = nameOf(m.from);
          const to = nameOf(m.to).replace("You", "you");
          const before = m.replyTo !== undefined && shown[i - 1]?.id !== m.replyTo ? messages.find((x) => x.id === m.replyTo) : undefined;
          const mine = m.id === entry;
          const open = picked === m.id;
          const label = m.kind === "spawn" ? `${from} started ${to}` : `${from} to ${to}`;
          return (
            <article
              key={m.id} id={`${id}-${m.id}`} tabIndex={mine ? 0 : -1} aria-current={open || undefined} data-kind={m.kind} data-asks={waits(m) || undefined}
              className="ami-in" style={{ "--i": Math.min(10, early.get(m.id) ?? 0) * 1.5 } as React.CSSProperties} data-flash={flash === m.id || undefined}
              aria-label={[label, m.at, waits(m) ? "needs you" : TAGS[m.kind], m.typing ? "writing" : m.text].filter(Boolean).join(", ")}
              onFocus={() => setActive(m.id)} onKeyDown={(e) => onMessageKey(e, i)}
              onClick={(e) => { if (!(e.target as HTMLElement).closest("button, a, .ami-talk__preview")) setPicked(open ? null : m.id); }}
            >
              <span className="ami-talk__face" data-typing={m.typing || undefined} aria-hidden="true" style={{ "--dye": dye(m.from) } as React.CSSProperties}>{agents.find((a) => a.id === m.from)?.avatar ?? [...from][0]}</span>
              <div className="ami-talk__main">
                <p className="ami-talk__who">
                  <b>{from}</b><span>{m.kind === "spawn" ? "started" : "to"} {to}</span>
                  {(waits(m) || TAGS[m.kind]) && <span className="ami-chip" data-asks={waits(m) || undefined}>{waits(m) ? "Needs you" : TAGS[m.kind]}</span>}
                  {m.at && <time>{m.at}</time>}
                </p>
                {before && <button type="button" className="ami-talk__quote" tabIndex={mine ? 0 : -1} onClick={() => jump(before.id)}><span>Answers {nameOf(before.from)}: </span>{before.text}</button>}
                {m.typing ? <p className="ami-talk__typing"><Mark state="running" /><span className="ami-shimmer">Writing</span></p> : <p className={cx("ami-talk__text", !early.has(m.id) && "ami-swap")}>{rich(m.text)}</p>}
                {!!m.attachments?.length && (
                  <div className="ami-talk__files">
                    {m.attachments.map((a, k) => {
                      const key = `${m.id}/${k}`;
                      const inside = <><Icon name={attachmentKind(a) === "table" ? "file" : (attachmentKind(a) as "file" | "folder" | "link")} size={14} /><span>{a.label}</span>{a.meta && <span>{a.meta}</span>}</>;
                      return a.preview === undefined ? <span key={k} className="ami-chip">{inside}</span>
                        : <button key={k} type="button" className="ami-chip" aria-expanded={preview === key} tabIndex={mine ? 0 : -1} onClick={() => setPreview(preview === key ? null : key)}>{inside}</button>;
                    })}
                  </div>
                )}
                {m.attachments?.map((a, k) => preview === `${m.id}/${k}` && <div key={k} className="ami-talk__preview ami-pop-in" role="region" aria-label={a.label} tabIndex={0}>{a.preview}</div>)}
                {open && m.details && (
                  <div className="ami-talk__details ami-pop-in">
                    {!!m.details.facts?.length && <dl>{m.details.facts.map((f) => <div key={f.label}><dt>{f.label}</dt><dd>{f.value}</dd></div>)}</dl>}
                    {!!m.details.items?.length && <ul>{m.details.items.map((x, k) => <li key={k}>{x}</li>)}</ul>}
                  </div>
                )}
              </div>
              {onSend && m.from !== "you" && m.kind !== "spawn" && !m.typing && (
                <button type="button" className="ami-btn ami-talk__reply" data-kind={waits(m) ? undefined : "quiet"} data-shown={waits(m) || undefined} tabIndex={mine ? 0 : -1} aria-label={`Reply to ${from}`} onClick={() => answer(m)}>Reply</button>
              )}
            </article>
          );
        })}
      </div>
      {onSend && (
        <form className="ami-talk__composer" onSubmit={(e) => { e.preventDefault(); send(); }}>
          {menu && choices.length > 0 && (
            <ul role="listbox" id={`${id}-menu`} aria-label="Agents" className="ami-pop ami-pop-in">
              {choices.map((a, i) => (
                <li key={a.id} id={`${id}-o${i}`} role="option" aria-selected={i === option} onPointerMove={() => setOption(i)} onPointerDown={(e) => { e.preventDefault(); mention(a); }}>
                  <i style={{ background: dye(a.id) }} />{a.name}{a.model && <span>{a.model}</span>}
                </li>
              ))}
            </ul>
          )}
          {target && (
            <p key={target.id} className="ami-talk__target ami-pop-in">
              <span>Answering {nameOf(target.from)}: {target.text}</span>
              <button type="button" className="ami-btn" data-kind="quiet" aria-label="Stop answering" onClick={() => { setAnswering(null); field.current?.focus(); }}><Icon name="x" size={14} /></button>
            </p>
          )}
          <div>
            <textarea
              ref={field} rows={1} className="ami-input" aria-label="Message" placeholder={placeholder} value={text}
              aria-autocomplete="list" aria-controls={menu && choices.length ? `${id}-menu` : undefined} aria-activedescendant={menu && choices.length ? `${id}-o${option}` : undefined}
              onChange={(e) => { setText(e.target.value); findMenu(e.target.value, e.target.selectionStart); }} onKeyDown={onFieldKey} onBlur={() => setMenu(null)}
            />
            {agents.length > 0 && <button type="button" className="ami-btn" aria-label="Name an agent" onPointerDown={(e) => e.preventDefault()} onClick={openMenu}>@</button>}
            <button type="submit" className="ami-btn" data-kind="primary" disabled={!text.trim()}>Send</button>
          </div>
        </form>
      )}
    </section>
  );
}

const css = `
.ami-talk { container-type: inline-size; }
.ami-talk__tabs { display: flex; gap: 2px; padding: 6px; border-bottom: 1px solid var(--line); overflow-x: auto; scrollbar-width: none; }
.ami-talk__tabs button { flex: none; display: inline-flex; align-items: center; gap: 7px; min-height: 30px; padding: 0 10px; border: 0; border-radius: 6px; background: none; color: var(--body); cursor: pointer; }
.ami-talk__tabs button:hover { background: var(--fill); }
.ami-talk__tabs button[aria-pressed="true"] { background: var(--fill); color: var(--ink); font-weight: 500; }
.ami-talk__tabs button:focus-visible { outline-offset: -2px; }
.ami-talk :is(.ami-talk__tabs, [role="option"]) i { flex: none; width: 8px; height: 8px; border-radius: 50%; }
.ami-talk__log { padding: 8px 6px; overflow-y: auto; overscroll-behavior: contain; }
.ami-talk__empty { padding: 10px; color: var(--muted); }
.ami-talk article { position: relative; display: flex; align-items: flex-start; gap: 12px; padding: 9px 10px; border-radius: 8px; cursor: default; }
.ami-talk article:hover { background: var(--bg); }
.ami-talk article[aria-current] { background: var(--fill); }
.ami-talk article:focus-visible { outline-offset: -2px; }
.ami-talk__face { flex: none; display: grid; place-items: center; width: 28px; height: 28px; border: 1px solid var(--dye); border-radius: 50%; background: color-mix(in srgb, var(--dye) 12%, var(--surface)); font-size: 12px; font-weight: 500; overflow: hidden; }
.ami-talk__face[data-typing] { animation: ami-talk-beat 1.4s ease-in-out infinite; }
@keyframes ami-talk-beat { 50% { background: color-mix(in srgb, var(--dye) 34%, var(--surface)); } }
.ami-talk article::after { content: ""; position: absolute; inset: 0; border-radius: inherit; background: color-mix(in srgb, var(--accent) 11%, transparent); opacity: 0; pointer-events: none; }
.ami-talk article[data-flash]::after { animation: ami-talk-flash 1.8s ease-out; }
@keyframes ami-talk-flash { from, 35% { opacity: 1; } }
.ami-talk__log[data-picked] article:not([aria-current]) { --ink: var(--muted); --body: var(--muted); }
.ami-talk__log :is(p, b) { transition: color 200ms; }
.ami-talk__face svg { display: block; max-width: 16px; max-height: 16px; }
.ami-talk article[data-kind="spawn"] .ami-talk__face { width: 20px; height: 20px; margin: 0 4px; font-size: 11px; }
.ami-talk__main { flex: 1; min-width: 0; }
.ami-talk__who { display: flex; flex-wrap: wrap; align-items: center; gap: 0 7px; }
.ami-talk__who b { font-weight: 500; }
.ami-talk__who > span:not(.ami-chip), .ami-talk__who time { color: var(--muted); }
.ami-talk__who time { font-size: 12px; }
.ami-talk .ami-chip[data-asks] { border-color: var(--warn); color: var(--warn); }
.ami-talk__text { max-width: 72ch; color: var(--body); white-space: pre-wrap; overflow-wrap: anywhere; }
.ami-talk__text b { color: var(--ink); font-weight: 500; }
.ami-talk__brand { display: inline-flex; align-items: center; gap: 4px; color: var(--ink); vertical-align: bottom; }
.ami-talk__brand i { display: grid; width: 14px; height: 14px; }
.ami-talk__typing { display: flex; align-items: center; gap: 7px; color: var(--muted); }
.ami-talk__quote { display: block; max-width: min(100%, 60ch); margin: 3px 0 4px; padding: 0 0 0 9px; border: 0; border-left: 2px solid var(--strong); background: none; color: var(--muted); text-align: left; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; cursor: pointer; }
.ami-talk__quote:hover { border-color: var(--ink); color: var(--ink); }
.ami-talk__files { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 6px; }
.ami-talk__files .ami-chip { min-height: 26px; }
.ami-talk__files button.ami-chip { cursor: pointer; }
.ami-talk__files button.ami-chip:is(:hover, [aria-expanded="true"]) { border-color: var(--ink); }
.ami-talk__files .ami-chip span { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ami-talk__files .ami-chip span + span { color: var(--muted); }
.ami-talk__preview, .ami-talk__details { margin-top: 8px; padding: 10px 12px; border: 1px solid var(--line); border-radius: 8px; background: var(--surface); }
.ami-talk__preview { max-height: 220px; overflow: auto; }
.ami-talk__details dl { display: grid; grid-template-columns: fit-content(45%) 1fr; gap: 2px 18px; }
.ami-talk__details dl > div { display: contents; }
.ami-talk__details dt { color: var(--muted); }
.ami-talk__details dl + ul { margin-top: 8px; }
.ami-talk__details li { position: relative; padding-left: 14px; }
.ami-talk__details li::before { content: ""; position: absolute; left: 3px; top: 9px; width: 4px; height: 4px; border-radius: 50%; background: var(--muted); }
.ami-talk .ami-talk__reply { flex: none; min-height: 28px; padding: 0 9px; }
.ami-talk__reply:not([data-shown], :focus-visible) { opacity: 0; }
.ami-talk article:is(:hover, :focus-within) .ami-talk__reply { opacity: 1; }
@media (hover: none) { .ami-talk__reply:not([data-shown]) { opacity: 1; } }
.ami-talk__composer { position: relative; padding: 10px; border-top: 1px solid var(--line); }
.ami-talk__composer > div { display: flex; align-items: flex-end; gap: 8px; }
.ami-talk__composer textarea { flex: 1; min-width: 0; max-height: 140px; field-sizing: content; resize: none; }
.ami-talk__target { display: flex; align-items: center; gap: 8px; padding: 0 0 6px 10px; color: var(--muted); }
.ami-talk__target span { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ami-talk__target .ami-btn { min-height: 26px; padding: 0 6px; }
.ami-talk__composer .ami-pop { position: absolute; z-index: 5; left: 10px; bottom: calc(100% - 4px); min-width: 220px; max-width: calc(100% - 20px); max-height: 220px; padding: 4px; overflow-y: auto; }
.ami-talk__composer [role="option"] { display: flex; align-items: center; gap: 8px; padding: 6px 10px; border-radius: 6px; cursor: pointer; }
.ami-talk__composer [role="option"][aria-selected="true"] { background: var(--fill); }
.ami-talk__composer [role="option"] span { margin-left: auto; color: var(--muted); font-size: 12px; }
@container (max-width: 480px) {
  .ami-talk article { gap: 9px; padding: 9px 6px; }
  .ami-talk__reply:not([data-shown]) { position: absolute; top: 6px; right: 6px; }
  .ami-talk article:has(> [data-shown]) { flex-wrap: wrap; }
  .ami-talk__main { flex-basis: calc(100% - 40px); }
  .ami-talk__reply[data-shown] { margin-left: 37px; }
}
`;
