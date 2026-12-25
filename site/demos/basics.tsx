import type { Demo } from "../groups";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Button } from "../../components/button";
import { Checkbox } from "../../components/checkbox";
import { FormField } from "../../components/form-field";
import { IconButton } from "../../components/icon-button";
import { NumberInput } from "../../components/number-input";
import { OtpInput, type OtpStatus } from "../../components/otp-input";
import { Rating, type Thumb } from "../../components/rating";
import { SegmentedControl } from "../../components/segmented-control";
import { Select, type SelectOption } from "../../components/select";
import { Switch } from "../../components/switch";
import { TextArea } from "../../components/text-area";
import { TextField } from "../../components/text-field";
import { ToggleGroup } from "../../components/toggle-group";

const PATHS = {
  check: "M3 8.5 6.5 12 13 4.5", plus: "M8 3v10M3 8h10", search: "M7 3a4 4 0 1 0 0 8 4 4 0 0 0 0-8M10 10l3.5 3.5", down: "M4 6l4 4 4-4",
  rocket: "M8 13V3M4 7l4-4 4 4", trash: "M3 4.5h10M6 4.5V3h4v1.5M4.5 4.5 5 13h6l.5-8.5", filter: "M2.5 4h11M4.5 8h7M6.5 12h3", pin: "M6 2.5h4l-.5 4 2 2.5h-7l2-2.5zM8 9v4.5",
  sort: "M5 3v10M2.5 10.5 5 13l2.5-2.5M11 13V3M8.5 5.5 11 3l2.5 2.5", more: "M3 8h.01M8 8h.01M13 8h.01", list: "M3 4h10M3 8h10M3 12h10", grid: "M3 3h4v4H3zM9 3h4v4H9zM3 9h4v4H3zM9 9h4v4H9z",
  bold: "M5 3h3.5a2.4 2.4 0 0 1 0 4.8H5zM5 7.8h4.2a2.6 2.6 0 0 1 0 5.2H5z", italic: "M9.5 3h-3M9.5 13h-3M8.8 3 7.2 13", code: "M5.5 4.5 2 8l3.5 3.5M10.5 4.5 14 8l-3.5 3.5",
  clock: "M8 2.5a5.5 5.5 0 1 0 0 11 5.5 5.5 0 0 0 0-11M8 5v3.2l2 1.3", bolt: "M9 2 3.5 9H8l-1 5 5.5-7H8z", scale: "M8 3v10M5 13h6M3 5h10M3 5 1.5 9h3zM13 5l-1.5 4h3z",
};
const Ico = ({ name }: { name: keyof typeof PATHS }) => (
  <svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" strokeWidth={name === "more" ? 2 : 1.4} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={PATHS[name]} /></svg>
);

/** Rows of a component's variants, with what they show at the start. */
const Sheet = ({ children }: { children: ReactNode }) => <div style={{ display: "grid", gap: 20 }}>{children}</div>;
const Line = ({ name, children }: { name: string; children: ReactNode }) => (
  <div style={{ display: "flex", flexWrap: "wrap", gap: "6px 16px", alignItems: "center" }}>
    <span style={{ flex: "none", width: 88, color: "var(--ami-muted)", fontSize: 12 }}>{name}</span>
    <div style={{ display: "flex", flex: "1 1 256px", minWidth: 0, flexWrap: "wrap", gap: 8, alignItems: "center" }}>{children}</div>
  </div>
);
const Pair = ({ children }: { children: ReactNode }) => <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 280px), 1fr))", gap: "20px 32px", alignItems: "start", maxWidth: 760 }}>{children}</div>;

/** setTimeout that is cleared when the demo goes away. */
function useLater() {
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  return (work: () => void, ms: number) => { clearTimeout(timer.current); timer.current = setTimeout(work, ms); };
}

function Buttons() {
  const [phase, setPhase] = useState<"ready" | "busy" | "done">("ready");
  const later = useLater();
  const deploy = () => {
    if (phase === "done") return setPhase("ready");
    setPhase("busy");
    later(() => setPhase("done"), 1800);
  };
  return (
    <Sheet>
      <Line name="Kinds">
        <Button loading={phase === "busy"} icon={<Ico name={phase === "done" ? "check" : "rocket"} />} onClick={deploy}>{{ ready: "Deploy agent", busy: "Deploying", done: "Deployed" }[phase]}</Button>
        <Button variant="secondary">Save draft</Button>
        <Button variant="ghost">Cancel</Button>
        <Button variant="destructive" icon={<Ico name="trash" />}>Delete agent</Button>
      </Line>
      <Line name="Sizes">
        <Button variant="secondary" size="sm" icon={<Ico name="plus" />}>Add tool</Button>
        <Button variant="secondary" icon={<Ico name="plus" />}>Add tool</Button>
        <Button variant="secondary" size="lg" icon={<Ico name="plus" />}>Add tool</Button>
      </Line>
      <Line name="States">
        <Button disabled>Deploy agent</Button>
        <Button variant="secondary" disabled>Save draft</Button>
        <Button variant="secondary" loading>Connecting</Button>
        <Button variant="secondary" iconRight={<Ico name="down" />}>Export</Button>
        <Button variant="secondary" icon={<Ico name="search" />} aria-label="Search" />
      </Line>
    </Sheet>
  );
}

function IconButtons() {
  const [pinned, setPinned] = useState(true);
  const [sorted, setSorted] = useState(false);
  return (
    <Sheet>
      <Line name="Outlined">
        <IconButton variant="secondary" icon={<Ico name="filter" />} label="Filter" />
        <IconButton variant="secondary" icon={<Ico name="sort" />} label="Newest first" pressed={sorted} onClick={() => setSorted(!sorted)} />
        <IconButton variant="secondary" icon={<Ico name="pin" />} label="Pinned runs only" pressed={pinned} onClick={() => setPinned(!pinned)} />
        <IconButton variant="primary" icon={<Ico name="plus" />} label="New run" />
      </Line>
      <Line name="Quiet">
        <IconButton icon={<Ico name="search" />} label="Search runs" />
        <IconButton icon={<Ico name="trash" />} label="Delete run" />
        <IconButton icon={<Ico name="more" />} label="More actions" />
        <IconButton icon={<Ico name="rocket" />} label="Share run" disabled />
      </Line>
      <Line name="Sizes">
        <IconButton variant="secondary" size="sm" icon={<Ico name="plus" />} label="Add step, small" />
        <IconButton variant="secondary" icon={<Ico name="plus" />} label="Add step" />
        <IconButton variant="secondary" size="lg" icon={<Ico name="plus" />} label="Add step, large" />
      </Line>
    </Sheet>
  );
}

function Toggles() {
  const [status, setStatus] = useState(["running", "needs"]);
  const [by, setBy] = useState<string | null>("agent");
  return (
    <Sheet>
      <Line name="Several">
        <ToggleGroup aria-label="Show runs" value={status} onChange={setStatus} items={[{ value: "running", label: "Running" }, { value: "needs", label: "Needs you" }, { value: "done", label: "Done" }, { value: "failed", label: "Failed" }]} />
      </Line>
      <Line name="One or none">
        <ToggleGroup type="single" variant="buttons" aria-label="Group by" value={by} onChange={setBy} items={[{ value: "agent", label: "Agent" }, { value: "model", label: "Model" }, { value: "day", label: "Day" }, { value: "team", label: "Team", disabled: true }]} />
      </Line>
      <Line name="Icons">
        <ToggleGroup aria-label="Text style" defaultValue={["bold"]} items={[{ value: "bold", icon: <Ico name="bold" />, ariaLabel: "Bold" }, { value: "italic", icon: <Ico name="italic" />, ariaLabel: "Italic" }, { value: "code", icon: <Ico name="code" />, ariaLabel: "Code" }]} />
        <ToggleGroup size="sm" aria-label="Weekdays" defaultValue={["mon", "wed"]} items={["Mon", "Tue", "Wed", "Thu", "Fri"].map((d) => ({ value: d.toLowerCase(), label: d }))} />
      </Line>
    </Sheet>
  );
}

const inbox = { review: "Two pull requests wait for a second look.", mentions: "Priya asked you about the retry limit.", done: "Everything from this week is closed." };
function Segments() {
  const [tab, setTab] = useState("review");
  const [unread, setUnread] = useState(9);
  return (
    <Sheet>
      <Line name="Pill">
        <SegmentedControl aria-label="View" options={[{ value: "list", label: "List" }, { value: "board", label: "Board" }, { value: "calendar", label: "Calendar" }, { value: "map", label: "Map", disabled: true }]} />
        <SegmentedControl aria-label="Layout" defaultValue="grid" options={[{ value: "list", icon: <Ico name="list" />, ariaLabel: "Rows" }, { value: "grid", icon: <Ico name="grid" />, ariaLabel: "Tiles" }]} />
      </Line>
      <Line name="Tabs">
        <div style={{ flex: 1, minWidth: 0 }}>
          <SegmentedControl
            kind="tabs" variant="underline" aria-label="Inbox" value={tab} onChange={setTab}
            options={[{ value: "review", label: "To review", count: 2, controls: "seg-panel" }, { value: "mentions", label: "Mentions", count: unread, controls: "seg-panel" }, { value: "done", label: "Done", badge: "New", controls: "seg-panel" }]}
          />
          <div id="seg-panel" role="tabpanel" aria-label="Inbox" style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 8, minHeight: 48, color: "var(--ami-body)" }}>
            {inbox[tab as keyof typeof inbox]}
            {tab === "mentions" && <Button size="sm" variant="secondary" onClick={() => setUnread(unread + 1)}>Add a mention</Button>}
          </div>
        </div>
      </Line>
      <Line name="Full width">
        <div style={{ flex: 1, minWidth: 0, maxWidth: 420 }}><SegmentedControl fullWidth size="lg" aria-label="Billing" defaultValue="year" options={[{ value: "month", label: "Monthly" }, { value: "year", label: "Yearly", badge: "-20%" }]} /></div>
      </Line>
    </Sheet>
  );
}

const topics = [["mentions", "Mentions"], ["approvals", "Approvals"], ["summary", "Weekly summary"]];
function Checkboxes() {
  const [picked, setPicked] = useState(["approvals"]);
  const [agreed, setAgreed] = useState(false);
  const [asked, setAsked] = useState(false);
  const all = picked.length === topics.length;
  return (
    <Pair>
      <fieldset style={{ display: "grid", gap: 10, minWidth: 0, margin: 0, padding: 0, border: 0 }}>
        <legend style={{ padding: "0 0 10px", fontWeight: 500 }}>Email me about</legend>
        <Checkbox label="Everything" checked={all} indeterminate={!all && picked.length > 0} onChange={() => setPicked(all ? [] : topics.map(([id]) => id))} />
        {topics.map(([id, name]) => <Checkbox key={id} label={name} checked={picked.includes(id)} onChange={(e) => setPicked((p) => (e.target.checked ? [...p, id] : p.filter((x) => x !== id)))} style={{ marginLeft: 24 }} />)}
        <Checkbox label="Text messages" description="Add a phone number first." disabled style={{ marginLeft: 24 }} />
      </fieldset>
      <div style={{ display: "grid", gap: 12 }}>
        <Checkbox variant="card" label="Keep a copy of every run" description="Stored for 30 days, then deleted." defaultChecked />
        <Checkbox variant="card" label="Share runs with support" description="Only when you open a ticket." />
        <Checkbox label="I may process this data" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} error={asked && !agreed ? "Tick this before you import." : undefined} />
        <div><Button size="sm" variant="secondary" onClick={() => setAsked(true)}>Import contacts</Button></div>
      </div>
    </Pair>
  );
}

function Switches() {
  return (
    <Pair>
      <div style={{ display: "grid", gap: 16 }}>
        <Switch placement="end" label="Daily digest" description="Approvals waiting, runs that finished or failed" defaultChecked />
        <Switch placement="end" label="Pause at night" description="Agents finish their step and stop from 22:00 to 07:00" />
        <Switch placement="end" label="Single sign-on" description="Part of the Team plan" disabled />
      </div>
      <div style={{ display: "grid", gap: 12 }}>
        <Switch label="Web search" defaultChecked />
        <Switch label="Extended thinking" />
        <Switch size="sm" label="Compact rows" defaultChecked />
        <Switch size="sm" label="Show timestamps" />
      </div>
    </Pair>
  );
}

function Ratings() {
  const [stars, setStars] = useState<number | null>(3);
  const [thumb, setThumb] = useState<Thumb | null>(null);
  return (
    <Sheet>
      <Line name="Stars">
        <Rating aria-label="Rate this run" value={stars} onValueChange={setStars} />
        <span style={{ color: "var(--ami-muted)" }}>{stars ? ["Not usable", "Needed a rewrite", "Some edits", "Small edits", "Used as is"][stars - 1] : "Not rated"}</span>
      </Line>
      <Line name="Thumbs">
        <Rating variant="thumbs" value={thumb} onValueChange={setThumb} />
        <span style={{ color: "var(--ami-muted)" }}>{thumb === "up" ? "Thanks, noted." : thumb === "down" ? "Thanks, we will look at it." : "Was this answer right?"}</span>
      </Line>
      <Line name="Read-only">
        <Rating readOnly size="sm" value={4.5} aria-label="Average rating" />
        <span style={{ color: "var(--ami-muted)" }}>4.5 from 128 ratings</span>
      </Line>
      <Line name="Sizes"><Rating size="sm" defaultValue={2} aria-label="Speed" /><Rating defaultValue={2} aria-label="Accuracy" /><Rating size="lg" defaultValue={2} aria-label="Tone" /><Rating disabled defaultValue={2} aria-label="Cost" /></Line>
    </Sheet>
  );
}

const models: SelectOption[] = [
  { value: "auto", label: "Auto", description: "Picks a model for each message", icon: <Ico name="scale" /> },
  { value: "opus", label: "Claude Opus 5.6", description: "For hard, long questions", icon: <Ico name="clock" /> },
  { value: "haiku", label: "Claude Haiku 5.5", description: "Fast answers, low cost", icon: <Ico name="bolt" /> },
  { value: "own", label: "Your own model", description: "Add an endpoint first", icon: <Ico name="plus" />, disabled: true },
];
const zones = ["Amsterdam", "Berlin", "Bogotá", "Lagos", "Lima", "Lisbon", "London", "Madrid", "Mexico City", "Nairobi", "New York", "São Paulo", "Seoul", "Singapore", "Sydney", "Tokyo"].map((label) => ({ value: label, label }));
function Selects() {
  const [model, setModel] = useState<string | null>("auto");
  const [role, setRole] = useState<string | null>(null);
  return (
    <Pair>
      <Select label="Default model" options={models} value={model} onChange={setModel} hint="Used for new agents." />
      <Select label="Time zone" options={zones} defaultValue="São Paulo" />
      <Select label="Role" required options={["Owner", "Editor", "Viewer"].map((label) => ({ value: label, label }))} value={role} onChange={setRole} placeholder="Choose a role" error={role ? undefined : "Choose a role before you send the invite."} />
      <Select label="Region" options={[{ value: "eu", label: "Frankfurt" }]} defaultValue="eu" disabled hint="Set by your organisation." />
    </Pair>
  );
}

function Numbers() {
  const [seats, setSeats] = useState<number | null>(24);
  return (
    <Pair>
      <NumberInput label="Tokens per run" unit="tokens" defaultValue={32000} min={1000} max={200000} step={1000} hint="The answer stops here." />
      <NumberInput label="Budget per run" prefix="$" defaultValue={2.5} min={0} max={10} step={0.25} formatOptions={{ minimumFractionDigits: 2, maximumFractionDigits: 2 }} />
      <NumberInput label="Seats" value={seats} onValueChange={setSeats} min={1} error={(seats ?? 0) > 20 ? "Your plan includes 20 seats." : undefined} hint="Up to 20 on your plan." />
      <NumberInput label="Sampling share" defaultValue={0.15} min={0} max={1} step={0.05} formatOptions={{ style: "percent" }} optional />
    </Pair>
  );
}

function Otp() {
  const [code, setCode] = useState("");
  const [status, setStatus] = useState<OtpStatus>("idle");
  const later = useLater();
  const verify = (next: string) => {
    setStatus("verifying");
    later(() => setStatus(next === "123456" ? "success" : "error"), 1500);
  };
  return (
    <div style={{ display: "grid", gap: 16, maxWidth: 420 }}>
      <OtpInput
        value={code} status={status} separator onComplete={verify} errorMessage="That code didn't work. Check the newest email." onResend={() => {}} resendIn={20}
        onChange={(next) => { setCode(next); if (status === "error" && next) setStatus("idle"); }}
      />
      <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
        <Button size="sm" variant="secondary" disabled={status !== "idle" && status !== "error"} onClick={() => { setCode("123456"); verify("123456"); }}>Use the right code</Button>
        <Button size="sm" variant="secondary" disabled={status !== "idle" && status !== "error"} onClick={() => { setCode("402917"); verify("402917"); }}>Use a wrong one</Button>
        <Button size="sm" variant="ghost" onClick={() => { later(() => {}, 0); setCode(""); setStatus("idle"); }}>Start over</Button>
      </div>
    </div>
  );
}

function TextFields() {
  const [slug, setSlug] = useState("Support desk");
  const fine = /^[a-z0-9-]*$/.test(slug);
  return (
    <Pair>
      <TextField label="Workspace name" name="workspace" defaultValue="Northwind support" maxLength={32} counter clearable required />
      <TextField label="Address" prefix="app.dev/" value={slug} onChange={(e) => setSlug(e.target.value)} clearable hint="Lowercase letters, numbers and dashes." error={fine ? undefined : "Use only lowercase letters, numbers and dashes."} />
      <TextField label="Password" type="password" defaultValue="correct horse" autoComplete="new-password" />
      <TextField label="Webhook secret" defaultValue="whsec_7Qm2kX94vTnB" readOnly copyable inputClassName="ami-mono" />
      <TextField type="search" aria-label="Search agents" placeholder="Search agents" prefix={<Ico name="search" />} clearable size="sm" />
      <TextField aria-label="Domain" defaultValue="billing" suffix=".internal" disabled size="sm" />
    </Pair>
  );
}

function TextAreas() {
  const [note, setNote] = useState("");
  const [sent, setSent] = useState("");
  const short = note.length > 0 && note.length < 12;
  return (
    <Pair>
      <TextArea label="Instructions" hint="Added to every run of this agent." defaultValue={"Answer in the customer's language.\nQuote the order number once.\nHand over to a person when a refund is above $200."} maxLength={2000} counter expandable expandedRows={9} maxRows={7} />
      <TextArea
        label="Note for the team" optional minRows={2} placeholder="What should they know?" value={note} onChange={(e) => { setNote(e.target.value); setSent(""); }}
        hint={sent ? "Saved." : "Press Ctrl or Command and Enter to save."} error={short ? "Write at least 12 characters." : undefined} onSubmitShortcut={(text) => { if (text.length >= 12) setSent(text); }}
      />
    </Pair>
  );
}

function FormFields() {
  const [budget, setBudget] = useState("40");
  const [name, setName] = useState("Invoice reader");
  const [effort, setEffort] = useState("medium");
  const over = Number(budget) > 100;
  return (
    <Pair>
      <FormField label="Agent name" required counter={`${name.length}/40`}><input value={name} maxLength={40} onChange={(e) => setName(e.target.value)} /></FormField>
      <FormField label="Budget per run" hint="In US dollars. The run stops once it is spent." error={over ? "Your plan allows up to $100 per run." : undefined}><input inputMode="decimal" value={budget} onChange={(e) => setBudget(e.target.value)} /></FormField>
      <FormField label="Runs on" hint="You can move it later."><select defaultValue="eu"><option value="eu">Frankfurt</option><option value="us">Virginia</option></select></FormField>
      <FormField label="Tries before it asks you"><NumberInput defaultValue={3} min={1} max={10} /></FormField>
      <FormField label="Effort" hint="How long the agent may think."><SegmentedControl value={effort} onChange={setEffort} options={["low", "medium", "high"].map((value) => ({ value, label: value[0].toUpperCase() + value.slice(1) }))} /></FormField>
      <FormField label="Last result" optional><Rating defaultValue={4} /></FormField>
      <div><Button size="sm" variant="secondary" onClick={() => setBudget(over ? "40" : "140")}>{over ? "Back to $40" : "Try $140"}</Button></div>
    </Pair>
  );
}

export const demos: Demo[] = [
  { slug: "button", name: "Button", about: "Four kinds of button in three sizes, with a loading state that keeps the label readable. Press Deploy agent to see it.", Demo: Buttons },
  { slug: "icon-button", name: "Icon Button", about: "A square button that is only an icon, with its label as the tooltip and a pressed state for tools that stay on.", Demo: IconButtons },
  { slug: "toggle-group", name: "Toggle Group", about: "Buttons that each stay on or off, several at once or one that can be cleared.", Demo: Toggles },
  { slug: "segmented-control", name: "Segmented Control", about: "Two to six options that stay visible, one of them picked. Click, use the arrow keys or drag the pill.", Demo: Segments },
  { slug: "checkbox", name: "Checkbox", about: "Choices that are saved with a form, with a state for some of them, an error and a card you can click as a whole.", Demo: Checkboxes },
  { slug: "switch", name: "Switch", about: "On or off for settings that apply right away, next to its label or across a settings row.", Demo: Switches },
  { slug: "rating", name: "Rating", about: "Stars, or thumbs up and down for an answer. Pressing the chosen one again clears it.", Demo: Ratings },
  { slug: "select", name: "Select", about: "Pick one option from a list that opens where there is room. Type to jump to a name.", Demo: Selects },
  { slug: "number-input", name: "Number Input", about: "One number inside its bounds, typed or stepped, with the unit right after the value. Hold a button to keep stepping.", Demo: Numbers },
  { slug: "otp-input", name: "OTP Input", about: "A one-time code in boxes that takes paste and SMS autofill. The right code here is 123456.", Demo: Otp },
  { slug: "text-field", name: "Text Field", about: "One line of text with its label, hint and error in place, and buttons to clear, show or copy the value.", Demo: TextFields },
  { slug: "text-area", name: "Text Area", about: "Longer text in a field that grows as you write, with a button for more room.", Demo: TextAreas },
  { slug: "form-field", name: "Form Field", about: "The same label, hint, error and count around any control, from a plain input to your own picker.", Demo: FormFields },
];
