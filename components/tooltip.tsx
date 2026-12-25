"use client";

import * as React from "react";

/*
 * Tooltip: a small label for one control, on hover after a short wait and at once under keyboard
 * focus. Self-contained; MIT, amami-ui.
 */

export type TooltipProps = {
  /** A few words of text. Empty or null renders the child alone */
  content: React.ReactNode;
  /** A keyboard shortcut after the label, e.g. "⌘K" */
  shortcut?: string;
  /** One element that takes a ref and focus. Its own handlers run first; preventDefault in one stops ours */
  children: React.ReactElement;
  side?: "top" | "bottom" | "left" | "right";
  align?: "start" | "center" | "end";
  /** Gap to the trigger in px */
  offset?: number;
  /** How long the pointer rests before it shows, in ms */
  delay?: number;
  disabled?: boolean;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  /** On the label */
  className?: string;
};

/* amami:shared core controlled */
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
/* amami:end */

/* overlays:shared float refs child */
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

/** Shared by all tooltips: which one shows, and when the last one went. */
const showing: { close: (() => void) | null; until: number } = { close: null, until: 0 };

export function Tooltip({ content, shortcut, children, side = "top", align = "center", offset = 6, delay = 500, disabled = false, open, onOpenChange, className }: TooltipProps) {
  const id = React.useId();
  const child = children as React.ReactElement<ChildProps>;
  const trigger = React.useRef<HTMLElement>(null);
  const tip = React.useRef<HTMLElement>(null);
  const timer = React.useRef(0);
  const pressed = React.useRef(false);
  const [on, setOn] = useControlled(open, false, onOpenChange);
  const [quick, setQuick] = React.useState(false);
  const [repeats, setRepeats] = React.useState(false);
  const nothing = content === null || content === undefined || content === false || content === "";
  const shown = on && !disabled && !nothing;
  const ref = useBothRefs(trigger, child.props.ref);
  useFloat({ shown, panel: tip, anchor: () => trigger.current, side, align, gap: offset });

  const set = (next: boolean) => {
    clearTimeout(timer.current);
    if (next === on) return;
    // Right after a neighbour it comes without the wait and the fade
    if (next) setQuick(showing.close !== null || Date.now() < showing.until);
    setOn(next);
  };
  const now = React.useRef(set);
  React.useLayoutEffect(() => { now.current = set; });
  const wait = (next: boolean, ms: number) => {
    clearTimeout(timer.current);
    if (ms) timer.current = window.setTimeout(() => now.current(next), ms);
    else set(next);
  };
  React.useEffect(() => () => clearTimeout(timer.current), []);
  React.useLayoutEffect(() => {
    if (!shown) return;
    const el = trigger.current;
    // A tooltip that only says the name again isn't read out twice
    setRepeats(typeof content === "string" && content.trim() === (el?.getAttribute("aria-label") ?? el?.textContent ?? "").trim());
    const close = () => now.current(false);
    showing.close?.();
    showing.close = close;
    // Before a dialog or panel around it hears the key
    const key = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.preventDefault();
      e.stopPropagation();
      close();
    };
    document.addEventListener("keydown", key, true);
    return () => {
      document.removeEventListener("keydown", key, true);
      if (showing.close === close) showing.close = null;
      showing.until = Date.now() + 300;
    };
  }, [shown, content]);

  const p = child.props;
  const says = !shown ? undefined : repeats ? (shortcut ? `${id}-key` : undefined) : id;
  return (
    <>
      <Base />
      <FloatStyle />
      <style href="ami-tooltip-1" precedence="ami">{css}</style>
      {nothing || disabled ? child : React.cloneElement(child, {
        ref,
        "aria-describedby": [p["aria-describedby"], says].filter(Boolean).join(" ") || undefined,
        onPointerEnter: after(p.onPointerEnter, (e) => { if (e.pointerType !== "touch") wait(true, showing.close || Date.now() < showing.until ? 0 : delay); }),
        onPointerLeave: after(p.onPointerLeave, (e) => { if (e.pointerType !== "touch") wait(false, on ? 100 : 1); }),
        onPointerDown: after(p.onPointerDown, () => { pressed.current = true; }),
        onFocus: after(p.onFocus, (e) => { if (!pressed.current && e.target.matches(":focus-visible")) wait(true, 0); pressed.current = false; }),
        onBlur: after(p.onBlur, () => { pressed.current = false; wait(false, 0); }),
        onClick: after(p.onClick, () => { pressed.current = false; wait(false, 0); }),
      })}
      {shown && (
        <span
          ref={tip} id={id} role="tooltip" popover="manual" dir="auto" className={cx("ami ami-float ami-tooltip", className)} data-quick={quick || undefined}
          onPointerEnter={() => clearTimeout(timer.current)} onPointerLeave={() => wait(false, 100)}
        >
          {content}{shortcut && <> <kbd id={`${id}-key`}>{shortcut}</kbd></>}
        </span>
      )}
    </>
  );
}

const css = `
.ami-tooltip { max-width: min(240px, calc(100vw - 16px)); padding: 5px 9px; border: 0; border-radius: 6px; background: var(--ink); color: var(--surface); font-size: 12px; line-height: 18px; overflow-wrap: break-word; animation-name: ami-tooltip-in; }
.ami-tooltip[data-quick] { animation: none; }
@keyframes ami-tooltip-in { from { opacity: 0; transform: translate(calc(var(--dx, 0px) * 0.75), calc(var(--dy, 0px) * 0.75)); } }
.ami-tooltip > kbd { display: inline-block; margin-left: 4px; padding: 0 5px; border-radius: 4px; background: color-mix(in srgb, var(--surface) 18%, var(--ink)); color: var(--surface); font-family: inherit; font-size: 12px; line-height: 16px; }
`;
