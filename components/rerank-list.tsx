"use client";

import * as React from "react";

/*
 * Rerank List: search results in the order the vector search found them, scored again and
 * moved to where they belong. A line marks what goes into the prompt. Self-contained; MIT, amami-ui.
 */

export type RerankChunk = {
  id: string;
  title: string;
  snippet?: string;
  source?: { name: string; logo?: React.ReactNode };
  /** The vector search's score, 0 to 1. Sets the order chunks come in */
  similarity: number;
  /** The reranker's score, 0 to 1. Sets the order they end in */
  relevance: number;
};
export type RerankQuery = { id: string; query: string; chunks: RerankChunk[]; topK?: number };

export type RerankListProps = {
  /** Several play one after the other */
  queries: RerankQuery[];
  model?: { id: string; name: string; subtitle?: string };
  /** How many chunks go into the prompt */
  topK?: number;
  /** Scores chunks one by one and goes on to the next question. Off, it shows the result */
  autoPlay?: boolean;
  className?: string;
};

/* amami:shared core flip panel icon motion seen */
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
/* amami:end */

const STEP = 420;
const HOLD = 5200;
const score = (n: number) => (Number.isFinite(n) ? Math.min(1, Math.max(0, n)) : 0);
const rank = (chunks: RerankChunk[], by: "similarity" | "relevance") =>
  chunks.map((c, i) => ({ c, i })).sort((a, b) => score(b.c[by]) - score(a.c[by]) || a.i - b.i).map((x) => x.c);

export function RerankList({ queries, model, topK = 3, autoPlay = true, className }: RerankListProps) {
  const id = React.useId();
  const root = React.useRef<HTMLElement>(null);
  const list = React.useRef<HTMLUListElement>(null);
  const [at, setAt] = React.useState(0);
  const [playing, setPlaying] = React.useState(autoPlay);
  // Chunks scored so far; one past the last means they have moved
  const [step, setStep] = React.useState(autoPlay ? 0 : Infinity);
  const [held, setHeld] = React.useState(false);
  const [focus, setFocus] = React.useState<string | null>(null);
  useFlip(list);
  useSeen(root);

  const index = queries.length ? Math.min(at, queries.length - 1) : 0;
  const query = queries[index];
  const chunks = query?.chunks ?? [];
  const found = rank(chunks, "similarity");
  const sorted = step > chunks.length;
  const order = sorted ? rank(chunks, "relevance") : found;
  const keep = Math.max(0, Math.min(chunks.length, Math.floor(query?.topK ?? topK)));
  const tab = order.some((c) => c.id === focus) ? focus : order[0]?.id;

  const go = (to: number, result: boolean) => {
    setAt((to + queries.length) % queries.length);
    setStep(result ? Infinity : 0);
    setFocus(null);
  };
  // Without motion there is nothing to play: show the result
  React.useEffect(() => {
    if (!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    setPlaying(false);
    setStep(Infinity);
  }, []);
  React.useEffect(() => {
    if (!playing || held || !chunks.length) return;
    if (sorted && queries.length < 2) { setPlaying(false); return; }
    const timer = setTimeout(() => (sorted ? go(index + 1, false) : setStep(step + 1)), sorted ? HOLD : step === 0 ? 1100 : STEP);
    return () => clearTimeout(timer);
  });

  const toggle = () => {
    if (!playing && sorted) setStep(0);
    setPlaying(!playing);
  };
  const summary = sorted ? keep === 0 ? "No chunk goes into the prompt" : keep === chunks.length ? `All ${keep} go into the prompt` : `Top ${keep} of ${chunks.length} go into the prompt`
    : step === 0 ? `${chunks.length} chunks found` : `Scoring ${Math.min(step, chunks.length)} of ${chunks.length}`;

  return (
    <section ref={root} className={cx("ami ami-panel ami-rerank", className)} aria-label={query ? `Search results for: ${query.query}` : "Search results"}>
      <Base />
      <PanelStyle />
      <MotionStyle />
      <style href="ami-rerank-1" precedence="ami">{css}</style>
      <header className="ami-head">
        <h3>{model?.name ?? "Reranker"}</h3>
        {model?.subtitle && <span>{model.subtitle}</span>}
        <span className="ami-head__end">
          {queries.length > 1 && !playing && (
            <>
              <button type="button" className="ami-btn" data-kind="quiet" aria-label="Previous question" onClick={() => go(index - 1, true)}><Icon name="left" size={14} /></button>
              <span>{index + 1} of {queries.length}</span>
              <button type="button" className="ami-btn" data-kind="quiet" aria-label="Next question" onClick={() => go(index + 1, true)}><Icon name="right" size={14} /></button>
            </>
          )}
          {chunks.length > 0 && <button type="button" className="ami-btn" onClick={toggle}><Icon name={playing ? "pause" : "play"} size={14} />{playing ? "Pause" : "Play"}</button>}
        </span>
      </header>
      {query && <p key={query.id} className="ami-rerank__query ami-swap" dir="auto"><Icon name="search" size={14} /><span>{query.query}</span></p>}
      {!chunks.length ? <p className="ami-rerank__none">{query ? "The search found nothing for this question." : "Search results show up here once the agent asks something."}</p> : (
        <>
          <div className="ami-rerank__cols" aria-hidden="true"><span><span key={String(sorted)} className="ami-swap">{sorted ? "Reranked" : "As found"}</span></span><span>Similarity</span><span>Relevance</span></div>
          <ul
            ref={list} role="listbox" aria-multiselectable="true" aria-label={`Chunks, ${sorted ? "by relevance" : "as found"}`} aria-describedby={`${id}-key`}
            onPointerEnter={() => setHeld(true)} onPointerLeave={(e) => setHeld(e.currentTarget.contains(document.activeElement))}
            onFocus={() => setHeld(true)} onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setHeld(false); }}
            onKeyDown={(e) => {
              const here = order.findIndex((c) => c.id === tab);
              const to = { ArrowDown: here + 1, ArrowUp: here - 1, Home: 0, End: order.length - 1 }[e.key];
              if (to === undefined) return;
              e.preventDefault();
              if (!order[to]) return;
              setFocus(order[to].id);
              e.currentTarget.querySelectorAll<HTMLElement>("[role=option]")[to]?.focus();
            }}
          >
            {order.map((c, i) => {
              const from = found.indexOf(c);
              const done = sorted || from < step;
              const moved = from - i;
              const inside = sorted && i < keep;
              const now = playing && !sorted && from === step - 1;
              const move = !sorted ? "" : moved > 0 ? `Up ${moved}` : moved < 0 ? `Down ${-moved}` : "Same";
              return (
                <li
                  key={`${query.id}/${c.id}`} role="option" className="ami-in" style={{ "--i": from } as React.CSSProperties} data-flip={`${query.id}/${c.id}`}
                  data-in={inside || undefined} data-out={(sorted && !inside) || undefined} data-now={now || undefined} aria-selected={inside} tabIndex={c.id === tab ? 0 : -1}
                  onFocus={() => setFocus(c.id)}
                >
                  {sorted && keep > 0 && i === keep && <span className="ami-rerank__cut ami-grow-x" />}
                  <span className="ami-rerank__rank"><span className="ami-sr">Rank </span>{i + 1}{move && <small className="ami-swap" data-up={moved > 0 || undefined}>{move}</small>}</span>
                  <span className={cx("ami-rerank__text", now && "ami-shimmer")}>
                    <span><b dir="auto" title={c.title}>{c.title}</b>{c.source && <span className="ami-rerank__source">{c.source.logo}{c.source.name}</span>}</span>
                    {c.snippet && <span dir="auto" title={c.snippet}>{c.snippet}</span>}
                  </span>
                  <span className="ami-rerank__score"><i><u style={{ transform: `scaleX(${score(c.similarity)})` }} /></i><span className="ami-sr">, similarity </span>{score(c.similarity).toFixed(2)}</span>
                  <span className="ami-rerank__score" data-main><i><u style={{ transform: `scaleX(${done ? score(c.relevance) : 0})` }} /></i><span>{done && <span className="ami-swap"><span className="ami-sr">, relevance </span>{score(c.relevance).toFixed(2)}</span>}</span>{sorted && <span className="ami-sr">{inside ? ", in the prompt" : ", left out"}</span>}</span>
                </li>
              );
            })}
          </ul>
          <p id={`${id}-key`} className="ami-rerank__foot">{summary}</p>
          <span className="ami-sr" role="status">{sorted && keep > 0 ? `Into the prompt: ${order.slice(0, keep).map((c) => c.title).join(", ")}` : ""}</span>
        </>
      )}
    </section>
  );
}

const css = `
.ami-rerank { container-type: inline-size; }
.ami-rerank header .ami-head__end > span { color: var(--muted); font-size: 12px; }
.ami-rerank header .ami-head__end { gap: 4px; }
.ami-rerank header .ami-btn[data-kind="quiet"] { width: 32px; padding: 0; }
.ami-rerank__query { display: flex; gap: 10px; padding: 13px 16px; font-size: 16px; font-weight: 500; letter-spacing: -0.01em; }
.ami-rerank__query svg { margin-top: 5px; color: var(--muted); }
.ami-rerank__query > span { min-width: 0; overflow-wrap: anywhere; }
.ami-rerank__cols, .ami-rerank li { display: grid; grid-template-columns: 52px minmax(0, 1fr) 124px 124px; align-items: center; gap: 0 18px; padding: 0 16px; }
.ami-rerank__cols { min-height: 30px; border-block: 1px solid var(--line); background: var(--bg); color: var(--muted); font-size: 12px; }
.ami-rerank__cols > span:first-child { grid-column: 1 / 3; }
.ami-rerank__cols > span > span { display: inline-block; }
.ami-rerank > ul { max-height: 610px; overflow-x: hidden; overflow-y: auto; }
.ami-rerank li { position: relative; min-height: 59px; border-bottom: 1px solid var(--line); background: var(--surface); transition: background-color 320ms; }
/* Fades only: a moving entrance would be taken for a change of rank */
.ami-rerank li.ami-in { animation-name: ami-rerank-in; }
.ami-rerank li:last-child { border-bottom: 0; }
.ami-rerank li:focus-visible { outline-offset: -2px; z-index: 1; }
.ami-rerank li[data-in] { background: var(--bg); }
/* The line between what is used and what is left out */
.ami-rerank__cut { position: absolute; top: -1px; left: 0; right: 0; height: 1px; background: var(--ink); animation-delay: 260ms !important; }
.ami-rerank__rank { font-weight: 500; line-height: 1.3; }
.ami-rerank__rank small { display: block; color: var(--muted); font-size: 12px; font-weight: 400; white-space: nowrap; }
.ami-rerank__rank small[data-up] { color: var(--good); }
.ami-rerank__text { min-width: 0; line-height: 1.4; }
.ami-rerank__text > span { display: flex; align-items: center; gap: 10px; min-width: 0; }
.ami-rerank__text > span + span { display: block; overflow: hidden; color: var(--muted); font-size: 13px; text-overflow: ellipsis; white-space: nowrap; }
.ami-rerank__text b { min-width: 0; overflow: hidden; font-weight: 500; text-overflow: ellipsis; white-space: nowrap; transition: color 320ms; }
.ami-rerank li[data-out] b { color: var(--muted); }
.ami-rerank__source { flex: none; display: inline-flex; align-items: center; gap: 5px; color: var(--muted); font-size: 12px; }
.ami-rerank__score { display: flex; align-items: center; gap: 10px; min-width: 0; color: var(--muted); font-size: 13px; }
.ami-rerank__score > span:not(.ami-sr) { min-width: 27px; min-height: 19px; }
.ami-rerank__score .ami-swap { display: inline-block; }
.ami-rerank__score[data-main] { color: var(--ink); }
.ami-rerank__score i { flex: 1; height: 4px; border-radius: 2px; background: var(--fill); overflow: hidden; }
.ami-rerank li[data-in] .ami-rerank__score i { background: var(--line); }
.ami-rerank__score u { display: block; height: 100%; background: var(--c, var(--strong)); transform-origin: left; transition: transform 420ms var(--ease), background-color 320ms; }
.ami-rerank__score[data-main] { --c: var(--ink); }
.ami-rerank li[data-now] .ami-rerank__score[data-main] { --c: var(--accent); }
.ami-rerank li[data-out] .ami-rerank__score[data-main] { --c: var(--strong); color: var(--muted); }
.ami-rerank__foot { padding: 10px 16px; border-top: 1px solid var(--line); color: var(--muted); }
.ami-rerank__none { padding: 4px 16px 18px; color: var(--muted); }
@keyframes ami-rerank-in { from { opacity: 0; } }
@container (max-width: 640px) {
  .ami-rerank__cols, .ami-rerank li { grid-template-columns: 46px minmax(0, 1fr) 34px 34px; gap: 0 10px; }
  .ami-rerank__cols > span + span { font-size: 0; }
  .ami-rerank__cols > span + span::after { content: "Sim"; font-size: 12px; }
  .ami-rerank__cols > span:last-child::after { content: "Rel"; }
  .ami-rerank__cols > span + span, .ami-rerank__score { justify-content: flex-end; text-align: right; }
  .ami-rerank__score i { display: none; }
}
@container (max-width: 420px) {
  .ami-rerank__source { display: none !important; }
  .ami-rerank__text { padding: 9px 0; }
  .ami-rerank__text b { display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; white-space: normal; }
  .ami-rerank__text > span + span { display: none; }
}
`;
