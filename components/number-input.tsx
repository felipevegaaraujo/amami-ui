"use client";

import * as React from "react";

/*
 * Number Input: one number, typed or stepped, that never leaves its bounds. Reads and writes the
 * reader's own number format and keeps its unit right after the value. Self-contained; MIT, amami-ui.
 */

export type NumberInputProps = Omit<React.ComponentProps<"input">, "value" | "defaultValue" | "onChange" | "min" | "max" | "step" | "size" | "prefix" | "type" | "role"> & {
  /** null is an empty field */
  value?: number | null;
  defaultValue?: number | null;
  /** After every step, and when typing is done: the number inside its bounds, or null */
  onValueChange?: (value: number | null) => void;
  min?: number;
  max?: number;
  /** Steps land on multiples of it, counted from `min` */
  step?: number;
  /** Page Up and Page Down; default ten steps */
  largeStep?: number;
  /** Quiet text right after the value */
  unit?: React.ReactNode;
  prefix?: React.ReactNode;
  /** Default: the browser's */
  locale?: string;
  formatOptions?: Intl.NumberFormatOptions;
  label?: React.ReactNode;
  hint?: React.ReactNode;
  /** Marks the field invalid and shows the message where the hint was */
  error?: React.ReactNode;
  /** Adds "Optional" next to the label */
  optional?: boolean;
  size?: "sm" | "md" | "lg";
  /** Extra class on the input itself; `className` goes on the wrapper */
  inputClassName?: string;
};

/* amami:shared core real icon */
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

const real = (n: unknown): n is number => typeof n === "number" && Number.isFinite(n);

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
    <div className={cx("ami ami-num", className)} style={style}>
      <Base />
      <style href="ami-num-1" precedence="ami">{css}</style>
      {label && (
        <label id={`${id}-label`} htmlFor={id} className="ami-num__label" onClick={onLabel}>
          <span>{label}{required && <span aria-hidden="true"> *</span>}</span>{optional && <small> Optional</small>}
        </label>
      )}
      {children}
      <div className="ami-num__below">
        <div>
          {hint && !error && <p id={`${id}-hint`}>{hint}</p>}
          <div aria-live="polite">{error && error !== true && <p id={`${id}-error`} className="ami-num__error" data-new={!hint || undefined}><span dir="auto">{error}</span></p>}</div>
        </div>
        {counter}
      </div>
    </div>
  );
}

const decimals = (n: number) => { const [digits, power] = `${n}`.split("e"); return Math.max(0, (digits.split(".")[1]?.length ?? 0) - Number(power ?? 0)); };
/** Drops the noise of adding fractions: 0.1 + 0.2 is 0.3 */
const tidy = (n: number, places: number) => (places > 100 ? n : Number(n.toFixed(places)));

/** Reads what someone typed in this format; undefined when there is no number in it. */
function parse(text: string, format: Intl.NumberFormat) {
  if (!text.trim()) return null;
  const parts = format.formatToParts(-1234567.8);
  const dot = parts.find((p) => p.type === "decimal")?.value ?? new Intl.NumberFormat(format.resolvedOptions().locale).formatToParts(1.5).find((p) => p.type === "decimal")?.value ?? ".";
  const { locale, numberingSystem, style } = format.resolvedOptions();
  const own = [...new Intl.NumberFormat(locale, { numberingSystem, useGrouping: false }).format(9876543210)].reverse();
  const plain = [...text].map((c) => (own.includes(c) ? `${own.indexOf(c)}` : c === dot ? "." : c === "−" ? "-" : /[\d-]/.test(c) ? c : "")).join("");
  const n = /\d/.test(plain) ? Number(plain.replace(/(?!^)-/g, "")) : NaN;
  return Number.isFinite(n) ? (style === "percent" ? tidy(n / 100, decimals(n) + 2) : n) : undefined;
}

const never = () => () => {};

export function NumberInput({
  value, defaultValue = null, onValueChange, min, max, step = 1, largeStep, unit, prefix, locale, formatOptions, label, hint, error, optional, size = "md", name, inputClassName,
  className, style, id: ownId, form, onKeyDown, onBlur, ref, ...rest
}: NumberInputProps) {
  const madeId = React.useId();
  const id = ownId ?? madeId;
  const input = React.useRef<HTMLInputElement>(null);
  React.useImperativeHandle(ref, () => input.current!);
  // The server can't know the browser's format, so the first render is always the same
  const theirs = React.useSyncExternalStore(never, () => navigator.language || "en-US", () => "en-US");
  const by = real(step) && step > 0 ? step : 1;
  const places = Math.max(decimals(by), real(min) ? decimals(min) : 0);
  const formatKey = JSON.stringify(formatOptions);
  const format = React.useMemo(() => new Intl.NumberFormat(locale ?? theirs, formatOptions ?? { maximumFractionDigits: Math.min(20, Math.max(3, places)) }), [locale, theirs, formatKey, places]); // eslint-disable-line react-hooks/exhaustive-deps

  const [inner, setInner] = React.useState(defaultValue);
  const [draft, setDraft] = React.useState<string | null>(null);
  const given = value === undefined ? inner : value;
  const now = real(given) ? given : null;
  // Held buttons step faster than React renders, so they count from here
  const latest = React.useRef(now);
  React.useLayoutEffect(() => { latest.current = now; });
  const { disabled, readOnly, required } = rest;
  const locked = disabled || readOnly;
  const clamp = (n: number) => Math.max(real(min) ? min : -Infinity, Math.min(real(max) ? max : Infinity, n));

  const commit = (next: number | null) => {
    setDraft(null);
    if (next === latest.current) return;
    latest.current = next;
    if (value === undefined) setInner(next);
    onValueChange?.(next);
  };
  const settle = () => {
    if (draft === null) return;
    const typed = parse(draft, format);
    commit(typed === undefined ? latest.current : typed === null ? null : clamp(typed));
  };
  const roll = React.useRef<Animation | null>(null);
  const go = (to: number | null) => {
    if (to === null || locked) return false;
    const from = latest.current;
    commit(to);
    if (from === to) return false;
    if (window.matchMedia && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      const up = from === null || to > from;
      roll.current?.cancel();
      roll.current = input.current?.animate?.([{ transform: `translateY(${up ? 60 : -60}%)`, opacity: 0.2, filter: "blur(1px)" }, { transform: "none", opacity: 1, filter: "none" }], { duration: 200, easing: "cubic-bezier(0.2, 0.8, 0.2, 1)" }) ?? null;
    }
    return true;
  };
  const stepBy = (dir: 1 | -1, large = false) => {
    const typed = draft === null ? undefined : parse(draft, format);
    const from = typed === undefined ? latest.current : typed;
    if (from === null) return go(real(min) ? min : clamp(dir * by));
    const base = real(min) ? min : 0;
    const steps = (from - base) / by;
    const big = real(largeStep) && largeStep > 0 ? largeStep : by * 10;
    const next = large ? Math.round((from + dir * big - base) / by) : dir > 0 ? Math.floor(steps + 1e-9) + 1 : Math.ceil(steps - 1e-9) - 1;
    return go(clamp(tidy(base + next * by, places)));
  };

  // Held down, a button repeats after a pause, then faster
  const hold = React.useRef<ReturnType<typeof setTimeout>>(undefined);
  const again = React.useRef(stepBy);
  React.useLayoutEffect(() => { again.current = stepBy; });
  const release = () => clearTimeout(hold.current);
  React.useEffect(() => release, []);
  React.useEffect(() => { if (locked) release(); }, [locked]);
  const press = (dir: 1 | -1) => {
    release();
    let n = 0;
    const next = () => { if (again.current(dir)) hold.current = setTimeout(next, n++ ? Math.max(40, 130 - n * 8) : 420); };
    next();
  };

  const field = React.useRef<HTMLInputElement>(null);
  React.useEffect(() => {
    const owner = field.current?.form ?? input.current?.form;
    if (!owner) return;
    const reset = () => { setDraft(null); if (value === undefined) setInner(defaultValue); };
    owner.addEventListener("reset", reset);
    return () => owner.removeEventListener("reset", reset);
  }, [defaultValue, value === undefined, form]); // eslint-disable-line react-hooks/exhaustive-deps

  const text = draft ?? (now === null ? "" : format.format(now));
  const spoken = now === null ? undefined : `${typeof prefix === "string" ? prefix : ""}${format.format(now)}${typeof unit === "string" ? (unit === "%" ? "%" : ` ${unit}`) : ""}`;
  const invalid = !!error || rest["aria-invalid"] === true || rest["aria-invalid"] === "true";
  const about = [rest["aria-describedby"], error && error !== true ? `${id}-error` : hint && !error && `${id}-hint`].filter(Boolean).join(" ");
  const stepper = (dir: 1 | -1) => {
    const end = now !== null && (dir > 0 ? real(max) && now >= max : real(min) && now <= min);
    return (
      <button
        type="button" tabIndex={-1} aria-label={dir > 0 ? "Increase" : "Decrease"} aria-controls={id} aria-disabled={end || undefined} disabled={disabled}
        onPointerDown={(e) => { if (e.button) return; e.preventDefault(); e.currentTarget.setPointerCapture?.(e.pointerId); press(dir); }}
        onMouseDown={(e) => e.preventDefault()} onPointerUp={release} onPointerCancel={release} onLostPointerCapture={release} onContextMenu={(e) => e.preventDefault()}
        // A click without a pointer comes from the keyboard or assistive tech
        onClick={(e) => { if (e.detail === 0) stepBy(dir); }}
      >
        <Icon name={dir > 0 ? "plus" : "minus"} size={14} />
      </button>
    );
  };

  return (
    <Frame {...{ id, label, hint, error, optional, required, className, style }}>
      <div
        className="ami-num__box" data-size={size} data-invalid={invalid || undefined} data-disabled={disabled || undefined} data-readonly={readOnly || undefined}
        onPointerDown={(e) => { if (e.button || e.target === input.current || (e.target as Element).closest("button")) return; e.preventDefault(); input.current?.focus(); }}
      >
        {prefix && <span dir="auto" className="ami-num__side">{prefix}</span>}
        <span className="ami-num__hug">
          <span aria-hidden="true">{text || rest.placeholder || "0"}</span>
          <input
            {...rest} ref={input} id={id} form={form} type="text" role="spinbutton" autoComplete={rest.autoComplete ?? "off"} className={cx("ami-num__input", inputClassName)} value={text}
            inputMode={rest.inputMode ?? (!real(min) || min < 0 ? "text" : places || formatOptions?.maximumFractionDigits || formatOptions?.style === "percent" ? "decimal" : "numeric")}
            aria-label={rest["aria-label"] ?? (label || rest["aria-labelledby"] ? undefined : rest.placeholder)}
            aria-valuenow={now ?? undefined} aria-valuemin={min} aria-valuemax={max} aria-valuetext={spoken} aria-invalid={invalid || undefined} aria-describedby={about || undefined}
            onChange={(e) => setDraft(e.target.value)}
            onBlur={(e) => { settle(); onBlur?.(e); }}
            onKeyDown={(e) => {
              onKeyDown?.(e);
              if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || locked) return;
              if (e.key === "Enter") return settle();
              if (e.key === "Escape") {
                if (draft === null) return;
                setDraft(null);
                e.stopPropagation();
              } else if (e.key === "ArrowUp" || e.key === "ArrowDown") stepBy(e.key === "ArrowUp" ? 1 : -1);
              else if (e.key === "PageUp" || e.key === "PageDown") stepBy(e.key === "PageUp" ? 1 : -1, true);
              else if (e.key === "Home" && real(min)) go(min);
              else if (e.key === "End" && real(max)) go(max);
              else return;
              e.preventDefault();
            }}
          />
        </span>
        {unit && <span dir="auto" className="ami-num__side">{unit}</span>}
        {!readOnly && <span className="ami-num__steps">{stepper(-1)}{stepper(1)}</span>}
        {name && <input ref={field} type="hidden" name={name} form={form} value={now ?? ""} disabled={disabled} />}
      </div>
    </Frame>
  );
}

const css = `
.ami-num { width: 100%; min-width: 0; }
.ami-num__label { display: flex; align-items: baseline; justify-content: space-between; gap: 8px; margin-bottom: 6px; font-weight: 500; line-height: 20px; }
.ami-num__label > span { min-width: 0; overflow-wrap: anywhere; }
.ami-num__label :is(small, [aria-hidden]) { color: var(--muted); font-size: 12px; font-weight: 400; line-height: 1; }
.ami-num__box { position: relative; display: flex; align-items: center; min-height: 34px; border: 1px solid var(--line); border-radius: 6px; background: var(--surface); transition: border-color 160ms, box-shadow 160ms; }
.ami-num__box[data-size="sm"] { min-height: 28px; }
.ami-num__box[data-size="lg"] { min-height: 40px; }
.ami-num__box:hover { border-color: var(--strong); }
.ami-num__box:has(.ami-num__input:focus) { border-color: var(--ink); box-shadow: inset 0 0 0 1px var(--ink); }
.ami-num__box[data-invalid] { border-color: var(--bad); animation: ami-num-nudge 280ms ease-out; }
.ami-num__box[data-invalid]:has(.ami-num__input:focus) { border-color: var(--bad); box-shadow: inset 0 0 0 1px var(--bad); }
.ami-num__below { display: flex; justify-content: space-between; gap: 12px; color: var(--muted); font-size: 12px; line-height: 16px; }
.ami-num__below > div { min-width: 0; overflow-wrap: anywhere; }
.ami-num__below p, .ami-num__below > span { padding-top: 6px; }
.ami-num__error { color: var(--bad); animation: ami-num-message 260ms var(--ease); }
.ami-num__error[data-new] { display: grid; animation-name: ami-num-open; }
.ami-num__error > span { display: block; min-height: 0; overflow: hidden; }
@keyframes ami-num-nudge { 25% { transform: translateX(-3px); } 60% { transform: translateX(2px); } }
@keyframes ami-num-message { from { opacity: 0; filter: blur(4px); transform: translateY(-4px); } }
@keyframes ami-num-open { from { grid-template-rows: 0fr; padding-top: 0; opacity: 0; filter: blur(4px); } }
.ami-num__box { gap: 5px; padding-inline: 10px 3px; }
.ami-num__box:not([data-disabled]) { cursor: text; }
.ami-num__box[data-disabled] { background: var(--fill); color: var(--muted); }
.ami-num__box[data-disabled]:hover { border-color: var(--line); }
.ami-num__box[data-readonly] { background: var(--bg); }
.ami-num__side { display: flex; flex: none; max-width: 40%; color: var(--muted); line-height: 20px; white-space: nowrap; overflow: hidden; user-select: none; }
.ami-num__side svg { width: 16px; height: 16px; }
/* The hidden copy of the value gives the input its width */
.ami-num__hug { display: grid; flex: 0 1 auto; align-items: center; min-width: 1ch; overflow: clip; overflow-clip-margin: 1px; line-height: 20px; white-space: pre; }
.ami-num__hug > * { grid-area: 1 / 1; min-width: 0; }
.ami-num__hug > span { visibility: hidden; padding-inline-end: 1px; overflow: hidden; }
.ami-num__hug > input { width: 0; min-width: 100%; height: 20px; margin: 0; padding: 0; border: 0; background: none; text-overflow: ellipsis; }
.ami-num__hug > input:focus-visible { outline: none; }
.ami-num__hug > input::placeholder { color: var(--muted); opacity: 1; }
.ami-num__steps { display: flex; flex: none; margin-inline-start: auto; }
.ami-num__steps > button { position: relative; display: grid; place-items: center; width: 26px; height: 26px; padding: 0; border: 0; border-radius: 4px; background: none; color: var(--body); cursor: pointer; touch-action: manipulation; user-select: none; -webkit-touch-callout: none; transition: background-color 140ms, color 140ms, transform 140ms var(--ease); }
.ami-num__box[data-size="sm"] .ami-num__steps > button { width: 22px; height: 22px; }
.ami-num__steps > button:hover:enabled { background: var(--fill); color: var(--ink); }
.ami-num__steps > button:active:enabled { transform: scale(0.9); }
.ami-num__steps > button:is(:disabled, [aria-disabled]) { background: none !important; color: var(--strong) !important; transform: none !important; cursor: default; }
.ami-num__steps > button:focus-visible { outline-offset: -1px; }
@media (pointer: coarse) {
  .ami-num__box, .ami-num__box[data-size] { min-height: 42px; font-size: 16px; }
  .ami-num__steps > button, .ami-num__box[data-size] .ami-num__steps > button { width: 32px; height: 32px; }
  .ami-num__steps > button::after { content: ""; position: absolute; inset: -5px 0; }
}
`;
