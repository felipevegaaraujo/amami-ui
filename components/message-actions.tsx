"use client";

import * as React from "react";

/*
 * Message Actions: the quiet bar under an answer, to copy it, try again and flip between versions,
 * rate it with a reason, and have it read aloud. Self-contained; MIT, amami-ui.
 */

export type MessageActionKey = "copy" | "regenerate" | "feedback" | "speak";
export type MessageActionsProps = {
  /** What Copy writes; also sets how long an uncontrolled read aloud takes */
  text?: string;
  actions?: MessageActionKey[];
  /** All versions or how many there are; from two on the switcher shows */
  versions?: number | string[];
  /** Position from 0 */
  version?: number;
  /** The newest when left out; uncontrolled, a new version is shown as soon as it is there */
  defaultVersion?: number;
  onVersionChange?: (index: number) => void;
  onCopy?: (text?: string) => void;
  onRegenerate?: () => void;
  regenerating?: boolean;
  /** At once with the vote, null when it is taken back, and again with a reason when one is sent */
  onFeedback?: (kind: "up" | "down" | null, reason?: string) => void;
  /** "Other" asks for words */
  reasons?: string[];
  onSpeak?: (playing: boolean) => void;
  /** Tie it to your player; without it the bar plays for speakDuration */
  speaking?: boolean;
  speakDuration?: number;
  /** Fainter until the message, an element with data-ui-message, is hovered or focused */
  quiet?: boolean;
  label?: string;
} & Omit<React.ComponentPropsWithRef<"div">, "children" | "onCopy">;

/* amami:shared core motion morph panel icon */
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
/* amami:end */

const ALL: MessageActionKey[] = ["copy", "regenerate", "feedback", "speak"];
const REASONS = ["Not accurate", "Too long", "Didn't follow instructions", "Other"];
const THUMB = "M5.3 7.3 7.7 2.8c.9 0 1.6.7 1.6 1.6v2.2h2.9a1.3 1.3 0 0 1 1.3 1.5l-.6 3.9a1.3 1.3 0 0 1-1.3 1.1H5.3zM5.3 7.3H2.8v5.8h2.5";
const SPEAKER = "M2.8 6.2v3.6h2.4l3 2.6V3.6l-3 2.6zM10.6 6a2.8 2.8 0 0 1 0 4M12.4 4.2a5.4 5.4 0 0 1 0 7.6";

function Draw({ path, ...rest }: { path: string } & React.SVGProps<SVGSVGElement>) {
  return <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...rest}><path d={path} /></svg>;
}

/** The message itself. Changing `version` crossfades the text while its height eases. */
export function MessageText({ version = 0, className, children, ...rest }: { version?: number } & React.ComponentPropsWithoutRef<"div">) {
  const ref = React.useRef<HTMLDivElement>(null);
  useMorph(ref);
  const first = React.useRef(version);
  if (first.current !== version) first.current = -1;
  return (
    <div {...rest} ref={ref} className={cx("ami ami-acts__text", className)}>
      <Base />
      <MotionStyle />
      <style href="ami-acts-1" precedence="ami">{css}</style>
      <div key={version} className={first.current === version ? undefined : "ami-swap"}>{children}</div>
    </div>
  );
}

export function MessageActions({
  text, actions = ALL, versions = 1, version, defaultVersion, onVersionChange, onCopy, onRegenerate, regenerating = false, onFeedback, reasons = REASONS,
  onSpeak, speaking, speakDuration, quiet = true, label = "Message actions", className, ...rest
}: MessageActionsProps) {
  const id = React.useId();
  const down = React.useRef<HTMLButtonElement>(null);
  const [said, setSaid] = React.useState("");
  const alive = React.useRef(true);
  React.useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);

  /* ---- Versions ---- */
  const count = Math.max(1, Math.floor(typeof versions === "number" ? versions : versions.length) || 1);
  const [inner, setInner] = React.useState(defaultVersion ?? count - 1);
  const at = Math.max(0, Math.min(count - 1, version ?? inner));
  const before = React.useRef(count);
  React.useLayoutEffect(() => {
    if (count > before.current) setInner(count - 1);
    before.current = count;
  }, [count]);
  const turnTo = (to: number) => {
    if (to < 0 || to >= count) return;
    setInner(to);
    onVersionChange?.(to);
    setSaid(`Version ${to + 1} of ${count}`);
  };
  const [turns, setTurns] = React.useState(0);

  /* ---- Copy ---- */
  const [copied, setCopied] = React.useState<"" | "yes" | "no">("");
  const copy = async () => {
    const what = text ?? (Array.isArray(versions) ? versions[at] : undefined) ?? "";
    let end: "yes" | "no" = "yes";
    try { await navigator.clipboard.writeText(what); } catch { end = "no"; }
    if (!alive.current) return;
    setCopied(end);
    setSaid(end === "yes" ? "Copied" : "Copying is blocked in this browser");
    if (end === "yes") onCopy?.(text);
  };
  React.useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(""), 1600);
    return () => clearTimeout(timer);
  }, [copied]);

  /* ---- Feedback, one vote per version ---- */
  const [votes, setVotes] = React.useState<Record<number, "up" | "down" | undefined>>({});
  const vote = votes[at];
  const [asking, setAsking] = React.useState<"" | "ask" | "thanks">("");
  const [reason, setReason] = React.useState("");
  const [words, setWords] = React.useState("");
  const rate = (kind: "up" | "down") => {
    const next = vote === kind ? undefined : kind;
    setVotes((v) => ({ ...v, [at]: next }));
    setAsking(next === "down" && reasons.length ? "ask" : "");
    setReason("");
    setWords("");
    onFeedback?.(next ?? null);
  };
  const sendReason = () => {
    if (!reason) return;
    down.current?.focus();
    onFeedback?.("down", (reason === "Other" && words.trim()) || reason);
    setAsking("thanks");
    setSaid("Thanks for the feedback");
  };
  React.useEffect(() => {
    if (asking !== "thanks") return;
    const timer = setTimeout(() => setAsking(""), 1500);
    return () => clearTimeout(timer);
  }, [asking]);
  React.useEffect(() => setAsking(""), [at]);

  /* ---- Read aloud ---- */
  const [playing, setPlaying] = React.useState(false);
  const speaks = speaking ?? playing;
  const length = speakDuration ?? Math.max(2600, (text?.length ?? 0) * 60);
  const tell = React.useRef(onSpeak);
  React.useEffect(() => { tell.current = onSpeak; });
  React.useEffect(() => {
    if (!playing || speaking !== undefined) return;
    const timer = setTimeout(() => { setPlaying(false); tell.current?.(false); }, length);
    return () => clearTimeout(timer);
  }, [playing, speaking, length]);
  const speak = () => {
    setPlaying(!speaks);
    onSpeak?.(!speaks);
    setSaid(speaks ? "Stopped" : "Reading aloud");
  };

  const button = (name: string, tip: string, icon: React.ReactNode, act: () => void, more: React.ComponentPropsWithRef<"button"> & { "data-stay"?: boolean } = {}) => (
    <button type="button" aria-label={name} {...more} onClick={act}>{icon}<span className="ami-acts__tip" aria-hidden="true">{tip}</span></button>
  );
  const parts: Record<MessageActionKey, () => React.ReactNode> = {
    copy: () => button("Copy", copied === "yes" ? "Copied" : copied === "no" ? "Blocked" : "Copy", copied === "yes"
      ? <svg key="yes" className="ami-swap" width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path className="ami-draw" pathLength={1} d={ICONS.check} /></svg>
      : <span key="copy" className="ami-swap"><Icon name="copy" /></span>, () => void copy(), { "data-stay": copied !== "" || undefined }),
    regenerate: () => (
      <span className="ami-acts__again">
        {button("Try again", regenerating ? "Writing" : "Try again", <span key={turns} className="ami-acts__turn" data-turn={regenerating ? "on" : turns ? "once" : undefined}><Icon name="retry" /></span>, () => { if (regenerating) return; setTurns((n) => n + 1); onRegenerate?.(); }, { "aria-disabled": regenerating || undefined })}
        <span className="ami-acts__versions" data-open={count > 1 || undefined} inert={count < 2} role="group" aria-label="Versions">
          <span>
            {button("Previous version", "Previous", <Icon name="left" size={14} />, () => turnTo(at - 1), { "aria-disabled": at === 0 || undefined })}
            <span className="ami-acts__count"><span className="ami-sr">Version {at + 1} of {count}</span><span key={at} className="ami-swap" aria-hidden="true">{at + 1}</span><span aria-hidden="true"> / {count}</span></span>
            {button("Next version", "Next", <Icon name="right" size={14} />, () => turnTo(at + 1), { "aria-disabled": at === count - 1 || undefined })}
          </span>
        </span>
      </span>
    ),
    feedback: () => (
      <>
        {button("Good answer", "Good answer", <Draw key={`${vote === "up"}`} path={THUMB} data-pop={vote === "up" || undefined} />, () => rate("up"), { "aria-pressed": vote === "up" })}
        {button("Bad answer", "Bad answer", <Draw key={`${vote === "down"}`} path={THUMB} data-pop={vote === "down" || undefined} data-down="" />, () => rate("down"), { ref: down, "aria-pressed": vote === "down", "aria-expanded": reasons.length ? asking === "ask" : undefined, "aria-controls": reasons.length ? `${id}-why` : undefined })}
      </>
    ),
    speak: () => button("Read aloud", speaks ? "Stop" : "Read aloud", speaks
      ? <span key="bars" className="ami-acts__bars ami-swap" aria-hidden="true">{[0, 1, 2, 3].map((i) => <i key={i} style={{ "--n": i } as React.CSSProperties} />)}</span>
      : <span key="speaker" className="ami-swap"><Draw path={SPEAKER} /></span>, speak, { "aria-pressed": speaks }),
  };

  return (
    <div {...rest} className={cx("ami ami-acts", className)} data-quiet={(quiet && !regenerating && !speaks && !asking) || undefined}>
      <Base />
      <PanelStyle />
      <MotionStyle />
      <style href="ami-acts-1" precedence="ami">{css}</style>
      <div role="group" aria-label={label} className="ami-acts__bar">
        {actions.filter((a, i) => parts[a] && actions.indexOf(a) === i).map((a) => <React.Fragment key={a}>{parts[a]()}</React.Fragment>)}
      </div>
      {actions.includes("feedback") && reasons.length > 0 && (
        <div id={`${id}-why`} className="ami-fold" data-open={asking || undefined} inert={asking !== "ask"} onKeyDown={(e) => { if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); down.current?.focus(); setAsking(""); } }}>
          <div>
            {asking === "thanks" ? <p className="ami-acts__thanks ami-swap">Thanks, that helps.</p> : (
              <form className="ami-card ami-acts__why" onSubmit={(e) => { e.preventDefault(); sendReason(); }}>
                <div role="group" aria-label="What was wrong?">
                  {reasons.map((r) => <button key={r} type="button" aria-pressed={reason === r} onClick={() => setReason(reason === r ? "" : r)}>{r}</button>)}
                </div>
                {reason === "Other" && <input autoFocus className="ami-input ami-in" aria-label="What was wrong?" placeholder="What was wrong?" value={words} onChange={(e) => setWords(e.target.value)} />}
                <button type="submit" className="ami-btn" disabled={!reason}>Send</button>
              </form>
            )}
          </div>
        </div>
      )}
      <span className="ami-sr" role="status">{said}</span>
    </div>
  );
}

const css = `
.ami-acts__text { color: var(--ink); line-height: 1.6; }
.ami-acts { --size: 30px; }
.ami-acts__bar { display: flex; flex-wrap: wrap; align-items: center; gap: 1px; }
.ami-acts__bar button { position: relative; flex: none; display: grid; place-items: center; width: var(--size); height: var(--size); padding: 0; border: 0; border-radius: 6px; background: none; color: var(--body); cursor: pointer; transition: background-color 120ms, color 200ms; }
.ami-acts[data-quiet] .ami-acts__bar button:not([aria-pressed="true"]) { color: color-mix(in srgb, var(--muted) 78%, var(--surface)); }
:is([data-ui-message], .ami-acts):is(:hover, :focus-within) .ami-acts__bar button:not([aria-pressed="true"]) { color: var(--body); }
.ami-acts .ami-acts__bar button:hover { background: var(--fill); color: var(--ink); }
.ami-acts .ami-acts__bar button[aria-pressed="true"] { color: var(--ink); }
.ami-acts .ami-acts__bar button[aria-disabled] { background: none; cursor: default; }
.ami-acts .ami-acts__versions button[aria-disabled] { color: var(--strong) !important; }
.ami-acts__bar button > span:not(.ami-acts__tip) { display: grid; }
.ami-acts__bar [aria-pressed="true"] > svg { fill: currentColor; }
.ami-acts__bar svg[data-down] { rotate: 180deg; }
.ami-acts__bar svg[data-pop] { animation: ami-acts-pop 420ms var(--ease); }
@keyframes ami-acts-pop { from { fill: transparent; transform: scale(0.6); } 50% { transform: scale(1.25); } }
.ami-acts__turn[data-turn="once"] { animation: ami-acts-turn 600ms var(--ease); }
.ami-acts__turn[data-turn="on"] { animation: ami-acts-turn 900ms linear infinite; }
@keyframes ami-acts-turn { to { transform: rotate(360deg); } }
.ami-acts__again { display: flex; align-items: center; }
.ami-acts__versions { display: grid; grid-template-columns: 0fr; visibility: hidden; transition: grid-template-columns 320ms var(--ease), visibility 320ms; }
.ami-acts__versions[data-open] { grid-template-columns: 1fr; visibility: visible; }
.ami-acts__versions > span { display: flex; align-items: center; min-width: 0; overflow: hidden; }
.ami-acts__versions[data-open]:is(:hover, :focus-within) > span { overflow: visible; }
.ami-acts .ami-acts__versions button { width: 24px; }
.ami-acts__count { color: var(--muted); font-size: 12px; white-space: nowrap; }
.ami-acts__count > span:not(.ami-sr) { display: inline-block; white-space: pre; }
.ami-acts__bars { grid-template-columns: repeat(4, 2px); gap: 2px; align-items: center; height: 14px; }
.ami-acts__bars > i { height: 100%; border-radius: 1px; background: currentColor; transform: scaleY(calc(0.4 + 0.2 * mod(var(--n), 3))); animation: ami-acts-bar 700ms ease-in-out calc(var(--n) * -190ms) infinite alternate; }
@keyframes ami-acts-bar { from { transform: scaleY(0.25); } to { transform: scaleY(1); } }
.ami-acts__tip { position: absolute; z-index: 5; top: calc(100% + 4px); left: 50%; display: none; padding: 3px 7px; border-radius: 4px; background: var(--ink); color: var(--surface); font-size: 12px; line-height: 16px; white-space: nowrap; pointer-events: none; transform: translateX(-50%); }
.ami-acts__bar > :first-child .ami-acts__tip, .ami-acts__bar > button:first-child .ami-acts__tip { left: 0; transform: none; }
.ami-acts__bar button:focus-visible > .ami-acts__tip, .ami-acts__bar [data-stay] > .ami-acts__tip { display: block; }
@media (hover: hover) { .ami-acts__bar button:hover > .ami-acts__tip { display: block; animation: ami-acts-tip 140ms ease-out 350ms backwards; } .ami-acts__bar [data-stay]:hover > .ami-acts__tip { animation: none; } }
.ami-acts__bar button[aria-expanded="true"] > .ami-acts__tip { display: none !important; }
@keyframes ami-acts-tip { from { opacity: 0; } }
.ami-acts__why { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; max-width: 440px; margin-top: 6px; padding: 8px; }
.ami-acts__why > div { display: flex; flex: 1 1 240px; flex-wrap: wrap; gap: 6px; }
.ami-acts__why > div > button { min-height: 28px; padding: 0 9px; border: 1px solid var(--line); border-radius: 6px; background: none; color: var(--body); font-size: 13px; cursor: pointer; transition: border-color 120ms, background-color 120ms; }
.ami-acts__why > div > button:hover { border-color: var(--strong); }
.ami-acts__why > div > [aria-pressed="true"] { border-color: var(--ink); background: var(--fill); color: var(--ink); }
.ami-acts__why > .ami-input { order: 1; flex: 1 1 200px; min-width: 0; min-height: 32px; }
.ami-acts__why > .ami-btn { align-self: flex-end; margin-left: auto; }
.ami-acts__why:has(> .ami-input) > .ami-btn { order: 2; }
.ami-acts__why:has(> .ami-input) > div { flex-basis: 100%; }
.ami-acts__why :focus-visible { outline-offset: 1px; }
.ami-acts__thanks { padding-top: 8px; color: var(--muted); }
@media (pointer: coarse) { .ami-acts { --size: 38px; } .ami-acts .ami-acts__versions button { width: 34px; } .ami-acts .ami-acts__bar button { color: var(--body); } .ami-acts__why > div > button { min-height: 38px; } }
`;
