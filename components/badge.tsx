"use client";

import * as React from "react";

/*
 * Badge: a word for a state or a kind, with an optional dot or icon, or a round count.
 * Self-contained; MIT, amami-ui.
 */

export type BadgeTone = "neutral" | "info" | "success" | "warning" | "danger" | "purple";

export type BadgeProps = React.ComponentProps<"span"> & {
  /** info: running, success: done, warning: needs you, danger: failed, purple: a kind such as Beta */
  tone?: BadgeTone;
  size?: "sm" | "md";
  dot?: boolean;
  /** The dot pulses while something runs; implies dot */
  live?: boolean;
  /** An SVG before the text, in the badge's colour */
  icon?: React.ReactNode;
  /** A round count instead of children */
  count?: number;
  /** Above it a count reads "99+" */
  max?: number;
};

/* amami:shared core series */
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

// Six colours for telling things apart (agents, models, series). Fixed order, checked for
// colour-blind separation in both themes. Fills and lines only: text stays in --ink or --muted.
const seriesCss = `
.ami { --c1: #0070f3; --c2: #008573; --c3: #d98200; --c4: #eb367f; --c5: #7928ca; --c6: #5f8f00; --c0: #8f8f8f; }
:is(.dark, [data-theme="dark"]) .ami { --c1: #3291ff; --c2: #0f9482; --c3: #d98a1a; --c4: #eb367f; --c5: #9d5bd2; --c6: #7da32b; --c0: #7d7d7d; }
`;

function SeriesStyle() {
  return <style href="ami-series-2" precedence="ami-base">{seriesCss}</style>;
}
/* amami:end */

export function Badge({ children, tone = "neutral", size = "sm", dot, live, icon, count, max = 99, className, ...props }: BadgeProps) {
  const n = count !== undefined && Number.isFinite(count) ? Math.max(0, Math.floor(count)) : undefined;
  // toLocaleString without a locale would differ between server and browser
  const text = n !== undefined ? (n > max ? `${max.toLocaleString("en-US")}+` : n.toLocaleString("en-US")) : count === undefined ? children : null;
  const hasText = text !== null && text !== undefined && text !== false && text !== "";
  const marked = dot || live;
  if (!hasText && !marked && !icon) return null;
  return (
    <span {...props} className={cx("ami ami-badge", className)} data-tone={tone} data-size={size} data-count={n !== undefined || undefined}>
      <Base />
      <SeriesStyle />
      <style href="ami-badge-1" precedence="ami">{css}</style>
      {marked && <span className="ami-badge__dot" data-live={live || undefined} aria-hidden="true" />}
      {icon && <span className="ami-badge__icon" aria-hidden="true">{icon}</span>}
      {hasText && <span className="ami-badge__text">{text}</span>}
    </span>
  );
}

const css = `
.ami-badge { --tone: var(--muted); display: inline-flex; align-items: center; justify-content: center; gap: 5px; max-width: 100%; height: 20px; padding: 0 7px; border-radius: 99px; background: var(--fill); color: var(--body); font-size: 12px; font-weight: 500; line-height: 20px; white-space: nowrap; vertical-align: middle; }
.ami-badge[data-size="md"] { height: 24px; padding: 0 9px; line-height: 24px; font-size: 13px; }
.ami-badge[data-tone="info"] { --tone: var(--accent); }
.ami-badge[data-tone="success"] { --tone: var(--good); }
.ami-badge[data-tone="warning"] { --tone: var(--warn); }
.ami-badge[data-tone="danger"] { --tone: var(--bad); }
.ami-badge[data-tone="purple"] { --tone: var(--c5); }
.ami-badge:not([data-tone="neutral"]) { background: color-mix(in srgb, var(--tone) 9%, var(--surface)); color: var(--tone); }
/* A series colour is never text, so the kind keeps ink on its tint */
.ami-badge[data-tone="purple"] { background: color-mix(in srgb, var(--c5) 14%, var(--surface)); color: var(--ink); }
.ami-badge[data-count] { min-width: 20px; padding: 0 6px; }
.ami-badge[data-count][data-size="md"] { min-width: 24px; padding: 0 7px; }
.ami-badge__text { min-width: 0; overflow: hidden; text-overflow: ellipsis; }
.ami-badge__icon { display: flex; flex: none; color: var(--tone); }
.ami-badge__icon svg { width: 12px; height: 12px; }
.ami-badge__dot { position: relative; flex: none; width: 6px; height: 6px; border-radius: 50%; background: var(--tone); }
.ami-badge__dot[data-live]::after { content: ""; position: absolute; inset: 0; border-radius: 50%; background: var(--tone); animation: ami-badge-halo 1.8s ease-out infinite; }
@keyframes ami-badge-halo { from { opacity: 0.5; transform: scale(1); } 70%, to { opacity: 0; transform: scale(2.6); } }
@media (forced-colors: active) { .ami-badge { border: 1px solid; } }
@media (prefers-reduced-motion: reduce) { .ami-badge__dot[data-live]::after { content: none; } }
`;
