"use client";

import * as React from "react";

/*
 * Reaction Bar: like, comment, repost and share with their counts, under a post or a comment.
 * Self-contained; MIT, amami-ui.
 */

export type ReactionKey = "like" | "comment" | "repost" | "share";
export type Reaction = { count: number; active?: boolean };
export type ReactionBarProps = {
  /** Starting counts; a press shows at once, and new numbers from here replace it */
  reactions: Partial<Record<ReactionKey, Reaction>>;
  /** Gets the new count and state */
  onReact?: (key: ReactionKey, state: { count: number; active: boolean }) => void;
  actions?: ReactionKey[];
} & Omit<React.ComponentPropsWithRef<"div">, "children">;

/* amami:shared core count roll */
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

/** 950, 12.4k, 1.2M */
function formatCount(n: number) {
  const safe = Number.isFinite(n) ? n : 0;
  const size = Math.abs(safe);
  if (size < 1000) return `${Math.round(safe)}`;
  const [by, unit] = size < 999_500 ? [1000, "k"] : size < 999_500_000 ? [1e6, "M"] : [1e9, "B"];
  const value = safe / by;
  return `${Math.abs(value) < 99.95 ? +value.toFixed(1) : Math.round(value)}${unit}`;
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

const ALL: ReactionKey[] = ["like", "comment", "repost", "share"];
const KINDS: Record<ReactionKey, { name: string; path: string; open?: boolean }> = {
  like: { name: "Like", path: "M8 13.4 3.1 8.6a3.1 3.1 0 0 1 4.4-4.4l.5.5.5-.5a3.1 3.1 0 0 1 4.4 4.4z" },
  comment: { name: "Comment", path: "M4.2 3h7.6A1.7 1.7 0 0 1 13.5 4.7v4.6a1.7 1.7 0 0 1-1.7 1.7H7.6L4.6 13.4V11h-.4a1.7 1.7 0 0 1-1.7-1.7V4.7A1.7 1.7 0 0 1 4.2 3z" },
  repost: { name: "Repost", path: "M5 2.5 2.8 4.7 5 6.9M2.8 4.7h7.4A2 2 0 0 1 12.2 6.7V8M11 13.5l2.2-2.2L11 9.1M13.2 11.3H5.8a2 2 0 0 1-2-2V8", open: true },
  share: { name: "Share", path: "M8 10V2.5M5 5.3l3-2.8 3 2.8M3.5 8.5v4.7h9V8.5", open: true },
};

/** Glides the element from its old width to its new one when its content changes. */
function useWidthGlide(ref: React.RefObject<HTMLElement | null>, ms = 320) {
  const last = React.useRef<number | null>(null);
  const running = React.useRef<Animation | null>(null);
  React.useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const from = running.current?.playState === "running" ? el.getBoundingClientRect().width : last.current;
    running.current?.cancel();
    const to = el.getBoundingClientRect().width;
    last.current = to;
    if (from === null || Math.abs(from - to) < 1 || !el.animate || !window.matchMedia || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    running.current = el.animate([{ width: `${from}px` }, { width: `${to}px` }], { duration: ms, easing: "cubic-bezier(0.2, 0.8, 0.2, 1)" });
  });
}

function Count({ value }: { value: number }) {
  const ref = React.useRef<HTMLSpanElement>(null);
  useWidthGlide(ref);
  return <span ref={ref} className="ami-react__count"><Roll text={formatCount(value)} /></span>;
}

export function ReactionBar({ reactions, onReact, actions = ALL, className, ...rest }: ReactionBarProps) {
  // A press holds until the props bring other numbers than the ones it was made on
  const [made, setMade] = React.useState<Partial<Record<ReactionKey, { count: number; active: boolean; on: string }>>>({});
  const toggle = (key: ReactionKey, now: { count: number; active: boolean }, on: string) => {
    const next = { count: Math.max(0, now.count + (now.active ? -1 : 1)), active: !now.active };
    setMade((m) => ({ ...m, [key]: { ...next, on } }));
    onReact?.(key, next);
  };
  return (
    <div role="group" aria-label="Reactions" {...rest} className={cx("ami ami-react", className)}>
      <Base />
      <style href="ami-react-1" precedence="ami">{css}</style>
      {actions.filter((key, i) => KINDS[key] && actions.indexOf(key) === i).map((key) => {
        const given = { count: Math.max(0, reactions[key]?.count ?? 0) || 0, active: !!reactions[key]?.active };
        const on = `${given.count} ${given.active}`;
        const own = made[key]?.on === on ? made[key] : undefined;
        const now = own ?? given;
        const { name, path, open } = KINDS[key];
        return (
          <button key={key} type="button" className="ami-btn" data-kind="quiet" aria-pressed={now.active} aria-label={`${name}, ${formatCount(now.count)}`} title={name} onClick={() => toggle(key, now, on)}>
            <svg key={`${now.active}`} data-pop={own ? "" : undefined} data-open={open} width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d={path} /></svg>
            <Count value={now.count} />
          </button>
        );
      })}
    </div>
  );
}

const css = `
.ami-react { display: inline-flex; flex-wrap: wrap; gap: 2px; max-width: 100%; padding: 2px; border: 1px solid var(--line); border-radius: 8px; background: var(--surface); }
.ami-react > .ami-btn { gap: 7px; min-height: 30px; padding: 0 9px; color: var(--muted); font-weight: 400; transition: background-color 120ms, color 160ms; }
.ami-react > .ami-btn:hover { color: var(--ink); }
.ami-react > .ami-btn:active svg { transform: scale(0.82); }
.ami-react > .ami-btn[aria-pressed="true"] { color: var(--ink); font-weight: 500; }
.ami-react svg { flex: none; fill: transparent; stroke: currentColor; stroke-width: 1.4; stroke-linecap: round; stroke-linejoin: round; transition: transform 120ms; }
.ami-react [aria-pressed="true"] svg:not([data-open]) { fill: currentColor; }
.ami-react [aria-pressed="true"] svg[data-open] { stroke-width: 2.1; }
.ami-react svg[data-pop] { animation: ami-react-back 220ms var(--ease); }
.ami-react [aria-pressed="true"] svg[data-pop] { animation: ami-react-pop 460ms var(--ease); }
@keyframes ami-react-pop { from { fill: transparent; transform: scale(0.55); } 45% { transform: scale(1.28); } 70% { transform: scale(0.94); } }
@keyframes ami-react-back { from { transform: scale(0.75); } }
.ami-react__count { display: block; overflow: clip; text-align: left; white-space: nowrap; }
@media (pointer: coarse) { .ami-react > .ami-btn { min-height: 40px; } }
`;
