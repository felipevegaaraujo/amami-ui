"use client";

import * as React from "react";

/*
 * Tree View: folders and files, or any hierarchy, with one selected row and the keyboard of a
 * WAI-ARIA tree. Self-contained; MIT, amami-ui.
 */

export type TreeNode = {
  /** Unique in the whole tree */
  id: string;
  label: string;
  icon?: React.ReactNode;
  /** Instead of icon while the branch is open */
  openIcon?: React.ReactNode;
  meta?: React.ReactNode;
  disabled?: boolean;
  /** Any list, even an empty one, makes a branch */
  children?: TreeNode[];
};

export type TreeViewProps = Omit<React.ComponentProps<"ul">, "onSelect" | "children"> & {
  items: TreeNode[];
  expanded?: string[];
  defaultExpanded?: string[];
  onExpandedChange?: (expanded: string[]) => void;
  selected?: string | null;
  defaultSelected?: string | null;
  onSelect?: (id: string, node: TreeNode) => void;
  /** Thin lines under each open branch */
  guides?: boolean;
  /** Shown inside an open branch without children */
  emptyText?: string;
};

/* amami:shared core controlled icon */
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

type Row = { node: TreeNode; parent: string | null; path: string[] };

/** The rows one can see, top to bottom. A node inside itself is left out. */
function visible(items: TreeNode[], open: Set<string>, path: string[] = []): Row[] {
  return items.filter((n) => !path.includes(n.id)).flatMap((node) => [
    { node, parent: path[path.length - 1] ?? null, path },
    ...(node.children && open.has(node.id) ? visible(node.children, open, [...path, node.id]) : []),
  ]);
}

/** The ids above a node, outermost first */
function above(items: TreeNode[], id: string, path: string[] = []): string[] | null {
  for (const n of items) {
    if (path.includes(n.id)) continue;
    if (n.id === id) return path;
    const found = n.children && above(n.children, id, [...path, n.id]);
    if (found) return found;
  }
  return null;
}

export function TreeView({
  items, expanded, defaultExpanded = [], onExpandedChange, selected, defaultSelected = null, onSelect,
  guides = true, emptyText = "Empty", className, ref, onKeyDown, onFocus, onBlur, ...props
}: TreeViewProps) {
  const root = React.useRef<HTMLUListElement>(null);
  React.useImperativeHandle(ref, () => root.current!);
  const [openIds, setOpenIds] = useControlled(expanded, defaultExpanded, onExpandedChange);
  const [picked, setPicked] = useControlled<string | null>(selected, defaultSelected);
  const [active, setActive] = React.useState<string | null>(null);
  const focused = React.useRef(false);
  const typed = React.useRef({ text: "", at: 0 });

  const open = new Set(openIds);
  // Children stay once they were shown, so a branch can close with its rows in it
  const shown = React.useRef(new Set<string>());
  openIds.forEach((key) => shown.current.add(key));

  const rows = visible(items, open);
  const usable = rows.filter((r) => !r.node.disabled);
  const can = (key: string | null) => key !== null && usable.some((r) => r.node.id === key);
  // A row that went out of sight hands over to the closest branch above it that is left
  const fallback = active !== null && !can(active) ? above(items, active)?.reverse().find(can) : undefined;
  const stop = can(active) ? active : fallback ?? (can(picked) ? picked : usable[0]?.node.id ?? null);
  const around = picked === null ? undefined : above(items, picked)?.at(-1);

  const row = (key: string) => [...(root.current?.querySelectorAll<HTMLElement>("[role=treeitem]") ?? [])].find((el) => el.dataset.id === key);
  const focus = (key: string | undefined | null) => {
    const el = key ? row(key) : undefined;
    if (!el) return;
    setActive(key!);
    el.focus({ preventScroll: true });
    el.scrollIntoView?.({ block: "nearest" });
  };
  React.useLayoutEffect(() => {
    if (focused.current && active !== null && stop !== null && stop !== active) focus(stop);
  });

  const setOpen = (keys: string[], to: boolean) => setOpenIds(to ? [...new Set([...openIds, ...keys])] : openIds.filter((k) => !keys.includes(k)));
  const toggle = (node: TreeNode) => { if (node.children && !node.disabled) setOpen([node.id], !open.has(node.id)); };
  const pick = (node: TreeNode) => { setPicked(node.id); onSelect?.(node.id, node); };

  const keyDown = (e: React.KeyboardEvent<HTMLUListElement>) => {
    onKeyDown?.(e);
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
    const at = usable.findIndex((r) => r.node.id === stop);
    if (at < 0) return;
    const { node, parent, path } = usable[at];
    const rtl = getComputedStyle(e.currentTarget).direction === "rtl";
    const key = rtl ? ({ ArrowLeft: "ArrowRight", ArrowRight: "ArrowLeft" }[e.key] ?? e.key) : e.key;
    const isOpen = !!node.children && open.has(node.id);
    if (key === "ArrowDown") focus(usable[at + 1]?.node.id);
    else if (key === "ArrowUp") focus(usable[at - 1]?.node.id);
    else if (key === "Home") focus(usable[0].node.id);
    else if (key === "End") focus(usable[usable.length - 1].node.id);
    else if (key === "ArrowRight") {
      if (node.children && !isOpen) toggle(node);
      else if (isOpen) focus(usable.find((r) => r.parent === node.id)?.node.id);
    } else if (key === "ArrowLeft") {
      if (isOpen) toggle(node);
      else focus([...path].reverse().find(can));
    } else if (key === "Enter") { if (!e.repeat) { pick(node); toggle(node); } }
    else if (key === " " && Date.now() - typed.current.at > 600) { if (!e.repeat) pick(node); }
    else if (key === "*") setOpen(usable.filter((r) => r.parent === parent && r.node.children).map((r) => r.node.id), true);
    else if (Array.from(key).length === 1) {
      const now = Date.now();
      const text = (now - typed.current.at > 600 ? "" : typed.current.text) + key.toLowerCase();
      typed.current = { text, at: now };
      const same = [...text].every((c) => c === text[0]);
      const find = same ? text[0] : text;
      // The same letter steps on; a longer word may stay on the row it is on
      const order = [...usable.slice(at + (same ? 1 : 0)), ...usable.slice(0, at + 1)];
      focus(order.find((r) => r.node.label.toLowerCase().startsWith(find))?.node.id);
    } else return;
    e.preventDefault();
  };

  const branch = (nodes: TreeNode[], path: string[]) => nodes.filter((n) => !path.includes(n.id)).map((node, i, list) => {
    const isBranch = !!node.children;
    const isOpen = isBranch && open.has(node.id);
    const inner = [...path, node.id];
    return (
      <li key={node.id} role="none">
        {/* The item is the row alone, so it is named by its own text and not by the whole branch */}
        <div
          role="treeitem" data-id={node.id} tabIndex={node.id === stop ? 0 : -1}
          aria-level={path.length + 1} aria-posinset={i + 1} aria-setsize={list.length}
          aria-expanded={isBranch ? isOpen : undefined} aria-selected={node.id === picked} aria-disabled={node.disabled || undefined}
          className="ami-files__row" style={{ "--level": path.length } as React.CSSProperties}
          onClick={() => { if (node.disabled) return; focus(node.id); pick(node); toggle(node); }}
        >
          <span className="ami-files__turn" onClick={(e) => { if (!isBranch || node.disabled) return; e.stopPropagation(); focus(node.id); toggle(node); }}>
            {isBranch && <Icon name="right" size={14} />}
          </span>
          {(node.icon || node.openIcon) && <span className="ami-files__icon" aria-hidden="true">{(isOpen && node.openIcon) || node.icon}</span>}
          <span className="ami-files__label" title={node.label}>{node.label}</span>
          {node.meta && " "}{node.meta && <span className="ami-files__meta">{node.meta}</span>}
        </div>
        {isBranch && (
          <div className="ami-files__fold" data-open={isOpen || undefined} inert={!isOpen}>
            {shown.current.has(node.id) && (
              <ul role="group" data-guide={guides ? (node.id === around ? "near" : "far") : undefined} style={{ "--level": path.length } as React.CSSProperties}>
                {node.children!.length ? branch(node.children!, inner) : <li role="none" className="ami-files__none" style={{ "--level": path.length + 1 } as React.CSSProperties}>{emptyText}</li>}
              </ul>
            )}
          </div>
        )}
      </li>
    );
  });

  return (
    <>
      <Base />
      <style href="ami-files-1" precedence="ami">{css}</style>
      {items.length ? (
        <ul
          {...props} ref={root} role="tree" className={cx("ami ami-files", className)} onKeyDown={keyDown}
          onFocus={(e) => {
            onFocus?.(e);
            focused.current = true;
            const key = (e.target as HTMLElement).dataset.id;
            if (key) setActive(key);
          }}
          onBlur={(e) => { onBlur?.(e); if (e.relatedTarget || document.activeElement === document.body) focused.current = e.currentTarget.contains(e.relatedTarget); }}
        >
          {branch(items, [])}
        </ul>
      ) : <p className={cx("ami ami-files__nothing", className)}>{emptyText}</p>}
    </>
  );
}

const css = `
.ami-files { width: 100%; min-width: 0; margin: 0; padding: 0; list-style: none; }
.ami-files__row { display: flex; align-items: center; gap: 6px; min-height: 30px; padding-block: 5px; padding-inline: calc(6px + min(var(--level) * 18px, 45%)) 10px; border-radius: 6px; color: var(--body); line-height: 20px; cursor: pointer; user-select: none; }
.ami-files__row:hover { background: color-mix(in srgb, var(--fill) 60%, transparent); }
.ami-files__row:active { background: var(--fill); }
.ami-files__row[aria-selected="true"] { background: var(--fill); color: var(--ink); font-weight: 500; }
.ami-files .ami-files__row:focus-visible { outline-offset: -2px; }
.ami-files__row[aria-disabled="true"] { background: none; color: var(--muted); cursor: default; }
.ami-files__row[aria-disabled="true"] > .ami-files__label { text-decoration: line-through; text-decoration-color: var(--strong); }
.ami-files__turn { display: grid; flex: none; place-items: center; align-self: stretch; width: 16px; margin-block: -5px; color: var(--muted); }
.ami-files__turn svg { transition: transform 220ms var(--ease); }
.ami-files__row[aria-expanded="true"] > .ami-files__turn svg { transform: rotate(90deg); }
[dir="rtl"] .ami-files .ami-files__row[aria-expanded="false"] > .ami-files__turn svg { transform: rotate(180deg); }
.ami-files__icon { display: grid; flex: none; place-items: center; width: 16px; height: 16px; color: var(--muted); }
.ami-files__icon svg { width: 16px; height: 16px; }
.ami-files__label { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ami-files__meta { flex: 0 1 auto; max-width: 45%; overflow: hidden; color: var(--muted); font-size: 12px; font-weight: 400; text-overflow: ellipsis; white-space: nowrap; }
.ami-files__fold { display: grid; grid-template-rows: 0fr; visibility: hidden; transition: grid-template-rows 220ms var(--ease), visibility 220ms; }
.ami-files__fold[data-open] { grid-template-rows: 1fr; visibility: visible; }
.ami-files__fold > ul { position: relative; min-height: 0; overflow: hidden; }
.ami-files__fold > ul[data-guide]::before { content: ""; position: absolute; z-index: 1; inset-block: 0; inset-inline-start: calc(13px + min(var(--level) * 18px, 45%)); border-inline-start: 1px solid var(--line); pointer-events: none; }
.ami-files__fold > ul[data-guide="near"]::before { border-color: var(--muted); }
.ami-files .ami-files__none { padding-block: 5px; padding-inline: calc(28px + min(var(--level) * 18px, 45%)) 10px; color: var(--muted); }
.ami-files__nothing { color: var(--muted); }
@media (pointer: coarse) { .ami-files__row { min-height: 40px; } }
`;
