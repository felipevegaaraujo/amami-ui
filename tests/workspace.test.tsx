import { act, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createRef } from "react";
import { describe, expect, it, vi } from "vitest";
import { AgentCheckpoints } from "../components/agent-checkpoints";
import { AgentCursors, acceptSuggestion } from "../components/agent-cursors";
import { AgentFinder, type FinderAgent } from "../components/agent-finder";
import { AgentTrail, type TrailStep } from "../components/agent-trail";
import { AgentWorkbench } from "../components/agent-workbench";
import { CommitTrail, type TrailCommit } from "../components/commit-trail";
import { ComputerUse } from "../components/computer-use";
import { InlineDiff, diffWords, type InlineDiffHandle } from "../components/inline-diff";
import { RepoMap } from "../components/repo-map";
import { RewindBranches, type RewindBranch } from "../components/rewind-branches";
import { ToolCallLens, type ToolCall } from "../components/tool-call-lens";

describe("AgentCheckpoints", () => {
  const points = [
    { id: "a", title: "One" }, { id: "b", parent: "a", title: "Two" }, { id: "c", parent: "b", title: "Three", status: "failed" as const },
    { id: "d", parent: "a", title: "Four" },
  ];
  it("names attempts by their parents and marks what was left behind", () => {
    render(<AgentCheckpoints checkpoints={points} head="d" onRewind={() => {}} />);
    expect(screen.getByRole("button", { name: /^Three ?, attempt 1, Failed, left behind/ })).toBeTruthy();
    expect(screen.getByRole("button", { name: /^Four.*Attempt 2.*Done, current/ }).getAttribute("aria-current")).toBe("step");
    expect(screen.getByRole("button", { name: /^One.*Done$/ })).toBeTruthy();
  });
  it("moves with the arrows and rewinds with Enter, but not to where it already is", async () => {
    const onRewind = vi.fn();
    render(<AgentCheckpoints checkpoints={points} head="d" onRewind={onRewind} />);
    await userEvent.tab();
    await userEvent.keyboard("{Enter}");
    expect(onRewind).not.toHaveBeenCalled();
    await userEvent.keyboard("{Home}{ArrowDown}{Enter}");
    expect(onRewind).toHaveBeenCalledExactlyOnceWith(points[1]);
  });
  it("holds with loops, duplicates, missing parents and nothing", () => {
    const { rerender } = render(<AgentCheckpoints checkpoints={[{ id: "a", parent: "b", title: "A" }, { id: "b", parent: "a", title: "B" }, { id: "b", title: "again" }, { id: "c", parent: "nope", title: "C" }]} head="gone" />);
    expect(screen.getAllByRole("listitem")).toHaveLength(3);
    rerender(<AgentCheckpoints checkpoints={[]} />);
    expect(screen.getByText(/show up here/)).toBeTruthy();
  });
});

describe("AgentTrail", () => {
  const steps: TrailStep[] = [
    { id: "a", title: "Read", state: "done", duration: 8000, substeps: [{ title: "Opened it" }] },
    { id: "b", title: "Patch", state: "running", substeps: Array.from({ length: 9 }, (_, i) => ({ title: `Sub ${i}`, state: i < 6 ? "done" as const : i === 6 ? "running" as const : "pending" as const })) },
    { id: "c", title: "Merge", state: "waiting", ask: "Merge it?" },
  ];
  it("opens the running step, folds long lists around the live sub-step and reports what is open", async () => {
    const onExpandedChange = vi.fn();
    render(<AgentTrail title="Fix" steps={steps} onExpandedChange={onExpandedChange} />);
    expect(screen.getByRole("button", { name: /^Read ?, Done, 8s/ }).getAttribute("aria-expanded")).toBe("false");
    expect(screen.getByText("Sub 6")).toBeTruthy();
    expect(screen.queryByText("Sub 0")).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: "+3 earlier" }));
    expect(screen.getByText("Sub 0")).toBeTruthy();
    await userEvent.click(screen.getByRole("button", { name: /^Read/ }));
    expect(onExpandedChange).toHaveBeenLastCalledWith(["b", "a"]);
  });
  it("asks for a yes and hands back the step", async () => {
    const onApprove = vi.fn();
    render(<AgentTrail steps={steps} onApprove={onApprove} onDecline={() => {}} />);
    await userEvent.click(screen.getByRole("button", { name: "Needs you: Merge" }));
    await act(() => new Promise((r) => requestAnimationFrame(r)));
    expect(document.activeElement?.textContent).toBe("Approve");
    fireEvent.keyDown(document.activeElement!, { key: "Escape" });
    await act(() => new Promise((r) => requestAnimationFrame(r)));
    expect(document.activeElement?.textContent).toBe("Needs you");
    await userEvent.click(document.activeElement as HTMLElement);
    await userEvent.click(within(screen.getByRole("group", { name: "Merge" })).getByText("Approve"));
    expect(onApprove).toHaveBeenCalledExactlyOnceWith(steps[2]);
  });
  it("shows an empty trail", () => {
    render(<AgentTrail title="Fix" steps={[]} />);
    expect(screen.getByText("No steps yet")).toBeTruthy();
  });
});

describe("CommitTrail", () => {
  const bot = { name: "Bot", agent: true };
  const commits: TrailCommit[] = [
    { id: "aaaaaaaa1", message: "Fix `a.ts`", author: { name: "Kai" }, coAuthor: bot, time: "yesterday-ish" },
    { id: "m", message: "Merge `x`", author: { name: "Kai" }, commits: [{ id: "k1", message: "Inner", author: bot }] },
  ];
  it("walks into an open merge with the arrows and opens one commit at a time", async () => {
    const onOpenChange = vi.fn();
    render(<CommitTrail commits={commits} onOpenChange={onOpenChange} />);
    await userEvent.tab();
    expect(document.activeElement?.textContent).toMatch(/Kai with Bot/);
    await userEvent.keyboard("{ArrowDown}{Enter}{ArrowDown}");
    expect(document.activeElement?.textContent).toMatch(/^Inner/);
    await userEvent.keyboard("{Enter}");
    expect(onOpenChange).toHaveBeenLastCalledWith("k1");
    await userEvent.keyboard("{Escape}");
    expect(onOpenChange).toHaveBeenLastCalledWith(null);
  });
  it("says when a commit lands, and switches branches from the keyboard", async () => {
    const onBranchChange = vi.fn();
    const { rerender } = render(<CommitTrail commits={[{ id: "n", message: "Add `b.ts`", author: bot, pending: true }]} branches={["main", "dev"]} onBranchChange={onBranchChange} />);
    expect(screen.queryByRole("button", { name: /Add/ })).toBeNull();
    rerender(<CommitTrail commits={[{ id: "n", message: "Add `b.ts`", author: bot }]} branches={["main", "dev"]} onBranchChange={onBranchChange} />);
    expect(screen.getByRole("status").textContent).toBe("Bot committed: Add b.ts");
    screen.getByRole("button", { name: /main/ }).focus();
    await userEvent.keyboard("{ArrowDown}{ArrowDown}{Enter}");
    expect(onBranchChange).toHaveBeenCalledExactlyOnceWith("dev");
    expect(document.activeElement?.getAttribute("aria-haspopup")).toBe("menu");
  });
  it("shows an empty branch", () => {
    render(<CommitTrail commits={[]} branches={["main"]} />);
    expect(screen.getByText("No commits yet")).toBeTruthy();
  });
});

describe("ComputerUse", () => {
  const steps = [{ id: "a", label: "Open" }, { id: "b", label: "Type" }, { id: "b", label: "Twice" }];
  it("says where each step is, and swaps Take over for Hand back", async () => {
    const [take, hand] = [vi.fn(), vi.fn()];
    const { rerender } = render(<ComputerUse steps={steps} current={1} onTakeOver={take} onHandBack={hand} />);
    expect(screen.getAllByRole("listitem").map((l) => l.textContent)).toEqual(["Open, done", "Type, in progress"]);
    await userEvent.click(screen.getByRole("button", { name: "Take over" }));
    rerender(<ComputerUse steps={steps} current={1} control="you" onTakeOver={take} onHandBack={hand} />);
    expect(screen.getByRole("status").textContent).toBe("You're in control");
    await userEvent.click(screen.getByRole("button", { name: "Hand back" }));
    expect([take.mock.calls.length, hand.mock.calls.length]).toEqual([1, 1]);
    rerender(<ComputerUse steps={steps} current={99} onTakeOver={take} />);
    expect(screen.getByRole("status").textContent).toBe("Done");
    expect(screen.queryByRole("button")).toBeNull();
  });
  it("renders with nothing", () => {
    render(<ComputerUse steps={[]} current={NaN} cursor={{ x: NaN, y: 900 }} />);
    expect(screen.getByRole("status").textContent).toBe("Not started");
  });
});

describe("InlineDiff", () => {
  it("diffs word by word and can rebuild both texts", () => {
    const [a, b] = ["We are very happy to help you.", "We are glad to help, always."];
    const parts = diffWords(a, b);
    expect(parts.map((p) => (p.type === "equal" ? p.text : p.remove)).join("")).toBe(a);
    expect(parts.map((p) => (p.type === "equal" ? p.text : p.insert)).join("")).toBe(b);
    expect(parts[1]).toEqual({ type: "change", remove: "very happy", insert: "glad" });
  });
  it("decides with Y and N, moves on, ends on Undo", async () => {
    const [onChange, onDone] = [vi.fn(), vi.fn()];
    render(<InlineDiff original="one two three four" suggested="uno two tres four" onChange={onChange} onDone={onDone} />);
    await userEvent.tab();
    await userEvent.keyboard("y");
    expect(onChange).toHaveBeenLastCalledWith("uno two three four");
    expect(document.activeElement?.textContent).toMatch(/^Suggestion 2 of 2: replace “three” with “tres”/);
    await userEvent.keyboard("n");
    expect(onDone).toHaveBeenCalledExactlyOnceWith("uno two three four");
    await act(() => new Promise((r) => requestAnimationFrame(r)));
    expect(document.activeElement?.textContent).toBe("Undo");
    await userEvent.keyboard("{Enter}");
    expect(screen.getByRole("status").textContent).toBe("Undone. 1 left.");
  });
  it("answers to its handle, and holds with no text", () => {
    const ref = createRef<InlineDiffHandle>();
    const onDone = vi.fn();
    const { rerender } = render(<InlineDiff ref={ref} original="a b" suggested="c b" onDone={onDone} />);
    act(() => { ref.current!.accept(7); ref.current!.acceptAll(); });
    expect(onDone).toHaveBeenCalledExactlyOnceWith("c b");
    rerender(<InlineDiff />);
    expect(screen.getByText(/show up here/)).toBeTruthy();
  });
});

describe("RepoMap", () => {
  const files = [{ path: "src/a.ts", lines: 300, edits: [{ agent: "x", added: 5, removed: 1 }, { agent: "x", added: 2 }] }, { path: "src/b.ts", lines: 100 }, { path: "src/b.ts", lines: 9 }, { path: "docs/c.md", lines: 0 }];
  const agents = [{ id: "x", name: "Ann", file: "src/b.ts" }, { id: "y", name: "Bob", file: "src/b.ts" }, { id: "z", name: "Cy", file: "src/a.ts", action: "read" as const }];
  it("gives files their share of the map without gaps, and names conflicts", () => {
    render(<RepoMap files={files} agents={agents} height={400} />);
    const tiles = within(screen.getByRole("list", { name: /^Files/ })).getAllByRole("listitem");
    expect(tiles).toHaveLength(3);
    const area = tiles.map((t) => (parseFloat(t.style.width) / 100) * 720 * parseFloat(t.style.height));
    expect(area[0] / area[1]).toBeCloseTo(3, 1);
    expect(screen.getByRole("button", { name: "src/b.ts, 100 lines, conflict, Ann and Bob editing" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "src/a.ts, 300 lines, Cy reading, Ann added 7 and removed 1" })).toBeTruthy();
  });
  it("walks the files with the arrows and toggles an agent", async () => {
    render(<RepoMap files={files} agents={agents} />);
    await userEvent.tab();
    await userEvent.keyboard("{End}");
    expect(document.activeElement?.textContent).toMatch(/^docs\/c.md/);
    await userEvent.tab();
    await userEvent.keyboard("{Enter}");
    expect(document.activeElement?.getAttribute("aria-pressed")).toBe("true");
    await userEvent.keyboard("{Escape}");
    expect(document.activeElement?.getAttribute("aria-pressed")).toBe("false");
  });
  it("renders with nothing", () => {
    render(<RepoMap files={[]} agents={[]} />);
    expect(screen.getByText(/show up here/)).toBeTruthy();
  });
});

describe("RewindBranches", () => {
  const branches: RewindBranch[] = [
    { id: "a", name: "One", base: 1000, tasks: [{ id: "1", label: "Read", start: 0, end: 10, tokens: 4000 }, { id: "2", label: "Break", start: 10, end: 20, failed: true, tokens: 7000 }], checkpoints: [{ id: "c", at: 10, label: "Read it" }], result: { ok: false, label: "Broke" } },
    { id: "b", name: "Two", parent: "a", checkpoint: "c", tasks: [{ id: "3", label: "Fix", start: 10, end: 15, tokens: 2000 }], result: { ok: true, label: "Works" } },
  ];
  it("adds up context: what a rewind dropped is gone, the retry starts from the checkpoint", () => {
    render(<RewindBranches branches={branches} autoPlay={false} />);
    const rows = screen.getAllByRole("row").slice(1).map((r) => r.textContent);
    expect(rows[0]).toMatch(/Broke5k tokens, 1k from the start, 7k dropped by a rewind/);
    expect(rows[1]).toMatch(/Works7k tokens, 5k from the checkpoint/);
    expect(screen.getByRole("button", { name: /^Two ?, from Read it, Works/ })).toBeTruthy();
  });
  it("holds with loops, missing parents, broken times and nothing", () => {
    const { rerender } = render(<RewindBranches branches={[{ id: "a", name: "A", parent: "b", tasks: [{ id: "1", label: "x", start: NaN, end: 3 }] }, { id: "b", name: "B", parent: "a", checkpoint: "?", tasks: [] }]} />);
    expect(screen.getAllByRole("row")).toHaveLength(3);
    rerender(<RewindBranches branches={[]} />);
    expect(screen.getByText(/show up here/)).toBeTruthy();
  });
});

describe("ToolCallLens", () => {
  const calls: ToolCall[] = Array.from({ length: 100 }, (_, i) => ({ t: i * 1000, ms: i < 50 ? 100 : 900, outcome: i === 99 ? "error" as const : undefined, tool: "search" }));
  it("marks a window from the keyboard and explains only what is inside it", async () => {
    const explain = vi.fn(() => "Here is why.");
    render(<ToolCallLens calls={calls} start={0} end={99_000} explain={explain} slowAfter={500} />);
    screen.getByRole("group", { name: /^100 calls, p95 900ms, 1 errors/ }).focus();
    await userEvent.keyboard("{Enter}");
    await act(() => new Promise((r) => requestAnimationFrame(r)));
    const [from, to] = screen.getAllByRole("slider");
    expect(document.activeElement).toBe(from);
    await userEvent.keyboard("{Home}");
    to.focus();
    for (let i = 0; i < 4; i++) await userEvent.keyboard("{Shift>}{ArrowLeft}{/Shift}");
    expect(explain).toHaveBeenLastCalledWith(expect.objectContaining({ from: 0, p95: 100, usualP95: 900, errors: 0 }));
    expect(screen.getByRole("status").textContent).toBe("Here is why.");
    await userEvent.keyboard("{Escape}");
    expect(screen.queryAllByRole("slider")).toHaveLength(0);
  });
  it("cuts to the picked period, and renders with nothing", async () => {
    const day = 86_400_000;
    const { rerender } = render(<ToolCallLens calls={[{ t: 0, ms: 5 }, { t: 5 * day, ms: 5 }, { t: 5.5 * day, ms: 5 }]} />);
    expect(screen.getByRole("group", { name: /^2 calls/ })).toBeTruthy();
    await userEvent.click(screen.getByRole("radio", { name: /7d/ }));
    expect(screen.getByRole("group", { name: /^3 calls/ })).toBeTruthy();
    rerender(<ToolCallLens calls={[]} />);
    expect(screen.getByText(/show up here/)).toBeTruthy();
  });
});

describe("AgentCursors", () => {
  const blocks = [{ id: "p", text: "one two three" }];
  const suggestions = [{ id: "a", agent: "w", block: "p", at: 4, remove: "two", insert: "2222" }, { id: "b", agent: "w", block: "p", at: 13, insert: " four" }];
  it("writes a suggestion into the text and moves the ones after it", () => {
    const first = acceptSuggestion(blocks, suggestions, "a");
    expect(first.blocks[0].text).toBe("one 2222 three");
    expect(first.suggestions).toEqual([{ ...suggestions[1], at: 14 }]);
    expect(acceptSuggestion(first.blocks, first.suggestions, "b").blocks[0].text).toBe("one 2222 three four");
    expect(acceptSuggestion(blocks, suggestions, "nope").blocks).toBe(blocks);
  });
  it("answers a suggestion from the keyboard and moves to the next", async () => {
    const onReject = vi.fn();
    render(<AgentCursors agents={[{ id: "w", name: "Ann" }]} blocks={blocks} suggestions={suggestions} cursors={{ w: { block: "gone", at: 99 } }} onReject={onReject} />);
    act(() => screen.getByRole("button", { name: /Ann suggests replacing: ?two/ }).focus());
    await userEvent.keyboard("{Enter}");
    expect(document.activeElement?.textContent).toBe("Accept");
    await userEvent.tab();
    await userEvent.keyboard("{Enter}");
    expect(onReject).toHaveBeenCalledExactlyOnceWith(suggestions[0]);
    expect(document.activeElement?.textContent).toMatch(/adding: {1,2}four/);
  });
  it("follows an agent, and renders with nothing", async () => {
    const onFollowingChange = vi.fn();
    const { rerender } = render(<AgentCursors agents={[{ id: "w", name: "Ann" }]} blocks={blocks} onFollowingChange={onFollowingChange} />);
    await userEvent.click(screen.getByRole("button", { name: /^Ann/ }));
    await userEvent.click(screen.getByRole("button", { name: /^Ann/ }));
    expect(onFollowingChange.mock.calls).toEqual([["w"], [null]]);
    rerender(<AgentCursors agents={[]} blocks={[]} />);
    expect(screen.getByText(/shows up here/)).toBeTruthy();
  });
});

describe("AgentWorkbench", () => {
  const base = { user: { name: "Ryan", message: "Go" }, agent: { id: "a", name: "Planner" } };
  const tools = ["a", "b", "c", "d", "e"].map((id) => ({ id, name: `Tool ${id}` }));
  it("shows the last three steps, newest first, and sums up tools past four", () => {
    render(<AgentWorkbench {...base} tools={tools} steps={["1", "2", "3", "4"].map((id) => ({ id, text: `Step ${id}`, at: "b", running: id === "4" }))} />);
    expect(within(screen.getByRole("list", { name: "Latest steps" })).getAllByRole("listitem").map((l) => l.textContent)).toEqual(["Step 4", "Step 3", "Step 2"]);
    expect(screen.getByText("+2 more tools")).toBeTruthy();
    expect(screen.getByRole("button", { name: /Tool b ?, ?Calling/ })).toBeTruthy();
  });
  it("opens one card at a time, and Escape gives the focus back", async () => {
    render(<AgentWorkbench {...base} tools={tools.slice(0, 2)} />);
    const [a, b] = [screen.getByRole("button", { name: /Tool a/ }), screen.getByRole("button", { name: /Tool b/ })];
    await userEvent.click(a);
    await userEvent.click(b);
    expect([a, b].map((x) => x.getAttribute("aria-expanded"))).toEqual(["false", "true"]);
    await userEvent.keyboard("{Escape}");
    expect(b.getAttribute("aria-expanded")).toBe("false");
    expect(document.activeElement).toBe(b);
  });
  it("renders with no steps, tools or files", () => {
    render(<AgentWorkbench {...base} />);
    expect(screen.getByText("Waiting for a request")).toBeTruthy();
  });
});

describe("AgentFinder", () => {
  const agents: FinderAgent[] = [
    { id: "a", name: "Ann", status: "waiting", children: [{ id: "c", name: "Cy" }], files: [{ id: "f", name: "log.txt", failed: true, request: "ask", response: "answer" }] },
    { id: "b", name: "Bob", status: "running" },
  ];
  const frame = () => act(() => new Promise((r) => requestAnimationFrame(r)));
  it("walks in and out with the keyboard and comes back to the folder it left", async () => {
    const [onOpen, onOpenFile] = [vi.fn(), vi.fn()];
    render(<AgentFinder agents={agents} onOpen={onOpen} onOpenFile={onOpenFile} />);
    screen.getByRole("option", { name: "Ann, Waiting, 1 sub-agent, 1 document" }).focus();
    await userEvent.keyboard("{ArrowRight}");
    expect(document.activeElement?.textContent).toMatch(/^Bob/);
    await userEvent.keyboard("{ArrowLeft}{Enter}");
    expect(onOpen).toHaveBeenCalledExactlyOnceWith(agents[0]);
    expect(document.activeElement?.textContent).toMatch(/^Cy, Empty/);
    await userEvent.keyboard("{End}{Enter}");
    expect(onOpenFile).toHaveBeenCalledExactlyOnceWith(agents[0].files![0], agents[0]);
    expect(within(screen.getByRole("dialog", { name: "Quick look: log.txt" })).getByText("answer")).toBeTruthy();
    await userEvent.click(screen.getByRole("button", { name: "Close" }));
    await frame();
    expect(document.activeElement?.textContent).toMatch(/^log.txt, txt document, failed/);
    await userEvent.keyboard("{Backspace}");
    expect(document.activeElement?.textContent).toMatch(/^Ann/);
  });
  it("moves an icon with Alt and an arrow; the one that sat there swaps places", () => {
    const onArrange = vi.fn();
    render(<AgentFinder agents={agents} onArrange={onArrange} />);
    fireEvent.keyDown(screen.getByRole("option", { name: /^Ann/ }), { key: "ArrowRight", altKey: true });
    const [to, folder] = onArrange.mock.calls[0];
    expect(folder).toBeNull();
    expect(to.a.x).toBeGreaterThan(to.b.x);
    expect(to.a.y).toBe(to.b.y);
  });
  it("acts from the menu, and unfolds the list", async () => {
    const onAction = vi.fn();
    render(<AgentFinder agents={agents} defaultView="list" onAction={onAction} />);
    const ann = screen.getByRole("row", { name: /^Ann/ });
    fireEvent.keyDown(ann, { key: "ArrowRight" });
    expect(screen.getAllByRole("row")).toHaveLength(5);
    fireEvent.contextMenu(screen.getByRole("row", { name: /^Bob/ }));
    await userEvent.keyboard("p{Enter}");
    expect(onAction).toHaveBeenCalledExactlyOnceWith("pause", agents[1], undefined);
    expect(screen.queryByRole("menu")).toBeNull();
  });
  it("shows an empty run", () => {
    render(<AgentFinder agents={[]} />);
    expect(screen.getByText(/show up here as folders/)).toBeTruthy();
  });
});
