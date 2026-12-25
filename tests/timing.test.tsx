import { act, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { AgentFlameGraph, type FlameNode } from "../components/agent-flame-graph";
import { AgentLanes, type LaneTask } from "../components/agent-lanes";
import { AgentSwimlaneCard, type LaneStep } from "../components/agent-swimlane-card";
import { AgentTimeSplit } from "../components/agent-time-split";
import { AgentTiming } from "../components/agent-timing";
import { CostWaterfall, type CostStep } from "../components/cost-waterfall";
import { CriticalPath, type CriticalSpan } from "../components/critical-path";
import { DiffTimeline } from "../components/diff-timeline";
import { HandoffSwimlanes, type SwimTask } from "../components/handoff-swimlanes";
import { LatencyRange } from "../components/latency-range";
import { PlanVsActual, type PlanStep } from "../components/plan-vs-actual";
import { WorkflowRunTimeline, type WorkflowRun } from "../components/workflow-run-timeline";

describe("AgentLanes", () => {
  const agents = [{ id: "a", name: "Ann" }, { id: "b", name: "Bo" }];
  const wait: LaneTask = { id: "w", agentId: "a", title: "Pay", status: "waiting", start: 1000, ask: "Pay it?" };
  it("hands the task to onApprove and puts focus back on its block", async () => {
    const onApprove = vi.fn();
    render(<AgentLanes agents={agents} tasks={[wait]} now={9000} span={10_000} onApprove={onApprove} />);
    const block = screen.getByRole("button", { name: "Ann, Pay, Needs you, 8.0s" });
    await userEvent.click(block);
    expect(document.activeElement?.textContent).toBe("Approve");
    await userEvent.keyboard("{Enter}");
    expect(onApprove).toHaveBeenCalledExactlyOnceWith(wait);
    expect(document.activeElement).toBe(block);
  });
  it("changes the status itself without a handler, and Escape closes", async () => {
    render(<AgentLanes agents={agents} tasks={[wait]} now={9000} span={10_000} />);
    await userEvent.click(screen.getByRole("button", { name: /Pay/ }));
    await userEvent.keyboard("{Escape}");
    expect(screen.queryByText("Pay it?")).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: /Pay/ }));
    await userEvent.click(screen.getByRole("button", { name: "Approve" }));
    expect(screen.getByRole("button", { name: /Pay, Running/ })).toBeTruthy();
    expect(screen.getByRole("status").textContent).toBe("0 need you, 1 running");
  });
  it("gives overlapping work its own row and leaves out what is off the window", () => {
    render(<AgentLanes agents={agents} now={100_000} span={10_000} tasks={[
      { id: "1", agentId: "a", title: "One", status: "running", start: 92_000 }, { id: "2", agentId: "a", title: "Two", status: "running", start: 95_000 },
      { id: "3", agentId: "a", title: "Old", status: "done", start: 1, end: 2 }, { id: "4", agentId: "ghost", title: "Lost", status: "done", start: 95_000, handoffTo: "nope" },
    ]} />);
    const [one, two] = within(screen.getByRole("list", { name: "Ann" })).getAllByRole("button");
    expect(one.style.top).not.toBe(two.style.top);
    expect(screen.queryByRole("button", { name: /Old|Lost/ })).toBeNull();
  });
  it("renders empty", () => { render(<AgentLanes agents={[]} tasks={[]} />); });
});

describe("AgentTiming", () => {
  const people = [{ id: "a", name: "Ann" }, { id: "n", name: "None" }, { id: "b", name: "Bo" }];
  const segments = [
    { who: "a", state: "thinking" as const, start: 0, end: 4 }, { who: "a", state: "tool" as const, start: 4, end: 8, label: "grep" },
    { who: "b", state: "tool" as const, start: 9, label: "edit" }, { who: "b", state: "tool" as const, start: 90, label: "later" },
  ];
  it("walks steps along a row and across rows, and hides what hasn't happened", async () => {
    render(<AgentTiming participants={people} segments={segments} now={12} />);
    expect(screen.queryByRole("button", { name: /later/ })).toBeNull();
    await userEvent.tab();
    await userEvent.keyboard("{ArrowRight}");
    expect(document.activeElement?.getAttribute("aria-label")).toBe("Ann, tool call, grep, from 0:04 for 4.0s");
    await userEvent.keyboard("{ArrowDown}");
    expect(document.activeElement?.getAttribute("aria-label")).toBe("Bo, tool call, edit, from 0:09 for 3.0s");
  });
  it("renders empty, and with handoffs to nobody", () => {
    render(<><AgentTiming participants={[]} segments={[]} /><AgentTiming participants={people} segments={[]} handoffs={[{ from: "a", to: "x", at: 1 }]} /></>);
  });
});

describe("AgentTimeSplit", () => {
  const bars = (c: HTMLElement) => [...c.querySelectorAll(".ami-timesplit__strip i")] as HTMLElement[];
  it("keeps every part on the strip and the shares whole", () => {
    const { container } = render(<AgentTimeSplit ticks={20} slices={[{ id: "a", label: "A", ms: 1e7, color: "red" }, { id: "b", label: "B", ms: 10, color: "blue" }, { id: "c", label: "C", ms: NaN }]} />);
    expect(bars(container)).toHaveLength(20);
    expect(bars(container).filter((b) => b.style.getPropertyValue("--dye") === "blue")).toHaveLength(1);
    expect(screen.getAllByRole("listitem").map((l) => l.lastElementChild!.textContent)).toEqual(["99%", "<1%", "0%"]);
  });
  it("joins the smallest parts past four", () => {
    render(<AgentTimeSplit slices={[5, 1, 4, 2, 3].map((n) => ({ id: `${n}`, label: `L${n}`, ms: n * 60_000 }))} />);
    expect(screen.getAllByRole("listitem").map((l) => l.textContent)).toEqual(["L55m 0s33%", "L44m 0s27%", "L33m 0s20%", "Other (2)3m 0s20%"]);
  });
  it("renders empty", () => { render(<AgentTimeSplit slices={[]} />); fireEvent.focus(document.body); });
});

describe("AgentFlameGraph", () => {
  const root: FlameNode = {
    id: "r", name: "Lead", kind: "agent", start: 0, end: 100_000,
    children: [
      { id: "a", name: "Ann", kind: "agent", start: 0, end: 60_000, children: [{ id: "a1", name: "grep", kind: "tool", status: "failed", start: 0, end: 30_000, tokens: 10, error: "No" }] },
      { id: "b", name: "Bo", kind: "agent", start: 20_000, end: 80_000, children: [{ id: "b1", name: "opus", kind: "llm", start: 20_000, end: 70_000, tokens: 30, cost: NaN }] },
    ],
  };
  const block = (name: RegExp) => screen.getByRole("treeitem", { name });
  it("puts parallel agents on separate tracks, and lays tokens end to end", async () => {
    render(<AgentFlameGraph root={root} />);
    expect(parseFloat(block(/^Bo/).style.top)).toBeGreaterThan(parseFloat(block(/^grep/).style.top));
    expect(block(/^Lead/).getAttribute("aria-label")).toBe("Lead, Agent, done, 1m 40s, 40 tokens");
    await userEvent.click(screen.getByRole("radio", { name: "Tokens" }));
    expect(block(/^Bo/).style.top).toBe(block(/^Ann/).style.top);
    expect(parseFloat(block(/^Bo/).style.left)).toBeCloseTo(25);
  });
  it("zooms with Enter and Escape and retries with R", async () => {
    const onRetry = vi.fn();
    const onZoomChange = vi.fn();
    render(<AgentFlameGraph root={root} onRetry={onRetry} onZoomChange={onZoomChange} />);
    await userEvent.tab(); await userEvent.tab(); await userEvent.tab(); await userEvent.tab();
    await userEvent.keyboard("{ArrowDown}{Enter}");
    expect(onZoomChange).toHaveBeenLastCalledWith("a");
    expect(screen.queryByRole("treeitem", { name: /^Bo/ })).toBeNull();
    await userEvent.keyboard("{ArrowDown}r{Escape}");
    expect(onRetry).toHaveBeenCalledExactlyOnceWith(root.children![0].children![0]);
    expect(onZoomChange).toHaveBeenLastCalledWith(null);
  });
  it("counts matches and overlapping time once", async () => {
    render(<AgentFlameGraph root={root} />);
    await userEvent.type(screen.getByRole("searchbox"), "o");
    expect(screen.getByRole("status").textContent).toBe("2 matches, 60% of the time");
  });
  it("renders with nothing in the run", () => {
    for (const metric of ["time", "tokens", "cost"] as const) render(<AgentFlameGraph metric={metric} root={{ id: "r", name: "Run", kind: "agent", start: NaN }} />);
  });
});

describe("CostWaterfall", () => {
  const steps: CostStep[] = [
    { id: "a", name: "Plan", kind: "llm", status: "done", cost: 0.1, tokensIn: 100 },
    { id: "b", name: "Agent", kind: "agent", status: "done", children: [{ id: "b1", name: "Search", kind: "tool", status: "done", cost: 0.3 }, { id: "b2", name: "Credit", kind: "tool", status: "done", cost: -0.2 }] },
    { id: "c", name: "Broken", kind: "tool", status: "running", cost: NaN },
  ];
  const bar = (name: RegExp) => screen.getByRole("treeitem", { name }).querySelector<HTMLElement>(".ami-cost__bar")!.style;
  it("starts each bar where the last ended, and steps back for a credit", () => {
    render(<CostWaterfall steps={steps} />);
    expect(screen.getByText("$0.20", { selector: ".ami-cost__sum *" })).toBeTruthy();
    expect(parseFloat(bar(/^Search/).left)).toBeCloseTo(25);
    expect(parseFloat(bar(/^Credit/).left)).toBeCloseTo(50);
    expect(screen.getByRole("status").textContent).toBe("Live");
  });
  it("unfolds and focuses the most expensive step", async () => {
    const onOpenChange = vi.fn();
    render(<CostWaterfall steps={steps} defaultCollapsed={["b"]} onOpenChange={onOpenChange} />);
    expect(screen.queryByRole("treeitem", { name: /^Search/ })).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: /Most expensive/ }));
    expect(onOpenChange).toHaveBeenCalledWith("b1", steps[1].children![0]);
    expect(document.activeElement).toBe(screen.getByRole("treeitem", { name: /^Search/ }));
    await userEvent.keyboard("{ArrowLeft}{ArrowLeft}");
    expect(screen.queryByRole("treeitem", { name: /^Search/ })).toBeNull();
  });
  it("renders empty", () => { render(<><CostWaterfall steps={[]} /><CostWaterfall steps={[]} mode="tokens" /></>); });
});

describe("CriticalPath", () => {
  const lanes = [{ id: "x", name: "Xi" }, { id: "y", name: "Yo" }];
  const spans: CriticalSpan[] = [
    { id: "a", name: "A", lane: "x", kind: "llm", duration: 4000 },
    { id: "b", name: "B", lane: "y", kind: "llm", duration: 6000, start: 5000, deps: ["a"] },
    { id: "c", name: "C", lane: "x", kind: "tool", duration: 2000, deps: ["a"] },
    { id: "d", name: "D", lane: "x", kind: "tool", duration: 1000, deps: ["b", "c"] },
  ];
  it("finds the slack, and shortening a step moves the end while waits stay", async () => {
    const onChange = vi.fn();
    render(<CriticalPath lanes={lanes} spans={spans} step={5500} onChange={onChange} />);
    screen.getByRole("button", { name: "C, Xi, 2.0s, 5.0s to spare" }).focus();
    await userEvent.keyboard("{ArrowDown}{Shift>}{ArrowLeft}{/Shift}");
    // B is 0.5s after its 1s wait, so C now sets the end
    expect(onChange).toHaveBeenLastCalledWith({ durations: { b: 500 }, lanes: {}, end: 7000, baseEnd: 12_000, critical: ["a", "c", "d"] });
    expect(document.activeElement?.getAttribute("aria-label")).toBe("B, Yo, 0.5s, was 6.0s, 0.5s to spare");
    await userEvent.keyboard("r");
    expect(onChange.mock.lastCall![0].end).toBe(12_000);
    expect(document.activeElement?.getAttribute("aria-label")).toMatch(/^B, Yo, 6.0s, on/);
  });
  it("moves a step to another agent, who runs one thing at a time", async () => {
    const onChange = vi.fn();
    render(<CriticalPath lanes={lanes} spans={spans} onChange={onChange} />);
    screen.getByRole("button", { name: /^C/ }).focus();
    await userEvent.keyboard("{Alt>}{ArrowDown}{/Alt}");
    expect(onChange.mock.lastCall![0]).toMatchObject({ lanes: { c: "y" }, end: 14_000 });
    expect(document.activeElement?.getAttribute("aria-label")).toMatch(/^C, Yo/);
  });
  it("survives loops, unknown ids and nothing", () => {
    render(<><CriticalPath lanes={[]} spans={spans} /><CriticalPath lanes={lanes} spans={[]} /><CriticalPath lanes={lanes} spans={[{ ...spans[0], deps: ["b", "zz"] }, spans[1], { ...spans[2], id: "q", lane: "zz", duration: NaN }]} /></>);
  });
});

describe("LatencyRange", () => {
  const points = [{ label: "13", p50: 900, p95: 1200, runs: 8 }, { label: "14", p50: 3000, p95: 1000 }, { label: "x", p50: NaN, p95: 1 }, { label: "15", p50: 500, p95: 1500 }];
  it("walks the hours, turns swapped values round and says what is above target", async () => {
    render(<LatencyRange points={points} target={2500} />);
    const chart = screen.getByRole("group", { name: "Answer time by hour" });
    await userEvent.tab();
    expect(document.activeElement).toBe(chart);
    await userEvent.keyboard("{ArrowLeft}{ArrowLeft}");
    expect(chart.querySelector("[aria-live]")!.textContent).toBe("14:00: p95 3.0s, p50 1.0s, above target");
    await userEvent.keyboard("{Home}{ArrowLeft}");
    expect(chart.querySelector("[aria-live]")!.textContent).toBe("13:00: p95 1.2s, p50 900ms, 8 runs");
    await userEvent.keyboard("{Escape}");
    expect(chart.querySelector("[aria-live]")!.textContent).toMatch(/^15:00/);
  });
  it("renders empty", () => { render(<LatencyRange points={[]} target={0} />); });
});

describe("WorkflowRunTimeline", () => {
  const h = 3_600_000;
  const runs: WorkflowRun[] = [
    { id: "a", label: "Ask", phases: [{ id: "1", kind: "agent", title: "Write", start: h, end: 2 * h }, { id: "2", kind: "approval", title: "Sign", start: 2 * h }] },
    { id: "b", label: "Broke", phases: [{ id: "1", kind: "lookup", title: "Find", start: h, end: h, status: "failed" }] },
    { id: "c", label: "Before", phases: [{ id: "1", kind: "agent", title: "Old", start: -9 * h, end: -8 * h }] },
    { id: "d", label: "None", phases: [] },
  ];
  it("sums up the runs in range and opens one", async () => {
    const onOpen = vi.fn();
    render(<WorkflowRunTimeline runs={runs} from={0} to={new Date(10 * h)} now={5 * h} onOpen={onOpen} />);
    expect(screen.getByRole("status").textContent).toBe("2 runs, 1 needs you, 1 failed");
    const row = screen.getByRole("button", { name: /^Ask/ });
    await userEvent.click(row);
    expect(row.getAttribute("aria-expanded")).toBe("true");
    expect(screen.getByText("3h 0m so far")).toBeTruthy();
    await userEvent.click(screen.getAllByRole("button", { name: "Open run" })[0]);
    expect(onOpen).toHaveBeenCalledWith("a");
    await userEvent.keyboard("{Escape}");
    expect(document.activeElement).toBe(row);
  });
  it("renders empty and with a range that ends before it starts", () => { render(<WorkflowRunTimeline runs={[]} from={5} to={1} />); });
});

describe("DiffTimeline", () => {
  const edits = [{ at: 30, file: "a/two.ts", added: 5, removed: 1, diff: ["+ two"] }, { at: 10, file: "one.ts", added: 2, removed: 0, diff: ["+ one"] }, { at: 90, file: "late.ts", added: 9, removed: 9 }];
  it("hides later edits and steps through the rest in order", async () => {
    render(<DiffTimeline agent={{ id: "a", name: "Ann" }} edits={edits} elapsed={40} />);
    expect(screen.getByRole("status").textContent).toBe("2 edits in 2 files");
    expect(screen.getByRole("img", { name: "7 added, 1 removed" })).toBeTruthy();
    screen.getByRole("group", { name: /^Lines changed/ }).focus();
    await userEvent.keyboard("{ArrowLeft}{ArrowLeft}");
    expect(screen.getByRole("group", { name: "Changed lines in one.ts" }).textContent).toContain("+ one");
    await userEvent.keyboard("{Escape}");
    expect(screen.getByRole("group", { name: "Changed lines in a/two.ts" })).toBeTruthy();
  });
  it("renders empty", () => { render(<DiffTimeline agent={{ id: "a", name: "Ann" }} edits={[]} live />); });
});

describe("PlanVsActual", () => {
  const steps: PlanStep[] = [
    { id: "a", title: "Read", plan: 10_000, start: 0, end: 15_000 }, { id: "b", title: "Build", plan: 20_000, deps: ["a"], start: 15_000 }, { id: "c", title: "Ship", plan: 5_000, deps: ["b"] },
  ];
  it("pushes the finish when a step runs over", () => {
    const { rerender } = render(<PlanVsActual steps={steps} now={20_000} />);
    expect(screen.getByText("5s behind")).toBeTruthy();
    expect(screen.getByText("0:40", { selector: ".ami-roll *" })).toBeTruthy();
    expect(screen.getAllByRole("listitem")[2].textContent).toContain("expected to start at 0:35, planned 0:05, waits for Build");
    rerender(<PlanVsActual steps={steps} now={45_000} />);
    expect(screen.getByText("15s behind")).toBeTruthy();
    expect(screen.getAllByRole("listitem")[1].textContent).toContain("+10s");
  });
  it("survives loops, unknown ids and nothing", () => {
    render(<><PlanVsActual steps={[]} /><PlanVsActual steps={[{ id: "a", title: "A", plan: NaN, deps: ["b", "zz"] }, { id: "b", title: "B", plan: 5, deps: ["a"] }]} /></>);
  });
});

describe("HandoffSwimlanes", () => {
  const lanes = [{ id: "me", name: "Me" }, { id: "bot", name: "Bot" }];
  const tasks: SwimTask[] = [
    { id: "a", lane: "me", title: "Ask", status: "done" }, { id: "b", lane: "bot", title: "Build", status: "done" },
    { id: "g", lane: "me", title: "Check", kind: "gate", status: "waiting" }, { id: "z", lane: "nobody", title: "Lost" }, { id: "s", lane: "bot", title: "Send" },
  ];
  it("approves a waiting gate in place and returns focus", async () => {
    const onApprove = vi.fn();
    const onSelect = vi.fn();
    render(<HandoffSwimlanes lanes={lanes} tasks={tasks} onApprove={onApprove} onSelect={onSelect} />);
    expect(screen.getByRole("status").textContent).toBe("Waiting for you");
    expect(screen.queryByRole("button", { name: /Lost/ })).toBeNull();
    const gate = screen.getByRole("button", { name: "Check , approval, Me, Waiting for you" });
    await userEvent.click(gate);
    expect(screen.getByRole("group", { name: "Check" }).textContent).toContain("Goes toSend (Bot)");
    expect(document.activeElement?.textContent).toBe("Approve");
    await userEvent.keyboard("{Enter}");
    expect(onApprove).toHaveBeenCalledExactlyOnceWith(tasks[2]);
    expect(onSelect.mock.calls).toEqual([[tasks[2]], [null]]);
    expect(document.activeElement).toBe(gate);
  });
  it("places parallel work of one lane in separate columns, and cuts loops", () => {
    render(<HandoffSwimlanes lanes={lanes} tasks={[{ id: "a", lane: "me", title: "A", after: ["c"] }, { id: "b", lane: "bot", title: "B", after: ["a"] }, { id: "c", lane: "bot", title: "C", after: ["a"] }]} />);
    const lefts = screen.getAllByRole("button").map((b) => b.style.left);
    expect(new Set(lefts).size).toBe(3);
  });
  it("renders empty", () => { render(<><HandoffSwimlanes lanes={[]} tasks={tasks} /><HandoffSwimlanes lanes={lanes} tasks={[]} /></>); });
});

describe("AgentSwimlaneCard", () => {
  const agents = [{ id: "a", name: "Ann" }, { id: "b", name: "Bo" }];
  const steps: LaneStep[] = [{ id: "1", agent: "a", label: "Plan", start: 0, end: 10 }, { id: "2", agent: "b", label: "Build", start: 10, end: 20, from: "1" }, { id: "3", agent: "x", label: "Lost", start: 0 }];
  it("says who is on it, opens, and folds with Escape", async () => {
    const onOpenChange = vi.fn();
    render(<AgentSwimlaneCard title="Page" agents={agents} steps={steps} time={15} onOpenChange={onOpenChange} />);
    const card = screen.getByRole("button", { name: /Page.*Medium\s*priority.*Bo, build.*0:15.*75%/ });
    await userEvent.click(card);
    expect(card.getAttribute("aria-expanded")).toBe("true");
    expect(screen.getByText("Bo, Build, running, from Ann")).toBeTruthy();
    await userEvent.keyboard("{Escape}");
    expect(onOpenChange.mock.calls).toEqual([[true], [false]]);
    expect(document.activeElement).toBe(card);
  });
  it("runs a menu from the keyboard without folding the card", async () => {
    const onSelect = vi.fn();
    render(<AgentSwimlaneCard title="Page" agents={agents} steps={steps} defaultOpen menu={[{ id: "x", label: "Pause" }, { id: "y", label: "Stop", onSelect }]} />);
    const more = screen.getByRole("button", { name: "Actions for Page" });
    await userEvent.click(more);
    await userEvent.keyboard("{Escape}");
    expect(document.activeElement).toBe(more);
    expect(screen.getByRole("button", { name: /Medium\s*priority/ }).getAttribute("aria-expanded")).toBe("true");
    await userEvent.keyboard("{Enter}{ArrowDown}{Enter}");
    expect(onSelect).toHaveBeenCalledOnce();
    expect(screen.queryByRole("menu")).toBeNull();
  });
  it("counts on by itself while running", () => {
    vi.useFakeTimers();
    render(<AgentSwimlaneCard title="Page" agents={agents} steps={steps} time={3} running />);
    act(() => { vi.advanceTimersByTime(4000); });
    expect(screen.getByRole("button").textContent).toContain("0:07");
    vi.useRealTimers();
  });
  it("renders empty", () => { render(<AgentSwimlaneCard title="Page" agents={[]} steps={[]} defaultOpen />); });
});
