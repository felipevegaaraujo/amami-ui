import { act, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Combobox } from "../components/combobox";
import { DateRangePicker } from "../components/date-range-picker";
import { CommandMenu, type CommandGroup } from "../components/command-menu";
import { IntegrationPicker } from "../components/integration-picker";
import { ProjectCard } from "../components/project-card";
import { ScheduledRuns, planWeek, type ScheduledTask } from "../components/scheduled-runs";
import { Toaster, toast } from "../components/toaster";
import { SetupGuide } from "../components/setup-guide";
import { Dropzone, type UploadItem } from "../components/dropzone";
import { IntegrationSettings } from "../components/integration-settings";
import { PromptLibrary } from "../components/prompt-library";
import { StepperChoices, StepperField, StepperForm, StepperInput, StepperReview, StepperTags, type Step } from "../components/stepper-form";

afterEach(() => { vi.useRealTimers(); });

describe("Combobox", () => {
  const options = [{ value: "a", label: "Ana", group: "One" }, { value: "b", label: "Bo", group: "Two" }, { value: "c", label: "Cy", group: "One", keywords: ["third"] }];
  it("moves in the order shown, picks with Enter and removes on the second Backspace", async () => {
    const onChange = vi.fn();
    render(<Combobox label="People" options={options} defaultValue={["b"]} onChange={onChange} />);
    await userEvent.click(screen.getByRole("combobox"));
    // Groups put Cy right after Ana
    await userEvent.keyboard("{ArrowDown}{Enter}");
    expect(onChange).toHaveBeenLastCalledWith(["b", "c"], [options[1], options[2]]);
    await userEvent.keyboard("{Backspace}");
    expect(onChange).toHaveBeenCalledTimes(1);
    await userEvent.keyboard("{Backspace}");
    expect(onChange).toHaveBeenLastCalledWith(["b"], [options[1]]);
  });
  it("creates once, then knows the new option", async () => {
    const onChange = vi.fn();
    render(<Combobox label="Tags" options={options} creatable onChange={onChange} />);
    await userEvent.type(screen.getByRole("combobox"), "Dee{Enter}");
    expect(onChange).toHaveBeenLastCalledWith(["Dee"], [{ value: "Dee", label: "Dee" }]);
    await userEvent.type(screen.getByRole("combobox"), "dee");
    expect(screen.getAllByRole("option")).toHaveLength(1);
    expect(screen.getByRole("option").getAttribute("aria-selected")).toBe("true");
  });
  it("closes with Escape, then clears, and keeps to one value when single", async () => {
    const onChange = vi.fn();
    render(<Combobox options={options} multiple={false} defaultValue={["a"]} onChange={onChange} />);
    const input = screen.getByRole<HTMLInputElement>("combobox");
    await userEvent.type(input, "thi");
    await userEvent.keyboard("{Escape}");
    expect(screen.queryByRole("listbox")).toBeNull();
    expect(input.value).toBe("thi");
    await userEvent.keyboard("{Escape}");
    expect(input.value).toBe("");
    await userEvent.type(input, "third{Enter}");
    expect(onChange).toHaveBeenLastCalledWith(["c"], [options[2]]);
    expect(screen.queryByRole("listbox")).toBeNull();
  });
  it("renders with nothing to pick and with values it doesn't know", () => {
    render(<Combobox options={[]} defaultOpen defaultValue={["ghost"]} maxVisibleTags={0} />);
    expect(screen.getByText("No results")).toBeTruthy();
  });
});

describe("DateRangePicker", () => {
  const today = new Date(2026, 2, 31);
  const day = (name: string) => screen.getByRole("button", { name });
  it("takes two clicks in any order, and says what it is compared with", async () => {
    const onChange = vi.fn();
    render(<DateRangePicker today={today} onChange={onChange} defaultOpen />);
    await userEvent.click(day("Tuesday, March 10, 2026"));
    await userEvent.click(screen.getByRole("button", { name: "Apply" }));
    expect(onChange).not.toHaveBeenCalled();
    await userEvent.click(day("Thursday, March 5, 2026"));
    await userEvent.click(screen.getByRole("button", { name: "Apply" }));
    expect(onChange).toHaveBeenCalledWith({ start: new Date(2026, 2, 5), end: new Date(2026, 2, 10) }, { start: new Date(2026, 1, 27), end: new Date(2026, 2, 4) }, "previous");
    expect(document.activeElement).toBe(screen.getByRole("button", { name: /Mar 5 – Mar 10, 2026/ }));
  });
  it("walks by keyboard across months, stops at the last day and drops the draft on Escape", async () => {
    const onChange = vi.fn();
    render(<DateRangePicker today={today} onChange={onChange} />);
    const trigger = screen.getByRole("button", { name: /Last 30 days/ });
    await userEvent.click(trigger);
    expect(document.activeElement).toBe(day("Tuesday, March 31, 2026"));
    await userEvent.keyboard("{ArrowRight}");
    expect(document.activeElement).toBe(day("Tuesday, March 31, 2026"));
    await userEvent.keyboard("{PageUp}{PageUp}{PageUp}");
    expect(document.activeElement).toBe(day("Sunday, December 28, 2025"));
    await userEvent.keyboard("{Enter}{Escape}");
    expect(document.activeElement).toBe(trigger);
    expect(onChange).not.toHaveBeenCalled();
    expect(trigger.textContent).toContain("Last 30 days");
  });
  it("compares a leap day with the last of February and turns off out of reach presets", async () => {
    const onChange = vi.fn();
    const leap = new Date(2028, 1, 29);
    render(<DateRangePicker today={leap} min={leap} defaultValue={{ start: leap, end: leap }} defaultCompare="year" onChange={onChange} defaultOpen />);
    expect(screen.getByRole<HTMLButtonElement>("button", { name: "Yesterday" }).disabled).toBe(true);
    await userEvent.click(screen.getByRole("button", { name: "Apply" }));
    expect(onChange.mock.calls[0][1]).toEqual({ start: new Date(2027, 1, 28), end: new Date(2027, 1, 28) });
  });
  it("renders without presets", () => { render(<DateRangePicker presets={[]} compare={false} defaultOpen />); });
});

describe("Dropzone", () => {
  const file = (name: string, size = 10) => { const f = new File(["x"], name); Object.defineProperty(f, "size", { value: size }); return f; };
  const pick = (files: File[]) => fireEvent.change(screen.getByLabelText("Choose files"), { target: { files } });
  it("refuses wrong files, retries failed ones and ignores answers for removed ones", async () => {
    const calls: Array<{ ok: () => void; fail: (e: Error) => void; progress: (p: number) => void }> = [];
    let items: UploadItem[] = [];
    render(<Dropzone accept={[".pdf"]} maxSize={100} onChange={(i) => { items = i; }} onUpload={(_, progress) => new Promise((ok, fail) => calls.push({ ok, fail, progress }))} />);
    pick([file("a.PDF"), file("b.exe"), file("c.pdf", 101), file("d.pdf")]);
    expect(items.map((i) => i.status)).toEqual(["uploading", "rejected", "rejected", "uploading"]);
    expect(calls).toHaveLength(2);
    act(() => calls[0].progress(0.5));
    expect(screen.getByRole("progressbar", { name: "Upload of a.PDF" }).getAttribute("aria-valuenow")).toBe("50");
    await act(async () => calls[0].fail(new Error("No space left")));
    expect(screen.getByText("No space left")).toBeTruthy();
    await userEvent.click(screen.getByRole("button", { name: "Retry a.PDF" }));
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Remove a.PDF" }));
    await act(async () => calls[2].ok());
    expect(items[0]).toMatchObject({ status: "done", progress: 1 });
    await userEvent.click(screen.getByRole("button", { name: "Remove d.pdf" }));
    await act(async () => calls[1].ok());
    expect(items.map((i) => i.name)).toEqual(["a.PDF", "b.exe", "c.pdf"]);
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Remove c.pdf" }));
  });
  it("turns a handler that throws into a failed row, and shows broken sizes", async () => {
    render(<Dropzone onUpload={() => { throw new Error("Not signed in"); }} />);
    await act(async () => { pick([file("noext", NaN)]); });
    expect(screen.getByText("Not signed in")).toBeTruthy();
  });
});

describe("IntegrationSettings", () => {
  it("won't save a bad address, saves a clean one and keeps changes when saving fails", async () => {
    const onSave = vi.fn().mockRejectedValueOnce(new Error("offline")).mockResolvedValue(undefined);
    render(<IntegrationSettings name="Shop" defaultValues={{ siteUrl: "shop.com" }} onSave={onSave} />);
    const site = screen.getByLabelText<HTMLInputElement>("Site address");
    await userEvent.clear(site);
    await userEvent.type(site, "nowhere{Enter}");
    expect(onSave).not.toHaveBeenCalled();
    expect(site.getAttribute("aria-invalid")).toBe("true");
    expect(document.activeElement).toBe(site);
    await userEvent.clear(site);
    await userEvent.type(site, "https://New.Shop.com/{Enter}");
    expect(await screen.findByText("Not saved. Try again.")).toBeTruthy();
    await userEvent.click(screen.getByRole("button", { name: "Save changes" }));
    expect(onSave).toHaveBeenLastCalledWith(expect.objectContaining({ siteUrl: "new.shop.com", enabled: true }));
    expect(site.value).toBe("new.shop.com");
    expect(screen.getByText("Unsaved changes").closest("[inert]")).toBeTruthy();
  });
  it("shows a server key once, with nothing to save, and toggles at once", async () => {
    const onToggle = vi.fn();
    render(<IntegrationSettings name="Shop" onGenerateKey={async () => "key_abcdefgh1234"} onToggle={onToggle} />);
    await userEvent.click(screen.getByRole("button", { name: "Create key" }));
    expect(await screen.findByText("key_abcdefgh1234")).toBeTruthy();
    expect(screen.getByText("Unsaved changes").closest("[inert]")).toBeTruthy();
    await userEvent.click(screen.getByRole("switch", { name: "Sync Shop" }));
    expect(onToggle).toHaveBeenCalledWith(false);
    expect(screen.getByText("Paused, nothing is synced")).toBeTruthy();
  });
  it("renders with only a name", () => { render(<IntegrationSettings name="" timeZones={[]} />); });
});

describe("PromptLibrary", () => {
  const templates = [
    { id: "a", title: "Alpha", body: "Write for {who} about {topic}, for {who}.", variables: { topic: { default: "tea" } } },
    { id: "b", title: "Beta", body: "No blanks here." },
  ];
  it("fills a name used twice from one field, and only then uses the prompt", async () => {
    const onUse = vi.fn();
    render(<PromptLibrary templates={templates} onUse={onUse} />);
    await userEvent.click(screen.getByRole("button", { name: "Use prompt" }));
    expect(onUse).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(screen.getByRole("textbox", { name: "who" }));
    await userEvent.keyboard("Ana{Enter}");
    expect(onUse).toHaveBeenCalledWith("Write for Ana about tea, for Ana.", templates[0], { who: "Ana", topic: "tea" });
  });
  it("opens prompts by arrow key and keeps what was typed in each", async () => {
    const onSelect = vi.fn();
    render(<PromptLibrary templates={templates} onSelect={onSelect} />);
    await userEvent.type(screen.getByRole("textbox", { name: "who" }), "Bo");
    await userEvent.click(screen.getByRole("searchbox"));
    await userEvent.keyboard("{ArrowDown}{ArrowDown}");
    expect(onSelect).toHaveBeenCalledWith("b");
    expect(document.activeElement).toBe(screen.getByRole("option", { name: "Beta" }));
    await userEvent.keyboard("{Home}");
    expect(screen.getByRole<HTMLInputElement>("textbox", { name: "who" }).value).toBe("Bo");
  });
  it("renders with no prompts", () => {
    render(<PromptLibrary templates={[]} />);
    expect(screen.getByText("Saved prompts will be listed here.")).toBeTruthy();
  });
});

describe("StepperForm", () => {
  type V = { name: string; tags: string[]; plan: string };
  const steps: Step<V>[] = [
    { id: "one", title: "One", render: ({ values, setValues }) => <StepperField name="name" label="Name"><StepperInput value={values.name} onChange={(e) => setValues({ name: e.target.value })} /></StepperField>, validate: (v) => ({ name: v.name ? undefined : "Add a name" }) },
    { id: "two", title: "Two", render: ({ values, setValues }) => <StepperField name="tags" label="People"><StepperTags value={values.tags} max={3} onChange={(tags) => setValues({ tags })} /></StepperField> },
    { id: "three", title: "Three", render: ({ values, setValues }) => <StepperChoices label="Plan" value={values.plan} options={[{ value: "x", title: "X" }, { value: "y", title: "Y" }]} onChange={(plan) => setValues({ plan })} /> },
    { id: "four", title: "Four", render: ({ values, goTo }) => <StepperReview onEdit={goTo} rows={[{ label: "Name", value: values.name, step: "one" }]} /> },
  ];
  const first: V = { name: "", tags: [], plan: "x" };
  it("stops on a problem, goes through by keyboard, and keeps values on the way back", async () => {
    const onComplete = vi.fn().mockRejectedValueOnce(new Error("Name is taken")).mockResolvedValue(undefined);
    render(<StepperForm steps={steps} initialValues={first} onComplete={onComplete} submitLabel="Create" />);
    await userEvent.click(screen.getByRole("button", { name: "Continue" }));
    const name = screen.getByRole("textbox", { name: "Name" });
    expect(document.activeElement).toBe(name);
    expect(document.getElementById(name.getAttribute("aria-describedby")!)!.textContent).toBe("Add a name");
    await userEvent.keyboard("Acme{Enter}");
    expect(document.activeElement).toBe(screen.getByRole("textbox", { name: "People" }));
    await userEvent.keyboard("a@b.co,nope{Enter}");
    expect(screen.getByRole("textbox", { name: "People" }).getAttribute("aria-invalid")).toBe("true");
    await userEvent.keyboard("{Backspace>4/}{Enter}");
    expect(document.activeElement).toBe(screen.getByRole("radio", { name: "X" }));
    await userEvent.click(screen.getByRole("radio", { name: "Y" }));
    await userEvent.click(screen.getByRole("button", { name: "Continue" }));
    await userEvent.click(screen.getByRole("button", { name: "Edit Name" }));
    expect(screen.getByRole<HTMLInputElement>("textbox", { name: "Name" }).value).toBe("Acme");
    for (let i = 0; i < 3; i++) await userEvent.click(screen.getByRole("button", { name: "Continue" }));
    await userEvent.click(screen.getByRole("button", { name: "Create" }));
    expect((await screen.findByText("Name is taken")).getAttribute("role")).toBe("alert");
    await userEvent.click(screen.getByRole("button", { name: "Create" }));
    expect(onComplete).toHaveBeenLastCalledWith({ name: "Acme", tags: ["a@b.co"], plan: "y" });
    expect(await screen.findByText("All done")).toBeTruthy();
  });
  it("takes a pasted list up to the limit and leaves the rest to fix", async () => {
    render(<StepperForm steps={steps} initialValues={first} initialStep={1} />);
    await userEvent.click(screen.getByRole("textbox", { name: "People" }));
    await userEvent.paste("a@b.co, bad; c@d.co\ne@f.co g@h.co");
    expect(screen.getAllByRole("button", { name: /^Remove/ })).toHaveLength(3);
    expect(screen.getByRole<HTMLInputElement>("textbox", { name: "People" }).value).toBe("bad g@h.co");
  });
  it("leaves the step to the parent when controlled, and renders without steps", async () => {
    const onStepChange = vi.fn();
    render(<><StepperForm steps={steps} initialValues={{ ...first, name: "A" }} step={0} onStepChange={onStepChange} /><StepperForm steps={[]} initialValues={{}} /></>);
    await userEvent.click(screen.getByRole("button", { name: "Continue" }));
    expect(onStepChange).toHaveBeenCalledWith(1);
    expect(screen.getByRole("textbox", { name: "Name" })).toBeTruthy();
  });
});

describe("CommandMenu", () => {
  const groups: CommandGroup[] = [
    { id: "suggestions", label: "Suggestions", commands: [{ id: "a", label: "Alpha" }, { id: "b", label: "Beta" }] },
    { id: "more", label: "More", commands: [{ id: "c", label: "Gamma", keywords: ["third"] }, { id: "a", label: "Alpha" }] },
  ];
  it("walks rows, jumps sections with Tab and leaves after the last one", async () => {
    const onRun = vi.fn();
    render(<><CommandMenu groups={groups} onRun={onRun} autoFocus /><button type="button">After</button></>);
    await userEvent.keyboard("{ArrowDown}{Enter}{Tab}{Enter}{Meta>}1{/Meta}");
    expect(onRun.mock.calls).toEqual([["b"], ["c"], ["a"]]);
    await userEvent.keyboard("{Tab}");
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "After" }));
  });
  it("sends what nothing matches to the assistant, and clears before it closes", async () => {
    const [onRun, onClose] = [vi.fn(), vi.fn()];
    render(<CommandMenu groups={groups} onRun={onRun} onClose={onClose} />);
    await userEvent.type(screen.getByRole("combobox"), "third");
    expect(screen.getAllByRole("option")).toHaveLength(1);
    await userEvent.type(screen.getByRole("combobox"), " time lucky? {Enter}");
    expect(onRun).toHaveBeenCalledWith("ask", "third time lucky?");
    await userEvent.keyboard("{Escape}");
    expect(onClose).not.toHaveBeenCalled();
    await userEvent.keyboard("{Escape}");
    expect(onClose).toHaveBeenCalledOnce();
  });
  it("renders without commands", async () => {
    render(<CommandMenu groups={[]} autoFocus />);
    await userEvent.keyboard("{ArrowDown}{Enter}{Tab}");
    expect(screen.getByText("No commands yet.")).toBeTruthy();
  });
});

describe("IntegrationPicker", () => {
  const integrations = [{ id: "a", name: "Aero" }, { id: "b", name: "Bolt", connected: true }, { id: "c", name: "Coda" }];
  it("lists connected ones first and keeps the pick when it changes group", async () => {
    const onToggle = vi.fn();
    render(<IntegrationPicker integrations={integrations} defaultSelected="a" onToggle={onToggle} />);
    const names = () => screen.getAllByRole("option").map((o) => o.textContent!.trim().slice(1));
    expect(names()).toEqual(["Bolt", "Aero", "Coda"]);
    await userEvent.click(screen.getByRole("combobox"));
    await userEvent.keyboard("{ArrowDown}{Enter}");
    expect(onToggle).toHaveBeenLastCalledWith("c", true);
    expect(names()).toEqual(["Bolt", "Coda", "Aero"]);
    expect(screen.getByRole("option", { selected: true }).textContent).toContain("Coda");
    await userEvent.click(screen.getByRole("switch", { name: "Disconnect Coda" }));
    expect(onToggle).toHaveBeenLastCalledWith("c", false);
  });
  it("goes back with Left only from an empty search, and connects by button when asked to", async () => {
    const [onBack, onToggle] = [vi.fn(), vi.fn()];
    render(<IntegrationPicker integrations={integrations} onBack={onBack} onToggle={onToggle} action="connect" />);
    await userEvent.type(screen.getByRole("combobox"), "co{ArrowLeft}");
    expect(onBack).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole("button", { name: "Connect Coda" }));
    expect(onToggle).toHaveBeenCalledWith("c", true);
    await userEvent.click(screen.getByRole("combobox"));
    await userEvent.keyboard("{Escape}{ArrowLeft}");
    expect(onBack).toHaveBeenCalledOnce();
  });
  it("renders with nothing to connect", async () => {
    render(<IntegrationPicker integrations={[]} />);
    await userEvent.click(screen.getByRole("combobox"));
    await userEvent.keyboard("{ArrowDown}{Enter}");
    expect(screen.getByText("Nothing to connect yet.")).toBeTruthy();
  });
});

describe("ProjectCard", () => {
  const tasks = [{ id: "1", label: "Draw", done: true, assignee: "Mara" }, { id: "2", label: "Build", assignee: "Jo" }];
  const members = [{ name: "Mara" }, { name: "Jo" }];
  it("ticks on its own or leaves the list to the parent", async () => {
    const onTasksChange = vi.fn();
    render(<><ProjectCard title="Own" tasks={tasks} defaultOpen trigger="click" /><ProjectCard title="Held" tasks={tasks} defaultOpen trigger="click" onTasksChange={onTasksChange} /></>);
    const [own, held] = screen.getAllByRole<HTMLInputElement>("checkbox", { name: "Build" });
    await userEvent.click(own);
    expect(own.checked).toBe(true);
    expect(screen.getByRole("button", { name: /^Own.*2 of 2 done/ })).toBeTruthy();
    await userEvent.click(held);
    expect(onTasksChange).toHaveBeenCalledWith([tasks[0], { ...tasks[1], done: true }]);
    expect(held.checked).toBe(false);
  });
  it("closes the status first on Escape, then the card, and gives focus back", async () => {
    const onStatusChange = vi.fn();
    render(<ProjectCard title="Site" tasks={tasks} members={members} status="todo" trigger="click" onStatusChange={onStatusChange} />);
    const head = screen.getByRole("button", { name: /^Site/ });
    head.focus();
    await userEvent.keyboard("{Enter}");
    await userEvent.click(screen.getByRole("button", { name: /^Status/ }));
    screen.getByRole("radio", { name: "To do" }).focus();
    await userEvent.keyboard("{ArrowDown}");
    expect(onStatusChange).toHaveBeenCalledWith("progress");
    await userEvent.keyboard("{Escape}");
    expect(head.getAttribute("aria-expanded")).toBe("true");
    await userEvent.keyboard("{Escape}");
    expect(head.getAttribute("aria-expanded")).toBe("false");
    expect(document.activeElement).toBe(head);
  });
  it("renders with no tasks, people or statuses", () => {
    render(<ProjectCard title="" tasks={[]} statuses={[]} defaultOpen />);
    expect(screen.getByText("No subtasks yet")).toBeTruthy();
  });
});

describe("SetupGuide", () => {
  const groups = [{ id: "g", title: "First", tasks: [{ id: "a", label: "A", done: true }, { id: "b", label: "B" }, { id: "c", label: "C" }] }, { id: "h", title: "Second", tasks: [{ id: "d", label: "D" }] }];
  const button = (name: string | RegExp) => screen.getByRole<HTMLButtonElement>("button", { name });
  it("opens one step at a time, then the next group", () => {
    vi.useFakeTimers();
    const onChange = vi.fn();
    render(<SetupGuide groups={groups} onChange={onChange} />);
    expect(button("C").disabled).toBe(true);
    fireEvent.click(button("B"));
    expect(button("C").disabled).toBe(false);
    fireEvent.click(button("C"));
    expect(onChange).toHaveBeenLastCalledWith(["a", "b", "c"]);
    expect(button(/^First/).getAttribute("aria-expanded")).toBe("true");
    act(() => { vi.advanceTimersByTime(800); });
    expect(button(/^First/).getAttribute("aria-expanded")).toBe("false");
    expect(button(/^Second/).getAttribute("aria-expanded")).toBe("true");
    expect(screen.getByRole("progressbar").getAttribute("aria-valuenow")).toBe("75");
  });
  it("follows tasks the page marks as done, and renders without groups", () => {
    const { rerender } = render(<SetupGuide groups={groups} />);
    rerender(<SetupGuide groups={[groups[0], { ...groups[1], tasks: [{ id: "d", label: "D", done: true }] }]} />);
    expect(screen.getByRole("progressbar").getAttribute("aria-valuenow")).toBe("50");
    rerender(<SetupGuide groups={[]} />);
    expect(screen.getByRole("progressbar").getAttribute("aria-valuenow")).toBe("0");
  });
});

describe("Toaster", () => {
  afterEach(() => { act(() => toast.dismiss()); });
  const pass = (ms: number) => act(() => { vi.advanceTimersByTime(ms); });
  it("counts down, and stops while someone reads", () => {
    vi.useFakeTimers();
    const onDismiss = vi.fn();
    const { container } = render(<Toaster />);
    act(() => { toast("Saved", { id: "s", duration: 1000, onDismiss }); });
    pass(600);
    fireEvent.pointerEnter(container.querySelector("ol")!, { pointerType: "mouse" });
    pass(5000);
    expect(onDismiss).not.toHaveBeenCalled();
    fireEvent.pointerLeave(container.querySelector("ol")!, { pointerType: "mouse" });
    pass(300);
    expect(onDismiss).not.toHaveBeenCalled();
    pass(150);
    expect(onDismiss).toHaveBeenCalledExactlyOnceWith("s");
    expect(container.querySelector("li")).toBeNull();
  });
  it("turns a promise toast into its result, in place, and hands the promise on", async () => {
    const { container } = render(<Toaster />);
    let fail = (_: Error) => {};
    const work = new Promise<string>((_, no) => { fail = no; });
    let given!: Promise<string>;
    act(() => { given = toast.promise(work, { loading: "Sending", success: (r) => r, error: (e) => ({ title: "Not sent", description: (e as Error).message }) }); });
    expect(screen.getByRole("status").textContent).toContain("Sending");
    await act(async () => { fail(new Error("Offline")); await given.catch(() => {}); });
    expect(container.querySelectorAll("li")).toHaveLength(1);
    expect(screen.getByRole("alert").textContent).toBe("Not sent Offline");
  });
  it("reaches the newest by key, closes one by one and gives focus back", async () => {
    render(<><button type="button">Page</button><Toaster visibleToasts={2} /></>);
    act(() => { toast("One", { duration: Infinity }); toast("Two", { duration: Infinity }); toast("Three", { duration: Infinity }); });
    const page = screen.getByRole("button", { name: "Page" });
    page.focus();
    await userEvent.keyboard("{F8}");
    expect(document.activeElement!.textContent).toBe("Three");
    await userEvent.keyboard("{Escape}");
    expect(document.activeElement!.textContent).toBe("Two");
    await userEvent.keyboard("{Escape}{Escape}");
    expect(document.activeElement).toBe(page);
  });
  it("keeps a toast open when its action asks for it, and shows only its own", async () => {
    const { container } = render(<Toaster id="side" />);
    act(() => { toast("Elsewhere"); toast("Here", { toaster: "side", duration: Infinity, action: { label: "Undo", onClick: (e) => e.preventDefault() } }); });
    await userEvent.click(screen.getByRole("button", { name: "Undo" }));
    expect([...container.querySelectorAll("li strong")].map((n) => n.textContent)).toEqual(["Here"]);
  });
});

describe("ScheduledRuns", () => {
  const task = (id: string, usage: number, at?: ScheduledTask["at"]): ScheduledTask => ({ id, title: `Task ${id}`, usage, at });
  const week = { days: 2, sessions: 2 };
  it("keeps every session within its limit and two places, and splits only what must be", () => {
    const parts = planWeek([task("a", 60, { day: 0, session: 0 }), task("big", 130), task("b", 50), task("c", 100), task("late", 20)], week);
    const of = (id: string) => parts.filter((p) => p.task === id).map((p) => [p.day, p.session, p.usage, `${p.part}/${p.parts}`]);
    expect(of("big")).toEqual([[0, 0, 40, "1/2"], [0, 1, 90, "2/2"]]);
    expect(of("b")).toEqual([[1, 0, 50, "1/1"]]);
    expect(of("c")).toEqual([[1, 1, 100, "1/1"]]);
    expect(of("late")).toEqual([[1, 0, 20, "1/1"]]);
  });
  it("never leaves a sliver, a past session or half a task", () => {
    expect(planWeek([task("x", 110)], week).map((p) => p.usage)).toEqual([95, 15]);
    expect(planWeek([task("x", 110)], { ...week, now: { day: 1, session: 0 } }).map((p) => p.day)).toEqual([1, 1]);
    expect(planWeek([task("x", 500), task("n", NaN), task("z", -3), task("out", 10, { day: 9, session: 0 })], week)).toEqual([{ task: "z", day: 0, session: 0, usage: 1, part: 1, parts: 1 }]);
    expect(planWeek([task("x", 10)], { days: 0, sessions: 0 })).toEqual([]);
  });
  it("sorts itself in, then hands back only what it placed", () => {
    vi.useFakeTimers();
    const onScheduled = vi.fn();
    render(<ScheduledRuns tasks={[task("a", 60, { day: 0, session: 0 }), task("b", 50)]} autoRun={100} onScheduled={onScheduled} />);
    act(() => { vi.advanceTimersByTime(150); });
    expect(onScheduled).toHaveBeenCalledExactlyOnceWith([expect.objectContaining({ task: "a" }), { task: "b", day: 0, session: 1, usage: 50, part: 1, parts: 1 }]);
    expect(screen.getByText("Everything has a session")).toBeTruthy();
    fireEvent.click(screen.getByRole("radio", { name: "Manual" }));
    expect(screen.getByRole("group", { name: "Waiting, 1" })).toBeTruthy();
  });
  it("moves cards by keyboard, refuses full sessions and puts back on Escape", async () => {
    const [onPlace, onMove] = [vi.fn(), vi.fn()];
    render(<ScheduledRuns tasks={[task("full", 100, { day: 0, session: 1 }), task("b", 50)]} now={{ day: 0, session: 1 }} defaultMode="manual" onPlace={onPlace} onMove={onMove} />);
    const card = () => screen.getByRole("button", { name: /^Task b/ });
    card().focus();
    await userEvent.keyboard(" {ArrowUp}{ArrowUp} ");
    expect(onPlace).not.toHaveBeenCalled();
    await userEvent.keyboard("{ArrowRight} ");
    expect(onPlace).toHaveBeenCalledWith(expect.objectContaining({ id: "b" }), [{ task: "b", day: 1, session: 0, usage: 50, part: 1, parts: 1 }]);
    expect(document.activeElement).toBe(card());
    await userEvent.keyboard(" {ArrowDown}{Escape}");
    expect(onMove).not.toHaveBeenCalled();
    await userEvent.keyboard(" {ArrowDown} ");
    expect(onMove).toHaveBeenCalledWith(expect.objectContaining({ task: "b", day: 1, session: 0 }), { day: 1, session: 1 });
  });
  it("renders with no tasks, days or sessions", () => {
    render(<><ScheduledRuns tasks={[]} days={[]} sessions={[]} loop /><ScheduledRuns tasks={[task("n", NaN)]} limit={0} /></>);
    expect(screen.getByText("Can't be scheduled")).toBeTruthy();
  });
});
