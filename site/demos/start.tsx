import type { Demo } from "../groups";
import { useEffect, useRef, useState } from "react";
import { AgentHandoff, type Handoff, type HandoffTask } from "../../components/agent-handoff";
import { AgentInbox } from "../../components/agent-inbox";
import { AgentPlan, type PlanStep } from "../../components/agent-plan";
import { AgentTree, type TreeAction, type TreeAgent } from "../../components/agent-tree";
import { ApprovalCard } from "../../components/approval-card";
import { ContextMap, type ContextBlock } from "../../components/context-map";
import { RunControls, type RunStatus } from "../../components/run-controls";
import { TraceWaterfall, type TraceSpan } from "../../components/trace-waterfall";

const boot = Date.now();
const ago = (s: number) => boot - s * 1000;

const tree: TreeAgent = {
  id: "lead", name: "Orchestrator", model: "Opus 5.6", task: "Launch the new pricing page", status: "running", cost: 0.42, started: ago(96),
  children: [
    {
      id: "research", name: "Researcher", model: "Sonnet 5.6", task: "Compare how five competitors price seats", status: "done", cost: 0.19, started: ago(90), ended: ago(41),
      children: [
        { id: "read", name: "Reader", model: "Haiku 5.5", task: "Read 24 pricing pages", status: "done", cost: 0.04, started: ago(84), ended: ago(52) },
        { id: "tables", name: "Extractor", model: "Haiku 5.5", task: "Turn plan tables into rows", status: "failed", error: "Two pages need a login.", cost: 0.02, started: ago(70), ended: ago(49) },
      ],
    },
    {
      id: "build", name: "Coder", model: "Sonnet 5.6", task: "Build the page and its plan toggle", status: "running", cost: 0.31, started: ago(66),
      children: [{ id: "test", name: "Tester", model: "Haiku 5.5", task: "Check the toggle on phones", status: "queued" }],
    },
    { id: "ship", name: "Release", model: "Sonnet 5.6", task: "Publish to production", status: "waiting", ask: "Publish at 14:00, while traffic is low?", cost: 0.03, started: ago(12) },
  ],
};
const edit = (a: TreeAgent, id: string, patch: Partial<TreeAgent>): TreeAgent =>
  a.id === id ? { ...a, ...patch } : { ...a, children: a.children?.map((c) => edit(c, id, patch)) };

function Tree() {
  const [root, setRoot] = useState(tree);
  const next: Record<TreeAction, Partial<TreeAgent>> = {
    approve: { status: "running", started: Date.now() }, reject: { status: "stopped" },
    retry: { status: "running", started: Date.now(), ended: undefined }, dismiss: { status: "stopped" },
  };
  return <AgentTree root={root} onResolve={(a, action) => setRoot((r) => edit(r, a.id, next[action]))} />;
}

function Inbox() {
  return (
    <AgentInbox
      onOpen={() => {}}
      tasks={[
        { id: "migrate", title: "Migrate the users table", description: "Split users into accounts and profiles. The dry run on staging passed.", agent: "Opus 5.6", status: "waiting", startedAt: ago(372), tools: 14, sources: 9, steps: [{ label: "Dry run on staging, no errors", time: "2m ago" }, { label: "Wants to run it on production", time: "1m ago" }] },
        { id: "invoices", title: "Match October invoices", description: "Three invoices have no purchase order.", agent: "Sonnet 5.6", status: "failed", elapsed: 41_000, tools: 6, steps: [{ label: "Matched 118 of 121", time: "9m ago" }, { label: "Stopped at a missing order number", time: "9m ago" }] },
        { id: "notes", title: "Release notes for 2.4", description: "Reading 38 merged pull requests.", agent: "Sonnet 5.6", status: "running", startedAt: ago(80), tools: 21, steps: [{ label: "Grouped changes by area", time: "just now" }] },
        { id: "audit", title: "Check links in the help centre", agent: "Haiku 5.5", status: "running", startedAt: ago(9), tools: 3 },
        { id: "digest", title: "Weekly metrics digest", description: "Signups up 4%, churn flat.", agent: "Haiku 5.5", status: "done", elapsed: 252_000, tools: 5, sources: 3, steps: [{ label: "Sent to 6 people", time: "8:02" }] },
      ]}
    />
  );
}

const trace: TraceSpan = {
  id: "run", name: "Orchestrator", kind: "agent", status: "running", start: 0, input: "Launch the new pricing page",
  children: [
    { id: "plan", name: "Plan the launch", kind: "llm", model: "Opus 5.6", detail: "Opus 5.6", status: "done", start: 400, end: 7800, tokensIn: 3240, tokensOut: 880, cost: 0.115, output: "1. Compare competitors\n2. Build the page\n3. Publish" },
    {
      id: "res", name: "Researcher", kind: "subagent", status: "done", start: 8000, end: 26200,
      children: [
        { id: "s1", name: "web_search", kind: "tool", detail: "seat pricing", status: "done", start: 8300, end: 11900, cost: 0.004 },
        { id: "s2", name: "fetch_page", kind: "tool", detail: "24 pages", status: "failed", start: 12000, end: 15100, error: "2 of 24 pages need a login." },
        { id: "s3", name: "Summarize", kind: "llm", model: "Sonnet 5.6", detail: "Sonnet 5.6", status: "done", start: 15300, end: 26000, tokensIn: 18400, tokensOut: 1210, cost: 0.073 },
      ],
    },
    {
      id: "code", name: "Coder", kind: "subagent", status: "running", start: 26500,
      children: [
        { id: "c1", name: "Write the page", kind: "llm", model: "Sonnet 5.6", detail: "Sonnet 5.6", status: "done", start: 26800, end: 35200, tokensIn: 9100, tokensOut: 3020, cost: 0.072 },
        { id: "c2", name: "run_tests", kind: "tool", detail: "pricing.spec.ts", status: "running", start: 35600 },
      ],
    },
  ],
};
const Trace = () => <TraceWaterfall root={trace} startedAt={ago(38)} />;

const before: ContextBlock[] = [
  { id: "system", label: "System prompt", kind: "system", tokens: 6200 },
  { id: "tools", label: "Tool definitions", kind: "tools", tokens: 14_800, detail: "31 tools from 4 servers" },
  { id: "memory", label: "Project memory", kind: "memory", tokens: 7400 },
  { id: "spec", label: "checkout.spec.ts", kind: "file", tokens: 12_200, detail: "Read at 0:09" },
  { id: "cart", label: "cart.ts", kind: "file", tokens: 9400 },
  { id: "old", label: "Earlier turns", kind: "chat", tokens: 58_000 },
  { id: "log", label: "Test run", kind: "result", tokens: 39_000, detail: "Same output, 20 times" },
  { id: "chat", label: "Last turns", kind: "chat", tokens: 17_000 },
];
const after: ContextBlock[] = [
  ...before.filter((b) => b.id !== "old" && b.id !== "log" && b.id !== "chat"),
  { id: "sum", label: "Summary of 42 turns", kind: "summary", tokens: 9_000 },
  before[7],
];
const Context = () => (
  <ContextMap blocks={after} limit={200_000} model="Opus 5.6" compaction={{ before, summarized: ["old"], dropped: ["log"], summary: "sum" }} />
);

const crew = [
  { id: "research", name: "Researcher", model: "Opus 5.6" },
  { id: "writer", name: "Writer", model: "Sonnet 5.6" },
  { id: "review", name: "Reviewer", model: "Opus 5.6" },
];
function Relay() {
  const [handoffs, setHandoffs] = useState<Handoff[]>([
    { id: "h1", from: "research", to: "writer", task: "Launch post", items: [
      { id: "brief", label: "launch-brief.md", kind: "file" }, { id: "price", label: "Seats start at $12", kind: "fact" },
      { id: "date", label: "Ships on 14 January", kind: "decision" }, { id: "quotes", label: "Three customer quotes", kind: "note", lost: true, why: "Over the writer's context budget" },
    ] },
    { id: "h2", from: "writer", to: "review", task: "Help article", items: [{ id: "draft", label: "article-v2.md", kind: "file" }, { id: "src", label: "Two sources", kind: "source" }] },
  ]);
  const [tasks, setTasks] = useState<HandoffTask[]>([
    { id: "launch", title: "Launch post", status: "working", agent: "writer", note: "Drafting" },
    { id: "help", title: "Help article", status: "warning", agent: "review", note: "One claim has no source" },
    { id: "pricing", title: "Pricing page copy", status: "todo" },
  ]);
  return (
    <AgentHandoff
      agents={crew} handoffs={handoffs} tasks={tasks}
      onAssign={(task, agent) => {
        if (task.agent) setHandoffs((h) => [...h, { id: `h${h.length + 1}`, from: task.agent!, to: agent.id, task: task.title, items: [{ id: "work", label: "Work so far", kind: "file" }] }]);
        setTasks((all) => all.map((t) => (t.id === task.id ? { ...t, agent: agent.id, status: "working", note: undefined } : t)));
      }}
      onRestore={(h, item) => setHandoffs((all) => all.map((x) => (x.id === h.id ? { ...x, items: x.items.map((i) => (i.id === item.id ? { ...i, lost: false } : i)) } : x)))}
    />
  );
}

const Approval = () => (
  <ApprovalCard
    title="Send campaign email" description="October product update, newsletter" risk="medium" expiresIn={90} label="Step 4, gmail.send"
    details={[{ label: "To", value: "Customers in the EU (42)" }, { label: "Subject", value: "What's new in October" }, { label: "Send", value: "Today, 9:00" }]}
    onApprove={() => new Promise((r) => setTimeout(r, 900))}
  />
);

const plan: PlanStep[] = [
  { id: "a", title: "Pull Q3 revenue by region", tool: "warehouse.query" },
  { id: "b", title: "Compare with the forecast", detail: "Flag anything more than 5% off" },
  { id: "c", title: "Draft the board memo", tool: "docs.create" },
  { id: "d", title: "Email it to the board", tool: "gmail.send" },
];
function Plan() {
  const [steps, setSteps] = useState(plan);
  const [status, setStatus] = useState<"draft" | "running" | "done">("draft");
  useEffect(() => {
    if (status !== "running") return;
    const i = steps.findIndex((s) => s.status !== "done");
    if (i < 0) return setStatus("done");
    if (steps[i].status !== "running") return setSteps(steps.map((s, x) => (x === i ? { ...s, status: "running" } : s)));
    const t = setTimeout(() => setSteps(steps.map((s, x) => (x === i ? { ...s, status: "done" } : s))), 1800);
    return () => clearTimeout(t);
  }, [status, steps]);
  return (
    <AgentPlan
      title="Prepare the Q3 board update" estimate="about 2 min" steps={steps} status={status} onChange={setSteps}
      onRun={(final) => { setSteps(final.map((s) => ({ ...s, status: "pending" }))); setStatus("running"); }}
      onCancel={() => setSteps(plan)}
    />
  );
}

const ANSWER = "Start in Naze and give the first day to the Oshima Tsumugi village, where you can watch silk being dyed in the mud fields. On day two, drive south to the Kinsakubaru forest and walk under the tree ferns with a guide. Keep day three for the mangroves at Sumiyo, by canoe at high tide.";
function Run() {
  const [status, setStatus] = useState<RunStatus>("running");
  const [at, setAt] = useState(96);
  const [prompt, setPrompt] = useState("Plan three days on Amami Oshima");
  const [steers, setSteers] = useState([{ at: 60, text: "Include something about weaving" }]);
  const [queue, setQueue] = useState([{ id: "q1", text: "Then make a packing list" }]);
  const next = useRef(2);
  useEffect(() => {
    if (status !== "running") return;
    if (at >= ANSWER.length) return setStatus("done");
    const t = setTimeout(() => setAt(at + 2), 60);
    return () => clearTimeout(t);
  }, [status, at]);
  const start = (p = prompt) => { setPrompt(p); setAt(0); setSteers([]); setStatus("running"); };
  return (
    <RunControls
      agent={{ id: "travel", name: "Trip planner" }} prompt={prompt} answer={ANSWER.slice(0, at)} status={status} steers={steers} queue={queue} context={0.34} took={14}
      onSend={start} onSteer={(text) => setSteers((s) => [...s, { at, text }])}
      onQueue={(text) => setQueue((q) => [...q, { id: `q${next.current++}`, text }])} onUnqueue={(id) => setQueue((q) => q.filter((x) => x.id !== id))}
      onStop={() => setStatus("stopped")} onResume={() => setStatus("running")} onRetry={() => start()} onDismiss={() => { setPrompt(""); setStatus("idle"); }}
    />
  );
}

export const demos: Demo[] = [
  { slug: "agent-tree", name: "Agent Tree", about: "Who started whom, with status, time and cost adding up along each branch.", Demo: Tree },
  { slug: "trace-waterfall", name: "Trace Waterfall", about: "Where a run's time and money went. Open a row to see what went in and came out.", Demo: Trace },
  { slug: "agent-inbox", name: "Agent Inbox", about: "Background tasks grouped by what they need from you.", Demo: Inbox },
  { slug: "context-map", name: "Context Map", about: "What fills the context window. The dotted area is still free.", Demo: Context },
  { slug: "agent-handoff", name: "Agent Handoff", about: "What each agent passed on, and what got lost on the way. Drag a task to a later agent.", Demo: Relay },
  { slug: "approval-card", name: "Approval Card", about: "An agent asks before it acts. The clock stops while you read.", Demo: Approval },
  { slug: "agent-plan", name: "Agent Plan", about: "Edit the steps, then watch the same list run.", Demo: Plan },
  { slug: "run-controls", name: "Run Controls", about: "Stop, resume, steer or queue from one composer.", Demo: Run },
];
