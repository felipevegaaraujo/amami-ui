"use client";

import * as React from "react";

/*
 * Filter Menu: a few groups of checkboxes, with everything that is on shown as chips on top.
 * Self-contained; MIT, amami-ui.
 */

export type FilterOption = { id: string; label: string; /** Puts a dot in front, any CSS colour */ color?: string };
export type FilterGroup = { id: string; label: string; options: FilterOption[]; /** Before the option's name on its chip, e.g. "Deal: " */ chipPrefix?: string };
export type FilterValue = Record<string, string[]>;

export type FilterMenuProps = {
  groups: FilterGroup[];
  /** Picked option ids per group */
  value?: FilterValue;
  defaultValue?: FilterValue;
  onChange?: (value: FilterValue) => void;
  /** Groups that start open; the first one by default */
  defaultOpen?: string[];
  title?: string;
  /** The line about the keys at the bottom */
  hints?: boolean;
  className?: string;
};

/* amami:shared core controlled keep motion morph roll panel icon */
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

export function FilterMenu({ groups, value, defaultValue = {}, onChange, defaultOpen, title = "Filters", hints = true, className }: FilterMenuProps) {
  const id = React.useId();
  const chips = React.useRef<HTMLDivElement>(null);
  const list = React.useRef<HTMLDivElement>(null);
  const [picked, setPicked] = useControlled(value, defaultValue, onChange);
  const [open, setOpen] = React.useState<string[]>(defaultOpen ?? groups.slice(0, 1).map((g) => g.id));
  const [stop, setStop] = React.useState<string | null>(null);
  const [said, setSaid] = React.useState("");
  useMorph(chips, 240);

  const on = groups.flatMap((g) => g.options.filter((o) => picked[g.id]?.includes(o.id)).map((o) => ({ group: g, option: o, key: `${g.id}/${o.id}`, name: `${g.chipPrefix ?? ""}${o.label}` })));
  // Everything the arrows walk through
  const rows = groups.flatMap((g) => [`${g.id}/`, ...(open.includes(g.id) ? g.options.map((o) => `${g.id}/${o.id}`) : [])]);
  const tabStop = stop && rows.includes(stop) ? stop : rows[0];
  const row = (key: string | undefined) => [...(list.current?.querySelectorAll<HTMLElement>("[data-row]") ?? [])].find((n) => n.dataset.row === key);
  const go = (key: string | undefined) => { if (key) { setStop(key); row(key)?.focus(); } };

  const toggle = (group: FilterGroup, option: FilterOption) => {
    const now = picked[group.id] ?? [];
    const off = now.includes(option.id);
    setPicked({ ...picked, [group.id]: off ? now.filter((x) => x !== option.id) : [...now, option.id] });
    const count = on.length + (off ? -1 : 1);
    setSaid(`${group.label}, ${option.label} ${off ? "removed" : "added"}. ${count} ${count === 1 ? "filter" : "filters"} on.`);
  };
  const fold = (g: string, show: boolean) => setOpen((o) => (show ? [...o.filter((x) => x !== g), g] : o.filter((x) => x !== g)));
  const removing = React.useRef(0);
  const keep = useKeepFocus(() => {
    const left = chips.current?.querySelectorAll<HTMLElement>("button");
    return left?.[Math.min(removing.current, left.length - 1)] ?? row(tabStop);
  });

  const onKeyDown = (e: React.KeyboardEvent) => {
    const key = (e.target as HTMLElement).dataset.row;
    if (key === undefined || e.metaKey || e.ctrlKey || e.altKey) return;
    const at = rows.indexOf(key);
    const group = groups.find((g) => key.startsWith(`${g.id}/`) && rows.includes(key));
    const header = key === `${group?.id}/`;
    if (e.key === "ArrowDown") go(rows[Math.min(at + 1, rows.length - 1)]);
    else if (e.key === "ArrowUp") go(rows[Math.max(at - 1, 0)]);
    else if (e.key === "Home") go(rows[0]);
    else if (e.key === "End") go(rows[rows.length - 1]);
    else if (e.key === "ArrowRight" && group && header) { if (open.includes(group.id)) go(rows[at + 1]); else fold(group.id, true); }
    else if (e.key === "ArrowLeft" && group) { fold(group.id, false); go(`${group.id}/`); }
    else return;
    e.preventDefault();
  };

  return (
    <section className={cx("ami ami-panel ami-filters", className)} aria-labelledby={`${id}-title`}>
      <Base />
      <PanelStyle />
      <MotionStyle />
      <style href="ami-filters-1" precedence="ami">{css}</style>
      <header className="ami-head">
        <h3 id={`${id}-title`}>{title}</h3>
        {on.length > 0 && (
          <span className="ami-head__end">
            <span className="ami-filters__count"><Roll text={`${on.length}`} /> on</span>
            <button type="button" className="ami-btn" data-kind="quiet" onClick={() => { setPicked({}); setSaid("All filters cleared."); row(tabStop)?.focus(); }}>Clear all</button>
          </span>
        )}
      </header>
      <div ref={chips} className="ami-filters__chips" data-any={on.length > 0 || undefined} {...keep}>
        {on.length > 0 && (
          <ul aria-label="Filters that are on">
            {on.map((c, i) => (
              <li key={c.key} className="ami-pop-in">
                <span title={c.name}>{c.name}</span>
                <button type="button" aria-label={`Remove ${c.name}`} onClick={() => { removing.current = i; toggle(c.group, c.option); }}><Icon name="x" size={12} /></button>
              </li>
            ))}
          </ul>
        )}
      </div>
      <div ref={list} className="ami-filters__list" onKeyDown={onKeyDown}>
        {!groups.length && <p className="ami-filters__empty">There is nothing to filter by yet.</p>}
        {groups.map((g, n) => {
          const shown = open.includes(g.id);
          const count = g.options.filter((o) => picked[g.id]?.includes(o.id)).length;
          const props = (key: string) => ({ "data-row": key, tabIndex: key === tabStop ? 0 : -1, onFocus: () => setStop(key) });
          return (
            <div key={g.id} role="group" aria-labelledby={`${id}-${n}`}>
              <button type="button" id={`${id}-${n}`} className="ami-filters__group" aria-expanded={shown} aria-controls={`${id}-${n}-list`} {...props(`${g.id}/`)} onClick={() => fold(g.id, !shown)}>
                <Icon name="right" size={14} />{g.label}{count > 0 && <small className="ami-swap" key={count}>{count}<span className="ami-sr"> on</span></small>}
              </button>
              <div id={`${id}-${n}-list`} className="ami-fold" data-open={shown || undefined}>
                <div>
                  {g.options.map((o) => {
                    const checked = !!picked[g.id]?.includes(o.id);
                    return (
                      <div
                        key={o.id} role="checkbox" aria-checked={checked} className="ami-filters__option" {...props(`${g.id}/${o.id}`)} onClick={() => toggle(g, o)}
                        onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); if (!e.repeat) toggle(g, o); } }}
                      >
                        <span className="ami-filters__box" aria-hidden="true">{checked && <svg viewBox="0 0 16 16"><path className="ami-draw" pathLength={1} d="M4 8.4 6.8 11.2 12 5.2" /></svg>}</span>
                        {o.color && <i style={{ background: o.color }} aria-hidden="true" />}
                        <span>{o.label}</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          );
        })}
      </div>
      {hints && groups.length > 0 && <p className="ami-filters__hints"><span><kbd>↑</kbd> <kbd>↓</kbd> move</span><span><kbd>Space</kbd> pick</span><span><kbd>←</kbd> <kbd>→</kbd> fold</span></p>}
      <span className="ami-sr" aria-live="polite">{said}</span>
    </section>
  );
}

const css = `
.ami-filters { max-width: 420px; }
.ami-filters__count { color: var(--muted); font-size: 12px; }
.ami-filters__chips[data-any] { border-bottom: 1px solid var(--line); }
.ami-filters__chips > ul { display: flex; flex-wrap: wrap; gap: 6px; padding: 10px 16px; }
.ami-filters__chips li { display: flex; align-items: center; max-width: 100%; height: 26px; padding-left: 9px; border: 1px solid var(--line); border-radius: 6px; font-size: 12px; }
.ami-filters__chips li > span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ami-filters__chips button { display: grid; place-items: center; width: 24px; height: 24px; padding: 0; border: 0; border-radius: 5px; background: none; color: var(--muted); cursor: pointer; }
.ami-filters__chips button:hover { background: var(--fill); color: var(--ink); }
.ami-filters__chips button:focus-visible { outline-offset: -2px; }
.ami-filters__list { padding: 6px; }
.ami-filters__empty { padding: 10px; color: var(--muted); }
.ami-filters__group { display: flex; align-items: center; gap: 8px; width: 100%; min-height: 34px; padding: 4px 10px; border: 0; border-radius: 8px; background: none; font-weight: 500; text-align: start; cursor: pointer; transition: background-color 120ms; }
.ami-filters__group > svg { color: var(--muted); transition: transform 260ms var(--ease); }
.ami-filters__group[aria-expanded="true"] > svg { transform: rotate(90deg); }
.ami-filters__group > small { margin-left: auto; color: var(--muted); font-size: 12px; font-weight: 400; }
.ami-filters__option { display: flex; align-items: center; gap: 9px; min-height: 32px; padding: 4px 10px 4px 32px; border-radius: 8px; color: var(--body); cursor: pointer; user-select: none; transition: background-color 120ms, color 120ms; }
.ami-filters__option > span:last-child { min-width: 0; overflow-wrap: anywhere; }
.ami-filters__option[aria-checked="true"] { color: var(--ink); }
.ami-filters :is(.ami-filters__group, .ami-filters__option):hover { background: var(--fill); }
.ami-filters :is(.ami-filters__group, .ami-filters__option):focus-visible { outline-offset: -2px; }
.ami-filters__option > i { flex: none; width: 8px; height: 8px; border-radius: 50%; }
.ami-filters__box { flex: none; width: 16px; height: 16px; border: 1px solid var(--muted); border-radius: 4px; background: var(--surface); transition: background-color 160ms, border-color 160ms; }
[aria-checked="true"] > .ami-filters__box { border-color: var(--ink); background: var(--ink); }
.ami-filters__box > svg { display: block; width: 14px; height: 14px; fill: none; stroke: var(--surface); stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }
.ami-filters__box .ami-draw { animation-duration: 260ms; }
.ami-filters__hints { display: flex; flex-wrap: wrap; gap: 4px 16px; padding: 9px 16px; border-top: 1px solid var(--line); background: var(--bg); color: var(--muted); font-size: 12px; }
.ami-filters__hints kbd { font-family: inherit; font-size: 12px; }
@media (pointer: coarse) {
  .ami-filters__hints { display: none; }
  .ami-filters :is(.ami-filters__group, .ami-filters__option) { min-height: 40px; }
  .ami-filters__chips li { height: 34px; }
  .ami-filters__chips button { width: 32px; height: 32px; }
}
`;
