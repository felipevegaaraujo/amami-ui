import type { Demo } from "../groups";
import { useEffect, useState } from "react";
import { Combobox, type ComboboxOption } from "../../components/combobox";
import { DateRangePicker } from "../../components/date-range-picker";
import { CommandMenu, type CommandGroup } from "../../components/command-menu";
import { Dropzone } from "../../components/dropzone";
import { IntegrationPicker } from "../../components/integration-picker";
import { IntegrationSettings } from "../../components/integration-settings";
import { ProjectCard } from "../../components/project-card";
import { ScheduledRuns, type ScheduledTask } from "../../components/scheduled-runs";
import { Toaster, toast } from "../../components/toaster";
import { SetupGuide, type SetupGroup } from "../../components/setup-guide";
import { PromptLibrary, type PromptTemplate } from "../../components/prompt-library";
import { StepperChoices, StepperField, StepperForm, StepperInput, StepperReview, StepperSuccess, StepperTags, type Step } from "../../components/stepper-form";

const wait = (ms: number) => new Promise<void>((done) => setTimeout(done, ms));

const people: ComboboxOption[] = [
  { value: "maya", label: "Maya Chen", hint: "Product designer", avatar: true, group: "Design" },
  { value: "tomas", label: "Tomás Rivera", hint: "Brand designer", avatar: true, group: "Design" },
  { value: "sara", label: "Sara Okafor", hint: "Staff engineer", avatar: true, group: "Engineering" },
  { value: "jonas", label: "Jonas Lind", hint: "Backend engineer", avatar: true, group: "Engineering" },
  { value: "priya", label: "Priya Nair", hint: "Site reliability", avatar: true, group: "Engineering", keywords: ["sre", "on call"] },
  { value: "elif", label: "Elif Yilmaz", hint: "Head of product", avatar: true, group: "Product" },
];
const labels: ComboboxOption[] = [
  { value: "bug", label: "Bug", color: "#c50000" }, { value: "docs", label: "Docs", color: "#0070f3" },
  { value: "billing", label: "Billing", color: "#008573" }, { value: "speed", label: "Speed", color: "#d98200" },
];
function Pickers() {
  const [reviewers, setReviewers] = useState(["maya", "sara"]);
  return (
    <div style={{ display: "grid", gap: 20, maxWidth: 420 }}>
      <Combobox label="Reviewers" options={people} value={reviewers} onChange={setReviewers} placeholder="Add reviewers" maxVisibleTags={3} />
      <Combobox label="Labels" options={labels} defaultValue={["billing"]} creatable placeholder="Add a label" />
      <Combobox label="Owner" options={people} multiple={false} defaultValue={["elif"]} placeholder="Choose an owner" />
    </div>
  );
}

function Shop() {
  const [orders, setOrders] = useState(1284);
  useEffect(() => {
    if (orders >= 1290) return;
    const timer = setTimeout(() => setOrders((n) => n + 1), 3500);
    return () => clearTimeout(timer);
  }, [orders]);
  return (
    <IntegrationSettings
      name="Harbor Books store" count={orders} meta="Connected on March 4, 2026" onSave={() => wait(700)}
      defaultValues={{ siteUrl: "harborbooks.com", timeZone: "(GMT +01:00) Berlin", apiKey: "key_4f0c9d1e77a24b1c" }}
    />
  );
}

const prompts: PromptTemplate[] = [
  { id: "meeting", title: "Summarize a meeting", category: "Notes", body: "Summarize the meeting below for {audience} in under {length}. End with what {audience} should do next.", variables: { audience: { description: "who will read it" }, length: { default: "150 words" } } },
  { id: "error", title: "Explain an error", category: "Debugging", body: "Explain this {language} error in plain words, then show the smallest fix: {error}", variables: { language: { default: "Python" } } },
  { id: "outreach", title: "First email to a lead", category: "Sales", body: "Write a first email to {name} at {company}. Mention {reason} and ask for a short call.", variables: { reason: { description: "why you write now" } } },
  { id: "release", title: "Release notes", category: "Product", body: "Turn the merged changes since {version} into release notes for customers. Leave out internal work." },
];

type Workspace = { name: string; slug: string; invites: string[]; plan: string };
const plans = [
  { value: "free", title: "Free", aside: "$0", description: "3 agents, 1,000 runs a month" },
  { value: "pro", title: "Pro", aside: "$20 per seat", description: "Unlimited agents, 50,000 runs a month", badge: "Most picked" },
  { value: "team", title: "Scale", aside: "$60 per seat", description: "Single sign-on, audit log, your own limits" },
];
const steps: Step<Workspace>[] = [
  {
    id: "workspace", title: "Workspace", heading: "Name your workspace", description: "You can change both later.",
    render: ({ values, setValues }) => (
      <>
        <StepperField name="name" label="Workspace name"><StepperInput value={values.name} autoComplete="off" onChange={(e) => setValues({ name: e.target.value, slug: e.target.value.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-") })} /></StepperField>
        <StepperField name="slug" label="Workspace address"><StepperInput prefix="amami.app/" value={values.slug} autoComplete="off" onChange={(e) => setValues({ slug: e.target.value })} /></StepperField>
      </>
    ),
    validate: (v) => ({ name: v.name.trim() ? undefined : "Give your workspace a name", slug: /^[a-z0-9-]+$/.test(v.slug) ? undefined : "Use small letters, numbers and dashes" }),
  },
  { id: "team", title: "Team", heading: "Who works with you?", render: ({ values, setValues }) => <StepperField name="invites" label="Email addresses" optional hint="Press Enter after each one, or paste a list."><StepperTags value={values.invites} placeholder="ana@studio.com" onChange={(invites) => setValues({ invites })} /></StepperField> },
  { id: "plan", title: "Plan", heading: "Choose a plan", render: ({ values, setValues }) => <StepperChoices label="Plan" value={values.plan} options={plans} onChange={(plan) => setValues({ plan })} /> },
  {
    id: "review", title: "Review", heading: "Check and create",
    render: ({ values, goTo }) => <StepperReview onEdit={goTo} rows={[{ label: "Workspace", value: values.name, step: "workspace" }, { label: "Address", value: `amami.app/${values.slug}`, step: "workspace" }, { label: "Invites", value: values.invites.join(", ") || "Nobody yet", step: "team" }, { label: "Plan", value: plans.find((p) => p.value === values.plan)?.title, step: "plan" }]} />,
  },
];
function Onboarding() {
  return (
    <StepperForm<Workspace>
      steps={steps} initialValues={{ name: "", slug: "", invites: [], plan: "pro" }} submitLabel="Create workspace" onComplete={() => wait(1200)}
      success={(v, reset) => <StepperSuccess title={`${v.name} is ready`}><p>{v.invites.length ? `${v.invites.length} invited by email.` : "Invite people whenever you like."}</p><button type="button" className="ami-btn" style={{ marginTop: 12 }} onClick={reset}>Create another</button></StepperSuccess>}
    />
  );
}

const commands: CommandGroup[] = [
  { id: "suggestions", label: "Suggestions", commands: [
    { id: "reply", label: "Draft a reply to Ana", hint: "Unread for 2 hours", logo: "M" }, { id: "standup", label: "Write today's standup", hint: "From 6 commits", logo: "G" }, { id: "invoice", label: "Send invoice 2041", hint: "Due tomorrow", logo: "B" },
  ] },
  { id: "runs", label: "Runs", commands: [{ id: "new", label: "Start a run", keys: ["⌘", "N"], keywords: ["agent", "launch"] }, { id: "stop", label: "Stop all runs", keys: ["⌘", "."], keywords: ["pause", "halt"] }, { id: "logs", label: "Open the last log" }] },
  { id: "go", label: "Go to", commands: [{ id: "agents", label: "Agents", keys: ["G", "A"] }, { id: "budget", label: "Budget", keys: ["G", "B"] }, { id: "keys", label: "API keys", keywords: ["token", "secret"] }] },
];

const guide: SetupGroup[] = [
  { id: "account", title: "Confirm your account", tasks: [{ id: "email", label: "Confirm your email", done: true }] },
  { id: "agent", title: "Set up your first agent", tasks: [{ id: "name", label: "Give it a name and a job", done: true }, { id: "tools", label: "Choose the tools it may use" }, { id: "test", label: "Try it on one example" }] },
  { id: "team", title: "Bring in your team", tasks: [{ id: "invite", label: "Invite two people" }, { id: "limits", label: "Set a monthly limit" }] },
];

const Projects = () => (
  <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(min(100%, 280px), 1fr))", gap: 16, alignItems: "start", maxWidth: 680 }}>
    <ProjectCard
      title="Spring catalogue" status="progress" due="Mar 14" trigger="click" defaultOpen members={[{ name: "Noor" }, { name: "Felix" }, { name: "Ida" }]} action={{ label: "Open", onClick: () => {} }}
      tasks={[{ id: "cover", label: "Cover photo", done: true, assignee: "Noor" }, { id: "copy", label: "Product texts", done: true, assignee: "Felix" }, { id: "prices", label: "Check all prices", assignee: "Ida" }, { id: "layout", label: "Layout for print", assignee: "Noor" }, { id: "proof", label: "Final proof", assignee: "Felix" }]}
    />
    <ProjectCard
      title="Help center in Portuguese" status="review" due="Mar 28" members={[{ name: "Rui" }, { name: "Clara" }]}
      tasks={[{ id: "a", label: "Translate 40 articles", done: true, assignee: "Rui" }, { id: "b", label: "Replace screenshots", done: true, assignee: "Clara" }, { id: "c", label: "Read it once more", assignee: "Clara" }]}
    />
  </div>
);

function Messages() {
  useEffect(() => {
    const shown = [toast.info("A new version is ready", { toaster: "demo", description: "Reload when it suits you.", duration: Infinity }), toast.success("Report shared with 4 people", { toaster: "demo", duration: Infinity })];
    return () => shown.forEach((id) => toast.dismiss(id));
  }, []);
  const send = (fails: boolean) => toast.promise(wait(1800).then(() => { if (fails) throw new Error("The server didn't answer. Nothing was sent."); }), {
    loading: { title: "Sending the newsletter…", description: "412 people" },
    success: { title: "Newsletter sent", description: "412 people will have it within minutes." },
    error: (e) => ({ title: "Not sent", description: (e as Error).message }),
  }, { toaster: "demo" }).catch(() => {});
  return (
    <div className="ami" style={{ position: "relative", height: 340, padding: 16, border: "1px solid var(--line)", borderRadius: 12, overflow: "hidden" }}>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
        <button type="button" className="ami-btn" onClick={() => toast.success("Draft saved", { toaster: "demo" })}>Save draft</button>
        <button type="button" className="ami-btn" onClick={() => toast("Moved to trash", { toaster: "demo", description: "Invoice 2041.pdf", action: { label: "Undo", onClick: () => toast("Invoice 2041.pdf is back", { toaster: "demo" }) } })}>Delete file</button>
        <button type="button" className="ami-btn" onClick={() => send(false)}>Send</button>
        <button type="button" className="ami-btn" onClick={() => send(true)}>Send while offline</button>
      </div>
      <Toaster id="demo" inline />
    </div>
  );
}

const queue: ScheduledTask[] = [
  { id: "backup", title: "Nightly backup check", agent: "Ops", usage: 30, at: { day: 0, session: 0 }, detail: "Restores last night's backup and compares row counts." },
  { id: "metrics", title: "Weekly metrics report", agent: "Analyst", usage: 40, at: { day: 0, session: 2 }, detail: "Collects sign-ups, churn and revenue into one page." },
  { id: "oauth", title: "Move sign-in to OAuth 2.1", agent: "Coder", usage: 140, detail: "Replaces the old flow, updates tests and writes the migration notes." },
  { id: "flaky", title: "Fix flaky checkout test", agent: "Coder", usage: 35, detail: "Fails one run in nine since the date change." },
  { id: "docs", title: "Update API docs", agent: "Writer", usage: 25, detail: "Three endpoints changed last week." },
  { id: "churn", title: "Why did March churn rise?", agent: "Analyst", usage: 60, detail: "Looks at cancellations by plan and by reason." },
  { id: "deps", title: "Update dependencies", agent: "Ops", usage: 45, detail: "Minor versions only, one pull request." },
];

export const demos: Demo[] = [
  { slug: "combobox", name: "Combobox", about: "Type to narrow a list, pick one or many, and create what isn't there yet.", Demo: Pickers },
  { slug: "date-range-picker", name: "Date Range Picker", about: "A period from a preset or two clicks, with the period it is compared to on the same calendar.", Demo: () => <DateRangePicker /> },
  { slug: "dropzone", name: "Dropzone", about: "Files dropped in, each with its own progress, and a retry for the ones that fail.", Demo: () => <Dropzone accept={[".pdf", ".png", ".xlsx", ".mp3"]} autoplay /> },
  { slug: "integration-settings", name: "Integration Settings", about: "One connected service: switch it off, replace its key, fix its address. Changes wait until you save.", Demo: Shop },
  { slug: "prompt-library", name: "Prompt Library", about: "Saved prompts with blanks you fill in right inside the sentence.", Demo: () => <PromptLibrary templates={prompts} /> },
  { slug: "stepper-form", name: "Stepper Form", about: "A longer form in short steps, checked one at a time and reviewed before anything is created.", Demo: Onboarding },
  { slug: "command-menu", name: "Command Menu", about: "Find and run anything from one field. What matches nothing becomes a question to the assistant.", Demo: () => <CommandMenu groups={commands} /> },
  { slug: "integration-picker", name: "Integration Picker", about: "Find a service, see what connecting it brings, and switch it on.", Demo: () => <IntegrationPicker onExplore={() => {}} /> },
  { slug: "project-card", name: "Project Card", about: "A project in two lines that opens to its subtasks, people and status when you point at it.", Demo: Projects },
  { slug: "setup-guide", name: "Setup Guide", about: "First steps in small groups. Each step opens the next, and finished groups fold away.", Demo: () => <SetupGuide groups={guide} /> },
  { slug: "toaster", name: "Toaster", about: "Short messages that stack, fan out while you read them and wait until you are done.", Demo: Messages },
  { slug: "scheduled-runs", name: "Scheduled Runs", about: "Agent tasks fitted into a week of sessions, each with a usage limit. Drag one to put it somewhere else.", Demo: () => <ScheduledRuns tasks={queue} days={[{ name: "Mon", date: "4" }, { name: "Tue", date: "5" }, { name: "Wed", date: "6" }]} now={{ day: 0, session: 1 }} note="5-hour sessions" loop /> },
];
