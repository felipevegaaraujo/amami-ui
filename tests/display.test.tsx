import { act, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createRef } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Avatar, AvatarGroup } from "../components/avatar";
import { Badge } from "../components/badge";
import { Card, CardContent, CardFooter, CardHeader } from "../components/card";
import { ChangeSummary } from "../components/change-summary";
import { CodeBlock } from "../components/code-block";
import { EmptyState } from "../components/empty-state";
import { Kbd } from "../components/kbd";
import { ProgressTracker } from "../components/progress-tracker";
import { Loading, Skeleton } from "../components/skeleton";
import { SmartRecommendation } from "../components/smart-recommendation";
import { Spinner } from "../components/spinner";
import { TipsPanel } from "../components/tips-panel";
import { TreeView, type TreeNode } from "../components/tree-view";

afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

describe("Card", () => {
  it("passes element, ref and native props through", () => {
    const ref = createRef<HTMLDivElement>();
    render(<ul><Card as="li" ref={ref} id="a" selected><CardHeader title="Plan" titleAs="h2" /></Card></ul>);
    expect(ref.current?.tagName).toBe("LI");
    expect(ref.current?.id).toBe("a");
    expect(screen.getByRole("heading", { level: 2, name: "Plan" })).toBeTruthy();
  });
  it("renders empty", () => { render(<Card><CardHeader /><CardContent /><CardFooter /></Card>); });
});

describe("Avatar", () => {
  it.each([["Christopher Montgomery III", "CM"], ["(Dr) Ana de Souza, Jr.", "DS"], ["👩🏽‍🚀 Mission", "👩🏽‍🚀"], ["Åsa", "Å"]])("shortens %s", (name, short) => {
    render(<Avatar name={name} status="away" />);
    expect(screen.getByRole("img", { name: `${name}, away` }).textContent).toContain(short);
  });
  it("falls back to initials when the picture fails, and tries a new one", () => {
    const { container, rerender } = render(<Avatar name="Jo Li" src="/a.png" />);
    fireEvent.error(container.querySelector("img")!);
    expect(container.querySelector("img")).toBeNull();
    expect(screen.getByText("JL")).toBeTruthy();
    rerender(<Avatar name="Jo Li" src="/b.png" />);
    expect(container.querySelector("img")?.getAttribute("src")).toBe("/b.png");
  });
  it("counts the rest of a group, also from a total", () => {
    const people = ["A", "B", "C", "D", "E"].map((n) => <Avatar key={n} name={n} />);
    const { rerender } = render(<AvatarGroup max={3}>{people}</AvatarGroup>);
    expect(screen.getByRole("img", { name: "2 more" })).toBeTruthy();
    rerender(<AvatarGroup max={3} total={240}>{people}</AvatarGroup>);
    expect(screen.getByRole("img", { name: "237 more" }).textContent).toBe("+99+");
    rerender(<AvatarGroup total={NaN}>{[]}</AvatarGroup>);
    expect(screen.queryByRole("img")).toBeNull();
  });
  it("is hidden without a name", () => { const { container } = render(<Avatar />); expect(container.querySelector(".ami-avatar")?.getAttribute("aria-hidden")).toBe("true"); });
});

describe("Badge", () => {
  it("caps and cleans counts, and renders nothing without content", () => {
    const { container, rerender } = render(<Badge count={128} />);
    expect(container.textContent).toBe("99+");
    rerender(<Badge count={-4} />);
    expect(container.textContent).toBe("0");
    rerender(<Badge count={NaN} />);
    expect(container.innerHTML).toBe("");
    rerender(<Badge />);
    expect(container.innerHTML).toBe("");
  });
});

describe("Kbd", () => {
  it("draws and says the keys of the platform", () => {
    const { container, rerender } = render(<Kbd keys={["mod", "shift", "a"]} platform="mac" />);
    expect(container.querySelector(".ami-sr")?.textContent).toBe("Command Shift A");
    expect([...container.querySelectorAll("[aria-hidden]")].map((n) => n.textContent)).toEqual(["⌘", "⇧", "A"]);
    rerender(<Kbd keys={["mod", "."]} platform="other" />);
    expect(container.querySelector(".ami-sr")?.textContent).toBe("Control Period");
    rerender(<Kbd keys="constructor" platform="other" />);
    expect(container.querySelector(".ami-sr")?.textContent).toBe("constructor");
    rerender(<Kbd keys={[]} />);
    expect(container.innerHTML).toBe("");
  });
});

describe("CodeBlock", () => {
  it.each(["ts", "json", "bash", "python", "cobol", "constructor"])("keeps every character in %s", (language) => {
    const code = "# a 'b\nconst x = `${1}\n  /* y`; \"z\\\"\n\n''' é 🙂 *\\";
    const { container } = render(<CodeBlock language={language} code={`${code}\n`} showLineNumbers />);
    expect(container.querySelector("code")?.textContent).toBe(`${code}\n`);
    expect(container.querySelectorAll(".ami-code__line")).toHaveLength(5);
  });
  it("copies the exact code and says so for a moment", async () => {
    vi.useFakeTimers();
    const writeText = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal("navigator", { clipboard: { writeText } });
    const onCopy = vi.fn();
    render(<CodeBlock code={"a\n"} onCopy={onCopy} />);
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Copy code" })); });
    expect(writeText).toHaveBeenCalledWith("a\n");
    expect(onCopy).toHaveBeenCalledWith("a\n");
    expect(screen.getByRole("button", { name: "Copied" })).toBeTruthy();
    act(() => { vi.advanceTimersByTime(1500); });
    expect(screen.getByRole("button", { name: "Copy code" })).toBeTruthy();
  });
  it("says when copying failed, and renders empty code", async () => {
    vi.stubGlobal("navigator", {});
    const onCopy = vi.fn();
    render(<CodeBlock code="" onCopy={onCopy} highlightLines={[0, 9]} />);
    await act(async () => { fireEvent.click(screen.getByRole("button")); });
    expect(screen.getByRole("status").textContent).toBe("Couldn't copy");
    expect(onCopy).not.toHaveBeenCalled();
  });
});

describe("Skeleton, Spinner, EmptyState", () => {
  it("says once what loads and hides the shapes", () => {
    render(<Loading label="Loading runs"><Skeleton /><Skeleton line width="40%" /></Loading>);
    expect(screen.getByRole("status").textContent).toBe("Loading runs");
    expect(screen.getByRole("status").getAttribute("aria-busy")).toBe("true");
    expect(document.querySelectorAll(".ami-skel[aria-hidden=true]")).toHaveLength(2);
  });
  it("announces a spinner only with a label", () => {
    const { container, rerender } = render(<Spinner />);
    expect(container.querySelector("svg")?.getAttribute("aria-hidden")).toBe("true");
    rerender(<Spinner label="Checking domain" className="x" />);
    expect(screen.getByRole("status", { name: "Checking domain" })).toBeTruthy();
  });
  it("leaves the icon out for null and passes a ref", () => {
    const ref = createRef<HTMLDivElement>();
    render(<EmptyState title="" icon={null} ref={ref} role="status" />);
    expect(ref.current?.querySelector("svg")).toBeNull();
    expect(screen.getByRole("status")).toBe(ref.current);
  });
});

describe("ProgressTracker", () => {
  const steps = [{ id: "a", label: "One", done: true }, { id: "b", label: "Two" }, { id: "c", label: "Three" }];
  it("ticks by keyboard, reports every step and follows new props", async () => {
    const onChange = vi.fn();
    const { rerender } = render(<ProgressTracker steps={steps} onChange={onChange} />);
    screen.getByRole("checkbox", { name: "Two" }).focus();
    await userEvent.keyboard(" ");
    expect(onChange.mock.lastCall![0].map((s: { done: boolean }) => s.done)).toEqual([true, true, false]);
    expect(screen.getByRole("progressbar").getAttribute("aria-valuetext")).toBe("2 of 3 done");
    rerender(<ProgressTracker steps={steps.map((s) => ({ ...s, done: true }))} />);
    expect(screen.getByRole("progressbar").getAttribute("aria-valuenow")).toBe("3");
  });
  it("plays by itself, starts over, and stops at a key press", () => {
    vi.useFakeTimers();
    const onChange = vi.fn();
    render(<ProgressTracker steps={steps} autoPlay interval={1000} onChange={onChange} />);
    const now = () => screen.getByRole("progressbar").getAttribute("aria-valuenow");
    const seen = [now()];
    for (let i = 0; i < 4; i++) { act(() => { vi.advanceTimersByTime(1000); }); seen.push(now()); }
    expect(seen).toEqual(["1", "2", "3", "1", "2"]);
    fireEvent.keyDown(screen.getByRole("checkbox", { name: "One" }), { key: "Tab" });
    act(() => { vi.advanceTimersByTime(5000); });
    expect(now()).toBe("2");
    expect(onChange).not.toHaveBeenCalled();
  });
  it("renders empty", () => { render(<ProgressTracker steps={[]} autoPlay />); expect(screen.getByRole("progressbar").getAttribute("aria-valuetext")).toBe("0 of 0 done"); });
});

describe("TreeView", () => {
  const items: TreeNode[] = [
    { id: "src", label: "src", children: [{ id: "app", label: "app.ts" }, { id: "old", label: "old.ts", disabled: true }, { id: "api", label: "api.ts", meta: "2 KB" }] },
    { id: "docs", label: "docs", children: [] },
    { id: "read", label: "README" },
  ];
  const name = () => document.activeElement?.getAttribute("data-id");
  it("walks, opens, closes and finds rows with the keyboard", async () => {
    const onExpandedChange = vi.fn();
    render(<TreeView aria-label="Files" items={items} onExpandedChange={onExpandedChange} />);
    await userEvent.tab();
    expect(name()).toBe("src");
    await userEvent.keyboard("{ArrowRight}");
    expect(onExpandedChange).toHaveBeenLastCalledWith(["src"]);
    await userEvent.keyboard("{ArrowRight}");
    expect(name()).toBe("app");
    await userEvent.keyboard("{ArrowDown}");
    expect(name()).toBe("api");
    await userEvent.keyboard("{ArrowLeft}");
    expect(name()).toBe("src");
    await userEvent.keyboard("{ArrowLeft}");
    expect(onExpandedChange).toHaveBeenLastCalledWith([]);
    await userEvent.keyboard("*");
    expect(onExpandedChange).toHaveBeenLastCalledWith(["src", "docs"]);
    await userEvent.keyboard("{End}");
    expect(name()).toBe("read");
    await userEvent.keyboard("ap");
    expect(name()).toBe("app");
  });
  it("selects with click, Enter and Space; only the first two open a folder; the chevron only opens", async () => {
    const onSelect = vi.fn();
    render(<TreeView aria-label="Files" items={items} onSelect={onSelect} />);
    const src = screen.getByRole("treeitem", { name: "src" });
    await userEvent.click(src.querySelector(".ami-files__turn")!);
    expect(src.getAttribute("aria-expanded")).toBe("true");
    expect(onSelect).not.toHaveBeenCalled();
    await userEvent.keyboard(" ");
    expect(onSelect).toHaveBeenLastCalledWith("src", items[0]);
    expect(src.getAttribute("aria-expanded")).toBe("true");
    await userEvent.keyboard("{Enter}");
    expect(src.getAttribute("aria-expanded")).toBe("false");
    await userEvent.click(screen.getByText("docs"));
    expect(onSelect).toHaveBeenLastCalledWith("docs", items[1]);
    expect(screen.getByText("Empty")).toBeTruthy();
  });
  it("moves focus up when a branch closes around it", () => {
    const { rerender } = render(<TreeView aria-label="Files" items={items} expanded={["src"]} />);
    act(() => screen.getByRole("treeitem", { name: "api.ts 2 KB" }).focus());
    rerender(<TreeView aria-label="Files" items={items} expanded={[]} />);
    expect(name()).toBe("src");
  });
  it("survives nothing and a node inside itself", () => {
    const loop: TreeNode = { id: "x", label: "x", children: [] };
    loop.children!.push(loop);
    render(<><TreeView aria-label="A" items={[]} /><TreeView aria-label="B" items={[loop]} defaultExpanded={["x", "gone"]} selected="nope" /></>);
    expect(screen.getAllByRole("treeitem")).toHaveLength(1);
  });
});

describe("TipsPanel", () => {
  const tips = [{ id: "a", title: "Search", action: "Try it" }, { id: "b", title: "Digest", action: "Turn on", doneLabel: "On" }];
  it("marks a taken tip, says so and moves focus on", async () => {
    const onAction = vi.fn();
    const onClose = vi.fn();
    render(<TipsPanel tips={[{ ...tips[0], onAction }, tips[1]]} onClose={onClose} />);
    await userEvent.click(screen.getByRole("button", { name: "Try it" }));
    expect(onAction).toHaveBeenCalledOnce();
    expect(screen.getByRole("status").textContent).toBe("Search: Done. 1 of 2 done.");
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Turn on" }));
    await userEvent.keyboard("{Enter}");
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Close" }));
  });
  it("keeps the tip open when its action fails", async () => {
    render(<TipsPanel tips={[{ ...tips[0], onAction: () => Promise.reject(new Error("no")) }]} />);
    await userEvent.click(screen.getByRole("button", { name: "Try it" }));
    expect(await screen.findByRole("alert")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Try it" })).toBeTruthy();
  });
  it("renders empty", () => { render(<TipsPanel tips={[]} />); });
});

describe("SmartRecommendation", () => {
  const options = [{ id: "a", label: "Fast", reason: "Quick.", signal: 3 }, { id: "b", label: "Full", reason: "Thorough.", signal: 1 }, { id: "c", label: "None", reason: "Skip.", signal: NaN }];
  it("switches to an alternative, accepts it and takes it back", async () => {
    const onAccept = vi.fn();
    const onUndo = vi.fn();
    render(<SmartRecommendation options={options} onAccept={onAccept} onUndo={onUndo} />);
    await userEvent.click(screen.getByRole("button", { name: "Alternatives" }));
    expect(document.activeElement?.getAttribute("aria-checked")).toBe("true");
    await userEvent.keyboard("{ArrowDown}{Enter}");
    expect(screen.queryByRole("menu")).toBeNull();
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Alternatives" }));
    expect(screen.getByRole("heading", { name: "Full" })).toBeTruthy();
    await userEvent.click(screen.getByRole("button", { name: "Accept" }));
    expect(onAccept).toHaveBeenCalledExactlyOnceWith(options[1]);
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Undo" }));
    await userEvent.click(screen.getByRole("button", { name: "Undo" }));
    expect(onUndo).toHaveBeenCalledExactlyOnceWith(options[1]);
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Accept" }));
  });
  it("closes the menu with Escape and outside", async () => {
    render(<SmartRecommendation options={options} />);
    const button = screen.getByRole("button", { name: "Alternatives" });
    await userEvent.click(button);
    await userEvent.keyboard("{Escape}");
    expect(screen.queryByRole("menu")).toBeNull();
    expect(document.activeElement).toBe(button);
    await userEvent.click(button);
    fireEvent.pointerDown(document.body);
    expect(screen.queryByRole("menu")).toBeNull();
  });
  it("renders empty", () => { render(<SmartRecommendation options={[]} />); expect(screen.queryByRole("button", { name: "Accept" })).toBeNull(); });
});

describe("ChangeSummary", () => {
  it("pairs each metric with its change and says good or bad", () => {
    render(<ChangeSummary period="This week" changes={[{ label: "Churn", change: "Down to 2%", tone: "good" }, { label: "Upkeep", change: "Upkeep is flat" }]} />);
    const rows = screen.getAllByRole("definition").map((d) => d.textContent);
    expect(rows).toEqual(["Down to 2%, better", "Upkeep is flat"]);
    expect(within(screen.getByRole("region", { name: "What's changed" })).getAllByRole("term")).toHaveLength(2);
  });
  it("renders empty", () => { render(<ChangeSummary changes={[]} />); });
});
