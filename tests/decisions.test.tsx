import { act, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AgentRouter, type RouterRequest } from "../components/agent-router";
import { BeliefTrail } from "../components/belief-trail";
import { CaseModel, type CaseTask } from "../components/case-model";
import { ConflictRadar, type RadarFile } from "../components/conflict-radar";
import { DecisionLoop, type LoopEvent } from "../components/decision-loop";
import { DecisionPipeline, type PipeRun } from "../components/decision-pipeline";
import { DecisionTable, type DecisionRule } from "../components/decision-table";
import { DecisionTree, type Decision } from "../components/decision-tree";
import { FlowBuilder, type FlowStep } from "../components/flow-builder";
import { RootCauseTree, type Cause } from "../components/root-cause-tree";
import { TaintFlow } from "../components/taint-flow";
import { ThreatModel, type ThreatFlow, type ThreatNode } from "../components/threat-model";

const wait = (ms: number) => act(() => { vi.advanceTimersByTime(ms); });

describe("BeliefTrail", () => {
  it("says how far each source moved it, and reads a low belief as a sure no", () => {
    const { rerender } = render(<BeliefTrail expected={3} sources={[{ id: "a", title: "One", belief: 70 }, { id: "b", title: "Two", belief: NaN }, { id: "b", title: "Again", belief: 1 }]} />);
    expect(screen.getByRole("status").textContent).toBe("Read 2 of 3");
    expect(screen.getByText("Moved 20 points toward Yes, now at 70 of 100")).toBeTruthy();
    expect(screen.getByText("Did not move it, now at 70 of 100")).toBeTruthy();
    expect(screen.getByText("Source 3, not read yet")).toBeTruthy();
    rerender(<BeliefTrail expected={1} labels={{ no: "Stay", yes: "Move" }} sources={[{ id: "a", title: "One", belief: 9 }]} />);
    expect(screen.getByRole("status").textContent).toBe("Stay, 91% sure");
  });
  it("has no verdict while a source is being read, or with nothing", () => {
    render(<><BeliefTrail sources={[{ id: "a", title: "One" }]} /><BeliefTrail title="Empty" sources={[]} /></>);
    expect(screen.getAllByRole("status").map((s) => s.textContent)).toEqual(["Read 0 of 1", "Nothing read yet"]);
  });
});

describe("DecisionPipeline", () => {
  beforeEach(() => { vi.useFakeTimers(); });
  afterEach(() => { vi.useRealTimers(); });
  const steps = [{ id: "a", label: "Extract", kind: "extract" }, { id: "b", label: "Check", kind: "check" }, { id: "c", label: "Route", kind: "route" }];
  const runs: PipeRun[] = [
    { id: "1", title: "First", results: { a: { value: "38", wire: "amount: 38", ms: 0.42, cost: 0.00002 }, c: { value: "refund", score: 0.94, ms: 1.1, cost: 0.00001 } }, action: { label: "Refund", status: "Refunded" } },
    { id: "2", title: "Second", results: {}, action: { label: "Hand over", status: "Waiting", person: "Ines" } },
  ];
  it("plays a run, skips what has no result and adds up", () => {
    render(<DecisionPipeline steps={steps} runs={runs} />);
    wait(950); wait(250); wait(950);
    expect(screen.getByRole("status").textContent).toBe("First: Refund, Refunded, 2 calls in 1.52 ms for $0.00003");
    expect(screen.getByRole("button", { name: /^Check/ }).textContent).toContain("Skipped");
    fireEvent.click(screen.getByRole("button", { name: /^Route/ }));
    expect(screen.getAllByText("amount: 38")).toHaveLength(4);
    wait(20_000);
    expect(screen.getByRole("heading", { name: "First" })).toBeTruthy();
    fireEvent.keyDown(screen.getByRole("button", { name: /^Route/ }), { key: "Escape" });
    wait(3200); wait(250); wait(250); wait(250); wait(3200);
    expect(screen.getByRole("heading", { name: "Second" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Previous request" }));
    expect(screen.getByRole("heading", { name: "First" })).toBeTruthy();
  });
  it("renders with no runs", () => { render(<DecisionPipeline steps={steps} runs={[]} />); render(<DecisionPipeline steps={[]} runs={runs} />); });
});

describe("ConflictRadar", () => {
  const agents = [{ id: "a", name: "Ann" }, { id: "b", name: "Bob" }];
  const files: RadarFile[] = [
    { path: "src/x.ts", edits: [{ agentId: "a", lines: [1, 20], summary: "Ann’s way" }, { agentId: "b", lines: [30, 10] }] },
    { path: "y.ts", edits: [{ agentId: "a", lines: [1, 5] }, { agentId: "b", lines: [6, 9] }] },
    { path: "constructor", edits: [{ agentId: "a", lines: [3, 3] }, { agentId: "b", lines: [3, 3] }, { agentId: "gone", lines: [3, 3] }] },
  ];
  it("finds overlapping lines and merges only when all are settled", async () => {
    const onMerge = vi.fn();
    const onResolve = vi.fn();
    render(<ConflictRadar agents={agents} files={files} onMerge={onMerge} onResolve={onResolve} />);
    expect(screen.getByRole("status").textContent).toBe("2 conflicts to settle");
    await userEvent.click(screen.getByRole("button", { name: "Merge" }));
    await userEvent.click(screen.getByRole("radio", { name: /^Bob/ }));
    expect(onResolve).toHaveBeenLastCalledWith("src/x.ts", "b");
    expect(within(screen.getByRole("row", { name: /x\.ts/ })).getByText("Lines 1 to 20, dropped")).toBeTruthy();
    await userEvent.click(screen.getByRole("button", { name: "Next conflict" }));
    await userEvent.click(screen.getByRole("radio", { name: /^Ann/ }));
    expect(onMerge).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole("button", { name: "Merge" }));
    expect(onMerge).toHaveBeenCalledTimes(1);
  });
  it("waits for agents that still write, and renders empty", () => {
    render(<ConflictRadar agents={[{ ...agents[0], status: "running" }, agents[1]]} files={[files[1]]} />);
    expect(screen.getByRole("status").textContent).toBe("Waiting for Ann");
    render(<><ConflictRadar agents={[]} files={files} /><ConflictRadar agents={agents} files={[{ path: "a", edits: [] }]} /></>);
  });
});

describe("DecisionTable", () => {
  beforeEach(() => { vi.useFakeTimers(); });
  afterEach(() => { vi.useRealTimers(); });
  const inputs = [{ id: "n", label: "N", type: "number" as const }, { id: "s", label: "S" }];
  const outputs = [{ id: "o", label: "Out" }];
  const rule = (id: string, when: DecisionRule["when"]): DecisionRule => ({ id, when, then: { o: `to ${id}` } });
  const settle = (rules: DecisionRule[], values: Record<string, any>, hitPolicy?: "F" | "C") => {
    const onDecide = vi.fn();
    const { unmount } = render(<DecisionTable name="T" pace={10} hitPolicy={hitPolicy} inputs={inputs} outputs={outputs} rules={rules} request={{ id: "r", name: "R", values }} onDecide={onDecide} />);
    rules.forEach(() => wait(10));
    const status = screen.getByRole("status").textContent;
    unmount();
    expect(onDecide).toHaveBeenCalledTimes(1);
    return [onDecide.mock.calls[0][0], status];
  };
  it("reads DMN conditions and stops at the first match", () => {
    const rules = [rule("list", { s: '"a, b", "c"' }), rule("range", { n: "[5..10)", s: 'not("x", "y")' }), rule("less", { n: "< 5" }), rule("all", {})];
    expect(settle(rules, { n: 7, s: "a, b" })[0]).toEqual(["list"]);
    expect(settle(rules, { n: "7", s: "z" })).toEqual([["range"], "Rule 2 matched: to range"]);
    expect(settle(rules, { n: 10, s: "z" })[0]).toEqual(["all"]);
    expect(settle(rules, { n: 7, s: "y" })[0]).toEqual(["all"]);
    expect(settle(rules, { s: "x" })[0]).toEqual(["all"]);
    expect(settle(rules, { n: 4, s: "x" }, "C")).toEqual([["less", "all"], "Rules 3, 4 matched: to less; to all"]);
    expect(settle([rule("odd", { n: "< banana", s: "((" })], { n: 1, s: "q" })).toEqual([[], "No rule matched"]);
  });
  it("moves with the arrow keys and explains a rule", () => {
    render(<DecisionTable name="T" pace={0} inputs={inputs} outputs={outputs} rules={[rule("a", { n: "> 5" }), rule("b", {})]} request={{ id: "r", name: "R", values: { n: 3 } }} />);
    const one = screen.getByRole("button", { name: /^Rule 1/ });
    one.focus();
    fireEvent.click(one);
    expect(screen.getByText("3, doesn’t fit")).toBeTruthy();
    fireEvent.keyDown(one, { key: "ArrowDown" });
    expect(document.activeElement).toBe(screen.getByRole("button", { name: /^Rule 2/ }));
    fireEvent.keyDown(document.activeElement!, { key: "Escape" });
    expect(screen.queryByText("3, doesn’t fit")).toBeNull();
  });
  it("renders with nothing", () => { render(<DecisionTable name="T" inputs={[]} outputs={[]} rules={[]} />); render(<DecisionTable name="T" inputs={[]} outputs={[]} rules={[rule("a", {})]} request={{ id: "r", name: "", values: {} }} />); });
});

describe("DecisionTree", () => {
  const decisions: Decision[] = [
    { id: "1", question: "First?", agent: "Ann", options: [{ label: "A" }, { label: "B", effects: [["Costs ", { text: "$5", note: "Not refundable" }]] }] },
    { id: "2", question: "Second?", agent: "Bob", options: [{ label: "C", pick: true }] },
  ];
  it("picks by number, answers, and moves on to the next", async () => {
    const onChoose = vi.fn(async () => "On it");
    const { rerender } = render(<DecisionTree decisions={decisions} onChoose={onChoose} />);
    screen.getByRole("button", { name: /^A/ }).focus();
    await userEvent.keyboard("f");
    expect(screen.getByText("Not refundable")).toBeTruthy();
    await userEvent.keyboard("2");
    expect(onChoose).toHaveBeenCalledWith(decisions[0], { index: 1, option: decisions[0].options[1] });
    expect(await screen.findByText("On it")).toBeTruthy();
    rerender(<DecisionTree decisions={[decisions[1]]} onChoose={onChoose} />);
    expect(screen.getByRole("heading", { name: "First?" })).toBeTruthy();
    await userEvent.click(screen.getByRole("button", { name: "Next decision" }));
    expect(screen.getByRole("heading", { name: "Second?" })).toBeTruthy();
  });
  it("sends an instruction, and a failed send can be tried again", async () => {
    const onChoose = vi.fn().mockRejectedValueOnce(new Error()).mockResolvedValue(undefined);
    render(<DecisionTree decisions={[decisions[1]]} onChoose={onChoose} />);
    await userEvent.click(screen.getByRole("button", { name: /Something else/ }));
    const field = await screen.findByRole("textbox");
    await userEvent.type(field, "Do 1 thing{Enter}");
    expect(await screen.findByText(/didn’t reach/)).toBeTruthy();
    await userEvent.type(field, "{Enter}");
    expect(await screen.findByText("Bob goes on with this.")).toBeTruthy();
    expect(onChoose).toHaveBeenLastCalledWith(decisions[1], { other: "Do 1 thing" });
  });
  it("renders with nothing", () => { render(<DecisionTree decisions={[]} />); render(<DecisionTree decisions={[{ id: "x", question: "?", agent: "", options: [] }]} />); });
});

describe("DecisionLoop", () => {
  beforeEach(() => { vi.useFakeTimers(); });
  afterEach(() => { vi.useRealTimers(); });
  const event = (id: string, sure: number, choice = "pay"): LoopEvent => ({ id, title: `Event ${id}`, decision: { choice, scores: { [choice]: sure } }, outcome: id === "1" ? "right" : "wrong" });
  const actions = [{ id: "pay", label: "Pay", count: 4 }];
  const model = { id: "m", name: "Model" };
  it("routes by threshold and rules, once per event", () => {
    const onRoute = vi.fn();
    const events = [event("1", 0.9), event("2", 0.8), event("3", 0.99), event("4", 0.99, "gone")];
    render(<DecisionLoop events={events} actions={actions} model={model} rules={[{ id: "r", code: "id < 3", why: "Too late", test: (e) => { if (e.id === "3") throw new Error(); return true; } }]} onRoute={onRoute} />);
    for (let i = 0; i < 30; i++) wait(2600);
    expect(onRoute.mock.calls.map(([e, to]) => [e.id, to])).toEqual([["1", "pay"], ["2", "review"], ["3", "review"], ["4", "review"]]);
    expect(screen.getByText(/right 1 of 4 times/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Previous event" }));
    expect(screen.getByText("Too late")).toBeTruthy();
  });
  it("moves the threshold in steps and stops at the ends", () => {
    const onThresholdChange = vi.fn();
    render(<DecisionLoop events={[event("1", 0.9)]} actions={actions} model={model} autoPlay={false} defaultThreshold={0.9} onThresholdChange={onThresholdChange} />);
    const raise = screen.getByRole("button", { name: "Raise" });
    fireEvent.click(raise); fireEvent.click(raise);
    expect(onThresholdChange.mock.calls).toEqual([[0.95]]);
    expect(screen.getByText("Not sure enough to act alone")).toBeTruthy();
  });
  it("renders with nothing", () => { render(<DecisionLoop events={[]} actions={[]} model={model} />); render(<DecisionLoop events={[event("1", NaN)]} actions={[]} model={model} />); });
});

/** Boxes that are placed with inline styles, as left, top, right, bottom. */
const boxesOf = (root: HTMLElement, query: string) => [...root.querySelectorAll<HTMLElement>(query)].map((b) => {
  const [l, t, w, h] = ["left", "top", "width", "height"].map((k) => parseFloat(b.style.getPropertyValue(k)));
  return [l, t, l + w, t + h];
});
const onEdge = (boxes: number[][], x: number, y: number) => boxes.some(([l, t, r, b]) => x > l - 0.6 && x < r + 0.6 && y > t - 0.6 && y < b + 0.6 && Math.min(Math.abs(x - l), Math.abs(x - r), Math.abs(y - t), Math.abs(y - b)) < 0.6);
const apart = (boxes: number[][]) => boxes.every((a, i) => boxes.slice(i + 1).every((b) => a[2] <= b[0] || b[2] <= a[0] || a[3] <= b[1] || b[3] <= a[1]));

describe("RootCauseTree", () => {
  const failure: Cause & { detail?: string } = {
    id: "f", title: "Tests fail", detail: "4 of 12", children: [
      { id: "a", title: "Network", status: "ruled-out", verdict: "All fine" },
      { id: "b", title: "Coupon", status: "confirmed", gate: "and", children: [{ id: "c", title: "Wrong unit", status: "confirmed", evidence: { kind: "Diff", content: "- 1" } }, { id: "d", title: "Late total" }] },
    ],
  };
  it("finds the root cause, walks the tree and shows proof", async () => {
    const onAction = vi.fn();
    const { container } = render(<RootCauseTree failure={failure} onAction={onAction} />);
    expect(screen.getByRole("status").textContent).toBe("Cause found, 3 of 4 checked");
    expect(container.querySelectorAll("path.ami-draw")).toHaveLength(2);
    await userEvent.click(screen.getByRole("button", { name: "Fix it" }));
    expect(onAction.mock.calls[0][0].id).toBe("c");
    expect(apart(boxesOf(container, "[role=treeitem]"))).toBe(true);
    screen.getByRole("treeitem", { name: /^Tests fail/ }).focus();
    await userEvent.keyboard("{ArrowDown}{ArrowRight}{ArrowDown}{ArrowUp}{ArrowLeft}{Enter}");
    expect(document.activeElement).toBe(screen.getByRole("treeitem", { name: /^Network/ }));
    expect(screen.getByText("All fine")).toBeTruthy();
    await userEvent.keyboard("{Escape}");
    expect(screen.queryByText("All fine")).toBeNull();
  });
  it("survives cycles, repeated ids and a lone failure", () => {
    const loop: Cause = { id: "x", title: "X", children: [] };
    loop.children = [{ id: "y", title: "Y", children: [loop] }, { id: "y", title: "Y again" }];
    render(<RootCauseTree failure={loop} />);
    expect(screen.getAllByRole("treeitem")).toHaveLength(2);
    render(<RootCauseTree failure={{ id: "", title: "" }} />);
  });
});

describe("ThreatModel", () => {
  const nodes: ThreatNode[] = [
    { id: "p", name: "Person", kind: "person", col: 0, row: 0 }, { id: "a", name: "Agent", kind: "agent", col: 1, row: 0 },
    { id: "m", name: "Model", kind: "service", col: 2, row: 0 }, { id: "s", name: "Store", kind: "store", col: 1, row: 1 },
  ];
  const flows: ThreatFlow[] = [
    { id: "1", from: "p", to: "a", label: "Ask" }, { id: "2", from: "a", to: "p", label: "Answer" }, { id: "3", from: "p", to: "m", label: "Bypass", risk: { level: "high", title: "Leaks", fix: "Close it" } },
    { id: "4", from: "a", to: "s", label: "Save" }, { id: "5", from: "a", to: "nobody", label: "Lost" }, { id: "6", from: "a", to: "a", label: "Self" },
  ];
  it("lines meet their nodes and pass around the others", () => {
    const { container } = render(<ThreatModel name="M" nodes={nodes} flows={flows} boundaries={[{ id: "b", label: "Cloud", nodes: ["a", "s", "gone"] }]} />);
    const boxes = boxesOf(container, ".ami-threat__node");
    const paths = [...container.querySelectorAll("path.ami-draw")].map((p) => p.getAttribute("d")!.match(/-?[\d.]+(?:e-?\d+)?/g)!.map(Number));
    expect(paths).toHaveLength(4);
    for (const [sx, sy, cx, cy, ex, ey] of paths) {
      expect(onEdge(boxes, sx, sy) && onEdge(boxes, ex, ey)).toBe(true);
      for (let t = 0.05; t < 1; t += 0.05) {
        const [x, y] = [[sx, cx, ex], [sy, cy, ey]].map(([a, b, c]) => (1 - t) ** 2 * a + 2 * t * (1 - t) * b + t * t * c);
        expect(boxes.some(([l, top, r, b]) => x > l + 1 && x < r - 1 && y > top + 1 && y < b - 1)).toBe(false);
      }
    }
    const dots = [...container.querySelectorAll<HTMLElement>("button.ami-threat__n")].map((n) => [parseFloat(n.style.left), parseFloat(n.style.top)]);
    dots.forEach((a, i) => dots.slice(i + 1).forEach((b) => expect(Math.hypot(a[0] - b[0], a[1] - b[1])).toBeGreaterThan(22)));
  });
  it("fixes a risk and shows one node on its own", async () => {
    const onResolve = vi.fn();
    render(<ThreatModel name="M" nodes={nodes} flows={flows} onResolve={onResolve} />);
    expect(screen.getByText("1 of 4 flows at risk")).toBeTruthy();
    const row = screen.getByRole("button", { name: /Bypass/ });
    await userEvent.click(row);
    await userEvent.click(screen.getByRole("button", { name: "Mark fixed" }));
    expect(onResolve).toHaveBeenCalledWith("3");
    expect(document.activeElement).toBe(row);
    expect(screen.getByText("4 flows, no open risk")).toBeTruthy();
    await userEvent.click(screen.getByRole("button", { name: /^Store/ }));
    expect(within(screen.getByRole("list", { name: "Flows of Store" })).getAllByRole("listitem")).toHaveLength(1);
  });
  it("renders with nothing", () => { render(<ThreatModel name="M" nodes={[]} flows={flows} />); render(<ThreatModel name="M" nodes={nodes.slice(0, 1)} flows={[]} />); });
});

describe("TaintFlow", () => {
  const participants = [{ id: "u", name: "You", kind: "person" as const }, { id: "a", name: "Agent", kind: "agent" as const }, { id: "w", name: "Web", kind: "source" as const, untrusted: true }, { id: "t", name: "Mail", kind: "tool" as const }];
  const states = () => screen.getAllByRole("button").map((b) => /(Clean|Tainted|Blocked)$/.exec(b.textContent!)?.[1]);
  it("spreads from the source through agents only, until it is blocked", async () => {
    render(<TaintFlow participants={participants} messages={[
      { id: "1", from: "u", to: "a", label: "Go" }, { id: "2", from: "a", to: "w", label: "Fetch" }, { id: "3", from: "w", to: "a", kind: "reply", label: "Page", detail: "evil" },
      { id: "3", from: "w", to: "a", label: "Twice" }, { id: "4", from: "a", to: "t", label: "Send", blocked: "Unknown address" }, { id: "5", from: "t", to: "a", label: "Clean one" }, { id: "6", from: "a", to: "ghost", label: "Lost" },
    ]} />);
    expect(states()).toEqual(["Clean", "Clean", "Tainted", "Blocked", "Clean"]);
    expect(screen.getByRole("status").textContent).toBe("Untrusted content came in at step 3, stopped at step 4");
    const send = screen.getByRole("button", { name: /Send/ });
    await userEvent.click(send);
    expect(screen.getByRole("dialog", { name: "Send" }).textContent).toContain("Guardrail: Unknown address");
    await userEvent.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.activeElement).toBe(send);
  });
  it("says where it got out, and renders empty", () => {
    render(<TaintFlow participants={participants} messages={[{ id: "1", from: "w", to: "a", label: "Page" }, { id: "2", from: "a", to: "a", label: "Think" }, { id: "3", from: "a", to: "t", label: "Send" }]} />);
    expect(screen.getByRole("status").textContent).toBe("Untrusted content came in at step 1, reached Mail at step 3");
    render(<><TaintFlow participants={[]} messages={[]} /><TaintFlow participants={participants} messages={[]} /></>);
  });
});

describe("AgentRouter", () => {
  const router = { id: "r", name: "Router" };
  const agents = [{ id: "a", name: "Billing", load: 0.4 }, { id: "b", name: "Tech" }, { id: "h", name: "Ines", human: true }];
  const requests: RouterRequest[] = [
    { id: "1", title: "Refund", status: "routed", to: "a", confidence: 0.94, scores: { a: 0.94, b: 0.1 }, reason: "Money" },
    { id: "2", title: "Odd one", status: "escalated", to: "h" }, { id: "3", title: "Lost", status: "routed", to: "nobody" }, { id: "4", title: "Reading", status: "routing" }, { id: "5", title: "Fifth", status: "new" },
  ];
  it("walks with one tab stop, opens a request and sends it elsewhere", async () => {
    const onReroute = vi.fn();
    const onSelect = vi.fn();
    const { container } = render(<AgentRouter router={router} agents={agents} requests={requests} onReroute={onReroute} onSelect={onSelect} />);
    expect(container.querySelectorAll('[data-stop][tabindex="0"]')).toHaveLength(1);
    const first = screen.getByRole("button", { name: /^Refund/ });
    first.focus();
    await userEvent.keyboard("{ArrowRight}");
    expect(document.activeElement).toBe(screen.getByRole("button", { name: /^Billing/ }));
    await userEvent.keyboard("{Home}{Enter}");
    expect(onSelect).toHaveBeenCalledWith(requests[0]);
    await userEvent.click(within(screen.getByRole("dialog", { name: "Refund" })).getByRole("button", { name: "Send to Tech" }));
    expect(onReroute).toHaveBeenCalledWith(requests[0], "b");
    await userEvent.keyboard("{Escape}");
    expect(document.activeElement).toBe(first);
    expect(screen.queryByText("Fifth")).toBeNull();
  });
  it("lines meet their cards, and it renders with nothing", () => {
    const { container } = render(<AgentRouter router={router} agents={agents} requests={requests} />);
    const boxes = boxesOf(container, ".ami-dispatch__map li, .ami-dispatch__hub");
    const paths = [...container.querySelectorAll("path.ami-draw")].map((p) => p.getAttribute("d")!);
    expect(paths).toHaveLength(7);
    for (const d of paths) {
      const [x, y] = /^M(\S+) (\S+?)(?=[HV])/.exec(d)!.slice(1).map(Number);
      expect(onEdge(boxes, x, y)).toBe(true);
      expect(boxes.some((b) => Math.abs(b[0] - Number(/H([\d.]+)$/.exec(d)![1])) < 0.6)).toBe(true);
    }
    expect(apart(boxes)).toBe(true);
    render(<AgentRouter router={router} agents={[]} requests={[]} />);
  });
});

describe("CaseModel", () => {
  beforeEach(() => { vi.useFakeTimers(); });
  afterEach(() => { vi.useRealTimers(); });
  const stages = [{ id: "s", label: "Start" }, { id: "m", label: "Middle" }, { id: "e", label: "End" }];
  const task = (id: string, stage: string, entry: string[] = [], more: Partial<CaseTask> = {}): CaseTask => ({ id, stage, label: `Task ${id}`, kind: "agent", by: "Bot", entry, takes: 1000, ...more });
  const tasks = [task("a", "s", ["doc"]), task("b", "s", ["a"]), task("p", "m", ["a"], { kind: "person" }), task("x", "m", [], { optional: true }), task("z", "e", ["a", "p"])];
  const state = (label: string) => screen.getByRole("button", { name: new RegExp(`^Task ${label}`) }).textContent;
  const pass = (ms: number) => { for (let i = 0; i < ms; i += 200) wait(200); };
  it("starts work when its entry is there, waits for approval and for a plan", () => {
    const onApprove = vi.fn();
    const onPlan = vi.fn();
    render(<CaseModel name="Claim" stages={stages} items={[{ id: "doc", label: "Form", at: 1000 }]} tasks={tasks} milestones={[{ id: "end", stage: "e", label: "Closed", entry: ["z"] }]} autoApprove={false} onApprove={onApprove} onPlan={onPlan} />);
    expect(state("a")).toContain("Waits for 1");
    pass(1200);
    expect(state("a")).toContain("Working");
    pass(1200);
    expect(state("a")).toContain("Done");
    expect(state("p")).toContain("Needs approval");
    fireEvent.click(screen.getByRole("button", { name: /^Task p/ }));
    expect(screen.getByRole("dialog", { name: "Task p" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Approve" }));
    expect(onApprove).toHaveBeenCalledWith("p");
    expect(state("z")).toContain("Working");
    expect(state("x")).toContain("Optional");
    fireEvent.click(screen.getByRole("button", { name: /^Task x/ }));
    fireEvent.click(screen.getByRole("button", { name: "Plan task" }));
    expect(onPlan).toHaveBeenCalledWith("x");
    pass(2000);
    expect(screen.getByText("Closed", { selector: ".ami-case__sum" })).toBeTruthy();
  });
  it("draws lines that start and end on cards and miss the others", () => {
    const { container } = render(<CaseModel stages={stages} tasks={tasks} />);
    const boxes = boxesOf(container, ".ami-case__scroll li");
    const paths = [...container.querySelectorAll(".ami-case__scroll > div > svg path:not([data-stage])")].map((p) => p.getAttribute("d")!);
    expect(paths).toHaveLength(4);
    for (const d of paths) {
      let [x, y] = [0, 0];
      const points = [...d.matchAll(/([MHV])([^MHV]*)/g)].map(([, op, rest]) => { const n = rest.trim().split(" ").map(Number); if (op === "H") x = n[0]; else if (op === "V") y = n[0]; else [x, y] = n; return [x, y]; });
      expect(onEdge(boxes, points[0][0], points[0][1]) && onEdge(boxes, x, y), d).toBe(true);
      points.slice(1).forEach(([bx, by], i) => {
        const [ax, ay] = points[i];
        const [l, r, t, b] = [Math.min(ax, bx), Math.max(ax, bx), Math.min(ay, by), Math.max(ay, by)];
        expect(boxes.some((c) => r > c[0] + 1 && l < c[2] - 1 && b > c[1] + 1 && t < c[3] - 1), d).toBe(false);
      });
    }
  });
  it("switches cases by key and survives loops and nothing", () => {
    const onCaseChange = vi.fn();
    render(<CaseModel cases={[{ id: "1", name: "One", stages, tasks: [task("q", "s", ["r"]), task("r", "s", ["q"]), task("lost", "nowhere")] }, { id: "2", name: "Two", stages: [], tasks: [] }]} onCaseChange={onCaseChange} />);
    fireEvent.keyDown(screen.getByRole("tab", { name: "One" }), { key: "ArrowRight" });
    expect(onCaseChange).toHaveBeenCalledWith("2");
    expect(document.activeElement).toBe(screen.getByRole("tab", { name: "Two" }));
    render(<><CaseModel /><CaseModel cases={[]} /></>);
  });
});

describe("FlowBuilder", () => {
  const freeze = <T,>(x: T): T => { if (x && typeof x === "object") { Object.values(x).forEach(freeze); Object.freeze(x); } return x; };
  const flow = (): FlowStep[] => freeze([
    { id: "t", kind: "trigger", title: "Start" }, { id: "a", kind: "action", title: "First" },
    { id: "b", kind: "branch", title: "Split", paths: [{ id: "y", label: "Yes", steps: [{ id: "c", kind: "action", title: "Inside" }] }, { id: "n", label: "No", steps: [] }] },
    { id: "z", kind: "action", title: "Last" },
  ]);
  const titles = () => [...document.querySelectorAll("li > button[data-kind] b")].map((b) => b.textContent);
  const step = (name: string) => screen.getByRole("button", { name: new RegExp(`^${name},`) });
  it("adds inside a path from the menu, focuses the new step, and undoes", async () => {
    const onStepsChange = vi.fn();
    render(<FlowBuilder defaultSteps={flow()} onStepsChange={onStepsChange} />);
    const plus = screen.getByRole("button", { name: "Add a step at the start of No" });
    await userEvent.click(plus);
    expect(document.activeElement).toBe(screen.getByRole("menuitem", { name: /^Ask an agent/ }));
    await userEvent.keyboard("{Escape}");
    expect(document.activeElement).toBe(plus);
    await userEvent.keyboard("{Enter}{ArrowDown}{Enter}");
    expect(document.activeElement).toBe(step("Send an email"));
    expect(onStepsChange.mock.calls[0][0][2].paths[1].steps).toMatchObject([{ kind: "action", title: "Send an email" }]);
    await userEvent.keyboard("{Meta>}z{/Meta}");
    expect(onStepsChange.mock.calls[1][0]).toEqual(flow());
    expect(titles()).toEqual(["Start", "First", "Split", "Inside", "Last"]);
  });
  it("adds a branch with its own paths and unique ids", async () => {
    const onStepsChange = vi.fn();
    render(<FlowBuilder defaultSteps={flow()} onStepsChange={onStepsChange} />);
    await userEvent.click(screen.getByRole("button", { name: "Add a step after Last" }));
    await userEvent.click(screen.getByRole("menuitem", { name: /^If \/ else/ }));
    const made = onStepsChange.mock.calls[0][0][4];
    expect(made.paths.map((p: { label: string }) => p.label)).toEqual(["Yes", "No"]);
    expect(new Set([made.id, ...made.paths.map((p: { id: string }) => p.id), "t", "a", "b", "y", "c", "n", "z"]).size).toBe(10);
  });
  it("moves and removes by key, keeps the trigger, and hands a branch's first path back", async () => {
    render(<FlowBuilder defaultSteps={flow()} />);
    step("Last").focus();
    await userEvent.keyboard("{Alt>}{ArrowUp}{/Alt}");
    expect(titles()).toEqual(["Start", "First", "Last", "Split", "Inside"]);
    expect(document.activeElement).toBe(step("Last"));
    await userEvent.keyboard("{ArrowDown}{Backspace}");
    expect(titles()).toEqual(["Start", "First", "Last", "Inside"]);
    expect(document.activeElement).toBe(step("Last"));
    await userEvent.keyboard("{Home}{Backspace}");
    expect(titles()).toHaveLength(4);
  });
  it("keeps a controlled flow until the owner changes it, and starts from nothing", async () => {
    const onStepsChange = vi.fn();
    const { unmount } = render(<FlowBuilder steps={flow()} onStepsChange={onStepsChange} onRun={() => {}} selected="a" />);
    await userEvent.click(screen.getByRole("button", { name: "Remove" }));
    expect(onStepsChange.mock.calls[0][0]).toHaveLength(3);
    expect(titles()).toHaveLength(5);
    unmount();
    render(<FlowBuilder onRun={() => {}} />);
    await userEvent.click(screen.getByRole("button", { name: "Form sent" }));
    expect(titles()).toEqual(["Form sent"]);
    expect(screen.getByRole("button", { name: "Run test" })).toHaveProperty("disabled", true);
  });
  it("lays steps out without overlaps, with every line on a node or a plus", () => {
    const { container } = render(<FlowBuilder defaultSteps={flow()} status={{ t: "done", a: "running", n: "skipped" }} />);
    const boxes = [...container.querySelectorAll<HTMLElement>("li[data-flip]:not(.ami-flow__tag)")].map((b) => { const [l, t, w] = ["left", "top", "width"].map((k) => parseFloat(b.style.getPropertyValue(k))); return [l, t, l + w, t + 62]; });
    expect(boxes).toHaveLength(5);
    expect(apart(boxes)).toBe(true);
    expect(screen.getByText("Passed")).toBeTruthy();
    expect(screen.getAllByRole("status").map((s) => s.textContent)).toEqual(["", "Test is running"]);
  });
});
