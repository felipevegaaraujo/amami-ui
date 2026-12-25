"use client";

import * as React from "react";

/*
 * Dialog: a modal window whose content scrolls between a fixed title and footer, a sheet on
 * phones, and AlertDialog to confirm something first. Self-contained; MIT, amami-ui.
 */

export type DialogProps = Omit<React.ComponentProps<"dialog">, "title" | "open" | "onClose" | "onCancel"> & {
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  /** A button that opens it; it keeps its own onClick and gets the focus back */
  trigger?: React.ReactElement;
  title: React.ReactNode;
  description?: React.ReactNode;
  /** The actions; they stay in view while the content scrolls */
  footer?: React.ReactNode;
  /** 400, 480 or 720px, never wider than the window */
  size?: "sm" | "md" | "lg";
  width?: number | string;
  /** Off, the card gives a small nudge instead */
  closeOnBackdrop?: boolean;
  closeButton?: boolean;
  closeLabel?: string;
  /** By default an element with data-autofocus, else the first control in the content, then in the footer */
  initialFocus?: React.RefObject<HTMLElement | null>;
  /** Stays inside its nearest positioned parent instead of covering the window */
  contained?: boolean;
};

export type AlertDialogProps = Omit<DialogProps, "footer" | "closeOnBackdrop" | "closeButton" | "closeLabel"> & {
  confirmLabel?: string;
  cancelLabel?: string;
  /** A red confirm button; turn it off for something harmless */
  danger?: boolean;
  /** Return a promise and it stays open and busy until that is done; if it rejects, it says so and stays */
  onConfirm: () => unknown;
};

/* amami:shared core panel icon act firm */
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

/** One action at a time. A handler that throws or rejects changes nothing, and `failed` keeps its key. */
function useAct() {
  const lock = React.useRef(false);
  const [busy, setBusy] = React.useState<string | null>(null);
  const [failed, setFailed] = React.useState<string | null>(null);
  const run = async (key: string, work: () => unknown, done?: () => void) => {
    if (lock.current) return;
    lock.current = true;
    setFailed(null);
    try {
      const result = work();
      if (result instanceof Promise) {
        setBusy(key);
        await result;
      }
      done?.();
    } catch {
      setFailed(key);
    } finally {
      lock.current = false;
      setBusy(null);
    }
  };
  return { busy, failed, run };
}

/** For buttons that decide: the second click of a double click and a held Enter don't count. */
const firm = (act: () => void) => ({
  onClick: (e: React.MouseEvent) => { if (e.detail < 2) act(); },
  onKeyDown: (e: React.KeyboardEvent) => { if (e.repeat && e.key === "Enter") e.preventDefault(); },
});
/* amami:end */

/* overlays:shared stay layer refs child */
/** True while open and for `ms` after, so an overlay can leave with motion. */
function useStay(open: boolean, ms = 130) {
  const [held, setHeld] = React.useState(open);
  React.useLayoutEffect(() => {
    if (open) return setHeld(true);
    if (!window.matchMedia || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return setHeld(false);
    const timer = setTimeout(() => setHeld(false), ms);
    return () => clearTimeout(timer);
  }, [open, ms]);
  return open || held;
}

/**
 * Closing for anything that opens on top. Every open layer carries a rising number in the page, so
 * Escape reaches the newest one only, across components. Focus inside goes back to where it came from.
 */
function useLayer({ open, panel, trigger, back = trigger, onClose, modal = false }: {
  open: boolean; panel: React.RefObject<HTMLElement | null>; trigger: () => HTMLElement | null | undefined;
  /** Gets the focus back, when that isn't the trigger */ back?: () => HTMLElement | null | undefined;
  onClose: (why: "escape" | "press" | "focus") => void; /** Only Escape closes it */ modal?: boolean;
}) {
  const now = React.useRef({ trigger, back, onClose });
  React.useLayoutEffect(() => { now.current = { trigger, back, onClose }; });
  React.useLayoutEffect(() => {
    const el = panel.current;
    if (!open || !el) return;
    const layers = () => [...document.querySelectorAll<HTMLElement>("[data-ami-layer]")];
    const level = 1 + Math.max(0, ...layers().map((n) => Number(n.dataset.amiLayer)));
    el.dataset.amiLayer = `${level}`;
    const above = () => layers().filter((n) => n !== el && !n.contains(el) && (el.contains(n) || Number(n.dataset.amiLayer) > level));
    const ours = (t: EventTarget | null) => t instanceof Node && [el, now.current.trigger(), ...above()].some((n) => n?.contains(t));
    const key = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || e.defaultPrevented || e.isComposing || above().length) return;
      e.preventDefault();
      now.current.onClose("escape");
    };
    const press = (e: Event) => { if (!ours(e.target)) now.current.onClose("press"); };
    const focus = (e: Event) => { if (!ours(e.target)) now.current.onClose("focus"); };
    document.addEventListener("keydown", key);
    if (!modal) document.addEventListener("pointerdown", press, true);
    if (!modal) document.addEventListener("focusin", focus);
    return () => {
      document.removeEventListener("keydown", key);
      document.removeEventListener("pointerdown", press, true);
      document.removeEventListener("focusin", focus);
      delete el.dataset.amiLayer;
      if (!el.contains(document.activeElement)) return;
      const to = now.current.back();
      const home = () => { if (to?.isConnected) to.focus({ preventScroll: true }); };
      home();
      // A press outside, or React putting the focus back, may still leave it on the bare page
      setTimeout(() => { if (document.activeElement === document.body) home(); });
    };
  }, [open, panel, modal]);
}

/** One ref for two owners. */
function useBothRefs(own: React.RefObject<HTMLElement | null>, theirs: React.Ref<HTMLElement> | undefined) {
  return React.useCallback((node: HTMLElement | null) => {
    own.current = node;
    const clean = typeof theirs === "function" ? theirs(node) : undefined;
    if (theirs && typeof theirs === "object") theirs.current = node;
    return () => {
      own.current = null;
      if (typeof clean === "function") clean();
      else if (typeof theirs === "function") theirs(null);
      else if (theirs) theirs.current = null;
    };
  }, [own, theirs]);
}

type ChildProps = React.HTMLAttributes<HTMLElement> & { ref?: React.Ref<HTMLElement> };

/** The child's own handler first; if it calls preventDefault, ours stays out of it. */
const after = <E extends React.SyntheticEvent>(theirs: ((e: E) => void) | undefined, ours: (e: E) => void) => (e: E) => {
  theirs?.(e);
  if (!e.defaultPrevented) ours(e);
};
/* overlays:end */

const INSIDE = 'button:not(:disabled), a[href], input:not(:disabled):not([type="hidden"]), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])';

/** The page stops scrolling and keeps the scrollbar's room. Counts, so dialogs can stack. */
function lockPage() {
  const page = document.documentElement;
  const count = Number(page.dataset.amiLock ?? 0);
  if (!count) page.toggleAttribute("data-ami-gutter", window.innerWidth > page.clientWidth);
  page.dataset.amiLock = `${count + 1}`;
  return () => {
    const left = Number(page.dataset.amiLock) - 1;
    if (left > 0) page.dataset.amiLock = `${left}`;
    else { delete page.dataset.amiLock; page.removeAttribute("data-ami-gutter"); }
  };
}

export function Dialog({
  open, defaultOpen = false, onOpenChange, trigger, title, description, footer, size = "md", width, closeOnBackdrop = true, closeButton = true, closeLabel = "Close",
  initialFocus, contained = false, className, children, ref, onMouseDown, onClick, onKeyDown, ...props
}: DialogProps) {
  const id = React.useId();
  const layer = React.useRef<HTMLElement>(null);
  const layerRef = useBothRefs(layer, ref as React.Ref<HTMLElement>);
  const button = React.useRef<HTMLElement>(null);
  const child = trigger as React.ReactElement<ChildProps> | undefined;
  const buttonRef = useBothRefs(button, child?.props.ref);
  const card = React.useRef<HTMLDivElement>(null);
  const body = React.useRef<HTMLDivElement>(null);
  const pressed = React.useRef(false);
  const [inner, setInner] = React.useState(defaultOpen);
  const [scrolls, setScrolls] = React.useState(false);
  const shown = open ?? inner;
  const mounted = useStay(shown, 180);
  const set = (next: boolean) => { if (next === shown) return; if (open === undefined) setInner(next); onOpenChange?.(next); };
  useLayer({ open: shown, panel: layer, trigger: () => null, onClose: () => set(false), modal: true });

  React.useLayoutEffect(() => {
    const el = layer.current as HTMLDialogElement | null;
    if (!shown || !el) return;
    const from = document.activeElement as HTMLElement | null;
    if (el.open) el.close();
    if (contained) { if (el.show) el.show(); else el.setAttribute("open", ""); }
    else if (el.showModal) el.showModal();
    else el.setAttribute("open", "");
    const first = [body.current, el.querySelector("footer"), card.current].flatMap((n) => [...(n?.querySelectorAll<HTMLElement>(INSIDE) ?? [])])[0];
    (initialFocus?.current ?? el.querySelector<HTMLElement>("[data-autofocus]") ?? first ?? card.current)?.focus({ preventScroll: true });
    const unlock = contained ? undefined : lockPage();
    return () => {
      // Closed at once, so the page can take the focus; the stylesheet keeps it in view while it leaves
      if (el.close) el.close(); else el.removeAttribute("open");
      unlock?.();
      const back = button.current ?? from;
      const home = () => { if (back?.isConnected) back.focus({ preventScroll: true }); };
      home();
      setTimeout(() => { if (document.activeElement === document.body) home(); });
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only when it opens or closes
  }, [shown, contained]);

  // Hairlines where the content has more to scroll to
  React.useLayoutEffect(() => {
    const el = body.current;
    if (!mounted || !el) return;
    const look = () => {
      el.toggleAttribute("data-above", el.scrollTop > 0);
      el.toggleAttribute("data-below", el.scrollTop + el.clientHeight < el.scrollHeight - 1);
      setScrolls(el.scrollHeight > el.clientHeight + 1);
    };
    look();
    el.addEventListener("scroll", look, { passive: true });
    const watch = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(look);
    watch?.observe(el);
    if (el.firstElementChild) watch?.observe(el.firstElementChild);
    return () => { el.removeEventListener("scroll", look); watch?.disconnect(); };
  }, [mounted]);

  const backdrop = () => {
    if (closeOnBackdrop) return set(false);
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    card.current?.animate?.([{ transform: "none" }, { transform: "scale(1.012)" }, { transform: "none" }], { duration: 220, easing: "ease-out" });
  };
  // Around a contained dialog the page is still there, so Tab is kept inside by hand
  const loop = (e: React.KeyboardEvent) => {
    if (!contained || e.key !== "Tab" || e.defaultPrevented) return;
    const all = [...(card.current?.querySelectorAll<HTMLElement>(INSIDE) ?? [])].filter((n) => n.getClientRects().length);
    const [to, edge] = e.shiftKey ? [all[all.length - 1], all[0]] : [all[0], all[all.length - 1]];
    if (!to || document.activeElement === edge || document.activeElement === card.current) { e.preventDefault(); to?.focus(); }
  };

  return (
    <>
      <Base />
      <PanelStyle />
      <style href="ami-dialog-1" precedence="ami">{css}</style>
      {child && React.cloneElement(child, {
        ref: buttonRef, "aria-haspopup": "dialog", "aria-expanded": shown, onClick: after(child.props.onClick, () => set(true)),
      })}
      {mounted && (
        <dialog
          aria-labelledby={`${id}-title`} aria-describedby={description ? `${id}-about` : undefined} aria-modal="true" {...props}
          ref={layerRef} className={cx("ami ami-dialog", className)} data-contained={contained || undefined} data-leaving={!shown || undefined} inert={!shown}
          onMouseDown={(e) => { onMouseDown?.(e); pressed.current = e.target === e.currentTarget; }}
          onClick={(e) => { onClick?.(e); if (pressed.current && e.target === e.currentTarget && !e.defaultPrevented) backdrop(); pressed.current = false; }}
          onKeyDown={(e) => { onKeyDown?.(e); loop(e); }}
          // The back gesture, or a form with method="dialog"
          onCancel={(e) => { if (e.target === e.currentTarget) { e.preventDefault(); set(false); } }}
          onClose={(e) => { if (e.target === e.currentTarget && shown && !(e.currentTarget as HTMLDialogElement).open) set(false); }}
        >
          <div ref={card} tabIndex={-1} className="ami-dialog__card" style={{ maxWidth: width ?? { sm: 400, md: 480, lg: 720 }[size] }}>
            <header>
              <h3 id={`${id}-title`}>{title}</h3>
              {closeButton && <button type="button" className="ami-dialog__x" aria-label={closeLabel} title={closeLabel} onClick={() => set(false)}><Icon name="x" /></button>}
              {description && <p id={`${id}-about`}>{description}</p>}
            </header>
            <div ref={body} className="ami-dialog__body" tabIndex={scrolls ? 0 : undefined} role={scrolls ? "group" : undefined} aria-labelledby={scrolls ? `${id}-title` : undefined}>
              {children !== undefined && children !== null && children !== false && <div>{children}</div>}
            </div>
            {footer && <footer>{footer}</footer>}
          </div>
        </dialog>
      )}
    </>
  );
}

export function AlertDialog({
  confirmLabel = "Confirm", cancelLabel = "Cancel", danger = true, onConfirm, open, defaultOpen = false, onOpenChange, size = "sm", className, children, ...props
}: AlertDialogProps) {
  const { busy, failed, run } = useAct();
  const [inner, setInner] = React.useState(defaultOpen);
  const [tries, setTries] = React.useState(0);
  const shown = open ?? inner;
  const set = (next: boolean) => {
    if (busy && !next) return;
    if (next) setTries(0);
    if (open === undefined) setInner(next);
    onOpenChange?.(next);
  };
  const done = () => { if (open === undefined) setInner(false); onOpenChange?.(false); };
  return (
    <Dialog
      role="alertdialog" {...props} open={shown} onOpenChange={set} size={size} closeOnBackdrop={false} closeButton={false} className={cx("ami-dialog--alert", className)}
      footer={
        <>
          {failed && tries > 0 && <p role="alert">That didn't work. Try again.</p>}
          <button type="button" className="ami-btn" data-autofocus="" aria-disabled={!!busy || undefined} onClick={() => set(false)}>{cancelLabel}</button>
          <button type="button" className="ami-btn" data-kind="primary" data-danger={danger || undefined} aria-busy={!!busy} aria-disabled={!!busy || undefined} {...firm(() => { setTries((n) => n + 1); void run("confirm", onConfirm, done); })}>
            {busy && <i className="ami-dialog__wait" aria-hidden="true" />}{confirmLabel}
          </button>
        </>
      }
    >
      {children}
    </Dialog>
  );
}

const css = `
html[data-ami-lock] { overflow: hidden !important; }
html[data-ami-gutter] { scrollbar-gutter: stable; }
.ami-dialog { position: fixed; z-index: 1000; inset: 0; width: 100%; max-width: none; height: 100%; max-height: none; margin: 0; padding: 0; border: 0; background: rgb(0 0 0 / 0.4); color: var(--ink); overflow: clip; container-type: size; text-align: start; white-space: normal; font-weight: 400; letter-spacing: normal; cursor: default; animation: ami-dialog-fade 200ms ease-out; transition: overlay 200ms allow-discrete; }
:is(.dark, [data-theme="dark"]) .ami-dialog { background: rgb(0 0 0 / 0.65); }
.ami-dialog:is([open], [data-leaving]) { display: grid; grid-template: 100% / 100%; place-items: center; }
.ami-dialog::backdrop { background: none; }
.ami-dialog[data-contained] { position: absolute; z-index: 20; border-radius: inherit; }
.ami-dialog__card { display: flex; flex-direction: column; width: calc(100% - 48px); max-height: calc(100% - 48px); border: 1px solid var(--line); border-radius: 12px; background: var(--surface); box-shadow: var(--float); overflow: clip; animation: ami-dialog-in 260ms var(--ease); }
.ami-dialog .ami-dialog__card:focus-visible { outline: none; }
.ami-dialog__card > * { flex: none; }
.ami-dialog__card > header { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 2px 12px; padding: 16px 20px 12px; }
.ami-dialog__card h3 { font-size: 14px; font-weight: 600; line-height: 20px; letter-spacing: -0.02em; overflow-wrap: anywhere; }
.ami-dialog__card > header > p { grid-column: 1 / -1; color: var(--muted); overflow-wrap: anywhere; }
.ami-dialog__x { display: grid; place-items: center; width: 28px; height: 28px; margin: -4px -8px -4px 0; border: 0; border-radius: 6px; background: none; color: var(--muted); cursor: pointer; transition: background-color 120ms, color 120ms; }
.ami-dialog__x:hover { background: var(--fill); color: var(--ink); }
.ami-dialog__card > .ami-dialog__body { flex: 0 1 auto; min-height: 0; border-block: 1px solid transparent; overflow: hidden auto; overscroll-behavior: contain; overflow-wrap: anywhere; transition: border-color 160ms; }
.ami-dialog__body[data-above] { border-top-color: var(--line); }
.ami-dialog__body[data-below] { border-bottom-color: var(--line); }
.ami-dialog__body:focus-visible { outline-offset: -2px; }
.ami-dialog__body > div { padding: 4px 20px 20px; }
.ami-dialog__card > footer { display: flex; flex-wrap: wrap; align-items: center; justify-content: flex-end; gap: 8px; margin-top: -1px; padding: 12px 20px; border-top: 1px solid var(--line); background: var(--bg); }
.ami-dialog__card > footer > p { flex: 1 1 100%; color: var(--bad); }
.ami-dialog [data-danger].ami-btn { border-color: var(--bad); background: var(--bad); }
.ami-dialog [data-danger].ami-btn:hover { background: color-mix(in srgb, var(--bad) 88%, var(--ink)); }
.ami-dialog__wait { width: 12px; height: 12px; border: 1.5px solid currentColor; border-right-color: transparent; border-radius: 50%; animation: ami-dialog-turn 800ms linear infinite; }
.ami-dialog[data-leaving] { pointer-events: none; animation: ami-dialog-gone 160ms ease-in forwards; }
.ami-dialog[data-leaving] .ami-dialog__card { animation: ami-dialog-out 160ms ease-in forwards; }
@keyframes ami-dialog-turn { to { transform: rotate(360deg); } }
@keyframes ami-dialog-fade { from { opacity: 0; } }
@keyframes ami-dialog-gone { to { opacity: 0; } }
@keyframes ami-dialog-in { from { opacity: 0; transform: translateY(12px) scale(0.97); } }
@keyframes ami-dialog-out { to { opacity: 0; transform: scale(0.985); } }
@keyframes ami-dialog-up { from { transform: translateY(100%); } }
@keyframes ami-dialog-down { to { transform: translateY(100%); } }
@container (max-width: 520px) {
  .ami-dialog__card { align-self: end; width: 100%; max-width: none !important; max-height: calc(100% - 32px); border-width: 1px 0 0; border-radius: 12px 12px 0 0; animation: ami-dialog-up 320ms var(--ease); }
  .ami-dialog[data-leaving] .ami-dialog__card { animation: ami-dialog-down 160ms ease-in forwards; }
  .ami-dialog__card > footer { padding-bottom: calc(12px + env(safe-area-inset-bottom)); }
  .ami-dialog__card > footer > .ami-btn { min-height: 40px; }
  .ami-dialog--alert .ami-dialog__card > footer > .ami-btn { flex: 1 1 0; }
}
@media (pointer: coarse) { .ami-dialog__x { width: 40px; height: 40px; margin: -10px -12px -10px 0; } }
@media (prefers-reduced-motion: reduce) { .ami-dialog { animation: none !important; transition: none !important; } }
`;
