"use client";

import * as React from "react";

/*
 * Notification Stack: a few notices as one small pile. Dismiss the front one and the next moves up.
 * Self-contained; MIT, amami-ui.
 */

export type Notice = {
  id: string;
  badge?: string;
  title: string;
  text?: React.ReactNode;
  /** `external` opens a new tab */
  action?: { label: string; href?: string; onClick?: () => void; external?: boolean };
};
export type NotificationStackProps = {
  /** Front one first */
  notices: Notice[];
  onDismiss?: (notice: Notice) => void;
} & Omit<React.ComponentPropsWithRef<"section">, "children">;

/* amami:shared core panel icon motion */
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
/* amami:end */

const LEAVE = 280;

export function NotificationStack({ notices, onDismiss, className, ref, ...rest }: NotificationStackProps) {
  const id = React.useId();
  const front = React.useRef<HTMLButtonElement>(null);
  const end = React.useRef<HTMLParagraphElement>(null);
  const timers = React.useRef(new Set<ReturnType<typeof setTimeout>>());
  // "leaving" is still on the page and on its way out
  const [state, setState] = React.useState<Record<string, "leaving" | "gone">>({});
  const wantFocus = React.useRef(false);

  React.useEffect(() => { const all = timers.current; return () => { all.forEach(clearTimeout); all.clear(); }; }, []);
  // A notice that left the props may come back later under the same id
  React.useEffect(() => {
    setState((s) => {
      const kept = Object.entries(s).filter(([key, v]) => v === "leaving" || notices.some((n) => n.id === key));
      return kept.length === Object.keys(s).length ? s : Object.fromEntries(kept);
    });
  }, [notices]);
  React.useLayoutEffect(() => {
    if (!wantFocus.current) return;
    wantFocus.current = false;
    (front.current ?? end.current)?.focus();
  });

  // The pile takes the height of its tallest card; it shrinks smoothly when that one is gone
  const pile = React.useRef<HTMLElement>(null);
  React.useImperativeHandle(ref, () => pile.current!, []);
  const last = React.useRef<number | null>(null);
  const glide = React.useRef<Animation | null>(null);
  React.useLayoutEffect(() => {
    const el = pile.current;
    if (!el) return;
    const from = glide.current?.playState === "running" ? el.offsetHeight : last.current;
    glide.current?.cancel();
    const to = el.offsetHeight;
    last.current = to;
    if (from === null || Math.abs(from - to) < 2 || !el.animate || !window.matchMedia || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    glide.current = el.animate([{ height: `${from}px` }, { height: `${to}px` }], { duration: 260, easing: "cubic-bezier(0.2, 0.8, 0.2, 1)" });
  });

  // Kept here while they leave, also when the parent has dropped them already
  const kept = React.useRef(new Map<string, Notice>());
  const waiting = notices.filter((n) => !state[n.id]);
  const leaving = Object.keys(state).filter((key) => state[key] === "leaving").flatMap((key) => kept.current.get(key) ?? []);
  const dismiss = (notice: Notice) => {
    const quiet = !window.matchMedia || window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    kept.current.set(notice.id, notice);
    wantFocus.current = true;
    setState((s) => ({ ...s, [notice.id]: quiet ? "gone" : "leaving" }));
    if (!quiet) {
      const timer = setTimeout(() => { timers.current.delete(timer); setState((s) => ({ ...s, [notice.id]: "gone" })); }, LEAVE);
      timers.current.add(timer);
    }
    onDismiss?.(notice);
  };

  // Back to front, so the front card is also last in the paint order
  const cards = [...leaving.map((notice) => ({ notice, depth: -1 })), ...waiting.slice(0, 4).map((notice, depth) => ({ notice, depth }))].reverse();
  return (
    <section aria-label="Notifications" {...rest} ref={pile} className={cx("ami ami-notes", className)} style={{ "--behind": Math.max(0, Math.min(2, waiting.length - 1)), ...rest.style } as React.CSSProperties}>
      <Base />
      <PanelStyle />
      <MotionStyle />
      <style href="ami-notes-1" precedence="ami">{css}</style>
      {cards.map(({ notice, depth }) => {
        const { action } = notice;
        const isFront = depth === 0;
        const more = waiting.length - 1;
        return (
          <article key={notice.id} className="ami-card" aria-labelledby={`${id}-${notice.id}`} aria-hidden={isFront ? undefined : true} inert={!isFront} data-leaving={depth < 0 || undefined} data-deep={depth > 2 || undefined} style={{ "--depth": Math.max(0, depth), zIndex: 10 - depth } as React.CSSProperties}>
            <div>
              {notice.badge && <span className="ami-chip">{notice.badge}</span>}
              {isFront && more > 0 && <span key={more} className="ami-notes__more ami-swap">{more} more</span>}
              <button ref={isFront ? front : undefined} type="button" className="ami-btn" data-kind="quiet" aria-label={`Dismiss ${notice.title}`} onClick={() => dismiss(notice)}><Icon name="x" /></button>
            </div>
            <h3 id={`${id}-${notice.id}`}>{notice.title}</h3>
            {notice.text && <p>{notice.text}</p>}
            {action && (action.href !== undefined
              ? <a className="ami-btn" href={action.href} onClick={action.onClick} {...(action.external && { target: "_blank", rel: "noreferrer" })}>{action.label}{action.external && <><Icon name="open" size={14} /><span className="ami-sr">, opens a new tab</span></>}</a>
              : <button type="button" className="ami-btn" onClick={action.onClick}>{action.label}</button>)}
          </article>
        );
      })}
      {!waiting.length && <p ref={end} tabIndex={-1} className="ami-notes__none ami-in">No notifications.</p>}
    </section>
  );
}

const css = `
.ami-notes { display: grid; width: 100%; max-width: 360px; padding-bottom: calc(var(--behind) * 8px); transition: padding-bottom 220ms var(--ease); }
.ami-notes > * { grid-area: 1 / 1; min-width: 0; }
.ami-notes > article { display: flex; flex-direction: column; align-items: flex-start; padding: 6px 6px 16px 16px; border-radius: 12px; transform: translateY(calc(var(--depth) * 8px)) scale(calc(1 - var(--depth) * 0.045)); transform-origin: bottom; transition: transform 360ms var(--ease), opacity 360ms; }
.ami-notes > article[data-deep] { opacity: 0; }
/* What lies behind shows only its edge */
.ami-notes > article > * { transition: opacity 240ms; }
.ami-notes > article[inert]:not([data-leaving]) > * { opacity: 0; }
.ami-notes > article[data-leaving] { opacity: 0; pointer-events: none; animation: ami-notes-out 280ms ease-in; }
@keyframes ami-notes-out { from { opacity: 1; transform: none; } 45% { opacity: 1; } to { opacity: 0; transform: translateX(110px) rotate(2deg); } }
.ami-notes > article > div { display: flex; align-items: center; gap: 10px; width: 100%; min-height: 32px; margin-bottom: 4px; }
.ami-notes > article > div > .ami-btn { width: 32px; margin-left: auto; padding: 0; color: var(--muted); }
.ami-notes > article > div > .ami-btn:hover { color: var(--ink); }
.ami-notes__more { color: var(--muted); font-size: 12px; }
.ami-notes h3 { padding-right: 10px; font-size: 14px; font-weight: 600; letter-spacing: -0.02em; overflow-wrap: anywhere; }
.ami-notes article > p { margin-top: 2px; padding-right: 10px; color: var(--body); overflow-wrap: anywhere; }
.ami-notes article > .ami-btn { margin-top: auto; text-decoration: none; translate: 0 2px; }
.ami-notes article > :is(h3, p) + .ami-btn { margin-block: 14px 0; }
.ami-notes__none { align-self: center; padding: 12px 0; color: var(--muted); }
.ami-notes__none:focus { outline: none; }
`;
