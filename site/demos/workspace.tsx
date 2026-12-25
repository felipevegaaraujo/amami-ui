import type { Demo } from "../groups";
import { useEffect, useRef, useState } from "react";
import { AgentCheckpoints, type Checkpoint } from "../../components/agent-checkpoints";
import { AgentCursors, acceptSuggestion, type AgentCursor, type DocBlock, type DocComment, type DocSuggestion } from "../../components/agent-cursors";
import { AgentFinder, type FinderAgent } from "../../components/agent-finder";
import { AgentTrail, type TrailStep } from "../../components/agent-trail";
import { AgentWorkbench, type WorkbenchStep } from "../../components/agent-workbench";
import { CommitTrail, type TrailCommit } from "../../components/commit-trail";
import { ComputerUse, type UseStep } from "../../components/computer-use";
import { InlineDiff } from "../../components/inline-diff";
import { RepoMap, type RepoAgent, type RepoFile } from "../../components/repo-map";
import { RewindBranches, type RewindBranch } from "../../components/rewind-branches";
import { ToolCallLens, type ToolCall } from "../../components/tool-call-lens";

const boot = Date.now();
const minutes = (m: number) => boot - m * 60_000;

const points: Checkpoint[] = [
  { id: "c1", title: "Read the brief", at: 9_000, cost: 0.02 },
  { id: "c2", parent: "c1", title: "Build the pricing table", files: 3, at: 64_000, cost: 0.11 },
  { id: "c3", parent: "c2", title: "Add a custom card form", files: 5, at: 112_000, cost: 0.14 },
  { id: "c4", parent: "c3", title: "Tests fail, 4 of 12", status: "failed", at: 131_000, cost: 0.03 },
  { id: "c5", parent: "c2", title: "Switch to the hosted card form", files: 2, at: 169_000, cost: 0.08 },
  { id: "c6", parent: "c5", title: "Write the plan toggle", status: "running", at: 190_000 },
];
const nextPoints = ["Test the toggle on phones", "Add yearly prices", "Update the FAQ", "Run all 12 tests"];

function Checkpoints() {
  const [run, setRun] = useState({ points, head: "c6" });
  const step = useRef(0);
  const add = (list: Checkpoint[], parent: string, title: string) => {
    const at = (list.at(-1)?.at ?? 0) + 21_000;
    const id = `n${list.length}`;
    return { points: [...list, { id, parent, title, status: "running" as const, at }], head: id };
  };
  const live = run.points.find((p) => p.id === run.head)?.status === "running";
  useEffect(() => {
    if (!live) return;
    const t = setTimeout(() => setRun((r) => {
      const list = r.points.map((p) => (p.id === r.head ? { ...p, status: "done" as const, files: 1 + (r.points.length % 3), cost: 0.06 } : p));
      const title = nextPoints[step.current++];
      return title ? add(list, r.head, title) : { points: list, head: r.head };
    }), 3200);
    return () => clearTimeout(t);
  }, [live, run.head]);
  return (
    <AgentCheckpoints
      task="New pricing page" checkpoints={run.points} head={run.head}
      onRewind={(c) => {
        step.current = 1;
        setRun((r) => add(r.points.map((p) => (p.status === "running" ? { ...p, status: "stopped" as const } : p)), c.id, "Try another way"));
      }}
    />
  );
}

const trailWork = [
  ["Read the bug report", "Reading", []],
  ["Reproduce the crash", "Testing", [["Opened an empty cart", "staging"], ["Got the same stack trace", "cart.ts:142"]]],
  ["Patch the checkout form", "Writing", [["Found the empty cart case", "cart.ts:142"], ["Added a guard and 2 tests", "+18 -3"], ["Running the test suite", "214 tests"]]],
  ["Write the release note", "Writing", []],
] as const;

function Trail() {
  const [tick, setTick] = useState(5);
  const [said, setSaid] = useState<"done" | "declined" | null>(null);
  const [from, setFrom] = useState(() => Date.now() - 4000);
  // Each step takes one tick, plus one per thing it does inside
  const starts = trailWork.map((_, i) => trailWork.slice(0, i).reduce((n, w) => n + Math.max(1, w[2].length), 0));
  const end = starts[3] + 1;
  useEffect(() => {
    if (tick >= end && !said) return;
    const t = setTimeout(() => {
      if (tick >= end) { setTick(0); setSaid(null); setFrom(Date.now()); return; }
      if (starts.includes(tick + 1)) setFrom(Date.now());
      setTick(tick + 1);
    }, tick >= end ? 5000 : 3000);
    return () => clearTimeout(t);
  });
  const steps: TrailStep[] = trailWork.map(([title, status, subs], i) => {
    const at = tick - starts[i];
    const long = Math.max(1, subs.length);
    return {
      id: `s${i}`, title, status, state: at < 0 ? "pending" : at < long ? "running" : "done", duration: [8000, 34_000, 96_000, 12_000][i], startedAt: from,
      substeps: subs.map(([t, detail], k) => ({ title: t, detail, state: k < at ? "done" : k === at ? "running" : "pending" })),
    };
  });
  steps.push({ id: "pr", title: "Open a pull request", gate: true, state: said ?? (tick >= end ? "waiting" : "pending"), duration: 3000, ask: "Open a pull request against main? 3 files changed, 214 tests pass." });
  return <AgentTrail title="Fix the checkout crash" agent={{ name: "Coder" }} steps={steps} onApprove={() => setSaid("done")} onDecline={() => setSaid("declined")} />;
}

const scribe = { name: "Repo agent", agent: true };
const mainline: TrailCommit[] = [
  { id: "a41c7e2b", message: "Release 3.1", author: { name: "Mara Lind" }, time: minutes(26), kind: "release", tag: "v3.1", files: 2, added: 14, removed: 3 },
  {
    id: "9be20f11", message: "Merge `invoice-pdf`", author: { name: "Tomás Reyes" }, time: minutes(190),
    commits: [
      { id: "d7a90c4e", message: "Render line items as a table", author: scribe, time: minutes(260), kind: "feat", files: 4, added: 286, removed: 22 },
      { id: "53f1b8a0", message: "Embed fonts in exports", author: { name: "Tomás Reyes" }, coAuthor: scribe, time: minutes(420), kind: "fix", files: 1, added: 31, removed: 4, body: "Greek and Cyrillic names came out as boxes." },
    ],
  },
  { id: "e02c6d97", message: "Fix rounding in `proration.ts`", author: { name: "Kai Brandt" }, coAuthor: scribe, time: minutes(1600), kind: "fix", files: 2, added: 18, removed: 9, body: "Half cents now round to even, the same way the ledger does it." },
  { id: "71d0b3aa", message: "Cache the plan list", author: scribe, time: minutes(3100), kind: "perf", files: 3, added: 44, removed: 12 },
];
const incoming: [string, string][] = [["Retry failed webhooks in `queue.ts`", "feat"], ["Test the retry limits", "test"], ["Describe retries in the docs", "docs"]];
const branchCommits: TrailCommit[] = [
  { id: "c61f02de", message: "Draft the seat picker", author: { name: "Ines Okoro" }, coAuthor: scribe, time: minutes(44), kind: "feat", files: 5, added: 212, removed: 8 },
  { id: "1f9a7b20", message: "Move prices to `plans.json`", author: { name: "Ines Okoro" }, time: minutes(130), kind: "refactor", files: 3, added: 60, removed: 71 },
];

function Commits() {
  const [branch, setBranch] = useState("main");
  const [at, setAt] = useState(0);
  useEffect(() => {
    if (at >= incoming.length * 2) return;
    const t = setTimeout(() => setAt(at + 1), at % 2 ? 1500 : 3600);
    return () => clearTimeout(t);
  }, [at]);
  // Odd steps are the pause after a commit landed
  const live = incoming.slice(0, Math.ceil((at + 1) / 2)).map(([message, kind], i): TrailCommit => ({
    id: `f${i}8c2d90`, message, kind, author: scribe, time: boot, files: 1 + i, added: 38 - i * 9, removed: 4 + i, pending: i * 2 === at,
  })).reverse();
  return (
    <CommitTrail
      branches={["main", "seat-picker"]} branch={branch} onBranchChange={setBranch} commits={branch === "main" ? [...live, ...mainline] : branchCommits} hasMore
      defaultExpanded={["9be20f11"]} refs={{ "proration.ts": "src/billing/proration.ts", "queue.ts": "src/webhooks/queue.ts", "invoice-pdf": "2 commits, merged by Tomás Reyes" }}
    />
  );
}

const useSteps: (UseStep & { x: number; y: number; click?: boolean })[] = [
  { id: "open", label: "Open the booking page", detail: "stay.example/book", kind: "open", x: 50, y: 60 },
  { id: "name", label: "Type the guest's name", detail: "Mara Lind", kind: "type", x: 26, y: 35, click: true },
  { id: "room", label: "Pick a quiet room", detail: "Courtyard, second floor", kind: "select", x: 30, y: 59, click: true },
  { id: "late", label: "Ask for a late arrival", kind: "click", x: 74, y: 59, click: true },
  { id: "book", label: "Book the room", kind: "click", x: 86, y: 84, click: true },
];

function Browser() {
  const [at, setAt] = useState(1);
  const [you, setYou] = useState(false);
  useEffect(() => {
    if (you) return;
    const t = setTimeout(() => setAt(at >= useSteps.length ? 0 : at + 1), at >= useSteps.length ? 4000 : 2400);
    return () => clearTimeout(t);
  }, [at, you]);
  const spot = useSteps[Math.min(at, useSteps.length - 1)];
  const field = (top: number, left: number, width: number, on = false) => ({
    position: "absolute", top: `${top}%`, left: `${left}%`, width: `${width}%`, height: "19%", border: `1px solid ${on ? "#171717" : "#dcdcdc"}`, borderRadius: 6, padding: "0 10px", display: "flex", alignItems: "center", whiteSpace: "nowrap", overflow: "hidden",
  }) as const;
  const hint = (text: string) => <span style={{ color: "#666" }}>{text}</span>;
  return (
    <ComputerUse
      agent={{ id: "browser", name: "Booking agent" }} model={{ name: "Opus 5.6" }} url="stay.example/book" steps={useSteps} current={at}
      cursor={{ x: spot.x, y: spot.y, click: spot.click ? at + 1 : 0 }} control={you ? "you" : "agent"} onTakeOver={() => setYou(true)} onHandBack={() => setYou(false)}
    >
      <div style={{ position: "absolute", inset: 0, background: "#fff", color: "#171717", fontSize: 13 }}>
        <b style={{ position: "absolute", top: "8%", left: "8%", fontSize: 17 }}>Book a room</b>
        <div style={field(25, 8, 84)}>{at > 1 ? "Mara Lind" : hint("Guest name")}</div>
        <div style={field(49, 8, 41)}>{at > 2 ? "Courtyard room" : hint("Choose a room")}</div>
        <div style={field(49, 51, 41, at > 3)}>{at > 3 ? "Arrives late" : hint("Late arrival")}</div>
        <div style={{ ...field(74, 72, 20), justifyContent: "center", background: "#171717", color: "#fff" }}>{at > 4 ? "Booked" : "Book"}</div>
      </div>
    </ComputerUse>
  );
}

const Prose = () => (
  <InlineDiff
    label="Suggested by the writing agent: make it shorter"
    original="Thank you so much for getting in touch with us about your order. We are sorry to hear that the lamp arrived with a crack in the shade. A replacement is going to be sent out to you tomorrow, and you do not need to return the broken one."
    suggested="Thank you for writing about your order. We are sorry the lamp arrived with a cracked shade. We will send a replacement tomorrow, and you can keep the broken one."
  />
);

const repo: [string, number][] = [
  ["src/lib/auth.ts", 320], ["src/lib/session.ts", 240], ["src/lib/db.ts", 180], ["src/lib/mail.ts", 90],
  ["src/components/LoginForm.tsx", 210], ["src/components/Header.tsx", 150], ["src/components/UserMenu.tsx", 120], ["src/components/Table.tsx", 340],
  ["src/app/layout.tsx", 80], ["src/app/account/page.tsx", 190], ["src/app/api/token.ts", 130], ["tests/auth.test.ts", 230], ["tests/session.test.ts", 160], ["package.json", 60], ["README.md", 110],
];
const routes: Record<string, [string, "edit" | "read"][]> = {
  auth: [["src/lib/session.ts", "edit"], ["src/app/api/token.ts", "edit"], ["src/lib/session.ts", "edit"], ["src/lib/auth.ts", "edit"]],
  ui: [["src/components/LoginForm.tsx", "edit"], ["src/components/UserMenu.tsx", "edit"], ["src/lib/session.ts", "edit"], ["src/components/Header.tsx", "edit"]],
  tests: [["src/lib/session.ts", "read"], ["tests/session.test.ts", "edit"], ["tests/auth.test.ts", "edit"], ["tests/auth.test.ts", "edit"]],
};

function Repo() {
  const [tick, setTick] = useState(1);
  useEffect(() => { const t = setInterval(() => setTick((n) => n + 1), 3000); return () => clearInterval(t); }, []);
  const now = tick % 4;
  const files: RepoFile[] = repo.map(([path, lines]) => ({
    path, lines,
    edits: Object.entries(routes).flatMap(([agent, stops], k) => stops.slice(0, now).filter(([p, does]) => p === path && does === "edit").map(() => ({ agent, added: 12 + (lines % 37) + k * 9, removed: 4 + (lines % 11) }))),
  }));
  const agents: RepoAgent[] = [["auth", "Auth agent"], ["ui", "Interface agent"], ["tests", "Test agent"]].map(([id, name]) => ({ id, name, file: routes[id][now][0], action: routes[id][now][1] }));
  return <RepoMap title="acme/web" branch="feat/token-refresh" files={files} agents={agents} />;
}

const attempts: RewindBranch[] = [
  {
    id: "one", name: "Attempt 1", base: 9000, result: { ok: false, label: "12 tests fail" }, checkpoints: [{ id: "read", at: 7, label: "Schema read" }, { id: "written", at: 17, label: "Migration written" }],
    tasks: [{ id: "a", label: "Read schema", start: 0, end: 7, tokens: 18_000 }, { id: "b", label: "Write migration", start: 7, end: 17, tokens: 14_000 }, { id: "c", label: "Drop old table", start: 17, end: 26, failed: true, tokens: 22_000 }],
  },
  {
    id: "two", name: "Attempt 2", parent: "one", checkpoint: "written", result: { ok: false, label: "Copy timed out" },
    tasks: [{ id: "d", label: "Copy all rows", start: 17, end: 29, failed: true, tokens: 31_000 }],
  },
  {
    id: "three", name: "Attempt 3", parent: "one", checkpoint: "written", result: { ok: true, label: "All tests pass" },
    tasks: [{ id: "e", label: "Copy in batches", start: 17, end: 27, tokens: 12_000 }, { id: "f", label: "Run tests", start: 27, end: 34, tool: "vitest", tokens: 9000 }],
  },
];
const Rewinds = () => <RewindBranches title="Migrate billing tables" branches={attempts} />;

// A month of calls from a fixed seed, with one bad stretch four hours long today
const lensEnd = Date.UTC(2026, 11, 14, 18);
const lensCalls: ToolCall[] = (() => {
  let seed = 7;
  const random = () => (seed = (seed * 16_807) % 2_147_483_647) / 2_147_483_647;
  const tools = ["slack.post", "crm.lookup", "search_docs", "send_email"];
  return Array.from({ length: 1500 }, (_, i): ToolCall => {
    const t = lensEnd - (i < 260 ? random() * 24 : random() * 720) * 3_600_000;
    const bad = t > lensEnd - 9 * 3_600_000 && t < lensEnd - 6 * 3_600_000;
    const luck = random();
    return {
      t, tool: bad && luck < 0.7 ? "slack.post" : tools[Math.floor(random() * 4)], ms: 90 + random() ** 3 * 320 + (bad ? 300 + random() * 1300 : 0),
      outcome: luck < (bad ? 0.3 : 0.012) ? "error" : luck > 0.985 ? "denied" : undefined,
    };
  });
})();
const lensNotes = [{ from: lensEnd - 9 * 3_600_000, to: lensEnd - 6 * 3_600_000, text: "Slack limited our requests from 09:00 to 12:00. Every post went through on a retry." }];
const lensIntro = { from: lensEnd - 9.3 * 3_600_000, to: lensEnd - 5.8 * 3_600_000 };
const Lens = () => <ToolCallLens subtitle="Support agent" agent="Support agent" calls={lensCalls} notes={lensNotes} intro={lensIntro} end={lensEnd} previousP95={302} slowAfter={400} timeZone="UTC" />;

const benchSteps: WorkbenchStep[] = [
  { id: "ask", text: "Reading Ryan's request", at: "user" },
  { id: "file", text: "Reading the offsite budget", at: "files" },
  { id: "cal", text: "Checking everyone's calendar in May", at: "calendar" },
  { id: "maps", text: "Comparing train times to four towns", at: "maps" },
  { id: "mail", text: "Asking two hotels for a price", at: "mail" },
];
function Workbench() {
  const [at, setAt] = useState(1);
  const done = at >= benchSteps.length;
  useEffect(() => { const t = setTimeout(() => setAt(done ? 0 : at + 1), done ? 4500 : 3000); return () => clearTimeout(t); }, [at, done]);
  const past = (i: number) => at > i;
  return (
    <AgentWorkbench
      title="Offsite planning" done={done} reading={at === 1 ? "budget" : undefined}
      user={{ name: "Ryan Brooks", message: "Find a town for a two-day offsite in May. Everyone should get there by train in under three hours." }}
      agent={{ id: "planner", name: "Planner", subtitle: "Works in the team's account", details: [{ label: "Model", value: "Opus 5.6" }, { label: "Can spend", value: "Nothing without a yes" }] }}
      files={[
        { id: "budget", name: "offsite-budget.xlsx", meta: "48 KB", details: [{ label: "Last changed", value: "Yesterday" }] }, { id: "people", name: "people.csv", meta: "3 KB" }, { id: "last", name: "last-year-notes.md", meta: "9 KB" },
      ]}
      tools={[
        { id: "calendar", name: "Calendar", scope: "Read, whole team", last: past(2) ? "Found 6 free weeks" : "Moved a stand-up", when: past(2) ? "now" : "1d ago" },
        { id: "maps", name: "Train times", scope: "Search", ...(past(3) && { last: "Three towns fit", when: "now" }) },
        { id: "mail", name: "Mail", scope: "Read and send, planner@acme.co", last: past(4) ? "Wrote to two hotels" : "Sent the weekly digest", when: past(4) ? "now" : "2h ago" },
      ]}
      steps={benchSteps.slice(0, at + 1).map((s, i) => ({ ...s, running: i === at }))}
    />
  );
}

// A small drawing of the street: kerb, bike lane, parked cars
const street = `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 200"><path fill="#dfe5ea" d="M0 0h300v200H0z"/><path fill="#c3ccd4" d="M0 0h95l20 90L0 130zM205 0h95v130l-115-40z"/><path fill="#8f999f" d="M115 90h70l115 110H0z"/><path fill="#5d8f7b" d="M168 90h17l115 100v10h-62z"/><path stroke="#fff" stroke-width="4" stroke-dasharray="14 12" d="M143 92 96 200"/><path fill="#e9edf0" d="M20 40h20v24H20zM52 34h18v24H52zM232 34h18v24h-18zM264 40h18v24h-18z"/></svg>`)}`;
const brief: DocBlock[] = [
  { id: "title", kind: "title", text: "Bike lanes on Harbour Street" },
  { id: "photo", kind: "image", width: 0.34, ratio: 1.5, float: "right", src: street, alt: "Harbour Street", text: "Harbour Street, looking north" },
  { id: "why", text: "Last year 38 people were hurt on this street, more than on any other in the city. Most crashes happen where parked cars open their doors into the lane." },
  { id: "plan", kind: "heading", text: "The plan" },
  { id: "one", kind: "item", text: "Move parking to the east side" },
  { id: "two", kind: "item", text: "Raise the lane by 10 cm" },
  { id: "cost", text: "The work takes six weeks and costs about 400,000." },
];
const addition = " and keep it clear of snow";

function Cursors() {
  const [doc, setDoc] = useState<{ blocks: DocBlock[]; suggestions: DocSuggestion[] }>({ blocks: brief, suggestions: [{ id: "s1", agent: "facts", block: "why", at: 10, remove: "38", insert: "41", note: "The police report counts 41." }] });
  const [comments, setComments] = useState<DocComment[]>([{ id: "k", agent: "facts", block: "cost", x: 1, y: -26, text: "Does this include moving the bus stop?" }]);
  const [tick, setTick] = useState(0);
  const typed = Math.max(0, Math.min(addition.length, tick - 14));
  useEffect(() => {
    if (tick > 78) return;
    const t = setTimeout(() => setTick(tick + 1), typed > 0 && typed < addition.length ? 70 : 180);
    return () => clearTimeout(t);
  }, [tick, typed]);
  // The writer types its suggestion letter by letter
  useEffect(() => {
    if (!typed) return;
    setDoc((d) => {
      const s: DocSuggestion = { id: "s2", agent: "writer", block: "two", at: brief.find((b) => b.id === "two")!.text!.length, insert: addition.slice(0, typed), note: "The council asked for this in March." };
      if (typed > 1 && !d.suggestions.some((o) => o.id === "s2")) return d;
      return { ...d, suggestions: [...d.suggestions.filter((o) => o.id !== "s2"), s] };
    });
  }, [typed]);
  const live = doc.suggestions.some((s) => s.id === "s2");
  const picture = tick > 58;
  const cursors: Record<string, AgentCursor> = {
    writer: tick < 6 ? { block: "title", at: 10, doing: "Reading" } : live ? { block: "two", in: "s2", at: typed, doing: "Adding detail", typing: typed < addition.length } : { block: "two", at: 23, doing: "Reading" },
    facts: tick < 10 ? { block: "why", at: 13, doing: "Checking numbers" } : tick < 50 ? { block: "why", at: 79, select: 72, doing: "Looking for a source" } : { block: "photo", point: "bottom-left", select: 1, doing: "Resizing" },
  };
  const blocks = doc.blocks.map((b) => (b.id === "photo" && picture ? { ...b, width: 0.44 } : b.id === "photo" && tick < 8 ? { ...b, loading: true } : b));
  return (
    <AgentCursors
      title="Council brief" agents={[{ id: "writer", name: "Writer", cost: 0.12 }, { id: "facts", name: "Fact checker", cost: 0.07 }]} blocks={blocks} suggestions={doc.suggestions} cursors={cursors} comments={comments}
      onAccept={(s) => setDoc((d) => acceptSuggestion(d.blocks, d.suggestions, s.id))} onReject={(s) => setDoc((d) => ({ ...d, suggestions: d.suggestions.filter((o) => o.id !== s.id) }))}
      onAcceptAll={() => setDoc((d) => d.suggestions.reduce((all, s) => acceptSuggestion(all.blocks, all.suggestions, s.id), d))}
      onResolveComment={(c) => setComments((l) => l.filter((o) => o.id !== c.id))}
    />
  );
}

function Finder() {
  const [part, setPart] = useState(0.2);
  useEffect(() => { if (part >= 1) return; const t = setTimeout(() => setPart((p) => Math.min(1, p + 0.1)), 1600); return () => clearTimeout(t); }, [part]);
  const run: FinderAgent[] = [
    {
      id: "scout", name: "Site scout", status: part < 1 ? "running" : "done", progress: part, model: "Opus 5.6", task: "Find three warehouses near the port", tokens: 48_210, cost: 1.42, updated: "Now",
      children: [
        { id: "maps", name: "Map reader", status: "done", model: "Haiku 5.5", tokens: 9400, cost: 0.04, updated: "09:12", files: [{ id: "m1", name: "routes.json", tool: "maps.route", size: "18 KB", duration: "1.2s", request: '{ "from": "Pier 4", "limit": 3 }', response: '{ "routes": [\n  { "km": 2.1, "minutes": 7 },\n  { "km": 3.8, "minutes": 11 }\n] }' }] },
        { id: "rents", name: "Rent checker", status: "running", model: "Sonnet 5.6", tokens: 12_800, cost: 0.11, updated: "Now" },
      ],
      files: [
        { id: "s1", name: "listings.json", tool: "web_search", size: "42 KB", duration: "2.8s", updated: "09:04", request: '{ "q": "warehouse to let, port" }', response: '{ "results": 31 }' },
        { id: "s2", name: "city-permits.log", tool: "fetch_page", size: "1 KB", duration: "30s", updated: "09:07", failed: true, request: "GET /permits?zone=port", response: "504 Gateway timeout" },
        { id: "s3", name: "shortlist.md", tool: "write_file", size: "3 KB", duration: "0.1s", updated: "09:15", detail: "Three sites with rent, size and distance.", response: "# Shortlist\n1. Pier 4, 900 m2\n2. Dock Road, 1,100 m2\n3. Mill Lane, 840 m2" },
      ],
    },
    { id: "legal", name: "Lease reader", status: "waiting", model: "Opus 5.6", task: "Compare the three leases", tokens: 6100, cost: 0.2, files: [{ id: "l1", name: "lease-pier-4.pdf", tool: "read_file", size: "310 KB", duration: "0.9s", response: "24 pages read" }] },
    { id: "money", name: "Cost modeller", status: "failed", model: "Sonnet 5.6", task: "Five-year cost of each site", tokens: 3300, cost: 0.05, files: [{ id: "c1", name: "rates.csv", tool: "query_db", size: "2 KB", failed: true, request: "select * from rates", response: "permission denied" }] },
    { id: "report", name: "Report writer", status: "idle", model: "Sonnet 5.6", task: "Write it up for the board" },
  ];
  return <AgentFinder title="Warehouse search" subtitle="Started today, 08:52" agents={run} />;
}

export const demos: Demo[] = [
  { slug: "agent-checkpoints", name: "Agent Checkpoints", about: "Rewind to any saved point. A new attempt starts there and the old one stays, in gray.", Demo: Checkpoints },
  { slug: "agent-cursors", name: "Agent Cursors", about: "Agents in a document like people in a shared editor. Their edits wait for your yes.", Demo: Cursors },
  { slug: "agent-finder", name: "Agent Finder", about: "Every agent a folder, every tool call a document. Drag, open or right-click them.", Demo: Finder },
  { slug: "agent-workbench", name: "Agent Workbench", about: "Who asked, what the agent was given, and the tool it is using right now.", Demo: Workbench },
  { slug: "agent-trail", name: "Agent Trail", about: "The steps of one task, with what the agent is doing inside the current one.", Demo: Trail },
  { slug: "commit-trail", name: "Commit Trail", about: "One line per commit. Open one for who and what, or unfold a merge.", Demo: Commits },
  { slug: "computer-use", name: "Computer Use", about: "Watch an agent work in a browser, and take over when you want.", Demo: Browser },
  { slug: "inline-diff", name: "Inline Diff", about: "Take or leave each suggested edit where it stands, with Y and N.", Demo: Prose },
  { slug: "repo-map", name: "Repo Map", about: "Every file as large as its lines, with the agents working on it.", Demo: Repo },
  { slug: "rewind-branches", name: "Rewind Branches", about: "A run that failed, went back to a checkpoint and tried again.", Demo: Rewinds },
  { slug: "tool-call-lens", name: "Tool Call Lens", about: "Every tool call over time. Drag across a stretch to ask what happened.", Demo: Lens },
];
