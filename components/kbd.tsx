"use client";

import * as React from "react";

/*
 * Kbd: one key or a combo in one chip. "mod" is Command on a Mac and Ctrl elsewhere.
 * It takes the colour of the text around it. Self-contained; MIT, amami-ui.
 */

export type KbdProps = React.ComponentProps<"kbd"> & {
  /** A key or a combo: mod, cmd, ctrl, alt, shift, enter, esc, up and so on; others show as they are */
  keys?: string | string[];
  size?: "sm" | "md";
  /** Found out from the browser when left out */
  platform?: "mac" | "other";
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

// name: [on a Mac, elsewhere, spoken on a Mac, spoken elsewhere]
const KEYS: Record<string, [string, string, string, string?]> = {
  mod: ["⌘", "Ctrl", "Command", "Control"], cmd: ["⌘", "Win", "Command", "Windows"], ctrl: ["⌃", "Ctrl", "Control"],
  alt: ["⌥", "Alt", "Option", "Alt"], shift: ["⇧", "Shift", "Shift"], enter: ["↵", "Enter", "Return", "Enter"],
  esc: ["Esc", "Esc", "Escape"], tab: ["⇥", "Tab", "Tab"], space: ["Space", "Space", "Space"],
  backspace: ["⌫", "Backspace", "Delete", "Backspace"], delete: ["⌦", "Del", "Forward delete", "Delete"],
  up: ["↑", "↑", "Up arrow"], down: ["↓", "↓", "Down arrow"], left: ["←", "←", "Left arrow"], right: ["→", "→", "Right arrow"],
  pageup: ["⇞", "PgUp", "Page up"], pagedown: ["⇟", "PgDn", "Page down"], home: ["↖", "Home", "Home"], end: ["↘", "End", "End"],
};
// Screen readers often skip these
const SPOKEN: Record<string, string> = {
  ".": "Period", ",": "Comma", "/": "Slash", "\\": "Backslash", ";": "Semicolon", "'": "Quote", "`": "Backquote",
  "[": "Left bracket", "]": "Right bracket", "-": "Minus", "=": "Equals", "+": "Plus", "?": "Question mark",
};

const isMac = () => /mac|iphone|ipad/i.test(navigator.platform || navigator.userAgent);
const never = () => () => {};

export function Kbd({ keys, children, size = "sm", platform, className, ...props }: KbdProps) {
  const here = React.useSyncExternalStore(never, isMac, () => false);
  const mac = platform ? platform === "mac" : here;
  const list = (keys === undefined ? [] : Array.isArray(keys) ? keys : [keys]).filter(Boolean);
  if (!list.length && (children === undefined || children === null || children === false || children === "")) return null;
  const parts = list.map((key) => {
    const known = Object.hasOwn(KEYS, key.toLowerCase()) ? KEYS[key.toLowerCase()] : undefined;
    const plain = Array.from(key).length === 1 ? key.toUpperCase() : key;
    return known ? { shown: known[mac ? 0 : 1], said: (mac ? undefined : known[3]) ?? known[2] } : { shown: plain, said: Object.hasOwn(SPOKEN, key) ? SPOKEN[key] : plain };
  });
  return (
    <>
      <Base />
      <style href="ami-kbd-1" precedence="ami">{css}</style>
      <kbd {...props} className={cx("ami-kbd", className)} data-size={size}>
        {parts.length ? (
          <>
            <span className="ami-sr">{parts.map((p) => p.said).join(" ")}</span>
            {parts.map((p, i) => <span key={i} aria-hidden="true">{p.shown}</span>)}
          </>
        ) : children}
      </kbd>
    </>
  );
}

const css = `
.ami-kbd { position: relative; display: inline-flex; align-items: center; justify-content: center; gap: 3px; box-sizing: border-box; min-width: 20px; height: 20px; padding: 0 5px; border: 1px solid color-mix(in srgb, currentColor 22%, transparent); border-radius: 4px; background: color-mix(in srgb, currentColor 4%, transparent); color: inherit; font-family: var(--ami-font, inherit); font-size: 12px; font-weight: 500; font-variant-numeric: tabular-nums; line-height: 1; white-space: nowrap; vertical-align: middle; }
.ami-kbd[data-size="md"] { min-width: 24px; height: 24px; padding: 0 7px; gap: 4px; border-radius: 6px; font-size: 13px; }
`;
