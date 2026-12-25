import type { Demo } from "../groups";
import { useEffect, useRef, useState } from "react";
import { AgentBoard, type BoardAgent, type BoardOutput, type BoardProject, type BoardUpdate } from "../../components/agent-board";
import { AgentFindings, type Finding, type FindingAgent } from "../../components/agent-findings";
import { AgentIssueStack, type AgentIssue } from "../../components/agent-issue-stack";
import { AgentLoop, type LoopArtifact, type LoopBack, type LoopStep } from "../../components/agent-loop";
import { AgentMailroom, type MailroomMail, type MailroomTeam } from "../../components/agent-mailroom";
import { AgentQueue, type QueueJob, type QueueJobKind } from "../../components/agent-queue";
import { AgentRoadmap, type RoadmapLane } from "../../components/agent-roadmap";
import { AgentSteering, type SteerNote, type SteerStep } from "../../components/agent-steering";
import { AgentTaskCard, type TaskSubtask } from "../../components/agent-task-card";
import { AgentTaskQueue, type QueueJob as SupportJob } from "../../components/agent-task-queue";
import { DelegateBoard, type DelegateAgent, type DelegateTask } from "../../components/delegate-board";
import { HandoffRelay, type RelayAgent, type RelayEvent } from "../../components/handoff-relay";

const boot = Date.now();
const ago = (s: number) => boot - s * 1000;

const checkers: FindingAgent[] = [
  { id: "auth", name: "Access", model: "Opus 5.6", step: "Trying expired session tokens", done: 31, total: 48 },
  { id: "input", name: "Input", model: "Sonnet 5.6", step: "Sending odd file names to the uploader", done: 22, total: 60 },
  { id: "deps", name: "Packages", model: "Haiku 5.5", done: 214, total: 214 },
  { id: "secrets", name: "Secrets", model: "Haiku 5.5", step: "Could not read 2 private repos", done: 9, total: 11, status: "failed" },
];
const found: Finding[] = [
  { id: "f1", agentId: "deps", title: "An image library has a known crash with broken PNGs", severity: "warning", location: "package.json", at: ago(840) },
  { id: "f2", agentId: "secrets", title: "A test key is committed, but it is already revoked", severity: "note", location: "tests/fixtures/stripe.env", at: ago(610) },
  { id: "f3", agentId: "auth", title: "Invite links still work after the member is removed", severity: "critical", location: "api/invites/accept.ts", at: ago(300) },
  { id: "f4", agentId: "input", title: "The CSV import takes files of any size", severity: "warning", location: "api/import/csv.ts", at: ago(130) },
  { id: "f5", agentId: "auth", title: "Sign-out leaves other devices signed in", severity: "note", location: "api/session.ts", at: ago(40) },
];
const later: Omit<Finding, "at">[] = [
  { id: "f6", agentId: "input", title: "A file name with a quote breaks the download link", severity: "warning", location: "web/files/link.ts" },
  { id: "f7", agentId: "auth", title: "Password reset tokens can be used twice", severity: "critical", location: "api/reset.ts" },
  { id: "f8", agentId: "input", title: "Very long names push the toolbar off screen", severity: "note", location: "web/files/row.tsx" },
];
function Findings() {
  const [beat, setBeat] = useState(0);
  const [more, setMore] = useState<Finding[]>([]);
  const over = beat >= 40;
  useEffect(() => {
    if (over) return;
    const timer = setTimeout(() => {
      setBeat(beat + 1);
      if (beat % 5 === 2 && later[(beat - 2) / 5]) setMore((all) => [...all, { ...later[(beat - 2) / 5], at: Date.now() }]);
    }, 900);
    return () => clearTimeout(timer);
  }, [beat, over]);
  const agents = checkers.map((a) => (a.status || a.done === a.total ? a : { ...a, done: Math.min(a.total, a.done + beat) }));
  return <AgentFindings title="Security review" agents={agents} findings={[...found, ...more]} onOpen={() => {}} />;
}

const plan = ["Read the old schema", "Write the migration", "Run it on staging", "Compare row counts", "Write the rollback"];
function Steering() {
  const [at, setAt] = useState(1);
  const [began, setBegan] = useState(ago(22));
  const [paused, setPaused] = useState(false);
  const [notes, setNotes] = useState<Record<number, SteerNote[]>>({ 1: [{ id: "n0", text: "Keep the old email column for now", picked: "now" }] });
  const [queue, setQueue] = useState<SteerNote[]>([{ id: "n1", text: "Use the copy from Sunday, not the live data" }]);
  const waiting = useRef(queue);
  waiting.current = queue;
  const done = at >= plan.length;
  useEffect(() => {
    if (paused || done) return;
    const timer = setTimeout(() => {
      const taken = waiting.current.map((n) => ({ ...n, picked: "next" as const }));
      if (at + 1 < plan.length) { setNotes((all) => ({ ...all, [at + 1]: taken })); setQueue([]); }
      setAt(at + 1);
      setBegan(Date.now());
    }, 12_000);
    return () => clearTimeout(timer);
  }, [at, paused, done]);
  const steps = plan.map((title, i): SteerStep => ({
    id: `s${i}`, title, notes: notes[i], status: i < at ? "done" : i === at ? "active" : "pending",
    duration: i < at ? 9000 + i * 3000 : undefined, startedAt: i === at ? began : undefined,
  }));
  return (
    <AgentSteering
      title="Migrate the users table" agent="Opus 5.6" steps={steps} queue={queue} status={done ? "done" : paused ? "paused" : "running"} startedAt={ago(41)}
      onQueue={(text) => setQueue((q) => [...q, { id: `n${Date.now()}`, text }])}
      onInterrupt={(text, id) => { setQueue((q) => q.filter((n) => n.id !== id)); setNotes((all) => ({ ...all, [at]: [...(all[at] ?? []), { id: id ?? `n${Date.now()}`, text, picked: "now" }] })); }}
      onRemove={(id) => setQueue((q) => q.filter((n) => n.id !== id))}
      onPause={() => setPaused(true)} onResume={() => setPaused(false)}
    />
  );
}

const pricing: TaskSubtask[] = [
  { id: "research", label: "Research competitor pricing", done: true, agent: "claude" },
  { id: "copy", label: "Write the plan copy", done: true, agent: "claude", retry: "The tone was too formal" },
  { id: "build", label: "Build the pricing page", agent: "coder", working: true, progress: 0.4, retry: "2 type errors", retries: 2, activity: ["Laying out the plan cards", "Wiring the monthly and yearly switch", "Running the type check"] },
  { id: "phones", label: "Check it on phones", agent: "tester" },
  { id: "publish", label: "Publish", agent: "coder" },
];
function TaskCards() {
  const [last, setLast] = useState("");
  // One beat a second: the build finishes after a retry, then the check and the release
  const [beat, setBeat] = useState(0);
  useEffect(() => {
    if (beat >= 27 || last === "Paused") return;
    const timer = setTimeout(() => setBeat(beat + 1), 1000);
    return () => clearTimeout(timer);
  }, [beat, last]);
  const step = beat < 12 ? 2 : beat < 20 ? 3 : beat < 27 ? 4 : 5;
  const part = [0, 0, 0.3 + beat / 18, (beat - 12) / 8, (beat - 20) / 7][step];
  const subtasks = pricing.map((s, i) => ({ ...s, done: i < step, working: i === step, progress: part, ...(s.id === "build" && beat < 5 && { retry: undefined }) }));
  return (
    <div style={pair}>
      <AgentTaskCard
        title="Pricing page" defaultOpen subtasks={subtasks} priority="urgent" status={step === 5 ? "done" : "in-progress"} runtime={2207 + beat}
        agents={[{ id: "claude", name: "Claude" }, { id: "coder", name: "Coder" }, { id: "tester", name: "Tester" }]}
        menu={[{ id: "pause", label: last === "Paused" ? "Resume task" : "Pause task", onSelect: () => setLast(last === "Paused" ? "" : "Paused") }, { id: "restart", label: "Start over", danger: true, onSelect: () => { setLast(""); setBeat(0); } }]}
      />
      <AgentTaskCard
        title="Translate the help centre into Portuguese" priority="low" status="todo"
        agents={[{ id: "l", name: "Lingua" }]}
        subtasks={[{ id: "a", label: "Collect 86 articles", agent: "l" }, { id: "b", label: "Translate", agent: "l" }, { id: "c", label: "Check product names", agent: "l" }]}
      />
    </div>
  );
}

const pair = { display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 340px), 1fr))", gap: 24, alignItems: "start" } as const;
const support: SupportJob[] = [
  { id: "refund", title: "Refund order 4821", text: "The parcel came back damaged. Check the return photos, refund $84.20 and tell Arjun when it lands.", eta: 28, tools: 4 },
  { id: "late", title: "Reply about a late delivery", eta: 25, tools: 2 },
  { id: "address", title: "Update a shipping address", eta: 12, tools: 1 },
  { id: "invoice", title: "Send the September invoice again", eta: 9, tools: 2 },
  { id: "warranty", title: "Open a warranty claim for a kettle", eta: 40, tools: 5 },
];
function Support({ name, open }: { name: string; open?: boolean }) {
  const [jobs, setJobs] = useState(support);
  const [held, setHeld] = useState(false);
  const [elapsed, setElapsed] = useState(11);
  const [done, setDone] = useState(7);
  const eta = jobs[0]?.eta ?? 1;
  const idle = held || !jobs.length;
  useEffect(() => {
    if (idle) return;
    const timer = setTimeout(() => {
      if (elapsed <= eta) return setElapsed(elapsed + 1);
      setJobs((all) => all.slice(1));
      setDone((n) => n + 1);
      setElapsed(0);
    }, 1000);
    return () => clearTimeout(timer);
  }, [idle, elapsed, eta]);
  return <AgentTaskQueue agent={{ name }} jobs={jobs} progress={elapsed / eta} elapsed={Math.min(elapsed, eta)} done={done} defaultOpen={open} onJobsChange={setJobs} onHoldChange={setHeld} />;
}
const Queues = () => <div style={pair}><Support name="Lumen" open /><Support name="Piper" /></div>;

const issues: AgentIssue[] = [
  { id: "auth", ref: { kind: "pr", label: "#412" }, time: "4 min ago", title: "Fix sign-up after the key rotation", text: "New accounts got no session once the signing key changed. The cause is found and a fix is being tested.", priority: "urgent", users: 78, owner: { id: "triage", name: "Triage", working: true } },
  { id: "csv", ref: { kind: "branch", label: "feat/csv-export" }, time: "18 min ago", title: "Add CSV export to the billing page", text: "Finance asked for it in March. The download works, the column names need a second look.", priority: "medium", diff: { add: 214, del: 12 }, owner: { id: "coder", name: "Coder", working: true } },
  { id: "images", ref: { kind: "merged", label: "#407" }, time: "1 h ago", title: "Shrink product images on phones", text: "Pages load 1.4 seconds faster on a slow connection.", priority: "low", diff: { add: 36, del: 91 }, owner: { id: "perf", name: "Speedy" } },
  { id: "tax", ref: { kind: "pr", label: "#409" }, time: "2 h ago", title: "Round Swiss tax to 5 cents", text: "Totals were off by a cent or two on some orders.", priority: "high", users: 1240, owner: { id: "coder", name: "Coder" } },
];
const Issues = () => <div style={pair}><AgentIssueStack issues={issues} label="Issues in the shop" /><AgentIssueStack issues={issues} variant="cycle" autoPlay={false} label="Issues as strips" /></div>;

const relayAgents: RelayAgent[] = [
  { id: "triage", name: "Triage", role: "Router", model: "Haiku 5.5", doing: "is reading the request" },
  { id: "research", name: "Researcher", role: "Analyst", model: "Sonnet 5.6", doing: "is reading 214 tickets" },
  { id: "writer", name: "Writer", role: "Author", model: "Opus 5.6", doing: "is drafting the summary" },
  { id: "review", name: "Reviewer", role: "Editor", model: "Sonnet 5.6", doing: "is checking the numbers" },
];
const relayEvents: RelayEvent[] = [
  { at: 0, agent: "triage", text: "started the run", cost: 0.001 },
  { at: 1800, agent: "triage", to: "research", text: "this is a research question", cost: 0.002 },
  { at: 4200, agent: "research", text: "found 6 reasons people leave", cost: 0.031 },
  { at: 5600, agent: "research", to: "writer", text: "6 reasons with quotes", cost: 0.004 },
  { at: 8800, agent: "writer", text: "wrote the first draft", cost: 0.052 },
  { at: 9600, agent: "writer", to: "review", text: "one page, 3 charts", cost: 0.003 },
  { at: 11_800, agent: "review", to: "writer", text: "the second chart counts June twice", cost: 0.012 },
  { at: 14_200, agent: "writer", to: "review", text: "chart corrected", cost: 0.02 },
  { at: 16_000, agent: "review", text: "approved the summary", note: "Signed off after one correction", end: "approved", cost: 0.008 },
];
const Relay = () => <HandoffRelay agents={relayAgents} events={relayEvents} task="Why customers left between April and June" />;

const lanes: RoadmapLane[] = [
  { id: "node", name: "Move 1,284 repos to Node 24", agent: { id: "migrator", name: "Migrator" }, start: "2026-09-07", target: "2026-11-13", projected: "2026-12-18", progress: 0.62, progressLabel: "796 of 1,284 repos", history: [0.04, 0.11, 0.2, 0.29, 0.35, 0.41, 0.5, 0.62], status: "Repo 797, fixing 2 failing tests", working: true, milestones: [{ date: "2026-10-09", label: "Internal tools" }] },
  { id: "search", name: "Rebuild the product search index", agent: { id: "indexer", name: "Indexer" }, start: "2026-09-21", target: "2026-10-23", progress: 1, progressLabel: "All 4.1M products" },
  { id: "help", name: "Translate the help centre", agent: { id: "lingua", name: "Lingua" }, start: "2026-10-12", target: "2026-11-27", projected: "2026-11-25", progress: 0.45, progressLabel: "3 of 7 languages", needs: { text: "Pick a formal or informal tone for German", action: "Use informal" } },
  { id: "deps", name: "Drop the old build images", agent: { id: "migrator", name: "Migrator" }, start: "2026-11-30", target: "2027-01-08", progress: 0, after: "node" },
  { id: "rank", name: "Test a new ranking on 5% of searches", agent: { id: "indexer", name: "Indexer" }, start: "2026-11-02", target: "2026-12-11", projected: "2026-12-18", progress: 0.08, after: "search" },
];
function Roadmap() {
  const [plan, setPlan] = useState(lanes);
  return <AgentRoadmap title="Platform work" lanes={plan} today="2026-11-04" onAction={(lane) => setPlan((all) => all.map((l) => (l.id === lane.id ? { ...l, needs: undefined, working: true, progress: 0.57, progressLabel: "4 of 7 languages" } : l)))} />;
}

const team: DelegateAgent[] = [
  { id: "writer", name: "Writer", model: "Sonnet 5.6", current: 6, rate: 0.03 },
  { id: "analyst", name: "Analyst", model: "Opus 5.6", current: 14, rate: 0.12 },
  { id: "runner", name: "Runner", model: "Haiku 5.5", rate: 0.01 },
];
const chores: DelegateTask[] = [
  { id: "notes", title: "Write the 3.2 release notes", estimate: 12, tools: ["GitHub"] },
  { id: "churn", title: "Explain the June churn spike", estimate: 25, tools: ["Warehouse", "Sheets"] },
  { id: "tags", title: "Tag 300 support tickets", estimate: 18 },
  { id: "blog", title: "Draft the security post", estimate: 20, agentId: "writer" },
  { id: "faq", title: "Update the billing FAQ", estimate: 8, agentId: "writer" },
  { id: "forecast", title: "Forecast October revenue", estimate: 30, agentId: "analyst" },
];
const Delegate = () => <DelegateBoard agents={team} tasks={chores} />;

const boardAgents: BoardAgent[] = [
  { id: "coder", name: "Coder" }, { id: "support", name: "Support" }, { id: "books", name: "Bookkeeper" }, { id: "writer", name: "Writer" },
];
const boardProjects: BoardProject[] = [
  { id: "billing", name: "billing-api", source: { name: "Repository" } },
  { id: "inbox", name: "Support inbox", source: { name: "Mail" } },
  { id: "close", name: "October close", source: { name: "Accounts" } },
  { id: "docs", name: "Help centre", source: { name: "Website" } },
];
const boardOutputs: BoardOutput[] = [{ id: "prs", name: "Pull requests" }, { id: "replies", name: "Replies" }, { id: "reports", name: "Reports" }];
const boardUpdates: BoardUpdate[] = [
  { id: "u1", agent: "coder", project: "billing", text: "Opened a fix for failed webhooks", output: "prs", ref: "#598" },
  { id: "u2", agent: "support", project: "inbox", text: "Answered 14 billing questions", output: "replies", ref: "4812" },
  { id: "u3", agent: "books", project: "close", text: "Matched 212 card payments", output: "reports", ref: "Cards" },
  { id: "u4", agent: "writer", project: "docs", text: "Rewrote the refund article", output: "prs", ref: "#599" },
  { id: "u5", agent: "support", project: "docs", text: "Reported two outdated screenshots" },
  { id: "u6", agent: "books", project: "billing", text: "Found 3 invoices with no tax id", output: "reports", ref: "Tax ids" },
  { id: "u7", agent: "coder", project: "billing", text: "Added the missing tax ids", output: "prs", ref: "#601" },
  { id: "u8", agent: "writer", project: "inbox", text: "Drafted a reply for late refunds", output: "replies", ref: "4820" },
];
const boardNext: Omit<BoardUpdate, "id">[] = [
  { agent: "coder", project: "docs", text: "Fixed the search on phones", output: "prs", ref: "#602" },
  { agent: "support", project: "inbox", text: "Answered 6 questions about refunds", output: "replies", ref: "4827" },
  { agent: "books", project: "close", text: "Wrote the cash summary", output: "reports", ref: "Cash" },
  { agent: "writer", project: "docs", text: "Added a page on tax ids", output: "prs", ref: "#603" },
];
function Board() {
  const [count, setCount] = useState(0);
  const [signed, setSigned] = useState(false);
  useEffect(() => {
    if (count >= 24) return;
    const timer = setTimeout(() => setCount(count + 1), 3200);
    return () => clearTimeout(timer);
  }, [count]);
  const more = Array.from({ length: count }, (_, i) => ({ ...boardNext[i % 4], id: `n${i}`, ref: boardNext[i % 4].ref!.replace(/\d+$/, (n) => `${+n + Math.floor(i / 4) * 5}`) }));
  const updates = [...boardUpdates, ...more];
  const busy = updates[updates.length - 1].agent;
  return (
    <AgentBoard
      agents={boardAgents.map((a) => ({ ...a, status: a.id === busy ? "working" : "idle" }))} outputs={boardOutputs} updates={updates}
      projects={boardProjects.map((p) => (p.id === "close" && !signed ? { ...p, needs: { agent: "books", text: "Sign off $48,210 in card payments" } } : p))} onReview={() => setSigned(true)}
    />
  );
}

const Phone = ({ broken }: { broken?: boolean }) => (
  <svg viewBox="0 0 132 76" fill="none" stroke="currentColor" strokeWidth="1">
    <rect x="42" y="8" width="48" height="80" rx="5" /><path d="M48 18h22M48 25h36M48 30h36" opacity="0.5" />
    <rect x="48" y={broken ? 56 : 44} width="36" height="10" rx="2" fill="currentColor" /><path d="M42 62h48" opacity="0.6" />
  </svg>
);
const script: { at: string; what: string; qa: number; review: number }[] = [
  { at: "build", what: "Fixing the Pay button", qa: 1, review: 0 }, { at: "qa", what: "Checking 3 screen sizes", qa: 1, review: 0 },
  { at: "build", what: "Rounding the total", qa: 2, review: 0 }, { at: "qa", what: "Checking 3 screen sizes", qa: 2, review: 0 },
  { at: "review", what: "Reading the changes", qa: 2, review: 0 }, { at: "build", what: "Naming things better", qa: 2, review: 1 },
  { at: "qa", what: "Checking 3 screen sizes", qa: 2, review: 1 }, { at: "review", what: "Reading the changes", qa: 2, review: 1 }, { at: "done", what: "", qa: 2, review: 1 },
];
const loopSteps = [
  { id: "plan", label: "Plan", model: "Opus 5.6", done: "Split into 4 changes", time: 66_000, tokens: 15_400, tools: [{ name: "Tracker" }] },
  { id: "build", label: "Build", model: "Sonnet 5.6", done: "4 changes, 212 lines", time: 192_000, tokens: 61_000, tools: [{ name: "Editor" }, { name: "Terminal" }] },
  { id: "qa", label: "QA", model: "Haiku 5.5", done: "3 sizes checked", time: 84_000, tokens: 22_300, tools: [{ name: "Browser" }] },
  { id: "review", label: "Review", model: "Opus 5.6", done: "No open remarks", time: 41_000, tokens: 9_800, tools: [] },
];
function Loop() {
  const [tick, setTick] = useState(4);
  const beat = Math.min(script.length - 1, Math.floor(tick / 8));
  const over = script[beat].at === "done";
  useEffect(() => {
    if (over) return;
    const timer = setTimeout(() => setTick(tick + 1), 600);
    return () => clearTimeout(timer);
  }, [tick, over]);
  const now = script[beat];
  const at = loopSteps.findIndex((s) => s.id === now.at);
  const steps = loopSteps.map(({ done, ...s }, i): LoopStep => {
    if (over || i < at) return { ...s, status: "done", summary: done };
    if (i === at) return { ...s, status: "running", summary: now.what, progress: (tick % 8) / 7 };
    return { id: s.id, label: s.label, model: s.model, status: "queued" };
  });
  const loops: LoopBack[] = [
    { from: "qa", to: "build", label: "Checks failed", count: now.qa, reasons: ["Pay overlaps the footer on small phones", "The total is off by a cent"].slice(0, now.qa) },
    { from: "review", to: "build", label: "Changes asked", count: now.review, reasons: now.review ? ["Two names say the opposite of what they do"] : [] },
  ];
  const made: LoopArtifact[] = [
    { id: "a1", kind: "screenshot", step: "qa", title: "Checkout, small", status: now.qa > 1 ? "pass" : "fail", preview: <Phone broken={now.qa < 2} /> },
    { id: "a2", kind: "log", step: "build", title: "Build log", status: "pass", lines: ["$ npm run build", "214 modules", "main.js  182 kB", "Built in 3.8s"] },
    { id: "a3", kind: "log", step: "qa", title: "Test run", status: now.qa > 1 ? "pass" : "fail", lines: now.qa > 1 ? ["$ npm test", "42 passed"] : ["$ npm test", "41 passed", "1 failed: total is 19.99,", "expected 20.00"] },
  ];
  return (
    <AgentLoop title="Checkout coupons" subtitle="shop, feat/coupons" steps={steps} loops={loops} artifacts={made}>
      {over && <button type="button" className="ami-btn" onClick={() => setTick(0)}>Run again</button>}
    </AgentLoop>
  );
}

const roomTeams: MailroomTeam[] = [
  { id: "billing", name: "Billing", count: 9, agents: [{ id: "refunds", name: "Refunds" }, { id: "invoices", name: "Invoices" }] },
  { id: "support", name: "Support", count: 14, agents: [{ id: "access", name: "Account access" }, { id: "bugs", name: "Bug triage" }] },
  { id: "sales", name: "Sales", count: 4, agents: [{ id: "quotes", name: "Quotes" }] },
];
const letters: MailroomMail[] = [
  { id: "m1", from: "Lena Park", subject: "Charged twice for March", source: { label: "Mail" }, at: "9:02", to: "refunds", why: "It mentions a double charge", body: "My card was charged twice on 3 March. Can you send one payment back?" },
  { id: "m2", from: "Tomás Ruiz", subject: "Reset link never arrives", source: { label: "Chat" }, at: "9:04", to: "access", why: "They can't sign in", body: "I asked for a reset link four times and nothing arrives, not even in spam." },
  { id: "m3", from: "Dana Okafor", subject: "Can we pause instead of cancel?", source: { label: "Mail" }, at: "9:07", to: "you", why: "There is no rule for pausing", body: "We close for the winter. Can we stop paying until April and keep our data?" },
  { id: "m4", from: "Priya Nair", subject: "Price for 40 seats", source: { label: "Website" }, at: "9:09", to: "quotes", why: "It asks for a quote", body: "What would a year for 40 people cost, paid at once?" },
  { id: "m5", from: "Jonas Weber", subject: "Export stops at row 1,000", source: { label: "Chat" }, at: "9:12", to: "bugs", why: "It describes a fault", body: "Every export ends after 1,000 rows, whatever I pick." },
  { id: "m6", from: "Mei Tanaka", subject: "Add our tax id to the invoice", source: { label: "Mail" }, at: "9:15", to: "invoices", why: "It asks for a corrected invoice", body: "Our accountant needs the tax id on invoice 2210." },
  { id: "m7", from: "Omar Haddad", subject: "New phone, no login codes", source: { label: "Mail" }, at: "9:18", to: "access", why: "They can't sign in", body: "I changed phones and lost the app with my codes." },
];
function Mailroom() {
  // Three beats a letter: read, on its way, delivered
  const [beat, setBeat] = useState(7);
  useEffect(() => {
    const timer = setTimeout(() => setBeat(beat >= letters.length * 3 + 4 ? 3 : beat + 1), 1500);
    return () => clearTimeout(timer);
  }, [beat]);
  const mail = letters.map((m, i): MailroomMail => {
    const part = beat - i * 3;
    return { ...m, state: part < 1 ? "new" : part === 1 ? "reading" : part === 2 ? "routing" : "routed" };
  });
  return <AgentMailroom mail={mail} teams={roomTeams} />;
}

const jobNames: [string, QueueJobKind][] = [
  ["Summarize ticket 4821", "llm"], ["Embed 240 articles", "tool"], ["Draft a reply to Northwind", "llm"], ["Check the refund photos", "agent"], ["Translate the changelog", "llm"],
  ["Fetch exchange rates", "tool"], ["Sort 80 new leads", "agent"], ["Read a 40-page contract", "llm"], ["Resize product images", "tool"], ["Tag last week's calls", "llm"], ["Look up 12 suppliers", "agent"], ["Rewrite the welcome mail", "llm"], ["Back up the wiki", "tool"], ["Compare two quotes", "llm"], ["Clean the contact list", "agent"], ["Caption 30 photos", "llm"],
];
type Sim = { t: number; made: number; jobs: QueueJob[]; done: number; failed: number; limits: { from: number; until: number }[] };
const makeJob = (n: number, at: number): QueueJob => ({ id: `j${n}`, name: jobNames[n % 16][0], kind: jobNames[n % 16][1], status: "queued", enqueuedAt: at, priority: n % 7 === 4 ? "high" : "normal", maxAttempts: 2 });
function advance(s: Sim, workers: number, paused: boolean, dt = 1000): Sim {
  const t = s.t + dt;
  let { made, done, failed, limits } = s;
  if (Math.floor((t - boot) / 1000 + 600) % 60 === 24) limits = [...limits.slice(-2), { from: t, until: t + 12_000 }];
  const held = paused || limits.some((l) => l.from <= t && t < l.until);
  let jobs = s.jobs.map((j): QueueJob => {
    if (j.status !== "running" || held) return j;
    const progress = (j.progress ?? 0) + dt / (5000 + (+j.id.slice(1) % 5) * 1900);
    if (progress < 1) return { ...j, progress };
    if (+j.id.slice(1) % 6 === 3) {
      if ((j.attempt ?? 1) < 2) return { ...j, status: "queued", attempt: 2, enqueuedAt: t, startedAt: undefined, worker: undefined, progress: undefined };
      if (+j.id.slice(1) % 12 === 3) { failed++; return { ...j, status: "failed", endedAt: t, error: "The site did not answer twice in a row." }; }
    }
    done++;
    return { ...j, status: "done", endedAt: t };
  });
  const s60 = Math.floor((t - boot) / 1000 + 600) % 60;
  if (s60 < 32 ? s60 % 5 < 2 : s60 % 9 === 0) jobs.push(makeJob(made++, t));
  if (!held) for (let w = 1; w <= workers; w++) {
    if (jobs.some((j) => j.status === "running" && j.worker === `w${w}`)) continue;
    const next = jobs.filter((j) => j.status === "queued").sort((a, b) => Number(b.priority === "high") - Number(a.priority === "high") || a.enqueuedAt - b.enqueuedAt)[0];
    if (next) jobs = jobs.map((j) => (j.id === next.id ? { ...j, status: "running", worker: `w${w}`, startedAt: t, progress: 0 } : j));
  }
  return { t, made, done, failed, limits, jobs: jobs.filter((j) => (j.endedAt ?? t) > t - 130_000) };
}
let warm: Sim = { t: boot - 138_000, made: 0, jobs: [], done: 184, failed: 6, limits: [] };
for (let i = 0; i < 138; i++) warm = advance(warm, 3, false);
function JobQueue() {
  const [sim, setSim] = useState(warm);
  const [workers, setWorkers] = useState(3);
  const [paused, setPaused] = useState(false);
  useEffect(() => {
    const timer = setInterval(() => setSim((s) => advance(s, workers, paused)), 1000);
    return () => clearInterval(timer);
  }, [workers, paused]);
  return (
    <AgentQueue
      name="support-jobs" jobs={sim.jobs} now={sim.t} rateLimits={sim.limits} backpressure={8} totals={{ done: sim.done, failed: sim.failed }}
      workers={Array.from({ length: workers }, (_, i) => ({ id: `w${i + 1}`, name: `Worker ${i + 1}` }))}
      paused={paused} onPausedChange={setPaused} onConcurrencyChange={setWorkers} maxConcurrency={5}
      onPromote={(job) => setSim((s) => ({ ...s, jobs: s.jobs.map((j) => (j.status === "queued" ? { ...j, priority: j.id === job.id ? "high" : "normal" } : j)) }))}
      onCancel={(job) => setSim((s) => ({ ...s, jobs: s.jobs.filter((j) => j.id !== job.id) }))}
    />
  );
}

export const demos: Demo[] = [
  { slug: "agent-queue", name: "Agent Queue", about: "Jobs waiting for a set of workers, and how fast the backlog grows or drains.", Demo: JobQueue },
  { slug: "agent-mailroom", name: "Agent Mailroom", about: "A dispatcher reads each request and sends it to the team that takes it, or to you.", Demo: Mailroom },
  { slug: "agent-board", name: "Agent Board", about: "Which agent worked on which project and what came out of it, one line per piece of work.", Demo: Board },
  { slug: "agent-loop", name: "Agent Loop", about: "A run in fixed steps, with every time it went back drawn and counted underneath.", Demo: Loop },
  { slug: "agent-roadmap", name: "Agent Roadmap", about: "Weeks and months of agent work on a calendar, with how much later each piece will land.", Demo: Roadmap },
  { slug: "delegate-board", name: "Delegate Board", about: "Drag tasks onto agents and see when each would be done before you let go.", Demo: Delegate },
  { slug: "handoff-relay", name: "Handoff Relay", about: "One task handed from agent to agent, played back with a baton and a log.", Demo: Relay },
  { slug: "agent-issue-stack", name: "Agent Issue Stack", about: "What the agents are on, one issue at a time, as a stack or between two strips.", Demo: Issues },
  { slug: "agent-task-queue", name: "Agent Task Queue", about: "One agent's jobs as a small stack that opens into a list you can reorder.", Demo: Queues },
  { slug: "agent-task-card", name: "Agent Task Card", about: "A task in two lines that unfolds into its subtasks, with a fork in the line for every retry.", Demo: TaskCards },
  { slug: "agent-steering", name: "Agent Steering", about: "Leave a note while the agent works and see which step picks it up.", Demo: Steering },
  { slug: "agent-findings", name: "Agent Findings", about: "Several agents checking one thing, and what they found, newest first.", Demo: Findings },
];
