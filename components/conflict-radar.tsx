"use client";

import * as React from "react";

/*
 * Conflict Radar: agents on their own branches and the files where they change the same lines.
 * A row per file, a column per agent; pick whose version stays, then merge. Self-contained; MIT, amami-ui.
 */

export type RadarAgent = {
  id: string;
  name: string;
  /** Model or branch */
  model?: string;
  avatar?: React.ReactNode;
  status?: "running" | "done";
};

export type RadarEdit = {
  agentId: string;
  /** First and last line it changes */
  lines: [number, number];
  /** Its way in one sentence */
  summary?: string;
  /** Still writing */
  active?: boolean;
};

export type RadarFile = { path: string; edits: RadarEdit[] };

export type ConflictRadarProps = {
  agents: RadarAgent[];
  files: RadarFile[];
  title?: string;
  /** Path to the agent whose version stays */
  resolved?: Record<string, string>;
  onResolve?: (path: string, agentId: string) => void;
  /** Works once every conflict is settled and every agent is done */
  onMerge?: () => void;
  className?: string;
};

/* amami:shared core mark panel face motion seen morph */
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

type Row = { path: string; edits: RadarEdit[]; clash: string[]; hot: [number, number][]; keep?: string; from: number; span: number };

/** Two agents collide where their line ranges overlap. */
function read(file: RadarFile, known: Set<string>, picks: Record<string, string>): Row {
  const edits = file.edits.filter((e) => known.has(e.agentId) && e.lines.every(Number.isFinite))
    .map((e) => ({ ...e, lines: [Math.min(...e.lines), Math.max(...e.lines)] as [number, number] }));
  const clash = new Set<string>();
  const hot: [number, number][] = [];
  edits.forEach((a, i) => edits.slice(i + 1).forEach((b) => {
    const from = Math.max(a.lines[0], b.lines[0]);
    const to = Math.min(a.lines[1], b.lines[1]);
    if (a.agentId === b.agentId || from > to) return;
    clash.add(a.agentId).add(b.agentId);
    hot.push([from, to]);
  }));
  const from = Math.min(...edits.map((e) => e.lines[0]));
  const to = Math.max(...edits.map((e) => e.lines[1]));
  const pick = Object.hasOwn(picks, file.path) ? picks[file.path] : undefined;
  return { path: file.path, edits, clash: [...clash], hot, keep: pick !== undefined && clash.has(pick) ? pick : undefined, from, span: edits.length ? to - from + 1 : 1 };
}
const range = ([a, b]: [number, number]) => (a === b ? `Line ${a}` : `Lines ${a} to ${b}`);
const splitPath = (path: string) => { const i = path.lastIndexOf("/") + 1; return [path.slice(0, i), path.slice(i)]; };

export function ConflictRadar({ agents, files, title = "Parallel work", resolved, onResolve, onMerge, className }: ConflictRadarProps) {
  const id = React.useId();
  const root = React.useRef<HTMLElement>(null);
  const panel = React.useRef<HTMLDivElement>(null);
  useSeen(root);
  useMorph(panel);
  const [own, setOwn] = React.useState<Record<string, string>>({});
  const [open, setOpen] = React.useState<string | null>(null);
  const picks = resolved ?? own;
  const names = new Map(agents.map((a) => [a.id, a]));
  const rows = files.map((f) => read(f, new Set(names.keys()), picks));
  const clashes = rows.filter((r) => r.clash.length);
  const left = clashes.filter((r) => !r.keep);
  const busy = agents.filter((a) => a.status === "running" || rows.some((r) => r.edits.some((e) => e.agentId === a.id && e.active)));
  // Stays on what was picked last, so the arrow keys can move through the ways
  const shown = clashes.find((r) => r.path === open) ?? left[0] ?? clashes[0];
  const next = left.find((r) => r.path !== shown?.path);
  const ready = rows.length > 0 && !left.length && !busy.length;
  const status = left.length ? `${left.length} ${left.length === 1 ? "conflict" : "conflicts"} to settle`
    : busy.length ? `Waiting for ${busy.length === 1 ? busy[0].name : `${busy.length} agents`}` : rows.length ? "Ready to merge" : "No changes yet";

  const settle = (path: string, agentId: string) => {
    setOpen(path);
    if (resolved === undefined) setOwn((o) => ({ ...o, [path]: agentId }));
    onResolve?.(path, agentId);
  };

  return (
    <section ref={root} className={cx("ami ami-panel ami-radar", className)} aria-label={title}>
      <Base />
      <PanelStyle />
      <MotionStyle />
      <style href="ami-radar-1" precedence="ami">{css}</style>
      <header className="ami-head">
        <h3>{title}</h3>
        <span role="status">{status}</span>
        {onMerge && <div className="ami-head__end"><button type="button" className="ami-btn" data-kind="primary" aria-disabled={!ready} onClick={() => ready && onMerge()}>Merge</button></div>}
      </header>
      {!rows.length || !agents.length ? <p className="ami-radar__empty">Files show up here once an agent changes them.</p> : (
        <div className="ami-radar__scroll" role="region" aria-label={`${title}, files`} tabIndex={0}>
          <table style={{ "--n": agents.length } as React.CSSProperties}>
            <thead>
              <tr>
                <th scope="col">File</th>
                {agents.map((a) => (
                  <th key={a.id} scope="col" title={a.name}>
                    <span className="ami-radar__agent">
                      <Face name={a.name} logo={a.avatar} />
                      <span><b>{a.name}</b>{a.model && <span>{a.model}</span>}</span>
                      {busy.includes(a) && <><Mark state="running" /><span className="ami-sr">, still working</span></>}
                    </span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((r, i) => {
                const [folder, name] = splitPath(r.path);
                const spots = agents.flatMap((a, k) => (r.clash.includes(a.id) ? [k] : []));
                const label = <><span className="ami-radar__path ami-mono"><span>{folder}</span>{name}</span></>;
                return (
                  <tr key={r.path} data-clash={r.clash.length ? (r.keep ? "settled" : "open") : undefined} data-shown={shown === r || undefined}>
                    <th scope="row">
                      {r.clash.length ? (
                        <button type="button" title={r.path} aria-pressed={shown === r} aria-controls={`${id}-ways`} onClick={() => setOpen(r.path)}>
                          {label}<span className="ami-radar__state"><span key={r.keep ? "ok" : "open"} className="ami-swap"><Mark state={r.keep ? "done" : "waiting"} />{r.keep ? "Settled" : "Conflict"}</span></span>
                        </button>
                      ) : <span title={r.path}>{label}</span>}
                    </th>
                    {agents.map((a, k) => {
                      const edits = r.edits.filter((e) => e.agentId === a.id);
                      const clash = r.clash.includes(a.id);
                      const at = (l: [number, number]) => ({ left: `${((l[0] - r.from) / r.span) * 100}%`, width: `${((l[1] - l[0] + 1) / r.span) * 100}%` });
                      return (
                        <td key={a.id} data-dropped={(clash && r.keep && r.keep !== a.id) || undefined}>
                          {!r.keep && k === spots[0] && <span key="link" className="ami-radar__link" aria-hidden="true" style={{ "--k": spots[spots.length - 1] - k } as React.CSSProperties}><i /></span>}
                          {edits.length > 0 && (
                            <>
                              <span className={cx("ami-radar__bar", edits.some((e) => e.active) && "ami-radar__live")} aria-hidden="true">
                                {edits.map((e, n) => <i key={n} className="ami-grow-x" style={{ ...at(e.lines), "--i": i + k } as React.CSSProperties} />)}
                                {!r.keep && edits.flatMap((e) => r.hot.filter((h) => h[0] >= e.lines[0] && h[1] <= e.lines[1])).map((h, n) => <i key={`h${n}`} data-hot="" className="ami-grow-x" style={{ ...at(h), "--i": i + k + 8 } as React.CSSProperties} />)}
                              </span>
                              <span className="ami-radar__lines" aria-hidden="true">{edits.map((e) => (e.lines[0] === e.lines[1] ? e.lines[0] : `${e.lines[0]}–${e.lines[1]}`)).join(", ")}</span>
                              <span className="ami-sr">{edits.map((e) => `${range(e.lines)}${e.active ? ", still writing" : ""}`).join(", ")}{clash ? (r.keep ? (r.keep === a.id ? ", kept" : ", dropped") : ", in conflict") : ""}</span>
                            </>
                          )}
                          {!edits.length && <span className="ami-sr">No change{i ? "" : "s"}</span>}
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      {shown && (
        <div ref={panel} id={`${id}-ways`} className="ami-radar__ways" aria-live="polite" tabIndex={-1}>
          <fieldset key={shown.path} className="ami-swap">
            <legend>Whose version of <span className="ami-mono">{splitPath(shown.path)[1]}</span> stays?</legend>
            {shown.clash.map((agentId) => {
              const edits = shown.edits.filter((e) => e.agentId === agentId);
              const agent = names.get(agentId)!;
              return (
                <label key={agentId}>
                  <input type="radio" name={`${id}-${shown.path}`} checked={shown.keep === agentId} onChange={() => settle(shown.path, agentId)} />
                  <span><b>{agent.name}</b><span>{edits.map((e) => range(e.lines)).join(", ")}</span></span>
                  {edits.some((e) => e.summary) && <span>{edits.map((e) => e.summary).filter(Boolean).join(" ")}</span>}
                </label>
              );
            })}
          </fieldset>
          {shown.keep && next && <button type="button" className="ami-btn" onClick={() => { setOpen(next.path); panel.current?.focus({ preventScroll: true }); }}>Next conflict</button>}
        </div>
      )}
    </section>
  );
}

const css = `
.ami-radar { container-type: inline-size; }
.ami-radar__empty { padding: 20px 16px; color: var(--muted); }
.ami-radar__scroll { overflow-x: auto; }
.ami-radar table { width: 100%; min-width: calc(200px + var(--n) * 110px); table-layout: fixed; border-collapse: collapse; }
.ami-radar :is(th, td) { padding: 9px 12px; border-bottom: 1px solid var(--line); text-align: left; font-weight: 400; vertical-align: middle; }
.ami-radar tr > :first-child { width: 34%; min-width: 200px; padding-left: 16px; }
.ami-radar thead th { color: var(--muted); font-size: 12px; }
.ami-radar tbody tr:last-child > * { border-bottom: 0; }
.ami-radar__agent { display: flex; align-items: center; gap: 8px; min-width: 0; }
.ami-radar__agent > span:not([class]) { display: grid; min-width: 0; }
.ami-radar__agent > span:not([class]) > * { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ami-radar__agent b { color: var(--ink); font-size: 14px; font-weight: 500; }
.ami-radar tbody th > button { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 2px 10px; width: calc(100% + 16px); margin: -5px -8px; padding: 5px 8px; border: 0; border-radius: 6px; background: none; text-align: left; cursor: pointer; }
.ami-radar tbody th > button:hover { background: var(--fill); }
.ami-radar tr[data-shown] > * { background: var(--bg); }
.ami-radar__path { min-width: 0; overflow-wrap: anywhere; line-height: 1.35; }
.ami-radar__path > span { color: var(--muted); }
.ami-radar__state > span { display: inline-flex; align-items: center; gap: 6px; color: var(--muted); font-size: 12px; }
.ami-radar tr[data-clash="open"] .ami-radar__state > span { color: var(--warn); }
.ami-radar__bar { position: relative; display: block; height: 6px; margin-bottom: 4px; border-radius: 2px; background: var(--fill); overflow: hidden; }
.ami-radar__bar i { position: absolute; top: 0; bottom: 0; min-width: 3px; border-radius: 2px; background: var(--muted); }
.ami-radar__bar i[data-hot] { border-radius: 0; background: var(--warn); }
.ami-radar td { position: relative; padding-top: 14px; vertical-align: top; }
.ami-radar__live i::after { content: ""; position: absolute; inset: 0; background: linear-gradient(90deg, transparent, var(--surface), transparent); opacity: 0.7; animation: ami-sheen 1.6s ease-in-out infinite; transform: translateX(-100%); }
.ami-radar__link { position: absolute; left: calc(100% - 12px); top: 16.5px; width: calc((var(--k) - 1) * 100% + 24px); border-top: 1px solid var(--warn); transform-origin: left; animation: ami-grow-x 500ms var(--ease) 700ms backwards; }
.ami-radar__link i { position: absolute; top: -3px; left: 0; width: 100%; opacity: 0; animation: ami-radar-run 1.8s ease-in-out 1.2s infinite backwards; }
.ami-radar__link i::before { content: ""; position: absolute; left: -2px; width: 5px; height: 5px; border-radius: 50%; background: var(--warn); }
@keyframes ami-radar-run { from { opacity: 1; transform: none; } to { opacity: 1; transform: translateX(100%); } }
[data-unseen] .ami-radar__link { animation-play-state: paused; }
.ami-radar__lines { display: block; color: var(--muted); font-size: 12px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.ami-radar tr[data-clash="settled"] td:not([data-dropped]) i { background: var(--ink); }
.ami-radar td[data-dropped] i { background: var(--strong); }
.ami-radar td[data-dropped] .ami-radar__lines { text-decoration: line-through; }
.ami-radar__ways { display: grid; gap: 10px; justify-items: start; padding: 14px 16px 16px; border-top: 1px solid var(--line); background: var(--bg); }
.ami-radar__ways:focus { outline: none; }
.ami-radar fieldset { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 260px), 1fr)); gap: 8px; width: 100%; min-width: 0; margin: 0; padding: 0; border: 0; }
.ami-radar legend { padding: 0 0 8px; font-weight: 500; overflow-wrap: anywhere; }
.ami-radar label { display: grid; grid-template-columns: 16px minmax(0, 1fr); gap: 2px 10px; align-content: start; padding: 10px 12px; border: 1px solid var(--line); border-radius: 8px; background: var(--surface); cursor: pointer; }
.ami-radar label:hover { border-color: var(--strong); }
.ami-radar label:has(:checked) { border-color: var(--ink); }
.ami-radar input { width: 14px; height: 14px; margin: 3px 0 0; accent-color: var(--ink); }
.ami-radar label > span { grid-column: 2; }
.ami-radar label > span:first-of-type { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 0 10px; }
.ami-radar label b { font-weight: 500; }
.ami-radar label b + span { color: var(--muted); font-size: 12px; line-height: 20px; }
.ami-radar label > span + span { color: var(--body); }
@container (max-width: 560px) {
  .ami-radar table { min-width: calc(116px + var(--n) * 46px); }
  .ami-radar tr > :first-child { width: 44%; min-width: 0; padding-left: 12px; }
  .ami-radar :is(th, td) { padding: 9px 6px; }
  .ami-radar td { padding-top: 14px; }
  .ami-radar__agent > span:not([class]), .ami-radar__path > span { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
  .ami-radar__lines { white-space: normal; line-height: 1.3; }
  .ami-radar__link { left: calc(100% - 6px); width: calc((var(--k) - 1) * 100% + 12px); }
  .ami-radar__agent { flex-direction: column; align-items: flex-start; gap: 3px; }
  .ami-radar__ways { padding-inline: 12px; }
}
`;
