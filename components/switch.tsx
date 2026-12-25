"use client";

import * as React from "react";

/*
 * Switch: on or off for things that apply right away. A real checkbox with role="switch", before
 * its label or at the far end of a settings row. Self-contained; MIT, amami-ui.
 */

export type SwitchProps = Omit<React.ComponentProps<"input">, "type" | "size" | "role"> & {
  label?: React.ReactNode;
  description?: React.ReactNode;
  /** Before the text, or on the far side of the row */
  placement?: "start" | "end";
  size?: "sm" | "md";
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

export function Switch({ label, description, placement = "start", size = "md", className, style, ...rest }: SwitchProps) {
  const id = React.useId();
  const about = [rest["aria-describedby"], description && `${id}-about`].filter(Boolean).join(" ");
  return (
    <div className={cx("ami ami-switch", className)} style={style} data-placement={placement} data-size={size}>
      <Base />
      <style href="ami-switch-1" precedence="ami">{css}</style>
      <label>
        <span className="ami-switch__track"><input {...rest} type="checkbox" role="switch" aria-describedby={about || undefined} /><i aria-hidden="true" /></span>
        {label && <span className="ami-switch__label">{label}</span>}
      </label>
      {description && <p id={`${id}-about`}>{description}</p>}
    </div>
  );
}

const css = `
.ami-switch { --w: 32px; --h: 20px; --gap: 10px; min-width: 0; line-height: 20px; }
.ami-switch[data-size="sm"] { --w: 26px; --h: 16px; --gap: 8px; }
.ami-switch > label { display: flex; width: fit-content; max-width: 100%; gap: var(--gap); cursor: pointer; }
.ami-switch__track { position: relative; flex: none; width: var(--w); height: var(--h); margin-top: calc((20px - var(--h)) / 2); }
.ami-switch__track > input { display: block; appearance: none; width: 100%; height: 100%; margin: 0; border-radius: 99px; background: color-mix(in srgb, var(--muted) 80%, var(--surface)); cursor: inherit; transition: background-color 180ms; }
.ami-switch > label:hover input:enabled { background: var(--muted); }
.ami-switch__track > input:checked, .ami-switch > label:hover input:enabled:checked { background: var(--ink); }
.ami-switch__track > i { position: absolute; top: 2px; left: 2px; width: calc(var(--h) - 4px); height: calc(var(--h) - 4px); border-radius: 99px; background: var(--surface); pointer-events: none; transition: left 220ms var(--ease), width 220ms var(--ease); }
.ami-switch__track > input:checked + i { left: calc(var(--w) - var(--h) + 2px); }
/* Held down, the thumb stretches toward where it is going */
.ami-switch > label:active input:enabled + i { width: var(--h); }
.ami-switch > label:active input:enabled:checked + i { left: calc(var(--w) - var(--h) - 2px); }
[dir="rtl"] .ami-switch__track { transform: scaleX(-1); }
.ami-switch__label { min-width: 0; overflow-wrap: anywhere; }
.ami-switch > p { padding-inline-start: calc(var(--w) + var(--gap)); color: var(--muted); overflow-wrap: anywhere; }
.ami-switch[data-placement="end"] > label { flex-direction: row-reverse; justify-content: space-between; width: 100%; gap: 16px; }
.ami-switch[data-placement="end"] > p { padding-inline: 0 calc(var(--w) + 16px); }
.ami-switch[data-placement="end"] .ami-switch__label { font-weight: 500; }
.ami-switch:has(input:disabled) { color: var(--muted); }
.ami-switch:has(input:disabled) > label { cursor: default; }
.ami-switch__track:has(input:disabled) { opacity: 0.5; }
@media (pointer: coarse) {
  .ami-switch, .ami-switch[data-size] { --w: 40px; --h: 24px; font-size: 15px; }
  .ami-switch__track { margin-block: -2px; }
  .ami-switch__track > input::before { content: ""; position: absolute; inset: -8px; }
}
@media (forced-colors: active) { .ami-switch__track > input { appearance: auto; } .ami-switch__track > i { display: none; } }
`;
