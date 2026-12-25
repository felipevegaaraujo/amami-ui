import type { Demo } from "../groups";
import { useEffect, useState } from "react";
import { ColorPicker, ColorPickerPanel } from "../../components/color-picker";
import { AssistantMark, CommentThread, type ThreadMessage } from "../../components/comment-thread";
import { DatePicker } from "../../components/date-picker";
import { DecisionInbox, type Decision } from "../../components/decision-inbox";
import { EmailDraft } from "../../components/email-draft";
import { MessageActions, MessageText } from "../../components/message-actions";
import { NotificationStack, type Notice } from "../../components/notification-stack";
import { ReactionBar } from "../../components/reaction-bar";
import { TagInput } from "../../components/tag-input";
import { ThinkingLoader } from "../../components/thinking-loader";
import { TimePicker } from "../../components/time-picker";
import { ToolCallCard, ToolCallGroup, type ToolCallCardProps } from "../../components/tool-call-card";

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

const grid: React.CSSProperties = { display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(220px, 100%), 1fr))", gap: 20, alignItems: "start" };

const today = new Date(2026, 9, 14);
const weekend = (d: Date) => d.getDay() === 0 || d.getDay() === 6;
function Dates() {
  const [first, setFirst] = useState<Date | null>(new Date(2026, 9, 21));
  const [last, setLast] = useState<Date | null>(new Date(2026, 9, 19));
  return (
    <div style={{ ...grid, maxWidth: 520 }}>
      <DatePicker label="First run" value={first} onChange={setFirst} today={today} min={today} isDateDisabled={weekend} hint="The report agent runs on weekdays." name="firstRun" />
      <DatePicker label="Last run" optional value={last} onChange={setLast} today={today} min={today} error={first && last && last < first ? "This is before the first run." : undefined} />
      <DatePicker label="Nächster Bericht" locale="de-DE" defaultValue={new Date(2027, 0, 31)} size="sm" today={today} />
      <DatePicker label="Created" defaultValue={new Date(2026, 1, 28)} size="sm" disabled />
    </div>
  );
}

function Times() {
  const [from, setFrom] = useState<string | null>("22:00");
  const [to, setTo] = useState<string | null>("06:30");
  return (
    <div style={{ ...grid, maxWidth: 520 }}>
      <TimePicker label="Quiet from" value={from} onChange={setFrom} step={30} hourCycle={12} locale="en-US" hint="No messages until the morning." />
      <TimePicker label="Quiet until" value={to} onChange={setTo} step={30} hourCycle={12} locale="en-US" error={from === to ? "Pick a time other than the start." : undefined} />
      <TimePicker label="Daily digest" optional locale="de-DE" min="06:00" max="12:00" size="sm" />
      <TimePicker label="Backup" defaultValue="03:15" locale="en-US" size="sm" disabled />
    </div>
  );
}

const labels = [
  { value: "#0070f3", label: "Blue" }, { value: "#008573", label: "Teal" }, { value: "#d98200", label: "Amber" },
  { value: "#eb367f", label: "Pink" }, { value: "#7928ca", label: "Violet" }, { value: "#171717", label: "Ink" },
];
function Colors() {
  const [color, setColor] = useState("#008573");
  return (
    <div style={{ display: "flex", flexWrap: "wrap", gap: "20px 40px", alignItems: "flex-start" }}>
      <ColorPickerPanel aria-label="Label color" value={color} onValueChange={setColor} presets={labels} />
      <div style={{ display: "grid", gap: 14, justifyItems: "start" }}>
        <ColorPicker label="Label color" value={color} onValueChange={setColor} presets={labels} />
        <ColorPicker label="Highlight" defaultValue="#d9820066" alpha size="sm" />
        <div style={{ display: "flex", gap: 8 }}>
          <ColorPicker label="Calendar color" defaultValue="#7928ca" showValue={false} presets={labels} />
          <ColorPicker label="Locked color" defaultValue="#171717" showValue={false} disabled />
        </div>
      </div>
    </div>
  );
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
function Tags() {
  const [people, setPeople] = useState(["ines@harbor.co", "tom@harbor.co", "priya@harbor.co"]);
  return (
    <div style={{ ...grid, gridTemplateColumns: "repeat(auto-fit, minmax(min(280px, 100%), 1fr))", maxWidth: 720 }}>
      <TagInput
        label="Invite people" value={people} onChange={setPeople} placeholder="name@company.com" avatar splitOnSpace max={10} name="emails"
        normalize={(t) => t.trim().toLowerCase()} validate={(t) => EMAIL.test(t) || `"${t}" doesn't look like an email address.`} hint="Paste a whole list, it splits by itself."
      />
      <TagInput label="Words to avoid" optional defaultValue={["synergy", "best in class", "leverage"]} hint="The writer checks every draft against these." />
    </div>
  );
}

function Loader() {
  const [done, setDone] = useState(false);
  // A short run that answers and then starts over
  useEffect(() => {
    const timer = setTimeout(() => setDone(!done), done ? 4000 : 9000);
    return () => clearTimeout(timer);
  }, [done]);
  return (
    <div style={{ display: "grid", gap: 16, justifyItems: "start" }}>
      <ThinkingLoader done={done} />
      <ThinkingLoader size="sm" done={done} phases={["Opening invoice 2041", "Checking the totals", "Matching the purchase order"]} doneLabel={(s) => `Matched in ${s}s`} />
      <ThinkingLoader variant="plain" phases={["Running tests"]} />
    </div>
  );
}

const Reactions = () => (
  <div style={{ display: "grid", gap: 14, justifyItems: "start" }}>
    <ReactionBar reactions={{ like: { count: 128, active: true }, comment: { count: 24 }, repost: { count: 9 }, share: { count: 1240 } }} />
    <ReactionBar actions={["like", "comment"]} reactions={{ like: { count: 9 }, comment: { count: 0 } }} />
  </div>
);

const notices: Notice[] = [
  { id: "maintenance", badge: "Maintenance", title: "Runs pause on Sunday", text: "Between 02:00 and 03:00 UTC nothing new starts. Runs that are going on will finish.", action: { label: "See status", href: "#notification-stack", external: true } },
  { id: "invite", badge: "Invite", title: "Lena invited you to Research", text: "You will see its agents and their runs.", action: { label: "Join the team" } },
  { id: "release", badge: "New", title: "Schedules can skip holidays", text: "Pick a country in the schedule's settings.", action: { label: "Open settings", href: "#notification-stack" } },
  { id: "export", badge: "Export", title: "Your September export is ready", text: "The file stays here for seven days." },
];
function Notices() {
  const [list, setList] = useState(notices);
  // An emptied pile fills up again after a moment
  useEffect(() => {
    if (list.length) return;
    const timer = setTimeout(() => setList(notices), 3000);
    return () => clearTimeout(timer);
  }, [list]);
  return <NotificationStack notices={list} onDismiss={(n) => setList((l) => l.filter((o) => o.id !== n.id))} />;
}

const questions: Decision[] = [
  { id: "seats", title: "Renew the design tool for 12 people?", detail: "$1,800 a year. It ends in 5 days and three seats were not used last month.", primary: "Renew", secondary: "Change seats" },
  { id: "refund", title: "Refund order 5518?", detail: "The parcel was lost. The customer asked twice and the amount is $84.", primary: "Refund", secondary: "Send again", collapsed: true },
  { id: "keys", title: "Replace the old deploy key?", detail: "Nothing has used it for 90 days.", primary: "Replace", secondary: "Keep it", collapsed: true },
];
const Inbox = () => <DecisionInbox decisions={questions} onDecide={() => wait(400)} />;

const atlas = { name: "Atlas", avatar: <AssistantMark />, assistant: true };
const nora = { name: "Nora Lind" };
const minutes = (n: number) => Date.now() - n * 60_000;
function Thread() {
  const [messages] = useState<ThreadMessage[]>(() => [
    { id: "1", author: nora, createdAt: minutes(14), text: "@Atlas the churn column counts trials as customers. Can you fix it?" },
    {
      id: "2", author: atlas, createdAt: minutes(12), status: "Changed 4 cells in Churn", text: "Trials are out now. March falls from 6.1% to 4.8%, the other months barely move.",
      details: <>C4 to C7 now divide by paying customers only. The old formula is kept in the sheet's history.</>,
    },
  ]);
  return (
    <CommentThread
      title="Churn, C4 to C7" messages={messages} currentUser={nora} assistant={atlas}
      onReply={async (text) => {
        if (!/@atlas/i.test(text)) return;
        await wait(2200);
        return { id: `a${Date.now()}`, author: atlas, createdAt: Date.now(), status: "Read 3 sheets", details: "Churn, Customers and Plans", text: "March is lower because 212 trials ended that month and were counted as lost customers." };
      }}
    />
  );
}

const answers = [
  "Yes, you can move the launch to Thursday. The two open tasks take a day each, and nothing else depends on Tuesday.",
  "Thursday works. The changelog and the billing test are still open, about a day each. Tell support, their schedule still says Tuesday.",
  "Move it to Thursday, but tell support today. Two tasks are open and both fit before Wednesday evening.",
];
function Actions() {
  const [versions, setVersions] = useState(answers.slice(0, 1));
  const [version, setVersion] = useState(0);
  const [writing, setWriting] = useState(false);
  useEffect(() => {
    if (!writing) return;
    const timer = setTimeout(() => {
      setVersions((v) => [...v, answers[v.length % answers.length]]);
      setVersion(versions.length);
      setWriting(false);
    }, 1400);
    return () => clearTimeout(timer);
  }, [writing, versions.length]);
  return (
    <div data-ui-message style={{ display: "grid", gap: 6, maxWidth: 480 }}>
      <MessageText version={version}>{versions[version]}</MessageText>
      <MessageActions text={versions[version]} versions={versions} version={version} onVersionChange={setVersion} regenerating={writing} onRegenerate={() => setWriting(true)} />
    </div>
  );
}

const Email = () => (
  <EmailDraft
    reference="Contract 1182" account="Harbor Logistics" amount="$8,900" status="Ends in 5 days" agent="Renewal agent"
    contacts={[{ name: "Jonas Weber", email: "jonas@harbor.co" }, { name: "Mina Adeyemi", email: "mina@harbor.co" }]}
    attachment="Renewal quote.pdf" link={{ label: "Review the quote", href: "#email-draft" }}
    tones={[
      { id: "friendly", label: "Friendly", body: (c) => `Hi ${c.name.split(" ")[0]},\n\nYour contract ends on Friday. The new quote keeps this year's price and adds the two warehouses you asked for.\n\nIf it looks right, a short yes is all I need.` },
      { id: "short", label: "Short", body: (c) => `Hi ${c.name.split(" ")[0]},\n\nYour contract ends on Friday. Is the attached quote fine for another year?` },
      { id: "formal", label: "Formal", body: (c) => `Dear ${c.name},\n\nYour contract ends this Friday. Please find attached our quote for another year at the current price, now including both new warehouses.\n\nWe look forward to your confirmation.` },
    ]}
    onSend={() => wait(900)} onUndo={() => {}}
  />
);

const draw = (d: string) => <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>;
const calls: (ToolCallCardProps & { takes: number })[] = [
  { name: "search_flights", icon: draw("M7 3a4 4 0 1 0 0 8 4 4 0 0 0 0-8M10 10l3.5 3.5"), status: "success", summary: "Found 14 flights to Lisbon", takes: 1900, args: { from: "ZRH", to: "LIS", date: "2026-11-12", bags: 1, direct: true }, result: { flights: [{ id: "TP931", departs: "06:55", price: 184 }, { id: "LX2084", departs: "09:35", price: 211 }, { id: "TP933", departs: "14:10", price: 163 }, { id: "LX2086", departs: "18:40", price: 240 }], currency: "CHF", more: 10 } },
  { name: "check_calendar", icon: draw("M3 4h10v9H3zM3 7h10M5.7 2.5V5M10.3 2.5V5"), status: "success", summary: "Free from noon on Thursday", takes: 1300, args: { person: "Ines Costa", days: 2 }, result: "Thursday from 12:00, Friday all day" },
  { name: "hold_seat", icon: draw("M4.5 2.5v6.5h6.5M4.5 9l1 2.5h5.5M7 11.5V14M11 11.5V14"), status: "error", summary: "TP933, one seat by the aisle", takes: 1700, args: { flight: "TP933", seat: "aisle" }, error: "The airline did not answer within 10 seconds." },
];
function Tools() {
  // Calls come in one after another; a retry works the second time
  const [done, setDone] = useState(0);
  const [fixed, setFixed] = useState(false);
  const running = done < calls.length;
  useEffect(() => {
    if (!running) return;
    const timer = setTimeout(() => setDone(done + 1), calls[done].takes);
    return () => clearTimeout(timer);
  }, [done, running]);
  return (
    <div style={{ display: "grid", gap: 12, maxWidth: 560 }}>
      <ToolCallGroup defaultOpen>
        {calls.slice(0, done + 1).map(({ takes, ...c }, i) => i === done
          ? <ToolCallCard key={c.name} name={c.name} icon={c.icon} status="running" summary={["Searching flights to Lisbon", "Reading the calendar", "Holding a seat on TP933"][i]} args={c.args} />
          : <ToolCallCard key={c.name} {...c} {...(i === 2 && fixed && { status: "success", error: undefined, result: { held: "14C", until: "18:00" } })} duration={takes} onRetry={() => { setFixed(true); setDone(2); }} />)}
      </ToolCallGroup>
    </div>
  );
}

export const demos: Demo[] = [
  { slug: "date-picker", name: "Date Picker", about: "One day in a form field, with days that can't be picked struck through and the week in the reader's own order.", Demo: Dates },
  { slug: "time-picker", name: "Time Picker", about: "A time you type or pick, in 12 or 24 hours. It reads 930, 9:30 pm and 21.30.", Demo: Times },
  { slug: "color-picker", name: "Color Picker", about: "A swatch that opens a card with sliders, a hex field and named presets, or the card on its own.", Demo: Colors },
  { slug: "tag-input", name: "Tag Input", about: "Several values in one field. Lists split when pasted, and what can't be added stays with the reason.", Demo: Tags },
  { slug: "thinking-loader", name: "Thinking Loader", about: "One line that says what the model is doing until the answer starts, then how long it took.", Demo: Loader },
  { slug: "reaction-bar", name: "Reaction Bar", about: "Like, comment, repost and share with their counts.", Demo: Reactions },
  { slug: "notification-stack", name: "Notification Stack", about: "A few notices as one pile. Dismiss the front one and the next moves up.", Demo: Notices },
  { slug: "decision-inbox", name: "Decision Inbox", about: "Open questions with two answers each. An answered one confirms, folds away and opens the next.", Demo: Inbox },
  { slug: "comment-thread", name: "Comment Thread", about: "One conversation on a cell or a line. The assistant says what it did and folds the details away.", Demo: Thread },
  { slug: "message-actions", name: "Message Actions", about: "Copy an answer, try again and flip between versions, rate it with a reason, or hear it.", Demo: Actions },
  { slug: "email-draft", name: "Email Draft", about: "An email an agent wrote, to check, change and send.", Demo: Email },
  { slug: "tool-call-card", name: "Tool Call Card", about: "What an agent called, with what, and what came back. Several calls fold into one line.", Demo: Tools },
];
