# Star Wars Card Games

Star Wars inspired card games in the browser: **Pazaak** (vs AI and peer-to-peer multiplayer), **Corellian Spike Sabacc** (vs 1–5 AI opponents, or online with up to 6 players), and **Dejarik**, the holo-board strategy game (vs AI, two players on one screen, or online). Kessel Sabacc is planned.

## Tech stack

* [Bun](https://bun.sh) for everything: package manager, dev server with hot reloading, production bundler and test runner. There is no Vite, Vitest or ESLint.
* TypeScript 7 (native compiler) for type checking
* React 19 and Fluent UI v9
* PeerJS for peer-to-peer multiplayer
* Original SVG art (cards, table, species avatars) and Web Audio sound effects generated at play time

## Getting started

```bash
bun install
bun run dev
```

Then open <http://localhost:5173/>. Set `PORT` to use another port.

## Scripts

| Script | What it does |
|--------|--------------|
| `bun run dev` | Dev server (`scripts/dev.ts`): Bun bundles `index.html` on request, with hot reloading |
| `bun run test` | `bun test` over `src/tests/` (preload in `bunfig.toml`) |
| `bun run typecheck` | `tsc` (TypeScript 7), no emit |
| `bun run build` | Type check, then bundle to `dist/` (`scripts/build.ts`) |
| `bun run preview` | Serve `dist/` locally on port 4173 (`scripts/preview.ts`) |

Assets (music, favicon) live in `src/assets/` and are imported, so the bundler hashes them. There is no `public/` folder.

## Deployment

`.github/workflows/deploy.yml` runs on every push to `main`. It installs the bun version pinned in `package.json` (`packageManager`), then runs the tests and the build, and publishes `dist/` to GitHub Pages. The build also writes `404.html` (a copy of the app shell) and `CNAME`.

## Project structure

```text
index.html         App shell; Bun bundles the TSX/CSS/assets it references
scripts/           dev, build and preview scripts (Bun APIs only)
src/
  assets/          Imported static files (music, favicon)
  audio/           Music controller, synthesized sound effects
  components/      Shared UI: navigation, setup screens, SVG art, avatars, logs
  games/pazaak/    Pazaak engine, AI, terminal UI
  games/sabacc/    Corellian Spike Sabacc engine, hand evaluator, AI, table UI
  games/dejarik/   Dejarik board topology, rules engine, alpha-beta AI, SVG holo-board
  contexts/        Multiplayer and notification contexts
  utils/           PeerJS transport: Pazaak connection manager, generic host-authoritative room (peerRoom.ts)
  theme/           Light/dark themes and interface zoom
  tests/           bun:test specs (rules and regression tests)
docs/              Rules research and implementation plans
```

## Development guidelines

* Keep game engines pure and UI-agnostic; the UI plays sounds from the action log.
* Add a regression test for every gameplay fix.
* Size layouts with `calc(N * var(--vw))` / `var(--vh)` rather than raw `vw`/`vh`, so the automatic 4K zoom works (see `src/index.css`, `src/theme/uiScale.ts`).

## License

Fan project for educational and demonstration purposes. Star Wars and related names are trademarks of their respective owners. All art and sound in this repository is original.
