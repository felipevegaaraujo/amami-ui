"use client";

import * as React from "react";

/*
 * Dropzone: drop files in and see what is done, what is still going and what failed.
 * Self-contained; MIT, amami-ui.
 */

export type UploadItem = {
  id: string;
  name: string;
  size: number;
  status: "uploading" | "done" | "error" | "rejected";
  /** 0 to 1 */
  progress: number;
  error?: string;
  /** Missing on samples */
  file?: File;
};

export type DropzoneProps = {
  /** Extensions such as ".pdf"; any file when left out */
  accept?: string[];
  /** In bytes, 25 MB when left out */
  maxSize?: number;
  /** Uploads one file; rejecting marks it as failed. Simulated when left out. */
  onUpload?: (file: File, onProgress: (p: number) => void) => Promise<void>;
  onChange?: (items: UploadItem[]) => void;
  /** Replaces the line on accepted types and size */
  hint?: string;
  /** Plays a sample drop of four files, for previews */
  autoplay?: boolean;
  className?: string;
};

/* amami:shared core motion seen icon mark */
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

type Row = UploadItem & { left?: number };

const SAMPLES = [
  { name: "Board report Q4.pdf", size: 2_480_000 }, { name: "Site photos, north entrance.png", size: 8_120_000 },
  { name: "Supplier prices.xlsx", size: 341_000, fails: true }, { name: "Interview with Ana.mp3", size: 18_700_000 },
];
const isQuiet = () => !window.matchMedia || window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function formatSize(bytes: number) {
  const n = Number.isFinite(bytes) ? Math.max(0, bytes) : 0;
  const [kb, mb] = [n / 1024, n / 1048576];
  return n < 1000 ? `${n} B` : kb < 1000 ? `${Math.round(kb)} KB` : `${+mb.toFixed(mb < 10 ? 1 : 0)} MB`;
}
const extOf = (name: string) => (name.includes(".") ? name.split(".").pop()!.toLowerCase() : "");

/** Stands in for a server: bigger files take longer, between one and five seconds. */
function pretend(size: number, fails: boolean, onProgress: (p: number) => void, timers: Set<ReturnType<typeof setInterval>>) {
  return new Promise<void>((resolve, reject) => {
    const total = Math.min(5000, 1100 + size / 4500);
    let spent = 0;
    const timer = setInterval(() => {
      spent += 120;
      if (fails && spent > total * 0.6) reject(new Error("Connection lost"));
      else if (spent >= total) resolve();
      else return onProgress(spent / total);
      clearInterval(timer);
      timers.delete(timer);
    }, 120);
    timers.add(timer);
  });
}

export function Dropzone({ accept, maxSize = 25 * 1024 * 1024, onUpload, onChange, hint, autoplay = false, className }: DropzoneProps) {
  const id = React.useId();
  const root = React.useRef<HTMLDivElement>(null);
  const picker = React.useRef<HTMLInputElement>(null);
  const area = React.useRef<HTMLButtonElement>(null);
  const [rows, setRows] = React.useState<Row[]>([]);
  const [leaving, setLeaving] = React.useState<string[]>([]);
  const [over, setOver] = React.useState<number | null>(null);
  const [said, setSaid] = React.useState("");
  const now = React.useRef<Row[]>([]);
  const count = React.useRef(0);
  /** The latest try per file, so that a late answer to an older one is ignored */
  const tries = React.useRef(new Map<string, number>());
  const timers = React.useRef(new Set<ReturnType<typeof setInterval>>());
  const handlers = React.useRef({ onUpload, onChange });
  React.useEffect(() => { handlers.current = { onUpload, onChange }; });
  useSeen(root);

  const commit = (next: Row[]) => {
    now.current = next;
    setRows(next);
    handlers.current.onChange?.(next.map(({ left: _, ...item }) => item));
  };
  const patch = (key: string, part: Partial<Row>) => commit(now.current.map((r) => (r.id === key ? { ...r, ...part } : r)));

  const start = (row: Row, fails = false) => {
    const turn = (tries.current.get(row.id) ?? 0) + 1;
    tries.current.set(row.id, turn);
    const current = () => tries.current.get(row.id) === turn;
    const began = Date.now();
    const onProgress = (p: number) => {
      const progress = Math.max(0, Math.min(1, Number.isFinite(p) ? p : 0));
      const spent = Date.now() - began;
      if (current()) patch(row.id, { progress, left: progress > 0.05 && spent > 400 ? (spent / progress) * (1 - progress) : undefined });
    };
    const work = row.file && handlers.current.onUpload
      ? new Promise<void>((done) => done(handlers.current.onUpload!(row.file!, onProgress)))
      : pretend(row.size, fails, onProgress, timers.current);
    work.then(
      () => { if (current()) { patch(row.id, { status: "done", progress: 1, left: undefined }); setSaid(`${row.name} uploaded`); } },
      (e) => {
        if (!current()) return;
        const error = (e instanceof Error ? e.message : typeof e === "string" ? e : "") || "Upload failed";
        patch(row.id, { status: "error", error, left: undefined });
        setSaid(`${row.name} failed: ${error}`);
      },
    );
  };
  const make = (part: Pick<Row, "name" | "size" | "file">): Row => {
    const types = accept?.map((a) => a.replace(/^\./, "").toLowerCase());
    const error = types?.length && !types.includes(extOf(part.name)) ? "This type is not accepted" : part.size > maxSize ? `Larger than ${formatSize(maxSize)}` : undefined;
    return { ...part, id: `${id}-${count.current++}`, status: error ? "rejected" : "uploading", progress: 0, error };
  };
  const add = (files: File[]) => {
    const next = files.map((file) => make({ name: file.name, size: file.size, file }));
    if (!next.length) return;
    commit([...now.current, ...next]);
    next.forEach((r) => { if (r.status === "uploading") start(r); });
    const refused = next.filter((r) => r.status === "rejected");
    if (refused.length) setSaid(refused.map((r) => `${r.name}: ${r.error}`).join(". "));
  };

  React.useEffect(() => {
    if (!autoplay) return;
    const drop = () => {
      setOver(null);
      const next = SAMPLES.map(({ name, size }): Row => ({ name, size, id: `${id}-${count.current++}`, status: "uploading", progress: 0 }));
      commit([...now.current, ...next]);
      next.forEach((r, i) => start(r, SAMPLES[i].fails));
    };
    let timer: ReturnType<typeof setTimeout>;
    const lift = () => { setOver(SAMPLES.length); timer = setTimeout(drop, 1100); };
    if (typeof IntersectionObserver === "undefined") { timer = setTimeout(lift, 700); return () => clearTimeout(timer); }
    const watch = new IntersectionObserver((e) => { if (e.some((x) => x.isIntersecting)) { watch.disconnect(); timer = setTimeout(lift, 700); } });
    watch.observe(area.current!);
    return () => { watch.disconnect(); clearTimeout(timer); };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- plays once
  }, [autoplay]);
  React.useEffect(() => {
    const [running, turns] = [timers.current, tries.current];
    return () => { running.forEach(clearInterval); running.clear(); turns.clear(); };
  }, []);

  const drop = (key: string) => { setLeaving((l) => l.filter((x) => x !== key)); commit(now.current.filter((r) => r.id !== key)); };
  const remove = (key: string) => {
    const staying = rows.filter((r) => r.id === key || !leaving.includes(r.id));
    const i = staying.findIndex((r) => r.id === key);
    const next = staying[i + 1] ?? staying[i - 1];
    (next ? root.current?.querySelector<HTMLElement>(`[data-remove="${next.id}"]`) : area.current)?.focus();
    tries.current.delete(key);
    if (isQuiet()) drop(key); else setLeaving((l) => [...l, key]);
  };
  const retry = (row: Row) => {
    root.current?.querySelector<HTMLElement>(`[data-remove="${row.id}"]`)?.focus();
    patch(row.id, { status: "uploading", progress: 0, error: undefined, left: undefined });
    start(row);
  };

  const names = accept?.map((a) => a.replace(/^\./, "").toUpperCase()) ?? [];
  const note = hint ?? `${names.length > 1 ? `${names.slice(0, -1).join(", ")} or ${names[names.length - 1]}` : names[0] ?? "Any file"}, up to ${formatSize(maxSize)}`;
  const isFiles = (e: React.DragEvent) => [...e.dataTransfer.types].includes("Files");

  return (
    <div
      ref={root} className={cx("ami ami-drop", className)}
      onDragEnter={(e) => { if (isFiles(e)) { e.preventDefault(); setOver([...e.dataTransfer.items].filter((x) => x.kind === "file").length); } }}
      onDragOver={(e) => { if (isFiles(e)) e.preventDefault(); }}
      onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOver(null); }}
      onDrop={(e) => { if (isFiles(e)) { e.preventDefault(); setOver(null); add([...e.dataTransfer.files]); } }}
    >
      <Base />
      <MotionStyle />
      <style href="ami-drop-1" precedence="ami">{css}</style>
      <button ref={area} type="button" className="ami-drop__area" data-over={over !== null || undefined} aria-describedby={`${id}-note`} onClick={() => picker.current?.click()}>
        <span className="ami-drop__docs" aria-hidden="true"><i /><i /><i /></span>
        <span key={over ?? "rest"} className="ami-drop__title ami-swap">{over === null ? <>Drop files here or <u>choose them</u></> : over > 0 ? `Drop ${over} ${over === 1 ? "file" : "files"}` : "Drop to upload"}</span>
      </button>
      <p id={`${id}-note`} className="ami-drop__note">{note}</p>
      <input ref={picker} type="file" multiple hidden accept={accept?.map((a) => (a.includes("/") || a.startsWith(".") ? a : `.${a}`)).join(",")} aria-label="Choose files" onChange={(e) => { add([...(e.target.files ?? [])]); e.target.value = ""; }} />
      {rows.length > 0 && (
        <ul>
          {rows.map((r, i) => {
            const bad = r.status === "error" || r.status === "rejected";
            const out = leaving.includes(r.id);
            const percent = Math.round(r.progress * 100);
            return (
              <li key={r.id} data-status={r.status} data-leaving={out || undefined} inert={out} style={{ "--i": Math.min(i, 6) } as React.CSSProperties} onAnimationEnd={(e) => { if (e.animationName === "ami-drop-out") drop(r.id); }}>
                <div><div className="ami-drop__row">
                  <span className="ami-drop__type ami-mono" aria-hidden="true">{extOf(r.name).slice(0, 4) || "file"}</span>
                  <span className="ami-drop__name" title={r.name}>{r.name}</span>
                  <span className="ami-drop__state" data-bad={bad || undefined}>
                    {r.status === "done" ? <span key="done" className="ami-drop__done"><Mark state="done" />{formatSize(r.size)}</span>
                      : bad ? <><Mark state="failed" />{r.error}</>
                      : <>{percent}% of {formatSize(r.size)}{r.left !== undefined && <span>, {Math.max(1, Math.ceil(r.left / 1000))}s left</span>}</>}
                  </span>
                  <span className="ami-drop__end">
                    {r.status === "error" && <button type="button" className="ami-btn" data-kind="quiet" aria-label={`Retry ${r.name}`} onClick={() => retry(r)}>Retry</button>}
                    <button type="button" className="ami-btn" data-kind="quiet" data-remove={r.id} aria-label={`Remove ${r.name}`} onClick={() => remove(r.id)}><Icon name="x" size={14} /></button>
                  </span>
                  {r.status !== "rejected" && <span className="ami-drop__bar" role="progressbar" aria-label={`Upload of ${r.name}`} aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100}><i style={{ transform: `scaleX(${r.progress})` }} /></span>}
                </div></div>
              </li>
            );
          })}
        </ul>
      )}
      <span className="ami-sr" aria-live="polite">{said}</span>
    </div>
  );
}

const css = `
.ami-drop { position: relative; width: 100%; max-width: 520px; }
.ami-drop__area { display: grid; justify-items: center; align-content: center; gap: 16px; width: 100%; min-height: 172px; padding: 28px 16px 48px; border: 1px dashed var(--strong); border-radius: 12px; background: var(--surface); font-weight: 500; text-align: center; cursor: pointer; transition: border-color 200ms, background-color 200ms; }
.ami-drop__area:hover { background: var(--bg); }
.ami-drop__area[data-over] { border: 1px solid var(--accent); box-shadow: inset 0 0 0 1px var(--accent); }
.ami-drop__title { display: block; min-height: 20px; }
.ami-drop__title u { text-decoration-color: var(--strong); text-underline-offset: 3px; }
.ami-drop__note { position: absolute; top: 126px; left: 16px; right: 16px; color: var(--muted); font-size: 12px; text-align: center; pointer-events: none; }
.ami-drop__docs { position: relative; width: 38px; height: 48px; }
.ami-drop__docs i { position: absolute; inset: 0; border: 1px solid var(--strong); border-radius: 5px; background: linear-gradient(var(--line) 0 0) 7px 12px / 22px 2px, linear-gradient(var(--line) 0 0) 7px 19px / 22px 2px, linear-gradient(var(--line) 0 0) 7px 26px / 14px 2px, var(--surface); background-repeat: no-repeat; transform-origin: 50% 120%; transition: transform 380ms cubic-bezier(0.3, 1.4, 0.5, 1), border-color 200ms; }
.ami-drop__docs i:nth-child(1) { transform: rotate(-5deg); }
.ami-drop__docs i:nth-child(2) { transform: rotate(5deg); }
[data-over] > .ami-drop__docs i { border-color: var(--accent); }
[data-over] > .ami-drop__docs i:nth-child(1) { transform: translate(-16px, -2px) rotate(-18deg); }
[data-over] > .ami-drop__docs i:nth-child(2) { transform: translate(16px, -2px) rotate(18deg); }
[data-over] > .ami-drop__docs i:nth-child(3) { transform: translateY(-8px); }
.ami-drop ul { margin-top: 8px; }
.ami-drop li { display: grid; grid-template-rows: 1fr; border-bottom: 1px solid var(--line); animation: ami-drop-in 320ms var(--ease) calc(var(--i) * 60ms) backwards; }
.ami-drop li:last-child { border-bottom: 0; }
.ami-drop li[data-leaving] { animation: ami-drop-out 240ms var(--ease) forwards; }
.ami-drop li > div { min-height: 0; overflow: hidden; }
@keyframes ami-drop-in { from { grid-template-rows: 0fr; opacity: 0; } }
@keyframes ami-drop-out { to { grid-template-rows: 0fr; opacity: 0; } }
.ami-drop__row { display: grid; grid-template-columns: 40px minmax(0, 1fr) auto; align-items: center; gap: 0 12px; padding: 10px 2px 12px; }
[data-status="error"] .ami-drop__row { animation: ami-drop-shake 360ms ease-in-out; }
@keyframes ami-drop-shake { 20%, 60% { transform: translateX(-4px); } 40%, 80% { transform: translateX(4px); } }
.ami-drop__type { grid-row: 1 / 3; display: grid; place-items: center; width: 40px; height: 40px; border: 1px solid var(--line); border-radius: 6px; background: var(--bg); color: var(--body); font-size: 12px; }
.ami-drop__name { overflow: hidden; font-weight: 500; text-overflow: ellipsis; white-space: nowrap; }
.ami-drop__state { grid-row: 2; grid-column: 2; min-width: 0; overflow: hidden; color: var(--muted); font-size: 12px; text-overflow: ellipsis; white-space: nowrap; }
.ami-drop__state .ami-mark { margin-right: 6px; vertical-align: -2px; }
.ami-drop__state[data-bad] { color: var(--bad); }
.ami-drop__done .ami-mark { animation: ami-drop-pop 320ms cubic-bezier(0.3, 1.6, 0.5, 1) backwards; }
@keyframes ami-drop-pop { from { opacity: 0; transform: scale(0.3); } }
.ami-drop__end { grid-row: 1 / 3; grid-column: 3; display: flex; }
.ami-drop__end [data-remove] { width: 32px; padding: 0; color: var(--muted); }
.ami-drop__end :focus-visible { outline-offset: -2px; }
.ami-drop__bar { grid-column: 2 / 4; height: 3px; margin-top: 6px; border-radius: 2px; background: var(--fill); overflow: hidden; }
.ami-drop__bar i { display: block; height: 100%; border-radius: 2px; background: var(--accent); transform-origin: left; transition: transform 240ms linear, background-color 200ms; }
[data-status="done"] .ami-drop__bar i { background: var(--ink); }
[data-status="error"] .ami-drop__bar i { background: var(--bad); }
`;
