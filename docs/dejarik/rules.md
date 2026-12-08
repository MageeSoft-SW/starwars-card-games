# Dejarik: Rules Used by the App

## Source

The app follows the instruction sheet that comes with the **Galaxy's Edge Dejarik board game**. The project owner supplied it; our copy is an OCR'd transcription.

**What the sheet gives us:**
- **Board:** a circular board of three concentric circles. The outer and middle circles each have 12 tiles. The centre circle is split into four tiles, and nothing can stand on it or move across it.
- **Pieces:** 8 creature pieces, 4 per team (Blue base and Red base). Both teams have the same four creatures, with the same moves and attacks.
- **Turn:** on each turn a player either moves or attacks with one piece. A player must always move.
- **Ghhhk and Houjix** move 2 tiles in any direction, so they can step off their tile and back again.
- **Attacking:** an enemy piece inside a piece's attack zone can be taken. The attacker moves onto that tile.
- **Chain attacks:** after a capture, if another enemy is in the attacker's zone from its new tile, it can take that piece too, chaining the attacks together.
- **One piece per tile.**
- **Winning:**
  - Capture all of your opponent's pieces.
  - If you are down to one piece and fail to take an opponent's piece within 3 turns, you lose. Each capture resets that count.
- **First player:** the youngest player goes first. The app lets you choose.

**What the sheet does not give us:** the creature chart, with each creature's move and attack, did not survive the transcription. We could not find it published anywhere, so the chart below is our own. If the original chart turns up, only `CREATURES` in `src/games/dejarik/board.ts` needs to change.

## Board model

- **Playable tiles:** 24, numbered as ring × 12 + ray. The inner (middle) circle is ring 0 and the outer circle is ring 1. Rays run 0–11 clockwise.
- **Orthogonal:** the two neighbours on the same ring, plus the tile straight across on the other ring.
- **Diagonal:** the other ring, one ray to either side.
- **Adjacent:** orthogonal or diagonal, so every tile has 5 adjacent tiles.
- **The centre** connects nothing. Inner tiles on opposite sides of it are not neighbours.
- **Start positions:**
  - Blue takes outer rays 0–3, at the bottom. Red takes outer rays 6–9, at the top.
  - Red's layout is Blue's rotated half a turn.
  - Left to right from Blue's side: Kintan Strider, Ghhhk, Houjix, Mantellian Savrip.

## Creature chart (our design)

| Creature | Move | Attack zone |
|---|---|---|
| Ghhhk | Exactly 2 steps through empty adjacent tiles; may end where it started | Orthogonal tiles (3) |
| Houjix | Exactly 2 steps through empty adjacent tiles; may end where it started | The other ring, 1 or 2 rays to either side (4) |
| Mantellian Savrip | 1 step to an empty adjacent tile | Every adjacent tile (5) |
| Kintan Strider | 1 step to an empty adjacent tile | Exactly 2 rays away on either ring, leaping (4) |

## House rules (not on the sheet)

- **Draw:** 60 turns in a row with no capture is a draw.
- **No legal move:** a player with no legal move passes. If neither player can move, the game is a draw.
- **Chaining is optional.** The player can end the turn after any capture.

## Implementation

- `src/games/dejarik/board.ts`: topology, the creature chart and SVG geometry.
- `src/games/dejarik/core.ts`: rules on a compact 24-byte board, shared by the engine and the AI. It covers move and attack generation, whole-turn plays (each prefix of a capture chain is a play) and end-of-turn bookkeeping.
- `src/games/dejarik/engine.ts`: the reducer used by the UI. It plays a turn step by step, keeps piece ids so pieces can animate, and writes the game log.
- `src/games/dejarik/aiLogic.ts`: a negamax alpha-beta search over whole turns, using iterative deepening and a capture quiescence search.
  - Padawan: depth 1, noisy, sometimes plays a random move.
  - Knight: depth 2.
  - Master: up to depth 6 within about 0.9 s.
- `src/tests/dejarik.test.ts`: tests for the topology, movement, chains, the win conditions and the AI.
