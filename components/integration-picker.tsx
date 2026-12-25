"use client";

import * as React from "react";

/*
 * Integration Picker: find a service, see what connecting it brings and switch it on.
 * Self-contained; MIT, amami-ui.
 */

export type Integration = {
  id: string;
  name: string;
  domain?: string;
  category?: string;
  description?: string;
  /** What it can do once connected */
  features?: string[];
  icon?: React.ReactNode;
  /** Where it starts */
  connected?: boolean;
};
export type IntegrationPickerLabels = { title?: string; search?: string; explore?: string; connect?: string; disconnect?: string };

export type IntegrationPickerProps = {
  integrations?: Integration[];
  /** Your product's name */
  appName?: string;
  appIcon?: React.ReactNode;
  defaultSelected?: string;
  onToggle?: (id: string, connected: boolean) => void;
  onExplore?: (id: string) => void;
  /** Shows a back button; also runs on Left in the empty search */
  onBack?: () => void;
  /** Escape in the empty search */
  onClose?: () => void;
  labels?: IntegrationPickerLabels;
  /** "connect" drops the switch, and the button connects instead of opening more */
  action?: "explore" | "connect";
  className?: string;
};

/* amami:shared core motion flip panel icon */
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

/** Glides every [data-flip] element inside `root` from where it was to where it is. */
function useFlip(root: React.RefObject<HTMLElement | null>) {
  const last = React.useRef({ width: 0, at: new Map<string, { x: number; y: number }>() });
  const running = React.useRef(new Map<string, Animation>());
  // Measuring itself can move things before the first paint: that is not a move to show
  const shown = React.useRef(false);
  React.useEffect(() => {
    const frame = requestAnimationFrame(() => { shown.current = true; });
    return () => cancelAnimationFrame(frame);
  }, []);
  React.useLayoutEffect(() => {
    const el = root.current;
    if (!el) return;
    const quiet = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    const nodes = [...el.querySelectorAll<HTMLElement>("[data-flip]")];
    const box = el.getBoundingClientRect();
    const place = (n: HTMLElement) => {
      const r = n.getBoundingClientRect();
      return { x: r.left - box.left, y: r.top - box.top };
    };
    // Where things visibly are, before in-flight glides are dropped
    const seen = new Map<string, { x: number; y: number }>();
    for (const n of nodes) {
      const id = n.dataset.flip!;
      if (running.current.has(id)) seen.set(id, place(n));
    }
    running.current.forEach((a) => a.cancel());
    running.current.clear();
    const at = new Map(nodes.map((n) => {
      const spot = place(n);
      // An entrance still under way is not where the element belongs
      if (n.classList.contains("ami-in") && typeof DOMMatrix !== "undefined") spot.y -= new DOMMatrix(getComputedStyle(n).transform).m42;
      return [n.dataset.flip!, spot];
    }));
    if (!quiet && shown.current && last.current.width === box.width) {
      for (const n of nodes) {
        const id = n.dataset.flip!;
        const from = seen.get(id) ?? last.current.at.get(id);
        const to = at.get(id)!;
        if (!from || !n.animate || Math.abs(from.x - to.x) + Math.abs(from.y - to.y) < 1) continue;
        const glide = n.animate(
          [{ transform: `translate(${from.x - to.x}px, ${from.y - to.y}px)` }, { transform: "none" }],
          { duration: 320, easing: "cubic-bezier(0.2, 0.8, 0.2, 1)" },
        );
        glide.onfinish = () => running.current.delete(id);
        running.current.set(id, glide);
      }
    }
    last.current = { width: box.width, at };
  });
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
/* amami:end */

const SAMPLE: Integration[] = [
  { id: "github", name: "GitHub", domain: "github.com", category: "Code", description: "Read repositories and open pull requests.", features: ["Read code and issues", "Open pull requests", "Follow checks"], connected: true },
  { id: "slack", name: "Slack", domain: "slack.com", category: "Messages", description: "Post updates and answer questions in channels.", features: ["Post to channels", "Answer mentions"] },
  { id: "linear", name: "Linear", domain: "linear.app", category: "Planning", description: "Turn runs into issues and keep their state current.", features: ["Create issues", "Update their state"] },
  { id: "notion", name: "Notion", domain: "notion.com", category: "Documents", description: "Search pages and write new ones.", features: ["Search pages", "Write pages"] },
  { id: "postgres", name: "Postgres", domain: "postgresql.org", category: "Data", description: "Answer questions from a read-only connection.", features: ["Run read-only queries", "Explain the schema"] },
];

const Tile = ({ name, icon }: { name: string; icon?: React.ReactNode }) => <>{icon ?? (Array.from(name.trim())[0] ?? "?").toUpperCase()}</>;

export function IntegrationPicker({
  integrations = SAMPLE, appName = "amami-ui", appIcon, defaultSelected, onToggle, onExplore, onBack, onClose, labels, action = "explore", className,
}: IntegrationPickerProps) {
  const id = React.useId();
  const root = React.useRef<HTMLDivElement>(null);
  const input = React.useRef<HTMLInputElement>(null);
  const list = React.useRef<HTMLDivElement>(null);
  const bar = React.useRef<HTMLSpanElement>(null);
  const [picked, setPicked] = React.useState(defaultSelected ?? integrations[0]?.id);
  /** Only what was switched here; everything else is as given */
  const [turned, setTurned] = React.useState<Record<string, boolean>>({});
  const [query, setQuery] = React.useState("");
  const [said, setSaid] = React.useState("");
  const isOn = (it: Integration) => turned[it.id] ?? it.connected ?? false;
  const say = { title: "Integrations", search: "Search integrations", explore: "Explore integration", connect: "Connect", disconnect: "Disconnect", ...labels };
  const words = query.trim().toLowerCase().split(/\s+/);
  const found = integrations.filter((it) => { const all = [it.name, it.domain, it.category, it.description].join(" ").toLowerCase(); return words.every((w) => all.includes(w)); });
  const groups = [{ name: "Connected", items: found.filter(isOn) }, { name: "Available", items: found.filter((it) => !isOn(it)) }].filter((g) => g.items.length);
  const rows = groups.flatMap((g) => g.items);
  const now = rows.find((it) => it.id === picked) ?? rows[0];
  const on = !!now && isOn(now);
  // Measured inside the scroller, so scrolling is not mistaken for a move
  const content = React.useRef<HTMLDivElement>(null);
  useFlip(content);

  React.useLayoutEffect(() => {
    const [el, row] = [bar.current, list.current?.querySelector<HTMLElement>("[data-at]")];
    if (!el) return;
    if (!row) { el.style.opacity = "0"; return; }
    const fresh = el.style.opacity !== "1";
    if (fresh) el.style.transition = "none";
    Object.assign(el.style, { transform: `translateY(${row.offsetTop}px)`, height: `${row.offsetHeight}px`, opacity: "1" });
    if (fresh) { void el.offsetWidth; el.style.transition = ""; }
  });
  React.useEffect(() => {
    const jump = (e: KeyboardEvent) => { if (e.key === "/" && (e.metaKey || e.ctrlKey) && !e.defaultPrevented) { e.preventDefault(); input.current?.focus(); } };
    window.addEventListener("keydown", jump);
    // The rings rest while nobody can see them
    const el = root.current;
    const watch = typeof IntersectionObserver === "undefined" || !el ? null : new IntersectionObserver(([e]) => el.toggleAttribute("data-away", !e.isIntersecting));
    if (el) watch?.observe(el);
    return () => { window.removeEventListener("keydown", jump); watch?.disconnect(); };
  }, []);

  const pick = (it: Integration | undefined) => {
    if (!it) return;
    setPicked(it.id);
    document.getElementById(`${id}-${integrations.indexOf(it)}`)?.scrollIntoView?.({ block: "nearest" });
  };
  const toggle = () => {
    if (!now) return;
    setPicked(now.id);
    setTurned((t) => ({ ...t, [now.id]: !on }));
    setSaid(`${now.name} ${on ? "disconnected" : "connected"}`);
    onToggle?.(now.id, !on);
  };
  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.nativeEvent.isComposing) return;
    const at = rows.findIndex((it) => it === now);
    if (e.key === "ArrowDown") pick(rows[(at + 1) % rows.length]);
    else if (e.key === "ArrowUp") pick(rows[(at - 1 + rows.length) % rows.length]);
    else if (e.key === "Enter") { if (!e.repeat) toggle(); }
    else if (e.key === "ArrowLeft" && !query && onBack) onBack();
    else if (e.key === "Escape" && query) { e.stopPropagation(); setQuery(""); }
    else if (e.key === "Escape" && onClose) onClose();
    else return;
    e.preventDefault();
  };

  return (
    <div ref={root} className={cx("ami ami-panel ami-connect", className)} role="group" aria-label={say.title}>
      <Base />
      <PanelStyle />
      <MotionStyle />
      <style href="ami-connect-1" precedence="ami">{css}</style>
      <div className="ami-connect__field">
        {onBack ? <button type="button" aria-label="Back" onClick={onBack}><Icon name="left" /></button> : <Icon name="search" />}
        <input
          ref={input} type="text" role="combobox" aria-label={say.search} aria-expanded={rows.length > 0} aria-autocomplete="list" aria-controls={`${id}-list`} aria-activedescendant={now ? `${id}-${integrations.indexOf(now)}` : undefined}
          autoComplete="off" spellCheck={false} placeholder={say.search} value={query} onChange={(e) => setQuery(e.target.value)} onKeyDown={onKeyDown}
        />
      </div>
      <div className="ami-connect__in">
        <div ref={list} id={`${id}-list`} role="listbox" aria-label={say.title} className="ami-connect__list" hidden={!rows.length}>
          <span ref={bar} className="ami-connect__bar" aria-hidden="true" />
          <div ref={content}>
            {groups.map((g) => (
              <div key={g.name} role="group" aria-label={g.name}>
                <div className="ami-connect__group" data-flip={`group ${g.name}`} aria-hidden="true">{g.name}</div>
                {g.items.map((it) => (
                  <div key={it.id} id={`${id}-${integrations.indexOf(it)}`} role="option" aria-selected={it === now} data-at={it === now || undefined} data-flip={it.id} onPointerDown={(e) => e.preventDefault()} onClick={() => pick(it)}>
                    <span className="ami-connect__tile" aria-hidden="true"><Tile {...it} /></span>
                    <span className="ami-connect__name" title={it.name}>{it.name}</span>{" "}
                    {it.category && <small>{it.category}</small>}
                  </div>
                ))}
              </div>
            ))}
          </div>
        </div>
        {!rows.length && <p className="ami-connect__none">{integrations.length ? `Nothing matches “${query.trim()}”` : "Nothing to connect yet."}</p>}
        {now && (
          <div className="ami-connect__main">
            <div className="ami-connect__art ami-dots" data-on={on || undefined} aria-hidden="true">
              <span className="ami-connect__big" data-app=""><Tile name={appName} icon={appIcon} /></span>
              <span className="ami-connect__link"><svg key={String(on) + now.id} viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round"><path d={on ? "M3 5.5h9M9.5 3 12 5.5 9.5 8M13 10.5H4M6.5 8 4 10.5 6.5 13" : "M8 3.5v9M3.5 8h9"} /></svg></span>
              <span key={now.id} className="ami-connect__big"><Tile {...now} /></span>
            </div>
            <div className="ami-connect__text">
              <div className="ami-connect__head">
                <h3 key={now.id} className="ami-swap">{appName} + {now.name}</h3>
                {action === "explore" && <button type="button" role="switch" aria-checked={on} aria-label={`${on ? say.disconnect : say.connect} ${now.name}`} onClick={toggle}><i /></button>}
              </div>
              <div key={now.id} className="ami-swap">
                {now.domain && <p className="ami-connect__domain">{now.domain}</p>}
                {now.description && <p>{now.description}</p>}
                {!!now.features?.length && <ul>{now.features.map((f, i) => <li key={i}><Icon name="check" size={14} />{f}</li>)}</ul>}
              </div>
              {action === "connect" ? <button type="button" className="ami-btn" data-kind={on ? undefined : "primary"} onClick={toggle}>{on ? say.disconnect : say.connect}{" "}<span className="ami-sr">{now.name}</span></button>
                : onExplore && <button type="button" className="ami-btn" onClick={() => onExplore(now.id)}>{say.explore}</button>}
            </div>
          </div>
        )}
      </div>
      <span className="ami-sr" aria-live="polite">{said}</span>
      <span className="ami-sr" role="status">{now ? `${now.name}, ${on ? "connected" : "not connected"}. ${now.description ?? ""}` : "Nothing found"}</span>
    </div>
  );
}

const css = `
.ami-connect { container-type: inline-size; max-width: 720px; }
.ami-connect__field { display: flex; align-items: center; gap: 10px; padding: 0 16px; border-bottom: 1px solid var(--line); color: var(--muted); }
.ami-connect__field input { flex: 1; min-width: 0; height: 50px; padding: 0; border: 0; background: none; color: var(--ink); font-size: 16px; }
.ami-connect__field input::placeholder { color: var(--muted); opacity: 1; }
.ami-connect__field input:focus-visible { outline: none; }
.ami-connect__field:has(input:focus-visible) { border-color: var(--accent); box-shadow: 0 1px 0 var(--accent); }
.ami-connect__field button { display: grid; place-items: center; width: 32px; height: 32px; margin-left: -8px; padding: 0; border: 0; border-radius: 6px; background: none; color: inherit; cursor: pointer; }
.ami-connect__field button:hover { background: var(--fill); color: var(--ink); }
.ami-connect__in { display: grid; grid-template-columns: 240px minmax(0, 1fr); }
.ami-connect__list { position: relative; height: 356px; padding: 4px 8px 8px; overflow-y: auto; }
.ami-connect__none { grid-column: 1 / -1; min-height: 120px; padding: 16px !important; color: var(--muted); overflow-wrap: anywhere; }
.ami-connect__bar { position: absolute; top: 0; left: 8px; right: 8px; border-radius: 8px; background: var(--fill); opacity: 0; transition: transform 260ms var(--ease), height 260ms var(--ease); }
.ami-connect__group { padding: 10px 10px 4px; color: var(--muted); font-size: 12px; }
.ami-connect [role="option"] { position: relative; display: flex; align-items: center; gap: 10px; min-height: 40px; padding: 4px 10px 4px 8px; border-radius: 8px; cursor: pointer; }
.ami-connect__tile { flex: none; display: grid; place-items: center; width: 26px; height: 26px; border: 1px solid var(--line); border-radius: 6px; background: var(--surface); font-size: 12px; font-weight: 600; }
.ami-connect :is(.ami-connect__tile, .ami-connect__big) > :is(svg, img) { width: 60%; height: 60%; }
.ami-connect__name { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ami-connect [aria-selected="true"] .ami-connect__name { font-weight: 500; }
.ami-connect small { color: var(--muted); font-size: 12px; }
.ami-connect__main { display: flex; flex-direction: column; min-width: 0; border-left: 1px solid var(--line); }
.ami-connect__art { display: flex; align-items: center; justify-content: center; height: 132px; border-bottom: 1px solid var(--line); overflow: hidden; }
.ami-connect__big { position: relative; display: grid; place-items: center; width: 52px; height: 52px; border: 1px solid var(--line); border-radius: 12px; background: var(--surface); font-size: 20px; font-weight: 600; }
.ami-connect__big:not([data-app]) { animation: ami-connect-swap 320ms var(--ease) backwards; }
.ami-connect__big[data-app] { border-color: var(--ink); background: var(--ink); color: var(--surface); }
@keyframes ami-connect-swap { from { opacity: 0; filter: blur(6px); transform: translateY(8px); } }
.ami-connect__link { display: flex; align-items: center; color: var(--muted); }
.ami-connect__link::before, .ami-connect__link::after { content: ""; width: 18px; border-top: 1px dashed var(--strong); }
.ami-connect__link svg { width: 28px; height: 28px; padding: 6px; border: 1px solid var(--line); border-radius: 50%; background: var(--surface); }
[data-on] > .ami-connect__link::before, [data-on] > .ami-connect__link::after { border-top: 1px solid var(--ink); }
[data-on] > .ami-connect__link svg { color: var(--ink); animation: ami-connect-turn 500ms var(--ease); }
@keyframes ami-connect-turn { from { transform: rotate(-180deg); } }
[data-on] > .ami-connect__big::after { content: ""; position: absolute; inset: -1px; border: 1px solid var(--strong); border-radius: 12px; opacity: 0; animation: ami-connect-ring 2.8s ease-out infinite; }
[data-away] .ami-connect__big::after { animation-play-state: paused !important; }
@keyframes ami-connect-ring { from { opacity: 1; } 70%, to { opacity: 0; transform: scale(1.7); } }
.ami-connect__text { flex: 1; display: flex; flex-direction: column; align-items: flex-start; gap: 12px; padding: 14px 16px 16px; color: var(--body); }
.ami-connect__text > .ami-btn { margin-top: auto; color: var(--ink); }
.ami-connect__text > .ami-btn[data-kind] { color: var(--surface); }
.ami-connect__head { display: flex; align-items: center; justify-content: space-between; gap: 12px; width: 100%; min-height: 32px; margin-bottom: -10px; }
.ami-connect h3 { min-width: 0; color: var(--ink); font-size: 14px; font-weight: 600; letter-spacing: -0.02em; overflow-wrap: anywhere; }
.ami-connect__domain { margin-bottom: 8px !important; color: var(--muted); font-size: 12px; }
.ami-connect ul { display: grid; gap: 4px; margin-top: 10px; }
.ami-connect li { display: flex; align-items: center; gap: 8px; }
.ami-connect li svg { color: var(--muted); }
.ami-connect [role="switch"] { flex: none; display: grid; place-items: center; width: 44px; height: 32px; margin-right: -6px; padding: 0; border: 0; border-radius: 6px; background: none; cursor: pointer; }
.ami-connect [role="switch"] i { position: relative; width: 32px; height: 18px; border-radius: 9px; background: var(--muted); transition: background-color 200ms; }
.ami-connect [role="switch"] i::after { content: ""; position: absolute; top: 2px; left: 2px; width: 14px; height: 14px; border-radius: 50%; background: var(--surface); transition: transform 200ms var(--ease); }
.ami-connect [aria-checked="true"] i { background: var(--ink); }
.ami-connect [aria-checked="true"] i::after { transform: translateX(14px); }
@container (max-width: 559px) {
  .ami-connect__in { grid-template-columns: minmax(0, 1fr); }
  .ami-connect__list { height: 220px; }
  .ami-connect__main { border-top: 1px solid var(--line); border-left: 0; }
  .ami-connect__art, .ami-connect ul { display: none; }
}
@media (pointer: coarse) { .ami-connect [role="option"] { min-height: 46px; } }
`;
