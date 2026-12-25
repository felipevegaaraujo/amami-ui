"use client";

import * as React from "react";

/*
 * Rating: stars, or thumbs up and down, as one radio group. A second press clears it; read-only it
 * is one picture that can show halves. Self-contained; MIT, amami-ui.
 */

export type Thumb = "up" | "down";
type Shared = Omit<React.ComponentProps<"div">, "defaultValue" | "onChange" | "children" | "role"> & {
  /** Pressing the chosen one again, or Delete, clears it */
  allowClear?: boolean;
  readOnly?: boolean;
  disabled?: boolean;
  size?: "sm" | "md" | "lg";
  /** Sends the value with a form; empty when nothing is chosen */
  name?: string;
  /** With `name`: the form can't be sent without a choice */
  required?: boolean;
  requiredMessage?: string;
};
export type StarRatingProps = Shared & {
  variant?: "stars";
  /** 1 to `max`. Read-only it may be a fraction, shown to the nearest half */
  value?: number | null;
  defaultValue?: number | null;
  onValueChange?: (value: number | null) => void;
  /** 1 to 50 */
  max?: number;
  getValueLabel?: (value: number, max: number) => string;
  labels?: undefined;
};
export type ThumbRatingProps = Shared & {
  variant: "thumbs";
  value?: Thumb | null;
  defaultValue?: Thumb | null;
  onValueChange?: (value: Thumb | null) => void;
  max?: undefined;
  getValueLabel?: undefined;
  labels?: { up?: string; down?: string };
};
export type RatingProps = StarRatingProps | ThumbRatingProps;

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

const STAR = "M8 1.9l1.85 3.95 4.35.55-3.2 2.95.85 4.25L8 11.5l-3.85 2.1.85-4.25L1.8 6.4l4.35-.55z";
const THUMB = "M5.4 7.1 7.9 2.4c1.1 0 1.8.8 1.6 1.9l-.4 2.2h2.9c.9 0 1.5.8 1.3 1.7l-.9 3.8c-.2.8-.8 1.3-1.6 1.3H5.4zM2.7 7.1h.6v6.2h-.6z";
const Glyph = ({ path }: { path: string }) => <svg viewBox="0 0 16 16" aria-hidden="true"><path d={path} /></svg>;

export function Rating({
  variant = "stars", value, defaultValue = null, onValueChange, max = 5, allowClear = true, readOnly = false, disabled = false, size = "md",
  getValueLabel = (n, of) => `${n} out of ${of}`, labels, name, required, requiredMessage = "Choose a rating.", className, onKeyDown, ...rest
}: RatingProps) {
  const thumbs = variant === "thumbs";
  const count = Math.max(1, Math.min(50, Math.round(max) || 5));
  const keys: Array<number | Thumb> = thumbs ? ["up", "down"] : Array.from({ length: count }, (_, i) => i + 1);
  const [raw, setRaw] = useControlled<number | Thumb | null>(value, defaultValue, onValueChange as ((v: number | Thumb | null) => void) | undefined);
  const picked = thumbs ? (raw === "up" || raw === "down" ? raw : null)
    : typeof raw === "number" && raw > 0 ? (readOnly ? Math.min(raw, count) : Math.min(Math.round(raw), count) || null) : null;
  const [hover, setHover] = React.useState<number | null>(null);
  const [missing, setMissing] = React.useState(false);
  const id = React.useId();
  const root = React.useRef<HTMLDivElement>(null);
  const field = React.useRef<HTMLInputElement>(null);
  React.useImperativeHandle(rest.ref, () => root.current!);
  const buttons = () => [...(root.current?.querySelectorAll<HTMLButtonElement>("[role=radio]") ?? [])];

  const start = React.useRef(defaultValue);
  React.useEffect(() => {
    const form = field.current?.form;
    if (!form || value !== undefined) return;
    const reset = () => { setRaw(start.current); setMissing(false); };
    form.addEventListener("reset", reset);
    return () => form.removeEventListener("reset", reset);
  });

  const choose = (next: number | Thumb | null) => {
    if (next === picked) return;
    setRaw(next);
    setMissing(false);
    setHover(null);
    if (next === null || !window.matchMedia || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    // Stars pop one after the other up to the new value; a thumb tips
    const from = typeof picked === "number" && typeof next === "number" && picked < next ? picked : typeof next === "number" && !picked ? 0 : null;
    buttons().forEach((b, i) => {
      const glyph = b.querySelector("span");
      if (!glyph?.animate) return;
      if (thumbs && keys[i] === next) {
        const tip = next === "up" ? -14 : 14;
        glyph.animate([{ transform: "none" }, { transform: `rotate(${tip}deg) scale(1.18)`, offset: 0.4 }, { transform: `rotate(${-tip / 3}deg)`, offset: 0.7 }, { transform: "none" }], { duration: 420, easing: "ease-out" });
      } else if (!thumbs && (from === null ? i + 1 === next : i >= from && i < (next as number))) {
        glyph.animate([{ transform: "scale(0.7)" }, { transform: "scale(1.25)", offset: 0.5 }, { transform: "none" }], { duration: 300, delay: from === null ? 0 : (i - from) * 45, easing: "ease-out" });
      }
    });
  };
  const press = (key: number | Thumb) => { if (key !== picked) choose(key); else if (allowClear) choose(null); };
  const move = (e: React.KeyboardEvent<HTMLDivElement>) => {
    onKeyDown?.(e);
    if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || disabled) return;
    const at = picked === null ? -1 : keys.indexOf(picked);
    let to: number;
    if (e.key === "Delete" || e.key === "Backspace") {
      if (!allowClear) return;
      e.preventDefault();
      choose(null);
      return buttons()[0]?.focus();
    }
    const ahead = getComputedStyle(e.currentTarget).direction === "rtl" ? -1 : 1;
    const step = { ArrowRight: ahead, ArrowLeft: -ahead, ArrowUp: 1, ArrowDown: -1 }[e.key];
    if (thumbs && step) to = at < 0 ? 1 - buttons().indexOf(e.target as HTMLButtonElement) : 1 - at;
    else if (step) to = Math.max(0, Math.min(keys.length - 1, at + step));
    else if (e.key === "Home") to = 0;
    else if (e.key === "End") to = keys.length - 1;
    else return;
    e.preventDefault();
    choose(keys[to]);
    buttons()[to]?.focus();
  };

  const named = rest["aria-label"] || rest["aria-labelledby"];
  const shell = { ...rest, ref: root, className: cx("ami ami-rating", className), "data-variant": variant, "data-size": size, "data-disabled": disabled || undefined };
  const words = { up: labels?.up ?? "Good response", down: labels?.down ?? "Bad response" };
  const head = <><Base /><style href="ami-rating-1" precedence="ami">{css}</style></>;

  if (readOnly) {
    const said = picked === null ? "No rating" : typeof picked === "number" ? getValueLabel(picked, count) : words[picked];
    // A name of its own comes first, then the value; labelledby can only point, so the value is an element
    const own = rest["aria-labelledby"] ? { "aria-labelledby": `${rest["aria-labelledby"]} ${id}-said` } : { "aria-label": rest["aria-label"] ? `${rest["aria-label"]}, ${said}` : said };
    const half = typeof picked === "number" ? Math.round(picked * 2) / 2 : 0;
    return (
      <div {...shell} role="img" {...own} data-readonly="">
        {head}
        {rest["aria-labelledby"] && <span id={`${id}-said`} hidden>{said}</span>}
        {keys.map((k, i) => (
          <span key={k} className="ami-rating__one" data-on={thumbs ? k === picked || undefined : undefined} data-thumb={thumbs ? k : undefined}>
            <span><Glyph path={thumbs ? THUMB : STAR} />{!thumbs && half > i && <span className="ami-rating__fill" style={{ width: half - i >= 1 ? "100%" : "50%" }}><Glyph path={STAR} /></span>}</span>
          </span>
        ))}
      </div>
    );
  }

  const upTo = hover ?? (typeof picked === "number" ? picked : 0);
  const stop = picked ?? keys[0];
  return (
    <div
      {...shell} role="radiogroup" aria-label={named ? rest["aria-label"] : thumbs ? "Rate this response" : "Rating"} aria-required={required || rest["aria-required"]} aria-disabled={disabled || undefined}
      aria-invalid={missing || rest["aria-invalid"]} aria-describedby={cx(rest["aria-describedby"], missing && `${id}-missing`) || undefined} onKeyDown={move}
    >
      {head}
      {keys.map((k) => (
        <button
          key={k} type="button" role="radio" className="ami-rating__one" aria-checked={k === picked} aria-label={typeof k === "number" ? getValueLabel(k, count) : words[k]} title={thumbs ? words[k as Thumb] : undefined}
          data-on={(thumbs ? k === picked : (k as number) <= upTo) || undefined} data-thumb={thumbs ? k : undefined} disabled={disabled} tabIndex={k === stop ? 0 : -1} onClick={() => press(k)}
          onPointerEnter={(e) => { if (typeof k === "number" && e.pointerType === "mouse") setHover(k); }} onPointerLeave={() => setHover(null)}
        >
          <span><Glyph path={thumbs ? THUMB : STAR} /></span>
        </button>
      ))}
      {name && (
        <input
          ref={field} className="ami-rating__field" name={name} value={picked ?? ""} required={required} disabled={disabled} readOnly={!required} onChange={() => {}} tabIndex={-1} aria-hidden="true"
          onInvalid={(e) => {
            // The browser would point its message at a field nobody sees
            e.preventDefault();
            setMissing(true);
            const all = [...(e.currentTarget.form?.elements ?? [])] as HTMLInputElement[];
            if (all.find((el) => el.willValidate && !el.validity.valid) === e.currentTarget) buttons()[0]?.focus();
          }}
        />
      )}
      <span aria-live="polite">{missing && <span id={`${id}-missing`} className="ami-rating__missing">{requiredMessage}</span>}</span>
    </div>
  );
}

const css = `
.ami-rating { --s: 20px; position: relative; display: inline-flex; flex-wrap: wrap; align-items: center; width: fit-content; max-width: 100%; vertical-align: middle; }
.ami-rating[data-size="sm"] { --s: 16px; }
.ami-rating[data-size="lg"] { --s: 26px; }
.ami-rating__one { display: grid; place-items: center; padding: 3px 2px; border: 0; border-radius: 6px; background: none; color: color-mix(in srgb, var(--muted) 80%, var(--surface)); cursor: pointer; transition: color 140ms, background-color 140ms; }
.ami-rating[data-variant="stars"] > .ami-rating__one:first-of-type { padding-inline-start: 0; }
.ami-rating__one > span { position: relative; display: block; width: var(--s); height: var(--s); transition: transform 160ms var(--ease); }
.ami-rating svg { display: block; width: var(--s); height: var(--s); fill: none; stroke: currentColor; stroke-width: 1.2; stroke-linejoin: round; transition: fill 140ms; }
.ami-rating__one[data-on] { color: var(--ink); }
.ami-rating__one[data-on] svg, .ami-rating__fill svg { fill: currentColor; }
.ami-rating__fill { position: absolute; inset-block: 0; inset-inline-start: 0; color: var(--ink); overflow: hidden; }
.ami-rating button.ami-rating__one:focus-visible { outline-offset: 0; }
.ami-rating[data-variant="stars"] > button:hover:enabled > span { transform: scale(1.12); }
.ami-rating > button:active:enabled > span { transform: scale(0.86) !important; }
.ami-rating[data-variant="thumbs"]:not([data-readonly]) { --b: 32px; --s: 16px; gap: 2px; }
.ami-rating[data-variant="thumbs"][data-size="sm"]:not([data-readonly]) { --b: 28px; --s: 14px; }
.ami-rating[data-variant="thumbs"][data-size="lg"]:not([data-readonly]) { --b: 40px; --s: 18px; }
.ami-rating[data-variant="thumbs"] > button { width: var(--b); height: var(--b); padding: 0; }
.ami-rating[data-variant="thumbs"] > button:hover:enabled { background: var(--fill); color: var(--ink); }
.ami-rating [data-thumb="down"] svg { transform: rotate(180deg); }
.ami-rating > :is(button:disabled, span.ami-rating__one) { cursor: default; }
.ami-rating[data-disabled] > .ami-rating__one { opacity: 0.55; }
.ami-rating__field { position: absolute; bottom: 0; left: 50%; width: 1px; height: 1px; padding: 0; border: 0; opacity: 0; pointer-events: none; }
.ami-rating__missing { margin-inline-start: 8px; color: var(--bad); font-size: 12px; }
@media (pointer: coarse) { .ami-rating[data-variant="stars"] > button { min-width: 32px; min-height: 40px; } .ami-rating[data-variant="thumbs"][data-size] { --b: 40px; } }
`;
