# amami-ui

React components that show what agents do: who started whom, what it cost, what needs
you, and what got lost on the way. Each one is a single `.tsx` file with its styles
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

## Written for amami-ui

| Component | Shows |
| --- | --- |
| [Agent Tree](./components/agent-tree.tsx) | Who started whom, with cost adding up along each branch |
| [Trace Waterfall](./components/trace-waterfall.tsx) | Where a run's time and money went |
| [Agent Inbox](./components/agent-inbox.tsx) | Background tasks grouped by what they need |
| [Context Map](./components/context-map.tsx) | What fills the context window |
| [Agent Handoff](./components/agent-handoff.tsx) | What each agent passed on, and what was lost |
| [Approval Card](./components/approval-card.tsx) | An agent asking before it acts |
| [Agent Plan](./components/agent-plan.tsx) | Steps to edit first, then watch run |
| [Run Controls](./components/run-controls.tsx) | Stop, resume, steer and queue from one composer |

The other files in `components/`, and everything in `blocks/`, `illustrations/` and
`motion/`, come from affectui's MIT release.

## Theme

Components work without setup. To change colours, set the `--ami-*` variables listed in
[`theme/amami.css`](./theme/amami.css). Loading that file also gives the components that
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
by Florian Höller. The components listed above are independent implementations written from
its public, MIT-licensed documentation; they contain no affectUI Pro source. amami-ui is
not affiliated with or endorsed by affectUI.
