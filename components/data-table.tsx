"use client";

import * as React from "react";

/*
 * Data Table: a small table people edit in place. Select cells and ranges, type to edit, copy to
 * and from a spreadsheet, undo, sort, and tick rows to act on them. Self-contained; MIT, amami-ui.
 */

export type TagTone = "blue" | "violet" | "pink" | "green" | "amber" | "gray";
export type DataColumn = {
  /** Which field of a row it shows; "id" and "logo" are taken */
  key: string;
  label: string;
  icon?: React.ReactNode;
  /** Width in px */
  width?: number;
  type?: "title" | "tag" | "link" | "number" | "text";
  editable?: boolean;
  /** Suggestions while editing a tag */
  options?: string[];
  /** For numbers; grouped digits with a real minus sign by default */
  format?: (n: number) => string;
};
/** A value per column key: text, or a number in a number column */
export type DataRow = { id: string; logo?: React.ReactNode; [column: string]: unknown };

export type DataTableProps = {
  title?: string;
  icon?: React.ReactNode;
  columns: DataColumn[];
  /** Starting rows; the table keeps its own copy */
  rows: DataRow[];
  /** Colour of the dot in front of a tag */
  tagTones?: Record<string, TagTone>;
  /** false keeps selection and copy */
  editable?: boolean;
  /** All rows, after every change, undo and redo */
  onRowsChange?: (rows: DataRow[]) => void;
  /** Ids of the ticked rows */
  onSelectionChange?: (ids: string[]) => void;
  className?: string;
};

/* amami:shared core pick series panel icon motion */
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

const TONES: Record<TagTone, number> = { blue: 0, green: 1, amber: 2, pink: 3, violet: 4, gray: -1 };
const WIDTHS = { title: 190, tag: 130, link: 210, number: 110, text: 170 };
const group = (n: number) => n.toLocaleString("en-US", { maximumFractionDigits: 10 }).replace("-", "−");

const glyph = (d: string) => <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>;
export const TextColumnIcon = () => glyph("M3.5 5V3.5h9V5M8 3.5v9M6.5 12.5h3");
export const TagColumnIcon = () => glyph("M3 3h4.5L13 8.5 8.5 13 3 7.5zM5.8 5.8h.01");
export const LinkColumnIcon = () => <Icon name="link" size={14} />;
export const NumberColumnIcon = () => glyph("M6.5 3 5 13M11 3 9.5 13M3 6h10.5M2.5 10H13");

/** Reads "1,234.5", "$20", "−4", "(12)" and "15%" (as 15). Blank is null; undefined means not a number. */
export function parseNumber(text: string): number | null | undefined {
  let s = text.trim();
  if (!s) return null;
  const owed = /^\((.*)\)$/.exec(s);
  s = (owed ? owed[1] : s).replace(/[−–]/g, "-").replace(/[\s\u00a0$€£¥%]/g, "");
  if (/^[+-]?\d{1,3}(,\d{3})+(\.\d*)?$/.test(s)) s = s.replace(/,/g, "");
  if (!/^[+-]?(\d+\.?\d*|\.\d+)(e[+-]?\d+)?$/i.test(s)) return undefined;
  const n = Number(s);
  return Number.isFinite(n) ? (owed ? -n : n) : undefined;
}

/** Cells as spreadsheets put them on the clipboard: tabs, line breaks, quotes where needed. */
export function toTsv(cells: string[][]) {
  return cells.map((r) => r.map((c) => (/[\t\r\n]|^"/.test(c) ? `"${c.replace(/"/g, '""')}"` : c)).join("\t")).join("\n");
}

export function parseTsv(text: string) {
  const rows: string[][] = [[]];
  const quoted = /"((?:[^"]|"")*)"(?=\t|\r|\n|$)/y;
  const plain = /[^\t\r\n]*/y;
  const src = text.replace(/\r\n?|\n$/g, (m, at: number) => (at + m.length === text.length ? "" : "\n"));
  for (let at = 0; ;) {
    quoted.lastIndex = plain.lastIndex = at;
    const q = quoted.exec(src);
    const cell = q ? q[1].replace(/""/g, '"') : plain.exec(src)![0];
    at += q ? q[0].length : cell.length;
    rows[rows.length - 1].push(cell);
    if (at >= src.length) return rows;
    if (src[at] === "\n") rows.push([]);
    at++;
  }
}

/** A web address that is safe to open, or nothing. */
function linkTo(text: string) {
  const s = text.trim();
  if (/^https?:\/\/\S+$/i.test(s)) return s;
  if (/^[^\s@/:]+@[^\s@/:]+\.[a-z]{2,}$/i.test(s)) return `mailto:${s}`;
  return /^[\w-]+(\.[\w-]+)+([/?#]\S*)?$/.test(s) ? `https://${s}` : undefined;
}

type Cell = { r: number; c: number };
/** Typing goes to `at`; Shift moves `to`. Column -1 is the tick boxes. */
type Range = { at: Cell; to: Cell };
type Step = { rows: DataRow[]; range: Range };
let made = 0;

export function DataTable({
  title = "Table", icon, columns, rows: initial, tagTones = {}, editable = true, onRowsChange, onSelectionChange, className,
}: DataTableProps) {
  const id = React.useId();
  const grid = React.useRef<HTMLTableElement>(null);
  const [doc, setDoc] = React.useState<{ rows: DataRow[]; past: Step[]; future: Step[] }>({ rows: initial, past: [], future: [] });
  const [sort, setSort] = React.useState<{ key: string; down: boolean; order: string[] } | null>(null);
  const [range, setRange] = React.useState<Range>({ at: { r: 0, c: 0 }, to: { r: 0, c: 0 } });
  const [used, setUsed] = React.useState(false);
  const [edit, setEdit] = React.useState<{ id: string; key: string; text: string; all: boolean } | null>(null);
  const [hint, setHint] = React.useState(-1);
  const [ticked, setTicked] = React.useState<string[]>([]);
  const [note, setNote] = React.useState("");
  const wantFocus = React.useRef(false);
  const leaving = React.useRef(false);
  const editing = React.useRef<typeof edit>(null);
  const drag = React.useRef(false);
  const added = React.useRef(new Set<string>());

  // Sorting fixes an order once; editing never makes a row jump away
  const place = new Map(sort?.order.map((rowId, i) => [rowId, i]));
  const rows = sort ? [...doc.rows].sort((a, b) => (place.get(a.id) ?? Infinity) - (place.get(b.id) ?? Infinity) || 0) : doc.rows;
  const [lastR, lastC] = [rows.length - 1, columns.length - 1];
  const clamp = ({ r, c }: Cell): Cell => ({ r: Math.max(0, Math.min(lastR, r)), c: Math.max(-1, Math.min(lastC, c)) });
  const at = clamp(range.at);
  const to = clamp(range.to);
  const box = { top: Math.min(at.r, to.r), bottom: Math.max(at.r, to.r), left: Math.min(at.c, to.c), right: Math.max(at.c, to.c) };
  const many = box.top !== box.bottom || box.left !== box.right;
  const inBox = (r: number, c: number) => c >= 0 && r >= box.top && r <= box.bottom && c >= box.left && c <= box.right;
  const canEdit = (c: DataColumn | undefined) => !!c && editable && c.editable !== false && c.key !== "id" && c.key !== "logo";

  const raw = (row: DataRow, c: DataColumn) => { const v = Object.hasOwn(row, c.key) ? row[c.key] : undefined; return v === null || v === undefined ? "" : String(v); };
  const show = (row: DataRow, c: DataColumn) => {
    const v = raw(row, c);
    if (c.type !== "number" || !v) return v;
    const n = Number(v);
    return Number.isFinite(n) ? (c.format ?? group)(n) : v;
  };

  React.useLayoutEffect(() => {
    if (!wantFocus.current || edit) return;
    wantFocus.current = false;
    const cell = grid.current?.querySelector<HTMLElement>(`[data-cell="${to.r}:${to.c}"]`);
    (cell ?? grid.current?.closest("section")?.querySelector<HTMLElement>("[data-add]"))?.focus();
  });

  const [editId, editKey] = [edit?.id, edit?.key];
  React.useLayoutEffect(() => {
    const input = editId === undefined ? null : grid.current?.querySelector<HTMLInputElement>("td > input:not([type='checkbox'])");
    if (!input) return;
    input.focus();
    if (editing.current?.all) input.select();
    else input.setSelectionRange(input.value.length, input.value.length);
  }, [editId, editKey]);

  const tick = (ids: string[]) => { setTicked(ids); onSelectionChange?.(ids); };
  const select = (cell: Cell, extend = false) => {
    const next = clamp(cell);
    leaving.current = false;
    wantFocus.current = true;
    setUsed(true);
    setRange(extend && at.c >= 0 ? { at, to: { r: next.r, c: Math.max(0, next.c) } } : { at: next, to: next });
  };

  const tell = (next: DataRow[]) => {
    onRowsChange?.(next);
    const left = ticked.filter((x) => next.some((r) => r.id === x));
    if (left.length !== ticked.length) tick(left);
  };
  const commit = (next: DataRow[], after: Range = { at, to }) => {
    setDoc({ rows: next, past: [...doc.past.slice(-99), { rows: doc.rows, range: { at, to } }], future: [] });
    setRange(after);
    tell(next);
  };
  const travel = (back: boolean) => {
    const from = back ? doc.past : doc.future;
    const step = from[from.length - 1];
    if (!step) return setNote(back ? "Nothing to undo" : "Nothing to redo");
    const here = { rows: doc.rows, range: { at, to } };
    setDoc({ rows: step.rows, past: back ? doc.past.slice(0, -1) : [...doc.past, here], future: back ? [...doc.future, here] : doc.future.slice(0, -1) });
    setRange(step.range);
    setNote(back ? "Undone" : "Redone");
    tell(step.rows);
  };

  /** Applies text to cells of the shown rows. Returns nothing changed as null, plus the texts a number column refused. */
  const write = (cells: { r: number; c: number; text: string }[], base = rows) => {
    const changed = new Map<string, DataRow>();
    const refused: string[] = [];
    for (const { r, c, text } of cells) {
      const [row, column] = [base[r], columns[c]];
      if (!row || !canEdit(column)) continue;
      const value = column.type === "number" ? parseNumber(text) : text;
      if (value === undefined) { refused.push(text); continue; }
      const now = changed.get(row.id) ?? row;
      if (raw(now, column) === (value === null ? "" : String(value))) continue;
      changed.set(row.id, { ...now, [column.key]: value });
    }
    return { changed, refused };
  };
  const apply = (changed: Map<string, DataRow>, base = doc.rows) => base.map((r) => changed.get(r.id) ?? r);
  const refusal = (refused: string[]) => (refused.length === 1 ? `“${refused[0].slice(0, 30)}” is not a number, so that cell was left as it was` : `${refused.length} cells need a number and were left as they were`);

  const start = (text?: string, cell = at) => {
    const [row, column] = [rows[cell.r], columns[cell.c]];
    if (!row || !column) return;
    if (!canEdit(column)) return setNote(`${column.label} can’t be edited`);
    setUsed(true);
    setRange({ at: cell, to: cell });
    editing.current = { id: row.id, key: column.key, text: text ?? raw(row, column), all: text === undefined };
    setEdit(editing.current);
    setHint(-1);
    setNote("");
  };
  const finish = (save: boolean, move?: Cell) => {
    const now = editing.current;
    if (!now) return false;
    editing.current = null;
    setEdit(null);
    if (move) wantFocus.current = true;
    const next = clamp(move ?? at);
    const after = { at: next, to: next };
    const r = rows.findIndex((x) => x.id === now.id);
    const c = columns.findIndex((x) => x.key === now.key);
    const { changed, refused } = save ? write([{ r, c, text: now.text }]) : { changed: new Map(), refused: [] };
    if (refused.length) setNote(refusal(refused));
    if (changed.size) commit(apply(changed), after);
    else setRange(after);
    return refused.length > 0;
  };

  const boxed = () => { const out: Cell[] = []; for (let r = box.top; r <= box.bottom; r++) for (let c = Math.max(0, box.left); c <= box.right; c++) out.push({ r, c }); return out; };
  const cellsWord = (n: number) => `${n} ${n === 1 ? "cell" : "cells"}`;
  const clear = (said = "Cleared") => {
    const { changed } = write(boxed().map((x) => ({ ...x, text: "" })));
    if (changed.size) commit(apply(changed));
    setNote(changed.size ? `${said} ${cellsWord(boxed().length)}` : "Nothing to clear");
  };

  const onCopy = (e: React.ClipboardEvent, cut = false) => {
    if (edit || to.c < 0 || !rows.length || !columns.length) return;
    e.preventDefault();
    const out: string[][] = [];
    for (let r = box.top; r <= box.bottom; r++) out.push(columns.slice(Math.max(0, box.left), box.right + 1).map((c) => raw(rows[r], c)));
    e.clipboardData.setData("text/plain", toTsv(out));
    if (cut && editable) clear("Cut");
    else setNote(`Copied ${cellsWord(boxed().length)}`);
  };
  const onPaste = (e: React.ClipboardEvent) => {
    if (edit || to.c < 0 || !rows.length || !columns.length) return;
    e.preventDefault();
    if (!editable) return setNote("This table can’t be edited");
    const text = e.clipboardData.getData("text/plain");
    if (!text) return;
    const from = parseTsv(text);
    const wide = Math.max(...from.map((r) => r.length));
    const [tall, across] = [box.bottom - box.top + 1, box.right - box.left + 1];
    // A selection that is a whole number of copies is filled with them
    const tile = tall % from.length === 0 && across % wide === 0;
    const [h, w] = tile ? [tall, across] : [from.length, wide];
    const extra: DataRow[] = Array.from({ length: Math.max(0, box.top + h - rows.length) }, blank);
    const base = [...rows, ...extra];
    const cells = [];
    for (let r = 0; r < h; r++) for (let c = 0; c < w; c++) { const line = from[r % from.length]; if (c % wide < line.length) cells.push({ r: box.top + r, c: box.left + c, text: line[c % wide] }); }
    const { changed, refused } = write(cells, base);
    const after = { at: { r: box.top, c: box.left }, to: { r: box.top + h - 1, c: Math.min(lastC, box.left + w - 1) } };
    if (changed.size) commit(apply(changed, [...doc.rows, ...extra]), after);
    wantFocus.current = true;
    const lost = box.left + w - 1 > lastC ? `. ${box.left + w - 1 - lastC} columns did not fit` : "";
    setNote(refused.length ? refusal(refused) : `Pasted ${cellsWord(cells.length)}${lost}`);
  };

  const blank = (): DataRow => {
    let rowId = "";
    do rowId = `row-${++made}`; while (doc.rows.some((r) => r.id === rowId));
    return { id: rowId };
  };
  const addRow = () => {
    const first = { r: rows.length, c: 0 };
    wantFocus.current = true;
    setUsed(true);
    const row = blank();
    added.current.add(row.id);
    commit([...doc.rows, row], { at: first, to: first });
    setNote("Row added");
  };
  const removeTicked = () => {
    const next = doc.rows.filter((r) => !ticked.includes(r.id));
    wantFocus.current = true;
    commit(next, { at: { r: Math.min(at.r, Math.max(0, next.length - 1)), c: Math.max(0, at.c) }, to: { r: Math.min(at.r, Math.max(0, next.length - 1)), c: Math.max(0, at.c) } });
    setNote(`${ticked.length} ${ticked.length === 1 ? "row" : "rows"} deleted`);
  };
  const sortBy = (c: DataColumn) => {
    if (sort?.key === c.key && sort.down) return setSort(null);
    const down = sort?.key === c.key;
    const value = (r: DataRow) => (c.type === "number" ? (raw(r, c) === "" || !Number.isFinite(Number(raw(r, c))) ? null : Number(raw(r, c))) : raw(r, c) || null);
    const order = [...doc.rows].sort((a, b) => {
      const [x, y] = [value(a), value(b)];
      if (x === null || y === null) return x === y ? 0 : x === null ? 1 : -1; // Blanks last, both ways
      return (typeof x === "number" ? x - (y as number) : x.localeCompare(y as string, "en", { numeric: true, sensitivity: "base" })) * (down ? -1 : 1);
    });
    setSort({ key: c.key, down, order: order.map((r) => r.id) });
  };

  // Tags already in use, narrowed down once something is typed
  const tagColumn = columns.find((c) => c.key === edit?.key && c.type === "tag");
  const typed = edit && !edit.all ? edit.text.trim().toLowerCase() : "";
  const tags = tagColumn ? [...new Set([...(tagColumn.options ?? []), ...doc.rows.map((r) => raw(r, tagColumn))])].filter((t) => t && t.toLowerCase().includes(typed)) : [];
  const pickTag = (tag: string) => { if (editing.current) editing.current = { ...editing.current, text: tag }; };
  const placeTags = React.useCallback((el: HTMLUListElement | null) => {
    if (!el) return;
    const put = () => {
      const cell = el.parentElement!.getBoundingClientRect();
      const above = cell.bottom + 4 + el.offsetHeight > window.innerHeight && cell.top > el.offsetHeight + 4;
      el.style.left = `${Math.max(4, Math.min(window.innerWidth - el.offsetWidth - 4, cell.left))}px`;
      el.style.top = `${above ? cell.top - el.offsetHeight - 4 : cell.bottom + 4}px`;
    };
    el.showPopover?.(); // The top layer, so the table's own scrolling never cuts it
    put();
    window.addEventListener("scroll", put, true);
    window.addEventListener("resize", put);
    return () => { window.removeEventListener("scroll", put, true); window.removeEventListener("resize", put); };
  }, []);

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.nativeEvent.isComposing) return;
    const mod = e.metaKey || e.ctrlKey;
    if (edit) {
      if (tags.length && (e.key === "ArrowDown" || e.key === "ArrowUp")) { e.preventDefault(); setHint(e.key === "ArrowDown" ? (hint + 1) % tags.length : (Math.max(hint, 0) + tags.length - 1) % tags.length); return; }
      if ((e.key === "Enter" || e.key === "Tab") && tags[hint]) pickTag(tags[hint]);
      if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); finish(false, at); }
      else if (e.key === "Enter") { e.preventDefault(); finish(true, { r: at.r + (e.shiftKey ? -1 : 1), c: at.c }); }
      else if (e.key === "Tab") { e.preventDefault(); finish(true, tabTo(e.shiftKey) ?? at); }
      return;
    }
    if (e.key === "Tab") {
      const next = leaving.current ? null : tabTo(e.shiftKey);
      if (next) { e.preventDefault(); setNote(""); select(next); }
      return;
    }
    const arrows: Record<string, [number, number]> = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] };
    const run = () => { e.preventDefault(); setNote(""); return true; };
    if (e.key in arrows && !e.altKey && run()) {
      const [dr, dc] = arrows[e.key];
      const from = e.shiftKey ? to : many ? at : to;
      select(mod ? { r: dr ? (dr < 0 ? 0 : lastR) : from.r, c: dc ? (dc < 0 ? 0 : lastC) : from.c } : { r: from.r + dr, c: from.c + dc }, e.shiftKey);
    } else if ((e.key === "Home" || e.key === "End") && run()) {
      select({ r: mod ? (e.key === "Home" ? 0 : lastR) : to.r, c: e.key === "Home" ? 0 : lastC }, e.shiftKey);
    } else if (e.key === "Escape") {
      if (many) { e.stopPropagation(); select(at); }
      leaving.current = true;
      setNote("Press Tab to leave the table");
    } else if (mod && e.key.toLowerCase() === "a" && run()) {
      wantFocus.current = true;
      setRange({ at: { r: 0, c: 0 }, to: { r: lastR, c: lastC } });
      setNote(`${cellsWord(rows.length * columns.length)} selected`);
    } else if (mod && !e.altKey && editable && ["z", "y"].includes(e.key.toLowerCase()) && run()) {
      wantFocus.current = true;
      travel(e.key.toLowerCase() === "z" && !e.shiftKey);
    } else if (mod || e.altKey || at.c < 0) {
      return; // Copy, cut and paste arrive as their own events; the tick box answers to Space itself
    } else if ((e.key === "Enter" || e.key === "F2") && run()) start();
    else if ((e.key === "Delete" || e.key === "Backspace") && run()) { if (editable) clear(); }
    else if (e.key.length === 1 && editable && run()) start(e.key);
  };
  const tabTo = (back: boolean): Cell | null => {
    const n = at.r * (lastC + 1) + Math.max(0, at.c) + (back ? -1 : at.c < 0 ? 0 : 1);
    return n < 0 || n >= rows.length * columns.length ? null : { r: Math.floor(n / (lastC + 1)), c: n % (lastC + 1) };
  };

  const cellAt = (e: React.PointerEvent | React.MouseEvent): Cell | null => {
    const el = (document.elementFromPoint?.(e.clientX, e.clientY) ?? e.target) as HTMLElement;
    const td = (grid.current?.contains(el) ? el : (e.target as HTMLElement)).closest?.<HTMLElement>("td[data-cell]");
    if (!td) return null;
    const [r, c] = td.dataset.cell!.split(":").map(Number);
    return { r, c };
  };
  const isControl = (e: React.SyntheticEvent) => !!(e.target as HTMLElement).closest("input, a, button");

  const allTicked = rows.length > 0 && ticked.length === rows.length;
  return (
    <section className={cx("ami ami-panel ami-table", className)} aria-labelledby={id}>
      <Base />
      <PanelStyle />
      <MotionStyle />
      <SeriesStyle />
      <style href="ami-table-2" precedence="ami">{css}</style>
      <header className="ami-head">
        {icon && <span aria-hidden="true">{icon}</span>}
        <h3 id={id}>{title}</h3>
        <span>{ticked.length ? `${ticked.length} ticked` : `${rows.length} ${rows.length === 1 ? "row" : "rows"}`}</span>
        {editable && (
          <div className="ami-head__end">
            {ticked.length > 0 && <button type="button" className="ami-btn" onClick={removeTicked}>Delete {ticked.length === 1 ? "row" : "rows"}</button>}
            <button type="button" className="ami-btn ami-table__tool" data-kind="quiet" aria-label="Undo" aria-disabled={!doc.past.length} onClick={() => travel(true)}><Icon name="undo" /></button>
            <button type="button" className="ami-btn ami-table__tool" data-kind="quiet" aria-label="Redo" aria-disabled={!doc.future.length} onClick={() => travel(false)}><Icon name="redo" /></button>
          </div>
        )}
      </header>
      <div className="ami-table__scroll">
        <table
          ref={grid} role="grid" aria-labelledby={id} aria-describedby={`${id}-help`} aria-multiselectable="true" aria-readonly={!editable || undefined}
          style={{ minWidth: 40 + columns.reduce((n, c) => n + (c.width ?? WIDTHS[c.type ?? "text"]), 0) }}
        >
          <colgroup><col style={{ width: 40 }} />{columns.map((c) => <col key={c.key} style={{ width: c.width ?? WIDTHS[c.type ?? "text"] }} />)}</colgroup>
          <thead>
            <tr>
              <th scope="col" className="ami-table__tick">
                <input type="checkbox" aria-label="Tick every row" checked={allTicked} disabled={!rows.length} ref={(n) => { if (n) n.indeterminate = ticked.length > 0 && !allTicked; }} onChange={() => tick(allTicked ? [] : rows.map((r) => r.id))} />
              </th>
              {columns.map((c) => {
                const on = sort?.key === c.key;
                return (
                  <th key={c.key} scope="col" aria-sort={on ? (sort.down ? "descending" : "ascending") : "none"} data-type={c.type}>
                    <button type="button" onClick={() => sortBy(c)} title={c.label}>
                      {c.icon && <span className="ami-table__icon" aria-hidden="true">{c.icon}</span>}<span>{c.label}</span>
                      <span className="ami-table__sort" data-on={on || undefined} data-up={!(on && sort.down) || undefined} aria-hidden="true"><Icon name="down" size={12} /></span>
                    </button>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody
            data-used={used || undefined} onKeyDown={onKeyDown} onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) leaving.current = false; }} onCopy={(e) => onCopy(e)} onCut={(e) => onCopy(e, true)} onPaste={onPaste}
            onPointerDown={(e) => {
              if (e.button !== 0 || e.pointerType === "touch" || isControl(e)) return;
              const cell = cellAt(e);
              if (!cell || cell.c < 0) return;
              e.preventDefault(); // Focus is moved by hand, and no text gets selected
              if (!finish(true)) setNote("");
              drag.current = true;
              e.currentTarget.setPointerCapture?.(e.pointerId);
              select(cell, e.shiftKey);
            }}
            onPointerMove={(e) => { const cell = drag.current ? cellAt(e) : null; if (cell && (cell.r !== to.r || cell.c !== to.c)) select(cell, true); }}
            onPointerUp={() => { drag.current = false; }} onPointerCancel={() => { drag.current = false; }}
            onClick={(e) => { const cell = (e.nativeEvent as PointerEvent).pointerType === "touch" && !isControl(e) ? cellAt(e) : null; if (cell && cell.c >= 0) { if (used && !many && cell.r === at.r && cell.c === at.c) start(); else select(cell); } }}
            onDoubleClick={(e) => { const cell = isControl(e) ? null : cellAt(e); if (cell && cell.c >= 0) start(undefined, cell); }}
          >
            {rows.map((row, r) => (
              <tr key={row.id} className={added.current.has(row.id) ? "ami-in" : undefined} data-ticked={ticked.includes(row.id) || undefined}>
                <td className="ami-table__tick">
                  <input
                    type="checkbox" data-cell={`${r}:-1`} tabIndex={to.r === r && to.c === -1 ? 0 : -1} checked={ticked.includes(row.id)}
                    aria-label={`Tick ${(columns[0] && raw(row, columns[0])) || `row ${r + 1}`}`} onFocus={() => { if (to.r !== r || to.c !== -1) setRange({ at: { r, c: -1 }, to: { r, c: -1 } }); }}
                    onChange={() => tick(ticked.includes(row.id) ? ticked.filter((x) => x !== row.id) : [...ticked, row.id])}
                  />
                </td>
                {columns.map((c, i) => {
                  const text = show(row, c);
                  const open = edit?.id === row.id && edit.key === c.key;
                  const link = c.type === "link" ? linkTo(raw(row, c)) : undefined;
                  const tone = tagTones[text];
                  return (
                    <td
                      key={c.key} data-cell={`${r}:${i}`} data-type={c.type} data-at={(at.r === r && at.c === i) || undefined} data-in={(many && inBox(r, i)) || undefined}
                      tabIndex={!open && to.r === r && to.c === i ? 0 : -1} aria-selected={inBox(r, i)} aria-readonly={(editable && !canEdit(c)) || undefined}
                    >
                      {open ? (
                        <>
                          <input
                            aria-label={`${c.label}, row ${r + 1}`} value={edit.text} {...(c.type === "tag" && { role: "combobox", autoComplete: "off", "aria-autocomplete": "list", "aria-expanded": tags.length > 0, "aria-controls": `${id}-tags`, "aria-activedescendant": tags[hint] ? `${id}-tag-${hint}` : undefined })} inputMode={c.type === "number" ? "decimal" : undefined}
                            onChange={(e) => { editing.current = { ...edit, text: e.target.value, all: false }; setEdit(editing.current); setHint(-1); }} onBlur={() => finish(true)}
                          />
                          {tags.length > 0 && (
                            <ul
                              ref={placeTags} id={`${id}-tags`} popover="manual" role="listbox" aria-label={c.label} className="ami-pop ami-pop-in ami-table__tags"
                              onPointerDown={(e) => { e.preventDefault(); e.stopPropagation(); }} onMouseDown={(e) => e.preventDefault()} onDoubleClick={(e) => e.stopPropagation()}
                            >
                              {tags.map((t, n) => (
                                <li key={t} id={`${id}-tag-${n}`} role="option" aria-selected={n === hint} onPointerMove={() => setHint(n)} onClick={(e) => { e.stopPropagation(); pickTag(t); finish(true, at); }}>
                                  <i style={{ background: series(tagTones[t] ? TONES[tagTones[t]] : -1) }} />{t}
                                </li>
                              ))}
                            </ul>
                          )}
                        </>
                      ) : (
                        <span className="ami-table__cell">
                          {c.type === "title" && row.logo && <span className="ami-table__logo" aria-hidden="true">{row.logo}</span>}
                          {c.type === "tag" && text ? <span className="ami-chip"><i style={{ background: series(tone ? TONES[tone] : -1) }} /><span>{text}</span></span> : <span title={text.length > 14 ? text : undefined}>{text}</span>}
                          {link && <a href={link} target="_blank" rel="noreferrer" tabIndex={-1} aria-label={`Open ${text}`}><Icon name="open" size={14} /></a>}
                        </span>
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
        {!rows.length && <p className="ami-table__none">No rows yet.{editable ? " Add one to start." : ""}</p>}
      </div>
      <footer>
        {editable && <button type="button" className="ami-btn" data-kind="quiet" data-add="" onClick={addRow}><Icon name="plus" size={14} />Add row</button>}
        <p role="status">{note || (many ? `${cellsWord(boxed().length)} selected` : "")}</p>
      </footer>
      <p id={`${id}-help`} className="ami-sr">Arrow keys move between cells.{editable ? " Enter or typing edits a cell." : ""} Escape, then Tab, leaves the table.</p>
    </section>
  );
}

const css = `
.ami-table__scroll { overflow-x: auto; scroll-padding-inline: 12px; }
.ami-table table { width: 100%; border-collapse: separate; border-spacing: 0; table-layout: fixed; }
.ami-table :is(th, td) { height: 38px; padding: 0; border-bottom: 1px solid var(--line); text-align: left; font-weight: 400; }
.ami-table td + td, .ami-table th + th { border-left: 1px solid var(--line); }
.ami-table th > button { display: flex; align-items: center; gap: 6px; width: 100%; height: 36px; padding: 0 10px; border: 0; background: none; color: var(--muted); font-size: 12px; font-weight: 500; cursor: pointer; }
.ami-table th > button:hover { background: var(--fill); color: var(--ink); }
.ami-table th > button:focus-visible { outline-offset: -2px; }
.ami-table th > button > span:not([class]) { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ami-table__icon { display: flex; flex: none; }
.ami-table__sort { display: flex; flex: none; margin-left: auto; visibility: hidden; }
.ami-table th > button:is(:hover, :focus-visible) .ami-table__sort, .ami-table__sort[data-on] { visibility: visible; }
.ami-table__sort svg { transition: transform 260ms var(--ease); }
.ami-table__sort[data-up] svg { transform: rotate(180deg); }
.ami-table__sort[data-on] { color: var(--ink); }
.ami-table .ami-table__tick { width: 40px; text-align: center; }
.ami-table__tick input { width: 15px; height: 15px; margin: 0; vertical-align: middle; accent-color: var(--ink); cursor: pointer; }
.ami-table__tick input:is(:checked, :indeterminate) { animation: ami-table-tick 260ms var(--ease); }
@keyframes ami-table-tick { from { transform: scale(0.6); } 55% { transform: scale(1.18); } }
.ami-table__tags { position: fixed; inset: auto; min-width: 150px; max-height: 220px; margin: 0; padding: 4px; overflow-y: auto; border-radius: 8px; cursor: default; }
.ami-table__tags li { display: flex; align-items: center; gap: 8px; min-height: 30px; padding: 0 8px; border-radius: 4px; font-size: 12px; cursor: pointer; }
.ami-table__tags li[aria-selected="true"] { background: var(--fill); }
.ami-table__tags i { flex: none; width: 7px; height: 7px; border-radius: 50%; }
.ami-table tbody { user-select: none; -webkit-user-select: none; }
.ami-table td[data-cell] { position: relative; cursor: cell; }
.ami-table tbody tr:hover td { background: var(--bg); }
.ami-table tbody tr[data-ticked] td { background: var(--fill); }
.ami-table tbody tr td[data-cell][data-in] { background: color-mix(in srgb, var(--accent) 10%, var(--surface)); }
.ami-table td:focus-visible { outline: none; }
.ami-table tbody[data-used] td[data-at]::after, .ami-table td:focus-visible:not([data-in])::after { content: ""; position: absolute; inset: -1px; border: 1px solid var(--strong); pointer-events: none; }
.ami-table tbody:focus-within td[data-at]::after, .ami-table td:focus-visible:not([data-in])::after { border: 2px solid var(--accent); }
.ami-table__cell { display: flex; align-items: center; gap: 8px; padding: 0 10px; }
.ami-table__cell > span { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ami-table__cell > .ami-table__logo { display: grid; flex: none; place-items: center; width: 18px; height: 18px; }
.ami-table td { color: var(--body); }
.ami-table td[data-type="title"] { color: var(--ink); font-weight: 500; }
.ami-table [data-type="number"] .ami-table__cell { justify-content: flex-end; }
.ami-table th[data-type="number"] > button { flex-direction: row-reverse; }
.ami-table th[data-type="number"] .ami-table__sort { margin: 0 auto 0 0; }
.ami-table__cell .ami-chip { overflow: hidden; }
.ami-table .ami-chip i { flex: none; width: 7px; height: 7px; border-radius: 50%; }
.ami-table .ami-chip span { overflow: hidden; text-overflow: ellipsis; }
.ami-table__cell a { display: grid; flex: none; place-items: center; width: 24px; height: 24px; margin: 0 -6px 0 auto; border-radius: 4px; color: var(--accent); visibility: hidden; }
.ami-table td:is(:hover, [data-at]) a { visibility: visible; }
.ami-table__cell a:hover { background: var(--fill); }
.ami-table td > input:not([type="checkbox"]) { position: relative; z-index: 1; display: block; width: 100%; height: 37px; padding: 0 10px; border: 0; background: var(--surface); outline: none; user-select: text; -webkit-user-select: text; }
.ami-table td > input:not([type="checkbox"]):focus-visible { outline: none; }
.ami-table td[data-type="number"] > input { text-align: right; }
.ami-table td:has(> input:not([type="checkbox"]))::after { z-index: 2; }
.ami-table__none { padding: 28px 16px; color: var(--muted); text-align: center; }
.ami-table__tool { width: 32px; padding: 0; }
.ami-table > footer { display: flex; align-items: center; gap: 10px; min-height: 44px; padding: 5px 16px 5px 6px; }
.ami-table > footer p { min-width: 0; margin-left: auto; color: var(--muted); font-size: 12px; text-align: right; overflow-wrap: anywhere; }
@media (pointer: coarse) { .ami-table :is(th, td) { height: 44px; } .ami-table td > input:not([type="checkbox"]) { height: 43px; font-size: 16px; } .ami-table__cell a { visibility: visible; } }
`;
