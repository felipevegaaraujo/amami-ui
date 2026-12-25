# amami-ui

React components for agent products: who started whom, what it cost, what needs you, and
the buttons, menus and charts around it. Each one is a single `.tsx` file with its styles
inside. No Tailwind, no animation library, no other dependencies.

## Install

Needs React 19. Copy a file from [`components/`](./components), or use the shadcn CLI:

```bash
npx shadcn@latest add https://raw.githubusercontent.com/felipevegaaraujo/amami-ui/main/registry/agent-tree.json
```

```tsx
import { AgentTree } from "@/components/ui/agent-tree";

<AgentTree root={run} onResolve={(agent, action) => answer(agent.id, action)} />
```

Charts, menus, forms and the rest move the way you would expect: numbers roll, lines draw,
cards glide to their new place. With reduced motion switched on, everything is simply there.

## Components

202 components, all written for amami-ui. Run `npm run dev` to see them move.

<!-- list -->
### Start here

- [Agent Tree](./components/agent-tree.tsx): Who started whom, with status, time and cost adding up along each branch.
- [Trace Waterfall](./components/trace-waterfall.tsx): Where a run's time and money went. Open a row to see what went in and came out.
- [Agent Inbox](./components/agent-inbox.tsx): Background tasks grouped by what they need from you.
- [Context Map](./components/context-map.tsx): What fills the context window. The dotted area is still free.
- [Agent Handoff](./components/agent-handoff.tsx): What each agent passed on, and what got lost on the way. Drag a task to a later agent.
- [Approval Card](./components/approval-card.tsx): An agent asks before it acts. The clock stops while you read.
- [Agent Plan](./components/agent-plan.tsx): Edit the steps, then watch the same list run.
- [Run Controls](./components/run-controls.tsx): Stop, resume, steer or queue from one composer.

### Live activity

- [Agent Activity Log](./components/agent-activity-log.tsx): A run told as sentences, with sub-agents on lines of their own that join again.
- [Agent Monitor](./components/agent-monitor.tsx): One agent kept in view, with its clock, its cost and the command it wants to run.
- [Agent Island](./components/agent-island.tsx): A pill that says what an agent is doing now and opens into its last steps.
- [Agent Group](./components/agent-group.tsx): A lead and its helpers as a stack of faces that unfolds into who does what.
- [Running Now](./components/running-now.tsx): One line for a header that counts background tasks and opens into them.
- [Run Window](./components/run-window.tsx): The hours an agent may work, as a block you drag along a ruler.
- [Away Summary](./components/away-summary.tsx): A catch-up card in a chat thread that folds into a divider once you have seen it.
- [Agent Crew](./components/agent-crew.tsx): A lead and its sub-agents from left to right, with each handoff lit along the lines it takes.
- [Agent Fleet](./components/agent-fleet.tsx): Several leads in a column, each summed up in ticks, with one opened beside it.
- [Multi-Agent Run](./components/multi-agent-run.tsx): Several leads on one goal, in a list of fixed height that follows the newest work.
- [Tool Activity](./components/tool-activity.tsx): Which tools an agent used each day, as dots that grow with use.
- [Agent Recap](./components/agent-recap.tsx): The hours you were gone on a line, and below it what needs you, what failed and what is done.

### Timing and cost

- [Agent Lanes](./components/agent-lanes.tsx): What each agent is doing right now, who handed work to whom, and what waits for you.
- [Agent Timing](./components/agent-timing.tsx): A run as signal lines: low while an agent thinks, high while it calls a tool.
- [Agent Flame Graph](./components/agent-flame-graph.tsx): A run's call stack, with every block as wide as the time, tokens or money it took.
- [Cost Waterfall](./components/cost-waterfall.tsx): What a run cost, step by step, so the expensive one stands out.
- [Critical Path](./components/critical-path.tsx): The chain of steps that decided when a run ended, and what would change if one were faster.
- [Latency Range](./components/latency-range.tsx): How fast an agent answered each hour, from the typical answer to the slow tail, against a target.
- [Workflow Run Timeline](./components/workflow-run-timeline.tsx): The runs of an automation over days, with the ones that wait for a person marked.
- [Diff Timeline](./components/diff-timeline.tsx): What an agent changed in a pull request, edit by edit.
- [Plan vs Actual](./components/plan-vs-actual.tsx): A run against its plan: which step ran over, and what that does to the finish.
- [Handoff Swimlanes](./components/handoff-swimlanes.tsx): Who does what in a run, where the work changes hands, and the approval that holds it up.
- [Agent Swimlane Card](./components/agent-swimlane-card.tsx): A task that several agents pass between them, as a small card that opens into live lanes.
- [Agent Time Split](./components/agent-time-split.tsx): Where an agent's time went over a day or a week.

### Graphs and maps

- [Agent Branches](./components/agent-branches.tsx): A run that forks into sub-agents and waits for the slowest one before it goes on.
- [Agent Graph](./components/agent-graph.tsx): Which agents call which tools right now, and which lines are busy.
- [Agent Metro Map](./components/agent-metro-map.tsx): Every agent a line, every step a station, meeting where work is handed over.
- [Agent Org Chart](./components/agent-org-chart.tsx): Who owns which agents, and whose answer an agent is waiting for.
- [Agent Overlap Map](./components/agent-overlap-map.tsx): Where the agents of several people get in each other’s way, most urgent first.
- [Agent Sequence](./components/agent-sequence.tsx): Every message of a run between you, the agents and their tools, in order.
- [Agent State Machine](./components/agent-state-machine.tsx): The states one agent moves through, how often it took each way and where it is now.
- [Collaboration Stream](./components/collaboration-stream.tsx): What the agents of a run say to each other, and the question that waits for you.
- [Fan-out Grid](./components/fan-out-grid.tsx): One big job split over many workers, a cell per task, with failures standing out.
- [Petri Net](./components/petri-net.tsx): Steps that start only when everything they need is ready, including a person’s approval.
- [Run Transit](./components/run-transit.tsx): One long job on its way from one place to another, with the time left.
- [Tool Calls Network](./components/tool-calls-network.tsx): Every model and tool call of a run as a row, with its timing, request and response.

### Planning and queues

- [Agent Queue](./components/agent-queue.tsx): Jobs waiting for a set of workers, and how fast the backlog grows or drains.
- [Agent Mailroom](./components/agent-mailroom.tsx): A dispatcher reads each request and sends it to the team that takes it, or to you.
- [Agent Board](./components/agent-board.tsx): Which agent worked on which project and what came out of it, one line per piece of work.
- [Agent Loop](./components/agent-loop.tsx): A run in fixed steps, with every time it went back drawn and counted underneath.
- [Agent Roadmap](./components/agent-roadmap.tsx): Weeks and months of agent work on a calendar, with how much later each piece will land.
- [Delegate Board](./components/delegate-board.tsx): Drag tasks onto agents and see when each would be done before you let go.
- [Handoff Relay](./components/handoff-relay.tsx): One task handed from agent to agent, played back with a baton and a log.
- [Agent Issue Stack](./components/agent-issue-stack.tsx): What the agents are on, one issue at a time, as a stack or between two strips.
- [Agent Task Queue](./components/agent-task-queue.tsx): One agent's jobs as a small stack that opens into a list you can reorder.
- [Agent Task Card](./components/agent-task-card.tsx): A task in two lines that unfolds into its subtasks, with a fork in the line for every retry.
- [Agent Steering](./components/agent-steering.tsx): Leave a note while the agent works and see which step picks it up.
- [Agent Findings](./components/agent-findings.tsx): Several agents checking one thing, and what they found, newest first.

### Approvals and control

- [Approval Gates](./components/approval-gates.tsx): Everything a run needs your yes for, one request at a time.
- [Autonomy Dial](./components/autonomy-dial.tsx): Set how much an agent does alone and see which actions that covers.
- [Permission Request](./components/permission-request.tsx): An agent asks for one right, and you decide for how long.
- [Blocked on You](./components/blocked-on-you.tsx): Where agents stood still today because they needed you.
- [Handoff Request](./components/handoff-request.tsx): Take over a conversation the agents couldn't finish, and hand it back.
- [Confidence Gate](./components/confidence-gate.tsx): Drag the line between what a model decides alone and what a person checks.
- [Decision Card](./components/decision-card.tsx): An agent's question, answered with a number key, a click or your own words.
- [Agent Ledger](./components/agent-ledger.tsx): Every change an agent made, with an undo that is honest about what it takes along.
- [Guardrail Funnel](./components/guardrail-funnel.tsx): What each safety check let through, stopped and changed.
- [Review Center](./components/review-center.tsx): Work through what agents want to do, riskiest first, with single keys.
- [Tool Access Map](./components/tool-access-map.tsx): Which tools an agent can reach, which it used, and every call it made.
- [Extraction Review](./components/extraction-review.tsx): Check extracted values against their source and turn mistakes into lessons.

### Decisions and flows

- [Belief Trail](./components/belief-trail.tsx): How an agent’s answer to a yes-or-no question moves with every source it reads.
- [Decision Pipeline](./components/decision-pipeline.tsx): One request through a chain of small model calls, with the value each one hands on.
- [Decision Table](./components/decision-table.tsx): Business rules checked row by row until one matches the request.
- [Decision Tree](./components/decision-tree.tsx): An agent lays out its options and what each would change, and you pick the way.
- [Decision Loop](./components/decision-loop.tsx): How a model’s choice passes plain rules before it becomes an action or goes to a person.
- [Root Cause Tree](./components/root-cause-tree.tsx): Every reason a run could have failed, which were ruled out, and what really caused it.
- [Threat Model](./components/threat-model.tsx): Where an agent’s data goes, which lines leave your control, and which are risky.
- [Taint Flow](./components/taint-flow.tsx): How far untrusted content got through a run, and what stopped it.
- [Agent Router](./components/agent-router.tsx): Requests come in, a router reads each one and hands it to the agent or person that fits.
- [Case Model](./components/case-model.tsx): An open case where work starts as soon as what it needs is there.
- [Flow Builder](./components/flow-builder.tsx): Build an automation step by step, split it into paths, and test it in place.
- [Conflict Radar](./components/conflict-radar.tsx): Where agents on separate branches change the same lines, and whose version stays.

### Models and evaluation

- [Model Cascade](./components/model-cascade.tsx): A small model answers first, a larger one takes what it isn't sure of, and people get the rest.
- [Model Router](./components/model-router.tsx): How a gateway splits its traffic between models, and what another split would cost.
- [Fallback Chain](./components/fallback-chain.tsx): One request going from model to model until one answers.
- [Judge Bracket](./components/judge-bracket.tsx): A judge compares answers two at a time until the best one is left, with a reason for every match.
- [Parallel Attempts](./components/parallel-attempts.tsx): One task tried several ways at once, scored, with the best one in use unless you choose another.
- [Experiment Card](./components/experiment-card.tsx): An A/B test in two lines that opens to its variants and lets you pick the winner.
- [Inference Trace](./components/inference-trace.tsx): Where the time of one request to a local model went, from loading to the last token.
- [Model Fit](./components/model-fit.tsx): Which local models run on this machine, and how much memory each one needs.
- [Model Pull](./components/model-pull.tsx): A local model downloading layer by layer, then checked and loaded.
- [Rate Limit Planner](./components/rate-limit-planner.tsx): Drag a day of agent runs until together they stay under the token limit, or let it spread them out.
- [Self-Review Loop](./components/self-review-loop.tsx): An agent rewrites its own work until a critic lets it pass.
- [Agent Consensus](./components/agent-consensus.tsx): Several agents answer one question, and you see who agrees and why someone doesn't.

### Context and memory

- [Context Compaction](./components/context-compaction.tsx): A context window that fills entry by entry, then folds its oldest entries into one short summary.
- [Context Relay](./components/context-relay.tsx): A full agent writes a short note, and a fresh copy carries on with the open tasks.
- [Context Window](./components/context-window.tsx): What takes up the window, with files to remove and long conversations to compact.
- [Memory Panel](./components/memory-panel.tsx): What an assistant remembers about you, to edit, pause, forget and bring back.
- [Memory Graph](./components/memory-graph.tsx): What an agent remembers and the tools it can use, with a light on the line when it uses one or learns something.
- [Feedback Memory](./components/feedback-memory.tsx): Corrections people gave an agent, tied to the rules it made of them.
- [Token Budget](./components/token-budget.tsx): Tokens per run against a limit, with everything over it in red.
- [Token Flow](./components/token-flow.tsx): Where a run's tokens came from, which model read them and what became of them.
- [Cache Flow](./components/cache-flow.tsx): How many requests a cache answers by itself, and what still reaches a model.
- [Source Map](./components/source-map.tsx): Every extracted field tied to the exact words it came from.
- [Deep Research Progress](./components/deep-research-progress.tsx): The pages an agent reads and the report it writes from them, as it happens.
- [Rerank List](./components/rerank-list.tsx): Search results scored a second time and moved to where they belong, with a line under what the model gets to read.

### Code and history

- [Agent Checkpoints](./components/agent-checkpoints.tsx): Rewind to any saved point. A new attempt starts there and the old one stays, in gray.
- [Agent Cursors](./components/agent-cursors.tsx): Agents in a document like people in a shared editor. Their edits wait for your yes.
- [Agent Finder](./components/agent-finder.tsx): Every agent a folder, every tool call a document. Drag, open or right-click them.
- [Agent Workbench](./components/agent-workbench.tsx): Who asked, what the agent was given, and the tool it is using right now.
- [Agent Trail](./components/agent-trail.tsx): The steps of one task, with what the agent is doing inside the current one.
- [Commit Trail](./components/commit-trail.tsx): One line per commit. Open one for who and what, or unfold a merge.
- [Computer Use](./components/computer-use.tsx): Watch an agent work in a browser, and take over when you want.
- [Inline Diff](./components/inline-diff.tsx): Take or leave each suggested edit where it stands, with Y and N.
- [Repo Map](./components/repo-map.tsx): Every file as large as its lines, with the agents working on it.
- [Rewind Branches](./components/rewind-branches.tsx): A run that failed, went back to a checkpoint and tried again.
- [Tool Call Lens](./components/tool-call-lens.tsx): Every tool call over time. Drag across a stretch to ask what happened.

### Chat and writing

- [AI Answer](./components/ai-answer.tsx): An answer that writes itself in, with a number behind every claim.
- [Cited Answer](./components/cited-answer.tsx): Check a finished answer against the passages it rests on.
- [Response Stream](./components/response-stream.tsx): One answer you can stop and pick up again from the same word.
- [Chat Composer](./components/chat-composer.tsx): Write a message and set what it goes to: a model, a folder and your apps.
- [Model Picker](./components/model-picker.tsx): Compare models on speed, quality and cost before you pick one.
- [Thinking State](./components/thinking-state.tsx): What the assistant is doing right now, with the sources it opened.
- [Comments Panel](./components/comments-panel.tsx): Comments beside a document. One that starts with /edit can be run.
- [Writing Assistant](./components/writing-assistant.tsx): A small chat for drafts, by keyboard or voice.
- [Reasoning Summary](./components/reasoning-summary.tsx): Where the time behind one answer went, by step, kind and model.
- [Prompt History](./components/prompt-history.tsx): Edit any earlier prompt and a new version branches off. The old one stays.
- [Mail Compose](./components/mail-compose.tsx): An agent drafts the email while you watch, then it's yours to edit.
- [Voice Session](./components/voice-session.tsx): A live call, with the pause before each answer measured.

### Charts and data

- [Stat Card](./components/stat-card.tsx): One number, how it changed and a small chart; the whole card can be a link or a button.
- [Trend Chart](./components/trend-chart.tsx): Values over time as a line, area, bars or sparkline, with the period before for comparison.
- [KPI Chart](./components/kpi-chart.tsx): A headline number with a line for each part of it.
- [Metering Chart](./components/metering-chart.tsx): Usage per day with today still counting, and what each day was made of.
- [Token Forecast](./components/token-forecast.tsx): What agents used week by week, what changed on the way and where it is heading.
- [Model Usage](./components/model-usage.tsx): Tokens, cost and requests by AI company, with a segment per model and what it went into.
- [Breakdown Chart](./components/breakdown-chart.tsx): A set of records split two ways, with a table that repeats every number.
- [Compact Breakdown](./components/compact-breakdown.tsx): One total and its ranked parts, which trade places when the period changes.
- [Usage Meter](./components/usage-meter.tsx): How much of a plan is used, what it went into, and a button that speaks up near the limit.
- [Data Table](./components/data-table.tsx): A small table to edit in place, with ranges, copy and paste to a spreadsheet, undo and sorting.
- [Calendar](./components/calendar.tsx): Meetings by day, week, month or year, with who is in them and a link to join.
- [Billing Schedule](./components/billing-schedule.tsx): One phase of a contract: when it runs, what is billed and how often, with the total and invoices worked out live.

### Inputs and app shell

- [Combobox](./components/combobox.tsx): Type to narrow a list, pick one or many, and create what isn't there yet.
- [Date Range Picker](./components/date-range-picker.tsx): A period from a preset or two clicks, with the period it is compared to on the same calendar.
- [Dropzone](./components/dropzone.tsx): Files dropped in, each with its own progress, and a retry for the ones that fail.
- [Integration Settings](./components/integration-settings.tsx): One connected service: switch it off, replace its key, fix its address. Changes wait until you save.
- [Prompt Library](./components/prompt-library.tsx): Saved prompts with blanks you fill in right inside the sentence.
- [Stepper Form](./components/stepper-form.tsx): A longer form in short steps, checked one at a time and reviewed before anything is created.
- [Command Menu](./components/command-menu.tsx): Find and run anything from one field. What matches nothing becomes a question to the assistant.
- [Integration Picker](./components/integration-picker.tsx): Find a service, see what connecting it brings, and switch it on.
- [Project Card](./components/project-card.tsx): A project in two lines that opens to its subtasks, people and status when you point at it.
- [Setup Guide](./components/setup-guide.tsx): First steps in small groups. Each step opens the next, and finished groups fold away.
- [Toaster](./components/toaster.tsx): Short messages that stack, fan out while you read them and wait until you are done.
- [Scheduled Runs](./components/scheduled-runs.tsx): Agent tasks fitted into a week of sessions, each with a usage limit. Drag one to put it somewhere else.

### Buttons and fields

- [Button](./components/button.tsx): Four kinds of button in three sizes, with a loading state that keeps the label readable. Press Deploy agent to see it.
- [Icon Button](./components/icon-button.tsx): A square button that is only an icon, with its label as the tooltip and a pressed state for tools that stay on.
- [Toggle Group](./components/toggle-group.tsx): Buttons that each stay on or off, several at once or one that can be cleared.
- [Segmented Control](./components/segmented-control.tsx): Two to six options that stay visible, one of them picked. Click, use the arrow keys or drag the pill.
- [Checkbox](./components/checkbox.tsx): Choices that are saved with a form, with a state for some of them, an error and a card you can click as a whole.
- [Switch](./components/switch.tsx): On or off for settings that apply right away, next to its label or across a settings row.
- [Rating](./components/rating.tsx): Stars, or thumbs up and down for an answer. Pressing the chosen one again clears it.
- [Select](./components/select.tsx): Pick one option from a list that opens where there is room. Type to jump to a name.
- [Number Input](./components/number-input.tsx): One number inside its bounds, typed or stepped, with the unit right after the value. Hold a button to keep stepping.
- [OTP Input](./components/otp-input.tsx): A one-time code in boxes that takes paste and SMS autofill. The right code here is 123456.
- [Text Field](./components/text-field.tsx): One line of text with its label, hint and error in place, and buttons to clear, show or copy the value.
- [Text Area](./components/text-area.tsx): Longer text in a field that grows as you write, with a button for more room.
- [Form Field](./components/form-field.tsx): The same label, hint, error and count around any control, from a plain input to your own picker.

### Menus and overlays

- [Dialog](./components/dialog.tsx): A window that takes the whole attention, with a form, long text or one thing to confirm.
- [Popover](./components/popover.tsx): A small card next to the button that opened it, for a short form or an explanation.
- [Dropdown Menu](./components/dropdown-menu.tsx): Actions and choices behind a button, with checks, shortcuts and submenus.
- [Context Menu](./components/context-menu.tsx): The menu for the thing under the pointer, opened by a right-click or a long press.
- [Hover Card](./components/hover-card.tsx): A short preview of the person or thing a link points to.
- [Tooltip](./components/tooltip.tsx): The name of a control and its shortcut, shown when the pointer rests on it.
- [Filter Menu](./components/filter-menu.tsx): Groups of filters to tick, with the ones that are on collected at the top.
- [Profile Menu](./components/profile-menu.tsx): Who is signed in, what they can do and what is left to set up.
- [Breadcrumb](./components/breadcrumb.tsx): Where a page sits and the way back up, on one line at any width.
- [Pagination](./components/pagination.tsx): The pages of a long list, with the range you are looking at.
- [Resizable](./components/resizable.tsx): Panes with a line between them that you can drag, move by keyboard or fold away.
- [Scroll Area](./components/scroll-area.tsx): A box that scrolls as usual, with a slim bar and fades where there is more.
- [Separator](./components/separator.tsx): A thin line between groups, across or upright, with a word in it if you like.

### Display and feedback

- [Card](./components/card.tsx): A plain container for one thing, which can be a single click target or show that it is picked.
- [Avatar](./components/avatar.tsx): A picture or initials for a person, a square for a workspace and a pixel mark for an agent.
- [Badge](./components/badge.tsx): One or two words for the state of a row, or a small count.
- [Kbd](./components/kbd.tsx): A keyboard shortcut in one chip, with the right keys for a Mac or a PC.
- [Code Block](./components/code-block.tsx): Code to read and copy, with line numbers and marked lines.
- [Skeleton](./components/skeleton.tsx): Grey shapes that hold the place of content until it arrives.
- [Spinner](./components/spinner.tsx): A turning arc for something that works right now and ends on its own.
- [Empty State](./components/empty-state.tsx): What a list shows while it has nothing, and the first step to fill it.
- [Progress Tracker](./components/progress-tracker.tsx): A short checklist whose bar fills with every tick.
- [Tree View](./components/tree-view.tsx): Folders and files you can walk through with the mouse or the arrow keys.
- [Tips Panel](./components/tips-panel.tsx): Short tips with one action each, which show once they are done.
- [Smart Recommendation](./components/smart-recommendation.tsx): One suggestion with its reason, other choices behind it and a way back.
- [Change Summary](./components/change-summary.tsx): What moved since last time, one line per number.

### Pickers and messages

- [Date Picker](./components/date-picker.tsx): One day in a form field, with days that can't be picked struck through and the week in the reader's own order.
- [Time Picker](./components/time-picker.tsx): A time you type or pick, in 12 or 24 hours. It reads 930, 9:30 pm and 21.30.
- [Color Picker](./components/color-picker.tsx): A swatch that opens a card with sliders, a hex field and named presets, or the card on its own.
- [Tag Input](./components/tag-input.tsx): Several values in one field. Lists split when pasted, and what can't be added stays with the reason.
- [Thinking Loader](./components/thinking-loader.tsx): One line that says what the model is doing until the answer starts, then how long it took.
- [Reaction Bar](./components/reaction-bar.tsx): Like, comment, repost and share with their counts.
- [Notification Stack](./components/notification-stack.tsx): A few notices as one pile. Dismiss the front one and the next moves up.
- [Decision Inbox](./components/decision-inbox.tsx): Open questions with two answers each. An answered one confirms, folds away and opens the next.
- [Comment Thread](./components/comment-thread.tsx): One conversation on a cell or a line. The assistant says what it did and folds the details away.
- [Message Actions](./components/message-actions.tsx): Copy an answer, try again and flip between versions, rate it with a reason, or hear it.
- [Email Draft](./components/email-draft.tsx): An email an agent wrote, to check, change and send.
- [Tool Call Card](./components/tool-call-card.tsx): What an agent called, with what, and what came back. Several calls fold into one line.
<!-- end -->

The files in `blocks/`, `illustrations/` and `motion/` come from affectui's MIT release.

## Theme

Components work without setup. To change colours, set the `--ami-*` variables listed in
[`theme/amami.css`](./theme/amami.css). Loading that file also gives the pieces that
came from affectui the same palette. Dark mode follows a `dark` class or
`data-theme="dark"` on any ancestor.

## Develop

```bash
npm install
npm run dev      # demo site
npm run check    # shared code, types, tests, registry, build
npm run browser  # contrast, overflow and console checks on the built site
```

## Credit and license

[MIT](./LICENSE). amami-ui is a fork of [affectui](https://github.com/flohoeller/affectui)
by Florian Höller. The components in `components/` are independent implementations written from
its public, MIT-licensed documentation; they contain no affectUI Pro source. amami-ui is
not affiliated with or endorsed by affectUI.
