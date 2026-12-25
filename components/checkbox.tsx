"use client";

import * as React from "react";

/*
 * Checkbox: a real checkbox with a label, a quiet second line, a some-of-them state and an error,
 * plain or as a card that is clickable as a whole. Self-contained; MIT, amami-ui.
 */

export type CheckboxProps = Omit<React.ComponentProps<"input">, "type"> & {
  label?: React.ReactNode;
  description?: React.ReactNode;
  /** Some of them: a dash instead of the check */
  indeterminate?: boolean;
  /** Marks it invalid and shows the message under it */
  error?: React.ReactNode;
  variant?: "plain" | "card";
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

export function Checkbox({ label, description, indeterminate = false, error, variant = "plain", className, style, onChange, ref, ...rest }: CheckboxProps) {
  const id = React.useId();
  const input = React.useRef<HTMLInputElement>(null);
  React.useImperativeHandle(ref, () => input.current!);
  // A click clears the browser's own mixed state, so it is set again after every change
  const [, again] = React.useReducer((n: number) => n + 1, 0);
  React.useLayoutEffect(() => { if (input.current) input.current.indeterminate = indeterminate; });
  const about = [rest["aria-describedby"], description && `${id}-about`, error && `${id}-error`].filter(Boolean).join(" ");

  return (
    <div className={cx("ami ami-check", className)} style={style} data-variant={variant}>
      <Base />
      <style href="ami-check-1" precedence="ami">{css}</style>
      <label>
        <span className="ami-check__box">
          <input
            {...rest} ref={input} type="checkbox" data-mixed={indeterminate || undefined} aria-invalid={error ? true : rest["aria-invalid"]} aria-describedby={about || undefined}
            onChange={(e) => { onChange?.(e); again(); }}
          />
          <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4.4 8.3 7 10.8 11.6 5.6" pathLength={1} /><path d="M4.75 8h6.5" /></svg>
        </span>
        {label && <span className="ami-check__label">{label}</span>}
      </label>
      {description && <p id={`${id}-about`} className="ami-check__about">{description}</p>}
      <div aria-live="polite">{error && <p id={`${id}-error`} className="ami-check__error"><span>{error}</span></p>}</div>
    </div>
  );
}

const css = `
.ami-check { position: relative; min-width: 0; line-height: 20px; }
.ami-check > label { display: flex; width: fit-content; max-width: 100%; gap: 8px; cursor: pointer; }
.ami-check__box { position: relative; flex: none; width: 16px; height: 16px; margin-top: 2px; transition: transform 160ms var(--ease); }
.ami-check__box > input { display: block; appearance: none; width: 100%; height: 100%; margin: 0; border: 1px solid color-mix(in srgb, var(--muted) 80%, var(--surface)); border-radius: 4px; background: var(--surface); cursor: inherit; transition: background-color 140ms, border-color 140ms; }
.ami-check > label:hover input:enabled:not([aria-invalid="true"]) { border-color: var(--ink); }
.ami-check__box > input:is(:checked, [data-mixed]) { border-color: var(--ink); background: var(--ink); }
.ami-check__box > input[aria-invalid="true"] { border-color: var(--bad); }
.ami-check__box > input[aria-invalid="true"]:is(:checked, [data-mixed]) { background: var(--bad); }
.ami-check__box > svg { position: absolute; inset: 0; width: 100%; height: 100%; fill: none; stroke: var(--surface); stroke-width: 1.8; stroke-linecap: round; stroke-linejoin: round; pointer-events: none; }
/* The gap is longer than the path, so the round cap leaves no dot */
.ami-check__box path:first-child { stroke-dasharray: 1 2; stroke-dashoffset: 1.2; transition: stroke-dashoffset 120ms; }
.ami-check__box > input:checked:not([data-mixed]) + svg path:first-child { stroke-dashoffset: 0; transition: stroke-dashoffset 260ms var(--ease) 60ms; }
.ami-check__box path:last-child { transform: scaleX(0); transform-origin: 8px 8px; opacity: 0; transition: transform 200ms var(--ease), opacity 80ms; }
.ami-check__box > input[data-mixed] + svg path:last-child { opacity: 1; transform: none; }
.ami-check > label:active .ami-check__box:has(input:enabled) { transform: scale(0.88); }
.ami-check__label { min-width: 0; overflow-wrap: anywhere; }
.ami-check__about, .ami-check__error { padding-inline-start: 24px; overflow-wrap: anywhere; }
.ami-check__about { color: var(--muted); }
.ami-check__error { display: grid; color: var(--bad); font-size: 12px; line-height: 18px; animation: ami-check-error 240ms var(--ease); }
.ami-check__error > span { min-height: 0; overflow: hidden; }
@keyframes ami-check-error { from { grid-template-rows: 0fr; opacity: 0; filter: blur(4px); } }
.ami-check:has(input:disabled) { color: var(--muted); }
.ami-check:has(input:disabled) > label { cursor: default; }
.ami-check__box:has(input:disabled) { opacity: 0.5; }
.ami-check[data-variant="card"] { padding: 11px 14px; border: 1px solid var(--line); border-radius: 8px; background: var(--surface); transition: border-color 160ms; }
.ami-check[data-variant="card"] > label::after { content: ""; position: absolute; inset: 0; border-radius: 8px; }
.ami-check[data-variant="card"] :is(a, button) { position: relative; z-index: 1; }
.ami-check[data-variant="card"]:has(input:enabled):hover { border-color: var(--strong); }
.ami-check[data-variant="card"]:has(input:enabled:checked) { border-color: var(--ink); }
.ami-check[data-variant="card"]:has([aria-invalid="true"]) { border-color: var(--bad); }
@media (pointer: coarse) {
  .ami-check { font-size: 15px; }
  .ami-check__box { width: 20px; height: 20px; margin-top: 0; }
  .ami-check__box > input::before { content: ""; position: absolute; inset: -10px; }
  .ami-check__about, .ami-check__error { padding-inline-start: 28px; }
}
@media (forced-colors: active) { .ami-check__box > input { appearance: auto; } .ami-check__box > svg { display: none; } }
`;
