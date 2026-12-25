import { act, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AgentBoard } from "../components/agent-board";
import { AgentFindings, type Finding } from "../components/agent-findings";
import { AgentIssueStack } from "../components/agent-issue-stack";
import { AgentLoop, type LoopStep } from "../components/agent-loop";
import { AgentMailroom } from "../components/agent-mailroom";
import { AgentQueue, type QueueJob as Job } from "../components/agent-queue";
import { AgentRoadmap, type RoadmapLane } from "../components/agent-roadmap";
import { AgentSteering, type SteerNote } from "../components/agent-steering";
import { AgentTaskCard } from "../components/agent-task-card";
import { AgentTaskQueue, type QueueJob } from "../components/agent-task-queue";
import { DelegateBoard } from "../components/delegate-board";
import { HandoffRelay } from "../components/handoff-relay";

describe("AgentFindings", () => {
  const agents = [{ id: "a", name: "Access", done: 2, total: 2 }, { id: "b", name: "Input", done: 1, total: 4, step: "Fuzzing" }];
  const findings: Finding[] = [1, 2, 3].map((n) => ({ id: `f${n}`, agentId: n === 2 ? "b" : "a", title: `Finding ${n}`, severity: "warning", at: n * 1000 }));
  it("shows the newest first, filters by agent and opens", async () => {
    const onOpen = vi.fn();
    render(<AgentFindings agents={agents} findings={findings} rows={2} now={9000} onOpen={onOpen} />);
    const titles = () => within(screen.getByRole("list", { name: /Find|Found/ })).getAllByRole("listitem").map((n) => n.textContent!.match(/Finding \d/)![0]);
    expect(titles()).toEqual(["Finding 3", "Finding 2"]);
    await userEvent.click(screen.getByRole("button", { name: "Show all 3" }));
    expect(titles()).toHaveLength(3);
    const input = screen.getByRole("button", { name: /Input/, pressed: false });
    await userEvent.click(input);
    expect(titles()).toEqual(["Finding 2"]);
    await userEvent.click(screen.getByRole("button", { name: /Finding 2/ }));
    expect(onOpen).toHaveBeenCalledWith(findings[1]);
  });
  it("announces only what is new, and takes empty and odd data", () => {
    const { rerender } = render(<AgentFindings agents={agents} findings={findings.slice(0, 1)} />);
    expect(screen.getByRole("status").textContent).toBe("");
    rerender(<AgentFindings agents={agents} findings={findings.slice(0, 2)} />);
    expect(screen.getByRole("status").textContent).toBe("Warning: Finding 2");
    rerender(<AgentFindings agents={[{ id: "x", name: "", done: 5, total: 0 }]} findings={[{ ...findings[0], agentId: "gone" }]} />);
    expect(screen.getByText("Unknown agent")).toBeTruthy();
    rerender(<AgentFindings agents={[]} findings={[]} />);
    expect(screen.getByText("Nothing found so far")).toBeTruthy();
  });
});

describe("AgentSteering", () => {
  it("queues on Enter, applies on Ctrl+Enter, clears on Escape", async () => {
    const onQueue = vi.fn();
    const onInterrupt = vi.fn();
    render(<AgentSteering title="Run" steps={[]} onQueue={onQueue} onInterrupt={onInterrupt} />);
    const field = screen.getByRole<HTMLTextAreaElement>("textbox", { name: "Steer the agent" });
    await userEvent.type(field, "  one{Enter}");
    expect(onQueue).toHaveBeenCalledExactlyOnceWith("one");
    await userEvent.type(field, "two{Shift>}{Enter}{/Shift}b{Control>}{Enter}{/Control}");
    expect(onInterrupt).toHaveBeenCalledExactlyOnceWith("two\nb");
    await userEvent.type(field, "three{Escape}{Enter}");
    expect(field.value).toBe("");
    expect(onQueue).toHaveBeenCalledOnce();
  });
  it("applies or removes a queued note without losing focus, and says when one is picked up", async () => {
    const note: SteerNote = { id: "n", text: "Use staging" };
    const onInterrupt = vi.fn();
    function Run() {
      const [queue, setQueue] = useState([note, { id: "m", text: "Other" }]);
      return (
        <AgentSteering
          title="Run" queue={queue} steps={[{ id: "s", title: "Migrate", status: "active", notes: queue.some((n) => n.id === "n") ? [] : [{ ...note, picked: "now" }] }]}
          onInterrupt={(t, id) => { onInterrupt(t, id); setQueue((q) => q.filter((n) => n.id !== id)); }} onRemove={(id) => setQueue((q) => q.filter((n) => n.id !== id))}
        />
      );
    }
    render(<Run />);
    await userEvent.click(screen.getByRole("button", { name: "Apply now: Use staging" }));
    expect(onInterrupt).toHaveBeenCalledWith("Use staging", "n");
    expect(screen.getByRole("status").textContent).toBe("Picked up in Migrate: Use staging");
    expect(document.activeElement).toBe(screen.getByRole("textbox"));
    await userEvent.click(screen.getByRole("button", { name: "Remove “Other”" }));
    expect(screen.queryByText("Waiting for the next step")).toBeNull();
  });
  it("closes the field when the run is done", () => {
    render(<AgentSteering title="Run" steps={[]} status="done" />);
    expect(screen.queryByRole("textbox")).toBeNull();
  });
});

describe("AgentTaskCard", () => {
  it("counts the working subtask in, opens, and folds on Escape", async () => {
    const onOpenChange = vi.fn();
    render(<AgentTaskCard title="Launch" subtasks={[{ id: "a", label: "One", done: true }, { id: "b", label: "Two", working: true, progress: 0.5 }]} onOpenChange={onOpenChange} />);
    const head = screen.getByRole("button", { name: /Launch.*75%.*Medium ?priority ?To do/ });
    await userEvent.click(head);
    expect(onOpenChange).toHaveBeenLastCalledWith(true);
    await userEvent.keyboard("{Escape}");
    expect(head.getAttribute("aria-expanded")).toBe("false");
    expect(document.activeElement).toBe(head);
  });
  it("has a menu that works by keyboard; Escape closes only the menu", async () => {
    const onSelect = vi.fn();
    render(<AgentTaskCard title="Launch" defaultOpen subtasks={[]} menu={[{ id: "a", label: "Pause" }, { id: "b", label: "Delete", onSelect }]} />);
    const more = screen.getByRole("button", { name: "Actions for Launch" });
    await userEvent.click(more);
    await userEvent.keyboard("{Escape}");
    expect(document.activeElement).toBe(more);
    expect(screen.getByRole("button", { name: /0%/ }).getAttribute("aria-expanded")).toBe("true");
    await userEvent.keyboard("{Enter}{ArrowDown}{Enter}");
    expect(onSelect).toHaveBeenCalledOnce();
    expect(screen.queryByRole("menu")).toBeNull();
  });
  it("says why a try failed, and never claims 100% early", () => {
    render(<AgentTaskCard title="Launch" defaultOpen subtasks={[{ id: "a", label: "One", working: true, progress: 0.999, retry: "Tone check", retries: 3 }]} />);
    expect(screen.getByText("Retried 3 times: Tone check")).toBeTruthy();
    expect(screen.getByText("99%")).toBeTruthy();
  });
});

describe("AgentTaskQueue", () => {
  const jobs = ["A", "B", "C", "D"].map((t) => ({ id: t.toLowerCase(), title: `Job ${t}`, eta: 10 }));
  const ids = (list: { id: string }[]) => list.map((j) => j.id).join("");
  function Queue({ spy }: { spy: (order: string) => void }) {
    const [all, setAll] = useState<QueueJob[]>(jobs);
    return <AgentTaskQueue agent={{ name: "Lumen" }} jobs={all} elapsed={4} defaultOpen onJobsChange={(next) => { spy(ids(next)); setAll(next); }} />;
  }
  it("reorders with the arrows, keeps focus and says where it went", async () => {
    const spy = vi.fn();
    render(<Queue spy={spy} />);
    expect(screen.getByText("Starts in 26s")).toBeTruthy();
    act(() => screen.getByRole("button", { name: "Move Job D" }).focus());
    await userEvent.keyboard("{ArrowUp}");
    expect(spy).toHaveBeenLastCalledWith("abdc");
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Move Job D" }));
    expect(screen.getByRole("status").textContent).toBe("Job D moved to place 2 of 3");
    await userEvent.click(screen.getByRole("button", { name: "Run next: Job C" }));
    expect(spy).toHaveBeenLastCalledWith("acbd");
    await userEvent.click(screen.getByRole("button", { name: "Remove Job D" }));
    expect(spy).toHaveBeenLastCalledWith("acb");
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Move Job B" }));
  });
  it("holds only while the open list is in use, and hides the rest of a stack", async () => {
    const onHoldChange = vi.fn();
    render(<AgentTaskQueue agent={{ name: "Lumen" }} jobs={jobs} onJobsChange={() => {}} onHoldChange={onHoldChange} />);
    expect(screen.getAllByRole("listitem")).toHaveLength(1);
    await userEvent.click(screen.getByRole("button", { name: "Show all" }));
    await userEvent.tab();
    expect(onHoldChange).toHaveBeenLastCalledWith(true);
    await userEvent.click(screen.getByRole("button", { name: "Stack" }));
    expect(onHoldChange).toHaveBeenLastCalledWith(false);
  });
  it("renders with no jobs", () => {
    render(<AgentTaskQueue agent={{ name: "Lumen" }} jobs={[]} />);
    expect(screen.getByText("Free")).toBeTruthy();
  });
});

describe("AgentIssueStack", () => {
  const issues = ["a", "b", "c"].map((id) => ({ id, title: `Issue ${id}` }));
  beforeEach(() => { vi.useFakeTimers(); });
  afterEach(() => { vi.useRealTimers(); });
  it("goes on by itself, waits while focused, and wraps", () => {
    const onChange = vi.fn();
    render(<AgentIssueStack issues={issues} interval={10} onChange={onChange} />);
    act(() => { vi.advanceTimersByTime(1100); });
    expect(onChange).not.toHaveBeenCalled();
    act(() => { vi.advanceTimersByTime(200); });
    expect(onChange).toHaveBeenLastCalledWith(issues[1], 1);
    act(() => screen.getByRole("group").focus());
    act(() => { vi.advanceTimersByTime(9000); });
    expect(onChange).toHaveBeenCalledOnce();
    fireEvent.keyDown(screen.getByRole("group"), { key: "End" });
    fireEvent.keyDown(screen.getByRole("group"), { key: "ArrowRight" });
    expect(onChange).toHaveBeenLastCalledWith(issues[0], 0);
  });
  it("keeps the issue in front when a new one arrives before it", () => {
    const { rerender } = render(<AgentIssueStack issues={issues} variant="cycle" autoPlay={false} />);
    fireEvent.click(screen.getByRole("button", { name: "Next issue" }));
    rerender(<AgentIssueStack issues={[{ id: "z", title: "New" }, ...issues]} variant="cycle" autoPlay={false} />);
    expect(screen.getByRole("article", { name: "3 of 4: Issue b" })).toBeTruthy();
    rerender(<AgentIssueStack issues={[]} />);
    expect(screen.queryByRole("article")).toBeNull();
  });
});

describe("HandoffRelay", () => {
  const agents = [{ id: "a", name: "Triage" }, { id: "b", name: "Writer", doing: "is drafting" }];
  const events = [
    { at: 2000, agent: "b", text: "Signed off", end: "approved" as const, cost: 0.5 },
    { at: 0, agent: "a", text: "Started" },
    { at: 1000, agent: "a", to: "b", text: "Here you go", cost: 0.25 },
  ];
  it("plays to the end, reports each handoff once and can be replayed", () => {
    vi.useFakeTimers();
    const onHandoff = vi.fn();
    const onFinish = vi.fn();
    render(<HandoffRelay agents={agents} events={events} onHandoff={onHandoff} onFinish={onFinish} />);
    act(() => { vi.advanceTimersByTime(1200); });
    expect(onHandoff).toHaveBeenCalledExactlyOnceWith("a", "b");
    expect(screen.getByRole("status").textContent).toBe("Writer has the task");
    act(() => { vi.advanceTimersByTime(5000); });
    expect(onFinish).toHaveBeenCalledOnce();
    expect(screen.getByText("$0.75")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Replay" }));
    expect(screen.getByRole("status").textContent).toBe("Triage has the task");
    vi.useRealTimers();
  });
  it("follows an outside clock, opens an agent and gives focus back", async () => {
    render(<HandoffRelay agents={agents} events={events} time={1500} />);
    expect(screen.queryByRole("button", { name: /Pause|Play/ })).toBeNull();
    const writer = screen.getByRole("button", { name: /Writer.*has the task/ });
    await userEvent.click(writer);
    expect(within(screen.getByRole("region", { name: "Writer" })).getByText("At 0:01")).toBeTruthy();
    await userEvent.keyboard("{Escape}");
    expect(document.activeElement).toBe(writer);
  });
  it("takes nothing, and handoffs to nobody", () => {
    render(<><HandoffRelay agents={[]} events={[]} /><HandoffRelay title="Odd" agents={agents} events={[{ at: 0, agent: "x", to: "y", text: "?" }]} time={5} /></>);
    expect(screen.getByRole("region", { name: "Odd" })).toBeTruthy();
  });
});

describe("AgentRoadmap", () => {
  const agent = { id: "m", name: "Migrator" };
  const lanes: RoadmapLane[] = [
    { id: "a", name: "Alpha", agent, start: "2026-03-02", target: "2026-05-15", projected: "2026-06-26", progress: 0.78 },
    { id: "b", name: "Beta", agent, start: "2026-06-01", target: "2026-07-31", progress: 0, after: ["a", "gone", "b"], needs: { text: "Sign it off" } },
  ];
  it("works out how late work lands, and says so", () => {
    render(<AgentRoadmap lanes={lanes} today="2026-04-20" />);
    expect(screen.getByRole("button", { name: /Alpha.*78%.*6 weeks late.*2 Mar to 15 May, will land 26 Jun, 6 weeks late/ })).toBeTruthy();
    expect(screen.getByText("1 needs you, 1 will land late")).toBeTruthy();
  });
  it("moves with the arrows while the card follows; Escape gives focus back", async () => {
    const onAction = vi.fn();
    render(<AgentRoadmap lanes={lanes} today="2026-04-20" onAction={onAction} />);
    await userEvent.click(screen.getByRole("button", { name: /Alpha/ }));
    await userEvent.keyboard("{ArrowDown}");
    expect(screen.getByText(/which lands after this should start/)).toBeTruthy();
    await userEvent.click(screen.getByRole("button", { name: "Review" }));
    expect(onAction).toHaveBeenCalledWith(lanes[1]);
    await userEvent.keyboard("{Escape}");
    expect(document.activeElement).toBe(screen.getByRole("button", { name: /Beta/ }));
  });
  it("puts bars, months and Mondays on the right pixel", () => {
    const wide = vi.spyOn(Element.prototype, "clientWidth", "get").mockReturnValue(1000);
    // 100 days from Monday 2 March, so 764px / 100 is 7.64px a day
    const { container } = render(<AgentRoadmap lanes={lanes.slice(0, 1)} from="2026-03-02" to="2026-06-09" today="2026-03-29" />);
    const bar = container.querySelector<HTMLElement>(".ami-road__bar")!;
    expect(parseFloat(bar.style.left)).toBe(0);
    expect(parseFloat(bar.style.width)).toBeCloseTo(75 * 7.64);
    const months = [...container.querySelectorAll<HTMLElement>(".ami-road__month")];
    expect(months.map((m) => m.textContent)).toEqual(["Mar 2026", "Apr", "May", "Jun"]);
    expect(parseFloat(months[1].style.left)).toBeCloseTo(236 + 30 * 7.64);
    expect([...container.querySelectorAll(".ami-road__day")].slice(0, 6).map((d) => d.textContent)).toEqual(["9", "16", "23", "30", "6", "13"]);
    wide.mockRestore();
  });
  it("takes no lanes and broken dates", () => {
    render(<><AgentRoadmap title="None" lanes={[]} /><AgentRoadmap lanes={[{ id: "x", name: "Odd", agent, start: "2026-02-31", target: "soon", progress: NaN }]} /></>);
    expect(screen.getByRole("button", { name: /Odd.*No start date/ })).toBeTruthy();
  });
});

describe("DelegateBoard", () => {
  const agents = [{ id: "w", name: "Writer", current: 5, rate: 0.1 }, { id: "a", name: "Analyst" }];
  const tasks = [{ id: "n", title: "Notes", estimate: 10 }, { id: "t", title: "Tags", estimate: 20 }, { id: "b", title: "Blog", estimate: 30, agentId: "w" }];
  const now = new Date(2026, 0, 1, 12, 0).getTime();
  const free = () => [...document.querySelectorAll(".ami-dele__free")].map((n) => n.textContent);
  it("hands over with Enter and the arrows, previews the time, and keeps focus in the pile", async () => {
    const onAssign = vi.fn();
    render(<DelegateBoard agents={agents} tasks={tasks} now={now} onAssign={onAssign} />);
    expect(free()).toEqual(["Busy until 12:05", "Free now"]);
    act(() => screen.getByRole("button", { name: /Notes/ }).focus());
    await userEvent.keyboard("{Enter}");
    expect(free()[1]).toBe("Busy until 12:10");
    await userEvent.keyboard("{ArrowDown}");
    expect(screen.getByRole("status").textContent).toBe("Writer, done at 12:15");
    expect(screen.getByText("plus 10 min, $1.00")).toBeTruthy();
    await userEvent.keyboard("{Escape}");
    expect(onAssign).not.toHaveBeenCalled();
    await userEvent.keyboard("{Enter}{Enter}");
    expect(onAssign).toHaveBeenCalledExactlyOnceWith("n", "a");
    expect(document.activeElement).toBe(screen.getByRole("button", { name: /Tags/ }));
  });
  it("moves tasks itself, by number key and by drag", async () => {
    render(<DelegateBoard agents={agents} tasks={tasks} now={now} />);
    act(() => screen.getByRole("button", { name: /Notes/ }).focus());
    await userEvent.keyboard("1");
    const queue = () => within(screen.getByRole("list", { name: "Queue of Writer" })).getAllByRole("listitem").length;
    expect(queue()).toBe(2);
    const row = document.querySelector<HTMLElement>('[data-drop="w"]')!;
    row.getBoundingClientRect = () => ({ left: 500, right: 900, top: 100, bottom: 200 }) as DOMRect;
    fireEvent.pointerDown(screen.getByRole("button", { name: /Tags/ }), { button: 0, clientX: 10, clientY: 10 });
    fireEvent.pointerMove(window, { clientX: 600, clientY: 150 });
    fireEvent.pointerUp(window, { clientX: 600, clientY: 150 });
    expect(queue()).toBe(3);
    expect(screen.getByRole("status").textContent).toBe("Tags given to Writer");
  });
  it("in Auto gives each task to whoever is free first", () => {
    vi.useFakeTimers();
    const onAssign = vi.fn();
    render(<DelegateBoard agents={agents} tasks={tasks} now={now} mode="auto" onAssign={onAssign} />);
    act(() => { vi.advanceTimersByTime(5000); });
    vi.useRealTimers();
    expect(onAssign).toHaveBeenCalledExactlyOnceWith("n", "a");
  });
  it("renders with nobody and nothing", () => {
    render(<DelegateBoard agents={[]} tasks={[]} />);
    expect(screen.getByText("Add an agent to hand work to.")).toBeTruthy();
  });
});

describe("AgentBoard", () => {
  const agents = [{ id: "c", name: "Coder", status: "working" as const }, { id: "s", name: "Support" }];
  const projects = [{ id: "p", name: "billing", needs: { text: "Sign it off" } }, { id: "q", name: "inbox" }];
  const updates = [{ id: "1", agent: "c", project: "p", text: "Fixed it", output: "o", ref: "#1" }, { id: "2", agent: "s", project: "q", text: "Replied" }];
  const board = { agents, projects, outputs: [{ id: "o", name: "Pull requests" }], updates };
  it("names cards, reviews and opens", async () => {
    const onReview = vi.fn();
    const onOpen = vi.fn();
    render(<AgentBoard {...board} onReview={onReview} onOpen={onOpen} />);
    await userEvent.click(screen.getByRole("button", { name: "Review billing" }));
    expect(onReview).toHaveBeenCalledExactlyOnceWith(projects[0]);
    await userEvent.click(screen.getByRole("button", { name: "Pull requests: 1, latest #1" }));
    expect(onOpen).toHaveBeenCalledExactlyOnceWith({ kind: "output", id: "o" });
    expect(screen.getByRole("button", { name: "Coder: working, 1 update, latest Fixed it" })).toBeTruthy();
  });
  it("traces a card and leaves the rest quiet", async () => {
    const onHighlight = vi.fn();
    const { container } = render(<AgentBoard {...board} onHighlight={onHighlight} />);
    await userEvent.tab();
    expect(onHighlight).toHaveBeenLastCalledWith("c");
    expect([...container.querySelectorAll("li[data-quiet] b")].map((n) => n.textContent)).toEqual(["Support", "inbox"]);
  });
  it("announces a new update; skips ones from nowhere; takes nothing", () => {
    const { rerender } = render(<AgentBoard {...board} />);
    rerender(<AgentBoard {...board} updates={[...updates, { id: "3", agent: "s", project: "p", text: "Checked it" }, { id: "4", agent: "x", project: "p", text: "?" }]} />);
    expect(screen.getByRole("status").textContent).toBe("Support: Checked it in billing");
    rerender(<AgentBoard agents={[]} projects={[]} updates={[]} />);
    expect(screen.getByText(/line up here/)).toBeTruthy();
  });
});

describe("AgentLoop", () => {
  const steps: LoopStep[] = [
    { id: "b", label: "Build", status: "running", time: 1000, tokens: NaN }, { id: "q", label: "QA", status: "queued" }, { id: "r", label: "Review", status: "queued" },
  ];
  const loop = { from: "q", to: "b", label: "Checks failed", count: 2, reasons: ["Off by a cent"] };
  it("counts the rounds, leaves impossible ways back out, and opens a reason", async () => {
    const onSelect = vi.fn();
    render(<AgentLoop steps={steps} loops={[loop, { from: "b", to: "r", count: 9 }, { from: "gone", to: "b", count: 1 }]} onSelect={onSelect} />);
    expect(screen.getByText("Round").textContent).toBe("Round 3");
    await userEvent.click(screen.getByRole("button", { name: /Build.*1\.0s.*step 1 of 3, running, ran 3 times/ }));
    expect(onSelect).toHaveBeenLastCalledWith({ step: steps[0] });
    await userEvent.keyboard("{ArrowRight}{Enter}");
    expect(screen.getByRole("region", { name: "QA" })).toBeTruthy();
    await userEvent.keyboard("{Escape}");
    expect(onSelect).toHaveBeenLastCalledWith(null);
    expect(document.activeElement).toBe(screen.getByRole("button", { name: /^QA/ }));
  });
  it("keeps crossing ways back on levels of their own", () => {
    const wide = vi.spyOn(Element.prototype, "clientWidth", "get").mockReturnValue(900);
    render(<AgentLoop steps={steps} loops={[loop, { from: "r", to: "b", count: 0 }, { from: "r", to: "q", count: 1 }]} />);
    const tops = screen.getAllByRole("button", { name: /back to/ }).map((n) => n.style.top);
    expect(tops[0]).toBe(tops[1]);
    expect(tops[2]).not.toBe(tops[0]);
    wide.mockRestore();
  });
  it("renders with no steps", () => {
    render(<AgentLoop steps={[]} loops={[loop]} />);
    expect(screen.getByText(/once the run is planned/)).toBeTruthy();
  });
});

describe("AgentMailroom", () => {
  const teams = [{ id: "b", name: "Billing", count: 9, agents: [{ id: "r", name: "Refunds" }] }];
  const mail = [
    { id: "1", from: "Lena", subject: "Charged twice", state: "routed" as const, to: "r", why: "double charge", body: "Please check." },
    { id: "2", from: "Dana", subject: "Can we pause?", state: "routed" as const, to: "you" },
    { id: "3", from: "Tom", subject: "No link", state: "routing" as const, to: "r" },
    { id: "4", from: "Mei", subject: "Tax id" },
    { id: "4", from: "Mei", subject: "Doubled" },
  ];
  it("puts each request in its place and says where one goes", () => {
    render(<AgentMailroom mail={mail} teams={teams} />);
    const inside = (name: RegExp) => within(screen.getByRole("region", { name })).getAllByRole("button").map((b) => b.dataset.mail);
    expect(inside(/^Inbox/)).toEqual(["4"]);
    expect(inside(/^You/)).toEqual(["2"]);
    expect(inside(/^Billing 10/)).toEqual(["1"]);
    expect(screen.getByRole("status").textContent).toBe("Sending to Refunds: No link");
  });
  it("opens a request as a dialog and gives focus back", async () => {
    render(<AgentMailroom mail={mail} teams={teams} />);
    await userEvent.click(screen.getByRole("button", { name: /Charged twice/ }));
    const dialog = screen.getByRole("dialog", { name: "Charged twice" });
    expect(within(dialog).getByText("Refunds, Billing")).toBeTruthy();
    expect(document.activeElement).toBe(within(dialog).getByRole("button", { name: "Close" }));
    await userEvent.keyboard("{Escape}");
    await vi.waitFor(() => expect((document.activeElement as HTMLElement).dataset.mail).toBe("1"));
  });
  it("keeps the focus on a request that moves on", () => {
    const { rerender } = render(<AgentMailroom mail={mail} teams={teams} />);
    act(() => screen.getByRole("button", { name: /No link/ }).focus());
    rerender(<AgentMailroom mail={mail.map((m) => (m.id === "3" ? { ...m, state: "routed" as const } : m))} teams={teams} />);
    expect(document.activeElement).toBe(within(screen.getByRole("region", { name: /^Billing 11/ })).getByRole("button", { name: /No link/ }));
  });
  it("renders with no mail and no teams", () => {
    render(<AgentMailroom mail={[]} teams={[]} />);
    expect(screen.getByText("Waiting for mail")).toBeTruthy();
  });
});

describe("AgentQueue", () => {
  const job = (id: string, more: Partial<Job> = {}): Job => ({ id, name: `Job ${id}`, kind: "llm", status: "queued", enqueuedAt: 0, ...more });
  const jobs = [
    job("a", { enqueuedAt: 60_000 }), job("b", { enqueuedAt: 90_000, priority: "high" }),
    job("c", { status: "running", enqueuedAt: 30_000, startedAt: 70_000, worker: "w", progress: 0.5 }),
    job("d", { status: "done", enqueuedAt: 10_000, startedAt: 20_000, endedAt: 40_000 }),
  ];
  const queue = { jobs, workers: [{ id: "w", name: "One" }], now: 100_000, window: 100_000 };
  it("puts high priority first and works the depth out from the jobs", () => {
    render(<AgentQueue {...queue} />);
    const next = within(screen.getByRole("region", { name: /Next up/ })).getAllByRole("button").map((b) => b.dataset.flip);
    expect(next).toEqual(["b", "a"]);
    const chart = screen.getByRole("slider", { name: "Jobs waiting over time" });
    expect(chart.getAttribute("aria-valuetext")).toBe("2 waiting now");
    fireEvent.keyDown(chart, { key: "Home" });
    expect(chart.getAttribute("aria-valuetext")).toBe("0 waiting 1m 40s ago");
    // Waiting: d for 10s, c for 40s, a for 40s, b for 10s, over 100s
    expect(screen.getByText(/2 wait now, 2 at the peak, 1.0 on average/)).toBeTruthy();
  });
  it("walks the jobs, opens one, promotes and cancels", async () => {
    const onPromote = vi.fn();
    const onCancel = vi.fn();
    render(<AgentQueue {...queue} onPromote={onPromote} onCancel={onCancel} />);
    act(() => screen.getByRole("button", { name: /^Job c/ }).focus());
    await userEvent.keyboard("{ArrowDown}{ArrowDown}{Enter}");
    await userEvent.click(screen.getByRole("button", { name: "Move to front" }));
    expect(onPromote).toHaveBeenCalledExactlyOnceWith(jobs[0]);
    await userEvent.click(screen.getByRole("button", { name: "Cancel job" }));
    expect(onCancel).toHaveBeenCalledExactlyOnceWith(jobs[0]);
    expect(screen.queryByRole("dialog")).toBeNull();
  });
  it("keeps the focus on a job that finishes", () => {
    const { rerender } = render(<AgentQueue {...queue} />);
    act(() => screen.getByRole("button", { name: /^Job c/ }).focus());
    rerender(<AgentQueue {...queue} jobs={jobs.map((j) => (j.id === "c" ? { ...j, status: "done", endedAt: 100_000 } : j))} />);
    expect((document.activeElement as HTMLElement).dataset).toMatchObject({ flip: "c", status: "done" });
  });
  it("tells of retries, failures and limits; takes nothing", () => {
    const { rerender } = render(<AgentQueue {...queue} backpressure={2} />);
    rerender(<AgentQueue {...queue} backpressure={2} rateLimits={[{ from: 90_000, until: 110_000 }]} jobs={jobs.map((j) => (j.id === "c" ? { ...j, status: "queued", attempt: 2, startedAt: undefined } : j))} />);
    expect(screen.getAllByRole("status").pop()!.textContent).toBe("Job c will be tried again. The provider limits requests, jobs are held. More jobs wait than planned");
    expect(screen.getByText("Rate limited, 10s left")).toBeTruthy();
    rerender(<AgentQueue jobs={[]} workers={[]} />);
    expect(screen.getByText("Nothing is waiting.")).toBeTruthy();
  });
});
