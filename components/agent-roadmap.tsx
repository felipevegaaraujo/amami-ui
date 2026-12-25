"use client";

import * as React from "react";

/*
 * Agent Roadmap: weeks and months of agent work as lanes on a calendar. The dashed end of a
 * bar is how much later it will land than planned. Self-contained; MIT, amami-ui.
 */

export type RoadmapHealth = "on-track" | "at-risk" | "off-track" | "waiting" | "done";

export type RoadmapLane = {
  id: string;
  name: string;
  agent: { id: string; name: string; logo?: React.ReactNode };
  /** YYYY-MM-DD, like every date here */
  start: string;
  target: string;
  /** When it will land at the present pace */
  projected?: string;
  /** 0 to 1 */
  progress: number;
  progressLabel?: string;
  /** Share done at the end of each week since start, 0 to 1 */
  history?: number[];
  /** Worked out from the dates when left out */
  health?: RoadmapHealth;
  status?: string;
  /** An agent is on it right now */
  working?: boolean;
  /** What a person has to do */
  needs?: { text: string; action?: string };
  /** Lanes this one waits on */
  after?: string | string[];
  milestones?: { date: string; label: string }[];
};

export type AgentRoadmapProps = {
  title?: string;
  lanes: RoadmapLane[];
  /** First and last day shown; a week around all lanes when left out */
  from?: string;
  to?: string;
  today?: string;
  /** The button beside what needs you */
  onAction?: (lane: RoadmapLane) => void;
  onOpen?: (lane: RoadmapLane) => void;
  className?: string;
};

/* amami:shared core width panel motion seen morph */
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
/* amami:end */

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const HEALTH: Record<RoadmapHealth, string> = { "on-track": "On track", "at-risk": "At risk", "off-track": "Off track", waiting: "Needs you", done: "Done" };
const clamp = (n: number) => Math.min(1, Math.max(0, Number.isFinite(n) ? n : 0));
const nth = (i: number) => ({ "--i": i }) as React.CSSProperties;

// Dates are whole days since 1970, so daylight saving and time zones can't shift a bar
const dayOf = (text?: string) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(text ?? "");
  if (!m) return undefined;
  const ms = Date.UTC(+m[1], +m[2] - 1, +m[3]);
  return new Date(ms).getUTCMonth() === +m[2] - 1 ? ms / 864e5 : undefined;
};
const parts = (day: number) => { const d = new Date(day * 864e5); return { y: d.getUTCFullYear(), m: d.getUTCMonth(), d: d.getUTCDate(), week: d.getUTCDay() }; };
const say = (day: number) => { const p = parts(day); return `${p.d} ${MONTHS[p.m]}`; };
const span = (days: number) => (days < 14 ? `${days} ${days === 1 ? "day" : "days"}` : `${Math.round(days / 7)} weeks`);

function Pace({ history, start, target }: { history: number[]; start: number; target: number }) {
  const weeks = Math.max(history.length, (target + 1 - start) / 7);
  const at = (week: number, share: number) => `${(week / weeks) * 180},${46 - clamp(share) * 44}`;
  const last = clamp(history[history.length - 1]);
  const planned = clamp((history.length * 7) / Math.max(1, target + 1 - start));
  return (
    <figure className="ami-road__pace">
      <svg viewBox="0 0 180 48" role="img" aria-label={`After ${history.length} weeks ${Math.round(last * 100)}% is done, ${Math.round(planned * 100)}% was planned`}>
        <path d="M0 46H180" />
        <polyline points={`${at(0, 0)} ${at((target + 1 - start) / 7, 1)}`} data-plan="" />
        <polyline className="ami-draw" pathLength={1} points={[at(0, 0), ...history.map((h, i) => at(i + 1, h))].join(" ")} data-real="" />
      </svg>
      <figcaption>Week {history.length}: {Math.round(last * 100)}% done, {Math.round(planned * 100)}% planned</figcaption>
    </figure>
  );
}

export function AgentRoadmap({ title = "Roadmap", lanes, from, to, today, onAction, onOpen, className }: AgentRoadmapProps) {
  const id = React.useId();
  const root = React.useRef<HTMLElement>(null);
  const card = React.useRef<HTMLDivElement>(null);
  const scroller = React.useRef<HTMLDivElement>(null);
  const nodes = React.useRef(new Map<string, HTMLButtonElement>());
  const width = useWidth(scroller);
  const [openId, setOpenId] = React.useState<string | null>(null);
  const [active, setActive] = React.useState("");
  // The server can't know the reader's date
  const [real, setReal] = React.useState<number>();
  React.useEffect(() => { const d = new Date(); setReal(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5); }, []);
  const now = dayOf(today) ?? real;
  useSeen(root);
  useMorph(card);

  const rows = lanes.map((lane) => {
    const start = dayOf(lane.start);
    const target = Math.max(dayOf(lane.target) ?? start ?? 0, start ?? 0);
    const projected = dayOf(lane.projected);
    const progress = clamp(lane.progress);
    const late = projected !== undefined && progress < 1 ? Math.max(0, projected - target) : 0;
    const passed = start !== undefined && now !== undefined ? clamp((now - start) / (target + 1 - start)) : 0;
    const health: RoadmapHealth = lane.health ?? (progress >= 1 ? "done" : lane.needs ? "waiting" : late > 14 ? "off-track" : late > 0 || passed - progress > 0.25 ? "at-risk" : "on-track");
    return { lane, start, target, progress, late, end: target + late, health };
  });
  const dated = rows.filter((r) => r.start !== undefined);
  const first = dayOf(from) ?? Math.min(...dated.map((r) => r.start!), ...(dated.length ? [] : [now ?? 20_000])) - 7;
  const last = Math.max(first + 6, dayOf(to) ?? Math.max(...dated.map((r) => r.end), ...(dated.length ? [] : [first + 27])) + 7);
  const days = last - first + 1;

  const wide = width >= 640;
  const left = wide ? 236 : 0;
  const rowHeight = wide ? 52 : 66;
  const barY = wide ? 26 : 49;
  const room = Math.max(0, width - left);
  const px = Math.max(days <= 56 ? 13 : 4, room / days);
  const x = (day: number) => (day - first) * px;
  const total = left + days * px;

  // Months above; Mondays, or every day where they fit, below
  const each = px >= 24 ? 1 : px * 7 >= 24 ? 7 : px * 14 >= 24 ? 14 : 28;
  const ticks: number[] = [];
  const months: { day: number; label: string; room: number }[] = [];
  let mondays = 0;
  for (let day = first; day <= last && day - first < 5000; day++) {
    const p = parts(day);
    if (day === first || p.d === 1) months.push({ day, label: `${MONTHS[p.m]}${day === first || p.m === 0 ? ` ${p.y}` : ""}`, room: 0 });
    if (each === 1 || (p.week === 1 && mondays++ % (each / 7) === 0)) ticks.push(day);
  }
  months.forEach((m, i) => { m.room = ((months[i + 1]?.day ?? last + 1) - m.day) * px; });

  // Keep "Today" clear of the month name it would sit on
  const month = now === undefined ? undefined : months.filter((m) => m.day <= now).pop();
  const nudge = month && now !== undefined ? Math.max(0, x(month.day) + (month.label.length > 3 ? 66 : 34) + 22 - x(now) - px / 2) : 0;

  const place = (day: number) => { if (scroller.current) scroller.current.scrollLeft = Math.max(0, x(day) - room * 0.35); };
  const placed = React.useRef(false);
  React.useLayoutEffect(() => {
    if (placed.current || !width || now === undefined) return;
    placed.current = true;
    if (now >= first && now <= last) place(now);
  });

  const need = rows.filter((r) => r.health === "waiting").length;
  const lateCount = rows.filter((r) => r.late > 0).length;
  const summary = [need && `${need} ${need === 1 ? "needs" : "need"} you`, lateCount && `${lateCount} will land late`].filter(Boolean).join(", ") || (lanes.length ? "Everything is on track" : "");
  const opened = rows.find((r) => r.lane.id === openId);
  const entry = lanes.some((l) => l.id === active) ? active : lanes[0]?.id;

  const links = rows.flatMap((to, j) => [to.lane.after ?? []].flat().flatMap((key) => {
    const i = rows.findIndex((r) => r.lane.id === key);
    const source = rows[i];
    if (!source || i === j || source.start === undefined || to.start === undefined) return [];
    const [x1, y1, x2, y2] = [x(source.end + 1), i * rowHeight + barY, x(to.start), j * rowHeight + barY];
    const early = to.start <= source.end;
    const turn = x2 >= x1 + 14 ? `H${x2 - 8}V${y2}` : `H${x1 + 7}V${y2 + (y2 > y1 ? -14 : 14)}H${x2 - 8}V${y2}`;
    return [{ key: `${key}-${to.lane.id}`, d: `M${x1} ${y1}${turn}H${x2 - 1}`, tip: `M${x2 - 5} ${y2 - 3}l4 3-4 3`, early, from: source.lane.id, to: to.lane.id }];
  }));

  const go = (index: number) => {
    const row = rows[index];
    if (!row) return;
    const node = nodes.current.get(row.lane.id);
    node?.focus({ preventScroll: true });
    node?.scrollIntoView?.({ block: "nearest", inline: "nearest" });
    if (row.start !== undefined) place(row.start);
    if (openId) setOpenId(row.lane.id);
  };
  const shut = () => { const back = openId; setOpenId(null); if (back) nodes.current.get(back)?.focus({ preventScroll: true }); };

  return (
    <section ref={root} className={cx("ami ami-panel ami-road", className)} aria-label={title} onKeyDown={(e) => { if (e.key === "Escape" && openId) { e.preventDefault(); shut(); } }}>
      <Base />
      <PanelStyle />
      <MotionStyle />
      <style href="ami-road-1" precedence="ami">{css}</style>
      <header className="ami-head"><h3>{title}</h3><span suppressHydrationWarning>{summary}</span></header>
      {!lanes.length && <p className="ami-road__empty">Work shows up here once an agent has a start and a target date.</p>}
      <div ref={scroller} className="ami-road__scroll" hidden={!lanes.length}>
        <div style={{ width: width ? total : undefined }}>
          <div className="ami-road__axis" aria-hidden="true">
            {wide && <span className="ami-road__corner" style={{ width: left }} />}
            {width > 0 && (
              <>
                {months.map((m) => <span key={m.day} className="ami-road__month" style={{ left: left + x(m.day) }}>{m.room >= (m.label.length > 3 ? 68 : 34) ? m.label : m.room >= 34 ? m.label.slice(0, 3) : ""}</span>)}
                {ticks.filter((day) => each === 1 || x(day) >= 9).map((day) => <span key={day} className="ami-road__day" style={{ left: left + x(day) + (each === 1 ? px / 2 : 0) }}>{parts(day).d}</span>)}
              </>
            )}
          </div>
          <div className="ami-road__lanes" role="group" aria-label="Lanes" data-picked={opened ? "" : undefined}>
            {width > 0 && (
              <div className="ami-road__grid" aria-hidden="true" style={{ left }}>
                {each > 1 && ticks.map((day) => <i key={day} style={{ left: x(day) }} />)}
                {months.slice(1).map((m) => <i key={`m${m.day}`} data-month="" style={{ left: x(m.day) }} />)}
              </div>
            )}
            {rows.map((r, i) => {
              const { lane } = r;
              return (
                <button
                  key={lane.id} ref={(n) => { if (n) nodes.current.set(lane.id, n); else nodes.current.delete(lane.id); }}
                  type="button" className="ami-road__lane" style={{ height: rowHeight }} aria-expanded={openId === lane.id} aria-controls={`${id}-card`}
                  tabIndex={entry === lane.id ? 0 : -1} onFocus={() => setActive(lane.id)}
                  onClick={() => { setOpenId(openId === lane.id ? null : lane.id); onOpen?.(lane); }}
                  onKeyDown={(e) => {
                    const next = { ArrowDown: i + 1, ArrowUp: i - 1, Home: 0, End: rows.length - 1 }[e.key];
                    if (next === undefined) return;
                    e.preventDefault();
                    go(next);
                  }}
                >
                  <span className="ami-road__label" style={wide ? { width: left } : { maxWidth: width || undefined }}>
                    <span className="ami-in" style={nth(i * 2 + 2)}>
                      <b title={lane.name}>{lane.name}</b>
                      <span>
                        <span className="ami-road__agent">{lane.agent.name}</span>
                        <span>{Math.round(r.progress * 100)}%<span className="ami-sr"> done,</span></span>
                        <span data-health={r.health} suppressHydrationWarning>{r.late > 0 && r.health !== "waiting" ? `${span(r.late)} late` : HEALTH[r.health]}</span>
                      </span>
                    </span>
                  </span>
                  <span className="ami-sr">{r.start === undefined ? "No start date" : `${say(r.start)} to ${say(r.target)}`}{r.late > 0 && `, will land ${say(r.end)}, ${span(r.late)} late`}</span>
                  {width > 0 && r.start !== undefined && (
                    <span className="ami-road__track" aria-hidden="true" style={{ left, top: barY }}>
                      {r.late > 0 && <i className="ami-road__late ami-wipe" style={{ left: x(r.target + 1) - 4, width: r.late * px + 4, ...nth(i * 2 + 7) }} />}
                      <i className="ami-road__bar ami-grow-x" style={{ left: x(r.start), width: Math.max(6, (r.target + 1 - r.start) * px), ...nth(i * 3) }}>
                        <i data-working={(lane.working && r.progress < 1) || undefined} style={{ width: `${r.progress * 100}%` }} />
                      </i>
                      {lane.milestones?.map((m) => {
                        const day = dayOf(m.date);
                        return day === undefined ? null : <i key={m.date + m.label} className="ami-road__stone" title={`${m.label}, ${say(day)}`} style={{ left: x(day) + px / 2 }}><i className="ami-pop-in" /></i>;
                      })}
                    </span>
                  )}
                </button>
              );
            })}
            {width > 0 && (
              <svg className="ami-road__links" aria-hidden="true" style={{ left }} width={days * px} height={rows.length * rowHeight}>
                {links.map((l, i) => (
                  <g key={l.key} data-early={l.early || undefined} data-lit={(openId !== null && (l.from === openId || l.to === openId)) || undefined}>
                    <path className="ami-draw" pathLength={1} style={nth(rows.length + i * 2 + 2)} d={l.d} /><path className="ami-in" style={nth(rows.length + i * 2 + 14)} d={l.tip} />
                  </g>
                ))}
              </svg>
            )}
            {width > 0 && now !== undefined && now >= first && now <= last && <span className="ami-road__today" aria-hidden="true" style={{ left: left + x(now) + px / 2 }}><span style={{ left: nudge }}>Today</span></span>}
          </div>
        </div>
      </div>
      <div id={`${id}-card`} ref={card}>
        {opened && (
          <div className="ami-road__card" role="region" aria-label={opened.lane.name}>
            <div key={opened.lane.id} className="ami-swap">
              <div className="ami-road__top">
                <h4>{opened.lane.name}</h4>
                <button type="button" className="ami-btn" onClick={shut}>Close</button>
              </div>
              {opened.lane.needs && (
                <div className="ami-road__need">
                  <span><b>Needs you</b> {opened.lane.needs.text}</span>
                  {onAction && <button type="button" className="ami-btn" data-kind="primary" onClick={() => onAction(opened.lane)}>{opened.lane.needs.action ?? "Review"}</button>}
                </div>
              )}
              <div className="ami-road__facts">
                <dl>
                  <div><dt>Agent</dt><dd>{opened.lane.agent.name}</dd></div>
                  <div><dt>Progress</dt><dd>{opened.lane.progressLabel ?? `${Math.round(opened.progress * 100)}% done`}</dd></div>
                  {opened.start !== undefined && <div><dt>Planned</dt><dd>{say(opened.start)} to {say(opened.target)}</dd></div>}
                  {opened.late > 0 && <div><dt>Will land</dt><dd>{say(opened.end)}, {span(opened.late)} late</dd></div>}
                  {opened.lane.status && <div><dt>Right now</dt><dd>{opened.lane.status}</dd></div>}
                  {links.filter((l) => l.to === opened.lane.id).map((l) => <div key={l.key}><dt>Waits on</dt><dd>{lanes.find((q) => q.id === l.from)?.name}{l.early && ", which lands after this should start"}</dd></div>)}
                  {opened.lane.milestones?.map((m) => <div key={m.date + m.label}><dt>{m.label}</dt><dd>{say(dayOf(m.date) ?? opened.target)}</dd></div>)}
                </dl>
                {(opened.lane.history?.length ?? 0) > 1 && opened.start !== undefined && <Pace history={opened.lane.history!} start={opened.start} target={opened.target} />}
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}

const css = `
.ami-road { container-type: inline-size; }
.ami-road__scroll { overflow-x: auto; overscroll-behavior-x: contain; }
.ami-road__scroll > div { position: relative; min-width: 100%; }
.ami-road__axis { position: relative; height: 46px; border-bottom: 1px solid var(--line); overflow: clip; }
.ami-road__corner { position: sticky; z-index: 3; left: 0; display: block; height: 45px; border-right: 1px solid var(--line); background: var(--surface); }
.ami-road__axis > span:not(.ami-road__corner) { position: absolute; font-size: 12px; white-space: nowrap; }
.ami-road__month { top: 5px; padding-left: 6px; font-weight: 500; }
.ami-road__day { bottom: 4px; transform: translateX(-50%); color: var(--muted); }
.ami-road__lanes { position: relative; }
.ami-road__grid { position: absolute; inset: 0; pointer-events: none; }
.ami-road__grid i { position: absolute; top: 0; bottom: 0; border-left: 1px solid var(--fill); }
.ami-road__grid i[data-month] { border-color: var(--line); }
.ami-road__lane { position: relative; display: flex; align-items: flex-start; width: 100%; padding: 0; border: 0; border-top: 1px solid var(--line); background: none; text-align: left; cursor: pointer; }
.ami-road__grid + .ami-road__lane { border-top-color: transparent; }
.ami-road .ami-road__lane:focus-visible { outline-offset: -2px; border-radius: 4px; }
.ami-road__label { position: sticky; z-index: 2; left: 0; display: block; width: fit-content; padding: 6px 14px 0; }
.ami-road__label > span { display: block; }
.ami-road__label b { display: block; font-weight: 500; line-height: 20px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; transition: color 200ms; }
.ami-road__label b + span { display: flex; gap: 10px; color: var(--muted); font-size: 12px; line-height: 17px; white-space: nowrap; }
.ami-road__agent { min-width: 0; overflow: hidden; text-overflow: ellipsis; }
.ami-road [data-health="off-track"] { color: var(--bad); }
.ami-road [data-health="at-risk"], .ami-road [data-health="waiting"] { color: var(--warn); }
.ami-road [data-health="done"] { color: var(--ink); }
.ami-road__track { position: absolute; transition: opacity 200ms; }
.ami-road__track > i { position: absolute; }
.ami-road [data-picked] > .ami-road__lane[aria-expanded="false"] b { color: var(--muted); }
.ami-road [data-picked] > .ami-road__lane[aria-expanded="false"] .ami-road__track { opacity: 0.35; }
.ami-road__bar { top: -6px; height: 12px; border: 1px solid var(--strong); border-radius: 4px; background: var(--surface); overflow: hidden; }
.ami-road__lane:hover .ami-road__bar, .ami-road__lane[aria-expanded="true"] .ami-road__bar { border-color: var(--ink); }
.ami-road__bar i { position: relative; display: block; height: 100%; background: var(--ink); overflow: hidden; transition: width 500ms var(--ease); }
.ami-road__bar i[data-working] { background: var(--accent); }
.ami-road__bar i[data-working]::after { content: ""; position: absolute; inset: 0; background: linear-gradient(90deg, transparent, var(--surface)) no-repeat 0 0 / 44px 100%; opacity: 0.45; transform: translateX(-44px); animation: ami-road-light 2.8s ease-in infinite; }
.ami-road__late { top: -6px; height: 12px; border: 1px dashed var(--bad); border-left: 0; border-radius: 0 4px 4px 0; }
.ami-road__stone { top: -4px; width: 8px; height: 8px; margin-left: -4px; transform: rotate(45deg); }
.ami-road__stone > i { display: block; width: 100%; height: 100%; border: 1px solid var(--ink); background: var(--surface); animation-delay: 700ms; }
.ami-road__links { position: absolute; top: 0; pointer-events: none; fill: none; stroke: var(--strong); stroke-width: 1.2; stroke-linejoin: round; }
.ami-road__links [data-early] { stroke: var(--warn); }
.ami-road__links [data-lit] { stroke-width: 2; }
.ami-road__today { position: absolute; z-index: 1; top: 0; bottom: 0; border-left: 1px solid var(--accent); pointer-events: none; }
.ami-road__today span { position: absolute; bottom: calc(100% + 23px); padding: 0 4px; background: var(--surface); color: var(--accent); font-size: 12px; font-weight: 500; line-height: 18px; transform: translateX(-50%); }
.ami-road__card { padding: 12px 16px 16px; border-top: 1px solid var(--line); background: var(--bg); }
.ami-road__top { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
.ami-road h4 { min-width: 0; font-size: 14px; font-weight: 600; overflow-wrap: anywhere; }
.ami-road__need { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px 16px; margin-top: 10px; padding: 8px 8px 8px 12px; border: 1px solid var(--line); border-radius: 8px; background: var(--surface); }
.ami-road__need b { margin-right: 6px; color: var(--warn); font-weight: 500; }
.ami-road__facts { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 14px 32px; margin-top: 10px; }
.ami-road dl { flex: 1 1 300px; display: grid; gap: 5px; align-content: start; }
.ami-road dl > div { display: grid; grid-template-columns: 104px minmax(0, 1fr); gap: 12px; }
.ami-road dt { color: var(--muted); overflow-wrap: anywhere; }
.ami-road__pace { width: 220px; margin: 0; }
.ami-road__pace svg { display: block; width: 100%; fill: none; stroke: var(--line); overflow: visible; }
.ami-road__pace [data-plan] { stroke: var(--strong); stroke-dasharray: 3 3; }
.ami-road__pace [data-real] { stroke: var(--ink); stroke-width: 1.6; stroke-linejoin: round; }
.ami-road__pace figcaption { margin-top: 5px; color: var(--muted); font-size: 12px; }
.ami-road__empty { padding: 16px; color: var(--muted); }
@keyframes ami-road-light { 60%, 100% { transform: translateX(100%); } }
@container (min-width: 640px) {
  .ami-road__label { height: 100%; padding-right: 10px; border-right: 1px solid var(--line); background: var(--surface); }
  .ami-road__lane:hover .ami-road__label { background: var(--bg); }
}
@container (max-width: 639px) { .ami-road__label > span > * { width: fit-content; max-width: 100%; background: var(--surface); } }
@media (prefers-reduced-motion: reduce) { .ami-road__bar i[data-working]::after { content: none; } }
`;
