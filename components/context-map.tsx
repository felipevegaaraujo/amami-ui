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

/* amami:shared core controlled width series panel */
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
  .ami *, .ami *::before, .ami *::after { animation: none !important; transition: none !important; }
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
  const share = head / total;
  const across = box.w >= box.h;
  layout(items.slice(0, cut), across ? { ...box, w: box.w * share } : { ...box, h: box.h * share }, out);
  layout(
    items.slice(cut),
    across ? { ...box, x: box.x + box.w * share, w: box.w * (1 - share) } : { ...box, y: box.y + box.h * share, h: box.h * (1 - share) },
    out,
  );
  return out;
}

const short = (n: number) => (n < 1000 ? String(Math.round(n)) : n < 1e6 ? `${+(n / 1000).toFixed(n < 1e5 ? 1 : 0)}k` : `${+(n / 1e6).toFixed(2)}M`);

export function ContextMap({
  blocks, limit, model, modelIcon, agents, agent, onAgentChange, compaction, view, onViewChange,
  status, onSelect, title = "Context", className,
}: ContextMapProps) {
  const id = React.useId();
  const area = React.useRef<HTMLDivElement>(null);
  const width = useWidth(area) || 640;
  const height = width < 480 ? 220 : 280;
  const [side, setSide] = useControlled(view, "after", onViewChange);
  const [hover, setHover] = React.useState<string | null>(null);
  const [pinned, setPinned] = React.useState<string | null>(null);

  const current = agents?.find((a) => a.id === agent) ?? agents?.[0];
  const size = Math.max(1, current?.limit ?? limit);
  const source = compaction && side === "before" ? compaction.before : blocks;
  const live = source.filter((b) => b.tokens > 0);
  const used = live.reduce((s, b) => s + b.tokens, 0);
  const free = Math.max(0, size - used);
  const share = used / size;
  const boxes = layout([...live, ...(free > 0 ? [{ id: FREE, tokens: free }] : [])], { x: 0, y: 0, w: width, h: height });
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
      className={cx("ami ami-context", className)} aria-label={title}
      onKeyDown={(e) => { if (e.key === "Escape") { setPinned(null); setHover(null); } }}
    >
      <Base />
      <PanelStyle />
      <SeriesStyle />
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
          <b>{short(used)}</b> of {short(size)}, {share > 1 ? `over by ${short(used - size)}` : `${Math.round(share * 100)}% used`}
        </span>
      </header>
      <div ref={area} className="ami-context__area" style={{ height }}>
        <ul aria-label={title}>
          {live.map((b) => {
            const box = boxes.get(b.id)!;
            const roomy = box.w > 62 && box.h > 30;
            return (
              <li key={b.id} style={style(b.id)}>
                <button
                  type="button" data-kind={b.kind} data-fate={fate(b)} aria-pressed={pinned === b.id}
                  aria-describedby={focus?.id === b.id ? `${id}-detail` : undefined}
                  onPointerEnter={() => setHover(b.id)} onPointerLeave={() => setHover(null)}
                  onFocus={() => setHover(b.id)} onBlur={() => setHover(null)}
                  onClick={() => { setPinned(pinned === b.id ? null : b.id); onSelect?.(b); }}
                >
                  {!roomy && <span className="ami-sr">{b.label}</span>}
                  {roomy && <span className="ami-context__label">{b.icon && box.w > 96 && <span className="ami-context__icon">{b.icon}</span>}<span>{b.label}</span></span>}
                  {roomy && box.h > 48 && <span>{short(b.tokens)}</span>}
                  <span className="ami-sr">, {KINDS[b.kind]}, {b.tokens.toLocaleString("en")} tokens{fate(b) && `, ${fate(b)}`}</span>
                </button>
              </li>
            );
          })}
          {free > 0 && (
            <li key={FREE} style={style(FREE)}>
              {onSelect ? (
                <button type="button" className="ami-context__free" onClick={() => { setPinned(null); onSelect(null); }}>
                  <span className={boxes.get(FREE)!.w > 62 ? undefined : "ami-sr"}>{short(free)} free</span>
                </button>
              ) : (
                <div className="ami-context__free"><span className={boxes.get(FREE)!.w > 62 ? undefined : "ami-sr"}>{short(free)} free</span></div>
              )}
            </li>
          )}
        </ul>
      </div>
      <div id={`${id}-detail`} className="ami-context__line">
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
            {saved > 0 && ` and freed ${short(saved)} tokens`}.
          </span>
        ) : compaction === null ? (
          <span>Not compacted yet.</span>
        ) : (
          <span>{live.length ? "Point at a part for its details." : "Nothing in context yet."}</span>
        )}
      </div>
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
.ami-context__area li { position: absolute; padding: 1px; transition: left 420ms var(--ease), top 420ms var(--ease), width 420ms var(--ease), height 420ms var(--ease); animation: ami-context-in 320ms; }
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
.ami-context__line { display: flex; flex-wrap: wrap; align-items: center; gap: 0 12px; min-height: 44px; padding: 10px 16px 12px; color: var(--muted); }
.ami-context__line b { color: var(--ink); font-weight: 600; }
.ami-context__item { display: inline-flex; align-items: center; gap: 5px; }
.ami-context__item svg { width: 14px; height: 14px; }
@keyframes ami-context-in { from { opacity: 0; } }
`;
