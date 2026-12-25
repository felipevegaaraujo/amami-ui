"use client";

import * as React from "react";

/*
 * Fallback Chain: one request going from model to model until one answers. The solid line is the
 * way to the answer; broken ones say why. Self-contained; MIT, amami-ui.
 */

export type FallbackStatus = "waiting" | "trying" | "failed" | "answered" | "skipped";

export type FallbackAttempt = {
  id: string;
  model: string;
  provider?: string;
  providerLogo?: React.ReactNode;
  region?: string;
  logo?: React.ReactNode;
  status: FallbackStatus;
  /** Epoch ms, for the running time while it tries */
  startedAt?: number;
  /** How long it took, in ms */
  duration?: number;
  /** When it gives up, in ms */
  timeout?: number;
  /** USD */
  cost?: number;
  /** Why it failed, in a few words */
  reason?: string;
  note?: string;
  details?: string[];
};

/** Where the request came from, or where the answer goes */
export type ChainEnd = { name: string; logo?: React.ReactNode; text?: string; details?: string[] };

export type FallbackChainProps = {
  /** In the order they are tried */
  attempts: FallbackAttempt[];
  title?: string;
  /** The route on the request, e.g. "openrouter/auto" */
  route?: string;
  request?: ChainEnd;
  response?: ChainEnd;
  /** Epoch ms; follows real time without it */
  now?: number;
  /** Shows Retry once every model failed */
  onRetry?: () => void;
  className?: string;
};

/* amami:shared core mark clock duration money width panel face motion seen morph */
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

/** The current time, ticking every `every` ms while `active`. */
function useClock(active: boolean, every = 1000) {
  const [now, setNow] = React.useState(() => Date.now());
  React.useEffect(() => {
    if (!active) return;
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), every);
    return () => clearInterval(timer);
  }, [active, every]);
  return now;
}

function formatDuration(ms: number) {
  const safe = Math.max(0, Number.isFinite(ms) ? ms : 0);
  if (safe < 9950) return `${(safe / 1000).toFixed(1)}s`;
  const s = Math.round(safe / 1000);
  if (s < 60) return `${s}s`;
  if (s < 3600) return `${Math.floor(s / 60)}m ${s % 60}s`;
  return `${Math.floor(s / 3600)}h ${Math.floor((s % 3600) / 60)}m`;
}

/** $0.042, $1.20, $1,280 */
function formatMoney(n: number, currency = "$") {
  const size = Math.abs(Number.isFinite(n) ? n : 0);
  const digits = size === 0 || size >= 1000 ? 0 : size < 0.1 ? 3 : 2;
  return `${n < 0 ? "-" : ""}${currency}${size.toLocaleString("en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits })}`;
}

/** The element's width in px; 0 until it is measured. */
function useWidth(ref: React.RefObject<HTMLElement | null>) {
  const [width, setWidth] = React.useState(0);
  React.useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    setWidth(el.clientWidth);
    if (typeof ResizeObserver === "undefined") return;
    const watch = new ResizeObserver(() => setWidth(el.clientWidth));
    watch.observe(el);
    return () => watch.disconnect();
  }, [ref]);
  return width;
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

const MARK: Record<FallbackStatus, MarkState> = { waiting: "queued", trying: "running", failed: "failed", answered: "done", skipped: "stopped" };
const WORD: Record<FallbackStatus, string> = { waiting: "Next if needed", trying: "Trying", failed: "Failed", answered: "Answered", skipped: "Not needed" };
const ROW = 58;
const GAP = 10;
const END = 58;

export function FallbackChain({ attempts, title = "Request", route, request, response, now, onRetry, className }: FallbackChainProps) {
  const id = React.useId();
  const root = React.useRef<HTMLElement>(null);
  useSeen(root);
  const more = React.useRef<HTMLDivElement>(null);
  useMorph(more);
  const body = React.useRef<HTMLDivElement>(null);
  const width = useWidth(body);
  const [open, setOpen] = React.useState<string | null>(null);
  const live = attempts.findIndex((a) => a.status === "trying");
  const clock = useClock(now === undefined && live >= 0 && attempts[live].startedAt !== undefined, 100);
  const spent = (a: FallbackAttempt) => {
    if (a.duration !== undefined) return a.duration;
    return a.status === "trying" && a.startedAt !== undefined ? Math.max(0, (now ?? clock) - a.startedAt) : undefined;
  };

  const n = attempts.length;
  const won = attempts.findIndex((a) => a.status === "answered");
  const failed = attempts.filter((a) => a.status === "failed").length;
  const out = n > 0 && failed === n;
  const time = attempts.reduce((sum, a) => sum + (spent(a) ?? 0), 0);
  const cost = attempts.reduce((sum, a) => sum + (Number.isFinite(a.cost) ? a.cost! : 0), 0);
  const state = won >= 0 ? "Answered" : live >= 0 ? `Attempt ${live + 1} of ${n}` : out ? "Every model failed" : failed ? `${failed} failed` : "Waiting";

  // Same diagram twice: ends beside the models when there is room, above and below them when not
  const wide = width >= 700;
  const side = wide ? Math.min(230, width * 0.25) : 0;
  const lane = wide ? 56 : 22;
  const left = side + lane;
  const top = wide ? 0 : END + 22;
  const listH = Math.max(ROW, n * ROW + Math.max(0, n - 1) * GAP);
  const height = wide ? listH : top + listH + 22 + END;
  const y = (i: number) => top + i * (ROW + GAP) + ROW / 2;
  const mid = wide ? listH / 2 : 0;
  const bend = (x0: number, y0: number, x1: number, y1: number) => {
    const x = (x0 + x1) / 2;
    const r = Math.min(8, Math.abs(y1 - y0) / 2);
    const s = Math.sign(y1 - y0);
    return s ? `M${x0} ${y0}H${x - r}Q${x} ${y0} ${x} ${y0 + s * r}V${y1 - s * r}Q${x} ${y1} ${x + r} ${y1}H${x1}` : `M${x0} ${y0}H${x1}`;
  };
  const lineIn = (i: number) => (wide ? bend(side, mid, left, y(i)) : `M10 ${END}V${y(i) - 8}Q10 ${y(i)} 18 ${y(i)}H${left}`);
  const lineOut = (i: number) => (wide
    ? bend(width - left, y(i), width - side, mid)
    : `M${width - left} ${y(i)}H${width - 18}Q${width - 10} ${y(i)} ${width - 10} ${y(i) + 8}V${height - END}`);
  // Plain lines first, the way to the answer on top
  const order = attempts.map((_, i) => i).sort((a, b) => Number(a === won || a === live) - Number(b === won || b === live));

  const place = (box: React.CSSProperties): React.CSSProperties | undefined => (width ? { position: "absolute", ...box } : undefined);
  const node = (key: string, label: React.ReactNode, style: React.CSSProperties | undefined, extra?: { status?: string }) => (
    <button
      type="button" className="ami-card ami-chain__node" style={style} data-status={extra?.status}
      aria-expanded={open === key} aria-controls={`${id}-more`} onClick={() => setOpen(open === key ? null : key)}
    >{label}</button>
  );
  const end = (key: string, word: string, e: ChainEnd | undefined, sub: string | undefined, style: React.CSSProperties | undefined) =>
    node(key, <>
      {e?.logo && <Face name={e.name} logo={e.logo} />}
      <span className="ami-chain__text"><span key={word} className="ami-swap">{word}</span><b title={e?.name}>{e?.name ?? sub ?? word}</b></span>
    </>, style);

  const picked = attempts.find((a) => a.id === open);
  const pickedEnd = open === "request" ? request : open === "response" ? response : undefined;

  return (
    <section ref={root}
      className={cx("ami ami-panel ami-chain", className)} aria-label={title}
      onKeyDown={(e) => { if (e.key === "Escape" && open !== null) { e.preventDefault(); setOpen(null); } }}
    >
      <Base />
      <MotionStyle />
      <PanelStyle />
      <style href="ami-chain-1" precedence="ami">{css}</style>
      <header className="ami-head">
        <h3>{title}</h3>
        <span className="ami-head__end">
          <span role="status"><Mark state={won >= 0 ? "done" : live >= 0 ? "running" : out ? "failed" : "queued"} />{state}</span>
          {time > 0 && <span suppressHydrationWarning>{formatDuration(time)}</span>}
          {cost > 0 && <span>{formatMoney(cost)}</span>}
          {out && onRetry && <button type="button" className="ami-btn" onClick={onRetry}>Retry</button>}
        </span>
      </header>

      <div className="ami-chain__pad">
        <div ref={body} className="ami-chain__body" style={width ? { height } : undefined}>
          {width > 0 && n > 0 && (
            <svg width={width} height={height} aria-hidden="true">
              {order.map((i) => {
                const { id: key, status } = attempts[i];
                const solid = status === "trying" || status === "answered";
                return (
                  <g key={key}>
                    {!solid && <path key={status} className={status === "failed" ? "ami-swap" : undefined} d={lineIn(i)} data-status={status} />}
                    {solid && <path className="ami-draw" pathLength={1} d={lineIn(i)} data-status={status} />}
                    {status === "trying" && <path className="ami-chain__light" pathLength={1} d={lineIn(i)} />}
                  </g>
                );
              })}
              {won >= 0 && <path className="ami-draw" pathLength={1} d={lineOut(won)} data-status="answered" />}
              {won < 0 && live >= 0 && <path key={live} d={lineOut(live)} data-status="waiting" />}
            </svg>
          )}
          {end("request", "Request", request, route, place(wide ? { left: 0, top: mid - END / 2, width: side, height: END } : { left: 0, right: 0, top: 0, height: END }))}
          <ol aria-label="Models in fallback order">
            {attempts.map((a, i) => {
              const took = spent(a);
              return (
                <li key={a.id} className="ami-in" style={{ ...place({ left, right: left, top: y(i) - ROW / 2, height: ROW }), "--i": i } as React.CSSProperties}>
                  {node(a.id, <>
                    <Mark state={MARK[a.status]} />
                    <span className="ami-chain__text">
                      <b title={a.model}>{a.model}</b>
                      <span key={a.status} className="ami-swap">{a.status === "failed" && a.reason ? a.reason : WORD[a.status]}{!wide && a.provider && !(a.status === "failed" && a.reason) && <small>{a.provider}</small>}</span>
                    </span>
                    {((wide && a.provider) || took !== undefined) && (
                      <span className="ami-chain__side">
                        {wide && a.provider && <span>{a.provider}</span>}
                        {took !== undefined && <span suppressHydrationWarning>{formatDuration(took)}</span>}
                      </span>
                    )}
                  </>, undefined, { status: a.status })}
                </li>
              );
            })}
            {n === 0 && <li className="ami-chain__none" style={place({ left, right: left, top, height: ROW })}>No models in this route.</li>}
          </ol>
          {end("response", won >= 0 ? "Response" : out ? "No response" : "Response, not yet", response, won >= 0 ? "Sent" : "Nothing sent", place(wide ? { right: 0, top: mid - END / 2, width: side, height: END } : { left: 0, right: 0, bottom: 0, height: END }))}
        </div>
      </div>

      <div ref={more} id={`${id}-more`} hidden={open === null} className="ami-chain__more">
        {picked && (
          <>
            <h4>{picked.model}</h4>
            <dl>
              {picked.provider && <div><dt>Provider</dt><dd>{picked.providerLogo}{picked.provider}</dd></div>}
              {picked.region && <div><dt>Region</dt><dd>{picked.region}</dd></div>}
              <div><dt>Status</dt><dd>{WORD[picked.status]}{picked.reason && `, ${picked.reason}`}</dd></div>
              {picked.timeout !== undefined && <div><dt>Gives up after</dt><dd>{formatDuration(picked.timeout)}</dd></div>}
              {picked.cost !== undefined && <div><dt>Cost</dt><dd>{formatMoney(picked.cost)}</dd></div>}
            </dl>
            {picked.note && <p>{picked.note}</p>}
            {picked.details?.map((d, i) => <p key={i}>{d}</p>)}
          </>
        )}
        {(open === "request" || open === "response") && (
          <>
            <h4>{pickedEnd?.name ?? (open === "request" ? "Request" : "Response")}</h4>
            {open === "request" && route && <p className="ami-mono">{route}</p>}
            {open === "response" && won < 0 ? <p>{out ? "Every model failed, so nothing was sent." : "The answer shows up here once a model gives one."}</p> : pickedEnd?.text && <p>{pickedEnd.text}</p>}
            {pickedEnd?.details?.map((d, i) => <p key={i}>{d}</p>)}
          </>
        )}
      </div>
    </section>
  );
}

const css = `
.ami-chain .ami-head__end { gap: 4px 14px; min-height: 32px; padding-right: 6px; }
.ami-chain .ami-head__end > span { color: var(--muted); }
.ami-chain .ami-head__end > [role="status"] { display: flex; align-items: center; gap: 6px; color: var(--ink); }
.ami-chain__pad { padding: 16px; background: var(--bg); }
.ami-chain__body { position: relative; display: grid; gap: 10px; }
.ami-chain ol { display: grid; gap: 10px; }
.ami-chain svg:not(.ami-mark svg, .ami-face svg) { position: absolute; inset: 0; }
.ami-chain__body > svg path { fill: none; stroke: var(--strong); stroke-width: 1.25; }
.ami-chain__body > svg path:is([data-status="waiting"], [data-status="skipped"]) { stroke-dasharray: 3 4; }
.ami-chain__body > svg path[data-status="failed"] { stroke: var(--bad); stroke-dasharray: 3 4; }
.ami-chain__body > svg path[data-status="trying"] { stroke: var(--accent); stroke-width: 1.75; }
.ami-chain__body > svg path[data-status="answered"] { stroke: var(--ink); stroke-width: 1.75; }
.ami-chain__body > svg .ami-chain__light { stroke: var(--accent); stroke-width: 4; stroke-linecap: round; stroke-dasharray: 0.1 1; stroke-dashoffset: 0.1; animation: ami-chain-run 1.3s linear 500ms infinite; }
@keyframes ami-chain-run { to { stroke-dashoffset: -1; } }
@media (prefers-reduced-motion: reduce) { .ami-chain__light { display: none; } }
.ami-chain__node { transition: border-color 260ms; display: flex; align-items: center; gap: 10px; width: 100%; height: 100%; min-height: 58px; padding: 0 12px; text-align: left; cursor: pointer; }
.ami-chain__node:is(:hover, [aria-expanded="true"]) { border-color: var(--strong); }
.ami-chain__node[data-status="answered"] { border-color: var(--ink); }
.ami-chain__text { display: grid; flex: 1 1 0; min-width: 0; line-height: 1.35; }
.ami-chain__text > * { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ami-chain__text b { font-weight: 500; }
.ami-chain__text span, .ami-chain__side { color: var(--muted); font-size: 12px; }
.ami-chain__text small { margin-left: 8px; color: var(--muted); font-size: 12px; }
.ami-chain__node[data-status="failed"] .ami-chain__text span { color: var(--bad); }
.ami-chain__side { display: grid; flex: none; justify-items: end; max-width: 40%; line-height: 1.6; white-space: nowrap; }
.ami-chain__none { display: grid; place-items: center; color: var(--muted); }
.ami-chain__more { padding: 12px 16px 14px; border-top: 1px solid var(--line); color: var(--body); overflow-wrap: anywhere; }
.ami-chain__more h4 { font-size: 14px; font-weight: 600; color: var(--ink); }
.ami-chain__more p { margin-top: 4px; }
.ami-chain__more dl { display: flex; flex-wrap: wrap; gap: 6px 28px; margin-top: 6px; }
.ami-chain__more dt { color: var(--muted); font-size: 12px; }
.ami-chain__more dd { display: flex; align-items: center; gap: 6px; }
`;
