"use client";

import * as React from "react";

/*
 * Setup Guide: a few groups of steps, where each step opens the next one and finished groups
 * fold away. Self-contained; MIT, amami-ui.
 */

export type SetupTask = { id: string; label: string; done?: boolean };
export type SetupGroup = { id: string; title: string; tasks: SetupTask[] };

export type SetupGuideProps = {
  groups: SetupGroup[];
  title?: string;
  onEdit?: () => void;
  onClose?: () => void;
  /** The ids of all finished tasks, in order */
  onChange?: (done: string[]) => void;
  className?: string;
};

/* amami:shared core motion seen roll panel icon */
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
/* amami:end */

const doneIn = (groups: SetupGroup[]) => groups.flatMap((g) => g.tasks.filter((t) => t.done).map((t) => t.id));

export function SetupGuide({ groups, title = "Setup guide", onEdit, onClose, onChange, className }: SetupGuideProps) {
  const id = React.useId();
  const root = React.useRef<HTMLElement>(null);
  const [done, setDone] = React.useState(() => doneIn(groups));
  const isDone = (g: SetupGroup, all = done) => g.tasks.every((t) => all.includes(t.id));
  const nextOf = (all: string[]) => groups.find((g) => !isDone(g, all))?.id ?? null;
  const [open, setOpen] = React.useState<string | null>(() => nextOf(doneIn(groups)));
  /** The group that was just finished stays a moment, so its line can be drawn */
  const [closing, setClosing] = React.useState<string | null>(null);
  const all = groups.flatMap((g) => g.tasks);
  const count = all.filter((t) => done.includes(t.id)).length;
  const percent = all.length ? Math.round((count / all.length) * 100) : 0;
  useSeen(root);

  // Follows the page when it marks tasks itself, such as a confirmed email
  const given = doneIn(groups).join("\n");
  const first = React.useRef(given);
  React.useEffect(() => {
    if (first.current === given) return;
    first.current = given;
    setDone(given ? given.split("\n") : []);
  }, [given]);
  const latest = React.useRef(() => {});
  React.useEffect(() => {
    latest.current = () => {
      const next = groups.find((g) => g.id === nextOf(done));
      const held = groups.find((g) => g.id === closing)?.tasks.some((t) => document.activeElement?.id === `${id}-${t.id}`);
      setClosing(null);
      setOpen(next?.id ?? null);
      // Focus goes on with the steps instead of folding away
      const to = next?.tasks.find((t) => !done.includes(t.id));
      if (held) requestAnimationFrame(() => (to ? document.getElementById(`${id}-${to.id}`) : root.current?.querySelector<HTMLElement>("h4 button"))?.focus());
    };
  });
  React.useEffect(() => {
    if (!closing) return;
    const timer = setTimeout(() => latest.current(), 750);
    return () => clearTimeout(timer);
  }, [closing]);

  const tick = (g: SetupGroup, t: SetupTask) => {
    const next = new Set(done);
    if (!next.delete(t.id)) next.add(t.id);
    const list = all.filter((x) => next.has(x.id)).map((x) => x.id);
    setDone(list);
    setClosing(isDone(g, list) ? g.id : null);
    onChange?.(list);
    // The next step is where people go on
    if (next.has(t.id)) {
      const after = g.tasks[g.tasks.indexOf(t) + 1];
      if (after && !next.has(after.id)) requestAnimationFrame(() => { if (document.activeElement?.id === `${id}-${t.id}`) document.getElementById(`${id}-${after.id}`)?.focus(); });
    }
  };

  return (
    <section ref={root} className={cx("ami ami-panel ami-setup", className)} aria-labelledby={`${id}-title`}>
      <Base />
      <PanelStyle />
      <MotionStyle />
      <style href="ami-setup-1" precedence="ami">{css}</style>
      <div className="ami-setup__top">
        <h3 id={`${id}-title`}>{title}</h3>
        {onEdit && <button type="button" className="ami-btn" data-kind="quiet" onClick={onEdit}>Edit</button>}
        {onClose && <button type="button" className="ami-btn" data-kind="quiet" aria-label={`Close ${title}`} onClick={onClose}><Icon name="x" /></button>}
      </div>
      <div className="ami-setup__bar">
        <div role="progressbar" aria-labelledby={`${id}-title`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent} aria-valuetext={`${percent}%, ${count} of ${all.length} done`}><i className="ami-grow-x" style={{ width: `${percent}%` }} /></div>
        <span aria-hidden="true"><Roll text={`${percent}%`} /></span>
      </div>
      {groups.length === 0 && <p>The first steps will be listed here.</p>}
      {groups.map((g, i) => {
        const over = g.tasks.length > 0 && isDone(g);
        const shown = open === g.id;
        const ready = g.tasks.filter((t) => done.includes(t.id)).length;
        return (
          <div key={g.id} className="ami-setup__group ami-in" data-over={over || undefined} style={{ "--i": i } as React.CSSProperties}>
            <h4>
              <button type="button" aria-expanded={shown} aria-controls={`${id}-g-${i}`} onClick={() => { setClosing(null); setOpen(shown ? null : g.id); }}>
                <span><span className="ami-setup__name">{g.title}</span></span>
                <small>{over ? <span className="ami-swap">Done</span> : <><Roll text={`${ready}`} /> of {g.tasks.length}</>}</small>
                <Icon name="down" size={14} />
              </button>
            </h4>
            <div id={`${id}-g-${i}`} className="ami-fold" data-open={shown || undefined} inert={!shown}>
              <ul>
                {g.tasks.map((t, n) => {
                  const finished = done.includes(t.id);
                  const free = finished || g.tasks.slice(0, n).every((x) => done.includes(x.id));
                  return (
                    <li key={t.id}>
                      <button id={`${id}-${t.id}`} type="button" aria-pressed={finished} disabled={!free} onClick={() => tick(g, t)}>
                        <i aria-hidden="true">{free ? <svg viewBox="0 0 16 16" width="12" height="12" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path pathLength={1} d="M3.5 8.5 6.5 11.5 12.5 5" /></svg> : n + 1}</i>
                        <span><span className="ami-setup__name">{t.label}</span></span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          </div>
        );
      })}
      <span className="ami-sr" aria-live="polite">{all.length > 0 && count === all.length ? "Everything is set up" : ""}</span>
    </section>
  );
}

const css = `
.ami-setup { max-width: 360px; }
.ami-setup__top { display: flex; align-items: center; gap: 4px; min-height: 48px; padding: 8px 8px 0 16px; }
.ami-setup__top h3 { flex: 1; min-width: 0; font-size: 14px; font-weight: 600; letter-spacing: -0.02em; overflow-wrap: anywhere; }
.ami-setup__top .ami-btn { padding: 0 8px; color: var(--body); }
.ami-setup__bar { display: flex; align-items: center; gap: 12px; padding: 2px 16px 14px; }
.ami-setup__bar [role="progressbar"] { flex: 1; height: 4px; border-radius: 2px; background: var(--fill); overflow: hidden; }
.ami-setup__bar [role="progressbar"] > i { display: block; height: 100%; border-radius: 2px; background: var(--ink); transition: width 500ms var(--ease); }
.ami-setup__bar > span { color: var(--muted); font-size: 12px; }
.ami-setup > p { padding: 0 16px 16px; color: var(--muted); }
.ami-setup__group { border-top: 1px solid var(--line); }
.ami-setup h4 { margin: 0; font-size: inherit; font-weight: inherit; }
.ami-setup h4 button { display: flex; align-items: center; gap: 10px; width: 100%; min-height: 44px; padding: 8px 16px; border: 0; background: none; font-weight: 500; text-align: left; cursor: pointer; }
.ami-setup button:focus-visible { border-radius: 8px; outline-offset: -2px; }
.ami-setup h4 button:hover { background: var(--bg); }
.ami-setup :is(h4 button, li button) > span { flex: 1; min-width: 0; overflow-wrap: anywhere; }
.ami-setup h4 small { flex: none; color: var(--muted); font-size: 12px; font-weight: 400; }
.ami-setup h4 svg { color: var(--muted); transition: transform 260ms var(--ease); }
.ami-setup h4 [aria-expanded="true"] svg { transform: rotate(180deg); }
.ami-setup__name { background: linear-gradient(currentColor 0 0) no-repeat 0 55% / 0% 1px; transition: background-size 420ms var(--ease), color 260ms; }
:is([data-over] h4, .ami-setup [aria-pressed="true"]) .ami-setup__name { background-size: 100% 1px; color: var(--muted); }
.ami-setup ul { padding: 0 8px; }
.ami-setup li:last-child { padding-bottom: 8px; }
.ami-setup li button { display: flex; align-items: center; gap: 10px; width: 100%; min-height: 36px; padding: 6px 8px; border: 0; border-radius: 8px; background: none; text-align: left; cursor: pointer; }
.ami-setup li button:hover { background: var(--fill); }
.ami-setup li button:disabled { background: none; color: var(--muted); cursor: default; }
.ami-setup li i { flex: none; display: grid; place-items: center; width: 20px; height: 20px; border: 1.5px solid var(--strong); border-radius: 50%; color: var(--surface); font-size: 12px; font-style: normal; transition: background-color 200ms, border-color 200ms; }
.ami-setup li button:disabled i { border: 1px solid var(--line); color: var(--muted); }
.ami-setup li path { stroke-dasharray: 1; stroke-dashoffset: 1; opacity: 0; transition: stroke-dashoffset 280ms var(--ease); }
.ami-setup [aria-pressed="true"] i { border-color: var(--ink); background: var(--ink); }
.ami-setup [aria-pressed="true"] path { stroke-dashoffset: 0; opacity: 1; }
@media (pointer: coarse) { .ami-setup li button { min-height: 44px; } }
`;
