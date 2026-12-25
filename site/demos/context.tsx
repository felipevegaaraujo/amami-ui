import type { Demo } from "../groups";
import { useEffect, useState } from "react";
import { CacheFlow } from "../../components/cache-flow";
import { ContextCompaction, type ContextEntry } from "../../components/context-compaction";
import { ContextRelay, type RelayHandoff, type RelayInstance, type RelayTask } from "../../components/context-relay";
import { ContextWindow } from "../../components/context-window";
import { DeepResearchProgress, type ResearchSection, type ResearchSource } from "../../components/deep-research-progress";
import { FeedbackMemory, type MemoryFeedback, type MemoryRule } from "../../components/feedback-memory";
import { MemoryGraph, type Memory, type MemoryTool } from "../../components/memory-graph";
import { MemoryPanel, type Memory as PanelMemory } from "../../components/memory-panel";
import { RerankList, type RerankQuery } from "../../components/rerank-list";
import { SourceMap, type SourceDoc } from "../../components/source-map";
import { TokenBudget, type BudgetRun } from "../../components/token-budget";
import { TokenFlow, type TokenLink } from "../../components/token-flow";

const cart: ContextEntry[] = [
  { id: "sys", kind: "system", label: "System prompt", tokens: 3200 },
  { id: "tools", kind: "tools", label: "14 tool definitions", tokens: 9800, apps: [{ name: "GitHub" }, { name: "Sentry" }, { name: "Postgres" }], total: 5 },
  { id: "u1", kind: "user", label: "The cart total is off by a cent", tokens: 400 },
  { id: "f1", kind: "file", label: "src/cart/cart.ts", tokens: 18_400 },
  { id: "f2", kind: "file", label: "src/cart/tax.ts", tokens: 12_100 },
  { id: "t1", kind: "tool", label: "run_tests, 48 tests", tokens: 36_300 },
  { id: "a1", kind: "assistant", label: "Tax is rounded per line, not per order", tokens: 2100 },
  { id: "t2", kind: "tool", label: "git log for tax.ts", tokens: 21_500 },
  { id: "f3", kind: "file", label: "src/cart/cart.test.ts", tokens: 24_800 },
];
const later: ContextEntry[] = [
  { id: "a2", kind: "assistant", label: "Rounding once, on the order total", tokens: 3800 },
  { id: "t3", kind: "tool", label: "run_tests, 2 failed", tokens: 29_400 },
];
const last: ContextEntry[] = [
  { id: "f4", kind: "file", label: "src/cart/receipt.ts", tokens: 9100 },
  { id: "t4", kind: "tool", label: "run_tests, all 48 passed", tokens: 11_200 },
];
function Compaction() {
  const [entries, setEntries] = useState(cart);
  const [busy, setBusy] = useState<string[]>([]);
  const full = entries.reduce((s, e) => s + e.tokens, 0) >= 160_000;
  const folded = entries.some((e) => e.kind === "summary");
  const compact = () => setBusy(entries.filter((e) => e.kind !== "system" && e.kind !== "tools").slice(0, -1).map((e) => e.id));
  useEffect(() => {
    if (busy.length) {
      const t = setTimeout(() => {
        setEntries((all) => {
          const at = all.findIndex((e) => busy.includes(e.id));
          const gone = all.filter((e) => busy.includes(e.id));
          const sum: ContextEntry = { id: `sum-${busy.length}-${at}`, kind: "summary", label: "Tax bug found, fix chosen, tests listed", tokens: 4600, replaces: busy, count: gone.length, before: gone.reduce((s, e) => s + e.tokens, 0) };
          return [...all.slice(0, at), sum, ...all.slice(at).filter((e) => !busy.includes(e.id))];
        });
        setBusy([]);
      }, 2200);
      return () => clearTimeout(t);
    }
    const next = (folded ? last : later).find((e) => !entries.some((x) => x.id === e.id));
    if (!full && !next) return;
    const t = setTimeout(() => (full ? compact() : setEntries((all) => [...all, next!])), 2600);
    return () => clearTimeout(t);
  }, [entries, busy]);
  return <ContextCompaction title="Fix the cart total" model="Sonnet 5.6" entries={entries} limit={200_000} compacting={busy} onCompact={compact} />;
}

function Window() {
  const [chat, setChat] = useState(108_600);
  return (
    <ContextWindow
      limit={200_000}
      model="Opus 5.6"
      onCompact={async () => {
        await new Promise((r) => setTimeout(r, 1600));
        setChat(19_400);
      }}
      parts={[
        { id: "system", label: "System prompt", tokens: 4200, locked: true },
        { id: "tools", label: "Tools", tokens: 12_800 },
        { id: "files", label: "Files", items: [
          { id: "schema", label: "schema.prisma", tokens: 9400 }, { id: "billing", label: "billing.ts", tokens: 21_300 }, { id: "plans", label: "plans.json", tokens: 6100 },
        ] },
        { id: "chat", label: "Conversation", tokens: chat, compact: true },
      ]}
    />
  );
}

const sizes = [142, 188, 96, 171, 203, 158, 226, 119, 184, 268, 151, 175, 209, 88, 163, 241, 197, 133, 640, 180, 156, 214, 172, 301, 148, 190, 122, 167, 231, 205, 139, 283];
const budget: BudgetRun[] = sizes.map((k, i) => ({ id: `r${i}`, label: `Run ${412 + i}`, tokens: k * 1000 + i * 37, model: i % 4 === 1 || k > 260 ? "opus" : i % 7 === 3 ? "haiku" : "sonnet" }));
const names = [{ id: "sonnet", name: "Sonnet 5.6" }, { id: "opus", name: "Opus 5.6" }, { id: "haiku", name: "Haiku 5.5" }];
function Budget() {
  // A run finishes every few seconds, until the list is through
  const [n, setN] = useState(24);
  useEffect(() => {
    if (n >= budget.length) return;
    const t = setTimeout(() => setN(n + 1), 2800);
    return () => clearTimeout(t);
  }, [n]);
  return <TokenBudget title="Research agent tokens" runs={budget.slice(0, n)} limit={250_000} models={names} />;
}

const report: RelayTask[] = [
  { id: "t1", title: "Read the pricing pages", source: "notion.com/pricing", kind: "web", tokens: 18_000, tags: ["Pricing"], owner: "r1", status: "done" },
  { id: "t2", title: "Summarize 14 reviews", source: "g2.com, 14 pages", kind: "reviews", tokens: 31_000, owner: "r1", status: "done" },
  { id: "t3", title: "Compare seat prices", source: "From the notes", kind: "table", tokens: 22_000, tags: ["Pricing"], owner: "r1", status: "queued" },
  { id: "t4", title: "Write the summary", source: "report.md", kind: "file", tokens: 12_000, owner: "r1", status: "queued" },
];
const note: RelayHandoff = { from: "r1", to: "r2", tokens: 3100, summary: "Seats cost $10 to $15. Reviewers like the plain pricing but miss SSO below the top plan. Next: compare seats." };
function Relay() {
  const [step, setStep] = useState(0);
  useEffect(() => {
    const t = setTimeout(() => setStep(step > 4 ? 0 : step + 1), [2400, 2600, 3600, 3600, 3600, 9000][step]);
    return () => clearTimeout(t);
  }, [step]);
  const moved = step >= 2;
  const instances: RelayInstance[] = [
    { id: "r1", name: "Researcher 1", model: "Sonnet 5.6", used: step ? 191_000 : 158_000, limit: 200_000, status: moved ? "retired" : step ? "handing-off" : "working", activity: moved ? "Window full, handed off" : step ? "Writing a note for the next copy" : "Reading review page 14" },
    ...(moved ? [{ id: "r2", name: "Researcher 2", model: "Sonnet 5.6", used: [0, 0, 7000, 31_000, 44_000, 46_000][step], limit: 200_000, status: step > 4 ? "done" as const : "working" as const, activity: ["", "", "Reading the note", "Comparing seat prices", "Writing the summary", "Report is ready"][step] }] : []),
  ];
  const tasks = report.map((t, i): RelayTask => (i < 2 || !moved ? t : { ...t, owner: "r2", status: i === 2 ? (step > 3 ? "done" : "working") : step > 4 ? "done" : step > 3 ? "working" : "queued" }));
  return <ContextRelay title="Competitor report" instances={instances} tasks={tasks} handoffs={moved ? [note] : []} slots={2} />;
}

const facts: PanelMemory[] = [
  { id: "short", text: "Wants the answer first, then the reasons", category: "Preferences", source: "From chat", date: "Dec 12" },
  { id: "ts", text: "Prefers TypeScript examples over plain JavaScript", category: "Preferences", source: "From chat", date: "Oct 12" },
  { id: "role", text: "Product designer who writes front-end code", category: "Work", source: "From chat", date: "Sep 28" },
  { id: "tz", text: "Works from Lisbon, usually 9 to 6", category: "Work", source: "From calendar", date: "Sep 30", paused: true },
  { id: "bank", text: "Redesigning a bank's sign-up flow, due January 24", category: "Projects", source: "From chat", date: "Dec 11" },
];
const Panel = () => <MemoryPanel memories={facts} />;

const questions: RerankQuery[] = [
  { id: "rotate", query: "How do I rotate an API key without downtime?", chunks: [
    { id: "create", title: "API keys, creating a key", snippet: "Create a key under Settings, API keys.", source: { name: "Docs" }, similarity: 0.86, relevance: 0.31 },
    { id: "rotate", title: "API keys, rotating keys", snippet: "Create the new key first, then revoke the old one.", source: { name: "Docs" }, similarity: 0.84, relevance: 0.96 },
    { id: "limits", title: "Rate limits per key", snippet: "Each key has its own limit of 600 requests a minute.", source: { name: "Docs" }, similarity: 0.81, relevance: 0.18 },
    { id: "thread", title: "Key rotation at peak traffic", snippet: "Revoke only once the deploy is done, both keys work until then.", source: { name: "Support" }, similarity: 0.77, relevance: 0.88 },
    { id: "secrets", title: "Storing secrets", snippet: "Read keys from the environment, never from the repository.", source: { name: "Handbook" }, similarity: 0.71, relevance: 0.62 },
  ] },
  { id: "refund", query: "Can a customer get a refund after 30 days?", chunks: [
    { id: "policy", title: "Refund policy", snippet: "Refunds are open for 30 days from the invoice date.", source: { name: "Policy" }, similarity: 0.88, relevance: 0.83 },
    { id: "how", title: "How to issue a refund", snippet: "Open the invoice and choose Refund.", source: { name: "Docs" }, similarity: 0.85, relevance: 0.27 },
    { id: "late", title: "Exceptions for late refunds", snippet: "A lead can approve credit up to 90 days after the invoice.", source: { name: "Policy" }, similarity: 0.74, relevance: 0.94 },
    { id: "tax", title: "Refunds and tax", snippet: "Tax is returned with the same credit note.", source: { name: "Docs" }, similarity: 0.7, relevance: 0.35 },
    { id: "chargeback", title: "Answering a chargeback", snippet: "Send the invoice and the usage log within 7 days.", source: { name: "Docs" }, similarity: 0.66, relevance: 0.22 },
  ] },
];
const Rerank = () => <RerankList queries={questions} model={{ id: "rerank", name: "Reranker", subtitle: "Cross-encoder" }} topK={3} />;

const traffic: Record<string, { rates: number[]; hits: number[]; before: number }> = {
  "24h": { rates: [210, 58, 169], hits: [0.742, 0.611, 0.468], before: 0.606 },
  "7d": { rates: [184, 71, 122], hits: [0.701, 0.58, 0.402], before: 0.588 },
  "30d": { rates: [156, 49, 97], hits: [0.634, 0.522, 0.371], before: 0.551 },
};
function Cache() {
  const [range, setRange] = useState("24h");
  const { rates, hits, before } = traffic[range];
  return (
    <CacheFlow
      subtitle="Support assistant" previousHitRate={before} range={range} onRangeChange={setRange}
      sources={["Help centre", "Slack", "API"].map((name, i) => ({ id: name, name, rate: rates[i], hitRate: hits[i] }))}
      models={[{ id: "fast", name: "Haiku 5.5", share: 0.72, errorRate: 0.006 }, { id: "large", name: "Opus 5.6", share: 0.28, errorRate: 0.021 }]}
    />
  );
}

const refund: TokenLink[] = [
  { from: "system", to: "sonnet", tokens: 9000 }, { from: "tools", to: "sonnet", tokens: 104_000 }, { from: "docs", to: "sonnet", tokens: 38_000 },
  { from: "tools", to: "haiku", tokens: 46_000 }, { from: "docs", to: "haiku", tokens: 61_000 }, { from: "user", to: "opus", tokens: 1200 }, { from: "tools", to: "opus", tokens: 32_000 },
  { from: "sonnet", to: "done", tokens: 129_000 }, { from: "sonnet", to: "retry", tokens: 22_000 }, { from: "haiku", to: "done", tokens: 91_000 }, { from: "haiku", to: "waste", tokens: 16_000 }, { from: "opus", to: "done", tokens: 33_200 },
];
function Flow() {
  // The run reads for a while, then it is done
  const [t, setT] = useState(0);
  useEffect(() => {
    if (t >= 5) return;
    const timer = setTimeout(() => setT(t + 1), 1700);
    return () => clearTimeout(timer);
  }, [t]);
  const grown = [0.42, 0.55, 0.68, 0.8, 0.91, 1][t];
  return (
    <TokenFlow
      title="Answer a refund question" streaming={t < 5} previous={{ tokens: 331_000, cost: 1.31 }}
      sources={[
        { id: "system", label: "System prompt", kind: "system" }, { id: "user", label: "Customer", kind: "user" },
        { id: "tools", label: "Tool results", kind: "tool", apps: [{ name: "Stripe" }, { name: "Zendesk" }], total: 6 }, { id: "docs", label: "Help articles", kind: "file" },
      ]}
      models={[{ id: "sonnet", label: "Sonnet 5.6", price: 4.2 }, { id: "haiku", label: "Haiku 5.5", price: 1.1 }, { id: "opus", label: "Opus 5.6", price: 11 }]}
      outcomes={[{ id: "done", label: "In the answer", tone: "delivered" }, { id: "retry", label: "Retried", tone: "retried" }, { id: "waste", label: "Never used", tone: "wasted" }]}
      links={refund.filter((l) => t > 1 || l.to !== "waste").map((l) => ({ ...l, tokens: l.tokens * grown }))}
    />
  );
}

const said: MemoryFeedback[] = [
  { id: "f1", text: "Use her name, not “Dear customer”", author: "Maya Chen", source: { label: "Intercom" }, at: "Mon", rule: "name" },
  { id: "f2", text: "Way too long, nobody reads this", author: "Jonas Weber", source: { label: "#support" }, at: "Tue", rule: "short" },
  { id: "f3", text: "Don't promise a date we haven't set", author: "Ana Duarte", source: { label: "#support" }, at: "2h", rule: "date" },
  { id: "f4", text: "Replies should fit on a phone screen", author: "Priya Raman", source: { label: "Intercom" }, at: "now" },
];
const learned: MemoryRule[] = [
  { id: "name", text: "Greet customers by first name", topic: "Tone", used: 41, state: "kept" },
  { id: "short", text: "Keep replies under 120 words", topic: "Length", used: 12, state: "kept" },
  { id: "date", text: "Never give a date that isn't on the roadmap", topic: "Promises", state: "new" },
];
function Feedback() {
  // One more correction comes in, and each one is learned from in turn
  const [step, setStep] = useState(0);
  useEffect(() => {
    if (step > 2) return;
    const t = setTimeout(() => setStep(step + 1), 3000);
    return () => clearTimeout(t);
  }, [step]);
  const list = said.map((f) => (f.id === "f4" && step > 0 ? { ...f, rule: "short" } : f));
  if (step > 1) list.push({ id: "f5", text: "Link the help article instead of pasting it", author: "Tom Okafor", source: { label: "Intercom" }, at: "now", rule: step > 2 ? "link" : undefined });
  return <FeedbackMemory feedback={list} rules={step > 2 ? [...learned, { id: "link", text: "Link help articles, don't paste them", topic: "Format", state: "new" }] : learned} />;
}

const known: Memory[] = [
  { id: "short", text: "Prefers short answers", source: "You asked for it twice", tag: "Preference", uses: 31, learned: Date.UTC(2026, 9, 12) },
  { id: "budget", text: "Q1 design budget is $48k", source: "From the budget sheet", artifact: { name: "budget-q1.xlsx" }, tag: "Fact", uses: 6, learned: Date.UTC(2026, 11, 2), related: ["ship"] },
  { id: "ship", text: "Redesign ships January 21", source: "Lea moved it in standup", artifact: { name: "standup-dec-14.md" }, via: "notion", replaces: "old", uses: 4, learned: Date.UTC(2026, 11, 14) },
  { id: "old", text: "Redesign ships December 11", source: "From the project plan", outdated: true, uses: 9, learned: Date.UTC(2026, 10, 3) },
];
const fresh: Memory = { id: "review", text: "Lea reviews every pull request", source: "Seen in the last 12 merges", via: "github", tag: "Habit", learned: Date.UTC(2026, 11, 20), related: ["ship"] };
const kit: MemoryTool[] = [
  { id: "notion", name: "Notion", access: "Read", scope: "Design wiki", note: "Read the standup notes", calls: 84 },
  { id: "github", name: "GitHub", access: "Read and write", scope: "lumen/web", note: "Listed merged pull requests", calls: 212 },
  { id: "calendar", name: "Calendar", access: "Read", scope: "Your calendar", disabled: true },
];
function Graph() {
  const [memories, setMemories] = useState(known);
  const [tools, setTools] = useState(kit);
  const [step, setStep] = useState(0);
  useEffect(() => {
    if (step > 3) return;
    const t = setTimeout(() => {
      if (step === 2) setMemories((m) => (m.some((x) => x.id === fresh.id) ? m : [...m, fresh]));
      setStep(step + 1);
    }, [1800, 3200, 2600, 3200][step]);
    return () => clearTimeout(t);
  }, [step]);
  return (
    <MemoryGraph
      title="What Juno knows" agent={{ id: "juno", name: "Juno", subtitle: "Design assistant" }} memories={memories} tools={tools}
      recalling={step === 1 ? ["short", "ship"] : []} using={step === 2 || step === 3 ? ["github"] : []}
      catalog={[{ id: "figma", name: "Figma", access: "Read", scope: "Brand files" }, { id: "linear", name: "Linear", access: "Read and write", scope: "Web team" }]}
      onAddTool={(t) => setTools((all) => [...all, t])}
      onToggle={(kind, id, on) => (kind === "tool" ? setTools((all) => all.map((t) => (t.id === id ? { ...t, disabled: !on } : t))) : setMemories((all) => all.map((m) => (m.id === id ? { ...m, disabled: !on } : m))))}
      onForget={(m) => setMemories((all) => all.filter((x) => x.id !== m.id))} onRestore={(m) => setMemories((all) => [...all, m])}
    />
  );
}

const papers: SourceDoc[] = [
  { id: "invoice", source: { name: "Email" }, title: "Invoice INV-20418, December retainer", meta: "billing@northwind.example",
    text: "Hi Ana,\n\nPlease find attached invoice INV-20418 for the December retainer. The total due is $4,280.00, payable by January 15, 2027.\n\nAs agreed, the two extra workshop days are included and not billed on their own. Bank details have not changed since the last invoice.\n\nIf anything looks off, reply to this email or call Petra Lindqvist before Friday, she is back in the office on Monday.\n\nThank you,\nNorthwind Studio",
    fields: [
      { id: "no", label: "invoice_no", type: "string", value: "INV-20418", quote: "INV-20418" }, { id: "amount", label: "amount", type: "number", value: 4280, quote: "$4,280.00" },
      { id: "due", label: "due_date", type: "date", value: "2027-01-15", quote: "January 15, 2027" }, { id: "contact", label: "contact", type: "string", value: "Petra Lindqvist", quote: "Petra Lindqvist" },
      { id: "vendor", label: "vendor_id", type: "string", value: "V-0042", from: { source: "the CRM", call: "find_vendor", record: "Northwind Studio, V-0042" } }, { id: "po", label: "po_number", type: "string" },
    ] },
  { id: "lease", source: { name: "Scan" }, title: "Office lease, second amendment", meta: "Page 1 of 3",
    text: "This second amendment is made between Harbor Point LLC and Lumen Inc. and changes the lease signed on March 3, 2024.\n\nThe term is extended by 24 months. Monthly rent becomes $11,900 from the first day of the extension. All other terms stay as they are.",
    fields: [
      { id: "landlord", label: "landlord", type: "string", value: "Harbor Point LLC", quote: "Harbor Point LLC" }, { id: "tenant", label: "tenant", type: "string", value: "Lumen Inc.", quote: "Lumen Inc." },
      { id: "months", label: "extension", type: "number", value: 24, quote: "24 months" }, { id: "rent", label: "monthly_rent", type: "number", value: 1190, quote: "$11,900", flag: { fixed: 11_900 } }, { id: "deposit", label: "deposit", type: "number" },
    ] },
];
const Papers = () => <SourceMap docs={papers} model={{ id: "extractor", name: "Field extractor" }} />;

const pages: Omit<ResearchSource, "status">[] = [
  { id: "stripe", title: "Billing for AI products", domain: "stripe.com", sections: ["models"], quote: "Most teams start with seats and add usage once costs vary by customer.", mark: "add usage" },
  { id: "github", title: "Premium requests in Copilot", domain: "github.blog", sections: ["models", "big"], quote: "Every plan includes a monthly allowance of premium requests.", mark: "monthly allowance" },
  { id: "zendesk", title: "Pricing per automated resolution", domain: "zendesk.com", sections: ["big"], quote: "You pay when a request is solved without an agent.", mark: "solved without an agent" },
  { id: "forum", title: "What do you pay for support bots?", domain: "reddit.com", sections: ["big"] },
  { id: "intercom", title: "How outcome pricing works", domain: "intercom.com", sections: ["outcome"], quote: "A resolution counts when the customer confirms or leaves.", mark: "confirms or leaves" },
  { id: "a16z", title: "The end of seat-based pricing", domain: "a16z.com", sections: ["outcome"], quote: "Vendors carry the risk that a task takes more tokens than planned.", mark: "carry the risk" },
];
const outline = [
  { id: "models", title: "Pricing models in use", summary: "Seats remain the base; usage is added on top.", words: 240, until: 2 },
  { id: "big", title: "What the big platforms charge", summary: "Allowances for requests, a fee per solved ticket.", words: 310, until: 4 },
  { id: "outcome", title: "Paying per outcome", summary: "Cheaper to start with, harder to forecast.", words: 280, until: 6 },
];
function Research() {
  const [step, setStep] = useState(1);
  const [stopped, setStopped] = useState(false);
  const [deeper, setDeeper] = useState<string[]>([]);
  useEffect(() => {
    if (step >= 6 || stopped) return;
    const t = setTimeout(() => setStep(step + 1), 3400);
    return () => clearTimeout(t);
  }, [step, stopped]);
  const list = pages.map((p, i): ResearchSource => ({ ...p, status: p.id === "forum" && i < step ? "skipped" : i < step ? "read" : i === step ? "reading" : "queued" }));
  const parts = outline.map((o, i): ResearchSection => {
    const from = i ? outline[i - 1].until : 0;
    const cites = list.filter((s) => s.status === "read" && s.sections?.[s.sections.length > 1 && i ? 1 : 0] === o.id).map((s) => s.id);
    return { id: o.id, title: o.title, status: step >= o.until ? "done" : step >= from ? "writing" : "queued", summary: step >= o.until ? o.summary : undefined, words: Math.round(o.words * Math.min(1, Math.max(0, (step - from) / (o.until - from)))), cites, deeper: deeper.includes(o.id) && step < o.until };
  });
  return (
    <DeepResearchProgress
      question="How do software companies price AI agents?" agent={{ id: "research", name: "Research agent", model: "Opus 5.6" }} sources={list} sections={parts} elapsed={42 + step * 16}
      status={stopped ? "stopped" : step >= 6 ? "done" : "running"} onStop={() => setStopped(true)} onDeeper={(id) => setDeeper((d) => [...d, id])} onOpen={() => {}}
    />
  );
}

export const demos: Demo[] = [
  { slug: "context-compaction", name: "Context Compaction", about: "A context window that fills entry by entry, then folds its oldest entries into one short summary.", Demo: Compaction },
  { slug: "context-relay", name: "Context Relay", about: "A full agent writes a short note, and a fresh copy carries on with the open tasks.", Demo: Relay },
  { slug: "context-window", name: "Context Window", about: "What takes up the window, with files to remove and long conversations to compact.", Demo: Window },
  { slug: "memory-panel", name: "Memory Panel", about: "What an assistant remembers about you, to edit, pause, forget and bring back.", Demo: Panel },
  { slug: "memory-graph", name: "Memory Graph", about: "What an agent remembers and the tools it can use, with a light on the line when it uses one or learns something.", Demo: Graph },
  { slug: "feedback-memory", name: "Feedback Memory", about: "Corrections people gave an agent, tied to the rules it made of them.", Demo: Feedback },
  { slug: "token-budget", name: "Token Budget", about: "Tokens per run against a limit, with everything over it in red.", Demo: Budget },
  { slug: "token-flow", name: "Token Flow", about: "Where a run's tokens came from, which model read them and what became of them.", Demo: Flow },
  { slug: "cache-flow", name: "Cache Flow", about: "How many requests a cache answers by itself, and what still reaches a model.", Demo: Cache },
  { slug: "source-map", name: "Source Map", about: "Every extracted field tied to the exact words it came from.", Demo: Papers },
  { slug: "deep-research-progress", name: "Deep Research Progress", about: "The pages an agent reads and the report it writes from them, as it happens.", Demo: Research },
  { slug: "rerank-list", name: "Rerank List", about: "Search results scored a second time and moved to where they belong, with a line under what the model gets to read.", Demo: Rerank },
];
