import { act, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AgentConsensus } from "../components/agent-consensus";
import { ExperimentCard } from "../components/experiment-card";
import { FallbackChain } from "../components/fallback-chain";
import { InferenceTrace } from "../components/inference-trace";
import { JudgeBracket, type Contender } from "../components/judge-bracket";
import { ModelCascade, type CascadeTier } from "../components/model-cascade";
import { ModelFit } from "../components/model-fit";
import { ModelPull } from "../components/model-pull";
import { ModelRouter } from "../components/model-router";
import { ParallelAttempts, type Attempt } from "../components/parallel-attempts";
import { RateLimitPlanner, type PlannedRun } from "../components/rate-limit-planner";
import { SelfReviewLoop } from "../components/self-review-loop";

afterEach(() => { vi.useRealTimers(); });
const sumOf = (texts: string[]) => texts.reduce((n, t) => n + parseInt(t, 10), 0);

describe("ModelCascade", () => {
  const tiers: CascadeTier[] = [
    { id: "s", name: "Small", latencyMs: 100, costPer1k: 1 },
    { id: "l", name: "Large", latencyMs: 2000, costPer1k: 10 },
    { id: "p", name: "Ana", kind: "person", latencyMs: 60_000, costPer1k: 1000 },
  ];
  const item = (id: string, tier: string) => ({ id, tier, title: `Request ${id}` });
  it("charges a request for every tier it went through and keeps people apart", () => {
    render(<ModelCascade tiers={tiers} items={[item("1", "s"), item("2", "s"), item("3", "l"), item("4", "p"), item("5", "gone")]} />);
    // Small saw 4 of 4, Large 2 of 4, Ana 1 of 4
    expect(screen.getByText("Model cost per 1,000 requests").nextElementSibling!.textContent).toBe("$6.00plus $250.00 for people");
    expect(screen.getByText("If Large took everything").nextElementSibling!.textContent).toBe("$10.0040% saved");
    // 100, 100, 2100, 62100
    expect(screen.getByText("Median time to an answer").nextElementSibling!.textContent).toBe("1.1 s");
    expect(screen.getByRole("status").textContent).toBe("Request 4: settled by Ana");
  });
  it("shows shares that add up to 100", () => {
    render(<ModelCascade tiers={tiers} items={[item("1", "s"), item("2", "l"), item("3", "p")]} />);
    expect(sumOf(screen.getAllByText(/^\d+%$/).map((n) => n.textContent!))).toBe(100);
  });
  it("renders with nothing to show", () => {
    render(<><ModelCascade tiers={[]} items={[]} /><ModelCascade tiers={tiers} items={[]} window={0} /></>);
    expect(screen.getAllByText("0%")).toHaveLength(3);
  });
});

describe("ModelRouter", () => {
  const models = [{ id: "a", name: "Big", p95: 2, cost: 0.01 }, { id: "b", name: "Mid", p95: 1, cost: 0.004 }, { id: "c", name: "Tiny", p95: 0.5, cost: 0.001 }];
  const strategies = [{ id: "one", label: "Even", shares: { a: 1, b: 1, c: 1 } }, { id: "two", label: "Cheap", shares: { c: 5 } }];
  it("scales shares to 100 and prices the split", async () => {
    render(<ModelRouter models={models} strategies={strategies} />);
    expect(sumOf(screen.getAllByText(/^\d+%$/).map((n) => n.textContent!))).toBe(100);
    expect(screen.getByText("$0.0050")).toBeTruthy();
    screen.getByRole("radio", { name: "Even" }).focus();
    await userEvent.keyboard("{ArrowRight}");
    expect(document.activeElement).toBe(screen.getByRole("radio", { name: "Cheap", checked: true }));
    expect(screen.getByText("80% less than live")).toBeTruthy();
  });
  it("deploys the edited policy, keeps it on failure and counts the version up", async () => {
    const onDeploy = vi.fn().mockRejectedValueOnce(new Error("no")).mockResolvedValue(undefined);
    render(<ModelRouter models={models} strategies={strategies} version={3} live={{ strategy: "one", fallback: { enabled: true, from: "a", to: "b" } }} onDeploy={onDeploy} />);
    fireEvent.click(screen.getByRole("button", { name: "Deploy" }));
    expect(onDeploy).not.toHaveBeenCalled();
    await userEvent.selectOptions(screen.getByRole("combobox", { name: "If this model fails" }), "b");
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Deploy v4" })); });
    expect(screen.getByRole("status").textContent).toContain("Deploy failed");
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Deploy v4" })); });
    expect(onDeploy).toHaveBeenLastCalledWith({ strategy: "one", fallback: { enabled: true, from: "b", to: "a" } });
    expect(screen.getByRole("status").textContent).toBe("Policy v4 live");
  });
  it("moves focus to Deploy on revert", async () => {
    render(<ModelRouter models={models} strategies={strategies} />);
    await userEvent.click(screen.getByRole("radio", { name: "Cheap" }));
    await userEvent.click(screen.getByRole("button", { name: "Revert" }));
    expect(screen.getByRole("radio", { name: "Even" }).getAttribute("aria-checked")).toBe("true");
    expect(document.activeElement?.textContent).toBe("Deploy");
  });
  it("renders with nothing to show", () => {
    render(<><ModelRouter models={[]} strategies={[]} /><ModelRouter models={models.slice(0, 1)} strategies={[]} live={{ strategy: "x", fallback: { enabled: true, from: "q", to: "q" } }} /></>);
    expect(screen.getByText("No models to route to yet.")).toBeTruthy();
    expect(screen.getByText("100%")).toBeTruthy();
  });
});

describe("FallbackChain", () => {
  it("adds up time and cost, and counts the live attempt", () => {
    render(<FallbackChain now={10_000} attempts={[
      { id: "a", model: "A", status: "failed", duration: 2000, cost: 0.2, reason: "Rate limited" },
      { id: "b", model: "B", status: "trying", startedAt: 7000 },
      { id: "c", model: "C", status: "waiting" },
    ]} />);
    expect(screen.getByRole("status").textContent).toBe("Attempt 2 of 3");
    expect(screen.getByText("5.0s")).toBeTruthy();
    expect(screen.getByText("$0.20")).toBeTruthy();
  });
  it("offers Retry only when every model failed, and opens the reason", async () => {
    const onRetry = vi.fn();
    const a = { id: "a", model: "A", status: "failed" as const, note: "Over its limit" };
    const { rerender } = render(<FallbackChain attempts={[a, { id: "b", model: "B", status: "waiting" }]} onRetry={onRetry} />);
    expect(screen.queryByRole("button", { name: "Retry" })).toBeNull();
    rerender(<FallbackChain attempts={[a]} onRetry={onRetry} />);
    await userEvent.click(screen.getByRole("button", { name: "Retry" }));
    expect(onRetry).toHaveBeenCalledOnce();
    await userEvent.click(within(screen.getByRole("list")).getByRole("button"));
    expect(screen.getByText("Over its limit")).toBeTruthy();
    await userEvent.keyboard("{Escape}");
    expect(screen.queryByText("Over its limit")).toBeNull();
  });
  it("renders with nothing to show", () => {
    render(<FallbackChain attempts={[]} />);
    expect(screen.getByText("No models in this route.")).toBeTruthy();
  });
});

describe("JudgeBracket", () => {
  const four: Contender[] = ["a", "b", "c", "d"].map((id) => ({ id, name: `Answer ${id}`, output: `Text ${id}` }));
  it("moves winners on, ignores impossible verdicts and picks the champion", async () => {
    const onPick = vi.fn();
    const { rerender } = render(<JudgeBracket contenders={four} verdicts={{ "0:0": { winner: "b" }, "1:0": { winner: "b" } }} onPick={onPick} />);
    expect(screen.getByRole("status").textContent).toBe("1 of 3 decided");
    rerender(<JudgeBracket contenders={four} verdicts={{ "0:0": { winner: "b" }, "0:1": { winner: "c" }, "1:0": { winner: "c", scores: [6, 9], reason: "Clearer" } }} onPick={onPick} />);
    expect(screen.getByRole("status").textContent).toBe("Answer c wins");
    expect(screen.getByText("Clearer")).toBeTruthy();
    await userEvent.click(screen.getByRole("button", { name: "Use the winner" }));
    expect(onPick).toHaveBeenCalledExactlyOnceWith(four[2]);
  });
  it("walks the bracket with arrows and closes with Escape", async () => {
    render(<JudgeBracket contenders={four} judging="0:1" />);
    const first = screen.getByRole("button", { name: /Semi-finals, match 1/ });
    await userEvent.click(first);
    expect(screen.getByText("Text a")).toBeTruthy();
    await userEvent.keyboard("{ArrowDown}{ArrowRight}");
    expect(document.activeElement).toBe(screen.getByRole("button", { name: /Final, match 1/ }));
    await userEvent.keyboard("{ArrowLeft}{Escape}");
    expect(document.activeElement).toBe(first);
    expect(screen.getByText("Text c")).toBeTruthy();
  });
  it("gives spare places a bye", () => {
    render(<JudgeBracket contenders={four.slice(0, 3)} verdicts={{ "0:0": { winner: "a" }, "1:0": { winner: "c" } }} />);
    expect(screen.getByRole("status").textContent).toBe("Answer c wins");
  });
  it("renders with nothing to show", () => {
    render(<><JudgeBracket contenders={[]} /><JudgeBracket contenders={four.slice(0, 1)} judging="9:9" /></>);
    expect(screen.getByText("Nothing to judge yet")).toBeTruthy();
  });
});

describe("ParallelAttempts", () => {
  const attempts: Attempt[] = [
    { id: "a", name: "A", approach: "one", status: "done", score: 70, cost: 0.2 },
    { id: "b", name: "B", approach: "two", status: "done", score: 90, cost: 0.3 },
    { id: "c", name: "C", approach: "three", status: "running", progress: 7 },
    { id: "d", name: "D", approach: "four", status: "failed", score: 99 },
  ];
  it("uses the best finished attempt until another is picked", async () => {
    const onPick = vi.fn();
    render(<ParallelAttempts attempts={attempts} onPick={onPick} />);
    expect(screen.getByRole("button", { name: "In use, B, two" })).toBeTruthy();
    expect(screen.getByText("$0.50")).toBeTruthy();
    expect(screen.getByText("100%")).toBeTruthy();
    await userEvent.click(screen.getByRole("button", { name: "Use this one, A, one" }));
    expect(onPick).toHaveBeenCalledExactlyOnceWith(attempts[0]);
    expect(screen.getByRole("button", { pressed: true }).textContent).toContain("A, one");
  });
  it("leaves a controlled pick alone", async () => {
    render(<ParallelAttempts attempts={attempts} picked={null} />);
    await userEvent.click(screen.getByRole("button", { name: /B, two/ }));
    expect(screen.queryByRole("button", { pressed: true })).toBeNull();
  });
  it("renders with nothing to show", () => {
    render(<ParallelAttempts attempts={[]} />);
    expect(screen.getByRole("status").textContent).toBe("No attempts yet");
  });
});

describe("ExperimentCard", () => {
  const metrics = [{ id: "rate", label: "Rate", format: (n: number) => `${n}%` }, { id: "cost", label: "Cost", lowerIsBetter: true }];
  const variants = [
    { id: "a", key: "A", name: "Old", control: true, visitors: 10, values: { rate: 4, cost: 2 } },
    { id: "b", key: "B", name: "New", visitors: 10, values: { rate: 5, cost: 3 } },
  ];
  it("measures against the control and respects lower is better", async () => {
    const onMetricChange = vi.fn();
    render(<ExperimentCard title="T" metrics={metrics} variants={variants} defaultOpen onMetricChange={onMetricChange} />);
    expect(screen.getByRole("button", { name: /B leads, \+25\.0%/ })).toBeTruthy();
    screen.getByRole("radio", { name: "Rate" }).focus();
    await userEvent.keyboard("{ArrowRight}");
    expect(onMetricChange).toHaveBeenCalledExactlyOnceWith("cost");
    expect(screen.getByRole("button", { name: /A leads/ })).toBeTruthy();
    expect(screen.getByText("+50.0%").closest<HTMLElement>("[data-good]")!.dataset.good).toBe("false");
  });
  it("claims nothing without visitors or a baseline", () => {
    const { rerender } = render(<ExperimentCard title="T" metrics={metrics} variants={variants.map((v) => ({ ...v, visitors: 0 }))} defaultOpen />);
    expect(screen.getByRole("button", { name: /Not enough data yet/ })).toBeTruthy();
    expect(screen.getAllByText("No data")).toHaveLength(2);
    rerender(<ExperimentCard title="T" metrics={metrics} variants={[{ ...variants[0], values: { rate: 0 } }, variants[1]]} defaultOpen />);
    expect(screen.getByText("No comparison")).toBeTruthy();
  });
  it("picks a winner, takes it back, and closes with Escape", async () => {
    const onWinnerChange = vi.fn();
    const onClick = vi.fn();
    render(<ExperimentCard title="T" metrics={metrics} variants={variants} defaultOpen onWinnerChange={onWinnerChange} action={{ label: (v) => `Ship ${v.key}`, onClick }} />);
    await userEvent.click(screen.getByRole("radio", { name: /New/ }));
    await userEvent.click(screen.getByRole("button", { name: "Ship B" }));
    expect(onClick).toHaveBeenCalledExactlyOnceWith(variants[1]);
    await userEvent.click(screen.getByRole("radio", { name: /New/ }));
    expect(onWinnerChange.mock.calls).toEqual([["b"], [null]]);
    await userEvent.keyboard("{Escape}");
    expect(document.activeElement?.getAttribute("aria-expanded")).toBe("false");
  });
  it("renders with nothing to show", () => {
    render(<ExperimentCard title="T" metrics={[]} variants={[]} defaultOpen />);
    expect(screen.getByText(/Variants show up here/)).toBeTruthy();
  });
});

describe("InferenceTrace", () => {
  const model = { name: "Llama" };
  it("runs open steps up to now and keeps later ones waiting", () => {
    const steps = [{ id: "a", label: "Load", start: 0, end: 800 }, { id: "a", label: "Twice", start: 0 }, { id: "b", label: "Decode", start: 800 }, { id: "c", label: "Stream", start: 9000 }];
    render(<InferenceTrace model={model} steps={steps} now={2300} firstToken={1000} speed={40} tokens={52} />);
    expect(screen.getAllByRole("listitem").map((n) => n.textContent)).toEqual(["Load800 ms", "Decode1.5 s, still running", "StreamWaiting"]);
    expect(screen.getByText("Time to first token").nextElementSibling!.textContent).toBe("1 s");
    expect(screen.getByRole("status").textContent).toBe("Generating");
  });
  it("renders with nothing to show and with broken times", () => {
    render(<><InferenceTrace model={model} steps={[]} /><InferenceTrace model={model} steps={[{ id: "x", label: "X", start: 50, end: 10 }, { id: "y", label: "Y", start: NaN, end: 5 }]} span={0} speed={0} /></>);
    expect(screen.getAllByRole("status").map((n) => n.textContent)).toEqual(["Waiting", "Done"]);
    expect(screen.getAllByRole("listitem").map((n) => n.textContent)).toEqual(["X0 ms", "Y5 ms"]);
  });
});

describe("ModelFit", () => {
  const machine = { name: "Mac", total: 36, free: 20 };
  it("says what fits at each quantization, preferring real sizes", async () => {
    const onQuantChange = vi.fn();
    render(<ModelFit machine={machine} models={[{ id: "a", name: "A", params: 24 }, { id: "b", name: "B", params: 8, sizes: { q4: 19 } }]} onQuantChange={onQuantChange} />);
    // 24 x 4 / 8 + 0.6
    expect(screen.getByText("12.6 GB")).toBeTruthy();
    expect(screen.getByText("Tight")).toBeTruthy();
    expect(screen.getByRole("status").textContent).toBe("2 of 2 models fit at Q4");
    screen.getByRole("radio", { name: "Q4" }).focus();
    await userEvent.keyboard("{End}");
    expect(onQuantChange).toHaveBeenCalledExactlyOnceWith("f16");
    expect(screen.getByRole("status").textContent).toBe("1 of 2 models fit at F16");
    expect(screen.getByText(/28\.6 GB short/)).toBeTruthy();
  });
  it("renders with nothing to show", () => {
    render(<><ModelFit machine={{ name: "", total: 0, free: NaN }} models={[{ id: "a", name: "A", params: NaN }]} quants={[]} /><ModelFit machine={machine} models={[]} /></>);
    expect(screen.getByText(/Won't fit/)).toBeTruthy();
  });
});

describe("ModelPull", () => {
  const model = { name: "Qwen" };
  it("weighs layers by size and never rounds up to 100%", () => {
    render(<ModelPull model={model} phase="pulling" speed={480e6} eta={8} layers={[{ id: "w", label: "Weights", size: 2.4e9, done: 2.399e9 }, { id: "t", label: "Tokenizer", size: 1000, done: 5000 }]} />);
    expect(screen.getByText("99%")).toBeTruthy();
    expect(screen.getByText("480 MB/s")).toBeTruthy();
    expect(screen.getByText("8s left")).toBeTruthy();
    expect(screen.getByText("1 KB")).toBeTruthy();
  });
  it("offers Run when ready and Retry when failed", async () => {
    const onRun = vi.fn();
    const onRetry = vi.fn();
    const { rerender } = render(<ModelPull model={model} phase="ready" layers={[]} onRun={onRun} onRetry={onRetry} />);
    await userEvent.click(screen.getByRole("button", { name: "Run" }));
    rerender(<ModelPull model={model} phase="failed" error="Disk is full" layers={[]} onRun={onRun} onRetry={onRetry} />);
    await userEvent.click(screen.getByRole("button", { name: "Retry" }));
    expect([onRun, onRetry].map((f) => f.mock.calls.length)).toEqual([1, 1]);
    expect(screen.getByText("Disk is full")).toBeTruthy();
    expect(document.querySelector("[aria-current=step]")!.textContent).toBe("Download, failed");
  });
  it("renders with nothing to show", () => {
    render(<ModelPull model={model} phase="pulling" layers={[]} />);
    expect(screen.getByText("0%")).toBeTruthy();
  });
});

describe("SelfReviewLoop", () => {
  const round = (id: string, score?: number) => ({ id, draft: `draft ${id}`, critique: `critique ${id}`, score });
  it("says where the loop stands", () => {
    const { rerender } = render(<SelfReviewLoop rounds={[round("1", 60), { ...round("2"), phase: "reviewing" }]} />);
    const status = () => screen.getByRole("status").textContent;
    expect(status()).toBe("Round 2 of 5, reviewing");
    expect(screen.queryByText("critique 2")).toBeNull();
    rerender(<SelfReviewLoop rounds={[round("1", 60), round("2", 85)]} />);
    expect(status()).toBe("Passed in 2 rounds");
    rerender(<SelfReviewLoop rounds={[round("1", 60), round("2", 55)]} maxRounds={2} />);
    expect(status()).toBe("Stopped after 2 rounds, not passed");
    expect(screen.getByText("−5")).toBeTruthy();
  });
  it("renders with nothing to show", () => {
    render(<><SelfReviewLoop rounds={[]} /><SelfReviewLoop rounds={[round("1")]} maxRounds={NaN} threshold={NaN} /></>);
    expect(screen.getByText("No score", { selector: ".ami-srl__score" })).toBeTruthy();
  });
});

describe("AgentConsensus", () => {
  const agents = ["a", "b", "c", "d"].map((id) => ({ id, name: `Agent ${id}` }));
  const options = [{ id: "x", label: "Left" }, { id: "y", label: "Right" }];
  const cast = (...picks: (string | undefined)[]) => picks.map((option, i) => ({ agent: agents[i].id, option, reason: "because" }));
  const status = () => screen.getByRole("status").textContent;
  it("needs more than the quorum, and shows only who disagrees", () => {
    const { rerender } = render(<AgentConsensus agents={agents} options={options} votes={cast("x", "x", "y", undefined)} round={2} />);
    expect(status()).toBe("Round 2, 3 of 4 answered");
    rerender(<AgentConsensus agents={agents} options={options} votes={cast("x", "x", "y", "y")} quorum={0.2} />);
    expect(status()).toBe("No consensus");
    rerender(<AgentConsensus agents={agents} options={options} votes={cast("x", "x", "y", "x")} />);
    expect(status()).toBe("3 of 4 agree");
    expect(screen.getAllByText(/because/).map((n) => n.textContent)).toEqual(["Agent c prefers Right: because"]);
    rerender(<AgentConsensus agents={agents} options={options} votes={cast("x", "x", "y", "x")} quorum={1} />);
    expect(status()).toBe("No consensus");
  });
  it("renders with nothing to show and ignores unknown votes", () => {
    render(<><AgentConsensus agents={[]} options={[]} votes={[]} /><AgentConsensus agents={agents.slice(0, 1)} options={options} votes={[{ agent: "zz", option: "x" }, { agent: "a", option: "gone" }]} /></>);
    expect(screen.getByText("0 of 1 answered")).toBeTruthy();
  });
});

describe("RateLimitPlanner", () => {
  const two: PlannedRun[] = [{ id: "a", name: "Alpha", at: 600, peak: 80_000 }, { id: "b", name: "Beta", at: 600, peak: 80_000 }];
  const bar = (name: string) => screen.getByRole("slider", { name: `${name}, start` });
  it("moves a run with the keyboard and stops at the ends of the day", async () => {
    const onRunsChange = vi.fn();
    render(<RateLimitPlanner defaultRuns={two} limit={120_000} onRunsChange={onRunsChange} />);
    bar("Alpha").focus();
    await userEvent.keyboard("{ArrowRight}");
    expect(onRunsChange).toHaveBeenLastCalledWith([{ ...two[0], at: 615 }, two[1]]);
    await userEvent.keyboard("{Shift>}{ArrowLeft}{/Shift}");
    expect(bar("Alpha").getAttribute("aria-valuetext")).toContain("09:15");
    await userEvent.keyboard("{Home}{ArrowLeft}");
    expect(bar("Alpha").getAttribute("aria-valuetext")).toContain("06:00");
    await userEvent.keyboard("{End}{ArrowRight}");
    // 24 h less 30 min to the peak and 45 min to half of it
    expect(bar("Alpha").getAttribute("aria-valuetext")).toContain("04:45");
  });
  it("drags by the width of the lane, in quarter hours", () => {
    render(<RateLimitPlanner defaultRuns={two} limit={120_000} />);
    const el = bar("Beta");
    Object.defineProperty(el.parentElement!, "clientWidth", { value: 1440 });
    fireEvent.pointerDown(el, { clientX: 100, button: 0 });
    fireEvent.pointerMove(el, { clientX: 162 });
    expect(el.getAttribute("aria-valuetext")).toContain("11:00");
    fireEvent.pointerUp(el);
    fireEvent.pointerMove(el, { clientX: 400 });
    expect(el.getAttribute("aria-valuetext")).toContain("11:00");
  });
  it("spreads runs out under the limit but leaves started ones alone", async () => {
    const onRunsChange = vi.fn();
    render(<RateLimitPlanner defaultRuns={[...two, { id: "c", name: "Early", at: 420, peak: 10_000 }]} limit={120_000} now={480} onRunsChange={onRunsChange} />);
    expect(screen.getByText(/^Over the limit for/)).toBeTruthy();
    await userEvent.click(screen.getByRole("button", { name: "Spread out" }));
    expect(screen.queryByText(/^Over the limit for/)).toBeNull();
    const after = onRunsChange.mock.calls[0][0] as PlannedRun[];
    expect(after[2].at).toBe(420);
    expect(after.slice(0, 2).every((r) => r.at >= 480 || r.at < 360)).toBe(true);
    bar("Early").focus();
    await userEvent.keyboard("{ArrowRight}");
    expect(onRunsChange).toHaveBeenCalledOnce();
  });
  it("offers the nearest start that keeps the day under the limit", async () => {
    render(<RateLimitPlanner defaultRuns={two} limit={120_000} />);
    const before = bar("Alpha").getAttribute("aria-valuenow");
    await userEvent.click(screen.getByRole("button", { name: /^Move to/ }));
    expect(bar("Alpha").getAttribute("aria-valuenow")).not.toBe(before);
    expect(screen.getByText("Under the limit")).toBeTruthy();
    expect(screen.queryByRole("button", { name: /^Move to/ })).toBeNull();
    expect(screen.getByRole("button", { name: "Spread out" }).getAttribute("aria-disabled")).toBe("true");
  });
  it("keeps focus when a run is removed, and returns it when settings close", async () => {
    render(<RateLimitPlanner defaultRuns={two} limit={120_000} />);
    bar("Alpha").focus();
    await userEvent.keyboard("{Delete}");
    expect(document.activeElement).toBe(bar("Beta"));
    await userEvent.keyboard("{Enter}");
    expect(document.activeElement).toBe(screen.getByRole("textbox", { name: "Name" }));
    await userEvent.keyboard("{Escape}");
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Settings for Beta" }));
    await userEvent.click(screen.getByRole("button", { name: "Remove Beta" }));
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Add run" }));
  });
  it("renders with nothing to show and with broken numbers", () => {
    render(<><RateLimitPlanner limit={NaN} /><RateLimitPlanner limit={100} startHour={NaN} now={NaN} defaultRuns={[{ id: "x", name: "X", at: NaN, peak: -5, rise: 0, halfLife: NaN }]} actual={[NaN]} /></>);
    expect(screen.getByText("No limit set")).toBeTruthy();
    expect(screen.getByText("No runs planned for today.")).toBeTruthy();
  });
});
