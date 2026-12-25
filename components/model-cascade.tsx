"use client";

import * as React from "react";

/*
 * Model Cascade: requests start at the cheapest model and move on only when it isn't sure. One
 * square per request, in the tier that settled it. Self-contained; MIT, amami-ui.
 */

export type CascadeTone = "blue" | "purple" | "pink" | "teal" | "orange" | "green";

export type CascadeTier = {
  id: string;
  name: string;
  /** What it does here */
  subtitle?: string;
  kind?: "model" | "person";
  tone?: CascadeTone;
  /** Time one request takes here, in ms */
  latencyMs: number;
  /** What 1,000 requests cost here, in dollars */
  costPer1k: number;
  logo?: React.ReactNode;
};

export type CascadeItem = {
  id: string;
  /** The tier that settled it; every tier before it saw it too */
  tier: string;
  title: string;
  text?: string;
  source?: { name: string; logo?: React.ReactNode };
  output?: { name: string; value: string };
};

export type ModelCascadeProps = {
  /** The latest requests, oldest first */
  items: CascadeItem[];
  /** In the order a request goes through them */
  tiers: CascadeTier[];
  /** The tier the cost is compared with, as if it took everything; the last model by default */
  baseline?: string;
  /** How many of the latest requests are shown and counted */
  window?: number;
  title?: string;
  className?: string;
};

/* amami:shared core money series pick panel face motion seen roll */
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

/** $0.042, $1.20, $1,280 */
function formatMoney(n: number, currency = "$") {
  const size = Math.abs(Number.isFinite(n) ? n : 0);
  const digits = size === 0 || size >= 1000 ? 0 : size < 0.1 ? 3 : 2;
  return `${n < 0 ? "-" : ""}${currency}${size.toLocaleString("en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits })}`;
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
/* amami:end */

const TONES: CascadeTone[] = ["blue", "teal", "orange", "pink", "purple", "green"];
const real = (n: number) => (Number.isFinite(n) && n > 0 ? n : 0);

/** Whole percentages that add up to 100. */
function percents(counts: number[]) {
  const total = counts.reduce((a, b) => a + b, 0);
  if (!total) return counts.map(() => 0);
  const exact = counts.map((n) => (n / total) * 100);
  const out = exact.map(Math.floor);
  const order = exact.map((n, i) => ({ i, rest: n - out[i] })).sort((a, b) => b.rest - a.rest);
  const left = 100 - out.reduce((a, b) => a + b, 0);
  for (let k = 0; k < left; k++) out[order[k].i]++;
  return out;
}

const time = (ms: number) => {
  const n = real(ms);
  const round = (x: number) => `${x < 10 ? +x.toFixed(1) : Math.round(x)}`;
  if (n < 999.5) return `${round(n)} ms`;
  if (n < 59_950) return `${round(n / 1000)} s`;
  return n < 3_570_000 ? `${round(n / 60_000)} min` : `${round(n / 3_600_000)} h`;
};
const median = (list: number[]) => {
  const s = [...list].sort((a, b) => a - b);
  const mid = s.length >> 1;
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
};

export function ModelCascade({ items, tiers, baseline, window: span = 120, title = "Model cascade", className }: ModelCascadeProps) {
  const root = React.useRef<HTMLElement>(null);
  useSeen(root);
  const level = new Map(tiers.map((t, i) => [t.id, i]));
  const keep = Math.max(1, Math.floor(real(span)) || 120);
  const recent = items.filter((x) => level.has(x.tier)).slice(-keep);
  const last = recent.at(-1);
  const stop = last ? level.get(last.tier)! : -1;
  const counts = tiers.map((t) => recent.filter((x) => x.tier === t.id).length);
  const share = percents(counts);
  // Everyone a request passed through took time and money for it
  const seen = tiers.map((_, i) => counts.slice(i).reduce((a, b) => a + b, 0));
  const spent = (person: boolean) => recent.length
    ? tiers.reduce((sum, t, i) => sum + ((t.kind === "person") === person ? (seen[i] / recent.length) * real(t.costPer1k) : 0), 0)
    : 0;
  const waits = recent.map((x) => tiers.slice(0, level.get(x.tier)! + 1).reduce((n, t) => n + real(t.latencyMs), 0));

  const models = tiers.filter((t) => t.kind !== "person");
  const base = tiers.find((t) => t.id === baseline) ?? models.at(-1);
  const people = spent(true);
  // Against a person, compare the whole bill; against a model, only what models cost
  const cost = spent(false) + (base?.kind === "person" ? people : 0);
  const full = real(base?.costPer1k ?? 0);
  const saved = full > 0 ? Math.round((1 - cost / full) * 100) : 0;

  return (
    <section ref={root} className={cx("ami ami-panel ami-cascade", className)} aria-label={title}>
      <Base />
      <MotionStyle />
      <PanelStyle />
      <SeriesStyle />
      <style href="ami-cascade-1" precedence="ami">{css}</style>
      <header className="ami-head">
        <h3>{title}</h3>
        <span>{recent.length ? `Last ${recent.length} ${recent.length === 1 ? "request" : "requests"}` : "No requests yet"}</span>
      </header>

      <div className="ami-cascade__flow">
        <div className="ami-cascade__in">
          {last ? (
            <React.Fragment key={last.id}>
              <p className="ami-swap"><span>Newest request</span>{last.source && <span className="ami-cascade__from">{last.source.logo}{last.source.name}</span>}</p>
              <h4 className="ami-swap" style={{ animationDelay: "50ms" }}>{last.title}</h4>
              {last.text && <p className="ami-cascade__text ami-swap" style={{ animationDelay: "100ms" }}>{last.text}</p>}
              <p className="ami-cascade__out ami-swap" style={{ animationDelay: "150ms" }}>
                {last.output && <span>{last.output.name} <b>{last.output.value}</b></span>}
                <span>Settled by {tiers[level.get(last.tier)!].name}</span>
              </p>
            </React.Fragment>
          ) : <p>{tiers.length ? "Requests show up here as they come in." : "Add tiers to see where requests stop."}</p>}
        </div>

        <ol>
          {tiers.map((t, i) => {
            const person = t.kind === "person";
            const passed = seen[i + 1] ?? 0;
            return (
              <li key={t.id} style={{ "--dye": series(t.tone ? TONES.indexOf(t.tone) : i) } as React.CSSProperties}>
                {i <= stop && <span key={last!.id} className="ami-cascade__run" data-end={i === stop || undefined} style={{ "--at": i } as React.CSSProperties} aria-hidden="true"><i /></span>}
                <div className="ami-cascade__tier">
                  {i <= stop && <span key={last!.id} className="ami-cascade__tint" style={{ "--at": i } as React.CSSProperties} aria-hidden="true" />}
                  <Face name={t.name} logo={t.logo} />
                  <div className="ami-cascade__who">
                    <h4 title={t.name}>{t.name}</h4>
                    {t.subtitle && <p>{t.subtitle}</p>}
                  </div>
                  <p className="ami-cascade__share"><b><Roll text={`${share[i]}%`} /></b> <span>{counts[i]} settled</span></p>
                  <p className="ami-cascade__rate">
                    <span>{time(t.latencyMs)}<span className="ami-sr"> per request, </span></span>
                    <span>{person ? `${formatMoney(real(t.costPer1k) / 1000)} each` : `${formatMoney(real(t.costPer1k))} per 1,000`}</span>
                  </p>
                  <div className="ami-cascade__squares" aria-hidden="true">
                    {recent.map((x, n) => x.tier === t.id && <i key={`${x.id}-${n}`} data-new={x === last || undefined} style={x === last ? { "--at": i } as React.CSSProperties : undefined} />)}
                  </div>
                </div>
                {i < tiers.length - 1 && <p className="ami-cascade__pass">{passed ? `${passed} not settled, passed on` : "Nothing passed on"}</p>}
              </li>
            );
          })}
        </ol>
      </div>

      {recent.length > 0 && (
        <dl className="ami-cascade__sum">
          <div>
            <dt>{base?.kind === "person" ? "Cost" : "Model cost"} per 1,000 requests</dt>
            <dd><b><Roll text={formatMoney(cost)} /></b>{people > 0 && base?.kind !== "person" && <span>plus {formatMoney(people)} for people</span>}</dd>
          </div>
          {base && full > 0 && (
            <div>
              <dt>If {base.name} took everything</dt>
              <dd><b>{formatMoney(full)}</b>{saved !== 0 && <span data-good={saved > 0 || undefined}>{saved > 0 ? `${saved}% saved` : `${-saved}% more with the cascade`}</span>}</dd>
            </div>
          )}
          <div><dt>Median time to an answer</dt><dd><b><Roll text={time(median(waits))} /></b></dd></div>
        </dl>
      )}
      <span className="ami-sr" role="status">
        {last && `${last.title}: settled by ${tiers[level.get(last.tier)!].name}${last.output ? `, ${last.output.name} ${last.output.value}` : ""}`}
      </span>
    </section>
  );
}

const css = `
.ami-cascade { container-type: inline-size; }
.ami-cascade__flow { padding: 16px; }
.ami-cascade__in { position: relative; padding: 11px 14px 12px; border: 1px solid var(--line); border-radius: 8px; background: var(--bg); color: var(--muted); }
.ami-cascade__in > p:first-child { display: flex; justify-content: space-between; gap: 12px; font-size: 12px; }
.ami-cascade__from { display: inline-flex; align-items: center; gap: 5px; min-width: 0; }
.ami-cascade__from svg { width: 14px; height: 14px; }
.ami-cascade h4 { font-size: 14px; font-weight: 500; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ami-cascade__in h4 { margin-top: 2px; color: var(--ink); }
.ami-cascade__in .ami-cascade__text { display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; color: var(--body); }
.ami-cascade__out { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 2px 16px; margin-top: 8px; font-size: 12px; }
.ami-cascade__out b { margin-left: 4px; color: var(--ink); font-weight: 500; }
/* The rail runs down the middle of the faces: 12px in, 26px wide */
.ami-cascade ol { padding: 18px 0 0; }
.ami-cascade li { position: relative; }
.ami-cascade li::before { content: ""; position: absolute; left: 24px; top: 0; bottom: 0; border-left: 1px solid var(--strong); }
.ami-cascade li:first-child::before { top: -18px; }
.ami-cascade li:last-child::before { bottom: auto; height: 14px; }
/* A light follows the newest request down the rail, 420ms per tier */
.ami-cascade__run { position: absolute; left: 23px; top: 0; bottom: 0; width: 3px; overflow: clip; }
.ami-cascade li:first-child .ami-cascade__run { top: -18px; }
.ami-cascade__run[data-end] { bottom: auto; height: 14px; }
.ami-cascade li:first-child .ami-cascade__run[data-end] { height: 32px; }
.ami-cascade__run i { position: absolute; inset: 0 0 auto; height: max(12px, 40%); border-radius: 2px; background: var(--dye); transform: translateY(-101%); animation: ami-cascade-run 420ms linear calc(var(--at) * 420ms); }
@keyframes ami-cascade-run { to { transform: translateY(260%); } }
.ami-cascade__tint { position: absolute; z-index: -1; inset: -4px -8px -6px 4px; border-radius: 8px; background: color-mix(in srgb, var(--dye) 14%, transparent); opacity: 0; animation: ami-cascade-tint 800ms ease-out calc(var(--at) * 420ms + 160ms); }
@keyframes ami-cascade-tint { 30% { opacity: 1; } }
[data-unseen] :is(.ami-cascade__run i, .ami-cascade__tint, .ami-cascade__squares i) { animation-play-state: paused; }
.ami-cascade__tier { position: relative; isolation: isolate; display: grid; grid-template: "face who share" auto "face rate rate" auto "face squares squares" auto / 26px minmax(0, 1fr) auto; gap: 2px 12px; padding: 0 0 0 12px; }
.ami-cascade__tier .ami-face { grid-area: face; position: relative; margin-top: 6px; }
.ami-cascade__who { grid-area: who; min-width: 0; }
.ami-cascade__who p, .ami-cascade__rate, .ami-cascade__share > span { color: var(--muted); font-size: 12px; }
.ami-cascade__share { grid-area: share; display: grid; justify-items: end; white-space: nowrap; }
.ami-cascade__share b { font-weight: 600; line-height: 20px; }
.ami-cascade__rate { grid-area: rate; display: flex; flex-wrap: wrap; gap: 0 14px; }
.ami-cascade__squares { grid-area: squares; display: flex; flex-wrap: wrap; align-content: flex-start; gap: 2px; min-height: 9px; margin-top: 7px; }
.ami-cascade__squares i { width: 9px; height: 9px; border-radius: 2px; background: color-mix(in srgb, var(--dye) 55%, var(--surface)); }
.ami-cascade__squares i[data-new] { background: var(--dye); outline: 1px solid var(--ink); outline-offset: 1px; animation: ami-cascade-in 420ms var(--ease) calc(var(--at) * 420ms + 260ms) backwards; }
@keyframes ami-cascade-in { from { transform: translateX(40px); opacity: 0; } }
.ami-cascade__pass { padding: 12px 0 12px 50px; color: var(--muted); font-size: 12px; }
.ami-cascade__sum { display: grid; gap: 12px 24px; padding: 14px 16px; border-top: 1px solid var(--line); }
.ami-cascade__sum dt { color: var(--muted); font-size: 12px; }
.ami-cascade__sum dd { display: flex; flex-wrap: wrap; align-items: baseline; gap: 0 8px; }
.ami-cascade__sum b { font-size: 20px; font-weight: 600; letter-spacing: -0.03em; }
.ami-cascade__sum dd > span { color: var(--muted); font-size: 12px; }
.ami-cascade__sum dd > span[data-good] { color: var(--good); }
@container (min-width: 620px) {
  .ami-cascade__tier { grid-template: "face who squares rate share" auto / 26px 168px minmax(0, 1fr) 104px 64px; gap: 0 16px; align-items: start; }
  .ami-cascade__rate { display: grid; justify-items: end; padding-top: 1px; white-space: nowrap; }
  .ami-cascade__squares { margin-top: 5px; }
  .ami-cascade__pass { padding-left: 54px; }
  .ami-cascade__sum { grid-template-columns: repeat(3, minmax(0, 1fr)); }
}
`;
