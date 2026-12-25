import type { Demo } from "../groups";
import { useEffect, useRef, useState } from "react";
import { Avatar, AvatarGroup } from "../../components/avatar";
import { Badge } from "../../components/badge";
import { Card, CardContent, CardFooter, CardHeader } from "../../components/card";
import { ChangeSummary, type MetricChange } from "../../components/change-summary";
import { CodeBlock } from "../../components/code-block";
import { EmptyState } from "../../components/empty-state";
import { Kbd } from "../../components/kbd";
import { ProgressTracker } from "../../components/progress-tracker";
import { Loading, Skeleton } from "../../components/skeleton";
import { SmartRecommendation } from "../../components/smart-recommendation";
import { Spinner } from "../../components/spinner";
import { Kbd as TipKey, TipsPanel } from "../../components/tips-panel";
import { TreeView, type TreeNode } from "../../components/tree-view";

type Css = React.CSSProperties;
const grid = (min: number, gap = 16): Css => ({ display: "grid", gridTemplateColumns: `repeat(auto-fit, minmax(min(${min}px, 100%), 1fr))`, gap });
const line: Css = { display: "flex", flexWrap: "wrap", alignItems: "center", gap: 12 };
const stack = (gap = 16, maxWidth?: number): Css => ({ display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap, maxWidth });
const quiet: Css = { color: "var(--ami-muted)", fontSize: 12 };
const frame: Css = { border: "1px solid var(--ami-line)", borderRadius: 12, background: "var(--ami-surface)" };
const rowOf = (i: number): Css => ({ display: "flex", alignItems: "center", gap: 12, minHeight: 48, padding: "8px 16px", borderTop: i ? "1px solid var(--ami-line)" : undefined });
const cut: Css = { flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" };

const Glyph = ({ d }: { d: string }) => <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>;
const FOLDER = "M2.5 4h4L8 5.5h5.5V13h-11z", FOLDER_OPEN = "M2.5 12.5V4h4L8 5.5h4.5v2M2.5 12.5 4.5 7.5h10l-2 5z", FILE = "M4 2.5h5L12 5.5v8H4zM9 2.5v3h3";
const CLOCK = "M8 2.5a5.5 5.5 0 1 0 0 11 5.5 5.5 0 0 0 0-11M8 5v3.2l2 1.3", PLUS = "M8 3v10M3 8h10", MORE = "M3 8h.01M8 8h.01M13 8h.01", CHECK = "M3 8.5 6.5 12 13 4.5", SEARCH = "M7 3a4 4 0 1 0 0 8 4 4 0 0 0 0-8M10 10l3.5 3.5";

/** `end` pushes it to the end of its row */
const Button = ({ primary, end, ...props }: React.ComponentProps<"button"> & { primary?: boolean; end?: boolean }) => (
  <span className="ami" style={{ display: "inline-flex", marginInlineStart: end ? "auto" : undefined }}><button type="button" className="ami-btn" data-kind={primary ? "primary" : undefined} {...props} /></span>
);
function Pick<T extends string>({ label, options, value, onPick }: { label: string; options: readonly T[]; value: T; onPick: (v: T) => void }) {
  return <div role="group" aria-label={label} style={{ ...line, gap: 8 }}>{options.map((o) => <Button key={o} aria-pressed={value === o} style={value === o ? { borderColor: "var(--ami-ink)" } : undefined} onClick={() => onPick(o)}>{o}</Button>)}</div>;
}

const plans = [
  { id: "draft", name: "Ask first", about: "Drafts every reply and waits for you to send it." },
  { id: "simple", name: "Send the easy ones", about: "Answers password and invoice questions alone." },
  { id: "all", name: "Send everything", about: "Hands over to a person only when a customer asks." },
];
function Cards() {
  const [plan, setPlan] = useState("simple");
  return (
    <div style={stack()}>
      <ul style={{ ...grid(220), margin: 0, padding: 0, listStyle: "none" }}>
        {plans.map((p) => (
          <Card key={p.id} as="li" interactive selected={plan === p.id}>
            <CardHeader titleAs="p" title={<button type="button" aria-pressed={plan === p.id} onClick={() => setPlan(p.id)}>{p.name}</button>} description={p.about} action={plan === p.id && <Glyph d={CHECK} />} />
          </Card>
        ))}
      </ul>
      <div style={grid(300)}>
        <Card>
          <CardHeader icon={<Avatar kind="agent" seed="support" name="Support triage" size={24} aria-hidden />} title="Support triage" description="Sorts new tickets and drafts the first reply" action={<span className="ami"><button type="button" className="ami-btn" data-kind="quiet" aria-label="More" style={{ padding: "0 7px" }}><Glyph d={MORE} /></button></span>}>
            <Badge tone="info" live>Running</Badge><Badge>Email</Badge>
          </CardHeader>
          <CardContent>142 tickets this week, 137 of them solved without a person.</CardContent>
          <CardFooter>Started 2 minutes ago<Button end>Open</Button></CardFooter>
        </Card>
        <Card as="section">
          <CardHeader title="Working hours" description="Replies wait outside these hours." />
          <CardContent>
            <dl style={{ display: "grid", gridTemplateColumns: "1fr auto", gap: "6px 16px" }}><dt>Monday to Friday</dt><dd>8:00 to 18:00</dd><dt>Saturday</dt><dd>9:00 to 13:00</dd><dt>Sunday</dt><dd>Closed</dd></dl>
          </CardContent>
          <CardFooter>Berlin time<Button end>Change</Button></CardFooter>
        </Card>
      </div>
    </div>
  );
}

const photo = (a: string, b: string) => `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40"><path fill="${a}" d="M0 0h40v40H0z"/><circle cx="20" cy="16" r="7" fill="${b}"/><path d="M6 40c0-9 6-14 14-14s14 5 14 14z" fill="${b}"/></svg>`)}`;
const team = [
  { name: "Mara Lindqvist", role: "Design", status: "online", src: photo("#d9cfc3", "#5b4a3d") },
  { name: "Jonas Weber", role: "Support", status: "away" },
  { name: "Aiko Tanaka", role: "Data", status: "busy", src: photo("#c5d3d6", "#33484f") },
] as const;
function Avatars() {
  const [working, setWorking] = useState(true);
  const [pictures, setPictures] = useState(false);
  useEffect(() => { const t = setTimeout(() => setPictures(true), 900); return () => clearTimeout(t); }, []);
  return (
    <div style={grid(280)}>
      <div style={frame}>
        {team.map((p, i) => (
          <div key={p.name} style={rowOf(i)}>
            <Avatar name={p.name} status={p.status} src={pictures && "src" in p ? p.src : undefined} />
            <span style={cut}>{p.name}</span><span style={quiet}>{p.role}</span>
          </div>
        ))}
        <div style={rowOf(1)}>
          <Avatar kind="agent" seed="triage" name="Triage agent" working={working} />
          <span style={cut}>Triage agent</span><Button onClick={() => setWorking(!working)}>{working ? "Pause" : "Resume"}</Button>
        </div>
      </div>
      <div style={{ ...frame, ...stack(20), alignContent: "center", padding: 20 }}>
        <div style={line}>
          <AvatarGroup aria-label="9 reviewers" total={9}>{team.map((p) => <Avatar key={p.name} name={p.name} src={"src" in p ? p.src : undefined} />)}<Avatar kind="agent" seed="triage" name="Triage agent" /></AvatarGroup>
          <span style={quiet}>9 reviewers</span>
        </div>
        <div style={line}>
          <AvatarGroup size={24} max={3} aria-label="5 people in the room">{["Ines Duarte", "Tom Okafor", "Lea Brandt", "Sam Rossi", "Yuki Mori"].map((n) => <Avatar key={n} name={n} />)}</AvatarGroup>
          <span style={quiet}>5 in the room</span>
        </div>
        <div style={line}>{([20, 24, 32, 40] as const).map((s) => <Avatar key={s} size={s} name="Christopher Montgomery III" />)}{([20, 24, 32, 40] as const).map((s) => <Avatar key={s} size={s} shape="square" name="Northwind Trading" />)}</div>
        <div style={line}>{([["research", "var(--c1)"], ["billing", "var(--c2)"], ["release", "var(--c3)"], ["docs", "var(--c4)"], ["quality", "var(--c5)"]] as const).map(([s, c]) => <Avatar key={s} kind="agent" seed={s} color={c} name={`${s} agent`} />)}<Avatar /></div>
      </div>
    </div>
  );
}

function Badges() {
  const [done, setDone] = useState(false);
  return (
    <div style={stack(16, 560)}>
      <div style={frame}>
        {([
          ["Weekly usage report", done ? <Badge key="d" tone="success">Done</Badge> : <Badge key="r" tone="info" live>Running</Badge>],
          ["Refund for order 4418", <Badge key="w" tone="warning" dot>Needs you</Badge>],
          ["Import supplier list", <Badge key="f" tone="danger" dot>Failed</Badge>],
          ["Translate the help centre", <Badge key="q">Queued</Badge>],
        ] as const).map(([title, badge], i) => <div key={title} style={rowOf(i)}><span style={cut}>{title}</span>{badge}</div>)}
      </div>
      <div style={line}>
        <Button onClick={() => setDone(!done)}>{done ? "Run the report again" : "Finish the report"}</Button>
        <Badge size="md" tone="purple">Beta</Badge><Badge size="md" icon={<Glyph d={CLOCK} />}>Nightly</Badge><Badge size="md" tone="success" icon={<Glyph d={CHECK} />}>Verified</Badge>
        <Badge count={3} aria-label="3 unread" /><Badge count={128} tone="danger" aria-label="128 errors" />
      </div>
    </div>
  );
}

const shortcuts: [string, string[]][] = [["Search runs and files", ["mod", "K"]], ["Start the run", ["mod", "enter"]], ["Approve and go to the next", ["shift", "A"]], ["Show all shortcuts", ["?"]]];
function Keys() {
  const [os, setOs] = useState<"Mac" | "Windows">("Mac");
  const platform = os === "Mac" ? "mac" : "other";
  return (
    <div style={stack(16, 480)}>
      <Pick label="Keyboard" options={["Mac", "Windows"]} value={os} onPick={setOs} />
      <div style={frame}>{shortcuts.map(([what, keys], i) => <div key={what} style={rowOf(i)}><span style={cut}>{what}</span><Kbd size="md" keys={keys} platform={platform} /></div>)}</div>
      <div style={line}><span>Press <Kbd keys="esc" platform={platform} /> to close.</span><Button primary>Run<Kbd keys={["mod", "enter"]} platform={platform} /></Button></div>
    </div>
  );
}

const reviewer = `import { defineAgent } from "@acme/agents";

export const reviewer = defineAgent({
  name: "Code reviewer",
  model: "claude-opus-5-6",
  tools: ["github", "linear"],
  // Ask before anything leaves the repo
  approval: { required: true, timeout: "2h" },
  maxSteps: 24,
  instructions: "Read the whole diff first. Comment only on what would break, and say how to fix it.",
});
`;
const Code = () => (
  <div style={stack(16, 720)}>
    <CodeBlock language="ts" filename="agents/reviewer.ts" showLineNumbers highlightLines={[7, 8]} code={reviewer} />
    <div style={{ ...grid(300), alignItems: "start" }}>
      <CodeBlock language="bash" code={"# Add one component\nnpx shadcn add ./registry/code-block.json"} wrap />
      <CodeBlock language="json" code={'{\n  "status": "done",\n  "steps": 14,\n  "cost": 0.38\n}'} />
    </div>
  </div>
);

const people = [["Mara Lindqvist", "Asked for the March invoice"], ["Jonas Weber", "Can't sign in on a new phone"], ["Aiko Tanaka", "Wants to move to the yearly plan"]];
function Loader() {
  const [ready, setReady] = useState(false);
  useEffect(() => { if (ready) return; const t = setTimeout(() => setReady(true), 2600); return () => clearTimeout(t); }, [ready]);
  return (
    <div style={{ ...stack(16, 520), justifyItems: "start" }}>
      <div style={{ ...frame, width: "100%" }}>
        {ready ? people.map(([name, text], i) => (
          <div key={name} style={rowOf(i)}><Avatar name={name} /><div style={{ flex: 1, minWidth: 0 }}><div>{name}</div><div style={{ color: "var(--ami-muted)" }}>{text}</div></div></div>
        )) : (
          <Loading label="Loading messages">
            {[[112, 196], [92, 212], [104, 232]].map(([a, b], i) => (
              <div key={i} style={rowOf(i)}><Skeleton width={32} height={32} radius="50%" /><div style={{ flex: 1, minWidth: 0 }}><Skeleton line width={a} height={10} /><Skeleton line width={b} height={10} /></div></div>
            ))}
          </Loading>
        )}
      </div>
      <Button aria-disabled={!ready} onClick={() => setReady(false)}>Load again</Button>
    </div>
  );
}

function Spinners() {
  const [step, setStep] = useState<"off" | "busy" | "on">("off");
  useEffect(() => { if (step !== "busy") return; const t = setTimeout(() => setStep("on"), 2400); return () => clearTimeout(t); }, [step]);
  return (
    <div style={stack(16, 480)}>
      <div style={frame}>
        <div style={rowOf(0)}><Glyph d={CHECK} /><span style={cut}>Read 24 pages</span><span style={quiet}>Done</span></div>
        <div style={rowOf(1)}><Spinner size={16} style={{ color: "var(--ami-accent)" }} /><span style={cut}>Compare prices</span><span style={quiet}>Running</span></div>
      </div>
      <div style={line}>
        <Button aria-disabled={step === "busy"} style={{ minWidth: 148 }} onClick={() => step !== "busy" && setStep(step === "on" ? "off" : "busy")}>{step === "busy" ? <Spinner /> : <Glyph d={step === "on" ? CHECK : PLUS} />}{step === "busy" ? "Connecting" : step === "on" ? "Disconnect" : "Connect GitHub"}</Button>
        <Button primary><Spinner />Saving</Button>
        {[12, 20, 28].map((s) => <Spinner key={s} size={s} label={`Checking, ${s} pixels`} />)}
      </div>
    </div>
  );
}

function Empty() {
  const [count, setCount] = useState(0);
  const [find, setFind] = useState("payroll");
  return (
    <div style={grid(300)}>
      {count ? (
        <div style={{ ...frame, alignSelf: "start" }}><div style={rowOf(0)}><Glyph d={CLOCK} /><span style={cut}>Weekly report, Mondays at 8:00</span><Button onClick={() => setCount(0)}>Delete</Button></div></div>
      ) : (
        <EmptyState icon={<Glyph d={CLOCK} />} title="No schedules yet" text="Runs you ask an agent to repeat show up here, with their next time." action={<Button onClick={() => setCount(1)}><Glyph d={PLUS} />New schedule</Button>} />
      )}
      <div style={{ ...frame, minHeight: 260 }}>
        {find ? <EmptyState bare tall icon={<Glyph d={SEARCH} />} title={`Nothing matches "${find}"`} text="Try another word, or show every file again." action={<Button onClick={() => setFind("")}>Clear the search</Button>} />
          : <>{["Budget 2027.xlsx", "Contract, signed.pdf", "Team photo.jpg"].map((f, i) => <div key={f} style={rowOf(i)}><Glyph d={FILE} /><span style={cut}>{f}</span></div>)}<div style={rowOf(1)}><Button onClick={() => setFind("payroll")}>Search for payroll</Button></div></>}
      </div>
    </div>
  );
}

const Progress = () => (
  <div style={{ ...grid(280), alignItems: "start" }}>
    <ProgressTracker autoPlay title="Set up your workspace" steps={[{ id: "invite", label: "Invite your team", done: true }, { id: "tools", label: "Connect the tools you already use" }, { id: "agent", label: "Create your first agent" }, { id: "limit", label: "Set a monthly spending limit, so nobody gets a surprise at the end of the month" }]} />
    <ProgressTracker title="Before you go on holiday" steps={[{ id: "reply", label: "Turn on the away reply", done: true }, { id: "hand", label: "Hand open tickets to Jonas", done: true }, { id: "key", label: "Leave the key at the desk" }]} />
  </div>
);

const folder = { icon: <Glyph d={FOLDER} />, openIcon: <Glyph d={FOLDER_OPEN} /> };
const file = (id: string, meta?: string): TreeNode => ({ id, label: id.split("/").pop()!, meta, icon: <Glyph d={FILE} /> });
const files: TreeNode[] = [
  { id: "prompts", label: "prompts", ...folder, children: [
    file("prompts/system.md", "4 KB"),
    { id: "prompts/tools", label: "tools", ...folder, children: [file("prompts/tools/search.md", "1 KB"), file("prompts/tools/calendar.md", "2 KB")] },
    file("prompts/a-very-long-name-for-an-example-conversation-with-a-customer.md", "11 KB"),
  ] },
  { id: "runs", label: "runs", meta: "3", ...folder, children: [file("runs/monday.json", "18 KB"), file("runs/tuesday.json", "21 KB"), { ...file("runs/wednesday.json", "expired"), disabled: true }] },
  { id: "exports", label: "exports", ...folder, children: [] },
  file("agent.yaml", "2 KB"), file("README.md", "3 KB"),
];
function Tree() {
  const [picked, setPicked] = useState<string | null>("prompts/tools/search.md");
  return (
    <div style={{ ...frame, maxWidth: 340, padding: 8 }}>
      <TreeView aria-label="Workspace" items={files} defaultExpanded={["prompts", "prompts/tools"]} selected={picked} onSelect={setPicked} />
      <p style={{ ...quiet, margin: "8px -8px -8px", padding: "9px 16px", borderTop: "1px solid var(--ami-line)", overflowWrap: "anywhere" }}>{picked ?? "Nothing picked"}</p>
    </div>
  );
}

function Tips() {
  const [open, setOpen] = useState(true);
  const again = useRef<HTMLButtonElement>(null);
  useEffect(() => { if (!open) again.current?.focus(); }, [open]);
  if (!open) return <Button ref={again} onClick={() => setOpen(true)}>Show the tips again</Button>;
  return (
    <TipsPanel
      title="Get more out of your inbox" onClose={() => setOpen(false)}
      tips={[
        { id: "search", title: "Find anything", description: <>Press <TipKey>⌘ K</TipKey> to jump to a run, a file or a person.</>, action: "Try it", doneLabel: "Tried" },
        { id: "digest", title: "One email a day", description: "Get what your agents did in a single morning message.", action: "Turn on", doneLabel: "On" },
        { id: "phone", title: "Approve from your phone", description: "Say yes or no without opening your laptop.", action: "Send me the link", doneLabel: "Link sent", onAction: () => new Promise((r) => setTimeout(r, 900)) },
        { id: "team", title: "Bring your team", description: "Shared agents, shared limits and one bill.", action: "Invite people", doneLabel: "Invited", primary: true },
      ]}
    />
  );
}

const Suggest = () => (
  <SmartRecommendation
    title="Suggested sync"
    options={[
      { id: "incremental", label: "Sync only what changed", reason: "4% of rows changed since last night, so this takes about 2 minutes instead of 50.", signal: 3 },
      { id: "nightly", label: "Full copy every night", reason: "Rebuilds every table while nobody works. Reports are up to a day old.", signal: 2 },
      { id: "live", label: "Follow every change", reason: "Always up to date, but costs more than your last six syncs together.", signal: 1 },
    ]}
  />
);

const weeks: Record<string, MetricChange[]> = {
  "This week": [
    { label: "Active users", change: "Up 6.1% to 18.2k", tone: "good" }, { label: "Cancellations", change: "Down to 2.1% from 2.6%", tone: "good" },
    { label: "Support tickets", change: "Up 14% to 312", tone: "bad" }, { label: "Time to first reply", change: "Still 4 minutes" },
  ],
  "Last week": [
    { label: "Active users", change: "Up 1.4% to 17.2k", tone: "good" }, { label: "Cancellations", change: "Up to 2.6% from 2.2%", tone: "bad" },
    { label: "Support tickets", change: "Down 8% to 274", tone: "good" }, { label: "Time to first reply", change: "Down to 4 minutes from 7", tone: "good" },
  ],
};
function Changes() {
  const [week, setWeek] = useState("This week");
  return <div style={stack(16, 520)}><Pick label="Period" options={Object.keys(weeks)} value={week} onPick={setWeek} /><ChangeSummary period={week} changes={weeks[week]} /></div>;
}

export const demos: Demo[] = [
  { slug: "card", name: "Card", about: "A plain container for one thing, which can be a single click target or show that it is picked.", Demo: Cards },
  { slug: "avatar", name: "Avatar", about: "A picture or initials for a person, a square for a workspace and a pixel mark for an agent.", Demo: Avatars },
  { slug: "badge", name: "Badge", about: "One or two words for the state of a row, or a small count.", Demo: Badges },
  { slug: "kbd", name: "Kbd", about: "A keyboard shortcut in one chip, with the right keys for a Mac or a PC.", Demo: Keys },
  { slug: "code-block", name: "Code Block", about: "Code to read and copy, with line numbers and marked lines.", Demo: Code },
  { slug: "skeleton", name: "Skeleton", about: "Grey shapes that hold the place of content until it arrives.", Demo: Loader },
  { slug: "spinner", name: "Spinner", about: "A turning arc for something that works right now and ends on its own.", Demo: Spinners },
  { slug: "empty-state", name: "Empty State", about: "What a list shows while it has nothing, and the first step to fill it.", Demo: Empty },
  { slug: "progress-tracker", name: "Progress Tracker", about: "A short checklist whose bar fills with every tick.", Demo: Progress },
  { slug: "tree-view", name: "Tree View", about: "Folders and files you can walk through with the mouse or the arrow keys.", Demo: Tree },
  { slug: "tips-panel", name: "Tips Panel", about: "Short tips with one action each, which show once they are done.", Demo: Tips },
  { slug: "smart-recommendation", name: "Smart Recommendation", about: "One suggestion with its reason, other choices behind it and a way back.", Demo: Suggest },
  { slug: "change-summary", name: "Change Summary", about: "What moved since last time, one line per number.", Demo: Changes },
];
