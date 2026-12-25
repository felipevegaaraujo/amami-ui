"use client";

import * as React from "react";

/*
 * Computer Use: watch an agent work in a browser. Its pointer glides over the page you pass in,
 * the current step runs below, and you can take the screen. Self-contained; MIT, amami-ui.
 */

export type UseStep = {
  id: string;
  label: string;
  detail?: string;
  kind?: "open" | "click" | "type" | "select" | "scroll" | "wait" | "check";
};

export type ComputerUseProps = {
  agent?: { id?: string; name: string; color?: string };
  model?: { name: string; logo?: React.ReactNode };
  url?: string;
  steps: UseStep[];
  /** Index of the step running now; steps.length when all are done */
  current: number;
  status?: "running" | "done" | "failed";
  /** In percent of the page; a new `click` number presses it in */
  cursor?: { x: number; y: number; click?: number };
  control?: "agent" | "you";
  onTakeOver?: () => void;
  onHandBack?: () => void;
  /** The page: a screenshot or your own markup */
  children?: React.ReactNode;
  title?: string;
  className?: string;
};

/* amami:shared core mark panel icon face motion roll seen */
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

const KIND: Record<NonNullable<UseStep["kind"]>, keyof typeof ICONS> = { open: "open", click: "check", type: "edit", select: "down", scroll: "sort", wait: "clock", check: "search" };
const inside = (n: number) => Math.min(100, Math.max(0, Number.isFinite(n) ? n : 0));

export function ComputerUse({
  agent = { name: "Browser agent" }, model, url, steps, current, status = "running", cursor, control = "agent", onTakeOver, onHandBack, children, title = "Computer use", className,
}: ComputerUseProps) {
  const root = React.useRef<HTMLElement>(null);
  useSeen(root);
  const list = steps.filter((s, i) => steps.findIndex((o) => o.id === s.id) === i);
  const at = Math.min(list.length, Math.max(0, Math.floor(Number.isFinite(current) ? current : 0)));
  const done = status === "done" || (status === "running" && list.length > 0 && at === list.length);
  const failed = status === "failed";
  const yours = control === "you" && !done && !failed;
  const live = !done && !failed && !yours && list.length > 0;
  const step = list[Math.min(at, list.length - 1)];
  const [mark, word]: [MarkState, string] = done ? ["done", "Done"] : failed ? ["failed", "Stopped"] : yours ? ["waiting", "You're in control"] : live ? ["running", "Working"] : ["queued", "Not started"];
  const line = done ? { label: `Finished ${list.length} ${list.length === 1 ? "step" : "steps"}`, detail: "" } : step ?? { label: "The agent's steps show up here.", detail: "" };
  const x = inside(cursor?.x ?? 0);
  const y = inside(cursor?.y ?? 0);
  const button = yours ? onHandBack && { text: "Hand back", act: onHandBack } : !done && !failed && list.length > 0 && onTakeOver && { text: "Take over", act: onTakeOver };

  return (
    <section ref={root} className={cx("ami ami-panel ami-cuse", className)} aria-label={title} data-live={live || undefined}>
      <Base />
      <PanelStyle />
      <MotionStyle />
      <style href="ami-cuse-1" precedence="ami">{css}</style>
      <header className="ami-head">
        <span className="ami-cuse__agent"><Face name={agent.name} /><b title={agent.name}>{agent.name}</b></span>
        {model && <span className="ami-cuse__model" title={model.name}>{model.logo && <span aria-hidden="true">{model.logo}</span>}<span>{model.name}</span></span>}
        <span className="ami-head__end ami-cuse__state" role="status"><Mark state={mark} /><span key={word} className="ami-swap">{word}</span></span>
      </header>
      <div className="ami-cuse__window">
        <div className="ami-cuse__bar">
          <span className="ami-cuse__dots" aria-hidden="true"><i /><i /><i /></span>
          <span className="ami-cuse__url" title={url}><Icon name="lock" size={12} /><span>{url || "No page yet"}</span></span>
        </div>
        <div className="ami-cuse__page" data-yours={yours || undefined}>
          <div className="ami-cuse__content">{children ?? <p>The page shows up here once the agent opens it.</p>}</div>
          {cursor && (
            <div className="ami-cuse__cursor" aria-hidden="true" data-gone={done || failed || undefined} style={{ left: `${x}%`, top: `${y}%` }}>
              {!!cursor.click && <i key={`r${cursor.click}`} />}
              <svg key={cursor.click ?? 0} data-press={!!cursor.click || undefined} viewBox="0 0 18 20" width="18" height="20" style={{ fill: agent.color ?? "var(--ink)" }}><path d="M2 2v13.2l3.7-3.3 2.4 5.4 2.6-1.1-2.4-5.3h5z" /></svg>
              <span data-left={x > 62 || undefined} data-up={y > 84 || undefined}>{agent.name}</span>
            </div>
          )}
        </div>
      </div>
      <footer>
        <div key={done ? "done" : `${step?.id}`} className="ami-cuse__step ami-cuse__slide" aria-hidden="true" data-failed={failed || undefined}>
          <Icon name={done ? "check" : failed ? "x" : yours ? "pause" : KIND[step?.kind ?? "click"] ?? "check"} size={16} />
          <b className={live ? "ami-shimmer" : undefined} title={line.label}>{line.label}</b>
          {line.detail && <span title={line.detail}>{line.detail}</span>}
        </div>
        {list.length > 0 && <span className="ami-cuse__count"><Roll text={`${Math.min(at + (done ? 0 : 1), list.length)}`} /> of {list.length}</span>}
        {button && <button type="button" className="ami-btn" onClick={button.act}>{button.text}</button>}
      </footer>
      <ol className="ami-sr" aria-label="Steps">
        {list.map((s, i) => (
          <li key={s.id} aria-current={i === at && !done ? "step" : undefined}>
            {s.label}{s.detail && `, ${s.detail}`}, {done || i < at ? "done" : i > at ? "not started" : failed ? "stopped" : yours ? "paused" : "in progress"}
          </li>
        ))}
      </ol>
    </section>
  );
}

const css = `
.ami-cuse { container-type: inline-size; max-width: 760px; }
.ami-cuse .ami-head { flex-wrap: nowrap; }
.ami-cuse__agent { display: flex; align-items: center; gap: 9px; min-width: 0; }
.ami-cuse .ami-cuse__agent { color: var(--ink); }
.ami-cuse__agent b { overflow: hidden; font-weight: 600; letter-spacing: -0.02em; text-overflow: ellipsis; white-space: nowrap; }
.ami-cuse[data-live] .ami-face { animation: ami-cuse-pulse 1.6s ease-in-out infinite alternate; }
.ami-cuse__model { display: flex; align-items: center; gap: 6px; min-width: 0; }
.ami-cuse__model > span:last-child { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ami-cuse__model > [aria-hidden] { display: grid; width: 14px; height: 14px; }
.ami-cuse .ami-cuse__state { flex: none; flex-wrap: nowrap; gap: 6px; padding-right: 6px; color: var(--ink); white-space: nowrap; }
.ami-cuse__window { padding: 12px; background: var(--bg); }
.ami-cuse__bar { display: flex; align-items: center; gap: 12px; height: 36px; padding: 0 12px; border: 1px solid var(--line); border-bottom: 0; border-radius: 8px 8px 0 0; background: var(--surface); }
.ami-cuse__dots { display: flex; gap: 5px; }
.ami-cuse__dots i { width: 8px; height: 8px; border: 1px solid var(--strong); border-radius: 50%; }
.ami-cuse__url { display: flex; align-items: center; justify-content: center; gap: 6px; flex: 1; min-width: 0; color: var(--muted); font-size: 12px; }
.ami-cuse__url > span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ami-cuse__page { position: relative; aspect-ratio: 2 / 1; border: 1px solid var(--line); border-radius: 0 0 8px 8px; background: var(--surface); overflow: hidden; transition: border-color 200ms; }
.ami-cuse__page[data-yours] { border-color: var(--warn); }
.ami-cuse__content { position: absolute; inset: 0; overflow: hidden; }
.ami-cuse__content > img { display: block; width: 100%; height: 100%; object-fit: cover; object-position: top; }
.ami-cuse__content > p:only-child { display: grid; place-items: center; height: 100%; padding: 16px; color: var(--muted); text-align: center; }
.ami-cuse__cursor { --glide: 720ms cubic-bezier(0.4, 0, 0.1, 1); position: absolute; z-index: 2; width: 0; height: 0; pointer-events: none; transition: left var(--glide), top var(--glide), opacity 300ms; }
.ami-cuse__cursor[data-gone] { opacity: 0; }
.ami-cuse__page[data-yours] .ami-cuse__cursor { opacity: 0.45; }
.ami-cuse__cursor svg { position: absolute; top: -2px; left: -2px; stroke: var(--surface); stroke-width: 1.3; stroke-linejoin: round; transform-origin: 2px 2px; }
.ami-cuse__cursor svg[data-press] { animation: ami-cuse-press 340ms ease-out; }
.ami-cuse__cursor > i { position: absolute; top: -14px; left: -14px; width: 28px; height: 28px; border: 2px solid var(--accent); border-radius: 50%; opacity: 0; animation: ami-cuse-ring 520ms ease-out; }
.ami-cuse__cursor > span { position: absolute; top: 16px; left: 13px; width: max-content; max-width: 140px; padding: 2px 7px; border-radius: 5px; background: var(--ink); color: var(--surface); font-size: 12px; font-weight: 500; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ami-cuse__cursor > span[data-left] { left: auto; right: calc(100% + 1px); }
.ami-cuse__cursor > span[data-up] { top: -24px; }
.ami-cuse footer { display: flex; align-items: center; gap: 12px; min-height: 52px; padding: 9px 10px 9px 16px; border-top: 1px solid var(--line); }
.ami-cuse__step { display: flex; flex: 1; align-items: center; gap: 8px; min-width: 0; }
.ami-cuse__step .ami-icon { color: var(--muted); }
.ami-cuse__step[data-failed] .ami-icon { color: var(--bad); }
.ami-cuse__step b { flex: none; max-width: 100%; font-weight: 500; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ami-cuse__step > span { min-width: 0; color: var(--muted); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ami-cuse__slide { animation: ami-cuse-slide 320ms var(--ease) backwards; }
.ami-cuse__count { flex: none; color: var(--muted); font-size: 12px; }
.ami-cuse__count:last-child { padding-right: 6px; }
@keyframes ami-cuse-slide { from { opacity: 0; transform: translateY(10px); } }
@keyframes ami-cuse-press { 40% { transform: scale(0.78); } }
@keyframes ami-cuse-ring { from { opacity: 0.9; transform: scale(0.2); } to { opacity: 0; transform: none; } }
@keyframes ami-cuse-pulse { to { border-color: var(--accent); } }
@container (max-width: 420px) {
  .ami-cuse__page { aspect-ratio: 16 / 10; }
  .ami-cuse__dots i:not(:first-child), .ami-cuse__step > span, .ami-cuse__model { display: none; }
  .ami-cuse__step b { flex: 0 1 auto; }
  .ami-cuse footer { flex-wrap: wrap; justify-content: space-between; }
  .ami-cuse__step { flex-basis: 100%; }
  .ami-cuse__window { padding: 8px; }
}
`;
