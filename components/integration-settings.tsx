"use client";

import * as React from "react";

/*
 * Integration Settings: one connected service with its switch, key, address and time zone.
 * Nothing is saved until someone says so. Self-contained; MIT, amami-ui.
 */

export type IntegrationValues = { enabled: boolean; siteUrl: string; timeZone: string; apiKey: string };

export type IntegrationSettingsProps = {
  name: string;
  logo?: React.ReactNode;
  /** Small number next to the name */
  count?: number;
  /** Line under the name; a paused note takes its place while switched off */
  meta?: string;
  defaultValues?: Partial<IntegrationValues>;
  siteHint?: string;
  timeZones?: string[];
  /** Makes a key on your server, valid at once. Without it a random one is made and waits for Save. */
  onGenerateKey?: () => string | Promise<string>;
  onSave?: (values: IntegrationValues) => void | Promise<void>;
  /** The switch acts at once, without Save */
  onToggle?: (enabled: boolean) => void;
  className?: string;
};

/* amami:shared core motion roll act panel icon face */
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

const rollCss = `
.ami-roll { white-space: nowrap; font-variant-numeric: tabular-nums; }
.ami-roll [data-char]::before { content: attr(data-char); white-space: pre; }
.ami-roll i { position: relative; display: inline-block; line-height: round(1lh, 1px); font-style: normal; clip-path: inset(0 -0.1em); }
.ami-roll i::after { content: "0"; visibility: hidden; }
.ami-roll i::before {
  content: "0\\A 1\\A 2\\A 3\\A 4\\A 5\\A 6\\A 7\\A 8\\A 9"; position: absolute; top: 0; left: 0; white-space: pre;
  transform: translateY(calc(var(--d) * -10%)); transition: transform 700ms var(--ease);
}
[data-unseen] .ami-roll i { --d: 0 !important; }
`;

/** A formatted number whose digits roll to their new value. The plain text is in the page once, for reading and copying. */
function Roll({ text }: { text: string }) {
  const chars = Array.from(text);
  return (
    <span className="ami-roll">
      <style href="ami-roll-4" precedence="ami-base">{rollCss}</style>
      <span className="ami-sr">{text}</span>
      <span aria-hidden="true">
        {chars.map((c, i) => {
          const key = chars.length - i;
          return /[0-9]/.test(c) ? <i key={key} style={{ "--d": c } as React.CSSProperties} /> : <span key={key} data-char={c} />;
        })}
      </span>
    </span>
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

const ZONES = [
  "(GMT -08:00) Los Angeles", "(GMT -05:00) New York", "(GMT -03:00) São Paulo", "(GMT +00:00) London",
  "(GMT +01:00) Berlin", "(GMT +02:00) Cairo", "(GMT +05:30) Mumbai", "(GMT +08:00) Singapore", "(GMT +09:00) Tokyo",
];
const FIELDS = ["siteUrl", "timeZone", "apiKey"] as const;

/** "https://Shop.com/" is typed often enough to accept it */
const bare = (url: string) => url.trim().replace(/^https?:\/\//i, "").replace(/\/+$/, "").toLowerCase();
const siteError = (url: string) =>
  !bare(url) ? "Enter the address of your site" : /^([a-z0-9]([a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}(:\d+)?(\/\S*)?$/.test(bare(url)) ? "" : "This doesn't look like an address. Try something like shop.com";
const randomKey = () => `key_${Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, "0")).join("")}`;
const masked = (key: string) => `${"•".repeat(12)}${key.length > 8 ? key.slice(-4) : ""}`;

export function IntegrationSettings({
  name, logo, count, meta, defaultValues, siteHint = "Where your site lives, without https://", timeZones = ZONES, onGenerateKey, onSave, onToggle, className,
}: IntegrationSettingsProps) {
  const id = React.useId();
  const site = React.useRef<HTMLInputElement>(null);
  const [saved, setSaved] = React.useState<IntegrationValues>(() => ({ enabled: true, siteUrl: "", timeZone: timeZones[0] ?? "", apiKey: "", ...defaultValues }));
  const [now, setNow] = React.useState(saved);
  const [fresh, setFresh] = React.useState(false);
  const [copied, setCopied] = React.useState(false);
  const [checked, setChecked] = React.useState(false);
  const [said, setSaid] = React.useState("");
  const { busy, failed, run } = useAct();
  const changed = FIELDS.some((f) => now[f] !== saved[f]);
  const error = checked ? siteError(now.siteUrl) : "";
  const zones = timeZones.includes(now.timeZone) || !now.timeZone ? timeZones : [now.timeZone, ...timeZones];
  const set = (part: Partial<IntegrationValues>) => setNow((v) => ({ ...v, ...part }));

  React.useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 1800);
    return () => clearTimeout(timer);
  }, [copied]);

  const toggle = () => {
    const enabled = !now.enabled;
    set({ enabled });
    setSaved((v) => ({ ...v, enabled }));
    onToggle?.(enabled);
  };
  const generate = () => run("key", async () => {
    const apiKey = onGenerateKey ? await onGenerateKey() : randomKey();
    set({ apiKey });
    if (onGenerateKey) setSaved((v) => ({ ...v, apiKey }));
    setFresh(true);
    setCopied(false);
    setSaid("New key created. Copy it now, it is shown only once.");
  });
  const copy = () => run("copy", async () => { await navigator.clipboard.writeText(now.apiKey); setCopied(true); setSaid("Key copied"); });
  const save = (e: React.FormEvent) => {
    e.preventDefault();
    if (!changed) return;
    setChecked(true);
    if (siteError(now.siteUrl)) return site.current?.focus();
    const values = { ...now, siteUrl: bare(now.siteUrl) };
    run("save", () => onSave?.(values), () => {
      // Whatever was typed while saving stays a change
      setSaved((v) => ({ ...values, enabled: v.enabled }));
      setNow((v) => (v.siteUrl === now.siteUrl ? { ...v, siteUrl: values.siteUrl } : v));
      setFresh(false);
      setSaid("Changes saved");
      site.current?.focus();
    });
  };
  const discard = () => { setNow({ ...saved, enabled: now.enabled }); setChecked(false); if (now.apiKey !== saved.apiKey) setFresh(false); setSaid("Changes discarded"); site.current?.focus(); };

  return (
    <section className={cx("ami ami-panel ami-service", className)} aria-labelledby={`${id}-name`}>
      <Base />
      <PanelStyle />
      <MotionStyle />
      <style href="ami-service-1" precedence="ami">{css}</style>
      <header>
        <Face name={name} logo={logo} />
        <div>
          <h3 id={`${id}-name`}><b>{name}</b>{" "}{count !== undefined && <span><Roll text={count.toLocaleString("en-US")} /></span>}</h3>
          {(meta || !now.enabled) && <p key={String(now.enabled)} className="ami-swap">{now.enabled ? meta : "Paused, nothing is synced"}</p>}
        </div>
        <button type="button" role="switch" aria-checked={now.enabled} aria-label={`Sync ${name}`} onClick={toggle}><i /></button>
      </header>
      <div className="ami-fold" data-open={now.enabled || undefined} inert={!now.enabled}>
        <form onSubmit={save} noValidate>
          <div className="ami-service__fields">
            <div className="ami-service__field">
              <span id={`${id}-key`}>API key</span>
              <div>
                <div className="ami-service__key" role="group" aria-labelledby={`${id}-key`}>
                  <code key={now.apiKey + fresh} className="ami-swap" data-none={!now.apiKey || undefined}>{!now.apiKey ? "No key yet" : fresh ? now.apiKey : <><span aria-hidden="true">{masked(now.apiKey)}</span><span className="ami-sr">Hidden key{now.apiKey.length > 8 && ` ending in ${now.apiKey.slice(-4)}`}</span></>}</code>
                  {fresh && <button type="button" className="ami-btn" onClick={copy}><span key={String(copied)} className="ami-service__swap ami-swap"><Icon name={copied ? "check" : "copy"} size={14} />{copied ? "Copied" : "Copy"}</span></button>}
                  <button type="button" className="ami-btn" aria-disabled={busy === "key" || undefined} onClick={generate}>{busy === "key" ? "Creating…" : now.apiKey ? "Replace" : "Create key"}</button>
                </div>
                {failed === "key" ? <p role="alert" data-bad="">The key could not be created. Try again.</p>
                  : failed === "copy" ? <p role="alert" data-bad="">Copying is blocked here. Select the key and copy it yourself.</p>
                  : fresh && <p className="ami-in">Copy it now, it is shown only once.</p>}
              </div>
            </div>
            <div className="ami-service__field">
              <label htmlFor={`${id}-site`}>Site address</label>
              <div>
                <input
                  ref={site} id={`${id}-site`} className="ami-input" inputMode="url" autoComplete="off" spellCheck={false} value={now.siteUrl} aria-invalid={!!error} aria-describedby={`${id}-hint`}
                  onChange={(e) => set({ siteUrl: e.target.value })} onBlur={() => { if (now.siteUrl !== saved.siteUrl) setChecked(true); }}
                />
                <p id={`${id}-hint`} key={error ? "bad" : "hint"} className="ami-swap" data-bad={error ? "" : undefined}>{error || siteHint}</p>
              </div>
            </div>
            <div className="ami-service__field">
              <label htmlFor={`${id}-zone`}>Time zone</label>
              <div className="ami-service__select">
                <select id={`${id}-zone`} className="ami-input" value={now.timeZone} onChange={(e) => set({ timeZone: e.target.value })}>{zones.map((z) => <option key={z}>{z}</option>)}</select>
                <Icon name="down" size={14} />
              </div>
            </div>
          </div>
          <div className="ami-fold" data-open={changed || undefined} inert={!changed}>
            <div>
              <div className="ami-service__save">
                <span role={failed === "save" ? "alert" : undefined} data-bad={failed === "save" ? "" : undefined}>{failed === "save" ? "Not saved. Try again." : "Unsaved changes"}</span>
                <button type="button" className="ami-btn" onClick={discard} disabled={busy === "save"}>Discard</button>
                <button type="submit" className="ami-btn" data-kind="primary" aria-disabled={busy === "save" || undefined}>{busy === "save" ? "Saving…" : "Save changes"}</button>
              </div>
            </div>
          </div>
        </form>
      </div>
      <span className="ami-sr" aria-live="polite">{said}</span>
    </section>
  );
}

const css = `
.ami-service { container-type: inline-size; max-width: 640px; }
.ami-service > header { display: flex; align-items: center; gap: 12px; padding: 14px 16px; }
.ami-service > header > .ami-face { width: 36px; height: 36px; border-radius: 8px; font-size: 14px; }
.ami-service > header > div { flex: 1; min-width: 0; }
.ami-service h3 { display: flex; align-items: baseline; gap: 8px; font-size: 14px; }
.ami-service h3 > b { min-width: 0; font-weight: 600; letter-spacing: -0.02em; overflow-wrap: anywhere; }
.ami-service h3 > span { color: var(--muted); font-weight: 400; }
.ami-service header p { color: var(--muted); font-size: 12px; }
.ami-service [role="switch"] { flex: none; display: grid; place-items: center; width: 44px; height: 32px; margin-right: -6px; padding: 0; border: 0; border-radius: 6px; background: none; cursor: pointer; }
.ami-service [role="switch"] i { position: relative; width: 32px; height: 18px; border-radius: 9px; background: var(--muted); transition: background-color 200ms; }
.ami-service [role="switch"] i::after { content: ""; position: absolute; top: 2px; left: 2px; width: 14px; height: 14px; border-radius: 50%; background: var(--surface); transition: transform 200ms var(--ease); }
.ami-service [aria-checked="true"] i { background: var(--ink); }
.ami-service [aria-checked="true"] i::after { transform: translateX(14px); }
.ami-service__fields { display: grid; gap: 16px; padding: 16px; border-top: 1px solid var(--line); }
.ami-service__field { display: grid; grid-template-columns: 128px minmax(0, 1fr); gap: 6px 16px; }
.ami-service__field > :first-child { padding-top: 7px; font-weight: 500; }
.ami-service__field p { margin-top: 5px; color: var(--muted); font-size: 12px; }
.ami-service [data-bad] { color: var(--bad) !important; }
.ami-service__key { display: flex; gap: 8px; }
.ami-service__key code { flex: 1; min-width: 0; min-height: 34px; padding: 6px 10px; border: 1px solid var(--line); border-radius: 6px; background: var(--bg); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; user-select: all; }
.ami-service__key code[data-none] { color: var(--muted); font-family: inherit; font-size: inherit; user-select: auto; }
.ami-service__key .ami-btn { min-height: 34px; }
.ami-service__swap { display: inline-flex; align-items: center; gap: 6px; }
.ami-service__select { position: relative; }
.ami-service__select select { padding-right: 32px; appearance: none; text-overflow: ellipsis; }
.ami-service__select option { background: var(--surface); color: var(--ink); }
.ami-service__select svg { position: absolute; top: 10px; right: 10px; color: var(--muted); pointer-events: none; }
.ami-service__save { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; padding: 10px 16px; border-top: 1px solid var(--line); background: var(--bg); }
.ami-service__save span { flex: 1 0 auto; color: var(--body); }
.ami-service .ami-fold :focus-visible { outline-offset: 0; }
@container (max-width: 480px) {
  .ami-service__field { grid-template-columns: minmax(0, 1fr); }
  .ami-service__field > :first-child { padding-top: 0; }
  .ami-service__key { flex-wrap: wrap; }
  .ami-service__key code { flex-basis: 100%; }
  .ami-service__key .ami-btn { flex: 1; }
  .ami-service__save span { flex-basis: 100%; }
  .ami-service__save .ami-btn { flex: 1; }
}
`;
