import type { Demo } from "../groups";
import { useEffect, useState } from "react";
import { AgentBranches, type BranchAgent, type BranchTask } from "../../components/agent-branches";
import { AgentGraph, type GraphCall, type GraphNode } from "../../components/agent-graph";
import { AgentOrgChart, type OrgEscalation, type OrgNode } from "../../components/agent-org-chart";
import { AgentOverlapMap, type OverlapConflict } from "../../components/agent-overlap-map";
import { AgentMetroMap, type MetroLine, type MetroStation } from "../../components/agent-metro-map";
import { AgentSequence, type SeqMessage, type SeqParticipant } from "../../components/agent-sequence";
import { AgentStateMachine, type MachineState, type MachineTransition } from "../../components/agent-state-machine";
import { CollaborationStream, type StreamMessage } from "../../components/collaboration-stream";
import { FanoutGrid, type FanoutTask } from "../../components/fan-out-grid";
import { PetriNet, type PetriPlace, type PetriTransition } from "../../components/petri-net";
import { RunTransit } from "../../components/run-transit";
import { ToolCallsNetwork, type NetworkCall } from "../../components/tool-calls-network";

const branchAgents: BranchAgent[] = [
  { id: "lead", name: "Report lead", base: 3000 },
  { id: "market", name: "Market research", parent: "lead", start: 7, summary: 2400 },
  { id: "rivals", name: "Competitors", parent: "lead", start: 7, summary: 3100 },
  { id: "numbers", name: "Sales figures", parent: "lead", start: 7, summary: 1200 },
];
const branchTasks: BranchTask[] = [
  { id: "t1", agent: "lead", label: "Plan", start: 0, end: 6.5, tokens: 4000 },
  { id: "t2", agent: "market", label: "Read 12 sources", start: 8.5, end: 19, tokens: 96_000 },
  { id: "t3", agent: "market", label: "Summarise", start: 20, end: 24, tokens: 4000 },
  { id: "t4", agent: "rivals", label: "Compare pricing pages", start: 8.5, end: 31, tokens: 54_000 },
  { id: "t5", agent: "numbers", label: "Query sales", tool: "warehouse.query", start: 8.5, end: 16, tokens: 21_000 },
  { id: "t6", agent: "lead", label: "Write the draft", start: 33, end: 46, tokens: 14_000 },
];
const Branches = () => <AgentBranches title="Q4 market report" agents={branchAgents} tasks={branchTasks} startAt={21} speed={2} />;

function Transit() {
  const [progress, setProgress] = useState(0.46);
  const [paused, setPaused] = useState(false);
  const done = progress >= 1;
  useEffect(() => {
    if (paused || done) return;
    const t = setInterval(() => setProgress((p) => Math.min(1, p + 0.012 + Math.random() * 0.016)), 1400);
    return () => clearInterval(t);
  }, [paused, done]);
  return (
    <RunTransit
      title="Customer migration" from={{ code: "Postgres", label: "prod-eu-1" }} to={{ code: "Aurora", label: "eu-central-1" }}
      progress={progress} eta={(1 - progress) * 250_000} took={655_000} status={done ? "done" : paused ? "paused" : "running"}
      agent={{ id: "migrator", name: "Migrator" }} actionLabel={done ? "Run again" : paused ? "Resume" : "Pause"}
      onAction={() => (done ? setProgress(0) : setPaused(!paused))}
    />
  );
}

const graphNodes: GraphNode[] = [
  { id: "you", kind: "user", name: "You" },
  { id: "triage", kind: "agent", name: "Triage", detail: "Opus 5.6", status: "working", doing: "Sorting 14 new tickets", cost: 0.31, lead: true },
  { id: "billing", kind: "agent", name: "Billing", detail: "Sonnet 5.6", status: "waiting", doing: "Wants to refund order 8841", cost: 0.12 },
  { id: "docs", kind: "agent", name: "Help writer", detail: "Haiku 5.5", status: "working", doing: "Drafting an answer about seats", cost: 0.02 },
  { id: "logs", kind: "agent", name: "Log reader", detail: "Sonnet 5.6", status: "error", doing: "The log service timed out twice", cost: 0.09 },
  { id: "tickets", kind: "tool", name: "Ticket queue", short: "Tickets" },
  { id: "payments", kind: "tool", name: "Payments API", short: "Payments" },
  { id: "help", kind: "tool", name: "Help centre", short: "Help" },
  { id: "search", kind: "tool", name: "Log search", short: "Logs" },
  { id: "mail", kind: "tool", name: "Mail" },
];
const graphBeats: [string, string, string, number, boolean?][] = [
  ["triage", "tickets", "next 5 tickets", 640], ["triage", "docs", "Answer the seat question", 2100], ["docs", "help", "seats and billing", 480],
  ["billing", "payments", "order 8841", 910], ["triage", "logs", "Why did checkout fail?", 1800], ["logs", "search", "checkout 500", 3000, true],
  ["triage", "you", "3 tickets need a look", 900], ["docs", "help", "invite a teammate", 520], ["docs", "mail", "reply to ticket 2207", 700],
];
function Graph() {
  const [calls, setCalls] = useState<GraphCall[]>(() => graphBeats.map(([from, to, label, ms, bad], i) => ({ id: `s${i}`, from, to, label, ms, at: Date.now() - (graphBeats.length - i) * 4500, status: bad ? "error" : i === 8 ? "pending" : "ok" })));
  useEffect(() => {
    let n = 0;
    const timer = setInterval(() => {
      const [from, to, label, ms, bad] = graphBeats[n % graphBeats.length];
      n++;
      setCalls((all) => [...all.slice(-24).map((c) => (c.status === "pending" ? { ...c, status: "ok" as const } : c)), { id: `n${n}`, from, to, label, ms, at: Date.now(), status: bad ? "error" : "pending" }]);
    }, 3500);
    return () => clearInterval(timer);
  }, []);
  // Now and then an agent picks up one more tool, and lets it go again
  const [extra, setExtra] = useState(false);
  useEffect(() => {
    const timer = setInterval(() => setExtra((on) => !on), 9000);
    return () => clearInterval(timer);
  }, []);
  return <AgentGraph title="Support desk" nodes={extra ? [...graphNodes, { id: "crm", kind: "tool", name: "Customer records", short: "Records" }] : graphNodes} calls={calls} edges={[["you", "triage"], ["triage", "billing"], ["billing", "mail"], ["billing", "crm"]]} />;
}

const overlaps: OverlapConflict[] = [
  { id: "limit", label: "Contradicts", severity: "high", title: "Priya’s agent raises the Pro limit to 50 seats, Lena’s emails still say 25", sides: [{ personId: "priya", agentName: "Claude Code", harness: "cc" }, { personId: "lena", agentName: "Mailer" }] },
  { id: "files", label: "Same files", severity: "medium", title: "Both edit checkout/cart.ts on separate branches", sides: [{ personId: "priya", agentName: "Claude Code", harness: "cc" }, { personId: "jonas", agentName: "Claude Code", harness: "cc" }] },
  { id: "work", label: "Same work", severity: "medium", title: "Two agents write the welcome checklist", sides: [{ personId: "jonas", agentName: "Copy agent" }, { personId: "lena", agentName: "Mailer" }] },
  { id: "words", label: "Out of sync", severity: "low", title: "“Workspace” in the app, “team” in the help centre", sides: [{ personId: "jonas", agentName: "Copy agent" }, { personId: "omar", agentName: "Docs bot" }] },
];
const laterOverlap: OverlapConflict = { id: "tone", label: "Same files", severity: "medium", title: "Both rewrite the trial reminder", sides: [{ personId: "lena", agentName: "Mailer" }, { personId: "omar", agentName: "Docs bot" }] };
function Overlaps() {
  // One conflict is settled while another one turns up
  const [later, setLater] = useState(false);
  useEffect(() => {
    const timer = setInterval(() => setLater((on) => !on), 6000);
    return () => clearInterval(timer);
  }, []);
  return (
    <AgentOverlapMap
      people={[
        { id: "priya", name: "Priya Nair", note: "Pricing page and plan limits" }, { id: "lena", name: "Lena Vogel", note: "Billing emails" },
        { id: "jonas", name: "Jonas Weber", note: "Onboarding flow" }, { id: "omar", name: "Omar Aziz", note: "Help centre" }, { id: "mei", name: "Mei Tanaka", note: "Mobile app" },
      ]}
      conflicts={later ? [...overlaps.filter((c) => c.id !== "work"), laterOverlap] : overlaps} harnesses={{ cc: { name: "Claude Code" } }}
    />
  );
}

const metroStations: MetroStation[] = [
  { id: "brief", label: "Brief", col: 0, row: 1, detail: "Scope agreed with the mobile team" },
  { id: "split", label: "Split work", col: 1, row: 1 },
  { id: "code", label: "Write fix", col: 2, row: 0, duration: 312_000, tools: [{ name: "GitHub" }] },
  { id: "tests", label: "Run tests", col: 3, row: 0, duration: 95_000, tools: [{ name: "CI" }] },
  { id: "notes", label: "Draft notes", col: 2, row: 2 },
  { id: "review", label: "Review", col: 4, row: 1, detail: "The fix and the notes are read together" },
  { id: "store", label: "App store", col: 5, row: 1, detail: "Submits build 2.4.1 for review" },
];
// Where each agent is at every beat; the review waits for a person before the last one
const metroBeats: [string, string, string][] = [
  ["brief", "", ""], ["split", "", ""], ["split", "split", "split"], ["split", "code", "split"], ["split", "code", "notes"], ["split", "tests", "notes"], ["review", "review", "review"],
];
function Metro() {
  const [beat, setBeat] = useState(3);
  const [sent, setSent] = useState(false);
  const last = beat === metroBeats.length - 1;
  useEffect(() => {
    if (last && !sent) return;
    const timer = setTimeout(() => { setBeat(last ? 0 : beat + 1); setSent(false); }, last ? 7000 : 2800);
    return () => clearTimeout(timer);
  }, [beat, last, sent]);
  const [plan, code, write] = metroBeats[beat];
  const status = (at: string) => (!at ? "idle" : at === "review" ? "done" : "running") as MetroLine["status"];
  const lines: MetroLine[] = [
    { id: "planner", name: "Planner", model: "Opus 5.6", stations: ["brief", "split", "review", "store"], at: sent ? "store" : plan, status: sent ? "done" : "running" },
    { id: "coder", name: "Coder", model: "Sonnet 5.6", stations: ["split", "code", "tests", "review"], at: code, status: status(code) },
    { id: "writer", name: "Writer", model: "Haiku 5.5", stations: ["split", "notes", "review"], at: write, status: status(write) },
  ];
  return <AgentMetroMap title="Ship 2.4.1" lines={lines} stations={metroStations.map((s) => (s.id === "review" && last && !sent ? { ...s, status: "waiting" } : s))} onApprove={() => setSent(true)} onReject={() => setBeat(3)} />;
}

const machineStates: MachineState[] = [
  { id: "plan", label: "Planning", visits: 3, time: 6000, description: "Decides what to look up next." },
  { id: "tool", label: "Calling a tool", visits: 4, time: 19_000, tools: [{ name: "flights.search" }, { name: "calendar.read" }] },
  { id: "ask", label: "Your approval", kind: "waiting", col: 1, row: 1, visits: 1, time: 42_000, description: "The fare is €80 over the travel policy." },
  { id: "book", label: "Booking", col: 2, row: 1 },
  { id: "done", label: "Done", kind: "final", col: 3, row: 1 },
];
function Machine() {
  const [at, setAt] = useState("plan");
  const [counts, setCounts] = useState<Record<string, number>>({ plan: 2, retry: 1, more: 1, over: 1 });
  const go = (key: string, to: string) => { setCounts((c) => ({ ...c, [key]: (c[key] ?? 0) + 1 })); setAt(to); };
  useEffect(() => {
    if (at === "done") {
      const t = setTimeout(() => setAt("plan"), 6000);
      return () => clearTimeout(t);
    }
    const next = ({ book: ["booked", "done"], plan: ["plan", "tool"], tool: ["over", "ask"] } as Record<string, [string, string]>)[at];
    if (!next) return;
    const t = setTimeout(() => go(...next), 2600);
    return () => clearTimeout(t);
  }, [at]);
  const transitions: MachineTransition[] = [
    { from: "plan", to: "tool", label: "needs data", count: counts.plan }, { from: "tool", to: "tool", label: "timed out", count: counts.retry },
    { from: "tool", to: "plan", label: "not enough", count: counts.more }, { from: "tool", to: "ask", label: "over budget", count: counts.over },
    { from: "ask", to: "book", label: "approved", count: counts.yes }, { from: "ask", to: "plan", label: "rejected", count: counts.no }, { from: "book", to: "done", label: "ticket sent", count: counts.booked },
  ];
  return <AgentStateMachine agent={{ name: "Travel agent", model: "Sonnet 5.6" }} states={machineStates} transitions={transitions} current={at} onApprove={() => go("yes", "book")} onReject={() => go("no", "plan")} />;
}

const orgNodes: OrgNode[] = [
  { id: "ines", kind: "person", name: "Inês Duarte", role: "Operations" },
  { id: "noah", kind: "person", name: "Noah Bennett", role: "Support lead", parent: "ines" },
  { id: "sora", kind: "person", name: "Sora Kim", role: "Finance", parent: "ines" },
  { id: "abel", kind: "person", name: "Abel Okafor", role: "Warehouse", parent: "ines" },
  { id: "inbox", kind: "agent", name: "Inbox sorter", model: "Haiku 5.5", status: "working", parent: "noah", task: "Tagging this morning’s mail", tools: [{ name: "Shared inbox" }] },
  { id: "refunds", kind: "agent", name: "Refunds", model: "Sonnet 5.6", status: "idle", parent: "noah", tools: [{ name: "Payments" }, { name: "Orders" }] },
  { id: "books", kind: "agent", name: "Bookkeeper", model: "Opus 5.6", status: "working", parent: "sora", task: "Closing November" },
  { id: "chaser", kind: "agent", name: "Invoice chaser", model: "Haiku 5.5", status: "idle", parent: "sora" },
  { id: "stock", kind: "agent", name: "Stock watcher", model: "Sonnet 5.6", status: "working", parent: "abel", task: "Checking 340 items against orders" },
];
const orgAsks: OrgEscalation[] = [
  { id: "refund", from: "refunds", label: "Refund €480, above its €250 limit" },
  { id: "stock", from: "stock", label: "Reorder 200 boxes, the supplier changed its price" },
  { id: "books", from: "books", label: "Two November receipts are missing" },
];
function Org() {
  const [asks, setAsks] = useState<OrgEscalation[]>([]);
  const [next, setNext] = useState(0);
  useEffect(() => {
    // A new request every few seconds, never more than two open
    if (asks.length > 1) return;
    const timer = setTimeout(() => { setAsks((all) => [...all, { ...orgAsks[next % orgAsks.length], id: `e${next}` }]); setNext(next + 1); }, next ? 6000 : 2200);
    return () => clearTimeout(timer);
  }, [asks, next]);
  return <AgentOrgChart title="Operations team" nodes={orgNodes} escalations={asks} onApprove={(e) => setAsks((all) => all.filter((x) => x.id !== e.id))} />;
}

const seqPeople: SeqParticipant[] = [
  { id: "you", name: "You", kind: "person" }, { id: "lead", name: "Lead", model: "Opus 5.6", description: "Plans the fix and checks it." },
  { id: "finder", name: "Finder", model: "Sonnet 5.6" }, { id: "repo", name: "Repository", kind: "tool" }, { id: "ci", name: "CI", kind: "tool" },
];
const seqMessages: SeqMessage[] = [
  { id: "m1", from: "you", to: "lead", label: "Fix the crash on empty carts", at: 0 },
  { id: "m2", from: "lead", to: "lead", label: "Plan: find, patch, test", at: 2000 },
  { id: "m3", from: "lead", to: "finder", label: "Find the cause", at: 3000 },
  { id: "m4", from: "finder", to: "repo", label: "search emptyCart", at: 5000, detail: 'search_code({ query: "emptyCart", path: "src/" })' },
  { id: "m5", from: "repo", to: "finder", label: "3 matches", kind: "reply", replyTo: "m4", at: 6000 },
  { id: "m6", from: "finder", to: "lead", label: "Null total, cart.ts", kind: "reply", replyTo: "m3", at: 11_000 },
  { id: "m7", from: "lead", to: "ci", label: "Run the cart tests", at: 19_000, frame: "Retry" },
  { id: "m8", from: "ci", to: "lead", label: "Runner lost", kind: "reply", replyTo: "m7", status: "failed", at: 31_000, frame: "Retry", detail: "exit 137: runner ran out of memory" },
  { id: "m9", from: "lead", to: "ci", label: "Run them again", at: 33_000, frame: "Retry" },
  { id: "m10", from: "ci", to: "lead", label: "42 passed", kind: "reply", replyTo: "m9", at: 58_000, frame: "Retry" },
  { id: "m11", from: "lead", to: "you", label: "Ready to merge?", status: "waiting", at: 61_000 },
];
function Sequence() {
  const [shown, setShown] = useState(6);
  const over = shown === seqMessages.length;
  useEffect(() => {
    const timer = setTimeout(() => setShown(over ? 3 : shown + 1), over ? 9000 : 2400);
    return () => clearTimeout(timer);
  }, [shown, over]);
  return <AgentSequence title="Fix the cart crash" participants={seqPeople} messages={seqMessages.slice(0, shown)} />;
}

const netPlaces: PetriPlace[] = [
  { id: "script", label: "Script", col: 0, row: 0, tokens: 1 }, { id: "footage", label: "Footage", col: 0, row: 1, tokens: 1 },
  { id: "voice", label: "Voice track", col: 2, row: 0 }, { id: "cut", label: "Rough cut", col: 2, row: 1 },
  { id: "film", label: "Final film", col: 4, row: 0.5 }, { id: "live", label: "Published", col: 6, row: 0.5, kind: "end" },
];
const netSteps: PetriTransition[] = [
  { id: "speak", label: "Record voice", col: 1, row: 0, inputs: ["script"], outputs: ["voice"], agent: { id: "v", name: "Voice agent" } },
  { id: "edit", label: "Cut footage", col: 1, row: 1, inputs: ["footage"], outputs: ["cut"], agent: { id: "e", name: "Editor agent" } },
  { id: "mix", label: "Mix and grade", col: 3, row: 0.5, inputs: ["voice", "cut"], outputs: ["film"], agent: { id: "m", name: "Mix agent" } },
  { id: "publish", label: "Publish", col: 5, row: 0.5, inputs: ["film"], outputs: ["live"], person: { name: "Mara Lind" } },
];
const Petri = () => <PetriNet name="Product video" places={netPlaces} transitions={netSteps} run={[["speak", "edit"], "mix", "publish"]} pace={1200} loop />;

const pages = ["pricing", "about", "careers", "docs/start", "docs/api", "blog/launch", "legal/terms", "help/login"];
const langs = ["de", "fr", "es", "pt", "it", "nl", "pl", "sv", "da", "ja", "ko", "tr", "cs", "fi", "el", "uk", "ro", "hu", "id", "vi", "th", "hi", "ar", "he"];
const fanStart: FanoutTask[] = langs.flatMap((l, i) => pages.map((p, k): FanoutTask => {
  const n = i * pages.length + k;
  const at = Math.floor(n / 12) * 7000;
  const task = { id: `${l}-${p}`, label: `/${l}/${p}`, worker: `worker ${(n % 12) + 1}`, cost: 0.004 + (n % 5) * 0.002 };
  if (n === 37 || n === 38 || n === 81) return { ...task, status: "failed", start: at, end: at + 4000, attempts: 3, error: "The page has no source text" };
  if (n < 112) return { ...task, status: "done", start: at, end: at + 5000 + (n % 7) * 600, attempts: n % 19 === 0 ? 2 : 1, result: `${320 + ((n * 37) % 900)} words translated` };
  if (n === 115 || n === 120) return { ...task, status: "retrying", start: 62_000, attempts: 2 };
  if (n < 124) return { ...task, status: "running", start: 60_000 + (n % 6) * 800 };
  return { id: task.id, label: task.label, status: "queued" };
}));
function Fanout() {
  const [tasks, setTasks] = useState(fanStart);
  const [now, setNow] = useState(66_000);
  useEffect(() => {
    const timer = setInterval(() => setNow((n) => n + 700), 700);
    return () => clearInterval(timer);
  }, []);
  useEffect(() => {
    // One task lands per beat and the next one takes its worker
    setTasks((all) => {
      const live = all.filter((t) => t.status === "running" || t.status === "retrying").sort((a, b) => a.start! - b.start!)[0];
      if (!live || now - live.start! < 5000) return all;
      const next = all.find((t) => t.status === "queued");
      return all.map((t) => (t === live ? { ...t, status: "done", end: now, result: "Translated" } : t === next ? { ...t, status: "running", start: now, worker: live.worker, cost: 0.006 } : t));
    });
  }, [now]);
  return <FanoutGrid title="Translate the site" job="8 pages into 24 languages" tasks={tasks} workers={12} now={now} onRetry={(ids) => setTasks((all) => all.map((t) => (ids.includes(t.id) ? { ...t, status: "retrying", start: now, end: undefined, error: undefined, attempts: (t.attempts ?? 1) + 1 } : t)))} />;
}

const netCalls: NetworkCall[] = [
  { id: "c1", agent: "planner", kind: "llm", name: "claude-opus-5-6", detail: "plan the audit", status: "done", start: 0, end: 6200, phases: { queued: 150, waiting: 1300 }, tokensIn: 4210, tokensOut: 850, request: { model: "claude-opus-5-6", messages: [{ role: "user", content: "Audit the invoices module for rounding errors." }] }, response: { stop_reason: "end_turn", usage: { input_tokens: 4210, output_tokens: 850 } } },
  { id: "c2", agent: "reader", kind: "tool", name: "repo.search", detail: "round( in billing/", status: "done", start: 6500, end: 7300, bytes: 4800, request: { query: "round(", path: "billing/" }, response: { matches: 7, files: ["tax.ts", "total.ts"] } },
  { id: "c3", agent: "reader", kind: "tool", name: "repo.read_file", detail: "billing/tax.ts", status: "done", start: 7400, end: 7900, bytes: 12_300, request: { path: "billing/tax.ts" } },
  { id: "c4", agent: "reader", kind: "tool", name: "repo.read_file", detail: "billing/total.ts", status: "done", start: 7450, end: 8300, bytes: 8100, request: { path: "billing/total.ts" } },
  { id: "c5", agent: "reader", kind: "llm", name: "claude-sonnet-5-6", detail: "explain the rounding", status: "done", start: 8600, end: 17_400, phases: { queued: 90, waiting: 2100 }, tokensIn: 18_300, tokensOut: 1240 },
  { id: "c6", agent: "tester", kind: "tool", name: "shell.run", detail: "npm test billing", status: "failed", code: 1, start: 17_800, end: 24_100, bytes: 21_900, error: "2 of 48 tests failed: tax.spec.ts lines 31 and 58", request: { cmd: "npm test billing" }, response: "FAIL tax.spec.ts\n  expected 19.99, got 19.98" },
  { id: "c7", agent: "tester", kind: "tool", name: "ledger.query", detail: "november totals", status: "done", start: 21_600, end: 25_200, bytes: 940, retries: [{ start: 18_200, duration: 1500, code: 503, error: "ledger is busy" }], request: { month: "2026-11" }, response: { total: "48210.33" } },
  { id: "c8", agent: "planner", kind: "llm", name: "claude-opus-5-6", detail: "write the fix", status: "running", start: 25_600, phases: { queued: 120, waiting: 1800 }, tokensIn: 22_400 },
  { id: "c9", agent: "tester", kind: "tool", name: "shell.run", detail: "npm test billing", status: "queued", start: 29_000 },
];
const netNext: Omit<NetworkCall, "id" | "start" | "status">[] = [
  { agent: "tester", kind: "tool", name: "shell.run", detail: "npm test billing", bytes: 20_100, request: { cmd: "npm test billing" }, response: "48 tests passed" },
  { agent: "reader", kind: "tool", name: "repo.read_file", detail: "billing/credit.ts", bytes: 6900, request: { path: "billing/credit.ts" } },
  { agent: "reader", kind: "llm", name: "claude-sonnet-5-6", detail: "check credit notes", phases: { queued: 100, waiting: 900 }, tokensIn: 9100, tokensOut: 640 },
  { agent: "tester", kind: "tool", name: "ledger.query", detail: "october totals", bytes: 910, request: { month: "2026-10" } },
  { agent: "planner", kind: "llm", name: "claude-opus-5-6", detail: "sum up the audit", phases: { queued: 120, waiting: 1100 }, tokensIn: 26_800, tokensOut: 720 },
];
function Calls() {
  const [start] = useState(() => Date.now() - 32_000);
  const [calls, setCalls] = useState(netCalls);
  useEffect(() => {
    // The running call ends, the queued one starts and another one queues up; after a while the run is over
    let n = 0;
    const timer = setInterval(() => {
      const now = Date.now() - start;
      const more = netNext[n];
      n++;
      setCalls((all) => [
        ...all.map((c): NetworkCall => (c.status === "running" ? { ...c, ...netNext[Number(c.id.slice(1)) - 1 - (c.id[0] === "n" ? 0 : 99)], status: "done", end: now, ...(c.id === "c8" && { tokensOut: 1380 }) } : c.status === "queued" ? { ...c, status: "running", start: now } : c)),
        ...(more ? [{ ...more, bytes: undefined, tokensOut: undefined, response: undefined, id: `n${n}`, status: "queued" as const, start: now + 100 }] : []),
      ]);
      if (n > netNext.length + 1) clearInterval(timer);
    }, 3200);
    return () => clearInterval(timer);
  }, [start]);
  return <ToolCallsNetwork title="Rounding audit" calls={calls} startedAt={start} agents={[{ id: "planner", name: "Planner" }, { id: "reader", name: "Code reader" }, { id: "tester", name: "Tester" }]} />;
}

const talk: StreamMessage[] = [
  { id: "m1", from: "you", to: "host", kind: "ask", text: "Plan the team offsite in Porto for 18 people, second week of May.", at: "9:02" },
  { id: "m2", from: "host", to: "venue", kind: "spawn", text: "Find a place with one big room and a terrace.", at: "9:02" },
  { id: "m3", from: "host", to: "travel", kind: "spawn", text: "Work out how everyone gets there.", at: "9:03" },
  { id: "m4", from: "venue", to: "host", kind: "share", text: "Three places fit. Casa do Rio is the only one free all four days.", at: "9:07", replyTo: "m2", attachments: [{ label: "venues.csv", meta: "3 rows", preview: <pre>{"Casa do Rio, 20 people, €410 a day\nArmazém 9, 24 people, €520 a day\nQuinta Alta, 18 people, €380 a day"}</pre> }], details: { facts: [{ label: "Places checked", value: "14" }, { label: "Price", value: "€410 a day" }] } },
  { id: "m5", from: "travel", to: "host", kind: "handoff", text: "Flights are listed for 15 people. Three can take the train from Lisbon, so I leave those to you.", at: "9:09" },
  { id: "m6", from: "host", to: "you", kind: "question", text: "Casa do Rio needs a €600 deposit by tonight. Shall I hold it?", at: "9:10", replyTo: "m1" },
];
const talkNext: StreamMessage[] = [
  { id: "n1", from: "travel", to: "host", kind: "share", text: "Checked the trains. The 9:39 from Lisbon has seats left for all three.", replyTo: "m5" },
  { id: "n2", from: "venue", to: "host", kind: "share", text: "Casa do Rio sent photos of the terrace. It seats 20.", replyTo: "m4" },
  { id: "n3", from: "host", to: "all", kind: "ask", text: "Good. Hold everything until the deposit is settled." },
];
function Stream() {
  const [messages, setMessages] = useState(talk);
  const last = messages[messages.length - 1];
  const [beat, setBeat] = useState(0);
  useEffect(() => {
    // Each of the next messages is being written for a moment, then it is there
    const next = talkNext[beat >> 1];
    // Whoever answers you goes first
    if (!next || last.from === "you" || (last.typing && last.to === "you")) return;
    const timer = setTimeout(() => {
      setMessages((all) => (beat % 2 ? all.map((m) => (m.id === next.id ? next : m)) : [...all, { ...next, text: "", typing: true }]));
      setBeat(beat + 1);
    }, beat % 2 ? 2200 : 3000);
    return () => clearTimeout(timer);
  }, [beat, last]);
  useEffect(() => {
    if (last.from !== "you") {
      if (!last.typing || last.to !== "you") return;
      const t = setTimeout(() => setMessages((all) => all.map((m) => (m.typing && m.id === last.id ? { ...m, typing: false, text: "Noted. I will pass it on and report back here." } : m))), 1800);
      return () => clearTimeout(t);
    }
    const t = setTimeout(() => setMessages((all) => [...all, { id: `a${all.length}`, from: last.to === "all" ? "host" : last.to, to: "you", kind: "reply", text: "", typing: true, replyTo: last.id }]), 700);
    return () => clearTimeout(t);
  }, [last]);
  return (
    <CollaborationStream
      task="Plan the Porto offsite" live messages={messages} maxHeight={480}
      agents={[{ id: "host", name: "Host", model: "Opus 5.6" }, { id: "venue", name: "Venue scout", model: "Sonnet 5.6" }, { id: "travel", name: "Travel desk", model: "Haiku 5.5" }]}
      onSend={({ text, to, replyTo }) => setMessages((all) => [...all, { id: `y${all.length}`, from: "you", to: to[0], kind: "reply", text, replyTo }])}
    />
  );
}

export const demos: Demo[] = [
  { slug: "agent-branches", name: "Agent Branches", about: "A run that forks into sub-agents and waits for the slowest one before it goes on.", Demo: Branches },
  { slug: "agent-graph", name: "Agent Graph", about: "Which agents call which tools right now, and which lines are busy.", Demo: Graph },
  { slug: "agent-metro-map", name: "Agent Metro Map", about: "Every agent a line, every step a station, meeting where work is handed over.", Demo: Metro },
  { slug: "agent-org-chart", name: "Agent Org Chart", about: "Who owns which agents, and whose answer an agent is waiting for.", Demo: Org },
  { slug: "agent-overlap-map", name: "Agent Overlap Map", about: "Where the agents of several people get in each other’s way, most urgent first.", Demo: Overlaps },
  { slug: "agent-sequence", name: "Agent Sequence", about: "Every message of a run between you, the agents and their tools, in order.", Demo: Sequence },
  { slug: "agent-state-machine", name: "Agent State Machine", about: "The states one agent moves through, how often it took each way and where it is now.", Demo: Machine },
  { slug: "collaboration-stream", name: "Collaboration Stream", about: "What the agents of a run say to each other, and the question that waits for you.", Demo: Stream },
  { slug: "fan-out-grid", name: "Fan-out Grid", about: "One big job split over many workers, a cell per task, with failures standing out.", Demo: Fanout },
  { slug: "petri-net", name: "Petri Net", about: "Steps that start only when everything they need is ready, including a person’s approval.", Demo: Petri },
  { slug: "run-transit", name: "Run Transit", about: "One long job on its way from one place to another, with the time left.", Demo: Transit },
  { slug: "tool-calls-network", name: "Tool Calls Network", about: "Every model and tool call of a run as a row, with its timing, request and response.", Demo: Calls },
];
