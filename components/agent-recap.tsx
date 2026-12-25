"use client";

import * as React from "react";

/*
 * Agent Recap: what the agents did while you were gone. The hours as a line with a stem for
 * each event, and under it what needs you, what failed and what is done. MIT, amami-ui.
 */

export type RecapKind = "needs" | "failed" | "done";
export type RecapEvent = {
  id: string;
  kind: RecapKind;
  at: Date | number | string;
  title: string;
  detail?: string;
  logo?: React.ReactNode;
  /** How many alike it stands for; makes its stem taller */
  count?: number;
  /** The main button: "Approve", or "Retry" for failed ones */
  action?: string;
  /** Said once it was pressed: "Approved" */
  doneLabel?: string;
};

export type AgentRecapProps = {
  events: RecapEvent[];
  /** When the person left */
  since: Date | number | string;
  until?: Date | number | string;
  /** Return a promise and the card waits for it; a rejected one puts the card back */
  onAction?: (event: RecapEvent, action: "primary" | "review") => void | Promise<unknown>;
  onUndo?: (event: RecapEvent) => void;
  onRedo?: (event: RecapEvent) => void;
  /** Cards per lane before the rest is folded away */
  limit?: number;
  /** How long the hours replay when first seen, in ms; 0 shows everything at once */
  replay?: number;
  title?: string;
  locale?: string;
  className?: string;
};

/* amami:shared core mark width panel motion seen roll */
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

type MarkState = "queued" | "running" | "waiting" | "done" | "failed" | "stopped";

// Shape carries the meaning; colour only backs it up. Solid marks want a look, rings don't.
const MARKS: Record<MarkState, { solid?: boolean; path?: string }> = {
  queued: {},
  running: { path: "M8 2a6 6 0 0 1 6 6" },
  waiting: { solid: true, path: "M8 4.8v3.9M8 11.2h.01" },
  done: { solid: true, path: "M5.2 8.3 7.2 10.3 10.9 6" },
  failed: { solid: true, path: "M5.8 5.8l4.4 4.4M10.2 5.8l-4.4 4.4" },
  stopped: { path: "M6 6h4v4H6z" },
};

const markCss = `
.ami-mark { display: inline-block; flex: none; width: 14px; height: 14px; color: var(--muted); }
.ami-mark svg { display: block; width: 100%; height: 100%; fill: none; stroke: currentColor; stroke-width: 1.7; stroke-linecap: round; stroke-linejoin: round; }
.ami-mark [data-solid] { fill: currentColor; }
.ami-mark [data-solid] + path { stroke: var(--surface); }
.ami-mark[data-state="queued"] circle { stroke-dasharray: 2.1 2.6; }
.ami-mark[data-state="running"] { color: var(--accent); }
.ami-mark[data-state="running"] circle { opacity: 0.25; }
.ami-mark[data-state="running"] path { transform-origin: 8px 8px; animation: ami-turn 900ms linear infinite; }
.ami-mark[data-state="stopped"] path { fill: currentColor; stroke-width: 0; }
.ami-mark[data-state="waiting"] { color: var(--warn); }
.ami-mark[data-state="failed"] { color: var(--bad); }
.ami-mark[data-state="done"] { color: var(--ink); }
@keyframes ami-turn { to { transform: rotate(360deg); } }
`;

function Mark({ state }: { state: MarkState }) {
  const { solid, path } = MARKS[state];
  return (
    <span className="ami-mark" data-state={state} aria-hidden="true">
      <style href="ami-mark-2" precedence="ami-base">{markCss}</style>
      <svg viewBox="0 0 16 16">
        <circle cx="8" cy="8" r="6" data-solid={solid ? "" : undefined} />
        {path && <path d={path} />}
      </svg>
    </span>
  );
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
/* amami:end */

const LANES: { kind: RecapKind; label: string; empty: string }[] = [
  { kind: "needs", label: "Needs you", empty: "Nothing to decide." },
  { kind: "failed", label: "Failed", empty: "Nothing went wrong." },
  { kind: "done", label: "Done", empty: "Nothing finished." },
];
const MARK: Record<RecapKind, MarkState> = { needs: "waiting", failed: "failed", done: "done" };
const HOUR = 3_600_000;
const ms = (d: Date | number | string) => new Date(d).getTime();
type Turn = "busy" | "acted" | "undone";

export function AgentRecap({
  events, since, until, onAction, onUndo, onRedo, limit = 3, replay = 1800, title = "While you were away", locale = "en-US", className,
}: AgentRecapProps) {
  const id = React.useId();
  const root = React.useRef<HTMLElement>(null);
  const line = React.useRef<HTMLDivElement>(null);
  const width = useWidth(line);
  useSeen(root);
  const [opened] = React.useState(() => Date.now());
  const [turns, setTurns] = React.useState<Record<string, Turn | undefined>>({});
  const [lit, setLit] = React.useState<string | null>(null);
  const [more, setMore] = React.useState<RecapKind[]>([]);
  const [said, setSaid] = React.useState("");
  const focusCard = React.useRef<string | null>(null);

  const known = events.filter((e) => !Number.isNaN(ms(e.at))).toSorted((a, b) => ms(a.at) - ms(b.at));
  const end = until === undefined || Number.isNaN(ms(until)) ? opened : ms(until);
  const start = Math.min(Number.isNaN(ms(since)) ? known[0] ? ms(known[0].at) : end : ms(since), end - 60_000);
  const pct = (t: number) => (Math.min(1, Math.max(0, (t - start) / (end - start)))) * 100;
  const time = (t: number) => new Date(t).toLocaleTimeString(locale, { hour: "numeric", minute: "2-digit" });
  const long = end - start > 36 * HOUR;
  const tick = (t: number) => (long ? new Date(t).toLocaleDateString(locale, { weekday: "short" }) : new Date(t).toLocaleTimeString(locale, { hour: "numeric" }));
  const tallest = Math.max(1, ...known.map((e) => Math.sqrt(e.count ?? 1)));

  // Whole local hours, or days, as many as fit
  const px = width || 700;
  const step = [1, 2, 3, 6, 12, 24, 48, 168].find((h) => ((h * HOUR) / (end - start)) * px >= 64 && (!long || h >= 24)) ?? Math.ceil((end - start) / HOUR / 4);
  const ticks: number[] = [];
  const first = new Date(start);
  first.setMinutes(0, 0, 0);
  if (step >= 24) first.setHours(0);
  else first.setHours(Math.ceil(first.getHours() / step) * step);
  for (let t = first.getTime(); t <= end && ticks.length < 24; t += step * HOUR) if (t >= start) ticks.push(t);

  React.useEffect(() => {
    if (!focusCard.current) return;
    const card = [...(root.current?.querySelectorAll<HTMLElement>("[data-card]") ?? [])].find((n) => n.dataset.card === focusCard.current);
    focusCard.current = null;
    card?.querySelector<HTMLElement>("[data-main]")?.focus();
  }, [turns]);
  const turn = (e: RecapEvent, to?: Turn, focus = true) => {
    // Only take focus back when it is still on this card
    const here = (document.activeElement as HTMLElement | null)?.closest<HTMLElement>("[data-card]")?.dataset.card === e.id;
    if (focus && here) focusCard.current = e.id;
    setTurns((all) => ({ ...all, [e.id]: to }));
  };
  const verb = (e: RecapEvent) => e.action ?? (e.kind === "failed" ? "Retry" : "Approve");
  const past = (e: RecapEvent) => e.doneLabel ?? (e.kind === "failed" ? "Retried" : e.action ? "Done" : "Approved");
  const act = async (e: RecapEvent) => {
    if (turns[e.id] === "busy") return;
    const wait = onAction?.(e, "primary");
    if (wait && typeof wait.then === "function") {
      turn(e, "busy", false);
      try { await wait; } catch { setSaid(`That didn't work: ${e.title}`); return turn(e); }
    }
    turn(e, "acted");
    setSaid(`${past(e)}: ${e.title}`);
  };

  const wait = (e: RecapEvent) => `${Math.round((pct(ms(e.at)) / 100) * replay)}ms`;
  const renderCard = (e: RecapEvent) => {
    const state = turns[e.id];
    const undone = state === "undone";
    const settled = e.kind === "done" ? !undone : state === "acted";
    const button = (word: string, run: () => void, kind?: "primary" | "quiet", main = true) => (
      <button type="button" className="ami-btn" data-main={main ? "" : undefined} data-kind={kind} aria-disabled={state === "busy" || undefined} aria-label={`${word}: ${e.title}`} onClick={run}>{word}</button>
    );
    return (
      <li
        key={e.id} className={cx("ami-card", replay > 0 && "ami-in")} style={{ animationDelay: wait(e) }} data-card={e.id} data-lit={lit === e.id || undefined}
        onPointerEnter={() => setLit(e.id)} onPointerLeave={() => setLit(null)} onFocus={() => setLit(e.id)} onBlur={() => setLit(null)}
      >
        <div className="ami-recap__top">
          {e.logo && <span aria-hidden="true">{e.logo}</span>}
          <b>{e.title}{e.count !== undefined && <> <span className="ami-chip">{e.count.toLocaleString(locale)}</span></>}</b>
          <time dateTime={new Date(e.at).toISOString()} title={new Date(e.at).toLocaleString(locale)} suppressHydrationWarning>{time(ms(e.at))}</time>
        </div>
        {e.detail && <p>{e.detail}</p>}
        <div key={state === "busy" ? "open" : state ?? "open"} className="ami-recap__acts ami-swap">
          {e.kind === "done" ? (
            undone ? <><span>Undone</span>{onRedo && button("Redo", () => { onRedo(e); turn(e); setSaid(`Redone: ${e.title}`); }, "quiet")}</>
              : onUndo && button("Undo", () => { onUndo(e); turn(e, "undone"); setSaid(`Undone: ${e.title}`); }, "quiet")
          ) : settled ? (
            <><span><Mark state="done" />{past(e)}</span>{onUndo && button("Undo", () => { onUndo(e); turn(e); setSaid(`Undone: ${e.title}`); }, "quiet")}</>
          ) : onAction && (
            <>{button(state === "busy" ? "Working" : verb(e), () => act(e), e.kind === "needs" ? "primary" : undefined)}{button("Review", () => { onAction(e, "review"); }, undefined, false)}</>
          )}
        </div>
      </li>
    );
  };
  const [guide, setGuide] = React.useState<number | null>(null);
  // Follows the pointer and holds on to an event that is close
  const read = (e: React.PointerEvent) => {
    const box = line.current?.getBoundingClientRect();
    if (!box?.width) return;
    const at = Math.min(100, Math.max(0, ((e.clientX - box.left) / box.width) * 100));
    const near = known.map((k) => ({ id: k.id, x: pct(ms(k.at)) })).sort((a, b) => Math.abs(a.x - at) - Math.abs(b.x - at))[0];
    const hit = near && (Math.abs(near.x - at) / 100) * box.width < 18 ? near : undefined;
    setGuide(hit ? hit.x : at);
    setLit(hit?.id ?? null);
  };
  const shown = known.find((e) => e.id === lit);

  return (
    <section ref={root} className={cx("ami ami-panel ami-recap", className)} aria-labelledby={id}>
      <Base />
      <PanelStyle />
      <MotionStyle />
      <style href="ami-recap-2" precedence="ami">{css}</style>
      <header>
        <h3 id={id}>{title}</h3>
        <span suppressHydrationWarning>{shown ? `${time(ms(shown.at))}  ${shown.title}` : `${time(start)} to ${time(end)}`}</span>
      </header>
      <span className="ami-sr" role="status">{said}</span>
      <div className="ami-recap__night" aria-hidden="true" onPointerMove={read} onPointerLeave={() => { setGuide(null); setLit(null); }}>
        <div ref={line}>
          <b className={replay > 0 ? "ami-grow-x" : undefined} style={{ animationDuration: `${replay}ms`, animationTimingFunction: "linear" }} />
          {guide !== null && <u style={{ left: `${guide}%` }} />}
          {ticks.map((t) => <span key={t} style={{ left: `${pct(t)}%` }} suppressHydrationWarning>{tick(t)}</span>)}
          {known.map((e) => (
            <i
              key={e.id} className={replay > 0 ? "ami-in" : undefined} data-kind={e.kind} data-lit={lit === e.id || undefined}
              style={{ animationDelay: wait(e), left: `${pct(ms(e.at))}%`, height: 14 + (Math.sqrt(Math.max(1, e.count ?? 1)) / tallest) * 36 }} suppressHydrationWarning
            />
          ))}
        </div>
      </div>
      <div className="ami-recap__lanes">
        {LANES.map((lane) => {
          const list = known.filter((e) => e.kind === lane.kind).toReversed();
          const open = more.includes(lane.kind);
          const cards = open ? list : list.slice(0, Math.max(1, limit));
          return (
            <section key={lane.kind} aria-labelledby={`${id}-${lane.kind}`}>
              <h4 id={`${id}-${lane.kind}`}><Mark state={MARK[lane.kind]} />{lane.label} <span><Roll text={`${list.length}`} /></span></h4>
              {list.length ? <ul>{cards.map(renderCard)}</ul> : <p>{lane.empty}</p>}
              {list.length > Math.max(1, limit) && (
                <button type="button" className="ami-btn" data-kind="quiet" aria-expanded={open} onClick={() => setMore(open ? more.filter((k) => k !== lane.kind) : [...more, lane.kind])}>
                  {open ? "Show fewer" : `Show ${list.length - cards.length} more`}<span className="ami-sr"> in {lane.label}</span>
                </button>
              )}
            </section>
          );
        })}
      </div>
    </section>
  );
}

const css = `
.ami-recap { container-type: inline-size; }
.ami-recap > header { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 0 16px; padding: 14px 16px 0; }
.ami-recap h3 { font-size: 14px; font-weight: 600; letter-spacing: -0.02em; }
.ami-recap > header span { min-width: 0; color: var(--muted); overflow: hidden; text-overflow: ellipsis; white-space: pre; }
.ami-recap__night { padding: 6px 26px 32px; border-bottom: 1px solid var(--line); }
.ami-recap__night > div { position: relative; height: 62px; }
.ami-recap__night b { position: absolute; left: 0; right: 0; bottom: 0; border-bottom: 1px solid var(--strong); }
.ami-recap__night u { position: absolute; top: 0; bottom: 0; border-left: 1px dashed var(--strong); }
.ami-recap__night span { position: absolute; top: calc(100% + 7px); transform: translateX(-50%); color: var(--muted); font-size: 12px; line-height: 1.2; white-space: nowrap; }
.ami-recap__night span::before { content: ""; position: absolute; left: 50%; top: -7px; height: 4px; border-left: 1px solid var(--strong); }
.ami-recap__night i { transform-origin: bottom; animation-name: ami-recap-rise; animation-timing-function: cubic-bezier(0.3, 1.4, 0.5, 1); position: absolute; bottom: 0; width: 13px; margin-left: -6px; color: var(--muted); }
.ami-recap__night i::before { content: ""; position: absolute; left: 6px; top: 6px; bottom: 0; border-left: 1px solid currentColor; }
.ami-recap__night i::after { content: ""; position: absolute; left: 3px; top: 0; width: 7px; height: 7px; border-radius: 50%; background: currentColor; transition: transform 160ms var(--ease); }
.ami-recap__night i[data-kind="needs"] { color: var(--warn); }
.ami-recap__night i[data-kind="failed"] { color: var(--bad); }
.ami-recap__night i[data-lit] { z-index: 1; }
.ami-recap__night i[data-lit]::after { transform: scale(1.6); }
.ami-recap__lanes > section { padding: 13px 16px 16px; min-width: 0; }
.ami-recap__lanes > section + section { border-top: 1px solid var(--line); }
.ami-recap h4 { display: flex; align-items: center; gap: 7px; padding-bottom: 10px; font-size: 14px; font-weight: 500; }
.ami-recap h4 > span:last-child, .ami-recap section > p { color: var(--muted); font-weight: 400; }
.ami-recap ul { display: grid; gap: 8px; }
.ami-recap li { display: flex; flex-direction: column; padding: 11px 12px; }
.ami-recap li[data-lit] { border-color: var(--strong); }
.ami-recap__top { display: flex; align-items: baseline; gap: 8px; }
.ami-recap__top > span svg { width: 14px; height: 14px; vertical-align: -2px; }
.ami-recap__top b { flex: 1; min-width: 0; font-weight: 500; overflow-wrap: anywhere; }
.ami-recap__top b .ami-chip { margin-left: 3px; color: var(--body); font-weight: 400; }
.ami-recap time { color: var(--muted); font-size: 12px; white-space: nowrap; }
.ami-recap li p { color: var(--muted); overflow-wrap: anywhere; }
.ami-recap__acts { display: flex; flex-wrap: wrap; align-items: center; gap: 7px; min-height: 32px; margin-top: 9px; }
.ami-recap__acts:empty { display: none; }
.ami-recap__acts > [data-kind="quiet"]:first-child { margin-left: -12px; }
.ami-recap li:has(.ami-recap__acts > [data-kind="quiet"]:first-child) { padding-bottom: 5px; }
.ami-recap li:has(.ami-recap__acts > [data-kind="quiet"]:first-child) .ami-recap__acts { margin-top: 1px; }
.ami-recap__acts > span { display: inline-flex; align-items: center; gap: 6px; margin-right: auto; font-weight: 500; }
.ami-recap section > .ami-btn { margin: 6px 0 -6px -4px; }
@container (min-width: 700px) {
  .ami-recap__lanes { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); }
  .ami-recap__lanes > section + section { border-top: 0; border-left: 1px solid var(--line); }
}
@keyframes ami-recap-rise { from { opacity: 0; transform: scaleY(0); } }
`;
