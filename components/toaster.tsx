"use client";

import * as React from "react";

/*
 * Toaster: short messages from anywhere in the app. They stack, fan out while you read, and wait
 * for you instead of vanishing. Self-contained; MIT, amami-ui.
 */

export type ToastId = string | number;
export type ToastOptions = {
  /** An id that is on screen already updates that toast in place */
  id?: ToastId;
  description?: React.ReactNode;
  /** Closes the toast unless the click calls preventDefault */
  action?: { label: string; onClick: (e: React.MouseEvent) => void };
  /** In ms; Infinity keeps it open */
  duration?: number;
  icon?: React.ReactNode;
  /** Shows it only in the Toaster with this id */
  toaster?: string;
  onDismiss?: (id: ToastId) => void;
};
export type ToastMessage = React.ReactNode | { title: React.ReactNode; description?: React.ReactNode };
export type ToastMessages<T> = {
  loading: ToastMessage;
  success: ToastMessage | ((result: T) => ToastMessage);
  error: ToastMessage | ((error: unknown) => ToastMessage);
};
export type ToasterPosition = "top-left" | "top-center" | "top-right" | "bottom-left" | "bottom-center" | "bottom-right";

export type ToasterProps = {
  position?: ToasterPosition;
  /** Sits in the nearest positioned ancestor instead of the window */
  inline?: boolean;
  id?: string;
  duration?: number;
  visibleToasts?: number;
  /** Always fanned out */
  expand?: boolean;
  offset?: number;
  gap?: number;
  /** Moves focus to the newest toast; null for none */
  hotkey?: string | null;
  /** A line that runs down with the time left */
  hairline?: boolean;
  closeButton?: boolean;
  label?: string;
  className?: string;
};

/* amami:shared core motion icon */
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

type Kind = "plain" | "success" | "error" | "info" | "loading";
type Toast = Omit<ToastOptions, "id"> & { id: ToastId; kind: Kind; title: React.ReactNode; version: number; leaving?: boolean };

const isQuiet = () => typeof window === "undefined" || !window.matchMedia || window.matchMedia("(prefers-reduced-motion: reduce)").matches;

// One list for the whole page, newest first, so toast() works without a hook or a provider
const NONE: Toast[] = [];
let toasts = NONE;
let made = 0;
const watchers = new Set<() => void>();
const publish = (next: Toast[]) => { toasts = next; watchers.forEach((tell) => tell()); };
const subscribe = (tell: () => void) => { watchers.add(tell); return () => { watchers.delete(tell); }; };

function put(kind: Kind, title: React.ReactNode, options: ToastOptions = {}): ToastId {
  const id = options.id ?? `toast-${++made}`;
  const old = toasts.find((t) => t.id === id && !t.leaving);
  if (old) publish(toasts.map((t) => (t === old ? { ...old, description: undefined, action: undefined, icon: undefined, duration: undefined, ...options, id, kind, title, version: old.version + 1 } : t)));
  else publish([{ ...options, id, kind, title, version: 0 }, ...toasts.filter((t) => t.id !== id)]);
  return id;
}
function dismiss(id?: ToastId) {
  const gone = toasts.filter((t) => !t.leaving && (id === undefined || t.id === id));
  if (!gone.length) return;
  publish(isQuiet() ? toasts.filter((t) => !gone.includes(t)) : toasts.map((t) => (gone.includes(t) ? { ...t, leaving: true } : t)));
  const ids = gone.map((t) => t.id);
  setTimeout(() => { if (toasts.some((t) => t.leaving && ids.includes(t.id))) publish(toasts.filter((t) => !(t.leaving && ids.includes(t.id)))); }, 240);
  gone.forEach((t) => t.onDismiss?.(t.id));
}
const read = (m: ToastMessage): { title: React.ReactNode; description?: React.ReactNode } =>
  m && typeof m === "object" && "title" in m ? m : { title: m as React.ReactNode };

type Show = (title: React.ReactNode, options?: ToastOptions) => ToastId;
const show: Show = (title, options) => put("plain", title, options);

/** Shows a message. Call it from event handlers and effects, not while rendering. */
export const toast = Object.assign(show, {
  success: ((title, options) => put("success", title, options)) as Show,
  error: ((title, options) => put("error", title, options)) as Show,
  info: ((title, options) => put("info", title, options)) as Show,
  loading: ((title, options) => put("loading", title, options)) as Show,
  dismiss,
  promise<T>(work: Promise<T> | (() => Promise<T>), messages: ToastMessages<T>, options?: ToastOptions): Promise<T> {
    const start = read(messages.loading);
    const id = put("loading", start.title, { description: start.description, ...options });
    const promise = typeof work === "function" ? work() : work;
    const settle = (kind: Kind, message: ToastMessage) => { const { title, description } = read(message); put(kind, title, { ...options, id, description }); };
    promise.then(
      (result) => settle("success", typeof messages.success === "function" ? messages.success(result) : messages.success),
      (error) => settle("error", typeof messages.error === "function" ? messages.error(error) : messages.error),
    );
    return promise;
  },
});

/** The arc of a running toast closes into the ring that its check or cross is drawn in. */
function Sign({ kind }: { kind: Kind }) {
  const path = { plain: "", loading: "", success: "M5.2 8.3 7.2 10.3 10.9 6", error: "M5.8 5.8l4.4 4.4M10.2 5.8l-4.4 4.4", info: "M8 7.4v3.4M8 5.2h.01" }[kind];
  return (
    <svg className="ami-toaster__sign" data-kind={kind} viewBox="0 0 16 16" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="8" cy="8" r="6.2" pathLength={100} />
      {path && <path key={kind} className="ami-draw" pathLength={1} d={path} />}
    </svg>
  );
}

function Item({ toast: t, index, front, y, height, fanned, paused, waiting, top, duration, hairline, closeButton, onSize }: {
  toast: Toast; index: number; front: number; y: number; height: number | undefined; fanned: boolean; paused: boolean; waiting: boolean; top: boolean; duration: number; hairline: boolean; closeButton: boolean;
  onSize: (id: ToastId, height: number) => void;
}) {
  const item = React.useRef<HTMLLIElement>(null);
  const card = React.useRef<HTMLDivElement>(null);
  const id = React.useId();
  const total = t.duration ?? (t.kind === "loading" ? Infinity : duration);
  const timed = Number.isFinite(total);
  const left = React.useRef(total);
  React.useEffect(() => { left.current = total; }, [total, t.version]);
  React.useEffect(() => {
    if (paused || waiting || t.leaving || !timed) return;
    const start = Date.now();
    const timer = setTimeout(() => dismiss(t.id), Math.max(0, left.current));
    return () => { clearTimeout(timer); left.current -= Date.now() - start; };
  }, [paused, waiting, timed, total, t.id, t.version, t.leaving]);
  React.useLayoutEffect(() => {
    const el = card.current;
    if (!el) return;
    const tell = () => onSize(t.id, el.offsetHeight + 2);
    tell();
    if (typeof ResizeObserver === "undefined") return;
    const watch = new ResizeObserver(tell);
    watch.observe(el);
    return () => watch.disconnect();
  }, [t.id, onSize]);

  // Sideways or towards the edge it came from; anywhere else it gives only a little
  const drag = React.useRef<{ x: number; y: number; at: number; dx: number; dy: number } | null>(null);
  const [pulling, setPulling] = React.useState(false);
  const pull = (dx: number, dy: number) => { if (item.current) item.current.style.translate = dx || dy ? `${dx}px ${dy}px` : ""; };
  const release = (e: React.PointerEvent, cancelled = false) => {
    const d = drag.current;
    if (!d) return;
    drag.current = null;
    setPulling(false);
    const far = Math.max(Math.abs(d.dx), d.dy * (top ? -1 : 1));
    if (!cancelled && (far > 60 || (far > 16 && far / Math.max(1, e.timeStamp - d.at) > 0.5))) {
      if (Math.abs(d.dx) >= Math.abs(d.dy)) pull(Math.sign(d.dx) * 420, d.dy); else pull(d.dx, top ? -160 : 160);
      dismiss(t.id);
    } else pull(0, 0);
  };

  const hidden = waiting || t.leaving;
  return (
    <li
      ref={item} className="ami-toaster__item" tabIndex={hidden ? -1 : 0} aria-labelledby={`${id}-t`} aria-describedby={t.description ? `${id}-d` : undefined} data-toast={String(t.id)} data-behind={(!fanned && index > 0) || undefined}
      data-waiting={waiting || undefined} data-leaving={t.leaving || undefined} data-pulling={pulling || undefined} inert={hidden}
      style={{ zIndex: 100 - index, height: !fanned && index > 0 ? front || undefined : height, transform: `translateY(${y}px) scale(${fanned ? 1 : 1 - Math.min(index, 3) * 0.05})` }}
      onPointerDown={(e) => { if (e.button !== 0 || (e.target as Element).closest("button, a")) return; drag.current = { x: e.clientX, y: e.clientY, at: e.timeStamp, dx: 0, dy: 0 }; e.currentTarget.setPointerCapture?.(e.pointerId); }}
      onPointerMove={(e) => {
        const d = drag.current;
        if (!d) return;
        d.dx = e.clientX - d.x;
        d.dy = e.clientY - d.y;
        if (!pulling && Math.abs(d.dx) + Math.abs(d.dy) > 4) setPulling(true);
        pull(Math.abs(d.dx) > Math.abs(d.dy) ? d.dx : 0, Math.abs(d.dx) > Math.abs(d.dy) ? 0 : (d.dy > 0) !== top ? d.dy : Math.sign(d.dy) * Math.sqrt(Math.abs(d.dy)));
      }}
      onPointerUp={(e) => release(e)} onPointerCancel={(e) => release(e, true)}
    >
      <div ref={card} className="ami-toaster__card">
        <div key={`${t.version}`} className={cx("ami-toaster__text", t.version > 0 && "ami-swap")} data-plain={(t.kind === "plain" && !t.icon) || undefined}>
          <strong id={`${id}-t`}>{t.title}</strong>
          {t.description && <p id={`${id}-d`}>{t.description}</p>}
        </div>
        {(t.icon || t.kind !== "plain") && <span className="ami-toaster__icon">{t.icon ?? <Sign kind={t.kind} />}</span>}
        {t.action && <button type="button" className="ami-btn" onClick={(e) => { t.action!.onClick(e); if (!e.defaultPrevented) dismiss(t.id); }}>{t.action.label}</button>}
        {closeButton && <button type="button" className="ami-toaster__close" aria-label={typeof t.title === "string" ? `Close ${t.title}` : "Close message"} onClick={() => dismiss(t.id)}><Icon name="x" size={12} /></button>}
        {hairline && timed && !t.leaving && <i key={t.version} className="ami-toaster__time" aria-hidden="true" style={{ animationDuration: `${total}ms`, animationPlayState: paused || waiting ? "paused" : "running" }} />}
      </div>
    </li>
  );
}

export function Toaster({
  position = "bottom-right", inline = false, id, duration = 4000, visibleToasts = 3, expand = false, offset, gap = 10, hotkey = "F8", hairline = true, closeButton = true, label = "Notifications", className,
}: ToasterProps) {
  const root = React.useRef<HTMLElement>(null);
  const all = React.useSyncExternalStore(subscribe, () => toasts, () => NONE);
  const mine = all.filter((t) => t.toaster === id);
  const [sizes, setSizes] = React.useState<Record<string, number>>({});
  const [hovered, setHovered] = React.useState(false);
  const [focused, setFocused] = React.useState(false);
  const [away, setAway] = React.useState(false);
  const from = React.useRef<HTMLElement | null>(null);
  const top = position.startsWith("top");
  const max = Math.max(1, visibleToasts);
  const live = mine.filter((t) => !t.leaving);
  const reading = live.length > 0 && (hovered || focused);
  const fanned = expand || reading;
  const onSize = React.useCallback((key: ToastId, height: number) => setSizes((s) => (s[key] === height ? s : { ...s, [key]: height })), []);
  const front = live[0] ? sizes[live[0].id] ?? 0 : 0;

  // The oldest visible one leaves first; the wait of those behind it starts when they are seen
  let sum = 0;
  let index = 0;
  const placed = mine.map((t) => {
    const at = index;
    const y = fanned ? sum : at * 9;
    const own = sizes[t.id];
    if (!t.leaving) { index++; if (at < max) sum += (own ?? 0) + gap; }
    return { t, at, y, own };
  });
  const room = fanned ? Math.max(0, sum - gap) : front + (Math.min(live.length, max) - 1) * 9;

  React.useEffect(() => {
    const look = () => setAway(document.hidden);
    look();
    document.addEventListener("visibilitychange", look);
    return () => document.removeEventListener("visibilitychange", look);
  }, []);
  React.useEffect(() => {
    if (!hotkey) return;
    const jump = (e: KeyboardEvent) => {
      if (e.key !== hotkey && e.code !== hotkey) return;
      const first = root.current?.querySelector<HTMLElement>("li:not([inert])");
      if (first) { e.preventDefault(); first.focus(); }
    };
    window.addEventListener("keydown", jump);
    return () => window.removeEventListener("keydown", jump);
  }, [hotkey]);
  // A finger opens the stack by tapping it and closes it by tapping elsewhere
  React.useEffect(() => {
    if (!hovered) return;
    const outside = (e: PointerEvent) => { if (!root.current?.contains(e.target as Node)) setHovered(false); };
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, [hovered]);
  // Focus that would leave with its toast goes to the next one, and in the end back where it came from
  const ids = live.map((t) => t.id).join("\n");
  const at = React.useRef(0);
  const inside = React.useRef(false);
  React.useLayoutEffect(() => {
    const items = [...(root.current?.querySelectorAll<HTMLElement>("li:not([inert])") ?? [])];
    const now = document.activeElement;
    if (inside.current && (now === document.body || now?.closest("[inert]"))) {
      const next = items[Math.min(at.current, items.length - 1)];
      if (next) next.focus();
      else { inside.current = false; setFocused(false); if (from.current?.isConnected) from.current.focus(); }
    }
    if (!items.length) setHovered(false);
  }, [ids]);

  const latest = live[0];
  const loud = live.find((t) => t.kind === "error");
  const words = (t: Toast) => <div key={`${t.id}-${t.version}`}>{t.title} {t.description}</div>;
  return (
    <section
      ref={root} className={cx("ami ami-toaster", className)} aria-label={hotkey ? `${label} (${hotkey})` : label} data-inline={inline || undefined} data-top={top || undefined} data-side={position.split("-")[1]} data-fanned={fanned || undefined}
      style={{ "--edge": `${offset ?? (inline ? 20 : 24)}px` } as React.CSSProperties}
      onFocus={(e) => { if (!inside.current) from.current = e.relatedTarget as HTMLElement | null; inside.current = true; if (e.target.matches(":focus-visible")) setFocused(true); at.current = Math.max(0, live.findIndex((t) => String(t.id) === (e.target.closest("li") as HTMLElement | null)?.dataset.toast)); }}
      onBlur={(e) => {
        const [was, box] = [e.target, e.currentTarget];
        const leave = () => { inside.current = false; setFocused(false); };
        if (e.relatedTarget) { if (!box.contains(e.relatedTarget)) leave(); }
        // Lost to nothing: either a click on the page, or its toast just closed and focus moves on below
        else setTimeout(() => { if (was.isConnected && !was.closest("[inert]") && !box.contains(document.activeElement)) leave(); });
      }}
      onKeyDown={(e) => {
        if (e.key !== "Escape" || !live.length) return;
        e.preventDefault();
        e.stopPropagation();
        const key = (e.target as Element).closest<HTMLElement>("li")?.dataset.toast;
        dismiss((live.find((t) => String(t.id) === key) ?? live[0]).id);
      }}
    >
      <Base />
      <MotionStyle />
      <style href="ami-toaster-1" precedence="ami">{css}</style>
      <ol
        style={{ height: Math.max(0, room) }}
        onPointerEnter={(e) => { if (e.pointerType === "mouse") setHovered(true); }} onPointerLeave={(e) => { if (e.pointerType === "mouse" && !e.buttons) setHovered(false); }} onPointerUp={(e) => { if (e.pointerType !== "mouse") setHovered(true); }}
      >
        {placed.map(({ t, at: i, y, own }) => (
          <Item key={t.id} toast={t} index={i} front={front} y={(top ? 1 : -1) * y} height={own} fanned={fanned} paused={reading || away} waiting={i >= max && !t.leaving} top={top} duration={duration} hairline={hairline} closeButton={closeButton} onSize={onSize} />
        ))}
      </ol>
      <div className="ami-sr" role="status">{latest && latest.kind !== "error" && words(latest)}</div>
      <div className="ami-sr" role="alert">{loud && words(loud)}</div>
    </section>
  );
}

const css = `
.ami-toaster { position: fixed; z-index: 1000; bottom: max(var(--edge), env(safe-area-inset-bottom)); width: 356px; max-width: calc(100% - 2 * var(--edge)); pointer-events: none; }
.ami-toaster[data-inline] { position: absolute; z-index: 10; }
.ami-toaster[data-top] { top: max(var(--edge), env(safe-area-inset-top)); bottom: auto; }
.ami-toaster[data-side="left"] { left: var(--edge); }
.ami-toaster[data-side="right"] { right: var(--edge); }
.ami-toaster[data-side="center"] { left: 0; right: 0; margin-inline: auto; }
.ami-toaster ol { position: relative; pointer-events: auto; transition: height 320ms var(--ease); }
.ami-toaster__item { position: absolute; left: 0; right: 0; bottom: 0; border: 1px solid var(--line); border-radius: 10px; background: var(--surface); box-shadow: var(--float); transform-origin: 50% 0; touch-action: none; user-select: none; transition: transform 360ms var(--ease), height 360ms var(--ease), opacity 240ms, translate 260ms var(--ease); animation: ami-toaster-in 360ms var(--ease) backwards; }
[data-top] .ami-toaster__item { top: 0; bottom: auto; transform-origin: 50% 100%; }
.ami-toaster[data-fanned] .ami-toaster__item:not([data-leaving])::after { content: ""; position: absolute; z-index: -1; inset: -12px 0; }
@keyframes ami-toaster-in { from { opacity: 0; translate: 0 calc(100% + 12px); } }
[data-top] .ami-toaster__item { animation-name: ami-toaster-down; }
@keyframes ami-toaster-down { from { opacity: 0; translate: 0 calc(-100% - 12px); } }
.ami-toaster__item[data-waiting] { opacity: 0; pointer-events: none; }
.ami-toaster__item[data-leaving] { opacity: 0; translate: 0 8px; transition: opacity 200ms, translate 240ms ease-in, transform 360ms var(--ease); }
[data-top] .ami-toaster__item[data-leaving] { translate: 0 -8px; }
.ami-toaster__card { position: relative; display: flex; align-items: center; gap: 10px; min-height: 52px; padding: 11px 14px; transition: opacity 200ms; }
[data-behind] > .ami-toaster__card { opacity: 0; }
.ami-toaster__item[data-pulling] { transition: none; }
.ami-toaster__icon { order: -1; align-self: flex-start; flex: none; display: flex; padding-top: 1px; }
.ami-toaster__card:not(:has(p)) > .ami-toaster__icon { align-self: center; padding: 0; }
.ami-toaster__text { flex: 1; min-width: 0; overflow-wrap: anywhere; }
.ami-toaster__text strong { display: block; font-weight: 500; }
.ami-toaster__text p { color: var(--muted); font-size: 13px; }
.ami-toaster__sign { display: block; color: var(--muted); }
.ami-toaster__sign circle { stroke-dasharray: 100 0; transition: stroke-dasharray 320ms var(--ease); }
.ami-toaster__sign[data-kind="loading"] { color: var(--accent); animation: ami-toaster-turn 900ms linear infinite; }
.ami-toaster__sign[data-kind="loading"] circle { stroke-dasharray: 28 72; }
.ami-toaster__sign[data-kind="success"] { color: var(--good); }
.ami-toaster__sign[data-kind="error"] { color: var(--bad); }
.ami-toaster__sign .ami-draw { animation-duration: 420ms; animation-delay: 140ms; }
@keyframes ami-toaster-turn { to { transform: rotate(360deg); } }
.ami-toaster__card > .ami-btn { flex: none; min-height: 28px; padding: 0 10px; }
.ami-toaster__close { position: absolute; top: -9px; left: -9px; display: grid; place-items: center; width: 22px; height: 22px; padding: 0; border: 1px solid var(--line); border-radius: 50%; background: var(--surface); color: var(--muted); opacity: 0; cursor: pointer; transition: opacity 160ms, color 160ms; }
.ami-toaster__close::before { content: ""; position: absolute; inset: -8px; }
.ami-toaster__close:hover { border-color: var(--strong); color: var(--ink); }
.ami-toaster__item:is(:hover, :focus-within) .ami-toaster__close { opacity: 1; }
.ami-toaster__time { position: absolute; left: 10px; right: 10px; bottom: 0; height: 1px; background: var(--strong); transform-origin: left; animation: ami-toaster-time linear forwards; }
@keyframes ami-toaster-time { to { transform: scaleX(0); } }
@media (max-width: 599px) {
  .ami-toaster:not([data-inline]) { left: 12px; right: 12px; bottom: max(12px, env(safe-area-inset-bottom)); width: auto; max-width: none; margin: 0; }
  .ami-toaster[data-top]:not([data-inline]) { top: max(12px, env(safe-area-inset-top)); bottom: auto; }
}
@media (hover: none) { .ami-toaster__close { opacity: 1; } .ami-toaster__card > .ami-btn { min-height: 36px; } }
@media (prefers-reduced-motion: reduce) {
  .ami-toaster__time { display: none; }
  .ami .ami-toaster__sign[data-kind="loading"], .ami-toaster .ami-toaster__sign[data-kind="loading"] { animation: ami-toaster-turn 1.2s linear infinite !important; }
}
`;
