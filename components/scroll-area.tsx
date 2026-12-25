"use client";

import * as React from "react";

/*
 * Scroll Area: a box that scrolls the browser's own way, with a slim bar that shows when it is
 * wanted and soft fades at the edges. Self-contained; MIT, amami-ui.
 */

export type ScrollAreaProps = Omit<React.ComponentProps<"div">, "onScroll"> & {
  /** Which way it scrolls; the other way is clipped */
  orientation?: "vertical" | "horizontal" | "both";
  /** When the bar shows: under the pointer or while scrolling, only while scrolling, or always */
  type?: "hover" | "scroll" | "always";
  /** Soft fades at the edges where there is more */
  fade?: boolean;
  /** How tall it grows before it scrolls */
  maxHeight?: number | string;
  /** The element that scrolls */
  viewportRef?: React.Ref<HTMLDivElement>;
  onScroll?: React.UIEventHandler<HTMLDivElement>;
};

/* amami:shared core */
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
/* amami:end */

/* overlays:shared refs */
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
/* overlays:end */

/** Length and place of the thumb in px, at least 24px long. Both 0 when nothing scrolls. */
export function thumbAt(view: number, content: number, scrolled: number, track: number) {
  if (content <= view + 1 || track <= 0) return { size: 0, at: 0 };
  const size = Math.min(track, Math.max(24, (view / content) * track));
  return { size, at: Math.max(0, Math.min(1, scrolled / (content - view))) * (track - size) };
}

export function ScrollArea({
  orientation = "vertical", type = "hover", fade = false, maxHeight, viewportRef, onScroll, className, style, children, "aria-label": label, "aria-labelledby": labelledBy, ...props
}: ScrollAreaProps) {
  const root = React.useRef<HTMLDivElement>(null);
  const view = React.useRef<HTMLElement>(null);
  const viewRef = useBothRefs(view, viewportRef as React.Ref<HTMLElement>);
  const ref = useBothRefs(root as React.RefObject<HTMLElement | null>, props.ref as React.Ref<HTMLElement>);
  const inner = React.useRef<HTMLDivElement>(null);
  const bars = { y: React.useRef<HTMLDivElement>(null), x: React.useRef<HTMLDivElement>(null) };
  const drag = React.useRef<{ from: number; scroll: number; per: number } | null>(null);
  const idle = React.useRef(0);
  const [over, setOver] = React.useState({ y: false, x: false });
  const [both, axes] = [orientation === "both", orientation === "both" ? (["y", "x"] as const) : orientation === "vertical" ? (["y"] as const) : (["x"] as const)];

  const draw = React.useRef(() => {});
  React.useLayoutEffect(() => {
    draw.current = () => {
      const el = view.current;
      if (!el) return;
      const now = { y: false, x: false };
      for (const axis of axes) {
        const [size, content, scrolled] = axis === "y" ? [el.clientHeight, el.scrollHeight, el.scrollTop] : [el.clientWidth, el.scrollWidth, el.scrollLeft];
        const more = content - size;
        now[axis] = more > 1;
        const past = Math.abs(scrolled);
        // Mask lengths: a fade shrinks away as its end comes near
        el.style.setProperty(`--${axis}0`, `${Math.min(24, past)}px`);
        el.style.setProperty(`--${axis}1`, `${Math.max(0, Math.min(24, more - past))}px`);
        const bar = bars[axis].current;
        const thumb = bar?.firstElementChild as HTMLElement | null | undefined;
        if (!bar || !thumb) continue;
        bar.toggleAttribute("data-none", !now[axis]);
        const t = thumbAt(size, content, past, axis === "y" ? bar.clientHeight : bar.clientWidth);
        const at = axis === "x" && scrolled < 0 ? -t.at : t.at;
        thumb.style[axis === "y" ? "height" : "width"] = `${t.size}px`;
        thumb.style.transform = axis === "y" ? `translateY(${at}px)` : `translateX(${at}px)`;
      }
      setOver((o) => (o.x === now.x && o.y === now.y ? o : now));
    };
    draw.current();
  });
  React.useEffect(() => {
    if (typeof ResizeObserver === "undefined") return;
    const watch = new ResizeObserver(() => draw.current());
    if (view.current) watch.observe(view.current);
    if (inner.current) watch.observe(inner.current);
    return () => { watch.disconnect(); clearTimeout(idle.current); };
  }, []);

  const scrolled = (e: React.UIEvent<HTMLDivElement>) => {
    draw.current();
    root.current?.setAttribute("data-scrolling", "");
    clearTimeout(idle.current);
    idle.current = window.setTimeout(() => root.current?.removeAttribute("data-scrolling"), 900);
    onScroll?.(e);
  };
  const bar = (axis: "x" | "y") => {
    const point = (e: React.PointerEvent) => (axis === "y" ? e.clientY : e.clientX);
    const down = (e: React.PointerEvent<HTMLDivElement>) => {
      const el = view.current;
      const thumb = e.currentTarget.firstElementChild!;
      if (!el || e.button !== 0) return;
      e.preventDefault();
      const [size, content] = axis === "y" ? [el.clientHeight, el.scrollHeight] : [el.clientWidth, el.scrollWidth];
      if (e.target !== thumb) {
        const box = thumb.getBoundingClientRect();
        const back = point(e) < (axis === "y" ? box.top : box.left);
        const still = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
        el.scrollBy({ [axis === "y" ? "top" : "left"]: (back ? -1 : 1) * size * 0.9, behavior: still ? "instant" : "smooth" });
        return;
      }
      const track = axis === "y" ? e.currentTarget.clientHeight : e.currentTarget.clientWidth;
      const length = thumbAt(size, content, 0, track).size;
      e.currentTarget.setPointerCapture?.(e.pointerId);
      drag.current = { from: point(e), scroll: axis === "y" ? el.scrollTop : el.scrollLeft, per: (content - size) / Math.max(1, track - length) };
      e.currentTarget.setAttribute("data-held", "");
    };
    const drop = (e: React.PointerEvent<HTMLDivElement>) => { drag.current = null; e.currentTarget.removeAttribute("data-held"); };
    return (
      <div
        key={axis} ref={bars[axis]} className="ami-scroll__bar" data-axis={axis} aria-hidden="true" onPointerDown={down} onPointerUp={drop} onPointerCancel={drop} onLostPointerCapture={drop}
        onPointerMove={(e) => { if (drag.current && view.current) view.current[axis === "y" ? "scrollTop" : "scrollLeft"] = drag.current.scroll + (point(e) - drag.current.from) * drag.current.per; }}
      ><i /></div>
    );
  };

  const scrolls = over.x || over.y;
  const named = label !== undefined || labelledBy !== undefined;
  return (
    <div {...props} ref={ref} className={cx("ami ami-scroll", className)} style={{ maxHeight, ...style }} data-type={type} data-both={(both && over.x && over.y) || undefined}>
      <Base />
      <style href="ami-scroll-1" precedence="ami">{css}</style>
      <div
        ref={viewRef} className="ami-scroll__view" data-dir={orientation} data-fade={fade || undefined} tabIndex={scrolls ? 0 : undefined}
        role={named ? (scrolls ? "region" : "group") : undefined} aria-label={label} aria-labelledby={labelledBy} onScroll={scrolled}
      >
        <div ref={inner}>{children}</div>
      </div>
      {axes.map(bar)}
    </div>
  );
}

const css = `
@property --y0 { syntax: "<length>"; inherits: false; initial-value: 0px; }
@property --y1 { syntax: "<length>"; inherits: false; initial-value: 0px; }
@property --x0 { syntax: "<length>"; inherits: false; initial-value: 0px; }
@property --x1 { syntax: "<length>"; inherits: false; initial-value: 0px; }
.ami-scroll { position: relative; display: flex; flex-direction: column; min-width: 0; min-height: 0; overflow: hidden; }
.ami-scroll__view { flex: 0 1 auto; min-width: 0; min-height: 0; width: 100%; overflow: hidden auto; scrollbar-width: none; border-radius: inherit; }
.ami-scroll__view::-webkit-scrollbar { display: none; }
.ami-scroll__view[data-dir="horizontal"] { overflow: auto hidden; }
.ami-scroll__view[data-dir="both"] { overflow: auto; }
.ami-scroll__view:not([data-dir="vertical"]) > div { width: max-content; min-width: 100%; }
.ami-scroll .ami-scroll__view:focus-visible { outline-offset: -2px; }
.ami-scroll__view[data-fade] {
  mask-image: linear-gradient(to bottom, transparent, #000 var(--y0, 0px), #000 calc(100% - var(--y1, 0px)), transparent), linear-gradient(to right, transparent, #000 var(--x0, 0px), #000 calc(100% - var(--x1, 0px)), transparent);
  mask-composite: intersect; transition: --y0 160ms, --y1 160ms, --x0 160ms, --x1 160ms;
}
.ami-scroll__view[data-fade]:dir(rtl) { mask-image: linear-gradient(to bottom, transparent, #000 var(--y0, 0px), #000 calc(100% - var(--y1, 0px)), transparent), linear-gradient(to left, transparent, #000 var(--x0, 0px), #000 calc(100% - var(--x1, 0px)), transparent); }
.ami-scroll__view[data-fade]:focus-visible { mask-image: none; }
.ami-scroll__bar { position: absolute; z-index: 1; opacity: 0; transition: opacity 240ms 120ms; touch-action: none; user-select: none; }
.ami-scroll__bar[data-axis="y"] { inset-block: 3px; inset-inline-end: 0; width: 12px; }
.ami-scroll__bar[data-axis="x"] { inset-inline: 3px; bottom: 0; height: 12px; }
.ami-scroll[data-both] .ami-scroll__bar[data-axis="y"] { bottom: 12px; }
.ami-scroll[data-both] .ami-scroll__bar[data-axis="x"] { inset-inline-end: 12px; }
.ami-scroll__bar[data-none] { display: none; }
.ami-scroll:is([data-type="always"], [data-type="hover"]:hover, [data-scrolling]) > .ami-scroll__bar, .ami-scroll__bar[data-held] { opacity: 1; transition: opacity 120ms; }
.ami-scroll:not([data-type="always"], [data-type="hover"]:hover, [data-scrolling]) > .ami-scroll__bar:not([data-held]) { pointer-events: none; }
.ami-scroll__bar > i { position: absolute; }
.ami-scroll__bar[data-axis="y"] > i { inset-inline: 0; top: 0; }
.ami-scroll__bar[data-axis="x"] > i { inset-block: 0; inset-inline-start: 0; }
.ami-scroll__bar > i::before { content: ""; position: absolute; border-radius: 4px; background: var(--strong); transition: inset 140ms var(--ease), background-color 140ms; }
.ami-scroll__bar[data-axis="y"] > i::before { inset-block: 0; inset-inline: 6px 2px; }
.ami-scroll__bar[data-axis="x"] > i::before { inset-inline: 0; inset-block: 6px 2px; }
.ami-scroll__bar[data-axis="y"]:is(:hover, [data-held]) > i::before { inset-inline-start: 3px; background: var(--muted); }
.ami-scroll__bar[data-axis="x"]:is(:hover, [data-held]) > i::before { inset-block-start: 3px; background: var(--muted); }
@media (pointer: coarse) { .ami-scroll__bar { pointer-events: none; } }
@media (forced-colors: active) { .ami-scroll__bar > i::before { background: CanvasText; } }
`;
