import { act, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AgentHandoff } from "../components/agent-handoff";
import { AgentInbox } from "../components/agent-inbox";
import { AgentPlan, type PlanStep } from "../components/agent-plan";
import { AgentTree } from "../components/agent-tree";
import { ApprovalCard } from "../components/approval-card";
import { ContextMap } from "../components/context-map";
import { RunControls } from "../components/run-controls";
import { TraceWaterfall, type TraceSpan } from "../components/trace-waterfall";

describe("ApprovalCard", () => {
  it("approves with the always choice and moves focus to the result", async () => {
    const onApprove = vi.fn();
    render(<ApprovalCard title="Send" onApprove={onApprove} />);
    await userEvent.click(screen.getByRole("checkbox"));
    await userEvent.click(screen.getByRole("button", { name: /Approve/ }));
    expect(onApprove).toHaveBeenCalledExactlyOnceWith({ always: true });
    expect(screen.getByRole("status").textContent).toBe("Approved: Send");
    expect((document.activeElement as HTMLElement).className).toContain("done");
  });
  it("stays pending when approving fails, and can be approved again", async () => {
    const onApprove = vi.fn().mockRejectedValueOnce(new Error("no")).mockResolvedValueOnce(undefined);
    render(<ApprovalCard title="Send" onApprove={onApprove} />);
    await userEvent.click(screen.getByRole("button", { name: /Approve/ }));
    expect(await screen.findByRole("alert")).toBeTruthy();
    await userEvent.click(screen.getByRole("button", { name: /Approve/ }));
    expect(await screen.findByText("Approved")).toBeTruthy();
  });
  it("answers to Ctrl+Enter and Escape", () => {
    const onApprove = vi.fn();
    const onDeny = vi.fn();
    render(<><ApprovalCard title="A" onApprove={onApprove} /><ApprovalCard title="B" onDeny={onDeny} /></>);
    fireEvent.keyDown(within(screen.getByRole("group", { name: "A" })).getByRole("checkbox"), { key: "Enter", ctrlKey: true });
    fireEvent.keyDown(within(screen.getByRole("group", { name: "B" })).getByRole("checkbox"), { key: "Escape" });
    expect(onApprove).toHaveBeenCalledOnce();
    expect(onDeny).toHaveBeenCalledWith({ reason: "user" });
  });
  describe("countdown", () => {
    beforeEach(() => { vi.useFakeTimers(); });
    afterEach(() => { vi.useRealTimers(); });
    const tick = (s: number) => { for (let i = 0; i < s; i++) act(() => { vi.advanceTimersByTime(1000); }); };
    it("denies once when it runs out", () => {
      const onDeny = vi.fn();
      const onExpire = vi.fn();
      render(<ApprovalCard title="A" expiresIn={3} onDeny={onDeny} onExpire={onExpire} />);
      tick(6);
      expect(onExpire).toHaveBeenCalledOnce();
      expect(onDeny).toHaveBeenCalledExactlyOnceWith({ reason: "timeout" });
    });
    it("pauses while focused", () => {
      const onDeny = vi.fn();
      render(<ApprovalCard title="A" expiresIn={3} onDeny={onDeny} />);
      act(() => screen.getByRole("checkbox").focus());
      tick(10);
      expect(onDeny).not.toHaveBeenCalled();
      act(() => screen.getByRole("checkbox").blur());
      tick(4);
      expect(onDeny).toHaveBeenCalledOnce();
    });
  });
});

describe("AgentTree", () => {
  const root = {
    id: "a", name: "Lead", task: "t", status: "running" as const, cost: 1, started: 0,
    children: [{ id: "b", name: "Kid", task: "t", status: "waiting" as const, ask: "Go?", cost: 0.5, children: [{ id: "c", name: "Leaf", task: "t", status: "failed" as const, cost: 0.25 }] }],
  };
  it("adds costs up, folds branches and reports answers", async () => {
    const onResolve = vi.fn();
    render(<AgentTree root={root} now={5000} onResolve={onResolve} />);
    expect(screen.getAllByText("$1.75")).toHaveLength(2);
    expect(screen.getByText("$0.75")).toBeTruthy();
    expect(screen.getByRole("status").textContent).toBe("3 agents, 1 running, 1 needs you, 1 failed");
    await userEvent.click(screen.getByRole("button", { name: "Approve Kid" }));
    expect(onResolve).toHaveBeenCalledWith(root.children[0], "approve");
    await userEvent.click(screen.getByRole("button", { name: "Hide 1 sub-agent of Kid" }));
    expect(screen.queryByText("Leaf")).toBeNull();
  });
});

describe("AgentInbox", () => {
  const task = { id: "a", title: "Migrate", agent: "X", status: "waiting" as const };
  it("moves a task itself without a handler", async () => {
    render(<AgentInbox tasks={[task]} />);
    await userEvent.click(screen.getByRole("button", { name: /Migrate/ }));
    await userEvent.click(screen.getByRole("button", { name: "Approve" }));
    expect(within(screen.getByRole("region", { name: /Running/ })).getByText("Migrate")).toBeTruthy();
  });
  it("shows a new status in place before the card changes column", () => {
    vi.useFakeTimers();
    vi.stubGlobal("matchMedia", () => ({ matches: false }));
    const { rerender } = render(<AgentInbox tasks={[{ ...task, status: "running" }]} />);
    rerender(<AgentInbox tasks={[{ ...task, status: "done" }]} />);
    const column = (name: RegExp) => within(screen.getByRole("region", { name })).queryByRole("button", { name: /Migrate.*Done/ });
    expect(column(/Running/)).toBeTruthy();
    act(() => { vi.advanceTimersByTime(700); });
    expect(column(/^Done/)).toBeTruthy();
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });
  it("leaves the task alone with a handler; Escape closes", async () => {
    const onApprove = vi.fn();
    render(<AgentInbox tasks={[task]} onApprove={onApprove} />);
    const row = screen.getByRole("button", { name: /Migrate/ });
    await userEvent.click(row);
    await userEvent.click(screen.getByRole("button", { name: "Approve" }));
    expect(onApprove).toHaveBeenCalledWith(task);
    expect(within(screen.getByRole("region", { name: /Needs you/ })).getByText("Migrate")).toBeTruthy();
    await userEvent.keyboard("{Escape}");
    expect(row.getAttribute("aria-expanded")).toBe("false");
    expect(document.activeElement).toBe(row);
  });
});

describe("TraceWaterfall", () => {
  const root: TraceSpan = {
    id: "r", name: "Run", kind: "agent", status: "done", start: 0, end: 9000,
    children: [
      { id: "x", name: "think", kind: "llm", status: "done", start: 0, end: 3000, cost: 0.1 },
      { id: "s", name: "Sub", kind: "subagent", status: "done", start: 3000, end: 9000, children: [{ id: "y", name: "search", kind: "tool", status: "done", start: 3000, end: 8000, cost: 0.2 }] },
    ],
  };
  it("rolls up cost and marks the slowest call", () => {
    render(<TraceWaterfall root={root} />);
    expect(screen.getByRole("treeitem", { name: /^Run\s*, Agent, done,.*9\.0s.*\$0\.300/ })).toBeTruthy();
    expect(screen.getByRole("treeitem", { name: /search.*Slowest/ })).toBeTruthy();
  });
  it("works from the keyboard", async () => {
    render(<TraceWaterfall root={root} />);
    await userEvent.tab();
    await userEvent.keyboard("{End}{ArrowLeft}");
    expect(document.activeElement?.textContent).toMatch(/^Sub/);
    await userEvent.keyboard("{ArrowLeft}");
    expect(screen.queryByRole("treeitem", { name: /search/ })).toBeNull();
    await userEvent.keyboard("{Enter}");
    expect(screen.getByRole("region", { name: "Sub" })).toBeTruthy();
    await userEvent.keyboard("{Escape}");
    expect(screen.queryByRole("region", { name: "Sub" })).toBeNull();
    expect(screen.getAllByRole("treeitem").filter((n) => n.tabIndex === 0)).toHaveLength(1);
  });
});

describe("ContextMap", () => {
  it("says when it is over the limit, and fills the area exactly", () => {
    const { container } = render(<ContextMap limit={100} blocks={[{ id: "a", label: "A", kind: "file", tokens: 90 }, { id: "b", label: "B", kind: "chat", tokens: 60 }]} />);
    expect(container.textContent).toContain("over by 50");
    const area = [...container.querySelectorAll<HTMLElement>("li")].reduce((s, li) => s + parseFloat(li.style.width) * parseFloat(li.style.height), 0);
    expect(area).toBeCloseTo(10_000, 3);
  });
  it("switches to the state before compaction", async () => {
    render(<ContextMap limit={100} blocks={[{ id: "s", label: "Sum", kind: "summary", tokens: 5 }]} compaction={{ before: [{ id: "o", label: "Old", kind: "chat", tokens: 80 }], summarized: ["o"] }} />);
    await userEvent.click(screen.getByRole("button", { name: "Before" }));
    expect(screen.getByRole("button", { name: /Old.*, Chat, 80 tokens, summarized/ })).toBeTruthy();
  });
});

describe("AgentHandoff", () => {
  it("only offers later agents, and restores lost items", async () => {
    const onAssign = vi.fn();
    const onRestore = vi.fn();
    const agents = ["A", "B", "C"].map((n) => ({ id: n, name: n }));
    const task = { id: "t", title: "Post", status: "working" as const, agent: "B" };
    const item = { id: "q", label: "Quotes", lost: true, why: "Too long" };
    const handoff = { id: "h", from: "A", to: "B", task: "Post", items: [item] };
    render(<AgentHandoff agents={agents} handoffs={[handoff]} tasks={[task]} onAssign={onAssign} onRestore={onRestore} />);
    const select = screen.getByRole("combobox", { name: "Pass Post on to" });
    expect(within(select).getAllByRole("option").map((o) => o.textContent)).toEqual(["Pass on", "C"]);
    await userEvent.selectOptions(select, "C");
    expect(onAssign).toHaveBeenCalledWith(task, agents[2]);
    await userEvent.click(screen.getByRole("button", { name: /1 lost/ }));
    await userEvent.click(screen.getByRole("button", { name: "Add back Quotes" }));
    expect(onRestore).toHaveBeenCalledWith(handoff, item);
  });
});

describe("AgentPlan", () => {
  const names = () => screen.getAllByRole("listitem").map((li) => li.querySelector("[data-step]")?.textContent);
  function Harness({ onRun }: { onRun?: (s: PlanStep[]) => void }) {
    const [steps, setSteps] = useState<PlanStep[]>(["One", "Two", "Three"].map((t) => ({ id: t, title: t })));
    return <AgentPlan title="Plan" steps={steps} onChange={setSteps} onRun={onRun} />;
  }
  it("moves, renames, removes and adds from the keyboard", async () => {
    const onRun = vi.fn();
    render(<Harness onRun={onRun} />);
    screen.getByRole("button", { name: "One" }).focus();
    await userEvent.keyboard("{Alt>}{ArrowDown}{/Alt}");
    expect(names()).toEqual(["Two", "One", "Three"]);
    expect(document.activeElement?.textContent).toBe("One");
    await userEvent.keyboard("{Enter}First{Enter}");
    expect(names()).toEqual(["Two", "First", "Three"]);
    expect(document.activeElement?.textContent).toBe("First");
    await userEvent.keyboard("{Delete}");
    expect(document.activeElement?.textContent).toBe("Three");
    await userEvent.type(screen.getByRole("textbox", { name: "Add a step" }), "Four{Enter}");
    await userEvent.click(screen.getByRole("button", { name: "Run plan" }));
    expect(onRun.mock.calls[0][0].map((s: PlanStep) => s.title)).toEqual(["Two", "Three", "Four"]);
  });
  it("lets a removed step fold away, out of reach, before it is gone", () => {
    vi.useFakeTimers();
    vi.stubGlobal("matchMedia", () => ({ matches: false }));
    render(<Harness />);
    fireEvent.click(screen.getByRole("button", { name: "Remove Two" }));
    expect(screen.getByText("Two").closest("li")?.hasAttribute("inert")).toBe(true);
    expect(screen.getByText("2 steps")).toBeTruthy();
    act(() => { vi.advanceTimersByTime(400); });
    expect(screen.queryByText("Two")).toBeNull();
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });
  it("cancels a rename with Escape", async () => {
    render(<Harness />);
    await userEvent.click(screen.getByRole("button", { name: "One" }));
    await userEvent.keyboard("Nope{Escape}");
    expect(names()).toEqual(["One", "Two", "Three"]);
  });
});

describe("RunControls", () => {
  it("steers, queues and stops while running", async () => {
    const f = { onSteer: vi.fn(), onQueue: vi.fn(), onStop: vi.fn(), onSend: vi.fn() };
    render(<RunControls status="running" prompt="p" {...f} />);
    const box = screen.getByRole("textbox");
    await userEvent.type(box, "left{Enter}");
    await userEvent.type(box, "next{Alt>}{Enter}{/Alt}");
    await userEvent.type(box, "{Escape}");
    expect(f.onSteer).toHaveBeenCalledExactlyOnceWith("left");
    expect(f.onQueue).toHaveBeenCalledExactlyOnceWith("next");
    expect(f.onStop).toHaveBeenCalledOnce();
    expect(f.onSend).not.toHaveBeenCalled();
  });
  it("does not send while composing or when blank", () => {
    const onSend = vi.fn();
    render(<RunControls onSend={onSend} />);
    const box = screen.getByRole("textbox");
    fireEvent.change(box, { target: { value: "こん" } });
    fireEvent.keyDown(box, { key: "Enter", isComposing: true });
    expect(onSend).not.toHaveBeenCalled();
    fireEvent.change(box, { target: { value: "  " } });
    fireEvent.keyDown(box, { key: "Enter" });
    expect(onSend).not.toHaveBeenCalled();
  });
  it("draws steering notes where they landed", () => {
    const { container } = render(<RunControls prompt="p" answer="Hello world" steers={[{ at: 3, text: "short" }]} />);
    expect(container.querySelector(".ami-run__answer")?.textContent).toBe("Hello You added shortworld");
  });
});
