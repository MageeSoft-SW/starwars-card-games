# Dejarik: Research Notes and App Ruleset

## 1. What is actually known

### Canon (films and official sources)
- **The board.** In *Star Wars* (1977), a holo-game table on the freighter shows a round board: **three concentric zones of alternating light and dark spaces**, with a hologram projector in the base. Fans and implementers read it as **a centre space, an inner ring of 12 and an outer ring of 12, so 25 spaces in total** ([Wikipedia](https://en.wikipedia.org/wiki/Dejarik); [stephanfabregas/dejarik](https://github.com/stephanfabregas/dejarik/blob/master/holochess_rules.md); [cifyr/DejarikXR](https://github.com/cifyr/DejarikXR)).
- **The pieces.** **Eight holographic creatures are on the board in total. That is four per side, not eight per side.** The scene was designed for ten. *Solo* (2018) explains the two missing ones as projector damage. The canon names come from the 1990s *Customizable Card Game*: Ghhhk, Grimtaash the Molator, Houjix, Kintan strider, K'lor'slug, Mantellian Savrip, Monnok and Ng'ok ([Wikipedia](https://en.wikipedia.org/wiki/Dejarik); [StarWars.com databank: Monnok](https://www.starwars.com/databank/monnok)).
- **Combat.** On screen, creatures fight when they meet and one of them is destroyed. That is all canon shows. **No official medium has published movement, stats, dice or win conditions.** Wikipedia reports that Lucasfilm developed rules internally around 2020 but had not released them ([Wikipedia](https://en.wikipedia.org/wiki/Dejarik)).

### Licensed products (the rules are not publicly documented)
- ***Star Wars: Jedi Challenges* (2017, AR app).** Players take turns ordering creatures to fight. The goal is to **eliminate all of the opponent's pieces** ([Wikipedia](https://en.wikipedia.org/wiki/Dejarik); [StarWars.com](https://starwars.com/news/how-jedi-challenges-brings-star-wars-to-life-at-home)).
- ***Galaxy's Edge* "Dejarik Board Game with Checkers" (2019).** Its rules differ from *Jedi Challenges* ([Wikipedia](https://en.wikipedia.org/wiki/Dejarik); a fan port: [chairian PICO-8](https://chairian.itch.io/dejarik)).
- ***Galactic Archive* light-up set (2024).** It has 8 pieces with sculpts taken from archive props. No rules were published ([StarWars.com](https://www.starwars.com/news/dejarik-board-game-reveal)).
- We found **no FFG or Hasbro ruleset**. FFG material is limited to forum house rules that turn the game into an RPG skill check ([FFG forum archive](https://ffg-forum-archive.entropicdreams.com/topic/99123-dejarik-rules/)).

### Fan rulesets (non-canon, freely shared)
- **Mike Kelly's "Holochess."** This is the ancestor of most fan rulesets, and No Name Publishing revised it ([BGG entry](https://boardgamegeek.com/boardgame/182162/dejarik); [Whitlow's rules collection](https://docs.google.com/document/d/1iw3g_udV7W-5XfNFlcppRwCMOhFag1lTcSPc9ygdseY/export?format=pdf)). As transcribed in [stephanfabregas/holochess_rules.md](https://github.com/stephanfabregas/dejarik/blob/master/holochess_rules.md):
  - Each player has 4 pieces, and each piece has Attack/Defense/Move. Example: Savrip 5/5/2, Molator 6/1/3, Ng'ok 2/6/1.
  - Setup is on the four middle outer spaces of your side.
  - A turn is **2 actions**, each a move or an attack.
  - A piece must move **exactly** its Move value, orthogonally, without jumping. A move through the centre continues straight across.
  - Combat uses one d6. The attacker scores roll + ATK and the defender scores (7 − roll) + DEF. A natural 6 kills the defender and a natural 1 kills the attacker. Otherwise the higher score **pushes** the loser, and ties go to the defender. A pushed piece with no open space is destroyed.
  - You win by eliminating all enemy pieces.
- **[DejarikXR](https://github.com/cifyr/DejarikXR).** It uses different stats and pools of ATK d6 against DEF d6. The difference gives one of four outcomes: **kill / push / counter-push / counter-kill**. A position repeated three times is a draw.
- **Igor Barzilai's "Dejarik."** This is an unrelated abstract game: no stats, captures by geometry, and points for formations ([stephanfabregas/dejarik_rules.md](https://github.com/stephanfabregas/dejarik/blob/master/dejarik_rules.md)).

**In short:** the board shape and "4 creatures a side fighting" are canon. **Every rule below is our own design.** It borrows the general mechanics of the Kelly family (2 actions, ATK/DEF/MOV, push results), which are ideas and not protected text. The numbers and wording are our own.

## 2. Naming and art recommendation

**Use original creature names and original art.** The canon creatures are specific designed characters with recognisable sculpts, and their names are tied to those designs. Our stats are invented anyway, so a canon name would suggest an "official" stat line that does not exist.

The game itself can still be called **Dejarik**, the same way the app already uses "Pazaak" and "Sabacc" as game titles. The rules page should say the game is "inspired by the holo-board game glimpsed in the films" and should not use film stills or creature likenesses.

## 3. App ruleset ("Holo-Ring" rules v1)

### 3.1 Board
- There are 25 spaces: **Centre (C)**, **Inner ring I0–I11** and **Outer ring O0–O11**. Index *k* is the **ray**, the angle k·30°.
- **Adjacency:**
  - Ring neighbours (k±1 on the same ring)
  - The same-ray partner (Ik ↔ Ok)
  - C ↔ every inner space
  - Outer spaces do not touch C, and there are no diagonals
  - So C has 12 neighbours, each inner space has 4 and each outer space has 3.
- **Home arcs:** Player 1 (Ember) owns rays **0–5** and Player 2 (Tide) owns rays **6–11**.

### 3.2 Pieces (symmetric stats, different art per side)
| Class | ATK | DEF | MOV | Ember creature | Tide creature |
|---|---|---|---|---|---|
| Brute | 5 | 5 | 2 | **Cindermaw**: a squat, armoured magma lizard | **Reefhulk**: a barnacled shell-ape |
| Striker | 6 | 2 | 3 | **Sunlance**: a lean crested raptor | **Rimefang**: an ice-eel with blade fins |
| Warden | 2 | 6 | 1 | **Basaltback**: a dome-shelled tortoid | **Shellward**: a spiral-shelled crab |
| Scout | 3 | 3 | 4 | **Ashskitter**: a six-legged ember beetle | **Frostdart**: a gliding ray-moth |

Both sides use the same stats, so nobody starts with a structural advantage. The 8 distinct creatures echo the 8 creatures shown on screen. Asymmetric rosters are a variant (§4).

### 3.3 Setup
- Each player puts their 4 pieces on the **four middle outer spaces of their arc**: Ember on O1–O4 and Tide on O7–O10. The default order is Scout, Striker, Brute, Warden.
- **Arrange phase (optional, on by default).** Player 2 arranges first, then Player 1 arranges after seeing it. Player 1 moves first, so letting Player 2 arrange first balances out the first move.
- **First turn.** Player 1 moves first, and that first turn gets **1 action**. Every turn after that gets 2.

### 3.4 Turn
- A turn is **2 actions**, in any mix:
  - **Move.** Move one piece **up to** its MOV steps to adjacent empty spaces. It cannot pass through any piece or revisit a space. *Centre rule:* a path that enters C from Ik may only leave to **I(k+6)**, straight across. A piece that **starts** its move on C may leave to any inner space.
  - **Attack.** A piece attacks an enemy on an adjacent space. **A piece may attack at most once per turn.**
  - The same piece may take both actions (move then attack, attack then move, or move twice).
- **Pass.** A player may give up any remaining actions. A player with no legal action passes automatically.

### 3.5 Combat
Both sides roll 1d6. The attacker adds ATK and the defender adds DEF. **Margin = (d6 + ATK) − (d6 + DEF).**

| Margin | Result |
|---|---|
| ≥ +4 | **Destroy**: the defender is removed |
| +1 … +3 | **Push**: the attacker moves the defender to any empty space adjacent to it. With no empty space, the defender is **crushed** (destroyed) |
| 0 | **Clash**: nothing happens |
| −3 … −1 | **Repel**: the defender pushes the attacker the same way (with no empty space, the attacker is crushed) |
| ≤ −4 | **Counter-destroy**: the attacker is removed |

- **No natural-roll auto-kills.** Kelly's rule makes a third of all attacks pure luck, so we drop it.
- **Even matchups are symmetric.** With equal ratings, a destroy or a counter-destroy each comes up 3/36 of the time, a push or a repel 12/36 each, and a clash 6/36.
- **Matchups decide the result.** A Striker (6) against a Striker (DEF 2) destroys 21/36 of the time and pushes 12/36. It clashes 2/36 and is repelled only 1/36. A Striker against a Warden (6) is even.
- **The UI shows these odds** before you confirm an attack.
- Pushing never moves the winner. A pushed piece can land on C.

### 3.6 Winning and draws
1. **Annihilation.** Destroy all four enemy pieces to win.
2. **Holo-timeout.** After **20 consecutive turns** (10 per player) with no piece destroyed, the game ends and is scored in this order:
   1. More pieces wins.
   2. Holding C wins.
   3. Higher total ATK+DEF+MOV left on the board wins.
   4. Otherwise it is a **draw**.
3. **Repetition.** The same position with the same player to move a third time is a **draw**.
4. **Resign.** A player may resign at any time.

### 3.7 Defaults the app ships with
Dice combat, up-to movement, an attack limit of one per piece per turn, the arrange phase on, a timeout of 20 turns, and draw on threefold repetition.

## 4. Variants (configuration flags)
- `combat: 'dice' | 'deterministic'`. Deterministic mode uses margin = ATK − DEF with the same bands, so a Striker always destroys a Striker. This makes a pure-strategy, chess-like game.
- `movement: 'upTo' | 'exact'`. Exact is the classic Kelly feel. It causes more forced passes.
- `rosters: 'symmetric' | 'classic'`. Classic gives each side a different set of 4 with unequal stat lines summing to 39, in the spirit of Kelly's Group 1 and Group 2 (the numbers would be our own).
- `centreBonus`. Optionally, a piece on C gets +1 DEF.

## 5. Open questions for the owner
1. **Combat model:** dice (default) or deterministic? Or offer both?
2. **Movement:** up-to (default) or exact?
3. **Roster:** symmetric 4v4 (default) or asymmetric classic? Should there be an 8-a-side "grand board" mode? It isn't supported by canon.
4. **First-turn handicap and arrange phase:** keep both?
5. **Timeout length** (20 turns) and its tie-break order.
6. **Names:** the original creature names above, or other ones? Should the game title be "Dejarik" or something original like "Holo-Ring"?
