"use client";

import * as React from "react";

/*
 * Command Menu: find and run anything from one field. What nothing matches goes to the assistant.
 * Self-contained; MIT, amami-ui.
 */

export type Command = {
  id: string;
  label: string;
  hint?: string;
  /** Mark of the tool it acts in, shown in a round tile */
  logo?: React.ReactNode;
  icon?: React.ReactNode;
  /** Shortcut to show, such as ["⌘", "K"]. Listening for it is up to you. */
  keys?: string[];
  /** Found by these words too */
  keywords?: string[];
};
/** The group with the id "suggestions" gets the shortcuts 1 to 5 */
export type CommandGroup = { id: string; label: string; commands: Command[] };

export type CommandMenuProps = {
  groups?: CommandGroup[];
  placeholder?: string;
  /** The question to the assistant comes as "ask" with the typed text */
  onRun?: (id: string, query?: string) => void;
  /** Escape in the empty field */
  onClose?: () => void;
  autoFocus?: boolean;
  className?: string;
};

/* amami:shared core motion morph panel icon face */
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
/* amami:end */

const SAMPLE: CommandGroup[] = [
  { id: "suggestions", label: "Suggestions", commands: [
    { id: "new-chat", label: "Start a new chat", icon: <Icon name="edit" /> }, { id: "resume", label: "Continue the last run", icon: <Icon name="play" /> },
  ] },
  { id: "share", label: "Share", commands: [{ id: "copy-link", label: "Copy link", icon: <Icon name="link" /> }, { id: "invite", label: "Invite people", icon: <Icon name="user" />, keywords: ["team", "member"] }] },
  { id: "general", label: "General", commands: [{ id: "find-file", label: "Find a file", icon: <Icon name="file" /> }, { id: "retry", label: "Run again", icon: <Icon name="retry" /> }] },
  { id: "go-to", label: "Go to", commands: [{ id: "projects", label: "Projects", icon: <Icon name="folder" /> }, { id: "settings", label: "Settings", icon: <Icon name="settings" /> }] },
];
const ASK = "ask";

export function CommandMenu({ groups = SAMPLE, placeholder = "Type a command or search…", onRun, onClose, autoFocus, className }: CommandMenuProps) {
  const id = React.useId();
  const input = React.useRef<HTMLInputElement>(null);
  const list = React.useRef<HTMLDivElement>(null);
  const box = React.useRef<HTMLDivElement>(null);
  const bar = React.useRef<HTMLSpanElement>(null);
  const [query, setQuery] = React.useState("");
  const [at, setAt] = React.useState(0);
  const [ran, setRan] = React.useState<{ key: string; label: string; turn: number } | null>(null);
  const [mod, setMod] = React.useState("⌘");
  useMorph(box, 240);

  const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const text = query.trim();
  const found = groups
    .map((g) => ({ ...g, commands: g.commands.filter((c) => { const all = [c.label, c.hint, g.label, ...(c.keywords ?? [])].join(" ").toLowerCase(); return words.every((w) => all.includes(w)); }) }))
    .filter((g) => g.commands.length);
  // A command can stand in two groups, so rows are told apart by both
  const rows = found.flatMap((g) => g.commands.map((c) => ({ ...c, key: `${g.id}/${c.id}`, group: g.id })));
  const asks = rows.length === 0 && !!text;
  const total = asks ? 1 : rows.length;
  const active = Math.max(0, Math.min(at, total - 1));
  const quick = groups.find((g) => g.id === "suggestions")?.commands.slice(0, 5) ?? [];

  React.useEffect(() => {
    if (!/mac|iphone|ipad/i.test(navigator.platform)) setMod("Ctrl");
    const focus = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() !== "k" || !(e.metaKey || e.ctrlKey) || e.shiftKey || e.altKey || e.defaultPrevented) return;
      e.preventDefault();
      input.current?.focus();
      input.current?.select();
    };
    window.addEventListener("keydown", focus);
    return () => window.removeEventListener("keydown", focus);
  }, []);
  React.useEffect(() => { if (autoFocus) input.current?.focus({ preventScroll: true }); }, [autoFocus]);
  React.useLayoutEffect(() => {
    const [el, row] = [bar.current, list.current?.querySelector<HTMLElement>("[data-at]")];
    if (!el) return;
    if (!row) { el.style.opacity = "0"; return; }
    const fresh = el.style.opacity !== "1";
    if (fresh) el.style.transition = "none";
    Object.assign(el.style, { transform: `translateY(${row.offsetTop}px)`, height: `${row.offsetHeight}px`, opacity: "1" });
    if (fresh) { void el.offsetWidth; el.style.transition = ""; }
  });

  const move = (to: number) => {
    setAt(to);
    // The first row brings its group title along
    const row = list.current?.querySelectorAll<HTMLElement>("[role='option']")[to];
    (to === 0 ? row?.parentElement : row)?.scrollIntoView?.({ block: "nearest" });
  };
  const run = (key: string, command: string, label: string, asked?: string) => {
    setRan((r) => ({ key, label, turn: (r?.turn ?? 0) + 1 }));
    if (asked === undefined) onRun?.(command); else onRun?.(command, asked);
  };
  const runRow = (i: number) => {
    if (asks) return run(ASK, ASK, `Asked “${text}”`, text);
    const row = rows[i];
    if (row) run(row.key, row.id, row.label);
  };
  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.nativeEvent.isComposing) return;
    const digit = (e.metaKey || e.ctrlKey) && !e.altKey && !e.shiftKey ? quick[Number(e.key) - 1] : undefined;
    if (digit) { if (!e.repeat) run(`suggestions/${digit.id}`, digit.id, digit.label); }
    else if (e.key === "ArrowDown") { if (total) move((active + 1) % total); }
    else if (e.key === "ArrowUp") { if (total) move((active - 1 + total) % total); }
    else if (e.key === "Enter") { if (!e.repeat) runRow(active); }
    else if (e.key === "Tab" && found.length > 1) {
      const starts = found.map((g) => rows.findIndex((r) => r.group === g.id));
      const now = found.findIndex((g) => g.id === rows[active].group) + (e.shiftKey ? -1 : 1);
      // Past the last section Tab leaves, as it does everywhere else
      if (starts[now] === undefined) return;
      move(starts[now]);
    }
    else if (e.key === "Escape") {
      if (query) { setQuery(""); setAt(0); e.stopPropagation(); }
      else if (onClose) onClose();
      else return;
    }
    else return;
    e.preventDefault();
  };

  const row = (i: number, key: string, sign: React.ReactNode, label: React.ReactNode, extra?: React.ReactNode) => (
    <div
      key={key + (ran?.key === key ? ran.turn : "")} id={`${id}-${i}`} role="option" aria-selected={i === active} data-at={i === active || undefined} data-ran={ran?.key === key || undefined}
      onPointerMove={() => { if (active !== i) setAt(i); }} onPointerDown={(e) => e.preventDefault()} onClick={() => runRow(i)}
    >
      <span className="ami-command__sign" aria-hidden="true">{sign}</span>{label}{extra}
    </div>
  );
  let i = -1;
  return (
    <div className={cx("ami ami-panel ami-command", className)} role="group" aria-label="Commands">
      <Base />
      <PanelStyle />
      <MotionStyle />
      <style href="ami-command-1" precedence="ami">{css}</style>
      <div className="ami-command__field">
        <Icon name="search" />
        <input
          ref={input} type="text" role="combobox" aria-label="Search commands" aria-expanded={total > 0} aria-autocomplete="list" aria-controls={`${id}-list`} aria-activedescendant={total ? `${id}-${active}` : undefined}
          autoComplete="off" spellCheck={false} placeholder={placeholder} value={query} onChange={(e) => { setQuery(e.target.value); setAt(0); setRan(null); list.current?.scrollTo?.({ top: 0 }); }} onKeyDown={onKeyDown}
        />
        <span className="ami-command__keys" aria-hidden="true"><kbd>{mod}</kbd><kbd>K</kbd></span>
      </div>
      <div ref={box} className="ami-command__box">
        <div ref={list} id={`${id}-list`} role="listbox" aria-label="Commands" className="ami-command__list" hidden={total === 0}>
          <span ref={bar} className="ami-command__bar" aria-hidden="true" />
            {asks ? row(0, ASK, <Icon name="send" />, <span className="ami-command__label">Ask the assistant <b>“{text}”</b></span>) : found.map((g) => (
              <div key={g.id} role="group" aria-labelledby={`${id}-g-${g.id}`}>
                <div id={`${id}-g-${g.id}`} className="ami-command__group">{g.label}</div>
                {g.commands.map((c) => {
                  i++;
                  const nth = g.id === "suggestions" ? quick.indexOf(c) : -1;
                  const keys = nth >= 0 ? [mod, `${nth + 1}`] : c.keys;
                  return row(i, `${g.id}/${c.id}`, c.logo ? <Face name={c.label} logo={c.logo} /> : c.icon ?? <Icon name="right" />, <>
                    <span className="ami-command__label" title={c.label}>{c.label}</span>{" "}
                    {c.hint && <small>{c.hint}</small>}
                  </>, keys && <span className="ami-command__keys" aria-hidden="true">{keys.map((k, n) => <kbd key={n}>{k}</kbd>)}</span>);
                })}
              </div>
            ))}
        </div>
        {total === 0 && <p>No commands yet.</p>}
      </div>
      <footer>
        {ran ? <span key={ran.turn} className="ami-command__done"><Icon name="check" size={14} /><span>{ran.label}</span></span> : <span className="ami-command__count ami-swap">{asks ? "No command matches" : `${total} ${total === 1 ? "command" : "commands"}`}</span>}
        <span className="ami-command__keys" aria-hidden="true"><kbd>↑</kbd><kbd>↓</kbd> move <kbd>↵</kbd> run</span>
      </footer>
      <span className="ami-sr" aria-live="polite">{ran ? `${ran.label}, done` : ""}</span>
    </div>
  );
}

const css = `
.ami-command { container-type: inline-size; max-width: 600px; }
.ami-command__field { display: flex; align-items: center; gap: 10px; padding: 0 14px 0 16px; border-bottom: 1px solid var(--line); color: var(--muted); }
.ami-command__field input { flex: 1; min-width: 0; height: 50px; padding: 0; border: 0; background: none; color: var(--ink); font-size: 16px; }
.ami-command__field input::placeholder { color: var(--muted); opacity: 1; }
.ami-command__field input:focus-visible { outline: none; }
.ami-command__field:has(:focus-visible) { box-shadow: 0 1px 0 var(--accent); border-color: var(--accent); }
.ami-command__list { position: relative; max-height: 336px; padding: 4px 8px 8px; overflow-y: auto; }
.ami-command__bar { position: absolute; top: 0; left: 8px; right: 8px; border-radius: 8px; background: var(--fill); opacity: 0; transition: transform 200ms var(--ease), height 200ms var(--ease); }
.ami-command__group { padding: 10px 10px 4px; color: var(--muted); font-size: 12px; }
.ami-command [role="option"] { position: relative; display: flex; align-items: center; gap: 10px; min-height: 40px; padding: 4px 8px 4px 10px; border-radius: 8px; cursor: pointer; }
.ami-command [role="option"][data-ran] { animation: ami-command-press 260ms var(--ease); }
@keyframes ami-command-press { 40% { transform: scale(0.975); } }
.ami-command__sign { flex: none; display: grid; place-items: center; width: 24px; color: var(--muted); }
[data-at] > .ami-command__sign { color: var(--ink); }
.ami-command__sign .ami-face { width: 24px; height: 24px; color: var(--ink); }
.ami-command__label { flex: 0 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ami-command__label b { font-weight: 500; }
.ami-command small { flex: 1 1 0; min-width: 0; overflow: hidden; color: var(--muted); font-size: 12px; text-overflow: ellipsis; white-space: nowrap; }
.ami-command__keys { flex: none; display: flex; align-items: center; gap: 3px; margin-left: auto; color: var(--muted); font-size: 12px; }
.ami-command kbd { display: grid; place-items: center; min-width: 20px; height: 20px; padding: 0 5px; border: 1px solid var(--line); border-radius: 4px; background: var(--surface); color: var(--muted); font-family: inherit; font-size: 12px; line-height: 1; }
.ami-command__box > p { padding: 16px; color: var(--muted); }
.ami-command footer { display: flex; align-items: center; gap: 12px; min-height: 42px; padding: 0 14px 0 16px; border-top: 1px solid var(--line); background: var(--bg); }
.ami-command footer .ami-command__keys kbd:nth-child(3) { margin-left: 8px; }
.ami-command__count { color: var(--muted); font-size: 12px; }
.ami-command__done { display: flex; align-items: center; gap: 7px; min-width: 0; font-weight: 500; animation: ami-in 260ms var(--ease) backwards; }
.ami-command__done > svg { animation: ami-command-check 320ms cubic-bezier(0.3, 1.6, 0.5, 1) 60ms backwards; }
.ami-command__done > span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
@keyframes ami-command-check { from { opacity: 0; transform: scale(0.3); } }
@container (max-width: 480px) { .ami-command__keys, .ami-command small { display: none; } }
@media (pointer: coarse) { .ami-command [role="option"] { min-height: 46px; } }
`;
