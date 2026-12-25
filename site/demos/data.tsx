import type { Demo } from "../groups";
import { useEffect, useState } from "react";
import { BillingSchedule } from "../../components/billing-schedule";
import { BreakdownChart } from "../../components/breakdown-chart";
import { Calendar, type CalendarEvent } from "../../components/calendar";
import { CompactBreakdown } from "../../components/compact-breakdown";
import { DataTable, LinkColumnIcon, NumberColumnIcon, TagColumnIcon, TextColumnIcon } from "../../components/data-table";
import { KpiChart } from "../../components/kpi-chart";
import { MeteringChart } from "../../components/metering-chart";
import { ModelUsage, type UsageCompany } from "../../components/model-usage";
import { StatCard } from "../../components/stat-card";
import { TokenForecast, type ForecastPoint } from "../../components/token-forecast";
import { TrendChart } from "../../components/trend-chart";
import { UsageMeter, type UsageState } from "../../components/usage-meter";

const row: React.CSSProperties = { display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(260px, 100%), 1fr))", gap: 16 };
/** n day labels from a start date */
const dates = (month: number, day: number, n: number) => Array.from({ length: n }, (_, i) => new Date(Date.UTC(2026, month, day + i)).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" }));

const latency = [812, 790, 845, 910, 872, 1240, 1385, 1190, 960, 905, 880, 860, 842, 815];
const latencyBefore = [1020, 1005, 990, 1040, 1010, 985, 1000, 1030, 1015, 990, 975, 1010, 1000, 980];

function Trend() {
  const [kind, setKind] = useState<"line" | "area" | "bar">("line");
  return (
    <div style={{ display: "grid", gap: 16, maxWidth: 720 }}>
      <div style={{ display: "flex", gap: 8 }}>
        {(["line", "area", "bar"] as const).map((k) => <button key={k} type="button" aria-pressed={kind === k} onClick={() => setKind(k)} style={{ padding: "5px 12px", border: "1px solid", borderColor: kind === k ? "var(--ami-ink)" : "var(--ami-line)", borderRadius: 6, background: "var(--ami-surface)", color: "inherit", font: "inherit", cursor: "pointer" }}>{k === "bar" ? "Bars" : k === "area" ? "Area" : "Line"}</button>)}
      </div>
      <TrendChart
        variant={kind} label="Median response time" labels={dates(10, 2, 14)} height={200}
        format={(n) => `${n.toLocaleString("en-US")} ms`} axisFormat={(n) => (n ? `${n / 1000}s` : "0")}
        series={[{ label: "These two weeks", values: latency }, { label: "Two weeks before", values: latencyBefore, previous: true }]}
      />
    </div>
  );
}

const signups = [
  { label: "Search", values: [420, 455, 431, 502, 540, 388, 402, 561, 590, 612] },
  { label: "Referrals", values: [210, 198, 240, 262, 255, 240, 251, 270, 318, 342] },
  { label: "Paid ads", values: [310, 322, 298, 305, 280, 190, 182, 260, 244, 231] },
];

function Kpi() {
  return (
    <div style={{ maxWidth: 560 }}>
      <KpiChart title="New signups" value="10,109" delta={940} deltaLabel="vs the 10 days before" labels={dates(2, 3, 10)} series={signups} footer="Referrals passed paid ads on March 8." format={(n) => n.toLocaleString("en-US")} />
    </div>
  );
}

const parts = [["Extract tables", 0.41], ["Classify pages", 0.27], ["Read handwriting", 0.16], ["Translate", 0.09], ["Redact names", 0.05], ["Check totals", 0.02]] as const;
const pages = [1870, 2290, 2860, 2410, 960, 720, 2630, 3010, 3240, 2890, 2700, 1040, 810, 3120, 3460, 3380, 3650, 3290, 1180, 940, 1420];
const pageDays = dates(8, 1, 21);

function Metering() {
  const [extra, setExtra] = useState(0);
  useEffect(() => {
    if (extra >= 900) return;
    const timer = setTimeout(() => setExtra(extra + 15 + ((extra * 7) % 40)), 1600);
    return () => clearTimeout(timer);
  }, [extra]);
  const data = pages.map((n, i) => {
    const value = i === pages.length - 1 ? n + extra : n;
    return { label: pageDays[i], value, breakdown: parts.map(([label, part]) => ({ label, value: value * part })) };
  });
  const sum = data.reduce((n, d) => n + d.value, 0);
  return <MeteringChart title="Pages processed" live period="Sep 1 to Sep 21" data={data} axisFormat={(n) => (n >= 1000 ? `${n / 1000}k` : `${n}`)} totals={[{ label: "Pages", value: sum }, { label: "Cost", value: sum * 0.012, format: (n) => `$${n.toFixed(2)}` }]} />;
}

function Stats() {
  const [picked, setPicked] = useState(0);
  const days = dates(5, 8, 12);
  const spark = (label: string, values: number[]) => <TrendChart variant="sparkline" label={label} labels={days} series={[{ label, values }]} />;
  return (
    <div style={{ display: "grid", gap: 16 }}>
      <div style={row}>
        <StatCard label="Open tickets" value={184} change={-12.5} changeLabel="vs last week" lowerIsBetter onClick={() => setPicked(0)} selected={picked === 0} chart={spark("Open tickets", [240, 231, 236, 228, 219, 224, 210, 206, 211, 198, 190, 184])} />
        <StatCard label="First reply" value="2m 40s" change={8.3} changeLabel="vs last week" lowerIsBetter onClick={() => setPicked(1)} selected={picked === 1} chart={spark("First reply, seconds", [148, 142, 150, 139, 144, 151, 149, 158, 155, 162, 157, 160])} />
        <StatCard label="Solved without a person" value={71} format={(n) => `${n}%`} change={4.1} changeLabel="vs last week" onClick={() => setPicked(2)} selected={picked === 2} chart={spark("Solved without a person, percent", [62, 64, 63, 66, 65, 67, 66, 69, 68, 70, 70, 71])} />
      </div>
      <div style={row}>
        <StatCard label="Messages" value={48_210} layout="inline" change={0} chart={spark("Messages", [3800, 4100, 3950, 4020, 3890, 4080, 4010, 3990, 4060, 4110, 3970, 4230])} />
        <StatCard label="Rating" value="4.7 of 5" footer="From 312 replies this week" />
        <StatCard label="Refunds" value={0} loading change={1} chart={<span />} />
      </div>
    </div>
  );
}

const tickets = [
  ["Billing", "High", 3, 41], ["Billing", "Medium", 9, 88], ["Billing", "Low", 6, 32], ["Sign-in", "High", 7, 96], ["Sign-in", "Medium", 5, 47], ["Sign-in", "Low", 2, 9],
  ["Exports", "High", 1, 22], ["Exports", "Medium", 4, 51], ["Exports", "Low", 8, 40], ["Mobile app", "High", 4, 63], ["Mobile app", "Medium", 11, 120], ["Mobile app", "Low", 7, 38],
  ["API", "High", 2, 35], ["API", "Medium", 3, 29], ["API", "Low", 1, 4],
].flatMap(([area, priority, n, hours], i) => Array.from({ length: n as number }, (_, j) => ({ area, priority, channel: ["Email", "Chat", "Phone"][(i + j * 2) % 3], hours: (hours as number) / (n as number) })));

function Tickets() {
  return (
    <BreakdownChart
      title="Open support tickets" records={tickets}
      dimensions={[
        { key: "area", label: "Area", values: ["Mobile app", "Billing", "Sign-in", "Exports", "API"] },
        { key: "priority", label: "Priority", values: ["High", "Medium", "Low"] },
        { key: "channel", label: "Channel", values: ["Email", "Chat", "Phone"] },
      ]}
      measures={[{ key: "count", label: "Tickets", unit: "tickets" }, { key: "hours", label: "Hours spent", unit: "hours", field: "hours" }]}
    />
  );
}

const revenue: Record<string, { delta: number; items: { label: string; value: number }[] }> = {
  "7d": { delta: 6.2, items: [{ label: "Online shop", value: 8240 }, { label: "Market stalls", value: 5120 }, { label: "Wholesale", value: 3900 }, { label: "Workshops", value: 1460 }] },
  "30d": { delta: 12.4, items: [{ label: "Online shop", value: 31800 }, { label: "Market stalls", value: 14700 }, { label: "Wholesale", value: 26400 }, { label: "Workshops", value: 7900 }, { label: "Gift cards", value: 2100 }] },
  "90d": { delta: -3.1, items: [{ label: "Online shop", value: 84200 }, { label: "Market stalls", value: 38800 }, { label: "Wholesale", value: 91500 }, { label: "Workshops", value: 24300 }, { label: "Gift cards", value: 9800 }] },
};

function Compact() {
  const [period, setPeriod] = useState("30d");
  return <CompactBreakdown title="Revenue" periods={Object.keys(revenue).map((id) => ({ id, label: id }))} period={period} onPeriodChange={setPeriod} {...revenue[period]} format={(n) => `$${Math.round(n).toLocaleString("en-US")}`} totalLabel="Total revenue" />;
}

const spread = (n: number, kinds: Record<string, number>) => Object.fromEntries(Object.entries(kinds).map(([k, part]) => [k, { tokens: n * part, cost: n * part * 6e-6, requests: Math.round((n * part) / 2600) }]));
const used = (n: number, price: number) => ({ tokens: n, cost: (n / 1e6) * price, requests: Math.round(n / 2600) });
const companies: UsageCompany[] = [
  { id: "anthropic", name: "Anthropic", models: [
    { id: "sonnet", name: "Claude Sonnet 5.6", usage: used(21_800_000, 6), tasks: spread(21_800_000, { code: 0.6, test: 0.25, plan: 0.15 }) },
    { id: "opus", name: "Claude Opus 5.6", usage: used(9_400_000, 15), tasks: spread(9_400_000, { code: 0.5, plan: 0.5 }) },
    { id: "haiku", name: "Claude Haiku 5.5", usage: used(6_100_000, 2), tasks: spread(6_100_000, { read: 0.8, search: 0.2 }) },
  ] },
  { id: "openai", name: "OpenAI", models: [
    { id: "gpt", name: "GPT-5.5", usage: used(12_200_000, 9), tasks: spread(12_200_000, { analyze: 0.7, write: 0.3 }) },
    { id: "gpt-mini", name: "GPT-5.5 mini", usage: used(5_300_000, 1), tasks: spread(5_300_000, { search: 1 }) },
  ] },
  { id: "google", name: "Google", models: [{ id: "gemini", name: "Gemini Pro", usage: used(8_700_000, 5), tasks: spread(8_700_000, { read: 0.6, analyze: 0.4 }) }] },
  { id: "mistral", name: "Mistral", models: [{ id: "large", name: "Mistral Large", usage: used(2_400_000, 4), tasks: spread(2_400_000, { write: 1 }) }] },
];

/** Weeks from `from` weeks ago to `to` weeks ahead of October 19, 2026 */
function weeks(from: number, to: number): ForecastPoint[] {
  let month = -1;
  return Array.from({ length: from + to + 1 }, (_, i) => {
    const w = i - from;
    const day = new Date(Date.UTC(2026, 9, 19 + w * 7));
    const name = day.toLocaleDateString("en-US", { month: "short", timeZone: "UTC" });
    const tick = day.getUTCMonth() !== month && (from + to < 30 || day.getUTCMonth() % 3 === 0) ? name : undefined;
    month = day.getUTCMonth();
    const label = `Week of ${name} ${day.getUTCDate()}`;
    const base = 7.4e6 - Math.max(0, -w) * 1.5e5 - (w < -8 ? 2.1e6 : 0) - (w < -3 ? 9e5 : 0) + Math.sin(w * 1.7) * 1.6e5;
    if (w <= 0) return { label, tick, value: Math.max(3e5, base) };
    const forecast = 7.4e6 + w * 2.9e5;
    return { label, tick, forecast, low: forecast - w * 1.3e5, high: forecast + w * 1.5e5 };
  });
}

function Forecast() {
  const [period, setPeriod] = useState("6m");
  const [from, to] = period === "6m" ? [15, 10] : [28, 23];
  return (
    <TokenForecast
      title="Token use" periods={[{ id: "6m", label: "6 months" }, { id: "12m", label: "12 months" }]} period={period} onPeriodChange={setPeriod}
      points={weeks(from, to)} events={[{ at: from - 8, label: "Review agent added" }, { at: from - 3, label: "Nightly tests on" }]}
    />
  );
}

const plans = {
  month: { used: [3980, 1640, 1210, 590], from: 1, days: 31, now: 17 },
  last: { used: [2900, 2210, 640, 180], from: 1, days: 30, now: 30 },
};

function Usage() {
  const [period, setPeriod] = useState<string>("month");
  const [added, setAdded] = useState(0);
  const p = plans[period as keyof typeof plans];
  const total = 9000 + added;
  return (
    <UsageMeter
      title="Studio North" plan="Team plan" total={total} periods={[{ id: "month", label: "This month" }, { id: "last", label: "Last month" }]} period={period} onPeriodChange={setPeriod}
      used={["Chat", "Image edits", "Voice notes", "Search"].map((label, i) => ({ label, value: p.used[i] }))}
      limits={[{ label: "Seats", used: 8, total: 10 }, { label: "Storage", used: 3.2, total: 5, unit: "GB" }, { label: "Projects", used: 12, total: null }]}
      daily={Array.from({ length: p.days }, (_, i) => ({ label: `${period === "month" ? "Dec" : "Nov"} ${i + 1}`, value: i < p.now ? 180 + ((i * 97) % 420) : null }))}
      resetAt="2027-01-01" onUpgrade={(state: UsageState) => setAdded(added + (state === "ok" ? 1000 : 5000))}
    />
  );
}

function Suppliers() {
  return (
    <DataTable
      title="Spring fair suppliers"
      columns={[
        { key: "name", label: "Supplier", icon: <TextColumnIcon />, type: "title", width: 200 },
        { key: "kind", label: "Kind", icon: <TagColumnIcon />, type: "tag", options: ["Food", "Stage", "Power", "Print", "Rental"] },
        { key: "site", label: "Website", icon: <LinkColumnIcon />, type: "link", width: 200 },
        { key: "quote", label: "Quote", icon: <NumberColumnIcon />, type: "number", format: (n) => `${n < 0 ? "−" : ""}$${Math.abs(n).toLocaleString("en-US")}` },
        { key: "crew", label: "Crew", icon: <NumberColumnIcon />, type: "number", width: 90 },
        { key: "note", label: "Note", icon: <TextColumnIcon /> },
      ]}
      tagTones={{ Food: "amber", Stage: "violet", Power: "blue", Print: "pink", Rental: "green" }}
      rows={[
        { id: "s1", name: "Oakline Catering", kind: "Food", site: "oakline.example.com", quote: 4200, crew: 9, note: "Needs water by 7:00" },
        { id: "s2", name: "Northlight Stages", kind: "Stage", site: "northlight.example.com", quote: 11850, crew: 14, note: "" },
        { id: "s3", name: "Hum Generators", kind: "Power", site: "hum.example.com", quote: 2380, crew: 2, note: "Two 60 kVA units" },
        { id: "s4", name: "Paper Lane", kind: "Print", site: "paperlane.example.com", quote: 640, crew: null, note: "Proof due March 2" },
        { id: "s5", name: "Tent and Table", kind: "Rental", site: "tentandtable.example.com", quote: 3975, crew: 6, note: "" },
        { id: "s6", name: "Early booking credit", kind: "Rental", site: "", quote: -350, crew: null, note: "Taken off the final bill" },
      ]}
    />
  );
}

const meeting = (id: string, day: string, from: string, to: string, title: string, tone?: CalendarEvent["tone"], people: string[] = [], join = false): CalendarEvent => ({
  id, title, start: `2026-02-${day}T${from}`, end: `2026-02-${day}T${to}`, tone, people: people.map((name) => ({ name })), link: join ? { label: "Join video call", href: "https://meet.example.com/room" } : undefined,
});
const meetings: CalendarEvent[] = [
  meeting("m1", "02", "09:00", "09:30", "Week plan", "blue", ["Ines Moreau", "Tom Achebe", "Yuki Tan"]),
  meeting("m2", "02", "13:00", "15:00", "Site visit, Harbour Street", "teal", ["Tom Achebe", "Dana Wolf"]),
  meeting("m3", "03", "10:00", "11:30", "Structural review", "orange", ["Yuki Tan", "Omar Haddad"], true),
  meeting("m4", "04", "09:00", "09:15", "Standup", "blue", ["Ines Moreau", "Tom Achebe"]),
  meeting("m5", "04", "10:00", "12:00", "Library facade, client call", "violet", ["Ines Moreau", "Omar Haddad", "Priya Nair", "Leo Brandt", "Dana Wolf"], true),
  meeting("m6", "04", "11:00", "12:00", "Planning office", "red", ["Tom Achebe"]),
  meeting("m7", "04", "14:30", "15:30", "Model workshop", "teal", ["Yuki Tan"]),
  meeting("m8", "04", "19:00", "21:00", "Lecture at the museum", "gray"),
  meeting("m9", "05", "09:30", "10:30", "Budget check", "orange", ["Dana Wolf"], true),
  meeting("m10", "05", "10:00", "11:00", "Timber supplier", "teal"),
  meeting("m11", "05", "10:15", "11:15", "Interview, junior architect", "violet", ["Priya Nair"]),
  meeting("m12", "06", "15:00", "16:00", "Friday crit", "violet", ["Ines Moreau", "Yuki Tan", "Leo Brandt"]),
  meeting("m13", "11", "09:00", "10:00", "Permit deadline", "red"),
  meeting("m14", "18", "13:00", "14:00", "Library handover", "blue"),
  meeting("m15", "24", "10:00", "12:00", "Quarter review", "orange"),
];

export const demos: Demo[] = [
  { slug: "stat-card", name: "Stat card", about: "One number, how it changed and a small chart; the whole card can be a link or a button.", Demo: Stats },
  { slug: "trend-chart", name: "Trend chart", about: "Values over time as a line, area, bars or sparkline, with the period before for comparison.", Demo: Trend },
  { slug: "kpi-chart", name: "KPI chart", about: "A headline number with a line for each part of it.", Demo: Kpi },
  { slug: "metering-chart", name: "Metering chart", about: "Usage per day with today still counting, and what each day was made of.", Demo: Metering },
  { slug: "token-forecast", name: "Token forecast", about: "What agents used week by week, what changed on the way and where it is heading.", Demo: Forecast },
  { slug: "model-usage", name: "Model usage", about: "Tokens, cost and requests by AI company, with a segment per model and what it went into.", Demo: () => <ModelUsage companies={companies} previous={{ tokens: 47_800_000, cost: 402, requests: 20_100 }} /> },
  { slug: "breakdown-chart", name: "Breakdown chart", about: "A set of records split two ways, with a table that repeats every number.", Demo: Tickets },
  { slug: "compact-breakdown", name: "Compact breakdown", about: "One total and its ranked parts, which trade places when the period changes.", Demo: Compact },
  { slug: "usage-meter", name: "Usage meter", about: "How much of a plan is used, what it went into, and a button that speaks up near the limit.", Demo: Usage },
  { slug: "data-table", name: "Data table", about: "A small table to edit in place, with ranges, copy and paste to a spreadsheet, undo and sorting.", Demo: Suppliers },
  { slug: "calendar", name: "Calendar", about: "Meetings by day, week, month or year, with who is in them and a link to join.", Demo: () => <Calendar events={meetings} today="2026-02-04T10:20" /> },
  { slug: "billing-schedule", name: "Billing schedule", about: "One phase of a contract: when it runs, what is billed and how often, with the total and invoices worked out live.", Demo: () => (
    <BillingSchedule
      title="Clinic rollout, billing" phase="First two clinics" defaultStart="2027-01-31" defaultDuration={12}
      catalog={[{ name: "On-site set-up", repeat: "once", price: 4800 }, { name: "Scheduling licence", repeat: "month", price: 1150 }, { name: "Support visits", repeat: "quarter", price: 720 }, { name: "Data backup", repeat: "year", price: 390 }]}
      defaultLines={[{ kind: "product", name: "On-site set-up", repeat: "once", price: 4800 }, { kind: "product", name: "Scheduling licence", repeat: "month", price: 1150 }, { kind: "product", name: "Support visits", repeat: "quarter", price: 720, billed: "end" }, { kind: "discount", percent: 8 }]}
    />
  ) },
];
