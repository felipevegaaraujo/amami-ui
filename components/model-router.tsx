"use client";

import * as React from "react";

/*
 * Model Router: how a gateway splits its traffic. Each band is as thick as that model's share and
 * ends at its row; try a strategy, see the price, deploy it. Self-contained; MIT, amami-ui.
 */

export type RouterModel = {
  id: string;
  name: string;
  provider?: string;
  logo?: React.ReactNode;
  color?: string;
  /** 95th percentile latency in seconds */
  p95: number;
  /** Dollars per 1K tokens */
  cost: number;
};
/** Shares are parts of the traffic by model id, scaled to add up to 100% */
export type RouterStrategy = { id: string; label: string; shares: Partial<Record<string, number>> };
export type RouterFallback = { enabled: boolean; from: string; to: string };
export type RouterPolicy = { strategy: string; fallback: RouterFallback };

export type ModelRouterProps = {
  models: RouterModel[];
  strategies: RouterStrategy[];
  /** The policy that is live now */
  live?: Partial<RouterPolicy>;
  /** Goes up by one with every deploy */
  version?: number;
  /** Where it runs, e.g. "chat-prod" */
  environment?: string;
  /** Return a promise to show Deploying until it settles; a rejection keeps the changes */
  onDeploy?: (policy: RouterPolicy) => void | Promise<unknown>;
  onChange?: (policy: RouterPolicy) => void;
  title?: string;
  className?: string;
};

/* amami:shared core mark width series pick panel face act firm motion seen roll tween */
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

/** Eases a list of numbers to its new values, for chart points and bar sizes. Extra points start at the last one. */
function useTween(to: number[], ms = 500) {
  const key = to.join();
  const [now, setNow] = React.useState(to);
  const at = React.useRef(to);
  React.useEffect(() => {
    const from = at.current;
    const quiet = !window.matchMedia || window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const show = (next: number[]) => { at.current = next; setNow(next); };
    if (quiet || !from.length || from.join() === key) return show(to);
    let frame = 0;
    const start = performance.now();
    const step = (time: number) => {
      const t = Math.min(1, Math.max(0, (time - start) / ms));
      const eased = 1 - (1 - t) ** 3;
      show(to.map((v, i) => { const a = from[i] ?? from[from.length - 1]; return t === 1 || !Number.isFinite(a) ? v : a + (v - a) * eased; }));
      if (t < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `key` stands for `to`
  }, [key, ms]);
  // Never hand out a list of the wrong length
  return now.length === to.length ? now : to;
}
/* amami:end */

const ROW = 52;
const price = (n: number) => `$${(Number.isFinite(n) ? n : 0).toFixed(4)}`;
const same = (a: RouterPolicy, b: RouterPolicy) =>
  a.strategy === b.strategy && a.fallback.enabled === b.fallback.enabled && a.fallback.from === b.fallback.from && a.fallback.to === b.fallback.to;

/** Exact shares that add up to 1; a strategy without any splits evenly. */
function split(models: RouterModel[], strategy?: RouterStrategy) {
  const raw = models.map((m) => { const n = strategy?.shares?.[m.id] ?? 0; return Number.isFinite(n) && n > 0 ? n : 0; });
  const total = raw.reduce((a, b) => a + b, 0);
  return raw.map((n) => (total ? n / total : 1 / models.length));
}
/** Whole percentages that add up to 100. */
function percents(shares: number[]) {
  const out = shares.map((s) => Math.floor(s * 100 + 1e-9));
  const order = shares.map((s, i) => ({ i, rest: s * 100 - out[i] })).sort((a, b) => b.rest - a.rest);
  const left = shares.length ? 100 - out.reduce((a, b) => a + b, 0) : 0;
  for (let k = 0; k < left; k++) out[order[k % order.length].i]++;
  return out;
}

export function ModelRouter({
  models, strategies, live, version, environment, onDeploy, onChange, title = "Model router", className,
}: ModelRouterProps) {
  const id = React.useId();
  const root = React.useRef<HTMLElement>(null);
  useSeen(root);
  const [over, setOver] = React.useState<number | null>(null);
  const flow = React.useRef<HTMLDivElement>(null);
  const deploy = React.useRef<HTMLButtonElement>(null);
  const width = useWidth(flow);
  const { busy, failed, run } = useAct();

  // A policy that only names strategies and models we have, and never the same model twice
  const sound = (p?: Partial<RouterPolicy>): RouterPolicy => {
    const has = (x?: string) => models.some((m) => m.id === x);
    const from = has(p?.fallback?.from) ? p!.fallback!.from : models[0]?.id ?? "";
    const to = has(p?.fallback?.to) && p!.fallback!.to !== from ? p!.fallback!.to : models.find((m) => m.id !== from)?.id ?? "";
    return {
      strategy: strategies.some((s) => s.id === p?.strategy) ? p!.strategy! : strategies[0]?.id ?? "",
      fallback: { enabled: models.length > 1 && !!p?.fallback?.enabled, from, to },
    };
  };
  const given = JSON.stringify([live, version]);
  const [shipped, setShipped] = React.useState<{ given: string; policy: RouterPolicy; version?: number } | null>(null);
  const [draft, setDraft] = React.useState<RouterPolicy | null>(null);
  // What was deployed here counts until the props say something new
  const ours = shipped?.given === given ? shipped : null;
  const base = ours?.policy ?? sound(live);
  const nowVersion = ours ? ours.version : version;
  const policy = sound(draft ?? base);
  const changed = !same(policy, base);

  const edit = (next: RouterPolicy) => {
    if (busy) return;
    setDraft(next);
    onChange?.(next);
  };
  const ship = () => {
    if (!changed) return;
    void run("deploy", () => onDeploy?.(policy), () => {
      setShipped({ given, policy, version: version === undefined ? undefined : (nowVersion ?? 0) + 1 });
      setDraft(null);
    });
  };

  const shares = split(models, strategies.find((s) => s.id === policy.strategy));
  const shown = percents(shares);
  const blend = (list: number[]) => list.reduce((n, s, i) => n + s * (Number.isFinite(models[i].cost) ? models[i].cost : 0), 0);
  const cost = blend(shares);
  const before = blend(split(models, strategies.find((s) => s.id === base.strategy)));
  const gap = before > 0 ? Math.round((cost / before - 1) * 100) : 0;

  const pick = (e: React.KeyboardEvent, i: number) => {
    const by = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (!by || !strategies.length) return;
    e.preventDefault();
    const next = (i + by + strategies.length) % strategies.length;
    edit({ ...policy, strategy: strategies[next].id });
    (e.currentTarget.parentElement?.children[next] as HTMLElement | undefined)?.focus();
  };
  const setFallback = (patch: Partial<RouterFallback>) => {
    const next = { ...policy.fallback, ...patch };
    // Picking the model that is already on the other side swaps them
    if (next.from === next.to) { if (patch.from) next.to = policy.fallback.from; else next.from = policy.fallback.to; }
    edit({ ...policy, fallback: next });
  };

  // Only the drawing eases; the numbers are the real ones
  const eased = useTween(shares);
  const height = models.length * ROW;
  const thick = Math.min(ROW * 0.72 / Math.max(0.01, ...eased), height * 0.62);
  let used = (height - thick) / 2;
  const bands = eased.map((s, i) => {
    const h = s * thick;
    const y0 = used + h / 2;
    used += h;
    const y1 = i * ROW + ROW / 2;
    return { h, d: `M0 ${y0}C${width / 2} ${y0} ${width / 2} ${y1} ${width} ${y1}` };
  });
  const color = (i: number) => models[i].color ?? series(i);

  return (
    <section ref={root} className={cx("ami ami-panel ami-router", className)} aria-label={title}>
      <Base />
      <MotionStyle />
      <PanelStyle />
      <SeriesStyle />
      <style href="ami-router-1" precedence="ami">{css}</style>
      <header className="ami-head">
        <h3>{title}</h3>
        {environment && <span>{environment}</span>}
        {strategies.length > 0 && (
          <div className="ami-head__end">
            <div role="radiogroup" aria-label="Strategy" className="ami-seg">
              {strategies.map((s, i) => (
                <button
                  key={s.id} type="button" role="radio" aria-checked={policy.strategy === s.id} tabIndex={policy.strategy === s.id ? 0 : -1}
                  onClick={() => edit({ ...policy, strategy: s.id })} onKeyDown={(e) => pick(e, i)}
                >{s.label}</button>
              ))}
            </div>
          </div>
        )}
      </header>

      {models.length === 0 ? <p className="ami-router__none">No models to route to yet.</p> : (
        <>
          <p className="ami-router__cost">
            <b><Roll text={price(cost)} /></b> <span>per 1K tokens, blended</span>
            {changed && gap !== 0 && <span data-good={gap < 0 || undefined}>{Math.abs(gap)}% {gap < 0 ? "less" : "more"} than live</span>}
          </p>
          <div className="ami-router__map">
            <div className="ami-router__gate" aria-hidden="true"><span>Requests</span><i style={{ height: thick }} /></div>
            <div ref={flow} className="ami-router__flow" aria-hidden="true">
              {width > 0 && (
                <svg width={width} height={height}>
                  {bands.map((b, i) => {
                    // More traffic, more streaks at once
                    const many = Math.max(1, Math.round(shares[i] * 7));
                    return (
                      <g key={models[i].id} stroke={color(i)} data-quiet={(over !== null && over !== i) || undefined} onPointerEnter={() => setOver(i)} onPointerLeave={() => setOver(null)}>
                        <path d={b.d} strokeWidth={Math.max(b.h, 1)} strokeDasharray={shares[i] ? undefined : "2 4"} />
                        {shares[i] > 0 && (
                          <path
                            className="ami-router__streak" d={b.d} pathLength={1} strokeWidth={Math.min(3, Math.max(1, b.h * 0.3))}
                            style={{ "--gap": 1 / many, strokeDasharray: `0.07 ${1 / many - 0.07}`, animationDuration: `${2600 / many}ms` } as React.CSSProperties}
                          />
                        )}
                      </g>
                    );
                  })}
                </svg>
              )}
            </div>
            <table>
              <thead><tr><th scope="col">Model</th><th scope="col">Share</th><th scope="col" className="ami-router__p95">p95</th><th scope="col">Per 1K</th></tr></thead>
              <tbody>
                {models.map((m, i) => (
                  <tr key={m.id} data-over={over === i || undefined} onPointerEnter={() => setOver(i)} onPointerLeave={() => setOver(null)}>
                    <th scope="row"><span><Face name={m.name} logo={m.logo} /><span><b title={m.name}>{m.name}</b>{m.provider && <small>{m.provider}</small>}</span></span></th>
                    <td><b><Roll text={`${shown[i]}%`} /></b></td>
                    <td className="ami-router__p95">{Number.isFinite(m.p95) ? `${m.p95.toFixed(2)} s` : ""}</td>
                    <td>{price(m.cost)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {models.length > 1 && (
            <div className="ami-router__fallback">
              <button type="button" role="switch" aria-checked={policy.fallback.enabled} onClick={() => setFallback({ enabled: !policy.fallback.enabled })}><i aria-hidden="true" />Fallback</button>
              {policy.fallback.enabled ? (
                <div>
                  <label htmlFor={`${id}-from`}>If</label>
                  <select id={`${id}-from`} aria-label="If this model fails" className="ami-input" value={policy.fallback.from} onChange={(e) => setFallback({ from: e.target.value })}>{models.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}</select>
                  <label htmlFor={`${id}-to`}>fails, use</label>
                  <select id={`${id}-to`} aria-label="Use this model instead" className="ami-input" value={policy.fallback.to} onChange={(e) => setFallback({ to: e.target.value })}>{models.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}</select>
                </div>
              ) : <span>Off. A failed request returns its error.</span>}
            </div>
          )}
        </>
      )}

      {models.length > 0 && (
        <footer className="ami-router__foot">
          <span role="status">
            <Mark state={busy ? "running" : failed ? "failed" : changed ? "waiting" : "done"} />
            {busy ? "Deploying" : failed ? "Deploy failed, nothing changed. Try again." : changed ? "Unsaved changes" : nowVersion === undefined ? "Live" : `Policy v${nowVersion} live`}
          </span>
          {changed && !busy && <button type="button" className="ami-btn" data-kind="quiet" onClick={() => { edit(base); setDraft(null); deploy.current?.focus(); }}>Revert</button>}
          <button ref={deploy} type="button" className="ami-btn" data-kind="primary" aria-disabled={!changed || !!busy} {...firm(ship)}>
            {nowVersion === undefined || (!changed && !busy) ? "Deploy" : `Deploy v${nowVersion + 1}`}
          </button>
        </footer>
      )}
    </section>
  );
}

const css = `
.ami-router { container-type: inline-size; }
.ami-router__none { padding: 28px 16px; color: var(--muted); }
.ami-router__cost { display: flex; flex-wrap: wrap; align-items: baseline; gap: 0 8px; padding: 14px 16px 6px; }
.ami-router__cost b { font-size: 28px; font-weight: 600; line-height: 36px; letter-spacing: -0.04em; }
.ami-router__cost > span { color: var(--muted); }
.ami-router__cost > span + span { margin-left: 6px; color: var(--ink); }
.ami-router__cost > span[data-good] { color: var(--good); }
.ami-router__map { display: grid; grid-template-columns: 5px 40px minmax(0, 1fr); padding: 0 16px 8px; }
.ami-router__gate { position: relative; display: grid; align-items: center; margin-top: 32px; }
.ami-router__gate i { width: 5px; border-radius: 2px 0 0 2px; background: var(--ink); }
.ami-router__gate span { display: none; position: absolute; left: 0; top: -26px; color: var(--muted); font-size: 12px; }
.ami-router__flow { margin-top: 32px; }
.ami-router__flow svg { display: block; }
.ami-router__flow path { fill: none; stroke-opacity: 0.4; transition: stroke-opacity 160ms; }
.ami-router__flow [data-quiet] path { stroke-opacity: 0.12; }
.ami-router__flow .ami-router__streak { stroke-opacity: 1; mask: none; animation: ami-router-run linear infinite; pointer-events: none; }
@keyframes ami-router-run { from { stroke-dashoffset: var(--gap); } to { stroke-dashoffset: 0; } }
[data-unseen] .ami-router__streak { animation-play-state: paused; }
@media (prefers-reduced-motion: reduce) { .ami-router__streak { display: none; } }
.ami-router tbody tr { transition: background-color 160ms; }
.ami-router tbody tr[data-over] { background: var(--bg); }
.ami-router table { width: 100%; border-collapse: collapse; table-layout: fixed; align-self: start; }
.ami-router thead th { height: 32px; color: var(--muted); font-size: 12px; font-weight: 400; }
.ami-router :is(th, td) { padding: 0 0 0 10px; text-align: right; white-space: nowrap; }
.ami-router :is(thead th:first-child, tbody th) { text-align: left; }
.ami-router thead th:nth-child(n + 2) { width: 60px; }
.ami-router thead th:nth-child(2) { width: 46px; }
.ami-router thead th:last-child { width: 68px; }
.ami-router tbody tr { height: ${ROW}px; }
.ami-router tbody :is(th, td) { border-top: 1px solid var(--line); }
.ami-router tbody th > span { display: flex; align-items: center; gap: 10px; }
.ami-router tbody th > span > span:last-child { min-width: 0; line-height: 1.3; }
.ami-router tbody th b { display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; white-space: normal; overflow-wrap: anywhere; }
.ami-router tbody th small { display: none; }
.ami-router tbody b { font-weight: 500; }
.ami-router td .ami-roll { line-height: 20px; }
.ami-router small { color: var(--muted); font-size: 12px; font-weight: 400; }
.ami-router tbody td:last-child, .ami-router td.ami-router__p95 { color: var(--body); }
.ami-router :is(th, td).ami-router__p95 { display: none; }
.ami-router__map .ami-face { display: none; }
.ami-router__fallback { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 16px; min-height: 58px; padding: 11px 16px; border-top: 1px solid var(--line); }
.ami-router__fallback > span { color: var(--muted); }
.ami-router__fallback > div { display: grid; grid-template-columns: auto minmax(0, 1fr); flex: 1 1 200px; align-items: center; gap: 8px; min-width: 0; max-width: 460px; }
.ami-router__fallback label { color: var(--muted); white-space: nowrap; }
.ami-router__fallback select { min-width: 0; text-overflow: ellipsis; }
.ami-router [role="switch"] { display: inline-flex; align-items: center; gap: 9px; min-height: 32px; padding: 0; border: 0; border-radius: 6px; background: none; font-weight: 500; cursor: pointer; }
.ami-router [role="switch"] i { position: relative; width: 32px; height: 18px; border-radius: 9px; background: var(--muted); transition: background-color 160ms; }
.ami-router [role="switch"] i::after { content: ""; position: absolute; left: 2px; top: 2px; width: 14px; height: 14px; border-radius: 50%; background: var(--surface); transition: transform 160ms var(--ease); }
.ami-router [aria-checked="true"] i { background: var(--ink); }
.ami-router [aria-checked="true"] i::after { transform: translateX(14px); }
.ami-router__foot { display: flex; align-items: center; gap: 8px; min-height: 52px; padding: 9px 10px 9px 16px; border-top: 1px solid var(--line); }
.ami-router__foot > span { display: flex; align-items: center; gap: 7px; margin-right: auto; }
@container (min-width: 520px) {
  .ami-router__map { grid-template-columns: 5px minmax(80px, 34%) minmax(0, 1fr); }
  .ami-router__map .ami-face { display: inline-grid; }
  .ami-router__gate span { display: block; }
  .ami-router tbody th :is(b, small) { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .ami-router__fallback > div { grid-template-columns: auto minmax(0, 1fr) auto minmax(0, 1fr); }
  .ami-router :is(th, td).ami-router__p95 { display: table-cell; }
  .ami-router thead th:nth-child(n + 2) { width: 72px; }
}
`;
