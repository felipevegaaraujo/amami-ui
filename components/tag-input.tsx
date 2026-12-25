"use client";

import * as React from "react";

/*
 * Tag Input: several short values in one field, typed or pasted as a list. What can't be added
 * stays in the field with the reason under it. Self-contained; MIT, amami-ui.
 */

export type TagInputProps = {
  value?: string[];
  defaultValue?: string[];
  onChange?: (tags: string[]) => void;
  /** A message keeps the value in the field and shows under it */
  validate?: (tag: string) => true | string;
  /** Cleans a value first; trims when left out */
  normalize?: (tag: string) => string;
  /** Also split on spaces, for emails and single words */
  splitOnSpace?: boolean;
  max?: number;
  /** A circle with the first letter, for people */
  avatar?: boolean;
  label?: React.ReactNode;
  hint?: React.ReactNode;
  /** Marks the field invalid and takes the hint's place */
  error?: React.ReactNode;
  optional?: boolean;
  placeholder?: string;
  /** One value per chip in the form */
  name?: string;
  /** Goes to the wrapper; every other input prop goes to the field */
  className?: string;
  ref?: React.Ref<HTMLInputElement>;
} & Omit<React.ComponentPropsWithoutRef<"input">, "value" | "defaultValue" | "onChange" | "type" | "max" | "name" | "size">;

/* amami:shared core controlled flip panel motion icon */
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

/** Glides every [data-flip] element inside `root` from where it was to where it is. */
function useFlip(root: React.RefObject<HTMLElement | null>) {
  const last = React.useRef({ width: 0, at: new Map<string, { x: number; y: number }>() });
  const running = React.useRef(new Map<string, Animation>());
  // Measuring itself can move things before the first paint: that is not a move to show
  const shown = React.useRef(false);
  React.useEffect(() => {
    const frame = requestAnimationFrame(() => { shown.current = true; });
    return () => cancelAnimationFrame(frame);
  }, []);
  React.useLayoutEffect(() => {
    const el = root.current;
    if (!el) return;
    const quiet = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    const nodes = [...el.querySelectorAll<HTMLElement>("[data-flip]")];
    const box = el.getBoundingClientRect();
    const place = (n: HTMLElement) => {
      const r = n.getBoundingClientRect();
      return { x: r.left - box.left, y: r.top - box.top };
    };
    // Where things visibly are, before in-flight glides are dropped
    const seen = new Map<string, { x: number; y: number }>();
    for (const n of nodes) {
      const id = n.dataset.flip!;
      if (running.current.has(id)) seen.set(id, place(n));
    }
    running.current.forEach((a) => a.cancel());
    running.current.clear();
    const at = new Map(nodes.map((n) => {
      const spot = place(n);
      // An entrance still under way is not where the element belongs
      if (n.classList.contains("ami-in") && typeof DOMMatrix !== "undefined") spot.y -= new DOMMatrix(getComputedStyle(n).transform).m42;
      return [n.dataset.flip!, spot];
    }));
    if (!quiet && shown.current && last.current.width === box.width) {
      for (const n of nodes) {
        const id = n.dataset.flip!;
        const from = seen.get(id) ?? last.current.at.get(id);
        const to = at.get(id)!;
        if (!from || !n.animate || Math.abs(from.x - to.x) + Math.abs(from.y - to.y) < 1) continue;
        const glide = n.animate(
          [{ transform: `translate(${from.x - to.x}px, ${from.y - to.y}px)` }, { transform: "none" }],
          { duration: 320, easing: "cubic-bezier(0.2, 0.8, 0.2, 1)" },
        );
        glide.onfinish = () => running.current.delete(id);
        running.current.set(id, glide);
      }
    }
    last.current = { width: box.width, at };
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

const tidy = (tag: string) => tag.trim();

export function TagInput({
  value, defaultValue = [], onChange, validate, normalize = tidy, splitOnSpace = false, max, avatar = false, label, hint, error, optional = false, placeholder = "Add…",
  name, className, ref, id: ownId, form, disabled = false, readOnly = false, required, onKeyDown, onBlur, onPaste, "aria-describedby": described, ...rest
}: TagInputProps) {
  const auto = React.useId();
  const id = ownId ?? auto;
  const input = React.useRef<HTMLInputElement>(null);
  const list = React.useRef<HTMLUListElement>(null);
  React.useImperativeHandle(ref, () => input.current!, []);
  const box = React.useRef<HTMLDivElement>(null);
  useFlip(box);

  const [tags, setTags] = useControlled(value, defaultValue);
  const [draft, setDraft] = React.useState("");
  const [problem, setProblem] = React.useState("");
  const [marked, setMarked] = React.useState(false);
  const [flash, setFlash] = React.useState({ tag: "", n: 0 });
  const [said, setSaid] = React.useState("");
  const off = disabled || readOnly;
  const gap = splitOnSpace ? /[,;\s]+/ : /[,;\n\r\t]+/;

  // Focus follows a removed chip once the new row of chips is there
  const next = React.useRef<number | null>(null);
  React.useLayoutEffect(() => {
    if (next.current === null) return;
    const chips = list.current?.querySelectorAll("button");
    (chips?.[Math.min(next.current, chips.length - 1)] ?? input.current)?.focus();
    next.current = null;
  });

  const change = (to: string[], what: string) => { setTags(to); onChange?.(to); setSaid(what); setMarked(false); };
  const add = (text: string, typed = "") => {
    const to = [...tags];
    const left: string[] = [];
    let why = "";
    let twice = "";
    for (const part of text.split(gap)) {
      const tag = normalize(part);
      if (!tag) continue;
      const answer = to.includes(tag) ? null : max !== undefined && to.length >= max ? `That's the limit of ${max}. Remove one first.` : validate?.(tag) ?? true;
      if (answer === null) twice = tag;
      else if (answer === true) to.push(tag);
      else { left.push(part.trim()); why ||= answer; }
    }
    // The separator stays behind text that stays, so typing on starts a new value
    setDraft(left.length ? left.join(", ") + typed : "");
    setProblem(why);
    if (twice) setFlash((f) => ({ tag: twice, n: f.n + 1 }));
    const fresh = to.slice(tags.length);
    if (fresh.length) change(to, `Added ${fresh.join(", ")}`);
    else if (twice) setSaid(`${twice} is already there`);
  };
  const remove = (i: number, focus?: number) => {
    if (off || i < 0 || i >= tags.length) return;
    setProblem("");
    change(tags.filter((_, n) => n !== i), `Removed ${tags[i]}`);
    if (focus === undefined) input.current?.focus(); else next.current = focus;
  };

  const onKey = (e: React.KeyboardEvent<HTMLInputElement>) => {
    onKeyDown?.(e);
    if (e.defaultPrevented || off || e.nativeEvent.isComposing || e.keyCode === 229) return;
    const back = getComputedStyle(e.currentTarget).direction === "rtl" ? "ArrowRight" : "ArrowLeft";
    if (e.key === "Backspace" && !draft && tags.length) {
      e.preventDefault();
      if (marked) remove(tags.length - 1);
      else if (!e.repeat) { setMarked(true); setSaid(`Press Backspace again to remove ${tags[tags.length - 1]}`); }
      return;
    }
    if (marked) setMarked(false);
    if (e.key === "Enter" && draft.trim()) { e.preventDefault(); add(draft); }
    else if (e.key === "Escape" && draft) { e.preventDefault(); e.stopPropagation(); setDraft(""); setProblem(""); }
    else if (e.key === back && tags.length && e.currentTarget.selectionEnd === 0) { e.preventDefault(); [...(list.current?.querySelectorAll("button") ?? [])].at(-1)?.focus(); }
  };
  const onChipKey = (e: React.KeyboardEvent, i: number) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const ahead = getComputedStyle(e.currentTarget).direction === "rtl" ? -1 : 1;
    const step = { ArrowLeft: -ahead, ArrowRight: ahead }[e.key];
    if (step) {
      e.preventDefault();
      const chips = list.current!.querySelectorAll("button");
      if (i + step >= chips.length) input.current?.focus(); else chips[Math.max(0, i + step)].focus();
    } else if (e.key === "Backspace" || e.key === "Delete") { e.preventDefault(); remove(i, e.key === "Backspace" ? Math.max(0, i - 1) : i); }
    // Typing goes on in the field
    else if (e.key.length === 1 && e.key !== " ") input.current?.focus();
  };

  const reset = React.useRef(() => {});
  React.useEffect(() => { reset.current = () => { setDraft(""); setProblem(""); if (value === undefined) setTags(defaultValue); }; });
  React.useEffect(() => {
    const onReset = (e: Event) => { if (e.target === input.current?.form && !e.defaultPrevented) reset.current(); };
    document.addEventListener("reset", onReset);
    return () => document.removeEventListener("reset", onReset);
  }, []);

  const wrong = error || problem;
  const note = wrong || hint;
  const times = new Map<string, number>();
  return (
    <div className={cx("ami ami-tags", className)}>
      <Base />
      <PanelStyle />
      <MotionStyle />
      <style href="ami-tags-1" precedence="ami">{css}</style>
      {(label || optional) && <div className="ami-tags__label"><label htmlFor={id}>{label}</label>{optional && <small>Optional</small>}</div>}
      <div ref={box} className="ami-input ami-tags__box" data-off={off || undefined} data-invalid={wrong ? "" : undefined} onMouseDown={(e) => { if (!(e.target as HTMLElement).closest("button, input")) { e.preventDefault(); input.current?.focus(); } }}>
        <ul ref={list} aria-label="Added">
          {tags.map((tag, i) => {
            const nth = times.get(tag) ?? 0;
            times.set(tag, nth + 1);
            return (
              <li key={`${tag} ${nth}`} data-flip={`${tag} ${nth}`}>
                <span className="ami-tags__chip" data-marked={(marked && i === tags.length - 1) || undefined} title={tag}>
                  {avatar && <i aria-hidden="true">{(Array.from(tag)[0] ?? "").toUpperCase()}</i>}
                  <bdi>{tag}</bdi>
                  {!readOnly && <button type="button" tabIndex={-1} disabled={disabled} aria-label={`Remove ${tag}`} onKeyDown={(e) => onChipKey(e, i)} onClick={(e) => remove(i, e.detail ? undefined : i)}><Icon name="x" size={12} /></button>}
                  {flash.tag === tag && nth === 0 && <b key={flash.n} aria-hidden="true" />}
                </span>
              </li>
            );
          })}
        </ul>
        <input
          autoComplete="off" autoCapitalize="off" {...rest} ref={input} id={id} form={form} type="text" value={draft} disabled={disabled} readOnly={readOnly} required={required && !tags.length}
          placeholder={readOnly ? undefined : tags.length ? "Add more…" : placeholder}
          aria-invalid={wrong ? true : undefined} aria-describedby={cx(described, note ? `${id}-note` : "", max !== undefined && `${id}-count`) || undefined}
          onChange={(e) => {
            const typed = (e.nativeEvent as InputEvent).data ?? "";
            setProblem("");
            setMarked(false);
            // Only a separator just typed splits, so text with one in it can be edited
            if (gap.test(typed) && !(e.nativeEvent as InputEvent).isComposing) add(e.target.value, typed); else setDraft(e.target.value);
          }}
          onPaste={(e) => {
            onPaste?.(e);
            const text = e.clipboardData.getData("text");
            if (e.defaultPrevented || off || !gap.test(text.trim())) return;
            e.preventDefault();
            const { selectionStart, selectionEnd } = e.currentTarget;
            add(draft.slice(0, selectionStart ?? 0) + text + draft.slice(selectionEnd ?? draft.length));
          }}
          onKeyDown={onKey} onBlur={(e) => { onBlur?.(e); setMarked(false); if (draft.trim() && !off) add(draft); }}
        />
      </div>
      {(note || max !== undefined) && (
        <div className="ami-tags__under">
          {note && <p key={wrong ? "wrong" : "hint"} id={`${id}-note`} className="ami-swap" data-bad={wrong ? "" : undefined}>{note}</p>}
          {max !== undefined && <span id={`${id}-count`}>{tags.length}/{max}<span className="ami-sr"> added</span></span>}
        </div>
      )}
      {name && tags.map((tag, i) => <input key={i} type="hidden" name={name} form={form} value={tag} disabled={disabled} />)}
      <span className="ami-sr" role="status">{said}</span>
    </div>
  );
}

const css = `
.ami-tags { display: grid; gap: 6px; width: 100%; min-width: 0; --chip: 24px; }
.ami-tags__label { display: flex; align-items: baseline; justify-content: space-between; gap: 12px; font-weight: 500; }
.ami-tags__label small { margin-left: auto; color: var(--muted); font-size: 12px; font-weight: 400; }
.ami-tags__box { display: flex; flex-wrap: wrap; gap: 4px; max-height: 154px; padding: 5px; overflow-y: auto; overscroll-behavior: contain; cursor: text; transition: border-color 120ms, background-color 120ms; }
.ami-tags__box:has(> input:focus) { border-color: var(--ink); }
.ami-tags__box[data-invalid] { border-color: var(--bad); background: color-mix(in srgb, var(--bad) 4%, var(--surface)); }
.ami-tags__box[data-off] { border-color: var(--line); background: var(--fill); cursor: default; }
.ami-tags__box > ul { display: contents; }
.ami-tags__box li { min-width: 0; max-width: 100%; }
.ami-tags__box > input { flex: 1 1 90px; min-width: 60px; height: var(--chip); padding: 0 5px; border: 0; background: none; text-overflow: ellipsis; }
.ami-tags__box > input:focus-visible { outline: none; }
.ami-tags__box > input::placeholder { color: var(--muted); opacity: 1; }
.ami-tags__box > input:disabled { color: var(--muted); }
.ami-tags__chip { position: relative; display: flex; align-items: center; gap: 5px; height: var(--chip); padding-inline: 7px 1px; overflow: hidden; border: 1px solid var(--line); border-radius: 4px; background: var(--bg); font-size: 13px; animation: ami-tags-in 240ms var(--ease) backwards; }
.ami-tags__chip:not(:has(button)) { padding-inline-end: 7px; }
.ami-tags__chip > bdi { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ami-tags__chip > i { flex: none; display: grid; place-items: center; width: 16px; height: 16px; margin-inline-start: -3px; border-radius: 50%; background: var(--fill); color: var(--ink); font-size: 11px; font-style: normal; font-weight: 500; line-height: 1; }
.ami-tags__chip > button { flex: none; display: grid; place-items: center; width: 20px; height: 20px; padding: 0; border: 0; border-radius: 3px; background: none; color: var(--muted); cursor: pointer; }
.ami-tags__chip > button:hover { background: var(--fill); color: var(--ink); }
.ami-tags__chip > button:focus-visible { outline: none; color: var(--ink); }
.ami-tags__chip > button:disabled { cursor: default; background: none; color: var(--muted); }
.ami-tags__chip:has(> button:focus-visible) { outline: 2px solid var(--accent); }
.ami-tags__chip[data-marked] { border-color: var(--ink); background: var(--fill); }
[data-off] .ami-tags__chip { background: none; border-color: var(--strong); }
.ami-tags__chip > b { position: absolute; inset: 0; border-radius: 3px; background: var(--warn); opacity: 0; pointer-events: none; animation: ami-tags-flash 700ms ease-out; }
.ami-tags__under { display: flex; justify-content: space-between; gap: 12px; color: var(--muted); font-size: 12px; }
.ami-tags__under > p { min-width: 0; overflow-wrap: anywhere; }
.ami-tags__under > [data-bad] { color: var(--bad); }
.ami-tags__under > span { margin-left: auto; }
@keyframes ami-tags-in { from { opacity: 0; filter: blur(4px); transform: scale(0.85); } }
@keyframes ami-tags-flash { 0%, 40% { opacity: 0.4; } 20% { opacity: 0.1; } }
@media (pointer: coarse) { .ami-tags { --chip: 32px; } .ami-tags__chip > button { width: 28px; height: 28px; } .ami-tags__box > input { font-size: 16px; } .ami-tags__box { max-height: 190px; } }
`;
