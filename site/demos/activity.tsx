import { useEffect, useState } from "react";
import type { Demo } from "../groups";
import { AgentActivityLog, type ActivityEntry } from "../../components/agent-activity-log";
import { AgentCrew, type CrewAction, type CrewAgent, type CrewHandoff } from "../../components/agent-crew";
import { AgentFleet, type FleetAction, type FleetAgent } from "../../components/agent-fleet";
import { AgentGroup, type GroupAgent, type GroupMessage } from "../../components/agent-group";
import { AgentIsland, type IslandStatus, type IslandStep } from "../../components/agent-island";
import { AgentMonitor, type AgentRunState, type AgentRunStep } from "../../components/agent-monitor";
import { AwaySummary, type AwayItem } from "../../components/away-summary";
import { AgentRecap, type RecapEvent } from "../../components/agent-recap";
import { MultiAgentRun, type AgentRun } from "../../components/multi-agent-run";
import { RunWindow } from "../../components/run-window";
import { RunningNow, type RunningTask } from "../../components/running-now";
import { ToolActivity } from "../../components/tool-activity";

const boot = Date.now();
const ago = (s: number) => boot - s * 1000;

const logAgents = [
  { id: "builder", name: "Builder" }, { id: "checkout", name: "Checkout agent" }, { id: "copy", name: "Copy agent" }, { id: "dana", name: "Dana", person: true },
];
const logEntries: ActivityEntry[] = [
  { id: "1", group: "Plan", kind: "read", agent: "builder", action: "read the brief in", chip: { label: "#pricing-launch" }, at: ago(1500) },
  { id: "2", group: "Plan", kind: "tool", agent: "builder", action: "split the work and handed off checkout and copy", at: ago(1440) },
  { id: "3", group: "Build", thread: "checkout", kind: "edit", agent: "checkout", action: "added a payment step to", chip: { label: "checkout.ts" }, after: "+62 −8", at: ago(1210) },
  { id: "4", group: "Build", thread: "copy", kind: "edit", agent: "copy", action: "wrote three plan descriptions", at: ago(1130) },
  { id: "5", group: "Build", kind: "message", agent: "dana", action: "wrote", quote: "Keep the yearly price first, please.", at: ago(980) },
  { id: "6", group: "Build", thread: "checkout", kind: "test", agent: "checkout", action: "ran", chip: { label: "checkout.spec.ts" }, status: "failed", badge: "2 of 14 failed", at: ago(860) },
  { id: "7", group: "Build", kind: "edit", agent: "builder", action: "merged the copy into", chip: { label: "PricingTable.tsx" }, merges: ["copy"], at: ago(720) },
  { id: "8", group: "Build", thread: "checkout", kind: "test", agent: "checkout", action: "fixed the rounding, all 14 tests pass", at: ago(540) },
  { id: "9", group: "Ship", kind: "tool", agent: "builder", action: "merged checkout into", chip: { label: "PR #482", href: "https://example.com/pull/482" }, merges: ["checkout"], at: ago(300) },
  { id: "10", group: "Ship", kind: "ask", agent: "builder", action: "wants to publish the pricing page to production", at: ago(40) },
];
function Log() {
  const [entries, setEntries] = useState(() => logEntries.slice(0, 5));
  const at = entries.length;
  // The run goes on by itself until it has a question
  useEffect(() => {
    if (at >= logEntries.length) return;
    const next = logEntries[at];
    const t = setTimeout(() => setEntries((all) => [...all.map((e) => ({ ...e, status: e.status === "running" ? undefined : e.status })), next.kind === "ask" || next.status ? next : { ...next, status: "running" }]), 2400);
    return () => clearTimeout(t);
  }, [at]);
  return (
    <AgentActivityLog
      entries={entries} agents={logAgents} task="Ship the pricing page"
      onAnswer={(e, answer) => setEntries((all) => [
        ...all.map((x) => (x.id === e.id ? { ...x, answer } : x)),
        answer === "approved"
          ? { id: "11", group: "Ship", kind: "done", agent: "builder", action: "published the page", at: Date.now() }
          : { id: "11", group: "Ship", kind: "message", agent: "builder", action: "left the page on staging", at: Date.now() },
      ])}
    />
  );
}

const release: (Omit<AgentRunStep, "state"> & { doing: string; took: number })[] = [
  { id: "issues", doing: "Collecting closed issues", label: "Collected 14 closed issues", kind: "search", took: 4200, tool: "list_issues", detail: "Everything closed since version 3.1." },
  { id: "notes", doing: "Drafting the release notes", label: "Drafted the release notes", kind: "edit", took: 5600, detail: "Grouped by area, breaking changes first." },
  { id: "build", doing: "Building the package", label: "Built the package", kind: "run", took: 7000, tool: "shell", output: "npm run build\n214 modules, 1.2 MB" },
  { id: "tag", doing: "Publishing the release", label: "Published the release", kind: "run", took: 4000, tool: "gh release create" },
];
function Monitor() {
  const [state, setState] = useState<AgentRunState>("running");
  const [at, setAt] = useState(1);
  const [times, setTimes] = useState({ run: ago(4.2), step: boot, end: undefined as number | undefined });
  useEffect(() => {
    if (state !== "running") return;
    const t = setTimeout(() => {
      const now = Date.now();
      setAt(at + 1);
      setTimes((x) => ({ ...x, step: now, end: at === 3 ? now : undefined }));
      if (at === 2) setState("waiting");
      if (at === 3) setState("finished");
    }, release[at].took);
    return () => clearTimeout(t);
  }, [state, at]);
  const start = () => { setTimes((x) => ({ ...x, step: Date.now() })); setState("running"); };
  const stop = () => { setTimes((x) => ({ ...x, end: Date.now() })); setState("cancelled"); };
  return (
    <AgentMonitor
      state={state} until={times.end} agent={{ name: "Release agent", role: "Opus 5.6" }} since={times.run} cost={0.08 + at * 0.11}
      steps={release.map(({ doing, took, ...s }, i) => i < at ? { ...s, took, state: "done" } : i === at && (state === "running" || state === "paused") ? { ...s, label: doing, since: times.step, state: "running" } : { ...s, label: doing, state: "queued" })}
      ask={{ title: "Publish version 3.2.0?", command: "gh release create v3.2.0 --latest" }} outcome={{ note: "Version 3.2.0 is live" }}
      onAllow={start} onDecline={stop} onPause={() => setState("paused")} onResume={start} onCancel={stop}
    />
  );
}

const hunt: IslandStep[] = [
  { id: "1", kind: "think", label: "Thinking about the logout bug" },
  { id: "2", kind: "search", label: "Searching for “session expired”", detail: "7 hits" },
  { id: "3", kind: "read", label: "Reading session.ts", detail: "212 lines" },
  { id: "4", kind: "edit", label: "Fixing the refresh timer", detail: "+12 −4" },
  { id: "5", kind: "run", label: "Running 48 tests" },
];
function Island() {
  const [at, setAt] = useState(5);
  const [status, setStatus] = useState<IslandStatus>("working");
  useEffect(() => {
    if (status !== "working") return;
    // Rests on the result for a while, then starts over
    const t = setInterval(() => setAt((n) => (n >= 26 ? 0 : n + 1)), 1000);
    return () => clearInterval(t);
  }, [status]);
  const over = at >= 19;
  return (
    <div style={{ minHeight: 250 }}>
      <AgentIsland
        agent={{ name: "Lumen" }} steps={hunt.slice(0, 1 + Math.min(4, Math.floor(at / 4)))} status={over && status === "working" ? "done" : status}
        progress={Math.min(1, at / 19)} elapsed={Math.min(at, 19)} summary="Fixed, 48 tests pass"
        onPauseChange={(p) => setStatus(p ? "paused" : "working")} onStop={() => setStatus("idle")}
      />
    </div>
  );
}

const helpers: GroupAgent[] = [
  { id: "prices", name: "Scout", task: "Collect prices from 14 rivals", state: "done" },
  { id: "names", name: "Naming", task: "Check the plan names for clashes", state: "working" },
  { id: "toggle", name: "Coder", task: "Wire up the yearly toggle", state: "working" },
  { id: "qa", name: "Tester", task: "Try the page on five phones", state: "queued" },
];
const said: GroupMessage[] = [
  { from: "prices", to: "lead", text: "14 prices collected, 3 changed this week" },
  { from: "lead", to: "toggle", text: "Yearly saves 20 percent, show it next to the switch" },
  { from: "names", to: "lead", text: "“Team” is taken by a rival, “Studio” is free" },
];
function Group() {
  const [at, setAt] = useState(1);
  useEffect(() => {
    // One helper reports back every few seconds, then the group rests and starts over
    const t = setInterval(() => setAt((n) => (n + 1) % 7), 3200);
    return () => clearInterval(t);
  }, []);
  const agents = helpers.map((h, i): GroupAgent => ({ ...h, state: i < at ? "done" : i < at + 2 ? "working" : "queued" }));
  return (
    <div style={{ minHeight: 390 }}>
      <AgentGroup title="Pricing research" lead={{ id: "lead", name: "Planner" }} agents={agents} message={said[at % said.length]} max={3} defaultOpen />
    </div>
  );
}

function Background() {
  const [tasks, setTasks] = useState<RunningTask[]>([
    { id: "ingest", title: "Import the product catalogue", step: "Row 2,140 of 5,300", done: 2, total: 6, state: "running" },
    { id: "refund", title: "Refund review", step: "Approve $240 back to Acme", done: 1, total: 3, state: "needs-you" },
    { id: "deps", title: "Dependency upgrade", step: "Before the 212 tests", done: 1, total: 4, state: "paused" },
    { id: "alt", title: "Describe product photos", step: "318 photos described", done: 3, total: 3, state: "done" },
  ]);
  useEffect(() => {
    const steps = ["Row 2,140 of 5,300", "Row 3,020 of 5,300", "Row 4,410 of 5,300", "Checking for duplicates"];
    const t = setInterval(() => setTasks((all) => all.map((x) => {
      if (x.state !== "running") return x;
      const done = x.done + 1;
      if (done >= x.total) return { ...x, done: x.total, state: "done", step: x.id === "refund" ? "$240 sent back" : x.id === "ingest" ? "5,300 products added" : "Everything passes" };
      return { ...x, done, step: x.id === "ingest" ? steps[done - 2] : x.id === "deps" ? "Running 212 tests" : x.step };
    })), 3000);
    return () => clearInterval(t);
  }, []);
  const set = (id: string, patch: Partial<RunningTask>) => setTasks((all) => all.map((t) => (t.id === id ? { ...t, ...patch } : t)));
  return (
    <div style={{ minHeight: 330 }}>
      <RunningNow
        tasks={tasks} align="start" defaultOpen onPause={(id) => set(id, { state: "paused" })} onResume={(id) => set(id, { state: "running" })}
        onOpen={(id) => { if (id === "refund") set(id, { state: "running", step: "Sending the refund", done: 2 }); }} onOpenAll={() => {}}
      />
    </div>
  );
}

function Hours() {
  const [win, setWin] = useState<[number, number]>([60, 210]);
  const [now, setNow] = useState(48);
  // An hour takes 20 seconds here, so the window opens and closes while you watch
  useEffect(() => { const t = setInterval(() => setNow((n) => (n >= 400 ? -40 : n + 3)), 1000); return () => clearInterval(t); }, []);
  return <RunWindow title="Nightly reindex" label="Reindex the help centre" range={[-60, 420]} start={win[0]} end={win[1]} now={now} onChange={(a, b) => setWin([a, b])} agent={{ name: "Indexer" }} />;
}

function Away() {
  const [items, setItems] = useState<AwayItem[]>([
    { id: "auth", title: "Sign-in cleanup", kind: "done", detail: "Opened PR #517" },
    { id: "queue", title: "Event pipeline", kind: "needs-you", detail: "Which queue, Kafka or SQS?" },
    { id: "bill", title: "Billing sync", kind: "failed", detail: "The payment provider limited requests" },
    { id: "docs", title: "API reference", kind: "done", detail: "31 pages updated" },
  ]);
  return (
    <AwaySummary
      since={ago(8040)} items={items} limit={3}
      onAction={async (id, item) => {
        if (item.kind === "done") return;
        await new Promise((r) => setTimeout(r, 900));
        setItems((all) => all.map((x) => (x.id === id ? { ...x, kind: "done", detail: id === "queue" ? "Using SQS" : "Synced on the second try" } : x)));
      }}
    />
  );
}

const crew: CrewAgent = {
  id: "lead", name: "Lead", model: "Opus 5.6", status: "active", activity: "Checking the fix against the report", context: 0.29, contextLimit: 200_000, started: ago(410), cost: 0.52,
  task: "Fix the crash when someone checks out with an empty cart",
  children: [
    { id: "find", name: "Investigator", model: "Sonnet 5.6", status: "done", activity: "Traced it to the discount code", context: 0.83, contextLimit: 200_000, started: ago(390), ended: ago(220), cost: 0.21, tools: [{ name: "search_logs" }, { name: "read_file" }] },
    {
      id: "code", name: "Coder", model: "Sonnet 5.6", status: "active", activity: "Editing cart.ts", context: 0.38, contextLimit: 200_000, started: ago(215), cost: 0.18, task: "Stop the discount from running on an empty cart",
      last: { from: "Lead", text: "Guard empty carts" }, tools: [{ name: "edit_file" }, { name: "shell" }],
      children: [
        { id: "lint", name: "Linter", model: "Haiku 5.5", status: "idle", activity: "Waits for the edit", context: 0.04, contextLimit: 200_000 },
        { id: "unit", name: "Tester", model: "Haiku 5.5", status: "active", activity: "Writing a failing test first", context: 0.12, contextLimit: 200_000, started: ago(60) },
      ],
    },
    { id: "ship", name: "Release", model: "Haiku 5.5", status: "waiting", activity: "May I open the pull request?", context: 0.09, contextLimit: 200_000, started: ago(30) },
  ],
};
const docsCrew: CrewAgent = {
  id: "docs", name: "Editor", model: "Opus 5.6", status: "active", activity: "Planning the new guide", context: 0.17, contextLimit: 200_000, started: ago(120),
  children: [
    { id: "outline", name: "Outliner", model: "Haiku 5.5", status: "done", activity: "Seven chapters", context: 0.08 },
    { id: "write", name: "Writer", model: "Sonnet 5.6", status: "active", activity: "Drafting chapter two", context: 0.44 },
  ],
};
const passes: Omit<CrewHandoff, "id">[] = [
  { from: "lead", to: "code", label: "Guard empty carts" }, { from: "code", to: "unit", label: "Cover a cart with no items" },
  { from: "unit", to: "code", label: "The new test fails as it should" }, { from: "code", to: "ship", label: "Patch is ready" },
];
const alter = (a: CrewAgent, id: string, patch: Partial<CrewAgent>): CrewAgent => (a.id === id ? { ...a, ...patch } : { ...a, children: a.children?.map((c) => alter(c, id, patch)) });
const doing: [string, string, number][] = [["code", "Adding a guard to cart.ts", 0.42], ["unit", "Covering an empty cart", 0.19], ["code", "Making the new test pass", 0.51], ["ship", "May I open the pull request?", 0.14]];
function Crew() {
  const [root, setRoot] = useState(crew);
  const [project, setProject] = useState("cart");
  const [n, setN] = useState(0);
  useEffect(() => {
    if (project !== "cart") return;
    const t = setInterval(() => setN((x) => x + 1), 4500);
    return () => clearInterval(t);
  }, [project]);
  useEffect(() => {
    if (!n) return;
    const [id, activity, context] = doing[n % doing.length];
    const t = setTimeout(() => setRoot((r) => alter(r, id, { activity, context })), 900);
    return () => clearTimeout(t);
  }, [n]);
  const next: Partial<Record<CrewAction, Partial<CrewAgent>>> = {
    pause: { status: "paused" }, resume: { status: "active" }, stop: { status: "idle", activity: "Stopped by you" },
    approve: { status: "active", activity: "Opening the pull request" }, decline: { status: "idle", activity: "Holding the pull request" }, retry: { status: "active" },
  };
  const cart = project === "cart";
  return (
    <AgentCrew
      title="Crew" root={cart ? root : docsCrew} handoffs={cart ? [{ ...passes[n % passes.length], id: `${n}` }] : [{ id: "d", from: "docs", to: "write", label: "Start with chapter two" }]}
      projects={[{ id: "cart", name: "Checkout crash", needsYou: 1 }, { id: "guide", name: "New guide", working: 2 }]} project={project} onProjectChange={setProject}
      onSteer={(a, action) => { const patch = next[action]; if (patch) setRoot((r) => alter(r, a.id, patch)); }}
    />
  );
}

const fleetStart: FleetAgent[] = [
  { id: "support", name: "Support", model: "Sonnet 5.6", task: "Answer the open tickets", status: "running", cost: 0.12, started: ago(1560), children: [
    { id: "sort", name: "Sorter", task: "Sort 64 tickets by topic", status: "done", cost: 0.05, started: ago(1500), ended: ago(1340) },
    { id: "reply", name: "Replier", task: "Draft replies to billing questions", status: "running", cost: 0.22, started: ago(1300) },
  ] },
  { id: "move", name: "Database move", model: "Opus 5.6", task: "Move orders to the new cluster", status: "running", cost: 0.64, started: ago(2520), children: [
    { id: "copy", name: "Copier", task: "Copy 2.1 million rows", status: "done", cost: 0.18, started: ago(2400), ended: ago(1100), steps: [{ title: "Dumped the table", tool: "pg_dump", took: 412_000 }, { title: "Loaded it in batches", tool: "pg_restore", took: 803_000 }] },
    { id: "check", name: "Checker", task: "Compare row counts and sums", status: "running", cost: 0.09, started: ago(1080), children: [
      { id: "sample", name: "Sampler", task: "Compare 500 random orders", status: "failed", error: "12 orders differ in currency rounding.", cost: 0.02, started: ago(900), ended: ago(760) },
    ] },
    { id: "switch", name: "Switcher", task: "Point the app at the new cluster", status: "waiting", ask: "Switch at 03:00, with 20 seconds of downtime?", cost: 0.01, started: ago(300) },
  ] },
  { id: "news", name: "Newsletter", model: "Haiku 5.5", task: "Prepare the January issue", status: "queued", children: [
    { id: "topics", name: "Editor", task: "Pick five topics", status: "queued" }, { id: "art", name: "Illustrator", task: "Draw the cover", status: "queued" },
  ] },
];
function Fleet() {
  const [agents, setAgents] = useState(fleetStart);
  const to: Record<FleetAction, Partial<FleetAgent>> = { approve: { status: "running", started: Date.now() }, reject: { status: "stopped" }, retry: { status: "running", started: Date.now(), ended: undefined }, dismiss: { status: "stopped" } };
  const patch = (list: FleetAgent[], id: string, p: Partial<FleetAgent>): FleetAgent[] => list.map((a) => (a.id === id ? { ...a, ...p } : { ...a, children: a.children && patch(a.children, id, p) }));
  useEffect(() => {
    const t = setInterval(() => setAgents((l) => {
      const climb = (a: FleetAgent): FleetAgent => ({ ...a, cost: a.status === "running" ? (a.cost ?? 0) + 0.01 : a.cost, children: a.children?.map(climb) });
      return l.map(climb);
    }), 4000);
    const later = [
      setTimeout(() => setAgents((l) => patch(l, "check", { status: "done", ended: Date.now(), task: "Row counts and sums match" })), 7000),
      setTimeout(() => setAgents((l) => l.map((a) => (a.id === "move" ? { ...a, children: [...(a.children ?? []), { id: "clean", name: "Cleaner", task: "Remove the old replicas", status: "queued" }] } : a))), 11_000),
    ];
    return () => { clearInterval(t); later.forEach(clearTimeout); };
  }, []);
  return <AgentFleet title="All agents" agents={agents} defaultOpen="move" onResolve={(a, action) => setAgents((l) => patch(l, a.id, to[action]))} />;
}

const parts: { id: string; title: string; lead: string; result: string; agents: [string, string][] }[] = [
  { id: "venue", title: "Venue", lead: "Vera", result: "Three halls shortlisted", agents: [["Scout", "Find halls for 300 people"], ["Caller", "Ask for prices in May"]] },
  { id: "speakers", title: "Speakers", lead: "Otto", result: "Nine speakers invited", agents: [["Researcher", "List people in robotics"], ["Writer", "Draft the invitations"], ["Checker", "Look for date clashes"]] },
  { id: "budget", title: "Budget", lead: "Mina", result: "Fits within $48,000", agents: [["Analyst", "Add up quotes"], ["Reviewer", "Check against last year"]] },
];
const jobs = parts.reduce((n, p) => n + p.agents.length, 0);
function Conference() {
  const [n, setN] = useState(1);
  const [start, setStart] = useState(ago(48));
  const [state, setState] = useState<"running" | "done" | "stopped">("running");
  const [end, setEnd] = useState<number>();
  useEffect(() => {
    if (state !== "running") return;
    const t = setTimeout(() => { if (n >= jobs) { setState("done"); setEnd(Date.now()); } else setN(n + 1); }, 2600);
    return () => clearTimeout(t);
  }, [n, state]);
  let seen = 0;
  const runs: AgentRun[] = parts.flatMap((p) => {
    const from = seen;
    seen += p.agents.length;
    return from > n + 1 ? [] : [{ id: p.id, title: p.title, result: p.result, lead: { id: p.lead, name: p.lead }, agents: p.agents.map(([name, task], i) => ({ id: name, name, task, state: from + i < n ? "done" as const : from + i < n + 2 ? "working" as const : "queued" as const })) }];
  });
  return (
    <MultiAgentRun
      title="Plan the spring conference" runs={runs} state={state} startedAt={start} endedAt={end} height={300} stats={[{ label: "Tokens", value: `${(8 + n * 4.3).toFixed(1)}k` }]}
      onStop={() => { setState("stopped"); setEnd(Date.now()); }} onRestart={() => { setN(0); setStart(Date.now()); setEnd(undefined); setState("running"); }}
    />
  );
}

const used = {
  search: [22, 31, 18, 40, 6, 3, 28, 35, 44, 38, 29, 8, 5, 33, 41, 19],
  code: [9, 12, 4, 25, 0, 0, 18, 31, 27, 12, 8, 0, 2, 21, 36, 14],
  db: [4, 0, 7, 6, 0, 0, 3, 9, 12, 5, 4, 0, 0, 8, 6, 3],
  mail: [2, 3, 1, 2, 0, 0, 4, 2, 6, 3, 9, 1, 0, 2, 3, 1],
};
function Tools() {
  const [today, setToday] = useState({ search: 3, code: 0, db: 0, mail: 0 });
  useEffect(() => {
    const calls = ["search", "code", "search", "db", "search", "code", "mail", "code"] as const;
    let i = 0;
    const t = setInterval(() => {
      const tool = calls[i++ % calls.length];
      setToday((d) => ({ ...d, [tool]: d[tool] + 1 + (i % 3) }));
      if (i > 40) clearInterval(t);
    }, 1800);
    return () => clearInterval(t);
  }, []);
  const days = used.search.map((_, i) => ({ label: `${i + 10}`, counts: { search: used.search[i], code: used.code[i], db: used.db[i], mail: used.mail[i] } }));
  return (
    <ToolActivity
      title="Research agent" tools={[{ id: "search", name: "Web search" }, { id: "code", name: "Code runner" }, { id: "db", name: "Database" }, { id: "mail", name: "Email" }]}
      days={[...days.slice(0, -1), { label: "25", counts: today }]}
    />
  );
}

const night: RecapEvent[] = [
  { id: "tickets", kind: "done", at: "2026-10-29T19:05", title: "Answered support tickets", count: 38 },
  { id: "photos", kind: "done", at: "2026-10-29T21:40", title: "Resized product photos", count: 212 },
  { id: "links", kind: "done", at: "2026-10-30T00:20", title: "Fixed broken links", count: 9, detail: "All in the help centre" },
  { id: "refund", kind: "needs", at: "2026-10-30T02:14", title: "Refund $240 to Acme", detail: "Above the $200 it may refund alone", doneLabel: "Approved" },
  { id: "sync", kind: "failed", at: "2026-10-30T03:02", title: "Contact sync", detail: "The sign-in expired after 1,284 of 3,900 contacts" },
  { id: "offer", kind: "needs", at: "2026-10-30T05:31", title: "Reply to Northwind", detail: "They ask for a yearly discount", action: "Send", doneLabel: "Sent" },
  { id: "report", kind: "done", at: "2026-10-30T06:45", title: "Wrote the weekly report", detail: "Shared with the sales team" },
];
const Recap = () => <AgentRecap events={night} since="2026-10-29T18:10" until="2026-10-30T07:50" onAction={(e, a) => (a === "primary" ? new Promise((r) => setTimeout(r, e.kind === "failed" ? 1400 : 500)) : undefined)} onUndo={() => {}} onRedo={() => {}} />;

export const demos: Demo[] = [
  { slug: "agent-activity-log", name: "Agent Activity Log", about: "A run told as sentences, with sub-agents on lines of their own that join again.", Demo: Log },
  { slug: "agent-monitor", name: "Agent Monitor", about: "One agent kept in view, with its clock, its cost and the command it wants to run.", Demo: Monitor },
  { slug: "agent-island", name: "Agent Island", about: "A pill that says what an agent is doing now and opens into its last steps.", Demo: Island },
  { slug: "agent-group", name: "Agent Group", about: "A lead and its helpers as a stack of faces that unfolds into who does what.", Demo: Group },
  { slug: "running-now", name: "Running Now", about: "One line for a header that counts background tasks and opens into them.", Demo: Background },
  { slug: "run-window", name: "Run Window", about: "The hours an agent may work, as a block you drag along a ruler.", Demo: Hours },
  { slug: "away-summary", name: "Away Summary", about: "A catch-up card in a chat thread that folds into a divider once you have seen it.", Demo: Away },
  { slug: "agent-crew", name: "Agent Crew", about: "A lead and its sub-agents from left to right, with each handoff lit along the lines it takes.", Demo: Crew },
  { slug: "agent-fleet", name: "Agent Fleet", about: "Several leads in a column, each summed up in ticks, with one opened beside it.", Demo: Fleet },
  { slug: "multi-agent-run", name: "Multi-Agent Run", about: "Several leads on one goal, in a list of fixed height that follows the newest work.", Demo: Conference },
  { slug: "tool-activity", name: "Tool Activity", about: "Which tools an agent used each day, as dots that grow with use.", Demo: Tools },
  { slug: "agent-recap", name: "Agent Recap", about: "The hours you were gone on a line, and below it what needs you, what failed and what is done.", Demo: Recap },
];
