"use client";

import * as React from "react";

/*
 * Approval Card: an agent asks before it acts. Shows what will happen and how risky it is,
 * takes a yes or a no, and folds into one line once decided. Self-contained; MIT, amami-ui.
 */

export type ApprovalStatus = "pending" | "approved" | "denied";
export type ApprovalRisk = "low" | "medium" | "high";

export type ApprovalCardProps = {
  /** The action as a verb phrase, e.g. "Send campaign email" */
  title: string;
  description?: React.ReactNode;
  risk?: ApprovalRisk;
  icon?: React.ReactNode;
  details?: { label: string; value: React.ReactNode }[];
  /** Custom content above the details; children work the same */
  preview?: React.ReactNode;
  children?: React.ReactNode;
  status?: ApprovalStatus;
  defaultStatus?: ApprovalStatus;
  /** Return a promise to lock the card until it settles; a rejection keeps it pending */
  onApprove?: (choice: { always: boolean }) => void | Promise<unknown>;
  onDeny?: (choice: { reason: "user" | "timeout" }) => void;
  onEdit?: () => void;
  /** Seconds until the request expires; paused while hovered or focused */
  expiresIn?: number;
  onExpire?: () => void;
  allowAlways?: boolean;
  alwaysLabel?: string;
  approveLabel?: string;
  denyLabel?: string;
  editLabel?: string;
  /** Show the key hints; the shortcuts work either way */
  shortcuts?: boolean;
  /** Small label above the card, e.g. "Step 4, gmail.send" */
  label?: React.ReactNode;
  /** Where the buttons sit: on the tray below the card, or inside it */
  actions?: "tray" | "card";
  className?: string;
};

/* amami:shared core mark */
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
  .ami *, .ami *::before, .ami *::after { animation: none !important; transition: none !important; }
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
/* amami:end */

const RISK = { low: 1, medium: 2, high: 3 } as const;

export function ApprovalCard({
  title, description, risk, icon, details, preview, children, status, defaultStatus = "pending",
  onApprove, onDeny, onEdit, expiresIn, onExpire, allowAlways = true,
  alwaysLabel = "Always allow this action", approveLabel = "Approve", denyLabel = "Deny",
  editLabel = "Edit", shortcuts = true, label, actions = "tray", className,
}: ApprovalCardProps) {
  const id = React.useId();
  const root = React.useRef<HTMLDivElement>(null);
  const resolved = React.useRef<HTMLDivElement>(null);
  const settled = React.useRef(false);
  const hadFocus = React.useRef(false);
  const [inner, setInner] = React.useState(defaultStatus);
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState(false);
  const [always, setAlways] = React.useState(false);
  const [hovered, setHovered] = React.useState(false);
  const [focused, setFocused] = React.useState(false);
  const [left, setLeft] = React.useState(expiresIn);
  const current = status ?? inner;
  const pending = current === "pending";
  const counting = pending && !busy && left !== undefined;

  // A return to pending, or a new deadline, is a fresh request
  React.useEffect(() => {
    if (!pending) return;
    settled.current = false;
    setLeft(expiresIn);
    setAlways(false);
    setError(false);
  }, [pending, expiresIn]);

  React.useEffect(() => {
    if (!counting || hovered || focused) return;
    const timer = setInterval(() => setLeft((s) => Math.max(0, (s ?? 0) - 1)), 1000);
    return () => clearInterval(timer);
  }, [counting, hovered, focused]);

  const deny = (reason: "user" | "timeout") => {
    if (settled.current || !pending) return;
    settled.current = true;
    hadFocus.current = !!root.current?.contains(document.activeElement);
    if (reason === "timeout") onExpire?.();
    onDeny?.({ reason });
    setInner("denied");
  };

  React.useEffect(() => {
    if (counting && left === 0) deny("timeout");
  }, [counting, left]); // eslint-disable-line react-hooks/exhaustive-deps

  const approve = async () => {
    if (settled.current || !pending) return;
    settled.current = true;
    hadFocus.current = !!root.current?.contains(document.activeElement);
    setError(false);
    try {
      const result = onApprove?.({ always });
      if (result instanceof Promise) {
        setBusy(true);
        await result;
      }
      setInner("approved");
    } catch {
      settled.current = false;
      setError(true);
    } finally {
      setBusy(false);
    }
  };

  React.useEffect(() => {
    if (!pending && hadFocus.current) resolved.current?.focus();
    hadFocus.current = false;
  }, [pending]);

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (!pending || busy || e.defaultPrevented) return;
    if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
      e.preventDefault();
      void approve();
    } else if (e.key === "Escape") {
      e.preventDefault();
      deny("user");
    }
  };

  const content = preview ?? children;
  const footer = (
    <div className="ami-approval__foot">
      {counting && (
        <span className="ami-approval__clock" data-soon={left! <= 10 || undefined} aria-hidden="true">
          Expires in {Math.floor(left! / 60)}:{String(left! % 60).padStart(2, "0")}
        </span>
      )}
      <div className="ami-approval__buttons">
        {onEdit && (
          <button type="button" className="ami-btn" data-kind="quiet" aria-disabled={busy} onClick={() => !busy && onEdit()}>
            {editLabel}
          </button>
        )}
        <button type="button" className="ami-btn" aria-keyshortcuts="Escape" aria-disabled={busy} onClick={() => !busy && deny("user")}>
          {denyLabel}
          {shortcuts && <kbd aria-hidden="true">Esc</kbd>}
        </button>
        <button
          type="button" className="ami-btn" data-kind="primary" aria-disabled={busy}
          aria-keyshortcuts="Meta+Enter Control+Enter" onClick={() => !busy && void approve()}
        >
          {busy && <Mark state="running" />}
          {approveLabel}
          {shortcuts && !busy && <kbd aria-hidden="true">⌘↵</kbd>}
        </button>
      </div>
    </div>
  );

  return (
    <div
      ref={root} role="group" aria-labelledby={`${id}-title`} aria-describedby={pending ? `${id}-about` : undefined}
      aria-busy={busy || undefined} className={cx("ami ami-approval", className)} data-status={current}
      onKeyDown={onKeyDown}
      onPointerEnter={(e) => e.pointerType === "mouse" && setHovered(true)}
      onPointerLeave={() => setHovered(false)}
      onFocus={() => setFocused(true)}
      onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && setFocused(false)}
    >
      <Base />
      <style href="ami-approval-2" precedence="ami">{css}</style>
      {label && <div className="ami-approval__label">{label}</div>}
      {pending ? (
        <>
          <div className="ami-approval__card">
            <div className="ami-approval__head">
              {icon && <span className="ami-approval__icon" aria-hidden="true">{icon}</span>}
              <div className="ami-approval__name">
                <h3 id={`${id}-title`}>{title}</h3>
                {description && <p>{description}</p>}
              </div>
              {risk && (
                <span className="ami-approval__risk" data-risk={risk}>
                  <span aria-hidden="true">{[1, 2, 3].map((n) => <i key={n} data-on={n <= RISK[risk] || undefined} />)}</span>
                  {risk[0].toUpperCase() + risk.slice(1)} risk
                </span>
              )}
            </div>
            {content && <div className="ami-approval__preview">{content}</div>}
            {!!details?.length && (
              <dl>
                {details.map((d) => (
                  <div key={d.label}><dt>{d.label}</dt><dd>{d.value}</dd></div>
                ))}
              </dl>
            )}
            {allowAlways && (
              <label className="ami-approval__always">
                <input type="checkbox" checked={always} disabled={busy} onChange={(e) => setAlways(e.target.checked)} />
                {alwaysLabel}
              </label>
            )}
            {error && <p className="ami-approval__error" role="alert">That didn't go through. Try approving again.</p>}
            {actions === "card" && footer}
          </div>
          {actions === "tray" && footer}
        </>
      ) : (
        <div ref={resolved} tabIndex={-1} className="ami-approval__done">
          <Mark state={current === "approved" ? "done" : "stopped"} />
          <h3 id={`${id}-title`}>{title}</h3>
          <span>{current === "approved" ? "Approved" : left === 0 ? "Expired" : "Denied"}</span>
        </div>
      )}
      <span id={`${id}-about`} className="ami-sr">
        {description}
        {expiresIn !== undefined && ` Expires ${expiresIn} seconds after it was asked, unless you decide. The countdown pauses while you are here.`}
      </span>
      <span className="ami-sr" role="status">
        {pending ? "" : `${current === "approved" ? "Approved" : "Denied"}: ${title}`}
      </span>
    </div>
  );
}

const css = `
.ami-approval { container-type: inline-size; position: relative; width: 100%; max-width: 480px; border: 1px solid var(--line); border-radius: 12px; background: var(--surface); overflow: clip; }
.ami-approval__label { padding: 9px 15px; border-bottom: 1px solid var(--line); background: var(--bg); color: var(--muted); font-size: 12px; }
.ami-approval__card { background: var(--surface); }
.ami-approval__head { display: flex; align-items: flex-start; gap: 11px; padding: 14px 15px 12px; }
.ami-approval__icon { flex: none; display: grid; place-items: center; width: 20px; height: 20px; }
.ami-approval__icon svg { width: 18px; height: 18px; }
.ami-approval__name { flex: 1; min-width: 0; }
.ami-approval__name h3 { font-size: 14px; font-weight: 600; line-height: 1.35; overflow-wrap: anywhere; }
.ami-approval__name p { color: var(--muted); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ami-approval__risk { flex: none; display: inline-flex; align-items: center; gap: 7px; font-size: 12px; font-weight: 500; line-height: 20px; color: var(--muted); }
.ami-approval__risk > span { display: inline-flex; gap: 1px; }
.ami-approval__risk i { width: 3px; height: 11px; background: currentColor; opacity: 0.25; }
.ami-approval__risk i[data-on] { opacity: 1; }
.ami-approval__risk[data-risk="medium"] { color: var(--warn); }
.ami-approval__risk[data-risk="high"] { color: var(--bad); }
.ami-approval__preview { padding: 0 15px 12px; overflow-wrap: anywhere; }
.ami-approval dl { margin: 0 15px; padding: 9px 0; border-top: 1px solid var(--line); }
.ami-approval dl > div { display: grid; grid-template-columns: minmax(64px, 24%) minmax(0, 1fr); gap: 12px; padding: 2.5px 0; }
.ami-approval dt { color: var(--muted); }
.ami-approval dd { overflow-wrap: anywhere; }
.ami-approval__always { display: flex; align-items: center; gap: 8px; margin: 0 15px; padding: 10px 0 12px; border-top: 1px solid var(--line); cursor: pointer; }
.ami-approval__always input { width: 15px; height: 15px; margin: 0; accent-color: var(--accent); }
.ami-approval__error { padding: 0 15px 12px; color: var(--bad); }
.ami-approval__foot { display: flex; align-items: center; flex-wrap: wrap; gap: 8px; padding: 10px 12px 10px 15px; border-top: 1px solid var(--line); background: var(--bg); }
.ami-approval__card .ami-approval__foot { padding: 10px 12px 10px 15px; }
.ami-approval__clock { color: var(--muted); font-size: 12px; }
.ami-approval__clock[data-soon] { color: var(--warn); font-weight: 500; }
.ami-approval__buttons { display: flex; gap: 7px; margin-left: auto; }
.ami-approval kbd { font: inherit; font-size: 11.5px; opacity: 0.72; }
.ami-approval__done { display: flex; align-items: center; gap: 10px; padding: 9px 11px; border-radius: 8px; animation: ami-approval-in 240ms var(--ease); }
.ami-approval__done h3 { flex: 1; min-width: 0; font-size: 14px; font-weight: 500; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ami-approval__done > span:last-child { color: var(--muted); }
@keyframes ami-approval-in { from { opacity: 0; } }
@container (max-width: 400px) {
  .ami-approval__buttons { width: 100%; }
  .ami-approval__buttons .ami-btn { flex: 1; }
  .ami-approval kbd { display: none; }
  .ami-approval__head { flex-wrap: wrap; }
}
@media (pointer: coarse) { .ami-approval kbd { display: none; } }
`;
