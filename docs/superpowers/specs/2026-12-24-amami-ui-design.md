# amami-ui design

**Intent.** An MIT React library for agent products: a fork of affectui's free
items plus our own implementations of the component ideas it sells as Pro.
Approved by the owner on 2026-12-24.

**Approaches considered.** (1) Original code, own look, compatible props: chosen.
(2) Original code matching affectui's look: rejected, a knockoff. (3) Buying Pro
and republishing it: rejected, likely not permitted.

**Provenance rules**
- Behaviour comes from upstream's MIT-licensed docs in its public repository.
- Never read, fetch or copy Pro source, bundles or preview markup from affectui.com.
- Keep the MIT notice for forked files. No upstream logos or marketing images.

**Constraints.** React 19. One self-contained `.tsx` per component, no runtime
dependencies. Dark mode, keyboard support, reduced motion, container-based layout.

**Identity (changed 2026-12-25 at the owner's request).** After the Vercel analysis at
getdesign.md/vercel: near-white canvas, one near-black ink, 1px hairlines, Geist and Geist
Mono, 6px controls, 12px panels, almost no colour. It replaces an earlier woven-cloth theme.
Details in [house-style.md](../../house-style.md). No Vercel logo, name or artwork is used.

**Scope.** 151 components in batches, then the 51 free ones aligned to the theme.
Screens, blocks, illustrations and motion sold as Pro are out of scope.
