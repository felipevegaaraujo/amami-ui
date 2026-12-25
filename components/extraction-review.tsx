"use client";

import * as React from "react";

/*
 * Extraction Review: what an agent pulled out of a document, next to the words it came from.
 * Mark a value wrong and it becomes a lesson. Self-contained; MIT, amami-ui.
 */

export type FieldOrigin = { source: string; logo?: React.ReactNode; call?: string; record?: string };
export type ReviewField = {
  id: string;
  label: string;
  type?: string;
  value: string;
  /** The words in the text it came from */
  quote?: string;
  /** Where it was looked up, for values that aren't in the text */
  from?: FieldOrigin;
};
export type ReviewDoc = {
  id: string;
  title: string;
  text: string;
  fields: ReviewField[];
  source?: { name: string; logo?: React.ReactNode };
  meta?: string;
  /** Names the tab */
  short?: string;
};
export type FailureCase = {
  id: string;
  field: string;
  source: string;
  wrong: string;
  right?: string;
  reason: string;
  lesson: string;
  logo?: React.ReactNode;
  /** How often the lesson kept the agent from the same mistake */
  avoided?: number;
};
export type FailureReason = { label: string; lesson: (field: string, source: string) => string };

export type ExtractionReviewProps = {
  docs: ReviewDoc[];
  model: { id: string; name: string; subtitle?: string };
  /** Failure cases saved before */
  cases?: FailureCase[];
  reasons?: FailureReason[];
  /** Return a promise to lock the form until it settles; a rejection keeps it open with what was typed */
  onSaveCase?: (failure: FailureCase, doc: ReviewDoc) => void | Promise<unknown>;
  initialDoc?: string;
  initialField?: string;
  className?: string;
};

/* amami:shared core mark panel act keep motion seen roll flip morph */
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

/** One action at a time. A handler that throws or rejects changes nothing, and `failed` keeps its key. */
function useAct() {
  const lock = React.useRef(false);
  const [busy, setBusy] = React.useState<string | null>(null);
  const [failed, setFailed] = React.useState<string | null>(null);
  const run = async (key: string, work: () => unknown, done?: () => void) => {
    if (lock.current) return;
    lock.current = true;
    setFailed(null);
    try {
      const result = work();
      if (result instanceof Promise) {
        setBusy(key);
        await result;
      }
      done?.();
    } catch {
      setFailed(key);
    } finally {
      lock.current = false;
      setBusy(null);
    }
  };
  return { busy, failed, run };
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

const REASONS: FailureReason[] = [
  { label: "Wrong record", lesson: (field, source) => `Check that the ${source} record belongs to this customer before taking ${field}.` },
  { label: "Out of date", lesson: (field, source) => `Take ${field} from the newest entry in ${source}.` },
  { label: "Misread", lesson: (field, source) => `Read ${field} again in ${source} and compare it with the words around it.` },
];

/** Cuts the text at every quote that can be found; a quote inside another is left to the first. */
function cut(text: string, fields: ReviewField[]) {
  const found = fields.flatMap((f) => {
    const at = f.quote ? text.indexOf(f.quote) : -1;
    return at < 0 ? [] : [{ id: f.id, at, end: at + f.quote!.length }];
  }).sort((a, b) => a.at - b.at || b.end - a.end);
  const out: { text: string; id?: string }[] = [];
  let last = 0;
  for (const f of found) {
    if (f.at < last) continue;
    if (f.at > last) out.push({ text: text.slice(last, f.at) });
    out.push({ text: text.slice(f.at, f.end), id: f.id });
    last = f.end;
  }
  if (last < text.length) out.push({ text: text.slice(last) });
  return out;
}

export function ExtractionReview({ docs, model, cases = [], reasons = REASONS, onSaveCase, initialDoc, initialField, className }: ExtractionReviewProps) {
  const id = React.useId();
  const root = React.useRef<HTMLElement>(null);
  const count = React.useRef(0);
  const work = React.useRef<HTMLDivElement>(null);
  const fields = React.useRef<HTMLUListElement>(null);
  const lessons = React.useRef<HTMLUListElement>(null);
  useSeen(root);
  useMorph(work);
  useFlip(fields);
  useMorph(lessons);
  useFlip(lessons);
  const [docId, setDocId] = React.useState(initialDoc ?? docs[0]?.id);
  const doc = docs.find((d) => d.id === docId) ?? docs[0];
  const [fieldId, setFieldId] = React.useState<string | null>(initialField ?? doc?.fields[0]?.id ?? null);
  const [form, setForm] = React.useState<{ right: string; reason: number } | null>(null);
  const [saved, setSaved] = React.useState<{ key: string; failure: FailureCase }[]>([]);
  const [said, setSaid] = React.useState("");
  const { busy, failed, run } = useAct();
  const field = doc?.fields.find((f) => f.id === fieldId);
  const off = busy !== null;

  const row = () => [...(root.current?.querySelectorAll<HTMLElement>("[data-field]") ?? [])].find((n) => n.dataset.field === fieldId);
  const keep = useKeepFocus(() => root.current?.querySelector<HTMLElement>("[data-wrong]") ?? row());

  const pickDoc = (next: ReviewDoc) => {
    if (off) return;
    setDocId(next.id);
    setFieldId(next.fields[0]?.id ?? null);
    setForm(null);
  };
  const origin = (f: ReviewField) => f.from?.source ?? doc.source?.name ?? "the text";
  const judged = (f: ReviewField) => saved.find((s) => s.key === `${doc.id}/${f.id}`)?.failure;
  const save = () => {
    const reason = form && reasons[form.reason];
    if (!field || !form || !reason) return;
    const failure: FailureCase = {
      id: `${doc.id}-${field.id}-${++count.current}`, field: field.label, source: origin(field), wrong: field.value,
      ...(form.right.trim() && { right: form.right.trim() }), reason: reason.label, lesson: reason.lesson(field.label, origin(field)), ...(field.from?.logo && { logo: field.from.logo }),
    };
    void run("save", () => onSaveCase?.(failure, doc), () => {
      setSaved((s) => [{ key: `${doc.id}/${field.id}`, failure }, ...s]);
      setForm(null);
      setSaid(`Saved: ${field.label} was wrong. ${failure.lesson}`);
    });
  };
  const known = [...saved.map((s) => s.failure).filter((f) => !cases.some((c) => c.id === f.id)), ...cases];

  const detail = (f: ReviewField) => {
    const failure = judged(f);
    return (
      <div className="ami-extract__detail" id={`${id}-detail`}>
        <dl>
          {f.from ? (
            <>
              <div><dt>Looked up in</dt><dd>{f.from.logo && <i aria-hidden="true">{f.from.logo}</i>}{f.from.source}</dd></div>
              {f.from.call && <div><dt>Call</dt><dd className="ami-mono">{f.from.call}</dd></div>}
              {f.from.record && <div><dt>Came back</dt><dd>{f.from.record}</dd></div>}
            </>
          ) : <div><dt>Read from</dt><dd>{f.quote ? `"${f.quote}"` : "No source given"}</dd></div>}
          {failure && <div><dt>Marked wrong</dt><dd>{failure.reason}{failure.right && `, should be ${failure.right}`}</dd></div>}
        </dl>
        {form ? (
          <form className="ami-in" style={{ "--i": 0 } as React.CSSProperties}
            onSubmit={(e) => { e.preventDefault(); save(); }}
            onKeyDown={(e) => { if (e.key === "Escape" && !off) { e.preventDefault(); setForm(null); } }}
          >
            <label>Right value, if you know it<input className="ami-input" autoFocus readOnly={off} value={form.right} onChange={(e) => setForm({ ...form, right: e.target.value })} /></label>
            <fieldset>
              <legend>What went wrong</legend>
              {reasons.map((r, i) => <label key={r.label}><input type="radio" name={`${id}-reason`} checked={form.reason === i} onChange={() => !off && setForm({ ...form, reason: i })} />{r.label}</label>)}
            </fieldset>
            {reasons[form.reason] && <p className="ami-extract__lesson"><b>It will learn</b>{reasons[form.reason].lesson(f.label, origin(f))}</p>}
            {failed === "save" && <p className="ami-extract__error" role="alert">That didn't save. What you entered is still here, so try again.</p>}
            <div>
              <button type="button" className="ami-btn" aria-keyshortcuts="Escape" aria-disabled={off} onClick={() => !off && setForm(null)}>Cancel</button>
              <button type="submit" className="ami-btn" data-kind="primary" aria-disabled={off || !reasons[form.reason]}>{off && <Mark state="running" />}Save the mistake</button>
            </div>
          </form>
        ) : !failure && <button type="button" className="ami-btn" data-wrong onClick={() => setForm({ right: "", reason: 0 })}>Mark as wrong</button>}
      </div>
    );
  };

  return (
    <section ref={root} className={cx("ami ami-panel ami-extract", className)} aria-label={`Review of ${model.name}`} {...keep}>
      <Base />
      <PanelStyle />
      <MotionStyle />
      <style href="ami-extract-2" precedence="ami">{css}</style>
      <header className="ami-head">
        <h3>{model.name}</h3>
        {model.subtitle && <span>{model.subtitle}</span>}
        {docs.length > 1 && (
          <ul className="ami-seg" aria-label="Documents" tabIndex={-1}>
            {docs.map((d) => <li key={d.id}><button type="button" aria-current={d === doc || undefined} onClick={() => pickDoc(d)}>{d.short ?? d.title}</button></li>)}
          </ul>
        )}
      </header>
      {doc ? (
        <div ref={work} className="ami-extract__work">
          <article key={doc.id} aria-label="Document" className="ami-extract__doc">
            <p className="ami-extract__meta">{doc.source && <span>{doc.source.logo && <i aria-hidden="true">{doc.source.logo}</i>}{doc.source.name}</span>}{doc.meta && <span>{doc.meta}</span>}</p>
            <h4>{doc.title}</h4>
            <p className="ami-extract__text">
              {cut(doc.text, doc.fields).map((p, i) => (p.id ? <mark key={i} style={{ "--i": doc.fields.findIndex((f) => f.id === p.id) } as React.CSSProperties} data-on={p.id === fieldId || undefined}>{p.text}</mark> : p.text))}
            </p>
          </article>
          <div className="ami-extract__fields">
            {doc.fields.length ? (
              <ul ref={fields} aria-label="Extracted fields">
                {doc.fields.map((f, i) => {
                  const on = f.id === fieldId;
                  const failure = judged(f);
                  return (
                    <li key={`${doc.id}/${f.id}`} data-flip={`${doc.id}/${f.id}`} style={{ "--i": i } as React.CSSProperties} data-on={on || undefined}>
                      <button type="button" data-field={f.id} aria-expanded={on} aria-controls={on ? `${id}-detail` : undefined} onClick={() => { if (!off) { setFieldId(on ? null : f.id); setForm(null); } }}>
                        <span className="ami-mono" title={f.type}>{f.label}</span>
                        <b data-wrong-value={failure ? "" : undefined}><span className="ami-extract__value">{f.value || "Empty"}</span></b>
                        <small key={failure ? "wrong" : "ok"} className={failure ? "ami-swap" : undefined}>{failure ? <><Mark state="failed" />Wrong</> : f.from ? f.from.source : f.quote ? "In the text" : "No source"}</small>
                      </button>
                      {on && detail(f)}
                    </li>
                  );
                })}
              </ul>
            ) : <p className="ami-extract__none">Nothing was found in this document.</p>}
          </div>
        </div>
      ) : <p className="ami-extract__none">Documents show up here once the agent has read them.</p>}
      {(known.length > 0 || doc) && (
        <div className="ami-extract__cases">
          <h4 id={`${id}-cases`}>Mistakes it learned from <span><Roll text={`${known.length}`} /></span></h4>
          {known.length ? (
            <ul ref={lessons} tabIndex={0} aria-labelledby={`${id}-cases`}>
              {known.map((c) => (
                <li key={c.id} data-flip={c.id} className={cases.includes(c) ? undefined : "ami-in"}>
                  <p><span className="ami-mono">{c.field}</span><del>{c.wrong}</del>{c.right && <b>{c.right}</b>}<small>{c.reason}</small></p>
                  <p>{c.lesson}</p>
                  {c.avoided !== undefined && <small>Avoided {c.avoided} {c.avoided === 1 ? "time" : "times"}</small>}
                </li>
              ))}
            </ul>
          ) : <p>Mark a value as wrong and the lesson lands here.</p>}
        </div>
      )}
      <span className="ami-sr" role="status">{said}</span>
    </section>
  );
}

const css = `
.ami-extract { container-type: inline-size; }
.ami-extract i { flex: none; display: inline-grid; place-items: center; width: 16px; height: 16px; font-style: normal; }
.ami-extract > header .ami-seg { max-width: 100%; margin-left: auto; overflow-x: auto; }
.ami-extract .ami-seg button[aria-current] { border-color: var(--line); background: var(--surface); color: var(--ink); }
.ami-extract__work { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1.1fr); }
.ami-extract article { padding: 16px 20px 20px 16px; background: var(--bg); }
.ami-extract__meta { display: flex; flex-wrap: wrap; gap: 0 12px; color: var(--muted); font-size: 12px; }
.ami-extract__meta span { display: inline-flex; align-items: center; gap: 5px; }
.ami-extract h4 { font-size: 14px; font-weight: 600; letter-spacing: -0.02em; overflow-wrap: anywhere; }
.ami-extract article h4 { margin: 3px 0 8px; font-size: 16px; }
.ami-extract__text { color: var(--body); line-height: 1.75; white-space: pre-wrap; overflow-wrap: anywhere; }
.ami-extract mark { padding: 1px 0; border-bottom: 1px solid var(--strong); background: none; color: var(--ink); transition: background-color 260ms; animation: ami-extract-mark 420ms calc(var(--i) * 160ms) backwards; }
.ami-extract mark[data-on] { border-bottom: 2px solid var(--accent); background: color-mix(in srgb, var(--accent) 12%, var(--surface)); }
.ami-extract__fields { min-width: 0; border-left: 1px solid var(--line); }
.ami-extract__fields > ul > li + li { border-top: 1px solid var(--line); }
.ami-extract__fields > ul > li:last-child { border-bottom: 1px solid var(--line); }
.ami-extract__fields > ul > li > button { display: grid; grid-template-columns: minmax(0, 0.8fr) minmax(0, 1fr) 84px; align-items: center; gap: 12px; width: 100%; min-height: 42px; padding: 6px 16px; border: 0; background: none; text-align: left; cursor: pointer; }
.ami-extract__fields > ul > li > button:hover { background: var(--bg); }
.ami-extract__fields > ul > li > button:focus-visible { outline-offset: -2px; border-radius: 6px; }
.ami-extract__fields > ul > li { position: relative; }
.ami-extract__fields > ul > li[data-on]::before { content: ""; position: absolute; inset: 0 auto 0 0; width: 2px; background: var(--accent); transform-origin: top; animation: ami-grow-y 320ms var(--ease) backwards; }
.ami-extract__value { position: relative; display: inline-block; max-width: 100%; }
.ami-extract__value::after { content: ""; position: absolute; inset: 2px 0; border-radius: 4px; background: var(--fill); opacity: 0; animation: ami-extract-fill 420ms calc(var(--i) * 160ms) backwards; }
[data-unseen] .ami-extract__value::after, [data-unseen] .ami-extract__text mark, [data-unseen].ami-extract mark { animation-play-state: paused; }
.ami-extract__fields button > .ami-mono { overflow: hidden; color: var(--muted); text-overflow: ellipsis; white-space: nowrap; }
.ami-extract__fields button > b { font-weight: 500; overflow-wrap: anywhere; }
.ami-extract [data-wrong-value], .ami-extract del { color: var(--muted); text-decoration: line-through; }
.ami-extract small { display: inline-flex; align-items: center; gap: 5px; color: var(--muted); font-size: 12px; }
.ami-extract__fields button > small { justify-content: flex-end; text-align: right; }
.ami-extract__detail { padding: 2px 16px 14px; animation: ami-extract-in 260ms; }
.ami-extract dl > div { display: grid; grid-template-columns: 96px minmax(0, 1fr); gap: 12px; padding: 2px 0; }
.ami-extract dt { color: var(--muted); }
.ami-extract dd { display: flex; align-items: center; gap: 6px; min-width: 0; overflow-wrap: anywhere; }
.ami-extract__detail > .ami-btn { margin-top: 10px; }
.ami-extract form { display: grid; gap: 12px; margin-top: 12px; padding-top: 12px; border-top: 1px solid var(--line); }
.ami-extract form > label { display: grid; gap: 5px; font-weight: 500; }
.ami-extract form > label input { font-weight: 400; }
.ami-extract fieldset { display: flex; flex-wrap: wrap; gap: 4px 16px; margin: 0; padding: 0; border: 0; }
.ami-extract legend { margin-bottom: 5px; padding: 0; font-weight: 500; }
.ami-extract fieldset label { display: inline-flex; align-items: center; gap: 7px; min-height: 24px; cursor: pointer; }
.ami-extract fieldset input { width: 15px; height: 15px; margin: 0; accent-color: var(--accent); }
.ami-extract__lesson { color: var(--body); overflow-wrap: anywhere; }
.ami-extract__lesson b { display: block; color: var(--ink); font-weight: 500; }
.ami-extract__error { color: var(--bad); }
.ami-extract form > div { display: flex; flex-wrap: wrap; justify-content: flex-end; gap: 8px; }
.ami-extract__none { padding: 18px 16px; color: var(--muted); }
.ami-extract__cases { padding: 13px 16px 14px; border-top: 1px solid var(--line); }
.ami-extract__cases h4 { font-weight: 500; }
.ami-extract__cases h4 > span { margin-left: 3px; color: var(--muted); font-weight: 400; }
.ami-extract__cases > p { color: var(--muted); }
.ami-extract__cases ul { max-height: 190px; margin-top: 4px; overflow-y: auto; }
.ami-extract__cases li { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 0 14px; padding: 7px 0; }
.ami-extract__cases li + li { border-top: 1px solid var(--line); }
.ami-extract__cases li p { grid-column: 1; overflow-wrap: anywhere; }
.ami-extract__cases li p:first-child { display: flex; flex-wrap: wrap; gap: 0 10px; }
.ami-extract__cases li b { font-weight: 500; }
.ami-extract__cases li p:nth-child(2) { color: var(--body); }
.ami-extract__cases li > small { grid-area: 1 / 2; }
@keyframes ami-extract-in { from { opacity: 0; } }
@keyframes ami-extract-fill { 0%, 30% { opacity: 1; } }
@keyframes ami-extract-mark { from { border-bottom-color: transparent; background: color-mix(in srgb, var(--accent) 12%, transparent); } }
@container (max-width: 680px) {
  .ami-extract__work { grid-template-columns: minmax(0, 1fr); }
  .ami-extract article { padding: 14px 16px 16px; border-bottom: 1px solid var(--line); }
  .ami-extract__fields { border-left: 0; }
}
@container (max-width: 400px) {
  .ami-extract__fields > ul > li > button { grid-template-columns: minmax(0, 1fr) auto; gap: 0 12px; }
  .ami-extract__fields button > b { grid-area: 2 / 1; }
  .ami-extract dl > div { grid-template-columns: 84px minmax(0, 1fr); }
  .ami-extract__cases li { grid-template-columns: minmax(0, 1fr); }
  .ami-extract__cases li > small { grid-area: auto; }
}
`;
