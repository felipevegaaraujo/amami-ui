"use client";

import * as React from "react";

/*
 * Segmented Control: two to six options that all stay visible, one of them picked. The pill glides
 * to the choice and can be dragged across. Radios or tabs. Self-contained; MIT, amami-ui.
 */

export type SegmentOption = {
  value: string;
  label?: string;
  icon?: React.ReactNode;
  count?: number | string;
  /** A short word after the label, such as "New" */
  badge?: string;
  disabled?: boolean;
  /** Names an icon-only option */
  ariaLabel?: string;
  /** With kind="tabs": id of the panel this option shows */
  controls?: string;
};

export type SegmentedControlProps = Omit<React.ComponentProps<"div">, "onChange" | "defaultValue" | "children" | "role"> & {
  options: SegmentOption[];
  value?: string;
  /** Default: the first option that isn't disabled */
  defaultValue?: string;
  onChange?: (value: string) => void;
  size?: "sm" | "md" | "lg";
  /** A track with a raised pill, or text on a hairline with a sliding line */
  variant?: "tray" | "underline";
  /** Fills its container with equal segments */
  fullWidth?: boolean;
  /** A radio group, or a tab list that switches panels */
  kind?: "radio" | "tabs";
  disabled?: boolean;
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

const still = () => !window.matchMedia || window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const TIMING = { duration: 280, easing: "cubic-bezier(0.2, 0.8, 0.2, 1)" };

/** One option's content. A changed label or count glides to its new width; a changed count also comes out of a blur. */
function Content({ option: { label, icon, count, badge } }: { option: SegmentOption }) {
  const box = React.useRef<HTMLSpanElement>(null);
  const last = React.useRef<{ text: string; count: typeof count; width: number } | null>(null);
  const text = `${label}/${count}/${badge}`;
  React.useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const from = last.current;
    last.current = { text, count, width: el.offsetWidth };
    if (!from || from.text === text || still() || !el.animate) return;
    if (from.width !== el.offsetWidth) el.animate([{ width: `${from.width}px` }, { width: `${el.offsetWidth}px` }], TIMING);
    if (from.count !== count) el.querySelector("[data-count]")?.animate([{ opacity: 0, filter: "blur(4px)" }, { opacity: 1, filter: "blur(0)" }], TIMING);
  }, [text, count]);
  return (
    <span ref={box} className="ami-segment__in">
      {icon && <span className="ami-segment__icon" aria-hidden="true">{icon}</span>}
      {/* The second copy is the picked weight; it holds the width, so neighbours never shift */}
      {label && <span className="ami-segment__label"><span>{label}</span><b aria-hidden="true">{label}</b></span>}
      {count !== undefined && <span className="ami-segment__count" data-count=""> {typeof count === "number" ? count.toLocaleString("en-US") : count}</span>}
      {badge && <span className="ami-segment__badge"> {badge}</span>}
    </span>
  );
}

export function SegmentedControl({
  options, value, defaultValue, onChange, size = "md", variant = "tray", fullWidth = false, kind = "radio", disabled = false, className, onKeyDown, ...rest
}: SegmentedControlProps) {
  const tabs = kind === "tabs";
  const [picked, setPicked] = useControlled(value, defaultValue ?? options.find((o) => !o.disabled)?.value ?? "", onChange);
  const scroller = React.useRef<HTMLDivElement>(null);
  const pill = React.useRef<HTMLElement>(null);
  const spot = React.useRef<{ picked: string; left: number; room: number } | null>(null);
  const drag = React.useRef<{ x: number; on: boolean } | null>(null);
  const open = disabled ? [] : options.filter((o) => !o.disabled);
  const stop = open.find((o) => o.value === picked) ?? open[0];
  const pick = (next: string) => { if (next !== picked) setPicked(next); };

  // The pill lives outside React's props: it is placed from the option's measured box
  const place = React.useRef(() => {});
  React.useLayoutEffect(() => {
    place.current = () => {
      const box = scroller.current;
      const mark = pill.current;
      if (!box || !mark) return;
      const el = box.querySelector<HTMLElement>("[data-on]");
      mark.hidden = !el;
      if (el) {
        const left = el.offsetLeft;
        const from = spot.current;
        const glide = !!from && from.picked !== picked;
        // Only a new choice glides; a new width is followed as it happens
        if (glide) mark.dataset.to = left > from.left ? "end" : "start";
        else if (from && mark.dataset.to && !drag.current && from.left !== left) delete mark.dataset.to;
        mark.style.left = `${left}px`;
        mark.style.right = `${box.clientWidth - left - el.offsetWidth}px`;
        if (!from || glide || from.room !== box.clientWidth) {
          const start = left - 24;
          const end = left + el.offsetWidth + 24 - box.clientWidth;
          const to = box.scrollLeft > start ? start : box.scrollLeft < end ? end : null;
          if (to !== null) box.scrollTo?.({ left: to, behavior: glide && !still() ? "smooth" : "instant" });
        }
        spot.current = { picked, left, room: box.clientWidth };
      } else spot.current = null;
      edges();
    };
    place.current();
  });
  const edges = () => {
    const box = scroller.current;
    if (!box) return;
    const room = box.scrollWidth - box.clientWidth;
    const at = Math.abs(box.scrollLeft);
    const flipped = getComputedStyle(box).direction === "rtl";
    box.toggleAttribute("data-before", (flipped ? room - at : at) > 1);
    box.toggleAttribute("data-after", (flipped ? at : room - at) > 1);
    box.toggleAttribute("data-scrolls", room > 1);
  };
  const keys = options.map((o) => o.value).join("\n");
  React.useEffect(() => {
    const box = scroller.current;
    if (!box || typeof ResizeObserver === "undefined") return;
    const watch = new ResizeObserver(() => place.current());
    watch.observe(box);
    for (const el of box.querySelectorAll("button")) watch.observe(el);
    return () => watch.disconnect();
  }, [keys]);

  const focus = (next: string) => scroller.current?.querySelectorAll<HTMLElement>("button")[options.findIndex((o) => o.value === next)]?.focus({ preventScroll: true });
  const move = (e: React.KeyboardEvent<HTMLDivElement>) => {
    onKeyDown?.(e);
    if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || !stop) return;
    const at = open.indexOf(stop);
    const ahead = getComputedStyle(e.currentTarget).direction === "rtl" ? -1 : 1;
    const step = { ArrowRight: ahead, ArrowLeft: -ahead, ArrowDown: tabs ? 0 : 1, ArrowUp: tabs ? 0 : -1 }[e.key];
    const to = e.key === "Home" ? 0 : e.key === "End" ? open.length - 1 : step ? (at + step + open.length) % open.length : -1;
    if (to < 0) return;
    e.preventDefault();
    pick(open[to].value);
    focus(open[to].value);
  };
  const onDrag = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d) return;
    if (!d.on) {
      if (Math.abs(e.clientX - d.x) < 4) return;
      d.on = true;
      e.currentTarget.setPointerCapture?.(e.pointerId);
    }
    const buttons = [...e.currentTarget.querySelectorAll("button")];
    const under = buttons.findIndex((b) => { const r = b.getBoundingClientRect(); return e.clientX >= r.left && e.clientX <= r.right; });
    const o = options[under];
    if (!o || o.disabled || o.value === picked) return;
    pick(o.value);
    focus(o.value);
  };

  return (
    <div {...rest} role={tabs ? "tablist" : "radiogroup"} className={cx("ami ami-segment", className)} data-size={size} data-variant={variant} data-full={fullWidth || undefined} onKeyDown={move}>
      <Base />
      <style href="ami-segment-1" precedence="ami">{css}</style>
      <div
        ref={scroller} role="none" className="ami-segment__row" onScroll={edges}
        onPointerDown={(e) => {
          const from = (e.target as Element).closest?.("[data-on]");
          if (!from || e.button || disabled || (e.pointerType === "touch" && scroller.current?.hasAttribute("data-scrolls"))) return;
          drag.current = { x: e.clientX, on: false };
        }}
        onPointerMove={onDrag} onPointerUp={() => { drag.current = null; }} onPointerCancel={() => { drag.current = null; }} onLostPointerCapture={() => { drag.current = null; }}
      >
        <i ref={pill} aria-hidden="true" />
        {options.map((o) => {
          const on = o.value === picked;
          return (
            <button
              key={o.value} type="button" role={tabs ? "tab" : "radio"} aria-checked={tabs ? undefined : on} aria-selected={tabs ? on : undefined} aria-controls={tabs ? o.controls : undefined}
              aria-label={o.ariaLabel} title={o.ariaLabel} data-on={on || undefined} data-square={!o.label || undefined} disabled={disabled || o.disabled} tabIndex={o === stop ? 0 : -1} onClick={() => pick(o.value)}
            >
              <Content option={o} />
            </button>
          );
        })}
      </div>
    </div>
  );
}

const css = `
.ami-segment { --h: 28px; width: fit-content; max-width: 100%; padding: 2px; border-radius: 8px; background: var(--fill); }
.ami-segment[data-size="sm"] { --h: 24px; }
.ami-segment[data-size="lg"] { --h: 36px; }
.ami-segment[data-full] { width: 100%; }
.ami-segment__row { position: relative; display: flex; gap: 2px; border-radius: 6px; overflow-x: auto; scrollbar-width: none; isolation: isolate; }
.ami-segment[data-full] .ami-segment__row { display: grid; grid-auto-flow: column; grid-auto-columns: minmax(max-content, 1fr); }
.ami-segment__row[data-before] { mask: linear-gradient(90deg, transparent, #000 28px); }
.ami-segment__row[data-after] { mask: linear-gradient(270deg, transparent, #000 28px); }
.ami-segment__row[data-before][data-after] { mask: linear-gradient(90deg, transparent, #000 28px calc(100% - 28px), transparent); }
.ami-segment__row > i { position: absolute; z-index: -1; top: 0; bottom: 0; border: 1px solid var(--line); border-radius: 6px; background: var(--surface); }
/* The edge facing the target leads, so the pill stretches a little on the way */
.ami-segment__row > i[data-to="end"] { transition: right 200ms var(--ease), left 340ms var(--ease), transform 160ms var(--ease); }
.ami-segment__row > i[data-to="start"] { transition: left 200ms var(--ease), right 340ms var(--ease), transform 160ms var(--ease); }
.ami-segment__row:has([data-on]:active:enabled) > i { transform: scale(0.97); }
.ami-segment__row > button { flex: none; display: inline-flex; align-items: center; justify-content: center; min-width: var(--h); height: var(--h); padding: 0 10px; border: 0; border-radius: 6px; background: none; color: var(--muted); white-space: nowrap; cursor: pointer; transition: color 200ms; }
.ami-segment__row > button[data-square] { padding: 0; }
.ami-segment[data-size="lg"] .ami-segment__row > button:not([data-square]) { padding: 0 14px; }
.ami-segment__row:not([data-scrolls]) > [data-on] { touch-action: pan-y; }
.ami-segment__row > button:hover:enabled, .ami-segment__row > [data-on] { color: var(--ink); }
.ami-segment__row > button:focus-visible { outline-offset: -2px; }
.ami-segment__row > button:disabled { opacity: 0.55; cursor: default; }
.ami-segment__in { display: inline-flex; align-items: center; justify-content: center; gap: 6px; overflow: clip; }
.ami-segment__icon { display: flex; flex: none; }
.ami-segment__icon > svg { width: 16px; height: 16px; }
.ami-segment[data-size="sm"] .ami-segment__icon > svg { width: 14px; height: 14px; }
.ami-segment__label, .ami-segment__count { align-self: baseline; }
.ami-segment__label { display: grid; justify-items: center; }
.ami-segment__label > * { grid-area: 1 / 1; font-weight: 400; transition: opacity 200ms; }
.ami-segment__label > b { font-weight: 500; opacity: 0; }
[data-on] > .ami-segment__in > .ami-segment__label > span { opacity: 0; }
[data-on] > .ami-segment__in > .ami-segment__label > b { opacity: 1; }
.ami-segment__count { color: var(--muted); font-size: 12px; }
.ami-segment__badge { padding: 0 5px; border: 1px solid var(--strong); border-radius: 4px; font-size: 12px; line-height: 16px; }
.ami-segment[data-variant="underline"] { width: 100%; padding: 0; border-radius: 0; background: none; box-shadow: inset 0 -1px var(--line); }
.ami-segment[data-variant="underline"] .ami-segment__row { gap: 20px; border-radius: 0; }
.ami-segment[data-variant="underline"] .ami-segment__row > button { height: calc(var(--h) + 8px); padding: 0; }
.ami-segment[data-variant="underline"] .ami-segment__row > i { z-index: 0; top: auto; height: 2px; border: 0; border-radius: 0; background: var(--ink); }
@media (pointer: coarse) { .ami-segment, .ami-segment[data-size] { --h: 40px; } }
`;
