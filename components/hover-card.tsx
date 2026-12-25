"use client";

import * as React from "react";

/*
 * Hover Card: a preview of what a link or name points to. Opens after a short rest of the pointer
 * or on keyboard focus, never on touch. Self-contained; MIT, amami-ui.
 */

export type HoverCardProps = {
  /** What the card shows. Empty or null: only the trigger is rendered */
  content: React.ReactNode;
  /** One element that takes a ref and focus, usually a link. Its own handlers run first */
  children: React.ReactElement;
  side?: "bottom" | "top" | "right" | "left";
  align?: "start" | "center" | "end";
  /** Gap to the trigger in px */
  offset?: number;
  /** How long the pointer or the keyboard focus rests before it opens, in ms */
  openDelay?: number;
  /** How long it stays after the pointer leaves trigger and card, in ms */
  closeDelay?: number;
  /** By default it fits its content, up to 320px */
  width?: number | string;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  disabled?: boolean;
  /** On the card */
  className?: string;
};

/* amami:shared core controlled panel */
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
/* amami:end */

/* overlays:shared stay layer float refs child */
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

/** One ref for two owners. */
function useBothRefs(own: React.RefObject<HTMLElement | null>, theirs: React.Ref<HTMLElement> | undefined) {
  return React.useCallback((node: HTMLElement | null) => {
    own.current = node;
    const clean = typeof theirs === "function" ? theirs(node) : undefined;
    if (theirs && typeof theirs === "object") theirs.current = node;
    return () => {
      own.current = null;
      if (typeof clean === "function") clean();
      else if (typeof theirs === "function") theirs(null);
      else if (theirs) theirs.current = null;
    };
  }, [own, theirs]);
}

type ChildProps = React.HTMLAttributes<HTMLElement> & { ref?: React.Ref<HTMLElement> };

/** The child's own handler first; if it calls preventDefault, ours stays out of it. */
const after = <E extends React.SyntheticEvent>(theirs: ((e: E) => void) | undefined, ours: (e: E) => void) => (e: E) => {
  theirs?.(e);
  if (!e.defaultPrevented) ours(e);
};
/* overlays:end */

/** Closes the card that is open now; only one shows at a time. */
let closeOpen: (() => void) | null = null;

type Point = { x: number; y: number };

/** Whether p lies in the triangle a, b, c. */
function inTriangle(p: Point, a: Point, b: Point, c: Point) {
  const turn = (u: Point, v: Point) => (p.x - v.x) * (u.y - v.y) - (u.x - v.x) * (p.y - v.y);
  const turns = [turn(a, b), turn(b, c), turn(c, a)];
  return !(turns.some((t) => t < 0) && turns.some((t) => t > 0));
}

export function HoverCard({
  content, children, side = "bottom", align = "start", offset = 8, openDelay = 600, closeDelay = 300, width, open, onOpenChange, disabled = false, className,
}: HoverCardProps) {
  const child = children as React.ReactElement<ChildProps>;
  const trigger = React.useRef<HTMLElement>(null);
  const card = React.useRef<HTMLDivElement>(null);
  const timer = React.useRef(0);
  const exit = React.useRef<Point | null>(null);
  const [on, setOn] = useControlled(open, false, onOpenChange);
  const nothing = content === null || content === undefined || content === false || content === "";
  const shown = on && !disabled && !nothing;
  const mounted = useStay(shown) && !nothing;
  const ref = useBothRefs(trigger, child.props.ref);
  useFloat({ shown: mounted, panel: card, anchor: () => trigger.current, side, align, gap: offset });

  const set = (next: boolean) => { clearTimeout(timer.current); if (next !== on) setOn(next); };
  const now = React.useRef(set);
  React.useLayoutEffect(() => { now.current = set; });
  const wait = (next: boolean, ms: number) => {
    clearTimeout(timer.current);
    timer.current = window.setTimeout(() => now.current(next), ms);
  };
  useLayer({ open: shown, panel: card, trigger: () => trigger.current, onClose: () => set(false) });
  React.useEffect(() => () => clearTimeout(timer.current), []);
  React.useEffect(() => {
    if (!shown) return;
    const close = () => now.current(false);
    if (closeOpen !== close) closeOpen?.();
    closeOpen = close;
    // Crossing the gap towards the card's near corners keeps it open
    const cross = (e: PointerEvent) => {
      const box = card.current?.getBoundingClientRect();
      if (!exit.current || !box || e.pointerType === "touch") return;
      const at = card.current!.dataset.side;
      const near = at === "top" ? [{ x: box.left, y: box.bottom }, { x: box.right, y: box.bottom }] : at === "left" ? [{ x: box.right, y: box.top }, { x: box.right, y: box.bottom }]
        : at === "right" ? [{ x: box.left, y: box.top }, { x: box.left, y: box.bottom }] : [{ x: box.left, y: box.top }, { x: box.right, y: box.top }];
      if (inTriangle({ x: e.clientX, y: e.clientY }, exit.current, near[0], near[1])) wait(false, closeDelay);
    };
    document.addEventListener("pointermove", cross);
    return () => { document.removeEventListener("pointermove", cross); if (closeOpen === close) closeOpen = null; };
  }, [shown, closeDelay]);

  const p = child.props;
  const enter = (e: React.PointerEvent) => {
    if (e.pointerType === "touch") return;
    exit.current = null;
    if (on) clearTimeout(timer.current);
    else wait(true, openDelay);
  };
  const leave = (e: React.PointerEvent) => {
    if (e.pointerType === "touch") return;
    exit.current = { x: e.clientX, y: e.clientY };
    if (on) wait(false, closeDelay);
    else clearTimeout(timer.current);
  };
  const blur = (e: React.FocusEvent) => {
    if (on && !card.current?.contains(e.relatedTarget) && e.relatedTarget !== trigger.current) wait(false, 0);
    else if (!on) clearTimeout(timer.current);
  };

  return (
    <>
      <Base />
      <PanelStyle />
      <FloatStyle />
      <style href="ami-hovercard-1" precedence="ami">{css}</style>
      {nothing || disabled ? child : React.cloneElement(child, {
        ref,
        onPointerEnter: after(p.onPointerEnter, enter),
        onPointerLeave: after(p.onPointerLeave, leave),
        onFocus: after(p.onFocus, (e) => { if (!on && e.target.matches(":focus-visible")) wait(true, openDelay); }),
        onBlur: after(p.onBlur, blur),
        onClick: after(p.onClick, () => { if (!on) clearTimeout(timer.current); }),
      })}
      {mounted && (
        <div
          ref={card} popover="manual" className={cx("ami ami-pop ami-float ami-hovercard", className)} style={{ width }} data-leaving={!shown || undefined} inert={!shown}
          onPointerEnter={(e) => { exit.current = null; if (e.pointerType !== "touch") clearTimeout(timer.current); }} onPointerLeave={leave} onBlur={blur}
        >
          {content}
        </div>
      )}
    </>
  );
}

const css = `
.ami-hovercard { padding: 14px 16px; }
`;
