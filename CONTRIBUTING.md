# Contributing

- Read [the house style](./docs/house-style.md) first.
- One component, one file in `components/`. React 19 only, no other imports.
- Shared code lives in `base/shared.tsx`. Name the regions you need in an
  `/* amami:shared core mark */ … /* amami:end */` block, then run `npm run sync`.
  Don't edit between those markers.
- State is never colour alone: use `Mark` with a word beside it.
- Add a demo to its group in `site/demos/`; it is then covered by the render, axe and browser
  checks. Test behaviour in `tests/<group>.test.tsx`. `npm run group -- <group>` checks one group.
- Run `npm run registry` and `npm run check` before opening a pull request.

**Provenance.** Never copy or consult affectUI Pro source, its site bundles or its paid
registry. Work from public descriptions and your own design.
