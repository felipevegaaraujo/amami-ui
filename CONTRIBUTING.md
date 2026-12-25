# Contributing

- One component, one file in `components/`. React 19 only, no other imports.
- Shared code lives in `base/shared.tsx`. Name the regions you need in an
  `/* amami:shared core mark */ … /* amami:end */` block, then run `npm run sync`.
  Don't edit between those markers.
- State is never colour alone: use `Mark` with a word beside it.
- Add a demo to `site/demos.tsx`; it is then covered by the render, axe and browser checks.
  Test behaviour in `tests/behaviour.test.tsx`.
- Run `npm run registry` and `npm run check` before opening a pull request.

**Provenance.** Never copy or consult affectUI Pro source, its site bundles or its paid
registry. Work from public descriptions and your own design.
