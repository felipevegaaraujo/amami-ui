"use client";

import * as React from "react";

/*
 * Stepper Form: one short step at a time, with the way so far on top, checks before moving on
 * and a review at the end. Comes with its own fields. Self-contained; MIT, amami-ui.
 */

export type StepErrors = Record<string, string | undefined>;
export type StepContext<V> = {
  values: V;
  setValues: (part: Partial<V>) => void;
  errors: StepErrors;
  /** By id or index; later steps only once they were reached */
  goTo: (step: string | number) => void;
  next: () => void;
};
export type Step<V> = {
  id: string;
  title: string;
  heading?: string;
  description?: string;
  render: (ctx: StepContext<V>) => React.ReactNode;
  /** Messages by field name; no message means the field is fine */
  validate?: (values: V) => StepErrors;
};

export type StepperFormProps<V> = {
  steps: Step<V>[];
  initialValues: V;
  /** Runs on the last step. What it throws is shown next to the button. */
  onComplete?: (values: V) => void | Promise<void>;
  initialStep?: number;
  step?: number;
  onStepChange?: (step: number) => void;
  submitLabel?: string;
  submittingLabel?: string;
  /** Takes the place of the steps once done */
  success?: (values: V, reset: () => void) => React.ReactNode;
  className?: string;
};

export type StepperFieldProps = { name: string; label: string; hint?: string; optional?: boolean; children: React.ReactNode };
export type StepperInputProps = Omit<React.ComponentProps<"input">, "prefix"> & { /** Fixed text before the value */ prefix?: string };
export type StepperTagsProps = {
  value: string[];
  onChange: (value: string[]) => void;
  /** The message for an entry that can't be added; checks for an email address when left out */
  validate?: (entry: string) => string | undefined;
  max?: number;
  placeholder?: string;
};
export type StepperChoice = { value: string; title: string; aside?: string; description?: string; badge?: string };
export type StepperChoicesProps = { value: string; onChange: (value: string) => void; options: StepperChoice[]; label: string };
export type StepperReviewProps = { rows: { label: string; value: React.ReactNode; step?: string }[]; onEdit?: (step: string) => void };

/* amami:shared core controlled width motion morph panel icon */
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

/** The element's width in px; 0 until it is measured. */
function useWidth(ref: React.RefObject<HTMLElement | null>) {
  const [width, setWidth] = React.useState(0);
  React.useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    setWidth(el.clientWidth);
    if (typeof ResizeObserver === "undefined") return;
    const watch = new ResizeObserver(() => setWidth(el.clientWidth));
    watch.observe(el);
    return () => watch.disconnect();
  }, [ref]);
  return width;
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

/** Grows and shrinks the element smoothly when its content changes height. */
function useMorph(ref: React.RefObject<HTMLElement | null>, ms = 300) {
  const last = React.useRef<{ height: number; width: number } | null>(null);
  const running = React.useRef<Animation | null>(null);
  React.useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const seen = running.current?.playState === "running" ? el.offsetHeight : last.current?.height;
    running.current?.cancel();
    const next = { height: el.offsetHeight, width: el.offsetWidth };
    const still = !window.matchMedia || window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!still && seen !== undefined && last.current?.width === next.width && Math.abs(seen - next.height) > 1 && el.animate) {
      running.current = el.animate(
        [{ height: `${seen}px`, overflow: "clip" }, { height: `${next.height}px`, overflow: "clip" }],
        { duration: ms, easing: "cubic-bezier(0.2, 0.8, 0.2, 1)" },
      );
    }
    last.current = next;
  });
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

const isQuiet = () => !window.matchMedia || window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const FormContext = React.createContext<{ errors: StepErrors; shakes: number }>({ errors: {}, shakes: 0 });
const FieldContext = React.createContext<{ id: string; invalid: boolean; about?: string; optional?: boolean } | null>(null);

const clean = (errors: StepErrors | undefined): StepErrors => Object.fromEntries(Object.entries(errors ?? {}).filter(([, message]) => message));

export function StepperForm<V extends object>({
  steps, initialValues, onComplete, initialStep = 0, step, onStepChange, submitLabel = "Finish", submittingLabel = "Creating…", success, className,
}: StepperFormProps<V>) {
  const id = React.useId();
  const body = React.useRef<HTMLDivElement>(null);
  const button = React.useRef<HTMLButtonElement>(null);
  const [values, setAll] = React.useState(initialValues);
  const [held, setHeld] = useControlled(step, initialStep, onStepChange);
  const at = Math.max(0, Math.min(steps.length - 1, Number.isFinite(held) ? Math.floor(held) : 0));
  const [reached, setReached] = React.useState(at);
  /** Steps where Continue found something, so their messages now follow every key */
  const [tried, setTried] = React.useState<string[]>([]);
  const [shakes, setShakes] = React.useState(0);
  const [old, setOld] = React.useState<{ index: number; way: number } | null>(null);
  const [way, setWay] = React.useState(0);
  const [state, setState] = React.useState<"open" | "busy" | "done">("open");
  const [failure, setFailure] = React.useState("");
  const lock = React.useRef(false);
  const current = steps[at];
  const wrong = clean(current?.validate?.(values));
  const errors = current && tried.includes(current.id) ? wrong : {};
  const lastStep = at === steps.length - 1;
  const label = state === "busy" ? submittingLabel : lastStep ? submitLabel : "Continue";
  useMorph(body, 320);

  const before = React.useRef({ at, state });
  React.useLayoutEffect(() => {
    const was = before.current;
    before.current = { at, state };
    if (was.at === at && (was.state === "done") === (state === "done")) return;
    if (was.at !== at) {
      setReached((r) => Math.max(r, at));
      setWay(Math.sign(at - was.at));
      if (!isQuiet() && state !== "done" && was.state !== "done") setOld({ index: was.at, way: Math.sign(at - was.at) });
    }
    const now = body.current?.querySelector<HTMLElement>("[data-now]");
    (now?.querySelector<HTMLElement>("input:checked, input:not([type='radio']), select, textarea") ?? now?.querySelector<HTMLElement>("[tabindex='-1']"))?.focus({ preventScroll: true });
  }, [at, state]);
  React.useEffect(() => {
    if (!old) return;
    const timer = setTimeout(() => setOld(null), 200);
    return () => clearTimeout(timer);
  }, [old]);
  React.useEffect(() => {
    if (shakes) body.current?.querySelector<HTMLElement>("[data-now] [aria-invalid='true']")?.focus();
  }, [shakes]);

  // The button glides to the width of its new words
  const width = React.useRef(0);
  React.useLayoutEffect(() => {
    const el = button.current;
    if (!el) { width.current = 0; return; }
    const next = el.offsetWidth;
    if (width.current && width.current !== next && !isQuiet() && el.animate) el.animate([{ width: `${width.current}px`, minWidth: 0 }, { width: `${next}px`, minWidth: 0 }], { duration: 240, easing: "cubic-bezier(0.2, 0.8, 0.2, 1)" });
    width.current = next;
  }, [label, state]);

  const goTo = (to: string | number) => {
    const index = typeof to === "number" ? to : steps.findIndex((s) => s.id === to);
    if (state === "open" && steps[index] && index !== at && index <= Math.max(at, reached)) { setFailure(""); setHeld(index); }
  };
  const reset = () => { setAll(initialValues); setTried([]); setReached(0); setFailure(""); setOld(null); setState("open"); setHeld(0); };
  const next = async () => {
    if (!current || lock.current) return;
    if (Object.keys(wrong).length) {
      setTried((t) => (t.includes(current.id) ? t : [...t, current.id]));
      setShakes((n) => n + 1);
      return;
    }
    setFailure("");
    if (!lastStep) return setHeld(at + 1);
    lock.current = true;
    setState("busy");
    try {
      await onComplete?.(values);
      setState("done");
    } catch (e) {
      setFailure((e instanceof Error ? e.message : typeof e === "string" ? e : "") || "That didn't work. Try again.");
      setState("open");
    } finally { lock.current = false; }
  };
  const context = (e: StepErrors): StepContext<V> => ({ values, setValues: (part) => { setFailure(""); setAll((v) => ({ ...v, ...part })); }, errors: e, goTo, next });
  const page = (s: Step<V>, e: StepErrors) => (
    <FormContext value={{ errors: e, shakes }}>
      <h3 tabIndex={-1}>{s.heading ?? s.title}</h3>
      {s.description && <p className="ami-stepper__about">{s.description}</p>}
      <div className="ami-stepper__fields">{s.render(context(e))}</div>
    </FormContext>
  );
  const shown = Object.values(errors) as string[];

  return (
    <form className={cx("ami ami-panel ami-stepper", className)} noValidate aria-busy={state === "busy" || undefined} onSubmit={(e) => { e.preventDefault(); if (state === "open") next(); }}>
      <Base />
      <PanelStyle />
      <MotionStyle />
      <style href="ami-stepper-1" precedence="ami">{css}</style>
      {steps.length > 0 && (
        <div className="ami-stepper__top">
          <ol aria-label="Steps">
            {steps.map((s, i) => {
              const past = state === "done" || i < at;
              const sign = <><i className="ami-stepper__dot">{past ? <svg key="check" width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path className="ami-draw" pathLength={1} d="M3 8.5 6.5 12 13 4.5" /></svg> : i + 1}</i><span>{s.title}</span>{past && <span className="ami-sr">, done</span>}</>;
              return (
                <li key={s.id} aria-current={i === at && state !== "done" ? "step" : undefined} data-past={past || undefined}>
                  {past && state === "open" ? <button type="button" onClick={() => goTo(i)}>{sign}</button> : <div>{sign}</div>}
                </li>
              );
            })}
          </ol>
          <p aria-hidden="true">{state === "done" ? "All steps done" : <><b>{current.title}</b> Step {at + 1} of {steps.length}</>}</p>
        </div>
      )}
      <div ref={body} className="ami-stepper__body">
        {old && steps[old.index] && <div key="old" className="ami-stepper__page" data-old="" style={{ "--way": old.way } as React.CSSProperties} inert aria-hidden="true">{page(steps[old.index], {})}</div>}
        {!current ? <p className="ami-stepper__page ami-stepper__about">The steps will show up here.</p>
          : state === "done" ? <div key="done" className="ami-stepper__page" data-now="">{success ? success(values, reset) : <StepperSuccess title="All done" />}</div>
          : <div key={current.id} className="ami-stepper__page" data-now="" style={{ "--way": way } as React.CSSProperties} role="group" aria-label={current.heading ?? current.title} inert={state === "busy"}>{page(current, errors)}</div>}
      </div>
      {current && state !== "done" && (
        <footer>
          {at > 0 && <button type="button" className="ami-btn ami-swap" disabled={state === "busy"} onClick={() => goTo(at - 1)}>Back</button>}
          <p id={`${id}-fail`} role="alert">{failure}</p>
          <button ref={button} type="submit" className="ami-btn" data-kind="primary" data-dim={Object.keys(wrong).length > 0 || undefined} aria-disabled={state === "busy" || undefined} aria-describedby={failure ? `${id}-fail` : undefined}><span key={label} className="ami-swap">{label}</span></button>
        </footer>
      )}
      <span className="ami-sr" aria-live="polite">{!current ? "" : shown.length ? shown.join(". ") : state === "done" ? "Done" : `Step ${at + 1} of ${steps.length}: ${current.title}`}</span>
    </form>
  );
}

export function StepperField({ name, label, hint, optional, children }: StepperFieldProps) {
  const id = React.useId();
  const control = React.useRef<HTMLDivElement>(null);
  const { errors, shakes } = React.useContext(FormContext);
  const error = errors[name];
  const seen = React.useRef(shakes);
  React.useEffect(() => {
    const again = seen.current !== shakes;
    seen.current = shakes;
    if (again && error && !isQuiet()) control.current?.animate?.([0, -5, 5, -3, 3, 0].map((x) => ({ transform: `translateX(${x}px)` })), { duration: 320, easing: "ease-in-out" });
  }, [shakes, error]);
  const about = [error && `${id}-error`, hint && `${id}-hint`].filter(Boolean).join(" ") || undefined;
  return (
    <FieldContext value={{ id, invalid: !!error, about, optional }}>
      <div className="ami-stepper__field">
        <label htmlFor={id}>{label}{optional && <span> optional</span>}</label>
        <div ref={control}>{children}</div>
        {error && <p id={`${id}-error`} className="ami-stepper__error"><span>{error}</span></p>}
        {hint && <p id={`${id}-hint`}>{hint}</p>}
      </div>
    </FieldContext>
  );
}

const wire = (field: React.ContextType<typeof FieldContext>) => (field ? { id: field.id, "aria-invalid": field.invalid, "aria-describedby": field.about, "aria-required": field.optional ? undefined : true } : {});

export function StepperInput({ prefix, className, ...rest }: StepperInputProps) {
  const field = React.useContext(FieldContext);
  const input = <input type="text" {...wire(field)} {...rest} className={cx("ami-input", className)} />;
  return prefix ? <span className="ami-stepper__prefix"><span>{prefix}</span>{input}</span> : input;
}

const isEmail = (entry: string) => (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(entry) ? undefined : `“${entry}” is not an email address`);

export function StepperTags({ value, onChange, validate = isEmail, max = Infinity, placeholder }: StepperTagsProps) {
  const field = React.useContext(FieldContext);
  const own = React.useId();
  const input = React.useRef<HTMLInputElement>(null);
  const [text, setText] = React.useState("");
  const [problem, setProblem] = React.useState("");
  const [gone, setGone] = React.useState<{ entry: string; at: number } | null>(null);
  const add = (raw: string) => {
    const next = [...value];
    const bad: string[] = [];
    let message = "";
    for (const entry of raw.split(/[\s,;]+/).filter(Boolean)) {
      const wrong = next.includes(entry) ? undefined : next.length >= max ? `No more than ${max}` : validate(entry);
      if (wrong) { message ||= wrong; bad.push(entry); }
      else if (!next.includes(entry)) next.push(entry);
    }
    if (next.length !== value.length) onChange(next);
    setText(bad.join(" "));
    setProblem(message);
  };
  const remove = (at: number) => {
    if (!isQuiet()) setGone({ entry: value[at], at });
    onChange(value.filter((_, i) => i !== at));
    setProblem("");
    input.current?.focus();
  };
  React.useEffect(() => {
    if (!gone) return;
    const timer = setTimeout(() => setGone(null), 220);
    return () => clearTimeout(timer);
  }, [gone]);
  const chips = value.map((entry) => ({ entry, out: false }));
  if (gone && !value.includes(gone.entry)) chips.splice(gone.at, 0, { entry: gone.entry, out: true });
  const wired = wire(field);
  return (
    <>
      <div className="ami-stepper__tags" onPointerDown={(e) => { if (e.target === e.currentTarget) { e.preventDefault(); input.current?.focus(); } }}>
        {chips.map(({ entry, out }) => (
          <span key={entry} data-out={out || undefined} inert={out}>
            <span title={entry}>{entry}</span>
            <button type="button" aria-label={`Remove ${entry}`} onClick={() => remove(value.indexOf(entry))}><Icon name="x" size={12} /></button>
          </span>
        ))}
        <input
          {...wired} aria-invalid={wired["aria-invalid"] || !!problem} aria-describedby={cx(problem && own, wired["aria-describedby"]) || undefined} aria-label={field ? undefined : placeholder ?? "Add an entry"}
          ref={input} type="text" autoComplete="off" value={text} placeholder={value.length ? undefined : placeholder}
          onChange={(e) => { setText(e.target.value); setProblem(""); }} onBlur={() => { if (text.trim()) add(text); }}
          onPaste={(e) => { const pasted = e.clipboardData.getData("text"); if (/[\s,;]/.test(pasted.trim())) { e.preventDefault(); add(`${text} ${pasted}`); } }}
          onKeyDown={(e) => {
            if (e.nativeEvent.isComposing) return;
            if ((e.key === "Enter" || e.key === ",") && text.trim()) { e.preventDefault(); add(text); }
            else if (e.key === ",") e.preventDefault();
            else if (e.key === "Backspace" && !text && value.length && !e.repeat) remove(value.length - 1);
          }}
        />
      </div>
      {problem && <p id={own} role="alert" className="ami-stepper__error"><span>{problem}</span></p>}
    </>
  );
}

export function StepperChoices({ value, onChange, options, label }: StepperChoicesProps) {
  const name = React.useId();
  const root = React.useRef<HTMLDivElement>(null);
  const ring = React.useRef<HTMLElement>(null);
  const width = useWidth(root);
  React.useLayoutEffect(() => {
    const el = ring.current;
    const card = root.current?.querySelector<HTMLElement>("label:has(:checked)");
    if (!el) return;
    el.hidden = !card;
    if (card) Object.assign(el.style, { transform: `translate(${card.offsetLeft}px, ${card.offsetTop}px)`, width: `${card.offsetWidth}px`, height: `${card.offsetHeight}px` });
  }, [value, width, options]);
  return (
    <div ref={root} className="ami-stepper__choices" role="radiogroup" aria-label={label}>
      {options.map((o) => (
        <label key={o.value}>
          <input type="radio" name={name} value={o.value} checked={o.value === value} onChange={() => onChange(o.value)} />
          <span className="ami-stepper__title">{o.title}{o.badge && <span className="ami-chip">{o.badge}</span>}</span>{" "}
          {o.aside && <span className="ami-stepper__aside">{o.aside}</span>}{" "}
          {o.description && <small>{o.description}</small>}
        </label>
      ))}
      <i ref={ring} hidden aria-hidden="true" />
    </div>
  );
}

export function StepperReview({ rows, onEdit }: StepperReviewProps) {
  return (
    <dl className="ami-stepper__review">
      {rows.map((r, i) => (
        <div key={i} className="ami-in" style={{ "--i": i } as React.CSSProperties}>
          <dt>{r.label}</dt>
          <dd><span>{r.value === "" || r.value === undefined || r.value === null ? "Not set" : r.value}</span>{r.step && onEdit && <button type="button" onClick={() => onEdit(r.step!)}>Edit{" "}<span className="ami-sr">{r.label}</span></button>}</dd>
        </div>
      ))}
    </dl>
  );
}

export function StepperSuccess({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <div className="ami-stepper__success">
      <i><svg width="22" height="22" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path className="ami-draw" pathLength={1} style={{ "--i": 3 } as React.CSSProperties} d="M3 8.5 6.5 12 13 4.5" /></svg></i>
      <h3 tabIndex={-1}>{title}</h3>
      {children}
    </div>
  );
}

const css = `
.ami-stepper { container-type: inline-size; max-width: 520px; }
.ami-stepper__top { padding: 14px 20px; border-bottom: 1px solid var(--line); }
.ami-stepper__top > p { display: none; }
.ami-stepper ol { display: flex; gap: 8px; }
.ami-stepper li { position: relative; flex: 1 1 auto; display: flex; align-items: center; gap: 8px; min-width: 0; color: var(--muted); }
.ami-stepper li:last-child { flex: 0 1 auto; }
.ami-stepper li:not(:last-child)::after { content: ""; flex: 1 0 8px; height: 1px; background: linear-gradient(var(--ink) 0 0) no-repeat 0 / 0% 100%, var(--line); transition: background-size 400ms var(--ease); }
.ami-stepper li[data-past]:not(:last-child)::after { background-size: 100% 100%; }
.ami-stepper li > * { display: flex; align-items: center; gap: 7px; min-width: 0; padding: 0; border: 0; border-radius: 4px; background: none; font-weight: 500; }
.ami-stepper li > button { color: var(--ink); cursor: pointer; }
.ami-stepper li > button:hover > span { text-decoration: underline; text-underline-offset: 3px; }
.ami-stepper li > * > span:not(.ami-sr) { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ami-stepper li[aria-current], .ami-stepper li[data-past] { color: var(--ink); }
.ami-stepper__dot { flex: none; display: grid; place-items: center; width: 22px; height: 22px; border: 1px solid var(--strong); border-radius: 50%; font-size: 12px; font-style: normal; transition: background-color 240ms, border-color 240ms, color 240ms; }
[aria-current] .ami-stepper__dot { border-color: var(--ink); box-shadow: 0 0 0 1px var(--ink); }
[data-past] .ami-stepper__dot { border-color: var(--ink); background: var(--ink); color: var(--surface); }
.ami-stepper__dot .ami-draw { animation-duration: 420ms; }
.ami-stepper__body { position: relative; overflow: clip; }
.ami-stepper__page { padding: 20px; animation: ami-stepper-in 320ms var(--ease) backwards; }
.ami-stepper__page[data-old] { position: absolute; inset: 0 0 auto; opacity: 0; animation: ami-stepper-out 180ms ease-out; }
@keyframes ami-stepper-in { from { opacity: calc(1 - var(--way, 0) * var(--way, 0)); transform: translateX(calc(var(--way, 0) * 48px)); } }
@keyframes ami-stepper-out { from { opacity: 1; transform: none; } to { opacity: 0; transform: translateX(calc(var(--way) * -48px)); } }
.ami-stepper h3 { font-size: 18px; font-weight: 600; letter-spacing: -0.02em; }
.ami-stepper h3:focus-visible { outline: none; }
.ami-stepper__about { margin-top: 2px !important; color: var(--body); }
.ami-stepper__fields { display: grid; gap: 16px; margin-top: 18px; }
.ami-stepper__field { min-width: 0; }
.ami-stepper__field > label { display: block; margin-bottom: 6px; font-weight: 500; }
.ami-stepper__field > label > span { color: var(--muted); font-weight: 400; }
.ami-stepper__field p { margin-top: 5px; color: var(--muted); font-size: 12px; }
.ami-stepper .ami-stepper__error { display: grid; grid-template-rows: 1fr; color: var(--bad); animation: ami-stepper-fold 240ms var(--ease) backwards; }
.ami-stepper__error > span { min-height: 0; overflow: hidden; }
@keyframes ami-stepper-fold { from { grid-template-rows: 0fr; margin-top: 0; opacity: 0; } }
.ami-stepper .ami-input:focus-visible { border-color: var(--accent); outline: 1px solid var(--accent); outline-offset: 0; }
.ami-stepper__prefix { display: flex; }
.ami-stepper__prefix > span { flex: none; display: flex; align-items: center; padding: 0 10px; border: 1px solid var(--line); border-right: 0; border-radius: 6px 0 0 6px; background: var(--bg); color: var(--muted); }
.ami-stepper__prefix > .ami-input { min-width: 0; border-radius: 0 6px 6px 0; }
.ami-stepper__tags { display: flex; flex-wrap: wrap; gap: 4px; min-height: 38px; padding: 4px; border: 1px solid var(--line); border-radius: 6px; cursor: text; }
.ami-stepper__tags:hover { border-color: var(--strong); }
.ami-stepper__tags:has(input:focus-visible) { border-color: var(--accent); box-shadow: 0 0 0 1px var(--accent); }
.ami-stepper__tags:has(input[aria-invalid="true"]) { border-color: var(--bad); }
.ami-stepper__tags input { flex: 1 1 120px; min-width: 0; height: 28px; padding: 0 6px; border: 0; background: none; }
.ami-stepper__tags input:focus-visible { outline: none; }
.ami-stepper__tags input::placeholder { color: var(--muted); opacity: 1; }
.ami-stepper__tags > span { display: flex; align-items: center; max-width: 100%; height: 28px; padding: 0 2px 0 8px; border: 1px solid var(--line); border-radius: 4px; font-size: 13px; animation: ami-stepper-pop 240ms var(--ease) backwards; }
.ami-stepper__tags > span > span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ami-stepper__tags > span[data-out] { overflow: hidden; animation: ami-stepper-tag 220ms var(--ease) forwards; }
.ami-stepper__tags button { flex: none; display: grid; place-items: center; width: 24px; height: 24px; padding: 0; border: 0; border-radius: 4px; background: none; color: var(--muted); cursor: pointer; }
.ami-stepper__tags button:hover { color: var(--ink); }
@keyframes ami-stepper-pop { from { opacity: 0; transform: scale(0.8); } }
@keyframes ami-stepper-tag { from { max-width: 240px; } to { max-width: 0; padding-inline: 0; opacity: 0; } }
.ami-stepper__choices { position: relative; display: grid; gap: 8px; }
.ami-stepper__choices label { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 0 12px; padding: 12px 14px; border: 1px solid var(--line); border-radius: 8px; cursor: pointer; }
.ami-stepper__choices label:hover { border-color: var(--strong); }
.ami-stepper__choices label:has(:focus-visible) { outline: 2px solid var(--accent); outline-offset: 3px; }
.ami-stepper__choices input { position: absolute; width: 1px; height: 1px; margin: 0; opacity: 0; }
.ami-stepper__title { display: flex; flex-wrap: wrap; align-items: center; gap: 2px 8px; font-weight: 500; }
.ami-stepper__title .ami-chip { font-weight: 400; }
.ami-stepper__choices small { grid-column: 1 / -1; color: var(--muted); font-size: 12px; }
.ami-stepper__choices > i { position: absolute; top: 0; left: 0; border: 2px solid var(--ink); border-radius: 8px; pointer-events: none; transition: transform 280ms var(--ease), height 280ms var(--ease); }
.ami-stepper__review > div { display: grid; grid-template-columns: 112px minmax(0, 1fr); gap: 0 12px; padding: 10px 0; border-top: 1px solid var(--line); }
.ami-stepper__review > div:last-child { border-bottom: 1px solid var(--line); }
.ami-stepper__review dt { color: var(--muted); }
.ami-stepper__review dd { display: flex; align-items: baseline; gap: 12px; min-width: 0; }
.ami-stepper__review dd > span { flex: 1; min-width: 0; overflow-wrap: anywhere; }
.ami-stepper__review button { padding: 0 2px; border: 0; border-radius: 4px; background: none; color: var(--accent); font-weight: 500; cursor: pointer; }
.ami-stepper__review button:hover { text-decoration: underline; text-underline-offset: 3px; }
.ami-stepper__success { display: grid; justify-items: center; gap: 4px; padding: 28px 0 32px; color: var(--body); text-align: center; }
.ami-stepper__success h3 { color: var(--ink); }
.ami-stepper__success > i { display: grid; place-items: center; width: 48px; height: 48px; margin-bottom: 12px; border-radius: 50%; background: var(--ink); color: var(--surface); animation: ami-stepper-success 420ms cubic-bezier(0.3, 1.5, 0.5, 1) backwards; }
@keyframes ami-stepper-success { from { opacity: 0; transform: scale(0.4); } }
.ami-stepper footer { position: sticky; bottom: 0; display: flex; align-items: center; gap: 12px; padding: 12px 20px; border-top: 1px solid var(--line); background: var(--surface); }
.ami-stepper footer p { flex: 1; min-width: 0; color: var(--bad); font-size: 12px; text-align: right; }
.ami-stepper footer [type="submit"] { flex: none; overflow: clip; }
.ami-stepper footer [data-dim] { border-color: var(--muted); background: var(--muted); }
@container (max-width: 460px) {
  .ami-stepper__top { padding: 12px 16px; }
  .ami-stepper ol > li > * > span:not(.ami-sr) { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
  .ami-stepper__top > p { display: flex; justify-content: space-between; gap: 12px; margin-top: 8px; color: var(--muted); font-size: 12px; }
  .ami-stepper__top > p b { overflow: hidden; color: var(--ink); font-weight: 500; text-overflow: ellipsis; white-space: nowrap; }
  .ami-stepper__page { padding: 16px; }
  .ami-stepper footer { padding: 12px 16px; }
  .ami-stepper__review > div { grid-template-columns: minmax(0, 1fr); }
}
@media (pointer: coarse) { .ami-stepper__tags input { font-size: 16px; } .ami-stepper__tags button { width: 28px; height: 28px; } }
`;
