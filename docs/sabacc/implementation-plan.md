# Corellian Spike Sabacc: Implementation Plan

This plan implements the canonical ruleset in [corellian-spike-rules.md](./corellian-spike-rules.md) (§ numbers below refer to that file). It follows the conventions the Pazaak code already uses:
- an engine class that returns `GameState` (`gameLogic.ts`)
- an AI class with `getDifficultySettings` (`aiLogic.ts`)
- a single `types.ts`
- a `*GameLayout.tsx` plus `*Rules.tsx`
- bun:test tests in `src/tests/`
- host-authoritative peer-to-peer sync (`src/utils/multiplayerGame.ts`)

**Two deliberate departures from Pazaak:**
1. **A pure reducer plus a seeded RNG.** `PazaakGame` mutates its state and calls `Math.random` directly. Sabacc instead uses a pure reducer, `applyAction(state, action) → state`, with the RNG state stored inside `GameState`. That makes tests deterministic, lets the host replay actions, and stops a guest from predicting shuffles. A thin `SabaccGame` class wraps the reducer so the UI can call it the same way it calls `PazaakGame`.
2. **Hidden information.** In Pazaak every card is visible. In Sabacc each player's hand and the deck are secret, so every consumer except the engine (the AI and peers) works from a **redacted `PlayerView`**.

## 1. File layout

```
src/games/sabacc/
  types.ts            card, player, state, action, config types
  deck.ts             createDeck(), shuffle(rng), mulberry32 seeded RNG
  handEvaluator.ts    classify(), evaluate(), compareHands(), rankPlayers()
  betting.ts          pure helpers: legal bets, call amount, round-complete check
  engine.ts           applyAction() reducer and phase transitions; no React, no I/O
  gameLogic.ts        SabaccGame class wrapper (mirrors the PazaakGame API)
  view.ts             toPlayerView(state, playerId): redacts hands and deck
  aiLogic.ts          SabaccAI class (difficulty, personality)
  SabaccGameLayout.tsx, SabaccTable.tsx, SabaccActionBar.tsx, SabaccRules.tsx
src/tests/sabaccEvaluator.test.ts, sabaccEngine.test.ts, sabaccBetting.test.ts, sabaccAI.test.ts
src/utils/multiplayerSabacc.ts   MultiplayerSabaccGame (mirrors MultiplayerPazaakGame)
```

## 2. Types (sketch)

```ts
export type Suit = 'circle' | 'triangle' | 'square';
export interface SabaccCard { id: string; value: number; suit: Suit | null } // value −10..10; sylop: value 0, suit null
export type DieFace = 'spike' | 'circle' | 'triangle' | 'square' | 'sylop' | 'star';

export interface SabaccConfig {
  ante: number;                 // A; hand pot gets 2A, Sabacc pot gets A
  startingCredits: number;      // default 500
  maxRaisesPerPhase: number;    // 3
  raiseCap: 'pot' | 'none';
  phaseOrder: 'trade-bet-spike' | 'trade-spike-bet';
  shift: 'doubles-redraw' | 'match-two-doubleSpike-all' | 'off';
  extraHands: { prime: boolean; idiotsArray: boolean; orslStraights: boolean };
  sameClassTiebreak: 'lower' | 'higher';
  bombOut: { enabled: boolean; threshold: number; penalty: number };
  handsPerMatch: number | null; // null = play until one player remains
}

export interface SabaccPlayer {
  id: string; name: string; isAI: boolean; aiDifficulty?: Difficulty;
  hand: SabaccCard[]; credits: number;
  status: 'active' | 'junked' | 'out';   // out = no credits left
  committedThisPhase: number;            // betting
  hasActedThisPhase: boolean;
}

export type Phase = 'setup' | 'trade' | 'bet' | 'spike' | 'showdown' | 'handEnd' | 'matchEnd';

export interface SabaccState {
  config: SabaccConfig; rngState: number;
  players: SabaccPlayer[]; dealerIndex: number; currentPlayerIndex: number;
  phase: Phase; round: 1 | 2 | 3; handNumber: number;
  drawPile: SabaccCard[]; discardPile: SabaccCard[];
  handPot: number; sabaccPot: number;
  currentBet: number; raisesThisPhase: number;
  lastDice?: [DieFace, DieFace]; lastShift?: boolean;
  showdown?: ShowdownResult;
  actionHistory: ActionLogEntry[];       // same shape as Pazaak's, reused by ActionLog.tsx
}

export type SabaccAction =
  | { type: 'START_HAND' }
  | { type: 'GAIN'; playerId: string }
  | { type: 'BUY_DISCARD'; playerId: string }
  | { type: 'SWAP_DECK'; playerId: string; discardCardId: string }
  | { type: 'SWAP_DISCARD'; playerId: string; discardCardId: string }
  | { type: 'STAND'; playerId: string }
  | { type: 'CHECK' | 'CALL'; playerId: string }
  | { type: 'RAISE'; playerId: string; amount: number }
  | { type: 'JUNK'; playerId: string }
  | { type: 'ROLL_SPIKE' }             // dispatched by the host or dealer; the result comes from rngState
  | { type: 'NEXT_HAND' };
```

## 3. Engine state machine

```
setup → START_HAND: rotate dealer, collect antes, shuffle, deal 2 each, flip 1 to discard
  → trade (round r): each active player in seat order takes 1 trading action
  → bet: loop until every active player has acted && committedThisPhase == currentBet (or has junked)
  → spike: ROLL_SPIKE; on doubles, every active player redraws hand.length cards
  → r < 3 ? trade(r+1) : showdown
showdown → evaluate, pay the hand pot (and the Sabacc pot if total == 0), apply bomb-out → handEnd
handEnd → NEXT_HAND, or matchEnd if ≤ 1 player still has credits / the hand limit is reached
```

- **Single survivor:** at any point when only one player is `active`, the engine jumps straight to `handEnd`. That player takes the hand pot and the Sabacc pot carries over.
- **Players with no credits** become `out` and are skipped when seating the next hand.
- **Reshuffling:** when the draw pile is empty, the engine shuffles the discard pile (minus its top card) back in. The shift and the blind draw also use this.
- **Illegal actions** (wrong player, wrong phase, not enough credits) are no-ops that return the same state plus an `error` field. The UI uses it for toasts. This matches how Pazaak guards its actions.
- **AI turns:** `SabaccGame.processAITurn()` mirrors Pazaak. The UI calls it on a timer, and it does `applyAction(state, ai.decide(toPlayerView(state, aiId)))`.

## 4. Hand evaluation

`evaluate(hand, config) → { total, classRank, classKey: number[], tiebreak: number[], name }`

- `classRank` runs from 1 (Pure Sabacc) to 11 (Sabacc). Nulrhek hands get 99. Optional hands slot in where the config puts them: Prime/Idiot's Array at 0, ORSL straights next to their nearest Toymaker equivalent.
- `classify` checks the classes in order and returns the first match (rules §5). It works on a multiset of magnitudes, a positive-only multiset and a negative-only multiset, plus a sylop count.
- `classKey` holds the same-class tiebreak values. With `sameClassTiebreak: 'lower'` they are negated, so a lower magnitude compares as higher.
- `tiebreak = [-|total|, total > 0 ? 1 : 0, cardCount, positiveSum, maxPositive]`.
- `compareHands(a, b)` compares lexicographically: `-classRank`, then `classKey`, then `tiebreak`.
- `rankPlayers()` groups players that are exactly tied. A remaining tie for first place triggers the **blind draw** inside the engine, using the RNG, and is logged.

### Test matrix (`sabaccEvaluator.test.ts`)

**Classification** (`it.each`). Value 0 means a sylop.

| Hand | Expected class |
|---|---|
| 0 0 | Pure Sabacc |
| +10 +10 −10 −10 0 | Full Sabacc |
| +5 +5 −5 −5 0 | Fleet(5), not Squadron or Rule of Two |
| +2 −2 0 | Yee-Haa(2) |
| +10 −10 0 | Yee-Haa(10); becomes Prime Sabacc when `extraHands.prime` is on |
| +4 +4 +4 −6 −6 | Rhylet(4) |
| −2 −2 −2 +3 +3 | Rhylet(2), the reversed-sign form |
| +10 +10 −10 −10 | Squadron(10) |
| +1 +2 +3 +4 −10 and −1 −2 −3 −4 +10 | Gee Whiz (beats Khyron even though it contains a run) |
| +1 −2 −3 +4 | Straight Khyron(1) |
| +2 +2 +2 −6 | Banthas Wild(2) |
| +2 +2 +2 +2 −8 | Banthas Wild(2): four of a kind with the same sign is **not** a Squadron |
| +4 +4 −1 −1 −6 | Rule of Two(4,1) |
| +5 −5 | Sabacc |
| +3 −1 −2 | Sabacc |
| 0 +2 +3 | Nulrhek(+5); Idiot's Array when that option is on |
| +7 | Nulrhek(+7), a hand of one card is impossible but the evaluator should still be safe with it |

**Ordering.** Each line's left side must beat its right side (`compareHands > 0`).

1. Pure `0 0` > Full `+10 +10 −10 −10 0` > Fleet `+3 +3 −3 −3 0`
2. Fleet(3) > Fleet(7) when the tiebreak is `lower`; this reverses when it is `higher`
3. Fleet(9) > Yee-Haa(1) > Rhylet > Squadron > Gee Whiz > Khyron > Banthas Wild > Rule of Two > Sabacc. Use the hands above.
4. Yee-Haa(2) > Yee-Haa(9)
5. Sabacc `+3 +4 −7` > Sabacc `+5 −5` (more cards)
6. Sabacc `+6 +3 −9` > Sabacc `+4 +3 −7` (higher positive sum)
7. Any Sabacc (`+1 −1`) > the best Nulrhek (`+1 +5 −5`, total +1)
8. Nulrhek `+2 −1` (+1) > `−2 +1` (−1), so positive wins at equal distance
9. `+1 +5 −5` (+1, 3 cards) > `+3 −2` (+1, 2 cards)
10. `+6 −5` > `+4 −3` (both +1, positive sum 6 > 4)
11. `+5 +3 −7` > `+4 +4 −7` (both +1, positive sum 8; max card 5 > 4)
12. `+1` vs `+1` of a different suit compares as `0` (exact tie, so it goes to the blind draw)
13. `−3 −4` vs `−2 −5` both total −7 with no positive cards, so the result is `0` (documented tie)
14. Idiot's Array on: `0 +2 +3` > Pure Sabacc, and `payout.sabaccPot === 0`

A **property test** shuffles 10k seeded random hands and checks two things: `compareHands` is antisymmetric, and it is transitive on sampled triples.

**Engine tests:**
- antes and pot totals
- 62 cards are conserved across draw pile + discard pile + hands after every action
- the hand cap of 5
- free swaps don't change credits
- a junk costs 1A
- the betting phase ends correctly after raise/call chains
- a seeded roll of doubles redraws hands of the same size
- the round 3 shift happens before the showdown
- the Sabacc pot carries over on a Nulrhek win and pays out on a zero win
- one remaining player wins immediately
- a player who can't call is forced to junk
- a bankrupt player is skipped
- `toPlayerView` never leaks an opponent's cards or the order of the draw pile

## 5. Credit and betting model

- Credits are integers with no fractions. The defaults are **A = 10** and **500 starting credits**.
- `betting.ts` exposes `callAmount(p)`, `minRaise(state)` (= the current bet + A), `maxRaise(state)` (pot-limit), `legalBetActions(state, pid)` and `isBettingComplete(state)`.
- **Closing the action:** after a raise, every other active player's `hasActedThisPhase` resets.
- The trading costs (1A/2A) and the junk penalty go into the hand pot through the same `payToPot` helper, which clamps at the player's current credits.
- No side pots. A player who can't call must junk (rules §4.2), which keeps the pot logic simple.
- **Match end:** the last player with credits wins, or the richest player after `handsPerMatch`. The result feeds a "Hand History" panel built from the existing `RoundHistory.tsx`.

## 6. AI opponents

`SabaccAI` mirrors `PazaakAI`: a constructor that takes a difficulty, and `static getDifficultySettings()`. It decides only from a `PlayerView`: its own hand, the discard pile, the cards seen so far (discards, junked hands, showdowns) and the opponents' hand sizes.

| Setting | Easy | Medium | Hard |
|---|---|---|---|
| Trading | Greedy: minimise \|total\| after a 1-step expected draw | Expected rank after the draw, using the unseen-card distribution | Monte Carlo (≈300 rollouts) to the end of round 3, including the 1/6 shift risk |
| Win estimate | Heuristic from \|total\| | Rank percentile against sampled opponent hands | Monte Carlo showdown equity against N opponents |
| Betting | Calls when \|total\| ≤ 3, otherwise checks or junks; rarely raises | Pot odds: call if equity > call/(pot+call); raise when equity > 0.6 | Pot odds plus position, plus semi-bluffs on early rounds |
| Bluff rate | 0 | 0.05 | 0.12 |
| Mistake rate (mirrors `optimalPlayRate`) | 0.35 | 0.15 | 0.03 |

- Each AI seat also gets a **personality** (`aggression` 0–1, `riskTolerance` 0–1), drawn randomly within a range for its difficulty, so a table of several AIs doesn't play identically.
- Seats run 2–8 players in total: one human plus 1–7 AIs. The setup dialog follows the existing "vs AI" modal, adding a player-count slider and a difficulty per seat.
- AI turns run on a 600–1200 ms delay and log through `aiLastAction`/`actionHistory` like Pazaak.
- `sabaccAI.test.ts` checks four things:
  - the AI only ever returns legal actions
  - Hard beats Easy over 200 seeded hands
  - the AI never junks while holding a Sabacc
  - it never reads hidden state (it gets a frozen `PlayerView` and the tests assert there are no extra keys)

## 7. Multiplayer (reusing peerjs)

**What we reuse:**
- `PeerConnectionManager` as the transport.
- The protocol from `MultiplayerPazaakGame`: `CLIENT_ACTION` → host validates through `applyAction` → `ACTION_APPLIED` with a version number. It also has heartbeats and `STATE_REQUEST` for resync.

**What changes:**
1. **Per-peer state.** The host must **not** broadcast full state with `sendToAll`. It sends each peer `GAME_STATE_SYNC { gameState: toPlayerView(state, peerPlayerId) }`. That needs `sendTo(peerId, msg)` on `PeerConnectionManager`, if it doesn't already have it. `ACTION_APPLIED` carries the redacted view in the same way.
2. **Host-only randomness.** The RNG seed lives only on the host, because `rngState` is removed from views. Guests can't see shuffles or rolls in advance. The host plays dice animations when the redacted `lastDice` arrives.
3. **No optimistic updates.** Guests don't apply optimistic actions; every action needs the host to validate it against hidden information. They show a pending spinner until the action is confirmed.
4. **Generalised context.** `MultiplayerContext.tsx` currently imports Pazaak types and has Pazaak-specific stages (`sideDecksSelected`). Add `gameType: 'pazaak' | 'sabacc'` to the room and lobby messages (`GAME_START`) and widen `gameState` to a union. Sabacc has no side-deck stage; "ready" goes straight to `START_HAND`.
5. **Seats and disconnects.** Seats 2–8, with the host as seat 0. A peer that disconnects is auto-junked when their turn comes. AI fill-ins for empty seats are optional and can come later.

Coordinate the context changes with whoever owns `src/contexts/`. This should be the last milestone.

## 8. UI layout (Fluent UI v9 + shared SVG)

- **Table.** `SabaccTable` is an SVG oval felt. Seats are spaced around it by count, using `angle = π/2 + 2πi/n`, with the human always at the bottom.
  - Each seat shows name, credits, card backs (count), its status chip (Active/Junked/Out) and a dealer button.
  - The current seat gets a glow.
- **Centre of the table:**
  - the draw pile, which shows its count
  - the discard pile, which shows its top card face up
  - the **Hand Pot** and **Sabacc Pot** as chip stacks with numeric labels
  - the two spike dice
  - a round indicator ("Round 2/3 · Betting")
- **Player hand.** Shown in a bottom tray, with a live total and the predicted class name ("Yee-Haa", "Nulrhek +2").
  - Swaps work in two steps: select a hand card, then click the deck or discard pile. A Fluent `Dialog` confirmation offers the same actions for keyboard users.
- **Action bar.** It shows different buttons per phase, the same as the Pazaak hotkey pattern:
  - **Trade:** Gain `G`, Buy discard `B`, Swap deck `S`, Swap discard `D`, Stand `T`, Junk `J`.
  - **Bet:** Check/Call `C`, Raise `R` (a `Slider` + `SpinButton` bounded by the min and max raise), Junk `J`.
  - Disabled buttons show tooltips with the cost.
- **Shift.** The dice tumble for about 800 ms. On doubles, a "SABACC SHIFT" banner appears and the cards fly to the discard pile and back.
- **Showdown overlay.** Hands are revealed in seat order, each with its class badge and rank. The overlay explains why the winner won (for example "Tiebreak: more cards") and pays out chips with an animation.
- **Sidebars.** The existing `ActionLog`, a rules drawer (`SabaccRules.tsx`, generated from the rules doc) and a hand-ranking cheat sheet.
- **App wiring.** Add `sabacc-spike` to the `GameMode` in `App.tsx`, then enable the nav item. Kessel stays "Coming Soon."
- **Small screens.** Below 600 px, opponents collapse into a horizontal strip.

## 9. SVG assets for the shared component library

Everything is original and parametric. No film or park artwork, and no assets copied from the deck. Colours come from Fluent tokens or a shared palette, so light and dark themes work.

| Component | Props | Notes |
|---|---|---|
| `SuitGlyph` | `suit: 'circle'\|'triangle'\|'square'`, `size`, `filled` | Simple geometric outlines. They are shared with the dice. |
| `SabaccCardFace` | `value`, `suit`, `size`, `selected`, `dimmed` | Positive cards use a green family with an upright glyph. Negative cards use a red family with an inverted glyph and a minus sign. Colour must never be the only cue: the sign appears in the corner indices. Pip count = \|value\| for 1–6, numeral plus large glyph for 7–10. Has an `aria-label` such as "minus 7 triangle." |
| `SylopCard` | `size` | A neutral or blue colour with a distinct emblem (an original "balance" mark) and a large 0. |
| `CardBack` | `size`, `variant` | One back shared across games, with a Sabacc pattern variant. Also used for the draw pile, with stacked offsets. |
| `SpikeDie` | `face: DieFace`, `rolling` | Rounded square. Faces: spike (a starburst), circle, triangle, square, sylop mark, star. The `rolling` state uses a CSS transform (respecting `prefers-reduced-motion`). |
| `Chip` / `ChipStack` | `denomination` (1/5/25/100), `count` | Denominations are told apart by colour and by an edge pattern. The stack renders `min(count, 8)` chips plus a numeric label. Pazaak could reuse it later. |
| `PotMarker` | `kind: 'hand'\|'sabacc'`, `amount` | Two different rings, so the Sabacc pot stands out. |
| `DealerButton`, `SeatPlate` | name, credits, status | Shared table chrome. |
| `TableFelt` | `seats`, `children` | An oval with a rail. Computes the seat anchor coordinates. |

## 10. Milestones

1. **M1 – Core model.** `types`, `deck`, seeded RNG, `handEvaluator`, and the complete evaluator test matrix. *Exit criterion:* the classification and ordering tests are green.
2. **M2 – Engine without betting.** Trade, spike, showdown and pots (antes only), plus `view.ts`, the conservation tests and the redaction tests.
3. **M3 – Betting.** `betting.ts`, junk penalties, forced junk, single survivor, match end, and the betting tests.
4. **M4 – UI vs 1 AI.** Table, hand, action bar, hotkeys, showdown overlay, Easy AI, and the App/nav wiring. This depends on the SVG library: use placeholder SVGs until the shared components land.
5. **M5 – Full AI.** Medium and Hard AIs, personalities, a 2–8 seat setup dialog, and the AI tests.
6. **M6 – Rules and polish.** `SabaccRules.tsx`, cheat sheet, sounds (through `soundEffects`), animations, reduced motion, and accessibility labels.
7. **M7 – Multiplayer.** Generalise the context, add per-peer views, `MultiplayerSabaccGame`, and a 3-browser manual test.
8. **M8 – Variants.** A settings panel exposing the `SabaccConfig` toggles from rules §8, with tests for each toggle.
