/** One file in site/demos/ per group, in the order the site lists them. */
export const groups = [
  { id: "start", label: "Start here" },
  { id: "activity", label: "Live activity" },
  { id: "timing", label: "Timing and cost" },
  { id: "graphs", label: "Graphs and maps" },
  { id: "planning", label: "Planning and queues" },
  { id: "approvals", label: "Approvals and control" },
  { id: "decisions", label: "Decisions and flows" },
  { id: "models", label: "Models and evaluation" },
  { id: "context", label: "Context and memory" },
  { id: "workspace", label: "Code and history" },
  { id: "chat", label: "Chat and writing" },
  { id: "data", label: "Charts and data" },
  { id: "inputs", label: "Inputs and app shell" },
  { id: "basics", label: "Buttons and fields" },
  { id: "overlays", label: "Menus and overlays" },
  { id: "display", label: "Display and feedback" },
  { id: "more", label: "Pickers and messages" },
] as const;

export type Demo = { slug: string; name: string; about: string; Demo: () => React.ReactNode };
