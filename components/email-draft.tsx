"use client";

import * as React from "react";

/*
 * Email Draft: an email an agent wrote, for a person to check, change and send. Self-contained;
 * MIT, amami-ui.
 */

export type DraftContact = { name: string; email: string };
export type DraftTone = { id: string; label: string; body: (contact: DraftContact) => string };
export type DraftEmail = { to: DraftContact; body: string; attachment: string | null };
export type EmailDraftProps = {
  /** The record the email is about */
  reference?: string;
  account?: string;
  amount?: string;
  status?: string;
  /** Who wrote the draft */
  agent?: string;
  /** The first one is chosen at the start */
  contacts?: DraftContact[];
  attachment?: string | null;
  /** The same email in different words; Friendly, Short and Formal when left out */
  tones?: DraftTone[];
  /** Added under the text */
  link?: { label: string; href: string };
  /** Return a promise to show Sending until it settles; a rejection keeps the draft open */
  onSend?: (email: DraftEmail) => void | Promise<unknown>;
  onDiscard?: () => void;
  /** Take a sent email back or restore a discarded draft. Undo after sending shows only with this */
  onUndo?: (what: "sent" | "discarded") => void;
} & Omit<React.ComponentPropsWithRef<"section">, "children">;

/* amami:shared core mark panel icon motion morph act firm keep */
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

/** Grows and shrinks the element smoothly when its content changes height. */
function useMorph(ref: React.RefObject<HTMLElement | null>, ms = 300) {
  const last = React.useRef<{ height: number; width: number } | null>(null);
  const running = React.useRef<Animation | null>(null);
  React.useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const seen = running.current?.playState === "running" ? el.offsetHeight : last.current?.height;
    running.current?.cancel();
    const next = { height: el.offsetHeight, width: el.offsetWidth };
    const still = !window.matchMedia || window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!still && seen !== undefined && last.current?.width === next.width && Math.abs(seen - next.height) > 1 && el.animate) {
      running.current = el.animate(
        [{ height: `${seen}px`, overflow: "clip" }, { height: `${next.height}px`, overflow: "clip" }],
        { duration: ms, easing: "cubic-bezier(0.2, 0.8, 0.2, 1)" },
      );
    }
    last.current = next;
  });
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

/** When the focused element is removed, focus goes to `next()` instead of back to the page. */
function useKeepFocus(next: () => HTMLElement | null | undefined) {
  const held = React.useRef<Element | null>(null);
  React.useLayoutEffect(() => {
    if (!held.current || held.current.isConnected) return;
    held.current = null;
    next()?.focus();
  });
  return {
    onFocus: (e: React.FocusEvent) => { held.current = e.target; },
    onBlur: () => { held.current = null; },
  };
}
/* amami:end */

const first = (c: DraftContact) => c.name.trim().split(/\s+/)[0] || "there";
const makeTones = (about: string): DraftTone[] => [
  { id: "friendly", label: "Friendly", body: (c) => `Hi ${first(c)},\n\nA quick note about ${about}. Everything is ready on our side, so all we need is a short yes from you.\n\nIf you have questions, just reply here.` },
  { id: "short", label: "Short", body: (c) => `Hi ${first(c)},\n\nCould you confirm ${about} this week?` },
  { id: "formal", label: "Formal", body: (c) => `Dear ${c.name.trim() || "customer"},\n\nWe are writing to you regarding ${about}. Please confirm at your earliest convenience that we may proceed.\n\nKind regards` },
];

/** Lifts the open menu into the top layer, under its button and inside the window. */
function usePlace(button: React.RefObject<HTMLElement | null>, menu: React.RefObject<HTMLElement | null>, open: boolean) {
  React.useLayoutEffect(() => {
    const [at, el] = [button.current, menu.current];
    if (!open || !at || !el) return;
    // Set here and not in the markup, so it also shows where popovers are unknown
    if (typeof el.showPopover === "function") { el.popover = "manual"; if (!el.matches(":popover-open")) el.showPopover(); }
    const place = () => {
      const r = at.getBoundingClientRect();
      const { clientWidth, clientHeight } = document.documentElement;
      const up = clientHeight - r.bottom - 12 < el.offsetHeight && r.top > clientHeight - r.bottom;
      el.style.left = `${Math.max(8, Math.min(clientWidth - el.offsetWidth - 8, r.left))}px`;
      el.style.top = `${Math.max(8, Math.min(clientHeight - el.offsetHeight - 8, up ? r.top - el.offsetHeight - 4 : r.bottom + 4))}px`;
      el.style.transformOrigin = up ? "bottom left" : "top left";
    };
    place();
    window.addEventListener("scroll", place, true);
    window.addEventListener("resize", place);
    return () => { window.removeEventListener("scroll", place, true); window.removeEventListener("resize", place); };
  }, [button, menu, open]);
}

function Recipient({ contacts, at, onPick, disabled }: { contacts: DraftContact[]; at: number; onPick: (i: number) => void; disabled: boolean }) {
  const id = React.useId();
  const button = React.useRef<HTMLButtonElement>(null);
  const menu = React.useRef<HTMLDivElement>(null);
  const [open, setOpen] = React.useState(false);
  const [active, setActive] = React.useState(at);
  usePlace(button, menu, open);
  React.useLayoutEffect(() => { if (open) menu.current?.focus({ preventScroll: true }); }, [open]);
  React.useEffect(() => {
    if (!open) return;
    const outside = (e: Event) => { const n = e.target as Node; if (!menu.current?.contains(n) && !button.current?.contains(n)) setOpen(false); };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("focusin", outside);
    return () => { document.removeEventListener("pointerdown", outside); document.removeEventListener("focusin", outside); };
  }, [open]);
  const contact = contacts[at];
  if (!contact) return <span className="ami-email__nobody">Nobody to send to yet</span>;
  const who = <><b>{contact.name}</b> <span>{contact.email}</span></>;
  if (contacts.length < 2) return <span className="ami-email__who">{who}</span>;
  const close = () => { button.current?.focus(); setOpen(false); };
  const show = () => { if (!disabled) { setActive(at); setOpen(true); } };
  return (
    <>
      <button
        ref={button} type="button" className="ami-email__who" aria-haspopup="listbox" aria-expanded={open} aria-controls={open ? id : undefined} aria-disabled={disabled || undefined}
        onClick={() => (open ? close() : show())} onKeyDown={(e) => { if (e.key === "ArrowDown") { e.preventDefault(); show(); } }}
      ><span className="ami-sr">To </span><span key={at} className="ami-swap">{who}</span><Icon name="down" size={12} /></button>
      {open && (
        <div
          ref={menu} id={id} role="listbox" tabIndex={-1} aria-label="Send to" aria-activedescendant={`${id}-${active}`} className="ami-pop ami-email__menu"
          onKeyDown={(e) => {
            const to = { ArrowDown: Math.min(active + 1, contacts.length - 1), ArrowUp: Math.max(active - 1, 0), Home: 0, End: contacts.length - 1 }[e.key];
            if (to !== undefined) setActive(to);
            else if (e.key === "Enter" || e.key === " ") { onPick(active); close(); }
            else if (e.key === "Escape") close();
            else return;
            e.preventDefault();
            e.stopPropagation();
          }}
        >
          {contacts.map((c, i) => (
            <div key={i} id={`${id}-${i}`} role="option" aria-selected={i === at} data-at={i === active || undefined} onPointerMove={() => { if (active !== i) setActive(i); }} onClick={() => { onPick(i); close(); }}>
              <span><b>{c.name}</b><small>{c.email}</small></span>{i === at && <Icon name="check" size={14} />}
            </div>
          ))}
        </div>
      )}
    </>
  );
}

export function EmailDraft({
  reference, account, amount, status, agent, contacts = [], attachment = null, tones, link, onSend, onDiscard, onUndo, className, ref, ...rest
}: EmailDraftProps) {
  const id = React.useId();
  const root = React.useRef<HTMLElement>(null);
  React.useImperativeHandle(ref, () => root.current!, []);
  useMorph(root);
  const words = tones ?? makeTones(reference ?? account ?? "your account");
  const [person, setPerson] = React.useState(0);
  const [toneId, setToneId] = React.useState(words[0]?.id);
  // Changed text belongs to its tone, so switching never throws it away
  const [edits, setEdits] = React.useState<Record<string, string>>({});
  const [editing, setEditing] = React.useState(false);
  const [attached, setAttached] = React.useState(true);
  const [end, setEnd] = React.useState<"" | "sent" | "discarded">("");
  const { busy, failed, run } = useAct();
  const keep = useKeepFocus(() => root.current?.querySelector<HTMLElement>("[data-next]"));

  const at = contacts[person] ? person : 0;
  const contact = contacts[at];
  const tone = words.find((t) => t.id === toneId) ?? words[0];
  const key = tone?.id ?? "";
  const written = tone?.body(contact ?? { name: "", email: "" }) ?? "";
  const body = edits[key] ?? written;
  const changed = edits[key] !== undefined && edits[key] !== written;
  const off = busy !== null;
  const ready = !!contact && body.trim() !== "";

  const send = () => {
    if (!ready || off) return;
    const text = link ? `${body.trimEnd()}\n\n${link.label}: ${link.href}` : body;
    void run("send", () => onSend?.({ to: contact, body: text, attachment: attachment && attached ? attachment : null }), () => { setEditing(false); setEnd("sent"); });
  };
  const undo = () => { onUndo?.(end as "sent" | "discarded"); setEnd(""); };
  const stopEditing = () => { root.current?.querySelector<HTMLElement>("[data-edit]")?.focus(); setEditing(false); };
  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); stopEditing(); }
    else if (e.key === "Enter" && (e.metaKey || e.ctrlKey) && !e.repeat) { e.preventDefault(); send(); }
  };

  return (
    <section aria-label={`Email draft${reference ? ` for ${reference}` : ""}`} {...rest} {...keep} ref={root} className={cx("ami ami-panel ami-email", className)}>
      <Base />
      <PanelStyle />
      <MotionStyle />
      <style href="ami-email-1" precedence="ami">{css}</style>
      {end ? (
        <div key={end} className="ami-email__receipt ami-swap">
          <p role="status"><Mark state={end === "sent" ? "done" : "stopped"} /><span>{end === "sent" ? `Sent to ${contact?.name ?? "nobody"}` : "Draft discarded"}</span>{reference && <small>{reference}</small>}</p>
          {end === "sent" && !onUndo ? <span data-next="" tabIndex={-1} className="ami-sr">Done</span> : <button type="button" className="ami-btn" data-kind="quiet" data-next="" onClick={undo}><Icon name="undo" size={14} />Undo</button>}
        </div>
      ) : (
        <>
          {(reference || account || amount || status) && (
            <header className="ami-email__about">
              <div>{reference && <h3>{reference}</h3>}{status && <span className="ami-chip">{status}</span>}</div>
              {amount && <b>{amount}</b>}
              {account && <p>{account}</p>}
            </header>
          )}
          <div className="ami-email__to"><span aria-hidden="true">To</span><Recipient contacts={contacts} at={at} onPick={setPerson} disabled={off} /></div>
          <div className="ami-email__body" data-editing={editing || undefined}>
            <div className="ami-email__tools">
              {words.length > 1 && (
                <div className="ami-seg" role="group" aria-label="Tone">
                  {words.map((t) => <button key={t.id} type="button" aria-pressed={t === tone} onClick={() => { if (!off) setToneId(t.id); }}>{t.label}</button>)}
                </div>
              )}
              {changed && <button type="button" className="ami-btn ami-in" data-kind="quiet" onClick={() => setEdits(({ [key]: _, ...others }) => others)}>Reset text</button>}
              <button type="button" className="ami-btn ami-email__pencil" data-kind="quiet" data-edit="" aria-pressed={editing} aria-label="Edit text" disabled={off} onClick={() => setEditing(!editing)}><Icon name={editing ? "check" : "edit"} /></button>
            </div>
            {editing ? (
              <textarea autoFocus onFocus={(e) => e.target.setSelectionRange(body.length, body.length)} aria-label="Email text" dir="auto" className="ami-input" rows={Math.max(4, body.split("\n").length + 2)} value={body} readOnly={off} onChange={(e) => setEdits((m) => ({ ...m, [key]: e.target.value }))} onKeyDown={onKey} />
            ) : (
              // The pencil does the same for the keyboard
              <p key={`${key} ${at}`} dir="auto" className="ami-swap" onClick={() => { if (!off && !window.getSelection()?.toString()) setEditing(true); }}>{body || "No text yet."}</p>
            )}
            {link && <a href={link.href} target="_blank" rel="noreferrer">{link.label}<Icon name="open" size={14} /><span className="ami-sr">, opens a new tab</span></a>}
          </div>
          {attachment && (
            <div className="ami-email__file">
              {attached
                ? <span key="on" className="ami-chip ami-pop-in"><Icon name="clip" size={14} /><span title={attachment}>{attachment}</span><button type="button" aria-label={`Remove ${attachment}`} disabled={off} onClick={() => setAttached(false)}><Icon name="x" size={12} /></button></span>
                : <button key="off" type="button" className="ami-btn ami-pop-in" data-kind="quiet" onClick={() => setAttached(true)}><Icon name="plus" size={14} /><span>Attach {attachment}</span></button>}
            </div>
          )}
          {failed && <p role="alert" className="ami-email__error ami-in">The email was not sent. Your text is still here, try again.</p>}
          <footer>
            {agent && <span id={`${id}-by`}>Written by {agent}</span>}
            <button type="button" className="ami-btn" aria-disabled={off || undefined} {...firm(() => { if (off) return; setEditing(false); setEnd("discarded"); onDiscard?.(); })}>Discard</button>
            <button type="button" className="ami-btn" data-kind="primary" data-next="" aria-keyshortcuts={editing ? "Meta+Enter Control+Enter" : undefined} aria-disabled={off || !ready || undefined} {...firm(send)}>
              {off ? <span className="ami-email__going ami-swap"><Mark state="running" />Sending</span> : "Send"}{editing && !off && <kbd aria-hidden="true">⌘ ↵</kbd>}
            </button>
          </footer>
        </>
      )}
    </section>
  );
}

const css = `
.ami-email { container-type: inline-size; max-width: 520px; }
.ami-email__about { display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: center; gap: 0 12px; padding: 12px 16px; border-bottom: 1px solid var(--line); }
.ami-email__about > div { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 8px; min-width: 0; }
.ami-email__about h3 { font-size: 14px; font-weight: 600; letter-spacing: -0.02em; overflow-wrap: anywhere; }
.ami-email__about > b { font-weight: 600; }
.ami-email__about > p { grid-column: 1 / -1; color: var(--muted); overflow-wrap: anywhere; }
.ami-email__to { display: flex; align-items: center; gap: 6px; min-height: 44px; padding: 5px 16px; border-bottom: 1px solid var(--line); }
.ami-email__to > span:first-child, .ami-email__nobody { color: var(--muted); }
.ami-email__who { display: flex; align-items: center; gap: 8px; min-width: 0; min-height: 32px; padding: 0 8px; border: 0; border-radius: 6px; background: none; text-align: start; }
button.ami-email__who { cursor: pointer; }
button.ami-email__who:is(:hover, [aria-expanded="true"]) { background: var(--fill); }
.ami-email__who > .ami-swap { display: flex; gap: 8px; min-width: 0; }
.ami-email__who b { flex: none; max-width: 100%; overflow: hidden; font-weight: 500; text-overflow: ellipsis; white-space: nowrap; }
.ami-email__who b + span { min-width: 0; overflow: hidden; color: var(--muted); text-overflow: ellipsis; white-space: nowrap; }
.ami-email__who > svg { color: var(--muted); }
.ami-email__menu { position: fixed; inset: auto; z-index: 50; min-width: 240px; max-width: calc(100vw - 16px); max-height: min(300px, calc(100dvh - 16px)); margin: 0; padding: 4px; overflow: auto; animation: ami-email-open 160ms var(--ease) backwards; }
.ami-email__menu:focus-visible { outline: none; }
@keyframes ami-email-open { from { opacity: 0; transform: scale(0.94); } }
.ami-email [role="option"] { display: flex; align-items: center; justify-content: space-between; gap: 16px; padding: 6px 10px; border-radius: 8px; cursor: pointer; }
.ami-email [role="option"][data-at] { background: var(--fill); }
.ami-email [role="option"] span { min-width: 0; }
.ami-email [role="option"] b { display: block; font-weight: 500; }
.ami-email [role="option"] small { display: block; overflow: hidden; color: var(--muted); font-size: 12px; text-overflow: ellipsis; }
.ami-email__body { padding: 12px 16px 16px; }
.ami-email__tools { display: flex; flex-wrap: wrap; align-items: center; gap: 4px; margin-bottom: 12px; }
.ami-email__tools > .ami-btn { padding: 0 8px; color: var(--muted); font-weight: 400; }
.ami-email__tools > .ami-btn:hover { color: var(--ink); }
.ami-email__tools > .ami-email__pencil { width: 32px; margin-left: auto; padding: 0; }
.ami-email__body > p { line-height: 1.6; white-space: pre-wrap; overflow-wrap: anywhere; cursor: text; }
.ami-email__body > textarea { display: block; margin: -6px -11px 0; width: calc(100% + 22px); line-height: 1.6; resize: vertical; field-sizing: content; }
.ami-email__body > textarea:focus-visible { border-color: var(--ink); outline: none; }
.ami-email__body > a { display: inline-flex; align-items: center; gap: 5px; margin-top: 12px; border-radius: 2px; color: var(--accent); text-underline-offset: 3px; text-decoration-color: color-mix(in srgb, var(--accent) 40%, transparent); }
.ami-email__file { padding: 0 16px 14px; }
.ami-email__file .ami-chip { min-height: 28px; padding: 1px 3px 1px 8px; border-radius: 6px; font-size: 13px; }
.ami-email__file .ami-chip > span, .ami-email__file > .ami-btn > span { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ami-email__file .ami-chip > button { flex: none; display: grid; place-items: center; width: 22px; height: 22px; padding: 0; border: 0; border-radius: 4px; background: none; color: var(--muted); cursor: pointer; }
.ami-email__file .ami-chip > button:hover { background: var(--fill); color: var(--ink); }
.ami-email__file > .ami-btn { max-width: 100%; min-height: 28px; margin-left: -8px; padding: 0 8px; color: var(--muted); font-size: 13px; font-weight: 400; }
.ami-email__error { padding: 0 16px 12px; color: var(--bad); }
.ami-email footer { display: flex; flex-wrap: wrap; align-items: center; justify-content: flex-end; gap: 8px; padding: 10px 12px 10px 16px; border-top: 1px solid var(--line); }
.ami-email footer > span { min-width: 0; margin-right: auto; color: var(--muted); font-size: 12px; overflow-wrap: anywhere; }
.ami-email footer kbd { font-size: 12px; }
.ami-email__going { display: inline-flex; align-items: center; gap: 6px; }
.ami-email__going .ami-mark { color: inherit; }
.ami-email__receipt { display: flex; align-items: center; justify-content: space-between; gap: 12px; min-height: 48px; padding: 7px 10px 7px 16px; }
.ami-email__receipt p { display: flex; align-items: center; gap: 8px; min-width: 0; }
.ami-email__receipt p > span:not(.ami-mark) { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ami-email__receipt small { flex: none; color: var(--muted); font-size: 12px; }
@container (max-width: 400px) { .ami-email__who b + span, .ami-email footer kbd { display: none; } .ami-email footer > span { flex-basis: 100%; } }
@media (pointer: coarse) { .ami-email__file .ami-chip > button { width: 34px; height: 34px; } .ami-email__who { min-height: 40px; } .ami-email__body > textarea { font-size: 16px; } }
`;
