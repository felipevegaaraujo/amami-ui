"use client";

import * as React from "react";

/*
 * Button: a native button in four kinds and three sizes. While it loads it keeps its label and its
 * focus, and when its label changes the width follows. Self-contained; MIT, amami-ui.
 */

export type ButtonVariant = "primary" | "secondary" | "ghost" | "destructive";
export type ButtonSize = "sm" | "md" | "lg";
export type ButtonProps = React.ComponentProps<"button"> & {
  variant?: ButtonVariant;
  size?: ButtonSize;
  /** Shows a spinner in place of the left icon and ignores clicks; the button stays focusable */
  loading?: boolean;
  /** Before the label. Without children the button is square and needs an `aria-label` */
  icon?: React.ReactNode;
  iconRight?: React.ReactNode;
};

/* amami:shared core motion */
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
/* amami:end */

const KINDS = { primary: "primary", secondary: undefined, ghost: "quiet", destructive: "danger" };

/** The words in a label, to notice when they change. */
const textOf = (node: React.ReactNode): string =>
  Array.isArray(node) ? node.map(textOf).join("")
    : React.isValidElement<{ children?: React.ReactNode }>(node) ? textOf(node.props.children)
      : typeof node === "string" || typeof node === "number" ? `${node}` : "";

/** Glides the button to its new width and brings changed [data-part]s out of a blur. Never on first render. */
function useSwap(button: React.RefObject<HTMLElement | null>) {
  const last = React.useRef<{ width: number; parts: Record<string, string> } | null>(null);
  const glide = React.useRef<Animation | null>(null);
  React.useLayoutEffect(() => {
    const el = button.current;
    if (!el) return;
    const before = last.current;
    const nodes = [...el.querySelectorAll<HTMLElement>(":scope > [data-part]")];
    const parts = Object.fromEntries(nodes.map((n) => [n.dataset.part!, n.dataset.now ?? ""]));
    const changed = nodes.filter((n) => before?.parts[n.dataset.part!] !== n.dataset.now);
    const gliding = glide.current?.playState === "running";
    if (before && !changed.length && nodes.length === Object.keys(before.parts).length) {
      if (!gliding) before.width = el.offsetWidth;
      return;
    }
    const from = gliding ? el.offsetWidth : before?.width;
    glide.current?.cancel();
    const width = el.offsetWidth;
    last.current = { width, parts };
    const still = !window.matchMedia || window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (from === undefined || still || !el.animate) return;
    const timing = { duration: 280, easing: "cubic-bezier(0.2, 0.8, 0.2, 1)" };
    if (Math.abs(from - width) > 1) {
      glide.current = el.animate([{ width: `${from}px`, overflow: "clip" }, { width: `${width}px`, overflow: "clip" }], timing);
    }
    for (const n of changed) n.animate([{ opacity: 0, filter: "blur(4px)" }, { opacity: 1, filter: "blur(0)" }], timing);
  });
}

export function Button({ variant = "primary", size = "md", loading = false, icon, iconRight, className, children, onClick, ref, ...rest }: ButtonProps) {
  const button = React.useRef<HTMLButtonElement>(null);
  React.useImperativeHandle(ref, () => button.current!);
  useSwap(button);
  const words = textOf(children);
  const bare = children === undefined || children === null || children === false || children === "";

  return (
    <button
      {...rest} ref={button} className={cx("ami ami-btn ami-button", className)} data-kind={KINDS[variant]} data-size={size} data-square={bare || undefined}
      aria-busy={loading || rest["aria-busy"]}
      onClick={(e) => {
        // Also stops a loading submit button from sending its form again
        if (loading) { e.preventDefault(); e.stopPropagation(); return; }
        onClick?.(e);
      }}
    >
      <Base />
      <MotionStyle />
      <style href="ami-button-1" precedence="ami">{css}</style>
      {(loading || icon) && (
        <span className="ami-button__icon" data-part="icon" data-now={`${loading} ${words}`} aria-hidden="true">
          {loading ? <svg className="ami-button__spin" viewBox="0 0 16 16"><circle cx="8" cy="8" r="6" /><path d="M8 2a6 6 0 0 1 6 6" /></svg> : icon}
        </span>
      )}
      {!bare && <span className={cx("ami-button__label", loading && "ami-shimmer")} data-part="label" data-now={words}>{children}</span>}
      {iconRight && <span className="ami-button__icon" aria-hidden="true">{iconRight}</span>}
    </button>
  );
}

const css = `
.ami-button { max-width: 100%; transition: background-color 120ms, border-color 120ms, transform 160ms var(--ease); }
.ami-button:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
.ami-button[data-size="sm"] { min-height: 28px; padding: 0 9px; gap: 5px; }
.ami-button[data-size="lg"] { min-height: 40px; padding: 0 16px; gap: 8px; }
.ami-button[data-square] { width: 32px; padding: 0; }
.ami-button[data-square][data-size="sm"] { width: 28px; }
.ami-button[data-square][data-size="lg"] { width: 40px; }
.ami-button[data-kind="danger"] { background: var(--bad); border-color: var(--bad); color: var(--surface); }
.ami-button[data-kind="danger"]:hover { background: color-mix(in srgb, var(--bad) 88%, var(--ink)); border-color: transparent; }
.ami-button:active:not(:disabled, [aria-disabled="true"], [aria-busy="true"]) { transform: scale(0.97); }
.ami-button[aria-busy="true"] { cursor: default; }
.ami-button__label { min-width: 0; overflow: hidden; text-overflow: ellipsis; }
.ami-button__icon { display: inline-flex; flex: none; }
.ami-button__icon > svg { width: 16px; height: 16px; }
.ami-button[data-size="sm"] .ami-button__icon > svg { width: 14px; height: 14px; }
.ami-button .ami-button__spin { fill: none; stroke: currentColor; stroke-width: 1.7; stroke-linecap: round; }
.ami-button__spin circle { opacity: 0.25; }
.ami-button__spin path { transform-origin: 8px 8px; animation: ami-button-turn 900ms linear infinite; }
@keyframes ami-button-turn { to { transform: rotate(360deg); } }
.ami-button:is(:disabled, [aria-disabled="true"]):not([data-kind]):hover { background: var(--surface); border-color: var(--line); }
.ami-button:is(:disabled, [aria-disabled="true"])[data-kind="quiet"]:hover { background: transparent; }
.ami-button:is(:disabled, [aria-disabled="true"])[data-kind="primary"]:hover { background: var(--ink); }
.ami-button:is(:disabled, [aria-disabled="true"])[data-kind="danger"]:hover { background: var(--bad); }
@media (pointer: coarse) {
  .ami-button, .ami-button[data-size] { min-height: 40px; }
  .ami-button[data-size="lg"] { min-height: 44px; }
  .ami-button[data-square][data-size] { width: 40px; }
}
`;
