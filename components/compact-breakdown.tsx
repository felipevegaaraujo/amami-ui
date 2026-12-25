"use client";

import * as React from "react";

/*
 * Compact Breakdown: a total and the ranked parts it is made of, in one small card.
 * Parts keep their colour and trade places when the period changes. Self-contained; MIT, amami-ui.
 */

export type BreakdownItem = {
  /** Keep it the same across periods; the label is used when left out */
  id?: string;
  label: string;
  value: number;
  color?: string;
};

export type CompactBreakdownProps = {
  /** The parts of the shown period, in any order */
  items: BreakdownItem[];
  title?: string;
  periods?: { id: string; label: string }[];
  period?: string;
  defaultPeriod?: string;
  /** Pass the matching items and delta back in */
  onPeriodChange?: (id: string) => void;
  /** Percent against the period before */
  delta?: number;
  format?: (value: number) => string;
  totalLabel?: string;
  /** Replaces "Largest: …"; null hides it */
  footer?: React.ReactNode | null;
  className?: string;
};

/* amami:shared core controlled flip pick series panel motion seen roll morph */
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

/** Glides every [data-flip] element inside `root` from where it was to where it is. */
function useFlip(root: React.RefObject<HTMLElement | null>) {
  const last = React.useRef({ width: 0, at: new Map<string, { x: number; y: number }>() });
  const running = React.useRef(new Map<string, Animation>());
  // Measuring itself can move things before the first paint: that is not a move to show
  const shown = React.useRef(false);
  React.useEffect(() => {
    const frame = requestAnimationFrame(() => { shown.current = true; });
    return () => cancelAnimationFrame(frame);
  }, []);
  React.useLayoutEffect(() => {
    const el = root.current;
    if (!el) return;
    const quiet = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    const nodes = [...el.querySelectorAll<HTMLElement>("[data-flip]")];
    const box = el.getBoundingClientRect();
    const place = (n: HTMLElement) => {
      const r = n.getBoundingClientRect();
      return { x: r.left - box.left, y: r.top - box.top };
    };
    // Where things visibly are, before in-flight glides are dropped
    const seen = new Map<string, { x: number; y: number }>();
    for (const n of nodes) {
      const id = n.dataset.flip!;
      if (running.current.has(id)) seen.set(id, place(n));
    }
    running.current.forEach((a) => a.cancel());
    running.current.clear();
    const at = new Map(nodes.map((n) => {
      const spot = place(n);
      // An entrance still under way is not where the element belongs
      if (n.classList.contains("ami-in") && typeof DOMMatrix !== "undefined") spot.y -= new DOMMatrix(getComputedStyle(n).transform).m42;
      return [n.dataset.flip!, spot];
    }));
    if (!quiet && shown.current && last.current.width === box.width) {
      for (const n of nodes) {
        const id = n.dataset.flip!;
        const from = seen.get(id) ?? last.current.at.get(id);
        const to = at.get(id)!;
        if (!from || !n.animate || Math.abs(from.x - to.x) + Math.abs(from.y - to.y) < 1) continue;
        const glide = n.animate(
          [{ transform: `translate(${from.x - to.x}px, ${from.y - to.y}px)` }, { transform: "none" }],
          { duration: 320, easing: "cubic-bezier(0.2, 0.8, 0.2, 1)" },
        );
        glide.onfinish = () => running.current.delete(id);
        running.current.set(id, glide);
      }
    }
    last.current = { width: box.width, at };
  });
}

/** Colour for the i-th thing; a seventh and later share the neutral "other". */
const series = (i: number) => `var(--c${i >= 0 && i < 6 ? i + 1 : 0})`;

// Six colours for telling things apart (agents, models, series). Fixed order, checked for
// colour-blind separation in both themes. Fills and lines only: text stays in --ink or --muted.
const seriesCss = `
.ami { --c1: #0070f3; --c2: #008573; --c3: #d98200; --c4: #eb367f; --c5: #7928ca; --c6: #5f8f00; --c0: #8f8f8f; }
:is(.dark, [data-theme="dark"]) .ami { --c1: #3291ff; --c2: #0f9482; --c3: #d98a1a; --c4: #eb367f; --c5: #9d5bd2; --c6: #7da32b; --c0: #7d7d7d; }
`;

function SeriesStyle() {
  return <style href="ami-series-2" precedence="ami-base">{seriesCss}</style>;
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
/* amami:end */

const whole = (n: number) => Math.round(n).toLocaleString("en-US");
const percent = (part: number) => (part > 0 && part < 0.01 ? "<1%" : `${Math.round(part * 100)}%`);

/** Slides the chosen option's pill over from where it last was. */
function usePill(group: React.RefObject<HTMLElement | null>, picked: string) {
  const last = React.useRef<{ x: number; w: number } | null>(null);
  React.useLayoutEffect(() => {
    const on = group.current?.querySelector<HTMLElement>('[aria-checked="true"]');
    if (!on) return;
    const [was, now] = [last.current, { x: on.offsetLeft, w: on.offsetWidth }];
    last.current = now;
    if (!was || was.x === now.x || !on.animate || !window.matchMedia || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    on.animate([{ transform: `translateX(${was.x - now.x}px) scaleX(${was.w / now.w})` }, { transform: "none" }], { duration: 260, easing: "cubic-bezier(0.2, 0.8, 0.2, 1)", pseudoElement: "::before" });
  }, [group, picked]);
}

/** A row that is no longer listed folds away where it stood instead of vanishing. */
function useFold(list: React.RefObject<HTMLElement | null>) {
  const last = React.useRef(new Map<string, { node: HTMLElement; x: number; y: number; w: number }>());
  React.useLayoutEffect(() => {
    const el = list.current;
    const now = new Map([...(el?.querySelectorAll<HTMLElement>("[data-flip]") ?? [])].map((node) => [node.dataset.flip!, { node, x: node.offsetLeft, y: node.offsetTop, w: node.offsetWidth }] as const));
    const still = !window.matchMedia || window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (el && !still) for (const [id, was] of last.current) {
      if (now.has(id)) continue;
      const ghost = was.node.cloneNode(true) as HTMLElement;
      ghost.className = "";
      ghost.removeAttribute("data-flip");
      ghost.removeAttribute("tabindex");
      ghost.setAttribute("aria-hidden", "true");
      ghost.style.cssText = `position: absolute; left: ${was.x}px; top: ${was.y}px; width: ${was.w}px; pointer-events: none; transform-origin: top;`;
      el.append(ghost);
      if (!ghost.animate) { ghost.remove(); continue; }
      const fold = ghost.animate([{ opacity: 1 }, { opacity: 0, transform: "scaleY(0)" }], { duration: 260, easing: "cubic-bezier(0.2, 0.8, 0.2, 1)" });
      fold.onfinish = fold.oncancel = () => ghost.remove();
    }
    last.current = now;
  });
}

export function CompactBreakdown({
  items, title = "Breakdown", periods = [], period, defaultPeriod, onPeriodChange, delta, format = whole, totalLabel = "Total", footer, className,
}: CompactBreakdownProps) {
  const id = React.useId();
  const root = React.useRef<HTMLElement>(null);
  const list = React.useRef<HTMLUListElement>(null);
  const periodSwitch = React.useRef<HTMLDivElement>(null);
  const [picked, setPicked] = useControlled(period, defaultPeriod ?? periods[0]?.id ?? "", onPeriodChange);
  const [over, setOver] = React.useState<string | null>(null);
  // Colour and place on the bar belong to the part, in the order parts were first seen
  const seen = React.useRef(new Map<string, { slot: number; color: string }>());
  const parts = items.map((it) => {
    const key = it.id ?? it.label;
    const slot = seen.current.get(key)?.slot ?? seen.current.size;
    const color = it.color ?? series(slot);
    seen.current.set(key, { slot, color });
    return { ...it, key, value: Number.isFinite(it.value) ? Math.max(0, it.value) : 0, color };
  });
  const total = parts.reduce((n, p) => n + p.value, 0);
  const share = (n: number) => (total ? n / total : 0);
  const ranked = [...parts].sort((a, b) => b.value - a.value);
  const shown = parts.find((p) => p.key === over);
  const change = delta !== undefined && Number.isFinite(delta) ? delta : undefined;
  useSeen(root);
  useFlip(list);
  useMorph(list);
  useFold(list);
  usePill(periodSwitch, picked);

  const onKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const at = periods.findIndex((p) => p.id === picked);
    const last = periods.length - 1;
    const to = { ArrowRight: at >= last ? 0 : at + 1, ArrowDown: at >= last ? 0 : at + 1, ArrowLeft: at <= 0 ? last : at - 1, ArrowUp: at <= 0 ? last : at - 1, Home: 0, End: last }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    setPicked(periods[to].id);
    e.currentTarget.querySelectorAll("button")[to].focus();
  };

  return (
    <section ref={root} className={cx("ami ami-panel ami-parts", className)} aria-labelledby={id}>
      <Base />
      <PanelStyle />
      <MotionStyle />
      <SeriesStyle />
      <style href="ami-parts-2" precedence="ami">{css}</style>
      <header>
        <h3 id={id}>{title}</h3>
        {periods.length > 1 && (
          <div ref={periodSwitch} className="ami-seg" role="radiogroup" aria-label="Period" onKeyDown={onKeyDown}>
            {periods.map((p, i) => {
              const on = p.id === picked;
              return <button key={p.id} type="button" role="radio" aria-checked={on} tabIndex={on || (i === 0 && !periods.some((x) => x.id === picked)) ? 0 : -1} onClick={() => setPicked(p.id)}>{p.label}</button>;
            })}
          </div>
        )}
      </header>
      <div className="ami-parts__total">
        <p>
          <b><Roll text={format(shown ? shown.value : total)} /></b>
          {!shown && change !== undefined && <span key={change} className="ami-pop-in" data-change={Math.sign(change)}>{change > 0 ? "+" : change < 0 ? "−" : ""}{+Math.abs(change).toFixed(1)}%</span>}
        </p>
        <p>{shown ? `${shown.label}, ${percent(share(shown.value))}` : totalLabel}</p>
      </div>
      <div className="ami-parts__bar" aria-hidden="true">
        <div className="ami-grow-x">
          {/* Parts this period doesn't have stay at no width, so they shrink away and grow back */}
          {[...seen.current].map(([key, { color }]) => (
            <i key={key} data-quiet={(over !== null && over !== key) || undefined} style={{ width: `${share(parts.find((p) => p.key === key)?.value ?? 0) * 100}%`, background: color }} onPointerEnter={() => setOver(key)} onPointerLeave={() => setOver(null)} />
          ))}
        </div>
      </div>
      {ranked.length ? (
        <ul ref={list} aria-label={`${title}, largest first`} onPointerLeave={() => setOver(null)}>
          {ranked.map((p, i) => (
            <li
              key={p.key} className="ami-in" style={{ "--i": i } as React.CSSProperties} data-flip={p.key} data-over={over === p.key || undefined} tabIndex={0}
              onPointerEnter={() => setOver(p.key)} onFocus={() => setOver(p.key)} onBlur={() => setOver(null)}
            >
              <i style={{ background: p.color }} />
              <span title={p.label}>{p.label}</span>
              <b><Roll text={format(p.value)} /></b>
              <span className="ami-parts__share"><Roll text={percent(share(p.value))} /></span>
            </li>
          ))}
        </ul>
      ) : <p className="ami-parts__none">Nothing to show for this period.</p>}
      {footer !== null && (footer !== undefined || total > 0) && <footer>{footer ?? `Largest: ${ranked[0].label}`}</footer>}
    </section>
  );
}

const css = `
.ami-parts { max-width: 360px; container-type: inline-size; }
.ami-parts > header { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 6px 12px; min-height: 52px; padding: 9px 10px 0 16px; }
.ami-parts h3 { min-width: 0; font-size: 14px; font-weight: 600; letter-spacing: -0.02em; overflow-wrap: anywhere; }
.ami-parts .ami-seg { isolation: isolate; }
.ami-parts .ami-seg button { position: relative; }
.ami-parts .ami-seg [aria-checked="true"] { border-color: transparent; background: none; }
.ami-parts .ami-seg [aria-checked="true"]::before { content: ""; position: absolute; z-index: -1; inset: -1px; border: 1px solid var(--line); border-radius: 6px; background: var(--surface); transform-origin: left; }
.ami-parts__total { padding: 4px 16px 14px; }
.ami-parts__total p:first-child { display: flex; flex-wrap: wrap; align-items: baseline; gap: 0 8px; }
.ami-parts__total b { font-size: 28px; font-weight: 600; line-height: 36px; letter-spacing: -0.04em; overflow-wrap: anywhere; }
.ami-parts__total p:last-child { overflow: hidden; color: var(--muted); text-overflow: ellipsis; white-space: nowrap; }
.ami-parts__total [data-change] { color: var(--muted); font-weight: 500; }
.ami-parts__total [data-change="1"] { color: var(--good); }
.ami-parts__total [data-change="-1"] { color: var(--bad); }
.ami-parts__bar { height: 8px; margin: 0 16px; border-radius: 4px; overflow: hidden; background: var(--fill); }
.ami-parts__bar > div { display: flex; width: calc(100% + 2px); height: 100%; }
.ami-parts__bar i { flex: none; border-right: 2px solid var(--surface); background-clip: padding-box; transition: width 700ms var(--ease), opacity 160ms; }
.ami-parts__bar i[style*="width: 0%"] { border-right-width: 0; }
.ami-parts__bar i[data-quiet] { opacity: 0.3; }
.ami-parts ul { padding: 10px 8px; }
.ami-parts li { display: grid; grid-template-columns: 8px minmax(0, 1fr) auto 40px; align-items: center; gap: 10px; min-height: 32px; padding: 0 8px; border-radius: 6px; }
.ami-parts li:focus-visible { outline-offset: -2px; }
.ami-parts li[data-over] { background: var(--fill); }
.ami-parts ul { position: relative; }
.ami-parts li > i { width: 8px; height: 8px; border-radius: 2px; }
.ami-parts li > span { overflow: hidden; color: var(--body); text-overflow: ellipsis; white-space: nowrap; }
.ami-parts li b { font-weight: 500; }
.ami-parts li .ami-parts__share { color: var(--muted); text-align: right; }
.ami-parts li[data-over] .ami-parts__share { color: var(--body); }
.ami-parts__none { padding: 16px; color: var(--muted); }
.ami-parts footer { padding: 10px 16px; border-top: 1px solid var(--line); color: var(--muted); font-size: 12px; }
@container (max-width: 250px) { .ami-parts li { grid-template-columns: 8px minmax(0, 1fr) auto; } .ami-parts li .ami-parts__share { display: none; } }
@media (pointer: coarse) { .ami-parts li { min-height: 40px; } }
`;
