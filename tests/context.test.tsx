import { act, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CacheFlow } from "../components/cache-flow";
import { ContextCompaction, type ContextEntry } from "../components/context-compaction";
import { ContextRelay, type RelayInstance, type RelayTask } from "../components/context-relay";
import { ContextWindow } from "../components/context-window";
import { DeepResearchProgress } from "../components/deep-research-progress";
import { FeedbackMemory } from "../components/feedback-memory";
import { MemoryGraph, type Memory as GraphMemory } from "../components/memory-graph";
import { MemoryPanel, type Memory } from "../components/memory-panel";
import { RerankList } from "../components/rerank-list";
import { SourceMap, type SourceDoc } from "../components/source-map";
import { TokenBudget } from "../components/token-budget";
import { TokenFlow } from "../components/token-flow";

const NAN = Number.NaN;

describe("ContextCompaction", () => {
  const entries: ContextEntry[] = [
    { id: "sys", kind: "system", label: "System prompt", tokens: 3000 },
    { id: "a", kind: "file", label: "cart.ts", tokens: 18_000 },
    { id: "b", kind: "tool", label: "Test run", tokens: 26_000 },
  ];
  it("adds the entries up and announces a fold with what it held", async () => {
    const { rerender } = render(<ContextCompaction entries={entries} limit={100_000} />);
    expect(screen.getByRole("meter").getAttribute("aria-valuetext")).toBe("47k of 100k tokens");
    rerender(<ContextCompaction limit={100_000} entries={[entries[0], { id: "sum", kind: "summary", label: "Bug found", tokens: 2000, replaces: ["a", "b"] }]} />);
    expect(screen.getByRole("status").textContent).toBe("2 entries folded into a summary, from 44k to 2k tokens");
    await userEvent.click(screen.getByRole("button", { name: /Bug found/ }));
    expect(screen.getByText("cart.ts")).toBeTruthy();
  });
  it("is one tab stop walked with arrows, and doesn't compact twice", async () => {
    const onCompact = vi.fn(() => new Promise<void>(() => {}));
    render(<ContextCompaction entries={entries} limit={100_000} onCompact={onCompact} />);
    await userEvent.tab();
    expect(document.activeElement!.textContent).toContain("Test run");
    await userEvent.keyboard("{Home}");
    expect(document.activeElement!.textContent).toContain("System prompt");
    const button = screen.getByRole("button", { name: "Compact now" });
    fireEvent.click(button);
    fireEvent.click(button);
    expect(onCompact).toHaveBeenCalledOnce();
  });
  it("takes no entries, no limit and broken counts", () => {
    render(<><ContextCompaction entries={[]} limit={0} /><ContextCompaction entries={[{ id: "x", kind: "file", label: "x", tokens: NAN }]} limit={0} /></>);
    expect(screen.getAllByRole("meter")).toHaveLength(2);
  });
});

describe("ContextRelay", () => {
  const one: RelayInstance = { id: "r1", name: "Researcher 1", used: 190_000, limit: 200_000, status: "working" };
  const task: RelayTask = { id: "t", title: "Compare prices", owner: "r1", status: "queued" };
  it("moves a task to its new owner and announces the handoff", () => {
    const { rerender } = render(<ContextRelay instances={[one]} tasks={[task]} slots={2} />);
    expect(screen.getByText("Room for the next copy")).toBeTruthy();
    rerender(<ContextRelay slots={2} instances={[{ ...one, status: "retired" }, { ...one, id: "r2", name: "Researcher 2", used: 4000 }]} tasks={[{ ...task, owner: "r2" }]} handoffs={[{ from: "r1", to: "r2", summary: "Seats next", tokens: 3100 }]} />);
    const queue = screen.getByRole("list", { name: "Tasks of Researcher 2" });
    expect(within(queue).getByText("Compare prices")).toBeTruthy();
    expect(within(queue).getByText("Seats next")).toBeTruthy();
    expect(screen.getByRole("status").textContent).toBe("Researcher 1 handed off to Researcher 2");
    expect(screen.queryByText("Room for the next copy")).toBeNull();
  });
  it("takes nothing, and a handoff from nobody", () => {
    render(<><ContextRelay instances={[]} tasks={[]} /><ContextRelay instances={[{ ...one, used: NAN, limit: 0 }]} tasks={[]} handoffs={[{ from: "gone", to: "r1", summary: "Hi" }]} /></>);
    expect(screen.getByText("Note from gone")).toBeTruthy();
  });
});

describe("ContextWindow", () => {
  const parts = [
    { id: "sys", label: "System", tokens: 1, locked: true },
    { id: "files", label: "Files", items: [{ id: "a", label: "a.ts", tokens: 30_000 }, { id: "b", label: "b.ts", tokens: 10_000 }] },
    { id: "chat", label: "Chat", tokens: 60_000, compact: true },
  ];
  const cells = (c: HTMLElement) => c.querySelectorAll(".ami-room__field > i[data-full]").length;
  it("fills cells by share, with one for the smallest part", () => {
    const { container } = render(<ContextWindow parts={parts} limit={200_000} cells={200} />);
    expect(cells(container)).toBe(100);
    expect(container.querySelectorAll(".ami-room__field > i")).toHaveLength(200);
    const small = render(<ContextWindow parts={parts.slice(0, 1)} limit={200_000} cells={200} />);
    expect(cells(small.container)).toBe(1);
  });
  it("removes an item by itself, and brings it back", async () => {
    render(<ContextWindow parts={parts} limit={200_000} />);
    await userEvent.click(screen.getByRole("button", { name: /Files/ }));
    await userEvent.click(screen.getByRole("button", { name: "Remove a.ts" }));
    expect(screen.getByText("70k of 200k tokens used")).toBeTruthy();
    await userEvent.click(screen.getByRole("button", { name: "Undo" }));
    expect(screen.getByText("100k of 200k tokens used")).toBeTruthy();
  });
  it("only reports with handlers, and says when compacting fails", async () => {
    const onRemoveItem = vi.fn();
    render(<ContextWindow parts={parts} limit={200_000} onRemoveItem={onRemoveItem} onCompact={() => Promise.reject(new Error("no"))} />);
    await userEvent.click(screen.getByRole("button", { name: /Files/ }));
    await userEvent.click(screen.getByRole("button", { name: "Remove b.ts" }));
    expect(onRemoveItem).toHaveBeenCalledExactlyOnceWith("files", "b");
    await userEvent.click(screen.getByRole("button", { name: "Compact Chat" }));
    expect(await screen.findByText("Compacting didn't work. Try again.")).toBeTruthy();
    expect(screen.getByText("100k of 200k tokens used")).toBeTruthy();
  });
  it("takes no parts and more than the limit", () => {
    const { container } = render(<><ContextWindow parts={[]} limit={0} /><ContextWindow parts={[{ id: "x", label: "X", tokens: 9e9 }]} limit={10} cells={20} /></>);
    expect(cells(container)).toBe(20);
  });
});

describe("TokenBudget", () => {
  const runs = [{ id: "1", label: "Run 1", tokens: 100_000, model: "a" }, { id: "2", label: "Run 2", tokens: 300_000, model: "a" }];
  it("counts what went over and walks the runs", async () => {
    render(<TokenBudget runs={runs} limit={250_000} models={[{ id: "a", name: "Opus" }]} />);
    expect(screen.getByText("1 of 2 runs went over")).toBeTruthy();
    const plot = screen.getByRole("slider");
    expect(plot.getAttribute("aria-valuetext")).toBe("Run 2, Opus, 300k tokens, 50k over");
    plot.focus();
    await userEvent.keyboard("{ArrowLeft}{ArrowLeft}");
    expect(plot.getAttribute("aria-valuetext")).toBe("Run 1, Opus, 100k tokens, 40% of the limit");
    await userEvent.keyboard("{Escape}");
    expect(plot.getAttribute("aria-valuenow")).toBe("2");
  });
  it("cuts a runaway run and takes empty and broken data", () => {
    const many = [...Array.from({ length: 20 }, (_, i) => ({ id: `${i}`, tokens: 100 })), { id: "big", tokens: 90_000 }];
    const { container } = render(<><TokenBudget runs={[]} limit={0} /><TokenBudget runs={[...many, { id: "bad", tokens: NAN }]} limit={120} /></>);
    expect(container.querySelectorAll("[data-cut]")).toHaveLength(1);
    expect(screen.getByText("Each run adds a bar here once it finishes.")).toBeTruthy();
  });
});

describe("TokenFlow", () => {
  const props = {
    sources: [{ id: "a", label: "Prompt" }, { id: "b", label: "Files" }], models: [{ id: "m", label: "Sonnet", price: 10 }, { id: "n", label: "Haiku", price: 1 }],
    outcomes: [{ id: "ok", label: "Used" }, { id: "no", label: "Wasted", tone: "wasted" as const }],
    links: [{ from: "a", to: "m", tokens: 40_000 }, { from: "a", to: "m", tokens: 10_000 }, { from: "b", to: "n", tokens: 100 }, { from: "b", to: "m", tokens: 50_000 }, { from: "m", to: "ok", tokens: 100_000 }, { from: "n", to: "no", tokens: 100 }, { from: "a", to: "ok", tokens: 9 }],
  };
  const widths = (c: HTMLElement) => [...c.querySelectorAll(".ami-wipe path")].map((p) => Number(p.getAttribute("stroke-width")));
  it("keeps what goes in equal to what comes out, thin bands included", () => {
    const { container } = render(<TokenFlow {...props} />);
    const [am, bn, bm, mOk, nNo] = widths(container);
    expect(widths(container)).toHaveLength(5);
    expect(am + bm).toBeCloseTo(mOk, 3);
    expect(bn).toBeCloseTo(nNo, 3);
    expect(bn).toBeGreaterThanOrEqual(1);
    expect(am).toBeCloseTo(bm, 3);
    expect(screen.getByRole("button", { name: /^Sonnet/ }).textContent).toContain("From Prompt 50k, Files 50k. To Used 100k");
  });
  it("crosses no bands when the order can avoid it", () => {
    const { container } = render(<TokenFlow {...props} links={[{ from: "a", to: "n", tokens: 10 }, { from: "b", to: "m", tokens: 10 }, { from: "n", to: "no", tokens: 10 }, { from: "m", to: "ok", tokens: 10 }]} />);
    const ends = [...container.querySelectorAll(".ami-wipe path")].map((p) => p.getAttribute("d")!.match(/^M[\d.]+ ([\d.]+)C.* ([\d.]+)$/)!.slice(1).map(Number));
    for (const [one, two] of [[ends[0], ends[1]], [ends[2], ends[3]]]) expect((one[0] - two[0]) * (one[1] - two[1])).toBeGreaterThan(0);
  });
  it("switches to cost, pins a card and lets go with Escape", async () => {
    const onUnitChange = vi.fn();
    render(<TokenFlow {...props} onUnitChange={onUnitChange} />);
    await userEvent.click(screen.getByRole("radio", { name: "Cost" }));
    expect(onUnitChange).toHaveBeenCalledExactlyOnceWith("cost");
    expect(screen.getByText("spent").previousSibling!.textContent).toBe("$1.00");
    const card = screen.getByRole("button", { name: /^Files/ });
    await userEvent.click(card);
    expect(card.getAttribute("aria-pressed")).toBe("true");
    await userEvent.keyboard("{Escape}");
    expect(card.getAttribute("aria-pressed")).toBe("false");
  });
  it("takes nothing", () => {
    render(<TokenFlow sources={[]} models={[]} outcomes={[]} links={[{ from: "x", to: "y", tokens: 5 }]} />);
    expect(screen.getByText(/Bands show up here/)).toBeTruthy();
  });
});

describe("CacheFlow", () => {
  const props = {
    sources: [{ id: "a", name: "Slack", rate: 100, hitRate: 0.8 }, { id: "b", name: "API", rate: 300, hitRate: 0.4 }],
    models: [{ id: "f", name: "Fast", share: 3, errorRate: 0.1 }, { id: "l", name: "Large", share: 1 }],
  };
  const sums = (c: HTMLElement) => [...c.querySelectorAll("dl dd")].map((d) => d.querySelector(".ami-sr")!.textContent);
  it("works out every path, and follows one source", async () => {
    const { container } = render(<CacheFlow {...props} previousHitRate={0.4} />);
    expect(sums(container)).toEqual(["200", "200", "15"]);
    expect(screen.getByText("Up 10.0 points")).toBeTruthy();
    await userEvent.click(screen.getByRole("button", { name: /Slack/ }));
    expect(sums(container)).toEqual(["80", "20", "1.5"]);
    expect(screen.getByRole("img").getAttribute("aria-label")).toContain("50.0% answered from the cache");
  });
  it("reports the period, with arrows too", async () => {
    const onRangeChange = vi.fn();
    render(<CacheFlow {...props} onRangeChange={onRangeChange} />);
    screen.getByRole("radio", { name: "24h" }).focus();
    await userEvent.keyboard("{ArrowRight}");
    expect(onRangeChange).toHaveBeenCalledExactlyOnceWith("7d");
  });
  it("groups small sources and takes nothing", () => {
    render(<><CacheFlow sources={[]} models={[]} /><CacheFlow models={[]} sources={Array.from({ length: 9 }, (_, i) => ({ id: `${i}`, name: `S${i}`, rate: i + 1, hitRate: NAN }))} /></>);
    expect(screen.getByRole("button", { name: /4 others/ })).toBeTruthy();
  });
});

describe("MemoryPanel", () => {
  const list: Memory[] = [{ id: "a", text: "Likes tea", category: "Food" }, { id: "b", text: "Lives in Lisbon", category: "Home" }, { id: "c", text: "Hates coriander", category: "Food" }];
  it("forgets and brings back at the old place", async () => {
    const onForget = vi.fn();
    const onRestore = vi.fn();
    const seen: string[][] = [];
    function Held() {
      const [m, setM] = useState(list);
      return <MemoryPanel memories={m} onChange={(n) => { seen.push(n.map((x) => x.id)); setM(n); }} onForget={onForget} onRestore={onRestore} />;
    }
    render(<Held />);
    await userEvent.click(screen.getByRole("button", { name: "Forget “Lives in Lisbon”" }));
    expect(onForget).toHaveBeenCalledExactlyOnceWith("b");
    expect(document.activeElement!.textContent).toBe("Undo");
    await userEvent.click(screen.getByRole("button", { name: "Undo" }));
    expect(onRestore).toHaveBeenCalledExactlyOnceWith(list[1]);
    expect(seen).toEqual([["a", "c"], ["a", "b", "c"]]);
    expect(document.activeElement!.getAttribute("aria-label")).toBe("Forget “Lives in Lisbon”");
  });
  it("saves an edit with Enter, drops it with Escape, adds and pauses", async () => {
    const onEdit = vi.fn();
    const onAdd = vi.fn();
    const onPause = vi.fn();
    render(<MemoryPanel memories={list} onEdit={onEdit} onAdd={onAdd} onPause={onPause} />);
    await userEvent.click(screen.getByRole("button", { name: "Edit “Likes tea”" }));
    await userEvent.keyboard(" a lot{Enter}");
    expect(onEdit).toHaveBeenCalledExactlyOnceWith("a", "Likes tea a lot");
    await userEvent.click(screen.getByRole("button", { name: "Edit “Likes tea a lot”" }));
    await userEvent.keyboard("!!{Escape}");
    expect(onEdit).toHaveBeenCalledOnce();
    await userEvent.click(screen.getByRole("button", { name: "New memory" }));
    await userEvent.keyboard("Has a dog{Enter}");
    expect(onAdd.mock.calls[0][0]).toMatchObject({ text: "Has a dog", category: "Food", source: "You added" });
    await userEvent.click(screen.getByRole("button", { name: "Pause “Has a dog”" }));
    expect(onPause.mock.calls[0][1]).toBe(true);
  });
  it("makes rows that don't match inert, and takes nothing", async () => {
    render(<><MemoryPanel memories={list} /><MemoryPanel title="None" memories={[]} /></>);
    await userEvent.click(screen.getByRole("radio", { name: "Home" }));
    expect(screen.getByText("Likes tea").closest("li")!.hasAttribute("inert")).toBe(true);
    expect(screen.getByText("Lives in Lisbon").closest("[inert]")).toBeNull();
    expect(screen.getByText(/Nothing remembered yet/)).toBeTruthy();
  });
});

describe("FeedbackMemory", () => {
  const props = {
    feedback: [{ id: "1", text: "Too long", rule: "r" }, { id: "2", text: "Shorter!", rule: "r" }, { id: "3", text: "Hm" }],
    rules: [{ id: "r", text: "Keep it short", state: "new" as const }],
  };
  it("lets a rule go by itself, marks its feedback and undoes it", async () => {
    render(<FeedbackMemory {...props} />);
    expect(screen.getByText("From 2 corrections")).toBeTruthy();
    await userEvent.click(screen.getByRole("button", { name: "Forget: Keep it short" }));
    expect(screen.getAllByText("Not kept")).toHaveLength(2);
    await userEvent.click(screen.getByRole("button", { name: "Undo" }));
    expect(screen.queryByText("Not kept")).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: "Keep: Keep it short" }));
    expect(screen.queryByRole("button")).toBeNull();
  });
  it("asks once more when it can't be undone", async () => {
    const onForget = vi.fn();
    render(<FeedbackMemory {...props} onForget={onForget} />);
    await userEvent.click(screen.getByRole("button", { name: "Forget: Keep it short" }));
    expect(onForget).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole("button", { name: "Forget for good: Keep it short" }));
    expect(onForget).toHaveBeenCalledExactlyOnceWith("r");
  });
  it("shows the newest, counts the rest and takes nothing", () => {
    render(<><FeedbackMemory feedback={[]} rules={[]} /><FeedbackMemory {...props} limit={1} /></>);
    expect(screen.getByText("2 earlier")).toBeTruthy();
    expect(screen.getByText("From 2 corrections")).toBeTruthy();
  });
});

describe("MemoryGraph", () => {
  const agent = { id: "j", name: "Juno" };
  const memories: GraphMemory[] = [{ id: "a", text: "Likes tea" }, { id: "b", text: "Ships Friday", replaces: "a" }];
  const tools = [{ id: "t", name: "GitHub" }];
  it("opens, toggles, forgets with Undo and gives focus back", async () => {
    const onSelect = vi.fn();
    const onToggle = vi.fn();
    const onRestore = vi.fn();
    function Held() {
      const [m, setM] = useState(memories);
      return <MemoryGraph agent={agent} memories={m} tools={tools} onSelect={onSelect} onToggle={onToggle} onForget={(x) => setM(m.filter((y) => y !== x))} onRestore={onRestore} />;
    }
    render(<Held />);
    const card = screen.getByRole("button", { name: /Likes tea/ });
    expect(card.textContent).toContain("Outdated");
    await userEvent.click(card);
    expect(onSelect).toHaveBeenLastCalledWith(memories[0]);
    await userEvent.click(screen.getByRole("switch", { name: "Use Likes tea" }));
    expect(onToggle).toHaveBeenCalledExactlyOnceWith("memory", "a", false);
    await userEvent.keyboard("{Escape}");
    expect(onSelect).toHaveBeenLastCalledWith(null);
    expect(document.activeElement).toBe(card);
    await userEvent.click(card);
    await userEvent.click(screen.getByRole("button", { name: "Forget: Likes tea" }));
    expect(screen.queryByRole("button", { name: /Likes tea/ })).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: "Undo" }));
    expect(onRestore).toHaveBeenCalledExactlyOnceWith(memories[0]);
  });
  it("crosses from side to side with arrows, and announces what is new", async () => {
    const { rerender } = render(<MemoryGraph agent={agent} memories={memories} tools={tools} />);
    act(() => screen.getByRole("button", { name: /Ships Friday/ }).focus());
    await userEvent.keyboard("{ArrowRight}");
    expect(document.activeElement!.textContent).toContain("GitHub");
    rerender(<MemoryGraph agent={agent} memories={[...memories, { id: "c", text: "Has a dog", via: "gone" }]} tools={tools} using={["t"]} />);
    expect(screen.getByText("Using GitHub. Learned: Has a dog")).toBeTruthy();
  });
  it("puts the rest behind one card, and takes nothing", async () => {
    render(<><MemoryGraph agent={agent} memories={[]} tools={[]} /><MemoryGraph agent={agent} memories={[]} tools={Array.from({ length: 8 }, (_, i) => ({ id: `${i}`, name: `Tool ${i}`, used: NAN }))} /></>);
    await userEvent.click(screen.getByRole("button", { name: /3 more/ }));
    await userEvent.click(screen.getByRole("button", { name: "Tool 7" }));
    expect(screen.getByRole("group", { name: "Tool 7" })).toBeTruthy();
  });
});

describe("RerankList", () => {
  const chunks = [{ id: "a", title: "First", similarity: 0.9, relevance: 0.2 }, { id: "b", title: "Second", similarity: 0.8, relevance: 0.9 }, { id: "c", title: "Third", similarity: 0.7, relevance: 0.2 }];
  const titles = () => screen.getAllByRole("option").map((o) => o.querySelector("b")!.textContent);
  beforeEach(() => { vi.useFakeTimers(); });
  afterEach(() => { vi.useRealTimers(); });
  const wait = (n: number) => { for (let i = 0; i < n; i++) act(() => { vi.advanceTimersByTime(1100); }); };
  it("scores in the order found, then sorts with ties kept", () => {
    render(<RerankList queries={[{ id: "q", query: "Why?", chunks }]} topK={1} />);
    expect(titles()).toEqual(["First", "Second", "Third"]);
    wait(5);
    expect(titles()).toEqual(["Second", "First", "Third"]);
    expect(screen.getAllByRole("option").map((o) => o.getAttribute("aria-selected"))).toEqual(["true", "false", "false"]);
    expect(screen.getByRole("status").textContent).toBe("Into the prompt: Second");
  });
  it("holds while it is focused, and steps when it isn't playing", () => {
    const { rerender } = render(<RerankList queries={[{ id: "q", query: "Why?", chunks }]} />);
    act(() => screen.getAllByRole("option")[0].focus());
    wait(6);
    expect(titles()[0]).toBe("First");
    rerender(<RerankList key="2" autoPlay={false} queries={[{ id: "q", query: "Why?", chunks }, { id: "z", query: "How?", chunks: [] }]} />);
    fireEvent.click(screen.getByRole("button", { name: "Next question" }));
    expect(screen.getByText("How?")).toBeTruthy();
  });
  it("takes nothing", () => { render(<RerankList queries={[]} />); expect(screen.getByText(/show up here/)).toBeTruthy(); });
});

describe("SourceMap", () => {
  const doc: SourceDoc = {
    id: "d", title: "Invoice", text: "Pay 10 now and 10 later to ACME.",
    fields: [{ id: "x", label: "now", value: 10, quote: "10" }, { id: "y", label: "later", value: 10, quote: "10" }, { id: "z", label: "vat", value: 3, quote: "3%" }, { id: "w", label: "id", value: "V1", from: { source: "CRM" } }],
  };
  it("gives the same words two places and says what isn't there", () => {
    const { container } = render(<SourceMap docs={[doc]} autoPlay={false} />);
    const text = screen.getByRole("region", { name: "Text of Invoice" });
    expect([...text.querySelectorAll("mark")].map((m) => m.dataset.field)).toEqual(["x", "y"]);
    const copy = text.cloneNode(true) as HTMLElement;
    copy.querySelectorAll("sup").forEach((s) => s.remove());
    expect(copy.textContent).toBe(doc.text);
    expect(screen.getByRole("button", { name: /vat/ }).textContent).toContain("Not in the text");
    expect(screen.getByRole("button", { name: /V1/ }).textContent).toContain("Looked up in CRM");
    expect(container.querySelector("[role=status]")!.textContent).toBe("Invoice: 2 of 4 fields found in the text");
  });
  it("picks and lets go, controlled or not", async () => {
    const onSelect = vi.fn();
    const { rerender } = render(<SourceMap docs={[doc]} autoPlay={false} onSelect={onSelect} />);
    const field = screen.getByRole("button", { name: /later/ });
    await userEvent.click(field);
    expect(onSelect).toHaveBeenLastCalledWith(doc.fields[1], doc);
    await userEvent.click(field);
    expect(onSelect).toHaveBeenLastCalledWith(null, doc);
    rerender(<SourceMap docs={[doc]} autoPlay={false} selected="x" onSelect={onSelect} />);
    await userEvent.click(field);
    expect(field.getAttribute("aria-pressed")).toBe("false");
  });
  it("reports each fill once, and takes nothing", () => {
    vi.useFakeTimers();
    const onFill = vi.fn();
    render(<><SourceMap docs={[doc]} onFill={onFill} /><SourceMap docs={[]} /></>);
    for (let i = 0; i < 8; i++) act(() => { vi.advanceTimersByTime(1000); });
    vi.useRealTimers();
    expect(onFill.mock.calls.map((c) => c[0])).toEqual([1, 2, 3, 4]);
  });
});

describe("DeepResearchProgress", () => {
  const sources = [{ id: "a", title: "Pricing", domain: "a.com", status: "read" as const, quote: "It costs ten dollars.", mark: "ten" }, { id: "b", title: "Plans", domain: "b.com", status: "reading" as const, sections: ["s1", "s2"] }];
  const sections = [{ id: "s1", title: "Models", status: "done" as const, words: 120, cites: ["a", "gone"] }, { id: "s2", title: "Costs", status: "writing" as const, words: 30 }];
  it("says what is read for which section, and adds up", async () => {
    const onDeeper = vi.fn();
    const onStop = vi.fn();
    render(<DeepResearchProgress question="Why?" sources={sources} sections={sections} elapsed={74} onDeeper={onDeeper} onStop={onStop} />);
    expect(screen.getByRole("status").textContent).toBe("Reading Plans for Costs");
    expect(screen.getByText("1:14")).toBeTruthy();
    expect(screen.getByText("1 of 2 sections written")).toBeTruthy();
    expect(screen.getByText("1 source")).toBeTruthy();
    await userEvent.click(screen.getByRole("button", { name: "Dig deeper: Costs" }));
    expect(onDeeper).toHaveBeenCalledExactlyOnceWith("s2");
    await userEvent.click(screen.getByRole("button", { name: "Stop" }));
    expect(onStop).toHaveBeenCalledOnce();
  });
  it("walks the sources and opens a quote", async () => {
    render(<DeepResearchProgress question="Why?" sources={sources} sections={sections} />);
    await userEvent.tab();
    expect(document.activeElement!.textContent).toContain("Plans");
    await userEvent.keyboard("{Home}{Enter}");
    expect(document.activeElement!.getAttribute("aria-expanded")).toBe("true");
    expect(screen.getByText("ten").tagName).toBe("MARK");
  });
  it("offers the report when done, and takes nothing", () => {
    render(<><DeepResearchProgress question="a" sources={[]} sections={[]} elapsed={NAN} /><DeepResearchProgress question="b" sources={sources} sections={sections} status="done" onOpen={() => {}} onStop={() => {}} /></>);
    expect(screen.getByRole("button", { name: "Open report" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Stop" })).toBeNull();
  });
});
