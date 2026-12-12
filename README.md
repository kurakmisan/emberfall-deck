# EMBERFALL DECK

[![make.fun bounty](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600)
[![rank](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600/kurakmisan/emberfall-deck/rank.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600)
[![reward](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600/kurakmisan/emberfall-deck/reward.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600)

An original roguelike deckbuilder built for the make.fun bounty
["Make the best roguelike deckbuilder game"](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600)
($100, 50 paid places).

**EMBERFALL DECK — 44 cards, 12 enemies + 3 elites + 3 bosses, 14 relics,
7 potions, 8 events, 3 acts / 18 branching rooms, intent telegraphs,
seeded runs + 4 ascension levels**

You are a lantern keeper climbing a drowned tower. Every enemy announces
its next move — attack, block, buff or hex — so every turn is a plan:
spend your 3 Energy, block the hit you can see coming, and draft one of
three cards after every fight to bend your deck toward ember, tide,
shade or bell. Three acts, eighteen floors, one boss ending each act,
and the Keeper of the Ninth Flame waiting at the top. HP 0 ends the run.

## Play

Open `game/index.html` in a desktop browser (or serve `game/` with any
static server). No build step, no network requests, no libraries, no
image or audio files — all art is drawn and all sound is synthesised.

- **Mouse** — click rooms on the map, click cards to play them, click an
  enemy to target, click potions in the top bar to drink them
- **1–9** — play the card in that hand slot (then 1–3 picks a target)
- **E / Space** — end turn · **D** — deck viewer · **M** — map
- **H** — help · **Esc** — pause / cancel targeting

## What's inside

- **44 collectible cards** (attack / skill / power; common, uncommon,
  rare; cost 0–3; every card has an upgraded `+` version) plus a 10-card
  starter deck and 3 curse/status cards that clog your draws
- **Combat**: 3 Energy, hand of 5, draw/discard/exhaust piles with
  reshuffle, Block, and 8 statuses — Burn, Venom, Chill, Frail,
  Exposed, Fury, Mending, Briars
- **12 enemy types, 3 elites, 3 act bosses**, each with a visible intent
  cycle; multi-enemy fights of 1–3 with intents that change every turn
- **Branching map of rooms**: 3 acts × 6 floors with combat, elite,
  event, shop, rest, treasure and boss rooms; the road taken and the
  rooms you may enter are always shown
- **Deckbuilding**: draft 1 of 3 after combat (skip to stay lean), shop
  with cards/relics/potions and card removal, rest to heal 30% or
  upgrade a card, 8 story events with real consequences, treasure rooms
- **14 relics** with real mechanical hooks, **7 potions**, gold, HP
- **Meta**: seeded runs, a daily seed, 4 ascension difficulty levels,
  run score with a full breakdown, best score and run history saved
  locally (corrupt saves are validated and clamped, never fatal)
- **Feel**: damage numbers, enemy lunges, screen banners, synthesised
  WebAudio effects and a music-box loop, pause and help overlays

## Screenshots

![Combat: hand, energy counter, enemy intents](screenshots/1-cover-combat.jpg)
![Map of rooms: 3 acts, 18 floors](screenshots/2-map-of-rooms.jpg)
![Title, starter deck and relic collection](screenshots/3-title-deck.jpg)
![The Drowned Merchant's shop](screenshots/4-drowned-shop.jpg)

## Structure

`game/src/` is split one job per file: `cards`, `enemies`, `relics`,
`events`, `map_gen`, `state`, `combat`, `run_flow`, `render_common`,
`render_combat`, `render_map`, `render_screens`, `audio`, `input`,
`shots`, `rng`, `main`. `main.ts` at the root hands the game in
(copies `game/` + `screenshots/` to `/output` and writes `dossier.json`
with the vendored make.fun library in `vendor/makefun-game.ts`).

Development checks (not part of the game):

- `node tools/logic-test.mjs` — 76 logic checks importing the real
  modules, including regression checks for every status and relic rule
  (Brass Lantern Block on turn 1, Exposed/Chill/Frail on the player,
  enemy Briars, damage-over-time kills) and a greedy-bot balance run
- `node tools/tactical-bot.mjs 60 0` — a heuristic bot that reads
  intents, blocks, drafts and rests; it wins 36 of 60 seeded runs at
  ascension 0 (4 of 40 at ascension 3), so a full run is winnable but
  not free. This is a bot measurement, not a human playtest.
- `node tools/playtest.mjs` — 27 end-to-end checks driving real mouse
  clicks and key presses in headless Chromium (0 console errors, 0
  external requests)
- `node tools/take-shots.mjs` re-renders the screenshots. The cover shot
  is a combat actually played by the engine (`coverRun` in
  `game/src/shots.js`); the map, shop and title shots start from a
  staged mid-run state (Act 2 deck, relics, gold; title shows sample
  meta progress).

Rules worth knowing: the intent pill always shows the damage you will
really take (Fury, Frail, Chill and your own Exposed included); hexes
land after all enemies have acted and last through your next turn;
enemy Briars hurt you on every attack-card hit and your Block absorbs it.

## License

MIT — see [LICENSE](LICENSE).
