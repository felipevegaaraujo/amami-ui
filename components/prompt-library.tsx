"use client";

import * as React from "react";

/*
 * Prompt Library: saved prompts with blanks. You fill them in inside the sentence, read the
 * finished prompt below and send it. Self-contained; MIT, amami-ui.
 */

export type PromptTemplate = {
  id: string;
  title: string;
  category?: string;
  /** Variables stand in curly braces: "Summarize it for {audience}" */
  body: string;
  variables?: Record<string, { description?: string; default?: string }>;
};

export type PromptLibraryProps = {
  templates: PromptTemplate[];
  value?: string;
  /** The first template when left out */
  defaultValue?: string;
  onSelect?: (id: string) => void;
  onUse?: (prompt: string, template: PromptTemplate, values: Record<string, string>) => void;
  onCopy?: (prompt: string) => void;
  title?: string;
  useLabel?: string;
  className?: string;
};

/* amami:shared core controlled motion roll morph panel icon */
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

const rollCss = `
.ami-roll { white-space: nowrap; font-variant-numeric: tabular-nums; }
.ami-roll [data-char]::before { content: attr(data-char); white-space: pre; }
.ami-roll i { position: relative; display: inline-block; line-height: round(1lh, 1px); font-style: normal; clip-path: inset(0 -0.1em); }
.ami-roll i::after { content: "0"; visibility: hidden; }
.ami-roll i::before {
  content: "0\\A 1\\A 2\\A 3\\A 4\\A 5\\A 6\\A 7\\A 8\\A 9"; position: absolute; top: 0; left: 0; white-space: pre;
  transform: translateY(calc(var(--d) * -10%)); transition: transform 700ms var(--ease);
}
[data-unseen] .ami-roll i { --d: 0 !important; }
`;

/** A formatted number whose digits roll to their new value. The plain text is in the page once, for reading and copying. */
function Roll({ text }: { text: string }) {
  const chars = Array.from(text);
  return (
    <span className="ami-roll">
      <style href="ami-roll-4" precedence="ami-base">{rollCss}</style>
      <span className="ami-sr">{text}</span>
      <span aria-hidden="true">
        {chars.map((c, i) => {
          const key = chars.length - i;
          return /[0-9]/.test(c) ? <i key={key} style={{ "--d": c } as React.CSSProperties} /> : <span key={key} data-char={c} />;
        })}
      </span>
    </span>
  );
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
type Piece = { text: string; name?: string; first?: boolean };

/** Splits "for {audience}" into text and variables; only the first use of a name is a field. */
function parse(body: string) {
  const names: string[] = [];
  const pieces = body.split(/\{([\w-]+)\}/g).map((text, i): Piece => {
    if (i % 2 === 0) return { text };
    const first = !names.includes(text);
    if (first) names.push(text);
    return { text, name: text, first };
  });
  return { names, pieces };
}
const words = (name: string) => name.replace(/[-_]+/g, " ");

function Sentence({ template, values, lit, onType, onEnter }: {
  template: PromptTemplate; values: Record<string, string>; lit?: string | null; onType?: (name: string, text: string) => void; onEnter?: (e: React.KeyboardEvent) => void;
}) {
  return (
    <p className="ami-library__sentence">
      {parse(template.body).pieces.map((p, i) => {
        if (!p.name) return <React.Fragment key={i}>{p.text}</React.Fragment>;
        const about = template.variables?.[p.name]?.description;
        const text = values[p.name] ?? "";
        if (!p.first) return <span key={i} className="ami-library__same" data-blank={!text.trim() || undefined} data-lit={lit === p.name || undefined}>{text || words(p.name)}</span>;
        return (
          <span key={i} className="ami-library__field" data-text={text || words(p.name)} data-filled={!!text.trim() || undefined} data-lit={lit === p.name || undefined}>
            <input type="text" size={1} autoComplete="off" data-var={p.name} aria-label={words(p.name) + (about ? `, ${about}` : "")} title={about} placeholder={words(p.name)} value={text} readOnly={!onType} onChange={(e) => onType?.(p.name!, e.target.value)} onKeyDown={onEnter} />
          </span>
        );
      })}
    </p>
  );
}

export function PromptLibrary({ templates, value, defaultValue, onSelect, onUse, onCopy, title = "Prompts", useLabel = "Use prompt", className }: PromptLibraryProps) {
  const id = React.useId();
  const list = React.useRef<HTMLDivElement>(null);
  const bar = React.useRef<HTMLSpanElement>(null);
  const main = React.useRef<HTMLDivElement>(null);
  const [picked, setPicked] = useControlled(value, defaultValue ?? templates[0]?.id ?? "", onSelect);
  const [typed, setTyped] = React.useState<Record<string, Record<string, string>>>({});
  const [query, setQuery] = React.useState("");
  const [lit, setLit] = React.useState<string | null>(null);
  const [note, setNote] = React.useState<{ text: string; kind: "copied" | "used" | "failed" } | null>(null);
  const [old, setOld] = React.useState<PromptTemplate | null>(null);
  const template = templates.find((t) => t.id === picked) ?? templates[0];
  const low = query.trim().toLowerCase();
  const found = templates.filter((t) => `${t.title} ${t.category ?? ""} ${t.body}`.toLowerCase().includes(low));
  const stop = found.some((t) => t.id === template?.id) ? template?.id : found[0]?.id;

  const valuesOf = (t: PromptTemplate) => Object.fromEntries(parse(t.body).names.map((n) => [n, typed[t.id]?.[n] ?? t.variables?.[n]?.default ?? ""]));
  const values = template ? valuesOf(template) : {};
  const { names, pieces } = parse(template?.body ?? "");
  const missing = names.filter((n) => !values[n].trim());
  const ready = !!template && missing.length === 0;
  const prompt = pieces.map((p) => (p.name ? values[p.name].trim() || `{${p.name}}` : p.text)).join("");
  useMorph(main, 260);

  // The template that was open fades out under the new one
  const last = React.useRef(template);
  React.useLayoutEffect(() => {
    const before = last.current;
    last.current = template;
    if (before && template && before.id !== template.id && !isQuiet()) setOld(before);
  }, [template]);
  React.useEffect(() => {
    if (!old) return;
    const timer = setTimeout(() => setOld(null), 220);
    return () => clearTimeout(timer);
  }, [old]);
  React.useEffect(() => {
    if (!lit) return;
    const timer = setTimeout(() => setLit(null), 450);
    return () => clearTimeout(timer);
  }, [lit, prompt]);
  React.useEffect(() => {
    if (!note) return;
    const timer = setTimeout(() => setNote(null), 2200);
    return () => clearTimeout(timer);
  }, [note]);
  React.useLayoutEffect(() => {
    const [el, row] = [bar.current, list.current?.querySelector<HTMLElement>("[aria-selected='true']")];
    if (!el) return;
    if (!row) { el.style.opacity = "0"; return; }
    const fresh = el.style.opacity !== "1";
    if (fresh) el.style.transition = "none";
    Object.assign(el.style, { transform: `translateY(${row.offsetTop}px)`, height: `${row.offsetHeight}px`, opacity: "1" });
    if (fresh) { void el.offsetWidth; el.style.transition = ""; }
  });

  const open = (next: string | undefined) => {
    if (next === undefined) return;
    if (next !== template?.id) { setPicked(next); setNote(null); setLit(null); }
    list.current?.querySelectorAll<HTMLElement>("[role='option']")[found.findIndex((t) => t.id === next)]?.focus();
  };
  const onListKey = (e: React.KeyboardEvent) => {
    const at = found.findIndex((t) => t.id === stop);
    const to = { ArrowDown: Math.min(at + 1, found.length - 1), ArrowUp: Math.max(at - 1, 0), Home: 0, End: found.length - 1 }[e.key];
    if (to === undefined && e.key !== "Enter" && e.key !== " ") return;
    e.preventDefault();
    open(found[to ?? at]?.id);
  };
  const use = () => {
    if (!template) return;
    if (!ready) return main.current?.querySelector<HTMLElement>(`[data-var="${missing[0]}"]`)?.focus();
    onUse?.(prompt, template, values);
    setNote({ text: "Sent", kind: "used" });
  };
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(prompt);
      setNote({ text: "Copied", kind: "copied" });
      onCopy?.(prompt);
    } catch { setNote({ text: "Copying is blocked here", kind: "failed" }); }
  };
  const onEnter = (e: React.KeyboardEvent) => {
    if (e.key !== "Enter" || e.nativeEvent.isComposing) return;
    e.preventDefault();
    if (!e.repeat) use();
  };
  const left = missing.length ? `${missing.length} ${missing.length === 1 ? "blank" : "blanks"} left` : names.length ? "All filled in" : "Ready to use";

  return (
    <section className={cx("ami ami-panel ami-library", className)} aria-labelledby={`${id}-title`}>
      <Base />
      <PanelStyle />
      <MotionStyle />
      <style href="ami-library-1" precedence="ami">{css}</style>
      <div className="ami-library__in">
        <div className="ami-library__side">
          <h3 id={`${id}-title`}>{title}</h3>
          <div className="ami-library__find">
            <Icon name="search" size={14} />
            <input
              className="ami-input" type="text" role="searchbox" aria-label="Find a prompt" placeholder="Find" value={query} onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "ArrowDown") { e.preventDefault(); open(stop); }
                if (e.key === "Escape" && query) { e.preventDefault(); e.stopPropagation(); setQuery(""); }
              }}
            />
          </div>
          <div ref={list} className="ami-library__list">
            <span ref={bar} className="ami-library__bar" aria-hidden="true" />
            {found.length > 0 ? (
              <div role="listbox" aria-labelledby={`${id}-title`} onKeyDown={onListKey}>
                {found.map((t) => (
                  <div key={t.id} role="option" aria-selected={t.id === template?.id} tabIndex={t.id === stop ? 0 : -1} onClick={() => open(t.id)}>
                    <span title={t.title}>{t.title}</span>{" "}{t.category && <small>{t.category}</small>}
                  </div>
                ))}
              </div>
            ) : <p>{templates.length ? "No prompt matches" : "Saved prompts will be listed here."}</p>}
          </div>
        </div>
        {template && (
          <div ref={main} className="ami-library__main">
            {old && <div className="ami-library__old" inert aria-hidden="true"><h4>{old.title}</h4><Sentence template={old} values={valuesOf(old)} /></div>}
            <div key={template.id} className="ami-library__body ami-swap">
              <h4>{template.title}</h4>
              <Sentence template={template} values={values} lit={lit} onEnter={onEnter} onType={(name, text) => { setTyped((t) => ({ ...t, [template.id]: { ...t[template.id], [name]: text } })); setLit(name); setNote(null); }} />
              <div className="ami-library__preview" role="group" aria-label="Finished prompt">
                <p>{pieces.map((p, i) => (p.name ? <span key={i} data-blank={!values[p.name].trim() || undefined} data-lit={lit === p.name || undefined}>{values[p.name].trim() || words(p.name)}</span> : p.text))}</p>
              </div>
            </div>
            <footer>
              <div>
                <span key={note?.text ?? left} className="ami-swap" data-bad={note?.kind === "failed" || undefined}>{note?.kind === "used" && <Icon name="check" size={14} />}{note?.text ?? left}</span>
                <small>about <Roll text={`${Math.ceil(prompt.length / 4)}`} /> tokens</small>
              </div>
              <button type="button" className="ami-btn" onClick={copy}><Icon key={note?.kind === "copied" ? "check" : "copy"} name={note?.kind === "copied" ? "check" : "copy"} size={14} /><span className="ami-library__copy">Copy</span></button>
              <button key={ready ? "ready" : "not"} type="button" className="ami-btn" data-kind="primary" data-pulse={(ready && !!typed[template.id]) || undefined} aria-disabled={!ready || undefined} onClick={use}>{useLabel}</button>
            </footer>
            <span className="ami-sr" aria-live="polite">{note?.text ?? (ready && typed[template.id] ? "All blanks are filled in" : "")}</span>
          </div>
        )}
      </div>
    </section>
  );
}

const css = `
.ami-library { container-type: inline-size; max-width: 720px; }
.ami-library__in { display: grid; grid-template-columns: 216px minmax(0, 1fr); align-items: start; }
.ami-library h3 { padding: 14px 16px 8px; font-size: 14px; font-weight: 600; letter-spacing: -0.02em; }
.ami-library__find { position: relative; padding: 0 8px 8px; }
.ami-library__find svg { position: absolute; top: 10px; left: 18px; color: var(--muted); }
.ami-library__find .ami-input { padding-left: 30px; }
.ami-library__list { position: relative; max-height: 280px; padding: 0 8px 8px; overflow-y: auto; }
.ami-library__list > p { padding: 6px 8px; color: var(--muted); }
.ami-library__bar { position: absolute; top: 0; left: 8px; right: 8px; border-radius: 6px; background: var(--fill); opacity: 0; transition: transform 260ms var(--ease), height 260ms var(--ease); }
.ami-library [role="option"] { position: relative; min-height: 48px; padding: 6px 8px; border-radius: 6px; cursor: pointer; }
.ami-library [role="option"] > * { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ami-library [role="option"]:focus-visible { outline-offset: -2px; }
.ami-library [role="option"] > span { transition: color 200ms; }
.ami-library [role="option"]:not([aria-selected="true"]) > span { color: var(--body); }
.ami-library [role="option"]:hover > span { color: var(--ink); }
.ami-library [aria-selected="true"] > span { font-weight: 500; }
.ami-library small { color: var(--muted); font-size: 12px; }
.ami-library__main { position: relative; display: flex; flex-direction: column; min-height: 100%; border-left: 1px solid var(--line); }
.ami-library__body { flex: 1; }
.ami-library__body, .ami-library__old { padding: 14px 16px 16px; }
.ami-library__old { position: absolute; top: 0; left: 0; right: 0; opacity: 0; animation: ami-library-old 200ms ease-in; }
@keyframes ami-library-old { from { opacity: 0.5; } }
.ami-library h4 { font-size: 12px; font-weight: 400; color: var(--muted); }
.ami-library__sentence { margin: 8px 0 18px; font-size: 18px; line-height: 34px; letter-spacing: -0.01em; overflow-wrap: anywhere; }
.ami-library__field { position: relative; display: inline-grid; max-width: 100%; min-width: 40px; height: 28px; border-bottom: 1px dashed var(--strong); border-radius: 4px 4px 0 0; background: var(--fill); line-height: 28px; vertical-align: middle; transition: background-color 500ms, border-color 200ms; }
.ami-library__field::after { content: attr(data-text); grid-area: 1 / 1; padding: 0 7px; overflow: hidden; visibility: hidden; white-space: pre; }
.ami-library__field input { grid-area: 1 / 1; width: 100%; min-width: 0; padding: 0 6px; border: 0; background: none; font-weight: 500; }
.ami-library__field::after { font-weight: 500; }
.ami-library__field input::placeholder { color: var(--muted); font-weight: 400; opacity: 1; }
.ami-library__field input:focus-visible { outline: none; }
.ami-library__field[data-filled] { border-bottom: 1px solid var(--strong); }
.ami-library__field:focus-within { border-bottom: 1px solid var(--accent); box-shadow: 0 1px 0 var(--accent); }
.ami-library__same { border-radius: 3px; font-weight: 500; transition: background-color 500ms; }
.ami-library__same[data-blank] { color: var(--muted); font-weight: 400; }
.ami-library [data-lit] { background-color: color-mix(in srgb, var(--accent) 18%, var(--surface)); transition-duration: 60ms; }
.ami-library__preview { padding: 10px 12px; border: 1px solid var(--line); border-radius: 8px; background: var(--bg); color: var(--body); }
.ami-library__preview p { white-space: pre-wrap; overflow-wrap: anywhere; }
.ami-library__preview span { border-radius: 3px; color: var(--ink); transition: background-color 500ms; }
.ami-library__preview [data-blank] { color: var(--muted); text-decoration: underline dashed var(--strong); text-underline-offset: 3px; }
.ami-library footer { display: flex; align-items: center; gap: 8px; padding: 10px 16px; border-top: 1px solid var(--line); }
.ami-library footer > div { flex: 1; min-width: 0; }
.ami-library footer > div > span { display: flex; align-items: center; gap: 6px; }
.ami-library footer [data-bad] { color: var(--bad); }
.ami-library footer > div > small { display: block; }
.ami-library footer .ami-icon { animation: ami-library-pop 260ms var(--ease) backwards; }
.ami-library [data-pulse] { animation: ami-library-pulse 700ms var(--ease); }
@keyframes ami-library-pop { from { opacity: 0; transform: scale(0.5); } }
@keyframes ami-library-pulse { from { box-shadow: 0 0 0 0 color-mix(in srgb, var(--ink) 45%, transparent); } to { box-shadow: 0 0 0 9px transparent; } }
@container (max-width: 560px) {
  .ami-library__in { grid-template-columns: minmax(0, 1fr); }
  .ami-library__main { border-top: 1px solid var(--line); border-left: 0; }
  .ami-library__list { max-height: 204px; }
  .ami-library__sentence { font-size: 16px; }
}
@container (max-width: 360px) { .ami-library__copy { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); } }
@media (pointer: coarse) { .ami-library [role="option"] { min-height: 52px; } .ami-library__field { height: 34px; line-height: 34px; } .ami-library__sentence { line-height: 42px; } }
`;
