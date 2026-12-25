"use client";

import * as React from "react";

/*
 * Agent Mailroom: a dispatcher reads every request and sends it down a line to the team that
 * takes it, or to you when it is unsure. Self-contained; MIT, amami-ui.
 */

export type MailroomState = "new" | "reading" | "routing" | "routed";

export type MailroomMail = {
  id: string;
  from: string;
  subject: string;
  source?: { label: string; icon?: React.ReactNode };
  at?: string;
  state?: MailroomState;
  /** An agent's id, or "you" */
  to?: string;
  why?: string;
  body?: string;
};

export type MailroomTeam = {
  id: string;
  name: string;
  agents: { id: string; name: string }[];
  /** Requests it had before the ones passed in */
  count?: number;
};

export type AgentMailroomProps = {
  /** Oldest first */
  mail: MailroomMail[];
  teams: MailroomTeam[];
  dispatcher?: { id: string; name: string; role?: string; logo?: React.ReactNode };
  /** Requests the inbox shows; the rest are counted */
  limit?: number;
  /** For screen readers; put the board under a heading of your own */
  title?: string;
  className?: string;
};

/* amami:shared core mark flip width panel face motion seen roll morph keep */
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

const faceCss = `
.ami-face { flex: none; display: inline-grid; place-items: center; width: 26px; height: 26px; border: 1px solid var(--line); border-radius: 50%; background: var(--surface); color: var(--ink); font-size: 12px; font-weight: 600; line-height: 1; overflow: hidden; }
.ami-face > :is(svg, img) { width: 60%; height: 60%; }
`;

/** A round avatar: the given logo, or the name's first letter. Decorative; put the name beside it. */
function Face({ name, logo }: { name: string; logo?: React.ReactNode }) {
  return (
    <span className="ami-face" aria-hidden="true">
      <style href="ami-face-1" precedence="ami-base">{faceCss}</style>
      {logo ?? (Array.from(name.trim())[0] ?? "?").toUpperCase()}
    </span>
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

/** When the focused element is removed, focus goes to `next()` instead of back to the page. */
function useKeepFocus(next: () => HTMLElement | null | undefined) {
  const held = React.useRef<Element | null>(null);
  React.useLayoutEffect(() => {
    if (!held.current || held.current.isConnected) return;
    held.current = null;
    next()?.focus();
  });
  return {
    onFocus: (e: React.FocusEvent) => { held.current = e.target; },
    onBlur: () => { held.current = null; },
  };
}
/* amami:end */

const WORDS = { new: "Waiting to be read", reading: "Being read", routing: "On its way", routed: "Delivered" } as const;
const DROP = 46;
const GAP = 12;
const SHOWN = 4;
const nth = (i: number) => ({ "--i": i }) as React.CSSProperties;
const once = <T extends { id: string }>(list: T[]) => list.filter((x, i) => list.findIndex((y) => y.id === x.id) === i);

export function AgentMailroom({
  mail, teams, dispatcher = { id: "dispatcher", name: "Dispatcher", role: "Sorts every request" }, limit = 3, title = "Agent mailroom", className,
}: AgentMailroomProps) {
  const id = React.useId();
  const root = React.useRef<HTMLDivElement>(null);
  const body = React.useRef<HTMLDivElement>(null);
  const close = React.useRef<HTMLButtonElement>(null);
  const width = useWidth(body);
  const [openId, setOpenId] = React.useState<string | null>(null);
  useSeen(root);
  useMorph(body);
  useFlip(body);

  const nodeOf = (key: string | null) => [...(body.current?.querySelectorAll<HTMLElement>("[data-mail]") ?? [])].find((n) => n.dataset.mail === key);
  const focused = React.useRef<string | null>(null);
  // A focused request keeps the focus when it moves on
  const follow = useKeepFocus(() => nodeOf(focused.current) ?? body.current);

  const all = once(mail);
  const crew = once(teams).map((t) => ({ ...t, agents: once(t.agents) }));
  const teamOf = (m: MailroomMail) => crew.find((t) => t.agents.some((a) => a.id === m.to));
  const agentOf = (m: MailroomMail) => teamOf(m)?.agents.find((a) => a.id === m.to)?.name;
  const stateOf = (m: MailroomMail) => m.state ?? "new";
  const inbox = all.filter((m) => stateOf(m) === "new");
  const desk = all.filter((m) => stateOf(m) === "reading" || stateOf(m) === "routing");
  // What no team takes comes to you
  const yours = all.filter((m) => stateOf(m) === "routed" && !teamOf(m)).reverse();
  const moving = desk.find((m) => stateOf(m) === "routing");
  const reading = desk.find((m) => stateOf(m) === "reading");
  const lane = moving ? crew.findIndex((t) => t === teamOf(moving)) : -1;
  const asks = !!moving && lane < 0;
  const doing = moving ? (asks ? "Unsure, asking you" : `Sending to ${agentOf(moving)}`) : reading ? "Reading" : "Waiting for mail";
  const opened = all.find((m) => m.id === openId);

  const wide = width >= 640;
  const column = crew.length ? (width - GAP * (crew.length - 1)) / crew.length : 0;
  const line = (i: number) => {
    const [from, to] = [width / 2, i * (column + GAP) + column / 2];
    const r = Math.min(8, Math.abs(to - from) / 2);
    const way = Math.sign(to - from);
    return r < 1 ? `M${from} 0V${DROP}` : `M${from} 0V${DROP / 2 - r}Q${from} ${DROP / 2} ${from + way * r} ${DROP / 2}H${to - way * r}Q${to} ${DROP / 2} ${to} ${DROP / 2 + r}V${DROP}`;
  };

  React.useEffect(() => { if (openId) close.current?.focus(); }, [openId]);
  const shut = () => {
    const back = openId;
    setOpenId(null);
    // The request may have moved on while it was open
    requestAnimationFrame(() => (nodeOf(back) ?? body.current)?.focus());
  };

  const letter = (m: MailroomMail, extra?: React.ReactNode) => (
    <li key={m.id} className="ami-in" data-flip={m.id}>
      <button type="button" className="ami-post__mail" data-mail={m.id} aria-haspopup="dialog" onFocus={() => { focused.current = m.id; }} onClick={() => setOpenId(m.id)}>
        <span className={cx("ami-post__subject", stateOf(m) === "reading" && "ami-shimmer")} title={m.subject}>{m.subject}</span>
        <span className="ami-post__by">{m.source?.icon && <span className="ami-post__icon" aria-hidden="true">{m.source.icon}</span>}<span>{extra ?? m.from}</span>{m.at && <time>{m.at}</time>}</span>
      </button>
    </li>
  );

  return (
    <div ref={root} role="group" aria-label={title} className={cx("ami ami-post", className)}>
      <Base />
      <PanelStyle />
      <MotionStyle />
      <style href="ami-post-1" precedence="ami">{css}</style>
      <div ref={body} {...follow} inert={!!opened} tabIndex={-1} className="ami-post__body" data-wide={wide || undefined}>
        <div className="ami-post__top">
          <section className="ami-card" aria-labelledby={`${id}-in`}>
            <h3 id={`${id}-in`}>Inbox <span><Roll text={`${inbox.length}`} /></span></h3>
            <div className="ami-post__slot" style={wide ? { minHeight: Math.max(1, limit) * 51 } : undefined}>
              {inbox.length ? <ul>{inbox.slice(0, Math.max(1, limit)).map((m) => letter(m))}</ul> : <p className="ami-swap">New requests land here.</p>}
            </div>
            <p className="ami-post__rest">{inbox.length > limit ? `and ${inbox.length - Math.max(1, limit)} more` : ""}</p>
          </section>
          <i className="ami-post__link" aria-hidden="true" data-on={(!!reading && !moving) || undefined}><i key={reading?.id} /></i>
          <section className="ami-card ami-post__desk" aria-label={dispatcher.name}>
            <div className="ami-post__who"><Face name={dispatcher.name} logo={dispatcher.logo} /><span><b>{dispatcher.name}</b>{dispatcher.role && <span>{dispatcher.role}</span>}</span></div>
            <p className="ami-post__now" data-asks={asks || undefined}><Mark state={asks ? "waiting" : moving || reading ? "running" : "queued"} /><span key={doing} className="ami-swap">{doing}</span></p>
            <ul className="ami-post__slot">{desk.map((m) => letter(m))}</ul>
          </section>
          <i className="ami-post__link" aria-hidden="true" data-on={asks || undefined} data-asks=""><i key={moving?.id} /></i>
          <section className="ami-card" aria-labelledby={`${id}-you`} data-asks={yours.length > 0 || undefined}>
            <h3 id={`${id}-you`}>You <span><Roll text={`${yours.length}`} /></span></h3>
            <div className="ami-post__slot">
              {yours.length ? <ul>{yours.slice(0, Math.max(1, limit)).map((m) => letter(m, m.why))}</ul> : <p className="ami-swap">Requests the dispatcher is unsure about come to you.</p>}
            </div>
            <p className="ami-post__rest">{yours.length > limit ? `and ${yours.length - Math.max(1, limit)} more` : ""}</p>
          </section>
        </div>
        {wide && crew.length > 0 && (
          <svg className="ami-post__lines" width={width} height={DROP} aria-hidden="true">
            {crew.map((t, i) => <path key={t.id} className="ami-draw" pathLength={1} style={nth(i + 2)} d={line(i)} />)}
            {lane >= 0 && <path key={moving!.id} className="ami-post__lit" pathLength={1} d={line(lane)} />}
            {lane >= 0 && <path key={`${moving!.id}-run`} className="ami-post__run" pathLength={1} d={line(lane)} />}
          </svg>
        )}
        <div className="ami-post__teams" style={{ "--n": crew.length } as React.CSSProperties}>
          {crew.map((t, i) => {
            const taken = all.filter((m) => stateOf(m) === "routed" && teamOf(m) === t).reverse();
            return (
              <section key={t.id} className="ami-card" aria-labelledby={`${id}-${t.id}`} data-next={lane === i || undefined}>
                <h3 id={`${id}-${t.id}`}>{t.name} <span><Roll text={`${(t.count ?? 0) + taken.length}`} /></span></h3>
                <p className="ami-post__agents">{t.agents.map((a) => a.name).join(", ")}</p>
                <div className="ami-post__slot" style={{ minHeight: wide ? 102 : 51 }}>
                  {taken.length ? <ul>{taken.slice(0, SHOWN).map((m) => letter(m, agentOf(m)))}</ul> : <p>Nothing new.</p>}
                </div>
              </section>
            );
          })}
          {!crew.length && <p className="ami-post__none">Add a team to sort requests to.</p>}
        </div>
      </div>
      {opened && (
        <div className="ami-post__over" onPointerDown={(e) => { if (e.target === e.currentTarget) shut(); }}>
          <div
            role="dialog" aria-modal="true" aria-labelledby={`${id}-subject`} className="ami-pop"
            onKeyDown={(e) => {
              if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); shut(); }
              // Close is the only control, so Tab has nowhere else to go
              if (e.key === "Tab") { e.preventDefault(); close.current?.focus(); }
            }}
          >
            <div className="ami-post__title"><h3 id={`${id}-subject`}>{opened.subject}</h3><button ref={close} type="button" className="ami-btn" onClick={shut}>Close</button></div>
            <p className="ami-post__text">{opened.body ?? "This request has no message."}</p>
            <dl>
              <div><dt>From</dt><dd>{opened.from}{opened.source && `, ${opened.source.label}`}</dd></div>
              <div><dt>Status</dt><dd>{WORDS[stateOf(opened)]}</dd></div>
              {(stateOf(opened) === "routed" || stateOf(opened) === "routing") && <div><dt>Goes to</dt><dd>{teamOf(opened) ? `${agentOf(opened)}, ${teamOf(opened)!.name}` : "You"}</dd></div>}
              {opened.why && <div><dt>Why</dt><dd>{opened.why}</dd></div>}
            </dl>
          </div>
        </div>
      )}
      <span role="status" className="ami-sr">{moving ? `${doing}: ${moving.subject}` : reading ? `Reading ${reading.subject}` : ""}</span>
    </div>
  );
}

const css = `
.ami-post { container-type: inline-size; position: relative; width: 100%; }
.ami .ami-post__body:focus-visible { outline: none; }
.ami-post__top { display: grid; gap: 12px; }
.ami-post__top > :nth-child(3) { order: -1; }
.ami-post__link { display: none; }
.ami-post__body[data-wide] > .ami-post__top { grid-template-columns: minmax(0, 1fr) 28px minmax(0, 250px) 28px minmax(0, 1fr); gap: 0; }
.ami-post__body[data-wide] > .ami-post__top > * { order: 0; }
.ami-post__body[data-wide] .ami-post__link { position: relative; display: block; align-self: center; height: 2px; background: linear-gradient(var(--strong), var(--strong)) center / 100% 1px no-repeat; overflow: hidden; }
.ami-post__link > i { position: absolute; inset: 0; background: var(--accent); transform: translateX(-101%); }
.ami-post__link[data-asks] > i { background: var(--warn); }
.ami-post__link[data-on] > i { animation: ami-post-pass 900ms var(--ease); }
.ami-post section { display: flex; flex-direction: column; min-width: 0; padding: 10px 8px 6px; transition: border-color 200ms; }
.ami-post section[data-next] { border-color: var(--accent); }
.ami-post__top > section[data-asks] { border-color: var(--warn); }
.ami-post h3 { min-width: 0; font-size: 14px; font-weight: 600; letter-spacing: -0.01em; overflow-wrap: anywhere; }
.ami-post section > h3 { padding: 0 6px 6px; }
.ami-post h3 > span { margin-left: 3px; color: var(--muted); font-weight: 400; }
.ami-post__slot { flex: 1; }
.ami-post__slot > p { padding: 4px 6px; color: var(--muted); }
.ami-post__rest { min-height: 20px; padding: 0 6px; color: var(--muted); font-size: 12px; }
.ami-post__mail { display: grid; gap: 1px; width: 100%; height: 48px; padding: 5px 6px; border: 0; border-radius: 6px; background: var(--surface); text-align: left; cursor: pointer; }
.ami-post li { padding-bottom: 3px; }
.ami-post__mail:hover { background: var(--fill); }
.ami-post__subject { min-width: 0; font-weight: 500; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ami-post__by { display: flex; align-items: center; gap: 6px; min-width: 0; color: var(--muted); font-size: 12px; white-space: nowrap; }
.ami-post__by > span:not(.ami-post__icon) { min-width: 0; overflow: hidden; text-overflow: ellipsis; }
.ami-post__icon { flex: none; width: 13px; height: 13px; }
.ami-post__icon > * { width: 100%; height: 100%; }
.ami-post__by time { flex: none; margin-left: auto; }
.ami-post__desk { min-height: 140px; }
.ami-post section.ami-post__desk { border-color: var(--strong); padding: 12px 8px 6px; }
.ami-post__who { display: flex; align-items: center; gap: 10px; padding: 0 6px; }
.ami-post__who > span:last-child { min-width: 0; }
.ami-post__who b { display: block; font-weight: 600; line-height: 18px; }
.ami-post__who b + span { color: var(--muted); font-size: 12px; }
.ami-post__now { display: flex; align-items: center; gap: 8px; margin: 10px 6px 6px !important; padding-top: 10px !important; border-top: 1px solid var(--line); }
.ami-post__now > span:last-child { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ami-post__now[data-asks] > span:last-child { color: var(--warn); }
.ami-post__lines { display: block; fill: none; stroke: var(--strong); stroke-width: 1.2; }
.ami-post__lines > .ami-post__lit { stroke: var(--accent); stroke-width: 1.8; stroke-dasharray: 1; animation: ami-draw 700ms var(--ease); }
.ami-post__lines > .ami-post__run { stroke: var(--accent); stroke-width: 4; stroke-linecap: round; stroke-dasharray: 0.12 2; stroke-dashoffset: 0.14; opacity: 0; animation: ami-post-run 900ms ease-in-out; }
.ami-post__teams { display: grid; gap: 12px; margin-top: 12px; }
.ami-post__body[data-wide] > .ami-post__teams { grid-template-columns: repeat(var(--n), minmax(0, 1fr)); margin-top: 0; }
.ami-post__agents { min-height: 18px; margin-top: -4px !important; padding: 0 6px 6px !important; color: var(--muted); font-size: 12px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ami-post__none { padding: 16px; color: var(--muted); }
.ami-post__over { position: absolute; z-index: 5; inset: 0; padding: 24px 12px; border-radius: 8px; background: color-mix(in srgb, var(--bg) 78%, transparent); animation: ami-post-dim 200ms; }
.ami-post__over > .ami-pop { position: sticky; top: 72px; width: 100%; max-width: 440px; margin: 0 auto; padding: 14px 16px 16px; animation: ami-post-rise 240ms var(--ease); }
.ami-post__title { display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; }
.ami-post__title > h3 { padding-top: 6px; }
.ami-post__text { margin: 8px 0 14px !important; color: var(--body); white-space: pre-line; overflow-wrap: anywhere; }
.ami-post dl { display: grid; gap: 5px; padding-top: 12px; border-top: 1px solid var(--line); }
.ami-post dl > div { display: grid; grid-template-columns: 64px minmax(0, 1fr); gap: 12px; }
.ami-post dt { color: var(--muted); }
@keyframes ami-post-pass { 40% { transform: none; } to { transform: translateX(101%); } }
@keyframes ami-post-run { from { stroke-dashoffset: 0.12; opacity: 1; } to { stroke-dashoffset: -1; opacity: 1; } }
@keyframes ami-post-dim { from { opacity: 0; } }
@keyframes ami-post-rise { from { opacity: 0; transform: translateY(12px) scale(0.98); } }
`;
