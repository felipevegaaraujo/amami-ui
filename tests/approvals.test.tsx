import { act, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { AgentLedger } from "../components/agent-ledger";
import { ApprovalGates, type ApprovalGate } from "../components/approval-gates";
import { asksFirst, AutonomyDial } from "../components/autonomy-dial";
import { BlockedOnYou } from "../components/blocked-on-you";
import { ConfidenceGate } from "../components/confidence-gate";
import { DecisionCard, type Decision } from "../components/decision-card";
import { ExtractionReview, type ReviewDoc } from "../components/extraction-review";
import { GuardrailFunnel } from "../components/guardrail-funnel";
import { HandoffRequest } from "../components/handoff-request";
import { PermissionRequest } from "../components/permission-request";
import { ReviewCenter, type ReviewItem } from "../components/review-center";
import { ToolAccessMap, type MapAgent } from "../components/tool-access-map";

const btn = (name: string | RegExp) => screen.getByRole("button", { name });
/** A handler that fails once, then works. */
const flaky = () => vi.fn().mockRejectedValueOnce(new Error("offline")).mockResolvedValue(undefined);

describe("ApprovalGates", () => {
  const gate = (id: string, more: Partial<ApprovalGate> = {}): ApprovalGate => ({ id, agent: "Coder", kind: "tool", action: `Do ${id}`, reason: "Because", status: "open", input: `run ${id}`, ...more });
  it("decides one at a time and moves focus to the next approve", async () => {
    const onDecide = vi.fn();
    render(<ApprovalGates gates={[gate("a"), gate("b")]} onDecide={onDecide} />);
    await userEvent.dblClick(btn("Approve"));
    expect(onDecide).toHaveBeenCalledExactlyOnceWith("a", "approved", undefined);
    expect(screen.getByRole("heading", { name: "Do b" })).toBeTruthy();
    expect(document.activeElement).toBe(btn("Approve"));
    await userEvent.click(btn("Reject"));
    expect(onDecide).toHaveBeenLastCalledWith("b", "rejected", undefined);
    expect(screen.getByText("Every request has an answer.")).toBe(document.activeElement);
  });
  it("stays open when the handler fails", async () => {
    const onDecide = flaky();
    render(<ApprovalGates gates={[gate("a")]} onDecide={onDecide} />);
    await userEvent.click(btn("Approve"));
    expect((await screen.findByRole("alert")).textContent).toContain("nothing was decided");
    await userEvent.click(btn("Approve"));
    expect(await screen.findByText("Approved")).toBeTruthy();
    expect(onDecide).toHaveBeenCalledTimes(2);
  });
  it("edits with the keyboard, and arrows page only outside the field", async () => {
    const onDecide = vi.fn();
    render(<ApprovalGates gates={[gate("a"), gate("b")]} onDecide={onDecide} />);
    act(() => btn("Approve").focus());
    await userEvent.keyboard("{ArrowRight}");
    expect(screen.getByRole("heading", { name: "Do b" })).toBeTruthy();
    await userEvent.click(btn("Edit"));
    await userEvent.type(screen.getByRole("textbox"), "!{ArrowLeft}");
    fireEvent.keyDown(screen.getByRole("textbox"), { key: "Enter", ctrlKey: true });
    expect(onDecide).toHaveBeenCalledExactlyOnceWith("b", "edited", "run b!");
  });
  it("lets the props reopen a gate", async () => {
    const { rerender } = render(<ApprovalGates gates={[gate("a")]} />);
    await userEvent.click(btn("Approve"));
    rerender(<ApprovalGates gates={[gate("a", { status: "approved" })]} />);
    rerender(<ApprovalGates gates={[gate("a")]} />);
    expect(btn("Approve")).toBeTruthy();
  });
});

describe("AutonomyDial", () => {
  const actions = [{ id: "read", label: "Read", risk: "safe" as const }, { id: "send", label: "Send", risk: "risky" as const }];
  it("has one rule for level and locks", () => {
    expect([0, 1, 2].map((l) => actions.map((a) => asksFirst(a, l as 0 | 1 | 2)))).toEqual([[true, true], [false, true], [false, false]]);
    expect(asksFirst(actions[0], 2, ["read"])).toBe(true);
  });
  it("moves actions by keyboard and keeps focus on a moved lock", async () => {
    const onLevelChange = vi.fn();
    const onPinnedChange = vi.fn();
    render(<AutonomyDial actions={actions} onLevelChange={onLevelChange} onPinnedChange={onPinnedChange} />);
    act(() => screen.getByRole("radio", { name: "Ask if risky" }).focus());
    await userEvent.keyboard("{ArrowRight}{ArrowRight}");
    expect(onLevelChange).toHaveBeenCalledExactlyOnceWith(2);
    await userEvent.click(btn("Always ask: Send"));
    expect(onPinnedChange).toHaveBeenCalledWith(["send"]);
    expect(within(screen.getByRole("region", { name: /Asks you first/ })).getByRole("button")).toBe(document.activeElement);
  });
});

describe("PermissionRequest", () => {
  const props = { agent: { name: "Bot" }, action: "push", now: 1000 };
  it("allows for a while, then says when it ran out", async () => {
    const onDecisionChange = vi.fn();
    const { rerender } = render(<PermissionRequest {...props} duration={30} onDecisionChange={onDecisionChange} />);
    act(() => screen.getByRole("radio", { name: "Once" }).focus());
    await userEvent.keyboard("{ArrowRight}{Enter}");
    expect(onDecisionChange).toHaveBeenCalledExactlyOnceWith({ allow: true, scope: "timed", at: 1000, until: 1_801_000 });
    expect(document.activeElement).toBe(btn("Revoke"));
    rerender(<PermissionRequest {...props} now={1_801_000} duration={30} onDecisionChange={onDecisionChange} />);
    await userEvent.click(btn("Ask again"));
    expect(onDecisionChange).toHaveBeenLastCalledWith(null);
  });
  it("never offers always, or a loose Enter, for something destructive", async () => {
    const onDecisionChange = vi.fn();
    render(<PermissionRequest {...props} risk="destructive" scope="always" onDecisionChange={onDecisionChange} />);
    expect(screen.queryByRole("radio", { name: "Always" })).toBeNull();
    act(() => screen.getByRole("radio", { name: "Once" }).focus());
    await userEvent.keyboard("{Enter}");
    expect(onDecisionChange).not.toHaveBeenCalled();
    await userEvent.keyboard("{Escape}");
    expect(onDecisionChange).toHaveBeenCalledWith({ allow: false, scope: "once", at: 1000 });
  });
  it("grants nothing when the answer fails", async () => {
    render(<PermissionRequest {...props} onDecisionChange={flaky()} />);
    await userEvent.click(btn("Allow once"));
    expect((await screen.findByRole("alert")).textContent).toContain("Nothing is allowed yet");
    await userEvent.click(btn("Allow once"));
    expect(await screen.findByText("Allowed once")).toBeTruthy();
  });
});

describe("BlockedOnYou", () => {
  const agents = [{ id: "a", name: "Deployer" }];
  const spans = [
    { id: "x", agent: "a", kind: "work" as const, title: "Build", start: 0, end: 600_000 },
    { id: "y", agent: "a", kind: "wait" as const, title: "Go live", ask: "Deploy?", start: 600_000 },
    { id: "z", agent: "a", kind: "wait" as const, title: "Old", start: 0, end: 60_000 },
    { id: "lost", agent: "nobody", kind: "wait" as const, title: "Lost", start: 0 },
    { id: "bad", agent: "a", kind: "wait" as const, title: "Bad", start: NaN },
    { id: "later", agent: "a", kind: "wait" as const, title: "Later", start: 9e9 },
  ];
  it("adds up the waits and skips spans it can't place", () => {
    render(<BlockedOnYou agents={agents} spans={spans} now={1_200_000} />);
    expect(screen.getByRole("status").textContent).toBe("1 waiting now");
    expect(screen.getByText("11m lost to 2 waits")).toBeTruthy();
    expect(screen.queryByRole("button", { name: /Lost|Bad|Later/ })).toBeNull();
  });
  it("keeps waiting when approving fails, then closes with Escape", async () => {
    const onResolve = flaky();
    render(<BlockedOnYou agents={agents} spans={spans} now={1_200_000} onResolve={onResolve} />);
    const bar = btn(/is waiting: Go live/);
    await userEvent.click(bar);
    expect(document.activeElement).toBe(btn("Approve"));
    await userEvent.click(btn("Approve"));
    expect((await screen.findByRole("alert")).textContent).toContain("still waiting");
    await userEvent.click(btn("Approve"));
    expect(onResolve).toHaveBeenLastCalledWith(spans[1]);
    expect(await screen.findByText("Answered")).toBeTruthy();
    expect(document.activeElement).toBe(btn("Close"));
    await userEvent.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.activeElement).toBe(bar);
  });
});

describe("HandoffRequest", () => {
  it("joins once, survives a failure and hands back", async () => {
    const onTakeOver = flaky();
    const onHandBack = vi.fn();
    render(<HandoffRequest customer="Ida" waitingSince={Date.now() - 65_000} onTakeOver={onTakeOver} onHandBack={onHandBack} />);
    expect(screen.getByText("for 1 minute")).toBeTruthy();
    await userEvent.dblClick(btn("Take over the conversation with Ida"));
    expect((await screen.findByRole("alert")).textContent).toContain("Ida is still waiting");
    expect(onTakeOver).toHaveBeenCalledOnce();
    await userEvent.click(btn(/Take over/));
    await userEvent.click(await screen.findByRole("button", { name: "Hand back Ida to the agents" }));
    expect(onHandBack).toHaveBeenCalledOnce();
    expect(btn(/Take over/)).toBeTruthy();
  });
  it("does what `taken` says", async () => {
    const onTakeOver = vi.fn();
    render(<HandoffRequest customer="Ida" waitingSince={0} taken={false} onTakeOver={onTakeOver} />);
    await userEvent.click(btn(/Take over/));
    expect(onTakeOver).toHaveBeenCalledOnce();
    expect(btn(/Take over/)).toBeTruthy();
  });
});

describe("ConfidenceGate", () => {
  const d = (id: string, score: number, correct?: boolean) => ({ id, score, correct, title: id, output: { name: "x", value: "y" } });
  const decisions = [d("old", 0.99, false), d("a", 0.9, true), d("b", 0.85, false), d("c", 0.84, false), d("e", NaN)];
  it("splits at the line and counts only known outcomes", () => {
    render(<ConfidenceGate decisions={decisions} model={{ name: "M" }} window={4} />);
    expect(screen.getAllByText("50%")).toHaveLength(3); // two sides, and one right of two known
    expect(screen.getByText("Mistakes let through").nextSibling?.textContent).toBe("1");
    expect(screen.getByText("Mistakes caught in review").nextSibling?.textContent).toBe("1");
  });
  it("moves the line in clean hundredths", () => {
    const onThresholdChange = vi.fn();
    render(<ConfidenceGate decisions={decisions} model={{ name: "M" }} onThresholdChange={onThresholdChange} />);
    fireEvent.change(screen.getByRole("slider"), { target: { value: "0.57" } });
    expect(onThresholdChange).toHaveBeenCalledExactlyOnceWith(0.57);
    expect(screen.getByRole("slider").getAttribute("aria-valuetext")).toBe("57%, 80% runs on its own");
  });
});

describe("DecisionCard", () => {
  const ask = (id: string, more: Partial<Decision> = {}): Decision => ({ id, question: `${id}?`, options: [{ id: "x", title: "Ex" }, { id: "y", title: "Why", recommended: true }], ...more });
  it("answers by number, but not while typing", async () => {
    const onDecide = vi.fn();
    render(<><DecisionCard decisions={[ask("a"), ask("b")]} onDecide={onDecide} /><input aria-label="Composer" /></>);
    await userEvent.type(screen.getByRole("textbox", { name: "Composer" }), "1");
    await userEvent.type(screen.getByRole("textbox", { name: /own words/ }), "12");
    expect(onDecide).not.toHaveBeenCalled();
    await userEvent.keyboard("{Enter}");
    expect(onDecide).toHaveBeenLastCalledWith("a", { text: "12" });
    expect(screen.getByRole("option", { name: /Why/ })).toBe(document.activeElement);
    fireEvent.keyDown(document.activeElement!, { key: "1", repeat: true });
    expect(onDecide).toHaveBeenCalledTimes(1);
    await userEvent.keyboard("1");
    expect(onDecide).toHaveBeenLastCalledWith("b", { option: "x" });
    expect(screen.queryByRole("listbox")).toBeNull();
  });
  it("folds with Escape and comes back with focus", async () => {
    const onLater = vi.fn();
    const { rerender } = render(<DecisionCard decisions={[ask("a")]} onLater={onLater} reveal={0} />);
    act(() => screen.getByRole("option", { name: /Why/ }).focus());
    await userEvent.keyboard("{Escape}");
    expect(onLater).toHaveBeenCalledWith("a");
    expect(document.activeElement).toBe(btn("Show"));
    rerender(<DecisionCard decisions={[ask("a")]} onLater={onLater} reveal={1} />);
    expect(screen.getByRole("option", { name: /Why/ })).toBe(document.activeElement);
  });
  it("keeps the question open when the answer fails", async () => {
    const onDecide = flaky();
    render(<DecisionCard decisions={[ask("a", { kind: "approval" })]} onDecide={onDecide} />);
    await userEvent.click(btn("Approve"));
    expect(await screen.findByRole("alert")).toBeTruthy();
    await userEvent.click(btn("Decline"));
    expect(onDecide).toHaveBeenLastCalledWith("a", "decline");
  });
});

describe("AgentLedger", () => {
  const e = (id: string, at: number, dependsOn?: string[], reversible?: boolean) => ({ id, action: id, system: "S", at, dependsOn, reversible });
  const entries = [e("price", 1), e("deals", 2, ["price"]), e("mail", 3, ["price"], false), e("sheet", 4, ["deals"]), e("other", 5)];
  it("undoes the whole chain but never what can't be undone", async () => {
    const onUndo = vi.fn();
    const onRedo = vi.fn();
    render(<AgentLedger entries={entries} now={10} onUndo={onUndo} onRedo={onRedo} />);
    expect(screen.getAllByRole("listitem")[0].textContent).toContain("other");
    const undo = btn("Undo 3: price, and 2 linked changes");
    act(() => undo.focus());
    expect(screen.getAllByText("Also undone")).toHaveLength(2);
    expect(screen.getByText("Stays as it is")).toBeTruthy();
    await userEvent.click(undo);
    expect(onUndo).toHaveBeenCalledExactlyOnceWith(["price", "deals", "sheet"]);
    // A change can't come back without what it builds on
    await userEvent.click(btn(/^Redo 3: sheet/));
    expect([...onRedo.mock.calls[0][0]].sort()).toEqual(["deals", "price", "sheet"]);
    expect(screen.queryByText("Undone")).toBeNull();
  });
  it("changes nothing when undoing fails, and survives a loop", async () => {
    render(<AgentLedger entries={[e("a", 1, ["b", "ghost"]), e("b", 2, ["a"])]} onUndo={flaky()} />);
    await userEvent.click(btn(/^Undo 2: a/));
    expect(await screen.findByRole("alert")).toBeTruthy();
    expect(screen.queryByText("Undone")).toBeNull();
  });
});

describe("GuardrailFunnel", () => {
  const stages = [
    { id: "in", label: "In", passed: 100, parts: [{ id: "p", label: "Web", value: 100 }] },
    { id: "check", label: "Check", passed: 80, blocked: 20, examples: [{ id: "x", text: "call 555", match: "555", replace: "phone", action: "Allow once" }] },
    { id: "out", label: "Out", passed: 80 },
  ];
  it("opens on the first catch and never shows a masked value", () => {
    const { container } = render(<GuardrailFunnel stages={stages} />);
    expect(screen.getByRole("option", { name: /Check.*80\s*passed, 80%\s*of all.*20 blocked/, selected: true })).toBeTruthy();
    expect(screen.getByText("20% of what reached it was blocked")).toBeTruthy();
    expect(container.innerHTML).not.toContain("555");
  });
  it("looks around with arrows and returns with Escape", async () => {
    const onStageChange = vi.fn();
    render(<GuardrailFunnel stages={stages} onStageChange={onStageChange} />);
    act(() => screen.getByRole("option", { selected: true }).focus());
    await userEvent.keyboard("{Home}");
    expect(screen.getByText("Web")).toBeTruthy();
    await userEvent.keyboard("{Escape}");
    expect(screen.getByRole("option", { selected: true })).toBe(document.activeElement);
    expect(onStageChange).not.toHaveBeenCalled();
    await userEvent.keyboard("{ArrowDown}{Enter}");
    expect(onStageChange).toHaveBeenCalledExactlyOnceWith("out");
  });
  it("runs an example's action once and says when it fails", async () => {
    const onAction = flaky();
    render(<GuardrailFunnel stages={stages} onAction={onAction} />);
    await userEvent.dblClick(btn("Allow once"));
    expect(onAction).toHaveBeenCalledExactlyOnceWith("check", "x");
    expect((await screen.findByRole("alert")).textContent).toContain("still blocked");
  });
});

describe("ReviewCenter", () => {
  const item = (id: string, risk: ReviewItem["risk"], more: Partial<ReviewItem> = {}): ReviewItem => ({ id, title: `Item ${id}`, agent: "A", type: "T", risk, confidence: 0.9, createdAt: 0, body: `Text ${id}`, ...more });
  const items = [item("low", "low"), item("high", "high"), item("mid", "medium", { confidence: 0.4 })];
  const shown = () => screen.getByRole("heading", { level: 4 }).textContent;
  const focusRoot = () => act(() => screen.getByRole("region", { name: "Review center" }).focus());
  it("goes through the queue by risk with single keys, and undoes", async () => {
    const onDecide = vi.fn();
    const onUndo = vi.fn();
    render(<><ReviewCenter items={items} now={0} reviewed={5} onDecide={onDecide} onUndo={onUndo} /><input aria-label="Else" /></>);
    await userEvent.type(screen.getByRole("textbox", { name: "Else" }), "a");
    expect(onDecide).not.toHaveBeenCalled();
    focusRoot();
    await userEvent.keyboard("a");
    expect(onDecide).toHaveBeenLastCalledWith(items[1], { decision: "approved" });
    fireEvent.keyDown(document.activeElement!, { key: "a", repeat: true });
    expect(onDecide).toHaveBeenCalledTimes(1);
    expect(shown()).toBe("Item mid");
    await userEvent.keyboard("r2");
    expect(onDecide).toHaveBeenLastCalledWith(items[2], { decision: "rejected", reason: "Tone" });
    expect(screen.getByText((_, n) => n?.textContent === "7 of 8 reviewed")).toBeTruthy();
    await userEvent.keyboard("z");
    expect(onUndo).toHaveBeenCalledWith(items[2], { decision: "rejected", reason: "Tone" });
    expect(shown()).toBe("Item mid");
  });
  it("sends only what was edited, and keeps the edit when it fails", async () => {
    const onDecide = flaky();
    render(<ReviewCenter items={[items[1]]} now={0} onDecide={onDecide} />);
    focusRoot();
    await userEvent.keyboard("e");
    await userEvent.type(screen.getByRole("textbox"), " as");
    await userEvent.click(btn("Approve with edits"));
    expect(await screen.findByRole("alert")).toBeTruthy();
    expect((screen.getByRole("textbox") as HTMLTextAreaElement).value).toBe("Text high as");
    await userEvent.click(btn("Approve with edits"));
    expect(onDecide).toHaveBeenLastCalledWith(items[1], { decision: "approved", text: "Text high as" });
    expect(await screen.findByText("All reviewed. New items show up here.")).toBe(document.activeElement);
  });
  it("doesn't swap the open item when a riskier one arrives", () => {
    const { rerender } = render(<ReviewCenter items={[items[0]]} now={0} />);
    rerender(<ReviewCenter items={items} now={0} />);
    expect(shown()).toBe("Item low");
  });
});

describe("ToolAccessMap", () => {
  const agents: MapAgent[] = [
    { id: "a", name: "Ann", status: "running" as const, tools: [{ id: "git", name: "Git", calls: [{ id: "1", status: "done" as const, input: { n: 1 } }, { id: "2", status: "failed" as const, input: { n: 2 }, error: "Nope" }] }, { id: "web", name: "Web" }] },
    { id: "b", name: "Bob", status: "done" as const, tools: [{ id: "web", name: "Web" }] },
  ];
  it("says what each agent can reach", async () => {
    render(<ToolAccessMap agents={agents} />);
    expect(btn(/Git\s*2 calls, 1 failed/)).toBeTruthy();
    expect(screen.queryByRole("button", { name: /Web/ })).toBeNull();
    act(() => screen.getByRole("tab", { name: "Ann" }).focus());
    await userEvent.keyboard("{ArrowRight}");
    expect(screen.getByText("No access")).toBeTruthy();
    expect(screen.getByRole("tab", { name: "Bob" })).toBe(document.activeElement);
  });
  it("replays a call with a changed input, once it is valid", async () => {
    const onReplay = vi.fn();
    render(<ToolAccessMap agents={agents} onReplay={onReplay} />);
    await userEvent.click(btn(/Git/));
    expect(screen.getByRole("option", { selected: true })).toBe(document.activeElement);
    expect(screen.getByText("Nope")).toBeTruthy();
    await userEvent.keyboard("{ArrowUp}");
    await userEvent.click(btn("Change input"));
    const field = screen.getByRole("textbox");
    fireEvent.change(field, { target: { value: "{" } });
    fireEvent.keyDown(field, { key: "Enter", metaKey: true });
    expect(screen.getByRole("alert").textContent).toContain("valid JSON");
    fireEvent.change(field, { target: { value: '{"n":3}' } });
    fireEvent.keyDown(field, { key: "Enter", metaKey: true });
    expect(onReplay).toHaveBeenCalledExactlyOnceWith(agents[0].tools[0].calls![0], { n: 3 }, expect.objectContaining({ id: "git" }), agents[0]);
    await userEvent.keyboard("{Escape}");
    expect(btn(/Git/)).toBe(document.activeElement);
  });
});

describe("ExtractionReview", () => {
  const doc: ReviewDoc = { id: "d", title: "Mail", text: "Order 12 of 12", source: { name: "Email" }, fields: [{ id: "o", label: "order", value: "12", quote: "Order 12" }, { id: "in", label: "inner", value: "12", quote: "12" }, { id: "t", label: "total", value: "$9", from: { source: "Shop", call: "get(12)" } }] };
  it("marks quotes once and shows where a looked-up value came from", async () => {
    const { container } = render(<ExtractionReview docs={[doc]} model={{ id: "m", name: "M" }} />);
    expect([...container.querySelectorAll("mark")].map((m) => m.textContent)).toEqual(["Order 12"]);
    expect(container.querySelector("article")!.textContent).toContain("Order 12 of 12");
    await userEvent.click(btn(/total/));
    expect(screen.getByText("get(12)")).toBeTruthy();
  });
  it("saves a mistake with its lesson, keeping the form when saving fails", async () => {
    const onSaveCase = flaky();
    render(<ExtractionReview docs={[doc]} model={{ id: "m", name: "M" }} initialField="t" onSaveCase={onSaveCase} />);
    await userEvent.click(btn("Mark as wrong"));
    await userEvent.keyboard("{Escape}");
    expect(btn("Mark as wrong")).toBe(document.activeElement);
    await userEvent.click(btn("Mark as wrong"));
    await userEvent.type(screen.getByRole("textbox"), "$19");
    await userEvent.click(screen.getByRole("radio", { name: "Out of date" }));
    await userEvent.click(btn("Save the mistake"));
    expect(await screen.findByRole("alert")).toBeTruthy();
    expect((screen.getByRole("textbox") as HTMLInputElement).value).toBe("$19");
    await userEvent.click(btn("Save the mistake"));
    expect(onSaveCase).toHaveBeenLastCalledWith(expect.objectContaining({ field: "total", source: "Shop", wrong: "$9", right: "$19", reason: "Out of date", lesson: "Take total from the newest entry in Shop." }), doc);
    expect(btn(/total/)).toBe(document.activeElement);
  });
});

it("renders with nothing to show", () => {
  render(
    <>
      <ApprovalGates gates={[]} />
      <AutonomyDial actions={[]} />
      <PermissionRequest agent={{ name: "" }} action="" scopes={[]} />
      <BlockedOnYou agents={[]} spans={[]} />
      <HandoffRequest customer="" waitingSince={NaN} />
      <ConfidenceGate decisions={[]} model={{ name: "" }} />
      <ReviewCenter items={[]} />
      <ToolAccessMap agents={[]} />
      <ExtractionReview docs={[]} model={{ id: "", name: "" }} />
      <DecisionCard decisions={[]} />
      <DecisionCard decisions={[{ id: "bare", question: "" }]} />
      <AgentLedger entries={[]} />
      <GuardrailFunnel stages={[]} />
      <GuardrailFunnel stages={[{ id: "zero", label: "", passed: NaN }]} ranges={["1h", "2h"]} range="gone" />
    </>,
  );
});
