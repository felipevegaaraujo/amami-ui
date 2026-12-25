"use client";

import * as React from "react";

/*
 * Cited Answer: a finished answer next to the passages it rests on. Point at a number to see
 * which sentence it backs, open it to read the quote. Self-contained; MIT, amami-ui.
 */

export type CitedSegment = {
  text: string;
  /** Source ids. Ids that aren't in `sources` are skipped. */
  cite?: string[];
  /** Starts a new paragraph */
  paragraph?: boolean;
};

export type CitedSource = {
  id: string;
  title: string;
  site: string;
  url?: string;
  date?: string;
  /** The passage the answer used */
  quote?: string;
  /** Exact phrases to mark in the quote. Without it, words shared with the citing sentences are marked. */
  highlight?: string[];
  icon?: React.ReactNode;
};

export type CitedAnswerProps = {
  segments: CitedSegment[];
  sources: CitedSource[];
  /** Pages read while searching */
  pagesRead?: number;
  /** Id of the source that is open at first */
  defaultOpen?: string;
  /** Takes over "Open source"; without it the url opens in a new tab */
  onOpenSource?: (source: CitedSource) => void;
  onPreviewChange?: (id: string | null) => void;
  action?: { label: string; onClick: () => void };
  className?: string;
};

/* amami:shared core motion seen panel icon */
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

const words = (text: string) => text.match(/[\p{L}]{5,}|\d[\d.,]*\d|\d/gu) ?? [];
const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** The quote with the phrases that back the answer marked. */
function marked(source: CitedSource, segments: CitedSegment[]) {
  const quote = source.quote ?? "";
  const said = source.highlight ?? segments.filter((s) => s.cite?.includes(source.id)).flatMap((s) => words(s.text));
  const phrases = [...new Set(said.filter((p) => p.trim()))].sort((a, b) => b.length - a.length).map(escape);
  if (!phrases.length) return quote;
  const whole = source.highlight ? `(${phrases.join("|")})` : `(?<![\\p{L}\\p{N}])(${phrases.join("|")})(?![\\p{L}\\p{N}])`;
  return quote.split(new RegExp(whole, "giu")).map((t, i) => (i % 2 ? <mark key={i}>{t}</mark> : t));
}

export function CitedAnswer({
  segments, sources, pagesRead, defaultOpen, onOpenSource, onPreviewChange, action, className,
}: CitedAnswerProps) {
  const id = React.useId();
  const rows = React.useRef(new Map<string, HTMLButtonElement>());
  const [open, setOpen] = React.useState<string | null>(defaultOpen ?? null);
  const [over, setOver] = React.useState<string | null>(null);
  const [note, setNote] = React.useState("");
  const lit = over ?? open;
  const root = React.useRef<HTMLElement>(null);
  useSeen(root);

  const toggle = (next: string | null) => {
    setOpen(next);
    setNote("");
    onPreviewChange?.(next);
  };
  const copy = async (source: CitedSource) => {
    try {
      await navigator.clipboard.writeText(source.quote ?? "");
      setNote("Quote copied");
    } catch {
      setNote("Copying is blocked here. Select the quote instead.");
    }
  };
  const point = (source: string) => ({
    onPointerEnter: () => setOver(source), onPointerLeave: () => setOver(null),
    onFocus: () => setOver(source), onBlur: () => setOver(null),
  });

  const paragraphs: { segment: CitedSegment; at: number }[][] = [];
  segments.forEach((segment, at) => {
    if (segment.paragraph || !paragraphs.length) paragraphs.push([]);
    paragraphs.at(-1)!.push({ segment, at });
  });

  const move = (e: React.KeyboardEvent, i: number) => {
    const to = { ArrowDown: i + 1, ArrowRight: i + 1, ArrowUp: i - 1, ArrowLeft: i - 1, Home: 0, End: sources.length - 1 }[e.key];
    if (to === undefined || !sources[to]) return;
    e.preventDefault();
    rows.current.get(sources[to].id)?.focus();
  };

  return (
    <section
      ref={root} className={cx("ami ami-cited", className)} aria-label="Answer with sources"
      onKeyDown={(e) => {
        if (e.key !== "Escape" || !open) return;
        e.stopPropagation();
        rows.current.get(open)?.focus();
        toggle(null);
      }}
    >
      <Base />
      <PanelStyle />
      <MotionStyle />
      <style href="ami-cited-1" precedence="ami">{css}</style>
      <div className="ami-panel">
        <div className="ami-cited__text" dir="auto" data-over={(over && segments.some((s) => s.cite?.includes(over))) || undefined}>
          {!segments.length && <p>The answer will appear here.</p>}
          {paragraphs.map((list, p) => (
            <p key={p}>
              {list.map(({ segment, at }) => {
                const cites = [...new Set(segment.cite)].map((c) => sources.findIndex((s) => s.id === c)).filter((n) => n >= 0);
                if (!cites.length) return <React.Fragment key={at}>{segment.text}</React.Fragment>;
                // The last word and its numbers stay on one line
                const [, lead, body, last, tail] = /^(\s*)([\s\S]*?)(\S*)(\s*)$/.exec(segment.text)!;
                return (
                  <React.Fragment key={at}>
                    {lead}
                    <span className="ami-cited__claim" data-lit={cites.some((n) => sources[n].id === lit) || undefined}>
                      {body}
                      <span className="ami-cited__hold">
                        {last}
                        {cites.map((n) => {
                          const s = sources[n];
                          return (
                            <button
                              key={s.id} type="button" className="ami-cited__num" data-lit={s.id === lit || undefined} {...point(s.id)}
                              aria-label={`Source ${n + 1}: ${s.site}, ${s.title}`} aria-expanded={open === s.id} aria-controls={`${id}-${s.id}`}
                              onClick={() => toggle(open === s.id ? null : s.id)}
                            >
                              {n + 1}
                            </button>
                          );
                        })}
                      </span>
                    </span>
                    {tail}
                  </React.Fragment>
                );
              })}
            </p>
          ))}
          {action && <button type="button" className="ami-btn" onClick={action.onClick}>{action.label}</button>}
        </div>
        <div className="ami-cited__side">
          <h3>
            {sources.length} {sources.length === 1 ? "source" : "sources"}
            {pagesRead !== undefined && <span>, {pagesRead} pages read</span>}
          </h3>
          <ol>
            {sources.map((s, i) => (
              <li key={s.id} className="ami-in" style={{ "--i": i } as React.CSSProperties}>
                <button
                  ref={(n) => { if (n) rows.current.set(s.id, n); else rows.current.delete(s.id); }}
                  type="button" className="ami-cited__row" data-lit={s.id === lit || undefined} {...point(s.id)}
                  aria-expanded={open === s.id} aria-controls={`${id}-${s.id}`} onClick={() => toggle(open === s.id ? null : s.id)} onKeyDown={(e) => move(e, i)}
                >
                  <span className="ami-cited__no" aria-hidden="true">{i + 1}</span>
                  <span><b>{s.icon}{s.site}</b><span>{s.title}</span></span>
                  <Icon name={open === s.id ? "up" : "down"} size={14} />
                </button>
                <div id={`${id}-${s.id}`} role="region" aria-label={`Quote from ${s.site}`} className="ami-fold" data-open={open === s.id || undefined} inert={open !== s.id}>
                  <div>
                    <div className="ami-cited__quote">
                      {s.quote ? <blockquote key={`${open === s.id}`}>{marked(s, segments)}</blockquote> : <p>No passage was saved for this source.</p>}
                      {s.date && <p>{s.date}</p>}
                      <div>
                        {s.quote && <button type="button" className="ami-btn" onClick={() => copy(s)}>Copy quote</button>}
                        {onOpenSource
                          ? <button type="button" className="ami-btn" onClick={() => onOpenSource(s)}>Open source</button>
                          : s.url && <a className="ami-btn" href={s.url} target="_blank" rel="noreferrer">Open source</a>}
                      </div>
                      {open === s.id && note && <p key={note} className="ami-swap">{note}</p>}
                    </div>
                  </div>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </div>
      <span role="status" className="ami-sr">{note}</span>
    </section>
  );
}

const css = `
.ami-cited { container-type: inline-size; width: 100%; }
.ami-cited > .ami-panel { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 340px); }
.ami-cited__text { display: grid; align-content: start; justify-items: start; gap: 14px; padding: 20px 24px 24px; font-size: 15px; line-height: 1.6; }
.ami-cited__text p { max-width: 66ch; overflow-wrap: anywhere; transition: color 200ms; }
.ami-cited__text[data-over] p { color: var(--muted); }
.ami-cited__text[data-over] .ami-cited__claim[data-lit] { color: var(--ink); }
.ami-cited__text .ami-btn { margin-top: 4px; font-size: 14px; }
.ami-cited__claim { border-radius: 3px; -webkit-box-decoration-break: clone; box-decoration-break: clone; transition: background-color 200ms, color 200ms; }
.ami-cited__claim[data-lit] { background: color-mix(in srgb, var(--accent) 12%, var(--surface)); }
.ami-cited__hold { white-space: nowrap; }
.ami-cited__num { position: relative; min-width: 17px; margin-left: 3px; padding: 0 4px; border: 1px solid var(--line); border-radius: 4px; background: var(--surface); color: var(--muted); font-size: 12px; line-height: 16px; vertical-align: 1px; cursor: pointer; transition: border-color 200ms, color 200ms; }
.ami-cited__num::after { content: ""; position: absolute; inset: -5px -2px; }
.ami-cited__num:is(:hover, [data-lit]) { border-color: var(--accent); color: var(--accent); }
.ami-cited__side { border-left: 1px solid var(--line); }
.ami-cited h3 { padding: 16px 16px 12px; font-size: 14px; font-weight: 600; letter-spacing: -0.02em; }
.ami-cited h3 span { color: var(--muted); font-weight: 400; letter-spacing: 0; }
.ami-cited ol > li { border-top: 1px solid var(--line); }
.ami-cited__row { display: grid; grid-template-columns: 18px minmax(0, 1fr) 14px; align-items: start; gap: 8px; width: 100%; padding: 10px 16px; border: 0; background: none; text-align: left; cursor: pointer; transition: background-color 200ms; }
.ami-cited__row:is(:hover, [data-lit]) { background: var(--bg); }
.ami-cited__row:focus-visible { outline-offset: -3px; }
.ami-cited__row > .ami-icon { margin-top: 3px; color: var(--muted); }
.ami-cited__no { color: var(--muted); }
.ami-cited__row[data-lit] .ami-cited__no { color: var(--accent); font-weight: 600; }
.ami-cited__row b { display: flex; align-items: center; gap: 6px; font-weight: 500; }
.ami-cited__row > span > span { display: block; overflow: hidden; color: var(--muted); text-overflow: ellipsis; white-space: nowrap; }
.ami-cited__quote { display: grid; gap: 10px; padding: 4px 16px 16px 42px; }
.ami-cited__quote blockquote { margin: 0; padding-left: 12px; border-left: 2px solid var(--strong); color: var(--body); line-height: 1.6; overflow-wrap: anywhere; }
.ami-cited__quote mark { border-radius: 2px; background: color-mix(in srgb, var(--accent) 14%, var(--surface)); color: var(--ink); }
.ami-cited .ami-fold[data-open] mark { animation: ami-cited-mark 500ms var(--ease) 180ms backwards; }
@keyframes ami-cited-mark { from { background-color: transparent; } }
.ami-cited__quote p { color: var(--muted); font-size: 12px; }
.ami-cited__quote > div { display: flex; flex-wrap: wrap; gap: 8px; }
.ami-cited__quote a { text-decoration: none; }
@container (max-width: 720px) {
  .ami-cited > .ami-panel { grid-template-columns: minmax(0, 1fr); }
  .ami-cited__side { border: 0; border-top: 1px solid var(--line); }
  .ami-cited__text { padding: 16px 16px 20px; }
}
`;
