"use client";

import * as React from "react";

/*
 * Pagination: the range you see, previous and next, page numbers and rows per page. The row
 * keeps its width from the first page to the last. Self-contained; MIT, amami-ui.
 */

export type PaginationProps = Omit<React.ComponentProps<"nav">, "children"> & {
  /** From 1; kept between 1 and the last page */
  page: number;
  onPageChange: (page: number) => void;
  /** All rows; shows the range and works out the pages */
  total?: number;
  /** Rows on a page */
  pageSize?: number;
  /** The number of pages when you don't know the rows */
  pageCount?: number;
  /** Shows Rows per page with these sizes */
  pageSizes?: number[];
  /** onPageChange follows with the page that holds the first row you saw */
  onPageSizeChange?: (pageSize: number) => void;
  /** Page numbers on each side of the current one */
  siblings?: number;
  /** Only the range and the arrows */
  compact?: boolean;
  /** While rows load: everything stays, nothing can be pressed */
  disabled?: boolean;
};

/* amami:shared core width panel icon */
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

/** The element's width in px; 0 until it is measured. */
function useWidth(ref: React.RefObject<HTMLElement | null>) {
  const [width, setWidth] = React.useState(0);
  React.useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    setWidth(el.clientWidth);
    if (typeof ResizeObserver === "undefined") return;
    const watch = new ResizeObserver(() => setWidth(el.clientWidth));
    watch.observe(el);
    return () => watch.disconnect();
  }, [ref]);
  return width;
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

/** Page numbers with null for a gap: always 2 × siblings + 5 slots once there are that many pages. */
export function pageSlots(page: number, count: number, siblings: number): Array<number | null> {
  const run = (from: number, to: number) => Array.from({ length: Math.max(0, to - from + 1) }, (_, i) => from + i);
  const slots = siblings * 2 + 5;
  if (count <= slots) return run(1, count);
  const long = slots - 2;
  if (page <= long - siblings) return [...run(1, long), null, count];
  if (page > count - long + siblings) return [1, null, ...run(count - long + 1, count)];
  return [1, null, ...run(page - siblings, page + siblings), null, count];
}

const whole = (n: number | undefined, least: number) => (Number.isFinite(n) ? Math.max(least, Math.floor(n!)) : least);
const say = (n: number) => n.toLocaleString("en-US");

export function Pagination({
  page, onPageChange, total, pageSize = 20, pageCount, pageSizes, onPageSizeChange, siblings = 1, compact = false, disabled = false, className, ref, "aria-label": label = "Pagination", ...props
}: PaginationProps) {
  const id = React.useId();
  const nav = React.useRef<HTMLElement>(null);
  const navRef = useBothRefs(nav, ref);
  const width = useWidth(nav);
  const size = whole(pageSize, 1);
  const rows = total === undefined ? undefined : whole(total, 0);
  const count = rows === undefined ? whole(pageCount, 1) : Math.max(1, Math.ceil(rows / size));
  const at = Math.min(count, whole(page, 1));
  const slots = pageSlots(at, count, whole(siblings, 0));
  const first = (at - 1) * size + 1;
  const range = rows === undefined ? `Page ${say(at)} of ${say(count)}` : rows === 0 ? "0 of 0" : `${say(first)}–${say(Math.min(rows, at * size))} of ${say(rows)}`;
  const sizes = [...new Set([...(pageSizes ?? []).map((n) => whole(n, 1)), size])].sort((a, b) => a - b);
  // Every number is as wide as the last one, so nothing shifts from page to page
  const slot = Math.max(32, 16 + 8.5 * say(count).length);
  const numbers = !compact && count > 1 && (!width || (slots.length + 2) * (slot + 2) + 8 <= width);

  // The focus goes along to where the page's number is now
  const follow = React.useRef(false);
  React.useLayoutEffect(() => {
    if (follow.current) nav.current?.querySelector<HTMLElement>('[aria-current="page"]')?.focus({ preventScroll: true });
    follow.current = false;
  }, [at]);
  const go = (to: number, byNumber = false) => {
    if (disabled || to === at || to < 1 || to > count) return;
    follow.current = byNumber;
    onPageChange(to);
  };
  const arrow = (to: number, name: string, icon: "left" | "right") => (
    <li><button type="button" aria-label={name} title={name} aria-disabled={disabled || to < 1 || to > count || undefined} onClick={() => go(to)}><Icon name={icon} /></button></li>
  );

  return (
    <nav {...props} ref={navRef} aria-label={label} className={cx("ami ami-pager", className)} aria-busy={disabled || undefined}>
      <Base />
      <PanelStyle />
      <style href="ami-pager-1" precedence="ami">{css}</style>
      <span className="ami-pager__range" role="status">{range}</span>
      <div className="ami-pager__end">
        {!!pageSizes?.length && (
          <span className="ami-pager__size">
            <label htmlFor={`${id}-size`}>Rows per page</label>
            <span>
              <select
                id={`${id}-size`} className="ami-input" value={size} disabled={disabled}
                onChange={(e) => {
                  const next = Number(e.target.value);
                  onPageSizeChange?.(next);
                  const to = Math.floor((first - 1) / next) + 1;
                  if (to !== at) onPageChange(to);
                }}
              >
                {sizes.map((n) => <option key={n} value={n}>{n}</option>)}
              </select>
              <Icon name="down" size={12} />
            </span>
          </span>
        )}
        <ul style={{ "--slot": `${slot}px` } as React.CSSProperties}>
          {arrow(at - 1, "Previous page", "left")}
          {numbers && slots.map((n, i) => (
            <li key={i}>
              {n === null ? <span aria-hidden="true">…</span> : (
                <button type="button" aria-label={`Page ${say(n)}`} aria-current={n === at ? "page" : undefined} aria-disabled={disabled || undefined} onClick={() => go(n, true)}>{say(n)}</button>
              )}
            </li>
          ))}
          {arrow(at + 1, "Next page", "right")}
        </ul>
      </div>
    </nav>
  );
}

const css = `
.ami-pager { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px 16px; width: 100%; }
.ami-pager__range { color: var(--muted); white-space: nowrap; }
.ami-pager__end { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 16px; }
.ami-pager__size { display: flex; align-items: center; gap: 8px; color: var(--muted); white-space: nowrap; }
.ami-pager__size > span { position: relative; color: var(--ink); }
.ami-pager__size select { min-height: 32px; padding: 0 26px 0 10px; appearance: none; cursor: pointer; }
.ami-pager__size select:disabled { opacity: 0.55; cursor: default; }
.ami-pager__size svg { position: absolute; top: 10px; right: 9px; pointer-events: none; }
.ami-pager ul { display: flex; gap: 2px; }
.ami-pager li > :is(button, span) { display: grid; place-items: center; width: var(--slot); height: 32px; padding: 0; border: 1px solid transparent; border-radius: 6px; background: none; color: var(--body); }
.ami-pager li:is(:first-child, :last-child) > button { width: 32px; }
.ami-pager li > span { color: var(--muted); }
.ami-pager li > button { cursor: pointer; transition: background-color 120ms, border-color 120ms, color 120ms; }
.ami-pager li > button:hover:not([aria-disabled]) { background: var(--fill); color: var(--ink); }
.ami-pager li > button[aria-current] { border-color: var(--strong); background: var(--surface); color: var(--ink); font-weight: 500; }
.ami-pager li > button[aria-disabled] { opacity: 0.45; cursor: default; }
.ami-pager li svg:dir(rtl) { transform: scaleX(-1); }
@media (pointer: coarse) { .ami-pager li > :is(button, span) { height: 40px; } .ami-pager li:is(:first-child, :last-child) > button { width: 40px; } .ami-pager__size select { min-height: 40px; } .ami-pager__size svg { top: 14px; } }
`;
