"use client";

import * as React from "react";

/*
 * Text Area: the multi-line Text Field. Grows with the text up to a limit, can be given more room
 * with a button, counts characters and sends on Cmd or Ctrl+Enter. Self-contained; MIT, amami-ui.
 */

export type TextAreaProps = Omit<React.ComponentProps<"textarea">, "rows"> & {
  label?: React.ReactNode;
  hint?: React.ReactNode;
  /** Marks the field invalid and shows the message where the hint was */
  error?: React.ReactNode;
  /** Adds "Optional" next to the label */
  optional?: boolean;
  /** Shows "120/2,000" under the field; needs `maxLength` */
  counter?: boolean;
  /** Height when empty, in lines */
  minRows?: number;
  /** Grows up to this many lines, then scrolls */
  maxRows?: number;
  /** A button in the corner that gives the field more room */
  expandable?: boolean;
  expandedRows?: number;
  expanded?: boolean;
  onExpandedChange?: (expanded: boolean) => void;
  /** Cmd or Ctrl+Enter */
  onSubmitShortcut?: (value: string) => void;
  /** Extra class on the textarea itself; `className` goes on the wrapper */
  inputClassName?: string;
};

/* amami:shared core controlled */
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
/* amami:end */

function Frame({ id, label, hint, error, optional, required, counter, className, style, onLabel, children }: {
  id: string; label?: React.ReactNode; hint?: React.ReactNode; error?: React.ReactNode; optional?: boolean; required?: boolean; counter?: React.ReactNode;
  className?: string; style?: React.CSSProperties; onLabel?: (e: React.MouseEvent) => void; children: React.ReactNode;
}) {
  return (
    <div className={cx("ami ami-textarea", className)} style={style}>
      <Base />
      <style href="ami-textarea-1" precedence="ami">{css}</style>
      {label && (
        <label id={`${id}-label`} htmlFor={id} className="ami-textarea__label" onClick={onLabel}>
          <span>{label}{required && <span aria-hidden="true"> *</span>}</span>{optional && <small> Optional</small>}
        </label>
      )}
      {children}
      <div className="ami-textarea__below">
        <div>
          {hint && !error && <p id={`${id}-hint`}>{hint}</p>}
          <div aria-live="polite">{error && error !== true && <p id={`${id}-error`} className="ami-textarea__error" data-new={!hint || undefined}><span dir="auto">{error}</span></p>}</div>
        </div>
        {counter}
      </div>
    </div>
  );
}

export function TextArea({
  label, hint, error, optional, counter, minRows = 3, maxRows = 10, expandable = false, expandedRows = 16, expanded, onExpandedChange, onSubmitShortcut,
  inputClassName, className, style, id: ownId, value, defaultValue, onChange, onKeyDown, dir, ref, ...rest
}: TextAreaProps) {
  const madeId = React.useId();
  const id = ownId ?? madeId;
  const area = React.useRef<HTMLTextAreaElement>(null);
  React.useImperativeHandle(ref, () => area.current!);
  const [typed, setTyped] = React.useState(`${defaultValue ?? ""}`);
  const [open, setOpen] = useControlled(expanded, false, onExpandedChange);
  const text = value === undefined ? typed : `${value ?? ""}`;
  const { maxLength, disabled, readOnly, required } = rest;
  const invalid = !!error || rest["aria-invalid"] === true || rest["aria-invalid"] === "true";
  const least = Math.max(1, Math.round(minRows) || 1);

  const fit = React.useRef(() => {});
  const wasOpen = React.useRef(open);
  React.useLayoutEffect(() => {
    fit.current = () => {
      const el = area.current;
      const box = el?.parentElement;
      if (!el || !box) return;
      const look = getComputedStyle(el);
      const line = parseFloat(look.lineHeight) || 20;
      const pad = parseFloat(look.paddingTop) + parseFloat(look.paddingBottom) || 0;
      // The box keeps its height while measuring, so the page never scrolls
      box.style.minHeight = `${box.offsetHeight}px`;
      el.style.height = "auto";
      const most = Math.max(least, maxRows) * line + pad;
      const height = open ? Math.max(least, expandedRows) * line + pad : Math.min(most, Math.max(least * line + pad, el.scrollHeight));
      el.style.overflowY = el.scrollHeight > height + 1 ? "auto" : "hidden";
      el.style.height = `${height}px`;
      box.style.minHeight = "";
    };
    const el = area.current;
    const before = el?.offsetHeight ?? 0;
    fit.current();
    if (wasOpen.current === open) return;
    wasOpen.current = open;
    if (!window.matchMedia || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    el?.animate?.([{ height: `${before}px` }, { height: `${el.offsetHeight}px` }], { duration: 300, easing: "cubic-bezier(0.2, 0.8, 0.2, 1)" });
  }, [text, open, least, maxRows, expandedRows]);
  React.useEffect(() => {
    const el = area.current;
    if (!el) return;
    let timer: ReturnType<typeof setTimeout>;
    const reset = () => { timer = setTimeout(() => setTyped(area.current?.value ?? "")); };
    el.form?.addEventListener("reset", reset);
    // Text wraps differently at another width
    let width = el.clientWidth;
    const watch = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(() => {
      if (el.clientWidth === width) return;
      width = el.clientWidth;
      fit.current();
    });
    watch?.observe(el);
    const form = el.form;
    return () => { form?.removeEventListener("reset", reset); clearTimeout(timer); watch?.disconnect(); };
  }, []);

  const count = counter && maxLength !== undefined && maxLength >= 0;
  const about = [rest["aria-describedby"], error && error !== true ? `${id}-error` : hint && !error && `${id}-hint`, count && `${id}-count`].filter(Boolean).join(" ");
  return (
    <Frame
      {...{ id, label, hint, error, optional, required, className, style }}
      counter={count && <span id={`${id}-count`} data-over={text.length > maxLength || undefined}>{text.length.toLocaleString("en-US")}/{maxLength.toLocaleString("en-US")}</span>}
    >
      <div className="ami-textarea__box" data-invalid={invalid || undefined} data-disabled={disabled || undefined} data-readonly={readOnly || undefined} data-expandable={expandable || undefined}>
        <textarea
          {...rest} ref={area} id={id} rows={least} value={value} defaultValue={defaultValue} className={inputClassName}
          dir={dir ?? (text ? "auto" : undefined)} aria-label={rest["aria-label"] ?? (label || rest["aria-labelledby"] ? undefined : rest.placeholder)}
          aria-invalid={invalid || undefined} aria-describedby={about || undefined} aria-keyshortcuts={onSubmitShortcut ? "Meta+Enter Control+Enter" : undefined}
          onChange={(e) => { setTyped(e.target.value); onChange?.(e); }}
          onKeyDown={(e) => {
            onKeyDown?.(e);
            if (!onSubmitShortcut || e.defaultPrevented || e.key !== "Enter" || !(e.metaKey || e.ctrlKey) || e.nativeEvent.isComposing) return;
            e.preventDefault();
            if (!e.repeat && !readOnly) onSubmitShortcut(e.currentTarget.value);
          }}
        />
        {expandable && (
          <button type="button" aria-label="More room" title="More room" aria-pressed={open} aria-controls={id} disabled={disabled} onClick={() => setOpen(!open)}>
            <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M9.5 3H13v3.5M13 3 9 7M6.5 13H3V9.5M3 13l4-4" /></svg>
            <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M12.5 7H9V3.5M9 7l4-4M3.5 9H7v3.5M7 9l-4 4" /></svg>
          </button>
        )}
      </div>
    </Frame>
  );
}

const css = `
.ami-textarea { width: 100%; min-width: 0; }
.ami-textarea__label { display: flex; align-items: baseline; justify-content: space-between; gap: 8px; margin-bottom: 6px; font-weight: 500; line-height: 20px; }
.ami-textarea__label > span { min-width: 0; overflow-wrap: anywhere; }
.ami-textarea__label :is(small, [aria-hidden]) { color: var(--muted); font-size: 12px; font-weight: 400; line-height: 1; }
.ami-textarea__box { position: relative; display: flex; align-items: center; min-height: 34px; border: 1px solid var(--line); border-radius: 6px; background: var(--surface); transition: border-color 160ms, box-shadow 160ms; }
.ami-textarea__box[data-size="sm"] { min-height: 28px; }
.ami-textarea__box[data-size="lg"] { min-height: 40px; }
.ami-textarea__box:hover { border-color: var(--strong); }
.ami-textarea__box:has(textarea:focus) { border-color: var(--ink); box-shadow: inset 0 0 0 1px var(--ink); }
.ami-textarea__box[data-invalid] { border-color: var(--bad); animation: ami-textarea-nudge 280ms ease-out; }
.ami-textarea__box[data-invalid]:has(textarea:focus) { border-color: var(--bad); box-shadow: inset 0 0 0 1px var(--bad); }
.ami-textarea__below { display: flex; justify-content: space-between; gap: 12px; color: var(--muted); font-size: 12px; line-height: 16px; }
.ami-textarea__below > div { min-width: 0; overflow-wrap: anywhere; }
.ami-textarea__below p, .ami-textarea__below > span { padding-top: 6px; }
.ami-textarea__error { color: var(--bad); animation: ami-textarea-message 260ms var(--ease); }
.ami-textarea__error[data-new] { display: grid; animation-name: ami-textarea-open; }
.ami-textarea__error > span { display: block; min-height: 0; overflow: hidden; }
@keyframes ami-textarea-nudge { 25% { transform: translateX(-3px); } 60% { transform: translateX(2px); } }
@keyframes ami-textarea-message { from { opacity: 0; filter: blur(4px); transform: translateY(-4px); } }
@keyframes ami-textarea-open { from { grid-template-rows: 0fr; padding-top: 0; opacity: 0; filter: blur(4px); } }
.ami-textarea__below [data-over] { color: var(--bad); }
.ami-textarea__box[data-disabled] { background: var(--fill); color: var(--muted); }
.ami-textarea__box[data-disabled]:hover { border-color: var(--line); }
.ami-textarea__box[data-readonly] { background: var(--bg); }
.ami-textarea__box > textarea { display: block; width: 100%; margin: 0; padding: 7px 10px; border: 0; border-radius: 5px; background: none; line-height: 20px; resize: none; }
.ami-textarea__box[data-expandable] > textarea { padding-inline-end: 36px; }
.ami-textarea__box > textarea:focus-visible { outline: none; }
.ami-textarea__box > textarea::placeholder { color: var(--muted); opacity: 1; }
.ami-textarea__box > button { position: absolute; top: 3px; inset-inline-end: 3px; display: grid; place-items: center; width: 26px; height: 26px; padding: 0; border: 0; border-radius: 4px; background: var(--surface); color: var(--muted); cursor: pointer; transition: color 140ms, background-color 140ms; }
.ami-textarea__box > button:hover:enabled { background: var(--fill); color: var(--ink); }
.ami-textarea__box > button:disabled { background: none; opacity: 0.55; cursor: default; }
.ami-textarea__box > button:focus-visible { outline-offset: -1px; }
.ami-textarea__box > button > svg { grid-area: 1 / 1; width: 16px; height: 16px; fill: none; stroke: currentColor; stroke-width: 1.4; stroke-linecap: round; stroke-linejoin: round; transition: opacity 200ms, filter 200ms; }
.ami-textarea__box > [aria-pressed="false"] > svg:last-child, .ami-textarea__box > [aria-pressed="true"] > svg:first-child { opacity: 0; filter: blur(4px); }
@media (pointer: coarse) {
  .ami-textarea__box > textarea { font-size: 16px; line-height: 22px; }
  .ami-textarea__box[data-expandable] > textarea { padding-inline-end: 42px; }
  .ami-textarea__box > button { width: 32px; height: 32px; }
}
`;
