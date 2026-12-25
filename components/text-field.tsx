"use client";

import * as React from "react";

/*
 * Text Field: a real input with its label, hint, error and count in place, room for a prefix and a
 * suffix, and buttons to clear, reveal or copy the value. Self-contained; MIT, amami-ui.
 */

export type TextFieldProps = Omit<React.ComponentProps<"input">, "size" | "prefix"> & {
  label?: React.ReactNode;
  hint?: React.ReactNode;
  /** Marks the field invalid and shows the message where the hint was */
  error?: React.ReactNode;
  /** Text or a 16px icon before the value */
  prefix?: React.ReactNode;
  suffix?: React.ReactNode;
  size?: "sm" | "md" | "lg";
  /** Adds "Optional" next to the label */
  optional?: boolean;
  /** A small × (and Esc) that empties the field */
  clearable?: boolean;
  copyable?: boolean;
  /** Shows "12/40" under the field; needs `maxLength` */
  counter?: boolean;
  onClear?: () => void;
  /** Extra class on the input itself; `className` goes on the wrapper */
  inputClassName?: string;
};

/* amami:shared core icon */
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

function Frame({ id, label, hint, error, optional, required, counter, className, style, onLabel, children }: {
  id: string; label?: React.ReactNode; hint?: React.ReactNode; error?: React.ReactNode; optional?: boolean; required?: boolean; counter?: React.ReactNode;
  className?: string; style?: React.CSSProperties; onLabel?: (e: React.MouseEvent) => void; children: React.ReactNode;
}) {
  return (
    <div className={cx("ami ami-textfield", className)} style={style}>
      <Base />
      <style href="ami-textfield-1" precedence="ami">{css}</style>
      {label && (
        <label id={`${id}-label`} htmlFor={id} className="ami-textfield__label" onClick={onLabel}>
          <span>{label}{required && <span aria-hidden="true"> *</span>}</span>{optional && <small> Optional</small>}
        </label>
      )}
      {children}
      <div className="ami-textfield__below">
        <div>
          {hint && !error && <p id={`${id}-hint`}>{hint}</p>}
          <div aria-live="polite">{error && error !== true && <p id={`${id}-error`} className="ami-textfield__error" data-new={!hint || undefined}><span dir="auto">{error}</span></p>}</div>
        </div>
        {counter}
      </div>
    </div>
  );
}

/** Sets the value the way typing does, so onChange fires. */
function typeInto(input: HTMLInputElement, text: string) {
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set?.call(input, text);
  input.dispatchEvent(new Event("input", { bubbles: true }));
}

export function TextField({
  label, hint, error, prefix, suffix, size = "md", optional, clearable, copyable, counter, onClear, inputClassName, className, style, type = "text",
  id: ownId, value, defaultValue, onChange, onKeyDown, dir, ref, ...rest
}: TextFieldProps) {
  const madeId = React.useId();
  const id = ownId ?? madeId;
  const input = React.useRef<HTMLInputElement>(null);
  React.useImperativeHandle(ref, () => input.current!);
  const [typed, setTyped] = React.useState(`${defaultValue ?? ""}`);
  const [shown, setShown] = React.useState(false);
  const [copied, setCopied] = React.useState<"yes" | "no">();
  const text = value === undefined ? typed : `${value ?? ""}`;
  const { maxLength, disabled, readOnly, required } = rest;
  const invalid = !!error || rest["aria-invalid"] === true || rest["aria-invalid"] === "true";

  // A form reset empties the input without an input event
  React.useEffect(() => {
    const form = input.current?.form;
    if (!form) return;
    let timer: ReturnType<typeof setTimeout>;
    const reset = () => { timer = setTimeout(() => setTyped(input.current?.value ?? "")); };
    form.addEventListener("reset", reset);
    return () => { form.removeEventListener("reset", reset); clearTimeout(timer); };
  }, []);
  React.useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(undefined), 1800);
    return () => clearTimeout(timer);
  }, [copied]);

  const canClear = !!clearable && !!text && !disabled && !readOnly;
  const clear = () => {
    if (!input.current) return;
    typeInto(input.current, "");
    input.current.focus();
    onClear?.();
  };
  const reveal = () => {
    setShown(!shown);
    if (text && !window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) input.current?.animate?.([{ filter: "blur(5px)", opacity: 0.3 }, { filter: "blur(0)", opacity: 1 }], { duration: 260, easing: "ease-out" });
  };
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied("yes");
    } catch {
      // No clipboard here: leave the value selected, ready for the keyboard
      input.current?.focus();
      input.current?.select();
      setCopied("no");
    }
  };

  const count = counter && maxLength !== undefined && maxLength >= 0;
  const about = [rest["aria-describedby"], error && error !== true ? `${id}-error` : hint && !error && `${id}-hint`, count && `${id}-count`].filter(Boolean).join(" ");
  return (
    <Frame
      {...{ id, label, hint, error, optional, required, className, style }}
      counter={count && <span id={`${id}-count`} data-over={text.length > maxLength || undefined}>{text.length.toLocaleString("en-US")}/{maxLength.toLocaleString("en-US")}</span>}
    >
      <div
        className="ami-textfield__box" data-size={size} data-invalid={invalid || undefined} data-disabled={disabled || undefined} data-readonly={readOnly || undefined}
        onPointerDown={(e) => {
          // Prefix, suffix and padding belong to the field too
          if (e.button || e.target === input.current || (e.target as Element).closest("button, a, input")) return;
          e.preventDefault();
          input.current?.focus();
        }}
      >
        {prefix && <span dir="auto" className="ami-textfield__side" data-side="start">{prefix}</span>}
        <input
          {...rest} ref={input} id={id} type={type === "password" && shown ? "text" : type} value={value} defaultValue={defaultValue} className={cx("ami-textfield__input", inputClassName)}
          dir={dir ?? (text ? "auto" : undefined)} aria-label={rest["aria-label"] ?? (label || rest["aria-labelledby"] ? undefined : rest.placeholder)}
          aria-invalid={invalid || undefined} aria-describedby={about || undefined}
          onChange={(e) => { setTyped(e.target.value); onChange?.(e); }}
          onKeyDown={(e) => {
            onKeyDown?.(e);
            if (e.key !== "Escape" || !canClear || e.defaultPrevented) return;
            e.preventDefault();
            e.stopPropagation();
            clear();
          }}
        />
        {suffix && <span dir="auto" className="ami-textfield__side" data-side="end">{suffix}</span>}
        {clearable && !disabled && !readOnly && <button type="button" className="ami-textfield__clear" data-on={canClear || undefined} aria-label="Clear" title="Clear" tabIndex={-1} disabled={!canClear} onClick={clear}><Icon name="x" size={14} /></button>}
        {type === "password" && (
          <button type="button" aria-label="Show password" title="Show password" aria-pressed={shown} aria-controls={id} disabled={disabled} onClick={reveal}>
            <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M1.8 8C3 5.6 5.3 4 8 4s5 1.6 6.2 4c-1.2 2.4-3.5 4-6.2 4S3 10.4 1.8 8zM8 6.2a1.8 1.8 0 1 0 0 3.6 1.8 1.8 0 0 0 0-3.6" /><path className="ami-textfield__line" d="M3 13 13 3" pathLength={1} /></svg>
          </button>
        )}
        {copyable && (
          <button type="button" className="ami-textfield__copy" data-done={copied === "yes" || undefined} aria-label="Copy" title="Copy" disabled={disabled || !text} onClick={copy}>
            <Icon name="copy" /><svg viewBox="0 0 16 16" aria-hidden="true"><path className="ami-textfield__line" d="M3 8.5 6.5 12 13 4.5" pathLength={1} /></svg>
          </button>
        )}
        {copyable && <span className="ami-sr" role="status">{copied === "yes" ? "Copied" : copied === "no" ? "Selected. Press Ctrl+C or Command+C to copy." : ""}</span>}
      </div>
    </Frame>
  );
}

const css = `
.ami-textfield { width: 100%; min-width: 0; }
.ami-textfield__label { display: flex; align-items: baseline; justify-content: space-between; gap: 8px; margin-bottom: 6px; font-weight: 500; line-height: 20px; }
.ami-textfield__label > span { min-width: 0; overflow-wrap: anywhere; }
.ami-textfield__label :is(small, [aria-hidden]) { color: var(--muted); font-size: 12px; font-weight: 400; line-height: 1; }
.ami-textfield__box { position: relative; display: flex; align-items: center; min-height: 34px; border: 1px solid var(--line); border-radius: 6px; background: var(--surface); transition: border-color 160ms, box-shadow 160ms; }
.ami-textfield__box[data-size="sm"] { min-height: 28px; }
.ami-textfield__box[data-size="lg"] { min-height: 40px; }
.ami-textfield__box:hover { border-color: var(--strong); }
.ami-textfield__box:has(.ami-textfield__input:focus) { border-color: var(--ink); box-shadow: inset 0 0 0 1px var(--ink); }
.ami-textfield__box[data-invalid] { border-color: var(--bad); animation: ami-textfield-nudge 280ms ease-out; }
.ami-textfield__box[data-invalid]:has(.ami-textfield__input:focus) { border-color: var(--bad); box-shadow: inset 0 0 0 1px var(--bad); }
.ami-textfield__below { display: flex; justify-content: space-between; gap: 12px; color: var(--muted); font-size: 12px; line-height: 16px; }
.ami-textfield__below > div { min-width: 0; overflow-wrap: anywhere; }
.ami-textfield__below p, .ami-textfield__below > span { padding-top: 6px; }
.ami-textfield__error { color: var(--bad); animation: ami-textfield-message 260ms var(--ease); }
.ami-textfield__error[data-new] { display: grid; animation-name: ami-textfield-open; }
.ami-textfield__error > span { display: block; min-height: 0; overflow: hidden; }
@keyframes ami-textfield-nudge { 25% { transform: translateX(-3px); } 60% { transform: translateX(2px); } }
@keyframes ami-textfield-message { from { opacity: 0; filter: blur(4px); transform: translateY(-4px); } }
@keyframes ami-textfield-open { from { grid-template-rows: 0fr; padding-top: 0; opacity: 0; filter: blur(4px); } }
.ami-textfield__below [data-over] { color: var(--bad); }
.ami-textfield__box { padding-inline-end: 3px; }
.ami-textfield__box:not([data-disabled]) { cursor: text; }
.ami-textfield__box[data-disabled] { background: var(--fill); color: var(--muted); }
.ami-textfield__box[data-disabled]:hover { border-color: var(--line); }
.ami-textfield__box[data-readonly] { background: var(--bg); }
.ami-textfield__box > input { flex: 1; align-self: stretch; width: 0; min-width: 40px; margin: 0; padding-block: 0; padding-inline: 10px 7px; border: 0; border-radius: 5px; background: none; line-height: 20px; }
.ami-textfield__box > input:focus-visible { outline: none; }
.ami-textfield__box > input::placeholder { color: var(--muted); opacity: 1; }
.ami-textfield__box > input::-webkit-search-cancel-button { display: none; }
.ami-textfield__box > input::-ms-reveal { display: none; }
.ami-textfield__side { display: flex; flex: 0 1 auto; align-items: center; max-width: 50%; color: var(--muted); white-space: nowrap; overflow: hidden; }
.ami-textfield__side[data-side="start"] { justify-content: flex-end; padding-inline-start: 10px; }
.ami-textfield__side[data-side="start"]:has(svg) + input { padding-inline-start: 8px; }
.ami-textfield__side[data-side="start"]:not(:has(svg)) + input { padding-inline-start: 1px; }
.ami-textfield__side[data-side="end"] { padding-inline-end: 7px; }
.ami-textfield__side svg { flex: none; width: 16px; height: 16px; }
.ami-textfield__box > button { position: relative; display: grid; flex: none; place-items: center; width: 26px; height: 26px; padding: 0; border: 0; border-radius: 4px; background: none; color: var(--muted); cursor: pointer; transition: color 140ms, background-color 140ms, opacity 140ms, transform 200ms var(--ease); }
.ami-textfield__box[data-size="sm"] > button { width: 22px; height: 22px; }
.ami-textfield__box > button:hover:enabled { background: var(--fill); color: var(--ink); }
.ami-textfield__box > button:focus-visible { outline-offset: -1px; }
.ami-textfield__box > button:disabled { opacity: 0.55; cursor: default; }
.ami-textfield__box > .ami-textfield__clear:not([data-on]) { opacity: 0; transform: scale(0.6); pointer-events: none; }
.ami-textfield__box > button > svg { grid-area: 1 / 1; width: 16px; height: 16px; fill: none; stroke: currentColor; stroke-width: 1.4; stroke-linecap: round; stroke-linejoin: round; }
/* The gap is longer than the path, so the round cap leaves no dot */
.ami-textfield__line { stroke-dasharray: 1 2; stroke-dashoffset: 1.2; transition: stroke-dashoffset 300ms var(--ease); }
.ami-textfield__box > [aria-pressed="true"] .ami-textfield__line, .ami-textfield__copy[data-done] .ami-textfield__line { stroke-dashoffset: 0; }
.ami-textfield__copy > .ami-icon { transition: opacity 160ms, filter 160ms, transform 200ms var(--ease); }
.ami-textfield__copy[data-done] { color: var(--ink) !important; }
.ami-textfield__copy[data-done] > .ami-icon { opacity: 0; filter: blur(3px); transform: scale(0.7); }
@media (pointer: coarse) {
  .ami-textfield__box, .ami-textfield__box[data-size] { min-height: 42px; font-size: 16px; }
  .ami-textfield__box > button, .ami-textfield__box[data-size] > button { width: 32px; height: 32px; }
  .ami-textfield__box > button::after { content: ""; position: absolute; inset: -4px 0; }
}
`;
