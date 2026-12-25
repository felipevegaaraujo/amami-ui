"use client";

import * as React from "react";

/*
 * Agent Overlap Map: where the work of people's agents collides. Agents on the left, open
 * conflicts on the right, the most urgent first. Self-contained; MIT, amami-ui.
 */

export type OverlapSeverity = "high" | "medium" | "low";

export type OverlapPerson = { id: string; name: string; /** What they work on */ note?: string };

export type OverlapSide = {
  personId: string;
  agentName: string;
  /** A key of `harnesses` */
  harness?: string;
};

export type OverlapConflict = {
  id: string;
  /** One or two words */
  label: string;
  /** The full sentence */
  title: string;
  severity: OverlapSeverity;
  sides: OverlapSide[];
};

export type AgentOverlapMapProps = {
  people: OverlapPerson[];
  conflicts: OverlapConflict[];
  harnesses?: Record<string, { name?: string; logo?: React.ReactNode }>;
  selectedConflictId?: string | null;
  onSelectConflict?: (id: string | null) => void;
  selectedPersonId?: string | null;
  onSelectPerson?: (id: string | null) => void;
  highlightedConflictId?: string | null;
  onHighlightConflict?: (id: string | null) => void;
  title?: string;
  className?: string;
};

/* amami:shared core controlled width panel */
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
/* amami:end */

const LEVELS: Record<OverlapSeverity, string> = { high: "Needs a decision", medium: "Heads-up", low: "Minor" };
const RANK: OverlapSeverity[] = ["high", "medium", "low"];
const first = (name: string) => name.split(/\s+/).find((w) => /\p{L}/u.test(w)) ?? name;

type Agent = { key: string; person: OverlapPerson; name: string; harness?: string; hits: string[] };

export function AgentOverlapMap({
  people, conflicts, harnesses = {}, selectedConflictId, onSelectConflict, selectedPersonId, onSelectPerson,
  highlightedConflictId, onHighlightConflict, title = "Agent overlaps", className,
}: AgentOverlapMapProps) {
  const box = React.useRef<HTMLDivElement>(null);
  const width = useWidth(box) || 760;
  const id = React.useId();
  const [conflict, setConflict] = useControlled<string | null>(selectedConflictId, null, onSelectConflict);
  const [person, setPerson] = useControlled<string | null>(selectedPersonId, null, onSelectPerson);
  const [lit, setLit] = useControlled<string | null>(highlightedConflictId, null, onHighlightConflict);
  const [litAgent, setLitAgent] = React.useState<string | null>(null);
  const opener = React.useRef<string | null>(null);

  const byId = new Map(people.map((p) => [p.id, p]));
  const agents = new Map<string, Agent>();
  const open = [...new Map(conflicts.map((c) => [c.id, c])).values()]
    .map((c) => {
      const keys = new Set<string>();
      for (const s of c.sides) {
        const who = byId.get(s.personId);
        if (!who) continue;
        const key = JSON.stringify([s.personId, s.agentName]);
        if (!agents.has(key)) agents.set(key, { key, person: who, name: s.agentName, harness: s.harness, hits: [] });
        if (!keys.has(key)) agents.get(key)!.hits.push(c.id);
        keys.add(key);
      }
      return { ...c, keys: [...keys] };
    })
    .filter((c) => c.keys.length)
    .sort((a, b) => RANK.indexOf(a.severity) - RANK.indexOf(b.severity));
  const row = new Map(open.map((c, i) => [c.id, i]));
  // Each agent sits as near as it can to its conflicts, which keeps crossings few
  const pull = (a: Agent) => a.hits.reduce((s, h) => s + row.get(h)!, 0) / a.hits.length;
  const list = [...agents.values()].sort((a, b) => pull(a) - pull(b));
  const calm = people.filter((p) => !list.some((a) => a.person.id === p.id));

  const narrow = width < 600;
  const [w0, w1] = narrow ? [Math.min(170, width * 0.37), Math.min(230, width * 0.43)] : [232, Math.min(460, width * 0.48)];
  const [h0, h1] = narrow ? [52, 52] : [52, 62];
  const span = (n: number, h: number) => n * h + Math.max(0, n - 1) * 12;
  const height = Math.max(span(list.length, h0), span(open.length, h1)) + 32;
  const top = (i: number, n: number, h: number) => (height - span(n, h)) / 2 + i * (h + 12);
  const x0 = 12 + w0;
  const x1 = width - 12 - w1;
  const lines = open.flatMap((c, i) => c.keys.map((key) => {
    const at = list.findIndex((a) => a.key === key);
    const hits = [...list[at].hits].sort((a, b) => row.get(a)! - row.get(b)!);
    const keys = [...c.keys].sort((a, b) => list.findIndex((x) => x.key === a) - list.findIndex((x) => x.key === b));
    const y0 = top(at, list.length, h0) + h0 / 2 + (hits.indexOf(c.id) - (hits.length - 1) / 2) * Math.min(12, (h0 - 14) / hits.length);
    const y1 = top(i, open.length, h1) + h1 / 2 + (keys.indexOf(key) - (keys.length - 1) / 2) * Math.min(12, (h1 - 14) / keys.length);
    const mid = (x0 + x1) / 2;
    return { c, key, d: `M${x0} ${y0}C${mid} ${y0} ${mid} ${y1} ${x1} ${y1}` };
  }));

  const chosen = open.find((c) => c.id === conflict);
  const who = chosen ? undefined : list.some((a) => a.person.id === person) ? byId.get(person!) : undefined;
  const isOn = (c: OverlapConflict & { keys: string[] }, key?: string) =>
    lit !== null ? c.id === lit
    : litAgent !== null ? (key ?? litAgent) === litAgent && c.keys.includes(litAgent)
    : chosen ? c.id === chosen.id
    : who ? (key ? agents.get(key)!.person.id === who.id : c.keys.some((k) => agents.get(k)!.person.id === who.id)) : true;
  const dim = lit !== null || litAgent !== null || !!chosen || !!who;

  const pickConflict = (next: string | null, from: string) => {
    opener.current = from;
    if (person !== null) setPerson(null);
    setConflict(next);
  };
  const pickPerson = (next: string | null, from: string) => {
    opener.current = from;
    if (conflict !== null) setConflict(null);
    setPerson(next);
  };
  const close = () => {
    if (chosen) setConflict(null); else setPerson(null);
    if (opener.current) document.getElementById(opener.current)?.focus();
  };
  const label = (a: Agent) => (a.harness && harnesses[a.harness]?.name) || a.name;
  const urgent = open.filter((c) => c.severity === "high").length;

  return (
    <section
      className={cx("ami ami-panel ami-overlap", className)} aria-label={title}
      onKeyDown={(e) => { if (e.key === "Escape" && (chosen || who)) { e.preventDefault(); close(); } }}
    >
      <Base />
      <PanelStyle />
      <style href="ami-overlap-1" precedence="ami">{css}</style>
      <header className="ami-head">
        <h3>{title}</h3>
        <span role="status">{!open.length ? "None right now" : `${open.length} open${urgent ? `, ${urgent} ${urgent === 1 ? "needs" : "need"} a decision` : ""}`}</span>
      </header>
      <div ref={box} className="ami-overlap__field" data-narrow={narrow || undefined} style={{ height: open.length ? height : undefined }}>
        {!open.length ? <p className="ami-overlap__empty">Nobody’s agents are in each other’s way. Conflicts show up here.</p> : (
          <>
            <svg width={width} height={height} aria-hidden="true">
              {lines.map((l) => <path key={l.c.id + l.key} d={l.d} data-level={l.c.severity} data-off={(dim && !isOn(l.c, l.key)) || undefined} />)}
            </svg>
            <ul aria-label="Agents">
              {list.map((a, i) => {
                const me = `${id}-a${a.key}`;
                const here = who?.id === a.person.id;
                return (
                  <li key={a.key}>
                    <button
                      id={me} type="button" aria-expanded={here} data-on={(chosen?.keys.includes(a.key)) || here || undefined}
                      style={{ left: 12, top: top(i, list.length, h0), width: w0, height: h0 }}
                      onClick={() => pickPerson(here ? null : a.person.id, me)}
                      onPointerEnter={() => setLitAgent(a.key)} onPointerLeave={() => setLitAgent(null)} onFocus={() => setLitAgent(a.key)} onBlur={() => setLitAgent(null)}
                    >
                      {!narrow && a.harness && harnesses[a.harness]?.logo && <span className="ami-overlap__logo" aria-hidden="true">{harnesses[a.harness].logo}</span>}
                      <span className="ami-overlap__text"><b dir="auto" title={a.person.name}>{narrow ? first(a.person.name) : a.person.name}</b><span title={label(a)}>{label(a)}</span></span>
                      <span className="ami-sr">, {a.hits.length} {a.hits.length === 1 ? "overlap" : "overlaps"}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
            <ol aria-label="Conflicts, most urgent first">
              {open.map((c, i) => {
                const me = `${id}-c${c.id}`;
                return (
                  <li key={c.id}>
                    <button
                      id={me} type="button" aria-expanded={chosen?.id === c.id} data-on={(dim && isOn(c)) || undefined}
                      style={{ left: x1, top: top(i, open.length, h1), width: w1, height: h1 }}
                      onClick={() => pickConflict(chosen?.id === c.id ? null : c.id, me)}
                      onPointerEnter={() => setLit(c.id)} onPointerLeave={() => setLit(null)} onFocus={() => setLit(c.id)} onBlur={() => setLit(null)}
                    >
                      <span className="ami-overlap__text">
                        <span className="ami-overlap__top"><b title={c.label}>{c.label}</b><span data-level={c.severity}>{LEVELS[c.severity]}</span></span>
                        <span className={narrow ? "ami-sr" : undefined} title={c.title}>{c.title}</span>
                        <span className="ami-sr">, between {c.keys.map((k) => `${agents.get(k)!.person.name}’s ${label(agents.get(k)!)}`).join(" and ")}</span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ol>
          </>
        )}
      </div>
      {(chosen || who) && (
        <div role="region" aria-labelledby={`${id}-open`} className="ami-overlap__detail">
          <div>
            <h4 id={`${id}-open`} dir="auto">{chosen ? chosen.title : who!.name}</h4>
            <button type="button" className="ami-btn" onClick={close}>Close</button>
          </div>
          <p>{chosen ? `${chosen.label}. ${LEVELS[chosen.severity]}.` : who!.note}</p>
          <ul>
            {chosen
              ? chosen.keys.map((k) => agents.get(k)!).map((a) => <li key={a.key}><b>{a.person.name}</b><span>{label(a)}</span>{a.person.note && <span>{a.person.note}</span>}</li>)
              : open.filter((c) => c.keys.some((k) => agents.get(k)!.person.id === who!.id)).map((c) => <li key={c.id}><b>{c.label}</b><span>{c.title}</span></li>)}
          </ul>
        </div>
      )}
      {calm.length > 0 && <p className="ami-overlap__calm">In sync: {calm.map((p) => p.name).join(", ")}</p>}
    </section>
  );
}

const css = `
.ami-overlap__field { position: relative; }
.ami-overlap__empty { padding: 20px 16px; color: var(--muted); }
.ami-overlap__field svg { position: absolute; inset: 0; }
.ami-overlap__field path { fill: none; stroke: var(--strong); stroke-width: 1.5; transition: opacity 160ms; }
.ami-overlap__field path[data-level="high"] { stroke: var(--bad); }
.ami-overlap__field path[data-level="medium"] { stroke: var(--warn); }
.ami-overlap__field path[data-level="low"] { stroke: var(--muted); stroke-dasharray: 3 4; }
.ami-overlap__field path[data-off] { opacity: 0.15; }
.ami-overlap__field button { position: absolute; display: flex; align-items: center; gap: 10px; padding: 0 12px; border: 1px solid var(--line); border-radius: 8px; background: var(--surface); text-align: left; cursor: pointer; transition: border-color 120ms; }
.ami-overlap__field button:is(:hover, [data-on]) { border-color: var(--strong); }
.ami-overlap__field button[aria-expanded="true"] { border-color: var(--ink); }
.ami-overlap__logo { flex: none; display: grid; place-items: center; width: 20px; height: 20px; }
.ami-overlap__logo svg { display: block; max-width: 100%; max-height: 100%; }
.ami-overlap__text { display: grid; flex: 1; min-width: 0; }
.ami-overlap__text > :is(b, span):not(.ami-sr, .ami-overlap__top) { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ami-overlap__text > span { color: var(--muted); }
.ami-overlap__field b { font-weight: 500; }
.ami-overlap__top { display: flex; align-items: baseline; gap: 10px; min-width: 0; }
.ami-overlap__top b { min-width: 0; color: var(--ink); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ami-overlap__top span { margin-left: auto; font-size: 12px; white-space: nowrap; }
.ami-overlap__top [data-level="high"] { color: var(--bad); }
.ami-overlap__top [data-level="medium"] { color: var(--warn); }
.ami-overlap__field[data-narrow] button { padding: 0 9px; }
.ami-overlap__field[data-narrow] .ami-overlap__top { display: grid; gap: 0; }
.ami-overlap__field[data-narrow] .ami-overlap__top span { margin: 0; }
.ami-overlap__detail { padding: 10px 10px 14px 16px; border-top: 1px solid var(--line); background: var(--bg); }
.ami-overlap__detail > div { display: flex; align-items: start; gap: 12px; }
.ami-overlap__detail h4 { flex: 1; min-width: 0; padding-top: 5px; font-size: 14px; font-weight: 600; overflow-wrap: anywhere; }
.ami-overlap__detail > p { color: var(--muted); }
.ami-overlap__detail ul { margin-top: 8px; }
.ami-overlap__detail li { display: flex; flex-wrap: wrap; gap: 0 12px; padding: 3px 0; }
.ami-overlap__detail li b { font-weight: 500; }
.ami-overlap__detail li span { color: var(--muted); overflow-wrap: anywhere; }
.ami-overlap__calm { padding: 10px 16px; border-top: 1px solid var(--line); color: var(--muted); font-size: 12px; overflow-wrap: anywhere; }
`;
