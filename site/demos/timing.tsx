import type { Demo } from "../groups";
import { useEffect, useRef, useState } from "react";
import { AgentFlameGraph, type FlameNode } from "../../components/agent-flame-graph";
import { AgentLanes, type LaneAgent, type LaneTask } from "../../components/agent-lanes";
import { AgentSwimlaneCard, type LaneStep } from "../../components/agent-swimlane-card";
import { AgentTimeSplit } from "../../components/agent-time-split";
import { AgentTiming, type TimingHandoff, type TimingParticipant, type TimingSegment } from "../../components/agent-timing";
import { CostWaterfall, type CostStep } from "../../components/cost-waterfall";
import { CriticalPath, type CriticalLane, type CriticalSpan } from "../../components/critical-path";
import { DiffTimeline, type DiffEdit } from "../../components/diff-timeline";
import { HandoffSwimlanes, type SwimLane, type SwimStatus, type SwimTask } from "../../components/handoff-swimlanes";
import { LatencyRange, type LatencyPoint } from "../../components/latency-range";
import { PlanVsActual, type PlanStep } from "../../components/plan-vs-actual";
import { WorkflowRunTimeline, type WorkflowRun } from "../../components/workflow-run-timeline";

const boot = Date.now();
const ago = (minutes: number) => boot - minutes * 60_000;

/** Counts up from `from` to `to`, `rate` a second, while the box is on screen. Rests at the end, then starts over unless `once`. */
function useSeconds(from: number, to: number, rate = 1, once = false) {
  const box = useRef<HTMLDivElement>(null);
  const [ticks, setTicks] = useState(0);
  const steps = Math.ceil(((to - from) / rate) * 10);
  useEffect(() => {
    if (!box.current || typeof IntersectionObserver === "undefined") return;
    let timer: ReturnType<typeof setInterval> | undefined;
    const watch = new IntersectionObserver(([entry]) => {
      clearInterval(timer);
      if (entry.isIntersecting) timer = setInterval(() => setTicks((n) => (n > steps + 80 ? (once ? n : 0) : n + 1)), 100);
    }, { threshold: 0.2 });
    watch.observe(box.current);
    return () => { clearInterval(timer); watch.disconnect(); };
  }, [steps, once]);
  return [Math.min(to, from + (ticks / 10) * rate), box] as const;
}

const desk: LaneAgent[] = [
  { id: "triage", name: "Triage", model: "Haiku 5.5" },
  { id: "billing", name: "Billing", model: "Sonnet 5.6" },
  { id: "refunds", name: "Refunds", model: "Opus 5.6" },
  { id: "docs", name: "Help articles", model: "Sonnet 5.6" },
];
const deskTasks: LaneTask[] = [
  { id: "sort", agentId: "triage", title: "Sort 64 new tickets", status: "done", start: ago(29), end: ago(20.5), handoffTo: "charge", summary: ["41 answered from the help centre", "9 sent to Billing"] },
  { id: "spam", agentId: "triage", title: "Clear spam", status: "done", start: ago(17), end: ago(16.4) },
    { id: "charge", agentId: "billing", title: "Trace double charges", status: "done", start: ago(20), end: ago(9), handoffTo: "refund", summary: ["7 of 9 customers were charged twice", "Cause: a retry after a slow bank reply"] },
  { id: "invoice", agentId: "billing", title: "Resend March invoices", status: "failed", start: ago(8), end: ago(5.5), summary: "The mail server refused 3 addresses." },
  { id: "refund", agentId: "refunds", title: "Refund 7 customers", status: "waiting", start: ago(8.4), ask: "Pay back $412 to seven customers who were charged twice?" },
  { id: "article", agentId: "docs", title: "Explain bank retries", status: "done", start: ago(27), end: ago(12), summary: ["Draft saved for review"] },
];
/** Twelve seconds of work pass every second. */
function Lanes() {
  const [refund, setRefund] = useState<LaneTask["status"]>("waiting");
  const [passed, box] = useSeconds(0, 5, 0.2);
  const now = boot + passed * 60_000;
  const sorted = passed >= 1;
  const tasks: LaneTask[] = [
    ...deskTasks.map((task) => (task.id === "refund" ? { ...task, status: refund, end: refund === "failed" ? boot : undefined } : task)),
    { id: "late", agentId: "triage", title: "Sort late tickets", status: sorted ? "done" : "running", start: ago(5), end: sorted ? boot + 60_000 : undefined, handoffTo: "reply" },
    ...(sorted ? [{ id: "reply", agentId: "billing", title: "Answer 6 late payers", status: "running" as const, start: boot + 72_000 }] : []),
  ];
  return <div ref={box}><AgentLanes title="Support desk" agents={desk} tasks={tasks} now={now} onApprove={() => setRefund("running")} onReject={() => setRefund("failed")} onOpen={() => {}} /></div>;
}

const cartCrew: TimingParticipant[] = [
  { id: "you", name: "You", kind: "person" }, { id: "lead", name: "Lead" }, { id: "coder", name: "Coder" }, { id: "tester", name: "Tester" },
];
const cartSteps: TimingSegment[] = [
  { who: "lead", state: "thinking", start: 0.6, end: 5, label: "Plan the fix" },
  { who: "lead", state: "tool", start: 5, end: 9.5, label: "search_code" },
  { who: "coder", state: "thinking", start: 10.4, end: 15, label: "Read cart.ts" },
  { who: "coder", state: "tool", start: 15, end: 24, label: "edit_file" },
  { who: "tester", state: "tool", start: 25, end: 33.5, label: "run_tests" },
  { who: "tester", state: "thinking", start: 33.5, end: 34.2, label: "Check result" },
  { who: "lead", state: "thinking", start: 35, end: 38, label: "Sum up" },
  { who: "lead", state: "waiting", start: 38, label: "Waiting on you" },
];
const cartHandoffs: TimingHandoff[] = [
  { from: "you", to: "lead", at: 0.4, label: "Fix the cart total" }, { from: "lead", to: "coder", at: 9.9, label: "Rounding in cart.ts" },
  { from: "coder", to: "tester", at: 24.5, label: "Patch ready" }, { from: "tester", to: "lead", at: 34.6, label: "All 48 pass" },
];
function Timing() {
  const [now, box] = useSeconds(20, 46, 1.5);
  return <div ref={box}><AgentTiming title="Fix the cart total" participants={cartCrew} segments={cartSteps} handoffs={cartHandoffs} now={now} duration={50} /></div>;
}

const h = 3_600_000;
const Split = () => (
  <AgentTimeSplit
    title="Research agent this week" live
    slices={[
      { id: "work", label: "Thinking", ms: 14.4 * h }, { id: "tools", label: "Tool calls", ms: 9.7 * h },
      { id: "wait", label: "Waiting on you", ms: 6.2 * h }, { id: "idle", label: "Idle", ms: 8.5 * h, color: "var(--c0)" },
    ]}
  />
);

const upgrade: FlameNode = {
  id: "lead", name: "Orchestrator", kind: "agent", start: 0, end: 134_000,
  children: [
    { id: "plan", name: "Opus 5.6", kind: "llm", model: "Opus 5.6", start: 500, end: 14_000, tokens: 21_400, cost: 0.24, detail: "Split the upgrade into three jobs" },
    {
      id: "scout", name: "Scout", kind: "agent", start: 15_000, end: 50_000,
      children: [
        { id: "s1", name: "Haiku 5.5", kind: "llm", model: "Haiku 5.5", start: 15_500, end: 38_000, tokens: 64_000, cost: 0.09, detail: "Find every use of the old router", children: [
          { id: "s1a", name: "search_code", kind: "tool", start: 17_000, end: 23_000, detail: "useRouter" },
          { id: "s1b", name: "read_file", kind: "tool", start: 24_000, end: 36_500, detail: "31 files" },
        ] },
        { id: "s2", name: "Haiku 5.5", kind: "llm", model: "Haiku 5.5", start: 38_500, end: 49_500, tokens: 18_000, cost: 0.03, detail: "Write the list of changes" },
      ],
    },
    {
      id: "coder", name: "Coder", kind: "agent", start: 52_000, end: 122_000,
      children: [
        { id: "c1", name: "Sonnet 5.6", kind: "llm", model: "Sonnet 5.6", start: 52_500, end: 88_000, tokens: 92_000, cost: 0.71, detail: "Rewrite the routes", children: [
          { id: "c1a", name: "edit_file", kind: "tool", start: 58_000, end: 84_000, detail: "31 files" },
        ] },
        { id: "c2", name: "run_tests", kind: "tool", status: "failed", start: 89_000, end: 103_000, error: "3 of 212 tests failed: redirects lose their query string." },
        { id: "c3", name: "Sonnet 5.6", kind: "llm", model: "Sonnet 5.6", start: 104_000, end: 121_500, tokens: 26_000, cost: 0.19, detail: "Keep the query string on redirects" },
      ],
    },
    {
      id: "writer", name: "Changelog writer", kind: "agent", start: 60_000, end: 97_000,
      children: [{ id: "w1", name: "Sonnet 5.6", kind: "llm", model: "Sonnet 5.6", start: 61_000, end: 96_000, tokens: 15_000, cost: 0.08, detail: "Upgrade notes for customers" }],
    },
    { id: "sum", name: "Opus 5.6", kind: "llm", model: "Opus 5.6", start: 123_000, end: 133_000, tokens: 9_800, cost: 0.11, detail: "Open the pull request" },
  ],
};
/** The run as it stood `now` ms in. */
const upTo = (n: FlameNode, now: number): FlameNode => ({
  ...n,
  ...((n.end ?? 0) > now && { end: undefined, status: "running", error: undefined, tokens: n.tokens && Math.round((n.tokens * (now - n.start)) / (n.end! - n.start)), cost: n.cost && (n.cost * (now - n.start)) / (n.end! - n.start) }),
  children: n.children?.filter((c) => c.start <= now).map((c) => upTo(c, now)),
});
function Flame() {
  const [root, setRoot] = useState(upgrade);
  const [s, box] = useSeconds(78, 134, 4);
  const now = s * 1000;
  const pass = (n: FlameNode, id: string): FlameNode => (n.id === id ? { ...n, status: "done", error: undefined, detail: "All 212 tests pass" } : { ...n, children: n.children?.map((c) => pass(c, id)) });
  return <div ref={box}><AgentFlameGraph title="Upgrade the router" root={upTo(root, now)} now={now} onRetry={(b) => setRoot((r) => pass(r, b.id))} /></div>;
}

const market: CostStep[] = [
  { id: "outline", name: "Outline the report", kind: "llm", status: "done", model: "Opus 5.6", tokensIn: 4120, tokensOut: 960, cost: 0.045, duration: 6200, input: "Write a two-page report on battery recycling in Spain.", output: "1. Who collects\n2. Who recycles\n3. What the new law asks for" },
  { id: "field", name: "Researcher", kind: "agent", status: "done", duration: 48_000, children: [
    { id: "q1", name: "web_search", kind: "tool", status: "done", detail: "battery law 2027", cost: 0.01, duration: 1300 },
    { id: "q2", name: "Read 18 sources", kind: "llm", status: "done", model: "Sonnet 5.6", tokensIn: 88_000, tokensOut: 3100, cost: 0.31, duration: 31_000, output: "Four recyclers handle most of the volume." },
    { id: "q3", name: "fetch_page", kind: "tool", status: "failed", detail: "registry.es", cost: 0.002, duration: 9000, error: "The page asked for a login." },
  ] },
  { id: "draft", name: "Write the draft", kind: "llm", status: "done", model: "Opus 5.6", tokensIn: 21_000, tokensOut: 5200, cost: 0.235, duration: 52_000 },
  { id: "cache", name: "Cache credit", kind: "tool", status: "done", detail: "Reused prompt", cost: -0.06 },
  { id: "check", name: "Check the numbers", kind: "llm", status: "running", model: "Sonnet 5.6", tokensIn: 52_000, tokensOut: 4100, cost: 0.36, duration: 24_000 },
];
/** Steps come in one by one, each one's cost climbing while it runs. */
function Cost() {
  const [passed, box] = useSeconds(0, 15, 1, true);
  const s = Math.floor(passed * 2) / 2;
  const at = [0, 0, 0, 6.5, 8];
  const until = [0, 0, 6.5, 8, 14];
  const steps = market.filter((_, i) => at[i] <= s).map((step, i): CostStep => {
    if (s >= until[i]) return { ...step, status: "done" };
    const part = (s - at[i] + 0.5) / (until[i] - at[i] + 0.5);
    const some = (n?: number) => n && Math.round(n * part);
    return { ...step, status: "running", cost: step.cost && step.cost * part, tokensIn: some(step.tokensIn), tokensOut: some(step.tokensOut), duration: some(step.duration) };
  });
  return <div ref={box}><CostWaterfall steps={steps} task="Report on battery recycling" /></div>;
}

const releaseLanes: CriticalLane[] = [
  { id: "planner", name: "Planner", model: "Opus 5.6" }, { id: "coder", name: "Coder", model: "Sonnet 5.6" },
  { id: "words", name: "Translator", model: "Haiku 5.5" }, { id: "tests", name: "Test runner" },
];
const releaseSpans: CriticalSpan[] = [
  { id: "plan", name: "Plan", lane: "planner", kind: "llm", start: 0, duration: 9200, detail: "Which strings changed since 3.1" },
  { id: "strings", name: "Collect strings", lane: "coder", kind: "tool", start: 9600, duration: 7400, deps: ["plan"] },
  { id: "translate", name: "Translate to 6 languages", lane: "words", kind: "llm", start: 17_400, duration: 22_000, deps: ["strings"] },
  { id: "layout", name: "Fix long labels", lane: "coder", kind: "llm", start: 17_600, duration: 14_500, deps: ["strings"] },
  { id: "shots", name: "Screenshots", lane: "tests", kind: "tool", start: 40_000, duration: 16_000, deps: ["translate", "layout"] },
  { id: "notes", name: "Release notes", lane: "planner", kind: "llm", start: 33_000, duration: 11_000, deps: ["layout"] },
  { id: "ship", name: "Ship", lane: "planner", kind: "agent", start: 56_500, duration: 5000, deps: ["shots", "notes"] },
];
const Critical = () => <CriticalPath title="Ship the translated app" lanes={releaseLanes} spans={releaseSpans} step={1000} />;

const answers: LatencyPoint[] = [
  [0, 820, 1650, 96], [1, 790, 1500, 71], [2, 760, 1420, 52], [3, 800, 1600, 48], [4, 780, 1550, 55], [5, 840, 1700, 83], [6, 900, 1900, 140],
  [7, 980, 2150, 260], [8, 1150, 2700, 410], [9, 1240, 3050, 520], [10, 1180, 2800, 498], [11, 1090, 2350, 455], [12, 1010, 2200, 390],
  [13, 1060, 2380, 402], [14, 1290, 7900, 436], [15, 1120, 2450, 447], [16, 1050, 2280, 418], [17, 960, 2050, 351],
  [18, 1010, 2310, 330], [19, 1340, 3600, 344], [20, 1700, 4900, 371], [21, 1420, 3900, 322], [22, 1100, 2600, 214], [23, 880, 1900, 130],
].map(([h, p50, p95, runs]) => ({ label: String(h).padStart(2, "0"), p50, p95, runs }));
/** A new hour every two seconds, 16 at a time. */
function Latency() {
  const [reached, box] = useSeconds(18, answers.length + 0.9, 0.5);
  const hours = Math.floor(reached);
  return <div ref={box}><LatencyRange title="Checkout assistant" points={answers.slice(hours - 16, hours)} target={2500} /></div>;
}

const DAY = 86_400_000;
const midnight = new Date(boot).setHours(0, 0, 0, 0);
const early = midnight - DAY;
const t = (days: number, hours: number) => early + days * DAY + hours * h;
const leads: WorkflowRun[] = [
  { id: "r1", label: "Vela Freight", subject: "Asked for a demo, 120 seats", phases: [
    { id: "1", kind: "trigger", title: "Form sent", start: t(0, 8.2), end: t(0, 8.4) }, { id: "2", kind: "lookup", title: "Looked up the company", start: t(0, 8.4), end: t(0, 9.4), note: "Logistics, 340 people" },
    { id: "3", kind: "agent", title: "Wrote an intro email", start: t(0, 9.4), end: t(0, 11.5) }, { id: "4", kind: "approval", title: "Approved by Ana", start: t(0, 11.5), end: t(0, 15) },
    { id: "5", kind: "action", title: "Sent the email", start: t(0, 15), end: t(0, 15.6) }, { id: "6", kind: "wait", title: "Waiting for a reply", start: t(0, 15.6) },
  ], until: t(2, 15) },
  { id: "r2", label: "Olmo Studio", subject: "Asked about pricing", phases: [
    { id: "1", kind: "trigger", title: "Form sent", start: t(0, 13), end: t(0, 13.2) }, { id: "2", kind: "lookup", title: "Looked up the company", start: t(0, 13.2), end: t(0, 14) },
    { id: "3", kind: "agent", title: "Wrote an intro email", start: t(0, 14), end: t(0, 16.5) }, { id: "4", kind: "approval", title: "Approve the email", start: t(0, 16.5), status: "waiting", note: "Offers a 10% discount" },
  ] },
  { id: "r3", label: "Norte Labs", subject: "Asked for a demo, 15 seats", phases: [
    { id: "1", kind: "trigger", title: "Form sent", start: t(0, 5), end: t(0, 5.2) }, { id: "2", kind: "lookup", title: "Looked up the company", start: t(0, 5.2), end: t(0, 7), status: "failed", note: "The domain has no website" },
  ] },
  { id: "r4", label: "Casa Lumen", subject: "Asked for a demo, 60 seats", phases: [
    { id: "1", kind: "trigger", title: "Form sent", start: t(0, 1), end: t(0, 1.2) }, { id: "2", kind: "agent", title: "Wrote an intro email", start: t(0, 1.2), end: t(0, 4) },
    { id: "3", kind: "action", title: "Sent the email", start: t(0, 4), end: t(0, 4.5) }, { id: "4", kind: "wait", title: "Waited for a reply", start: t(0, 4.5), end: t(0, 20) }, { id: "5", kind: "record", title: "Booked a call in the CRM", start: t(0, 20), end: t(0, 21) },
  ] },
  { id: "r5", label: "Weekly follow-ups", subject: "9 leads", scheduled: true, phases: [{ id: "1", kind: "agent", title: "Write follow-ups", start: t(2, 9), end: t(2, 13) }] },
];
function Workflow() {
  const [shift, setShift] = useState(0);
  const [hours, box] = useSeconds(10, 22, 0.8);
  const booking: WorkflowRun = { id: "r6", label: "Rio Cargo", subject: "Asked for a demo, 45 seats", phases: [
    { id: "1", kind: "trigger", title: "Form sent", start: t(1, 6), end: t(1, 6.3) }, { id: "2", kind: "lookup", title: "Looked up the company", start: t(1, 6.3), end: t(1, 8) },
    { id: "3", kind: "agent", title: "Writing an intro email", start: t(1, 8), end: hours > 15 ? t(1, 15) : undefined },
    ...(hours > 15 ? [{ id: "4", kind: "approval" as const, title: "Approve the email", start: t(1, 15), status: "waiting" as const }] : []),
  ] };
  return <div ref={box}><WorkflowRunTimeline now={t(1, hours)} title="New demo requests" runs={[...leads.slice(0, 2), booking, ...leads.slice(2)]} from={early + shift * DAY} to={early + (3 + shift) * DAY} labels={{ record: "CRM" }} onShift={(dir) => setShift((s) => s + dir)} onOpen={() => {}} /></div>;
}

const edits: DiffEdit[] = [
  { at: 14, file: "src/search/index.ts", added: 38, removed: 0, diff: ["+ export function rank(hits: Hit[], query: string) {", "+   return hits", "+     .map((hit) => ({ ...hit, score: score(hit, query) }))", "+     .sort((a, b) => b.score - a.score);", "+ }"] },
  { at: 31, file: "src/search/score.ts", added: 61, removed: 0, diff: ["+ const TITLE = 3;", "+ const BODY = 1;", "+ export const score = (hit: Hit, query: string) =>", "+   TITLE * count(hit.title, query) + BODY * count(hit.body, query);"] },
  { at: 52, file: "src/pages/results.tsx", added: 22, removed: 47, diff: ["- const sorted = hits.sort(byDate);", "+ const sorted = rank(hits, query);", "  return <List items={sorted} />;"] },
  { at: 70, file: "src/lib/legacy-sort.ts", added: 0, removed: 84, diff: ["- export function byDate(a: Hit, b: Hit) {", "-   return b.date - a.date;", "- }"] },
  { at: 96, file: "src/search/score.test.ts", added: 73, removed: 0, diff: ["+ it(\"puts title matches first\", () => {", "+   const hits = rank([body, title], \"bees\");", "+   expect(hits[0]).toBe(title);", "+ });"] },
  { at: 118, file: "src/search/score.ts", added: 9, removed: 4, diff: ["- const BODY = 1;", "+ const BODY = 1.2;"] },
  { at: 139, file: "docs/search.md", added: 26, removed: 11, diff: ["+ Results are ranked by relevance, then by date."] },
];
function Diffs() {
  const [elapsed, box] = useSeconds(60, 150, 5, true);
  return <div ref={box}><DiffTimeline agent={{ id: "coder", name: "Search agent" }} context="PR 482" edits={edits} elapsed={elapsed} live={elapsed < 145} duration={180} /></div>;
}

/** The move to a new region, as it stands `now` ms into the run. */
function Move() {
  const [s, box] = useSeconds(140, 205, 3);
  const now = s * 1000;
  const steps: PlanStep[] = [
    { id: "snap", title: "Copy the database", plan: 40_000, start: 0, end: 34_000 },
    { id: "restore", title: "Restore it in Frankfurt", plan: 50_000, deps: ["snap"], start: 35_000, end: 112_000 },
    { id: "assets", title: "Copy 12,400 images", plan: 90_000, deps: ["snap"], start: 35_000, end: 121_000 },
    { id: "verify", title: "Compare row counts", plan: 45_000, deps: ["restore"], start: 113_000, end: now >= 180_000 ? 180_000 : undefined },
    { id: "switch", title: "Point traffic over", plan: 20_000, deps: ["verify", "assets"], start: now >= 181_000 ? 181_000 : undefined },
    { id: "watch", title: "Watch for errors", plan: 60_000, deps: ["switch"] },
  ];
  return <div ref={box}><PlanVsActual task="Move to a new region" steps={steps} now={now} /></div>;
}

const fixLanes: SwimLane[] = [
  { id: "you", name: "You", kind: "person", role: "On call" }, { id: "planner", name: "Planner", role: "Splits the work" },
  { id: "coder", name: "Coder", role: "Writes code" }, { id: "ci", name: "CI", kind: "tool", role: "Deploys" },
];
function Handoffs() {
  const [answer, setAnswer] = useState<"approved" | "rejected" | null>(null);
  const [fixed, setFixed] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setFixed(true), 6000);
    return () => clearTimeout(timer);
  }, []);
  const [live, setLive] = useState(false);
  useEffect(() => {
    if (answer !== "approved") return;
    const timer = setTimeout(() => setLive(true), 2500);
    return () => clearTimeout(timer);
  }, [answer]);
  const gate: SwimStatus = !fixed ? "queued" : answer === null ? "waiting" : answer === "approved" ? "done" : "failed";
  const tasks: SwimTask[] = [
    { id: "start", lane: "you", title: "Report the bug", kind: "start", status: "done" },
    { id: "split", lane: "planner", title: "Split into two jobs", status: "done", duration: "14s" },
    { id: "fix", lane: "coder", title: "Fix the time zone bug", status: fixed ? "done" : "active", duration: fixed ? "1m 52s" : undefined, detail: "Reminders used the server's time zone instead of the reader's." },
    { id: "note", lane: "planner", title: "Write the changelog", after: ["split"], status: "done", duration: "20s" },
    { id: "gate", lane: "you", title: "Approve the deploy", kind: "gate", after: ["fix", "note"], status: gate, detail: "Changes 3 files. All 310 tests pass." },
    { id: "deploy", lane: "ci", title: "Deploy the fix", kind: "end", status: live ? "done" : answer === "approved" ? "active" : "queued" },
  ];
  return <HandoffSwimlanes title="Fix late reminders" lanes={fixLanes} tasks={tasks} onApprove={() => setAnswer("approved")} onReject={() => setAnswer("rejected")} />;
}

const podcast: LaneStep[] = [
  { id: "plan", agent: "host", label: "Pick the topics", start: 0, end: 5 },
  { id: "cut", agent: "editor", label: "Cut the audio", start: 6, end: 16, from: "plan" },
  { id: "notes", agent: "writer", label: "Write show notes", start: 7, end: 14, from: "plan" },
  { id: "titles", agent: "writer", label: "Suggest titles", start: 17, end: 22, from: "cut" },
  { id: "publish", agent: "host", label: "Schedule the episode", start: 23.5, end: 30, from: ["titles"] },
];
function Podcast() {
  const [running, setRunning] = useState(true);
  useEffect(() => {
    if (!running) return;
    const timer = setTimeout(() => setRunning(false), 26_000);
    return () => clearTimeout(timer);
  }, [running]);
  return (
    <AgentSwimlaneCard
      title="Episode 48, city bees" priority="high" defaultOpen steps={podcast} time={running ? 5 : 31} running={running}
      agents={[{ id: "host", name: "Producer" }, { id: "editor", name: "Editor" }, { id: "writer", name: "Writer" }]}
      menu={[{ id: "pause", label: running ? "Stop the run" : "Run it again", onSelect: () => setRunning(!running) }]}
    />
  );
}

export const demos: Demo[] = [
  { slug: "agent-lanes", name: "Agent Lanes", about: "What each agent is doing right now, who handed work to whom, and what waits for you.", Demo: Lanes },
  { slug: "agent-timing", name: "Agent Timing", about: "A run as signal lines: low while an agent thinks, high while it calls a tool.", Demo: Timing },
  { slug: "agent-flame-graph", name: "Agent Flame Graph", about: "A run's call stack, with every block as wide as the time, tokens or money it took.", Demo: Flame },
  { slug: "cost-waterfall", name: "Cost Waterfall", about: "What a run cost, step by step, so the expensive one stands out.", Demo: Cost },
  { slug: "critical-path", name: "Critical Path", about: "The chain of steps that decided when a run ended, and what would change if one were faster.", Demo: Critical },
  { slug: "latency-range", name: "Latency Range", about: "How fast an agent answered each hour, from the typical answer to the slow tail, against a target.", Demo: Latency },
  { slug: "workflow-run-timeline", name: "Workflow Run Timeline", about: "The runs of an automation over days, with the ones that wait for a person marked.", Demo: Workflow },
  { slug: "diff-timeline", name: "Diff Timeline", about: "What an agent changed in a pull request, edit by edit.", Demo: Diffs },
  { slug: "plan-vs-actual", name: "Plan vs Actual", about: "A run against its plan: which step ran over, and what that does to the finish.", Demo: Move },
  { slug: "handoff-swimlanes", name: "Handoff Swimlanes", about: "Who does what in a run, where the work changes hands, and the approval that holds it up.", Demo: Handoffs },
  { slug: "agent-swimlane-card", name: "Agent Swimlane Card", about: "A task that several agents pass between them, as a small card that opens into live lanes.", Demo: Podcast },
  { slug: "agent-time-split", name: "Agent Time Split", about: "Where an agent's time went over a day or a week.", Demo: Split },
];
