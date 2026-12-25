"use client";

import * as React from "react";

/*
 * OTP Input: a one-time code in boxes, carried by one real input so paste, SMS autofill and screen
 * readers just work. Shakes on a wrong code and closes into "Verified". Self-contained; MIT, amami-ui.
 */

export type OtpStatus = "idle" | "verifying" | "error" | "success";
export type OtpInputProps = Omit<React.ComponentProps<"input">, "value" | "defaultValue" | "onChange" | "type" | "maxLength" | "size" | "readOnly"> & {
  length?: number;
  /** A dash in the middle, or after that many boxes */
  separator?: boolean | number;
  /** Digits only; false also takes letters, shown in capitals */
  numeric?: boolean;
  value?: string;
  defaultValue?: string;
  onChange?: (code: string) => void;
  /** The last box was filled: the place to start verifying */
  onComplete?: (code: string) => void;
  status?: OtpStatus;
  errorMessage?: React.ReactNode;
  /** Empties the boxes shortly after an error */
  clearOnError?: boolean;
  successLabel?: string;
  /** Shows a countdown that becomes a Resend button */
  onResend?: () => void;
  /** Seconds until the code can be sent again */
  resendIn?: number;
  align?: "start" | "center";
  /** Accessible name; the number of digits is added */
  label?: string;
};

/* amami:shared core controlled width motion */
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

function useControlled<T>(value: T | undefined, initial: T, onChange?: (next: T) => void) {
  const [inner, setInner] = React.useState(initial);
  const set = (next: T) => {
    if (value === undefined) setInner(next);
    onChange?.(next);
  };
  return [value === undefined ? inner : value, set] as const;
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
/* amami:end */

const still = () => !window.matchMedia || window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Seconds left of `from`, counting down again for every `round`. */
function useCountdown(from: number, round: number, active: boolean) {
  const [left, setLeft] = React.useState(from);
  React.useEffect(() => {
    if (!active) return;
    const end = Date.now() + from * 1000;
    const tick = () => {
      const next = Math.max(0, Math.ceil((end - Date.now()) / 1000));
      setLeft(next);
      if (!next) clearInterval(timer);
    };
    const timer = setInterval(tick, 1000);
    tick();
    return () => clearInterval(timer);
  }, [from, round, active]);
  return left;
}

export function OtpInput({
  length = 6, separator = false, numeric = true, value, defaultValue = "", onChange, onComplete, status = "idle", errorMessage = "That code didn't work. Try again.", clearOnError = true,
  successLabel = "Verified", onResend, resendIn = 30, align = "start", disabled = false, autoFocus = false, label = "Verification code", className, style, id: ownId,
  onKeyDown, onFocus, onBlur, onPaste, onClick, ref, ...rest
}: OtpInputProps) {
  const madeId = React.useId();
  const id = ownId ?? madeId;
  const size = Math.max(1, Math.min(12, Math.round(length) || 6));
  const clean = (text: string) => (numeric ? text.replace(/\D/g, "") : text.replace(/[^\p{L}\p{N}]/gu, "").toUpperCase()).slice(0, size);
  const [raw, setRaw] = useControlled(value, defaultValue, onChange);
  const code = clean(raw ?? "");
  const input = React.useRef<HTMLInputElement>(null);
  const row = React.useRef<HTMLDivElement>(null);
  const ring = React.useRef<HTMLElement>(null);
  const pill = React.useRef<HTMLSpanElement>(null);
  React.useImperativeHandle(ref, () => input.current!);
  const [spot, setSpot] = React.useState(code.length);
  const at = Math.min(spot, code.length, size - 1);
  const [focused, setFocused] = React.useState(false);
  /** Where the last edit began, so a pasted code fills box after box */
  const [first, setFirst] = React.useState(0);
  const [edited, setEdited] = React.useState(false);
  const [round, setRound] = React.useState(0);
  const locked = status === "verifying" || status === "success";
  const wrong = status === "error" && !edited;
  const left = useCountdown(Math.max(0, resendIn) || 0, round, !!onResend);
  const width = useWidth(row);

  // The browser's own selection sits on the active box, so typing there replaces its character
  const select = (i: number) => {
    const el = input.current;
    if (el && document.activeElement === el) el.setSelectionRange(i, Math.min(i + 1, el.value.length));
  };
  React.useLayoutEffect(() => { select(at); }, [at, code, focused]);
  const go = (i: number) => { const to = Math.max(0, Math.min(i, code.length, size - 1)); setSpot(to); select(to); };
  const edit = (next: string, to: number, from: number) => {
    setSpot(Math.max(0, to));
    setFirst(from);
    if (status === "error") setEdited(true);
    if (next === code) return;
    setRaw(next);
    if (next.length === size) onComplete?.(next);
  };

  React.useLayoutEffect(() => {
    const box = row.current?.querySelectorAll<HTMLElement>("[data-box]")[at];
    if (!box || !ring.current) return;
    ring.current.style.transform = `translateX(${box.offsetLeft}px)`;
    ring.current.style.width = `${box.offsetWidth}px`;
  }, [at, width, size, separator]);
  React.useEffect(() => { if (autoFocus) input.current?.focus({ preventScroll: true }); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const wipe = React.useRef(() => {});
  React.useEffect(() => { wipe.current = () => { setSpot(0); setFirst(0); if (code) setRaw(""); }; });
  React.useEffect(() => {
    setEdited(false);
    if (status !== "error" || !clearOnError) return;
    const timer = setTimeout(() => wipe.current(), 900);
    return () => clearTimeout(timer);
  }, [status, clearOnError]);
  React.useEffect(() => {
    const form = input.current?.form;
    if (!form || value !== undefined) return;
    const reset = () => { setSpot(defaultValue.length); setRaw(defaultValue); };
    form.addEventListener("reset", reset);
    return () => form.removeEventListener("reset", reset);
  });

  // On success one frame closes from the whole row into the pill
  const before = React.useRef(status);
  React.useLayoutEffect(() => {
    const was = before.current;
    before.current = status;
    const el = pill.current;
    if (status !== "success" || was === "success" || !el || !row.current || still()) return;
    const boxes = [...row.current.querySelectorAll<HTMLElement>("[data-box]")];
    const last = boxes[boxes.length - 1];
    const from = last.offsetLeft + last.offsetWidth - boxes[0].offsetLeft;
    const timing = { duration: 460, easing: "ease-in-out" };
    const to = el.offsetWidth;
    el.animate?.([{ width: `${from}px` }, { width: `${to}px` }], timing);
    const middle = el.offsetLeft + to / 2;
    for (const box of boxes) {
      const move = (middle - box.offsetLeft - box.offsetWidth / 2) * 0.85;
      box.animate?.([{ transform: "none", opacity: 1, visibility: "visible" }, { transform: `translateX(${move * 0.6}px)`, opacity: 0, offset: 0.5, visibility: "visible" }, { transform: `translateX(${move}px)`, opacity: 0, visibility: "visible" }], timing);
    }
  }, [status]);

  const dash = separator === true ? Math.floor(size / 2) : typeof separator === "number" ? separator : 0;
  const errorId = `${id}-error`;
  const flagged = wrong || rest["aria-invalid"] === true || rest["aria-invalid"] === "true";
  const name = rest["aria-label"] ?? `${label}, ${size} ${numeric ? "digits" : "characters"}`;
  return (
    <div className={cx("ami ami-otp", className)} style={style} data-status={status} data-align={align} data-disabled={disabled || undefined}>
      <Base />
      <MotionStyle />
      <style href="ami-otp-1" precedence="ami">{css}</style>
      <div className="ami-otp__stage">
        <input
          pattern={numeric ? `[0-9]{${size}}` : `.{${size}}`} title={rest.required ? `${size} ${numeric ? "digits" : "characters"}` : undefined}
          {...rest} ref={input} id={id} type="text" value={code} disabled={disabled} readOnly={locked} autoComplete="one-time-code" inputMode={numeric ? "numeric" : "text"} autoCapitalize={numeric ? undefined : "characters"} spellCheck={false}
          aria-label={rest["aria-labelledby"] ? undefined : name} aria-invalid={flagged || undefined} aria-describedby={cx(rest["aria-describedby"], wrong && !!errorMessage && errorId) || undefined} aria-busy={status === "verifying" || undefined}
          onFocus={(e) => { setFocused(true); onFocus?.(e); }} onBlur={(e) => { setFocused(false); onBlur?.(e); }}
          onChange={(e) => {
            if (locked) return;
            const next = clean(e.target.value);
            const caret = clean(e.target.value.slice(0, e.target.selectionStart ?? next.length)).length;
            edit(next, caret, next.length > code.length + 1 ? 0 : caret - 1);
          }}
          onPaste={(e) => {
            onPaste?.(e);
            if (e.defaultPrevented || locked) return;
            e.preventDefault();
            const text = clean(e.clipboardData.getData("text"));
            if (!text) return;
            const from = text.length >= size ? 0 : at;
            edit((code.slice(0, from) + text + code.slice(from + text.length)).slice(0, size), from + text.length, from);
          }}
          onClick={(e) => {
            onClick?.(e);
            const boxes = [...(row.current?.querySelectorAll<HTMLElement>("[data-box]") ?? [])];
            const under = boxes.findIndex((b) => e.clientX <= b.getBoundingClientRect().right);
            if (e.detail) go(under < 0 ? size : under);
          }}
          onKeyDown={(e) => {
            onKeyDown?.(e);
            if (e.defaultPrevented || locked || e.ctrlKey || e.metaKey || e.altKey) return;
            const el = e.currentTarget;
            const to = { ArrowLeft: at - 1, ArrowRight: at + 1, ArrowUp: at, ArrowDown: at, Home: 0, End: size }[e.key];
            if (to !== undefined && !e.shiftKey) go(to);
            // With more than one character selected the browser deletes the right thing itself
            else if (e.key === "Backspace" && (el.selectionEnd ?? 0) - (el.selectionStart ?? 0) < 2) {
              const gone = at < code.length ? at : at - 1;
              if (gone >= 0) edit(code.slice(0, gone) + code.slice(gone + 1), gone < code.length - 1 ? gone - 1 : gone, 0);
            } else return;
            e.preventDefault();
          }}
        />
        <div ref={row} className={cx("ami-otp__row", status === "verifying" && "ami-shimmer")} data-invalid={flagged || undefined} data-clearing={(wrong && clearOnError) || undefined} aria-hidden="true">
          {Array.from({ length: size }, (_, i) => (
            <React.Fragment key={i}>
              {dash > 0 && dash === i && <i className="ami-otp__dash" />}
              <span data-box="" data-full={i < code.length || undefined}>{code[i] && <b key={code[i]} style={{ "--n": Math.max(0, i - first) } as React.CSSProperties}>{code[i]}</b>}</span>
            </React.Fragment>
          ))}
          <i ref={ring} className="ami-otp__ring" data-on={(focused && !locked && !disabled) || undefined}>{at >= code.length && <u key={at} />}</i>
        </div>
        {status === "success" && (
          <span ref={pill} className="ami-otp__pill" aria-hidden="true"><svg viewBox="0 0 16 16"><path className="ami-draw" d="M3 8.5 6.5 12 13 4.5" pathLength={1} /></svg><span className="ami-swap">{successLabel}</span></span>
        )}
      </div>
      <div aria-live="polite">{wrong && errorMessage && <p id={errorId} className="ami-otp__error"><span>{errorMessage}</span></p>}</div>
      <span className="ami-sr" role="status">{status === "verifying" ? "Checking the code" : status === "success" ? successLabel : round > 0 ? `New code sent${round > 1 ? ` ${round} times` : ""}` : ""}</span>
      {onResend && (
        <p className="ami-otp__again">
          Didn't get a code?{" "}
          {left > 0 ? <span>Resend in {Math.floor(left / 60)}:{`${left % 60}`.padStart(2, "0")}</span>
            : <button type="button" disabled={disabled || status === "verifying"} onClick={() => { setRound(round + 1); onResend(); input.current?.focus(); }}>Resend</button>}
        </p>
      )}
    </div>
  );
}

const css = `
.ami-otp { width: 100%; min-width: 0; }
.ami-otp__stage { position: relative; direction: ltr; height: 44px; }
.ami-otp__stage > input { position: absolute; z-index: 2; inset: 0; width: 100%; height: 100%; margin: 0; padding: 0; border: 0; background: none; font-size: 16px; opacity: 0; cursor: text; }
.ami-otp__row { position: relative; z-index: 1; display: flex; align-items: center; gap: 8px; width: 100%; height: 100%; }
.ami-otp[data-align="center"] .ami-otp__row { justify-content: center; }
.ami-otp__row > [data-box] { display: grid; flex: 0 1 40px; place-items: center; min-width: 0; height: 44px; border: 1px solid var(--line); border-radius: 6px; background: var(--surface); font-size: 18px; transition: border-color 160ms; }
.ami-otp__row > [data-full] { border-color: var(--strong); }
.ami-otp__row[data-invalid] > [data-box] { border-color: var(--bad); }
.ami-otp__row b { font-weight: 500; animation: ami-otp-pop 220ms var(--ease) calc(var(--n) * 45ms) backwards; }
.ami-otp__row[data-clearing] b { animation: ami-otp-clear 220ms ease-in 660ms forwards; }
.ami-otp__row[data-invalid] { animation: ami-otp-shake 420ms ease-in-out; }
/* Codes read left to right everywhere, but start where the page starts */
[dir="rtl"] .ami-otp:not([data-align="center"]) .ami-otp__row { justify-content: flex-end; }
[dir="rtl"] .ami-otp:not([data-align="center"]) .ami-otp__pill { right: 0; left: auto; }
.ami-otp__dash { flex: none; width: 10px; height: 1px; background: var(--muted); }
.ami-otp__ring { position: absolute; top: 0; left: 0; display: grid; place-items: center; height: 44px; border-radius: 6px; outline: 2px solid var(--accent); outline-offset: -1px; opacity: 0; transition: transform 200ms var(--ease), width 200ms var(--ease), opacity 120ms; }
.ami-otp__ring[data-on] { opacity: 1; }
.ami-otp__row[data-invalid] > .ami-otp__ring { outline-color: var(--bad); }
.ami-otp__ring > u { width: 1px; height: 20px; background: var(--ink); animation: ami-otp-blink 1.1s ease-in-out infinite; }
.ami-otp__pill { position: absolute; inset-block: 0; left: 0; display: flex; align-items: center; justify-content: center; gap: 8px; width: max-content; padding: 0 16px 0 12px; border: 1px solid var(--ink); border-radius: 6px; background: var(--surface); font-weight: 500; white-space: nowrap; overflow: clip; }
.ami-otp[data-align="center"] .ami-otp__pill { right: 0; margin-inline: auto; }
.ami-otp__pill > svg { flex: none; width: 16px; height: 16px; fill: none; stroke: currentColor; stroke-width: 1.6; stroke-linecap: round; stroke-linejoin: round; }
.ami-otp__pill .ami-swap { animation-delay: 260ms; }
.ami-otp__pill .ami-draw { animation-duration: 420ms; animation-delay: 340ms; }
.ami-otp[data-status="success"] .ami-otp__row > * { visibility: hidden; }
.ami-otp[data-status="success"] input, .ami-otp[data-status="verifying"] input, .ami-otp[data-disabled] input { cursor: default; }
.ami-otp[data-disabled] [data-box] { background: var(--fill); color: var(--muted); }
.ami-otp__error { display: grid; padding-top: 8px; color: var(--bad); font-size: 12px; line-height: 16px; animation: ami-otp-open 260ms var(--ease); }
.ami-otp__error > span { min-height: 0; overflow: hidden; }
.ami-otp__again { padding-top: 8px; color: var(--muted); font-size: 12px; line-height: 20px; }
.ami-otp[data-align="center"] :is(.ami-otp__error, .ami-otp__again) { text-align: center; }
/* Keeps its room, so nothing below jumps */
.ami-otp[data-status="success"] .ami-otp__again { visibility: hidden; }
.ami-otp__again > button { padding: 0; border: 0; border-radius: 3px; background: none; color: var(--accent); font-weight: 500; cursor: pointer; }
.ami-otp__again > button:hover:enabled { text-decoration: underline; text-underline-offset: 3px; }
.ami-otp__again > button:disabled { color: var(--muted); cursor: default; }
@keyframes ami-otp-pop { from { opacity: 0; filter: blur(4px); transform: scale(0.7); } }
@keyframes ami-otp-clear { to { opacity: 0; filter: blur(3px); } }
@keyframes ami-otp-blink { 45% { opacity: 1; } 60%, 85% { opacity: 0; } }
@keyframes ami-otp-shake { 20% { transform: translateX(-6px); } 45% { transform: translateX(5px); } 70% { transform: translateX(-3px); } 88% { transform: translateX(1px); } }
@keyframes ami-otp-open { from { grid-template-rows: 0fr; padding-top: 0; opacity: 0; filter: blur(4px); } }
@media (pointer: coarse) { /* Keeps its room, so nothing below jumps */
.ami-otp[data-status="success"] .ami-otp__again { visibility: hidden; }
.ami-otp__again > button { padding: 8px 4px; margin: -8px -4px; } }
`;
