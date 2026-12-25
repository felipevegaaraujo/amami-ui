# Foundation and first eight components

**Goal:** a reviewable look: shared base, theme, demo site, registry, checks, eight components.
**Spec:** ../specs/2026-12-24-amami-ui-design.md

**Architecture:** `base/shared.tsx` holds named regions. A component lists the ones it
uses in an `amami:shared` marker and `scripts/sync.mjs` writes them in, so shipped files
stay self-contained without drifting. `--check` fails on drift.

- [x] Base regions, theme (`--ami-*`, mapped to upstream's `--aui-*`), sync script
- [x] Agent Tree, Agent Inbox, Trace Waterfall, Context Map
- [x] Agent Handoff, Approval Card, Agent Plan, Run Controls
- [x] Demo site with live data; registry build
- [x] Tests: behaviour, axe, server render; browser checks at 320/760/1280, light and dark

**Review focus**
- Empty data renders without crashing
- Context over its limit is stated, not clipped
- A rejected approve promise leaves the card pending
- Enter during IME composition does not send
- The countdown pauses on focus and denies once only
