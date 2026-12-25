import { act, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { AgentActivityLog, type ActivityEntry } from "../components/agent-activity-log";
import { AgentCrew, type CrewAgent } from "../components/agent-crew";
import { AgentFleet, type FleetAgent } from "../components/agent-fleet";
import { AgentGroup } from "../components/agent-group";
import { AgentIsland } from "../components/agent-island";
import { AgentMonitor } from "../components/agent-monitor";
import { AwaySummary, type AwayItem } from "../components/away-summary";
import { AgentRecap, type RecapEvent } from "../components/agent-recap";
import { MultiAgentRun, type AgentRun } from "../components/multi-agent-run";
import { RunWindow } from "../components/run-window";
import { RunningNow, type RunningTask } from "../components/running-now";
import { ToolActivity } from "../components/tool-activity";

describe("AgentActivityLog", () => {
  it("draws one fork and one join per merged thread, and survives odd threads", () => {
    const entries: ActivityEntry[] = [
      { id: "0", thread: "orphan", kind: "read", action: "began before the main run", at: "not a date" },
      { id: "1", kind: "read", action: "planned" },
      { id: "2", thread: "t", kind: "edit", action: "worked" },
      { id: "3", kind: "tool", action: "merged", merges: ["t", "missing"] },
      { id: "4", thread: "open", kind: "edit", action: "never merged" },
    ];
    const { container } = render(<AgentActivityLog entries={entries} />);
    const rows = [...container.querySelectorAll("li")];
    expect(rows.map((r) => r.querySelectorAll("[data-fork]").length)).toEqual([0, 1, 0, 1, 0]);
    expect(rows.map((r) => r.querySelectorAll("[data-join]").length)).toEqual([0, 0, 0, 1, 0]);
  });
  it("reports an answer and moves focus to it", async () => {
    const seen = vi.fn();
    function Host() {
      const [entries, set] = useState<ActivityEntry[]>([{ id: "a", kind: "ask", action: "wants to publish" }]);
      return <AgentActivityLog entries={entries} onAnswer={(e, answer) => { seen(e.id, answer); set([{ ...e, answer }]); }} />;
    }
    render(<Host />);
    expect(screen.getByRole("status").textContent).toBe("1 question for you");
    await userEvent.click(screen.getByRole("button", { name: "Not now" }));
    expect(seen).toHaveBeenCalledExactlyOnceWith("a", "denied");
    expect(document.activeElement?.textContent).toBe("Not now");
  });
  it("says so when empty", () => {
    render(<AgentActivityLog entries={[]} />);
    expect(screen.getByText("Nothing happened yet")).toBeTruthy();
  });
});

describe("AgentMonitor", () => {
  it("answers to Enter and Escape on the card only", () => {
    const onAllow = vi.fn();
    const onDecline = vi.fn();
    render(<AgentMonitor state="waiting" ask={{ title: "Ship?" }} onAllow={onAllow} onDecline={onDecline} />);
    const card = screen.getByRole("region");
    fireEvent.keyDown(within(card).getByRole("button", { name: /Hide/ }), { key: "Enter" });
    expect(onAllow).not.toHaveBeenCalled();
    fireEvent.keyDown(card, { key: "Enter" });
    fireEvent.keyDown(card, { key: "Escape" });
    expect(onAllow).toHaveBeenCalledOnce();
    expect(onDecline).toHaveBeenCalledOnce();
  });
  it("leaves paused time out of the clock and closes a step with Escape", async () => {
    render(<AgentMonitor state="finished" since={0} until={60_000} pausedFor={20_000} steps={[{ id: "a", label: "Read", state: "done", took: 1000, detail: "Two files" }]} />);
    expect(screen.getByText("40s")).toBeTruthy();
    const row = screen.getByRole("button", { name: /Read/ });
    await userEvent.click(row);
    expect(screen.getByText("Two files")).toBeTruthy();
    await userEvent.keyboard("{Escape}");
    expect(screen.queryByText("Two files")).toBeNull();
    expect(document.activeElement).toBe(row);
  });
  it("renders without props", () => {
    render(<AgentMonitor />);
    expect(screen.getByRole("status").textContent).toBe("Idle");
  });
});

describe("AgentIsland", () => {
  it("opens, reports pause and gives focus back on Escape", async () => {
    const onPauseChange = vi.fn();
    render(<AgentIsland agent={{ name: "Lumen" }} steps={[{ id: "a", label: "Reading" }]} elapsed={62} onPauseChange={onPauseChange} />);
    const pill = screen.getByRole("button", { name: /Lumen.*Reading.*1:02.*show details/ });
    await userEvent.click(pill);
    await userEvent.click(screen.getByRole("button", { name: "Pause" }));
    expect(onPauseChange).toHaveBeenCalledWith(true);
    await userEvent.keyboard("{Escape}");
    expect(screen.queryByRole("button", { name: "Pause" })).toBeNull();
    expect(document.activeElement).toBe(pill);
  });
  it("only asks when controlled, and takes no steps and a broken progress", async () => {
    const onOpenChange = vi.fn();
    render(<AgentIsland agent={{ name: "Lumen" }} steps={[]} progress={NaN} open onOpenChange={onOpenChange} />);
    act(() => { document.body.dispatchEvent(new Event("pointerdown", { bubbles: true })); });
    expect(onOpenChange).toHaveBeenCalledWith(false);
    expect(screen.getByText(/Steps will show here/)).toBeTruthy();
  });
});

describe("AgentGroup", () => {
  it("unfolds, folds with Escape and keeps focus on its toggle", async () => {
    const onOpenChange = vi.fn();
    render(<AgentGroup title="Launch" lead={{ id: "l", name: "Lead" }} agents={[{ id: "a", name: "Ann", state: "working" }]} message={{ from: "a", to: "Dana", text: "Ready" }} onOpenChange={onOpenChange} />);
    await userEvent.click(screen.getByRole("button", { name: /Launch.*1 working.*show the group/ }));
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Fold Launch" }));
    expect(screen.getByText("Ann to Dana")).toBeTruthy();
    await userEvent.keyboard("{Escape}");
    expect(document.activeElement?.getAttribute("aria-expanded")).toBe("false");
    expect(onOpenChange.mock.calls).toEqual([[true], [false]]);
  });
  it("renders without helpers", () => {
    render(<AgentGroup title="Launch" lead={{ id: "l", name: "" }} agents={[]} open />);
    expect(screen.getByRole("status").textContent).toBe("No helpers yet");
  });
});

describe("RunningNow", () => {
  const tasks: RunningTask[] = [
    { id: "a", title: "Import", step: "Reading", done: 1, total: 0, state: "running" },
    { id: "b", title: "Refund", step: "Approve it", done: 1, total: 3, state: "needs-you" },
  ];
  it("opens onto the first task, walks with arrows and returns focus", async () => {
    const onPause = vi.fn();
    render(<RunningNow tasks={tasks} onPause={onPause} onOpen={() => {}} />);
    const trigger = screen.getByRole("button", { name: /Background tasks:.*1 running.*1 needs you/ });
    trigger.focus();
    await userEvent.keyboard("{ArrowDown}");
    expect(document.activeElement?.textContent).toContain("Import");
    await userEvent.keyboard("{ArrowDown}");
    expect(document.activeElement?.textContent).toContain("Refund");
    await userEvent.click(screen.getByRole("button", { name: "Pause Import" }));
    expect(onPause).toHaveBeenCalledWith("a");
    await userEvent.keyboard("{Escape}");
    expect(document.activeElement).toBe(trigger);
  });
  it("moves focus to a row that is left when a task disappears", () => {
    const { rerender } = render(<RunningNow tasks={tasks} onOpen={() => {}} open />);
    act(() => screen.getByRole("button", { name: "Open Refund" }).focus());
    rerender(<RunningNow tasks={tasks.slice(0, 1)} onOpen={() => {}} open />);
    expect(document.activeElement?.textContent).toContain("Import");
  });
  it("says when nothing runs", () => {
    render(<RunningNow tasks={[]} open />);
    expect(screen.getByRole("button", { name: /No tasks running/ })).toBeTruthy();
  });
});

describe("RunWindow", () => {
  it("moves by keyboard, snaps, and never leaves the ruler or gets too short", () => {
    const onChange = vi.fn();
    render(<RunWindow range={[480, 720]} start={540} end={600} onChange={onChange} />);
    const block = screen.getByRole("slider", { name: "Run window" });
    expect(block.getAttribute("aria-valuetext")).toBe("09:00 to 10:00");
    fireEvent.keyDown(block, { key: "ArrowRight", shiftKey: true });
    fireEvent.keyDown(block, { key: "Home" });
    fireEvent.keyDown(screen.getByRole("slider", { name: "Starts" }), { key: "End" });
    expect(onChange.mock.calls).toEqual([[570, 630], [480, 540], [590, 600]]);
  });
  it("reads times past midnight, and takes a broken range", () => {
    const { rerender } = render(<RunWindow range={[1320, 1560]} start={1430} end={1470} now={1400} />);
    expect(screen.getByRole("slider").getAttribute("aria-valuetext")).toBe("23:50 to 00:30");
    expect(screen.getByRole("status").textContent).toBe("Starts in 30m");
    rerender(<RunWindow range={[0, 0]} start={NaN} end={NaN} />);
    expect(screen.getByRole("slider").getAttribute("aria-valuetext")).toBe("00:00 to 00:10");
  });
});

describe("AwaySummary", () => {
  const items: AwayItem[] = [
    { id: "d", title: "Docs", kind: "done" }, { id: "n", title: "Queue", kind: "needs-you" }, { id: "f", title: "Billing", kind: "failed", action: false },
  ];
  it("puts decisions first and keeps rows in place once answered", async () => {
    const onAction = vi.fn();
    const { rerender } = render(<AwaySummary since={0} now={8_040_000} items={items} onAction={onAction} />);
    const order = () => screen.getAllByRole("listitem").map((li) => li.querySelector("b")!.textContent);
    expect(order()).toEqual(["Queue", "Billing", "Docs"]);
    expect(screen.getByRole("heading").textContent).toBe("While you were away2h 14m");
    await userEvent.click(screen.getByRole("button", { name: "Decide: Queue" }));
    expect(onAction).toHaveBeenCalledWith("n", items[1]);
    rerender(<AwaySummary since={0} now={8_040_000} items={items.map((i) => ({ ...i, kind: "done" as const }))} onAction={onAction} />);
    expect(order()).toEqual(["Queue", "Billing", "Docs"]);
  });
  it("folds into a focused divider, and shows more rows", async () => {
    const onDismiss = vi.fn();
    render(<AwaySummary since="not a date" items={items} limit={1} onAction={() => {}} onDismiss={onDismiss} />);
    await userEvent.click(screen.getByRole("button", { name: "Show 2 more" }));
    expect(screen.getAllByRole("listitem")).toHaveLength(3);
    await userEvent.click(screen.getByRole("button", { name: "Got it" }));
    expect(onDismiss).toHaveBeenCalledOnce();
    expect(document.activeElement?.textContent).toBe("While you were away");
  });
  it("renders with nothing", () => {
    render(<AwaySummary since={0} items={[]} />);
    expect(screen.getByText(/Nothing happened/)).toBeTruthy();
  });
});

describe("AgentCrew", () => {
  const root: CrewAgent = {
    id: "l", name: "Lead", status: "active", activity: "Planning", context: 2,
    children: [
      { id: "a", name: "Ann", status: "active", activity: "Reading", context: NaN, children: [{ id: "c", name: "Cy", status: "idle", activity: "Idle" }] },
      { id: "b", name: "Bo", status: "waiting", activity: "Asking" },
    ],
  };
  it("lights the lines between two agents, up to the lead and down again", () => {
    const { container, rerender } = render(<AgentCrew root={root} handoffs={[{ id: "1", from: "c", to: "b" }]} />);
    const routes = () => [...container.querySelectorAll("[data-route]")].map((p) => p.getAttribute("data-route"));
    expect(routes()).toEqual(["still", "still", "still"]);
    rerender(<AgentCrew root={root} handoffs={[{ id: "1", from: "c", to: "b" }, { id: "2", from: "c", to: "b" }]} />);
    expect(routes()).toEqual(["up", "up", "down"]);
    rerender(<AgentCrew root={root} handoffs={[{ id: "3", from: "nobody", to: "b" }]} />);
    expect(routes()).toEqual([]);
  });
  it("walks by arrow keys, opens details, steers and gives focus back", async () => {
    const onSteer = vi.fn();
    render(<AgentCrew root={root} onSteer={onSteer} />);
    const items = screen.getAllByRole("treeitem");
    items[0].focus();
    await userEvent.keyboard("{ArrowRight}{ArrowRight}{ArrowDown}");
    expect(document.activeElement).toBe(items[3]);
    await userEvent.keyboard("{Enter}");
    await userEvent.type(screen.getByRole("textbox", { name: "Message to Bo" }), " Go on {Enter}");
    expect(onSteer).toHaveBeenLastCalledWith(root.children![1], "message", "Go on");
    await userEvent.click(screen.getByRole("button", { name: "Approve" }));
    expect(onSteer).toHaveBeenLastCalledWith(root.children![1], "approve", undefined);
    await userEvent.keyboard("{Escape}");
    expect(screen.queryByRole("textbox")).toBeNull();
    expect(document.activeElement).toBe(items[3]);
  });
  it("renders a cycle and a lone lead", () => {
    const loop: CrewAgent = { id: "x", name: "", status: "idle", activity: "" };
    loop.children = [loop];
    render(<AgentCrew root={loop} />);
    expect(screen.getAllByRole("treeitem")).toHaveLength(1);
  });
});

describe("AgentFleet", () => {
  const agents: FleetAgent[] = [
    { id: "a", name: "Alpha", task: "t", status: "running", cost: 1, children: [{ id: "a1", name: "Kid", task: "t", status: "waiting", ask: "Go?", cost: 0.5, steps: [{ title: "Looked" }], children: [{ id: "a2", name: "Leaf", task: "t", status: "failed", cost: 0.25 }] }] },
    { id: "b", name: "Beta", task: "t", status: "done", cost: 2 },
  ];
  it("adds costs up, leads with the urgent thing and switches the open lead", async () => {
    const onOpenChange = vi.fn();
    const onResolve = vi.fn();
    render(<AgentFleet agents={agents} now={0} onOpenChange={onOpenChange} onResolve={onResolve} />);
    expect(screen.getByText("$3.75")).toBeTruthy();
    const alpha = screen.getByRole("button", { name: /Alpha.*1 needs you.*\$1\.75/ });
    await userEvent.click(screen.getByRole("button", { name: "Approve Kid" }));
    expect(onResolve).toHaveBeenCalledWith(agents[0].children![0], "approve");
    alpha.focus();
    await userEvent.keyboard("{ArrowDown}{Enter}");
    expect(onOpenChange).toHaveBeenLastCalledWith("b");
    expect(screen.getByText("Beta works alone so far.")).toBeTruthy();
    await userEvent.keyboard("{Enter}");
    expect(onOpenChange).toHaveBeenLastCalledWith(null);
  });
  it("shows steps and closes them with Escape", async () => {
    render(<AgentFleet agents={agents} now={0} />);
    await userEvent.click(screen.getByRole("button", { name: "1 step of Kid" }));
    expect(screen.getByText("Looked")).toBeTruthy();
    await userEvent.keyboard("{Escape}");
    expect(screen.queryByText("Looked")).toBeNull();
  });
  it("renders without agents", () => {
    render(<AgentFleet agents={[]} />);
    expect(screen.getByText(/Agents show up here/)).toBeTruthy();
  });
});

describe("MultiAgentRun", () => {
  const runs: AgentRun[] = [{ id: "r", title: "Venue", result: "Found one", lead: { id: "v", name: "Vera" }, agents: [{ id: "s", name: "Scout", task: "Look", state: "done" }] }];
  it("shows the result only once all are done, and folds a lead", async () => {
    const { rerender } = render(<MultiAgentRun title="Event" runs={runs} startedAt={0} endedAt={65_000} state="done" />);
    expect(screen.getByText("Found one")).toBeTruthy();
    expect(screen.getByText("1m 5s")).toBeTruthy();
    await userEvent.click(screen.getByRole("button", { name: /Venue/ }));
    expect(screen.getByRole("button", { name: /Venue/ }).getAttribute("aria-expanded")).toBe("false");
    expect(screen.getByText("Scout").closest(".ami-fold")!.hasAttribute("inert")).toBe(true);
    rerender(<MultiAgentRun title="Event" runs={[{ ...runs[0], agents: [{ ...runs[0].agents[0], state: "working" }] }]} />);
    expect(screen.queryByText("Found one")).toBeNull();
  });
  it("lets the reader scroll up, and offers the way back to the newest", async () => {
    render(<MultiAgentRun title="Event" runs={runs} />);
    const list = screen.getByRole("region", { name: /Agents working/ });
    Object.defineProperties(list, { scrollHeight: { value: 900 }, clientHeight: { value: 300 } });
    const to = (top: number) => { list.scrollTop = top; fireEvent.scroll(list); };
    to(200); // gliding down towards new work is not the reader's doing
    expect(screen.queryByRole("button", { name: "Newest" })).toBeNull();
    to(100);
    await userEvent.click(screen.getByRole("button", { name: "Newest" }));
    expect(screen.queryByRole("button", { name: "Newest" })).toBeNull();
  });
  it("swaps Stop for Run again, and renders without runs", async () => {
    const onStop = vi.fn();
    const onRestart = vi.fn();
    const { rerender } = render(<MultiAgentRun title="Event" runs={[]} onStop={onStop} onRestart={onRestart} />);
    await userEvent.click(screen.getByRole("button", { name: "Stop" }));
    rerender(<MultiAgentRun title="Event" runs={[]} state="stopped" onStop={onStop} onRestart={onRestart} />);
    await userEvent.click(screen.getByRole("button", { name: "Run again" }));
    expect([onStop.mock.calls.length, onRestart.mock.calls.length]).toEqual([1, 1]);
  });
});

describe("ToolActivity", () => {
  it("sums what is valid and reads dots out by keyboard", () => {
    render(<ToolActivity tools={[{ id: "a", name: "Search" }, { id: "b", name: "Code" }]} days={[{ label: "1", counts: { a: 1200, b: NaN } }, { label: "2", counts: { a: 5, b: -3 } }]} />);
    expect(screen.getAllByText("1,205")).toHaveLength(2);
    expect(screen.getByRole("status").textContent).toBe("5 today");
    const field = screen.getByRole("group");
    fireEvent.keyDown(field, { key: "Home" });
    expect(screen.getByRole("status").textContent).toBe("Search, 1: 1,200 calls");
    fireEvent.keyDown(field, { key: "ArrowDown" });
    expect(screen.getByRole("status").textContent).toBe("Code, 1: 0 calls");
    fireEvent.keyDown(field, { key: "Escape" });
    expect(screen.getByRole("status").textContent).toBe("5 today");
  });
  it("renders with nothing", () => {
    render(<ToolActivity tools={[]} days={[]} />);
    expect(screen.getByText(/Tools show up here/)).toBeTruthy();
  });
});

describe("AgentRecap", () => {
  const events: RecapEvent[] = [
    { id: "n", kind: "needs", at: 1000, title: "Refund", doneLabel: "Approved" },
    { id: "d", kind: "done", at: 2000, title: "Tickets", count: 38 },
    { id: "x", kind: "failed", at: "never", title: "No time" },
  ];
  it("waits for the action, moves focus to Undo, and back after it", async () => {
    let finish = () => {};
    const onAction = vi.fn(() => new Promise<void>((r) => { finish = r; }));
    const onUndo = vi.fn();
    render(<AgentRecap events={events} since={0} until={90_000} onAction={onAction} onUndo={onUndo} />);
    expect(screen.queryByText("No time")).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: "Approve: Refund" }));
    expect(onAction).toHaveBeenCalledExactlyOnceWith(events[0], "primary");
    await act(async () => finish());
    const undo = screen.getByRole("button", { name: "Undo: Refund" });
    expect(document.activeElement).toBe(undo);
    await userEvent.click(undo);
    expect(onUndo).toHaveBeenCalledWith(events[0]);
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Approve: Refund" }));
  });
  it("puts a card back when its action fails", async () => {
    render(<AgentRecap events={events} since={0} onAction={() => Promise.reject(new Error("no"))} />);
    await userEvent.click(screen.getByRole("button", { name: "Approve: Refund" }));
    expect((await screen.findByRole("status")).textContent).toBe("That didn't work: Refund");
    expect(screen.getByRole("button", { name: "Approve: Refund" })).toBeTruthy();
  });
  it("renders with no events and an unreadable date", () => {
    render(<AgentRecap events={[]} since="never" />);
    expect(screen.getByText("Nothing to decide.")).toBeTruthy();
  });
});
