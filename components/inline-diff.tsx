"use client";

import * as React from "react";

/*
 * Inline Diff: a rewrite of your text shown inside it. Take or leave each change with a key, a
 * click or all at once. Self-contained; MIT, amami-ui.
 */

export type DiffSegment = { type: "equal"; text: string } | { type: "change"; remove: string; insert: string };

export type InlineDiffHandle = {
  highlight: (index: number | null) => void;
  accept: (index: number) => void;
  reject: (index: number) => void;
  acceptAll: () => void;
  rejectAll: () => void;
  undo: () => void;
  reset: () => void;
};

export type InlineDiffProps = {
  original?: string;
  suggested?: string;
  /** Ready-made segments instead of `original` and `suggested` */
  changes?: DiffSegment[];
  /** The text so far; undecided changes keep the original words */
  onChange?: (text: string) => void;
  /** The final text, once the last change is decided */
  onDone?: (text: string) => void;
  /** Who suggests what, above the text */
  label?: string;
  ref?: React.Ref<InlineDiffHandle>;
  className?: string;
};

/* amami:shared core panel icon motion roll seen */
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

const split = (text: string) => text.match(/\s+|[\p{L}\p{N}_'’]+|[^\s\p{L}\p{N}_]/gu) ?? [];

/** Word by word, with neighbouring changes joined into one. */
export function diffWords(original: string, suggested: string): DiffSegment[] {
  const a = split(original);
  const b = split(suggested);
  let head = 0;
  while (head < a.length && head < b.length && a[head] === b[head]) head++;
  let tail = 0;
  while (tail < a.length - head && tail < b.length - head && a[a.length - 1 - tail] === b[b.length - 1 - tail]) tail++;
  const from = a.slice(head, a.length - tail);
  const to = b.slice(head, b.length - tail);
  const out: DiffSegment[] = [];
  const same = (text: string) => {
    if (!text) return;
    const last = out.at(-1);
    if (last?.type === "equal") last.text += text; else out.push({ type: "equal", text });
  };
  const change = (remove: string, insert: string) => {
    if (!remove && !insert) return;
    const last = out.at(-1);
    const before = out.at(-2);
    if (last?.type === "change") { last.remove += remove; last.insert += insert; }
    // Only a space between two changes: they read as one
    else if (last?.type === "equal" && !last.text.trim() && before?.type === "change") {
      out.pop();
      before.remove += last.text + remove;
      before.insert += last.text + insert;
    } else out.push({ type: "change", remove, insert });
  };
  same(a.slice(0, head).join(""));
  if (from.length * to.length > 4_000_000) change(from.join(""), to.join(""));
  else {
    const wide = to.length + 1;
    const best = new Uint32Array((from.length + 1) * wide);
    for (let i = from.length - 1; i >= 0; i--) for (let j = to.length - 1; j >= 0; j--) {
      best[i * wide + j] = from[i] === to[j] ? best[(i + 1) * wide + j + 1] + 1 : Math.max(best[(i + 1) * wide + j], best[i * wide + j + 1]);
    }
    for (let i = 0, j = 0; i < from.length || j < to.length;) {
      if (i < from.length && j < to.length && from[i] === to[j]) { same(from[i]); i++; j++; }
      else if (j >= to.length || (i < from.length && best[(i + 1) * wide + j] >= best[i * wide + j + 1])) change(from[i++], "");
      else change("", to[j++]);
    }
  }
  same(a.slice(a.length - tail).join(""));
  return out;
}

type Choice = "accepted" | "rejected";
type Choices = Record<number, Choice>;

export function InlineDiff({ original = "", suggested = "", changes, ...rest }: InlineDiffProps) {
  const key = changes ? JSON.stringify(changes) : `${original}\u0000${suggested}`;
  // A new suggestion starts a new review
  return <Review key={key} original={original} suggested={suggested} changes={changes} {...rest} />;
}

function Review({ original = "", suggested = "", changes, onChange, onDone, label, ref, className }: InlineDiffProps) {
  const root = React.useRef<HTMLElement>(null);
  const card = React.useRef<HTMLDivElement>(null);
  const pop = React.useRef<HTMLDivElement>(null);
  const segments = React.useMemo(() => changes ?? diffWords(original, suggested), [changes, original, suggested]);
  const total = segments.filter((s) => s.type === "change").length;
  const [choices, setChoices] = React.useState<Choices>({});
  const [past, setPast] = React.useState<Choices[]>([]);
  const [hover, setHover] = React.useState<number | null>(null);
  const [focus, setFocus] = React.useState<number | null>(null);
  const [marked, setMarked] = React.useState<number | null>(null);
  const [said, setSaid] = React.useState("");
  const leave = React.useRef<ReturnType<typeof setTimeout>>(undefined);
  useSeen(root);
  React.useEffect(() => () => clearTimeout(leave.current), []);

  const pending = Array.from({ length: total }, (_, i) => i).filter((i) => !choices[i]);
  const over = total > 0 && !pending.length;
  const open = [hover, focus, marked].find((i) => i !== null && i !== undefined && !choices[i] && i < total) ?? null;
  const node = (i: number) => card.current?.querySelector<HTMLElement>(`[data-change="${i}"]`);
  const undoButton = () => root.current?.querySelector<HTMLElement>(`[data-bar="${"over"}"] [data-act="undo"]`);
  const textWith = (c: Choices) => {
    let n = 0;
    return segments.map((s) => (s.type === "equal" ? s.text : c[n++] === "accepted" ? s.insert : s.remove)).join("");
  };

  const settle = (next: Choices, message: string) => {
    const left = total - Object.keys(next).length;
    setPast((p) => [...p, choices]);
    setChoices(next);
    setHover(null);
    setMarked(null);
    setSaid(`${message}. ${left ? `${left} left` : "All changes reviewed"}.`);
    onChange?.(textWith(next));
    if (!left) onDone?.(textWith(next));
  };
  const decide = (i: number, choice: Choice) => {
    if (i < 0 || i >= total || choices[i]) return;
    const next = pending.find((p) => p > i) ?? pending.find((p) => p !== i);
    const held = card.current?.contains(document.activeElement) && document.activeElement === node(i);
    settle({ ...choices, [i]: choice }, choice === "accepted" ? "Accepted" : "Rejected");
    if (next === undefined) requestAnimationFrame(() => undoButton()?.focus());
    else if (held) node(next)?.focus();
  };
  const all = (choice: Choice) => {
    if (!pending.length) return;
    settle({ ...choices, ...Object.fromEntries(pending.map((i) => [i, choice])) }, choice === "accepted" ? "Accepted all" : "Rejected all");
    requestAnimationFrame(() => undoButton()?.focus());
  };
  const undo = () => {
    const last = past.at(-1);
    if (!last) return;
    const back = Object.keys(choices).map(Number).find((i) => !last[i]);
    const was = over;
    setPast(past.slice(0, -1));
    setChoices(last);
    setSaid(`Undone. ${total - Object.keys(last).length} left.`);
    onChange?.(textWith(last));
    if (was && back !== undefined) requestAnimationFrame(() => node(back)?.focus());
  };
  const show = (i: number) => {
    const el = node(i);
    const box = el?.getBoundingClientRect();
    if (!box || (box.top >= 50 && box.bottom <= window.innerHeight)) return;
    el?.scrollIntoView?.({ block: "center", behavior: window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  };
  const step = (by: number) => {
    if (!pending.length) return;
    const at = pending.indexOf(focus ?? marked ?? -1);
    const next = pending[at < 0 ? (by > 0 ? 0 : pending.length - 1) : (at + by + pending.length) % pending.length];
    if (focus !== null) node(next)?.focus({ preventScroll: true });
    else setMarked(next);
    show(next);
  };

  React.useImperativeHandle(ref, () => ({
    highlight: (i) => { setMarked(i); if (i !== null) show(i); },
    accept: (i) => decide(i, "accepted"),
    reject: (i) => decide(i, "rejected"),
    acceptAll: () => all("accepted"),
    rejectAll: () => all("rejected"),
    undo,
    reset: () => { setChoices({}); setPast([]); setMarked(null); setSaid(""); },
  }));

  // Above the change, or below it when it is on the first line; it glides once it is up
  const up = React.useRef(false);
  React.useLayoutEffect(() => {
    const el = pop.current;
    const box = card.current;
    if (open === null || !el || !box) { up.current = false; return; }
    const put = () => {
      const lines = node(open)?.getClientRects();
      if (!lines?.length) return;
      const frame = box.getBoundingClientRect();
      const r = lines[0];
      const x = Math.max(6, Math.min(box.clientWidth - el.offsetWidth - 6, r.left + r.width / 2 - frame.left - el.offsetWidth / 2));
      const above = r.top - frame.top - el.offsetHeight - 4;
      const y = above < -46 || (above < 0 && !label) ? lines[lines.length - 1].bottom - frame.top + 4 : above;
      if (!up.current) el.style.transition = "none";
      el.style.transform = `translate(${x}px, ${y}px)`;
      if (!up.current) { void el.offsetWidth; el.style.transition = ""; up.current = true; }
    };
    put();
    if (typeof ResizeObserver === "undefined") return;
    const watch = new ResizeObserver(put);
    watch.observe(box);
    return () => watch.disconnect();
  }, [open, label]);

  const enter = (i: number) => { clearTimeout(leave.current); setHover(i); };
  const exit = () => { clearTimeout(leave.current); leave.current = setTimeout(() => setHover(null), 160); };
  const hold = (e: React.PointerEvent | React.MouseEvent) => e.preventDefault();

  let n = -1;
  return (
    <section ref={root} className={cx("ami ami-panel ami-idiff", className)} aria-label={label ?? "Suggested changes"}>
      <Base />
      <PanelStyle />
      <MotionStyle />
      <style href="ami-idiff-1" precedence="ami">{css}</style>
      {label && <p className="ami-idiff__label">{label}</p>}
      <div ref={card} className="ami-idiff__card">
        <p className="ami-idiff__text">
          {segments.map((s, k) => {
            if (s.type === "equal") return <React.Fragment key={k}>{s.text}</React.Fragment>;
            const i = ++n;
            const choice = choices[i];
            const [remove, insert] = [s.remove.trim(), s.insert.trim()];
            const [before, between] = !remove ? ["add “", ""] : !insert ? ["remove “", ""] : ["replace “", "” with “"];
            return (
              <span
                key={k} data-change={i} data-choice={choice} data-open={open === i || undefined}
                {...(choice ? {} : {
                  role: "button", tabIndex: 0,
                  onFocus: () => { setFocus(i); setMarked(null); }, onBlur: () => setFocus((f) => (f === i ? null : f)),
                  onPointerEnter: () => enter(i), onPointerLeave: exit,
                  onKeyDown: (e: React.KeyboardEvent) => {
                    if (e.metaKey || e.ctrlKey || e.altKey) return;
                    const key = e.key.toLowerCase();
                    if (["y", "enter", "n", "backspace"].includes(key)) { e.preventDefault(); if (!e.repeat) decide(i, key === "y" || key === "enter" ? "accepted" : "rejected"); }
                    else if (key === "escape") { e.preventDefault(); setMarked(null); setHover(null); (e.currentTarget as HTMLElement).blur(); }
                  },
                })}
              >
                {!choice && <span className="ami-sr">Suggestion {i + 1} of {total}: {before}</span>}
                {s.remove && <del aria-hidden={choice === "accepted" || undefined} data-off={choice === "accepted" || undefined}>{s.remove}</del>}
                {!choice && between && <span className="ami-sr">{between}</span>}
                {s.insert && <ins aria-hidden={choice === "rejected" || undefined} data-off={choice === "rejected" || undefined}>{s.insert}</ins>}
                {!choice && <span className="ami-sr">”. Press Y to accept, N to reject</span>}
              </span>
            );
          })}
          {!segments.length && <span className="ami-idiff__none">Suggested changes to your text show up here.</span>}
        </p>
        {open !== null && (
          <div ref={pop} className="ami-idiff__pop" onPointerEnter={() => enter(open)} onPointerLeave={exit}>
            <div className="ami-pop" role="group" aria-label={`Suggestion ${open + 1}`}>
              <button type="button" className="ami-btn" data-kind="quiet" tabIndex={-1} onPointerDown={hold} onMouseDown={hold} onClick={() => decide(open, "rejected")}>Reject<kbd aria-hidden="true">N</kbd></button>
              <button type="button" className="ami-btn" data-kind="primary" tabIndex={-1} onPointerDown={hold} onMouseDown={hold} onClick={() => decide(open, "accepted")}>Accept<kbd aria-hidden="true">Y</kbd></button>
            </div>
          </div>
        )}
      </div>
      {total > 0 && (
        <footer onKeyDown={(e) => { if (e.key === "Escape" && marked !== null) { e.preventDefault(); setMarked(null); } }}>
          <div data-bar="live" data-on={!over || undefined} inert={over}>
            <span className="ami-idiff__left"><Roll text={`${pending.length}`} /> of {total}<span> left</span></span>
            <span className="ami-idiff__steps">
              <button type="button" className="ami-btn" data-kind="quiet" aria-label="Previous change" onPointerDown={hold} onMouseDown={hold} onClick={() => step(-1)}><Icon name="left" size={14} /></button>
              <button type="button" className="ami-btn" data-kind="quiet" aria-label="Next change" onPointerDown={hold} onMouseDown={hold} onClick={() => step(1)}><Icon name="right" size={14} /></button>
            </span>
            <span className="ami-idiff__acts">
              <button type="button" className="ami-btn" data-kind="quiet" data-act="undo" aria-label="Undo" disabled={!past.length} onClick={undo}><Icon name="undo" size={14} /></button>
              <button type="button" className="ami-btn" onClick={() => all("rejected")}>Reject all</button>
              <button type="button" className="ami-btn" data-kind="primary" onClick={() => all("accepted")}>Accept all</button>
            </span>
          </div>
          <div data-bar="over" data-on={over || undefined} inert={!over}>
            <span className="ami-idiff__ok">
              <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><circle cx="8" cy="8" r="7" />{over && <path className="ami-draw" pathLength={1} d="M5 8.3 7.2 10.5 11 6" />}</svg>
              All changes reviewed
            </span>
            <span className="ami-idiff__acts"><button type="button" className="ami-btn" data-act="undo" onClick={undo}><Icon name="undo" size={14} />Undo</button></span>
          </div>
        </footer>
      )}
      <span className="ami-sr" role="status">{said}</span>
    </section>
  );
}

const css = `
.ami-idiff { container-type: inline-size; max-width: 620px; overflow: visible; }
.ami-idiff__label { padding: 10px 16px; border-bottom: 1px solid var(--line); border-radius: 12px 12px 0 0; background: var(--bg); color: var(--muted); font-size: 12px; overflow-wrap: anywhere; }
.ami-idiff__card { position: relative; }
.ami-idiff__text { padding: 16px; font-size: 15px; line-height: 1.75; overflow-wrap: anywhere; white-space: pre-wrap; }
.ami-idiff__none { color: var(--muted); }
.ami-idiff [data-change] { border-radius: 4px; }
.ami-idiff [data-change] .ami-sr { user-select: none; }
.ami-idiff [data-change][role] { cursor: pointer; }
.ami-idiff :is(del, ins) { border-radius: 3px; padding: 2px 0; text-decoration-thickness: 1px; transition: font-size 280ms var(--ease), margin 280ms var(--ease), color 280ms, background-color 280ms, text-decoration-color 280ms; -webkit-box-decoration-break: clone; box-decoration-break: clone; }
.ami-idiff del ~ ins { margin-left: 3px; }
.ami-idiff [data-choice] ins { margin-left: 0; }
.ami-idiff del { background: color-mix(in srgb, var(--bad) 8%, var(--surface)); color: var(--bad); text-decoration-line: line-through; }
.ami-idiff ins { background: color-mix(in srgb, var(--good) 10%, var(--surface)); color: var(--good); text-decoration-line: underline; text-underline-offset: 3px; }
.ami-idiff [data-open] del { background: color-mix(in srgb, var(--bad) 13%, var(--surface)); }
.ami-idiff [data-open] ins { background: color-mix(in srgb, var(--good) 15%, var(--surface)); }
/* The kept side becomes plain text, the other shrinks away */
.ami-idiff [data-choice] :is(del, ins) { background: transparent; color: var(--ink); text-decoration-color: transparent; }
.ami-idiff [data-choice] [data-off] { font-size: 0; color: transparent; user-select: none; }
.ami-idiff__pop { position: absolute; z-index: 4; top: 0; left: 0; transition: transform 240ms var(--ease); }
.ami-idiff__pop > div { display: flex; gap: 2px; padding: 3px; border-radius: 9px; animation: ami-idiff-up 180ms var(--ease); }
.ami-idiff__pop .ami-btn { min-height: 28px; padding: 0 8px; font-size: 12px; }
.ami-idiff__pop kbd { min-width: 16px; padding: 0 4px; border: 1px solid currentColor; border-radius: 4px; font-size: 11px; line-height: 15px; }
.ami-idiff footer { display: grid; border-top: 1px solid var(--line); }
.ami-idiff footer > div { grid-area: 1 / 1; display: flex; align-items: center; flex-wrap: wrap; gap: 4px 8px; min-height: 52px; padding: 9px 10px 9px 16px; opacity: 0; visibility: hidden; filter: blur(3px); transition: opacity 240ms, filter 240ms, visibility 240ms; }
.ami-idiff footer > div[data-on] { opacity: 1; visibility: visible; filter: none; }
.ami-idiff__left { color: var(--muted); white-space: nowrap; }
.ami-idiff__steps { display: flex; }
.ami-idiff__steps .ami-btn, .ami-idiff [data-bar="live"] [data-act="undo"] { padding: 0 8px; }
.ami-idiff__acts { display: flex; gap: 6px; margin-left: auto; }
.ami-idiff__ok { display: flex; align-items: center; gap: 8px; }
.ami-idiff__ok svg { fill: none; stroke: var(--surface); stroke-width: 1.7; stroke-linecap: round; stroke-linejoin: round; }
.ami-idiff__ok circle { fill: var(--ink); stroke: none; }
.ami-idiff__ok .ami-draw { animation-duration: 420ms; animation-delay: 160ms; }
@keyframes ami-idiff-up { from { opacity: 0; transform: translateY(5px); } }
@container (max-width: 400px) { .ami-idiff__steps, .ami-idiff__left > span:last-child { display: none; } .ami-idiff footer > div { padding-left: 12px; } .ami-idiff__acts { gap: 4px; } .ami-idiff__acts .ami-btn { padding: 0 9px; } }
@media (pointer: coarse) { .ami-idiff__pop kbd { display: none; } .ami-idiff__pop .ami-btn { min-height: 40px; padding: 0 14px; } }
`;
