import { act, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AIAnswer } from "../components/ai-answer";
import { ChatComposer } from "../components/chat-composer";
import { CitedAnswer } from "../components/cited-answer";
import { CommentsPanel } from "../components/comments-panel";
import { MailCompose } from "../components/mail-compose";
import { ModelPicker } from "../components/model-picker";
import { PromptHistory } from "../components/prompt-history";
import { ReasoningSummary } from "../components/reasoning-summary";
import { ResponseStream } from "../components/response-stream";
import { ThinkingState } from "../components/thinking-state";
import { VoiceSession } from "../components/voice-session";
import { WritingAssistant } from "../components/writing-assistant";

const text = (el: Element | null) => el?.textContent?.replace(/\s+/g, " ").trim();

describe("AIAnswer", () => {
  const sources = [{ name: "Docs", title: "Limits", snippet: "Ten per second" }, { name: "Forum", title: "Tricks" }];
  it("reads the markup, leaves unknown citations as text, and never as HTML", () => {
    const { container } = render(<AIAnswer animate={false} sources={sources} answer={"Ten **per second** [1, 2].\n\n- <img src=x onerror=alert(1)>\n- see [9]"} />);
    expect(container.querySelector("strong")?.textContent).toBe("per second");
    expect(screen.getByRole("button", { name: "Sources 1, 2: Docs; Forum" })).toBeTruthy();
    expect(container.querySelector("img")).toBeNull();
    expect(container.querySelector(".ami-answer__text ul")?.textContent).toBe("<img src=x onerror=alert(1)>see [9]");
  });
  it("shows a source on focus, closes on Escape, asks why after a thumbs down", async () => {
    const onFeedback = vi.fn();
    render(<AIAnswer animate={false} sources={sources} answer="Ten [1]" onFeedback={onFeedback} />);
    act(() => screen.getByRole("button", { name: "Source 1: Docs" }).focus());
    expect(screen.getByRole("tooltip").textContent).toContain("Ten per second");
    await userEvent.keyboard("{Escape}");
    expect(screen.queryByRole("tooltip")).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: "Not helpful" }));
    expect(onFeedback).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole("button", { name: "Too long" }));
    expect(onFeedback).toHaveBeenCalledExactlyOnceWith("down", "Too long");
  });
  it("renders with nothing", () => { render(<AIAnswer answer="" />); });
  describe("writing", () => {
    beforeEach(() => { vi.useFakeTimers(); });
    afterEach(() => { vi.useRealTimers(); });
    it("goes word by word, stops, and starts over with a new text", () => {
      const body = () => text(document.querySelector(".ami-answer__text"));
      const { rerender } = render(<AIAnswer speed={20} answer="one two **three four** five" />);
      act(() => { vi.advanceTimersByTime(150); });
      expect(body()).toBe("one two three");
      fireEvent.click(screen.getByRole("button", { name: "Stop" }));
      act(() => { vi.advanceTimersByTime(1000); });
      expect(body()).toBe("one two three");
      expect(screen.getByRole("button", { name: "Copy" })).toBeTruthy();
      rerender(<AIAnswer speed={20} answer="other" streaming />);
      act(() => { vi.advanceTimersByTime(500); });
      expect(body()).toBe("other");
      expect(screen.getByRole("button", { name: "Stop" })).toBeTruthy();
    });
  });
});

describe("CitedAnswer", () => {
  const sources = [{ id: "a", site: "Alpha", title: "One", quote: "Costs (net) rose." , highlight: ["(net)"] }, { id: "b", site: "Beta", title: "Two" }];
  it("opens a quote from its number, marks the phrase and closes on Escape", async () => {
    const onPreviewChange = vi.fn();
    const { container } = render(<CitedAnswer sources={sources} segments={[{ text: "Costs rose.", cite: ["ghost", "a"] }]} onPreviewChange={onPreviewChange} />);
    await userEvent.click(container.querySelector(".ami-cited__num")!);
    expect(onPreviewChange).toHaveBeenLastCalledWith("a");
    expect(container.querySelector("mark")?.textContent).toBe("(net)");
    expect(container.querySelectorAll(".ami-cited__num")).toHaveLength(1);
    await userEvent.keyboard("{Escape}");
    expect(onPreviewChange).toHaveBeenLastCalledWith(null);
    expect(document.activeElement?.textContent).toContain("Alpha");
    await userEvent.keyboard("{ArrowDown}");
    expect(document.activeElement?.textContent).toContain("Beta");
  });
  it("renders with nothing", () => { render(<CitedAnswer segments={[]} sources={[]} />); });
});

describe("ResponseStream", () => {
  it("holds back the half word, keeps code apart and puts steers between words", () => {
    const { container } = render(<ResponseStream status="streaming" text={"Hello big world\n```ts\nlet a\n```\nand mo"} bends={[{ at: 7, text: "short" }]} />);
    expect([...container.querySelectorAll(".ami-stream__text > *")].map(text)).toEqual(["Hello big", "short", "world", "let a", "and"]);
  });
  it("stops on Escape, but not from a text field", () => {
    const onStop = vi.fn();
    const { rerender } = render(<><input /><ResponseStream status="streaming" text="Hi " onStop={onStop} /></>);
    fireEvent.keyDown(screen.getByRole("textbox"), { key: "Escape" });
    expect(onStop).not.toHaveBeenCalled();
    fireEvent.keyDown(document.body, { key: "Escape" });
    expect(onStop).toHaveBeenCalledOnce();
    rerender(<><input /><ResponseStream status="done" text="Hi " onStop={onStop} /></>);
    fireEvent.keyDown(document.body, { key: "Escape" });
    expect(onStop).toHaveBeenCalledOnce();
  });
  it("speaks whole sentences and moves focus to what replaces Stop", () => {
    vi.useFakeTimers();
    const props = { onStop: () => {}, onContinue: () => {} };
    const { container, rerender } = render(<ResponseStream status="streaming" text="" {...props} />);
    const spoken = container.querySelector("[aria-live]")!;
    act(() => screen.getByRole("button", { name: "Stop" }).focus());
    rerender(<ResponseStream status="streaming" text="One is done. Two is" {...props} />);
    expect(spoken.textContent).toBe("");
    act(() => { vi.advanceTimersByTime(2000); });
    expect(spoken.textContent).toBe("One is done.");
    rerender(<ResponseStream status="stopped" text="One is done. Two is" {...props} />);
    act(() => { vi.advanceTimersByTime(0); });
    expect(spoken.textContent).toBe("Two is");
    expect(document.activeElement?.textContent).toBe("Continue");
    vi.useRealTimers();
  });
  it("renders with nothing", () => { render(<ResponseStream status="done" text="" />); });
});

describe("ChatComposer", () => {
  const box = () => screen.getByRole("textbox", { name: "Message" }) as HTMLTextAreaElement;
  it("sends on Enter with the picked model, never while composing", async () => {
    const onSend = vi.fn();
    render(<ChatComposer onSend={onSend} models={[{ id: "a", name: "Alpha" }, { id: "b", name: "Beta" }]} />);
    await userEvent.click(screen.getByRole("button", { name: /Model:\s*Alpha/ }));
    await userEvent.keyboard("{ArrowDown}{Enter}");
    expect(document.activeElement?.textContent).toContain("Beta");
    await userEvent.type(box(), "hi{Shift>}{Enter}{/Shift}there");
    fireEvent.keyDown(box(), { key: "Enter", isComposing: true });
    fireEvent.keyDown(box(), { key: "Enter", keyCode: 229 });
    expect(onSend).not.toHaveBeenCalled();
    await userEvent.keyboard("{Enter}");
    expect(onSend).toHaveBeenCalledExactlyOnceWith("hi\nthere", { model: "b" });
    expect(box().value).toBe("");
  });
  it("keeps the apps list open while toggling, and leaves a folder picked twice", async () => {
    const onAppsChange = vi.fn();
    const onFolderChange = vi.fn();
    render(<ChatComposer apps={[{ id: "m", name: "Mail" }, { id: "c", name: "Calendar" }]} connectedApps={["m"]} onAppsChange={onAppsChange} folders={["web"]} folder="web" onFolderChange={onFolderChange} />);
    await userEvent.click(screen.getByRole("button", { name: "Mail" }));
    await userEvent.keyboard("c {Home} {Escape}");
    expect(onAppsChange.mock.calls).toEqual([[["m", "c"]], [["c"]]]);
    expect(screen.queryByRole("menu")).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: /web/ }));
    await userEvent.keyboard("{Enter}");
    expect(onFolderChange).toHaveBeenCalledWith(null);
  });
  it("dictates into the draft and gives the old text back on Escape", async () => {
    let live: { onresult?: (e: unknown) => void } = {};
    class Fake { constructor() { live = this as typeof live; } start() {} stop() {} abort() {} }
    vi.stubGlobal("webkitSpeechRecognition", Fake);
    render(<ChatComposer />);
    await userEvent.type(box(), "Dear");
    await userEvent.click(screen.getByRole("button", { name: "Dictate" }));
    act(() => live.onresult?.({ results: [[{ transcript: "all of you" }]] }));
    expect(box().value).toBe("Dear all of you");
    await userEvent.keyboard("{Escape}");
    expect(box().value).toBe("Dear");
    vi.unstubAllGlobals();
  });
  it("renders with nothing, and without a microphone", () => {
    render(<ChatComposer models={[]} />);
    expect(screen.getAllByRole("button")).toHaveLength(1);
  });
});

describe("ModelPicker", () => {
  const models = [{ id: "a", name: "Alpha", speed: 2, quality: 9, cost: 1, latencyMs: 1000, pricePerM: 5 }, { id: "b", name: "Beta" }];
  it("picks from the keyboard and returns to the button", async () => {
    const onChange = vi.fn();
    render(<ModelPicker models={models} onChange={onChange} />);
    screen.getByRole("button").focus();
    await userEvent.keyboard("{ArrowDown}");
    expect(document.activeElement?.getAttribute("role")).toBe("listbox");
    await userEvent.keyboard("{ArrowDown}{Enter}");
    expect(onChange).toHaveBeenCalledExactlyOnceWith("b");
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.activeElement?.textContent).toContain("Beta");
  });
  it("multiplies the wait by the effort, and only shows effort while thinking", async () => {
    render(<ModelPicker models={models} defaultOpen />);
    expect(screen.queryByRole("radiogroup")).toBeNull();
    expect(screen.getByText("1.0s")).toBeTruthy();
    await userEvent.click(screen.getByRole("switch", { name: "Extended thinking" }));
    expect(screen.getByText("2.5s")).toBeTruthy();
    screen.getByRole("radio", { name: "Medium" }).focus();
    await userEvent.keyboard("{ArrowRight}");
    expect(screen.getByText("4.0s")).toBeTruthy();
    expect(document.activeElement?.textContent).toBe("High");
    await userEvent.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).toBeNull();
  });
  it("renders with nothing", () => { render(<ModelPicker models={[]} defaultOpen />); });
});

describe("ThinkingState", () => {
  it("reveals step by step, reports the time once, and folds", () => {
    vi.useFakeTimers();
    const onDone = vi.fn();
    render(<ThinkingState stepMs={1000} onDone={onDone} steps={[{ kind: "step", label: "One" }, { kind: "search", label: "Two", moreSources: [{ label: "x.org" }] }]} />);
    expect(screen.queryByText("Two")).toBeNull();
    act(() => { vi.advanceTimersByTime(1000); });
    expect(screen.getByRole("status").textContent).toBe("Two");
    fireEvent.click(screen.getByRole("button", { name: "+1 more" }));
    expect(document.activeElement?.textContent).toBe("x.org");
    act(() => { vi.advanceTimersByTime(9000); });
    expect(onDone).toHaveBeenCalledExactlyOnceWith(2);
    fireEvent.click(screen.getByRole("button", { name: /Worked for\s*2\.0s/ }));
    expect(screen.queryByRole("list")).toBeNull();
    vi.useRealTimers();
  });
  it("renders with nothing", () => { render(<ThinkingState steps={[]} />); });
});

describe("CommentsPanel", () => {
  const me = { name: "Mia" };
  const edit = { id: "e", author: { name: "Jo" }, createdAt: 1, text: "/edit Shorten it" };
  it("runs an edit, and offers another try when it fails", async () => {
    const onRunEdit = vi.fn().mockRejectedValueOnce(new Error("no")).mockResolvedValueOnce(undefined);
    render(<CommentsPanel comments={[edit]} currentUser={me} onRunEdit={onRunEdit} />);
    await userEvent.click(screen.getByRole("button", { name: "Run edit" }));
    await userEvent.click(await screen.findByRole("button", { name: "Try again" }));
    expect(await screen.findByText("Applied")).toBeTruthy();
    expect(onRunEdit.mock.calls[1][0].id).toBe("e");
  });
  it("adds a comment once, even after the parent stores it, and resolves it", async () => {
    const onAdd = vi.fn();
    const onResolve = vi.fn();
    const { rerender } = render(<CommentsPanel comments={[]} currentUser={me} onAdd={onAdd} />);
    await userEvent.type(screen.getByRole("textbox"), "Nice <b>{Enter}");
    const saved = onAdd.mock.calls[0][0];
    expect(saved).toMatchObject({ author: me, text: "Nice <b>" });
    rerender(<CommentsPanel comments={[saved]} currentUser={me} onResolve={onResolve} />);
    expect(screen.getAllByRole("article")).toHaveLength(1);
    await userEvent.click(screen.getByRole("button", { name: /Resolve/ }));
    expect(onResolve.mock.calls[0][1]).toBe(true);
    expect(screen.queryByRole("article")).toBeNull();
    await userEvent.click(screen.getByRole("tab", { name: /Resolved/ }));
    expect(screen.getAllByRole("article")).toHaveLength(1);
  });
  it("renders with nothing, and with a broken date", () => { render(<><CommentsPanel comments={[]} currentUser={me} /><CommentsPanel comments={[{ ...edit, createdAt: "soon" }]} currentUser={{ name: "" }} /></>); });
});

describe("WritingAssistant", () => {
  const box = () => screen.getByRole("textbox");
  it("answers, and keeps the message when the answer fails", async () => {
    const respond = vi.fn().mockRejectedValueOnce(new Error("no")).mockResolvedValueOnce("Short.");
    render(<WritingAssistant respond={respond} suggestions={["Shorten"]} />);
    await userEvent.click(screen.getByRole("button", { name: "Shorten" }));
    await userEvent.click(await screen.findByRole("button", { name: "Try again" }));
    expect(await screen.findByText("Short.")).toBeTruthy();
    expect(respond.mock.calls).toEqual([["Shorten"], ["Shorten"]]);
    expect(screen.queryByRole("button", { name: "Try again" })).toBeNull();
  });
  it("sends what was dictated when listening ends, and says when nothing was heard", async () => {
    let live: Record<string, (e?: unknown) => void> = {};
    class Fake { constructor() { live = this as unknown as typeof live; } start() {} stop() { live.onend(); } abort() {} }
    vi.stubGlobal("SpeechRecognition", Fake);
    const respond = vi.fn(() => "Done.");
    render(<WritingAssistant respond={respond} />);
    await userEvent.click(screen.getByRole("button", { name: "Dictate" }));
    act(() => live.onresult({ results: [Object.assign([{ transcript: "Write to " }], { isFinal: true }), [{ transcript: "Sam" }]] }));
    expect((box() as HTMLTextAreaElement).value).toBe("Write to Sam");
    await userEvent.click(screen.getByRole("button", { name: "Stop dictating" }));
    expect(respond).toHaveBeenCalledExactlyOnceWith("Write to Sam");
    await userEvent.click(screen.getByRole("button", { name: "Dictate" }));
    act(() => { live.onerror({ error: "no-speech" }); live.onend(); });
    expect(respond).toHaveBeenCalledOnce();
    expect(screen.getByRole("status").textContent).toContain("Nothing was heard");
    vi.unstubAllGlobals();
  });
  it("drops a late answer after New chat", async () => {
    let finish = (_: string) => {};
    render(<WritingAssistant respond={() => new Promise<string>((r) => { finish = r; })} />);
    await userEvent.type(box(), "Hello{Enter}");
    await userEvent.click(screen.getByRole("button", { name: "New chat" }));
    await act(async () => finish("Too late"));
    expect(screen.queryByText("Too late")).toBeNull();
    expect(document.activeElement).toBe(box());
  });
  it("renders with nothing", () => { render(<WritingAssistant respond={() => ""} suggestions={[]} speech="off" />); });
});

describe("ReasoningSummary", () => {
  const steps = [
    { id: "1", kind: "search", label: "Looked", model: "a", ms: 1000 }, { id: "2", kind: "search", model: "b", ms: 2000 },
    { id: "3", kind: "constructor", model: "a", ms: Number.NaN }, { id: "4", kind: "code", model: "a", ms: 1500 },
  ];
  it("adds time up per kind and model, and holds broken data", () => {
    render(<ReasoningSummary steps={steps} models={[{ id: "a", name: "Alpha", effort: "high" }]} />);
    expect(screen.getByRole("heading").textContent).toBe("Reasoned for 4.5s");
    expect(screen.getByRole("img").getAttribute("aria-label")).toBe("Time by kind: Searching 3.0s, constructor 0.0s, Coding 1.5s");
    expect(screen.getByRole("button", { name: /Alpha.*high effort.*2\.5s/ })).toBeTruthy();
  });
  it("walks the kinds with one tab stop, and Escape closes a list back to its button", async () => {
    render(<ReasoningSummary steps={steps} sources={[{ name: "Docs" }]} sourceCount={3} />);
    await userEvent.tab();
    await userEvent.keyboard("{ArrowDown}");
    expect(document.activeElement?.textContent).toContain("Coding");
    await userEvent.tab();
    await userEvent.tab();
    await userEvent.keyboard("{Enter}");
    expect(screen.getByText("2 more not listed")).toBeTruthy();
    expect(screen.getByRole("button", { name: "3 sources" }).getAttribute("aria-expanded")).toBe("true");
    await userEvent.keyboard("{Escape}");
    expect(document.activeElement?.getAttribute("aria-expanded")).toBe("false");
    expect(document.activeElement?.textContent).toBe("3 sources");
  });
  it("counts a running step on its own", () => {
    vi.useFakeTimers();
    render(<ReasoningSummary running steps={[{ id: "1", kind: "code", running: true }]} estimate={9000} />);
    act(() => { vi.advanceTimersByTime(3000); });
    expect(screen.getByRole("heading").textContent).toBe("Reasoning for 3.0s");
    vi.useRealTimers();
  });
  it("renders with nothing", () => { render(<ReasoningSummary steps={[]} />); });
});

describe("PromptHistory", () => {
  const turns = [{ id: "a", prompt: "First" }, { id: "b", parent: "a", prompt: "Second" }, { id: "c", parent: "a", prompt: "Other" }];
  it("branches an edit, and moves focus to the new version", async () => {
    const onEdit = vi.fn();
    const { rerender } = render(<PromptHistory turns={turns} onEdit={onEdit} />);
    expect(screen.getByRole("button", { name: /Other.*version\s*v2/ }).getAttribute("aria-current")).toBe("true");
    await userEvent.tab();
    await userEvent.keyboard("{Enter}");
    expect((screen.getByRole("button", { name: "Send" }) as HTMLButtonElement).disabled).toBe(true);
    await userEvent.keyboard(" one{Enter}");
    expect(onEdit).toHaveBeenCalledExactlyOnceWith(turns[2], "Other one");
    rerender(<PromptHistory turns={[...turns, { id: "d", parent: "a", prompt: "Other one" }]} onEdit={onEdit} />);
    expect(document.activeElement?.textContent).toContain("v3");
  });
  it("opens a version that was left, and Escape leaves the edit box", async () => {
    const onOpen = vi.fn();
    render(<PromptHistory turns={turns} onOpen={onOpen} onEdit={() => {}} />);
    await userEvent.click(screen.getByRole("button", { name: /Second.*a version you left/ }));
    expect(onOpen).toHaveBeenCalledWith(turns[1]);
    await userEvent.click(screen.getByRole("button", { name: /First/ }));
    await userEvent.keyboard("{Escape}");
    expect(screen.queryByRole("textbox")).toBeNull();
    expect(document.activeElement?.textContent).toContain("First");
  });
  it("renders with nothing, and with parents that loop or are missing", () => {
    render(<><PromptHistory turns={[]} /><PromptHistory turns={[{ id: "x", parent: "y", prompt: "" }, { id: "y", parent: "x", prompt: "Y" }, { id: "z", parent: "gone", prompt: "Z" }]} /></>);
    expect(screen.getAllByRole("listitem")).toHaveLength(3);
  });
});

describe("MailCompose", () => {
  const from = { id: "me", name: "Me" };
  const noah = { id: "n", name: "Noah", email: "noah@x.io" };
  const lines = [["Hi ", { variable: "name" }], [], [{ chip: "Book", href: "https://x.io" }]];
  const message = () => screen.getByRole("textbox", { name: "Message" }) as HTMLTextAreaElement;
  it("writes the draft in, then hands it over", () => {
    vi.useFakeTimers();
    const onWritten = vi.fn();
    const props = { from, lines, subject: "Yo", to: [noah], speed: 1, onWritten };
    const { rerender } = render(<MailCompose {...props} writing />);
    const step = () => act(() => { vi.advanceTimersByTime(1); });
    for (let i = 0; i < 10; i++) step(); // with a beat after the subject
    expect(message().value).toBe("Hi ");
    expect(message().readOnly).toBe(true);
    step();
    expect(message().value).toBe("Hi {name}");
    for (let i = 0; i < 90; i++) step();
    expect(onWritten).toHaveBeenCalledOnce();
    rerender(<MailCompose {...props} writing={false} />);
    fireEvent.change(message(), { target: { value: "Mine" } });
    rerender(<MailCompose {...props} lines={[...lines]} writing={false} />);
    expect(message().value).toBe("Mine");
    vi.useRealTimers();
  });
  it("adds a contact and typed addresses, and sends what is there", async () => {
    const onSend = vi.fn();
    render(<MailCompose from={from} lines={lines} contacts={[noah]} onSend={onSend} />);
    expect((screen.getByRole("button", { name: "Send" }) as HTMLButtonElement).disabled).toBe(true);
    await userEvent.click(screen.getByRole("button", { name: "Add" }));
    await userEvent.keyboard("noa{Enter}");
    await userEvent.keyboard("{Enter}nope{Enter}");
    expect(screen.getByRole("alert").textContent).toContain("nope");
    await userEvent.clear(screen.getByRole("combobox"));
    await userEvent.keyboard("a@b.co, c@d.co{Enter}");
    await userEvent.click(screen.getByRole("button", { name: "Send" }));
    const mail = onSend.mock.calls[0][0];
    expect(mail.to.map((p: { name: string }) => p.name)).toEqual(["Noah", "a@b.co", "c@d.co"]);
    expect(mail.text).toBe("Hi {name}\n\nBook: https://x.io");
  });
  it("selects the next placeholder, and undoes a discard", async () => {
    render(<MailCompose from={from} to={[noah]} lines={lines} onDiscard={() => {}} />);
    await userEvent.click(screen.getByRole("button", { name: "1 placeholder to fill" }));
    expect(message().value.slice(message().selectionStart, message().selectionEnd)).toBe("{name}");
    await userEvent.click(screen.getByRole("button", { name: "Discard" }));
    expect(message().value).toBe("");
    await userEvent.click(screen.getByRole("button", { name: "Undo" }));
    expect(message().value).toContain("{name}");
  });
  it("renders with nothing", () => { render(<MailCompose from={{ id: "", name: "" }} lines={[]} />); });
});

describe("VoiceSession", () => {
  const agent = { id: "a", name: "Atlas" };
  const turns = [
    { id: "1", speaker: "person" as const, text: "Hello" }, { id: "2", speaker: "agent" as const, text: "Hi there", responseMs: 500 },
    { id: "3", speaker: "person" as const, text: "Help" }, { id: "4", speaker: "agent" as const, text: "Sure thing", responseMs: 1000, spoken: 4, latency: [{ label: "Model", ms: 700 }, { label: "Voice", ms: 300 }] },
  ];
  it("measures against the budget and only reads out turns that are over", () => {
    const { container, rerender } = render(<VoiceSession agent={agent} status="speaking" turns={turns} />);
    expect(screen.getByText("200 ms over the budget, median 750 ms")).toBeTruthy();
    expect(screen.getByRole("img", { name: /Model 700 ms, Voice 300 ms/ })).toBeTruthy();
    const spoken = container.querySelector("[aria-live]")!;
    expect(spoken.textContent).toBe("You: Help");
    rerender(<VoiceSession agent={agent} status="listening" turns={[...turns.slice(0, 3), { ...turns[3], interrupted: true }]} />);
    expect(spoken.textContent).toBe("Atlas: Sure");
  });
  it("counts while thinking, and leaves paused time out of the call", () => {
    vi.useFakeTimers();
    const startedAt = Date.now();
    const { rerender } = render(<VoiceSession agent={agent} status="thinking" turns={[]} startedAt={startedAt} />);
    act(() => { vi.advanceTimersByTime(900); });
    expect(screen.getByText("900 ms")).toBeTruthy();
    rerender(<VoiceSession agent={agent} status="listening" turns={[]} startedAt={startedAt} paused />);
    act(() => { vi.advanceTimersByTime(10_000); });
    rerender(<VoiceSession agent={agent} status="listening" turns={[]} startedAt={startedAt} />);
    act(() => { vi.advanceTimersByTime(2100); });
    expect(screen.getByText("0:02")).toBeTruthy();
    vi.useRealTimers();
  });
  it("walks the settings, keeps toggles open and returns focus", async () => {
    const onSelect = vi.fn();
    render(<VoiceSession agent={agent} status="listening" turns={[]} settings={[{ items: [{ id: "x", label: "One" }, { id: "y", label: "Two", checked: true, onSelect }] }]} />);
    await userEvent.click(screen.getByRole("button", { name: "Call settings" }));
    await userEvent.keyboard("{ArrowDown}{Enter}");
    expect(onSelect).toHaveBeenCalledOnce();
    expect(screen.getByRole("menu")).toBeTruthy();
    await userEvent.keyboard("{Escape}");
    expect(screen.queryByRole("menu")).toBeNull();
    expect(document.activeElement?.getAttribute("aria-label")).toBe("Call settings");
  });
  it("renders with nothing", () => { render(<VoiceSession agent={{ id: "", name: "" }} status="ended" turns={[]} levels={{ person: Number.NaN }} />); });
});
