"use client";

import * as React from "react";

/*
 * Combobox: type to narrow a list, pick one or many, and create what is missing.
 * Self-contained; MIT, amami-ui.
 */

export type ComboboxOption = {
  value: string;
  label: string;
  hint?: string;
  /** Image URL, or true for the first letter */
  avatar?: string | true;
  /** A small dot, for labels and tags */
  color?: string;
  icon?: React.ReactNode;
  /** Options with the same group are listed under one title */
  group?: string;
  /** Found by these words too */
  keywords?: string[];
};

export type ComboboxProps = {
  options: ComboboxOption[];
  /** Pick many as chips, or one */
  multiple?: boolean;
  value?: string[];
  defaultValue?: string[];
  onChange?: (value: string[], options: ComboboxOption[]) => void;
  placeholder?: string;
  /** Offer to create what was typed when no option is called that */
  creatable?: boolean;
  onCreate?: (text: string) => ComboboxOption | void;
  createLabel?: (text: string) => string;
  /** The rest is counted in a "+3" chip */
  maxVisibleTags?: number;
  label?: string;
  defaultOpen?: boolean;
  emptyText?: string;
  className?: string;
};

/* amami:shared core controlled motion roll morph panel icon face */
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

const isQuiet = () => !window.matchMedia || window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** The items, plus those that just left, still in their old places for `ms` so they can fold away. */
function useParting<T>(items: T[], id: (item: T) => string, ms = 260) {
  const last = React.useRef(items);
  const [gone, setGone] = React.useState<Array<{ item: T; after?: string }>>([]);
  React.useLayoutEffect(() => {
    const before = last.current;
    last.current = items;
    const here = new Set(items.map(id));
    const left = before.flatMap((item, i) => (here.has(id(item)) ? [] : [{ item, after: before[i - 1] && id(before[i - 1]) }]));
    if (left.length && !isQuiet()) setGone((g) => [...g.filter((x) => !left.some((l) => id(l.item) === id(x.item))), ...left]);
  });
  React.useEffect(() => {
    if (!gone.length) return;
    const timer = setTimeout(() => setGone([]), ms);
    return () => clearTimeout(timer);
  }, [gone, ms]);
  const out = items.map((item) => ({ item, leaving: false }));
  for (const { item, after } of gone) {
    if (!out.some((o) => id(o.item) === id(item))) out.splice(after === undefined ? 0 : out.findIndex((o) => id(o.item) === after) + 1, 0, { item, leaving: true });
  }
  return out;
}

/** Puts `bar` behind the row marked [data-at]. It glides from row to row, but appears in place. */
function useGlideBar(list: React.RefObject<HTMLElement | null>, bar: React.RefObject<HTMLElement | null>) {
  React.useLayoutEffect(() => {
    const el = bar.current;
    const row = list.current?.querySelector<HTMLElement>("[data-at]");
    if (!el) return;
    if (!row) { el.style.opacity = "0"; return; }
    const fresh = el.style.opacity !== "1";
    if (fresh) el.style.transition = "none";
    el.style.transform = `translateY(${row.offsetTop}px)`;
    el.style.height = `${row.offsetHeight}px`;
    el.style.opacity = "1";
    if (fresh) { void el.offsetWidth; el.style.transition = ""; }
  });
}

function Sign({ option }: { option: ComboboxOption }) {
  if (option.avatar) return <Face name={option.label} logo={option.avatar === true ? undefined : <img src={option.avatar} alt="" />} />;
  if (option.icon) return <span className="ami-combo__icon" aria-hidden="true">{option.icon}</span>;
  return option.color ? <i className="ami-combo__dot" style={{ background: option.color }} /> : null;
}

function Match({ text, query }: { text: string; query: string }) {
  const at = query ? text.toLowerCase().indexOf(query.toLowerCase()) : -1;
  return at < 0 ? <>{text}</> : <>{text.slice(0, at)}<b>{text.slice(at, at + query.length)}</b>{text.slice(at + query.length)}</>;
}

const CREATE = "\0create";

export function Combobox({
  options, multiple = true, value, defaultValue = [], onChange, placeholder = "Search…", creatable = false, onCreate, createLabel = (t) => `Create “${t}”`,
  maxVisibleTags, label, defaultOpen = false, emptyText = "No results", className,
}: ComboboxProps) {
  const id = React.useId();
  const root = React.useRef<HTMLDivElement>(null);
  const field = React.useRef<HTMLDivElement>(null);
  const input = React.useRef<HTMLInputElement>(null);
  const pop = React.useRef<HTMLDivElement>(null);
  const bar = React.useRef<HTMLSpanElement>(null);
  const [made, setMade] = React.useState<ComboboxOption[]>([]);
  const [picked, setPicked] = useControlled<string[]>(value, defaultValue);
  const [open, setOpen] = React.useState(defaultOpen);
  const [query, setQuery] = React.useState("");
  const [at, setAt] = React.useState<string | null>(null);
  const [armed, setArmed] = React.useState(false);
  const [said, setSaid] = React.useState("");
  useMorph(field, 220);
  useMorph(pop, 220);
  useGlideBar(pop, bar);

  const all = [...options, ...made.filter((m) => !options.some((o) => o.value === m.value))];
  const find = (v: string): ComboboxOption => all.find((o) => o.value === v) ?? { value: v, label: v };
  const text = query.trim();
  const low = text.toLowerCase();
  const found = all.filter((o) => [o.label, o.hint, ...(o.keywords ?? [])].some((s) => s?.toLowerCase().includes(low)));
  const groups = [...new Set(found.map((o) => o.group ?? ""))].map((name) => ({ name, items: found.filter((o) => (o.group ?? "") === name) }));
  const canCreate = creatable && !!text && !all.some((o) => o.label.toLowerCase() === low);
  const rows = [...groups.flatMap((g) => g.items.map((o) => o.value)), ...(canCreate ? [CREATE] : [])];
  const active = open ? (at !== null && rows.includes(at) ? at : rows[0]) : undefined;
  const rowId = (v: string) => `${id}-row-${rows.indexOf(v)}`;

  React.useEffect(() => {
    if (open && at) pop.current?.querySelector("[data-at]")?.scrollIntoView?.({ block: "nearest" });
  }, [open, at]);

  const commit = (next: string[], extra?: ComboboxOption) => {
    setPicked(next);
    onChange?.(next, next.map((v) => (extra?.value === v ? extra : find(v))));
  };
  const close = () => { setOpen(false); setAt(null); };
  const remove = (v: string) => {
    const next = picked.filter((p) => p !== v);
    commit(next);
    setArmed(false);
    setSaid(`${find(v).label} removed, ${next.length} selected`);
  };
  const add = (o: ComboboxOption) => {
    const next = multiple ? [...picked.filter((p) => p !== o.value), o.value] : [o.value];
    commit(next, o);
    setSaid(`${o.label} added, ${next.length} selected`);
  };
  const choose = (v: string | undefined) => {
    if (v === undefined) return;
    if (v === CREATE) {
      const option = onCreate?.(text) ?? { value: text, label: text };
      setMade((m) => [...m.filter((x) => x.value !== option.value), option]);
      add(option);
      setAt(option.value);
    } else {
      if (!picked.includes(v)) add(find(v));
      else if (multiple) remove(v);
      setAt(v);
    }
    setQuery("");
    setArmed(false);
    if (!multiple) close();
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.nativeEvent.isComposing) return;
    if (e.key !== "Backspace" && armed) setArmed(false);
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (!open) return setOpen(true);
      if (!rows.length) return;
      const i = rows.indexOf(active!) + (e.key === "ArrowDown" ? 1 : -1);
      setAt(rows[(i + rows.length) % rows.length]);
    } else if (e.key === "Enter" && open) {
      e.preventDefault();
      choose(active);
    } else if (e.key === "Backspace" && !query && picked.length) {
      e.preventDefault();
      if (e.repeat && armed) return;
      const last = picked[picked.length - 1];
      if (armed || !multiple) remove(last);
      else { setArmed(true); setSaid(`Press Backspace again to remove ${find(last).label}`); }
    } else if (e.key === "Escape" && (open || query)) {
      e.preventDefault();
      e.stopPropagation();
      if (open) close(); else setQuery("");
    }
  };

  const max = maxVisibleTags === undefined || !multiple ? Infinity : Math.max(0, maxVisibleTags);
  // The chip about to be removed has to be in sight
  const shown = picked.length <= max ? picked : armed ? [...picked.slice(0, Math.max(0, max - 1)), picked[picked.length - 1]] : picked.slice(0, max);
  const hidden = picked.filter((p) => !shown.includes(p));
  const chips = useParting(shown.map(find), (o) => o.value);

  return (
    <div
      ref={root} className={cx("ami ami-combo", className)}
      onBlur={(e) => { if (!root.current?.contains(e.relatedTarget)) { close(); setQuery(""); setArmed(false); } }}
    >
      <Base />
      <PanelStyle />
      <MotionStyle />
      <style href="ami-combo-1" precedence="ami">{css}</style>
      {label && <div className="ami-combo__label"><label htmlFor={id}>{label}</label>{multiple && picked.length > 0 && <span aria-hidden="true"><Roll text={`${picked.length}`} /></span>}</div>}
      <div
        ref={field} className="ami-combo__field" data-single={!multiple || undefined}
        onPointerDown={(e) => { if (e.target !== input.current) { e.preventDefault(); input.current?.focus(); if (!(e.target as Element).closest("button")) setOpen(true); } }}
      >
        {chips.map(({ item, leaving }) => (
          <span key={item.value} className="ami-combo__chip" data-leaving={leaving || undefined} data-armed={(armed && item.value === picked[picked.length - 1]) || undefined} inert={leaving}>
            <Sign option={item} /><span title={item.label}>{item.label}</span>
            <button type="button" tabIndex={-1} aria-label={`Remove ${item.label}`} onClick={() => remove(item.value)}><Icon name="x" size={12} /></button>
          </span>
        ))}
        {hidden.length > 0 && <span className="ami-combo__more" title={hidden.map((v) => find(v).label).join(", ")}><Roll text={`+${hidden.length}`} /><span className="ami-sr"> more: {hidden.map((v) => find(v).label).join(", ")}</span></span>}
        <input
          ref={input} id={id} type="text" role="combobox" autoComplete="off" aria-label={label ? undefined : placeholder} aria-expanded={open} aria-autocomplete="list" aria-haspopup="listbox"
          aria-controls={open ? `${id}-list` : undefined} aria-activedescendant={active === undefined ? undefined : rowId(active)}
          value={query} placeholder={picked.length ? undefined : placeholder} onKeyDown={onKeyDown} onClick={() => setOpen(true)}
          onChange={(e) => { setQuery(e.target.value); setAt(null); setArmed(false); setOpen(true); }}
        />
        <span className="ami-combo__down" data-open={open || undefined}><Icon name="down" size={14} /></span>
      </div>
      {open && (
        <div ref={pop} className="ami-pop ami-combo__pop" onPointerDown={(e) => e.preventDefault()}>
          <div id={`${id}-list`} role="listbox" aria-label={label ?? "Options"} aria-multiselectable={multiple || undefined} hidden={!rows.length}>
            <span ref={bar} className="ami-combo__bar" aria-hidden="true" />
            {groups.map((g, n) => (
              <div key={g.name} role="group" aria-labelledby={g.name ? `${id}-g${n}` : undefined} aria-label={g.name ? undefined : "Options"}>
                {g.name && <div id={`${id}-g${n}`} className="ami-combo__group">{g.name}</div>}
                {g.items.map((o) => (
                  <div key={o.value} id={rowId(o.value)} role="option" aria-selected={picked.includes(o.value)} data-at={o.value === active || undefined} onPointerMove={() => { if (active !== o.value) setAt(o.value); }} onClick={() => choose(o.value)}>
                    <Sign option={o} />
                    <span className="ami-combo__name"><Match text={o.label} query={text} /></span>{" "}
                    {o.hint && <small><Match text={o.hint} query={text} /></small>}
                    {picked.includes(o.value) && <span className="ami-combo__check"><Icon name="check" size={14} /></span>}
                  </div>
                ))}
              </div>
            ))}
            {canCreate && (
              <div id={rowId(CREATE)} role="option" aria-selected={false} data-at={active === CREATE || undefined} onPointerMove={() => setAt(CREATE)} onClick={() => choose(CREATE)}>
                <Icon name="plus" size={14} /><span className="ami-combo__name">{createLabel(text)}</span>
              </div>
            )}
          </div>
          {!rows.length && <p>{emptyText}</p>}
        </div>
      )}
      <span className="ami-sr" aria-live="polite">{said}</span>
    </div>
  );
}

const css = `
.ami-combo { position: relative; width: 100%; }
.ami-combo__label { display: flex; justify-content: space-between; margin-bottom: 6px; font-weight: 500; }
.ami-combo__label > span { color: var(--muted); font-weight: 400; }
.ami-combo__field { position: relative; display: flex; flex-wrap: wrap; align-items: center; gap: 4px; min-height: 38px; padding: 4px 32px 4px 4px; border: 1px solid var(--line); border-radius: 6px; background: var(--surface); cursor: text; transition: border-color 160ms, box-shadow 160ms; }
.ami-combo__field:hover { border-color: var(--strong); }
.ami-combo__field:focus-within { border-color: var(--accent); box-shadow: 0 0 0 1px var(--accent); }
.ami-combo__field input { flex: 1 1 90px; min-width: 60px; height: 28px; padding: 0 6px; border: 0; background: none; }
.ami-combo__field input:focus-visible { outline: none; }
.ami-combo__field input::placeholder { color: var(--muted); opacity: 1; }
.ami-combo__down { position: absolute; top: 11px; right: 10px; display: flex; color: var(--muted); transition: transform 200ms var(--ease); }
.ami-combo__down[data-open] { transform: rotate(180deg); }
.ami-combo__chip { display: inline-flex; align-items: center; gap: 6px; max-width: 100%; height: 28px; padding: 0 2px 0 8px; border: 1px solid var(--line); border-radius: 4px; background: var(--surface); font-size: 13px; animation: ami-combo-chip 240ms var(--ease) backwards; transition: background-color 160ms, border-color 160ms; }
.ami-combo__chip:has(> .ami-face) { padding-left: 4px; }
.ami-combo__chip > span:not(.ami-face, .ami-combo__icon) { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ami-combo__chip[data-armed] { border-color: var(--ink); background: var(--fill); }
.ami-combo__chip[data-leaving] { overflow: hidden; background: var(--fill); animation: ami-combo-out 260ms var(--ease) forwards; }
.ami-combo__chip button { flex: none; display: grid; place-items: center; width: 22px; height: 22px; padding: 0; border: 0; border-radius: 4px; background: none; color: var(--muted); cursor: pointer; }
.ami-combo__chip button:hover { background: var(--fill); color: var(--ink); }
.ami-combo__field[data-single] .ami-combo__chip { border-color: transparent; font-size: 14px; }
.ami-combo__more { padding: 0 6px; color: var(--muted); font-size: 13px; }
.ami-combo .ami-face { width: 20px; height: 20px; font-size: 11px; }
.ami-combo .ami-face > img { width: 100%; height: 100%; object-fit: cover; }
.ami-combo__dot { flex: none; width: 8px; height: 8px; border-radius: 50%; }
.ami-combo__icon { flex: none; display: flex; }
.ami-combo__pop { position: absolute; z-index: 20; top: calc(100% + 6px); left: 0; right: 0; overflow: hidden; animation: ami-pop-in 200ms var(--ease) backwards; }
.ami-combo [role="listbox"] { position: relative; max-height: 296px; padding: 4px; overflow-y: auto; }
.ami-combo__bar { position: absolute; top: 0; left: 4px; right: 4px; border-radius: 8px; background: var(--fill); opacity: 0; transition: transform 200ms var(--ease), height 200ms var(--ease); }
.ami-combo__group { padding: 8px 8px 4px; color: var(--muted); font-size: 12px; }
.ami-combo [role="option"] { position: relative; display: flex; align-items: center; gap: 8px; min-height: 36px; padding: 4px 8px; border-radius: 8px; cursor: pointer; }
.ami-combo__name { flex: 0 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ami-combo [role="option"] b { font-weight: 600; text-decoration: underline; text-decoration-color: var(--strong); text-underline-offset: 3px; }
.ami-combo small { flex: 1 1 0; min-width: 0; overflow: hidden; color: var(--muted); font-size: 12px; text-overflow: ellipsis; white-space: nowrap; }
.ami-combo__check { display: flex; margin-left: auto; animation: ami-combo-check 280ms cubic-bezier(0.3, 1.6, 0.5, 1) backwards; }
.ami-combo__pop > p { padding: 12px; color: var(--muted); }
@keyframes ami-combo-chip { from { opacity: 0; transform: scale(0.8); } }
@keyframes ami-combo-check { from { opacity: 0; transform: scale(0.3); } }
@keyframes ami-combo-out { 0%, 30% { max-width: 200px; opacity: 1; } to { max-width: 0; padding-inline: 0; margin-right: -4px; opacity: 0; } }
@media (pointer: coarse) { .ami-combo [role="option"] { min-height: 44px; } .ami-combo__chip { height: 34px; } .ami-combo__chip button { width: 30px; height: 30px; } .ami-combo__field input { height: 34px; font-size: 16px; } }
`;
