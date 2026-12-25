"use client";

import * as React from "react";

/*
 * Color Picker: a swatch button that opens a card with saturation, brightness, hue, optional
 * opacity, a hex field and named presets. Self-contained; MIT, amami-ui.
 */

export type ColorPreset = string | { value: string; label: string };
type ColorProps = {
  /** "#0190fe", or "#0190fecc" with alpha; #rgb and rgb() are read too */
  value?: string;
  defaultValue?: string;
  /** Lowercase hex, on every change, while dragging too */
  onValueChange?: (value: string) => void;
  /** Adds the opacity slider; without it opacity is dropped */
  alpha?: boolean;
  presets?: ColorPreset[];
};
export type ColorPickerPanelProps = ColorProps & Omit<React.ComponentPropsWithRef<"div">, keyof ColorProps | "children" | "onChange">;
export type ColorPickerProps = ColorProps & {
  open?: boolean;
  /** Open on mount, without taking the focus */
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  /** What the color is for; names the button and the card */
  label?: string;
  /** The hex beside the swatch */
  showValue?: boolean;
  size?: "sm" | "md";
  side?: "bottom" | "top";
  align?: "start" | "end";
  /** Sends the hex with a form */
  name?: string;
} & Omit<React.ComponentPropsWithRef<"button">, keyof ColorProps | "children" | "onChange" | "type" | "name">;

/* amami:shared core controlled panel */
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

const panelCss = `
.ami-panel { width: 100%; border: 1px solid var(--line); border-radius: 12px; background: var(--surface); overflow: clip; }
.ami-head { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 12px; min-height: 52px; padding: 9px 10px 9px 16px; border-bottom: 1px solid var(--line); }
.ami-head h3 { min-width: 0; font-size: 14px; font-weight: 600; letter-spacing: -0.02em; overflow-wrap: anywhere; }
.ami-head > span { color: var(--muted); }
.ami-head__end { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin-left: auto; }
.ami-card { min-width: 0; border: 1px solid var(--line); border-radius: 8px; background: var(--surface); }
.ami-chip { display: inline-flex; align-items: center; gap: 5px; max-width: 100%; padding: 1px 7px; border: 1px solid var(--line); border-radius: 4px; background: var(--surface); font-size: 12px; }
.ami-seg { display: inline-flex; gap: 2px; padding: 2px; border-radius: 8px; background: var(--fill); }
.ami-seg button { min-height: 28px; padding: 0 10px; border: 1px solid transparent; border-radius: 6px; background: transparent; color: var(--muted); font-weight: 500; white-space: nowrap; cursor: pointer; }
.ami-seg button:hover { color: var(--ink); }
.ami-seg button:is([aria-pressed="true"], [aria-checked="true"], [aria-selected="true"]) { border-color: var(--line); background: var(--surface); color: var(--ink); }
.ami-input { width: 100%; min-height: 34px; padding: 5px 10px; border: 1px solid var(--line); border-radius: 6px; background: var(--surface); }
.ami-input::placeholder { color: var(--muted); opacity: 1; }
.ami-input:hover { border-color: var(--strong); }
.ami-input[aria-invalid="true"] { border-color: var(--bad); }
.ami-pop { border: 1px solid var(--line); border-radius: 12px; background: var(--surface); color: var(--ink); box-shadow: var(--float); }
.ami-fold { display: grid; grid-template-rows: 0fr; visibility: hidden; transition: grid-template-rows 260ms var(--ease), visibility 260ms; }
.ami-fold > * { min-height: 0; overflow: hidden; }
.ami-fold[data-open] { grid-template-rows: 1fr; visibility: visible; }
.ami-dots { background-image: radial-gradient(var(--strong) 0.8px, transparent 1.1px); background-size: 8px 8px; }
@media (pointer: coarse) { .ami-seg button { min-height: 40px; } .ami-input { min-height: 42px; font-size: 16px; } }
`;

/** Panel, header, card, chip, segmented control, input, popover surface, fold and dots for unused space. */
function PanelStyle() {
  return <style href="ami-panel-2" precedence="ami-base">{panelCss}</style>;
}
/* amami:end */

type Rgba = { r: number; g: number; b: number; a: number };
/** Hue in degrees, the rest from 0 to 1 */
type Hsva = { h: number; s: number; v: number; a: number };
const limit = (n: number, max = 1) => Math.max(0, Math.min(max, n));

/** Reads #rgb, #rrggbb, both with opacity, and rgb(). */
function readColor(text: string): Rgba | null {
  const s = text.trim().toLowerCase();
  const hex = /^#?([0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/.exec(s)?.[1];
  if (hex) {
    const pairs = hex.length < 6 ? [...hex].map((c) => c + c) : hex.match(/../g)!;
    const [r, g, b, a = 255] = pairs.map((p) => parseInt(p, 16));
    return { r, g, b, a: a / 255 };
  }
  const m = /^rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)(?:[\s,/]+([\d.]+)(%?))?\s*\)$/.exec(s);
  if (!m) return null;
  const [r, g, b] = [m[1], m[2], m[3]].map((n) => Math.round(limit(+n, 255)));
  const a = m[4] === undefined ? 1 : limit(+m[4] / (m[5] ? 100 : 1));
  return [r, g, b, a].every(Number.isFinite) ? { r, g, b, a } : null;
}
function toHsva({ r, g, b, a }: Rgba): Hsva {
  const max = Math.max(r, g, b);
  const span = max - Math.min(r, g, b);
  const h = span === 0 ? 0 : max === r ? ((g - b) / span + 6) % 6 : max === g ? (b - r) / span + 2 : (r - g) / span + 4;
  return { h: h * 60, s: max ? span / max : 0, v: max / 255, a };
}
function toHex({ h, s, v, a }: Hsva, alpha: boolean) {
  const part = (n: number) => { const k = (n + h / 60) % 6; return v - v * s * limit(Math.min(k, 4 - k)); };
  const all = [part(5), part(3), part(1), ...(alpha && Math.round(a * 255) < 255 ? [a] : [])];
  return `#${all.map((n) => Math.round(n * 255).toString(16).padStart(2, "0")).join("")}`;
}
const HUES = ["red", "orange", "yellow", "lime", "green", "teal", "cyan", "blue", "blue", "purple", "magenta", "pink"];

/** The hex goes in and out; hue and saturation are remembered where a gray or black has none. */
function useColor({ value, defaultValue = "#0190fe", onValueChange, alpha = false }: ColorProps) {
  const start = () => toHsva(readColor(value ?? defaultValue) ?? { r: 0, g: 0, b: 0, a: 1 });
  const [inner, setInner] = React.useState<Hsva>(start);
  let color = inner;
  if (value !== undefined) {
    const given = start();
    if (toHex(given, alpha) !== toHex(inner, alpha)) color = { ...given, s: given.v ? given.s : inner.s, h: given.v && given.s ? given.h : inner.h };
  }
  const hex = toHex(color, alpha);
  const set = (next: Partial<Hsva>) => {
    const to = { ...color, ...next };
    setInner(to);
    if (toHex(to, alpha) !== hex) onValueChange?.(toHex(to, alpha));
  };
  return { color, hex, alpha, set, reset: () => { if (value === undefined) setInner(start()); } };
}

function Controls({ color, hex, alpha, set, presets = [] }: Omit<ReturnType<typeof useColor>, "reset"> & { presets?: ColorPreset[] }) {
  const { h, s, v, a } = color;
  const [draft, setDraft] = React.useState<string | null>(null);
  const [wrong, setWrong] = React.useState(false);
  const pure = `hsl(${h} 100% 50%)`;
  const solid = toHex(color, false);

  const drag = (e: React.PointerEvent<HTMLElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    set({ s: limit((e.clientX - box.left) / (box.width || 1)), v: 1 - limit((e.clientY - box.top) / (box.height || 1)) });
  };
  const onAreaKey = (e: React.KeyboardEvent) => {
    const step = e.shiftKey ? 0.1 : 0.01;
    const to: Record<string, Partial<Hsva>> = {
      ArrowLeft: { s: limit(s - step) }, ArrowRight: { s: limit(s + step) }, ArrowUp: { v: limit(v + step) }, ArrowDown: { v: limit(v - step) },
      PageUp: { v: limit(v + 0.1) }, PageDown: { v: limit(v - 0.1) }, Home: { s: 0 }, End: { s: 1 },
    };
    if (!to[e.key] || e.metaKey || e.ctrlKey || e.altKey) return;
    e.preventDefault();
    set(to[e.key]);
  };
  /** A native range does single steps, Home and End; this adds the steps of ten. */
  const tens = (now: number, max: number, change: (n: number) => void) => (e: React.KeyboardEvent) => {
    const step = { PageUp: 10, PageDown: -10, ...(e.shiftKey && { ArrowRight: 10, ArrowUp: 10, ArrowLeft: -10, ArrowDown: -10 }) }[e.key];
    if (step === undefined) return;
    e.preventDefault();
    change(limit(now + step, max));
  };
  const setHue = (n: number) => set({ h: n });
  const setAlpha = (n: number) => set({ a: n / 100 });
  const take = (text: string, all: boolean) => {
    const read = readColor(text);
    if (!read || (!all && /^#?[0-9a-f]{0,5}$/i.test(text.trim()))) return false;
    set(toHsva(read));
    return true;
  };
  const type = (text: string) => { setDraft(text); setWrong(false); take(text, false); };

  const swatches = presets.map((p) => (typeof p === "string" ? { value: p, label: p } : p)).flatMap((p) => { const read = readColor(p.value); return read ? [{ label: p.label, hex: toHex(toHsva(read), alpha), read }] : []; });
  const chosen = swatches.findIndex((p) => p.hex === hex);
  const onPresetKey = (e: React.KeyboardEvent<HTMLElement>) => {
    const at = [...e.currentTarget.children].indexOf(e.target as Element);
    const n = swatches.length;
    const to = { ArrowRight: (at + 1) % n, ArrowDown: (at + 1) % n, ArrowLeft: (at + n - 1) % n, ArrowUp: (at + n - 1) % n, Home: 0, End: n - 1 }[e.key];
    if (to === undefined || at < 0) return;
    e.preventDefault();
    set(toHsva(swatches[to].read));
    (e.currentTarget.children[to] as HTMLElement).focus();
  };

  const [hue, percent] = [Math.round(h) % 360, Math.round(a * 100)];
  return (
    <>
      <div
        className="ami-color__area" role="slider" tabIndex={0} data-area="" aria-label="Saturation and brightness" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(s * 100)}
        aria-valuetext={`Saturation ${Math.round(s * 100)}%, brightness ${Math.round(v * 100)}%`}
        style={{ background: `linear-gradient(to top, #000, transparent), linear-gradient(to right, #fff, transparent), ${pure}` }} onKeyDown={onAreaKey}
        onPointerDown={(e) => { if (e.button) return; e.currentTarget.setPointerCapture?.(e.pointerId); drag(e); }}
        onPointerMove={(e) => { if (e.currentTarget.hasPointerCapture?.(e.pointerId)) drag(e); }}
      >
        <i style={{ left: `${s * 100}%`, top: `${100 - v * 100}%`, background: solid }} />
      </div>
      <input
        type="range" dir="ltr" className="ami-color__range" data-hue="" min={0} max={359} value={hue} aria-label="Hue" aria-valuetext={`${hue}°, ${HUES[Math.round(hue / 30) % 12]}`}
        style={{ "--at": pure } as React.CSSProperties} onChange={(e) => setHue(+e.target.value)} onKeyDown={tens(hue, 359, setHue)}
      />
      {alpha && (
        <input
          type="range" dir="ltr" className="ami-color__range" min={0} max={100} value={percent} aria-label="Opacity" aria-valuetext={`${percent}%`}
          style={{ "--at": solid, "--track": `linear-gradient(to right, transparent, ${solid})` } as React.CSSProperties} onChange={(e) => setAlpha(+e.target.value)} onKeyDown={tens(percent, 100, setAlpha)}
        />
      )}
      <div className="ami-color__hex">
        <span className="ami-color__swatch" style={{ "--color": hex } as React.CSSProperties} aria-hidden="true" />
        <input
          type="text" className="ami-input ami-mono" aria-label="Hex" spellCheck={false} autoComplete="off" autoCapitalize="off" value={draft ?? hex} aria-invalid={wrong || undefined}
          onChange={(e) => type(e.target.value)} onFocus={(e) => e.target.select()} onBlur={() => { setDraft(null); setWrong(false); }}
          onKeyDown={(e) => {
            if (e.key !== "Enter" || e.nativeEvent.isComposing || draft === null) return;
            e.preventDefault();
            if (take(draft, true)) setDraft(null); else setWrong(true);
          }}
        />
        {alpha && <span className="ami-color__percent" aria-hidden="true">{percent}%</span>}
      </div>
      {swatches.length > 0 && (
        <div className="ami-color__presets" role="radiogroup" aria-label="Presets" onKeyDown={onPresetKey}>
          {swatches.map((p, i) => (
            <button
              key={i} type="button" role="radio" aria-checked={i === chosen} aria-label={p.label} title={p.label} tabIndex={i === Math.max(0, chosen) ? 0 : -1}
              className="ami-color__swatch" style={{ "--color": p.hex } as React.CSSProperties} onClick={() => set(toHsva(p.read))}
            />
          ))}
        </div>
      )}
    </>
  );
}

/** The card on its own, for a form or a settings page. */
export function ColorPickerPanel({ value, defaultValue, onValueChange, alpha, presets, className, ...rest }: ColorPickerPanelProps) {
  const color = useColor({ value, defaultValue, onValueChange, alpha });
  return (
    <div role="group" aria-label="Color" {...rest} className={cx("ami ami-card ami-color", className)}>
      <Base />
      <PanelStyle />
      <style href="ami-color-1" precedence="ami">{css}</style>
      <div className="ami-color__body"><Controls {...color} presets={presets} /></div>
    </div>
  );
}

/** Stays true for a moment after `open` ends, so the card can leave. */
function useLinger(open: boolean, ms = 140) {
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

/** Lifts the open card into the top layer, beside its button and inside the window. */
function usePlace(button: React.RefObject<HTMLElement | null>, card: React.RefObject<HTMLElement | null>, open: boolean, side: "bottom" | "top", align: "start" | "end") {
  React.useLayoutEffect(() => {
    const [at, el] = [button.current, card.current];
    if (!open || !at || !el) return;
    // Set here and not in the markup, so it also shows where popovers are unknown
    if (typeof el.showPopover === "function") { el.popover = "manual"; if (!el.matches(":popover-open")) el.showPopover(); }
    let up = side === "top";
    const place = () => {
      const r = at.getBoundingClientRect();
      const { clientWidth, clientHeight } = document.documentElement;
      const [w, h, over, under] = [el.offsetWidth, el.offsetHeight, r.top - 14, clientHeight - r.bottom - 14];
      // Changes sides only when it has to
      if ((up ? over : under) < h && (up ? under > over : over > under)) up = !up;
      let end = (align === "end") !== (getComputedStyle(at).direction === "rtl");
      if (end ? r.right - w < 8 : r.left + w > clientWidth - 8) end = !end;
      el.style.left = `${Math.max(8, Math.min(clientWidth - w - 8, end ? r.right - w : r.left))}px`;
      el.style.top = `${Math.max(8, Math.min(clientHeight - h - 8, up ? r.top - h - 6 : r.bottom + 6))}px`;
      el.style.transformOrigin = `${end ? "right" : "left"} ${up ? "bottom" : "top"}`;
    };
    place();
    window.addEventListener("scroll", place, true);
    window.addEventListener("resize", place);
    return () => { window.removeEventListener("scroll", place, true); window.removeEventListener("resize", place); };
  }, [button, card, open, side, align]);
}

export function ColorPicker({
  value, defaultValue, onValueChange, alpha, presets, open, defaultOpen = false, onOpenChange, label = "Color", showValue = true, size = "md", side = "bottom", align = "start",
  name, disabled = false, className, ref, id: ownId, form, onClick, onKeyDown, "aria-label": named, ...rest
}: ColorPickerProps) {
  const auto = React.useId();
  const id = ownId ?? auto;
  const button = React.useRef<HTMLButtonElement>(null);
  const card = React.useRef<HTMLDivElement>(null);
  React.useImperativeHandle(ref, () => button.current!, []);
  const { reset, ...color } = useColor({ value, defaultValue, onValueChange, alpha });
  const [isOpen, setOpen] = useControlled(open, defaultOpen, onOpenChange);
  const shown = isOpen && !disabled;
  const leaving = useLinger(shown);
  usePlace(button, card, shown, side, align);

  const live = React.useRef({ setOpen, reset });
  React.useEffect(() => { live.current = { setOpen, reset }; });
  React.useEffect(() => {
    if (!shown) return;
    const outside = (e: Event) => { const n = e.target as Node; if (!card.current?.contains(n) && !button.current?.contains(n)) live.current.setOpen(false); };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("focusin", outside);
    return () => { document.removeEventListener("pointerdown", outside); document.removeEventListener("focusin", outside); };
  }, [shown]);
  React.useEffect(() => {
    const onReset = (e: Event) => { if (e.target === button.current?.form && !e.defaultPrevented) live.current.reset(); };
    document.addEventListener("reset", onReset);
    return () => document.removeEventListener("reset", onReset);
  }, []);
  const wantFocus = React.useRef(false);
  React.useLayoutEffect(() => {
    if (!shown || !wantFocus.current) return;
    wantFocus.current = false;
    card.current?.querySelector<HTMLElement>("[data-area]")?.focus({ preventScroll: true });
  });
  const close = () => { button.current?.focus(); setOpen(false); };

  return (
    <span className={cx("ami ami-color ami-color--button", className)} data-size={size}>
      <Base />
      <PanelStyle />
      <style href="ami-color-1" precedence="ami">{css}</style>
      <button
        {...rest} ref={button} id={id} form={form} type="button" className="ami-btn" disabled={disabled} data-square={!showValue || undefined} aria-label={`${named ?? label}: ${color.hex}`}
        aria-haspopup="dialog" aria-expanded={shown} aria-controls={shown ? `${id}-card` : undefined}
        onClick={(e) => { onClick?.(e); if (e.defaultPrevented) return; if (shown) close(); else { wantFocus.current = true; setOpen(true); } }}
        onKeyDown={(e) => { onKeyDown?.(e); if (e.key === "Escape" && shown && !e.defaultPrevented) { e.preventDefault(); e.stopPropagation(); close(); } }}
      >
        <span className="ami-color__swatch" style={{ "--color": color.hex } as React.CSSProperties} />
        {showValue && <span className="ami-mono">{color.hex}</span>}
      </button>
      {name && <input type="hidden" name={name} form={form} value={color.hex} disabled={disabled} />}
      {(shown || leaving) && (
        <div
          ref={card} id={`${id}-card`} role="dialog" aria-label={named ?? label} className="ami-pop ami-color__card" data-leaving={leaving || undefined} inert={leaving}
          onKeyDown={(e) => { if (e.key === "Escape" || (e.key === "Tab" && e.shiftKey && (e.target as HTMLElement).dataset.area !== undefined)) { e.preventDefault(); e.stopPropagation(); close(); } }}
        >
          <div className="ami-color__body"><Controls {...color} presets={presets} /></div>
        </div>
      )}
    </span>
  );
}

const css = `
.ami-color { width: 264px; max-width: 100%; --thumb: 16px; }
.ami-color--button { display: inline-flex; width: auto; vertical-align: middle; }
.ami-color > .ami-btn { gap: 8px; padding: 0 10px 0 7px; font-weight: 400; }
.ami-color[data-size="sm"] > .ami-btn { min-height: 28px; padding: 0 8px 0 6px; font-size: 13px; }
.ami-color > .ami-btn[data-square] { width: 32px; padding: 0; }
.ami-color[data-size="sm"] > .ami-btn[data-square] { width: 28px; }
.ami-color > .ami-btn[aria-expanded="true"] { border-color: var(--muted); }
.ami-color__swatch { flex: none; display: block; width: 18px; height: 18px; border: 0; border-radius: 4px; background: linear-gradient(var(--color), var(--color)), repeating-conic-gradient(var(--strong) 0 25%, var(--surface) 0 50%) 0 0 / 8px 8px; box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--ink) 16%, transparent); }
.ami-color__card { position: fixed; inset: auto; z-index: 50; width: 264px; max-width: calc(100vw - 16px); max-height: calc(100dvh - 16px); margin: 0; padding: 0; overflow: auto; animation: ami-color-open 180ms var(--ease) backwards; }
.ami-color__card[data-leaving] { animation: ami-color-close 140ms ease-in forwards; }
@keyframes ami-color-open { from { opacity: 0; transform: scale(0.94); } }
@keyframes ami-color-close { to { opacity: 0; transform: scale(0.96); } }
.ami-color__body { display: grid; gap: 12px; padding: 12px; }
.ami-color__area { position: relative; height: 150px; border-radius: 6px; cursor: crosshair; touch-action: none; }
.ami-color__area:focus-visible { outline-offset: 2px; }
.ami-color__area > i { position: absolute; width: var(--thumb); height: var(--thumb); margin: calc(var(--thumb) / -2); border: 2px solid #fff; border-radius: 50%; box-shadow: 0 0 0 1px rgb(0 0 0 / 0.35); pointer-events: none; }
.ami-color__range { appearance: none; display: block; width: 100%; height: var(--thumb); margin: 0; border-radius: 8px; background: none; cursor: pointer; touch-action: none; }
.ami-color__range::-webkit-slider-runnable-track { height: 10px; border-radius: 5px; background: var(--track), repeating-conic-gradient(var(--strong) 0 25%, var(--surface) 0 50%) 0 0 / 8px 8px; }
.ami-color__range::-moz-range-track { height: 10px; border-radius: 5px; background: var(--track), repeating-conic-gradient(var(--strong) 0 25%, var(--surface) 0 50%) 0 0 / 8px 8px; }
.ami-color__range[data-hue] { --track: linear-gradient(to right, #f00, #ff0 17%, #0f0 33%, #0ff 50%, #00f 67%, #f0f 83%, #f00); }
.ami-color__range::-webkit-slider-thumb { appearance: none; width: var(--thumb); height: var(--thumb); margin-top: calc((10px - var(--thumb)) / 2); border: 2px solid #fff; border-radius: 50%; background: var(--at); box-shadow: 0 0 0 1px rgb(0 0 0 / 0.35); }
.ami-color__range::-moz-range-thumb { box-sizing: border-box; width: var(--thumb); height: var(--thumb); border: 2px solid #fff; border-radius: 50%; background: var(--at); box-shadow: 0 0 0 1px rgb(0 0 0 / 0.35); }
.ami-color__hex { display: flex; align-items: center; gap: 8px; }
.ami-color__hex > .ami-color__swatch { width: 32px; height: 32px; border-radius: 6px; }
.ami-color__hex > .ami-input { flex: 1; min-width: 0; min-height: 32px; }
.ami-color__hex > .ami-input:focus-visible { border-color: var(--ink); outline: none; }
.ami-color__hex > .ami-input[aria-invalid="true"] { border-color: var(--bad); }
.ami-color__percent { min-width: 40px; color: var(--muted); text-align: right; }
.ami-color__presets { display: flex; flex-wrap: wrap; gap: 8px; padding-top: 12px; border-top: 1px solid var(--line); }
.ami-color__presets > button { width: 22px; height: 22px; padding: 0; border-radius: 50%; cursor: pointer; transition: transform 160ms var(--ease); }
.ami-color__presets > button:hover { transform: scale(1.14); }
.ami-color__presets > [aria-checked="true"] { box-shadow: 0 0 0 2px var(--surface), 0 0 0 3.5px var(--ink); }
.ami-color__presets > button:focus-visible { outline-offset: 4px; }
@media (pointer: coarse) {
  .ami-color { --thumb: 24px; } .ami-color__area { height: 180px; } .ami-color__presets { gap: 12px; } .ami-color__presets > button { width: 32px; height: 32px; }
  .ami-color > .ami-btn, .ami-color[data-size="sm"] > .ami-btn { min-height: 40px; } .ami-color > .ami-btn[data-square] { width: 40px !important; } .ami-color__hex > .ami-input { min-height: 40px; font-size: 16px; }
}
`;
