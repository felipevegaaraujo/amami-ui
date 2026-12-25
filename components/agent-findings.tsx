"use client";

import * as React from "react";

/*
 * Agent Findings: several agents checking something at once. One row per agent with how far
 * it is, and what they found in a short feed. Self-contained; MIT, amami-ui.
 */

export type FindingSeverity = "critical" | "warning" | "note";
export type FindingAgentStatus = "queued" | "running" | "done" | "failed";

export type FindingAgent = {
  id: string;
  name: string;
  model?: string;
  avatar?: React.ReactNode;
  /** What it checks right now */
  step?: string;
  done: number;
  total: number;
  /** Running until `done` reaches `total` when left out */
  status?: FindingAgentStatus;
};

export type Finding = {
  id: string;
  agentId: string;
  title: string;
  severity: FindingSeverity;
  location?: string;
  /** Epoch ms */
  at: number;
};

export type AgentFindingsProps = {
  agents: FindingAgent[];
  findings: Finding[];
  title?: string;
  /** How many findings the feed shows before "Show all" */
  rows?: number;
  now?: number;
  onOpen?: (finding: Finding) => void;
  className?: string;
};

/* amami:shared core mark clock ago flip panel face motion seen roll morph */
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

/** The current time, ticking every `every` ms while `active`. */
function useClock(active: boolean, every = 1000) {
  const [now, setNow] = React.useState(() => Date.now());
  React.useEffect(() => {
    if (!active) return;
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), every);
    return () => clearInterval(timer);
  }, [active, every]);
  return now;
}

/** just now, 4m ago, 2h ago, 3d ago */
function formatAgo(at: number, now: number) {
  const m = Math.floor(Math.max(0, now - at) / 60_000);
  if (m < 1) return "just now";
  if (m < 60) return `${m}m ago`;
  if (m < 1440) return `${Math.floor(m / 60)}h ago`;
  return `${Math.floor(m / 1440)}d ago`;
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
/* amami:end */

const SEVERITIES = [["critical", "Critical", "critical"], ["warning", "Warning", "warnings"], ["note", "Note", "notes"]] as const;
const STATES = { queued: "waiting", running: "running", done: "done", failed: "failed" } as const;
const nth = (i: number) => ({ "--i": i }) as React.CSSProperties;
const word = (s: FindingSeverity) => SEVERITIES.find((x) => x[0] === s)?.[1] ?? "Note";

export function AgentFindings({ agents, findings, title = "Verification", rows = 4, now, onOpen, className }: AgentFindingsProps) {
  const id = React.useId();
  const root = React.useRef<HTMLElement>(null);
  const feed = React.useRef<HTMLDivElement>(null);
  const clock = useClock(now === undefined && findings.length > 0, 30_000);
  const time = now ?? clock;
  const [picked, setPicked] = React.useState<string | null>(null);
  const [all, setAll] = React.useState(false);
  const [said, setSaid] = React.useState("");
  useSeen(root);
  useMorph(feed);
  useFlip(feed);

  const agentOf = (key: string) => agents.find((a) => a.id === key);
  const only = picked !== null ? agentOf(picked) : undefined;
  const sorted = [...findings].sort((a, b) => b.at - a.at);
  const matching = only ? sorted.filter((f) => f.agentId === only.id) : sorted;
  const limit = Math.max(1, rows);
  const shown = all ? matching : matching.slice(0, limit);
  const counts = SEVERITIES.map(([key, one, many]) => {
    const n = findings.filter((f) => f.severity === key).length;
    return n ? `${n} ${n === 1 ? one.toLowerCase() : many}` : "";
  }).filter(Boolean).join(", ");

  // Say only what is new, never the list a filter brings back
  const known = React.useRef<Set<string> | null>(null);
  const arrived = React.useRef(false);
  React.useEffect(() => {
    arrived.current = true;
    const before = known.current;
    known.current = new Set(findings.map((f) => f.id));
    if (!before) return;
    const fresh = findings.filter((f) => !before.has(f.id));
    if (fresh.length) setSaid(fresh.map((f) => `${word(f.severity)}: ${f.title}`).join(". "));
  }, [findings]);

  return (
    <section ref={root} className={cx("ami ami-panel ami-finds", className)} aria-label={title}>
      <Base />
      <PanelStyle />
      <MotionStyle />
      <style href="ami-finds-1" precedence="ami">{css}</style>
      <header className="ami-head">
        <h3>{title}</h3>
        <span><span key={counts} className="ami-finds__sum ami-swap">{counts || "Nothing found so far"}</span></span>
      </header>
      <div className="ami-finds__body">
        {agents.length > 0 ? (
          <ul aria-label="Agents" className="ami-finds__agents">
            {agents.map((a, i) => {
              const total = Math.max(0, a.total) || 0;
              const done = Math.min(Math.max(0, a.done) || 0, total);
              const state = a.status ?? (total > 0 && done >= total ? "done" : "running");
              const found = findings.filter((f) => f.agentId === a.id).length;
              return (
                <li key={a.id} className="ami-in" style={nth(i)}>
                  <button type="button" aria-pressed={only?.id === a.id} onClick={() => { setPicked(only?.id === a.id ? null : a.id); setAll(false); }}>
                    <Face name={a.name} logo={a.avatar} />
                    <span className="ami-finds__name"><b title={a.name}>{a.name}</b>{a.model && <span>{a.model}</span>}</span>
                    <span className="ami-finds__state"><Mark state={state} /><span className="ami-sr">{STATES[state]},</span></span>
                    <span key={state === "done" ? "done" : a.step} className="ami-finds__step ami-swap" title={a.step}>{state === "done" ? "All checks done" : a.step ?? (state === "queued" ? "Waiting to start" : state === "failed" ? "Stopped early" : "Checking")}</span>
                    <span className="ami-finds__count"><Roll text={`${done}`} /> of {total}<span className="ami-sr"> checks, {found} found</span></span>
                    <span className="ami-finds__bar" aria-hidden="true"><i className="ami-grow-x" data-state={state} style={{ width: `${total ? (done / total) * 100 : 0}%`, ...nth(i * 3 + 4) }} /></span>
                  </button>
                </li>
              );
            })}
          </ul>
        ) : <p className="ami-finds__empty">Agents show up here once the check starts.</p>}
        <div ref={feed} className="ami-finds__feed">
          <div className="ami-finds__bar2">
            <h4 id={`${id}-feed`}>{only ? `Found by ${only.name}` : "Findings"} <span><Roll text={`${matching.length}`} /></span></h4>
            {matching.length > limit && (
              <button type="button" className="ami-btn" data-kind="quiet" aria-expanded={all} onClick={() => setAll(!all)}>{all ? `Show newest ${limit}` : `Show all ${matching.length}`}</button>
            )}
          </div>
          {shown.length ? (
            <ul aria-labelledby={`${id}-feed`}>
              {shown.map((f, i) => {
                const body = (
                  <>
                    <span className="ami-finds__sev" data-severity={f.severity}>{word(f.severity)}</span>
                    <span className="ami-finds__what">{f.title}</span>
                    <span className="ami-finds__meta">
                      <span>{agentOf(f.agentId)?.name ?? "Unknown agent"}</span>
                      {f.location && <span className="ami-mono" title={f.location}>{f.location}</span>}
                      <span suppressHydrationWarning>{formatAgo(f.at, time)}</span>
                    </span>
                  </>
                );
                return (
                  <li key={f.id} data-flip={f.id} className="ami-in" style={nth(arrived.current ? 0 : i + 2)}>
                    {onOpen ? <button type="button" onClick={() => onOpen(f)}>{body}</button> : <div>{body}</div>}
                  </li>
                );
              })}
            </ul>
          ) : <p className="ami-finds__empty">{only ? `${only.name} has found nothing so far.` : "Problems show up here as agents find them."}</p>}
        </div>
      </div>
      <span role="status" className="ami-sr">{said}</span>
    </section>
  );
}

const css = `
.ami-finds { container-type: inline-size; }
.ami-finds__sum { display: inline-block; }
.ami-finds__agents { padding: 6px; }
.ami-finds__agents button { display: grid; grid-template-columns: 26px minmax(0, 1fr) auto; align-items: center; gap: 1px 10px; width: 100%; padding: 8px 10px 10px; border: 1px solid transparent; border-radius: 8px; background: none; text-align: left; cursor: pointer; }
.ami-finds__agents button:hover { background: var(--bg); }
.ami-finds__agents button[aria-pressed="true"] { border-color: var(--strong); background: var(--bg); }
.ami-finds__agents .ami-face { grid-row: span 2; }
.ami-finds__name { display: flex; align-items: baseline; gap: 8px; min-width: 0; white-space: nowrap; }
.ami-finds__name b { font-weight: 500; overflow: hidden; text-overflow: ellipsis; }
.ami-finds__name > span, .ami-finds__count { color: var(--muted); font-size: 12px; }
.ami-finds__state { display: flex; justify-content: flex-end; }
.ami-finds__step { min-width: 0; color: var(--muted); font-size: 12px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ami-finds__count { white-space: nowrap; }
.ami-finds__bar { grid-column: 2 / -1; height: 3px; margin-top: 5px; border-radius: 2px; background: var(--fill); overflow: hidden; }
.ami-finds__agents button[aria-pressed="true"] .ami-finds__bar, .ami-finds__agents button:hover .ami-finds__bar { background: var(--line); }
.ami-finds__bar i { display: block; height: 100%; border-radius: 2px; background: var(--ink); transition: width 320ms var(--ease); }
.ami-finds__bar i[data-state="running"] { background: var(--accent); }
.ami-finds__bar i[data-state="failed"] { background: var(--bad); }
.ami-finds__feed { min-width: 0; border-top: 1px solid var(--line); }
.ami-finds__bar2 { display: flex; align-items: center; justify-content: space-between; gap: 8px; min-height: 44px; padding: 4px 8px 0 16px; }
.ami-finds h4 { min-width: 0; font-size: 14px; font-weight: 500; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ami-finds h4 > span { margin-left: 3px; color: var(--muted); font-weight: 400; }
.ami-finds__feed ul { padding: 0 6px 6px; }
.ami-finds__feed li > * { display: grid; grid-template-columns: 62px minmax(0, 1fr); gap: 2px 10px; width: 100%; padding: 8px 10px; border: 0; border-radius: 8px; background: none; text-align: left; }
.ami-finds__feed li > button { cursor: pointer; }
.ami-finds__feed li > button:hover { background: var(--bg); }
.ami-finds__sev { color: var(--muted); font-size: 12px; font-weight: 500; line-height: 20px; }
.ami-finds__sev[data-severity="critical"] { color: var(--bad); }
.ami-finds__sev[data-severity="warning"] { color: var(--warn); }
.ami-finds__what { overflow-wrap: anywhere; }
.ami-finds__meta { grid-column: 2; display: flex; gap: 12px; min-width: 0; color: var(--muted); font-size: 12px; white-space: nowrap; }
.ami-finds__meta > span:first-child { flex: none; max-width: 45%; overflow: hidden; text-overflow: ellipsis; }
.ami-finds__meta .ami-mono { min-width: 0; overflow: hidden; text-overflow: ellipsis; }
.ami-finds__meta > span:last-child { flex: none; margin-left: auto; }
.ami-finds__empty { padding: 4px 16px 16px; color: var(--muted); }
.ami-finds__agents + .ami-finds__empty, .ami-finds__body > .ami-finds__empty { padding-top: 16px; }
@container (min-width: 720px) {
  .ami-finds__body { display: grid; grid-template-columns: minmax(0, 5fr) minmax(0, 7fr); }
  .ami-finds__feed { border-top: 0; border-left: 1px solid var(--line); }
}
@container (max-width: 420px) { .ami-finds__name span, .ami-finds__meta .ami-mono { display: none; } }
`;
