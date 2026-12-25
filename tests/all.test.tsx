// Every component on the demo page: renders on the server, has no axe violations.
import { render } from "@testing-library/react";
import axe from "axe-core";
import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { AgentHandoff } from "../components/agent-handoff";
import { AgentInbox } from "../components/agent-inbox";
import { AgentPlan } from "../components/agent-plan";
import { ContextMap } from "../components/context-map";
import { RunControls } from "../components/run-controls";
import { load } from "virtual:demos";

const demos = (await Promise.all(Object.values(load).map((get) => get()))).flatMap((m) => m.demos);

it("gives every demo its own component file", () => {
  const slugs = demos.map((d) => d.slug);
  expect(slugs.filter((s, i) => slugs.indexOf(s) !== i)).toEqual([]);
});

describe.each(demos)("$name", ({ Demo }) => {
  it("renders on the server", () => expect(renderToString(<Demo />)).toContain("ami"));
  it("has no axe violations", async () => {
    const { container } = render(<Demo />);
    const { violations } = await axe.run(container, { rules: { "color-contrast": { enabled: false }, region: { enabled: false } } });
    expect(violations.map((v) => `${v.id}: ${v.nodes[0].html}`)).toEqual([]);
  });
});

it("renders with nothing to show", () => {
  render(<><AgentInbox tasks={[]} /><AgentPlan title="Plan" steps={[]} /><ContextMap blocks={[]} limit={0} /><AgentHandoff agents={[]} handoffs={[]} tasks={[]} /><RunControls /></>);
});
