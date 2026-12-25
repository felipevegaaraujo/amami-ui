"use client";

import * as React from "react";

/*
 * Agent Plan: the steps an agent wants to take. Rename, reorder, add or remove them first,
 * then watch the same list run. Self-contained; MIT, amami-ui.
 */

export type PlanStepStatus = "pending" | "running" | "done" | "failed" | "skipped";
export type PlanStatus = "draft" | "running" | "done";

export type PlanStep = {
  /** Stable; focus, timers and movement follow it */
  id: string;
  title: string;
  detail?: string;
  tool?: string;
  status?: PlanStepStatus;
  /** ms; measured from when the step turned active if left out */
  duration?: number;
  error?: string;
};

export type AgentPlanProps = {
  steps?: PlanStep[];
  defaultSteps?: PlanStep[];
  status?: PlanStatus;
  onChange?: (steps: PlanStep[]) => void;
  /** Gets the steps in their final order; set status to "running" here */
  onRun?: (steps: PlanStep[]) => void;
  onCancel?: () => void;
  onRetry?: (stepId: string) => void;
  title: string;
  estimate?: string;
  className?: string;
};

/* amami:shared core mark clock duration controlled flip motion seen */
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

function formatDuration(ms: number) {
  const safe = Math.max(0, Number.isFinite(ms) ? ms : 0);
  if (safe < 9950) return `${(safe / 1000).toFixed(1)}s`;
  const s = Math.round(safe / 1000);
  if (s < 60) return `${s}s`;
  if (s < 3600) return `${Math.floor(s / 60)}m ${s % 60}s`;
  return `${Math.floor(s / 3600)}h ${Math.floor((s % 3600) / 60)}m`;
}

function useControlled<T>(value: T | undefined, initial: T, onChange?: (next: T) => void) {
  const [inner, setInner] = React.useState(initial);
  const set = (next: T) => {
    if (value === undefined) setInner(next);
    onChange?.(next);
  };
  return [value === undefined ? inner : value, set] as const;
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

const MARK: Record<PlanStepStatus, MarkState> = { pending: "queued", running: "running", done: "done", failed: "failed", skipped: "stopped" };
const WORDS: Record<PlanStepStatus, string> = { pending: "Not started", running: "Running", done: "Done", failed: "Failed", skipped: "Skipped" };

/**
 * The given items, plus the ones just taken out: those stay where they were for `ms`, so they can leave.
 * `late` names what arrived after the first render, and `turn` counts how often leavers were cleared.
 */
function useLeaving<T extends { id: string }>(items: T[], ms = 320) {
  const [shown, setShown] = React.useState({ list: items, late: [] as string[], turn: 0 });
  const here = new Set(items.map((x) => x.id));
  let list = [...items];
  shown.list.forEach((old, i) => {
    if (!here.has(old.id)) list.splice(i ? list.findIndex((x) => x.id === shown.list[i - 1].id) + 1 : 0, 0, old);
  });
  if (list.length > items.length && (!window.matchMedia || window.matchMedia("(prefers-reduced-motion: reduce)").matches)) list = items;
  if (list.length !== shown.list.length || list.some((x, i) => x !== shown.list[i])) {
    const before = new Set(shown.list.map((x) => x.id));
    const late = list.map((x) => x.id).filter((id) => !before.has(id) || shown.late.includes(id));
    setShown({ list, late, turn: shown.turn });
  }
  const gone = list.map((x) => x.id).filter((id) => !here.has(id));
  const key = gone.join("\n");
  React.useEffect(() => {
    if (!key) return;
    const ids = key.split("\n");
    const timer = setTimeout(() => setShown((s) => ({
      list: s.list.filter((x) => !ids.includes(x.id)), late: s.late.filter((id) => !ids.includes(id)), turn: s.turn + 1,
    })), ms);
    return () => clearTimeout(timer);
  }, [key, ms]);
  return { list, gone, late: shown.late, turn: shown.turn };
}

type Part = { id: string; node: React.ReactNode };

/** Parts that open and close in height as they come and go. */
function Folds({ parts }: { parts: Part[] }) {
  const { list, gone, late } = useLeaving(parts);
  return list.map((p) => (
    <div key={p.id} className="ami-plan__part" data-late={late.includes(p.id) || undefined} data-gone={gone.includes(p.id) || undefined} inert={gone.includes(p.id)}>
      <div>{p.node}</div>
    </div>
  ));
}

export function AgentPlan({
  steps: given, defaultSteps = [], status = "draft", onChange, onRun, onCancel, onRetry, title, estimate, className,
}: AgentPlanProps) {
  const id = React.useId();
  const list = React.useRef<HTMLOListElement>(null);
  const add = React.useRef<HTMLInputElement>(null);
  const [steps, setSteps] = useControlled(given, defaultSteps, onChange);
  const [editing, setEditing] = React.useState<string | null>(null);
  const [draft, setDraft] = React.useState("");
  const [fresh, setFresh] = React.useState("");
  const [grabbed, setGrabbed] = React.useState<string | null>(null);
  const [said, setSaid] = React.useState("");
  const refocus = React.useRef<string | null>(null);
  const times = React.useRef(new Map<string, { from: number; took?: number }>());
  const review = status === "draft";
  const now = useClock(status === "running");
  useFlip(list);
  const root = React.useRef<HTMLElement>(null);
  useSeen(root);
  const { list: shown, gone, late, turn } = useLeaving(steps);
  // Rows that opened have moved the others; new glide names make the next glide start from there
  const [opened, setOpened] = React.useState(0);

  // Moving a row in the page would play its entrance again, so rows that were there for a move have none
  const [settled, setSettled] = React.useState<string[]>([]);

  // The grabbed row stays under the pointer, wherever the list puts it
  const drag = React.useRef<{ grip: number; y: number } | null>(null);
  const rowOf = () => list.current?.querySelector<HTMLElement>("[data-grabbed]");
  const follow = () => {
    const row = rowOf();
    if (!drag.current || !row || !list.current) return;
    const want = drag.current.y - drag.current.grip - list.current.getBoundingClientRect().top;
    const most = list.current.offsetHeight - row.offsetHeight;
    row.style.transform = `translateY(${Math.min(Math.max(want, 0), most) - (row.offsetTop - list.current.offsetTop)}px)`;
  };
  React.useLayoutEffect(follow);
  const drop = () => {
    const row = rowOf();
    const from = row?.style.transform;
    if (!drag.current) return;
    drag.current = null;
    const end = () => { if (!drag.current) setGrabbed(null); };
    if (row) row.style.transform = "";
    if (!row?.animate || !from || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return end();
    row.animate([{ transform: from }, { transform: "none" }], { duration: 220, easing: "cubic-bezier(0.2, 0.8, 0.2, 1)" }).onfinish = end;
  };

  // Steps without a duration are timed from the moment they turn running
  React.useEffect(() => {
    for (const s of steps) {
      const t = times.current.get(s.id);
      if (s.status === "running" && (!t || t.took !== undefined)) times.current.set(s.id, { from: Date.now() });
      else if ((s.status === "done" || s.status === "failed") && t && t.took === undefined) t.took = Date.now() - t.from;
      else if (!s.status || s.status === "pending") times.current.delete(s.id);
    }
  }, [steps]);

  React.useEffect(() => {
    if (!refocus.current) return;
    list.current?.querySelectorAll<HTMLElement>("[data-step]").forEach((n) => n.dataset.step === refocus.current && n.focus());
    refocus.current = null;
  });

  const finished = steps.filter((s) => s.status === "done" || s.status === "skipped").length;
  const failed = steps.find((s) => s.status === "failed");
  const active = steps.find((s) => s.status === "running");
  const news = failed ? `Failed: ${failed.title}` : status === "done" ? "Plan finished" : active ? `Running: ${active.title}` : "";

  const move = (from: number, to: number, keyboard = false) => {
    if (to < 0 || to >= steps.length || from === to) return;
    const next = [...steps];
    const [step] = next.splice(from, 1);
    next.splice(to, 0, step);
    if (keyboard) refocus.current = step.id;
    setSettled(steps.map((s) => s.id));
    setSteps(next);
    setSaid(`Moved "${step.title}" to position ${to + 1} of ${steps.length}`);
  };
  const remove = (i: number) => {
    refocus.current = (steps[i + 1] ?? steps[i - 1])?.id ?? null;
    if (!refocus.current) add.current?.focus();
    setSteps(steps.filter((_, x) => x !== i));
    setSaid(`Removed "${steps[i].title}"`);
  };
  const save = (step: PlanStep, back: boolean) => {
    if (editing !== step.id) return;
    const name = draft.trim();
    if (back) refocus.current = step.id;
    setEditing(null);
    if (!name || name === step.title) return;
    setSteps(steps.map((s) => (s.id === step.id ? { ...s, title: name } : s)));
    setSaid(`Renamed to "${name}"`);
  };
  const append = () => {
    const name = fresh.trim();
    if (!name) return;
    setSteps([...steps, { id: `step-${Date.now().toString(36)}-${steps.length}`, title: name }]);
    setFresh("");
    setSaid(`Added "${name}"`);
  };

  const onStepKey = (e: React.KeyboardEvent, i: number) => {
    const rows = [...(list.current?.querySelectorAll<HTMLElement>("[data-step]") ?? [])];
    const by = e.key === "ArrowUp" ? -1 : e.key === "ArrowDown" ? 1 : 0;
    if (by) {
      e.preventDefault();
      if (e.altKey) move(i, i + by, true);
      else rows[i + by]?.focus();
    } else if (e.key === "Delete") {
      e.preventDefault();
      remove(i);
    }
  };

  const onDrag = (e: PointerEvent) => {
    if (!drag.current || !list.current) return;
    drag.current.y = e.clientY;
    follow();
    const rows = [...list.current.querySelectorAll<HTMLElement>(":scope > li:not([data-gone])")];
    const y = e.clientY - list.current.getBoundingClientRect().top;
    const from = steps.findIndex((s) => s.id === grabbed);
    // Layout positions, not painted ones, so rows still gliding don't confuse the target
    const top = list.current.offsetTop;
    const to = rows.filter((r, i) => i !== from && r.offsetTop - top + r.offsetHeight / 2 < y).length;
    move(from, to);
  };

  // On the window, since reordering moves the grip in the page and would end a pointer capture
  const hand = React.useRef({ onDrag, drop });
  React.useLayoutEffect(() => { hand.current = { onDrag, drop }; });
  React.useEffect(() => {
    if (!grabbed) return;
    const move = (e: PointerEvent) => hand.current.onDrag(e);
    const end = () => hand.current.drop();
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", end);
    window.addEventListener("pointercancel", end);
    return () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", end);
      window.removeEventListener("pointercancel", end);
    };
  }, [grabbed]);

  const timeOf = (s: PlanStep) => {
    if (s.duration !== undefined) return s.duration;
    const t = times.current.get(s.id);
    return t && (t.took ?? (s.status === "running" ? now - t.from : undefined));
  };
  const total = steps.reduce((n, s) => n + (timeOf(s) ?? 0), 0);

  return (
    <section ref={root} className={cx("ami ami-plan", className)} aria-labelledby={`${id}-title`} data-status={status}>
      <Base />
      <MotionStyle />
      <style href="ami-plan-2" precedence="ami">{css}</style>
      <header>
        <h3 id={`${id}-title`}>{title}</h3>
        <p>{review ? `${steps.length} ${steps.length === 1 ? "step" : "steps"}${estimate ? `, ${estimate}` : ""}` : `${finished} of ${steps.length} done`}</p>
        <span className="ami-plan__weft" aria-hidden="true">{steps.map((s) => <i key={s.id} data-status={s.status ?? "pending"} />)}</span>
      </header>
      <ol ref={list} aria-labelledby={`${id}-title`} onAnimationEnd={(e) => { if (e.animationName === "ami-plan-open") setOpened(opened + 1); }}>
        {shown.map((step) => {
          const out = gone.includes(step.id);
          const i = steps.findIndex((s) => s.id === step.id);
          const state = step.status ?? "pending";
          const time = review ? undefined : timeOf(step);
          return (
            <li
              key={step.id} className="ami-plan__row" data-flip={out || grabbed === step.id ? undefined : `${turn} ${opened} ${step.id}`} data-status={state}
              data-grabbed={grabbed === step.id || undefined} data-late={(late.includes(step.id) && !settled.includes(step.id)) || undefined} data-gone={out || undefined} inert={out}
              aria-current={!review && state === "running" ? "step" : undefined}
            ><div><div className={cx("ami-plan__line", !settled.includes(step.id) && "ami-in")} style={{ "--i": late.includes(step.id) ? 0 : Math.min(Math.max(i, 0), 8) } as React.CSSProperties}>
              <span key={review ? "number" : state} className={cx("ami-plan__spot", !(review && settled.includes(step.id)) && "ami-pop-in")}>
                {review ? <span className="ami-plan__num" aria-hidden="true">{out ? "" : i + 1}</span> : <Mark state={MARK[state]} />}
              </span>
              <div className="ami-plan__text">
                {review && editing === step.id ? (
                  <input
                    autoFocus aria-label={`Rename step ${i + 1}`} value={draft} onChange={(e) => setDraft(e.target.value)}
                    onFocus={(e) => e.target.select()} onBlur={() => save(step, false)}
                    onKeyDown={(e) => {
                      if (e.nativeEvent.isComposing) return;
                      if (e.key === "Enter") { e.preventDefault(); save(step, true); }
                      if (e.key === "Escape") { e.preventDefault(); refocus.current = step.id; setEditing(null); }
                    }}
                  />
                ) : review ? (
                  <button
                    type="button" data-step={step.id} aria-describedby={`${id}-keys`} aria-keyshortcuts="Alt+ArrowUp Alt+ArrowDown Delete"
                    onClick={() => { setDraft(step.title); setEditing(step.id); }} onKeyDown={(e) => onStepKey(e, i)}
                  >
                    {step.title}
                  </button>
                ) : (
                  <span>{step.title}<span className="ami-sr">, {WORDS[state]}</span></span>
                )}
                {step.detail && <p>{step.detail}</p>}
                {!review && state === "failed" && (
                  <div className="ami-plan__error ami-in">
                    {step.error && <p>{step.error}</p>}
                    {onRetry && <button type="button" className="ami-btn" onClick={() => onRetry(step.id)}>Retry from here</button>}
                  </div>
                )}
              </div>
              {step.tool && <span className="ami-plan__tool">{step.tool}</span>}
              {time !== undefined && <span className="ami-plan__time ami-swap">{formatDuration(time)}</span>}
              {review && (
                <span className="ami-plan__tools">
                  <button type="button" aria-label={`Remove ${step.title}`} onClick={() => remove(i)}>
                    <svg viewBox="0 0 14 14" aria-hidden="true"><path d="M3.5 3.5l7 7M10.5 3.5l-7 7" /></svg>
                  </button>
                  <span
                    className="ami-plan__grip" aria-hidden="true"
                    onPointerDown={(e) => { if (e.button) return; e.preventDefault(); drag.current = { grip: e.clientY - e.currentTarget.closest("li")!.getBoundingClientRect().top, y: e.clientY }; setGrabbed(step.id); }}
                  >
                    <svg viewBox="0 0 14 14"><path d="M2 5h10M2 9h10" /></svg>
                  </span>
                </span>
              )}
            </div></div></li>
          );
        })}
      </ol>
      <Folds parts={!review ? [] : [{ id: "add", node: (
        <form className="ami-plan__add" onSubmit={(e) => { e.preventDefault(); append(); }}>
          <input ref={add} aria-label="Add a step" placeholder="Add a step" value={fresh} onChange={(e) => setFresh(e.target.value)} />
          {fresh.trim() && <button type="submit" className="ami-btn">Add</button>}
        </form>
      ) }]} />
      <footer><div key={review ? "edit" : failed ? "failed" : status} className="ami-swap">
        {review ? (
          <>
            {onCancel && <button type="button" className="ami-btn" onClick={onCancel}>Cancel</button>}
            {onRun && <button type="button" className="ami-btn" data-kind="primary" disabled={!steps.length} onClick={() => onRun(steps)}>Run plan</button>}
          </>
        ) : (
          <>
            <span>{failed ? "Stopped at a failed step" : status === "done" ? `Done in ${formatDuration(total)}` : `Running for ${formatDuration(total)}`}</span>
            {status === "done" && onRun && <button type="button" className="ami-btn" onClick={() => onRun(steps)}>Run again</button>}
          </>
        )}
      </div></footer>
      <span id={`${id}-keys`} className="ami-sr">Enter renames. Alt with the arrow keys moves. Delete removes.</span>
      <span className="ami-sr" role="status">{review ? said : news}</span>
    </section>
  );
}

const css = `
.ami-plan { container-type: inline-size; position: relative; width: 100%; max-width: 480px; border: 1px solid var(--line); border-radius: 12px; background: var(--surface); overflow: clip; }
.ami-plan > header { display: grid; grid-template-columns: 1fr auto; align-items: baseline; gap: 3px 14px; padding: 14px 16px 12px; }
.ami-plan h3 { font-size: 14px; font-weight: 600; line-height: 1.35; overflow-wrap: anywhere; }
.ami-plan > header p { color: var(--muted); white-space: nowrap; }
.ami-plan__weft { grid-column: 1 / -1; display: flex; gap: 2px; margin-top: 6px; }
.ami-plan__weft i { flex: 1; position: relative; height: 3px; border-radius: 2px; background: var(--line); overflow: hidden; }
.ami-plan__weft i::after { content: ""; position: absolute; inset: 0; background: var(--ink); transform: scaleX(0); transform-origin: left; transition: transform 420ms var(--ease), background-color 240ms; }
.ami-plan__weft i:is([data-status="done"], [data-status="failed"])::after { transform: none; }
.ami-plan__weft i[data-status="running"]::after { transform: scaleX(0.5); background: var(--accent); }
.ami-plan__weft i[data-status="failed"]::after { background: var(--bad); }
.ami-plan > ol { border-top: 1px solid var(--line); }
/* Rows open and close in the layout itself, so whatever sits below or hangs on them moves along */
:is(.ami-plan__row, .ami-plan__part) { display: grid; grid-template-columns: minmax(0, 1fr); grid-template-rows: 1fr; }
:is(.ami-plan__row, .ami-plan__part) > div { min-width: 0; min-height: 0; }
:is(.ami-plan__row, .ami-plan__part)[data-late] { animation: ami-plan-open 300ms var(--ease); }
:is(.ami-plan__row, .ami-plan__part)[data-late] > div { animation: ami-plan-clip 300ms; }
:is(.ami-plan__row, .ami-plan__part)[data-gone] { grid-template-rows: 0fr; opacity: 0; pointer-events: none; animation: ami-plan-close 280ms var(--ease) calc(var(--out, 0) * 35ms) backwards; }
:is(.ami-plan__row, .ami-plan__part)[data-gone] > div { overflow: clip; }
@keyframes ami-plan-open { from { grid-template-rows: 0fr; padding-top: 0; opacity: 0; } }
@keyframes ami-plan-close { from { grid-template-rows: 1fr; opacity: 1; } }
@keyframes ami-plan-clip { from, to { overflow: clip; } }
.ami-plan .ami-mark[data-state="done"] [data-solid] + path { stroke-dasharray: 10; animation: ami-plan-check 420ms var(--ease) 120ms backwards; }
@keyframes ami-plan-check { from { stroke-dashoffset: 10; } }
.ami-plan li { position: relative; background: var(--surface); }
.ami-plan__line { display: flex; align-items: flex-start; gap: 10px; padding: 9px 12px 9px 16px; }
.ami-plan li + li { border-top: 1px solid var(--line); }
.ami-plan li[data-grabbed] { z-index: 1; background: var(--bg); box-shadow: 0 0 0 1px var(--strong); }
.ami-plan__spot { flex: none; display: grid; place-items: center; width: 20px; height: 20px; }
.ami-plan__num { display: grid; place-items: center; min-width: 20px; height: 20px; padding: 0 3px; border: 1px solid var(--line); border-radius: 10px; color: var(--muted); font-size: 12px; line-height: 1; }
.ami-plan__text { flex: 1; min-width: 0; }
.ami-plan__text > button { display: block; max-width: 100%; margin: -2px -5px; padding: 2px 5px; border: 0; border-radius: 4px; background: none; font-weight: 500; text-align: left; overflow-wrap: anywhere; cursor: text; }
.ami-plan__text { transition: color 240ms; }
.ami-plan__text > button:hover { background: var(--bg); }
.ami-plan__text > span { font-weight: 500; overflow-wrap: anywhere; }
.ami-plan:not([data-status="draft"]) li[data-status="pending"] .ami-plan__text { color: var(--muted); }
.ami-plan__text > input { display: block; width: calc(100% + 10px); margin: -3px -6px; padding: 2px 5px; border: 1px solid var(--accent); border-radius: 4px; background: var(--surface); font-weight: 500; }
.ami-plan__text > p { color: var(--muted); font-size: 13px; overflow-wrap: anywhere; }
.ami-plan__error { margin-top: 3px; color: var(--bad); }
.ami-plan__error .ami-btn { margin-top: 7px; color: var(--ink); }
.ami-plan__tool, .ami-plan__time { flex: none; color: var(--muted); font-size: 12px; line-height: 20px; white-space: nowrap; }
.ami-plan__tool { max-width: 34%; overflow: hidden; text-overflow: ellipsis; }
.ami-plan__time { color: var(--ink); }
.ami-plan__tools { display: flex; flex: none; margin: -4px -4px -4px -3px; }
.ami-plan__tools > * { display: grid; place-items: center; width: 26px; height: 28px; padding: 0; border: 0; border-radius: 4px; background: none; color: var(--muted); }
.ami-plan__tools > button { cursor: pointer; }
.ami-plan__tools > *:hover { background: var(--bg); color: var(--ink); }
.ami-plan__grip { cursor: grab; touch-action: none; }
.ami-plan li[data-grabbed] .ami-plan__grip { cursor: grabbing; }
.ami-plan__tools svg { width: 14px; height: 14px; fill: none; stroke: currentColor; stroke-width: 1.4; }
.ami-plan__add { display: flex; gap: 8px; min-height: 44px; padding: 6px 12px 6px 40px; border-top: 1px solid var(--line); }
.ami-plan__add input { flex: 1; min-width: 0; padding: 3px 6px; border: 0; border-radius: 4px; background: none; }
.ami-plan__add input::placeholder { color: var(--muted); opacity: 1; }
.ami-plan > footer { border-top: 1px solid var(--line); background: var(--bg); }
.ami-plan > footer > div { display: flex; justify-content: flex-end; align-items: center; gap: 8px; min-height: 48px; padding: 8px 12px 8px 16px; }
.ami-plan > footer > div > span { flex: 1; color: var(--muted); }
@container (max-width: 380px) { .ami-plan__tool { display: none; } }
@media (pointer: coarse) { .ami-plan__tools > * { width: 38px; height: 38px; } }
`;
