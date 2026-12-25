import { act, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AgentBranches } from "../components/agent-branches";
import { AgentGraph } from "../components/agent-graph";
import { AgentOrgChart, type OrgNode } from "../components/agent-org-chart";
import { AgentOverlapMap, type OverlapConflict } from "../components/agent-overlap-map";
import { AgentMetroMap, type MetroStation } from "../components/agent-metro-map";
import { AgentSequence, type SeqMessage } from "../components/agent-sequence";
import { AgentStateMachine, type MachineState } from "../components/agent-state-machine";
import { CollaborationStream, type StreamMessage } from "../components/collaboration-stream";
import { FanoutGrid, type FanoutTask } from "../components/fan-out-grid";
import { PetriNet, type PetriPlace, type PetriTransition } from "../components/petri-net";
import { RunTransit } from "../components/run-transit";
import { ToolCallsNetwork, type NetworkCall } from "../components/tool-calls-network";

describe("AgentBranches", () => {
  const agents = [{ id: "l", name: "Lead" }, { id: "a", name: "Ann", parent: "l", start: 5, summary: 50 }, { id: "b", name: "Bob", parent: "l", start: 5 }];
  const tasks = [
    { id: "1", agent: "l", label: "Plan", start: 0, end: 5, tokens: 100 },
    { id: "2", agent: "a", label: "Read", start: 5, end: 10, tokens: 900 },
    { id: "3", agent: "b", label: "Write", start: 5, end: 20 },
    { id: "4", agent: "l", label: "Merge", start: 20, end: 30 },
  ];
  const go = (t: number) => fireEvent.change(screen.getByRole("slider"), { target: { value: t } });
  it("says who waits, and brings summaries back only at the join", () => {
    const onTime = vi.fn();
    render(<AgentBranches agents={agents} tasks={tasks} startAt={12} autoPlay={false} onTime={onTime} />);
    expect(screen.getByRole("status").textContent).toBe("Lead waits for 1 sub-agent");
    expect(screen.getByRole("row", { name: /^Lead/ }).textContent).toContain("100 of 200k");
    go(21);
    expect(onTime).toHaveBeenLastCalledWith(21);
    expect(screen.getByRole("status").textContent).toBe("Lead is working");
    expect(screen.getByRole("row", { name: /^Lead/ }).textContent).toContain("150 of 200k");
    go(30);
    expect(screen.getByRole("button", { name: "Replay" })).toBeTruthy();
  });
  it("survives nothing, loops of parents and broken times", () => {
    render(<><AgentBranches agents={[]} tasks={[]} /><AgentBranches title="Odd" agents={[{ id: "a", name: "A", parent: "b" }, { id: "b", name: "B", parent: "a" }, { id: "c", name: "C", parent: "nobody" }]} tasks={[{ id: "x", agent: "c", label: "X", start: NaN, end: 4 }, { id: "y", agent: "b", label: "Y", start: 5, end: 2 }]} /></>);
    expect(within(screen.getByRole("region", { name: "Odd" })).getAllByRole("row")).toHaveLength(4);
  });
});

/** Both ends of every line sit on the edge of some node. */
function meetsNodes(root: HTMLElement) {
  const boxes = [...root.querySelectorAll<HTMLElement>("li > button, [role=treeitem]")].map((b) => ["left", "top", "width", "height"].map((k) => parseFloat(b.style.getPropertyValue(k))));
  const paths = [...root.querySelectorAll("svg[width] path:not([data-tip], [data-start])")].map((p) => p.getAttribute("d")!);
  for (const d of paths) {
    // Turns H and V into full points, then takes the first and the last
    let x = 0, y = 0;
    const pts = [...d.matchAll(/([MHVCQL])([^MHVCQL]*)/g)].map(([, op, rest]) => {
      const n = rest.trim().split(/[\s,]+/).map(Number);
      if (op === "H") x = n[0]; else if (op === "V") y = n[0]; else [x, y] = n.slice(-2);
      return [x, y];
    });
    for (const [px, py] of [pts[0], pts[pts.length - 1]]) {
      const hit = boxes.some(([l, t, w, h]) => {
        const inside = px >= l - 0.5 && px <= l + w + 0.5 && py >= t - 0.5 && py <= t + h + 0.5;
        return inside && Math.min(Math.abs(px - l), Math.abs(px - l - w), Math.abs(py - t), Math.abs(py - t - h)) < 0.5;
      });
      expect(hit, `${d} at ${px},${py}`).toBe(true);
    }
  }
  return paths.length;
}

describe("AgentGraph", () => {
  const nodes = [
    { id: "u", name: "You", kind: "user" as const }, { id: "l", name: "Lead", kind: "agent" as const, cost: 1 }, { id: "a", name: "Ann", kind: "agent" as const, status: "waiting" as const, cost: 0.5 },
    { id: "b", name: "Bob", kind: "agent" as const }, { id: "t", name: "Web", kind: "tool" as const }, { id: "s", name: "Shell", kind: "tool" as const },
  ];
  it("draws one line per pair, and each one meets its nodes", () => {
    const { container } = render(<AgentGraph now={1000} nodes={nodes} edges={[["u", "l"], ["l", "b"], ["l", "a"], ["a", "gone"], ["t", "s"]]} calls={[{ id: "1", from: "a", to: "t", at: 0 }, { id: "2", from: "t", to: "a", at: 1 }, { id: "3", from: "l", to: "s", at: 2 }]} />);
    expect(meetsNodes(container)).toBe(6);
    expect(screen.getByRole("status").textContent).toBe("1 needs you, 0 working");
    expect(screen.getByText("$1.50")).toBeTruthy();
    expect(screen.getByText(/Ann and Web: 2 calls/)).toBeTruthy();
  });
  it("opens a node, and Escape gives focus back", async () => {
    const onSelect = vi.fn();
    render(<AgentGraph now={1000} nodes={nodes} onSelect={onSelect} />);
    const node = screen.getByRole("button", { name: /^Ann.*Needs you/ });
    await userEvent.click(node);
    expect(onSelect).toHaveBeenLastCalledWith(nodes[2]);
    expect(document.activeElement).toBe(within(screen.getByRole("dialog", { name: "Ann" })).getByRole("button", { name: "Close" }));
    await userEvent.keyboard("{Escape}");
    expect(onSelect).toHaveBeenLastCalledWith(null);
    expect(document.activeElement).toBe(node);
  });
  it("renders with no nodes", () => { render(<AgentGraph nodes={[]} />); });
});

describe("AgentOverlapMap", () => {
  const people = [{ id: "p", name: "Priya Nair" }, { id: "l", name: "Lena Vogel" }, { id: "c", name: "Cal" }];
  const side = (personId: string, agentName = "Bot") => ({ personId, agentName });
  const conflicts: OverlapConflict[] = [
    { id: "1", label: "Minor thing", title: "T1", severity: "low", sides: [side("p"), side("l")] },
    { id: "2", label: "Clash", title: "T2", severity: "high", sides: [side("p"), side("p"), side("l", "Other"), side("ghost")] },
    { id: "3", label: "Nobody", title: "T3", severity: "high", sides: [side("ghost")] },
  ];
  it("ranks by severity, drops strangers and doubles, and meets its nodes", () => {
    const { container } = render(<AgentOverlapMap people={people} conflicts={conflicts} />);
    const names = within(screen.getByRole("list", { name: /Conflicts/ })).getAllByRole("button").map((b) => b.textContent);
    expect(names).toHaveLength(2);
    expect(names[0]).toMatch(/^Clash/);
    expect(meetsNodes(container)).toBe(4);
    expect(screen.getByText("In sync: Cal")).toBeTruthy();
  });
  it("keeps one card open at a time and closes with Escape", async () => {
    const onSelectConflict = vi.fn();
    const onSelectPerson = vi.fn();
    render(<AgentOverlapMap people={people} conflicts={conflicts} onSelectConflict={onSelectConflict} onSelectPerson={onSelectPerson} />);
    const button = screen.getByRole("button", { name: /^Clash/ });
    await userEvent.click(button);
    expect(onSelectConflict).toHaveBeenLastCalledWith("2");
    await userEvent.click(screen.getByRole("button", { name: /^Lena Vogel.*Other/ }));
    expect(onSelectConflict).toHaveBeenLastCalledWith(null);
    expect(onSelectPerson).toHaveBeenLastCalledWith("l");
    await userEvent.click(button);
    await userEvent.keyboard("{Escape}");
    expect(screen.queryByRole("region", { name: "T2" })).toBeNull();
    expect(document.activeElement).toBe(button);
  });
  it("says so when there is nothing", () => {
    render(<AgentOverlapMap people={[]} conflicts={[]} />);
    expect(screen.getByRole("status").textContent).toBe("None right now");
  });
});

describe("AgentMetroMap", () => {
  const stations: MetroStation[] = [
    { id: "a", label: "Brief", col: 0, row: 0 }, { id: "b", label: "Build", col: 1, row: 1 }, { id: "c", label: "Ship", col: 2, row: 0, status: "waiting" }, { id: "bad", label: "Lost", col: NaN, row: 0 },
  ];
  const lines = [
    { id: "x", name: "Planner", stations: ["a", "ghost", "c"], at: "c", status: "running" as const },
    { id: "y", name: "Coder", stations: ["a", "b", "c"], at: "nowhere", status: "running" as const },
  ];
  it("ends every stretch inside its station and says where agents are", () => {
    const { container } = render(<AgentMetroMap stations={stations} lines={lines} />);
    const rects = [...container.querySelectorAll("rect")].map((r) => ["x", "y", "width", "height"].map((k) => Number(r.getAttribute(k))));
    const paths = [...container.querySelectorAll("svg[width] path:not([data-fill])")].map((p) => p.getAttribute("d")!);
    expect([rects.length, paths.length]).toEqual([3, 3]);
    for (const d of paths) {
      const pts = d.slice(1).split("L").map((p) => p.split(" ").map(Number));
      for (const [px, py] of [pts[0], pts[pts.length - 1]]) expect(rects.some(([x, y, w, h]) => px > x && px < x + w && py > y && py < y + h), d).toBe(true);
    }
    expect(screen.getByRole("button", { name: /^Planner.*At Ship.*2 of 2 stations/ })).toBeTruthy();
    expect(screen.getByRole("button", { name: /^Coder.*At Brief.*1 of 3/ })).toBeTruthy();
    expect(screen.getByRole("button", { name: /^Ship.*Needs you.*interchange, Planner and Coder/ })).toBeTruthy();
  });
  it("approves a waiting station and puts focus back on it", async () => {
    const onApprove = vi.fn();
    render(<AgentMetroMap stations={stations} lines={lines} onApprove={onApprove} />);
    const ship = screen.getByRole("button", { name: /^Ship/ });
    await userEvent.click(ship);
    await userEvent.click(screen.getByRole("button", { name: "Approve" }));
    expect(onApprove).toHaveBeenCalledExactlyOnceWith(stations[2]);
    expect(document.activeElement).toBe(ship);
    expect(ship.getAttribute("aria-expanded")).toBe("false");
  });
  it("renders with nothing", () => { render(<AgentMetroMap stations={[]} lines={[{ id: "l", name: "L", stations: ["no"] }]} />); });
});

describe("AgentStateMachine", () => {
  const states: MachineState[] = [
    { id: "plan", label: "Planning", visits: 2, time: 65_000 }, { id: "tool", label: "Tool", visits: NaN }, { id: "ask", label: "Ask", kind: "waiting" }, { id: "end", label: "End", kind: "final" }, { id: "island", label: "Island" },
  ];
  const transitions = [
    { from: "plan", to: "tool", label: "go", count: 2 }, { from: "tool", to: "plan", label: "back" }, { from: "tool", to: "tool", label: "again", count: 12_345 },
    { from: "plan", to: "ask", label: "ask" }, { from: "ask", to: "tool", label: "ok" }, { from: "ask", to: "end", label: "stop" }, { from: "plan", to: "end", label: "skip" }, { from: "end", to: "ghost", label: "no" },
  ];
  it("draws every known transition from card to card, with labels off the cards", () => {
    const { container } = render(<AgentStateMachine states={states} transitions={transitions} current="ask" />);
    expect(meetsNodes(container)).toBe(7);
    const rect = (n: HTMLElement, h?: number) => ({ x: parseFloat(n.style.left), y: parseFloat(n.style.top), w: parseFloat(n.style.width), h: h ?? parseFloat(n.style.height) });
    const cards = within(screen.getByRole("list", { name: "States" })).getAllByRole("button").map((n) => rect(n));
    const chips = within(screen.getByRole("list", { name: "Transitions" })).getAllByRole("button").map((n) => rect(n, 20));
    const over = (a: typeof cards[0], b: typeof cards[0]) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
    for (const [i, c] of chips.entries()) expect([...cards, ...chips.slice(0, i)].some((o) => over(c, o))).toBe(false);
    expect(screen.getByRole("button", { name: /^Planning.*entered 2 times, 1m 05s/ })).toBeTruthy();
  });
  it("approves only where the agent waits, from the keyboard", async () => {
    const onApprove = vi.fn();
    const { rerender } = render(<AgentStateMachine states={states} transitions={transitions} current="ask" onApprove={onApprove} />);
    await userEvent.click(screen.getByRole("button", { name: "Approve" }));
    expect(onApprove).toHaveBeenCalledWith(states[2]);
    rerender(<AgentStateMachine states={states} transitions={transitions} current="tool" onApprove={onApprove} />);
    const ask = screen.getByRole("button", { name: /^Ask/ });
    await userEvent.click(ask);
    expect(screen.queryByRole("button", { name: "Approve" })).toBeNull();
    await userEvent.keyboard("{Escape}");
    expect(ask.getAttribute("aria-expanded")).toBe("false");
    expect(document.activeElement).toBe(ask);
  });
  it("renders with no states", () => { render(<AgentStateMachine states={[]} transitions={transitions} />); });
});

describe("AgentOrgChart", () => {
  const nodes: OrgNode[] = [
    { id: "l", kind: "person", name: "Lena" }, { id: "n", kind: "person", name: "Noah", parent: "l" }, { id: "k", kind: "person", name: "Kim", parent: "l" },
    { id: "a", kind: "agent", name: "Triage", parent: "n", status: "working" }, { id: "b", kind: "agent", name: "Sub", parent: "a" },
    { id: "x", kind: "agent", name: "Loop one", parent: "y" }, { id: "y", kind: "agent", name: "Loop two", parent: "x" }, { id: "z", kind: "agent", name: "Lost", parent: "ghost" },
  ];
  it("connects every card to its parent, once, and breaks loops", () => {
    const { container } = render(<AgentOrgChart nodes={nodes} />);
    expect(screen.getAllByRole("treeitem")).toHaveLength(8);
    expect(meetsNodes(container)).toBe(5);
    expect(screen.getByRole("treeitem", { name: /^Lena.*owns 2 agents/ }).getAttribute("aria-level")).toBe("1");
  });
  it("walks the tree with the arrows", async () => {
    render(<AgentOrgChart nodes={nodes.slice(0, 4)} />);
    await userEvent.tab();
    await userEvent.keyboard("{ArrowDown}{ArrowRight}");
    expect(document.activeElement?.textContent).toMatch(/Kim/);
    await userEvent.keyboard("{ArrowUp}{Enter}");
    expect(screen.getByRole("region", { name: "Lena" })).toBeTruthy();
    await userEvent.keyboard("{Escape}");
    expect(screen.queryByRole("region", { name: "Lena" })).toBeNull();
  });
  it("sends a request to the nearest person above", async () => {
    const onApprove = vi.fn();
    const ask = { id: "e", from: "b", label: "Refund" };
    const { container } = render(<AgentOrgChart nodes={nodes} escalations={[ask, { id: "f", from: "ghost" }]} onApprove={onApprove} />);
    expect(screen.getByRole("list", { name: "Open requests" }).textContent).toContain("Sub asks NoahRefund");
    expect(container.querySelectorAll('path[data-state="ask"]')).toHaveLength(2);
    expect(screen.getByRole("treeitem", { name: /^Sub.*Waiting/ })).toBeTruthy();
    await userEvent.click(screen.getByRole("button", { name: "Approve Sub" }));
    expect(onApprove).toHaveBeenCalledExactlyOnceWith(ask);
  });
  it("renders with nobody", () => { render(<AgentOrgChart nodes={[]} />); });
});

describe("AgentSequence", () => {
  const people = [{ id: "u", name: "You", kind: "person" as const }, { id: "a", name: "Ann" }, { id: "t", name: "Web", kind: "tool" as const }];
  const messages: SeqMessage[] = [
    { id: "1", from: "u", to: "a", label: "Go", at: 0 }, { id: "2", from: "a", to: "t", label: "find", at: 5000 }, { id: "x", from: "a", to: "ghost", label: "lost" },
    { id: "3", from: "t", to: "a", label: "3 hits", kind: "reply", replyTo: "2", at: 9000 }, { id: "4", from: "t", to: "t", label: "", at: NaN },
  ];
  it("ends arrows on the bar while someone is busy, and on the line when not", () => {
    const { container } = render(<AgentSequence participants={people} messages={messages} />);
    const ends = [...container.querySelectorAll("path[data-line]")].slice(0, 3).map((p) => p.getAttribute("d")!.match(/-?[\d.]+/g)!.map(Number)).map((n) => [n[0], n[2]]);
    const life = [...container.querySelectorAll(".ami-seq__life")].map((p) => Number(p.getAttribute("d")!.slice(1).split(" ")[0]));
    expect(ends).toEqual([[life[0], life[1] - 4], [life[1] + 4, life[2] - 4], [life[2] - 4, life[1] + 4]]);
    expect(screen.getByText("4 messages, 1 working")).toBeTruthy();
  });
  it("walks the messages, and the open details follow", async () => {
    const onSelect = vi.fn();
    render(<AgentSequence participants={people} messages={messages} onSelect={onSelect} />);
    const row = screen.getByRole("button", { name: "Ann to Web: find, 0:05" });
    await userEvent.click(row);
    expect(screen.getByRole("region", { name: "find" }).textContent).toContain("answered after 0:04");
    await userEvent.keyboard("{ArrowDown}");
    expect(onSelect).toHaveBeenLastCalledWith(messages[3]);
    await userEvent.keyboard("{Escape}");
    expect(onSelect).toHaveBeenLastCalledWith(null);
    expect(document.activeElement?.textContent).toMatch(/3 hits/);
  });
  it("renders with nobody and nothing", () => { render(<><AgentSequence participants={[]} messages={messages} /><AgentSequence title="Two" participants={people} messages={[]} /></>); });
});

describe("FanoutGrid", () => {
  const tasks: FanoutTask[] = [
    { id: "a", label: "A", status: "done", start: 0, end: 2000, cost: 0.1 }, { id: "b", label: "B", status: "done", start: 0, end: 4000, cost: 0.2 }, { id: "c", label: "C", status: "done", start: 0, end: 3000, cost: NaN },
    { id: "d", label: "D", status: "failed", error: "Broke", attempts: 3 }, { id: "e", label: "E", status: "queued" }, { id: "f", label: "F", status: "queued" },
  ];
  it("adds up cost, estimates the time left and retries what failed", async () => {
    const onRetry = vi.fn();
    render(<FanoutGrid tasks={tasks} workers={2} onRetry={onRetry} />);
    expect(screen.getByText("$0.30")).toBeTruthy();
    // Two left, 3s each, two at a time
    expect(screen.getByText("3.0s")).toBeTruthy();
    await userEvent.click(screen.getByRole("button", { name: "Retry 1 failed" }));
    expect(onRetry).toHaveBeenCalledWith(["d"]);
  });
  it("walks the cells, keeps one open and lets it go", async () => {
    const onSelect = vi.fn();
    const { container } = render(<FanoutGrid tasks={tasks} onSelect={onSelect} />);
    await userEvent.tab();
    await userEvent.keyboard("{ArrowRight}{ArrowRight}{ArrowRight}{Enter}");
    expect(onSelect).toHaveBeenLastCalledWith(tasks[3]);
    expect(container.textContent).toContain("Failed, attempt 3");
    expect(screen.getByRole("option", { name: "D, Failed", selected: true }).id).toBe(screen.getByRole("listbox").getAttribute("aria-activedescendant"));
    await userEvent.keyboard("{Escape}");
    expect(onSelect).toHaveBeenLastCalledWith(null);
  });
  it("renders with no tasks", () => { render(<FanoutGrid tasks={[]} onRetry={() => {}} />); });
});

describe("PetriNet", () => {
  const places: PetriPlace[] = [
    { id: "a", label: "A", col: 0, row: 0, tokens: 1 }, { id: "b", label: "B", col: 0, row: 1 }, { id: "c", label: "C", col: 2, row: 0.5 }, { id: "end", label: "End", col: 4, row: 0.5, kind: "end" },
  ];
  const steps: PetriTransition[] = [
    { id: "prep", label: "Prep", col: 1, row: 1, inputs: ["a", "ghost"], outputs: ["b", "a"] },
    { id: "join", label: "Join", col: 1, row: 0, inputs: ["a", "b"], outputs: ["c"], agent: { id: "x", name: "Bot" } },
    { id: "ok", label: "Sign off", col: 3, row: 0.5, inputs: ["c"], outputs: ["end"], person: { name: "Mara" } },
  ];
  beforeEach(() => { vi.useFakeTimers(); });
  afterEach(() => { vi.useRealTimers(); });
  const pass = (ms: number) => { for (let i = 0; i < ms; i += 100) act(() => { vi.advanceTimersByTime(100); }); };
  it("moves tokens only when every input is there", () => {
    const onFire = vi.fn();
    render(<PetriNet name="Net" places={places} transitions={steps} pace={100} onFire={onFire} />);
    fireEvent.click(screen.getByRole("button", { name: /^Join.*1 of 2 ready/ }));
    expect(screen.queryByRole("button", { name: "Start" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /^Prep.*Can start/ }));
    fireEvent.click(screen.getByRole("button", { name: "Start" }));
    expect(onFire).toHaveBeenCalledExactlyOnceWith("prep");
    expect(screen.getByRole("list", { name: "Places" }).textContent).toContain("A, 0 tokens");
    pass(300);
    expect(screen.getByRole("list", { name: "Places" }).textContent).toBe("A, 1 tokenB, 1 tokenC, 0 tokensEnd, 0 tokens");
    expect(screen.getByRole("button", { name: /^Join.*Can start/ })).toBeTruthy();
  });
  it("runs by itself, but a person's step waits for the person", () => {
    const onFire = vi.fn();
    render(<PetriNet name="Net" places={places} transitions={steps} run={["prep", "join", "nope", "ok"]} pace={100} onFire={onFire} />);
    pass(3000);
    expect(onFire.mock.calls.flat()).toEqual(["prep", "join"]);
    expect(screen.getByRole("status").textContent).toBe("Sign off waits for Mara");
    fireEvent.click(screen.getByRole("button", { name: "Approve" }));
    pass(1000);
    expect(onFire.mock.calls.flat()).toEqual(["prep", "join", "ok"]);
    expect(screen.getByRole("list", { name: "Places" }).textContent).toContain("End, 1 token");
    expect(screen.queryByRole("button", { name: "Pause" })).toBeNull();
  });
  it("starts every arc on a place or a step", () => {
    const { container } = render(<PetriNet name="Net" places={places} transitions={steps} />);
    const cards = within(screen.getByRole("list", { name: "Steps" })).getAllByRole("button").map((b) => [b.style.left, b.style.top, b.style.width, b.style.height].map(parseFloat));
    const spots = within(screen.getByRole("list", { name: "Places" })).getAllByRole("listitem").map((l) => [parseFloat(l.style.left), parseFloat(l.style.top)]);
    const arcs = [...container.querySelectorAll("svg[width] g path:not([data-tip])")].map((p) => p.getAttribute("d")!.match(/-?[\d.]+/g)!.map(Number));
    expect(arcs).toHaveLength(8);
    for (const n of arcs) for (const [x, y] of [n.slice(0, 2), n.slice(-2)]) {
      const onPlace = spots.some(([a, b]) => Math.abs(Math.hypot(x - a, y - b) - 17) < 0.5);
      const onCard = cards.some(([l, t, w, h]) => x >= l - 0.5 && x <= l + w + 0.5 && y >= t - 0.5 && y <= t + h + 0.5);
      expect(onPlace || onCard, `${x},${y}`).toBe(true);
    }
  });
  it("renders with nothing", () => { render(<PetriNet name="Net" places={[]} transitions={[]} run={["x"]} />); });
});

describe("RunTransit", () => {
  it("clamps progress and never says 100% early", () => {
    const { rerender } = render(<RunTransit from={{ code: "A" }} to={{ code: "B" }} progress={0.998} eta={4000} />);
    const bar = screen.getByRole("progressbar", { name: "A to B" });
    expect(bar.getAttribute("aria-valuenow")).toBe("99");
    expect(bar.getAttribute("aria-valuetext")).toBe("99%, running, 4.0s left");
    rerender(<RunTransit from={{ code: "A" }} to={{ code: "B" }} progress={NaN} eta={NaN} status="failed" />);
    expect(bar.getAttribute("aria-valuetext")).toBe("0%, failed, Stopped at 0%");
    rerender(<RunTransit from={{ code: "" }} to={{ code: "" }} progress={0.4} status="done" took={61_000} />);
    expect(bar.getAttribute("aria-valuenow")).toBe("100");
    expect(screen.getByText("Took 1m 1s")).toBeTruthy();
  });
});

describe("ToolCallsNetwork", () => {
  const calls: NetworkCall[] = [
    { id: "a", agent: "x", kind: "llm", name: "opus", status: "done", start: 0, end: 5000, tokensIn: 900, tokensOut: 300, request: '{"q":1}' },
    { id: "b", agent: "x", kind: "tool", name: "search", detail: "cats", status: "failed", code: 401, start: 1000, end: 2000 },
    { id: "c", agent: "gone", kind: "tool", name: "read", status: "done", start: 2000, end: 9000, bytes: 1500, retries: [{ start: 2000, duration: 10 }] },
  ];
  const names = () => screen.getAllByRole("row").slice(1).map((r) => r.querySelector("b")?.textContent);
  it("filters, searches and sorts", async () => {
    render(<ToolCallsNetwork calls={calls} agents={[{ id: "x", name: "Planner" }]} />);
    expect(names()).toEqual(["opus", "search", "read"]);
    await userEvent.click(screen.getByRole("button", { name: "Time" }));
    expect(names()).toEqual(["read", "opus", "search"]);
    expect(screen.getByRole("columnheader", { name: "Time" }).getAttribute("aria-sort")).toBe("descending");
    await userEvent.click(screen.getByRole("radio", { name: "Failed" }));
    expect(names()).toEqual(["search"]);
    await userEvent.keyboard("{Home}");
    expect(screen.getByRole("radio", { name: "All" }).getAttribute("aria-checked")).toBe("true");
    await userEvent.type(screen.getByRole("searchbox"), "planner");
    expect(names()).toEqual(["opus", "search"]);
  });
  it("opens with Enter, follows the arrows and gives focus back", async () => {
    const onOpenChange = vi.fn();
    render(<ToolCallsNetwork calls={calls} onOpenChange={onOpenChange} />);
    act(() => screen.getAllByRole("row")[1].focus());
    await userEvent.keyboard("{Enter}");
    expect(onOpenChange).toHaveBeenLastCalledWith("a", calls[0]);
    expect(screen.getByLabelText("Request", { selector: "pre" }).textContent).toBe('{\n  "q": 1\n}');
    await userEvent.keyboard("{ArrowDown}");
    expect(onOpenChange).toHaveBeenLastCalledWith("b", calls[1]);
    await userEvent.keyboard("{Escape}");
    await vi.waitFor(() => expect(document.activeElement?.textContent).toMatch(/^searchcats.*Failed 401/));
    expect(onOpenChange).toHaveBeenLastCalledWith(null, undefined);
  });
  it("draws only the rows in sight, and none without calls", () => {
    const many = Array.from({ length: 500 }, (_, i): NetworkCall => ({ ...calls[0], id: `${i}`, start: i, end: i + 1 }));
    render(<><ToolCallsNetwork calls={many} rows={10} /><ToolCallsNetwork title="Empty" calls={[]} /></>);
    expect(within(screen.getByRole("grid", { name: "Calls" })).getAllByRole("row").length).toBeLessThan(25);
    expect(screen.getByRole("grid", { name: "Calls" }).getAttribute("aria-rowcount")).toBe("501");
    expect(screen.getByText("Calls show up here as the run makes them.")).toBeTruthy();
  });
});

describe("CollaborationStream", () => {
  const agents = [{ id: "a", name: "Ann" }, { id: "b", name: "Anna Lee" }];
  const messages: StreamMessage[] = [
    { id: "1", from: "you", to: "a", kind: "ask", text: "Go" }, { id: "2", from: "a", to: "b", kind: "spawn", text: "Look (up) [this]" },
    { id: "3", from: "b", to: "you", kind: "question", text: "Which one?", replyTo: "1", details: { items: ["First"] } },
  ];
  it("tags a question until you answer it", async () => {
    const onSend = vi.fn();
    const { rerender } = render(<CollaborationStream agents={agents} messages={messages} onSend={onSend} />);
    expect(screen.getByRole("status").textContent).toBe("1 question waits for you");
    await userEvent.click(screen.getByRole("button", { name: "Reply to Anna Lee" }));
    await userEvent.keyboard("The first{Enter}");
    expect(onSend).toHaveBeenCalledExactlyOnceWith({ text: "The first", to: ["b"], replyTo: "3" });
    rerender(<CollaborationStream agents={agents} messages={[...messages, { id: "4", from: "you", to: "b", kind: "reply", text: "The first", replyTo: "3" }]} onSend={onSend} />);
    expect(screen.getByRole("status").textContent).toBe("");
  });
  it("names an agent with @ from the keyboard", async () => {
    const onSend = vi.fn();
    render(<CollaborationStream agents={agents} messages={[]} onSend={onSend} />);
    const field = screen.getByRole("textbox", { name: "Message" }) as HTMLTextAreaElement;
    await userEvent.type(field, "hi @an");
    expect(screen.getAllByRole("option")).toHaveLength(2);
    await userEvent.keyboard("{ArrowDown}{Enter}");
    expect(field.value).toBe("hi @Anna Lee ");
    expect(screen.queryByRole("listbox")).toBeNull();
    await userEvent.keyboard("{Enter}");
    expect(onSend).toHaveBeenCalledWith({ text: "hi @Anna Lee", to: ["b"] });
    expect(field.value).toBe("");
  });
  it("walks messages, opens details and filters by agent", async () => {
    const onSelectedChange = vi.fn();
    render(<CollaborationStream agents={agents} messages={messages} onSelectedChange={onSelectedChange} />);
    act(() => screen.getAllByRole("article")[2].focus());
    await userEvent.keyboard("{Enter}");
    expect(screen.getByText("First")).toBeTruthy();
    await userEvent.keyboard("{Escape}{ArrowUp}");
    expect(onSelectedChange.mock.calls).toEqual([["3"], [null]]);
    expect(document.activeElement).toBe(screen.getByRole("article", { name: /^Ann started Anna Lee/ }));
    await userEvent.click(screen.getByRole("button", { name: "Anna Lee" }));
    expect(screen.getAllByRole("article")).toHaveLength(2);
  });
  it("renders with nobody and nothing", () => { render(<CollaborationStream agents={[]} messages={[]} onSend={() => {}} />); });
});
