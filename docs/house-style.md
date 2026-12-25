# House style

Black ink on near-white. Structure comes from 1px hairlines, spacing and weight, not from
fills, shadows or colour. If a screen looks plain and precise, it is right.

**Colour.** `--bg` canvas and inset wells, `--surface` panels and cards, `--fill` hover and
tracks, `--ink` headings and values, `--body` running text, `--muted` metadata, `--line`
borders, `--strong` connectors and hover borders. `--accent` is only for links, focus, live
work and the current selection. `--warn` needs you, `--bad` failed, `--good` a favourable
change in a number. Never fill a large area with colour. No gradients, no glows.
`--c1`…`--c6` (`series` region) tell agents, models or series apart, as thin lines, bars and
small dots, assigned in fixed order (`pick` region) and never as text colour. A seventh thing is
the neutral `--c0`. Tinted area: `color-mix(in srgb, var(--c1) 14%, var(--surface))` with ink text.

**Type.** 14px body, 12px metadata, nothing smaller than 12px (11px only for dense axis ticks).
Weights 400, 500 for labels and buttons, 600 for headings. Titles 14px/600 with -0.02em. One
large number may be 28–32px/600 with -0.04em. `.ami-mono` for code, paths, ids, commands and
tool names; not for ordinary numbers (figures are already tabular). Sentence case everywhere;
no all-caps, no italics.

**Shape.** Panel 12px (`.ami-panel`), card 8px (`.ami-card`), control 6px (`.ami-btn`,
`.ami-input`), segmented control `.ami-seg`, avatars and dots round. Popovers `.ami-pop`,
the only thing with a shadow. No card inside a card inside a card.

**Status.** Always `Mark` plus a word. Shape differs per state, so colour is never alone.

**Words.** Plain, short, from the reader's side: "2 need you", "Stopped at 40 words". Buttons say
what happens. Errors say what went wrong and what to do. Empty states say what will appear.
Don't join facts with middle dots, em dashes or arrows; use spacing, columns or a comma.

**Motion.** Part of every component, not an extra: it shows what arrived, moved, changed or is
live. Built from the shared regions, so it feels the same everywhere:
`motion` (`.ami-in` staggered by `--i`, `.ami-draw` lines, `.ami-wipe` charts, `.ami-grow-x/y`
bars, `.ami-swap` changed text, `.ami-pop-in` popovers, `.ami-shimmer` live text, `.ami-sheen`
skeletons), `seen` (entrances wait until scrolled into view), `roll` (digits roll), `tween`
(chart values ease to new data), `flip` (things glide to new places), `morph` (cards grow and
shrink). 160–320ms for responses to a person, 400–900ms for entrances and data, `var(--ease)`.
Only live work loops, and it stops when the work does. The resting state is the finished one, so
with reduced motion everything is simply there. Never delay a click, or move what is being read.

**Layout.** Container queries on the component, never viewport queries. Must work at 288px and
1000px wide. Long names truncate or wrap; nothing sticks out. Wide diagrams scroll inside their
own focusable region (`tabIndex={0}`, `role="region"`, a label), or change form when narrow.

**Code.** One file, React only. Types and props first, then the shared block, then the
component, then `const css` last. Classes `ami-<short>` and `ami-<short>__part`; style tag
`<style href="ami-<short>-1" precedence="ami">`. Root is `ami ami-<short>` plus `className`.
Never throw on empty arrays, missing ids, zero totals or cycles.
