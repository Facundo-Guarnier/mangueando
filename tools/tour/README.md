# tools/tour — onboarding tour (Driver.js) that ⊥ rot

Copy `pasos.ts` / `useTour.ts` into `src/tour/`, the test into `tests/unit/tour/`.
`npm i driver.js` (MIT, ~5KB, no account). ⊥ import from here.

Doc: `onboarding-tour.md` (`guarnold-hub/base-proyectos/docs/guides/onboarding-tour.md`).

## ⚠️ Decide first whether the app needs one

A tour is for **new users who ⊥ know the product**. In a single-user app it's near-zero product
value — its worth is as a pattern, or for an app that will onboard strangers. Adopting it "because
it's cheap" adds a thing that ⊥ break loudly but ⊥ help either.

## The three decisions that keep it alive

| | Do | ⊥ |
|---|---|---|
| Anchor | `[data-tour="x"]` | `.flex > button:nth-child(2)` — breaks on the next layout tweak, **silently** |
| Text | i18n keys | literals — a tour is the first thing left untranslated |
| Missing anchor | **skip the step** | let it throw — the sidebar ⊥ exist on mobile |

## Mark it seen on `onDestroyed`, ⊥ on finish

Closing with Esc or the ✕ also counts. Marking only on completion shows it again, **on every load**,
to exactly the person who dismissed it.

## What the tests check

⊥ that the tour "works" — that it **⊥ breaks anything**. A tour that throws while the app mounts
costs the user the whole app for a decorative feature.

Including: **`localStorage` throwing on read.** In private mode or with site cookies blocked,
*accessing* it raises instead of returning null. Without the `try/catch`, that kills the render of
whatever component calls the hook.
