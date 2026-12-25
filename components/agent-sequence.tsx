"use client";

import * as React from "react";

/*
 * Agent Sequence: who said what to whom in one run, message by message. Calls are solid,
 * replies dashed, a bar shows who is busy. Self-contained; MIT, amami-ui.
 */

export type SeqParticipant = {
  id: string;
  name: string;
  kind?: "person" | "agent" | "tool";
  logo?: React.ReactNode;
  model?: string;
  description?: string;
  /** Any CSS colour for its bar */
  color?: string;
};

export type SeqMessage = {
  id: string;
  from: string;
  to: string;
  label: string;
  kind?: "call" | "reply";
  /** The call this answers; it ends the receiver's bar */
  replyTo?: string;
  status?: "failed" | "waiting";
  /** ms since the run started */
  at?: number;
  /** Neighbours with the same name share a frame, like "parallel" or "retry" */
  frame?: string;
  detail?: string;
};

export type AgentSequenceProps = {
  participants: SeqParticipant[];
  messages: SeqMessage[];
  title?: string;
  /** False once the run is over */
  running?: boolean;
  /** The time column; there when a message has a time */
  times?: boolean;
  onSelect?: (message: SeqMessage | null) => void;
  formatTime?: (ms: number) => string;
  className?: string;
};

/* amami:shared core width series pick panel motion seen roll morph */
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

// Six colours for telling things apart (agents, models, series). Fixed order, checked for
// colour-blind separation in both themes. Fills and lines only: text stays in --ink or --muted.
const seriesCss = `
.ami { --c1: #0070f3; --c2: #008573; --c3: #d98200; --c4: #eb367f; --c5: #7928ca; --c6: #5f8f00; --c0: #8f8f8f; }
:is(.dark, [data-theme="dark"]) .ami { --c1: #3291ff; --c2: #0f9482; --c3: #d98a1a; --c4: #eb367f; --c5: #9d5bd2; --c6: #7da32b; --c0: #7d7d7d; }
`;

function SeriesStyle() {
  return <style href="ami-series-2" precedence="ami-base">{seriesCss}</style>;
}

/** Colour for the i-th thing; a seventh and later share the neutral "other". */
const series = (i: number) => `var(--c${i >= 0 && i < 6 ? i + 1 : 0})`;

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

const HEAD = 52;
const ROW = 42;
const clock = (ms: number) => {
  const s = Math.floor(Math.max(0, ms) / 1000);
  const two = (n: number) => String(n).padStart(2, "0");
  return s < 3600 ? `${Math.floor(s / 60)}:${two(s % 60)}` : `${Math.floor(s / 3600)}:${two(Math.floor((s % 3600) / 60))}:${two(s % 60)}`;
};
const known = (n?: number): n is number => n !== undefined && Number.isFinite(n);
const KINDS = { person: "Person", agent: "Agent", tool: "Tool" } as const;

type Frame = { name: string; from: number; to: number };

/** Row positions, frames around neighbours and the stretches where each participant is busy. */
function layout(people: SeqParticipant[], messages: SeqMessage[], running: boolean) {
  const frames: Frame[] = [];
  const ys: number[] = [];
  let y = HEAD + 34;
  messages.forEach((m, i) => {
    const last = frames[frames.length - 1];
    const joins = m.frame && last && last.name === m.frame && last.to === i - 1;
    if (joins) last.to = i;
    else {
      if (last && last.to === i - 1) y += 8;
      if (m.frame) { frames.push({ name: m.frame, from: i, to: i }); y += 22; }
    }
    ys.push(y);
    y += ROW;
  });
  const end = y - ROW + 22;
  const busy = new Map<string, [number, number][]>();
  for (const p of people) {
    if (p.kind === "person") continue;
    const spans: [number, number][] = [];
    messages.forEach((m, i) => {
      if (m.to !== p.id || m.from === p.id || m.kind === "reply") return;
      const reply = messages.findIndex((r, k) => k > i && r.replyTo === m.id);
      const later = messages.reduce((at, r, k) => (k > i && r.from === p.id ? k : at), i);
      spans.push([ys[i], reply >= 0 ? ys[reply] : running ? end : later > i ? ys[later] : ys[i] + 14]);
    });
    const merged: [number, number][] = [];
    for (const s of spans.sort((a, b) => a[0] - b[0])) {
      const top = merged[merged.length - 1];
      if (top && s[0] <= top[1]) top[1] = Math.max(top[1], s[1]);
      else merged.push(s);
    }
    busy.set(p.id, merged);
  }
  return { ys, frames, end, busy };
}

export function AgentSequence({
  participants, messages, title = "Messages", running = true, times, onSelect, formatTime = clock, className,
}: AgentSequenceProps) {
  const id = React.useId();
  const box = React.useRef<HTMLDivElement>(null);
  const field = React.useRef<HTMLDivElement>(null);
  const width = useWidth(box) || 760;
  const root = React.useRef<HTMLElement>(null);
  const more = React.useRef<HTMLDivElement>(null);
  useSeen(root);
  useMorph(more);
  useMorph(field);
  // The messages of the first view come one after another; later ones travel as they arrive
  const [early] = React.useState(() => new Set(messages.map((m) => m.id)));
  const [open, setOpen] = React.useState<{ kind: "m" | "p"; id: string } | null>(null);
  const [active, setActive] = React.useState<string | null>(null);

  const people = [...new Map(participants.map((p) => [p.id, p])).values()];
  const col = new Map(people.map((p, i) => [p.id, i]));
  const list = [...new Map(messages.filter((m) => col.has(m.from) && col.has(m.to)).map((m) => [m.id, m])).values()];
  const { ys, frames, end, busy } = layout(people, list, running);
  const gutter = times ?? list.some((m) => known(m.at)) ? 52 : 12;
  const lane = Math.max(width < 520 ? 136 : 118, (width - gutter - 8) / Math.max(1, people.length));
  const full = Math.max(width, gutter + 8 + lane * people.length);
  const x = (who: string) => gutter + lane * (col.get(who)! + 0.5);
  /** The edge of a lifeline at a row: its bar where it is busy, else the line itself. */
  const edge = (who: string, y: number, side: number) => x(who) + (busy.get(who)?.some(([a, b]) => y >= a && y <= b) ? 4 * side : 0);
  let n = 0;
  const dye = new Map(people.map((p) => [p.id, p.color ?? (p.kind === "tool" ? "var(--muted)" : p.kind === "person" ? "var(--ink)" : series(n++))]));

  const wires = list.map((m, i) => {
    const y = ys[i];
    const self = m.from === m.to;
    const lastCol = col.get(m.from)! === people.length - 1 && people.length > 1;
    const way = self ? (lastCol ? 1 : -1) : Math.sign(x(m.to) - x(m.from));
    const from = edge(m.from, y, self ? -way : way);
    const to = edge(m.to, self ? y + 10 : y, self ? -way : -way);
    const d = self ? `M${from} ${y - 8}H${from - way * 14}Q${from - way * 20} ${y - 8} ${from - way * 20} ${y - 2}V${y + 4}Q${from - way * 20} ${y + 10} ${from - way * 14} ${y + 10}H${to}` : `M${from} ${y}H${to}`;
    return { m, i, d, way, to, y: self ? y + 10 : y };
  });
  const nameOf = (who: string) => people[col.get(who)!].name;
  const stamps = list.flatMap((m) => (known(m.at) ? [m.at] : []));
  const isBusy = (who: string) => running && !!busy.get(who)?.some(([, b]) => b === end);
  const turn = (i: number) => ({ "--i": list[i] && early.has(list[i].id) ? 3 + i * 2 : 0 }) as React.CSSProperties;
  const working = people.filter((p) => isBusy(p.id)).length;
  const failed = list.filter((m) => m.status === "failed").length;
  const entry = list.some((m) => m.id === active) ? active : list[0]?.id;
  const message = open?.kind === "m" ? list.find((m) => m.id === open.id) : undefined;
  const person = open?.kind === "p" ? people.find((p) => p.id === open.id) : undefined;
  const answer = message && list.find((m) => m.replyTo === message.id);
  const took = message && answer && known(message.at) && known(answer.at) ? answer.at - message.at : undefined;

  const pick = (next: typeof open) => {
    if (!next && open) document.getElementById(`${id}-${open.kind}${open.id}`)?.focus();
    if (next?.kind === "m" || open?.kind === "m") onSelect?.(next?.kind === "m" ? list.find((m) => m.id === next.id)! : null);
    setOpen(next);
  };
  const toggle = (kind: "m" | "p", key: string) => ({
    id: `${id}-${kind}${key}`, "aria-expanded": open?.kind === kind && open.id === key,
    onClick: () => pick(open?.kind === kind && open.id === key ? null : { kind, id: key }),
  });
  const onKeyDown = (e: React.KeyboardEvent, i: number) => {
    const to = ({ ArrowDown: i + 1, ArrowUp: i - 1, Home: 0, End: list.length - 1 } as Record<string, number>)[e.key];
    if (to === undefined || e.metaKey || e.ctrlKey || e.altKey) return;
    e.preventDefault();
    const next = list[Math.min(list.length - 1, Math.max(0, to))];
    setActive(next.id);
    document.getElementById(`${id}-m${next.id}`)?.focus();
    // With a message open, the details follow
    if (open?.kind === "m") pick({ kind: "m", id: next.id });
  };

  return (
    <section
      ref={root} className={cx("ami ami-panel ami-seq", className)} aria-label={title}
      onKeyDown={(e) => { if (e.key === "Escape" && open) { e.preventDefault(); pick(null); } }}
    >
      <Base />
      <SeriesStyle />
      <PanelStyle />
      <MotionStyle />
      <style href="ami-seq-1" precedence="ami">{css}</style>
      <header className="ami-head">
        <h3>{title}</h3>
        <span>{[`${list.length} ${list.length === 1 ? "message" : "messages"}`, working && `${working} working`, failed && `${failed} failed`].filter(Boolean).join(", ")}</span>
        {stamps.length > 0 && <span className="ami-head__end ami-seq__total"><Roll text={formatTime(Math.max(...stamps))} /></span>}
      </header>
      <div ref={box} className="ami-seq__scroll" role="region" aria-label={`${title}, diagram`} tabIndex={0}>
        {!people.length ? <p className="ami-seq__empty">Messages show up here when the run starts.</p> : (
          <div ref={field} className="ami-seq__field" style={{ width: full, height: Math.max(end, HEAD + 40) + 12 }}>
            <ul aria-label="Participants">
              {people.map((p) => (
                <li key={p.id}>
                  <button type="button" {...toggle("p", p.id)} className="ami-seq__who ami-in" title={p.name} style={{ left: x(p.id) - lane / 2 + 5, width: lane - 10, "--i": col.get(p.id) } as React.CSSProperties}>
                    {p.logo ? <span className="ami-seq__logo" aria-hidden="true">{p.logo}</span> : <i data-kind={p.kind ?? "agent"} data-busy={isBusy(p.id) || undefined} style={{ background: dye.get(p.id) }} />}
                    <span>{p.name}</span><span className="ami-sr">, {KINDS[p.kind ?? "agent"]}</span>
                  </button>
                </li>
              ))}
            </ul>
            <ol aria-label="Messages">
              {list.map((m, i) => (
                <li key={m.id}>
                  <button
                    type="button" {...toggle("m", m.id)} className="ami-seq__row" tabIndex={entry === m.id ? 0 : -1} style={{ top: ys[i] - 27, height: ROW }}
                    onFocus={() => setActive(m.id)} onKeyDown={(e) => onKeyDown(e, i)}
                  >
                    <span className="ami-sr">{nameOf(m.from)} to {nameOf(m.to)}: {m.label}{m.status === "failed" ? ", failed" : m.status === "waiting" ? ", needs a person" : ""}{m.frame ? `, ${m.frame}` : ""}{known(m.at) ? `, ${formatTime(m.at)}` : ""}</span>
                    {gutter > 20 && known(m.at) && <span className="ami-seq__at ami-in" aria-hidden="true" style={turn(i)}>{formatTime(m.at)}</span>}
                  </button>
                </li>
              ))}
            </ol>
            <svg width={full} height={Math.max(end, HEAD + 40) + 12} aria-hidden="true">
              {frames.map((f) => {
                const cols = list.slice(f.from, f.to + 1).flatMap((m) => [col.get(m.from)!, col.get(m.to)!]);
                const [a, b] = [Math.min(...cols), Math.max(...cols)];
                return <rect key={f.from} className="ami-seq__frame ami-in" style={turn(f.from)} x={gutter + lane * a + 5.5} y={ys[f.from] - 49.5} width={lane * (b - a + 1) - 11} height={ys[f.to] - ys[f.from] + 64} rx={8} />;
              })}
              {people.map((p) => <path key={p.id} className="ami-seq__life" d={`M${x(p.id)} ${HEAD - 8}V${end}`} />)}
              {people.flatMap((p) => (busy.get(p.id) ?? []).map(([a, b]) => (
                <rect key={p.id + a} x={x(p.id) - 4} y={a} width={8} height={Math.max(4, b - a)} rx={2} className="ami-seq__bar ami-grow-y" style={{ ...turn(ys.indexOf(a)), "--dye": dye.get(p.id) } as React.CSSProperties} />
              )))}
              {wires.map(({ m, i, d, way, to, y }) => (
                <g key={m.id} className="ami-in" style={turn(i)} data-way={way < 0 ? "left" : undefined} data-status={m.status} data-reply={m.kind === "reply" || undefined}>
                  <path data-line="" d={d} />
                  {m.status === "failed" ? <path d={`M${to - way * 9 - 4} ${y - 4}l8 8m0 -8l-8 8`} /> : <path data-tip="" d={`M${to - way * 7} ${y - 4}L${to} ${y}L${to - way * 7} ${y + 4}`} />}
                </g>
              ))}
            </svg>
            <svg className="ami-seq__over" aria-hidden="true">
              {people.flatMap((p) => (running ? busy.get(p.id) ?? [] : []).filter(([, b]) => b === end).map(([a, b]) => (
                <path key={p.id + a} data-sweep="" pathLength={1} d={`M${x(p.id)} ${a}V${b}`} style={{ "--dye": dye.get(p.id) } as React.CSSProperties} />
              )))}
              {wires.filter(({ m }) => !early.has(m.id)).map(({ m, d, to, y }) => (
                <g key={m.id} data-status={m.status}><path data-light="" pathLength={1} d={d} /><circle cx={to} cy={y} r={5} /></g>
              ))}
            </svg>
            <div aria-hidden="true">
              {frames.map((f) => <span key={f.from} className="ami-seq__tag ami-in" style={{ ...turn(f.from), left: gutter + lane * Math.min(...list.slice(f.from, f.to + 1).flatMap((m) => [col.get(m.from)!, col.get(m.to)!])) + 13, top: ys[f.from] - 46 }}>{f.name}</span>)}
              {list.map((m, i) => {
                const [a, b] = [x(m.from), x(m.to)];
                const self = a === b;
                const left = self && col.get(m.from)! === people.length - 1 && people.length > 1;
                const style: React.CSSProperties = !self ? { left: Math.min(a, b) + 9, width: Math.abs(a - b) - 18, justifyContent: "center", top: ys[i] - 21 }
                  : left ? { right: full - a + 28, maxWidth: lane * 1.4, top: ys[i] - 9 } : { left: a + 28, maxWidth: lane * 1.4, top: ys[i] - 9 };
                return <span key={m.id} className="ami-seq__label ami-in" data-status={m.status} data-reply={m.kind === "reply" || undefined} style={{ ...style, "--i": early.has(m.id) ? 6 + i * 2 : 7 } as React.CSSProperties}><span title={m.label}>{m.label}</span></span>;
              })}
            </div>
          </div>
        )}
      </div>
      <p className="ami-sr" aria-live="polite">{running && list.length > 0 && `${nameOf(list[list.length - 1].from)} to ${nameOf(list[list.length - 1].to)}: ${list[list.length - 1].label}`}</p>
      <div ref={more}>
      {(message || person) && (
        <div key={open!.kind + open!.id} role="region" aria-labelledby={`${id}-open`} className="ami-seq__detail">
          <div>
            <h4 id={`${id}-open`}>{message ? message.label || "No text" : person!.name}</h4>
            <button type="button" className="ami-btn" onClick={() => pick(null)}>Close</button>
          </div>
          {message ? (
            <p>
              {[`${nameOf(message.from)} to ${nameOf(message.to)}`, known(message.at) && `at ${formatTime(message.at)}`, took !== undefined && `answered after ${formatTime(took)}`].filter(Boolean).join(", ")}
              {message.status && <b data-status={message.status}>{message.status === "failed" ? "Failed" : "Needs a person"}</b>}
            </p>
          ) : <p>{[KINDS[person!.kind ?? "agent"], person!.model, `${list.filter((m) => m.from === person!.id).length} sent`, `${list.filter((m) => m.to === person!.id).length} received`].filter(Boolean).join(", ")}</p>}
          {message?.detail && <pre className="ami-mono" tabIndex={0} aria-label="Details">{message.detail}</pre>}
          {person?.description && <p>{person.description}</p>}
        </div>
      )}
      </div>
    </section>
  );
}

const css = `
.ami-seq__total { padding-right: 6px; color: var(--muted); }
.ami-seq__empty { padding: 20px 16px; color: var(--muted); }
.ami-seq__scroll { overflow-x: auto; }
.ami-seq__scroll:focus-visible { outline-offset: -2px; }
.ami-seq__field { position: relative; }
.ami-seq__field > svg { position: absolute; z-index: 1; inset: 0; pointer-events: none; }
.ami-seq__field > .ami-seq__over { width: 100%; height: 100%; }
.ami-seq__over path { fill: none; stroke: var(--dye, var(--accent)); stroke-width: 3; stroke-dasharray: 0.18 1.6; stroke-dashoffset: 0.18; }
.ami-seq__field .ami-seq__over g path { stroke: var(--dye, var(--accent)); stroke-width: 3; }
.ami-seq__over g[data-status="failed"] { --dye: var(--bad); }
.ami-seq__over g[data-status="waiting"] { --dye: var(--warn); }
.ami-seq__over path[data-light] { animation: ami-seq-light 640ms ease-in-out; }
.ami-seq__over path[data-sweep] { opacity: 0.6; animation: ami-seq-light 2.4s ease-in-out infinite; }
.ami-seq__over circle { fill: none; stroke: var(--dye, var(--accent)); stroke-width: 1.5; opacity: 0; transform-box: fill-box; transform-origin: center; animation: ami-seq-ring 520ms ease-out 600ms; }
.ami-seq__field g.ami-in { animation-name: ami-seq-go; animation-duration: 640ms; animation-timing-function: ease-in-out; }
.ami-seq__field g.ami-in[data-way] { animation-name: ami-seq-go-left; }
.ami-seq__field .ami-grow-y { transform-origin: top; }
.ami-seq__who i[data-busy] { animation: ami-seq-beat 1.6s ease-in-out infinite; }
@keyframes ami-seq-go { from { clip-path: inset(-8px 100% -8px 0); } to { clip-path: inset(-8px); } }
@keyframes ami-seq-go-left { from { clip-path: inset(-8px 0 -8px 100%); } to { clip-path: inset(-8px); } }
@keyframes ami-seq-light { from { stroke-dashoffset: 0.18; } to { stroke-dashoffset: -1; } }
@keyframes ami-seq-ring { from { opacity: 0.9; transform: scale(0.4); } to { opacity: 0; transform: scale(2.6); } }
@keyframes ami-seq-beat { 50% { transform: scale(0.55); } }
.ami-seq__field > div { position: relative; z-index: 2; pointer-events: none; }
.ami-seq__who { position: absolute; z-index: 3; top: 12px; display: flex; align-items: center; justify-content: center; gap: 7px; height: 32px; padding: 0 8px; border: 1px solid var(--line); border-radius: 6px; background: var(--surface); font-weight: 500; cursor: pointer; }
.ami-seq__who:is(:hover, [aria-expanded="true"]) { border-color: var(--ink); }
.ami-seq__who > span:not(.ami-sr, .ami-seq__logo) { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ami-seq__who i { flex: none; width: 8px; height: 8px; border-radius: 50%; }
.ami-seq__who i[data-kind="tool"] { border-radius: 1px; }
.ami-seq__logo { flex: none; display: grid; place-items: center; width: 16px; height: 16px; }
.ami-seq__logo svg { display: block; max-width: 100%; max-height: 100%; }
.ami-seq__row { position: absolute; left: 0; right: 0; padding: 0; border: 0; background: none; text-align: left; cursor: pointer; }
.ami-seq__row:hover { background: var(--bg); }
.ami-seq__row[aria-expanded="true"] { background: var(--fill); }
.ami-seq__row:focus-visible { outline-offset: -2px; border-radius: 6px; }
.ami-seq__at { position: absolute; left: 16px; top: 18px; color: var(--muted); font-size: 12px; line-height: 18px; }
.ami-seq__row[aria-expanded="true"] .ami-seq__at { color: var(--ink); }
.ami-seq__frame { fill: none; stroke: var(--strong); transition: height 320ms var(--ease); }
.ami-seq__tag { position: absolute; padding: 0 5px; margin-left: -5px; color: var(--muted); font-size: 12px; font-weight: 500; white-space: nowrap; }
.ami-seq__life { transition: d 320ms var(--ease); stroke: var(--strong); stroke-dasharray: 2 4; }
.ami-seq__bar { fill: color-mix(in srgb, var(--dye) 22%, var(--surface)); stroke: var(--dye); transition: height 420ms var(--ease); }
.ami-seq__field g path { fill: none; stroke: var(--ink); stroke-width: 1.25; stroke-linejoin: round; stroke-linecap: round; }
.ami-seq__field g[data-reply] path { stroke: var(--muted); }
.ami-seq__field g[data-reply] path[data-line] { stroke-dasharray: 4 4; }
.ami-seq__field g[data-status="failed"] path { stroke: var(--bad); }
.ami-seq__field g[data-status="waiting"] path { stroke: var(--warn); }
.ami-seq__label { position: absolute; display: flex; font-size: 12px; line-height: 16px; }
.ami-seq__label > span { min-width: 0; padding: 0 4px; border-radius: 3px; background: var(--surface); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; pointer-events: auto; }
.ami-seq__label[data-reply] { color: var(--body); }
.ami-seq__label[data-status="failed"] { color: var(--bad); }
.ami-seq__label[data-status="waiting"] { color: var(--warn); }
.ami-seq__detail > * { animation: ami-swap 260ms var(--ease); }
.ami-seq__detail { padding: 10px 10px 14px 16px; border-top: 1px solid var(--line); background: var(--bg); }
.ami-seq__detail > div { display: flex; align-items: start; gap: 12px; }
.ami-seq__detail h4 { flex: 1; min-width: 0; padding-top: 5px; font-size: 14px; font-weight: 600; overflow-wrap: anywhere; }
.ami-seq__detail > p { color: var(--muted); overflow-wrap: anywhere; }
.ami-seq__detail > p b { margin-left: 10px; font-weight: 500; }
.ami-seq__detail [data-status="failed"] { color: var(--bad); }
.ami-seq__detail [data-status="waiting"] { color: var(--warn); }
.ami-seq__detail pre { max-height: 180px; margin: 8px 6px 0 0; overflow: auto; white-space: pre-wrap; overflow-wrap: anywhere; }
`;
