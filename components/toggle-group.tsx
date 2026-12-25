"use client";

import * as React from "react";

/*
 * Toggle Group: a row of buttons that each stay on or off, several at once or one that can be
 * cleared. One tab stop, and the arrow keys only move the focus. Self-contained; MIT, amami-ui.
 */

export type ToggleGroupItem = {
  value: string;
  label?: string;
  icon?: React.ReactNode;
  /** Names an icon-only item and shows as its tooltip */
  ariaLabel?: string;
  disabled?: boolean;
};

type Shared = Omit<React.ComponentProps<"div">, "onChange" | "defaultValue" | "children" | "role"> & {
  items: ToggleGroupItem[];
  /** One track with raised pills that scrolls sideways, or separate chips that wrap */
  variant?: "tray" | "buttons";
  size?: "sm" | "md" | "lg";
  disabled?: boolean;
};
export type ToggleGroupProps = Shared & (
  | { type?: "multiple"; value?: string[]; defaultValue?: string[]; onChange?: (value: string[]) => void }
  /** At most one; pressing it again turns it off */
  | { type: "single"; value?: string | null; defaultValue?: string | null; onChange?: (value: string | null) => void }
);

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

const listOf = (value: string[] | string | null | undefined) => (value == null ? [] : Array.isArray(value) ? value : [value]);

export function ToggleGroup({ items, type = "multiple", value, defaultValue, onChange, variant = "tray", size = "md", disabled = false, className, onKeyDown, ...rest }: ToggleGroupProps) {
  const [on, setOn] = useControlled<string[]>(value === undefined ? undefined : listOf(value), listOf(defaultValue), (next) => {
    if (type === "single") (onChange as ((v: string | null) => void) | undefined)?.(next[0] ?? null);
    else (onChange as ((v: string[]) => void) | undefined)?.(next);
  });
  const [last, setLast] = React.useState<string>();
  const open = disabled ? [] : items.filter((it) => !it.disabled);
  const stop = open.find((it) => it.value === last) ?? open.find((it) => on.includes(it.value)) ?? open[0];

  const press = (it: ToggleGroupItem) => {
    const was = on.includes(it.value);
    if (type === "single") setOn(was ? [] : [it.value]);
    else setOn(items.map((x) => x.value).filter((v) => (v === it.value ? !was : on.includes(v))));
  };
  const move = (e: React.KeyboardEvent<HTMLDivElement>) => {
    onKeyDown?.(e);
    if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey) return;
    const buttons = [...e.currentTarget.querySelectorAll<HTMLButtonElement>("button:enabled")];
    const at = buttons.indexOf(e.target as HTMLButtonElement);
    if (at < 0) return;
    const ahead = getComputedStyle(e.currentTarget).direction === "rtl" ? -1 : 1;
    const step = { ArrowRight: ahead, ArrowLeft: -ahead, ArrowDown: 1, ArrowUp: -1 }[e.key];
    const to = e.key === "Home" ? 0 : e.key === "End" ? buttons.length - 1 : step && (at + step + buttons.length) % buttons.length;
    if (to === undefined) return;
    e.preventDefault();
    buttons[to].focus();
  };

  return (
    <div {...rest} role="group" className={cx("ami ami-toggles", className)} data-variant={variant} data-size={size} onKeyDown={move}>
      <Base />
      <style href="ami-toggles-1" precedence="ami">{css}</style>
      {items.map((it) => (
        <button
          key={it.value} type="button" aria-pressed={on.includes(it.value)} aria-label={it.ariaLabel} title={it.ariaLabel ?? it.label} data-square={!it.label || undefined}
          disabled={disabled || it.disabled} tabIndex={it === stop ? 0 : -1} onFocus={() => setLast(it.value)} onClick={() => press(it)}
        >
          {it.icon && <span className="ami-toggles__icon" aria-hidden="true">{it.icon}</span>}
          {it.label && <span className="ami-toggles__label">{it.label}</span>}
        </button>
      ))}
    </div>
  );
}

const css = `
.ami-toggles { --h: 28px; display: flex; gap: 2px; width: fit-content; max-width: 100%; }
.ami-toggles[data-size="sm"] { --h: 24px; }
.ami-toggles[data-size="lg"] { --h: 36px; }
.ami-toggles[data-variant="tray"] { padding: 2px; border-radius: 8px; background: var(--fill); overflow-x: auto; scrollbar-width: none; }
.ami-toggles[data-variant="buttons"] { --h: 32px; flex-wrap: wrap; gap: 6px; }
.ami-toggles[data-variant="buttons"][data-size="sm"] { --h: 28px; }
.ami-toggles[data-variant="buttons"][data-size="lg"] { --h: 40px; }
.ami-toggles > button { position: relative; display: inline-flex; flex: none; align-items: center; justify-content: center; gap: 6px; min-width: var(--h); max-width: 100%; height: var(--h); padding: 0 10px; border: 0; border-radius: 6px; background: none; color: var(--muted); font-weight: 500; white-space: nowrap; cursor: pointer; isolation: isolate; transition: color 160ms, box-shadow 160ms, transform 160ms var(--ease); }
.ami-toggles > button[data-square] { padding: 0; }
.ami-toggles[data-size="lg"] > button:not([data-square]) { padding: 0 14px; }
.ami-toggles > button::before { content: ""; position: absolute; z-index: -1; inset: 0; border: 1px solid var(--line); border-radius: inherit; background: var(--surface); opacity: 0; transform: scale(0.7); transition: opacity 160ms, transform 240ms var(--ease); }
.ami-toggles > button:hover:enabled, .ami-toggles > [aria-pressed="true"] { color: var(--ink); }
.ami-toggles > [aria-pressed="true"]::before { opacity: 1; transform: none; }
.ami-toggles > button:active:enabled { transform: scale(0.97); }
.ami-toggles > button:focus-visible { outline-offset: -2px; }
.ami-toggles[data-variant="buttons"] > button { background: var(--surface); box-shadow: inset 0 0 0 1px var(--line); }
.ami-toggles[data-variant="buttons"] > button:hover:enabled { box-shadow: inset 0 0 0 1px var(--strong); }
.ami-toggles[data-variant="buttons"] > button::before { border-color: var(--ink); background: var(--fill); }
.ami-toggles[data-variant="buttons"] > button:focus-visible { outline-offset: 2px; }
.ami-toggles > button:disabled { opacity: 0.55; cursor: default; }
.ami-toggles__icon { display: flex; }
.ami-toggles__icon > svg { width: 16px; height: 16px; }
.ami-toggles[data-size="sm"] .ami-toggles__icon > svg { width: 14px; height: 14px; }
.ami-toggles__label { min-width: 0; overflow: hidden; text-overflow: ellipsis; }
@media (pointer: coarse) { .ami-toggles, .ami-toggles[data-variant][data-size] { --h: 38px; } .ami-toggles[data-variant][data-size="lg"] { --h: 44px; } }
`;
