"use client";

import * as React from "react";

/*
 * Voice Session: a live call with an agent. Two voices on two lanes, the pause between them
 * measured, and where the last answer's delay came from. Self-contained; MIT, amami-ui.
 */

export type VoiceStatus = "connecting" | "listening" | "thinking" | "speaking" | "ended";
export type VoiceLevels = { person?: number; agent?: number };
export type VoiceTurn = {
  id: string;
  speaker: "person" | "agent";
  text: string;
  /** Characters spoken so far; leave it out once the turn is over */
  spoken?: number;
  interrupted?: boolean;
  /** Voice to voice: from the person's last word to the agent's first */
  responseMs?: number;
  /** Where that time went */
  latency?: { label: string; ms: number }[];
};
export type VoiceSettingsSection = {
  title?: string;
  items: { id: string; label: string; icon?: React.ReactNode; checked?: boolean; onSelect?: () => void }[];
};

export type VoiceSessionProps = {
  agent: { id: string; name: string };
  title?: string;
  subtitle?: string;
  personName?: string;
  status: VoiceStatus;
  /** Oldest first */
  turns: VoiceTurn[];
  /** How loud each side is right now, 0 to 1; sampled every 90 ms */
  levels?: VoiceLevels;
  /** The seconds before the card opened, one entry per 90 ms */
  initialLevels?: VoiceLevels[];
  startedAt?: number;
  /** Voice to voice above this is over budget */
  budgetMs?: number;
  paused?: boolean;
  onPauseChange?: (paused: boolean) => void;
  /** Take over from the agent */
  onBargeIn?: () => void;
  settings?: VoiceSettingsSection[];
  showTranscript?: boolean;
  className?: string;
};

/* amami:shared core mark clock width series pick motion seen panel icon */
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

/** The element's width in px; 0 until it is measured. */
function useWidth(ref: React.RefObject<HTMLElement | null>) {
  const [width, setWidth] = React.useState(0);
  React.useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    setWidth(el.clientWidth);
    if (typeof ResizeObserver === "undefined") return;
    const watch = new ResizeObserver(() => setWidth(el.clientWidth));
    watch.observe(el);
    return () => watch.disconnect();
  }, [ref]);
  return width;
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

const WORDS: Record<VoiceStatus, string> = { connecting: "Connecting", listening: "Listening", thinking: "Thinking", speaking: "Speaking", ended: "Call ended" };
const MARK: Record<VoiceStatus, MarkState> = { connecting: "queued", listening: "running", thinking: "running", speaking: "running", ended: "done" };
const EVERY = 90;
const STEP = 6;
const LANE = 44;
type Sample = { n: number; person: number; agent: number; think?: boolean };

const loud = (n?: number) => (Number.isFinite(n) ? Math.min(1, Math.max(0, n!)) : 0);
const ms = (n: number) => `${Math.round(Math.max(0, n)).toLocaleString("en-US")} ms`;
const clockText = (t: number) => { const s = Math.max(0, Math.floor(t / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };
const median = (list: number[]) => { const s = [...list].sort((a, b) => a - b); const m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const isOver = (t: VoiceTurn) => t.interrupted || t.spoken === undefined || t.spoken >= t.text.length;

function Settings({ sections }: { sections: VoiceSettingsSection[] }) {
  const root = React.useRef<HTMLDivElement>(null);
  const button = React.useRef<HTMLButtonElement>(null);
  const [open, setOpen] = React.useState(false);
  React.useEffect(() => { if (open) root.current?.querySelector<HTMLElement>("[role^=menuitem]")?.focus(); }, [open]);
  const close = () => { button.current?.focus(); setOpen(false); };
  return (
    <div
      ref={root} className="ami-voice__settings"
      onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false); }}
      onKeyDown={(e) => {
        if (!open) return;
        const items = [...root.current!.querySelectorAll<HTMLElement>("[role^=menuitem]")];
        const at = items.indexOf(document.activeElement as HTMLElement);
        const to = { ArrowDown: (at + 1) % items.length, ArrowUp: (at - 1 + items.length) % items.length, Home: 0, End: items.length - 1 }[e.key];
        if (e.key === "Escape") { e.stopPropagation(); close(); } else if (to !== undefined) items[to]?.focus(); else return;
        e.preventDefault();
      }}
    >
      <button
        ref={button} type="button" className="ami-btn ami-voice__icon" data-kind="quiet" aria-label="Call settings" aria-haspopup="menu" aria-expanded={open}
        onPointerDown={(e) => { if (open) e.preventDefault(); }} onClick={() => (open ? close() : setOpen(true))}
      >
        <Icon name="settings" />
      </button>
      {open && (
        <div role="menu" aria-label="Call settings" className="ami-pop ami-pop-in">
          {sections.map((s, i) => (
            <div key={i} role="group" aria-label={s.title ?? "Options"}>
              {s.title && <p>{s.title}</p>}
              {s.items.map((item) => (
                <button
                  key={item.id} type="button" tabIndex={-1} onPointerMove={(e) => e.currentTarget.focus({ preventScroll: true })}
                  {...(item.checked === undefined ? { role: "menuitem" } : { role: "menuitemcheckbox", "aria-checked": item.checked })}
                  onClick={() => { item.onSelect?.(); if (item.checked === undefined) close(); }}
                >
                  {item.icon}<span>{item.label}</span>{item.checked && <Icon name="check" size={14} />}
                </button>
              ))}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function VoiceSession({
  agent, title = agent.name, subtitle, personName = "You", status, turns, levels, initialLevels = [], startedAt, budgetMs = 800,
  paused = false, onPauseChange, onBargeIn, settings = [], showTranscript = true, className,
}: VoiceSessionProps) {
  const root = React.useRef<HTMLElement>(null);
  useSeen(root);
  const lanes = React.useRef<HTMLDivElement>(null);
  const width = useWidth(lanes);
  const [samples, setSamples] = React.useState<Sample[]>(() => initialLevels.map((l, n) => ({ n, person: loud(l.person), agent: loud(l.agent) })));
  const [thought, setThought] = React.useState<number | null>(null);
  const [part, setPart] = React.useState<number | null>(null);
  const [pause, setPause] = React.useState<{ total: number; since?: number }>({ total: 0 });
  const live = status !== "ended" && status !== "connecting";
  const moving = live && !paused;
  const [seen, setSeen] = React.useState(false);
  const now = useClock(moving, status === "thinking" ? EVERY : 1000);

  const latest = React.useRef({ levels, status });
  React.useEffect(() => { latest.current = { levels, status }; });
  React.useEffect(() => {
    if (!moving) return;
    setSeen(true);
    const timer = setInterval(() => {
      const { levels: l, status: s } = latest.current;
      setSamples((old) => [...old.slice(-399), { n: (old.at(-1)?.n ?? -1) + 1, person: loud(l?.person), agent: loud(l?.agent), think: s === "thinking" }]);
    }, EVERY);
    return () => clearInterval(timer);
  }, [moving]);
  React.useEffect(() => { setThought(status === "thinking" ? Date.now() : null); }, [status]);
  // Paused time doesn't count towards the call
  React.useEffect(() => {
    if (!paused) return;
    setPause((p) => ({ ...p, since: Date.now() }));
    return () => setPause((p) => ({ total: p.total + (p.since ? Date.now() - p.since : 0) }));
  }, [paused]);

  const room = width ? Math.floor(width / STEP) : 0;
  const view = room ? samples.slice(-room) : [];
  const offset = width - view.length * STEP;
  // The newest bars are drawn on their own while they grow in; the rest are one path
  const young = moving ? 3 : 0;
  const bar = (s: Sample, i: number, side: "person" | "agent") => {
    const h = Math.max(1, s[side] * (LANE / 2 - 3));
    return `M${(offset + i * STEP + STEP / 2).toFixed(1)} ${(LANE / 2 - h).toFixed(1)}v${(h * 2).toFixed(1)}`;
  };
  const lane = (side: "person" | "agent") => {
    const cut = Math.max(0, view.length - young);
    return (
      <svg width="100%" height={LANE}>
        <g data-lane="" data-side={side}>
          <path d={view.slice(0, cut).map((s, i) => bar(s, i, side)).join("")} />
          {view.slice(cut).map((s, i) => <path key={s.n} className="ami-voice__young" d={bar(s, cut + i, side)} />)}
        </g>
      </svg>
    );
  };
  // Each sample moves the lanes one step left; they glide there until the next one arrives
  const newest = samples.at(-1)?.n;
  const board = React.useRef<HTMLDivElement>(null);
  React.useLayoutEffect(() => {
    if (!moving || !window.matchMedia || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const glides = [...board.current?.querySelectorAll("[data-lane]") ?? []].map((n) => n.animate?.([{ transform: `translateX(${STEP}px)` }, { transform: "none" }], { duration: EVERY }));
    return () => glides.forEach((g) => g?.cancel());
  }, [newest, moving]);
  const waits: { n: number; from: number; size: number }[] = [];
  view.forEach((s, i) => {
    if (!s.think) return;
    if (view[i - 1]?.think) waits.at(-1)!.size++;
    else waits.push({ n: s.n, from: i, size: 1 });
  });

  const answers = turns.filter((t) => t.speaker === "agent" && Number.isFinite(t.responseMs));
  const answer = answers.at(-1);
  const thinking = status === "thinking" && thought !== null;
  const response = thinking ? now - thought : answer?.responseMs;
  const over = response !== undefined && response > budgetMs;
  const parts = thinking ? [] : (answer?.latency ?? []).filter((p) => p.ms > 0);
  const scale = Math.max(budgetMs * 1.25, response ?? 0, 1);
  const elapsed = startedAt !== undefined && seen ? (pause.since ?? now) - startedAt - pause.total : undefined;
  const nameOf = (t: VoiceTurn) => (t.speaker === "agent" ? agent.name : personName);
  const finished = turns.findLast((t, i) => i < turns.length - 1 || status === "ended" || isOver(t));

  return (
    <section ref={root} className={cx("ami ami-voice ami-panel", className)} aria-label={`Call with ${agent.name}`}>
      <Base />
      <SeriesStyle />
      <PanelStyle />
      <MotionStyle />
      <style href="ami-voice-1" precedence="ami">{css}</style>
      <header className="ami-head">
        <h3>{title}</h3>
        {subtitle && <span className="ami-voice__sub">{subtitle}</span>}
        <div className="ami-head__end">
          <span className="ami-voice__state" role="status"><Mark state={paused && live ? "stopped" : MARK[status]} /><span key={paused && live ? "paused" : status} className="ami-swap">{paused && live ? "Paused" : WORDS[status]}</span></span>
          {settings.length > 0 && <Settings sections={settings} />}
        </div>
      </header>
      {showTranscript && (
        <dl className="ami-voice__words">
          {turns.slice(-2).map((t) => {
            const at = t.spoken === undefined ? t.text.length : Math.max(0, Math.min(t.text.length, t.spoken));
            return (
              <div key={t.id} className="ami-in">
                <dt>{nameOf(t)}</dt>
                <dd dir="auto">{t.interrupted ? t.text.slice(0, at) : [...t.text.matchAll(/\s*\S+/g)].map((w) => <span key={w.index} data-said={w.index + w[0].length <= at || undefined}>{w[0]}</span>)}{t.interrupted && <small>Interrupted</small>}</dd>
              </div>
            );
          })}
          {!turns.length && <p>{status === "ended" ? "Nothing was said." : "What you both say will appear here."}</p>}
        </dl>
      )}
      <div ref={board} className="ami-voice__lanes" aria-hidden="true">
        <span>{personName}</span>
        <div ref={lanes}>{lane("person")}</div>
        <span>Pause</span>
        <div className="ami-voice__waits"><div data-lane="">
          {waits.map((w) => (
            <span key={w.n} data-over={w.size * EVERY > budgetMs || undefined} style={{ left: offset + w.from * STEP, width: w.size * STEP }}>
              {w.size * STEP >= 28 && `${((w.size * EVERY) / 1000).toFixed(1)}s`}
            </span>
          ))}
        </div></div>
        <span>{agent.name}</span>
        <div className="ami-voice__agent" data-thinking={(moving && thinking) || undefined}>{lane("agent")}</div>
      </div>
      <div className="ami-voice__delay">
        <div>
          <p>{thinking ? "Waiting for the answer" : "Time to answer"}</p>
          <p key={thinking ? "count" : answer?.id} className="ami-voice__big ami-swap" data-over={over || undefined} suppressHydrationWarning>{response === undefined ? "None yet" : ms(response)}</p>
          <p>{over ? `${ms(response - budgetMs)} over the budget` : `Budget ${ms(budgetMs)}`}{answers.length > 1 && `, median ${ms(median(answers.map((t) => t.responseMs!)))}`}</p>
        </div>
        <div>
          <div
            className="ami-voice__bar" role="img"
            aria-label={parts.length ? `The last answer took ${ms(response ?? 0)}: ${parts.map((p) => `${p.label} ${ms(p.ms)}`).join(", ")}. The budget is ${ms(budgetMs)}.` : `The budget is ${ms(budgetMs)}.`}
          >
            {parts.length
              ? parts.map((p, i) => <i key={`${answer?.id}-${i}`} className="ami-grow-x" data-dim={(part !== null && part !== i) || undefined} style={{ "--i": i * 4, width: `${(p.ms / Math.max(scale, parts.reduce((n, x) => n + x.ms, 0))) * 100}%`, background: series(i) } as React.CSSProperties} />)
              : response !== undefined && <i style={{ width: `${(response / scale) * 100}%`, background: "var(--accent)" }} />}
            <b style={{ left: `${(budgetMs / Math.max(scale, parts.reduce((n, x) => n + x.ms, 0))) * 100}%` }} />
          </div>
          <ul>
            {parts.map((p, i) => <li key={`${answer?.id}-${i}`} className="ami-in" style={{ "--i": i * 2 } as React.CSSProperties} onPointerEnter={() => setPart(i)} onPointerLeave={() => setPart(null)}><i style={{ background: series(i) }} />{p.label}<span>{ms(p.ms)}</span></li>)}
          </ul>
        </div>
      </div>
      <footer>
        <span>{elapsed !== undefined && <><span className="ami-sr">Call time </span><span suppressHydrationWarning>{clockText(elapsed)}</span></>}</span>
        {onPauseChange && status !== "ended" && <button type="button" className="ami-btn" onClick={() => onPauseChange(!paused)}>{paused ? "Resume" : "Pause"}</button>}
        {onBargeIn && status !== "ended" && <button type="button" className="ami-btn" data-kind="primary" aria-disabled={paused || (status !== "speaking" && status !== "thinking")} onClick={() => { if (!paused && (status === "speaking" || status === "thinking")) onBargeIn(); }}>Interrupt</button>}
      </footer>
      <span aria-live="polite" className="ami-sr">{finished && `${nameOf(finished)}: ${finished.text.slice(0, finished.interrupted ? finished.spoken : undefined)}`}</span>
    </section>
  );
}

const css = `
.ami-voice { container-type: inline-size; max-width: 680px; overflow: visible; }
.ami-voice__sub { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ami-voice__state { display: inline-flex; align-items: center; gap: 7px; min-height: 32px; padding-right: 6px; font-weight: 500; }
.ami-voice__settings { position: relative; }
.ami-voice__icon { width: 32px; padding: 0; }
.ami-voice__settings .ami-pop { position: absolute; z-index: 20; top: calc(100% + 6px); right: 0; width: 220px; padding: 4px; }
.ami-voice__settings [role="group"] + [role="group"] { margin-top: 4px; padding-top: 4px; border-top: 1px solid var(--line); }
.ami-voice__settings p { padding: 6px 10px 4px; color: var(--muted); font-size: 12px; }
.ami-voice__settings [role^="menuitem"] { display: flex; align-items: center; gap: 8px; width: 100%; min-height: 34px; padding: 4px 10px; border: 0; border-radius: 8px; background: none; text-align: left; cursor: pointer; }
.ami-voice__settings [role^="menuitem"]:focus { outline-offset: -2px; background: var(--fill); }
.ami-voice__settings [role^="menuitem"] > span { flex: 1; }
.ami-voice__words { display: grid; align-content: start; gap: 12px; min-height: 148px; padding: 16px; }
.ami-voice__words > div { display: grid; grid-template-columns: 72px minmax(0, 1fr); gap: 12px; font-size: 15px; line-height: 1.6; }
.ami-voice__words dt, .ami-voice__words > p { overflow: hidden; color: var(--muted); font-size: 14px; line-height: 24px; text-overflow: ellipsis; }
.ami-voice__words dd { max-width: 62ch; overflow-wrap: anywhere; }
.ami-voice__words dd > span { color: var(--muted); transition: color 260ms; }
.ami-voice__words dd > span[data-said] { color: var(--ink); }
.ami-voice__words small { margin-left: 8px; color: var(--muted); font-size: 12px; }
.ami-voice__lanes { display: grid; grid-template-columns: 72px minmax(0, 1fr); align-items: center; gap: 0 12px; padding: 8px 16px; border-top: 1px solid var(--line); background: var(--bg); }
.ami-voice__lanes > span { overflow: hidden; color: var(--muted); font-size: 12px; text-overflow: ellipsis; white-space: nowrap; }
.ami-voice__lanes > div { min-width: 0; overflow: hidden; }
.ami-voice__lanes svg { display: block; }
.ami-voice__lanes path { fill: none; stroke: var(--ink); stroke-width: 2.5; stroke-linecap: round; }
.ami-voice__lanes [data-side="agent"] path { stroke: var(--accent); }
.ami-voice__lanes .ami-voice__young { transform-box: fill-box; transform-origin: center; animation: ami-voice-bar 260ms var(--ease) backwards; }
.ami-voice__agent { position: relative; }
.ami-voice__agent[data-thinking]::after { content: ""; position: absolute; top: calc(50% - 1px); left: 0; width: 34%; height: 2px; background: linear-gradient(90deg, transparent, var(--accent), transparent); animation: ami-voice-think 1.1s linear infinite; }
@keyframes ami-voice-bar { from { transform: scaleY(0); } }
@keyframes ami-voice-think { from { transform: translateX(-100%); } to { transform: translateX(300%); } }
.ami-voice__lanes .ami-voice__waits { position: relative; height: 22px; border-block: 1px solid var(--line); }
.ami-voice__waits > div { position: absolute; inset: 0; }
.ami-voice__waits span { position: absolute; top: 2px; display: grid; place-items: center; height: 16px; border-inline: 1px solid var(--strong); background: var(--fill); font-size: 12px; line-height: 1; white-space: nowrap; }
.ami-voice__waits span[data-over] { border-color: var(--bad); color: var(--bad); }
.ami-voice__delay { display: grid; grid-template-columns: 200px minmax(0, 1fr); align-items: start; gap: 12px 24px; padding: 16px; border-top: 1px solid var(--line); }
.ami-voice__delay p { color: var(--muted); font-size: 12px; }
.ami-voice__delay .ami-voice__big { margin: 2px 0; color: var(--ink); font-size: 28px; font-weight: 600; line-height: 1.2; letter-spacing: -0.04em; }
.ami-voice__delay .ami-voice__big[data-over] { color: var(--bad); }
.ami-voice__bar { position: relative; display: flex; height: 12px; margin-top: 6px; border-radius: 3px; background: var(--fill); }
.ami-voice__bar i { min-width: 2px; border-right: 2px solid var(--surface); transition: opacity 160ms; }
.ami-voice__bar i[data-dim] { opacity: 0.22; }
.ami-voice__bar b { position: absolute; top: -4px; bottom: -4px; width: 2px; margin-left: -1px; background: var(--ink); }
.ami-voice__delay ul { display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: 4px 20px; min-height: 44px; margin-top: 12px; font-size: 12px; }
.ami-voice__delay li { display: flex; align-items: center; gap: 7px; }
.ami-voice__delay li i { width: 8px; height: 8px; border-radius: 2px; }
.ami-voice__delay li span { margin-left: auto; color: var(--muted); }
.ami-voice footer { display: flex; align-items: center; gap: 8px; padding: 8px 10px 8px 16px; border-top: 1px solid var(--line); }
.ami-voice footer > span { margin-right: auto; color: var(--muted); }
@container (max-width: 480px) {
  .ami-voice__sub { display: none; }
  .ami-voice__words { min-height: 236px; }
  .ami-voice__words > div { grid-template-columns: minmax(0, 1fr); gap: 0; }
  .ami-voice__lanes { grid-template-columns: 62px minmax(0, 1fr); }
  .ami-voice__delay { grid-template-columns: minmax(0, 1fr); }
}
`;
