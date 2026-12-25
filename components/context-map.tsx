"use client";

import * as React from "react";

/*
 * Context Map: what fills a context window, as a treemap that keeps its order. Unused
 * room is left as a dotted field. Self-contained; MIT, amami-ui.
 */

export type ContextKind = "system" | "tools" | "memory" | "file" | "chat" | "result" | "summary";

export type ContextBlock = {
  id: string;
  label: string;
  kind: ContextKind;
  tokens: number;
  detail?: string;
  icon?: React.ReactNode;
  items?: { label: string; icon?: React.ReactNode }[];
};

export type ContextAgent = { id: string; name: string; limit: number; icon?: React.ReactNode };

export type ContextCompaction = {
  /** The blocks just before the last compaction */
  before: ContextBlock[];
  summarized?: string[];
  dropped?: string[];
  /** Id of the block that replaced them */
  summary?: string;
};

export type ContextMapProps = {
  /** Every part of the context, in the order the tiles should sit */
  blocks: ContextBlock[];
  /** Window size in tokens */
  limit: number;
  model?: string;
  modelIcon?: React.ReactNode;
  agents?: ContextAgent[];
  agent?: string;
  onAgentChange?: (id: string) => void;
  /** Adds Before / After; null says it hasn't been compacted yet */
  compaction?: ContextCompaction | null;
  view?: "before" | "after";
  onViewChange?: (view: "before" | "after") => void;
  status?: string;
  /** A tile was clicked; null for the free space */
  onSelect?: (block: ContextBlock | null) => void;
  title?: string;
  className?: string;
};

/* amami:shared core controlled width count series panel motion seen roll leaving */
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

/** 950, 12.4k, 1.2M */
function formatCount(n: number) {
  const safe = Number.isFinite(n) ? n : 0;
  const size = Math.abs(safe);
  if (size < 1000) return `${Math.round(safe)}`;
  const [by, unit] = size < 999_500 ? [1000, "k"] : size < 999_500_000 ? [1e6, "M"] : [1e9, "B"];
  const value = safe / by;
  return `${Math.abs(value) < 99.95 ? +value.toFixed(1) : Math.round(value)}${unit}`;
}

// Six colours for telling things apart (agents, models, series). Fixed order, checked for
// colour-blind separation in both themes. Fills and lines only: text stays in --ink or --muted.
const seriesCss = `
.ami { --c1: #0070f3; --c2: #008573; --c3: #d98200; --c4: #eb367f; --c5: #7928ca; --c6: #5f8f00; --c0: #8f8f8f; }
:is(.dark, [data-theme="dark"]) .ami { --c1: #3291ff; --c2: #0f9482; --c3: #d98a1a; --c4: #eb367f; --c5: #9d5bd2; --c6: #7da32b; --c0: #7d7d7d; }
`;

function SeriesStyle() {
  return <style href="ami-series-2" precedence="ami-base">{seriesCss}</style>;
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

/** Holds entrances back until the element is scrolled into view the first time. */
function useSeen(ref: React.RefObject<HTMLElement | null>) {
  React.useLayoutEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    el.setAttribute("data-unseen", "");
    const show = () => {
      el.removeAttribute("data-unseen");
      watch.disconnect();
      window.removeEventListener("beforeprint", show);
    };
    const watch = new IntersectionObserver((entries) => { if (entries.some((e) => e.isIntersecting)) show(); }, { rootMargin: "0px 0px -8% 0px" });
    watch.observe(el);
    window.addEventListener("beforeprint", show);
    return show;
  }, [ref]);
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

/**
 * The given items, plus the ones just taken out: those stay where they were for `ms`, so they can leave.
 * `late` names what arrived after the first render, and `turn` counts how often leavers were cleared.
 */
function useLeaving<T extends { id: string }>(items: T[], ms = 320) {
  const [shown, setShown] = React.useState({ list: items, late: [] as string[], turn: 0 });
  const here = new Set(items.map((x) => x.id));
  let list = [...items];
  shown.list.forEach((old, i) => {
    if (!here.has(old.id)) list.splice(i ? list.findIndex((x) => x.id === shown.list[i - 1].id) + 1 : 0, 0, old);
  });
  if (list.length > items.length && (!window.matchMedia || window.matchMedia("(prefers-reduced-motion: reduce)").matches)) list = items;
  if (list.length !== shown.list.length || list.some((x, i) => x !== shown.list[i])) {
    const before = new Set(shown.list.map((x) => x.id));
    const late = list.map((x) => x.id).filter((id) => !before.has(id) || shown.late.includes(id));
    setShown({ list, late, turn: shown.turn });
  }
  const gone = list.map((x) => x.id).filter((id) => !here.has(id));
  const key = gone.join("\n");
  React.useEffect(() => {
    if (!key) return;
    const ids = key.split("\n");
    const timer = setTimeout(() => setShown((s) => ({
      list: s.list.filter((x) => !ids.includes(x.id)), late: s.late.filter((id) => !ids.includes(id)), turn: s.turn + 1,
    })), ms);
    return () => clearTimeout(timer);
  }, [key, ms]);
  return { list, gone, late: shown.late, turn: shown.turn };
}
/* amami:end */

const KINDS: Record<ContextKind, string> = {
  system: "System", tools: "Tools", memory: "Memory", file: "File", chat: "Chat", result: "Tool result", summary: "Summary",
};
const FREE = "\u0000free";

type Box = { x: number; y: number; w: number; h: number };

/** Splits an ordered list into boxes, halving the weight along the longer side each time. */
function layout(items: { id: string; tokens: number }[], box: Box, out = new Map<string, Box>()) {
  if (!items.length) return out;
  if (items.length === 1) return out.set(items[0].id, box);
  const total = items.reduce((s, i) => s + i.tokens, 0);
  let cut = 1;
  let head = items[0].tokens;
  while (cut < items.length - 1 && Math.abs(total / 2 - (head + items[cut].tokens)) < Math.abs(total / 2 - head)) {
    head += items[cut++].tokens;
  }
  const share = total ? head / total : 0;
  const across = box.w >= box.h;
  layout(items.slice(0, cut), across ? { ...box, w: box.w * share } : { ...box, h: box.h * share }, out);
  layout(
    items.slice(cut),
    across ? { ...box, x: box.x + box.w * share, w: box.w * (1 - share) } : { ...box, y: box.y + box.h * share, h: box.h * (1 - share) },
    out,
  );
  return out;
}

export function ContextMap({
  blocks, limit, model, modelIcon, agents, agent, onAgentChange, compaction, view, onViewChange,
  status, onSelect, title = "Context", className,
}: ContextMapProps) {
  const id = React.useId();
  const area = React.useRef<HTMLDivElement>(null);
  const root = React.useRef<HTMLElement>(null);
  useSeen(root);
  const width = useWidth(area) || 640;
  const height = width < 480 ? 220 : 280;
  const [side, setSide] = useControlled(view, "after", onViewChange);
  const [hover, setHover] = React.useState<string | null>(null);
  const [pinned, setPinned] = React.useState<string | null>(null);

  const current = agents?.find((a) => a.id === agent) ?? agents?.[0];
  const size = Math.max(1, current?.limit ?? limit);
  const source = compaction && side === "before" ? compaction.before : blocks;
  const live = source.filter((b) => b.tokens > 0);
  // A part that left keeps its place in the order with no size, so it shrinks away between its neighbours
  const { list, gone, late } = useLeaving(live, 440);
  const used = live.reduce((s, b) => s + b.tokens, 0);
  const free = Math.max(0, size - used);
  const share = used / size;
  const boxes = layout([...list.map((b) => ({ id: b.id, tokens: gone.includes(b.id) ? 0 : b.tokens })), ...(free > 0 ? [{ id: FREE, tokens: free }] : [])], { x: 0, y: 0, w: width, h: height });
  const focus = live.find((b) => b.id === (hover ?? pinned));
  const fate = (b: ContextBlock) =>
    side === "before" && compaction?.summarized?.includes(b.id) ? "summarized"
      : side === "before" && compaction?.dropped?.includes(b.id) ? "dropped"
        : undefined;
  const saved = compaction ? compaction.before.reduce((s, b) => s + b.tokens, 0) - blocks.reduce((s, b) => s + b.tokens, 0) : 0;
  const parts = (n: number) => `${n} ${n === 1 ? "part" : "parts"}`;

  const style = (key: string): React.CSSProperties => {
    const b = boxes.get(key)!;
    const pct = (v: number, of: number) => `${(v / of) * 100}%`;
    return { left: pct(b.x, width), top: pct(b.y, height), width: pct(b.w, width), height: pct(b.h, height) };
  };

  return (
    <section
      ref={root} className={cx("ami ami-context", className)} aria-label={title}
      onKeyDown={(e) => { if (e.key === "Escape") { setPinned(null); setHover(null); } }}
    >
      <Base />
      <PanelStyle />
      <SeriesStyle />
      <MotionStyle />
      <style href="ami-context-2" precedence="ami">{css}</style>
      <header>
        <h3>{title}</h3>
        {agents?.length ? (
          <label>
            <span className="ami-sr">Agent</span>
            {current?.icon && <span className="ami-context__icon" aria-hidden="true">{current.icon}</span>}
            <select value={current?.id} onChange={(e) => onAgentChange?.(e.target.value)}>
              {agents.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
            </select>
          </label>
        ) : (
          model && <span className="ami-context__model">{modelIcon && <span className="ami-context__icon" aria-hidden="true">{modelIcon}</span>}{model}</span>
        )}
        {status && <span role="status" className="ami-context__model">{status}</span>}
        {compaction && (
          <div role="group" aria-label="Compaction" className="ami-seg">
            {(["before", "after"] as const).map((v) => (
              <button key={v} type="button" aria-pressed={side === v} onClick={() => setSide(v)}>{v === "before" ? "Before" : "After"}</button>
            ))}
          </div>
        )}
        <span className="ami-context__used" data-level={share > 1 ? "over" : share >= 0.8 ? "high" : undefined}>
          <b className={status ? "ami-shimmer" : undefined}><Roll text={formatCount(used)} /></b> of {formatCount(size)}, {share > 1 ? <>over by <Roll text={formatCount(used - size)} /></> : <><Roll text={`${Math.round(share * 100)}%`} /> used</>}
        </span>
      </header>
      <div ref={area} className="ami-context__area" style={{ height }}>
        <ul aria-label={title}>
          {list.map((b, i) => {
            const box = boxes.get(b.id)!;
            const roomy = box.w > 62 && box.h > 30;
            return (
              <li key={b.id} style={{ ...style(b.id), "--i": Math.min(i, 12) } as React.CSSProperties} inert={gone.includes(b.id)} data-late={late.includes(b.id) || undefined} data-gone={gone.includes(b.id) || undefined}>
                <button
                  type="button" data-kind={b.kind} data-fate={fate(b)} aria-pressed={pinned === b.id}
                  aria-describedby={focus?.id === b.id ? `${id}-detail` : undefined}
                  onPointerEnter={() => setHover(b.id)} onPointerLeave={() => setHover(null)}
                  onFocus={() => setHover(b.id)} onBlur={() => setHover(null)}
                  onClick={() => { setPinned(pinned === b.id ? null : b.id); onSelect?.(b); }}
                >
                  {!roomy && <span className="ami-sr">{b.label}</span>}
                  {roomy && <span className="ami-context__label">{b.icon && box.w > 96 && <span className="ami-context__icon">{b.icon}</span>}<span>{b.label}</span></span>}
                  {roomy && box.h > 48 && <span>{formatCount(b.tokens)}</span>}
                  <span className="ami-sr">, {KINDS[b.kind]}, {b.tokens.toLocaleString("en")} tokens{fate(b) && `, ${fate(b)}`}</span>
                </button>
              </li>
            );
          })}
          {free > 0 && (
            <li key={FREE} style={style(FREE)}>
              {onSelect ? (
                <button type="button" className="ami-context__free" onClick={() => { setPinned(null); onSelect(null); }}>
                  <span className={boxes.get(FREE)!.w > 62 ? undefined : "ami-sr"}>{formatCount(free)} free</span>
                </button>
              ) : (
                <div className="ami-context__free"><span className={boxes.get(FREE)!.w > 62 ? undefined : "ami-sr"}>{formatCount(free)} free</span></div>
              )}
            </li>
          )}
        </ul>
      </div>
      <div id={`${id}-detail`}><div key={focus?.id ?? (compaction ? "compacted" : "none")} className="ami-context__line ami-swap">
        {focus ? (
          <>
            <b>{focus.label}</b>
            <span>{KINDS[focus.kind]}, {focus.tokens.toLocaleString("en")} tokens, {((focus.tokens / size) * 100).toFixed(1)}%</span>
            {fate(focus) && <span>{fate(focus) === "summarized" ? "Summarized" : "Dropped"} in the compaction</span>}
            {focus.detail && <span>{focus.detail}</span>}
            {focus.items?.map((it, i) => <span key={i} className="ami-context__item">{it.icon}{it.label}</span>)}
          </>
        ) : compaction ? (
          <span>
            Compaction summarized {parts(compaction.summarized?.length ?? 0)}, dropped {parts(compaction.dropped?.length ?? 0)}
            {saved > 0 && ` and freed ${formatCount(saved)} tokens`}.
          </span>
        ) : compaction === null ? (
          <span>Not compacted yet.</span>
        ) : (
          <span>{live.length ? "Point at a part for its details." : "Nothing in context yet."}</span>
        )}
      </div></div>
    </section>
  );
}

const css = `
.ami-context { width: 100%; border: 1px solid var(--line); border-radius: 12px; background: var(--surface); }
.ami-context > header { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 12px; min-height: 52px; padding: 9px 16px; }
.ami-context h3 { font-size: 14px; font-weight: 600; }
.ami-context > header label, .ami-context__model { display: inline-flex; align-items: center; gap: 6px; color: var(--muted); }
.ami-context select { min-height: 30px; padding: 2px 6px; border: 1px solid var(--line); border-radius: 6px; background: var(--surface); color: var(--ink); }
.ami-context__icon { display: inline-grid; flex: none; width: 14px; height: 14px; }
.ami-context__icon svg { width: 100%; height: 100%; }
.ami-context__used { margin-left: auto; color: var(--muted); }
.ami-context__used b { color: var(--ink); font-weight: 600; }
.ami-context__used[data-level="high"] { color: var(--warn); }
.ami-context__used[data-level="over"] { color: var(--bad); }
.ami-context__area { position: relative; margin: 0 5px; }
.ami-context__area > ul { position: absolute; inset: 0; }
.ami-context__area li { position: absolute; padding: 1px; transition: left 420ms var(--ease), top 420ms var(--ease), width 420ms var(--ease), height 420ms var(--ease), opacity 300ms; animation: ami-context-in 320ms calc(var(--i, 0) * 45ms) backwards; }
.ami-context[data-unseen] .ami-context__area li { animation-play-state: paused; }
.ami-context__area li[data-late] { animation: ami-context-grow 420ms var(--ease); overflow: hidden; }
.ami-context__area li[data-gone] { opacity: 0; pointer-events: none; overflow: hidden; }
.ami-context__area button { transition: box-shadow 140ms; }
.ami-context__area li > * { display: flex; flex-direction: column; align-items: flex-start; width: 100%; height: 100%; padding: 6px 9px; border: 0; border-radius: 3px; overflow: hidden; text-align: left; font-size: 13px; line-height: 1.35; white-space: nowrap; }
.ami-context__area button { cursor: pointer; --dye: var(--ink); --depth: 7%; background: color-mix(in srgb, var(--dye) var(--depth), var(--surface)); color: var(--ink); }
.ami-context__area button[data-kind="system"] { --depth: 100%; color: var(--surface); }
.ami-context__area button[data-kind="tools"] { --depth: 13%; }
.ami-context__area button[data-kind="memory"] { --dye: var(--c3); --depth: 22%; }
.ami-context__area button[data-kind="file"] { --dye: var(--c1); --depth: 16%; }
.ami-context__area button[data-kind="chat"] { --dye: var(--c1); --depth: 38%; }
.ami-context__area button[data-kind="result"] { --dye: var(--c2); --depth: 18%; }
.ami-context__area button[data-kind="summary"] { --dye: var(--c2); --depth: 38%; }
.ami-context__area button:hover, .ami-context__area button[aria-pressed="true"] { box-shadow: inset 0 0 0 2px var(--ink); }
.ami-context__area button:is([data-kind="system"]):is(:hover, [aria-pressed="true"]) { box-shadow: inset 0 0 0 2px var(--surface), 0 0 0 1px var(--ink); }
.ami-context__area button:focus-visible { outline-offset: 0; }
.ami-context__area li:has(:focus-visible) { z-index: 1; }
.ami-context__area button[data-fate="dropped"] > span { text-decoration: line-through; }
.ami-context__label { display: flex; align-items: center; gap: 6px; max-width: 100%; font-weight: 500; }
.ami-context__label > span:last-child { overflow: hidden; text-overflow: ellipsis; }
.ami-context__area .ami-context__free { background: radial-gradient(circle at 4px 4px, var(--strong) 0.9px, transparent 1.2px) 0 0 / 8px 8px; color: var(--muted); }
.ami-context__free > span:not(.ami-sr) { padding: 0 5px; margin: -1px -4px; background: var(--bg); border-radius: 2px; }
.ami-context__line.ami-swap { animation-duration: 160ms; }
.ami-context__line { display: flex; flex-wrap: wrap; align-items: center; gap: 0 12px; min-height: 44px; padding: 10px 16px 12px; color: var(--muted); }
.ami-context__line b { color: var(--ink); font-weight: 600; }
.ami-context__item { display: inline-flex; align-items: center; gap: 5px; }
.ami-context__item svg { width: 14px; height: 14px; }
@keyframes ami-context-in { from { opacity: 0; } }
@keyframes ami-context-grow { from { width: 0; height: 0; opacity: 0; } }
`;
