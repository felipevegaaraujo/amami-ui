import { act, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { Breadcrumb, foldCrumbs } from "../components/breadcrumb";
import { ContextMenu } from "../components/context-menu";
import { AlertDialog, Dialog } from "../components/dialog";
import { DropdownMenu, type DropdownMenuItem } from "../components/dropdown-menu";
import { FilterMenu } from "../components/filter-menu";
import { HoverCard } from "../components/hover-card";
import { Pagination, pageSlots } from "../components/pagination";
import { Popover } from "../components/popover";
import { ProfileMenu } from "../components/profile-menu";
import { fitPanes, movePanes, ResizableHandle, ResizablePanel, ResizablePanelGroup } from "../components/resizable";
import { ScrollArea, thumbAt } from "../components/scroll-area";
import { Separator } from "../components/separator";
import { Tooltip } from "../components/tooltip";

describe("Dialog", () => {
  it("opens from its trigger, focuses the first field, closes on Escape and gives the focus back", async () => {
    const user = userEvent.setup();
    const onOpenChange = vi.fn();
    render(<Dialog title="Edit" trigger={<button>Open</button>} onOpenChange={onOpenChange}><input aria-label="Name" /></Dialog>);
    await user.click(screen.getByText("Open"));
    expect(screen.getByRole("dialog", { name: "Edit" })).toBeTruthy();
    expect(document.activeElement).toBe(screen.getByLabelText("Name"));
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.activeElement).toBe(screen.getByText("Open"));
    expect(onOpenChange.mock.calls).toEqual([[true], [false]]);
    expect(document.documentElement.dataset.amiLock).toBeUndefined();
  });
  it("closes only the inner of two on Escape", async () => {
    const user = userEvent.setup();
    render(<Dialog title="Outer" defaultOpen><Dialog title="Inner" trigger={<button>More</button>}>Text</Dialog></Dialog>);
    await user.click(screen.getByText("More"));
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog", { name: "Inner" })).toBeNull();
    expect(screen.getByRole("dialog", { name: "Outer" })).toBeTruthy();
  });
  it("AlertDialog starts on the safe button, stays open while busy and after a failure", async () => {
    const user = userEvent.setup();
    let fail = (_: Error) => {};
    const onConfirm = vi.fn(() => new Promise((_, no) => { fail = no; }));
    render(<AlertDialog title="Delete it?" confirmLabel="Delete" trigger={<button>Ask</button>} onConfirm={onConfirm} />);
    await user.click(screen.getByText("Ask"));
    expect(document.activeElement).toBe(screen.getByText("Cancel"));
    await user.click(screen.getByText("Delete"));
    await user.keyboard("{Escape}");
    expect(screen.getByText("Delete").getAttribute("aria-busy")).toBe("true");
    await act(async () => fail(new Error("offline")));
    expect(screen.getByRole("alert").textContent).toContain("Try again");
    await user.click(screen.getByText("Cancel"));
    expect(screen.queryByRole("alertdialog")).toBeNull();
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });
});

describe("Popover", () => {
  const Demo = ({ onClose = () => {} }: { onClose?: () => void }) => {
    const [open, setOpen] = useState(false);
    return (
      <>
        <span><button onClick={() => setOpen(!open)}>Trigger</button><Popover open={open} onClose={() => { onClose(); setOpen(false); }} title="Invite"><input aria-label="Email" /></Popover></span>
        <button>Elsewhere</button>
      </>
    );
  };
  it("moves the focus in, and back out on Escape", async () => {
    const user = userEvent.setup();
    render(<Demo />);
    await user.click(screen.getByText("Trigger"));
    expect(document.activeElement).toBe(screen.getByLabelText("Email"));
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.activeElement).toBe(screen.getByText("Trigger"));
  });
  it("closes once on a press outside, and toggles from its own trigger", async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    render(<Demo onClose={onClose} />);
    await user.click(screen.getByText("Trigger"));
    await user.click(screen.getByText("Trigger"));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(onClose).not.toHaveBeenCalled();
    await user.click(screen.getByText("Trigger"));
    await user.click(screen.getByText("Elsewhere"));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(document.activeElement).toBe(screen.getByText("Elsewhere"));
  });
});

const menu = (items: DropdownMenuItem[], props = {}) => render(<DropdownMenu items={items} trigger={({ triggerProps }) => <button {...triggerProps}>Menu</button>} {...props} />);

describe("DropdownMenu", () => {
  it("walks past disabled items, wraps, and jumps by letter", async () => {
    const user = userEvent.setup();
    menu([{ label: "Alpha" }, { label: "Beta", disabled: true }, { label: "Gamma" }, { label: "Delta" }, { label: "Dune" }]);
    screen.getByText("Menu").focus();
    await user.keyboard("{Enter}");
    expect(document.activeElement).toBe(screen.getByRole("menuitem", { name: "Alpha" }));
    await user.keyboard("{ArrowDown}");
    expect(document.activeElement).toBe(screen.getByRole("menuitem", { name: "Gamma" }));
    await user.keyboard("{ArrowUp}{ArrowUp}");
    expect(document.activeElement).toBe(screen.getByRole("menuitem", { name: "Dune" }));
    await user.keyboard("d");
    expect(document.activeElement).toBe(screen.getByRole("menuitem", { name: "Delta" }));
  });
  it("picks from a submenu and gives the focus back", async () => {
    const user = userEvent.setup();
    const onSelect = vi.fn();
    menu([{ label: "Move to", submenu: [{ label: "Inbox" }, { label: "Archive", checked: true, onSelect }] }]);
    screen.getByText("Menu").focus();
    await user.keyboard("{ArrowDown}{ArrowRight}");
    expect(document.activeElement).toBe(screen.getByRole("menuitemradio", { name: "Archive" }));
    await user.keyboard("{ArrowLeft}");
    expect(document.activeElement).toBe(screen.getByRole("menuitem", { name: "Move to" }));
    await user.keyboard("{ArrowRight}{Enter}");
    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("menu")).toBeNull();
    expect(document.activeElement).toBe(screen.getByText("Menu"));
  });
  it("stays open for keepOpen, ignores disabled items, and shows the empty text", async () => {
    const user = userEvent.setup();
    const onSelect = vi.fn();
    const { unmount } = menu([{ label: "Cost", type: "checkbox", checked: true, keepOpen: true, onSelect }, { label: "Off", disabled: true, onSelect }]);
    await user.click(screen.getByText("Menu"));
    await user.click(screen.getByRole("menuitemcheckbox"));
    await user.click(screen.getByText("Off"));
    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("menu")).toBeTruthy();
    unmount();
    menu([], { defaultOpen: true });
    expect(screen.getByRole("menu").textContent).toBe("Nothing here yet");
  });
});

describe("ContextMenu", () => {
  it("builds its items for what was pressed, and leaves fields and empty lists to the browser", () => {
    const onOpenChange = vi.fn();
    render(
      <ContextMenu items={(t) => (t.dataset.file ? [{ label: `Delete ${t.dataset.file}` }] : [])} onOpenChange={onOpenChange}>
        <div data-testid="area"><button data-file="a.md">a.md</button><input aria-label="Field" data-file="x" /></div>
      </ContextMenu>,
    );
    expect(fireEvent.contextMenu(screen.getByTestId("area"))).toBe(true);
    expect(fireEvent.contextMenu(screen.getByLabelText("Field"))).toBe(true);
    expect(screen.queryByRole("menu")).toBeNull();
    expect(fireEvent.contextMenu(screen.getByText("a.md"))).toBe(false);
    expect(screen.getByRole("menuitem", { name: "Delete a.md" })).toBeTruthy();
    expect(onOpenChange).toHaveBeenCalledWith(true, screen.getByText("a.md"));
  });
  it("opens with Shift F10 on the first item and returns the focus", async () => {
    const user = userEvent.setup();
    render(<ContextMenu items={[{ label: "Copy" }]}><button>Row</button></ContextMenu>);
    screen.getByText("Row").focus();
    await user.keyboard("{Shift>}{F10}{/Shift}");
    expect(document.activeElement).toBe(screen.getByRole("menuitem", { name: "Copy" }));
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("menu")).toBeNull();
    expect(document.activeElement).toBe(screen.getByText("Row"));
  });
});

describe("HoverCard", () => {
  it("waits before it opens and closes, and never opens by touch or without content", () => {
    vi.useFakeTimers();
    try {
      const { rerender } = render(<HoverCard content="About Mira"><a href="#x">Mira</a></HoverCard>);
      const link = screen.getByText("Mira");
      fireEvent.pointerEnter(link, { pointerType: "touch" });
      act(() => { vi.advanceTimersByTime(1000); });
      expect(screen.queryByText("About Mira")).toBeNull();
      fireEvent.pointerEnter(link, { pointerType: "mouse" });
      act(() => { vi.advanceTimersByTime(599); });
      expect(screen.queryByText("About Mira")).toBeNull();
      act(() => { vi.advanceTimersByTime(1); });
      fireEvent.pointerLeave(link, { pointerType: "mouse" });
      act(() => { vi.advanceTimersByTime(200); });
      expect(screen.getByText("About Mira")).toBeTruthy();
      act(() => { vi.advanceTimersByTime(200); });
      expect(screen.queryByText("About Mira")).toBeNull();
      rerender(<HoverCard open content={null}><a href="#x">Mira</a></HoverCard>);
      expect(document.querySelector("[popover]")).toBeNull();
    } finally { vi.useRealTimers(); }
  });
});

describe("Tooltip", () => {
  // jsdom only counts a Tab as keyboard focus when it comes from a field
  const before = <input aria-label="Before" />;
  it("shows at once under keyboard focus, describes the trigger, keeps its handlers and goes on Escape", async () => {
    const user = userEvent.setup();
    const onFocus = vi.fn();
    render(<>{before}<Tooltip content="Runs from today" shortcut="⌘K"><button aria-describedby="more" onFocus={onFocus}>Runs</button></Tooltip></>);
    await user.tab();
    await user.tab();
    const tip = screen.getByRole("tooltip");
    expect(screen.getByText("Runs").getAttribute("aria-describedby")).toBe(`more ${tip.id}`);
    expect(onFocus).toHaveBeenCalledTimes(1);
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("tooltip")).toBeNull();
    expect(document.activeElement).toBe(screen.getByText("Runs"));
  });
  it("doesn't say the name twice, and renders the child alone without content", async () => {
    const user = userEvent.setup();
    const { rerender } = render(<>{before}<Tooltip content="Search"><button aria-label="Search" /></Tooltip></>);
    await user.tab();
    await user.tab();
    expect(screen.getByRole("tooltip")).toBeTruthy();
    expect(screen.getByRole("button").hasAttribute("aria-describedby")).toBe(false);
    rerender(<>{before}<Tooltip content=""><button aria-label="Search" /></Tooltip></>);
    expect(screen.queryByRole("tooltip")).toBeNull();
  });
});

describe("FilterMenu", () => {
  const groups = [
    { id: "stage", label: "Stage", options: [{ id: "new", label: "New" }, { id: "won", label: "Won" }] },
    { id: "size", label: "Size", chipPrefix: "Deal: ", options: [{ id: "s", label: "Small" }] },
  ];
  it("adds, removes by chip, and clears", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<FilterMenu groups={groups} defaultValue={{ size: ["s"] }} onChange={onChange} />);
    await user.click(screen.getByRole("checkbox", { name: "Won" }));
    expect(onChange).toHaveBeenLastCalledWith({ size: ["s"], stage: ["won"] });
    await user.click(screen.getByRole("button", { name: "Remove Deal: Small" }));
    expect(onChange).toHaveBeenLastCalledWith({ size: [], stage: ["won"] });
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Remove Won" }));
    await user.click(screen.getByText("Clear all"));
    expect(onChange).toHaveBeenLastCalledWith({});
  });
  it("walks open groups only and folds with the arrows", async () => {
    const user = userEvent.setup();
    render(<FilterMenu groups={groups} />);
    await user.tab();
    await user.keyboard("{ArrowDown}{ArrowDown}{ArrowDown}");
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Size" }));
    await user.keyboard("{Home}{ArrowDown}{ArrowLeft}");
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Stage" }));
    expect(document.activeElement!.getAttribute("aria-expanded")).toBe("false");
  });
  it("renders with nothing to filter", () => { render(<FilterMenu groups={[]} value={{ gone: ["x"] }} />); expect(screen.queryByText("Clear all")).toBeNull(); });
});

describe("ProfileMenu", () => {
  it("moves with the arrows, runs the action and keeps odd progress in range", async () => {
    const user = userEvent.setup();
    const onSelect = vi.fn();
    const { rerender } = render(<ProfileMenu name="Lena" items={[{ id: "a", label: "Settings" }, { id: "b", label: "Log out", onSelect }]} setup={{ done: 9, total: 5 }} />);
    expect(screen.getByRole("progressbar").getAttribute("aria-valuenow")).toBe("100");
    await user.tab();
    await user.keyboard("{ArrowUp}{Enter}");
    expect(onSelect).toHaveBeenCalledTimes(1);
    rerender(<ProfileMenu name="" items={[]} setup={{ done: 0, total: 0 }} />);
    expect(screen.queryByRole("progressbar")).toBeNull();
  });
});

describe("Breadcrumb", () => {
  it("folds the crumbs after the first and gets to them by keyboard", async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();
    render(<Breadcrumb maxItems={3} items={["A", "B", "C", "D", "E"].map((label) => ({ label, onClick: () => onClick(label) }))} />);
    expect(screen.getByText("E").closest("[aria-current]")!.getAttribute("aria-current")).toBe("page");
    screen.getByRole("button", { name: "Show 2 more crumbs" }).focus();
    await user.keyboard("{ArrowDown}{ArrowDown}{Enter}");
    expect(onClick).toHaveBeenCalledWith("C");
    expect(screen.queryByRole("menu")).toBeNull();
  });
  it("folds more when the row is narrow, but keeps the first and the last", () => {
    expect(foldCrumbs([90, 90, 90, 90], 600, 26, 4)).toBe(0);
    expect(foldCrumbs([90, 90, 90, 90], 330, 26, 4)).toBe(1);
    expect(foldCrumbs([90, 90, 90, 90], 40, 26, 4)).toBe(2);
    expect(foldCrumbs([90], 10, 26, 1)).toBe(0);
    render(<Breadcrumb items={[]} />);
  });
});

describe("Pagination", () => {
  it("always has the same number of slots", () => {
    expect(pageSlots(1, 52, 1)).toEqual([1, 2, 3, 4, 5, null, 52]);
    expect(pageSlots(5, 52, 1)).toEqual([1, null, 4, 5, 6, null, 52]);
    expect(pageSlots(51, 52, 1)).toEqual([1, null, 48, 49, 50, 51, 52]);
    for (let p = 1; p <= 52; p++) {
      const slots = pageSlots(p, 52, 2);
      expect(slots).toHaveLength(9);
      expect(slots).toContain(p);
    }
  });
  it("keeps the first row in view when the size changes, and stops at the ends", async () => {
    const user = userEvent.setup();
    const [onPageChange, onPageSizeChange] = [vi.fn(), vi.fn()];
    render(<Pagination page={6} total={140} pageSize={25} pageSizes={[25, 50]} onPageChange={onPageChange} onPageSizeChange={onPageSizeChange} />);
    expect(screen.getByRole("status").textContent).toBe("126–140 of 140");
    await user.click(screen.getByRole("button", { name: "Next page" }));
    expect(onPageChange).not.toHaveBeenCalled();
    await user.selectOptions(screen.getByLabelText("Rows per page"), "50");
    expect(onPageSizeChange).toHaveBeenCalledWith(50);
    expect(onPageChange).toHaveBeenCalledWith(3);
  });
  it("copes with no rows and a page out of range", () => {
    render(<Pagination page={9} total={0} onPageChange={() => {}} />);
    expect(screen.getByRole("status").textContent).toBe("0 of 0");
  });
});

describe("Resizable", () => {
  const rules = [{ min: 20, max: 50, fold: 0 }, { min: 40, max: 100 }];
  it("shares out sizes, keeps limits, and always adds up to 100", () => {
    expect(fitPanes([30, undefined, undefined], [{ min: 0, max: 100 }, { min: 0, max: 100 }, { min: 0, max: 100 }])).toEqual([30, 35, 35]);
    expect(fitPanes([10, 90], rules)).toEqual([20, 80]);
    expect(movePanes([30, 70], rules, 0, 40)).toEqual([50, 50]);
    expect(movePanes([30, 70], rules, 0, -15)).toEqual([20, 80]);
    expect(movePanes([30, 70], rules, 0, -25)).toEqual([0, 100]);
    expect(movePanes([30, 70], rules, 0, -100, true)).toEqual([20, 80]);
    expect(movePanes([0, 100], rules, 0, 5)).toEqual([0, 100]);
    expect(movePanes([0, 100], rules, 0, 12)).toEqual([20, 80]);
    expect(movePanes([], [], 0, 5)).toEqual([]);
  });
  it("moves by keyboard, folds with Enter and brings the pane back to its size", async () => {
    const user = userEvent.setup();
    const onLayout = vi.fn();
    render(
      <ResizablePanelGroup onLayout={onLayout}>
        <ResizablePanel defaultSize={30} minSize={20} maxSize={50} collapsible><button>In</button></ResizablePanel>
        <ResizableHandle aria-label="Resize list" />
        <ResizablePanel>Out</ResizablePanel>
      </ResizablePanelGroup>,
    );
    const handle = screen.getByRole("separator", { name: "Resize list" });
    expect(["aria-valuenow", "aria-valuemin", "aria-valuemax"].map((n) => handle.getAttribute(n))).toEqual(["30", "20", "50"]);
    handle.focus();
    await user.keyboard("{ArrowRight}");
    expect(onLayout).toHaveBeenLastCalledWith([35, 65]);
    await user.keyboard("{Enter}");
    expect(onLayout).toHaveBeenLastCalledWith([0, 100]);
    expect(screen.getByText("In").closest("[inert]")).not.toBeNull();
    await user.keyboard("{Enter}");
    expect(onLayout).toHaveBeenLastCalledWith([35, 65]);
  });
  it("renders empty", () => { render(<ResizablePanelGroup><ResizableHandle /></ResizablePanelGroup>); });
});

describe("ScrollArea", () => {
  it("works out the thumb", () => {
    expect(thumbAt(100, 400, 150, 100)).toEqual({ size: 25, at: 37.5 });
    expect(thumbAt(100, 100_000, 99_900, 100)).toEqual({ size: 24, at: 76 });
    expect(thumbAt(100, 80, 0, 100)).toEqual({ size: 0, at: 0 });
  });
  it("is no tab stop until it overflows, and passes the viewport and its scrolling on", () => {
    const onScroll = vi.fn();
    const ref = { current: null as HTMLDivElement | null };
    render(<ScrollArea aria-label="Log" viewportRef={ref} onScroll={onScroll} />);
    expect(ref.current!.hasAttribute("tabindex")).toBe(false);
    fireEvent.scroll(ref.current!);
    expect(onScroll).toHaveBeenCalledTimes(1);
  });
});

describe("Separator", () => {
  it("is only a line by default, and a named separator when asked", () => {
    const { container, rerender } = render(<Separator />);
    expect(within(container).queryByRole("separator")).toBeNull();
    rerender(<Separator decorative={false} label="Earlier" />);
    expect(screen.getByRole("separator", { name: "Earlier" })).toBeTruthy();
    rerender(<Separator label="or" />);
    expect(screen.getByText("or")).toBeTruthy();
  });
});
