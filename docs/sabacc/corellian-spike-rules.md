# Corellian Spike Sabacc: Rules Reference

These are the rules the app uses for Corellian Spike Sabacc, the zero-target, dice-shift Sabacc from *Solo* and the Galaxy's Edge deck. No single official ruleset exists. Each licensed product and each fan league documents something slightly different. This file therefore sets one **canonical ruleset** (§1–§7) and lists the variants as configurable options (§8). Everything here is paraphrased, and the sources are listed in §9.

## 1. Components

**Deck: 62 cards.**
- 3 suits ("staves"): **circle**, **triangle** and **square**.
- Each suit has a positive (green) set **+1…+10** and a negative (red) set **−1…−10**, so 20 cards per suit and 60 in total.
- 2 **sylops** with value **0**. The name is Old Corellian for "idiots."
- Every card in the deck adds up to 0.
- Suits never affect scoring. They are cosmetic, except that they are used on the spike dice faces.

**Spike dice:** 2 six-sided dice. Each die has 6 distinct symbol faces, so a matching pair ("doubles") comes up with probability 1/6. One face is the **spike**. The face layouts differ between commercial sets, so the app defines its own (see the plan, §SVG).

**Credits:** each player has a stack of chips. The table has two pots:
- **Hand pot**: the winner of the hand collects it.
- **Sabacc pot**: it carries over between hands until someone wins a hand with a total of exactly 0.

## 2. Objective

Finish three rounds with the best hand. The best hand is the one whose total is closest to **zero**. Hands that total exactly zero (a **Sabacc**) are ranked by the named-hand ladder in §5. Hands that don't total zero are **Nulrhek** hands and are ranked by the tiebreak chain in §6.

## 3. Setup for each hand

1. **Ante.** Every player pays **2A** into the hand pot and **A** into the Sabacc pot. The default is A = 10. ORSL recommends that the Sabacc-pot ante be half the hand-pot ante.
2. **Deal.** Shuffle and deal **2 cards face down** to each player. Turn the next card face up to start the **discard pile**. The rest of the deck is the **draw pile**.
3. **Dealer.** The dealer button rotates left each hand. Every phase starts with the player to the dealer's left.

## 4. The three rounds

A hand lasts exactly **3 rounds**. Each round has three phases, played in this order:

### 4.1 Trading phase

Going clockwise, each active player takes **exactly one** of these actions:

| Action | Cost (to hand pot) | Effect | Hand size |
|---|---|---|---|
| **Gain** (buy from the deck) | 1A | Take the top card of the draw pile. | +1 |
| **Buy from discard** | 2A | Take the top card of the discard pile. | +1 |
| **Swap from the deck** | free | Discard 1 card from your hand, then take the top card of the draw pile. | ±0 |
| **Swap from discard** | free | Take the top card of the discard pile, then discard 1 card from your hand. You may not discard the card you just took. | ±0 |
| **Stand** | free | Do nothing this phase. | ±0 |
| **Junk** | — | Fold (see §4.2). You may junk at any point on your turn. | — |

- Hands start at 2 cards and can grow by at most 1 card per round, so a hand never has more than **5** cards.
- If the discard pile is empty, "buy from discard" first flips the top card of the draw pile onto it.
- If the draw pile runs out, shuffle the discard pile (all but its top card) to form a new draw pile.

### 4.2 Betting phase

Each betting phase starts with a current bet of 0. Going clockwise, each player does one of the following:
- **Check** if no one has bet yet.
- **Call** by matching the current bet.
- **Raise** by matching the current bet and adding more. The app caps each raise at the hand pot (pot-limit), and allows at most 3 raises per phase.
- **Junk.** The player's hand goes face up onto the discard pile, they are out until the next hand, and they pay a **junk penalty of 1A** into the hand pot.

The phase ends when every active player has matched the current bet or junked. A player who can't cover a call must junk. The app doesn't use side pots and adds no all-in rule, so a player who can't afford the penalty pays whatever they have. If only one player is left at any point, that player wins the hand pot immediately, and the Sabacc pot stays where it is.

### 4.3 Spike phase (Sabacc Shift)

The dealer rolls both spike dice.
- **No match:** nothing happens.
- **Doubles (any matching pair):** a **Sabacc Shift** happens. Every active player discards their whole hand and draws the **same number** of new cards from the draw pile.

The spike phase happens in **all three rounds**, including the third. A shift can therefore wreck a hand just before the showdown, and that is the point of the "Spike."

## 5. Showdown and Sabacc ladder

After the round 3 spike phase, every active player reveals their hand. A total of exactly 0 is a **Sabacc**. Every Sabacc beats every Nulrhek. Zero hands rank as follows, from highest to lowest. This is the Toydarian Toymaker / Galaxy's Edge order.

The terms below mean:
- **magnitude**: |value|.
- **pair, three of a kind, four of a kind**: cards of equal magnitude, regardless of sign, unless the definition says otherwise.

| # | Name | Definition (total must be 0) | Same-class tiebreak |
|---|---|---|---|
| 1 | **Pure Sabacc** | Both sylops and nothing else. | Cannot tie (only 2 sylops exist). |
| 2 | **Full Sabacc** | +10, +10, −10, −10 and a sylop. | Cannot tie (two players would need 4 tens of each sign, but only 3 exist). |
| 3 | **Fleet** | A four of a kind (2 positive, 2 negative) plus a sylop. Tens make a Full Sabacc instead. | Lower magnitude wins. |
| 4 | **Yee-Haa** | One pair (+X and −X) plus a sylop, 3 cards. | Lower X wins. |
| 5 | **Rhylet** | A same-sign three of a kind plus an opposite-sign pair, such as +4 +4 +4 −6 −6. | Lower triple magnitude wins. |
| 6 | **Squadron** | A four of a kind (2 positive, 2 negative) with no sylop. | Lower magnitude wins. |
| 7 | **Gee Whiz** | +1 +2 +3 +4 −10, or the same hand with every sign reversed. | Exact hand: tie. |
| 8 | **Straight Khyron** | Four cards with consecutive magnitudes, such as +1 −2 −3 +4. It is called "Straight Staves" in *Solo*, and some house rules call it "Straight Staircase." | Lowest starting magnitude wins. |
| 9 | **Banthas Wild** | A three of a kind plus any other cards that bring the total to 0. | Lower magnitude wins. |
| 10 | **Rule of Two** | Two different pairs plus any balancing cards. | Lower high pair, then lower low pair. |
| 11 | **Sabacc** | Any other zero hand, such as +3 −1 −2. | §6 steps 3–5. |

**How to classify a hand:** check it against the classes from the top of the table down and use the **first** class it matches. For example, +5 +5 −5 −5 0 is a Fleet even though it also contains a Squadron and a Rule of Two.

**Ties within a class:** first apply the class tiebreak in the table. If the hands are still tied, apply §6 steps 3–5, then the blind draw.

## 6. Nulrhek and tiebreak chain

To compare any hands that are still tied, apply these steps in order. After each step, only the best hands stay in.
1. **Closest to zero.** The smallest |total| wins.
2. **A positive total beats a negative total of the same size**, so +2 beats −2.
3. **More cards** wins.
4. **A higher sum of the positive cards** wins.
5. **A higher single positive card** wins.
6. **Single blind draw.** Each tied player draws one card from the deck, and the card nearest 0 wins, using step 2 on equal distance. Repeat until one player is left. The drawn card is judged **on its own**, not added to the hand.

For Sabacc hands, step 1 is already tied, and step 2 doesn't apply because the total is 0.

## 7. Pots and payout

- The **hand pot** goes to the showdown winner, Sabacc or Nulrhek.
- The **Sabacc pot** goes to the winner **only if the winning hand totals exactly 0**. Otherwise it carries into the next hand, which adds a fresh ante to it.
- If everyone junks except one player, that player takes the hand pot without a showdown. The Sabacc pot carries over.
- The match ends when a single player holds all the credits, or after N hands. In that case, the player with the most credits wins.

## 8. Variants and how the sources disagree

The engine should support each of these as a config flag. The canonical default is listed first.

| Topic | Canonical | Variants seen in the sources |
|---|---|---|
| Phase order | Trade → Bet → Spike (ORSL) | Trade → Spike → Bet ("3ND-RA" rules). No betting at all (Toydarian, BSO, Hasbro *Han Solo Card Game*). |
| Trading economics | ORSL costs (1A / 2A buy, free swap) | Toydarian: gain, swap and stand are all free. Yarith Bespin: only "buy 2A, then keep or replace". |
| Shift effect | Doubles: redraw a hand of the same size | Wookieepedia/Yarith: matching symbols mean discard 2 and draw 2. Double spikes mean a full redraw plus a new face-up "spike card." Pagat recommends no shift at all. |
| Spike card | None | Yarith Bespin: one face-up third card per player that can be swapped. The hand is capped at 3 cards. |
| Top hand | Pure Sabacc | Hasbro: **Prime Sabacc** (+10 −10 sylop) is the best hand. Yarith Bespin: **Idiot's Array** (sylop +2 +3, total +5) is first, and it **can't win the Sabacc pot**. |
| Extra named hands | Off | ORSL adds Prime Sabacc, Dual Power Coupling (two opposing pairs plus a sylop), Straight Rhoon (a run of five), Straight Staves (+7 −8 −9 +10), Straight Trill (+1 +2 −3) and Idiot's Array. |
| Same-class tiebreak | Lower magnitude wins (ORSL) | *Solo* Blu-ray extras and Pagat's analysis: a higher value wins, which rewards risk. |
| Blind draw | Card judged alone | Pagat: add the card to the hand, Centran-style. Some sources: only one draw, then split. |
| Bombing out | **Off** | Spike sources have no bust rule. That rule comes from Centran Sabacc (±23 limit, where a bust pays the hand-pot value into the Sabacc pot). An optional house rule: a showdown hand with \|total\| ≥ 10 "bombs out" and pays 1A into the Sabacc pot. |
| Hand cap | 5 cards (natural cap) | Yarith: 2 cards in hand plus the spike card. |

**Why ORSL + Toydarian is canonical:**
- ORSL is the only source that spells out betting, costs, the junk penalty and the two pots precisely. The game needs all of those to be a credits game.
- The Toydarian ladder is the one printed with the actual Galaxy's Edge deck, which is the product this game targets.
- "Gain then optionally discard" is exactly what ORSL's buy/swap split already does.

## 9. Sources

- Outer Rim Sabacc League / Ender Smith, *Sabacc: Corellian Spike Rules v1.0*, CC-BY-SA 2.0. It covers the BSO, ORSL, 3ND-RA and Yarith Bespin rule pages and the winning-hands chart: https://corellian-spike.github.io/resources/rules/SabaccCorellianSpikeRules_v1.0.pdf
- John Boucher, *On the Game of Corellian Spike Sabacc* (Pagat). It compares the Hasbro, Toydarian and *Solo* bonus-feature rankings, and covers tiebreak heuristics, sudden demise and dice: https://www.pagat.com/docs/Sabacc_Spike.pdf
- Pagat, Sabacc overview, for deck-size and target differences across variants: https://www.pagat.com/invented/sabacc.html
- Wookieepedia, "Corellian Spike" (via its archivum mirror), for the deck, 3-round flow, dice and the Toymaker's 20-hand order: https://starwars.archivum.wiki/article/Corellian_Spike
- Wookieepedia, "Spike die": https://starwars.archivum.wiki/article/spike_die
- *Corellian Spike Sabacc Rules: Black Spire Outpost* (fan analysis of the Toymaker deck; full text not publicly readable): https://www.scribd.com/document/543021653/Corellian-Spike-Sabacc-Rules
- Wikipedia, "Sabacc", for the point that no official ruleset exists: https://en.wikipedia.org/wiki/Sabacc
