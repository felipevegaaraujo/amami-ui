import type { Demo } from "../groups";
import { useEffect, useRef, useState } from "react";
import { FallbackChain, type FallbackAttempt } from "../../components/fallback-chain";
import { AgentConsensus, type ConsensusVote } from "../../components/agent-consensus";
import { ExperimentCard } from "../../components/experiment-card";
import { InferenceTrace, type TraceStep } from "../../components/inference-trace";
import { JudgeBracket, type Contender, type Verdict } from "../../components/judge-bracket";
import { ModelCascade, type CascadeItem, type CascadeTier } from "../../components/model-cascade";
import { ModelFit, type FitModel } from "../../components/model-fit";
import { ModelPull, type PullLayer, type PullPhase } from "../../components/model-pull";
import { ModelRouter, type RouterModel, type RouterStrategy } from "../../components/model-router";
import { ParallelAttempts, type Attempt } from "../../components/parallel-attempts";
import { RateLimitPlanner, type PlannedRun } from "../../components/rate-limit-planner";
import { SelfReviewLoop, type ReviewRound } from "../../components/self-review-loop";

/** Counts up to `end`, rests, and starts over, so the live demos keep showing how they move. */
function useLoop(start: number, end: number, every: number | ((n: number) => number), rest = 6000) {
  const [n, setN] = useState(start);
  const wait = n >= end ? rest : typeof every === "number" ? every : every(n);
  useEffect(() => {
    const timer = setTimeout(() => setN(n >= end ? start : n + 1), wait);
    return () => clearTimeout(timer);
  }, [n, start, end, wait]);
  return n;
}

const cascadeTiers: CascadeTier[] = [
  { id: "small", name: "Haiku 5.5", subtitle: "Reads clean invoices", latencyMs: 420, costPer1k: 0.6 },
  { id: "large", name: "Opus 5.6", subtitle: "Takes scans and odd layouts", latencyMs: 3800, costPer1k: 14 },
  { id: "finance", name: "Finance team", subtitle: "Checks what is left", kind: "person", latencyMs: 360_000, costPer1k: 1400 },
];
const suppliers = ["Acme Supplies", "Norte Paper", "Bright Freight", "Halden Tools", "Luma Energy", "Orchard Foods"];
const invoice = (i: number): CascadeItem => {
  const total = `$${(180 + ((i * 7919) % 4200)).toLocaleString("en-US")}.00`;
  return {
    id: `inv-${i}`, tier: i % 41 === 7 ? "finance" : i % 8 === 3 ? "large" : "small", source: { name: "Billing inbox" },
    title: `Invoice ${2041 + i}, ${suppliers[i % suppliers.length]}`, text: `Total due ${total}, net 30.`, output: { name: "Total", value: total },
  };
};
function Cascade() {
  const [count, setCount] = useState(112);
  useEffect(() => {
    if (count >= 140) return;
    const timer = setTimeout(() => setCount((n) => n + 1), 2600);
    return () => clearTimeout(timer);
  }, [count]);
  return <ModelCascade title="Invoice reading" tiers={cascadeTiers} items={Array.from({ length: count }, (_, i) => invoice(i))} />;
}

const routerModels: RouterModel[] = [
  { id: "opus", name: "Claude Opus 5.6", provider: "Anthropic", p95: 2.16, cost: 0.0126 },
  { id: "sonnet", name: "Claude Sonnet 5.6", provider: "Anthropic", p95: 1.34, cost: 0.0048 },
  { id: "haiku", name: "Claude Haiku 5.5", provider: "Anthropic", p95: 0.64, cost: 0.0011 },
];
const routerStrategies: RouterStrategy[] = [
  { id: "cost", label: "Cost", shares: { opus: 6, sonnet: 30, haiku: 64 } },
  { id: "balanced", label: "Balanced", shares: { opus: 20, sonnet: 50, haiku: 30 } },
  { id: "quality", label: "Quality", shares: { opus: 60, sonnet: 32, haiku: 8 } },
];
const Router = () => (
  <ModelRouter
    models={routerModels} strategies={routerStrategies} version={14} environment="chat-prod"
    live={{ strategy: "balanced", fallback: { enabled: true, from: "opus", to: "sonnet" } }}
    onDeploy={() => new Promise((done) => setTimeout(done, 1200))}
  />
);

const plan: FallbackAttempt[] = [
  { id: "a", model: "Claude Opus 5.6", provider: "Anthropic", region: "us-east-1", status: "waiting", timeout: 10_000, reason: "Rate limited (429)", note: "The account is over its tokens per minute until 14:32." },
  { id: "b", model: "Claude Opus 5.6", provider: "Bedrock", region: "eu-west-1", status: "waiting", timeout: 10_000, reason: "Timed out after 6s", cost: 0.004 },
  { id: "c", model: "Claude Sonnet 5.6", provider: "Anthropic", region: "us-east-1", status: "waiting", timeout: 10_000, cost: 0.011 },
  { id: "d", model: "Llama 3.3 70B", provider: "Own server", region: "Frankfurt", status: "waiting", timeout: 20_000 },
];
const took = [900, 6000, 2400];
const tryFor = (at: number) => took[at];
function Fallback() {
  const at = useLoop(0, 3, tryFor);
  const started = useRef({ at: -1, time: 0 });
  if (started.current.at !== at) started.current = { at, time: Date.now() };
  const run = { at, startedAt: started.current.time };
  const attempts = plan.map((a, i): FallbackAttempt => {
    if (i < run.at) return i === 2 ? { ...a, status: "answered", duration: took[i] } : i < 2 ? { ...a, status: "failed", duration: took[i] } : { ...a, status: "skipped" };
    if (run.at > 2) return { ...a, status: "skipped" };
    return i === run.at ? { ...a, reason: undefined, cost: undefined, status: "trying", startedAt: run.startedAt } : { ...a, reason: undefined, cost: undefined };
  });
  return (
    <FallbackChain
      title="Summarise support ticket" route="support/summary" attempts={attempts}
      request={{ name: "Helpdesk, ticket 4821", text: "Summarise this thread in two sentences and say what the customer still needs." }}
      response={{ name: "Slack, #support", text: "The export has failed since Monday for files over 2 GB. They need last month's report before Friday." }}
    />
  );
}

const emails: Contender[] = [
  { id: "a", name: "Opus, warm", meta: "118 words", output: "Your 14 days start now. Most people begin by inviting one teammate, so we put that first." },
  { id: "b", name: "Opus, formal", meta: "168 words", output: "Welcome to your trial. This message explains the features included in your plan and how billing works." },
  { id: "c", name: "Sonnet, three steps", meta: "104 words", output: "Three steps to your first project: name it, invite someone, add a due date. It takes four minutes." },
  { id: "d", name: "Sonnet, short", meta: "62 words", output: "Start your first project today. Here is the button." },
  { id: "e", name: "Haiku, question", meta: "81 words", output: "What are you working on this week? Reply with one line and we will set it up for you." },
  { id: "f", name: "Haiku, list", meta: "140 words", output: "Here are nine things you can do in your trial, from templates to exports." },
  { id: "g", name: "Opus, story", meta: "210 words", output: "When Marta opened her bakery she kept orders on paper. Two weeks later she had one shared board." },
  { id: "h", name: "Sonnet, offer", meta: "97 words", output: "Your trial includes a free setup call. Pick a time that suits you." },
];
const rulings: [string, Verdict][] = [
  ["0:0", { winner: "a", scores: [8.1, 6.2], reason: "Warmer, and it names the length of the trial." }],
  ["0:1", { winner: "c", scores: [8.4, 6.9], reason: "Says exactly what to do and how long it takes." }],
  ["0:2", { winner: "e", scores: [7.6, 5.8], reason: "One question is easier to answer than nine choices." }],
  ["0:3", { winner: "h", scores: [6.7, 7.2], reason: "The story takes too long to reach the point." }],
  ["1:0", { winner: "c", scores: [8.0, 8.5], reason: "Both are friendly, but the steps give a clear start." }],
  ["1:1", { winner: "e", scores: [7.9, 7.1], reason: "A reply is a smaller ask than a call." }],
  ["2:0", { winner: "c", scores: [8.8, 7.7], reason: "It works without waiting for anyone to write back." }],
];
function Bracket() {
  const done = useLoop(3, rulings.length, 2800, 8000);
  return <JudgeBracket contenders={emails} verdicts={Object.fromEntries(rulings.slice(0, done))} judging={rulings[done]?.[0]} judge="Claude Opus 5.6" task="Welcome email for new trials" onPick={() => {}} />;
}

function Attempts() {
  const t = useLoop(12, 20, 900, 8000);
  const attempts: Attempt[] = [
    { id: "retry", name: "Opus 5.6", approach: "Retry the payment call with a delay", ...(t < 20 ? { status: "running" as const, progress: t / 20, step: `Running tests, ${t} of 20` } : { status: "done" as const, score: 97, note: "20 of 20 runs passed, 14 lines changed", took: 188_000, cost: 0.41 }) },
    { id: "mock", name: "Sonnet 5.6", approach: "Mock the payment service", status: "done", score: 88, note: "20 of 20 runs passed, 92 lines changed", took: 125_000, cost: 0.12 },
    { id: "wait", name: "Haiku 5.5", approach: "Wait for the button before clicking", status: "done", score: 61, note: "16 of 20 runs passed", took: 58_000, cost: 0.02 },
    { id: "rewrite", name: "Sonnet 5.6", approach: "Rewrite the test from scratch", status: "failed", progress: 0.4, note: "Stopped, the new test never opened the cart", took: 94_000, cost: 0.09 },
  ];
  return <ParallelAttempts attempts={attempts} task="Fix the flaky checkout test" />;
}

const Experiment = () => (
  <ExperimentCard
    title="Onboarding assistant prompt" status={{ label: "Running", tone: "green" }} note="Day 9 of 14" defaultOpen
    metrics={[
      { id: "done", label: "Finished setup", format: (n) => `${n.toFixed(1)}%` },
      { id: "cost", label: "Cost per chat", format: (n) => `$${n.toFixed(3)}`, lowerIsBetter: true },
    ]}
    variants={[
      { id: "a", key: "A", name: "Current prompt", control: true, visitors: 4790, values: { done: 42.1, cost: 0.031 } },
      { id: "b", key: "B", name: "Asks one question first", visitors: 4812, values: { done: 47.6, cost: 0.034 }, confidence: { done: 96, cost: 71 } },
      { id: "c", key: "C", name: "Short answers only", visitors: 4766, values: { done: 40.8, cost: 0.019 }, confidence: { done: 64, cost: 99 } },
    ]}
    action={{ label: (v) => `Ship ${v.key}`, onClick: () => {} }}
  />
);

const request: TraceStep[] = [
  { id: "load", label: "Load weights", detail: "4.9 GB", kind: "load", start: 0, end: 820 },
  { id: "tokenize", label: "Tokenize", detail: "1,240 tokens", kind: "tokenize", start: 820, end: 842 },
  { id: "prefill", label: "Prefill", detail: "1,240 tokens", kind: "prefill", start: 842, end: 1310 },
  { id: "decode", label: "Decode", detail: "184 tokens", kind: "decode", start: 1310, end: 5660 },
  { id: "stream", label: "Stream to app", kind: "stream", start: 1340, end: 5700 },
];
function Inference() {
  const now = useLoop(18, 57, 100, 9000) * 100;
  return (
    <InferenceTrace
      model={{ name: "Llama 3.1 8B", detail: "Q4_K_M on a MacBook Pro M3 Max" }} steps={request} now={now} span={6000}
      firstToken={1340} speed={42.3} tokens={Math.min(184, Math.max(0, Math.round(((now - 1310) / 1000) * 42.3)))}
    />
  );
}

const localModels: FitModel[] = [
  { id: "phi", name: "Phi 4 Mini", params: 3.8, context: "128K" },
  { id: "llama-8b", name: "Llama 3.1", params: 8, context: "128K" },
  { id: "qwen-14b", name: "Qwen 2.5", params: 14, context: "128K" },
  { id: "mistral", name: "Mistral Small 3", params: 24, context: "32K" },
  { id: "qwen-32b", name: "Qwen 2.5 Coder", params: 32, context: "128K" },
  { id: "llama-70b", name: "Llama 3.3", params: 70, context: "128K" },
];
const Fit = () => <ModelFit models={localModels} machine={{ name: "MacBook Pro", detail: "M3 Max", total: 36, free: 28 }} />;

const pullSizes = [["w1", "Weights", "1 of 2", 2.4e9], ["w2", "Weights", "2 of 2", 2.3e9], ["tokenizer", "Tokenizer", undefined, 7e6], ["template", "Template", undefined, 1600]] as const;
function Pull() {
  const n = useLoop(6, 38, 450, 8000);
  const phase: PullPhase = n < 24 ? "pulling" : n < 28 ? "verifying" : n < 38 ? "loading" : "ready";
  const layers = pullSizes.map(([id, label, part, size], i): PullLayer => ({
    id, label, part, size, kind: i < 2 ? "weights" : id, digest: i < 2 ? `sha256:${i ? "a4b8c1d97e02" : "60e05f210c4b"}` : undefined,
    done: i > 1 ? size : Math.min(size, 216e6 * (i ? n - 13 : n)),
    status: phase === "verifying" && i < 2 ? "verifying" : undefined,
  }));
  return <ModelPull model={{ name: "Qwen 2.5 Coder 7B", detail: "Q4_K_M" }} layers={layers} phase={phase} speed={480e6} eta={(24 - n) * 0.45} loaded={(n - 28) / 10} onRun={() => {}} />;
}

const review: ReviewRound[] = [
  { id: "r1", draft: "wrote a first version, 182 words", critique: "Too long, and the price is missing from the subject", score: 58 },
  { id: "r2", draft: "cut it to 96 words and moved the price up", critique: "Reads like a contract, our list knows us better", score: 74 },
  { id: "r3", draft: "rewrote the opening the way we talk", critique: "Good tone, but the date is wrong in line two", score: 81 },
  { id: "r4", draft: "corrected the date and the time zone", critique: "Clear, short and correct", score: 91 },
];
function Review() {
  const n = useLoop(3, 8, 2400, 8000);
  const at = Math.floor(n / 2);
  const rounds = review.slice(0, at + 1).map((r, i): ReviewRound => (i < at ? r : { ...r, critique: undefined, score: undefined, phase: n % 2 ? "reviewing" : "writing" }));
  return <SelfReviewLoop rounds={rounds} threshold={85} maxRounds={5} task="Price change email" />;
}

const debate: ConsensusVote[][] = [
  [{ agent: "architect", option: "clickhouse" }, { agent: "cost", option: "postgres" }, { agent: "security", option: "postgres" }, { agent: "data" }, { agent: "ops" }],
  [{ agent: "architect", option: "clickhouse" }, { agent: "cost", option: "postgres" }, { agent: "security", option: "postgres" }, { agent: "data", option: "clickhouse" }, { agent: "ops", option: "bigquery" }],
  [{ agent: "architect", option: "clickhouse" }, { agent: "cost", option: "clickhouse" }, { agent: "security", option: "postgres", reason: "it keeps customer events on servers we run." }, { agent: "data", option: "clickhouse" }, { agent: "ops", option: "clickhouse" }],
];
function Consensus() {
  const n = useLoop(0, 2, 3200, 8000);
  return (
    <AgentConsensus
      question="Which database for the analytics events?" round={n < 1 ? 1 : 2} votes={debate[n]}
      agents={[{ id: "architect", name: "Architect" }, { id: "cost", name: "Cost" }, { id: "security", name: "Security" }, { id: "data", name: "Data" }, { id: "ops", name: "Operations" }]}
      options={[{ id: "clickhouse", label: "ClickHouse", detail: "Column store" }, { id: "postgres", label: "Postgres with Timescale", detail: "On our own servers" }, { id: "bigquery", label: "BigQuery", detail: "Managed" }]}
    />
  );
}

const day: PlannedRun[] = [
  { id: "triage", name: "Inbox triage", at: 8 * 60, peak: 46_000, rise: 45, halfLife: 70 },
  { id: "research", name: "Lead research", at: 10 * 60 + 30, peak: 82_000, rise: 60, halfLife: 90 },
  { id: "report", name: "Report writer", at: 11 * 60 + 30, peak: 74_000, rise: 55, halfLife: 100 },
  { id: "review", name: "Code review", at: 14 * 60, peak: 38_000, rise: 30, halfLife: 60 },
];
function Planner() {
  const [plan, setPlan] = useState(day);
  return <RateLimitPlanner runs={plan} onRunsChange={setPlan} limit={120_000} checkpoint={{ at: 23 * 60, label: "Nightly batch" }} />;
}

export const demos: Demo[] = [
  { slug: "model-cascade", name: "Model Cascade", about: "A small model answers first, a larger one takes what it isn't sure of, and people get the rest.", Demo: Cascade },
  { slug: "model-router", name: "Model Router", about: "How a gateway splits its traffic between models, and what another split would cost.", Demo: Router },
  { slug: "fallback-chain", name: "Fallback Chain", about: "One request going from model to model until one answers.", Demo: Fallback },
  { slug: "judge-bracket", name: "Judge Bracket", about: "A judge compares answers two at a time until the best one is left, with a reason for every match.", Demo: Bracket },
  { slug: "parallel-attempts", name: "Parallel Attempts", about: "One task tried several ways at once, scored, with the best one in use unless you choose another.", Demo: Attempts },
  { slug: "experiment-card", name: "Experiment Card", about: "An A/B test in two lines that opens to its variants and lets you pick the winner.", Demo: Experiment },
  { slug: "inference-trace", name: "Inference Trace", about: "Where the time of one request to a local model went, from loading to the last token.", Demo: Inference },
  { slug: "model-fit", name: "Model Fit", about: "Which local models run on this machine, and how much memory each one needs.", Demo: Fit },
  { slug: "model-pull", name: "Model Pull", about: "A local model downloading layer by layer, then checked and loaded.", Demo: Pull },
  { slug: "rate-limit-planner", name: "Rate Limit Planner", about: "Drag a day of agent runs until together they stay under the token limit, or let it spread them out.", Demo: Planner },
  { slug: "self-review-loop", name: "Self-Review Loop", about: "An agent rewrites its own work until a critic lets it pass.", Demo: Review },
  { slug: "agent-consensus", name: "Agent Consensus", about: "Several agents answer one question, and you see who agrees and why someone doesn't.", Demo: Consensus },
];
