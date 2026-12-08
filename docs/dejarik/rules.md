# Dejarik: Rules Used by the App

The app plays the **Galaxy's Edge rules (June 2019)**, from the instruction sheet sold with the park's Dejarik board game. The project owner supplied it; see also <https://www.youtube.com/watch?v=rGGdn_d6nlI>.

## Board

- **Spaces:** 25, in three rings called Orbits:
  - the Outer Orbit (12 spaces);
  - the Middle Orbit (12 spaces);
  - the centre, **The Dejarik** (1 space). Pieces can never move into it.
- **Rays:** 12. A Ray is a straight line of 5 spaces across the board.
  - "In Ray" means in or out along one Ray. "In Orbit" means round a ring.
- **In code:** space id = orbit × 12 + ray. Orbit 0 is the Middle Orbit, orbit 1 the Outer Orbit.
  - Orthogonal: 1 space in Orbit or 1 space in Ray.
  - Diagonal: the other Orbit, 1 Ray to either side.
  - Because the centre is closed, a move in Ray only ever goes between the Middle and Outer Orbits.

## Teams and abilities

The sheet's chart came through as flattened columns. We read it row by row, so each team fields one creature of each type:

| Type | Blue | Red |
|---|---|---|
| Brute | Kintan Strider | Mantellian Savrip |
| Predator | Ng'ok | K'lor'slug |
| Scout | Houjix | Ghhhk |
| Guardian | Monnok | Grimtaash the Molator |

This reading puts Houjix and Ghhhk together as the Scouts. That agrees with an earlier version of the sheet, which says they "can move off the start point and back again".

| Type | Movement (must use the full amount) | Attack range |
|---|---|---|
| Brute | 1 space orthogonally or diagonally. From the Outer Orbit it may instead move to the opposite end of its Ray, as if going backwards off the board | 1 space orthogonally or diagonally. Cannot attack a piece that has not moved from its starting position |
| Predator | 2 spaces in Orbit, or 1 space in Ray; can jump over pieces | L-shape: 1 space in Ray, then 2 in Orbit |
| Scout | 2 spaces in Orbit, or 1 space diagonally; can move off the start point and back again | 1 space in Ray. Can attack before or after moving, but only once |
| Guardian | L-shape: 1 space in Ray, then 2 in Orbit | 2 spaces in Orbit |

## Play

- On a turn, a player must take one action with one piece: Move or Attack.
- **Attack:** an opposing piece in range is taken, and the attacker moves onto its space.
- **Chain attacks:** after an attack, if another opposing piece is in the same attacker's range, it may attack again for free, and keep going while that holds.
- **Sudden death:** a player with only one piece left who fails to take an opposing piece within 3 turns loses. Each piece taken resets the count.
- **Winning:** take all of your opponent's pieces.
- **First player:** the youngest player goes first. The app lets you choose.

## Interpretations and house rules (not on the sheet)

- **Starting spaces:** Blue takes Outer rays 0–3 at the bottom, Red takes Outer rays 6–9 at the top, and Red's layout is Blue's turned half a turn. Order from ray 0: Guardian, Scout, Brute, Predator.
- **"Has not moved"** means the piece has never left its starting space. A Scout that steps out and back counts as having moved.
- **Scout's 2 spaces in Orbit** pass through empty spaces; it does not jump.
- **Guardian's L-shaped move** jumps like a chess knight, so only the landing space must be empty.
- **Chaining is optional.** The Scout never chains.
- **Draw:** 60 turns in a row with no piece taken.
- **No legal action:** that player passes. If neither player can act, the game is a draw.

## Implementation

- `src/games/dejarik/board.ts`: topology, the ability chart, the teams and SVG geometry.
- `src/games/dejarik/core.ts`: rules on a compact 24-byte board (with a has-moved bit), shared by the engine and the AI. It generates whole-turn plays (chains; the Scout's move+attack and attack+move) and does end-of-turn bookkeeping.
- `src/games/dejarik/engine.ts`: the UI reducer. It plays a turn step by step, using a `pending` state for chains and for the Scout's second action.
- `src/games/dejarik/aiLogic.ts`: a negamax alpha-beta search with iterative deepening and capture quiescence.
- `src/tests/dejarik.test.ts`: tests for every movement and attack pattern, chains, Scout combinations, sudden death and the AI.
