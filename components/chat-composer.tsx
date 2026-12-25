"use client";

import * as React from "react";

/*
 * Chat Composer: the message field of an assistant, with what the message goes to: a model,
 * a folder and the connected apps. Self-contained; MIT, amami-ui.
 */

export type ChatModel = { id: string; name: string; description?: string; icon?: React.ReactNode };
export type ChatApp = { id: string; name: string; logo?: React.ReactNode };

export type ChatComposerProps = {
  placeholder?: string;
  /** The first one is selected */
  models?: ChatModel[];
  onModelChange?: (model: ChatModel) => void;
  /** Send was pressed. `model` is the id of the picked model. */
  onSend?: (message: string, details: { model: string }) => void;
  /** Shows the plus button; open your own picker here */
  onAttach?: () => void;
  /** Shows "Ask for full access". Return a promise: resolved means granted, rejected means refused. */
  onRequestApproval?: () => void | Promise<unknown>;
  folders?: string[];
  /** The folder to start in */
  folder?: string;
  /** null when the picked folder is picked again to leave it */
  onFolderChange?: (folder: string | null) => void;
  apps?: ChatApp[];
  /** Ids of the apps that are connected to start with */
  connectedApps?: string[];
  onAppsChange?: (connected: string[]) => void;
  className?: string;
};

/* amami:shared core mark motion panel icon dictation */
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

type HeardWords = ArrayLike<{ transcript: string }> & { isFinal?: boolean };
type Recognizer = {
  lang: string; continuous: boolean; interimResults: boolean; start: () => void; stop: () => void; abort: () => void;
  onresult: ((e: { results: ArrayLike<HeardWords> }) => void) | null; onerror: ((e: { error: string }) => void) | null; onend: (() => void) | null;
};

/** Puts a space between typed and spoken text where one is missing. */
const joinHeard = (typed: string, heard: string) => (typed && !/\s$/.test(typed) ? `${typed} ${heard}` : typed + heard);

/**
 * Speech to text where the browser has it; `ready` stays false everywhere else.
 * `onHeard` gets everything heard so far and how much of its end may still change.
 * `onDone` runs when listening ended by itself or by `stop`, not after `cancel` or an error.
 */
function useDictation({ continuous = false, onHeard, onDone }: { continuous?: boolean; onHeard: (heard: string, unsure: number) => void; onDone?: () => void }) {
  const [ready, setReady] = React.useState(false);
  const [on, setOn] = React.useState(false);
  const [error, setError] = React.useState("");
  const current = React.useRef<Recognizer | null>(null);
  const handlers = React.useRef({ onHeard, onDone });
  React.useEffect(() => { handlers.current = { onHeard, onDone }; });
  const find = () => {
    const w = window as unknown as Record<string, (new () => Recognizer) | undefined>;
    return w.SpeechRecognition ?? w.webkitSpeechRecognition;
  };
  const drop = () => {
    const r = current.current;
    current.current = null;
    if (r) { r.onresult = r.onerror = r.onend = null; r.abort(); }
  };
  React.useEffect(() => { setReady(!!find()); return drop; }, []);
  const start = () => {
    const Recognition = find();
    if (!Recognition || current.current) return;
    const r = new Recognition();
    let failed = false;
    r.lang = document.documentElement.lang || navigator.language;
    r.continuous = continuous;
    r.interimResults = true;
    r.onresult = (e) => {
      const parts = Array.from(e.results);
      const text = (list: HeardWords[]) => list.map((p) => p[0].transcript).join("");
      handlers.current.onHeard(text(parts), text(parts.filter((p) => !p.isFinal)).length);
    };
    r.onerror = (e) => {
      failed = true;
      if (e.error === "not-allowed" || e.error === "service-not-allowed") setError("The microphone is blocked. Allow it in your browser.");
      else if (e.error === "no-speech") setError("Nothing was heard. Try again or type.");
      else if (e.error !== "aborted") setError("Dictation stopped working. Try again or type.");
    };
    r.onend = () => { current.current = null; setOn(false); if (!failed) handlers.current.onDone?.(); };
    current.current = r;
    setError("");
    try { r.start(); setOn(true); } catch { drop(); setError("Dictation could not start. Try again or type."); }
  };
  return { ready, on, error, start, stop: () => current.current?.stop(), cancel: () => { drop(); setOn(false); } };
}
/* amami:end */

type Item = { id: string; name: string; description?: string; icon?: React.ReactNode };
const initial = (name: string) => <span className="ami-composer__initial" aria-hidden="true">{[...name.trim()][0]?.toUpperCase() ?? "?"}</span>;

/** A button with a list. One pick closes it; `many` keeps it open and toggles. */
function Menu({ name, children, items, picked, many = false, onPick, root }: {
  name: string; children: React.ReactNode; items: Item[]; picked: string[]; many?: boolean;
  onPick: (id: string) => void; root: React.RefObject<HTMLElement | null>;
}) {
  const id = React.useId();
  const button = React.useRef<HTMLButtonElement>(null);
  const list = React.useRef<HTMLDivElement>(null);
  const [place, setPlace] = React.useState<React.CSSProperties | null>(null);
  const [at, setAt] = React.useState(0);
  const typed = React.useRef({ text: "", when: 0 });
  const glide = React.useRef<HTMLElement>(null);
  const open = place !== null;

  React.useEffect(() => { if (open) list.current?.focus({ preventScroll: true }); }, [open]);
  React.useEffect(() => { if (open) document.getElementById(`${id}-${at}`)?.scrollIntoView?.({ block: "nearest" }); }, [open, at, id]);

  // One highlight that slides from row to row
  React.useLayoutEffect(() => {
    const row = document.getElementById(`${id}-${at}`);
    if (!open || !row || !glide.current) return;
    glide.current.style.height = `${row.offsetHeight}px`;
    glide.current.style.transform = `translateY(${row.offsetTop}px)`;
  }, [open, at, id]);

  const show = () => {
    const box = root.current!.getBoundingClientRect();
    const b = button.current!.getBoundingClientRect();
    const width = Math.min(260, box.width);
    const up = window.innerHeight - b.bottom < 290 && b.top > window.innerHeight - b.bottom;
    setAt(Math.max(0, items.findIndex((i) => i.id === picked[0])));
    setPlace({
      width, left: Math.max(0, Math.min(b.left - box.left, box.width - width)),
      ...(up ? { bottom: box.bottom - b.top + 6, transformOrigin: "bottom left" } : { top: b.bottom - box.top + 6, transformOrigin: "top left" }),
    });
  };
  const close = (back = true) => { setPlace(null); if (back) button.current?.focus(); };
  const pick = (i: number) => {
    if (!items[i]) return;
    setAt(i);
    onPick(items[i].id);
    if (!many) close();
  };
  const onKeyDown = (e: React.KeyboardEvent) => {
    const to = { ArrowDown: (at + 1) % items.length, ArrowUp: (at - 1 + items.length) % items.length, Home: 0, End: items.length - 1 }[e.key];
    if (e.key === "Tab") return close();
    if (to !== undefined) setAt(to);
    else if (e.key === "Enter" || e.key === " ") pick(at);
    else if (e.key === "Escape") { e.stopPropagation(); close(); }
    else if (e.key.length === 1 && !e.metaKey && !e.ctrlKey) {
      const now = Date.now();
      typed.current = { text: (now - typed.current.when < 700 ? typed.current.text : "") + e.key.toLowerCase(), when: now };
      const hit = items.findIndex((i) => i.name.toLowerCase().startsWith(typed.current.text));
      if (hit >= 0) setAt(hit);
    } else return;
    e.preventDefault();
  };

  return (
    <>
      <button
        ref={button} type="button" className="ami-btn ami-composer__pick" data-kind="quiet" aria-haspopup={many ? "menu" : "listbox"} aria-expanded={open}
        onPointerDown={(e) => { if (open) e.preventDefault(); }} onClick={() => (open ? close() : show())}
        onKeyDown={(e) => { if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); show(); } }}
      >
        {children}<Icon name="down" size={12} />
      </button>
      {place && (
        <div
          ref={list} role={many ? "menu" : "listbox"} aria-label={name} tabIndex={-1} aria-activedescendant={`${id}-${at}`}
          className="ami-pop ami-composer__list" style={place} onKeyDown={onKeyDown} onBlur={() => close(false)}
        >
          <i ref={glide} aria-hidden="true" />
          {items.map((item, i) => {
            const on = picked.includes(item.id);
            return (
              <div
                key={item.id} id={`${id}-${i}`} role={many ? "menuitemcheckbox" : "option"} data-at={i === at || undefined}
                {...(many ? { "aria-checked": on } : { "aria-selected": on })}
                onPointerMove={() => { if (at !== i) setAt(i); }} onClick={() => pick(i)}
              >
                {item.icon}
                <span><span title={item.name}>{item.name}</span>{item.description && <small>{item.description}</small>}</span>
                {on && <span className="ami-composer__check ami-pop-in"><Icon name="check" size={14} /></span>}
              </div>
            );
          })}
        </div>
      )}
    </>
  );
}

const AUTO: ChatModel[] = [{ id: "auto", name: "Auto" }];

export function ChatComposer({
  placeholder = "Ask for something", models = AUTO, onModelChange, onSend, onAttach, onRequestApproval,
  folders = [], folder, onFolderChange, apps = [], connectedApps = [], onAppsChange, className,
}: ChatComposerProps) {
  const root = React.useRef<HTMLElement>(null);
  const field = React.useRef<HTMLTextAreaElement>(null);
  const before = React.useRef("");
  const alive = React.useRef(true);
  const [text, setText] = React.useState("");
  const [modelId, setModelId] = React.useState(models[0]?.id);
  const [place, setPlace] = React.useState<string | null>(folder ?? null);
  const [linked, setLinked] = React.useState(connectedApps);
  const [access, setAccess] = React.useState<"ask" | "asking" | "full" | "refused">("ask");
  const [said, setSaid] = React.useState("");
  const [unsure, setUnsure] = React.useState(0);
  const mirror = React.useRef<HTMLDivElement>(null);
  const voice = useDictation({ continuous: true, onHeard: (heard, open) => { setText(joinHeard(before.current, heard)); setUnsure(open); } });
  const model = models.find((m) => m.id === modelId) ?? models[0];
  const ready = text.trim().length > 0;

  React.useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  React.useLayoutEffect(() => {
    const el = field.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 220)}px`;
    if (voice.on) el.scrollTop = el.scrollHeight;
    if (mirror.current) mirror.current.scrollTop = el.scrollTop;
  }, [text, voice.on]);

  const send = () => {
    if (!ready) return;
    voice.cancel();
    onSend?.(text.trim(), { model: model?.id ?? "auto" });
    setText("");
    field.current?.focus();
  };
  const dictate = () => {
    if (voice.on) return voice.stop();
    before.current = text;
    setUnsure(0);
    voice.start();
  };
  const request = async () => {
    setAccess("asking");
    try {
      await onRequestApproval?.();
      if (alive.current) setAccess("full");
    } catch {
      if (alive.current) setAccess("refused");
    }
  };
  const on = apps.filter((a) => linked.includes(a.id));

  return (
    <section
      ref={root} className={cx("ami ami-composer", className)} aria-label="Message"
      onKeyDown={(e) => {
        if (e.key !== "Escape" || !voice.on) return;
        e.preventDefault();
        voice.cancel();
        setText(before.current);
        field.current?.focus();
      }}
    >
      <Base />
      <PanelStyle />
      <MotionStyle />
      <style href="ami-composer-1" precedence="ami">{css}</style>
      <form
        className="ami-panel" onSubmit={(e) => { e.preventDefault(); send(); }}
        onClick={(e) => { if (!(e.target as Element).closest("button, [role=listbox], [role=menu]")) field.current?.focus(); }}
      >
        <div className="ami-composer__field" data-heard={voice.on || undefined}>
        {/* Heard words are muted until the recognizer is sure of them */}
        {voice.on && (
          <div ref={mirror} aria-hidden="true" dir="auto">
            {text.slice(0, text.length - unsure)}
            {(text.slice(text.length - unsure).match(/^\s+|\S+\s*/g) ?? []).map((w, i) => <span key={`${text.length - unsure}-${i}`} className="ami-swap">{w}</span>)}
          </div>
        )}
        <textarea
          ref={field} rows={2} dir="auto" value={text} readOnly={voice.on} aria-label="Message" placeholder={voice.on ? "Listening" : placeholder}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            // 229 covers Safari, which ends the composition before this event
            if (e.key !== "Enter" || e.shiftKey || e.nativeEvent.isComposing || e.keyCode === 229) return;
            e.preventDefault();
            send();
          }}
        />
        </div>
        <div className="ami-composer__bar">
          {onAttach && <button type="button" className="ami-btn ami-composer__icon" data-kind="quiet" aria-label="Attach a file" onClick={onAttach}><Icon name="clip" /></button>}
          {models.length > 1 && model && (
            <Menu name="Model" root={root} items={models} picked={[model.id]} onPick={(id) => { const m = models.find((x) => x.id === id)!; setModelId(id); setSaid(`Model: ${m.name}`); onModelChange?.(m); }}>
              {model.icon}<span className="ami-sr">Model: </span><span key={model.id} className="ami-swap">{model.name}</span>
            </Menu>
          )}
          <div className="ami-composer__end">
            {voice.on && <span className="ami-composer__trace" aria-hidden="true"><i /></span>}
            {voice.ready && (
              <button type="button" className="ami-btn ami-composer__icon" data-kind="quiet" data-on={voice.on || undefined} aria-pressed={voice.on} aria-label="Dictate" onClick={dictate}>
                <Icon name="mic" />
              </button>
            )}
            <button type="submit" className="ami-btn" data-kind="primary" disabled={!ready}>Send</button>
          </div>
        </div>
        {(folders.length > 0 || apps.length > 0 || onRequestApproval) && (
          <div className="ami-composer__scope">
            {folders.length > 0 && (
              <Menu
                name="Folder" root={root} items={folders.map((f) => ({ id: f, name: f }))} picked={place ? [place] : []}
                onPick={(f) => { const next = f === place ? null : f; setPlace(next); setSaid(next ? `Working in ${next}` : "No folder"); onFolderChange?.(next); }}
              >
                <Icon name="folder" size={14} />{place ? <><span className="ami-sr">Folder: </span><span key={place} className="ami-swap" title={place}>{place}</span></> : <span>Choose a folder</span>}
              </Menu>
            )}
            {apps.length > 0 && (
              <Menu
                name="Apps" many root={root} items={apps.map((a) => ({ id: a.id, name: a.name, icon: a.logo ?? initial(a.name) }))} picked={linked}
                onPick={(id) => {
                  const next = linked.includes(id) ? linked.filter((x) => x !== id) : [...linked, id];
                  setLinked(next);
                  setSaid(`${apps.find((a) => a.id === id)?.name} ${next.includes(id) ? "connected" : "disconnected"}`);
                  onAppsChange?.(next);
                }}
              >
                <Icon name="link" size={14} /><span>{on.length ? `${on[0].name}${on.length > 1 ? ` and ${on.length - 1} more` : ""}` : "Connect apps"}</span>
              </Menu>
            )}
            {onRequestApproval && (
              access === "full"
                ? <span className="ami-composer__access ami-swap"><Mark state="done" />Full access</span>
                : (
                  <button type="button" className="ami-btn ami-composer__ask" data-kind="quiet" aria-disabled={access === "asking"} aria-busy={access === "asking"} onClick={() => { if (access !== "asking") void request(); }}>
                    {access === "asking" ? <><Mark state="running" /><span className="ami-shimmer">Waiting for approval</span></> : access === "refused" ? <span className="ami-swap">Refused, ask again</span> : <><Icon name="lock" size={14} />Ask for full access</>}
                  </button>
                )
            )}
          </div>
        )}
      </form>
      {voice.error && <p className="ami-composer__error">{voice.error}</p>}
      <span role="status" className="ami-sr">
        {voice.on ? "Listening. Escape discards it." : voice.error || (access === "asking" ? "Waiting for approval" : access === "full" ? "Full access granted" : access === "refused" ? "Full access refused" : said)}
      </span>
    </section>
  );
}

const css = `
.ami-composer { container-type: inline-size; position: relative; width: 100%; max-width: 680px; }
.ami-composer .ami-panel { cursor: text; }
.ami-composer .ami-panel:hover { border-color: var(--strong); }
.ami-composer .ami-panel:has(textarea:focus-visible) { border-color: var(--accent); box-shadow: 0 0 0 1px var(--accent); }
.ami-composer :is(textarea, .ami-composer__list):focus-visible { outline: none; }
.ami-composer__field { position: relative; }
.ami-composer__field > div { position: absolute; inset: 0; padding: 14px 16px 6px; overflow: hidden; font-size: 15px; line-height: 1.6; white-space: pre-wrap; overflow-wrap: break-word; pointer-events: none; }
.ami-composer__field > div > span { color: var(--muted); }
.ami-composer__field[data-heard] textarea { color: transparent; }
.ami-composer textarea { display: block; width: 100%; padding: 14px 16px 6px; border: 0; background: none; resize: none; font-size: 15px; line-height: 1.6; }
.ami-composer textarea::placeholder { color: var(--muted); opacity: 1; }
.ami-composer__bar, .ami-composer__scope { display: flex; flex-wrap: wrap; align-items: center; gap: 4px; padding: 6px 8px 8px; }
.ami-composer__end { display: flex; gap: 6px; margin-left: auto; }
.ami-composer__trace { align-self: center; width: 84px; height: 4px; overflow: hidden; }
.ami-composer__trace i { display: block; width: calc(100% + 8px); height: 100%; background: radial-gradient(circle, var(--accent) 1.3px, transparent 1.8px) 0 50% / 8px 4px; animation: ami-composer-trace 700ms linear infinite; }
.ami-composer__scope { padding: 5px 8px; border-top: 1px solid var(--line); background: var(--bg); }
.ami-composer__icon { width: 32px; padding: 0; }
.ami-composer__icon[data-on] { border-color: var(--accent); color: var(--accent); }
.ami-composer__pick { min-width: 0; max-width: 100%; padding: 0 8px; font-weight: 400; }
.ami-composer__pick > span:not(.ami-sr) { min-width: 0; max-width: 190px; overflow: hidden; text-overflow: ellipsis; }
.ami-composer__pick > .ami-icon:last-child { color: var(--muted); }
.ami-composer__pick[aria-expanded="true"] { background: var(--fill); }
.ami-composer__ask { margin-left: auto; padding: 0 8px; font-weight: 400; }
.ami-composer__ask[aria-disabled="true"] { opacity: 1; color: var(--muted); }
.ami-composer__access { display: inline-flex; align-items: center; gap: 6px; min-height: 32px; margin-left: auto; padding: 0 8px; }
.ami-composer__list { position: absolute; z-index: 20; max-height: 280px; padding: 4px; overflow-y: auto; cursor: default; animation: ami-composer-open 220ms var(--ease) backwards; }
.ami-composer__list > i { position: absolute; top: 0; left: 4px; right: 4px; border-radius: 8px; background: var(--fill); transition: transform 180ms var(--ease), height 180ms var(--ease); }
@keyframes ami-composer-open { from { opacity: 0; transform: scale(0.88); } }
@keyframes ami-composer-trace { to { transform: translateX(-8px); } }
.ami-composer__list > div { position: relative; display: flex; align-items: center; gap: 9px; min-height: 34px; padding: 6px 10px; border-radius: 8px; cursor: pointer; }
.ami-composer__list > div > span:not(.ami-composer__initial, .ami-composer__check) { flex: 1; min-width: 0; }
.ami-composer__list > div > span > span { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ami-composer__list small { display: block; color: var(--muted); font-size: 12px; }
.ami-composer__initial { display: grid; place-items: center; flex: none; width: 20px; height: 20px; border: 1px solid var(--line); border-radius: 5px; background: var(--surface); font-size: 12px; font-weight: 500; }
.ami-composer__error { margin-top: 8px; color: var(--bad); }
@container (max-width: 480px) { .ami-composer__trace { width: 40px; } .ami-composer :is(.ami-composer__ask, .ami-composer__access) { margin-left: 0; } }
@media (pointer: coarse) { .ami-composer :is(textarea, .ami-composer__field > div) { font-size: 16px; } .ami-composer__icon { width: 40px; } .ami-composer__list > div { min-height: 44px; } }
`;
