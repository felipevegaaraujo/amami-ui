"use client";

import * as React from "react";

/*
 * Dropdown Menu: actions and choices behind any trigger, with checks, red items, submenus,
 * type-ahead and the whole menu keyboard. Self-contained; MIT, amami-ui.
 */

export type DropdownMenuItem = MenuItem;

export type DropdownMenuTrigger = {
  open: boolean;
  toggle: () => void;
  /** Spread these on the button */
  triggerProps: {
    id: string; "aria-haspopup": "menu"; "aria-expanded": boolean; "aria-controls": string | undefined;
    onClick: (e: React.MouseEvent) => void; onKeyDown: (e: React.KeyboardEvent) => void;
  };
};

export type DropdownMenuProps = {
  /** Draws the trigger */
  trigger: (props: DropdownMenuTrigger) => React.ReactNode;
  items: DropdownMenuItem[];
  /** Which edges line up; switches when the menu would stick out */
  align?: "start" | "end";
  /** Flips when the other side has more room */
  side?: "bottom" | "top";
  /** A small heading above the items, also the menu's name */
  title?: string;
  /** Anything above the items, e.g. the signed-in user */
  header?: React.ReactNode;
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  /** By default it fits the items, at least 180px */
  width?: number | string;
  /** On the menu itself, which carries the trigger's width as --trigger-width */
  menuClassName?: string;
  empty?: React.ReactNode;
  /** On the wrapper around the trigger */
  className?: string;
  "aria-label"?: string;
};

/* amami:shared core controlled panel motion */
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
/* amami:end */

/* overlays:shared stay layer float menu */
/** True while open and for `ms` after, so an overlay can leave with motion. */
function useStay(open: boolean, ms = 130) {
  const [held, setHeld] = React.useState(open);
  React.useLayoutEffect(() => {
    if (open) return setHeld(true);
    if (!window.matchMedia || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return setHeld(false);
    const timer = setTimeout(() => setHeld(false), ms);
    return () => clearTimeout(timer);
  }, [open, ms]);
  return open || held;
}

/**
 * Closing for anything that opens on top. Every open layer carries a rising number in the page, so
 * Escape reaches the newest one only, across components. Focus inside goes back to where it came from.
 */
function useLayer({ open, panel, trigger, back = trigger, onClose, modal = false }: {
  open: boolean; panel: React.RefObject<HTMLElement | null>; trigger: () => HTMLElement | null | undefined;
  /** Gets the focus back, when that isn't the trigger */ back?: () => HTMLElement | null | undefined;
  onClose: (why: "escape" | "press" | "focus") => void; /** Only Escape closes it */ modal?: boolean;
}) {
  const now = React.useRef({ trigger, back, onClose });
  React.useLayoutEffect(() => { now.current = { trigger, back, onClose }; });
  React.useLayoutEffect(() => {
    const el = panel.current;
    if (!open || !el) return;
    const layers = () => [...document.querySelectorAll<HTMLElement>("[data-ami-layer]")];
    const level = 1 + Math.max(0, ...layers().map((n) => Number(n.dataset.amiLayer)));
    el.dataset.amiLayer = `${level}`;
    const above = () => layers().filter((n) => n !== el && !n.contains(el) && (el.contains(n) || Number(n.dataset.amiLayer) > level));
    const ours = (t: EventTarget | null) => t instanceof Node && [el, now.current.trigger(), ...above()].some((n) => n?.contains(t));
    const key = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || e.defaultPrevented || e.isComposing || above().length) return;
      e.preventDefault();
      now.current.onClose("escape");
    };
    const press = (e: Event) => { if (!ours(e.target)) now.current.onClose("press"); };
    const focus = (e: Event) => { if (!ours(e.target)) now.current.onClose("focus"); };
    document.addEventListener("keydown", key);
    if (!modal) document.addEventListener("pointerdown", press, true);
    if (!modal) document.addEventListener("focusin", focus);
    return () => {
      document.removeEventListener("keydown", key);
      document.removeEventListener("pointerdown", press, true);
      document.removeEventListener("focusin", focus);
      delete el.dataset.amiLayer;
      if (!el.contains(document.activeElement)) return;
      const to = now.current.back();
      const home = () => { if (to?.isConnected) to.focus({ preventScroll: true }); };
      home();
      // A press outside, or React putting the focus back, may still leave it on the bare page
      setTimeout(() => { if (document.activeElement === document.body) home(); });
    };
  }, [open, panel, modal]);
}

type FloatSide = "top" | "bottom" | "left" | "right";
type FloatAlign = "start" | "center" | "end";
type FloatBox = Pick<DOMRect, "left" | "top" | "right" | "bottom">;

/** Where a w by h panel goes: the wanted side, else the roomier one, always 8px inside the view. */
function placeFloat(a: FloatBox, w: number, h: number, view: { w: number; h: number }, side: FloatSide, align: FloatAlign, gap: number) {
  const edge = 8;
  const room = { top: a.top - gap - edge, bottom: view.h - a.bottom - gap - edge, left: a.left - gap - edge, right: view.w - a.right - gap - edge };
  const other = { top: "bottom", bottom: "top", left: "right", right: "left" } as const;
  const beside = (s: FloatSide) => s === "left" || s === "right";
  let at = side;
  if (room[at] < (beside(at) ? w : h) && room[other[at]] > room[at]) at = other[at];
  if (beside(at) && room[at] < w) at = room.bottom >= h || room.bottom >= room.top ? "bottom" : "top";
  const inside = (n: number, size: number, limit: number) => Math.max(edge, Math.min(n, limit - edge - size));
  const along = (from: number, to: number, size: number, limit: number) => {
    const spots = { start: from, center: (from + to - size) / 2, end: to - size };
    const fits = (n: number) => n >= edge && n + size <= limit - edge;
    const turned = align === "start" ? spots.end : spots.start;
    return inside(align !== "center" && !fits(spots[align]) && fits(turned) ? turned : spots[align], size, limit);
  };
  // Beside something, or at a bare point, it may slide along it and use the whole height
  const free = beside(at) || (a.top === a.bottom && a.left === a.right);
  const max = free ? view.h - 2 * edge : Math.max(room[at], Math.min(160, view.h - 2 * edge));
  const tall = Math.min(h, max);
  const x = at === "right" ? a.right + gap : at === "left" ? a.left - gap - w : along(a.left, a.right, w, view.w);
  const y = at === "bottom" ? a.bottom + gap : at === "top" ? a.top - gap - tall : along(a.top, a.bottom, tall, view.h);
  return { side: at, x: Math.round(inside(x, w, view.w)), y: Math.round(inside(y, tall, view.h)), max };
}

/** Lifts `panel` into the top layer and keeps it at its anchor while the page scrolls or either changes size. */
function useFloat({ shown, panel, anchor, side, align, gap }: {
  shown: boolean; panel: React.RefObject<HTMLElement | null>; anchor: () => Element | FloatBox | null | undefined; side: FloatSide; align: FloatAlign; gap: number;
}) {
  const find = React.useRef(anchor);
  React.useLayoutEffect(() => { find.current = anchor; });
  React.useLayoutEffect(() => {
    const el = panel.current;
    if (!shown || !el) return;
    // Without the popover API (old browsers, jsdom) it is a plain fixed box
    if (!el.showPopover) el.style.display = "block";
    else try { el.showPopover(); } catch { /* already up */ }
    const place = () => {
      const to = find.current();
      if (!to) return;
      const a = to instanceof Element ? to.getBoundingClientRect() : to;
      const rtl = getComputedStyle(to instanceof Element ? to : el).direction === "rtl" && side !== "left" && side !== "right";
      const line = rtl && align !== "center" ? (align === "start" ? "end" : "start") : align;
      const { clientWidth: w, clientHeight: h } = document.documentElement;
      const at = placeFloat(a, el.offsetWidth, el.scrollHeight + el.offsetHeight - el.clientHeight, { w, h }, side, line, gap);
      el.dataset.side = at.side;
      Object.assign(el.style, {
        left: `${at.x}px`, top: `${at.y}px`, maxHeight: `${at.max}px`,
        // Grows out of the middle of what it belongs to
        transformOrigin: `${Math.max(0, Math.min(el.offsetWidth, (a.left + a.right) / 2 - at.x))}px ${at.side === "top" ? "100%" : at.side === "bottom" ? "0" : `${Math.max(0, (a.top + a.bottom) / 2 - at.y)}px`}`,
      });
    };
    place();
    const watch = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(place);
    const to = find.current();
    if (to instanceof Element) watch?.observe(to);
    watch?.observe(el);
    window.addEventListener("scroll", place, { capture: true, passive: true });
    window.addEventListener("resize", place);
    return () => {
      watch?.disconnect();
      window.removeEventListener("scroll", place, true);
      window.removeEventListener("resize", place);
    };
  }, [shown, panel, side, align, gap]);
}

const floatCss = `
.ami-float { position: fixed; inset: auto; display: block; width: max-content; max-width: min(320px, calc(100vw - 16px)); height: auto; margin: 0; padding: 0; overflow: hidden auto; overscroll-behavior: contain; font-weight: 400; letter-spacing: normal; text-align: start; white-space: normal; cursor: default; animation: ami-float-in 180ms var(--ease) backwards; }
.ami-float[data-side="bottom"] { --dy: -4px; }
.ami-float[data-side="top"] { --dy: 4px; }
.ami-float[data-side="right"] { --dx: -4px; }
.ami-float[data-side="left"] { --dx: 4px; }
.ami-float[data-leaving] { pointer-events: none; animation: ami-float-out 120ms ease-in forwards; }
@keyframes ami-float-in { from { opacity: 0; transform: translate(var(--dx, 0), var(--dy, 0)) scale(0.96); } }
@keyframes ami-float-out { to { opacity: 0; transform: scale(0.98); } }
@media (prefers-reduced-motion: reduce) { .ami-float { animation: none !important; } }
`;
const FLOAT = "ami-float-1";

function FloatStyle() {
  return <style href={FLOAT} precedence="ami-base">{floatCss}</style>;
}

type MenuItem = {
  label: string;
  description?: string;
  /** A 16px glyph before the label */
  icon?: React.ReactNode;
  /** A mark in its own colours in place of the icon */
  logo?: React.ReactNode;
  /** Makes the item a choice with a check; leave it out for a plain action */
  checked?: boolean;
  /** One of a set, or on and off on its own */
  type?: "radio" | "checkbox";
  danger?: boolean;
  /** Only shown, e.g. "⌘R"; wire the keys up yourself */
  shortcut?: string;
  /** A hairline above, to start a group */
  divider?: boolean;
  disabled?: boolean;
  /** The menu stays open after the pick */
  keepOpen?: boolean;
  submenu?: MenuItem[];
  /** Makes the item a link */
  href?: string;
  onSelect?: (event: React.MouseEvent<HTMLElement>) => void;
};

type MenuPanelProps = {
  items: MenuItem[]; id: string; anchor: () => Element | FloatBox | null | undefined; side: FloatSide; align: FloatAlign; gap: number;
  /** What gets the focus on opening; "none" leaves it where it is */
  start: "first" | "last" | "menu" | "none";
  onPick: (item: MenuItem, event: React.MouseEvent<HTMLElement>) => void; onBack: () => void; onTab: () => void; onEnter?: () => void;
  panel?: React.RefObject<HTMLDivElement | null>; sub?: boolean; leaving?: boolean; title?: string; header?: React.ReactNode; empty?: React.ReactNode;
  label?: string; labelledBy?: string; width?: number | string; className?: string; style?: React.CSSProperties;
};

/** The menu itself: one highlight that glides, roving focus, type-ahead and submenus. */
function MenuPanel({ items, id, anchor, side, align, gap, start, onPick, onBack, onTab, onEnter, panel, sub = false, leaving = false, title, header, empty, label, labelledBy, width, className, style }: MenuPanelProps) {
  const own = React.useRef<HTMLDivElement>(null);
  const root = panel ?? own;
  const rows = React.useRef<Array<HTMLElement | null>>([]);
  const bar = React.useRef<HTMLElement>(null);
  const aim = React.useRef({ x: 0, timer: 0 });
  const typed = React.useRef({ text: "", at: 0 });
  const [at, setAt] = React.useState<number | null>(null);
  const [keyed, setKeyed] = React.useState(false);
  const [open, setOpen] = React.useState<{ i: number; keyed: boolean } | null>(null);
  const can = items.flatMap((it, i) => (it.disabled ? [] : [i]));
  const slots = items.some((it) => it.icon || it.logo);
  useFloat({ shown: true, panel: root, anchor, side, align, gap });

  const go = (i: number | undefined, byKey = true) => {
    if (i === undefined) return;
    setAt(i);
    setKeyed(byKey);
    rows.current[i]?.focus({ preventScroll: !byKey });
  };
  React.useLayoutEffect(() => {
    if (leaving || start === "none") return;
    if (start === "menu" || !can.length) root.current?.focus({ preventScroll: true });
    else go(start === "last" ? can[can.length - 1] : can.find((i) => items[i].checked && items[i].type !== "checkbox") ?? can[0]);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only when it opens
  }, [leaving]);
  React.useEffect(() => () => clearTimeout(aim.current.timer), []);
  // The highlight appears in place and glides from there
  React.useLayoutEffect(() => {
    const el = bar.current;
    const row = at === null ? null : rows.current[at];
    if (!el) return;
    if (!row) return el.removeAttribute("data-on");
    const fresh = !el.hasAttribute("data-on");
    if (fresh) el.style.transition = "none";
    el.style.transform = `translateY(${row.offsetTop}px)`;
    el.style.height = `${row.offsetHeight}px`;
    el.toggleAttribute("data-danger", !!items[at!]?.danger);
    if (fresh) { void el.offsetWidth; el.style.transition = ""; }
    el.setAttribute("data-on", "");
  });

  const hover = (e: React.PointerEvent, i: number) => {
    if (e.pointerType === "touch") return;
    const moved = e.clientX - aim.current.x;
    aim.current.x = e.clientX;
    const row = items[i];
    if (at === i && (!row.submenu || open?.i === i)) return;
    clearTimeout(aim.current.timer);
    const land = () => {
      if (row.disabled) { setAt(null); setOpen(null); return root.current?.focus({ preventScroll: true }); }
      go(i, false);
      if (open?.i !== i) setOpen(null);
      if (row.submenu) aim.current.timer = window.setTimeout(() => setOpen({ i, keyed: false }), 90);
    };
    // On the way into an open submenu the pointer may cross other rows
    const beside = open && root.current?.querySelector('[role="menu"]')?.getBoundingClientRect().left;
    const toward = typeof beside === "number" && open?.i !== i && (beside > e.clientX ? moved > 0 : moved < 0);
    if (toward) aim.current.timer = window.setTimeout(land, 160);
    else land();
  };
  const leave = () => {
    clearTimeout(aim.current.timer);
    if (open) return;
    if (root.current?.contains(document.activeElement)) root.current.focus({ preventScroll: true });
    setAt(null);
  };
  const click = (e: React.MouseEvent<HTMLElement>, i: number) => {
    e.stopPropagation();
    if (items[i].disabled) return e.preventDefault();
    clearTimeout(aim.current.timer);
    if (items[i].submenu) { setAt(i); setOpen({ i, keyed: e.detail === 0 }); }
    else onPick(items[i], e);
  };
  const onKeyDown = (e: React.KeyboardEvent) => {
    // Keys pressed in a submenu are its own
    if ((e.target as HTMLElement).closest('[role="menu"]') !== root.current) return;
    if (e.key === "Tab") return onTab();
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const [into, out] = getComputedStyle(e.currentTarget).direction === "rtl" ? ["ArrowLeft", "ArrowRight"] : ["ArrowRight", "ArrowLeft"];
    const spot = at === null ? -1 : can.indexOf(at);
    const typing = Date.now() - typed.current.at < 600 && typed.current.text !== "";
    if (e.key === "ArrowDown") go(can[(spot + 1) % can.length]);
    else if (e.key === "ArrowUp") go(can[(spot <= 0 ? can.length : spot) - 1]);
    else if (e.key === "Home") go(can[0]);
    else if (e.key === "End") go(can[can.length - 1]);
    else if (e.key === "Escape" || (sub && e.key === out)) onBack();
    else if (e.key === into && at !== null && items[at]?.submenu) setOpen({ i: at, keyed: true });
    else if (e.key === "Enter" || (e.key === " " && !typing)) { if (!e.repeat && at !== null) rows.current[at]?.click(); }
    else if (e.key.length === 1) {
      const text = (typing ? typed.current.text : "") + e.key.toLowerCase();
      typed.current = { text, at: Date.now() };
      // The same letter again walks on through its items
      const same = [...text].every((c) => c === text[0]);
      const from = Math.max(0, spot) + (same && spot >= 0 ? 1 : 0);
      const find = same ? text[0] : text;
      go([...can.slice(from), ...can.slice(0, from)].find((i) => items[i].label.toLowerCase().startsWith(find)));
    } else return;
    e.preventDefault();
    e.stopPropagation();
  };

  const into = open ? items[open.i] : undefined;
  return (
    <div
      ref={root} id={id} popover="manual" role="menu" tabIndex={-1} className={cx("ami-pop ami-float ami-menu", className)} style={{ width, ...style }}
      aria-label={title ? undefined : label} aria-labelledby={title ? `${id}-title` : label ? undefined : labelledBy}
      data-pointing={!keyed || undefined} data-leaving={leaving || undefined} inert={leaving} onKeyDown={onKeyDown} onPointerLeave={leave} onPointerEnter={onEnter}
    >
      <i ref={bar} className="ami-menu-bar" aria-hidden="true" />
      {header && <div className="ami-menu-header" role="presentation">{header}</div>}
      {title && <p id={`${id}-title`} className="ami-menu-title">{title}</p>}
      {!items.length && <p className="ami-menu-empty" role="menuitem" aria-disabled="true">{empty ?? "Nothing here yet"}</p>}
      {items.map((it, i) => {
        const Row = it.href !== undefined && !it.disabled ? "a" : "div";
        return (
          <React.Fragment key={i}>
            {it.divider && i > 0 && <hr />}
            <Row
              ref={(node: HTMLElement | null) => { rows.current[i] = node; }} href={Row === "a" ? it.href : undefined} tabIndex={-1} className="ami-menu-row"
              role={it.checked === undefined ? "menuitem" : it.type === "checkbox" ? "menuitemcheckbox" : "menuitemradio"} aria-checked={it.checked}
              aria-disabled={it.disabled || undefined} aria-haspopup={it.submenu ? "menu" : undefined} aria-expanded={it.submenu ? open?.i === i : undefined}
              aria-controls={open?.i === i ? `${id}-${i}` : undefined} data-danger={it.danger || undefined}
              onPointerMove={(e: React.PointerEvent) => hover(e, i)} onClick={(e: React.MouseEvent<HTMLElement>) => click(e, i)}
            >
              {slots && <span className="ami-menu-icon" aria-hidden="true">{it.logo ?? it.icon}</span>}
              <span className="ami-menu-label" title={it.label}>{it.label}{it.description && <small>{it.description}</small>}</span>
              {it.shortcut && <kbd>{it.shortcut}</kbd>}
              {it.checked !== undefined && <svg viewBox="0 0 16 16" aria-hidden="true">{it.checked && <path className="ami-draw" pathLength={1} d="M3 8.5 6.5 12 13 4.5" />}</svg>}
              {it.submenu && <svg viewBox="0 0 16 16" aria-hidden="true" data-more=""><path d="M6 4l4 4-4 4" /></svg>}
            </Row>
          </React.Fragment>
        );
      })}
      {open && into?.submenu && !leaving && (
        <MenuPanel
          key={open.i} sub items={into.submenu} id={`${id}-${open.i}`} label={into.label} side={typeof document !== "undefined" && document.dir === "rtl" ? "left" : "right"} align="start" gap={2} start={open.keyed ? "first" : "none"}
          anchor={() => {
            const row = rows.current[open.i]?.getBoundingClientRect();
            const box = root.current?.getBoundingClientRect();
            return row && box && { left: box.left, right: box.right, top: row.top - 5, bottom: row.bottom + 5 };
          }}
          onPick={onPick} onTab={onTab} onEnter={() => { clearTimeout(aim.current.timer); setAt(open.i); }}
          onBack={() => { setOpen(null); go(open.i); }}
        />
      )}
    </div>
  );
}

const menuCss = `
.ami-menu { min-width: 180px; padding: 4px; }
.ami-menu:focus-visible { outline: none; }
.ami-menu-bar { position: absolute; top: 0; left: 4px; right: 4px; border-radius: 8px; background: var(--fill); opacity: 0; transition: transform 160ms var(--ease), height 160ms var(--ease), background-color 160ms, opacity 120ms; }
.ami-menu-bar[data-on] { opacity: 1; }
.ami-menu-bar[data-danger] { background: color-mix(in srgb, var(--bad) 9%, var(--surface)); }
.ami-menu-header { position: relative; margin: -4px -4px 4px; padding: 10px 12px; border-bottom: 1px solid var(--line); }
.ami-menu-title { position: relative; padding: 6px 10px 4px; color: var(--muted); font-size: 12px; }
.ami-menu-empty { padding: 8px 10px; color: var(--muted); }
.ami-menu > hr { height: 1px; margin: 4px -4px; border: 0; background: var(--line); }
.ami-menu-row { position: relative; display: flex; align-items: center; gap: 8px; min-height: 32px; padding: 5px 10px; border-radius: 8px; color: var(--ink); text-decoration: none; outline-offset: -2px; cursor: pointer; user-select: none; -webkit-tap-highlight-color: transparent; }
.ami-menu[data-pointing] .ami-menu-row:focus-visible { outline: none; }
.ami-menu .ami-menu-row:focus-visible { outline-offset: -2px; }
.ami-menu-row[data-danger], .ami-menu-row[data-danger] .ami-menu-icon { color: var(--bad); }
.ami-menu-row[aria-disabled] { color: var(--muted); cursor: default; }
.ami-menu-row[aria-disabled] :is(.ami-menu-icon, kbd) { opacity: 0.55; }
.ami-menu-icon { flex: none; display: grid; place-items: center; width: 16px; height: 16px; color: var(--muted); }
.ami-menu-icon > svg { width: 16px; height: 16px; }
.ami-menu-label { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ami-menu-label > small { display: block; overflow: hidden; color: var(--muted); font-size: 12px; text-overflow: ellipsis; }
.ami-menu-row > kbd { flex: none; margin-left: 12px; color: var(--muted); font-family: inherit; font-size: 12px; }
.ami-menu-row > svg { flex: none; width: 14px; height: 14px; margin-left: 6px; fill: none; stroke: currentColor; stroke-width: 1.6; stroke-linecap: round; stroke-linejoin: round; }
.ami-menu-row > svg > .ami-draw { animation-duration: 280ms; }
.ami-menu-row > svg[data-more] { margin-right: -3px; color: var(--muted); }
:dir(rtl) > .ami-menu-row > svg[data-more] { transform: scaleX(-1); }
@media (pointer: coarse) { .ami-menu-row { min-height: 40px; } }
`;
const MENU = "ami-menu-1";

function MenuStyle() {
  return <style href={MENU} precedence="ami-base">{menuCss}</style>;
}
/* overlays:end */

export function DropdownMenu({
  trigger, items, align = "start", side = "bottom", title, header, open, defaultOpen = false, onOpenChange, width, menuClassName, empty, className, "aria-label": label,
}: DropdownMenuProps) {
  const id = React.useId();
  const root = React.useRef<HTMLSpanElement>(null);
  const panel = React.useRef<HTMLDivElement>(null);
  const [shown, setShown] = useControlled(open, defaultOpen, onOpenChange);
  // A menu open from the first render leaves the focus alone
  const [start, setStart] = React.useState<"first" | "last" | "menu" | "none">(shown ? "none" : "menu");
  const mounted = useStay(shown);
  const button = () => document.getElementById(id) ?? root.current?.querySelector<HTMLElement>("button, a[href], [tabindex]");

  const show = (from: typeof start) => { setStart(from); if (!shown) setShown(true); };
  const close = () => { setStart("menu"); if (shown) setShown(false); };
  const leave = () => { button()?.focus(); close(); };
  useLayer({ open: shown, panel, trigger: button, onClose: close });
  React.useLayoutEffect(() => {
    if (shown) panel.current?.style.setProperty("--trigger-width", `${root.current?.offsetWidth ?? 0}px`);
  }, [shown]);

  const pick = (item: MenuItem, e: React.MouseEvent<HTMLElement>) => {
    // The focus goes back first, so a pick may still move it on purpose
    if (!item.keepOpen) leave();
    item.onSelect?.(e);
  };
  const triggerProps: DropdownMenuTrigger["triggerProps"] = {
    id, "aria-haspopup": "menu", "aria-expanded": shown, "aria-controls": shown ? `${id}-menu` : undefined,
    onClick: (e) => (shown ? leave() : show(e.detail === 0 ? "first" : "menu")),
    onKeyDown: (e) => {
      if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
      e.preventDefault();
      show(e.key === "ArrowUp" ? "last" : "first");
    },
  };

  return (
    <span ref={root} className={cx("ami ami-dropdown", className)}>
      <Base />
      <PanelStyle />
      <MotionStyle />
      <FloatStyle />
      <MenuStyle />
      <style href="ami-dropdown-1" precedence="ami">{css}</style>
      {trigger({ open: shown, toggle: () => (shown ? leave() : show("menu")), triggerProps })}
      {mounted && (
        <MenuPanel
          panel={panel} id={`${id}-menu`} items={items} anchor={() => button() ?? root.current} side={side} align={align} gap={6} start={start} leaving={!shown}
          title={title} header={header} empty={empty} width={width} className={menuClassName} label={label} labelledBy={id}
          onPick={pick} onBack={leave} onTab={leave}
        />
      )}
    </span>
  );
}

const css = `
.ami-dropdown { display: inline-flex; max-width: 100%; vertical-align: middle; }
`;
