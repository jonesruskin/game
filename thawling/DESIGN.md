# Thawling: design notes
## Why this game
CrazyGames declined Helioscend: a deep empire builder whose story had to be read and whose first screen held five currencies and seventeen buttons. The games that passed review share four things: **one action, instant feedback, a number that goes up, nothing to read.** Thawling is built from those, plus what we do well (3D, procedural art, satisfying effects).

## The loop
1. **Steer** (the only control): the Thawling glides toward the pointer, or arrow keys / WASD by physical key, or a finger.
2. **Melt:** a heat disc carves a channel through deep snow (a 256² mask drives a displaced snow mesh); grass and flowers pop up behind it.
3. **Thaw:** frozen things show the heat they need. Orange means warm enough: get close and the ice shakes, cracks and shatters. Grey means not yet.
4. **Grow:** melting and freeing add heat; heat widens the glow (`r = (0.75 + 0.26·√(heat / island cold)) · Glow`). Things much smaller than you barely help, so you climb the ladder of sizes.
5. **Run out:** the sun ring drains in about 28 s (+3.5 s per Sun level); ember sparks add 3 s; blizzards drain it faster.
6. **Upgrade:** Spark (start heat), Sun (time), Glow (reach), Luck (warmth).
7. **Persist:** melted snow and freed things stay. Every freed thing warms later starts on that island (freeing all of them gives 75 % of the heart's heat).
8. **Spring:** the island's heart needs the most heat; from half of it, its ice wears down and the wear is kept between runs. Thaw it and a green wave rolls out, everything left is freed and the next island opens.

## Pacing (tools/sim.ts, casual bot)
3–5 runs per island, about 28 minutes for all eight islands for the bot, roughly double for a person. Each later island is 55 % colder (all heat needs scale), with bigger land and new things.

## Content
Eight islands (data in `src/core/islands.ts`), ~60 things in the catalog (`src/core/catalog.ts`), six Thawling looks unlocked by islands reached, the critter book, and the daily Frost Island (same seed for everyone; best % in one run).

## Monetisation
None during Basic Launch. At Full Launch (`VITE_CG_ADS=on`): an optional rewarded ×2 warmth on the results card and a midgame ad between runs (not in the first 3 runs, 3+ minutes apart).
