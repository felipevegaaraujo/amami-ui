"use client";

import * as React from "react";

/*
 * Icon Button: a square button that is only an icon. Its label is the accessible name and the
 * tooltip, and `pressed` turns it into a toggle. Self-contained; MIT, amami-ui.
 */

export type IconButtonProps = Omit<React.ComponentProps<"button">, "children"> & {
  /** Takes the button's colour and is sized to fit */
  icon: React.ReactNode;
  /** What it does: the accessible name and the tooltip */
  label: string;
  variant?: "ghost" | "secondary" | "primary";
  size?: "sm" | "md" | "lg";
  /** Makes it a toggle; leave it out for a plain button */
  pressed?: boolean;
  /** The tooltip; "" leaves it out */
  title?: string;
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

export function IconButton({ icon, label, variant = "ghost", size = "md", pressed, title = label, type = "button", className, ...rest }: IconButtonProps) {
  return (
    <button
      aria-label={label} aria-pressed={pressed} {...rest} type={type} title={title || undefined}
      className={cx("ami ami-iconbtn", className)} data-kind={variant} data-size={size}
    >
      <Base />
      <style href="ami-iconbtn-1" precedence="ami">{css}</style>
      <span aria-hidden="true">{icon}</span>
    </button>
  );
}

const css = `
.ami-iconbtn { position: relative; display: inline-grid; flex: none; place-items: center; width: 32px; height: 32px; padding: 0; border: 1px solid transparent; border-radius: 6px; background: transparent; color: var(--body); cursor: pointer; transition: background-color 140ms, border-color 140ms, color 140ms, transform 160ms var(--ease); }
.ami-iconbtn[data-size="sm"] { width: 28px; height: 28px; }
.ami-iconbtn[data-size="lg"] { width: 40px; height: 40px; }
.ami-iconbtn > span { display: flex; }
.ami-iconbtn > span > svg, .ami-iconbtn > span > img { width: 16px; height: 16px; }
.ami-iconbtn[data-size="sm"] > span > :is(svg, img) { width: 14px; height: 14px; }
.ami-iconbtn[data-size="lg"] > span > :is(svg, img) { width: 18px; height: 18px; }
.ami-iconbtn:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
.ami-iconbtn[data-kind="secondary"] { border-color: var(--line); background: var(--surface); }
.ami-iconbtn:is([data-kind="ghost"], [data-kind="secondary"]):hover:enabled { background: var(--fill); color: var(--ink); }
.ami-iconbtn[data-kind="secondary"]:hover:enabled { border-color: var(--strong); }
.ami-iconbtn[data-kind="primary"] { border-color: var(--ink); background: var(--ink); color: var(--surface); }
.ami-iconbtn[data-kind="primary"]:hover:enabled { background: color-mix(in srgb, var(--ink) 86%, var(--surface)); }
.ami-iconbtn[aria-pressed="true"]:not([data-kind="primary"]) { border-color: var(--strong); background: var(--fill); color: var(--ink); }
.ami-iconbtn[aria-pressed="false"][data-kind="primary"] { background: var(--surface); border-color: var(--line); color: var(--ink); }
.ami-iconbtn:active:enabled { transform: scale(0.94); }
.ami-iconbtn:disabled { opacity: 0.55; cursor: default; }
@media (pointer: coarse) { .ami-iconbtn::after { content: ""; position: absolute; inset: -5px; } .ami-iconbtn[data-size="sm"]::after { inset: -8px; } }
`;
