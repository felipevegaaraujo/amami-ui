"use client";

import * as React from "react";

/*
 * Code Block: code to read and copy, with line numbers, marked lines and a small built-in
 * highlighter that works with weight and grey. Self-contained; MIT, amami-ui.
 */

export type CodeBlockProps = Omit<React.ComponentProps<"figure">, "children" | "onCopy"> & {
  /** Copied exactly as given; one trailing newline isn't shown */
  code: string;
  /** ts, tsx, js, jsx, json, bash, sh, python; anything else is plain text */
  language?: string;
  /** Shown in the header instead of the language */
  filename?: string;
  showLineNumbers?: boolean;
  /** Counted from 1 */
  highlightLines?: number[];
  wrap?: boolean;
  /** After this height the code scrolls inside */
  maxHeight?: number | string;
  copyable?: boolean;
  onCopy?: (code: string) => void;
};

/* amami:shared core icon */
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

type Kind = "key" | "text" | "note" | "sign";
type Token = [kind: Kind | null, text: string];

const words = (list: string) => new Set(list.split(" "));
const JS = {
  // comment, string, word or number, spaces, anything else
  scan: /(\/\/[^\n]*|\/\*[\s\S]*?(?:\*\/|$))|("(?:\\.|[^"\\\n])*"?|'(?:\\.|[^'\\\n])*'?|`(?:\\[\s\S]|[^`\\])*`?)|([\w$]+)|(\s+)|([\s\S])/g,
  keys: words("as async await break case catch class const continue default delete do else enum export extends false finally for from function if implements import in instanceof interface let new null of return static super switch this throw true try type typeof undefined var void while yield"),
};
const PYTHON = {
  scan: /(#[^\n]*)|("""[\s\S]*?(?:"""|$)|'''[\s\S]*?(?:'''|$)|"(?:\\.|[^"\\\n])*"?|'(?:\\.|[^'\\\n])*'?)|(@?\w+)|(\s+)|([\s\S])/g,
  keys: words("and as assert async await break class continue def del elif else except False finally for from global if import in is lambda None nonlocal not or pass raise return True try while with yield"),
};
const BASH = {
  scan: /((?<![^\s])#[^\n]*)|("(?:\\[\s\S]|[^"\\])*"?|'[^']*'?)|([\w./:@%+~=$-]+)|(\s+)|([\s\S])/g,
  keys: words("if then else elif fi for in do done while until case esac function export local return"),
};
const JSON_LANG = { scan: /(\/\/[^\n]*)|("(?:\\.|[^"\\\n])*"?)|([\w.+-]+)|(\s+)|([\s\S])/g, keys: words("true false null") };

const LANGUAGES: Record<string, { name: string; rules?: typeof JS }> = {
  ts: { name: "TypeScript", rules: JS }, typescript: { name: "TypeScript", rules: JS }, tsx: { name: "TSX", rules: JS },
  js: { name: "JavaScript", rules: JS }, javascript: { name: "JavaScript", rules: JS }, jsx: { name: "JSX", rules: JS },
  json: { name: "JSON", rules: JSON_LANG }, jsonc: { name: "JSON", rules: JSON_LANG },
  bash: { name: "Bash", rules: BASH }, sh: { name: "Shell", rules: BASH }, shell: { name: "Shell", rules: BASH }, zsh: { name: "Shell", rules: BASH },
  python: { name: "Python", rules: PYTHON }, py: { name: "Python", rules: PYTHON },
  html: { name: "HTML" }, css: { name: "CSS" }, sql: { name: "SQL" }, yaml: { name: "YAML" }, yml: { name: "YAML" }, md: { name: "Markdown" }, text: { name: "Text" },
};
const languageOf = (language?: string) => {
  const key = language?.toLowerCase() ?? "";
  return Object.hasOwn(LANGUAGES, key) ? LANGUAGES[key] : undefined;
};

/** The code as lines of tokens. Joined back together they are the code. */
function highlight(code: string, rules?: typeof JS): Token[][] {
  const lines: Token[][] = [[]];
  const add = (kind: Kind | null, text: string) => text.split("\n").forEach((part, i) => {
    if (i) lines.push([]);
    const line = lines[lines.length - 1];
    const last = line[line.length - 1];
    if (last && last[0] === kind) last[1] += part;
    else if (part) line.push([kind, part]);
  });
  // Very long code stays plain, so the page stays quick
  if (!rules || code.length > 60_000) { add(null, code); return lines; }
  let command = true;
  for (const m of code.matchAll(rules.scan)) {
    const [all, note, text, word, space] = m;
    if (note) add("note", all);
    else if (text) add(rules === JSON_LANG && /^\s*:/.test(code.slice(m.index + all.length, m.index + all.length + 20)) ? "key" : "text", all);
    else if (word) add(rules.keys.has(word) || (rules === BASH && command && !word.includes("=")) || (rules === PYTHON && word[0] === "@") ? "key" : null, all);
    else add(space ? null : "sign", all);
    // In a shell the first word of each command is the one that matters
    if (rules === BASH) command = space ? command || all.includes("\n") : word ? word.includes("=") && command : !text && "|&;(".includes(all);
  }
  return lines;
}

export function CodeBlock({
  code, language, filename, showLineNumbers, highlightLines, wrap, maxHeight, copyable = true, onCopy, className, ...props
}: CodeBlockProps) {
  const known = languageOf(language);
  const lines = React.useMemo(() => highlight(code.replace(/\r\n?/g, "\n").replace(/\n$/, ""), known?.rules), [code, known]);
  const marked = new Set(highlightLines);
  const pre = React.useRef<HTMLPreElement>(null);
  const [scrolls, setScrolls] = React.useState(false);
  const [copied, setCopied] = React.useState<"yes" | "no" | null>(null);
  const timer = React.useRef<ReturnType<typeof setTimeout>>(undefined);
  React.useEffect(() => () => clearTimeout(timer.current), []);

  // Only code that scrolls is a tab stop
  React.useLayoutEffect(() => {
    const el = pre.current;
    if (!el) return;
    const measure = () => setScrolls(el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1);
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const watch = new ResizeObserver(measure);
    watch.observe(el);
    if (el.firstElementChild) watch.observe(el.firstElementChild);
    return () => watch.disconnect();
  }, [code, wrap, maxHeight, showLineNumbers]);

  const copy = async () => {
    let ok = true;
    try { await navigator.clipboard.writeText(code); } catch { ok = false; }
    clearTimeout(timer.current);
    setCopied(ok ? "yes" : "no");
    timer.current = setTimeout(() => setCopied(null), ok ? 1400 : 4000);
    if (ok) onCopy?.(code);
  };
  const title = filename || known?.name || language;

  return (
    <figure {...props} className={cx("ami ami-code", className)}>
      <Base />
      <style href="ami-code-1" precedence="ami">{css}</style>
      {(title || copyable) && (
        <figcaption>
          {title && <bdi className={cx("ami-code__name", filename && "ami-mono")} title={title}>{title}</bdi>}
          {copied === "no" && <span className="ami-code__failed">Couldn't copy. Select the code instead.</span>}
          {copyable && (
            <button type="button" data-copied={copied === "yes" || undefined} aria-label={copied === "yes" ? "Copied" : "Copy code"} onClick={() => void copy()}>
              <Icon name="copy" /><Icon name="check" />
            </button>
          )}
          <span className="ami-sr" role="status">{copied === "yes" ? "Copied" : copied === "no" ? "Couldn't copy" : ""}</span>
        </figcaption>
      )}
      <pre
        ref={pre} dir="ltr" style={{ maxHeight }} data-wrap={wrap || undefined} data-numbers={showLineNumbers || undefined}
        {...(scrolls && { tabIndex: 0, role: "region", "aria-label": title ? `Code, ${title}` : "Code" })}
      >
        <code style={{ "--digits": `${lines.length}`.length } as React.CSSProperties}>
          {lines.map((line, i) => (
            <span key={i} className="ami-code__line" data-marked={marked.has(i + 1) || undefined}>
              {showLineNumbers && <span className="ami-code__no" data-n={i + 1} aria-hidden="true" />}
              {line.map(([kind, text], n) => (kind ? <span key={n} data-kind={kind}>{text}</span> : text))}
              {"\n"}
            </span>
          ))}
        </code>
      </pre>
    </figure>
  );
}

const css = `
.ami-code { width: 100%; min-width: 0; margin: 0; border: 1px solid var(--line); border-radius: 12px; background: var(--surface); overflow: clip; }
.ami-code > figcaption { display: flex; align-items: center; gap: 12px; min-height: 40px; padding: 4px 6px 4px 16px; border-bottom: 1px solid var(--line); color: var(--muted); font-size: 12px; }
.ami-code__name { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ami-code__failed { margin-inline-start: auto; color: var(--bad); }
.ami-code button { position: relative; display: grid; flex: none; place-items: center; width: 30px; height: 30px; margin-inline-start: auto; padding: 0; border: 0; border-radius: 6px; background: none; color: var(--muted); cursor: pointer; }
.ami-code__failed + button { margin-inline-start: 0; }
.ami-code button:hover { background: var(--fill); color: var(--ink); }
.ami-code button:active { background: var(--line); }
.ami-code button:focus-visible { outline-offset: -2px; }
.ami-code button::after { content: ""; position: absolute; inset: 0; }
@media (pointer: coarse) { .ami-code button::after { inset: -5px -6px; } }
.ami-code button > svg { grid-area: 1 / 1; transition: opacity 200ms, filter 200ms, transform 200ms var(--ease); }
.ami-code button:not([data-copied]) > svg:last-child, .ami-code button[data-copied] > svg:first-child { opacity: 0; filter: blur(4px); transform: scale(0.6); }
.ami-code button[data-copied] { color: var(--ink); }
.ami-code pre { padding: 12px 0; overflow: auto; font-size: 13px; line-height: 20px; tab-size: 2; white-space: pre; color: var(--body); }
.ami-code pre:focus-visible { outline-offset: -2px; border-radius: 0 0 11px 11px; }
.ami-code code { display: block; width: max-content; min-width: 100%; }
.ami-code__line { --paper: var(--surface); display: block; min-height: 20px; padding: 0 16px; background: var(--paper); }
.ami-code__line[data-marked] { --paper: color-mix(in srgb, var(--accent) 8%, var(--surface)); box-shadow: inset 2px 0 var(--accent); }
.ami-code [data-numbers] .ami-code__line { padding-left: calc(var(--digits) * 1ch + 32px); }
/* Opaque, so long lines pass underneath; drawn in CSS, so never selected or copied */
.ami-code__no { position: sticky; left: 0; display: inline-block; width: calc(var(--digits) * 1ch + 32px); margin-left: calc(var(--digits) * -1ch - 32px); padding-right: 16px; background: var(--paper); box-shadow: inherit; color: var(--muted); text-align: right; user-select: none; }
.ami-code__no::before { content: attr(data-n); }
.ami-code [data-wrap] { white-space: pre-wrap; overflow-wrap: anywhere; }
.ami-code [data-wrap] code { width: auto; }
.ami-code [data-kind="key"] { color: var(--ami-code-key, var(--ink)); font-weight: 600; }
.ami-code [data-kind="text"] { color: var(--ami-code-text, var(--ink)); }
.ami-code :is([data-kind="note"], [data-kind="sign"]) { color: var(--ami-code-note, var(--muted)); }
@media (forced-colors: active) { .ami-code__line[data-marked] { border-left: 2px solid Highlight; } }
`;
