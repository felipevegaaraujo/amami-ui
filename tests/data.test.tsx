import { act, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { BillingSchedule, billingTotals } from "../components/billing-schedule";
import { BreakdownChart } from "../components/breakdown-chart";
import { addDays, addMonths, Calendar, placeParts, startOfWeek, type CalendarEvent } from "../components/calendar";
import { CompactBreakdown } from "../components/compact-breakdown";
import { DataTable, parseNumber, parseTsv, toTsv } from "../components/data-table";
import { KpiChart } from "../components/kpi-chart";
import { MeteringChart } from "../components/metering-chart";
import { ModelUsage, type UsageCompany } from "../components/model-usage";
import { StatCard } from "../components/stat-card";
import { TokenForecast } from "../components/token-forecast";
import { TrendChart } from "../components/trend-chart";
import { UsageMeter } from "../components/usage-meter";

const tip = (root: ParentNode) => root.querySelector(".ami-tip")?.textContent;

describe("TrendChart", () => {
  const labels = ["Mon", "Tue", "Wed"];
  it("reads points by key, says them, and closes on Escape", async () => {
    const onIndexChange = vi.fn();
    const { container } = render(<TrendChart label="Spend" labels={labels} series={[{ label: "Now", values: [1, null, 3] }, { label: "Before", values: [2, 2, 2], previous: true }]} onIndexChange={onIndexChange} />);
    await userEvent.tab();
    expect(onIndexChange).toHaveBeenLastCalledWith(2);
    await userEvent.keyboard("{ArrowLeft}");
    expect(container.querySelector("[aria-live]")?.textContent).toBe("Tue: Now No data, Before 2");
    await userEvent.keyboard("{Home}");
    expect(tip(container)).toBe("MonNow1Before2");
    await userEvent.keyboard("{Escape}");
    expect(onIndexChange).toHaveBeenLastCalledWith(null);
    expect(tip(container)).toBeUndefined();
  });
  it("breaks the line at a gap and keeps bars on the zero line", () => {
    const { container, rerender } = render(<TrendChart labels={["a", "b", "c", "d"]} series={[{ label: "x", values: [1, 2, null, 4] }]} />);
    expect(container.querySelector("path")!.getAttribute("d")!.match(/M/g)).toHaveLength(2);
    rerender(<TrendChart variant="bar" labels={["a", "b"]} series={[{ label: "x", values: [10, -10] }]} />);
    const [up, down] = [...container.querySelectorAll<HTMLElement>(".ami-trend__slot i")];
    expect([up.style.top, up.style.height, down.style.top, down.style.height]).toEqual(["0%", "50%", "50%", "50%"]);
  });
  it("draws nothing but the empty text for no data, zeros and broken numbers", () => {
    render(<><TrendChart labels={[]} series={[]} /><TrendChart labels={["a"]} series={[{ label: "x", values: [0] }]} /><TrendChart variant="bar" labels={["a"]} series={[{ label: "x", values: [NaN] }]} /></>);
    expect(screen.getAllByText("No data yet")).toHaveLength(3);
  });
});

describe("KpiChart", () => {
  it("signs the change and follows the pointer", () => {
    const { container } = render(<KpiChart title="Revenue" value="$9k" delta={-7900} format={(n) => `$${n / 1000}k`} labels={["a", "b", "c"]} series={[{ label: "Web", values: [1000, 2000, 3000] }]} />);
    expect(screen.getByText("−$7.9k")).toBeTruthy();
    const plot = screen.getByRole("group", { name: /Revenue/ });
    plot.getBoundingClientRect = () => ({ left: 0, width: 100 }) as DOMRect;
    fireEvent.pointerMove(plot, { clientX: 60 });
    expect(tip(container)).toBe("bWeb$2k");
    fireEvent.pointerLeave(plot);
    expect(tip(container)).toBeUndefined();
  });
  it("renders with no data", () => {
    render(<KpiChart title="Revenue" value="$0" labels={[]} series={[]} />);
    expect(screen.getByText("No data yet")).toBeTruthy();
  });
});

describe("MeteringChart", () => {
  it("folds small parts and keeps the shares at 100", async () => {
    const { container } = render(<MeteringChart title="Calls" live breakdownLimit={2} data={[{ label: "Mon", value: null }, { label: "Tue", value: 9, breakdown: [1, 1, 1, 1, 1, 1, NaN, -4].map((value, i) => ({ label: `p${i}`, value })) }]} />);
    await userEvent.tab();
    const said = container.querySelector("[aria-live]")!.textContent!;
    expect(said).toMatch(/^Tue: 9 so far\. Other \d+%|^Tue: 9 so far\. p0 \d+%, p1 \d+%, Other \d+%$/);
    expect([...said.matchAll(/(\d+)%/g)].reduce((n, m) => n + +m[1], 0)).toBe(100);
    await userEvent.keyboard("{ArrowLeft}");
    expect(tip(container)).toContain("No data");
  });
  it("renders with no data", () => {
    render(<MeteringChart title="Calls" live data={[]} />);
    expect(screen.getByText("No usage yet")).toBeTruthy();
  });
});

describe("StatCard", () => {
  it("names the card with its value and change, and colours by what is good", async () => {
    const onClick = vi.fn();
    const { container } = render(<StatCard label="Errors" value={1284} change={16.5} changeLabel="vs last week" lowerIsBetter onClick={onClick} action={<button type="button">Menu</button>} />);
    await userEvent.click(screen.getByRole("button", { name: "Errors, 1,284, up 16.5% vs last week" }));
    expect(onClick).toHaveBeenCalledOnce();
    await userEvent.click(screen.getByRole("button", { name: "Menu" }));
    expect(onClick).toHaveBeenCalledOnce();
    expect(container.querySelector("[data-good]")!.getAttribute("data-good")).toBe("false");
  });
  it("holds broken and loading values", () => {
    render(<><StatCard label="A" value={NaN} change={NaN} /><StatCard label="B" value={5} loading /></>);
    expect(screen.getByText("No data")).toBeTruthy();
    expect(screen.getByRole("group", { name: "B" }).getAttribute("aria-busy")).toBe("true");
    expect(screen.queryByText("5")).toBeNull();
  });
});

describe("BreakdownChart", () => {
  const records = [
    { team: "A", state: "Open", points: 5 }, { team: "A", state: "Done", points: 3 }, { team: "B", state: "Open", points: NaN }, { team: "B", state: "Lost", points: 2 }, { state: "Open", points: 1 },
  ];
  const props = {
    records, dimensions: [{ key: "team", label: "Team", values: ["A", "B"] }, { key: "state", label: "State", values: ["Open", "Done"] }],
    measures: [{ key: "n", label: "Tasks", unit: "tasks" }, { key: "p", label: "Points", unit: "points", field: "points" }],
  };
  const lastRow = () => within(screen.getAllByRole("row").at(-1)!).getAllByRole("cell").map((c) => c.textContent);
  it("counts every record, even ones with values nobody listed", async () => {
    render(<BreakdownChart {...props} />);
    expect(screen.getByRole("button", { name: /^Not set\s*, 1\s*tasks$/ })).toBeTruthy();
    expect(lastRow()).toEqual(["3", "1", "1", "5"]);
    await userEvent.selectOptions(screen.getByLabelText("Measure"), "p");
    expect(lastRow()).toEqual(["6", "3", "2", "11"]);
    await userEvent.click(screen.getByRole("button", { name: "Open", pressed: true }));
    expect(lastRow()).toEqual(["3", "2", "5"]);
  });
  it("swaps the pickers when both would show the same thing", async () => {
    render(<BreakdownChart {...props} />);
    await userEvent.selectOptions(screen.getByLabelText("Bars"), "state");
    expect((screen.getByLabelText("Split by") as HTMLSelectElement).value).toBe("team");
    await userEvent.selectOptions(screen.getByLabelText("Split by"), "none");
    expect(lastRow()).toEqual(["5"]);
  });
  it("renders with no data", () => {
    render(<><BreakdownChart records={[]} dimensions={[]} measures={[]} /><BreakdownChart {...props} records={[]} /></>);
    expect(screen.getAllByText(/Bars appear here/)).toHaveLength(2);
  });
});

describe("CompactBreakdown", () => {
  it("ranks the parts, keeps their colours and moves the period by key", async () => {
    const onPeriodChange = vi.fn();
    const periods = [{ id: "a", label: "7d" }, { id: "b", label: "30d" }];
    const { rerender } = render(<CompactBreakdown periods={periods} onPeriodChange={onPeriodChange} items={[{ label: "X", value: 3 }, { label: "Y", value: 1 }, { label: "Z", value: NaN }]} />);
    const rows = () => within(screen.getByRole("list")).getAllByRole("listitem").map((r) => [r.textContent, r.querySelector("i")!.style.background]);
    expect(rows()).toEqual([["X375%", "var(--c1)"], ["Y125%", "var(--c2)"], ["Z00%", "var(--c3)"]]);
    rerender(<CompactBreakdown periods={periods} onPeriodChange={onPeriodChange} items={[{ label: "Y", value: 9 }, { label: "X", value: 1 }]} />);
    expect(rows()).toEqual([["Y990%", "var(--c2)"], ["X110%", "var(--c1)"]]);
    act(() => screen.getByRole("radio", { name: "7d" }).focus());
    await userEvent.keyboard("{ArrowLeft}");
    expect(onPeriodChange).toHaveBeenCalledExactlyOnceWith("b");
    expect(document.activeElement).toBe(screen.getByRole("radio", { name: "30d", checked: true }));
  });
  it("renders with no data", () => {
    render(<CompactBreakdown items={[]} />);
    expect(screen.getByText(/Nothing to show/)).toBeTruthy();
  });
});

describe("ModelUsage", () => {
  const companies: UsageCompany[] = [
    { id: "a", name: "Acme", models: [{ id: "a1", name: "Big", usage: { tokens: 300, cost: 1 }, tasks: { code: { tokens: 300 } } }, { id: "a2", name: "Small", usage: { tokens: 100, cost: 9 }, tasks: { odd: { tokens: 100 } } }] },
    { id: "b", name: "Bolt", models: [{ id: "b1", name: "Only", usage: { tokens: -5 } }] },
  ];
  it("walks the bars by key and shows that company's tasks", async () => {
    const { container } = render(<ModelUsage companies={companies} previous={{ tokens: 200 }} />);
    expect(screen.getByText("+100% since last week")).toBeTruthy();
    act(() => screen.getByRole("button", { name: "Acme, 400 tokens" }).focus());
    expect(tip(container)).toBe("AcmeBig300, 75%Small100, 25%");
    await userEvent.keyboard("{ArrowRight}");
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Bolt, 0 tokens" }));
    expect(screen.getByText("No tasks recorded for Bolt.")).toBeTruthy();
    await userEvent.keyboard("{Escape}");
    expect(screen.getByRole("list", { name: /What it went into/ }).textContent).toBe("Code300odd100");
  });
  it("renders with no data", () => {
    render(<ModelUsage companies={[]} />);
    expect(screen.getByText("No usage in this period")).toBeTruthy();
  });
});

describe("TokenForecast", () => {
  const points = [{ label: "W1", value: 100 }, { label: "W2", value: 200 }, { label: "W3", forecast: 300, low: 280, high: 330 }];
  it("reads the range of a week to come, twice as wide for possible", async () => {
    const { container } = render(<TokenForecast title="Tokens" points={points} events={[{ at: 0, label: "Agent added" }, { at: 9, label: "Nowhere" }]} />);
    await userEvent.tab();
    expect(container.querySelector("[aria-live]")!.textContent).toBe("W3: Forecast 300, Likely 280 to 330, Possible 260 to 360");
    await userEvent.keyboard("{ArrowLeft}");
    expect(container.querySelector("[aria-live]")!.textContent).toBe("W2: This week 200");
    expect(screen.getByText("+50%")).toBeTruthy();
  });
  it("renders with no data", () => {
    render(<TokenForecast title="Tokens" points={[]} />);
    expect(screen.getByText(/Usage appears here/)).toBeTruthy();
  });
});

describe("UsageMeter", () => {
  it("changes what the button says and reports near and at the limit", async () => {
    const onUpgrade = vi.fn();
    const props = { total: 100, onUpgrade };
    const { rerender } = render(<UsageMeter {...props} used={[{ label: "Chat", value: 79 }]} />);
    await userEvent.click(screen.getByRole("button", { name: "Upgrade" }));
    rerender(<UsageMeter {...props} used={[{ label: "Chat", value: 50 }, { label: "API", value: 35 }]} />);
    expect(screen.getByRole("status").textContent).toBe("15 credits left");
    await userEvent.click(screen.getByRole("button", { name: "Add credits" }));
    rerender(<UsageMeter {...props} used={[{ label: "Chat", value: 130 }]} />);
    expect(screen.getByRole("meter").getAttribute("aria-valuetext")).toBe("130 of 100 credits");
    await userEvent.click(screen.getByRole("button", { name: "Add credits" }));
    expect(onUpgrade.mock.calls).toEqual([["ok"], ["warn"], ["limit"]]);
  });
  it("counts calendar days to the reset", () => {
    vi.useFakeTimers({ now: new Date(2026, 9, 24, 23, 30) });
    render(<UsageMeter total={1} used={[]} resetAt="2026-10-26" />);
    expect(screen.getByText("Resets in 2 days")).toBeTruthy();
    vi.useRealTimers();
  });
  it("renders with no data, a zero plan and no limits", () => {
    render(<UsageMeter total={0} used={[]} limits={[{ label: "Seats", used: 2, total: 0 }, { label: "Projects", used: 3 }]} daily={[{ label: "a", value: null }]} resetAt="nonsense" />);
    expect(screen.getByText("3, no limit")).toBeTruthy();
  });
});

describe("DataTable", () => {
  const columns = [{ key: "name", label: "Name", type: "title" as const }, { key: "seats", label: "Seats", type: "number" as const }, { key: "note", label: "Note" }];
  const rows = [{ id: "a", name: "Ada", seats: 10, note: "x" }, { id: "b", name: "Bo", seats: 9, note: "" }, { id: "c", name: "Cy", seats: null, note: "z" }];
  const cell = (r: number, c: number) => document.querySelector<HTMLElement>(`[data-cell="${r}:${c}"]`)!;
  const texts = () => [...document.querySelectorAll("tbody tr")].map((r) => [...r.querySelectorAll("td + td")].map((c) => c.textContent));
  const press = (key: string, more = {}) => fireEvent.keyDown(document.activeElement!, { key, ...more });
  const clip = (kind: "copy" | "cut" | "paste", text = "") => {
    const data = new Map([["text/plain", text]]);
    fireEvent[kind](document.activeElement!, { clipboardData: { getData: (t: string) => data.get(t) ?? "", setData: (t: string, v: string) => data.set(t, v) } });
    return data.get("text/plain");
  };
  const setup = (more = {}) => {
    const onRowsChange = vi.fn();
    render(<DataTable title="Stack" columns={columns} rows={rows} onRowsChange={onRowsChange} {...more} />);
    act(() => cell(0, 0).focus());
    return onRowsChange;
  };

  it("round-trips spreadsheet text and reads numbers people type", () => {
    const cells = [["a\tb", 'say "hi"', '"quoted"'], ["two\nlines", "", "end"]];
    expect(parseTsv(toTsv(cells))).toEqual(cells);
    expect(parseTsv("a\tb\r\nc\t\r\n")).toEqual([["a", "b"], ["c", ""]]);
    expect(parseTsv('"loose" end\tb')).toEqual([['"loose" end', "b"]]);
    expect(["1,234.5", "$20", "−4", "(12)", "15%", " ", "1,23", "abc", "1-2"].map(parseNumber)).toEqual([1234.5, 20, -4, -12, 15, null, undefined, undefined, undefined]);
  });
  it("moves and grows the selection by key", () => {
    setup();
    press("ArrowRight"); press("ArrowDown");
    expect(document.activeElement).toBe(cell(1, 1));
    press("ArrowDown", { shiftKey: true }); press("ArrowRight", { shiftKey: true });
    expect(document.activeElement).toBe(cell(2, 2));
    expect(document.querySelectorAll('[aria-selected="true"]')).toHaveLength(4);
    press("ArrowUp", { shiftKey: true, metaKey: true });
    expect(document.querySelectorAll('[aria-selected="true"]')).toHaveLength(4);
    press("Escape");
    expect(document.activeElement).toBe(cell(1, 1));
    press("Tab"); // After Escape, Tab is left to the browser
    expect(document.activeElement).toBe(cell(1, 1));
    press("ArrowLeft"); press("ArrowLeft");
    expect(document.activeElement).toBe(screen.getByRole("checkbox", { name: "Tick Bo" }));
    press("a", { ctrlKey: true });
    expect(document.querySelectorAll('[aria-selected="true"]')).toHaveLength(9);
  });
  it("edits by typing, saves on Enter, cancels on Escape, and undoes and redoes", async () => {
    const onRowsChange = setup();
    await userEvent.keyboard("Eve{Enter}");
    expect(onRowsChange).toHaveBeenCalledOnce();
    expect(document.activeElement).toBe(cell(1, 0));
    await userEvent.keyboard("{Enter}nope{Escape}");
    expect(texts().map((r) => r[0])).toEqual(["Eve", "Bo", "Cy"]);
    await userEvent.keyboard("{F2}by{Enter}");
    expect(texts()[1][0]).toBe("by");
    press("z", { metaKey: true }); press("z", { metaKey: true });
    expect(texts().map((r) => r[0])).toEqual(["Ada", "Bo", "Cy"]);
    expect(document.activeElement).toBe(cell(0, 0));
    press("z", { metaKey: true, shiftKey: true });
    expect(texts()[0][0]).toBe("Eve");
    expect(onRowsChange).toHaveBeenCalledTimes(5);
  });
  it("keeps a number when the new text is not one, and says so", async () => {
    const onRowsChange = setup();
    press("ArrowRight");
    await userEvent.keyboard("lots{Enter}");
    expect(texts()[0][1]).toBe("10");
    expect(screen.getByRole("status").textContent).toMatch(/“lots” is not a number/);
    expect(onRowsChange).not.toHaveBeenCalled();
    press("ArrowUp");
    await userEvent.keyboard("-12345{Enter}");
    expect(texts()[0][1]).toBe("−12,345");
  });
  it("copies, cuts, fills and pastes past the last row as one undo step", () => {
    const onRowsChange = setup();
    press("ArrowDown", { shiftKey: true }); press("ArrowRight", { shiftKey: true });
    expect(clip("copy")).toBe("Ada\t10\nBo\t9");
    press("Escape"); press("ArrowDown"); press("ArrowDown");
    clip("paste", "Di\t1,000\nEd\tmany\n");
    expect(texts()).toEqual([["Ada", "10", "x"], ["Bo", "9", ""], ["Di", "1,000", "z"], ["Ed", "", ""]]);
    expect(onRowsChange).toHaveBeenCalledOnce();
    press("z", { ctrlKey: true });
    expect(texts()).toHaveLength(3);
    press("Home", { ctrlKey: true }); press("ArrowDown", { shiftKey: true, ctrlKey: true });
    clip("paste", "Same");
    expect(texts().map((r) => r[0])).toEqual(["Same", "Same", "Same"]);
    expect(clip("cut")).toBe("Same\nSame\nSame");
    expect(texts().map((r) => r[0])).toEqual(["", "", ""]);
  });
  it("sorts numbers as numbers with blanks last, and edits the row that is shown", async () => {
    const onRowsChange = setup();
    await userEvent.click(screen.getByRole("button", { name: "Seats" }));
    expect(texts().map((r) => r[0])).toEqual(["Bo", "Ada", "Cy"]);
    expect(screen.getByRole("columnheader", { name: "Seats" }).getAttribute("aria-sort")).toBe("ascending");
    act(() => cell(0, 0).focus());
    await userEvent.keyboard("Zed{Enter}");
    expect(onRowsChange.mock.calls[0][0].map((r: { name: string }) => r.name)).toEqual(["Ada", "Zed", "Cy"]);
  });
  it("deletes ticked rows, brings them back, and reports the ticks", async () => {
    const onSelectionChange = vi.fn();
    const onRowsChange = setup({ onSelectionChange });
    await userEvent.click(screen.getByRole("checkbox", { name: "Tick Bo" }));
    expect((screen.getByRole("checkbox", { name: "Tick every row" }) as HTMLInputElement).indeterminate).toBe(true);
    await userEvent.click(screen.getByRole("button", { name: "Delete row" }));
    expect(onRowsChange.mock.lastCall![0].map((r: { id: string }) => r.id)).toEqual(["a", "c"]);
    expect(onSelectionChange.mock.calls).toEqual([[["b"]], [[]]]);
    expect(document.activeElement?.closest("tbody")).toBeTruthy();
    await userEvent.click(screen.getByRole("button", { name: "Undo" }));
    expect(texts()).toHaveLength(3);
  });
  it("only copies when it can't be edited, and never links to a script", () => {
    const onRowsChange = setup({ editable: false, columns: [{ key: "name", label: "Name", type: "link" }], rows: [{ id: "a", name: "javascript:alert(1)" }, { id: "b", name: "example.com/x" }] });
    press("Delete"); press("q"); clip("paste", "no");
    expect(clip("copy")).toBe("javascript:alert(1)");
    expect(onRowsChange).not.toHaveBeenCalled();
    expect([...document.querySelectorAll("td a")].map((a) => a.getAttribute("href"))).toEqual(["https://example.com/x"]);
  });
  it("renders with no data and can start from nothing", async () => {
    render(<><DataTable title="None" columns={[]} rows={[]} /><DataTable title="Empty" columns={columns} rows={[]} /></>);
    await userEvent.click(within(screen.getByRole("region", { name: "Empty" })).getByRole("button", { name: "Add row" }));
    expect(document.activeElement).toBe(cell(0, 0));
  });
});

describe("Calendar", () => {
  const event = (id: string, start: string, end: string, more = {}): CalendarEvent => ({ id, title: id, start, end, ...more });
  it("does date maths over month ends, leap days, clock changes and week starts", () => {
    expect([addMonths("2026-01-31", 1), addMonths("2024-01-31", 1), addMonths("2026-03-31", -1), addMonths("2026-12-31", 2), addMonths("2024-02-29", 12)]).toEqual(["2026-02-28", "2024-02-29", "2026-02-28", "2027-02-28", "2025-02-28"]);
    // Every day of a year is followed by a different one, including both clock changes
    let day = "2026-01-01";
    for (let i = 0; i < 365; i++) day = addDays(day, 1);
    expect(day).toBe("2027-01-01");
    expect([startOfWeek("2026-03-01", 1), startOfWeek("2026-03-01", 0), startOfWeek("2026-02-28", 6)]).toEqual(["2026-02-23", "2026-03-01", "2026-02-28"]);
  });
  it("keeps the 31st while stepping through shorter months", async () => {
    const onDateChange = vi.fn();
    render(<Calendar events={[]} today="2026-01-31" view="month" onDateChange={onDateChange} />);
    const next = screen.getByRole("button", { name: "Next month" });
    await userEvent.click(next); await userEvent.click(next);
    await userEvent.click(screen.getByRole("button", { name: "Today" }));
    expect(onDateChange.mock.calls.flat()).toEqual(["2026-02-28", "2026-03-31", "2026-01-31"]);
  });
  it("puts overlapping meetings side by side and frees the lane after", () => {
    const part = (from: number, to: number) => ({ event: event(`${from}`, "", ""), start: from, end: to, from, to });
    const placed = placeParts([part(540, 600), part(570, 660), part(600, 630), part(660, 700), part(720, 720), part(725, 760)]);
    expect(placed.map((p) => [p.from, p.lane, p.lanes])).toEqual([[540, 0, 2], [570, 1, 2], [600, 0, 2], [660, 0, 1], [720, 0, 2], [725, 1, 2]]);
  });
  it("shows a meeting on every day it covers, but not one that ends at midnight", () => {
    render(<Calendar view="month" today="2026-02-04" events={[event("Trip", "2026-02-10T20:00", "2026-02-12T09:00"), event("Late", "2026-02-20T22:00", "2026-02-21T00:00"), event("Broken", "soon", "later")]} />);
    const label = (d: number) => screen.getByRole("button", { name: new RegExp(`February ${d}, 2026`) }).getAttribute("aria-label")!.split(", ").pop();
    expect([9, 10, 11, 12, 13, 20, 21].map(label)).toEqual(["no meetings", "1 meeting", "1 meeting", "1 meeting", "no meetings", "1 meeting", "no meetings"]);
  });
  it("walks days by key across a month end and opens one", async () => {
    render(<Calendar events={[]} today="2026-02-27" view="month" />);
    act(() => screen.getByRole("button", { name: /Friday, February 27/ }).focus());
    await userEvent.keyboard("{ArrowDown}");
    expect(document.activeElement!.getAttribute("aria-label")).toMatch(/^Friday, March 6, 2026/);
    await userEvent.keyboard("{Home}");
    expect(document.activeElement!.getAttribute("aria-label")).toMatch(/^Monday, March 2/);
  });
  it("opens a clicked meeting's day with its details, keeps focus on it, and lists those outside the hours", async () => {
    render(<Calendar today="2026-02-04T10:00" days={5} events={[event("Crit", "2026-02-05T14:00", "2026-02-05T15:00", { people: [{ name: "Lena Brooks" }], link: { href: "https://meet.example.com" } }), event("Dinner", "2026-02-05T20:00", "2026-02-05T22:00")]} />);
    expect(screen.getByRole("heading", { name: "February 2 to 6, 2026" })).toBeTruthy();
    expect(screen.getByRole("button", { name: /20:00 Dinner/ })).toBeTruthy();
    await userEvent.click(screen.getByRole("button", { name: /^Crit/ }));
    expect(screen.getByRole("heading", { name: "Thursday, February 5, 2026" })).toBeTruthy();
    expect(document.activeElement?.textContent).toContain("Crit");
    expect(within(screen.getByRole("complementary")).getByText("Lena Brooks")).toBeTruthy();
  });
  it("renders with no data in every view", () => {
    render(<>{(["day", "week", "month", "year"] as const).map((v) => <Calendar key={v} events={[]} view={v} date="nonsense" today="2026-02-04" />)}</>);
    expect(screen.getByText("No meetings on this day.")).toBeTruthy();
  });
});

describe("BillingSchedule", () => {
  it("bills on month ends, spreads the discount to the cent and tops up to the minimum", () => {
    const base = { phase: "", start: "2026-01-31", duration: 4 };
    const plan = billingTotals({ ...base, lines: [{ kind: "product", name: "a", repeat: "month", price: 9.99 }, { kind: "discount", percent: 33 }] });
    expect(plan.end).toBe("2026-05-30");
    expect(plan.invoices.map((i) => i.day)).toEqual(["2026-01-31", "2026-02-28", "2026-03-31", "2026-04-30"]);
    expect(plan.total).toBe(3996 - 1319);
    expect(plan.invoices.reduce((n, i) => n + i.amount, 0)).toBe(plan.total);
    const late = billingTotals({ ...base, lines: [{ kind: "product", name: "a", repeat: "quarter", price: 100, billed: "end" }, { kind: "minimum", amount: 500 }] });
    expect(late.invoices).toEqual([{ day: "2026-04-29", amount: 10000 }, { day: "2026-05-30", amount: 40000 }]);
  });
  it("reports every change and keeps the focus on the lines", async () => {
    const onChange = vi.fn();
    render(<BillingSchedule onChange={onChange} />);
    expect(screen.getByRole("status").textContent).toBe("$13,300");
    const price = screen.getByRole("textbox", { name: "Platform licence, price" });
    await userEvent.clear(price);
    await userEvent.type(price, "1000");
    expect(screen.getByRole("status").textContent).toBe("$14,500");
    await userEvent.selectOptions(screen.getByRole("combobox", { name: "Runs for" }), "6");
    await userEvent.selectOptions(screen.getByRole("combobox", { name: "Add product" }), "2");
    expect(document.activeElement).toBe(screen.getByRole("textbox", { name: "Support, price" }));
    expect(onChange.mock.lastCall![0]).toMatchObject({ start: "2026-01-01", duration: 6, lines: [{ name: "Set-up" }, { price: 1000 }, { name: "Support", repeat: "quarter" }] });
    await userEvent.click(screen.getByRole("button", { name: "Remove Support" }));
    expect(document.activeElement).toBe(price);
    fireEvent.change(screen.getByLabelText("Starts"), { target: { value: "" } });
    expect(onChange.mock.lastCall![0].start).toBe("2026-01-01");
  });
  it("renders with no data", () => {
    render(<BillingSchedule defaultLines={[]} catalog={[]} defaultStart="nonsense" />);
    expect(screen.getByText(/Nothing is billed yet/)).toBeTruthy();
  });
});

it("offers the tags in use while a tag cell is edited, and takes one with the arrow keys", async () => {
  render(<DataTable title="Stalls" columns={[{ key: "name", label: "Name", type: "title" }, { key: "kind", label: "Kind", type: "tag", options: ["Food", "Print"] }]} rows={[{ id: "a", name: "Oak", kind: "Food" }]} />);
  await userEvent.dblClick(screen.getByText("Food"));
  const box = screen.getByRole("combobox");
  expect(screen.getAllByRole("option", { hidden: true }).map((o) => o.textContent)).toEqual(["Food", "Print"]);
  await userEvent.keyboard("{ArrowDown}{ArrowDown}");
  expect(document.getElementById(box.getAttribute("aria-activedescendant")!)!.textContent).toBe("Print");
  await userEvent.keyboard("{Enter}");
  expect(screen.queryAllByRole("option", { hidden: true })).toHaveLength(0);
  expect(screen.getByText("Print")).toBeTruthy();
  expect(screen.queryByText("Food")).toBeNull();
});
