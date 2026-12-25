"use client";

import * as React from "react";

/*
 * Taint Flow: a run as a sequence diagram that shows how far untrusted content got. Everything it
 * touches turns red until a guardrail stops it. Self-contained; MIT, amami-ui.
 */

export type TaintParticipant = {
  id: string;
  name: string;
  /** Only agents carry the taint on; an agent when left out */
  kind?: "person" | "agent" | "tool" | "source";
  /** You don't control what comes out of it */
  untrusted?: boolean;
  logo?: React.ReactNode;
};

export type TaintMessage = {
  id: string;
  from: string;
  to: string;
  label: string;
  kind?: "call" | "reply";
  /** The call this answers; the last open one between the two when left out */
  replyTo?: string;
  /** Overrules what the component works out */
  tainted?: boolean;
  /** Why the guardrail stopped it; a blocked message doesn't land */
  blocked?: string;
  /** The full content */
  detail?: string;
};

export type TaintFlowProps = {
  /** A column each */
  participants: TaintParticipant[];
  /** In order, top to bottom */
  messages: TaintMessage[];
  /** false once the run is over */
  running?: boolean;
  /** The guardrail's name */
  guard?: string;
  title?: string;
  className?: string;
};

/* amami:shared core mark width panel motion seen morph */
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

const ROW = 52;
const TOP = 8;
const SHIELD = "M0 -8 6.5 -5.5V-0.5C6.5 4 3.5 6.8 0 8-3.5 6.8-6.5 4-6.5 -0.5V-5.5Z";
type Step = TaintMessage & { n: number; bad: boolean };

/** Untrusted sources send taint, agents that read it pass it on, a blocked message ends there. */
function follow(participants: TaintParticipant[], messages: TaintMessage[]) {
  const who = new Map(participants.map((p) => [p.id, p]));
  const since = new Map<string, number>();
  const seen = new Set<string>();
  const steps: Step[] = [];
  const work: { on: string; from: number; to?: number; call: string; by: string }[] = [];
  for (const m of messages) {
    if (seen.has(m.id) || !who.has(m.from) || !who.has(m.to)) continue;
    seen.add(m.id);
    const n = steps.length;
    const bad = m.tainted ?? (!!who.get(m.from)!.untrusted || since.has(m.from));
    steps.push({ ...m, n, bad });
    if (bad && m.blocked === undefined && (who.get(m.to)!.kind ?? "agent") === "agent" && !since.has(m.to)) since.set(m.to, n);
    if (m.kind === "reply") {
      const open = work.filter((w) => w.to === undefined && (m.replyTo !== undefined ? w.call === m.replyTo : w.on === m.from && w.by === m.to));
      if (open.length) open[open.length - 1].to = n;
    } else if (m.blocked === undefined && m.from !== m.to) work.push({ on: m.to, from: n, call: m.id, by: m.from });
  }
  return { who, since, steps, work };
}

export function TaintFlow({ participants, messages, running = true, guard = "Guardrail", title = "Taint flow", className }: TaintFlowProps) {
  const id = React.useId();
  const root = React.useRef<HTMLElement>(null);
  const box = React.useRef<HTMLDivElement>(null);
  const field = React.useRef<HTMLDivElement>(null);
  const width = useWidth(box) || 760;
  const [open, setOpen] = React.useState<string | null>(null);
  // The first messages come in one after another, later ones at once
  const [first] = React.useState(messages.length);
  useSeen(root);
  useMorph(field, 260);

  const list = [...new Map(participants.map((p) => [p.id, p])).values()];
  const { who, since, steps, work } = follow(list, messages);
  const full = Math.max(width, list.length * 92);
  const col = full / Math.max(1, list.length);
  const x = (p: string) => (list.findIndex((o) => o.id === p) + 0.5) * col;
  const y = (n: number) => TOP + n * ROW + 34;
  const height = TOP + steps.length * ROW + 18;
  const wait = (n: number) => (n < first ? n * 110 : 0);
  const source = steps.find((s) => s.bad);
  const stopped = steps.filter((s) => s.bad && s.blocked !== undefined);
  const out = steps.find((s) => s.bad && s.blocked === undefined && s.n > (source?.n ?? 0) && !["agent", undefined].includes(who.get(s.to)!.kind) && s.kind !== "reply");
  const status = !steps.length ? "Nothing sent yet" : !source ? "Nothing untrusted came in"
    : `Untrusted content came in at step ${source.n + 1}${out ? `, reached ${who.get(out.to)!.name} at step ${out.n + 1}` : ""}${stopped.length ? `, stopped at step ${stopped[0].n + 1}` : ""}`;
  const chosen = steps.find((s) => s.id === open);
  const wordOf = (s: Step) => (s.blocked !== undefined ? "Blocked" : s.bad ? "Tainted" : "Clean");

  return (
    <section
      ref={root} className={cx("ami ami-panel ami-taint", className)} aria-label={title}
      onKeyDown={(e) => {
        if (e.key !== "Escape" || !chosen) return;
        e.preventDefault();
        document.getElementById(`${id}-${chosen.id}`)?.focus();
        setOpen(null);
      }}
    >
      <Base />
      <PanelStyle />
      <MotionStyle />
      <style href="ami-taint-1" precedence="ami">{css}</style>
      <header className="ami-head"><h3>{title}</h3><span role="status" data-bad={source ? "" : undefined}>{status}</span></header>
      {!list.length ? <p className="ami-taint__empty">The agents and what they talk to show up here.</p> : (
        <div ref={box} className="ami-taint__scroll" role="region" aria-label={`${title}, diagram`} tabIndex={0}>
          <div style={{ width: full }}>
            <ul aria-label="Taking part" className="ami-taint__who">
              {list.map((p) => (
                <li key={p.id} style={{ width: col }}>
                  <span title={p.name} data-bad={since.has(p.id) || p.untrusted || undefined} style={{ transitionDelay: `${since.has(p.id) ? wait(since.get(p.id)!) + 500 : 0}ms` }}>
                    {p.logo && <span className="ami-taint__logo" aria-hidden="true">{p.logo}</span>}
                    <b>{p.name}</b>
                  </span>
                  {p.untrusted ? <small>Untrusted</small> : since.has(p.id) ? <small key="bad" className="ami-swap">Tainted<span className="ami-sr"> since step {since.get(p.id)! + 1}</span></small> : <small data-ok="">{{ person: "Person", agent: "Agent", tool: "Tool", source: "Source" }[p.kind ?? "agent"]}</small>}
                </li>
              ))}
            </ul>
            <div ref={field} className="ami-taint__field" style={{ height }}>
              <svg width={full} height={height} aria-hidden="true" key={full}>
                {list.map((p) => <line key={p.id} x1={x(p.id)} x2={x(p.id)} y1={0} y2={height} data-dash="" />)}
                {work.map((w) => {
                  const end = w.to !== undefined ? y(w.to) : running ? height : y(steps.length - 1) + 8;
                  const live = running && w.to === undefined;
                  return <rect key={w.call} className="ami-taint__bar" data-live={live || undefined} x={x(w.on) - 3} y={y(w.from)} width={6} height={Math.max(8, end - y(w.from))} rx={1.5} style={{ "--wait": `${wait(w.from) + 420}ms` } as React.CSSProperties} />;
                })}
                {[...since].map(([p, n]) => <line key={`bad${p}`} className="ami-taint__spread" x1={x(p)} x2={x(p)} y1={y(n)} y2={height} style={{ "--wait": `${wait(n) + 460}ms` } as React.CSSProperties} />)}
              </svg>
              <ol aria-label="Messages">
                {steps.map((s) => {
                  const [a, b] = [x(s.from), x(s.to)];
                  const self = a === b;
                  const way = b >= a ? 1 : -1;
                  const [from, to] = [a + 4 * way, s.blocked !== undefined && !self ? a + (b - a) * 0.72 - 9 * way : b - 4 * way];
                  // Labels may run past a short arrow, but never past the edge
                  const mid = self ? a : (a + b) / 2;
                  const room = Math.max(Math.abs(b - a) - 20, Math.min(280, 2 * Math.min(mid, full - mid) - 8));
                  return (
                    <li key={s.id} style={{ top: TOP + s.n * ROW, "--wait": `${wait(s.n)}ms`, "--from": `${from}px`, "--go": `${to - from}px` } as React.CSSProperties} data-bad={s.bad || undefined} data-blocked={s.blocked !== undefined || undefined} data-open={open === s.id || undefined}>
                      <button type="button" id={`${id}-${s.id}`} aria-expanded={open === s.id} onClick={() => setOpen(open === s.id ? null : s.id)}>
                        <span className="ami-sr">Step {s.n + 1}, {who.get(s.from)!.name} to {who.get(s.to)!.name}, </span>
                        <span className="ami-taint__label" style={{ left: self ? Math.min(a + 30, full - 120) : mid, maxWidth: self ? 110 : room }} data-self={self || undefined} title={s.label}>{s.label}</span>
                        <span className="ami-sr">, {wordOf(s)}</span>
                      </button>
                      <svg width={full} height={ROW} aria-hidden="true" data-way={way}>
                        {self ? <path d={`M${a + 4} 24h14q6 0 6 6v0q0 6 -6 6h-9`} /> : <path d={`M${from} 34H${to}`} data-reply={s.kind === "reply" || undefined} />}
                        {s.blocked === undefined && <path data-tip="" d={self ? `M${a + 4} 36l7 -4v8z` : `M${to} 34l${-7 * way} -4v8z`} />}
                      </svg>
                      {!self && <i data-light="" />}
                      {s.blocked === undefined ? !self && <i data-ring="" style={{ left: b }} /> : (
                        <svg className="ami-taint__shield" width="18" height="20" viewBox="-9 -10 18 20" aria-hidden="true" style={{ left: self ? a + 12 : a + (b - a) * 0.72 - 9 }}><path d={SHIELD} /><path d="M-2.4 -2.4 2.4 2.4M2.4 -2.4-2.4 2.4" /></svg>
                      )}
                    </li>
                  );
                })}
              </ol>
            </div>
          </div>
        </div>
      )}
      {chosen && (
        <div role="dialog" aria-labelledby={`${id}-open`} className="ami-taint__card ami-pop-in" key={chosen.id}>
          <div>
            <h4 id={`${id}-open`}>{chosen.label}</h4>
            <button type="button" className="ami-btn" onClick={() => { document.getElementById(`${id}-${chosen.id}`)?.focus(); setOpen(null); }}>Close</button>
          </div>
          <p><Mark state={chosen.blocked !== undefined ? "stopped" : chosen.bad ? "failed" : "done"} /><b>{wordOf(chosen)}</b><span>Step {chosen.n + 1}, {who.get(chosen.from)!.name} to {who.get(chosen.to)!.name}</span></p>
          {chosen.blocked !== undefined && <p>{guard}: {chosen.blocked}</p>}
          {chosen.detail && <pre tabIndex={0} role="region" aria-label="Full content"><code>{chosen.detail}</code></pre>}
        </div>
      )}
      {source && !chosen && <p className="ami-taint__key"><span data-bad="">Tainted</span><span data-blocked="">Stopped by the {guard.toLowerCase()}</span></p>}
    </section>
  );
}

const css = `
.ami-taint { container-type: inline-size; }
.ami-taint .ami-head > span[data-bad] { color: var(--bad); }
.ami-taint__empty { padding: 20px 16px; color: var(--muted); }
.ami-taint__scroll { overflow-x: auto; }
.ami-taint__scroll:focus-visible { outline-offset: -2px; }
.ami-taint__who { display: flex; padding-top: 14px; }
.ami-taint__who > li { display: grid; justify-items: center; align-content: end; gap: 2px; min-width: 0; padding: 0 4px 7px; }
.ami-taint__who > li > span { display: inline-flex; align-items: center; gap: 7px; max-width: 100%; padding: 5px 12px; border: 1px solid var(--strong); border-radius: 6px; background: var(--surface); transition: border-color 300ms; }
.ami-taint__who > li > span[data-bad] { border-color: var(--bad); }
.ami-taint__who b { min-width: 0; font-weight: 500; overflow-wrap: anywhere; line-height: 18px; text-align: center; }
.ami-taint__logo { flex: none; display: inline-grid; width: 14px; height: 14px; }
.ami-taint__logo > * { width: 100%; height: 100%; }
.ami-taint small { color: var(--bad); font-size: 12px; }
.ami-taint small[data-ok] { color: var(--muted); }
.ami-taint__field { position: relative; }
.ami-taint__field > svg { position: absolute; inset: 0 auto auto 0; }
.ami-taint line { stroke: var(--strong); }
.ami-taint line[data-dash] { stroke-dasharray: 2 4; }
.ami-taint line.ami-taint__spread { stroke: var(--bad); stroke-width: 1.5; animation: ami-taint-down 700ms ease-out var(--wait) backwards; }
.ami-taint__bar { fill: var(--fill); stroke: var(--strong); animation: ami-taint-down 500ms var(--ease) var(--wait) backwards; }
.ami-taint__bar[data-live] { stroke: var(--accent); fill: color-mix(in srgb, var(--accent) 24%, var(--surface)); animation: ami-taint-down 500ms var(--ease) var(--wait) backwards, ami-taint-work 1.6s ease-in-out infinite; }
.ami-taint ol > li { position: absolute; left: 0; width: 100%; height: 52px; }
.ami-taint ol > li > button { position: absolute; inset: 2px 4px; padding: 0; border: 0; border-radius: 6px; background: none; cursor: pointer; }
.ami-taint ol > li > button:hover { background: color-mix(in srgb, var(--ink) 4%, transparent); }
.ami-taint ol > li > button:focus-visible { outline-offset: -2px; }
.ami-taint li[data-open] > button { background: color-mix(in srgb, var(--ink) 6%, transparent); }
.ami-taint__label { position: absolute; top: 7px; margin-left: -4px; padding: 0 5px; background: var(--surface); font-size: 12px; line-height: 18px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; transform: translateX(-50%); animation: ami-swap 300ms var(--ease) calc(var(--wait) + 200ms) backwards; }
.ami-taint__label[data-self] { top: 20px; transform: none; }
.ami-taint li[data-bad] .ami-taint__label { color: var(--bad); }
.ami-taint li[data-bad] .ami-taint__label::before { content: ""; display: inline-block; width: 6px; height: 6px; margin-right: 5px; border-radius: 50%; background: var(--bad); vertical-align: 1px; }
.ami-taint li[data-blocked] .ami-taint__label { text-decoration: line-through; }
.ami-taint ol > li > svg { position: absolute; left: 0; top: 0; pointer-events: none; }
.ami-taint ol > li > svg:first-of-type { animation: ami-taint-right 460ms ease-in-out var(--wait) backwards; }
.ami-taint ol > li > svg[data-way="-1"]:first-of-type { animation-name: ami-taint-left; }
.ami-taint ol path { fill: none; stroke: var(--ink); stroke-width: 1.25; }
.ami-taint ol path[data-reply] { stroke-dasharray: 4 3; stroke: var(--muted); }
.ami-taint ol path[data-tip] { fill: var(--ink); stroke: none; }
.ami-taint li[data-bad] path { stroke: var(--bad); }
.ami-taint li[data-bad] path[data-tip] { fill: var(--bad); }
.ami-taint li > i { position: absolute; top: 34px; border-radius: 50%; opacity: 0; pointer-events: none; }
.ami-taint li > i[data-light] { left: var(--from); width: 7px; height: 7px; margin: -3.5px; background: var(--accent); animation: ami-taint-go 460ms ease-in-out var(--wait); }
.ami-taint li > i[data-ring] { width: 18px; height: 18px; margin: -9px; border: 1.5px solid var(--accent); animation: ami-taint-ring 480ms ease-out calc(var(--wait) + 420ms); }
.ami-taint li[data-bad] > i[data-light] { background: var(--bad); }
.ami-taint li[data-bad] > i[data-ring] { border-color: var(--bad); }
.ami-taint ol > li > .ami-taint__shield { top: 24px; animation: ami-taint-bump 420ms var(--ease) calc(var(--wait) + 400ms) backwards; }
.ami-taint li .ami-taint__shield path { fill: var(--surface); stroke: var(--ink); stroke-width: 1.4; stroke-linejoin: round; stroke-linecap: round; }
@keyframes ami-taint-down { from { clip-path: inset(0 -4px 100%); } to { clip-path: inset(0 -4px 0); } }
@keyframes ami-taint-right { from { clip-path: inset(0 100% 0 var(--from)); } to { clip-path: inset(0 0 0 var(--from)); } }
@keyframes ami-taint-left { from { clip-path: inset(0 0 0 var(--from)); } to { clip-path: inset(0 0 0 0); } }
@keyframes ami-taint-go { from { opacity: 1; } to { opacity: 1; transform: translateX(var(--go)); } }
@keyframes ami-taint-ring { from { opacity: 0.9; transform: scale(0.3); } to { opacity: 0; transform: scale(1.3); } }
@keyframes ami-taint-bump { from { opacity: 0; scale: 0.4; } 65% { scale: 1.25; } }
@keyframes ami-taint-work { 50% { fill-opacity: 0.4; } }
[data-unseen] .ami-taint__field * { animation-play-state: paused; }
.ami-taint__card { padding: 10px 10px 14px 16px; border-top: 1px solid var(--line); background: var(--bg); }
.ami-taint__card > div { display: flex; align-items: flex-start; justify-content: space-between; gap: 10px; }
.ami-taint__card h4 { min-width: 0; padding-top: 5px; font-size: 14px; font-weight: 600; overflow-wrap: anywhere; }
.ami-taint__card > p { display: flex; flex-wrap: wrap; align-items: center; gap: 0 7px; margin-top: 4px; color: var(--body); }
.ami-taint__card > p b { font-weight: 500; color: var(--ink); }
.ami-taint__card > p span { color: var(--muted); }
.ami-taint pre { margin: 8px 6px 0 0; padding: 9px 12px; border: 1px solid var(--line); border-radius: 8px; background: var(--surface); font-size: 13px; line-height: 1.5; white-space: pre-wrap; overflow-wrap: anywhere; }
.ami-taint__key { display: flex; flex-wrap: wrap; gap: 2px 18px; padding: 9px 16px; border-top: 1px solid var(--line); color: var(--muted); font-size: 12px; }
.ami-taint__key span::before { content: ""; display: inline-block; width: 16px; margin-right: 7px; border-top: 2px solid var(--bad); vertical-align: 4px; }
.ami-taint__key span[data-blocked]::before { width: 9px; height: 10px; border: 1.5px solid var(--ink); border-radius: 2px 2px 6px 6px; vertical-align: -1px; }
@container (max-width: 480px) {
  .ami-taint__who > li { padding-inline: 2px; }
  .ami-taint__who > li > span { padding: 4px 5px; font-size: 12px; }
  .ami-taint__who b { line-height: 15px; }
}
`;
