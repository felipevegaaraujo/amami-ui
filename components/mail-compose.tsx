"use client";

import * as React from "react";

/*
 * Mail Compose: an email an agent drafts while you watch, then yours to edit and send.
 * {Placeholders} stay marked until you fill them. Self-contained; MIT, amami-ui.
 */

export type MailTone = "blue" | "green" | "orange" | "pink" | "purple";
export type MailSegment =
  | string
  | { variable: string; tone?: MailTone }
  /** A link, written as its name and address */
  | { chip: string; href?: string };
export type MailPerson = { id: string; name: string; email?: string; avatar?: string };
export type MailModel = { name: string; logo?: React.ReactNode };
export type Mail = { subject: string; text: string; to: MailPerson[]; model?: MailModel; files: File[] };

export type MailComposeProps = {
  /** One array per line; [] is an empty line */
  lines: MailSegment[][];
  subject?: string;
  from: MailPerson;
  /** Who it goes to at first */
  to?: MailPerson[];
  contacts?: MailPerson[];
  /** While true the agent writes; turning it on again starts over */
  writing?: boolean;
  /** Milliseconds per letter */
  speed?: number;
  onWritten?: () => void;
  agent?: { id: string; name: string };
  /** What the agent is doing, while it writes */
  activity?: string;
  model?: MailModel;
  models?: MailModel[];
  onModelChange?: (model: MailModel) => void;
  /** Usually sets `writing` again */
  onDraft?: () => void;
  /** Placeholders come back as {name} */
  onChange?: (mail: { subject: string; text: string }) => void;
  onRecipientsChange?: (to: MailPerson[]) => void;
  /** Shows the paperclip */
  onAttach?: (files: File[]) => void;
  onSend?: (mail: Mail) => void;
  onDiscard?: () => void;
  className?: string;
};

/* amami:shared core mark face motion seen series panel icon */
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

// Six colours for telling things apart (agents, models, series). Fixed order, checked for
// colour-blind separation in both themes. Fills and lines only: text stays in --ink or --muted.
const seriesCss = `
.ami { --c1: #0070f3; --c2: #008573; --c3: #d98200; --c4: #eb367f; --c5: #7928ca; --c6: #5f8f00; --c0: #8f8f8f; }
:is(.dark, [data-theme="dark"]) .ami { --c1: #3291ff; --c2: #0f9482; --c3: #d98a1a; --c4: #eb367f; --c5: #9d5bd2; --c6: #7da32b; --c0: #7d7d7d; }
`;

function SeriesStyle() {
  return <style href="ami-series-2" precedence="ami-base">{seriesCss}</style>;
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

const TONES: Record<MailTone, string> = { blue: "var(--c1)", green: "var(--c2)", orange: "var(--c3)", pink: "var(--c4)", purple: "var(--c5)" };
const TINTED = /(\{[^{}\n]+\}|https?:\/\/[^\s<>]+)/;
const HOLE = /\{[^{}\n]+\}/g;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const write = (s: MailSegment) => (typeof s === "string" ? s : "variable" in s ? `{${s.variable}}` : s.href ? `${s.chip}: ${s.href}` : s.chip);

function Photo({ person }: { person: MailPerson }) {
  const [broken, setBroken] = React.useState(false);
  return <Face name={person.name} logo={person.avatar && !broken ? <img src={person.avatar} alt="" onError={() => setBroken(true)} /> : undefined} />;
}

/** Finds a contact or takes typed addresses, several split by commas. */
function AddPeople({ people, onAdd, onClose }: { people: MailPerson[]; onAdd: (add: MailPerson[]) => void; onClose: () => void }) {
  const id = React.useId();
  const [text, setText] = React.useState("");
  const [at, setAt] = React.useState(0);
  const [error, setError] = React.useState("");
  const query = text.trim().toLowerCase();
  const found = people.filter((p) => `${p.name} ${p.email ?? ""}`.toLowerCase().includes(query)).slice(0, 6);
  const enter = () => {
    if (found[at]) return onAdd([found[at]]);
    const typed = text.split(/[,;\s]+/).filter(Boolean);
    if (!typed.length) return;
    const wrong = typed.find((t) => !EMAIL.test(t));
    if (wrong) return setError(`"${wrong}" is not an email address.`);
    onAdd(typed.map((email) => people.find((p) => p.email?.toLowerCase() === email.toLowerCase()) ?? { id: email.toLowerCase(), name: email, email }));
  };
  return (
    <div
      role="dialog" aria-label="Add a recipient" className="ami-pop ami-pop-in ami-mail__add"
      onKeyDown={(e) => { if (e.key === "Escape") { e.stopPropagation(); onClose(); } }}
      onBlur={(e) => { if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget)) onClose(); }}
    >
      <input
        className="ami-input" autoFocus type="text" inputMode="email" autoComplete="off" spellCheck={false} role="combobox" aria-label="Name or email" aria-expanded={found.length > 0}
        aria-controls={`${id}-list`} aria-activedescendant={found[at] ? `${id}-${at}` : undefined} aria-invalid={!!error} aria-describedby={error ? `${id}-error` : undefined}
        placeholder="Name or email" value={text} onChange={(e) => { setText(e.target.value); setAt(0); setError(""); }}
        onKeyDown={(e) => {
          if (e.nativeEvent.isComposing || e.keyCode === 229) return;
          if (e.key === "ArrowDown" && found.length) setAt((at + 1) % found.length);
          else if (e.key === "ArrowUp" && found.length) setAt((at - 1 + found.length) % found.length);
          else if (e.key === "Enter") enter();
          else return;
          e.preventDefault();
        }}
      />
      {error && <p id={`${id}-error`} role="alert">{error}</p>}
      <div id={`${id}-list`} role="listbox" aria-label="Contacts">
        {found.map((p, i) => (
          <div key={p.id} id={`${id}-${i}`} role="option" aria-selected={i === at} onPointerMove={() => setAt(i)} onPointerDown={(e) => e.preventDefault()} onClick={() => onAdd([p])}>
            <Photo person={p} /><span><span>{p.name}</span>{p.email && p.email !== p.name && <small>{p.email}</small>}</span>
          </div>
        ))}
      </div>
      {!found.length && !error && <small>{query ? "Press Enter to add this address." : "Type an email address."}</small>}
    </div>
  );
}

export function MailCompose({
  lines, subject = "", from, to = [], contacts = [], writing = false, speed = 26, onWritten, agent, activity = "Writing",
  model, models = [], onModelChange, onDraft, onChange, onRecipientsChange, onAttach, onSend, onDiscard, className,
}: MailComposeProps) {
  const id = React.useId();
  const title = React.useRef<HTMLInputElement>(null);
  const body = React.useRef<HTMLTextAreaElement>(null);
  const adder = React.useRef<HTMLButtonElement>(null);
  const picker = React.useRef<HTMLInputElement>(null);
  const [mail, setMail] = React.useState({ subject, text: lines.map((l) => l.map(write).join("")).join("\n") });
  const [at, setAt] = React.useState(0);
  const [people, setPeople] = React.useState(to);
  const [files, setFiles] = React.useState<File[]>([]);
  const [adding, setAdding] = React.useState(false);
  const [used, setUsed] = React.useState(model?.name ?? models[0]?.name);
  const [gone, setGone] = React.useState<{ mail: { subject: string; text: string }; files: File[] } | null>(null);

  const root = React.useRef<HTMLElement>(null);
  useSeen(root);
  // The draft that a new one replaces, while it fades
  const [old, setOld] = React.useState<{ subject: string; text: string } | null>(null);
  const onScreen = React.useRef(mail);
  // A new draft replaces the text; `writing` turning on plays it from the start
  const source = JSON.stringify([subject, lines.map((l) => l.map(write).join("")).join("\n")]);
  const last = React.useRef({ source, writing });
  React.useLayoutEffect(() => {
    const was = last.current;
    last.current = { source, writing };
    const restart = writing && !was.writing;
    if (!restart && source === was.source) return;
    const [s, t] = JSON.parse(source) as [string, string];
    setMail({ subject: s, text: t });
    setGone(null);
    if (!restart) return;
    const still = !window.matchMedia || window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!still && onScreen.current.text) setOld(onScreen.current);
    setAt(0);
  }, [source, writing]);

  const full = mail.subject + mail.text;
  const busy = writing && at < full.length;
  React.useEffect(() => {
    if (!old) return;
    const timer = setTimeout(() => setOld(null), 240);
    return () => clearTimeout(timer);
  }, [old]);
  const written = React.useRef(onWritten);
  React.useEffect(() => { written.current = onWritten; });
  React.useEffect(() => {
    if (!busy || old) return;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
      setAt(full.length);
      written.current?.();
      return;
    }
    const timer = setTimeout(() => {
      // Placeholders and emoji arrive whole
      const hole = full[at] === "{" ? full.indexOf("}", at) : -1;
      const next = hole > 0 ? hole + 1 : at + (full.codePointAt(at)! > 0xffff ? 2 : 1);
      setAt(next);
      if (next >= full.length) written.current?.();
    // A beat after a placeholder and at the end of a line
    }, Math.max(1, speed) * (full[at - 1] === "}" ? 9 : full[at - 1] === "\n" || at === mail.subject.length ? 6 : 1));
    return () => clearTimeout(timer);
  }, [busy, at, full, speed, old, mail.subject.length]);

  const shown = old && busy ? old : busy ? { subject: mail.subject.slice(0, at), text: mail.text.slice(0, Math.max(0, at - mail.subject.length)) } : mail;
  React.useEffect(() => { onScreen.current = shown; });
  const holes = busy ? 0 : (full.match(HOLE) ?? []).length;
  const tones = new Map(lines.flat().flatMap((s) => (typeof s === "object" && "variable" in s && s.tone ? [[s.variable, TONES[s.tone]] as const] : [])));
  const pick = models.find((m) => m.name === used) ?? model;

  const change = (next: { subject: string; text: string }) => { setMail(next); setGone(null); onChange?.(next); };
  const setTo = (next: MailPerson[]) => { setPeople(next); onRecipientsChange?.(next); adder.current?.focus(); };
  const closeAdd = () => { setAdding(false); adder.current?.focus(); };
  const nextHole = () => {
    for (const [el, text] of [[title.current, mail.subject], [body.current, mail.text]] as const) {
      const start = el === document.activeElement ? el?.selectionEnd ?? 0 : 0;
      const m = [...text.matchAll(HOLE)];
      const hit = m.find((x) => x.index >= start) ?? m[0];
      if (!el || !hit) continue;
      el.focus();
      el.setSelectionRange(hit.index, hit.index + hit[0].length);
      return;
    }
  };
  const why = busy ? "" : !people.length ? "Add someone to send it to." : !mail.text.trim() ? "Write something to send." : "";
  const ready = !busy && !why;

  return (
    <section ref={root} className={cx("ami ami-mail ami-panel", className)} aria-label="Compose email">
      <Base />
      <SeriesStyle />
      <PanelStyle />
      <MotionStyle />
      <style href="ami-mail-1" precedence="ami">{css}</style>
      <header className="ami-head">
        <h3>New email</h3>
        <span role="status" className="ami-mail__state">{busy ? <><Mark state="running" /><span className="ami-shimmer">{agent && `${agent.name}: `}{activity}</span></> : gone ? <span className="ami-swap">Draft discarded</span> : ""}</span>
        <div className="ami-head__end">
          {models.length > 1 ? (
            <select aria-label="Model" value={used} disabled={busy} onChange={(e) => { setUsed(e.target.value); onModelChange?.(models.find((m) => m.name === e.target.value)!); }}>
              {models.map((m) => <option key={m.name}>{m.name}</option>)}
            </select>
          ) : pick && <span className="ami-mail__model">{pick.logo}{pick.name}</span>}
          {onDraft && <button type="button" className="ami-btn" aria-disabled={busy} onClick={() => { if (!busy) onDraft(); }}>Draft with AI</button>}
        </div>
      </header>
      <div className="ami-mail__line">
        <span>From</span>
        <span className="ami-mail__person"><Photo person={from} /><span title={from.email}>{from.name}</span>{from.email && <small>{from.email}</small>}</span>
      </div>
      <div className="ami-mail__line">
        <span id={`${id}-to`}>To</span>
        <ul aria-labelledby={`${id}-to`}>
          {people.map((p) => (
            <li key={p.id} className="ami-mail__chip ami-pop-in" title={p.email}>
              <Photo person={p} /><span>{p.name}</span>
              <button type="button" aria-label={`Remove ${p.name}`} onClick={() => setTo(people.filter((x) => x.id !== p.id))}><Icon name="x" size={12} /></button>
            </li>
          ))}
          <li>
            <button ref={adder} type="button" className="ami-btn" data-kind="quiet" aria-haspopup="dialog" aria-expanded={adding} onPointerDown={(e) => { if (adding) e.preventDefault(); }} onClick={() => setAdding(!adding)}>
              <Icon name="plus" size={14} />Add
            </button>
          </li>
        </ul>
        {adding && (
          <AddPeople
            people={contacts.filter((c) => !people.some((p) => p.id === c.id))} onClose={closeAdd}
            onAdd={(add) => { setAdding(false); setTo([...people, ...add.filter((a, i) => !people.some((p) => p.id === a.id) && add.findIndex((b) => b.id === a.id) === i)]); }}
          />
        )}
      </div>
      <label className="ami-mail__line">
        <span>Subject</span>
        <input ref={title} dir="auto" data-old={(old && busy) || undefined} value={shown.subject} readOnly={busy} onChange={(e) => change({ ...mail, subject: e.target.value })} />
      </label>
      <div className="ami-mail__body" data-old={(old && busy) || undefined} aria-busy={busy}>
        <div aria-hidden="true" dir="auto">
          {shown.text.split(TINTED).map((t, i) => (i % 2
            ? <mark key={i} data-link={t[0] !== "{" || undefined} style={t[0] === "{" ? { "--tone": tones.get(t.slice(1, -1)) } as React.CSSProperties : undefined}>{t}</mark>
            : t))}
          {busy && !old && at >= mail.subject.length && <i />}{"\n"}
        </div>
        <textarea ref={body} dir="auto" aria-label="Message" placeholder={busy ? "" : "Write your email"} value={shown.text} readOnly={busy} onChange={(e) => change({ ...mail, text: e.target.value })} />
      </div>
      {files.length > 0 && (
        <ul className="ami-mail__files" aria-label="Attached files">
          {files.map((f, i) => (
            <li key={i} className="ami-mail__chip ami-pop-in">
              <Icon name="file" size={14} /><span title={f.name}>{f.name}</span>
              <button type="button" aria-label={`Remove ${f.name}`} onClick={() => { setFiles(files.filter((_, n) => n !== i)); body.current?.focus(); }}><Icon name="x" size={12} /></button>
            </li>
          ))}
        </ul>
      )}
      <footer>
        <button type="button" className="ami-btn" data-kind="primary" disabled={!ready} aria-describedby={why ? `${id}-why` : undefined} onClick={() => onSend?.({ ...mail, to: people, model: pick, files })}>Send</button>
        {onAttach && (
          <>
            <button type="button" className="ami-btn ami-mail__clip" data-kind="quiet" aria-label="Attach files" onClick={() => picker.current?.click()}><Icon name="clip" /></button>
            <input
              ref={picker} type="file" multiple hidden
              onChange={(e) => { const add = [...(e.target.files ?? [])]; e.target.value = ""; if (add.length) { setFiles([...files, ...add]); onAttach(add); } }}
            />
          </>
        )}
        {why ? <span id={`${id}-why`} key={why} className="ami-swap">{why}</span> : holes > 0 && <button type="button" className="ami-btn ami-mail__holes ami-swap" key={holes} data-kind="quiet" onClick={nextHole}>{holes} {holes === 1 ? "placeholder" : "placeholders"} to fill</button>}
        {gone ? (
          <button type="button" className="ami-btn" onClick={() => { change(gone.mail); setFiles(gone.files); body.current?.focus(); }}>Undo</button>
        ) : onDiscard && (
          <button type="button" className="ami-btn" data-kind="quiet" disabled={busy || (!full && !files.length)} onClick={() => { const empty = { subject: "", text: "" }; setMail(empty); setFiles([]); setGone({ mail, files }); body.current?.focus(); onDiscard(); }}>Discard</button>
        )}
      </footer>
    </section>
  );
}

const css = `
.ami-mail { container-type: inline-size; position: relative; max-width: 680px; overflow: visible; }
.ami-mail__state { display: inline-flex; align-items: center; gap: 7px; }
.ami-mail__model { display: inline-flex; align-items: center; gap: 6px; color: var(--muted); }
.ami-mail select { min-height: 32px; padding: 0 4px; border: 1px solid transparent; border-radius: 6px; background: var(--surface); color: var(--muted); cursor: pointer; }
.ami-mail select:hover { border-color: var(--strong); }
.ami-mail__line { position: relative; display: grid; grid-template-columns: 64px minmax(0, 1fr); align-items: center; min-height: 44px; padding: 5px 16px; border-bottom: 1px solid var(--line); }
.ami-mail__line > span:first-child { color: var(--muted); }
.ami-mail__line > ul { display: flex; flex-wrap: wrap; gap: 6px; }
.ami-mail__line > ul .ami-btn { min-height: 28px; padding: 0 8px; font-weight: 400; color: var(--muted); }
.ami-mail__line > ul .ami-btn:hover { color: var(--ink); }
.ami-mail__line input:not(.ami-input) { width: 100%; padding: 5px 0; border: 0; background: none; font-weight: 500; }
.ami-mail__person { display: flex; align-items: center; gap: 8px; min-width: 0; }
.ami-mail__person > span:not(.ami-face), .ami-mail__person small { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ami-mail small { color: var(--muted); font-size: 12px; }
.ami-mail .ami-face { width: 20px; height: 20px; }
.ami-mail .ami-face > img { width: 100%; height: 100%; object-fit: cover; }
.ami-mail__chip { display: inline-flex; align-items: center; gap: 6px; max-width: 100%; min-height: 28px; padding: 0 3px 0 4px; border: 1px solid var(--line); border-radius: 6px; }
.ami-mail__chip > span:not(.ami-face) { max-width: 200px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ami-mail__chip button { display: grid; place-items: center; width: 24px; height: 24px; padding: 0; border: 0; border-radius: 4px; background: none; color: var(--muted); cursor: pointer; }
.ami-mail__chip button:hover { background: var(--fill); color: var(--ink); }
.ami-mail__add { position: absolute; z-index: 20; top: calc(100% - 2px); left: 16px; width: min(320px, calc(100% - 32px)); padding: 8px; }
.ami-mail__add > p { padding: 6px 4px 0; color: var(--bad); font-size: 12px; }
.ami-mail__add > small { display: block; padding: 8px 4px 2px; }
.ami-mail__add [role="listbox"]:not(:empty) { margin-top: 6px; }
.ami-mail__add [role="option"] { display: flex; align-items: center; gap: 9px; min-height: 42px; padding: 4px 8px; border-radius: 6px; cursor: pointer; }
.ami-mail__add [role="option"][aria-selected="true"] { background: var(--fill); }
.ami-mail__add [role="option"] > span:last-child { min-width: 0; }
.ami-mail__add [role="option"] > span:last-child > * { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ami-mail__body { position: relative; min-height: 200px; font-size: 15px; line-height: 1.6; }
.ami-mail__body > div { min-height: 200px; padding: 16px 16px 20px; color: transparent; white-space: pre-wrap; overflow-wrap: anywhere; }
.ami-mail [data-old] { opacity: 0; transition: opacity 220ms ease-out; }
@keyframes ami-mail-pill { from { background-color: transparent; text-decoration-color: transparent; } }
@keyframes ami-mail-caret { 60%, to { opacity: 0.2; } }
.ami-mail__body mark { animation: ami-mail-pill 420ms var(--ease) backwards; margin: 0 -2px; padding: 1px 2px; border-radius: 4px; background: color-mix(in srgb, var(--tone, var(--c0)) 18%, var(--surface)); color: transparent; }
.ami-mail__body mark[data-link] { background: none; text-decoration: underline; text-decoration-color: var(--accent); text-underline-offset: 3px; }
.ami-mail__body i { display: inline-block; width: 2px; height: 17px; margin: 0 -2px 0 0; vertical-align: -3px; background: var(--accent); animation: ami-mail-caret 900ms ease-in-out infinite; }
.ami-mail__body textarea { position: absolute; inset: 0; width: 100%; height: 100%; padding: 16px 16px 20px; border: 0; background: none; font-size: 15px; line-height: 1.6; white-space: pre-wrap; overflow-wrap: anywhere; resize: none; overflow: hidden; }
.ami-mail__body textarea:focus-visible { outline-offset: -3px; }
.ami-mail__body textarea::placeholder { color: var(--muted); opacity: 1; }
.ami-mail__files { display: flex; flex-wrap: wrap; gap: 6px; padding: 0 16px 12px; }
.ami-mail__files .ami-mail__chip { padding-left: 8px; }
.ami-mail footer { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; padding: 8px 10px 8px 16px; border-top: 1px solid var(--line); color: var(--muted); }
.ami-mail footer > span { padding-left: 4px; }
.ami-mail footer > :last-child:not(:first-child) { margin-left: auto; }
.ami-mail__clip { width: 32px; padding: 0; color: var(--ink); }
.ami-mail__holes { padding: 0 8px; font-weight: 400; }
@container (max-width: 440px) { .ami-mail__line small { display: none; } .ami-mail__add small { display: block; } }
@media (pointer: coarse) { .ami-mail :is(.ami-mail__body, textarea, .ami-mail__line input) { font-size: 16px !important; } }
`;
