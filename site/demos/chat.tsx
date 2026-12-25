import type { Demo } from "../groups";
import { Fragment, useEffect, useRef, useState } from "react";
import { AIAnswer, type AnswerSource } from "../../components/ai-answer";
import { CitedAnswer, type CitedSegment, type CitedSource } from "../../components/cited-answer";
import { ChatComposer, type ChatModel } from "../../components/chat-composer";
import { CommentsPanel, type PanelComment } from "../../components/comments-panel";
import { MailCompose, type MailSegment } from "../../components/mail-compose";
import { ModelPicker, type PickerModel } from "../../components/model-picker";
import { PromptHistory, type PromptTurn } from "../../components/prompt-history";
import { ReasoningSummary, type ReasonModel, type ReasonStep } from "../../components/reasoning-summary";
import { ResponseStream, type ResponseStatus, type ResponseSteer } from "../../components/response-stream";
import { ThinkingState, type ThinkingStep } from "../../components/thinking-state";
import { VoiceSession, type VoiceStatus, type VoiceTurn } from "../../components/voice-session";
import { WritingAssistant } from "../../components/writing-assistant";

/** Starts a live demo over when it is first scrolled into view. */
function Live({ children }: { children: React.ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  const [run, setRun] = useState(0);
  useEffect(() => {
    if (typeof IntersectionObserver === "undefined") return;
    const watch = new IntersectionObserver((e) => { if (e.some((x) => x.isIntersecting)) { setRun(1); watch.disconnect(); } }, { rootMargin: "0px 0px -20% 0px" });
    watch.observe(box.current!);
    return () => watch.disconnect();
  }, []);
  return <div ref={box}><Fragment key={run}>{children}</Fragment></div>;
}

const ferrySources: AnswerSource[] = [
  { name: "Help centre", title: "Travelling with pets", href: "#ai-answer", snippet: "Dogs up to 20 kg travel in the pet room on deck 3. Larger dogs stay in the vehicle." },
  { name: "Fare table", title: "Extras and surcharges, winter 2026", href: "#ai-answer", snippet: "Pet room, per animal and crossing: 2,800 yen." },
  { name: "Terms", title: "Conditions of carriage, section 9", href: "#ai-answer", snippet: "Owners show a rabies certificate that is less than 12 months old at check-in." },
  { name: "Forum", title: "Night crossing with a nervous dog", href: "#ai-answer", snippet: "Ask for a kennel by the door, it is much quieter." },
];
const ferry = `Yes. Dogs up to 20 kg can cross with you in the **pet room on deck 3** [1]. It costs 2,800 yen per animal and crossing [2], and there are only twelve places on each ship.

Before you travel:

- Book the place together with your ticket. It can't be added at the port [1].
- Bring a rabies certificate that is less than 12 months old [3].
- Arrive 60 minutes early, because check-in for pets closes sooner [1,3].

On the night crossing, travellers suggest asking for a kennel near the door [4].`;
function Ferry() {
  const [question, setQuestion] = useState("Can I bring my dog on the ferry?");
  return (
    <AIAnswer
      question={question} sources={ferrySources} answer={ferry} onRegenerate={() => {}} onFeedback={() => {}} onFollowUp={setQuestion}
      followUps={["What if my dog is over 20 kg?", "Can I visit the pet room during the crossing?"]}
    />
  );
}

const heatSources: CitedSource[] = [
  { id: "field", site: "Building Physics Review", title: "Fifteen winters of heat pumps in old houses", url: "#cited-answer", date: "March 2025", quote: "Across 214 homes, the median compressor was replaced after 17 years. Units that cycled on and off more than six times an hour failed four years earlier.", highlight: ["median compressor was replaced after 17 years", "failed four years earlier"] },
  { id: "service", site: "Installer handbook", title: "Yearly service for air-source units", url: "#cited-answer", date: "2024 edition", quote: "Clean the outdoor coil and check refrigerant pressure once a year. A blocked coil raises electricity use by 10 to 25 percent." },
  { id: "size", site: "Energy Agency", title: "Choosing the right size", url: "#cited-answer", date: "June 2026", quote: "An oversized unit reaches the target quickly, then switches off and on again. This short cycling is the most common cause of early wear.", highlight: ["short cycling is the most common cause of early wear"] },
];
const heat: CitedSegment[] = [
  { text: "Plan for about 17 years.", cite: ["field"] },
  { text: " That is the middle of the range for homes like yours, not a guarantee." },
  { text: "What shortens it most is a unit that is too large.", cite: ["size"], paragraph: true },
  { text: " It heats the house fast, switches off, and starts again a few minutes later.", cite: ["size", "field"] },
  { text: " Ask the installer for the heat loss calculation before you pick a size." },
  { text: "Have the outdoor coil cleaned once a year.", cite: ["service"], paragraph: true },
  { text: " It costs little, and a blocked coil raises electricity use by up to 25 percent.", cite: ["service"] },
];
const Heat = () => <CitedAnswer segments={heat} sources={heatSources} pagesRead={18} defaultOpen="size" />;

const slugify = "Here is a function that turns a title into a URL slug. It keeps letters from any language and drops everything else.\n\n```ts\nexport function slugify(title: string) {\n  return title\n    .normalize(\"NFKC\")\n    .toLowerCase()\n    .replace(/[^\\p{L}\\p{N}]+/gu, \"-\")\n    .replace(/^-|-$/g, \"\");\n}\n```\n\nCall `slugify(\"Crème brûlée, twice\")` and you get `crème-brûlée-twice`. The accents stay, since browsers handle them in URLs. If your router only accepts plain ASCII, switch to NFKD and strip the marks first.";
const STEERED = slugify.indexOf(" The accents");
function Stream() {
  const [at, setAt] = useState(150);
  const [status, setStatus] = useState<ResponseStatus>("streaming");
  const [steer, setSteer] = useState<ResponseSteer[]>([{ id: "q1", text: "Then write tests for it", kind: "queued" }, { id: "q2", text: "Add it to the blog package", kind: "queued" }]);
  useEffect(() => {
    if (status !== "streaming") return;
    if (at >= slugify.length) return setStatus("done");
    const t = setTimeout(() => setAt(at + 3), 45);
    return () => clearTimeout(t);
  }, [status, at]);
  return (
    <ResponseStream
      text={slugify.slice(0, at)} status={status} agent={{ id: "coder", name: "Coder" }} steer={steer} meta={{ ms: 6400, tokens: 182 }}
      bends={at > STEERED ? [{ at: STEERED, text: "Keep the accents" }] : []}
      onStop={() => setStatus("stopped")} onContinue={() => setStatus("streaming")} onDismiss={() => { setAt(0); setStatus("streaming"); }}
      onRegenerate={() => { setAt(0); setStatus("streaming"); }} onRemoveSteer={(id) => setSteer((s) => s.filter((x) => x.id !== id))}
    />
  );
}

const composerModels: ChatModel[] = [
  { id: "auto", name: "Auto", description: "Picks a model per message" },
  { id: "opus", name: "Opus 5.6", description: "For hard problems" },
  { id: "sonnet", name: "Sonnet 5.6", description: "For everyday work" },
];
const Composer = () => (
  <ChatComposer
    models={composerModels} onSend={() => {}} onAttach={() => {}} onRequestApproval={() => new Promise((r) => setTimeout(r, 1600))}
    folders={["storefront", "checkout-service", "design-tokens"]} folder="storefront"
    apps={[{ id: "mail", name: "Mail" }, { id: "tracker", name: "Issue tracker" }, { id: "calendar", name: "Calendar" }]} connectedApps={["mail", "tracker"]}
  />
);

const pickerModels: PickerModel[] = [
  { id: "opus", name: "Opus 5.6", description: "Hardest problems", speed: 2, quality: 5, cost: 5, latencyMs: 2100, pricePerM: 25 },
  { id: "sonnet", name: "Sonnet 5.6", description: "Everyday work", speed: 4, quality: 4, cost: 3, latencyMs: 900, pricePerM: 15 },
  { id: "haiku", name: "Haiku 5.5", description: "Quick and light", speed: 5, quality: 3, cost: 1, latencyMs: 400, pricePerM: 4 },
  { id: "auto", name: "Auto", description: "Picks for you" },
];
const Picker = () => <div style={{ minHeight: 460 }}><ModelPicker models={pickerModels} defaultValue="sonnet" defaultThinking defaultOpen /></div>;

const thinkingSteps: ThinkingStep[] = [
  { kind: "step", label: "Reading your question about parental leave in Portugal" },
  {
    kind: "search", label: "Searched employment law and the staff handbook",
    sources: [{ label: "Labour code, article 40", href: "#thinking-state" }, { label: "Staff handbook", href: "#thinking-state" }],
    moreSources: [{ label: "Social security guide", href: "#thinking-state" }, { label: "HR questions, 2025", href: "#thinking-state" }],
  },
  { kind: "step", label: "Comparing both rules for your start date" },
  { kind: "step", label: "Writing the answer" },
];
const Thinking = () => <div style={{ minHeight: 250 }}><ThinkingState steps={thinkingSteps} doneLabel="Answer ready" stepMs={1500} loop /></div>;

const mia = { name: "Mia Okafor" };
const starting: PanelComment[] = [
  { id: "c1", author: { name: "Jonas Lind" }, createdAt: Date.now() - 7_600_000, text: "The second paragraph promises delivery in two days. Is that still true for the islands?" },
  { id: "c2", author: mia, createdAt: Date.now() - 5_400_000, text: "/edit Change \"two days\" to \"two to four days\" and mention the islands" },
  { id: "c3", author: { name: "Priya Raman" }, createdAt: Date.now() - 900_000, text: "Can we lead with the refund policy? Support gets that question every day." },
  { id: "c4", author: { name: "Jonas Lind" }, createdAt: Date.now() - 90_000_000, text: "Typo in the title.", resolved: true },
];
const Comments = () => <CommentsPanel comments={starting} currentUser={mia} onRunEdit={() => new Promise((r) => setTimeout(r, 1400))} />;

const drafts: Record<string, string> = {
  "Say no to a meeting": "Hi Sam,\n\nThanks for the invite. I can't join on Thursday, and I don't think you need me for this one. If a question about the budget comes up, send it over and I'll answer the same day.\n\nBest,\nMia",
  "Announce a delay": "We're moving the launch from 12 to 19 May. Testing turned up a problem with saved carts, and we'd rather fix it before you rely on it. Nothing changes for your current orders.",
  "Thank a colleague": "Thank you for staying with the migration until it was done. Because you wrote down every step, the night shift fixed the last issue without waking anyone.",
};
const Writer = () => (
  <WritingAssistant
    suggestions={Object.keys(drafts)}
    respond={(message) => new Promise((r) => setTimeout(() => r(drafts[message] ?? "This demo only knows the three drafts on the start screen. In your app, `respond` sends the message to a model."), 900))}
  />
);

const reasonSteps: ReasonStep[] = [
  { id: "r1", kind: "search", label: "Searched the last 40 test runs", model: "haiku", ms: 1900 },
  { id: "r2", kind: "read", label: "Read the checkout test and its fixtures", model: "haiku", ms: 1200 },
  { id: "r3", kind: "analyze", label: "Compared passing and failing runs", model: "opus", ms: 4800 },
  { id: "r4", kind: "code", label: "Froze the clock in the coupon test", model: "opus", ms: 2100 },
  { id: "r5", kind: "test", label: "Ran the test 50 times", model: "sonnet", ms: 6300 },
];
const reasonModels: ReasonModel[] = [
  { id: "opus", name: "Opus 5.6", effort: "high", role: "Finding the cause", provider: "Anthropic", tokens: { input: 18_400, output: 2_150 }, cost: 0.146, note: "Picked because the failure only shows up around midnight." },
  { id: "sonnet", name: "Sonnet 5.6", effort: "medium", role: "Checking the fix", provider: "Anthropic", tokens: { input: 6_200, output: 480 }, cost: 0.026 },
  { id: "haiku", name: "Haiku 5.5", effort: "low", role: "Gathering", provider: "Anthropic", tokens: { input: 31_000, output: 900 }, cost: 0.035 },
];
function Reasoning() {
  // Four times as fast as it was
  const [done, setDone] = useState(0);
  useEffect(() => {
    if (done >= reasonSteps.length) return;
    const t = setTimeout(() => setDone(done + 1), reasonSteps[done].ms! / 4);
    return () => clearTimeout(t);
  }, [done]);
  const steps = reasonSteps.slice(0, done + 1).map((s, i) => (i < done ? s : { ...s, ms: undefined, running: true }));
  return <ReasoningSummary
    steps={steps} running={done < reasonSteps.length} estimate={16_300} models={reasonModels} sourceCount={42}
    sources={[{ name: "coupon.spec.ts", detail: "Expires at midnight, local time" }, { name: "Run 8812", detail: "Failed at 00:02" }]}
  />;
}

const history: PromptTurn[] = [
  { id: "p1", prompt: "Plan a two-week onboarding for a new nurse", files: ["onboarding.docx"], cost: 0.05 },
  { id: "p2", parent: "p1", prompt: "Make week one lighter", files: ["onboarding.docx"], cost: 0.02 },
  { id: "p3", parent: "p2", prompt: "Add a checklist for the ward manager", files: ["checklist.pdf", "onboarding.docx"], cost: 0.03 },
  { id: "p4", parent: "p1", prompt: "Split it by shift, because she starts on nights", files: ["Night plan/", "onboarding.docx", "rota.xlsx"], cost: 0.06 },
  { id: "p5", parent: "p4", prompt: "Translate the rota into Portuguese", status: "failed", cost: 0.01 },
  { id: "p6", parent: "p4", prompt: "Translate only the headings into Portuguese", files: ["rota.xlsx"], cost: 0.02 },
];
function History() {
  const [turns, setTurns] = useState(history);
  const [head, setHead] = useState("p6");
  const writing = turns.find((t) => t.status === "writing")?.id;
  useEffect(() => {
    if (!writing) return;
    const t = setTimeout(() => setTurns((all) => all.map((x) => (x.id === writing ? { ...x, status: "done", files: ["onboarding.docx"], cost: 0.02 } : x))), 2200);
    return () => clearTimeout(t);
  }, [writing]);
  return (
    <PromptHistory
      turns={turns} head={head} chat="Nurse onboarding"
      onEdit={(turn, prompt) => {
        const id = `p${turns.length + 1}`;
        setTurns([...turns.map((t) => (t.status === "writing" ? { ...t, status: "stopped" as const } : t)), { id, parent: turn.parent, prompt, status: "writing" }]);
        setHead(id);
      }}
      onOpen={(turn) => {
        let end = turn.id;
        for (let next = turns.find((t) => t.parent === end); next; next = turns.find((t) => t.parent === end)) end = next.id;
        setHead(end);
      }}
    />
  );
}

const mailLines: MailSegment[][] = [
  ["Dear ", { variable: "first name", tone: "purple" }, ","],
  [],
  ["Thank you for stopping by our table at the Porto craft fair. You asked about the speckled bowls: we can make 40 of them by the end of February."],
  [],
  ["Each one is thrown by hand, so sizes differ by a few millimetres. The price for ", { variable: "shop name", tone: "green" }, " would be 18 euros a piece, delivery included."],
  [],
  [{ chip: "Photos and sizes", href: "https://barro.example/bowls" }],
  [],
  ["Shall I put them on the wheel?"],
  ["Ana"],
];
const buyer = { id: "rui", name: "Rui Tavares", email: "rui@casatavares.example" };
function Mailer() {
  const [writing, setWriting] = useState(true);
  return (
    <MailCompose
      from={{ id: "ana", name: "Ana Prado", email: "ana@barro.example" }} to={[buyer]} subject="40 speckled bowls by February" lines={mailLines}
      contacts={[buyer, { id: "ines", name: "Inês Duarte", email: "ines@casatavares.example" }, { id: "tom", name: "Tom Becker", email: "tom@becker.example" }]}
      writing={writing} speed={12} onWritten={() => setWriting(false)} agent={{ id: "sales", name: "Sales writer" }}
      models={[{ name: "Sonnet 5.6" }, { name: "Opus 5.6" }]} onDraft={() => setWriting(true)} onAttach={() => {}} onSend={() => {}} onDiscard={() => {}}
    />
  );
}

type Beat = { id: string; speaker?: "person" | "agent"; text?: string; ms: number; latency?: VoiceTurn["latency"] };
const call: Beat[] = [
  { id: "v1", speaker: "person", text: "Hi, I need to move my eye exam on Friday.", ms: 2500 },
  { id: "w1", ms: 640, latency: [{ label: "Hearing you out", ms: 210 }, { label: "Transcribing", ms: 90 }, { label: "Model", ms: 230 }, { label: "Voice", ms: 110 }] },
  { id: "v2", speaker: "agent", text: "Of course. I can offer Monday at nine or Wednesday at half past three. Which one suits you?", ms: 4600 },
  { id: "w2", ms: 0 },
  { id: "v3", speaker: "person", text: "Wednesday is good. Do I still get the eye drops?", ms: 2700 },
  { id: "w3", ms: 1090, latency: [{ label: "Hearing you out", ms: 220 }, { label: "Transcribing", ms: 100 }, { label: "Calendar lookup", ms: 420 }, { label: "Model", ms: 240 }, { label: "Voice", ms: 110 }] },
  { id: "v4", speaker: "agent", text: "Yes, so please don't drive afterwards. You're booked for Wednesday at half past three, and I've sent you a text with the address.", ms: 6200 },
];
const talk = (t: number) => Math.abs(Math.sin(t / 137) * Math.cos(t / 61)) * 0.8 + 0.12 * Math.abs(Math.sin(t / 23));
function at(t: number) {
  let from = 0;
  for (const beat of call) {
    if (t < from + beat.ms) return { beat, into: t - from, from };
    from += beat.ms;
  }
  return { beat: undefined, into: 0, from };
}
const level = (t: number) => { const { beat } = at(t); return { person: beat?.speaker === "person" ? talk(t) : 0, agent: beat?.speaker === "agent" ? talk(t) : 0 }; };
const START = 2400;
const heard = Array.from({ length: START / 90 }, (_, i) => level(i * 90));
function Voice() {
  const [boot] = useState(() => Date.now() - START);
  const [t, setT] = useState(START);
  const [paused, setPaused] = useState(false);
  const [cut, setCut] = useState<Record<string, number>>({});
  const [memory, setMemory] = useState(true);
  const { beat, into, from } = at(t);
  const over = !beat;
  useEffect(() => {
    if (paused || over) return;
    const timer = setInterval(() => setT((x) => x + 90), 90);
    return () => clearInterval(timer);
  }, [paused, over]);
  const now = beat ? call.indexOf(beat) : call.length;
  const turns = call.slice(0, now + 1).flatMap((b, i): VoiceTurn[] => {
    if (!b.speaker) return [];
    const wait = b.speaker === "agent" ? call[i - 1] : undefined;
    return [{
      id: b.id, speaker: b.speaker, text: b.text!, responseMs: wait?.ms, latency: wait?.latency,
      spoken: b === beat ? Math.round((into / b.ms) * b.text!.length) : cut[b.id], interrupted: cut[b.id] !== undefined,
    }];
  });
  const status: VoiceStatus = over ? "ended" : !beat.speaker ? "thinking" : beat.speaker === "agent" ? "speaking" : "listening";
  return (
    <VoiceSession
      agent={{ id: "front", name: "Front desk" }} subtitle="Eye clinic, appointments" personName="Leila" status={status} turns={turns} levels={level(t)} initialLevels={heard}
      startedAt={boot} paused={paused} onPauseChange={setPaused}
      onBargeIn={() => { if (beat?.speaker !== "agent") return; setCut({ ...cut, [beat.id]: Math.round((into / beat.ms) * beat.text!.length) }); setT(from + beat.ms); }}
      settings={[{ title: "Call", items: [{ id: "memory", label: "Remember this caller", checked: memory, onSelect: () => setMemory(!memory) }, { id: "log", label: "Copy call id" }] }]}
    />
  );
}

export const demos: Demo[] = [
  { slug: "ai-answer", name: "AI Answer", about: "An answer that writes itself in, with a number behind every claim.", Demo: () => <Live><Ferry /></Live> },
  { slug: "cited-answer", name: "Cited Answer", about: "Check a finished answer against the passages it rests on.", Demo: Heat },
  { slug: "response-stream", name: "Response Stream", about: "One answer you can stop and pick up again from the same word.", Demo: () => <Live><Stream /></Live> },
  { slug: "chat-composer", name: "Chat Composer", about: "Write a message and set what it goes to: a model, a folder and your apps.", Demo: Composer },
  { slug: "model-picker", name: "Model Picker", about: "Compare models on speed, quality and cost before you pick one.", Demo: Picker },
  { slug: "thinking-state", name: "Thinking State", about: "What the assistant is doing right now, with the sources it opened.", Demo: () => <Live><Thinking /></Live> },
  { slug: "comments-panel", name: "Comments Panel", about: "Comments beside a document. One that starts with /edit can be run.", Demo: Comments },
  { slug: "writing-assistant", name: "Writing Assistant", about: "A small chat for drafts, by keyboard or voice.", Demo: Writer },
  { slug: "reasoning-summary", name: "Reasoning Summary", about: "Where the time behind one answer went, by step, kind and model.", Demo: () => <Live><Reasoning /></Live> },
  { slug: "prompt-history", name: "Prompt History", about: "Edit any earlier prompt and a new version branches off. The old one stays.", Demo: History },
  { slug: "mail-compose", name: "Mail Compose", about: "An agent drafts the email while you watch, then it's yours to edit.", Demo: () => <Live><Mailer /></Live> },
  { slug: "voice-session", name: "Voice Session", about: "A live call, with the pause before each answer measured.", Demo: () => <Live><Voice /></Live> },
];
