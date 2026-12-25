"use client";

import * as React from "react";

/*
 * Card: header, content and footer for one thing on a page. Interactive cards are one click
 * target through the link or button in the title. Self-contained; MIT, amami-ui.
 */

export type CardProps = React.ComponentProps<"div"> & {
  as?: "div" | "section" | "article" | "li";
  /** The link or button in the title covers the whole card; other controls stay their own targets */
  interactive?: boolean;
  /** Shown as picked. Say it too: aria-pressed or aria-current on the title's button or link */
  selected?: boolean;
};

export type CardHeaderProps = Omit<React.ComponentProps<"div">, "title"> & {
  /** A link or button here makes an interactive card clickable */
  title?: React.ReactNode;
  description?: React.ReactNode;
  icon?: React.ReactNode;
  /** At the end of the title line: an icon button, a menu, a badge */
  action?: React.ReactNode;
  titleAs?: "h2" | "h3" | "h4" | "p";
};

/* amami:shared core */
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
/* amami:end */

export function Card({ as = "div", interactive, selected, className, ...props }: CardProps) {
  // The props of these four elements are the same; only the ref's type differs
  const Tag = as as "div";
  return (
    <>
      <Base />
      <style href="ami-box-1" precedence="ami">{css}</style>
      <Tag {...props} className={cx("ami ami-box", className)} data-interactive={interactive || undefined} data-selected={selected || undefined} />
    </>
  );
}

export function CardHeader({ title, description, icon, action, titleAs: Title = "h3", children, className, ...props }: CardHeaderProps) {
  return (
    <div {...props} className={cx("ami-box__head", className)}>
      {icon && <span className="ami-box__icon">{icon}</span>}
      <div className="ami-box__text">
        {title && <Title className="ami-box__title">{title}</Title>}
        {description && <div className="ami-box__about">{description}</div>}
        {children && <div className="ami-box__more">{children}</div>}
      </div>
      {action && <div className="ami-box__action">{action}</div>}
    </div>
  );
}

export function CardContent({ className, ...props }: React.ComponentProps<"div">) {
  return <div {...props} className={cx("ami-box__body", className)} />;
}

export function CardFooter({ className, ...props }: React.ComponentProps<"div">) {
  return <div {...props} className={cx("ami-box__foot", className)} />;
}

const css = `
.ami-box { position: relative; isolation: isolate; display: flex; flex-direction: column; width: 100%; min-width: 0; border: 1px solid var(--line); border-radius: 12px; background: var(--surface); overflow-wrap: anywhere; transition: border-color 160ms, background-color 160ms; }
.ami-box__head { display: flex; align-items: flex-start; gap: 12px; padding: 16px; }
.ami-box__icon { display: flex; flex: none; align-items: center; min-height: 24px; color: var(--muted); }
.ami-box__text { flex: 1; min-width: 0; }
.ami-box .ami-box__title { margin: 0; padding: 2px 0; font-size: 14px; font-weight: 600; line-height: 20px; letter-spacing: -0.02em; }
.ami-box__about { color: var(--muted); }
.ami-box__more { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 10px; }
/* As tall as the title line, so a taller control is centred on it without moving it */
.ami-box__action { display: flex; flex: none; align-items: center; gap: 4px; height: 24px; }
.ami-box__body { padding: 0 16px 16px; color: var(--body); }
.ami-box__body:first-child { padding-top: 16px; }
.ami-box__foot { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; min-height: 48px; margin-top: auto; padding: 7px 16px; border-top: 1px solid var(--line); border-radius: 0 0 11px 11px; background: var(--bg); color: var(--muted); font-size: 12px; }
.ami-box__title > :is(a, button) { margin: 0; padding: 0; border: 0; background: none; color: inherit; font: inherit; letter-spacing: inherit; text-align: start; text-decoration: none; cursor: pointer; }
.ami-box__title > a:hover { text-decoration: underline; text-underline-offset: 3px; }
.ami-box[data-selected] { border-color: var(--strong); background: var(--fill); }
.ami-box[data-selected] > .ami-box__foot { border-color: var(--strong); background: none; }
.ami-box[data-interactive] .ami-box__title > :is(a, button) { text-decoration: none; }
.ami-box[data-interactive] .ami-box__title > :is(a, button)::after { content: ""; position: absolute; inset: -1px; border-radius: 12px; }
.ami-box[data-interactive] .ami-box__title > :is(a, button):focus-visible { outline: none; }
.ami-box[data-interactive] .ami-box__title > :is(a, button):focus-visible::after { outline: 2px solid var(--accent); outline-offset: 2px; }
:where(.ami-box[data-interactive]) :where(a, button, input, select, textarea, label, summary):where(:not(.ami-box__title > *)) { position: relative; z-index: 1; }
@media (hover: hover) { .ami-box[data-interactive]:hover { border-color: var(--strong); } .ami-box[data-interactive][data-selected]:hover { border-color: var(--muted); } }
.ami-box[data-interactive]:has(.ami-box__title > :is(a, button):active) { background: var(--fill); }
@media (forced-colors: active) { .ami-box[data-selected] { border-color: Highlight; } }
@media (prefers-reduced-motion: reduce) { .ami-box { transition: none; } }
`;
