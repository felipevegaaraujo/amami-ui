"use client";

import * as React from "react";

/*
 * Avatar: a picture or initials for a person, a square for a workspace, a 3 by 3 pixel mark
 * for an agent, and a group that ends in +N. Self-contained; MIT, amami-ui.
 */

export type AvatarSize = 20 | 24 | 32 | 40;
export type AvatarStatus = "online" | "away" | "busy";

export type AvatarProps = Omit<React.ComponentProps<"span">, "children" | "color"> & {
  /** Gives the initials, the accessible name and the colour. Without it: an outline of a person */
  name?: string;
  src?: string;
  size?: AvatarSize;
  /** circle for people, square for workspaces and agents */
  shape?: "circle" | "square";
  status?: AvatarStatus;
  kind?: "person" | "agent";
  /** A stable id for the colour and an agent's pattern, so a rename keeps them */
  seed?: string;
  /** agent: the mark's colour */
  color?: string;
  /** agent: the squares twinkle while it works */
  working?: boolean;
};

export type AvatarGroupProps = React.ComponentProps<"span"> & {
  /** How many show before the rest becomes +N */
  max?: number;
  size?: AvatarSize;
  /** How many there are in all, when only the first few are passed */
  total?: number;
};

/* amami:shared core series pick icon */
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

// Six colours for telling things apart (agents, models, series). Fixed order, checked for
// colour-blind separation in both themes. Fills and lines only: text stays in --ink or --muted.
const seriesCss = `
.ami { --c1: #0070f3; --c2: #008573; --c3: #d98200; --c4: #eb367f; --c5: #7928ca; --c6: #5f8f00; --c0: #8f8f8f; }
:is(.dark, [data-theme="dark"]) .ami { --c1: #3291ff; --c2: #0f9482; --c3: #d98a1a; --c4: #eb367f; --c5: #9d5bd2; --c6: #7da32b; --c0: #7d7d7d; }
`;

function SeriesStyle() {
  return <style href="ami-series-2" precedence="ami-base">{seriesCss}</style>;
}

/** Colour for the i-th thing; a seventh and later share the neutral "other". */
const series = (i: number) => `var(--c${i >= 0 && i < 6 ? i + 1 : 0})`;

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

const GroupSize = React.createContext<AvatarSize | undefined>(undefined);

function hash(text: string) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  // Mix the high bits down, so similar ids still differ in the low ones
  h ^= h >>> 15;
  h = Math.imul(h, 2246822507);
  return (h ^ (h >>> 13)) >>> 0;
}

const graphemes = (text: string) => (typeof Intl !== "undefined" && "Segmenter" in Intl
  ? [...new Intl.Segmenter(undefined, { granularity: "grapheme" }).segment(text)].map((s) => s.segment)
  : Array.from(text));
const SUFFIX = /^(jr|sr|ii|iii|iv|phd|md)\.?$/i;

/** First and last word; small avatars have room for the first one only. */
function initials(name: string, one: boolean) {
  const words = name.trim().split(/\s+/).map((w) => w.replace(/^[^\p{L}\p{N}\p{Extended_Pictographic}\p{Regional_Indicator}]+/u, "")).filter(Boolean);
  const first = graphemes(words[0] ?? "")[0] ?? "";
  if (one || /^[\p{Extended_Pictographic}\p{Regional_Indicator}]/u.test(first)) return first.toUpperCase();
  const rest = words.slice(1).filter((w) => !SUFFIX.test(w.replace(/[,)]+$/, "")));
  return (first + (graphemes(rest[rest.length - 1] ?? "")[0] ?? "")).toUpperCase();
}

/** Nine cells, mirrored left to right, with something in every row and at least one gap. */
function pattern(seed: string) {
  const bits = hash(seed);
  const cells = Array.from({ length: 9 }, (_, i) => {
    const x = i % 3;
    return ((bits >> (Math.floor(i / 3) * 2 + (x === 1 ? 1 : 0))) & 1) === 1;
  });
  for (const row of [0, 3, 6]) if (!cells[row] && !cells[row + 1]) cells[row + 1] = true;
  if (cells.filter(Boolean).length < 4) cells[0] = cells[2] = true;
  if (cells.every(Boolean)) cells[1] = false;
  return cells;
}

function AgentMark({ seed }: { seed: string }) {
  return (
    <svg className="ami-avatar__mark" viewBox="0 0 11 11" aria-hidden="true">
      {pattern(seed).map((on, i) => {
        const x = i % 3;
        const y = Math.floor(i / 3);
        return on && <rect key={i} x={x * 4} y={y * 4} width="3" height="3" rx="0.6" style={{ "--i": x + y } as React.CSSProperties} />;
      })}
    </svg>
  );
}

export function Avatar({
  name, src, size, shape, status, kind = "person", seed, color, working, className, style, "aria-label": label, "aria-hidden": hidden, ...props
}: AvatarProps) {
  const groupSize = React.useContext(GroupSize);
  const px = groupSize ?? size ?? 32;
  const agent = kind === "agent";
  // Which src the answer is about, so a new one starts over
  const [picture, setPicture] = React.useState<{ src?: string; ok: boolean }>({ ok: false });
  const known = picture.src === src ? picture.ok : undefined;
  const img = React.useRef<HTMLImageElement>(null);
  // It may have loaded or failed before React was there to hear it
  React.useEffect(() => {
    if (src && img.current?.complete) setPicture({ src, ok: img.current.naturalWidth > 0 });
  }, [src]);

  const who = name?.trim() ?? "";
  const says = label ?? ([who, status].filter(Boolean).join(", ") || undefined);
  const silent = hidden ?? (says ? undefined : true);
  const key = seed ?? who;
  const tone = agent ? (color ?? "var(--c1)") : key ? series(hash(key) % 6) : undefined;

  return (
    <span
      {...props}
      className={cx("ami ami-avatar", className)}
      role={silent ? undefined : "img"} aria-label={silent ? undefined : says} aria-hidden={silent}
      data-shape={shape ?? (agent ? "square" : "circle")} data-kind={kind} data-working={(agent && working) || undefined}
      style={{ "--size": `${px}px`, ...(tone && { "--tone": tone }), ...style } as React.CSSProperties}
    >
      <Base />
      <SeriesStyle />
      <style href="ami-avatar-1" precedence="ami">{css}</style>
      <span className="ami-avatar__face" aria-hidden="true">
        {agent ? <AgentMark seed={key} /> : initials(who, px < 32) || <Icon name="user" size={Math.round(px * 0.6)} />}
        {src && known !== false && (
          <img
            key={src} ref={img} src={src} alt="" draggable={false} data-ready={known || undefined}
            onLoad={() => setPicture({ src, ok: true })} onError={() => setPicture({ src, ok: false })}
          />
        )}
      </span>
      {status && <span className="ami-avatar__dot" data-status={status} aria-hidden="true" />}
    </span>
  );
}

export function AvatarGroup({ max = 4, size = 32, total, className, style, children, ...props }: AvatarGroupProps) {
  const all = React.Children.toArray(children);
  const shown = all.slice(0, Math.max(0, max));
  const more = Math.max(all.length, Number.isFinite(total) ? Math.floor(total!) : 0) - shown.length;
  return (
    <GroupSize.Provider value={size}>
      <span role="group" {...props} className={cx("ami ami-avatar-group", className)} style={{ "--size": `${size}px`, ...style } as React.CSSProperties}>
        <Base />
        <style href="ami-avatar-1" precedence="ami">{css}</style>
        {shown}
        {more > 0 && <span className="ami-avatar__more" role="img" aria-label={`${more} more`}><span aria-hidden="true">+{Math.min(more, 99)}{more > 99 && "+"}</span></span>}
      </span>
    </GroupSize.Provider>
  );
}

const css = `
.ami-avatar { position: relative; display: inline-flex; flex: none; width: var(--size); height: var(--size); border-radius: 50%; line-height: 1; vertical-align: middle; user-select: none; }
.ami-avatar[data-shape="square"] { border-radius: calc(var(--size) * 0.22); }
.ami-avatar__face { position: relative; display: grid; place-items: center; width: 100%; height: 100%; border-radius: inherit; overflow: hidden; background: var(--fill); color: var(--ink); font-size: clamp(11px, calc(var(--size) * 0.5), max(12px, calc(var(--size) * 0.38))); font-weight: 500; letter-spacing: -0.02em; }
.ami-avatar[style*="--tone"] .ami-avatar__face { background: color-mix(in srgb, var(--tone) 16%, var(--surface)); }
.ami-avatar[data-kind="agent"] .ami-avatar__face { background: var(--surface); }
.ami-avatar__face::after { content: ""; position: absolute; inset: 0; border: 1px solid color-mix(in srgb, var(--ink) 9%, transparent); border-radius: inherit; }
.ami-avatar__face > .ami-icon { color: var(--muted); }
.ami-avatar__face > img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; opacity: 0; transition: opacity 240ms var(--ease); }
.ami-avatar__face > img[data-ready] { opacity: 1; }
.ami-avatar__mark { width: 54%; height: 54%; fill: var(--tone); }
.ami-avatar[data-working] .ami-avatar__mark rect { animation: ami-avatar-wave 1.2s ease-in-out calc(var(--i) * 130ms) infinite; }
@keyframes ami-avatar-wave { 0%, 60%, 100% { opacity: 1; } 30% { opacity: 0.2; } }
/* The states differ in shape as well: full, hollow, barred */
.ami-avatar__dot { position: absolute; inset-inline-end: -1px; bottom: -1px; display: grid; place-items: center; width: max(7px, calc(var(--size) * 0.28)); aspect-ratio: 1; border-radius: 50%; background: var(--good); box-shadow: 0 0 0 2px var(--ami-avatar-ring, var(--surface)); }
.ami-avatar__dot[data-status="away"] { border: max(2px, calc(var(--size) * 0.07)) solid var(--warn); background: var(--ami-avatar-ring, var(--surface)); }
.ami-avatar__dot[data-status="busy"] { background: var(--bad); }
.ami-avatar__dot[data-status="busy"]::after { content: ""; width: 56%; height: max(1.5px, 20%); border-radius: 1px; background: var(--ami-avatar-ring, var(--surface)); }
.ami-avatar-group { display: inline-flex; align-items: center; vertical-align: middle; }
.ami-avatar-group > .ami-avatar, .ami-avatar__more { box-shadow: 0 0 0 2px var(--ami-avatar-ring, var(--surface)); }
.ami-avatar-group > * + * { margin-inline-start: calc(var(--size) * -0.22); }
.ami-avatar__more { position: relative; display: inline-grid; flex: none; place-items: center; min-width: var(--size); height: var(--size); padding: 0 calc(var(--size) * 0.16); border-radius: 99px; background: var(--fill); color: var(--body); font-size: max(11px, calc(var(--size) * 0.36)); font-weight: 500; line-height: 1; }
@media (forced-colors: active) { .ami-avatar__face { border: 1px solid; } }
`;
