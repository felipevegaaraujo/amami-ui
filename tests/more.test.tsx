import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createRef, useState } from "react";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ColorPicker, ColorPickerPanel } from "../components/color-picker";
import { CommentThread } from "../components/comment-thread";
import { DatePicker } from "../components/date-picker";
import { DecisionInbox, type Decision } from "../components/decision-inbox";
import { EmailDraft } from "../components/email-draft";
import { MessageActions } from "../components/message-actions";
import { NotificationStack } from "../components/notification-stack";
import { ReactionBar } from "../components/reaction-bar";
import { TagInput } from "../components/tag-input";
import { ThinkingLoader } from "../components/thinking-loader";
import { TimePicker } from "../components/time-picker";
import { ToolCallCard, ToolCallGroup } from "../components/tool-call-card";

const btn = (name: string | RegExp) => screen.getByRole("button", { name });
const field = () => screen.getByRole("combobox") as HTMLInputElement;
const keys = (k: string) => userEvent.keyboard(k);
const sent = (form: HTMLFormElement) => Object.fromEntries(new FormData(form)) as Record<string, string>;
const form = () => document.querySelector("form")!;

describe("DatePicker", () => {
  const focused = () => document.activeElement?.getAttribute("aria-label");
  const zone = process.env.TZ;
  afterEach(() => { if (zone === undefined) delete process.env.TZ; else process.env.TZ = zone; });

  it.each(["UTC", "Pacific/Kiritimati", "Pacific/Pago_Pago", "America/New_York", "America/Santiago", "Asia/Tokyo"])("gives local midnight of the picked day in %s", async (tz) => {
    process.env.TZ = tz;
    expect(Intl.DateTimeFormat().resolvedOptions().timeZone).toBe(tz);
    // Santiago's clocks skip midnight on 6 September 2026, New York's change on 1 November
    for (const [start, name, y, m, d] of [[new Date(2026, 8, 5, 23, 30), "Sunday, September 6, 2026", 2026, 8, 6], [new Date(2026, 9, 31, 0, 0), "Sunday, November 1, 2026", 2026, 10, 1]] as const) {
      const onChange = vi.fn();
      const { unmount } = render(<form><DatePicker label="Day" name="day" defaultValue={start} onChange={onChange} locale="en-US" /></form>);
      await userEvent.click(field());
      await keys("{ArrowRight}");
      expect(focused()).toBe(name);
      await keys("{Enter}");
      const got = onChange.mock.calls[0][0] as Date;
      expect([got.getFullYear(), got.getMonth(), got.getDate()]).toEqual([y, m, d]);
      expect(got.getTime()).toBe(new Date(y, m, d).getTime());
      expect(sent(form()).day).toBe(`${y}-${String(m + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`);
      expect(document.activeElement).toBe(field());
      unmount();
    }
  });
  it("keeps the date through short months and leap years", async () => {
    render(<DatePicker label="Day" defaultValue={new Date(2028, 0, 31)} locale="en-US" />);
    await userEvent.click(field());
    await keys("{PageDown}");
    expect(focused()).toBe("Tuesday, February 29, 2028");
    await keys("{PageDown}");
    expect(focused()).toBe("Friday, March 31, 2028");
    await keys("{PageUp}{Shift>}{PageDown}{/Shift}");
    expect(focused()).toBe("Wednesday, February 28, 2029");
    await keys("{Home}");
    expect(focused()).toBe("Sunday, February 25, 2029");
    expect(screen.getAllByRole("gridcell")).toHaveLength(42);
  });
  it("walks over ruled out days without picking them, and stops at min and max", async () => {
    const onChange = vi.fn();
    render(<DatePicker label="Day" defaultValue={new Date(2026, 9, 16)} min={new Date(2026, 9, 15, 18)} max={new Date(2026, 9, 18, 1)} isDateDisabled={(d) => d.getDay() === 6} onChange={onChange} locale="en-US" />);
    await userEvent.click(field());
    await keys("{ArrowRight}{Enter}");
    expect(focused()).toBe("Saturday, October 17, 2026");
    expect(onChange).not.toHaveBeenCalled();
    await keys("{ArrowRight}{ArrowRight}");
    expect(focused()).toBe("Sunday, October 18, 2026");
    await keys("{PageUp}");
    expect(focused()).toBe("Thursday, October 15, 2026");
    expect(btn("Next month").getAttribute("aria-disabled")).toBe("true");
    await keys("{Escape}");
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.activeElement).toBe(field());
  });
  it("shows the parent's value when controlled, and its own when not", async () => {
    const { rerender } = render(<DatePicker label="Day" value={new Date(2026, 0, 31)} locale="en-US" />);
    await userEvent.click(field());
    await userEvent.click(screen.getByRole("gridcell", { name: "Friday, January 30, 2026" }));
    expect(field().textContent).toBe("Jan 31, 2026");
    rerender(<DatePicker label="Day" value={null} locale="en-US" />);
    expect(field().textContent).toBe("Pick a date");
  });
  it("stops a form when required and empty, and follows its reset", async () => {
    const ref = createRef<HTMLButtonElement>();
    render(<form><DatePicker ref={ref} label="Day" name="day" required locale="en-US" today={new Date(2026, 4, 5)} /><button type="reset">Reset</button></form>);
    act(() => { expect(form().checkValidity()).toBe(false); });
    expect(document.activeElement).toBe(ref.current);
    expect(field().getAttribute("aria-invalid")).toBe("true");
    await userEvent.click(field());
    await keys("{Enter}");
    expect(sent(form()).day).toBe("2026-05-05");
    expect(field().getAttribute("aria-invalid")).toBeNull();
    await userEvent.click(btn("Reset"));
    expect(sent(form()).day).toBe("");
  });
  it("orders the week by locale and survives broken input", async () => {
    const { unmount } = render(<DatePicker aria-label="Tag" locale="de-DE" defaultValue={new Date(2026, 9, 14)} defaultOpen />);
    expect(screen.getAllByRole("columnheader")[0].getAttribute("aria-label")).toBe("Montag");
    expect(document.activeElement).toBe(document.body);
    unmount();
    render(<DatePicker aria-label="Day" locale="not a locale" value={new Date(NaN)} min={new Date(2026, 5, 2)} max={new Date(2026, 5, 1)} defaultOpen />);
    expect(field().textContent).toBe("Pick a date");
  });
});

describe("TimePicker", () => {
  it.each([["9", "09:00"], ["930", "09:30"], ["9:30 pm", "21:30"], ["21.30", "21:30"], ["12am", "00:00"], ["12 PM", "12:00"], ["9h05", "09:05"]])("reads %s", async (typed, value) => {
    const onChange = vi.fn();
    render(<TimePicker label="At" locale="en-US" onChange={onChange} />);
    await userEvent.type(field(), typed);
    await keys("{Enter}");
    expect(onChange).toHaveBeenCalledExactlyOnceWith(value);
  });
  it("puts back what isn't an allowed time, and clears to null", async () => {
    const onChange = vi.fn();
    render(<form><TimePicker label="At" name="at" locale="en-US" min="09:00" max="17:00" defaultValue="10:00" onChange={onChange} /></form>);
    for (const bad of ["25:00", "soon", "8 am"]) {
      await userEvent.clear(field());
      await userEvent.type(field(), bad);
      await userEvent.tab();
      expect(field().value).toBe("10:00 AM");
    }
    expect(onChange).not.toHaveBeenCalled();
    // Only the afternoon is open at five
    await userEvent.clear(field());
    await userEvent.type(field(), "5{Tab}");
    expect(sent(form()).at).toBe("17:00");
    await userEvent.clear(field());
    await userEvent.tab();
    expect(onChange).toHaveBeenLastCalledWith(null);
  });
  it("picks from the list by keys and by pointer", async () => {
    const onChange = vi.fn();
    render(<TimePicker label="At" locale="de-DE" defaultValue="09:00" step={30} onChange={onChange} />);
    act(() => field().focus());
    await keys("{ArrowDown}{ArrowDown}{PageDown}{Enter}");
    expect(onChange).toHaveBeenLastCalledWith("10:30");
    await keys("{ArrowDown}");
    await userEvent.click(screen.getByRole("option", { name: "11:00" }));
    expect(field().value).toBe("11:00");
    await keys("{ArrowDown}{Escape}");
    expect(screen.queryByRole("listbox")).toBeNull();
  });
  it("renders with broken input", async () => {
    render(<TimePicker aria-label="At" value="99:99" step={0} min="x" max="y" locale="en-US" />);
    await userEvent.click(field());
    expect(screen.getAllByRole("option")).toHaveLength(96);
  });
});

describe("ColorPicker", () => {
  it("moves by keys, keeps the hue through black, and gives lowercase hex", async () => {
    const onChange = vi.fn();
    render(<ColorPickerPanel defaultValue="#0000FF" onValueChange={onChange} />);
    const area = screen.getByRole("slider", { name: "Saturation and brightness" });
    act(() => area.focus());
    await keys("{PageDown>10/}");
    expect(onChange).toHaveBeenLastCalledWith("#000000");
    await keys("{PageUp>10/}");
    expect(onChange).toHaveBeenLastCalledWith("#0000ff");
    act(() => screen.getByRole("slider", { name: "Hue" }).focus());
    await keys("{Shift>}{ArrowLeft}{/Shift}");
    expect(screen.getByRole("slider", { name: "Hue" }).getAttribute("aria-valuetext")).toBe("230°, blue");
  });
  it("reads hex and rgb(), and says when it can't", async () => {
    const onChange = vi.fn();
    render(<ColorPickerPanel alpha defaultValue="rgb(1, 2, 3)" onValueChange={onChange} />);
    const hex = screen.getByRole("textbox", { name: "Hex" }) as HTMLInputElement;
    expect(hex.value).toBe("#010203");
    await userEvent.clear(hex);
    await userEvent.type(hex, "#f00");
    expect(onChange).not.toHaveBeenCalled();
    await keys("{Enter}");
    expect(onChange).toHaveBeenLastCalledWith("#ff0000");
    fireEvent.change(hex, { target: { value: "rgb(0 128 255 / 50%)" } });
    expect(onChange).toHaveBeenLastCalledWith("#0080ff80");
    fireEvent.change(hex, { target: { value: "nope" } });
    fireEvent.keyDown(hex, { key: "Enter" });
    expect(hex.getAttribute("aria-invalid")).toBe("true");
    fireEvent.blur(hex);
    expect(hex.value).toBe("#0080ff80");
  });
  it("opens, picks a preset by keys, closes on Escape and goes with the form", async () => {
    const onOpenChange = vi.fn();
    render(<form><ColorPicker label="Label" name="color" defaultValue="#0070f3" onOpenChange={onOpenChange} presets={[{ value: "#0070f3", label: "Blue" }, { value: "#eb367f", label: "Pink" }, "nope"]} /></form>);
    await userEvent.click(btn("Label: #0070f3"));
    expect(document.activeElement?.getAttribute("role")).toBe("slider");
    act(() => screen.getByRole("radio", { name: "Blue" }).focus());
    await keys("{ArrowRight}");
    expect(sent(form()).color).toBe("#eb367f");
    await keys("{Escape}");
    expect(onOpenChange.mock.calls).toEqual([[true], [false]]);
    expect(document.activeElement).toBe(btn("Label: #eb367f"));
  });
  it("renders with broken input", () => {
    render(<ColorPicker value="nope" presets={[]} defaultOpen />);
    expect(btn("Color: #000000")).toBeTruthy();
  });
});

describe("TagInput", () => {
  const box = () => screen.getByRole("textbox") as HTMLInputElement;
  const tags = () => screen.queryAllByRole("listitem").map((n) => n.textContent);
  it("splits a pasted list and keeps what fails in the field with the reason", async () => {
    const onChange = vi.fn();
    render(<TagInput label="People" splitOnSpace max={3} defaultValue={["a@x.co"]} normalize={(t) => t.trim().toLowerCase()} validate={(t) => t.includes("@") || `"${t}" is no address.`} onChange={onChange} />);
    await userEvent.click(box());
    await userEvent.paste("B@x.co, nobody\na@x.co c@x.co;d@x.co");
    expect(onChange).toHaveBeenCalledExactlyOnceWith(["a@x.co", "b@x.co", "c@x.co"]);
    expect(box().value).toBe("nobody, d@x.co");
    expect(screen.getByText('"nobody" is no address.')).toBeTruthy();
    expect(box().getAttribute("aria-invalid")).toBe("true");
  });
  it("removes with Backspace twice and with the arrow keys, and never adds twice", async () => {
    render(<form><TagInput label="Words" name="word" defaultValue={["one", "two", "three"]} /></form>);
    await userEvent.click(box());
    await userEvent.type(box(), "one,");
    expect(tags()).toHaveLength(3);
    await keys("{Backspace}");
    expect(tags()).toHaveLength(3);
    await keys("{Backspace}");
    expect(tags()).toEqual(["one", "two"]);
    await keys("{ArrowLeft}{ArrowLeft}{Delete}");
    expect(new FormData(form()).getAll("word")).toEqual(["two"]);
    expect(document.activeElement).toBe(btn("Remove two"));
    await keys("{Delete}");
    expect(document.activeElement).toBe(box());
  });
  it("starts a new value after one that failed", async () => {
    render(<TagInput label="People" splitOnSpace validate={(t) => t.includes("@") || "No address."} />);
    await userEvent.type(box(), "bad a@x.co,");
    expect(tags()).toEqual(["a@x.co"]);
    expect(box().value).toBe("bad,");
  });
  it("leaves the chips to the parent when controlled", async () => {
    const onChange = vi.fn();
    render(<TagInput label="Words" value={[]} onChange={onChange} />);
    await userEvent.type(box(), "best in class{Enter}");
    expect(onChange).toHaveBeenCalledExactlyOnceWith(["best in class"]);
    expect(tags()).toEqual([]);
  });
});

describe("ThinkingLoader", () => {
  beforeEach(() => { vi.useFakeTimers(); });
  afterEach(() => { vi.useRealTimers(); });
  const text = () => screen.getByRole("status").querySelector("[class*=label] > :last-child")!.textContent;
  it("walks the phases, holds the last, and says how long it took", () => {
    const { rerender } = render(<ThinkingLoader phases={["A", "B"]} interval={1000} />);
    expect(text()).toBe("A");
    act(() => { vi.advanceTimersByTime(1000); });
    expect(text()).toBe("B");
    act(() => { vi.advanceTimersByTime(3000); });
    expect(text()).toBe("B");
    rerender(<ThinkingLoader phases={["A", "B"]} interval={1000} done />);
    expect(text()).toBe("Thought for 4s");
    rerender(<ThinkingLoader phases={["A", "B"]} interval={1000} />);
    expect(text()).toBe("A");
  });
  it("follows a given phase and renders without any", () => {
    const { rerender } = render(<ThinkingLoader phases={["A", "B"]} phase={1} />);
    expect(text()).toBe("B");
    rerender(<ThinkingLoader phases={[]} phase={7} />);
    expect(text()).toBe("Thinking");
  });
});

describe("ReactionBar", () => {
  it("toggles at once and then follows the props", async () => {
    const onReact = vi.fn();
    const { rerender } = render(<ReactionBar reactions={{ like: { count: 9 } }} onReact={onReact} />);
    await userEvent.click(btn("Like, 9"));
    expect(onReact).toHaveBeenLastCalledWith("like", { count: 10, active: true });
    expect(btn("Like, 10").getAttribute("aria-pressed")).toBe("true");
    rerender(<ReactionBar reactions={{ like: { count: 12, active: true } }} onReact={onReact} />);
    await userEvent.click(btn("Like, 12"));
    expect(onReact).toHaveBeenLastCalledWith("like", { count: 11, active: false });
  });
  it("renders with no numbers", () => {
    render(<ReactionBar reactions={{}} />);
    expect(btn("Share, 0")).toBeTruthy();
  });
});

describe("NotificationStack", () => {
  const list = ["a", "b"].map((id) => ({ id, title: `Notice ${id}` }));
  it("dismisses the front one, moves focus on, and shows one that comes back", async () => {
    const onDismiss = vi.fn();
    const { rerender } = render(<NotificationStack notices={list} onDismiss={onDismiss} />);
    expect(screen.getAllByRole("article")).toHaveLength(1);
    await userEvent.click(btn("Dismiss Notice a"));
    expect(onDismiss).toHaveBeenCalledExactlyOnceWith(list[0]);
    expect(document.activeElement).toBe(btn("Dismiss Notice b"));
    await keys("{Enter}");
    expect(document.activeElement).toBe(screen.getByText("No notifications."));
    rerender(<NotificationStack notices={[]} />);
    rerender(<NotificationStack notices={list} />);
    expect(btn("Dismiss Notice a")).toBeTruthy();
  });
  it("renders with nothing", () => {
    render(<NotificationStack notices={[]} />);
    expect(screen.getByText("No notifications.")).toBeTruthy();
  });
});

describe("DecisionInbox", () => {
  const list: Decision[] = [
    { id: "a", title: "First?", primary: "Yes", secondary: "No" },
    { id: "b", title: "Second?", primary: "Keep", secondary: "Drop", collapsed: true },
  ];
  it("answers once, confirms, folds away and opens the next", async () => {
    const onDecide = vi.fn();
    render(<DecisionInbox decisions={list} onDecide={onDecide} />);
    await userEvent.dblClick(btn("Yes"));
    expect(onDecide).toHaveBeenCalledExactlyOnceWith(list[0], "primary");
    expect(document.activeElement).toBe(btn("Second?"));
    await waitFor(() => expect(btn("Second?").getAttribute("aria-expanded")).toBe("true"), { timeout: 2000 });
    await waitFor(() => expect(screen.queryByText("First?")).toBeNull());
  });
  it("brings the answers back when saving fails", async () => {
    const onDecide = vi.fn().mockRejectedValueOnce(new Error("offline")).mockResolvedValue(undefined);
    render(<DecisionInbox decisions={list.slice(0, 1)} onDecide={onDecide} />);
    await userEvent.click(btn("No"));
    expect((await screen.findByRole("alert")).textContent).toContain("Try again");
    await userEvent.click(btn("No"));
    await waitFor(() => expect(screen.queryByRole("button")).toBeNull());
    expect(onDecide).toHaveBeenCalledTimes(2);
  });
  it("renders with nothing", () => {
    render(<DecisionInbox decisions={[]} />);
    expect(screen.getByText(/Nothing needs an answer/)).toBeTruthy();
  });
});

describe("CommentThread", () => {
  const me = { name: "Nora" };
  const atlas = { name: "Atlas", assistant: true };
  const post = async (text: string) => { await userEvent.type(screen.getByRole("textbox"), `${text}{Enter}`); };
  it("posts, shows the answer, and doesn't double a saved reply", async () => {
    function Page() {
      const [messages, setMessages] = useState<React.ComponentProps<typeof CommentThread>["messages"]>([]);
      return <CommentThread messages={messages} currentUser={me} assistant={atlas} onReply={async (text, m) => { setMessages((l) => [...l, m]); return { id: "x", author: atlas, createdAt: Date.now() + 1, text: `Re: ${text}` }; }} />;
    }
    render(<Page />);
    await post("Why (this|that)?");
    expect(await screen.findByText("Re: Why (this|that)?")).toBeTruthy();
    expect(screen.getAllByRole("article")).toHaveLength(2);
  });
  it("offers another try when no answer came", async () => {
    const onReply = vi.fn().mockRejectedValueOnce(new Error("offline")).mockResolvedValue(undefined);
    render(<CommentThread messages={[]} currentUser={me} assistant={atlas} onReply={onReply} />);
    await post("@Atlas hi");
    await userEvent.click(await screen.findByRole("button", { name: "Try again" }));
    expect(onReply).toHaveBeenCalledTimes(2);
    expect(screen.queryByText("No answer came back.")).toBeNull();
    expect(screen.getAllByRole("article")).toHaveLength(1);
  });
  it("folds the details of a status open", async () => {
    render(<CommentThread messages={[{ id: "1", author: { name: "A.*(" }, createdAt: "nonsense", text: "@A.*( ok", status: "Changed 4 cells", details: "C4 to C7" }]} currentUser={me} />);
    await userEvent.click(btn("Changed 4 cells"));
    expect(btn("Changed 4 cells").getAttribute("aria-expanded")).toBe("true");
  });
});

describe("MessageActions", () => {
  it("votes at once, then sends the reason and hands focus back", async () => {
    const onFeedback = vi.fn();
    render(<MessageActions text="Hi" onFeedback={onFeedback} />);
    await userEvent.click(btn("Bad answer"));
    expect(onFeedback).toHaveBeenLastCalledWith("down");
    await userEvent.click(btn("Other"));
    await userEvent.type(screen.getByRole("textbox"), "Too vague{Enter}");
    expect(onFeedback).toHaveBeenLastCalledWith("down", "Too vague");
    expect(document.activeElement).toBe(btn("Bad answer"));
    await userEvent.click(btn("Bad answer"));
    expect(onFeedback).toHaveBeenLastCalledWith(null);
  });
  it("jumps to a new version by itself, which starts without a vote", async () => {
    const onVersionChange = vi.fn();
    const { rerender } = render(<MessageActions versions={1} />);
    await userEvent.click(btn("Good answer"));
    rerender(<MessageActions versions={2} onVersionChange={onVersionChange} />);
    expect(screen.getByText("Version 2 of 2")).toBeTruthy();
    expect(btn("Good answer").getAttribute("aria-pressed")).toBe("false");
    await userEvent.click(btn("Next version"));
    expect(onVersionChange).not.toHaveBeenCalled();
    await userEvent.click(btn("Previous version"));
    expect(onVersionChange).toHaveBeenCalledExactlyOnceWith(0);
    expect(btn("Good answer").getAttribute("aria-pressed")).toBe("true");
  });
  it("copies the text, and doesn't claim it when the browser refuses", async () => {
    const onCopy = vi.fn();
    const user = userEvent.setup();
    render(<MessageActions text="Hi" onCopy={onCopy} />);
    await user.click(btn("Copy"));
    expect(await navigator.clipboard.readText()).toBe("Hi");
    expect(onCopy).toHaveBeenCalledExactlyOnceWith("Hi");
    vi.spyOn(navigator.clipboard, "writeText").mockRejectedValue(new Error("no"));
    await user.click(btn("Copy"));
    expect(await screen.findByText("Copying is blocked in this browser")).toBeTruthy();
    expect(onCopy).toHaveBeenCalledTimes(1);
  });
  it("renders with nothing", () => {
    render(<MessageActions versions={[]} actions={[]} reasons={[]} />);
    expect(screen.getByRole("group", { name: "Message actions" })).toBeTruthy();
  });
});

describe("EmailDraft", () => {
  const contacts = [{ name: "Jonas Weber", email: "j@x.co" }, { name: "Mina Ade", email: "m@x.co" }];
  it("sends the changed text to the chosen person, without the removed file", async () => {
    const onSend = vi.fn();
    render(<EmailDraft contacts={contacts} attachment="Quote.pdf" link={{ label: "Quote", href: "/q" }} tones={[{ id: "a", label: "A", body: (c) => `Hi ${c.name}` }]} onSend={onSend} />);
    await userEvent.click(btn(/Jonas/));
    await keys("{ArrowDown}{Enter}");
    await userEvent.click(btn("Remove Quote.pdf"));
    await userEvent.click(btn("Edit text"));
    await userEvent.type(screen.getByRole("textbox"), "!{Control>}{Enter}{/Control}");
    expect(onSend).toHaveBeenCalledExactlyOnceWith({ to: contacts[1], body: "Hi Mina Ade!\n\nQuote: /q", attachment: null });
    expect(screen.getByText("Sent to Mina Ade")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Undo" })).toBeNull();
  });
  it("keeps the draft when sending fails, and brings a discarded one back", async () => {
    const onDiscard = vi.fn();
    render(<EmailDraft contacts={contacts} onSend={() => Promise.reject(new Error("offline"))} onDiscard={onDiscard} />);
    await userEvent.click(btn("Send"));
    expect((await screen.findByRole("alert")).textContent).toContain("was not sent");
    await userEvent.click(btn("Discard"));
    expect(onDiscard).toHaveBeenCalledTimes(1);
    expect(document.activeElement).toBe(btn("Undo"));
    await keys("{Enter}");
    expect(document.activeElement).toBe(btn("Send"));
  });
  it("can't send to nobody", async () => {
    const onSend = vi.fn();
    render(<EmailDraft onSend={onSend} tones={[]} />);
    await userEvent.click(btn("Send"));
    expect(onSend).not.toHaveBeenCalled();
  });
});

describe("ToolCallCard", () => {
  const head = (name: string | RegExp = /^find/) => btn(name);
  const isOpen = () => head().getAttribute("aria-expanded");
  it("opens on a failure and closes on the next run, unless opened by hand", async () => {
    const onRetry = vi.fn();
    const { rerender } = render(<ToolCallCard name="find" status="running" />);
    expect(isOpen()).toBe("false");
    rerender(<ToolCallCard name="find" status="error" error="Timed out" onRetry={onRetry} />);
    expect(isOpen()).toBe("true");
    await userEvent.click(btn("Retry"));
    expect(onRetry).toHaveBeenCalledTimes(1);
    rerender(<ToolCallCard name="find" status="running" />);
    expect(isOpen()).toBe("false");
    await userEvent.click(head());
    rerender(<ToolCallCard name="find" status="success" />);
    expect(isOpen()).toBe("true");
  });
  it("times a run from startedAt and keeps the measured time", () => {
    vi.useFakeTimers();
    const { rerender } = render(<ToolCallCard name="find" status="running" startedAt={Date.now() - 2000} />);
    act(() => { vi.advanceTimersByTime(1000); });
    expect(head().textContent).toContain("3.0s");
    rerender(<ToolCallCard name="find" status="success" startedAt={Date.now() - 3000} />);
    expect(head().textContent).toContain("3.0s");
    vi.useRealTimers();
  });
  it("shows any value, loops and all", () => {
    const loop: Record<string, unknown> = { n: 1n };
    loop.self = loop;
    const same = { a: 1 };
    const { container } = render(<><ToolCallCard name="find" status="success" args={loop} result='{"ok":true}' /><ToolCallCard name="b" status="success" args={[same, same]} result={() => 1} /><ToolCallCard name="c" status="success" args="{broken" /></>);
    const code = [...container.querySelectorAll("pre")].map((p) => p.textContent);
    expect(code[0]).toContain('"self": "[circular]"');
    expect(code[1]).toBe('{\n  "ok": true\n}');
    expect(JSON.parse(code[2]!)).toEqual([same, same]);
    expect(code[4]).toBe("{broken");
  });
  it("sums a group up", async () => {
    const { rerender } = render(<ToolCallGroup><ToolCallCard name="a" status="success" duration={1200} /><ToolCallCard name="b" status="error" duration={800} /></ToolCallGroup>);
    const group = btn(/Used 2 tools/);
    expect(group.textContent).toContain("1 failed");
    expect(group.textContent).toContain("2.0s");
    await userEvent.click(group);
    expect(group.getAttribute("aria-expanded")).toBe("true");
    rerender(<ToolCallGroup />);
    expect(within(btn(/Used 0 tools/)).queryByText("2.0s")).toBeNull();
  });
});

it("renders open pickers on the server", () => {
  const html = renderToString(<><DatePicker label="Day" defaultOpen today={new Date(2026, 0, 1)} /><ColorPicker defaultOpen /><TimePicker label="At" defaultValue="09:00" /></>);
  expect(html).toContain("January 2026");
});
