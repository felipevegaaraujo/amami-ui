import { act, createEvent, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createRef, useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Button } from "../components/button";
import { Checkbox } from "../components/checkbox";
import { FormField } from "../components/form-field";
import { IconButton } from "../components/icon-button";
import { NumberInput } from "../components/number-input";
import { OtpInput } from "../components/otp-input";
import { Rating } from "../components/rating";
import { SegmentedControl } from "../components/segmented-control";
import { Select } from "../components/select";
import { Switch } from "../components/switch";
import { TextArea } from "../components/text-area";
import { TextField } from "../components/text-field";
import { ToggleGroup } from "../components/toggle-group";

afterEach(() => { vi.useRealTimers(); });
const abc = ["Ada", "Bo", "Cleo"].map((label) => ({ value: label.toLowerCase(), label }));
/** What the form would send. */
const sent = () => Object.fromEntries(new FormData(document.querySelector("form")!));
const inForm = (children: React.ReactNode, onSubmit = vi.fn()) => {
  render(<form onSubmit={(e) => { e.preventDefault(); onSubmit(sent()); }}>{children}<button>Send</button><button type="reset">Reset</button></form>);
  return onSubmit;
};

describe("Button", () => {
  it("ignores clicks and submits while loading, but keeps its focus", async () => {
    const onClick = vi.fn();
    const onSubmit = vi.fn((e: React.FormEvent) => e.preventDefault());
    const form = (loading: boolean) => <form onSubmit={onSubmit}><Button loading={loading} onClick={onClick}>Save</Button></form>;
    const { rerender } = render(form(false));
    const button = screen.getByRole("button", { name: "Save" });
    await userEvent.click(button);
    rerender(form(true));
    await userEvent.click(button);
    await userEvent.keyboard("{Enter}");
    expect([onClick.mock.calls.length, onSubmit.mock.calls.length]).toEqual([1, 1]);
    expect(document.activeElement).toBe(button);
    expect(button.getAttribute("aria-busy")).toBe("true");
  });
  it("passes on ref and native props, and renders with nothing in it", () => {
    const ref = createRef<HTMLButtonElement>();
    render(<Button ref={ref} type="button" name="go" aria-label="Empty" />);
    expect(ref.current).toBe(screen.getByRole("button", { name: "Empty" }));
    expect(ref.current!.name).toBe("go");
  });
});

describe("IconButton", () => {
  it("is named by its label and only a toggle when asked to be", () => {
    render(<><IconButton icon={null} label="Filter" /><IconButton icon={null} label="Pin" title="" pressed={false} /></>);
    expect(screen.getByRole("button", { name: "Filter" }).hasAttribute("aria-pressed")).toBe(false);
    expect(screen.getByTitle("Filter")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Pin", pressed: false }).hasAttribute("title")).toBe(false);
  });
});

describe("ToggleGroup", () => {
  it("keeps the items' order, and arrows only move the focus past disabled ones", async () => {
    const onChange = vi.fn();
    render(<ToggleGroup aria-label="Show" items={[abc[0], { ...abc[1], disabled: true }, abc[2]]} defaultValue={["cleo"]} onChange={onChange} />);
    await userEvent.tab();
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Cleo" }));
    await userEvent.keyboard("{ArrowRight}");
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Ada" }));
    expect(onChange).not.toHaveBeenCalled();
    await userEvent.keyboard(" ");
    expect(onChange).toHaveBeenLastCalledWith(["ada", "cleo"]);
  });
  it("clears a single choice when it is pressed again", async () => {
    const onChange = vi.fn();
    render(<ToggleGroup type="single" items={abc} onChange={onChange} />);
    const ada = screen.getByRole("button", { name: "Ada" });
    await userEvent.click(ada);
    await userEvent.click(ada);
    expect(onChange.mock.calls).toEqual([["ada"], [null]]);
  });
  it("renders with nothing to show", () => { render(<ToggleGroup items={[]} />); });
});

describe("SegmentedControl", () => {
  it("picks with the arrows, wraps and skips disabled options", async () => {
    const onChange = vi.fn();
    render(<SegmentedControl aria-label="Who" options={[{ ...abc[0], disabled: true }, abc[1], { ...abc[2], count: 3 }]} onChange={onChange} />);
    await userEvent.tab();
    expect(document.activeElement).toBe(screen.getByRole("radio", { name: "Bo", checked: true }));
    await userEvent.keyboard("{ArrowDown}{ArrowRight}{End}");
    expect(onChange.mock.calls).toEqual([["cleo"], ["bo"], ["cleo"]]);
    expect(document.activeElement).toBe(screen.getByRole("radio", { name: "Cleo 3", checked: true }));
  });
  it("is a tab list that leaves up and down alone, and stays put when controlled", async () => {
    const onChange = vi.fn();
    render(<SegmentedControl kind="tabs" value="ada" options={abc.map((o) => ({ ...o, controls: `panel-${o.value}` }))} onChange={onChange} />);
    const ada = screen.getByRole("tab", { name: "Ada", selected: true });
    ada.focus();
    await userEvent.keyboard("{ArrowDown}");
    expect(onChange).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole("tab", { name: "Bo" }));
    expect(onChange).toHaveBeenCalledWith("bo");
    expect(ada.getAttribute("aria-selected")).toBe("true");
    expect(ada.getAttribute("aria-controls")).toBe("panel-ada");
  });
  it("renders with nothing to show", () => { render(<><SegmentedControl options={[]} /><SegmentedControl options={abc} value="gone" /></>); });
});

describe("Checkbox", () => {
  it("stays mixed until the owner says otherwise, and links its texts", async () => {
    render(<Checkbox label="All" indeterminate description="Three topics" error="Pick one" />);
    const box = screen.getByRole<HTMLInputElement>("checkbox", { name: "All" });
    await userEvent.click(screen.getByText("All"));
    expect(box.indeterminate).toBe(true);
    expect(box.getAttribute("aria-describedby")!.split(" ").map((id) => document.getElementById(id)!.textContent)).toEqual(["Three topics", "Pick one"]);
    expect(box.getAttribute("aria-invalid")).toBe("true");
  });
  it("sends and resets with its form", async () => {
    inForm(<Checkbox name="terms" value="yes" label="Terms" />);
    await userEvent.click(screen.getByLabelText("Terms"));
    expect(sent()).toEqual({ terms: "yes" });
    await userEvent.click(screen.getByText("Reset"));
    expect(sent()).toEqual({});
  });
  it("renders without a label", () => { render(<Checkbox aria-label="Row 1" />); expect(screen.getByRole("checkbox", { name: "Row 1" })).toBeTruthy(); });
});

describe("Switch", () => {
  it("toggles from its label and passes native props on", async () => {
    const onChange = vi.fn();
    const ref = createRef<HTMLInputElement>();
    render(<Switch ref={ref} label="Digest" description="Every morning" name="digest" onChange={(e) => onChange(e.target.checked)} />);
    await userEvent.click(screen.getByText("Digest"));
    expect(onChange).toHaveBeenCalledWith(true);
    expect(ref.current).toBe(screen.getByRole("switch", { name: "Digest", checked: true }));
  });
  it("renders with nothing beside it", () => { render(<Switch aria-label="On" />); });
});

describe("Rating", () => {
  it("moves with the arrows, never below one, and clears", async () => {
    const onValueChange = vi.fn();
    render(<Rating defaultValue={2} onValueChange={onValueChange} />);
    await userEvent.tab();
    await userEvent.keyboard("{ArrowLeft}{ArrowLeft}{End}{Delete}{ArrowRight}");
    expect(onValueChange.mock.calls.flat()).toEqual([1, 5, null, 1]);
    await userEvent.click(screen.getByRole("radio", { name: "1 out of 5" }));
    expect(onValueChange).toHaveBeenLastCalledWith(null);
  });
  it("reads halves as one picture and survives odd numbers", () => {
    render(<><Rating readOnly value={4.5} /><Rating readOnly value={9} max={3} /><Rating readOnly value={NaN} /><Rating max={0} value={-2} /><Rating variant="thumbs" readOnly /></>);
    expect(screen.getAllByRole("img").map((n) => n.getAttribute("aria-label"))).toEqual(["4.5 out of 5", "3 out of 3", "No rating", "No rating"]);
  });
  it("holds the form back until it is rated", async () => {
    const onSubmit = inForm(<Rating variant="thumbs" name="vote" required requiredMessage="Rate it" />);
    await userEvent.click(screen.getByText("Send"));
    expect(onSubmit).not.toHaveBeenCalled();
    expect(screen.getByText("Rate it")).toBeTruthy();
    await userEvent.click(screen.getByRole("radio", { name: "Bad response" }));
    await userEvent.click(screen.getByText("Send"));
    expect(onSubmit).toHaveBeenCalledWith({ vote: "down" });
  });
});

describe("Select", () => {
  const options = [abc[0], { ...abc[1], disabled: true }, abc[2], { value: "sp", label: "São Paulo" }];
  it("opens, skips disabled options, picks and closes with the keyboard", async () => {
    const onChange = vi.fn();
    render(<Select label="Owner" options={options} onChange={onChange} />);
    const box = screen.getByRole("combobox", { name: "Owner" });
    await userEvent.tab();
    await userEvent.keyboard("{ArrowDown}{ArrowDown}");
    expect(document.getElementById(box.getAttribute("aria-activedescendant")!)!.textContent).toBe("Cleo");
    await userEvent.keyboard("{Enter}");
    expect(onChange).toHaveBeenCalledWith("cleo", options[2]);
    expect(box.getAttribute("aria-expanded")).toBe("false");
    await userEvent.keyboard("sao{Enter}");
    expect(box.textContent).toBe("São Paulo");
    await userEvent.keyboard("{ArrowDown}{Home}{Escape}");
    expect(box.textContent).toBe("São Paulo");
    expect(document.activeElement).toBe(box);
  });
  it("is sent, required and reset like a native select", async () => {
    const onSubmit = inForm(<Select label="Owner" name="owner" required options={options} />);
    await userEvent.click(screen.getByText("Send"));
    expect(onSubmit).not.toHaveBeenCalled();
    const box = screen.getByRole("combobox");
    expect(document.activeElement).toBe(box);
    expect(document.getElementById(box.getAttribute("aria-describedby")!)!.textContent).toBe("Choose an option.");
    await userEvent.click(box);
    await userEvent.click(document.querySelector('[role="option"]')!);
    await userEvent.click(screen.getByText("Send"));
    expect(onSubmit).toHaveBeenCalledWith({ owner: "ada" });
    await userEvent.click(screen.getByText("Reset"));
    expect(sent()).toEqual({ owner: "" });
  });
  it("renders with nothing to show", async () => {
    render(<Select aria-label="None" options={[]} value="gone" />);
    await userEvent.click(screen.getByRole("combobox"));
    await userEvent.keyboard("{ArrowDown}x{End}{Enter}");
  });
});

describe("NumberInput", () => {
  const setup = (props: React.ComponentProps<typeof NumberInput>) => {
    const onValueChange = vi.fn();
    render(<NumberInput aria-label="N" onValueChange={onValueChange} {...props} />);
    return { onValueChange, field: screen.getByRole<HTMLInputElement>("spinbutton") };
  };
  it("lands steps on multiples from min, without fraction noise, inside its bounds", async () => {
    const { onValueChange, field } = setup({ defaultValue: 0.25, min: 0, max: 0.55, step: 0.1 });
    field.focus();
    await userEvent.keyboard("{ArrowUp}{ArrowUp}{ArrowUp}{ArrowUp}{ArrowUp}{ArrowDown}{Home}");
    expect(onValueChange.mock.calls.flat()).toEqual([0.3, 0.4, 0.5, 0.55, 0.5, 0]);
  });
  it("reads what is typed in the reader's own format, clamps it, and Escape drops it", async () => {
    const { onValueChange, field } = setup({ locale: "de-DE", defaultValue: 4000, max: 9000, unit: "Tokens" });
    expect(field.value).toBe("4.000");
    await userEvent.clear(field);
    await userEvent.type(field, "1.234,5{Enter}");
    expect(onValueChange).toHaveBeenLastCalledWith(1234.5);
    await userEvent.clear(field);
    await userEvent.type(field, "99999");
    await userEvent.tab();
    expect(onValueChange).toHaveBeenLastCalledWith(9000);
    expect(field.getAttribute("aria-valuetext")).toBe("9.000 Tokens");
    await userEvent.type(field, "x7{Escape}");
    expect(field.value).toBe("9.000");
    await userEvent.clear(field);
    await userEvent.type(field, "abc{Enter}");
    expect(field.value).toBe("9.000");
    await userEvent.clear(field);
    await userEvent.tab();
    expect(onValueChange).toHaveBeenLastCalledWith(null);
  });
  it("keeps stepping while held and stops at the limit", () => {
    vi.useFakeTimers();
    const { onValueChange } = setup({ defaultValue: 1, max: 5 });
    const plus = screen.getByRole("button", { name: "Increase" });
    fireEvent.pointerDown(plus, { button: 0 });
    for (let i = 0; i < 20; i++) act(() => { vi.advanceTimersByTime(200); });
    expect(onValueChange.mock.calls.flat()).toEqual([2, 3, 4, 5]);
    expect(plus.getAttribute("aria-disabled")).toBe("true");
    expect(vi.getTimerCount()).toBe(0);
  });
  it("sends the plain number, and reads percent as a fraction", async () => {
    inForm(<><NumberInput name="limit" defaultValue={32000} /><NumberInput aria-label="Share" name="share" formatOptions={{ style: "percent" }} /></>);
    await userEvent.type(screen.getByRole("spinbutton", { name: "Share" }), "25%");
    await userEvent.tab();
    expect(sent()).toEqual({ limit: "32000", share: "0.25" });
    await userEvent.click(screen.getByText("Reset"));
    expect(sent()).toEqual({ limit: "32000", share: "" });
  });
  it("renders empty and with values that aren't numbers", () => { const { field } = setup({ value: NaN, step: 0 }); expect(field.value).toBe(""); });
});

describe("OtpInput", () => {
  const paste = (el: HTMLElement, text: string) => { const e = createEvent.paste(el, { clipboardData: { getData: () => text } }); fireEvent(el, e); };
  it("takes digits only, completes once full, and Backspace goes back", async () => {
    const onChange = vi.fn();
    const onComplete = vi.fn();
    render(<OtpInput length={4} onChange={onChange} onComplete={onComplete} />);
    const field = screen.getByRole<HTMLInputElement>("textbox", { name: "Verification code, 4 digits" });
    await userEvent.click(field);
    await userEvent.keyboard("1a2");
    expect(field.value).toBe("12");
    await userEvent.keyboard("34");
    expect(onComplete.mock.calls).toEqual([["1234"]]);
    await userEvent.keyboard("{Backspace}{Backspace}");
    expect(field.value).toBe("12");
    await userEvent.keyboard("{Home}9");
    expect(field.value).toBe("92");
  });
  it("pastes a whole code with spaces and dashes", () => {
    const onComplete = vi.fn();
    render(<OtpInput onComplete={onComplete} />);
    paste(screen.getByRole("textbox"), " 123-456 ");
    expect(onComplete).toHaveBeenCalledWith("123456");
  });
  it("shows the error, then empties itself, and counts down to a new code", () => {
    vi.useFakeTimers();
    const onChange = vi.fn();
    const onResend = vi.fn();
    render(<OtpInput defaultValue="123456" status="error" errorMessage="Wrong code" onChange={onChange} onResend={onResend} resendIn={5} />);
    expect(screen.getByText("Wrong code")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Resend" })).toBeNull();
    act(() => { vi.advanceTimersByTime(5100); });
    expect(onChange).toHaveBeenCalledWith("");
    fireEvent.click(screen.getByRole("button", { name: "Resend" }));
    expect(onResend).toHaveBeenCalledOnce();
    expect(document.activeElement).toBe(screen.getByRole("textbox"));
    expect(screen.getByText("Resend in 0:05")).toBeTruthy();
  });
  it("renders with odd lengths", () => { render(<><OtpInput length={0} /><OtpInput length={-3} status="success" /></>); });
});

describe("TextField", () => {
  it("clears with Escape as if the text had been deleted", async () => {
    const onChange = vi.fn();
    const onClear = vi.fn();
    function Own() { const [v, setV] = useState("abc"); return <TextField label="Name" clearable value={v} onClear={onClear} onChange={(e) => { onChange(e.target.value); setV(e.target.value); }} />; }
    render(<Own />);
    const field = screen.getByRole<HTMLInputElement>("textbox", { name: "Name" });
    field.focus();
    await userEvent.keyboard("{Escape}{Escape}");
    expect([field.value, onChange.mock.calls, onClear.mock.calls.length]).toEqual(["", [[""]], 1]);
    expect(document.activeElement).toBe(field);
  });
  it("shows the password, copies, and swaps the hint for the error", async () => {
    const user = userEvent.setup();
    const { rerender } = render(<TextField label="Key" type="password" defaultValue="s3cret" copyable hint="From settings" />);
    const field = screen.getByLabelText("Key");
    await user.click(screen.getByRole("button", { name: "Show password", pressed: false }));
    expect(field.getAttribute("type")).toBe("text");
    await user.click(screen.getByRole("button", { name: "Copy" }));
    expect(await navigator.clipboard.readText()).toBe("s3cret");
    expect(screen.getByRole("status").textContent).toBe("Copied");
    rerender(<TextField label="Key" type="password" hint="From settings" error="Expired" />);
    expect(screen.queryByText("From settings")).toBeNull();
    expect(document.getElementById(field.getAttribute("aria-describedby")!)!.textContent).toBe("Expired");
  });
  it("counts, and starts over with its form", async () => {
    inForm(<TextField label="Name" name="name" defaultValue="Ada" maxLength={10} counter />);
    await userEvent.type(screen.getByLabelText("Name"), "!!");
    expect(screen.getByText("5/10")).toBeTruthy();
    await userEvent.click(screen.getByText("Reset"));
    expect(await screen.findByText("3/10")).toBeTruthy();
  });
  it("renders with nothing given", () => { render(<TextField aria-label="Empty" />); });
});

describe("TextArea", () => {
  it("submits on Ctrl or Cmd+Enter only, with the text", async () => {
    const onSubmit = vi.fn();
    render(<TextArea label="Note" onSubmitShortcut={onSubmit} />);
    await userEvent.type(screen.getByLabelText("Note"), "Hi{Enter}you{Control>}{Enter}{/Control}");
    expect(onSubmit.mock.calls).toEqual([["Hi\nyou"]]);
  });
  it("gives more room and says so", async () => {
    const onExpandedChange = vi.fn();
    render(<TextArea aria-label="Note" expandable onExpandedChange={onExpandedChange} />);
    await userEvent.click(screen.getByRole("button", { name: "More room", pressed: false }));
    expect(onExpandedChange).toHaveBeenCalledWith(true);
    expect(screen.getByRole("button", { pressed: true })).toBeTruthy();
  });
  it("renders with odd row counts", () => { render(<TextArea aria-label="Empty" minRows={0} maxRows={-1} />); });
});

describe("FormField", () => {
  it("wires a plain input and keeps what it already had", () => {
    render(<FormField label="Budget" hint="In dollars" counter="2/9" required error={undefined}><input id="own" aria-describedby="extra" /></FormField>);
    const field = screen.getByLabelText<HTMLInputElement>(/Budget/);
    expect(field.id).toBe("own");
    expect(field.required).toBe(true);
    const [first, ...rest] = field.getAttribute("aria-describedby")!.split(" ");
    expect([first, ...rest.map((id) => document.getElementById(id)!.textContent)]).toEqual(["extra", "In dollars", "2/9"]);
  });
  it("names and describes the other fields of this group", () => {
    const wrap = (name: string, el: React.ReactElement) => <FormField label={name} error={`${name} is wrong`}>{el}</FormField>;
    render(<>
      {wrap("Text", <TextField />)}{wrap("Area", <TextArea />)}{wrap("Pick", <Select options={abc} />)}{wrap("Number", <NumberInput />)}{wrap("Code", <OtpInput />)}{wrap("Stars", <Rating />)}{wrap("Mode", <SegmentedControl options={abc} />)}{wrap("Show", <ToggleGroup items={abc} />)}
    </>);
    const found = [["textbox", "Text"], ["textbox", "Area"], ["combobox", "Pick"], ["spinbutton", "Number"], ["textbox", "Code"], ["radiogroup", "Stars"], ["radiogroup", "Mode"], ["group", "Show"]].map(([role, name]) => screen.getByRole(role, { name }));
    expect(found.map((el) => document.getElementById(el.getAttribute("aria-describedby")!)!.textContent)).toEqual(["Text", "Area", "Pick", "Number", "Code", "Stars", "Mode", "Show"].map((n) => `${n} is wrong`));
    fireEvent.click(screen.getByText("Stars"));
    expect(document.activeElement).toBe(screen.getByRole("radio", { name: "1 out of 5" }));
  });
  it("hands the ids to a function, and disables what it holds", () => {
    render(<><FormField label="Effort">{({ id, labelId }) => <div id={id} role="slider" tabIndex={0} aria-valuenow={1} aria-labelledby={labelId} />}</FormField><FormField label="Off" disabled><Select options={[]} /></FormField></>);
    expect(screen.getByRole("slider", { name: "Effort" })).toBeTruthy();
    expect(screen.getByRole<HTMLButtonElement>("combobox", { name: "Off" }).disabled).toBe(true);
  });
  it("renders with nothing given", () => { render(<FormField><input aria-label="Alone" /></FormField>); });
});
