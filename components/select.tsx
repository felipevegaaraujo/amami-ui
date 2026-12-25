"use client";

import * as React from "react";

/*
 * Select: pick one option from a list that opens in the top layer, above or below the field. Works
 * with the keyboard, type-ahead and forms like the native one. Self-contained; MIT, amami-ui.
 */

export type SelectOption = {
  value: string;
  label: string;
  description?: string;
  icon?: React.ReactNode;
  disabled?: boolean;
};

export type SelectProps = Omit<React.ComponentProps<"button">, "value" | "defaultValue" | "onChange" | "children" | "type" | "role"> & {
  options: SelectOption[];
  /** null shows the placeholder */
  value?: string | null;
  defaultValue?: string | null;
  onChange?: (value: string, option: SelectOption) => void;
  placeholder?: string;
  label?: React.ReactNode;
  hint?: React.ReactNode;
  /** Marks the field invalid and shows the message where the hint was */
  error?: React.ReactNode;
  /** Adds "Optional" next to the label */
  optional?: boolean;
  size?: "sm" | "md" | "lg";
  /** Sends the value with a form */
  name?: string;
  /** With `name`, a form can't be sent while nothing is chosen */
  required?: boolean;
  requiredMessage?: string;
};

/* amami:shared core icon motion */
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

function Frame({ id, label, hint, error, optional, required, counter, className, style, onLabel, children }: {
  id: string; label?: React.ReactNode; hint?: React.ReactNode; error?: React.ReactNode; optional?: boolean; required?: boolean; counter?: React.ReactNode;
  className?: string; style?: React.CSSProperties; onLabel?: (e: React.MouseEvent) => void; children: React.ReactNode;
}) {
  return (
    <div className={cx("ami ami-select", className)} style={style}>
      <Base />
      <style href="ami-select-1" precedence="ami">{css}</style>
      {label && (
        <label id={`${id}-label`} htmlFor={id} className="ami-select__label" onClick={onLabel}>
          <span>{label}{required && <span aria-hidden="true"> *</span>}</span>{optional && <small> Optional</small>}
        </label>
      )}
      {children}
      <div className="ami-select__below">
        <div>
          {hint && !error && <p id={`${id}-hint`}>{hint}</p>}
          <div aria-live="polite">{error && error !== true && <p id={`${id}-error`} className="ami-select__error" data-new={!hint || undefined}><span dir="auto">{error}</span></p>}</div>
        </div>
        {counter}
      </div>
    </div>
  );
}

/** Stays true for a moment after `open` ends, so the list can leave. */
function useLeaving(open: boolean, ms = 130) {
  const [leaving, setLeaving] = React.useState(false);
  const was = React.useRef(open);
  React.useLayoutEffect(() => {
    if (was.current === open) return;
    was.current = open;
    setLeaving(!open && !!window.matchMedia && !window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  }, [open]);
  React.useEffect(() => {
    if (!leaving) return;
    const timer = setTimeout(() => setLeaving(false), ms);
    return () => clearTimeout(timer);
  }, [leaving, ms]);
  return leaving && !open;
}

export function Select({
  options, value, defaultValue = null, onChange, placeholder = "Choose…", label, hint, error, optional, size = "md", name, required, requiredMessage = "Choose an option.",
  className, style, id: ownId, disabled, form, onKeyDown, onBlur, onClick, ref, ...rest
}: SelectProps) {
  const madeId = React.useId();
  const id = ownId ?? madeId;
  const button = React.useRef<HTMLButtonElement>(null);
  const list = React.useRef<HTMLDivElement>(null);
  const glow = React.useRef<HTMLElement>(null);
  const field = React.useRef<HTMLInputElement>(null);
  React.useImperativeHandle(ref, () => button.current!);
  const [inner, setInner] = React.useState(defaultValue);
  const [open, setOpen] = React.useState(false);
  const [at, setAt] = React.useState(-1);
  const [missing, setMissing] = React.useState(false);
  const leaving = useLeaving(open);
  const picked = value === undefined ? inner : value;
  const chosen = options.findIndex((o) => o.value === picked);
  const option = options[chosen];
  const message = error || (missing && requiredMessage);
  const invalid = !!message || rest["aria-invalid"] === true || rest["aria-invalid"] === "true";
  const usable = (i: number) => !!options[i] && !options[i].disabled;
  /** The nearest option that can be picked, from `i` in direction `step`; -1 when there is none */
  const near = (i: number, step: 1 | -1) => { for (let k = i; k >= 0 && k < options.length; k += step) if (usable(k)) return k; return -1; };

  const show = (to = usable(chosen) ? chosen : near(0, 1)) => {
    if (disabled) return;
    button.current?.focus();
    setAt(to);
    setOpen(true);
  };
  const pick = (i: number) => {
    if (!usable(i)) return;
    setOpen(false);
    setMissing(false);
    if (i === chosen) return;
    if (value === undefined) setInner(options[i].value);
    onChange?.(options[i].value, options[i]);
  };

  // Under the field, or above it when there is more room there
  React.useLayoutEffect(() => {
    const pop = list.current;
    if (!open || !pop) return;
    pop.showPopover?.();
    const place = () => {
      const box = button.current?.getBoundingClientRect();
      if (!box) return;
      const below = innerHeight - box.bottom - 12;
      const above = box.top - 12;
      const up = below < Math.min(pop.scrollHeight + 2, 320) && above > below;
      pop.dataset.side = up ? "top" : "bottom";
      pop.style.maxHeight = `${Math.max(80, Math.min(320, up ? above : below))}px`;
      pop.style.minWidth = `${box.width}px`;
      pop.style.maxWidth = `${Math.min(innerWidth - 16, Math.max(box.width, 320))}px`;
      pop.style.top = up ? "auto" : `${box.bottom + 4}px`;
      pop.style.bottom = up ? `${innerHeight - box.top + 4}px` : "auto";
      pop.style.left = `${Math.max(8, Math.min(box.left, innerWidth - pop.offsetWidth - 8))}px`;
    };
    place();
    const onScroll = (e: Event) => { if (e.target !== pop) place(); };
    const outside = (e: Event) => { if (!pop.contains(e.target as Node) && !button.current?.contains(e.target as Node)) setOpen(false); };
    addEventListener("scroll", onScroll, true);
    addEventListener("resize", place);
    document.addEventListener("pointerdown", outside);
    return () => { removeEventListener("scroll", onScroll, true); removeEventListener("resize", place); document.removeEventListener("pointerdown", outside); };
  }, [open]);

  // One highlight glides between the rows; the first time it is simply there
  const moved = React.useRef(false);
  const byKey = React.useRef(true);
  React.useLayoutEffect(() => {
    const pop = list.current;
    const mark = glow.current;
    if (!open || !pop || !mark) { moved.current = false; return; }
    const row = pop.querySelectorAll<HTMLElement>('[role="option"]')[at];
    mark.hidden = !row;
    if (!row) return;
    mark.dataset.glide = `${moved.current}`;
    moved.current = true;
    mark.style.transform = `translateY(${row.offsetTop}px)`;
    mark.style.height = `${row.offsetHeight}px`;
    if (!byKey.current) return;
    if (row.offsetTop < pop.scrollTop + 4) pop.scrollTop = row.offsetTop - 4;
    else if (row.offsetTop + row.offsetHeight > pop.scrollTop + pop.clientHeight - 4) pop.scrollTop = row.offsetTop + row.offsetHeight - pop.clientHeight + 4;
  }, [open, at]);

  React.useEffect(() => {
    const owner = field.current?.form;
    if (!owner) return;
    const reset = () => { setInner(defaultValue); setMissing(false); };
    owner.addEventListener("reset", reset);
    return () => owner.removeEventListener("reset", reset);
  }, [defaultValue, name, form]);

  const typing = React.useRef({ text: "", time: 0 });
  const key = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    onKeyDown?.(e);
    if (e.defaultPrevented || e.ctrlKey || e.metaKey) return;
    byKey.current = true;
    const fresh = Date.now() - typing.current.time > 700;
    const plain = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
    const letter = e.key.length === 1 && !e.altKey && (e.key !== " " || (!fresh && typing.current.text !== ""));
    if (letter) {
      const typed = (fresh ? "" : typing.current.text) + plain(e.key);
      typing.current = { text: typed, time: Date.now() };
      // The same letter again walks through the options that start with it
      const same = [...typed].every((c) => c === typed[0]);
      const find = same ? typed[0] : typed;
      const from = (open ? at : chosen) + (same ? 1 : 0);
      const hit = options.map((_, i) => (Math.max(0, from) + i) % options.length).find((i) => usable(i) && plain(options[i].label).startsWith(find));
      if (hit !== undefined) { if (open) setAt(hit); else show(hit); }
    } else if (!open) {
      if (!["ArrowDown", "ArrowUp", "Enter", " ", "Home", "End"].includes(e.key)) return;
      if (e.key === "Home") show(near(0, 1));
      else if (e.key === "End") show(near(options.length - 1, -1));
      else show();
    } else if (e.key === "Escape") {
      e.stopPropagation();
      setOpen(false);
    } else if (e.key === "Tab") {
      setOpen(false);
      return;
    } else if (e.key === "Enter" || e.key === " ") {
      if (at < 0) setOpen(false);
      else pick(at);
    } else {
      const to = { ArrowDown: near(at + 1, 1), ArrowUp: near(at - 1, -1), Home: near(0, 1), End: near(options.length - 1, -1) }[e.key];
      if (to === undefined) return;
      if (to >= 0) setAt(to);
    }
    e.preventDefault();
  };

  const about = [rest["aria-describedby"], message && message !== true ? `${id}-error` : hint && !message && `${id}-hint`].filter(Boolean).join(" ");
  const names = rest["aria-labelledby"] ?? (label ? `${id}-label` : undefined);
  return (
    <Frame {...{ id, label, hint, optional, required, className, style }} error={message} onLabel={(e) => { e.preventDefault(); button.current?.focus(); }}>
      <MotionStyle />
      <div className="ami-select__wrap">
        <button
          {...rest} ref={button} id={id} type="button" role="combobox" className="ami-select__box" data-size={size} data-invalid={invalid || undefined} data-empty={!option || undefined} disabled={disabled}
          aria-haspopup="listbox" aria-expanded={open} aria-controls={open ? `${id}-list` : undefined} aria-activedescendant={open && at >= 0 ? `${id}-${at}` : undefined}
          aria-labelledby={names} aria-invalid={invalid || undefined} aria-describedby={about || undefined} aria-required={required || rest["aria-required"]}
          onClick={(e) => { onClick?.(e); if (e.defaultPrevented) return; byKey.current = true; if (open) setOpen(false); else show(); }} onKeyDown={key}
          onBlur={(e) => { onBlur?.(e); setOpen(false); }}
        >
          {option?.icon && <span className="ami-select__icon" aria-hidden="true">{option.icon}</span>}
          <span className="ami-select__value" title={option?.label}>{option?.label ?? placeholder}</span>
          <Icon name="down" size={14} />
        </button>
        {name && (
          <input
            ref={field} className="ami-select__field" form={form} name={name} value={option?.value ?? ""} required={required} disabled={disabled} readOnly={!required} onChange={() => {}} tabIndex={-1} aria-hidden="true"
            onInvalid={(e) => {
              // The browser would point its message at a field nobody sees
              e.preventDefault();
              setMissing(true);
              const all = [...(e.currentTarget.form?.elements ?? [])] as HTMLInputElement[];
            if (all.find((el) => el.willValidate && !el.validity.valid) === e.currentTarget) button.current?.focus();
            }}
          />
        )}
      </div>
      {(open || leaving) && (
        <div
          ref={list} id={`${id}-list`} popover="manual" role="listbox" aria-labelledby={names} aria-label={names ? undefined : rest["aria-label"] ?? placeholder} className="ami-pop ami-select__list"
          data-leaving={leaving || undefined} aria-hidden={leaving || undefined} tabIndex={-1} onMouseDown={(e) => e.preventDefault()}
        >
          <i ref={glow} aria-hidden="true" />
          {options.map((o, i) => (
            <div
              key={o.value} id={`${id}-${i}`} role="option" aria-selected={i === chosen} aria-disabled={o.disabled || undefined}
              onPointerMove={() => { if (i !== at && usable(i)) { byKey.current = false; setAt(i); } }} onClick={() => pick(i)}
            >
              {o.icon && <span className="ami-select__icon" aria-hidden="true">{o.icon}</span>}
              <span className="ami-select__text">{o.label}{o.description && <small>{o.description}</small>}</span>
              {i === chosen && <svg viewBox="0 0 16 16" aria-hidden="true"><path className="ami-draw" d="M3 8.5 6.5 12 13 4.5" pathLength={1} /></svg>}
            </div>
          ))}
          {!options.length && <div role="option" aria-selected={false} aria-disabled="true">Nothing to choose from yet.</div>}
        </div>
      )}
    </Frame>
  );
}

const css = `
.ami-select { width: 100%; min-width: 0; }
.ami-select__label { display: flex; align-items: baseline; justify-content: space-between; gap: 8px; margin-bottom: 6px; font-weight: 500; line-height: 20px; }
.ami-select__label > span { min-width: 0; overflow-wrap: anywhere; }
.ami-select__label :is(small, [aria-hidden]) { color: var(--muted); font-size: 12px; font-weight: 400; line-height: 1; }
.ami-select__box { position: relative; display: flex; align-items: center; min-height: 34px; border: 1px solid var(--line); border-radius: 6px; background: var(--surface); transition: border-color 160ms, box-shadow 160ms; }
.ami-select__box[data-size="sm"] { min-height: 28px; }
.ami-select__box[data-size="lg"] { min-height: 40px; }
.ami-select__box:hover { border-color: var(--strong); }
.ami-select__box:is(:focus-visible, [aria-expanded="true"]) { border-color: var(--ink); box-shadow: inset 0 0 0 1px var(--ink); }
.ami-select__box[data-invalid] { border-color: var(--bad); animation: ami-select-nudge 280ms ease-out; }
.ami-select__box[data-invalid]:is(:focus-visible, [aria-expanded="true"]) { border-color: var(--bad); box-shadow: inset 0 0 0 1px var(--bad); }
.ami-select__below { display: flex; justify-content: space-between; gap: 12px; color: var(--muted); font-size: 12px; line-height: 16px; }
.ami-select__below > div { min-width: 0; overflow-wrap: anywhere; }
.ami-select__below p, .ami-select__below > span { padding-top: 6px; }
.ami-select__error { color: var(--bad); animation: ami-select-message 260ms var(--ease); }
.ami-select__error[data-new] { display: grid; animation-name: ami-select-open; }
.ami-select__error > span { display: block; min-height: 0; overflow: hidden; }
@keyframes ami-select-nudge { 25% { transform: translateX(-3px); } 60% { transform: translateX(2px); } }
@keyframes ami-select-message { from { opacity: 0; filter: blur(4px); transform: translateY(-4px); } }
@keyframes ami-select-open { from { grid-template-rows: 0fr; padding-top: 0; opacity: 0; filter: blur(4px); } }
.ami-select__wrap { position: relative; }
.ami-select button.ami-select__box { width: 100%; gap: 8px; padding: 0 10px; text-align: start; cursor: pointer; }
.ami-select button.ami-select__box:focus-visible { outline: none; }
.ami-select__box[data-empty] { color: var(--muted); }
.ami-select__box:disabled { background: var(--fill); color: var(--muted); cursor: default !important; }
.ami-select__box:disabled:hover { border-color: var(--line); }
.ami-select__value { flex: 1; min-width: 0; overflow: hidden; line-height: 20px; text-overflow: ellipsis; white-space: nowrap; }
.ami-select__box > .ami-icon { color: var(--muted); transition: transform 220ms var(--ease); }
.ami-select__box[aria-expanded="true"] > .ami-icon { transform: rotate(180deg); }
.ami-select__icon { display: flex; flex: none; color: var(--ink); }
.ami-select__icon > :is(svg, img) { width: 16px; height: 16px; }
.ami-select__field { position: absolute; bottom: 0; left: 50%; width: 1px; height: 1px; padding: 0; border: 0; opacity: 0; pointer-events: none; }
.ami-select > .ami-select__list { position: fixed; z-index: 50; inset: auto; width: max-content; margin: 0; padding: 4px; border: 1px solid var(--line); border-radius: 8px; background: var(--surface); color: var(--ink); box-shadow: var(--float); overflow-y: auto; overscroll-behavior: contain; transform-origin: top; animation: ami-select-in 180ms var(--ease); }
.ami-select > .ami-select__list[data-side="top"] { transform-origin: bottom; }
.ami-select > .ami-select__list[data-leaving] { animation: ami-select-out 130ms ease-in forwards; pointer-events: none; }
@keyframes ami-select-in { from { opacity: 0; transform: scaleY(0.94); } }
@keyframes ami-select-out { to { opacity: 0; transform: scaleY(0.97); } }
.ami-select__list > i { position: absolute; top: 0; right: 4px; left: 4px; border-radius: 5px; background: var(--fill); }
.ami-select__list > i[data-glide="true"] { transition: transform 180ms var(--ease), height 180ms var(--ease); }
.ami-select__list > [role="option"] { position: relative; display: flex; align-items: center; gap: 8px; min-height: 32px; padding: 6px 8px; line-height: 20px; cursor: pointer; }
.ami-select__list > [aria-disabled] { color: var(--muted); cursor: default; }
.ami-select__text { flex: 1; min-width: 0; overflow-wrap: anywhere; }
.ami-select__text > small { display: block; color: var(--muted); font-size: 12px; line-height: 16px; }
.ami-select__list [role="option"] > svg { flex: none; width: 16px; height: 16px; fill: none; stroke: currentColor; stroke-width: 1.4; stroke-linecap: round; stroke-linejoin: round; }
.ami-select__list .ami-draw { animation-duration: 360ms; animation-delay: 80ms; }
@media (pointer: coarse) { .ami-select .ami-select__box { min-height: 42px; font-size: 16px; } .ami-select__list > [role="option"] { min-height: 44px; font-size: 16px; } }
`;
