# Dejarik: Implementation Plan

This plan implements the "Holo-Ring v1" ruleset in [rules.md](./rules.md) (§ numbers below refer to that file). It mirrors the Sabacc architecture (`src/games/sabacc/`):
- a **pure reducer** `applyAction(state, action) → state`
- the **mulberry32 RNG state stored inside the game state**
- a thin class wrapper for the UI
- bun:test tests in `src/tests/`
- host-authoritative peer-to-peer play over the existing peerjs transport

**Differences from Sabacc:**
- **No hidden information.** Both players see the whole board. The only secret is the RNG state, which decides future dice rolls.
- **Multi-step turns.** A turn is up to 2 actions, and a push needs a follow-up choice from the winner.
- **A real search AI.** Combat has small, exact outcome distributions, so an expectiminimax search is cheap to run.

## 1. File layout

```
src/games/dejarik/
  types.ts        SpaceId, Piece, Side, State, Action, Config, CombatOutcome
  board.ts        topology (adjacency), ray/ring helpers, polar coordinates for the UI
  rng.ts          re-exports Rng/nextRandom (see §3)
  combat.ts       outcome bands, exact odds table, resolveCombat(rng)
  moves.ts        reachable(), legalActions(), pushTargets()
  engine.ts       applyAction() reducer, turn/phase machine, win/draw detection
  hash.ts         position key (repetition) + Zobrist hash for the AI
  gameLogic.ts    DejarikGame wrapper (same calling style as SabaccGame/PazaakGame)
  aiLogic.ts      DejarikAI: difficulty settings, evaluate(), search()
  ai.worker.ts    runs search off the main thread (Bun bundles `new Worker(new URL(...))`)
  DejarikGameLayout.tsx, DejarikBoard.tsx, DejarikHud.tsx, DejarikRules.tsx
src/tests/dejarikBoard.test.ts, dejarikCombat.test.ts, dejarikEngine.test.ts, dejarikAI.test.ts
src/utils/multiplayerDejarik.ts  (M7)
```

## 2. Types (sketch)

```ts
export type Side = 'ember' | 'tide';
export type PieceClass = 'brute' | 'striker' | 'warden' | 'scout';
/** 0 = centre, 1..12 = inner ray 0..11, 13..24 = outer ray 0..11 */
export type SpaceId = number;

export interface PieceStats { atk: number; def: number; mov: number }
export interface Piece { id: string; side: Side; cls: PieceClass; space: SpaceId; attackedThisTurn: boolean }

export interface DejarikConfig {
  combat: 'dice' | 'deterministic';
  movement: 'upTo' | 'exact';
  roster: 'symmetric' | 'classic';
  arrangePhase: boolean;
  firstTurnActions: 1 | 2;
  timeoutTurns: number;            // 20
  centreDefBonus: number;          // 0
}

export type Phase = 'arrange' | 'play' | 'pushChoice' | 'gameOver';
export type CombatOutcome = 'destroy' | 'push' | 'clash' | 'repel' | 'counterDestroy';

export interface CombatEvent {
  attackerId: string; defenderId: string;
  rolls: [number, number] | null; margin: number; outcome: CombatOutcome;
  crushed?: boolean;
}

export interface PlayerSlot { name: string; isAI: boolean; aiDifficulty?: Difficulty }

export interface DejarikState {
  config: DejarikConfig; rngState: number;
  players: Record<Side, PlayerSlot>;
  pieces: Piece[];                 // destroyed pieces are removed from this list and recorded in `graveyard`
  graveyard: Piece[];
  phase: Phase; toMove: Side; arrangeQueue: Side[];
  actionsLeft: number; turnNumber: number;
  turnsSinceDestroy: number;
  pendingPush?: { chooser: Side; pieceId: string; options: SpaceId[] };
  positionCounts: Record<string, number>;
  lastEvent?: { kind: 'move'; pieceId: string; path: SpaceId[] } | { kind: 'combat'; combat: CombatEvent } | { kind: 'push'; pieceId: string; from: SpaceId; to: SpaceId };
  result?: { winner: Side | null; reason: 'annihilation' | 'timeout' | 'repetition' | 'resign' };
  actionHistory: ActionLogEntry[]; // reuses the shared ActionLog shape
  error?: string;
}

export type DejarikAction =
  | { type: 'ARRANGE'; side: Side; order: PieceClass[] }        // left-to-right on the home spaces
  | { type: 'MOVE'; side: Side; pieceId: string; to: SpaceId }
  | { type: 'ATTACK'; side: Side; pieceId: string; targetId: string }
  | { type: 'PUSH_TO'; side: Side; to: SpaceId }
  | { type: 'PASS'; side: Side }                                 // gives up the remaining actions
  | { type: 'RESIGN'; side: Side };
```

- **Destination only.** `MOVE` carries only the destination. The engine finds the shortest legal path with a BFS and stores it in `lastEvent.path` for animation, so peers never send paths.
- **Illegal actions** return the same state with `error` set. This copies Sabacc's `reject()` helper.

## 3. Board, RNG and engine

**board.ts**
- `NEIGHBOURS: SpaceId[][]` is built once.
- **Polar coordinates:**
  - Centre is at r = 0.
  - Inner spaces are annular sectors from r ∈ [0.22, 0.58] of the board radius. Outer spaces span [0.58, 0.95].
  - The angle of ray k is `θ = π/2 + k·π/6 + rotation`, where rotation is chosen so the viewing player's arc (rays 0–5) sits at the bottom.
- `spaceCenter(id)` returns the point where a token sits. `sectorPath(id)` returns the SVG `d` for the space: two arcs and two radial lines.

**RNG**
- Reuse mulberry32 (`nextRandom`, `Rng`) from `sabacc/deck.ts`.
- **Recommended:** move it to `src/utils/rng.ts` once the Sabacc work has landed, and have both games import from there. Until then, `dejarik/rng.ts` re-exports it from the Sabacc module. **Do not touch `src/games/sabacc` while it is in flux.**

**moves.ts**
- `reachable(state, pieceId) → Map<SpaceId, SpaceId[]>` is a BFS over the states `(space, enteredCentreFromRay | null)`.
  - It skips occupied spaces and stops at MOV steps.
  - The centre rule: a path that enters C from inner ray k may only continue to inner ray k+6. A piece that starts on C may leave to any inner space.
  - With `movement: 'exact'`, it is a DFS over simple paths that keeps only endpoints at exactly MOV. Simple paths stay short, because MOV ≤ 4 and there are only 25 spaces.
- `attackTargets(state, pieceId)` returns the adjacent enemies, and nothing if the piece has already attacked this turn.
- `legalActions(state)` drives the engine's validation, the AI and the UI highlights. **The engine validates an action by checking that it is in `legalActions`, so these can never disagree.**

**combat.ts**
- `MARGIN_BANDS` maps a margin to an outcome.
- `ODDS[atk-def+10]` is a precomputed table of the 5 outcome probabilities, built by enumerating all 36 dice pairs. The UI preview and the AI's chance nodes both read it.
- `resolveCombat(rng, atk, def, cfg)` returns `{rolls, margin, outcome}`.

**Engine state machine**

```
arrange (Tide, then Ember, if enabled) → play
play: an action with actionsLeft--
  ATTACK → resolve → push/repel with ≥1 empty neighbour → phase 'pushChoice' (chooser = the winner)
                    → no empty neighbour → crushed (destroyed)
  PUSH_TO → back to play
  after each action: check annihilation; at actionsLeft 0 or PASS → end turn
end turn: toMove flips, actionsLeft = 2, clear attackedThisTurn, turnsSinceDestroy++ (reset on any destroy),
          increment positionCounts[key]; ≥3 → draw; turnsSinceDestroy ≥ timeoutTurns → score (§3.6)
start of turn: if legalActions is empty → automatic PASS (logged)
```

- **Push choice.** With only one push option, the engine applies it automatically. When the AI is the chooser, `gameLogic.processAITurn()` fills in the choice.
- **Position key** = side to move + the sorted `id@space` pairs. Repetition is checked only at turn boundaries.

## 4. Test matrix

**dejarikBoard.test.ts**
- Degree counts: C = 12, each inner space = 4, each outer space = 3. Adjacency is symmetric. The graph is connected.
- Polar round-trip: `spaceCenter` lands inside `sectorPath` (point-in-annulus check) for all 25 spaces.

**Movement (`it.each`)**

| Case | Expected |
|---|---|
| Scout (MOV 4) at O1, empty board | O7 is reachable straight through the centre (O1→I1→C→I7→O7). O6 is not reachable (it needs 5 steps) |
| Brute at I0, MOV 2, through C | Reaches C, I1, I11, O0, O1, O11… and **I6**. Does **not** reach I3 |
| Piece starting on C | Reaches all 12 inner spaces in 1 step |
| A friendly piece blocks I1 | No path through I1. A path around the block is still found |
| Warden (MOV 1) boxed in by 3 pieces | No moves |
| `exact` mode, Brute at O1 | Only spaces at exactly 2 steps along simple paths |

**Combat**
- The `ODDS` rows sum to 1.
- At equal ratings: destroy = 3/36, push = 12/36, clash = 6/36. The table is symmetric.
- Striker against Striker: destroy 21/36, push 12/36, clash 2/36, repel 1/36.
- Deterministic mode gives a single outcome for every matchup.
- A seeded RNG gives the same rolls on every run.
- Injected rolls exercise every band edge: margins −4, −3, 0, +1, +3, +4.

**Engine**
- Setup places pieces on O1–O4 and O7–O10.
- ARRANGE validates a permutation.
- The first turn has 1 action and later turns have 2.
- A second attack by the same piece is rejected. Move→attack and attack→move both work with one piece.
- A push with a single option applies automatically. A push with several options enters `pushChoice`, and only the chooser may act.
- A crush happens when the defender is surrounded.
- Repel works the same way in reverse.
- Annihilation ends the game immediately, even mid-turn.
- A player with no legal actions passes automatically.
- After 20 turns without a destroy, timeout scoring runs, with each tie-break tested separately.
- Threefold repetition gives a draw.
- Resign ends the game.
- Wrong side, wrong phase and illegal destinations set `error` and leave the state otherwise identical (deep-equal).
- The reducer is immutable: the input state is deep-frozen in tests.

**Property tests**
- 500 seeded random games of random legal play. Every generated action is accepted. Piece counts never increase, and no two pieces share a space. Every game ends within 400 turns because of timeout or repetition.
- Applying the same action log from the same seed reproduces the same final state hash.

## 5. AI

`DejarikAI` mirrors `PazaakAI`/`SabaccAI`: a constructor with a difficulty and `static getDifficultySettings()`. It runs in `ai.worker.ts` so the UI never stalls. The UI waits a 500–900 ms "think" delay so the AI doesn't move instantly.

**Search: expectiminimax over individual actions**
- **Decision nodes** are actions (MOVE / ATTACK / PASS / PUSH_TO). A turn is 2 plies of the same side.
- **Chance nodes** come after ATTACK. They have at most 5 outcomes, weighted by `ODDS`. Push results expand into the winner's `PUSH_TO` options.
- **Pruning.** Use alpha-beta at decision nodes and Star1 bounds at chance nodes. Since the eval is bounded, Star1 is safe.
- **Move ordering.** Try attacks first, sorted by expected material swing. Then moves into the centre or next to weak enemies, then the rest. A transposition table keyed by a **Zobrist hash** (piece × space plus side to move plus actions left).
- **Branching.** Each action has about 30–60 options and a turn has 2 actions, so a full turn is about 2–3k leaves before chance nodes. Iterative deepening runs with a time budget.

**Evaluation (from the mover's point of view), a weighted sum:**
- **Material.** Σ piece value, where value = 1.0·ATK + 1.0·DEF + 0.6·MOV + 4 (base). A destroy is worth far more than any positional term.
- **Threat.** For each enemy adjacent to (or reachable next turn by) one of my pieces, the expected material swing of the best attack from `ODDS`, minus the same calculation for the opponent. Weight 0.5.
- **Safety.** A penalty for low-DEF pieces adjacent to high-ATK enemies, and for pieces with no empty neighbour (crush risk).
- **Centre.** +1.5 for holding C, +0.3 for each inner space held.
- **Mobility.** 0.05 × the number of reachable spaces.
- **Clock awareness.** When `turnsSinceDestroy` nears the timeout, add the timeout-scoring terms (piece count first, then C, then stat total). The side that is ahead then plays for the clock, and the side that is behind is pushed to attack.

| Setting | Easy | Medium | Hard |
|---|---|---|---|
| Search | 1 ply: best single action by eval, plus noise | Full current turn (2 actions plus chance), then static eval | Iterative deepening to my turn + opponent's turn (4 action plies), 600 ms budget, TT |
| Eval terms | Material + threat only | All terms | All terms with tuned weights |
| Mistake rate (random legal action) | 0.30 | 0.08 | 0 |
| Push choice | Random | Eval-best | Eval-best |

**Alternative.** If Hard is still too slow on mobile, swap in **MCTS with chance sampling** (UCT with c = 1.2, ~3k playouts with Easy-policy rollouts, depth cap of 20 actions). The `DejarikAI.search()` interface stays the same, so this is a drop-in.

**`dejarikAI.test.ts`**
- The AI only ever returns legal actions.
- It takes a free destroy when one is available (mate-in-1 style puzzles).
- It avoids an obvious counter-destroy, such as attacking a Warden with a Scout at 3 vs 6.
- Hard beats Easy in at least 70% of 100 seeded games.
- Medium makes its move in under 150 ms on a CI runner.

## 6. Game modes

1. **vs AI.** The "vs AI" modal is reused with a difficulty and side picker. The human always sees their arc at the bottom.
2. **Hot-seat (local 2 player).** Both slots are human. `config.arrangePhase` uses a "pass the device" screen between arrangements. An option, on by default, rotates the board to the side to move.
3. **P2P (later, M7).** See §8.

**Routes in `navigation.ts`** (to be added later by whoever owns that file): `dejarik` (vs AI), `dejarik-local`, `dejarik-multiplayer`, `dejarik-rules`.

## 7. UI

**DejarikBoard.tsx** is one `<svg viewBox="-100 -100 200 200">`, so it scales to any container:
- **Projector plinth.** Reuse the `TableSurface` style for the projector base. Add a radial holo-glow gradient and a scanline pattern drawn in `SvgDefs`.
- **25 spaces.** Each is a `<path d={sectorPath(id)}>` with alternating light/dark fill, as on screen. The home arcs get a faint tint in the side's accent colour.
- **Highlights:**
  - Reachable spaces get a pulsing `ACCENTS.main` rim.
  - Attack targets get an `ACCENTS.minus` reticle.
  - Push options get dashed `ACCENTS.special` rims.
  - The selected piece gets a glow ring.
- **Tokens.** `HoloPiece` sits on a projected "hologram" disc. It shows a creature glyph, stat pips (ATK/DEF/MOV) and a translucent flicker. It slightly counter-rotates so it always stays upright.
- **Combat preview.** Hovering or focusing a target shows a popover with the five outcome percentages from `ODDS`.
- **Animation:**
  - Moves step along `lastEvent.path`: each step is a CSS `transform: translate()` transition of about 150 ms.
  - Combat shows two `PipDie` tumbling, an outcome banner ("PUSH +2"), a shake, and then the push slide.
  - A destroyed piece runs a dissolve, a scanline-wipe opacity animation.
  - All of this honours `prefers-reduced-motion` by swapping to instant moves and a text banner.
- **HUD (`DejarikHud`)** is built from Fluent v9 components and uses `FLUID_TYPE`. It shows:
  - turn and side, the action pips (2), the timeout counter and a captured-pieces tray
  - Pass, Resign and Undo buttons. Undo works only in hot-seat and vs AI Easy, by replaying the log.
  - the shared `ActionLog` and a rules drawer
- **Keyboard play:**
  - Spaces use roving tabindex.
  - ←/→ move along the current ring.
  - ↑/↓ move between outer, inner and centre (same ray).
  - Enter/Space selects a piece or confirms a target.
  - Esc cancels.
  - `A` cycles attack targets, `P` passes, `?` opens the rules.
  - 1–4 select pieces by class order.
- **Accessibility:**
  - Each space is `role="button"` with an `aria-label`, for example "Outer ring, ray 3: your Striker, attack 6, defence 2, move 3. Can move."
  - Combat results and AI moves are announced through an `aria-live="polite"` region.
  - Colour is never the only cue. Sides also differ by token shape (Ember tokens are hex discs, Tide tokens are round discs), and highlights use different line styles.
- **Small screens.** The board takes the full width and the HUD collapses under it. Touch targets are at least 44 px, which a 200-unit viewBox gives at about 360 px wide, because the outer sectors are the largest spaces.

## 8. Multiplayer (later)

**Reuse:**
- `PeerConnectionManager` through `PeerConnectionContext`.
- The `MultiplayerPazaakGame` protocol: `CLIENT_ACTION` → the host runs `applyAction` → `ACTION_APPLIED` with a version number, plus heartbeats and `STATE_REQUEST` resync.

**Simpler than Sabacc:**
- There are no hidden cards, so the host can broadcast the full state minus `rngState` with `sendToAll`.
- Guests can **optimistically apply MOVE and PASS**, which are deterministic. ATTACK must wait for the host's resolution, because it needs the dice.

**Dice fairness (optional).** Use a commit-reveal handshake at game start. Each peer sends `hash(seedPart)`, then reveals `seedPart`, and the initial `rngState` is `xor` of the two. Either side can then verify every roll from the action log, and the host can't cherry-pick seeds.

**Context.** Generalise `MultiplayerContext` with `gameType: 'pazaak' | 'sabacc' | 'dejarik'`, as the Sabacc plan already requires. Do this after Sabacc's M7 so the two efforts don't collide.

**Disconnects.** After a 60 s grace period, offer the remaining player "claim win" or "continue vs AI".

## 9. SVG assets (shared library, `src/components/svg/DejarikArt.tsx`)

All original and parametric, using `ACCENTS` and `DEF` gradients from `theme.ts`. No creature likenesses from the films.

| Component | Props | Notes |
|---|---|---|
| `HoloBoard` | `rotation`, `children` | Plinth, rings and sector paths, and exports polar helpers. Alternating `neutral` tones |
| `BoardSpace` | `id`, `state: 'idle'\|'reach'\|'target'\|'push'\|'focus'` | A sector path with a highlight style per state (rim colour **and** dash pattern) |
| `HoloPiece` | `side`, `cls`, `selected`, `dimmed`, `size` | Projector disc, glyph and stat pips. Side shape: hex (Ember) or round (Tide). Ember = `special` accent, Tide = `plus` |
| `CreatureGlyph` | `creature` (8 ids) | Eight original geometric silhouettes built from simple primitives: Cindermaw, Sunlance, Basaltback, Ashskitter, Reefhulk, Rimefang, Shellward, Frostdart |
| `StatPips` | `atk`, `def`, `mov` | Three short pip bars with icons (fang, shield, chevron) |
| `PipDie` | `value 1–6`, `rolling`, `accent` | A d6 with pips. Shares its rounded body with `SpikeDie` |
| `OutcomeBanner` | `outcome`, `margin` | Holo text strip in `FONT_DISPLAY` |
| `ActionPips` | `left`, `max` | Two glowing pips for the turn's actions |
| `HoloFlicker` defs | none | Scanline pattern plus a flicker filter, added to `SvgDefs` |

## 10. Milestones

1. **M1: Board and combat.** `types`, `board`, `combat` (ODDS) and RNG reuse, with board and combat tests. *Exit criterion:* the topology and odds tests are green.
2. **M2: Engine.** `moves` and `engine`, covering arrange, turns, push choice, win/draw, repetition and timeout. The engine and property tests pass.
3. **M3: Hot-seat UI.** `HoloBoard`/`HoloPiece` with placeholder glyphs, selection and highlights, the HUD and the route wiring. Fully playable by two humans.
4. **M4: AI.** Easy and Medium, the worker, the vs-AI modal and the AI tests.
5. **M5: Art and animation.** The eight creature glyphs, dice, banners, reduced motion and sounds through `soundEffects`.
6. **M6: Accessibility and rules.** Keyboard play, aria-live, `DejarikRules.tsx` generated from rules.md, and the odds popover.
7. **M7: Hard AI and tuning.** Iterative deepening, the transposition table and eval tuning by self-play. Re-check balance by measuring Ember's (first player's) win rate between AIs of equal strength, aiming for 48–52%. If it is off, adjust `firstTurnActions` or the arrange order.
8. **M8: P2P.** Generalise the context, add `multiplayerDejarik.ts` and the commit-reveal seed, then test manually with 2 browsers.
9. **M9: Variants.** A settings panel for the `DejarikConfig` flags (deterministic, exact movement, classic rosters, centre bonus), with a test for each flag.
