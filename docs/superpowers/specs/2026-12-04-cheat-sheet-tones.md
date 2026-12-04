# Cheat sheet tones (amends Darkroom §3 and §9.1)

_Decided 2026-12-04._

## Decision
The two Copilot cheat sheets keep their own two-colour code inside the reader, in toner colours
that belong to the Darkroom palette. Every other doc stays neutral, and safelight red still means
"tested" and nothing else.

The standalone sheets code two things:
- **Doctrine** (`--gold`, `--gold-bar`): the twelve principle lines and their left bars. They are
  the same in both sheets, so they share one colour.
- **Platform** (`--accent`, `--accent-soft`): card numbers, control names, links and the rail.
  Each sheet has its own colour: purple for GitHub and teal for Copilot Studio.

Darkroom §9.1 mapped both roles onto greys, so the reader version was monochrome and the sheet's
own legend ("gold = doctrine, accent = platform") showed two grey swatches.

## Tokens (`src/styles/tokens.css`)
The colours are taken from photographic toners, to stay in the darkroom vocabulary.

| Token | Hex | Role | On paper `#151311` |
|---|---|---|---|
| `--doc-tone-gold` | `#d6ae5c` | Doctrine, both sheets (`--doc-doctrine`) | 8.89:1 |
| `--doc-tone-selenium` | `#b9a6de` | GitHub Copilot platform | 8.45:1 |
| `--doc-tone-blue` | `#7dbfc2` | Copilot Studio platform | 8.92:1 |

- `--doc-platform` defaults to `var(--doc-accent)`, which is neutral.
- A doc with `tone` in `src/data/docs.ts` gets `--doc-platform: var(--doc-tone-<tone>)` on its
  viewer host (`DocViewer`).
- The copilot family map points `--accent` and `--accent-soft` at `--doc-platform`, and `--gold`
  and `--gold-bar` at `--doc-doctrine`.

## Checks
- **Unit tests** (`src/test/tokens.test.ts`):
  - each tone is at least 7:1 on bg and paper;
  - body text on a tone's 12% chip is at least 7:1;
  - no tone sits close to the tested red.
- **Catalogue test** (`src/data/docs.test.ts`): only the two cheat sheets have a tone.
- **Doc-theme e2e**:
  - each sheet's `--accent` resolves to its own tone, and `--gold` resolves to the doctrine colour;
  - the toned accent is at least 7:1 on bg and on paper;
  - other families still resolve their accent to `--dn-text`.
