# tools/i18n — i18next scaffolding + the tests that keep it honest

Copy `index.ts` / `useDateLocale.ts` into `src/i18n/`, `locales.test.ts` into `tests/unit/i18n/`.
Create `src/i18n/locales/<lang>.json` yourself. ⊥ import from here.

Doc: `i18n.md` (`guarnold-hub/base-proyectos/docs/guides/i18n.md`).

| File | What it is |
|---|---|
| `index.ts` | init: detector, `fallbackLng`, missing-key handler loud in dev only. One `[FILL PER PROJECT]`: the localStorage key prefix |
| `useDateLocale.ts` | the `date-fns` locale that follows the active language |
| `locales.test.ts` | 5 tests over the JSON files. **This is the part that matters** |

## Why the tests are the point

A translated app rots in a way that produces **no error**: someone adds a key to the base language
and ⊥ to the other. `fallbackLng` resolves it, so the app "works" — the English user reads one
Spanish sentence mid-screen and nobody finds out.

The 5 tests turn that into a failure: missing keys (**both directions**), empty values, English text
left identical to the source, incomplete plural forms, and mismatched `{{interpolations}}`.

⚠️ **Verify they fail.** Delete a key from one locale and watch it go red — all 5 were checked that
way, one at a time.

## JSON consistency ⊥ prove the app switches languages

That's a separate test, and it needs to render: `changeLanguage('en')` → assert English on screen.
It catches what the JSON tests can't — i18next ⊥ initialized before first render, `supportedLngs`
rejecting a regional code, a component that ⊥ re-render on change.

Also assert the **unknown-language** case falls back to real text, ⊥ to the raw key: the user must
never read `noEncontrado.mensaje`.
