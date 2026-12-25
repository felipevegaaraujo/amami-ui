"use client";

import * as React from "react";

/*
 * Form Field: the frame around any one control. Label, hint, error and count sit at the same
 * distances everywhere, and ids and aria are wired for you. Self-contained; MIT, amami-ui.
 */

/** What the control gets, or what a function child spreads where it belongs. */
export type FormFieldControl = {
  id: string;
  /** Only for function children: the label's id, for controls a label element can't name */
  labelId: string;
  "aria-describedby"?: string;
  "aria-invalid"?: true;
  "aria-required"?: true;
  disabled?: true;
};

export type FormFieldProps = Omit<React.ComponentProps<"div">, "children"> & {
  label?: React.ReactNode;
  hint?: React.ReactNode;
  /** Shows the message where the hint was; `true` marks the control invalid without a line */
  error?: React.ReactNode;
  required?: boolean;
  /** Adds "Optional" next to the label */
  optional?: boolean;
  /** At the end of the line under the control, such as "12/40" */
  counter?: React.ReactNode;
  disabled?: boolean;
  /** The control's id; by default its own, or one made up */
  htmlFor?: string;
  children: React.ReactElement | ((field: FormFieldControl) => React.ReactNode);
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

const NATIVE = ["input", "select", "textarea"];
/** Elements a <label for> can name. Anything else is pointed at the label instead. */
const LABELABLE = [...NATIVE, "button", "meter", "output", "progress"];

export function FormField({ label, hint, error, required = false, optional = false, counter, disabled = false, htmlFor, children, className, ...rest }: FormFieldProps) {
  const madeId = React.useId();
  const child = React.isValidElement<Record<string, unknown>>(children) ? children : null;
  const own = child?.props ?? {};
  const id = htmlFor ?? (own.id as string | undefined) ?? madeId;
  const labelId = `${id}-name`;
  const line = error && error !== true;
  const about = [own["aria-describedby"], line ? `${id}-problem` : hint && !error && `${id}-about`, counter != null && `${id}-tally`].filter(Boolean).join(" ") || undefined;
  const wiring = { id, "aria-describedby": about, "aria-invalid": error ? true as const : undefined, "aria-required": required ? true as const : undefined, disabled: disabled ? true as const : undefined };

  let control: React.ReactNode;
  if (typeof children === "function") control = children({ ...wiring, labelId });
  else if (child) {
    const tag = typeof child.type === "string" ? child.type : null;
    const given = Object.fromEntries(Object.entries(wiring).filter(([, v]) => v !== undefined));
    // Components take `required` like inputs do; a plain <div> would only get a stray attribute
    if (required && (!tag || NATIVE.includes(tag))) given.required = true;
    if (disabled && tag && !LABELABLE.includes(tag)) { delete given.disabled; given["aria-disabled"] = true; }
    if (label && (!tag || !LABELABLE.includes(tag)) && !own["aria-label"] && !own["aria-labelledby"]) given["aria-labelledby"] = labelId;
    control = React.cloneElement(child, given);
  } else control = children;

  return (
    <div {...rest} className={cx("ami ami-field", className)} data-disabled={disabled || undefined}>
      <Base />
      <style href="ami-field-1" precedence="ami">{css}</style>
      {label && (
        <label
          id={labelId} htmlFor={id} className="ami-field__label"
          onClick={() => {
            // A label can't focus a group, so its tab stop is focused for it
            const el = document.getElementById(id);
            if (el && !LABELABLE.includes(el.localName)) (el.tabIndex >= 0 ? el : el.querySelector<HTMLElement>('[tabindex="0"], input, button'))?.focus();
          }}
        >
          <span>{label}{required && <span aria-hidden="true"> *</span>}</span>{optional && <small> Optional</small>}
        </label>
      )}
      <div className="ami-field__control">{control}</div>
      <div className="ami-field__below">
        <div>
          {hint && !error && <p id={`${id}-about`}>{hint}</p>}
          <div aria-live="polite">{line && <p id={`${id}-problem`} className="ami-field__error" data-new={!hint || undefined}><span dir="auto">{error}</span></p>}</div>
        </div>
        {counter != null && <span id={`${id}-tally`}>{counter}</span>}
      </div>
    </div>
  );
}

const css = `
.ami-field { width: 100%; min-width: 0; }
.ami-field__label { display: flex; align-items: baseline; justify-content: space-between; gap: 8px; margin-bottom: 6px; font-weight: 500; line-height: 20px; }
.ami-field__label > span { min-width: 0; overflow-wrap: anywhere; }
.ami-field__label :is(small, [aria-hidden]) { color: var(--muted); font-size: 12px; font-weight: 400; line-height: 1; }
.ami-field[data-disabled] > .ami-field__label { color: var(--muted); }
.ami-field__control { position: relative; min-width: 0; }
/* Plain native controls without a class of their own get the look of the other fields */
.ami-field__control > :is(input:not([type="checkbox"], [type="radio"], [type="range"], [type="color"], [type="file"]), textarea, select):not([class]) { display: block; width: 100%; min-height: 34px; margin: 0; padding: 6px 10px; border: 1px solid var(--line); border-radius: 6px; background: var(--surface); line-height: 20px; transition: border-color 160ms, box-shadow 160ms; }
.ami-field__control > :is(input, textarea):not([class])::placeholder { color: var(--muted); opacity: 1; }
.ami-field__control > :is(input, textarea, select):not([class]):hover:enabled { border-color: var(--strong); }
.ami-field__control > :is(input:not([type="checkbox"], [type="radio"], [type="range"], [type="color"], [type="file"]), textarea, select):not([class]):focus { border-color: var(--ink); outline: none; box-shadow: inset 0 0 0 1px var(--ink); }
.ami-field__control > :is(input, textarea, select):not([class])[aria-invalid="true"] { border-color: var(--bad) !important; }
.ami-field__control > :is(input, textarea, select):not([class])[aria-invalid="true"]:focus { box-shadow: inset 0 0 0 1px var(--bad); }
.ami-field__control > :is(input, textarea, select):not([class]):disabled { background: var(--fill); color: var(--muted); opacity: 1; }
.ami-field__control > select:not([class]) { appearance: none; padding-inline-end: 32px; text-overflow: ellipsis; }
.ami-field__control:has(> select:not([class], [multiple], [size]))::after { content: ""; position: absolute; top: 12px; inset-inline-end: 14px; width: 7px; height: 7px; border: solid var(--muted); border-width: 0 1.4px 1.4px 0; transform: rotate(45deg); pointer-events: none; }
.ami-field__control > textarea:not([class]) { min-height: 74px; resize: vertical; }
.ami-field__control > input[type="range"]:not([class]) { display: block; width: 100%; height: 20px; margin: 0; accent-color: var(--ink); }
.ami-field__below { display: flex; justify-content: space-between; gap: 12px; color: var(--muted); font-size: 12px; line-height: 16px; }
.ami-field__below > div { min-width: 0; overflow-wrap: anywhere; }
.ami-field__below p, .ami-field__below > span { padding-top: 6px; }
.ami-field__below > span { flex: none; }
.ami-field__error { color: var(--bad); animation: ami-field-message 260ms var(--ease); }
.ami-field__error[data-new] { display: grid; animation-name: ami-field-open; }
.ami-field__error > span { display: block; min-height: 0; overflow: hidden; }
@keyframes ami-field-message { from { opacity: 0; filter: blur(4px); transform: translateY(-4px); } }
@keyframes ami-field-open { from { grid-template-rows: 0fr; padding-top: 0; opacity: 0; filter: blur(4px); } }
@media (pointer: coarse) { .ami-field__control > :is(input:not([type="checkbox"], [type="radio"], [type="range"], [type="color"], [type="file"]), textarea, select):not([class]) { min-height: 42px; font-size: 16px; } .ami-field__control:has(> select:not([class]))::after { top: 16px; } }
`;
