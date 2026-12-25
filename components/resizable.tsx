"use client";

import * as React from "react";

/*
 * Resizable: panes side by side or stacked, with a line between them to drag or to move with the
 * keyboard. Panes can fold away. Self-contained; MIT, amami-ui.
 */

type Div = React.ComponentProps<"div">;

export type ResizablePanelGroupProps = Div & {
  direction?: "horizontal" | "vertical";
  /** Every pane's size in %, in order, after the user resizes */
  onLayout?: (sizes: number[]) => void;
  /** How far an arrow key moves a handle, in %; Shift doubles it */
  keyboardStep?: number;
};
export type ResizablePanelProps = Div & {
  /** In %; panes without one share what is left */
  defaultSize?: number;
  minSize?: number;
  maxSize?: number;
  /** Folds to collapsedSize when dragged past half its minimum, or with Enter on its handle */
  collapsible?: boolean;
  collapsedSize?: number;
};
export type ResizableHandleProps = Div & { /** A small grip on the line */ withHandle?: boolean };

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

export type PaneRule = { min: number; max: number; fold?: number };

/** Sizes that add up to 100 and keep to the rules as far as those allow. */
export function fitPanes(wanted: Array<number | undefined>, rules: PaneRule[]) {
  const given = wanted.reduce<number>((n, w) => n + (w ?? 0), 0);
  const open = wanted.filter((w) => w === undefined).length;
  const raw = wanted.map((w) => w ?? Math.max(0, 100 - given) / open);
  const sum = raw.reduce((a, b) => a + b, 0);
  const sizes = raw.map((w, i) => (rules[i].fold !== undefined && w === rules[i].fold ? w : Math.max(rules[i].min, Math.min(rules[i].max, sum > 0 ? (w / sum) * 100 : 100 / raw.length))));
  for (let pass = 0; pass < sizes.length + 1; pass++) {
    const off = 100 - sizes.reduce((a, b) => a + b, 0);
    if (Math.abs(off) < 0.01) break;
    const free = sizes.flatMap((s, i) => (rules[i].fold === s && s < rules[i].min ? [] : off > 0 ? (s < rules[i].max ? [i] : []) : s > rules[i].min ? [i] : []));
    if (!free.length) break;
    for (const i of free) sizes[i] = Math.max(rules[i].min, Math.min(rules[i].max, sizes[i] + off / free.length));
  }
  return sizes;
}

/** Moves the line after pane `h` by `delta` percent. Neighbours give way in turn; past half its minimum a pane folds, unless `keys`. */
export function movePanes(start: number[], rules: PaneRule[], h: number, delta: number, keys = false) {
  const grow = delta > 0 ? h : h + 1;
  const rule = rules[grow];
  if (!rule || !rules[h] || !rules[h + 1] || !delta) return start;
  const next = [...start];
  const room = rule.max - start[grow];
  let want = Math.min(Math.abs(delta), room);
  if (start[grow] < rule.min) {
    if (!keys && start[grow] + want < rule.min / 2) return start;
    want = Math.max(want, rule.min - start[grow]);
  }
  let got = 0;
  for (let j = delta > 0 ? h + 1 : h; j >= 0 && j < start.length && want - got > 0.001; j += delta > 0 ? 1 : -1) {
    const { min, fold } = rules[j];
    if (start[j] < min) continue;
    let to = start[j] - (want - got);
    if (to < min) to = !keys && fold !== undefined && to < min / 2 && got + start[j] - fold <= room ? fold : min;
    got += start[j] - to;
    next[j] = to;
  }
  if (start[grow] + got < rule.min - 0.001) return start;
  next[grow] = start[grow] + got;
  return next;
}

type Pane = { el: HTMLElement; size?: number; rule: PaneRule };
type Group = {
  across: boolean; step: number; ids: string[]; sizes: Record<string, number>; glide: boolean;
  join: (id: string, pane: Pane) => () => void;
  rules: () => PaneRule[]; list: () => number[]; apply: (next: number[], glide: boolean, done: boolean) => void; fold: (h: number) => void;
};
const GroupContext = React.createContext<Group | null>(null);

export function ResizablePanelGroup({ direction = "horizontal", onLayout, keyboardStep = 5, className, children, ...props }: ResizablePanelGroupProps) {
  const panes = React.useRef(new Map<string, Pane>());
  const before = React.useRef(new Map<string, number>());
  const [count, changed] = React.useReducer((n: number) => n + 1, 0);
  const [layout, setLayout] = React.useState<{ ids: string[]; sizes: Record<string, number>; glide: boolean }>({ ids: [], sizes: {}, glide: false });
  const now = React.useRef(layout);
  const show = (next: typeof layout) => { now.current = next; setLayout(next); };

  // Panes come and go: put them in the order of the page and share out the room
  React.useLayoutEffect(() => {
    const order = [...panes.current].sort(([, a], [, b]) => (a.el.compareDocumentPosition(b.el) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1));
    const sizes = fitPanes(order.map(([id, p]) => now.current.sizes[id] ?? p.size), order.map(([, p]) => p.rule));
    show({ ids: order.map(([id]) => id), sizes: Object.fromEntries(order.map(([id], i) => [id, sizes[i]])), glide: false });
  }, [count]);

  const join = React.useCallback((id: string, pane: Pane) => {
    const fresh = !panes.current.has(id);
    panes.current.set(id, pane);
    if (fresh) changed();
    return () => { panes.current.delete(id); changed(); };
  }, []);
  const rules = () => now.current.ids.map((id) => panes.current.get(id)?.rule ?? { min: 0, max: 100 });
  const list = () => now.current.ids.map((id) => now.current.sizes[id]);
  const apply = (next: number[], glide: boolean, done: boolean) => {
    const { ids } = now.current;
    show({ ids, sizes: Object.fromEntries(ids.map((id, i) => [id, next[i]])), glide });
    if (done) onLayout?.(next.map((n) => +n.toFixed(2)));
  };
  const fold = (h: number) => {
    const [all, sizes] = [rules(), list()];
    const j = [h, h + 1].find((i) => all[i]?.fold !== undefined);
    if (j === undefined) return;
    const id = now.current.ids[j];
    const other = j === h ? h + 1 : h;
    const folded = sizes[j] < all[j].min || sizes[j] === all[j].fold;
    if (!folded) before.current.set(id, sizes[j]);
    const to = folded ? before.current.get(id) ?? Math.max(all[j].min, panes.current.get(id)?.size ?? 0, 10) : all[j].fold!;
    // The neighbour takes or gives the difference; what it can't, the others do
    const wanted = sizes.map((s, i) => (i === j ? to : i === other ? s + sizes[j] - to : s));
    apply(fitPanes(wanted, all.map((r, i) => (i === j ? { min: to, max: to } : sizes[i] < r.min ? { min: sizes[i], max: sizes[i] } : r))), true, true);
  };

  return (
    <GroupContext value={{ across: direction === "horizontal", step: keyboardStep, ...layout, join, rules, list, apply, fold }}>
      <div {...props} className={cx("ami ami-panes", className)} data-direction={direction}>
        <Base />
        <style href="ami-panes-1" precedence="ami">{css}</style>
        {children}
      </div>
    </GroupContext>
  );
}

export function ResizablePanel({ defaultSize, minSize = 0, maxSize = 100, collapsible = false, collapsedSize = 0, className, style, children, ref, id, ...props }: ResizablePanelProps) {
  const own = React.useId();
  const group = React.useContext(GroupContext);
  const el = React.useRef<HTMLElement>(null);
  const both = useBothRefs(el, ref as React.Ref<HTMLElement>);
  const join = group?.join;
  const key = id ?? own;
  const min = Math.max(0, Math.min(100, minSize));
  const max = Math.max(min, Math.min(100, maxSize));
  const pane = React.useRef<Pane | null>(null);
  React.useLayoutEffect(() => {
    if (!join || !el.current) return;
    pane.current = { el: el.current, size: defaultSize, rule: { min, max, fold: collapsible ? Math.min(collapsedSize, min) : undefined } };
    return join(key, pane.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- its rules follow below
  }, [join, key]);
  React.useLayoutEffect(() => {
    if (pane.current) pane.current.rule = { min, max, fold: collapsible ? Math.min(collapsedSize, min) : undefined };
  }, [min, max, collapsible, collapsedSize]);
  const size = group?.sizes[key];
  const gone = collapsible && size === 0;
  return (
    <div {...props} ref={both} id={key} className={cx("ami-panes__pane", className)} style={{ ...style, flexGrow: size ?? defaultSize ?? 1 }} data-glide={group?.glide || undefined} data-gone={gone || undefined} inert={gone}>
      {children}
    </div>
  );
}

export function ResizableHandle({ withHandle = false, className, "aria-label": label = "Resize", onKeyDown, onDoubleClick, onPointerDown, ref, ...props }: ResizableHandleProps) {
  const group = React.useContext(GroupContext);
  const el = React.useRef<HTMLElement>(null);
  const both = useBothRefs(el, ref as React.Ref<HTMLElement>);
  const drag = React.useRef<{ at: number; start: number[]; room: number; way: number } | null>(null);
  const [h, setH] = React.useState(-1);
  const ids = group?.ids.join("\n") ?? "";
  // The pane before this line is the last one that comes earlier in the page
  React.useLayoutEffect(() => {
    const line = el.current;
    if (line) setH(ids.split("\n").filter((id) => { const p = document.getElementById(id); return p && p.compareDocumentPosition(line) & Node.DOCUMENT_POSITION_FOLLOWING; }).length - 1);
  }, [ids]);

  const across = group?.across ?? true;
  const ready = !!group && h >= 0 && h < group.ids.length - 1;
  const sizes = ready ? group.ids.map((id) => group.sizes[id]) : [];
  const rtl = () => across && !!el.current && getComputedStyle(el.current).direction === "rtl";
  const span = ready ? { now: sizes[h], min: movePanes(sizes, group.rules(), h, -100, true)[h], max: movePanes(sizes, group.rules(), h, 100, true)[h] } : { now: 50, min: 0, max: 100 };

  const down = (e: React.PointerEvent<HTMLDivElement>) => {
    onPointerDown?.(e);
    const box = el.current?.parentElement;
    if (!ready || !box || e.button !== 0 || e.defaultPrevented) return;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    drag.current = { at: across ? e.clientX : e.clientY, start: group.list(), room: (across ? box.clientWidth : box.clientHeight) || 1, way: rtl() ? -1 : 1 };
    e.currentTarget.setAttribute("data-held", "");
  };
  const move = (e: React.PointerEvent) => {
    const d = drag.current;
    if (d && group) group.apply(movePanes(d.start, group.rules(), h, (((across ? e.clientX : e.clientY) - d.at) / d.room) * 100 * d.way), false, false);
  };
  const drop = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    drag.current = null;
    e.currentTarget.removeAttribute("data-held");
    if (d && group && group.list().some((s, i) => s !== d.start[i])) group.apply(group.list(), false, true);
  };
  const key = (e: React.KeyboardEvent<HTMLDivElement>) => {
    onKeyDown?.(e);
    if (!ready || e.defaultPrevented || e.target !== e.currentTarget || e.metaKey || e.ctrlKey || e.altKey) return;
    const step = group.step * (e.shiftKey ? 2 : 1) * (rtl() ? -1 : 1);
    const by = (across ? { ArrowLeft: -step, ArrowRight: step } : { ArrowUp: -step, ArrowDown: step } as Record<string, number>)[e.key as "ArrowLeft"] ?? { Home: -100, End: 100 }[e.key];
    if (by === undefined && e.key !== "Enter") return;
    e.preventDefault();
    if (by === undefined) { if (!e.repeat) group.fold(h); return; }
    const now = group.list();
    const next = movePanes(now, group.rules(), h, by, true);
    if (next !== now) group.apply(next, true, true);
  };

  return (
    <div
      {...props} ref={both} role="separator" tabIndex={0} aria-label={label} aria-orientation={across ? "vertical" : "horizontal"} aria-controls={ready ? group.ids[h] : undefined}
      aria-valuenow={Math.round(span.now)} aria-valuemin={Math.round(Math.min(span.min, span.now))} aria-valuemax={Math.round(Math.max(span.max, span.now))} className={cx("ami-panes__line", className)}
      onPointerDown={down} onPointerMove={move} onPointerUp={drop} onPointerCancel={drop} onKeyDown={key} onDoubleClick={(e) => { onDoubleClick?.(e); if (ready) group.fold(h); }}
    >
      {withHandle && <i aria-hidden="true" />}
    </div>
  );
}

const css = `
.ami-panes { display: flex; width: 100%; height: 100%; min-width: 0; min-height: 0; overflow: hidden; }
.ami-panes[data-direction="vertical"] { flex-direction: column; }
.ami-panes__pane { flex: 1 1 0; min-width: 0; min-height: 0; overflow: auto; }
.ami-panes__pane[data-glide] { transition: flex-grow 240ms var(--ease); }
.ami-panes__pane[data-gone] { visibility: hidden; overflow: hidden; }
.ami-panes__pane[data-gone][data-glide] { transition: flex-grow 240ms var(--ease), visibility 0s 240ms; }
.ami-panes__line { position: relative; z-index: 1; flex: 0 0 1px; background: var(--line); touch-action: none; user-select: none; transition: background-color 160ms; }
.ami-panes__line::before { content: ""; position: absolute; inset: 0 -6px; cursor: col-resize; }
[data-direction="vertical"] > .ami-panes__line::before { inset: -6px 0; cursor: row-resize; }
.ami-panes__line::after { content: ""; position: absolute; inset: 0 -1px; background: var(--strong); opacity: 0; pointer-events: none; transition: opacity 160ms; }
[data-direction="vertical"] > .ami-panes__line::after { inset: -1px 0; }
.ami-panes__line:hover::after { opacity: 1; transition-delay: 140ms; }
.ami-panes__line[data-held]::after { background: var(--ink); opacity: 1; transition-delay: 0ms; }
.ami-panes .ami-panes__line:focus-visible { outline: none; }
.ami-panes__line:focus-visible::before { outline: 2px solid var(--accent); outline-offset: -2px; border-radius: 4px; }
.ami-panes__line > i { position: absolute; z-index: 1; top: 50%; left: 50%; width: 7px; height: 24px; border: 1px solid var(--strong); border-radius: 4px; background: var(--surface); transform: translate(-50%, -50%); pointer-events: none; transition: border-color 160ms; }
[data-direction="vertical"] > .ami-panes__line > i { width: 24px; height: 7px; }
.ami-panes__line:is(:hover, [data-held]) > i { border-color: var(--muted); }
@media (pointer: coarse) {
  .ami-panes__line::before { inset: 0 -12px; }
  [data-direction="vertical"] > .ami-panes__line::before { inset: -12px 0; }
  .ami-panes__line > i { width: 9px; height: 32px; }
  [data-direction="vertical"] > .ami-panes__line > i { width: 32px; height: 9px; }
}
`;
