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
  --bg: var(--ami-bg, #eef1f0);
  --surface: var(--ami-surface, #ffffff);
  --ink: var(--ami-ink, #2a1d1a);
  --muted: var(--ami-muted, #685c58);
  --line: var(--ami-line, #d6dcda);
  --strong: var(--ami-line-strong, #9da8a4);
  --indigo: var(--ami-indigo, #2c4a8f);
  --sea: var(--ami-sea, #0b6f66);
  --amber: var(--ami-amber, #875000);
  --red: var(--ami-red, #ad2f1d);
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
  --bg: var(--ami-bg, #17110f);
  --surface: var(--ami-surface, #221a18);
  --ink: var(--ami-ink, #eee8e5);
  --muted: var(--ami-muted, #b0a39e);
  --line: var(--ami-line, #3c312d);
  --strong: var(--ami-line-strong, #75655f);
  --indigo: var(--ami-indigo, #9ab3f2);
  --sea: var(--ami-sea, #5fcabc);
  --amber: var(--ami-amber, #e6ae52);
  --red: var(--ami-red, #f59380);
}
.ami *, .ami *::before, .ami *::after { box-sizing: border-box; }
.ami :where(h3, h4, p, ul, ol, dl, dd, pre) { margin: 0; padding: 0; }
.ami :where(ul, ol) { list-style: none; }
.ami :where(button, input, textarea, select) { font: inherit; color: inherit; letter-spacing: inherit; }
.ami :focus-visible { outline: 2px solid var(--indigo); outline-offset: 2px; }
.ami-sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
.ami-btn {
  display: inline-flex; align-items: center; justify-content: center; gap: 6px;
  min-height: 30px; padding: 3px 11px; border: 1px solid var(--strong); border-radius: 5px;
  background: var(--surface); font-weight: 500; white-space: nowrap; cursor: pointer;
  transition: background-color 120ms, border-color 120ms;
}
.ami-btn:hover { background: var(--bg); border-color: var(--ink); }
.ami-btn[data-kind="primary"] { background: var(--ink); border-color: var(--ink); color: var(--surface); }
.ami-btn[data-kind="primary"]:hover { background: color-mix(in srgb, var(--ink) 86%, var(--surface)); }
.ami-btn[data-kind="quiet"] { border-color: transparent; background: transparent; }
.ami-btn[data-kind="quiet"]:hover { background: color-mix(in srgb, var(--ink) 8%, transparent); }
.ami-btn:is(:disabled, [aria-disabled="true"]) { opacity: 0.55; cursor: default; }
@media (pointer: coarse) { .ami-btn { min-height: 40px; } }
@media (prefers-reduced-motion: reduce) {
  .ami *, .ami *::before, .ami *::after { animation: none !important; transition: none !important; }
}
`;

/** Every component renders this first; React 19 keeps a single copy in <head>. */
function Base() {
  return <style href="ami-base-1" precedence="ami-base">{baseCss}</style>;
}

type MarkState = "queued" | "running" | "waiting" | "done" | "failed" | "stopped";

// Nine threads per state, row by row. Shape carries the meaning; colour only backs it up.
const MARKS: Record<MarkState, string> = {
  queued: "000010000",
  running: "010111010",
  waiting: "101101101",
  done: "111111111",
  failed: "101010101",
  stopped: "000111000",
};

const markCss = `
.ami-mark { display: inline-block; flex: none; width: 11px; height: 11px; color: var(--muted); }
.ami-mark svg { display: block; width: 100%; height: 100%; fill: currentColor; }
.ami-mark rect[data-off] { opacity: 0.2; }
.ami-mark[data-state="running"] { color: var(--sea); }
.ami-mark[data-state="waiting"] { color: var(--amber); }
.ami-mark[data-state="failed"] { color: var(--red); }
.ami-mark[data-state="done"] { color: var(--ink); }
.ami-mark[data-state="running"] rect:not([data-off]) { animation: ami-weave 1.2s steps(1) infinite; }
.ami-mark[data-state="running"] rect:nth-child(6) { animation-delay: 0.3s; }
.ami-mark[data-state="running"] rect:nth-child(8) { animation-delay: 0.6s; }
.ami-mark[data-state="running"] rect:nth-child(4) { animation-delay: 0.9s; }
.ami-mark[data-state="running"] rect:nth-child(5) { animation: none; }
@keyframes ami-weave { 0% { opacity: 0.25; } 25%, 100% { opacity: 1; } }
`;

function Mark({ state }: { state: MarkState }) {
  return (
    <span className="ami-mark" data-state={state} aria-hidden="true">
      <style href="ami-mark-1" precedence="ami-base">{markCss}</style>
      <svg viewBox="0 0 11 11">
        {[...MARKS[state]].map((on, i) => (
          <rect key={i} x={(i % 3) * 4} y={Math.floor(i / 3) * 4} width="3" height="3" data-off={on === "0" ? "" : undefined} />
        ))}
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
      <style href="ami-approval-1" precedence="ami">{css}</style>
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
.ami-approval { container-type: inline-size; position: relative; width: 100%; max-width: 480px; padding: 5px; border-radius: 11px; background: var(--bg); }
.ami-approval__label { padding: 4px 9px 7px; color: var(--muted); font-size: 12.5px; }
.ami-approval__card { border: 1px solid var(--line); border-radius: 7px; background: var(--surface); }
.ami-approval__head { display: flex; align-items: flex-start; gap: 11px; padding: 14px 15px 12px; }
.ami-approval__icon { flex: none; display: grid; place-items: center; width: 20px; height: 20px; }
.ami-approval__icon svg { width: 18px; height: 18px; }
.ami-approval__name { flex: 1; min-width: 0; }
.ami-approval__name h3 { font-size: 15px; font-weight: 700; line-height: 1.35; overflow-wrap: anywhere; }
.ami-approval__name p { color: var(--muted); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ami-approval__risk { flex: none; display: inline-flex; align-items: center; gap: 7px; font-size: 12.5px; font-weight: 500; line-height: 20px; color: var(--muted); }
.ami-approval__risk > span { display: inline-flex; gap: 1px; }
.ami-approval__risk i { width: 3px; height: 11px; background: currentColor; opacity: 0.25; }
.ami-approval__risk i[data-on] { opacity: 1; }
.ami-approval__risk[data-risk="medium"] { color: var(--amber); }
.ami-approval__risk[data-risk="high"] { color: var(--red); }
.ami-approval__preview { padding: 0 15px 12px; overflow-wrap: anywhere; }
.ami-approval dl { margin: 0 15px; padding: 9px 0; border-top: 1px solid var(--line); }
.ami-approval dl > div { display: grid; grid-template-columns: minmax(64px, 24%) minmax(0, 1fr); gap: 12px; padding: 2.5px 0; }
.ami-approval dt { color: var(--muted); }
.ami-approval dd { overflow-wrap: anywhere; }
.ami-approval__always { display: flex; align-items: center; gap: 8px; margin: 0 15px; padding: 10px 0 12px; border-top: 1px solid var(--line); cursor: pointer; }
.ami-approval__always input { width: 15px; height: 15px; margin: 0; accent-color: var(--indigo); }
.ami-approval__error { padding: 0 15px 12px; color: var(--red); }
.ami-approval__foot { display: flex; align-items: center; flex-wrap: wrap; gap: 8px; padding: 9px 5px 5px 10px; }
.ami-approval__card .ami-approval__foot { padding: 0 15px 14px; }
.ami-approval__clock { color: var(--muted); font-size: 12.5px; }
.ami-approval__clock[data-soon] { color: var(--amber); font-weight: 500; }
.ami-approval__buttons { display: flex; gap: 7px; margin-left: auto; }
.ami-approval kbd { font: inherit; font-size: 11.5px; opacity: 0.72; }
.ami-approval__done { display: flex; align-items: center; gap: 10px; padding: 9px 11px; border-radius: 7px; animation: ami-approval-in 240ms var(--ease); }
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
