"use client";

import * as React from "react";

/*
 * Agent Cursors: agents in a document like people in a shared editor. Named pointers, edits as
 * suggestions you accept or reject, and comments on the page. Self-contained; MIT, amami-ui.
 */

export type CursorAgent = { id: string; name: string; /** Any CSS colour; the next free one when left out */ color?: string; avatar?: React.ReactNode; cost?: number };
export type DocCell = { id: string; text: string; /** Shows the cell as a status */ tone?: "good" | "warn" | "bad" | "neutral" };
export type DocBlock = {
  id: string;
  kind?: "title" | "heading" | "paragraph" | "item" | "code" | "image" | "table";
  /** The text; an image's caption */
  text?: string;
  /** Images: 0 to 1 of the page */
  width?: number;
  ratio?: number;
  float?: "left" | "right";
  loading?: boolean;
  src?: string;
  alt?: string;
  /** Tables: the first row is the header */
  rows?: DocCell[][];
};
export type AgentCursor = {
  /** A block, or a table cell */
  block: string;
  /** Character in the block's text */
  at?: number;
  /** Id of a suggestion: `at` then counts in its new text */
  in?: string;
  /** How many characters from `at` are selected; on an image, any number holds it */
  select?: number;
  /** Where on an image */
  point?: "middle" | "top-left" | "top-right" | "bottom-left" | "bottom-right";
  doing?: string;
  typing?: boolean;
};
export type DocSuggestion = { id: string; agent: string; block: string; at: number; remove?: string; insert?: string; note?: string };
export type DocComment = { id: string; agent: string; block: string; at?: number; /** 0 to 1 along the page, when not at a character */ x?: number; /** Moves it down, in px */ y?: number; text: string; open?: boolean };

export type AgentCursorsProps = {
  agents: CursorAgent[];
  blocks: DocBlock[];
  cursors?: Record<string, AgentCursor | null | undefined>;
  suggestions?: DocSuggestion[];
  onAccept?: (suggestion: DocSuggestion) => void;
  onReject?: (suggestion: DocSuggestion) => void;
  onAcceptAll?: () => void;
  comments?: DocComment[];
  onResolveComment?: (comment: DocComment) => void;
  onReply?: (comment: DocComment, text: string) => void;
  following?: string | null;
  onFollowingChange?: (id: string | null) => void;
  tabs?: { id: string; label: string }[];
  tab?: string;
  onTabChange?: (id: string) => void;
  /** Of the page in px; longer documents scroll */
  height?: number;
  formatCost?: (amount: number) => string;
  title?: string;
  className?: string;
};

/* amami:shared core money controlled series pick panel icon motion roll seen */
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

/** $0.042, $1.20, $1,280 */
function formatMoney(n: number, currency = "$") {
  const size = Math.abs(Number.isFinite(n) ? n : 0);
  const digits = size === 0 || size >= 1000 ? 0 : size < 0.1 ? 3 : 2;
  return `${n < 0 ? "-" : ""}${currency}${size.toLocaleString("en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits })}`;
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

const rollCss = `
.ami-roll { white-space: nowrap; font-variant-numeric: tabular-nums; }
.ami-roll [data-char]::before { content: attr(data-char); white-space: pre; }
.ami-roll i { position: relative; display: inline-block; line-height: round(1lh, 1px); font-style: normal; clip-path: inset(0 -0.1em); }
.ami-roll i::after { content: "0"; visibility: hidden; }
.ami-roll i::before {
  content: "0\\A 1\\A 2\\A 3\\A 4\\A 5\\A 6\\A 7\\A 8\\A 9"; position: absolute; top: 0; left: 0; white-space: pre;
  transform: translateY(calc(var(--d) * -10%)); transition: transform 700ms var(--ease);
}
[data-unseen] .ami-roll i { --d: 0 !important; }
`;

/** A formatted number whose digits roll to their new value. The plain text is in the page once, for reading and copying. */
function Roll({ text }: { text: string }) {
  const chars = Array.from(text);
  return (
    <span className="ami-roll">
      <style href="ami-roll-4" precedence="ami-base">{rollCss}</style>
      <span className="ami-sr">{text}</span>
      <span aria-hidden="true">
        {chars.map((c, i) => {
          const key = chars.length - i;
          return /[0-9]/.test(c) ? <i key={key} style={{ "--d": c } as React.CSSProperties} /> : <span key={key} data-char={c} />;
        })}
      </span>
    </span>
  );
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

/** Writes a suggestion into the text and moves the others in that block along. */
export function acceptSuggestion(blocks: DocBlock[], suggestions: DocSuggestion[], id: string) {
  const s = suggestions.find((o) => o.id === id);
  if (!s) return { blocks, suggestions };
  const [gone, came] = [s.remove?.length ?? 0, s.insert ?? ""];
  const write = <T extends { id: string; text?: string }>(b: T): T => (b.id === s.block ? { ...b, text: (b.text ?? "").slice(0, s.at) + came + (b.text ?? "").slice(s.at + gone) } : b);
  return {
    blocks: blocks.map((b) => ({ ...write(b), ...(b.rows && { rows: b.rows.map((r) => r.map(write)) }) })),
    suggestions: suggestions.filter((o) => o !== s).map((o) => (o.block !== s.block || o.at < s.at ? o : { ...o, at: Math.max(s.at + came.length, o.at + came.length - gone) })),
  };
}

type Spot = { x: number; y: number; h: number; tight: boolean; marks: { x: number; y: number; w: number; h: number }[]; key: string };
type Layout = { spots: Record<string, Spot>; pins: Record<string, { x: number; y: number }>; w: number; h: number };
const EMPTY: Layout = { spots: {}, pins: {}, w: 0, h: 0 };

/** The text node that holds character `at`, and where in it. */
function find(pieces: HTMLElement[], at: number): [Text, number] | null {
  let last: [Text, number] | null = null;
  for (const el of pieces) {
    const text = el.firstChild;
    if (!(text instanceof Text)) continue;
    const from = Number(el.dataset.off);
    if (at <= from + text.length) return [text, Math.max(0, at - from)];
    last = [text, text.length];
  }
  return last;
}

function Comment({ comment, agent, dye, place, side, onResolve, onReply }: {
  comment: DocComment; agent: string; dye: string; place: { x: number; y: number }; side: { left: boolean; up: boolean };
  onResolve?: (c: DocComment) => void; onReply?: (c: DocComment, text: string) => void;
}) {
  const [over, setOver] = React.useState(false);
  const [held, setHeld] = React.useState(false);
  const [text, setText] = React.useState("");
  const pin = React.useRef<HTMLButtonElement>(null);
  const open = comment.open || over || held;
  return (
    <div
      className="ami-cursors__pin" style={{ left: place.x, top: place.y, "--dye": dye } as React.CSSProperties} data-open={open || undefined} data-left={side.left || undefined} data-up={side.up || undefined}
      onPointerEnter={(e) => { if (e.pointerType !== "touch") setOver(true); }} onPointerLeave={() => setOver(false)}
      onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setHeld(false); }}
      onKeyDown={(e) => { if (e.key === "Escape" && open) { e.stopPropagation(); setHeld(false); setOver(false); pin.current?.focus(); } }}
    >
      <button ref={pin} type="button" className="ami-cursors__dot" aria-expanded={open} aria-label={`Comment by ${agent}`} onClick={() => setHeld(!held)}><span aria-hidden="true">{(agent[0] ?? "?").toUpperCase()}</span></button>
      <div className="ami-pop ami-cursors__note" inert={!open} role="group" aria-label={`${agent} commented`}>
        <p><b>{agent}</b>{onResolve && <button type="button" className="ami-btn" data-kind="quiet" aria-label="Resolve comment" onClick={() => onResolve(comment)}><Icon name="check" size={14} /></button>}</p>
        <p>{comment.text}</p>
        {onReply && (
          <form onSubmit={(e) => { e.preventDefault(); if (text.trim()) { onReply(comment, text.trim()); setText(""); } }}>
            <input className="ami-input" aria-label={`Reply to ${agent}`} placeholder="Reply" value={text} onFocus={() => setHeld(true)} onChange={(e) => setText(e.target.value)} />
          </form>
        )}
      </div>
    </div>
  );
}

export function AgentCursors({
  agents, blocks, cursors = {}, suggestions = [], onAccept, onReject, onAcceptAll, comments = [], onResolveComment, onReply,
  following, onFollowingChange, tabs, tab, onTabChange, height, formatCost = formatMoney, title = "Untitled", className,
}: AgentCursorsProps) {
  const id = React.useId();
  const root = React.useRef<HTMLElement>(null);
  const scroll = React.useRef<HTMLDivElement>(null);
  const page = React.useRef<HTMLDivElement>(null);
  const windowRef = React.useRef<HTMLDivElement>(null);
  const [follow, setFollow] = useControlled<string | null>(following, null, onFollowingChange);
  const [layout, setLayout] = React.useState<Layout>(EMPTY);
  const [open, setOpen] = React.useState<{ id: string; x: number; y: number } | null>(null);
  const leave = React.useRef<ReturnType<typeof setTimeout>>(undefined);
  useSeen(root);
  React.useEffect(() => () => clearTimeout(leave.current), []);

  const dye = (agent: string) => { const i = agents.findIndex((a) => a.id === agent); return agents[i]?.color ?? series(i); };
  const name = (agent: string) => agents.find((a) => a.id === agent)?.name ?? "Someone";

  // Every place is measured from the page itself, so wrapping, fonts and zoom don't matter
  const measure = React.useRef(() => {});
  React.useLayoutEffect(() => {
    measure.current = () => {
      const el = page.current;
      if (!el) return;
      const box = el.getBoundingClientRect();
      const node = (block: string) => el.querySelector<HTMLElement>(`[data-block=${JSON.stringify(block)}]`);
      const charAt = (pieces: HTMLElement[], at: number) => {
        const hit = find(pieces, at);
        if (!hit) return null;
        const range = document.createRange();
        range.setStart(...hit);
        range.collapse(true);
        const r = range.getClientRects?.()[0] ?? range.getBoundingClientRect?.();
        return r ? { x: r.left - box.left, y: r.top - box.top, h: r.height || 18 } : null;
      };
      const pieces = (b: HTMLElement) => [...b.querySelectorAll<HTMLElement>("[data-off]")];
      const spots: Layout["spots"] = {};
      for (const a of agents) {
        const c = cursors[a.id];
        const block = c && node(c.block);
        if (!c || !block) continue;
        const key = `${c.block} ${c.point ?? ""} ${c.in ?? ""}`;
        const picture = block.querySelector<HTMLElement>("[data-image]");
        if (picture && (c.point || c.at === undefined)) {
          const r = picture.getBoundingClientRect();
          const [side, edge] = [(c.point ?? "middle").endsWith("right") ? 1 : c.point?.endsWith("left") ? 0 : 0.5, c.point?.startsWith("bottom") ? 1 : c.point?.startsWith("top") ? 0 : 0.5];
          spots[a.id] = { x: r.left - box.left + r.width * side, y: r.top - box.top + r.height * edge, h: 0, tight: true, marks: c.select ? [{ x: r.left - box.left, y: r.top - box.top, w: r.width, h: r.height }] : [], key };
          continue;
        }
        const own = c.in !== undefined ? [...block.querySelectorAll<HTMLElement>(`[data-in=${JSON.stringify(c.in)}]`)] : pieces(block);
        const from = charAt(own, c.at ?? Infinity);
        const r = block.getBoundingClientRect();
        const marks: Spot["marks"] = [];
        if (c.select && c.select > 0) {
          const [a1, a2] = [find(own, c.at ?? 0), find(own, (c.at ?? 0) + c.select)];
          if (a1 && a2) {
            const range = document.createRange();
            range.setStart(...a1);
            range.setEnd(...a2);
            for (const m of range.getClientRects?.() ?? []) if (m.width > 0.5) marks.push({ x: m.left - box.left, y: m.top - box.top, w: m.width, h: m.height });
          }
        }
        const tail = c.select ? charAt(own, (c.at ?? 0) + c.select) : null;
        spots[a.id] = { ...(tail ?? from ?? { x: r.left - box.left, y: r.top - box.top, h: 18 }), tight: !!c.typing, marks, key };
      }
      const pins: Layout["pins"] = {};
      for (const c of comments) {
        const block = node(c.block);
        if (!block) continue;
        const r = block.getBoundingClientRect();
        const p = c.at !== undefined ? charAt(pieces(block), c.at) : null;
        pins[c.id] = { x: Math.max(0, Math.min(box.width - 26, p ? p.x : (c.x ?? 1) * box.width - 13)), y: (p ? p.y - 24 : r.top - box.top) + (c.y ?? 0) };
      }
      const next = { spots, pins, w: box.width, h: box.height };
      // A held image that changes size keeps its pointer: no glide while it stays on the same corner
      setLayout((old) => {
        for (const [k, s] of Object.entries(spots)) if (!s.h) s.tight = old.spots[k]?.key === s.key;
        return JSON.stringify(old) === JSON.stringify(next) ? old : next;
      });
    };
    measure.current();
  });
  React.useEffect(() => {
    if (!page.current || typeof ResizeObserver === "undefined") return;
    const watch = new ResizeObserver(() => measure.current());
    watch.observe(page.current);
    page.current.querySelectorAll("[data-image]").forEach((n) => watch.observe(n));
    void document.fonts?.ready.then(() => measure.current());
    return () => watch.disconnect();
  }, [blocks.length, tab]);

  // The page scrolls along with the one you follow
  const chased = follow !== null ? layout.spots[follow]?.y : undefined;
  React.useEffect(() => {
    const el = scroll.current;
    if (chased === undefined || !el || el.scrollHeight <= el.clientHeight) return;
    if (chased < el.scrollTop + 20 || chased > el.scrollTop + el.clientHeight - 70) el.scrollTo?.({ top: chased - el.clientHeight / 2, behavior: "smooth" });
  }, [chased]);

  // Pointers that left stay a moment where they were, to fade out
  const known = React.useRef<Record<string, Spot>>({});
  Object.assign(known.current, layout.spots);

  const before = React.useRef<Set<string> | null>(null);
  const [said, setSaid] = React.useState("");
  const ids = suggestions.map((s) => s.id).join("\n");
  React.useEffect(() => {
    const old = before.current;
    before.current = new Set(suggestions.map((s) => s.id));
    const news = old ? suggestions.filter((s) => !old.has(s.id)) : [];
    if (news.length) setSaid(news.map((s) => `${name(s.agent)} suggests a change${s.note ? `: ${s.note}` : ""}`).join(". "));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `ids` stands for `suggestions`
  }, [ids]);

  const show = (s: DocSuggestion, el: HTMLElement) => {
    clearTimeout(leave.current);
    const box = page.current!.getBoundingClientRect();
    const r = el.getClientRects()[0] ?? el.getBoundingClientRect();
    const last = [...el.getClientRects()].at(-1) ?? r;
    setOpen({ id: s.id, x: Math.max(4, Math.min(box.width - 244, r.left - box.left)), y: last.bottom - box.top + 5 });
  };
  const hide = () => { clearTimeout(leave.current); leave.current = setTimeout(() => setOpen(null), 180); };
  const asked = suggestions.find((s) => s.id === open?.id);
  const settle = (s: DocSuggestion, act?: (s: DocSuggestion) => void) => {
    const i = suggestions.indexOf(s);
    const next = suggestions[i + 1] ?? suggestions[i - 1];
    setOpen(null);
    (next && root.current?.querySelector<HTMLElement>(`[data-suggestion=${JSON.stringify(next.id)}]`) || scroll.current)?.focus({ preventScroll: true });
    act?.(s);
  };

  /** The text cut into plain pieces and suggestions. */
  const text = (b: { id: string; text?: string }) => {
    const full = b.text ?? "";
    const out: React.ReactNode[] = [];
    let at = 0;
    const plain = (to: number) => { if (to > at || (!full && !out.length)) out.push(<span key={`t${at}`} data-off={at}>{full.slice(at, to)}</span>); at = Math.max(at, to); };
    for (const s of suggestions.filter((o) => o.block === b.id).sort((p, q) => p.at - q.at)) {
      const from = Math.min(full.length, Math.max(0, s.at));
      if (from < at) continue;
      plain(from);
      const cut = full.slice(from, from + (s.remove?.length ?? 0));
      out.push(
        <span
          key={s.id} data-suggestion={s.id} className="ami-cursors__sug" role="button" tabIndex={0} aria-expanded={open?.id === s.id} style={{ "--dye": dye(s.agent) } as React.CSSProperties}
          onFocus={(e) => show(s, e.currentTarget)} onBlur={hide} onPointerEnter={(e) => show(s, e.currentTarget)} onPointerLeave={hide} onClick={(e) => show(s, e.currentTarget)}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") { e.preventDefault(); clearTimeout(leave.current); windowRef.current?.querySelector("button")?.focus(); }
            else if (e.key === "Escape") { e.stopPropagation(); setOpen(null); }
          }}
        >
          <span className="ami-sr">{name(s.agent)} suggests {!cut ? "adding: " : !s.insert ? "removing: " : "replacing: "}</span>
          {cut && <del data-off={from}>{cut}</del>}
          {cut && s.insert && <span className="ami-sr"> with: </span>}
          {s.insert !== undefined && <ins data-in={s.id} data-off={0}>{s.insert}</ins>}
        </span>,
      );
      at = from + cut.length;
    }
    plain(full.length);
    return out;
  };

  const groups: (DocBlock | DocBlock[])[] = [];
  for (const b of blocks) {
    const last = groups.at(-1);
    if (b.kind !== "item") groups.push(b);
    else if (Array.isArray(last)) last.push(b);
    else groups.push([b]);
  }
  const block = (b: DocBlock) => {
    const at = { key: b.id, "data-block": b.id };
    if (b.kind === "title") return <h4 {...at} key={b.id} className="ami-cursors__title">{text(b)}</h4>;
    if (b.kind === "heading") return <h5 {...at} key={b.id}>{text(b)}</h5>;
    if (b.kind === "code") return <pre {...at} key={b.id} className="ami-mono" tabIndex={0} role="region" aria-label="Code">{text(b)}</pre>;
    if (b.kind === "image") {
      return (
        <figure {...at} key={b.id} data-float={b.float} style={{ width: `${Math.min(1, Math.max(0.15, b.width ?? 1)) * 100}%` }}>
          <div data-image="" className={b.loading ? "ami-sheen" : undefined} style={{ aspectRatio: b.ratio ?? 1.6 }}>{b.src && !b.loading && <img src={b.src} alt={b.alt ?? ""} />}</div>
          {b.text && <figcaption>{text(b)}</figcaption>}
        </figure>
      );
    }
    if (b.kind === "table") {
      const [head, ...rows] = b.rows ?? [];
      return (
        <div {...at} key={b.id} className="ami-cursors__table" role="region" aria-label={b.text || "Table"} tabIndex={0}>
          <table>
            {head && <thead><tr>{head.map((c) => <th key={c.id} scope="col" data-block={c.id}>{text(c)}</th>)}</tr></thead>}
            <tbody>{rows.map((r, i) => <tr key={r[0]?.id ?? i}>{r.map((c) => <td key={c.id} data-block={c.id}>{c.tone ? <span className="ami-chip"><i data-tone={c.tone} />{text(c)}</span> : text(c)}</td>)}</tr>)}</tbody>
          </table>
        </div>
      );
    }
    return <p {...at} key={b.id}>{text(b)}</p>;
  };

  const total = agents.reduce((sum, a) => sum + (Number.isFinite(a.cost) ? a.cost! : 0), 0);
  return (
    <section ref={root} className={cx("ami ami-panel ami-cursors", className)} aria-label={title}>
      <Base />
      <SeriesStyle />
      <PanelStyle />
      <MotionStyle />
      <style href="ami-cursors-1" precedence="ami">{css}</style>
      <header className="ami-head">
        <h3>{title}</h3>
        {suggestions.length > 0 && <span className="ami-cursors__count"><Roll text={`${suggestions.length}`} /> {suggestions.length === 1 ? "suggestion" : "suggestions"}</span>}
        <div className="ami-head__end">
          {total > 0 && <span className="ami-cursors__cost"><Roll text={formatCost(total)} /></span>}
          {onAcceptAll && suggestions.length > 1 && <button type="button" className="ami-btn" onClick={onAcceptAll}>Accept all</button>}
          <div className="ami-cursors__faces" role="group" aria-label="Follow an agent">
            {agents.map((a) => {
              const here = cursors[a.id];
              return (
                <button key={a.id} type="button" aria-pressed={follow === a.id} title={a.name} data-here={!!here || undefined} style={{ "--dye": dye(a.id) } as React.CSSProperties} aria-label={`${a.name}${here ? `, ${here.doing ?? "in the document"}` : ", not in the document"}`} onClick={() => setFollow(follow === a.id ? null : a.id)}>
                  <span aria-hidden="true">{a.avatar ?? (Array.from(a.name.trim())[0] ?? "?").toUpperCase()}</span>
                  <svg viewBox="0 0 32 32" aria-hidden="true"><circle cx="16" cy="16" r="14.5" pathLength={1} /></svg>
                </button>
              );
            })}
          </div>
        </div>
      </header>
      {tabs && tabs.length > 0 && (
        <div className="ami-cursors__tabs"><div className="ami-seg" role="group" aria-label="Documents">{tabs.map((t) => <button key={t.id} type="button" aria-pressed={t.id === (tab ?? tabs[0].id)} onClick={() => onTabChange?.(t.id)}>{t.label}</button>)}</div></div>
      )}
      <div ref={scroll} className="ami-cursors__scroll" role="region" aria-label={`${title}, the page`} tabIndex={0} style={{ maxHeight: height }}>
        <div ref={page} key={tab} className="ami-cursors__page ami-swap">
          {!blocks.length && <p className="ami-cursors__none">The document shows up here once someone starts writing.</p>}
          {groups.map((g) => (Array.isArray(g) ? <ul key={g[0].id}>{g.map((b) => <li key={b.id} data-block={b.id}>{text(b)}</li>)}</ul> : block(g)))}
          <div className="ami-cursors__layer" aria-hidden="true">
            {agents.map((a) => {
              const spot = known.current[a.id];
              const c = cursors[a.id];
              if (!spot) return null;
              const gone = !c || !layout.spots[a.id];
              const off = follow !== null && follow !== a.id;
              return (
                <React.Fragment key={a.id}>
                  {!gone && spot.marks.map((m, i) => <i key={`${spot.key}${i}`} className="ami-cursors__mark" data-image={!spot.h || undefined} data-off={off || undefined} style={{ left: m.x, top: m.y, width: m.w, height: m.h, "--dye": dye(a.id) } as React.CSSProperties} />)}
                  <span
                    className="ami-cursors__who" data-gone={gone || undefined} data-off={off || undefined} data-tight={spot.tight || undefined}
                    style={{ transform: `translate(${spot.x}px, ${spot.y}px)`, "--dye": dye(a.id), "--h": `${spot.h}px`, "--room": `${layout.w - spot.x - 4}px` } as React.CSSProperties}
                  >
                    {spot.h > 0 && <i data-still={c?.typing || undefined} />}
                    <svg viewBox="0 0 16 18" width="16" height="18"><path d="M2 2v12l3.4-3 2 4.6 2.4-1-2-4.6H12z" /></svg>
                    <span className="ami-cursors__flag"><b>{a.name}</b>{c?.doing && <span key={c.doing}>{c.doing}</span>}</span>
                  </span>
                </React.Fragment>
              );
            })}
          </div>
          {comments.map((c) => layout.pins[c.id] && (
            <Comment key={c.id} comment={c} agent={name(c.agent)} dye={dye(c.agent)} place={layout.pins[c.id]} side={{ left: layout.pins[c.id].x > layout.w - 230, up: layout.pins[c.id].y > layout.h - 60 && layout.h > 220 }} onResolve={onResolveComment} onReply={onReply} />
          ))}
          {open && asked && (
            <div
              ref={windowRef} id={`${id}-ask`} className="ami-pop ami-pop-in ami-cursors__ask" role="dialog" aria-label={`Suggestion by ${name(asked.agent)}`} style={{ left: open.x, top: open.y }}
              onPointerEnter={() => clearTimeout(leave.current)} onPointerLeave={hide} onFocus={() => clearTimeout(leave.current)} onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) hide(); }}
              onKeyDown={(e) => { if (e.key === "Escape") { e.stopPropagation(); root.current?.querySelector<HTMLElement>(`[data-suggestion=${JSON.stringify(asked.id)}]`)?.focus(); clearTimeout(leave.current); setOpen(null); } }}
            >
              <p><i style={{ background: dye(asked.agent) }} /><b>{name(asked.agent)}</b></p>
              {asked.note && <p>{asked.note}</p>}
              <div>
                <button type="button" className="ami-btn" data-kind="primary" onClick={() => settle(asked, onAccept)}>Accept</button>
                <button type="button" className="ami-btn" onClick={() => settle(asked, onReject)}>Reject</button>
              </div>
            </div>
          )}
        </div>
      </div>
      <span className="ami-sr" role="status">{said}</span>
    </section>
  );
}

const css = `
.ami-cursors { container-type: inline-size; max-width: 760px; }
.ami-cursors__cost { color: var(--muted); }
.ami-cursors__faces { display: flex; gap: 6px; padding-right: 4px; }
.ami-cursors__faces button { position: relative; display: grid; place-items: center; width: 32px; height: 32px; padding: 0; border: 0; border-radius: 50%; background: none; cursor: pointer; }
.ami-cursors__faces button > span { display: grid; place-items: center; width: 24px; height: 24px; border: 1px solid var(--line); border-radius: 50%; background: var(--surface); font-size: 12px; font-weight: 600; overflow: hidden; transition: background-color 200ms; }
.ami-cursors__faces button:hover > span { border-color: var(--strong); }
.ami-cursors__faces button[aria-pressed="true"] > span { border-color: var(--dye); background: color-mix(in srgb, var(--dye) 18%, var(--surface)); }
.ami-cursors__faces svg { position: absolute; inset: 0; fill: none; stroke: var(--dye); stroke-width: 2; stroke-linecap: round; opacity: 0; transition: opacity 400ms; }
.ami-cursors__faces circle { stroke-dasharray: 0.3 0.7; }
.ami-cursors__faces button[data-here] svg { opacity: 1; animation: ami-cursors-turn 1.6s linear infinite; }
.ami-cursors__tabs { padding: 8px 12px; border-bottom: 1px solid var(--line); overflow-x: auto; }
.ami-cursors__scroll { overflow: hidden auto; }
.ami-cursors__scroll:focus-visible { outline-offset: -2px; }
.ami-cursors__page { position: relative; isolation: isolate; padding: 30px 44px 56px; color: var(--body); font-size: 15px; line-height: 1.7; overflow-wrap: anywhere; }
.ami-cursors__page > :is(p, ul, pre, figure, .ami-cursors__table) { margin: 0 0 14px; }
.ami-cursors__page .ami-cursors__title { margin-bottom: 14px; color: var(--ink); font-size: 24px; font-weight: 600; letter-spacing: -0.03em; line-height: 1.25; }
.ami-cursors__page h5 { margin: 20px 0 6px; color: var(--ink); font-size: 16px; font-weight: 600; letter-spacing: -0.02em; }
.ami-cursors__page li { position: relative; padding: 2px 0 2px 18px; }
.ami-cursors__page li::before { content: ""; position: absolute; left: 3px; top: 0.95em; width: 5px; height: 5px; border-radius: 50%; background: var(--strong); }
.ami-cursors__page pre { padding: 11px 13px; border: 1px solid var(--line); border-radius: 6px; background: var(--bg); font-size: 13px; line-height: 1.6; overflow: auto; }
.ami-cursors__none { color: var(--muted); }
.ami-cursors__page figure { transition: width 500ms var(--ease); }
.ami-cursors__page figure[data-float="left"] { float: left; margin: 5px 18px 10px 0; }
.ami-cursors__page figure[data-float="right"] { float: right; margin: 5px 0 10px 18px; }
.ami-cursors__page [data-image] > img { display: block; width: 100%; height: 100%; object-fit: cover; animation: ami-swap 420ms var(--ease); }
.ami-cursors__page div[data-image] { border-radius: 6px; background: var(--fill); overflow: hidden; }
.ami-cursors__page figcaption { margin-top: 5px; color: var(--muted); font-size: 12px; }
.ami-cursors__table { overflow-x: auto; }
.ami-cursors__table table { width: 100%; border-collapse: collapse; font-size: 14px; }
.ami-cursors__table :is(th, td) { padding: 6px 12px 6px 0; border-bottom: 1px solid var(--line); text-align: left; font-weight: 400; }
.ami-cursors__table th { color: var(--muted); font-size: 12px; }
.ami-cursors__table tbody tr { animation: ami-in 320ms var(--ease) backwards; }
.ami-cursors__table .ami-chip i { width: 6px; height: 6px; border-radius: 50%; background: var(--strong); }
.ami-cursors__table .ami-chip i[data-tone="good"] { background: var(--good); }
.ami-cursors__table .ami-chip i[data-tone="warn"] { background: var(--warn); }
.ami-cursors__table .ami-chip i[data-tone="bad"] { background: var(--bad); }
.ami-cursors__sug { border-radius: 3px; cursor: pointer; }
.ami-cursors__sug :is(del, ins) { padding: 1px 0; border-radius: 2px; background: color-mix(in srgb, var(--dye) 13%, var(--surface)); color: var(--ink); text-decoration-color: var(--dye); text-decoration-thickness: 1.5px; animation: ami-cursors-fill 500ms ease-out; }
.ami-cursors__sug ins { text-decoration-line: underline; text-underline-offset: 3px; }
.ami-cursors__sug del ~ ins { margin-left: 2px; }
.ami-cursors__sug del { color: var(--muted); background: var(--surface); }
.ami-cursors__sug:is(:hover, [aria-expanded="true"]) ins { background: color-mix(in srgb, var(--dye) 22%, var(--surface)); }
.ami-cursors__layer { position: absolute; inset: 0; pointer-events: none; }
.ami-cursors__mark { position: absolute; z-index: -1; border-radius: 2px; background: color-mix(in srgb, var(--dye) 20%, var(--surface)); animation: ami-cursors-fade 260ms ease-out; transition: opacity 200ms; }
.ami-cursors__mark[data-image] { border: 2px solid var(--dye); border-radius: 6px; background: none; }
.ami-cursors__mark[data-off] { opacity: 0.3; }
.ami-cursors__who { position: absolute; z-index: 2; top: 0; left: 0; width: 0; height: 0; transition: transform 460ms cubic-bezier(0.35, 0, 0.1, 1), opacity 260ms; }
.ami-cursors__who[data-tight] { transition: transform 90ms linear, opacity 260ms; }
.ami-cursors__who[data-gone] { opacity: 0; }
.ami-cursors__who[data-off]:not([data-gone]) { opacity: 0.25; }
.ami-cursors__who > i { position: absolute; top: 0; left: -1px; width: 2px; height: var(--h); background: var(--dye); animation: ami-cursors-blink 1.1s steps(1) infinite; }
.ami-cursors__who > i[data-still] { animation: none; }
.ami-cursors__who > svg { position: absolute; top: calc(var(--h) - 5px); left: 1px; fill: var(--dye); stroke: var(--surface); stroke-width: 1.3; stroke-linejoin: round; animation: ami-cursors-pop 260ms var(--ease); }
.ami-cursors__flag { position: absolute; top: calc(var(--h) + 9px); left: 0; translate: min(13px, calc(var(--room) - 100%)); display: flex; width: max-content; gap: 6px; padding: 2px 8px; border-radius: 5px; border-bottom: 2px solid var(--dye); background: var(--ink); color: var(--surface); font-size: 12px; line-height: 17px; white-space: nowrap; animation: ami-cursors-pop 260ms var(--ease); }
.ami-cursors__flag b { font-weight: 500; }
.ami-cursors__flag > span { max-width: 180px; overflow: hidden; text-overflow: ellipsis; animation: ami-cursors-slide 320ms var(--ease); }
.ami-cursors__pin { position: absolute; z-index: 1; width: 26px; height: 26px; }
.ami-cursors__pin[data-open] { z-index: 4; }
.ami-cursors__dot { position: relative; z-index: 1; display: grid; place-items: center; width: 26px; height: 26px; padding: 0; border: 2px solid var(--dye); border-radius: 50% 50% 50% 4px; background: var(--ink); color: var(--surface); font-size: 12px; font-weight: 600; line-height: 1; cursor: pointer; transition: transform 240ms var(--ease); }
.ami-cursors__pin[data-open] .ami-cursors__dot { transform: translate(7px, 7px) scale(0.86); }
.ami-cursors__pin[data-open][data-left] .ami-cursors__dot { transform: translate(-7px, 7px) scale(0.86); }
.ami-cursors__pin[data-open][data-up] .ami-cursors__dot { transform: translate(7px, -7px) scale(0.86); }
.ami-cursors__pin[data-open][data-left][data-up] .ami-cursors__dot { transform: translate(-7px, -7px) scale(0.86); }
.ami-cursors__note { position: absolute; top: 0; left: 0; width: 230px; padding: 10px 10px 10px 40px; font-size: 13px; line-height: 1.45; opacity: 0; transform: scale(0.12); transform-origin: 13px 13px; visibility: hidden; transition: transform 240ms var(--ease), opacity 160ms, visibility 240ms; }
.ami-cursors__pin[data-open] .ami-cursors__note { opacity: 1; transform: none; visibility: visible; }
.ami-cursors__pin[data-left] .ami-cursors__note { left: auto; right: 0; padding: 10px 40px 10px 12px; transform-origin: calc(100% - 13px) 13px; }
.ami-cursors__pin[data-up] .ami-cursors__note { top: auto; bottom: 0; transform-origin: 13px calc(100% - 13px); }
.ami-cursors__note p { color: var(--body); }
.ami-cursors__note p:first-child { display: flex; align-items: center; justify-content: space-between; min-height: 22px; color: var(--ink); }
.ami-cursors__note b { font-weight: 500; }
.ami-cursors__note .ami-btn { min-height: 24px; padding: 0 5px; }
.ami-cursors__note .ami-input { min-height: 30px; margin-top: 8px; }
.ami-cursors__ask { position: absolute; z-index: 5; width: 240px; padding: 10px 12px 12px; font-size: 13px; line-height: 1.45; }
.ami-cursors__ask p { display: flex; align-items: center; gap: 7px; }
.ami-cursors__ask i { width: 8px; height: 8px; border-radius: 50%; }
.ami-cursors__ask b { color: var(--ink); font-weight: 500; }
.ami-cursors__ask > div { display: flex; gap: 6px; margin-top: 9px; }
.ami-cursors__ask .ami-btn { min-height: 28px; }
@keyframes ami-cursors-turn { to { transform: rotate(360deg); } }
@keyframes ami-cursors-blink { 50% { opacity: 0; } }
@keyframes ami-cursors-fade { from { opacity: 0; } }
@keyframes ami-cursors-fill { from { background: transparent; } }
@keyframes ami-cursors-pop { from { opacity: 0; transform: scale(0.4); } }
@keyframes ami-cursors-slide { from { opacity: 0; max-width: 0; } }
@container (max-width: 520px) { .ami-cursors__page { padding: 22px 18px 52px; } .ami-cursors__count { display: none; } .ami-cursors__page figure[data-float] { max-width: 50%; } .ami-cursors__flag > span { max-width: 110px; } }
`;
