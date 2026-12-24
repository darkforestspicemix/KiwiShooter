# Kiwi Shooter roadmap (after the first playable concept)

Decisions agreed for the next phase.

## Run structure
- Every 5 waves is a **chapter**: one map, ending in a boss on the 5th wave.
- After a boss: **choose 1 of 3 upgrade cards** → **two portals** open → walk through one to the map of your choice. A run is always three maps long; more maps mean more routes, not longer runs.
- Health, score, Kiwi Call charge and upgrades carry over between maps.
- After the third map the game **ends with a prize screen** (no endless mode).

## Maps and bosses
| Waves | Map | Map mechanic | Boss |
|---|---|---|---|
| 1–5 | Native bush | Trees and logs as cover | Wild Boar (done) |
| 6–10 | Winter Alps | Ice (sliding), breakable snowdrifts | Stoat Warlord (burrows, ambushes, calls a stoat pack) |
| 11–15 | Coast | Tide floods part of the map | Giant Hedgehog (rolls; spines block shots from the front) |
| 6–10 | Autumn Forest ✅ | Predators hide in leaf piles | The Stag (runs, leaf gale; gets stuck in trees) |
| 11–15 | Glow-worm Caves ✅ | Darkness, shots light the way, falling stones | White Possum (attacks from the ceiling) |
| 11–15 | Volcano ✅ | Lava cracks, falling rocks | The Goat (rams, leaps, brings down rocks) |
| 6–10 | Geyser Fields ✅ | Geysers throw everyone into the air; slow pools | The Ferret (dives into one geyser, shoots out of another) |
| 11–15 | Stormy Fiord ✅ | Lightning, worse in puddles | The Furious Wallaby (bounds, rings of water, lightning) |
| 6–10 | Swamp ✅ | Deep bog slows only the kiwi | Old Crocodile (dives, breaches, gets its jaws stuck in trees) |
| 11–15 | Desert ✅ | Quicksand, sandstorms | King Cobra (venom fans, strike combos) |

Ideas for more: wreck island, a town at night, an abandoned farm, meadows under the aurora.

## Collectibles
- At most 2 on the map; one every 25–35 s; they vanish after 15 s (blinking for the last 3 s).
- Mānuka honey: +30 health (more likely when health is low).
- Kiwi feather: +35% Kiwi Call charge.
- Weapon crate (rarer): a power weapon for 15 s in a **temporary slot 4**, selected automatically.
  Harakeke Boomerang, Huhu Swarm (homing), Hail Gatling.

## Upgrades
- Choose 1 of 3 random cards after each boss; they stack for the whole run.
- **Main-weapon upgrades apply to slot 1, whichever weapon is in it**, so they carry over when slot 1 changes.

## New main weapon per map (replaces slot 1)
Fern Flinger (bush) → Frost Flinger (winter, slows) → Pāua Disc (coast, ricochets); Leaf Blades (autumn, pairs that pierce), Glow-worm Beam (caves, sparks jump on), Ember Blaster (volcano, burns), Mud Popper (geysers, splashes), Surge Cannon (fiord, rolls through and pushes back), Blowgun (swamp, poison adds up), Cactus Gun (desert, bursts into needles).

## Order
1. M9 Collectibles ✅
2. M10 Run structure: chapters, upgrade cards, portal, carried state ✅
3. M11 Winter Alps chapter: map, stoats, Stoat Warlord, Frost Flinger ✅
4. M12 The Coast ✅ (prize screen now after wave 15)
5. Difficulty (easy, medium, hard), spatial sound, 4K performance, red crosshair ✅
6. Goals in the waves and game modes: Night Foraging, Most Wanted, Nest Guard, Boss Marathon ✅. Ideas not built yet: trap line, bird rescue, chick escort, last until dawn
7. Autumn Forest, Glow-worm Caves, Volcano and the choice of portals ✅
8. Geyser Fields and Stormy Fiord ✅
9. Swamp and Desert ✅
10. More maps, one or two at a time

## Graphics: 2D/3D view, character gallery, 3D maps (agreed)

Decisions:
- **Real-time 3D with Three.js.** Phaser keeps all game logic and physics; a Three.js layer draws the same world from an angled top-down camera. The 2D/3D switch changes which layer draws.
- **Models are built in code first** (stylised low-poly, cel shading, outlines), behind an interface so each can later be swapped for a glTF model from an artist or generator without code changes.
- **Graphics before the remaining chapters**: G1–G6, then the volcano and Fiordland chapters.
- **Gallery shows only characters you've met**; the rest appear as silhouettes.
- Look: angled camera (~55°), chunky characters, saturated colours, toon shading with outlines, per-map lighting. Inspired by the genre's look and feel; all characters and art are original.

| # | Milestone | Done when |
|---|---|---|
| G1 ✅ | Split visuals from logic | Entities and map are drawn through a view layer; the game looks the same, ready for a second view |
| G2 ✅ | 3D engine | Three.js layer, angled camera, light, shadows, toon shading, aiming on the 3D ground, 2D/3D switch in the menu (remembered); placeholder shapes |
| G3 ✅ | 3D characters | Kiwi, enemies and bosses with simple animation; telegraphs ("!", red rings) in 3D |
| G4 ✅ | Character gallery | Menu screen: 2D sprite and rotatable 3D model side by side, stats and tips; unmet characters as silhouettes |
| G5 ✅ | 3D maps | Bush, winter, coast: props from the same map data, per-map lighting, map edges, animated tide water |
| G6 ✅ | Polish and performance | Effects, frame-rate tuning, 2D fallback on weak devices |
| G7 ✅ | Cinematic overhaul | Look set by the mood board: sculpted, furred and feathered models, real materials, misty light per map, bloom and film grade, key art and portraits, new menu, HUD, cards and gallery. 3D is now the default view |
| G8 ✅ | One-piece characters | Every character rebuilt with a skeleton and a painted coat, the kiwi with a robotic energy arm; new portraits and menu picture |
| L1 ✅ | Languages | English and Polish, switched in the menu (`src/i18n.ts`, texts in `src/i18n.pl.ts`; a test checks that nothing is missing) |
| P1 ✅ | Phones and tablets | Touch controls (`src/ui/TouchControls.ts`, logic in `src/systems/touch.ts`), always landscape (`src/view/stage.ts`), layouts for small screens, opens as an app from the home screen; art with smaller textures, and each map's animals loaded only when needed |

## Every map its own predators and weapons

At most two or three new behaviours per map; slots 2 and 3 change along with slot 1, and upgrades carry over (`kit` in `src/config/chapters.ts`). The newcomers are exotic animals that came ashore from a wrecked smugglers' ship: never native species.

| Order | Maps | New predators | New weapons (2 / 3) |
|---|---|---|---|
| 1 ✅ | Glow-worm Caves | Skitters (light-shy packs), Ambush Spider (ceiling, webs), Centipede (splits in two) | Echo Blaster / Glow-worm Lantern |
| 2 ✅ | Swamp and Desert (new maps) | Monitor lizard, basilisk, leeches, Old Crocodile (boss) / rattlesnake, sand viper, scorpion, King Cobra (boss) | Blowgun, flax whip, mushroom pot / cactus gun, sand blast, sand vortex |
| 3 ✅ | Volcano, Geyser Fields, Stormy Fiord | Fire salamander, bombardier beetle / mud toad, dart frog / electric eel, giant otter | Flamethrower, lava ball / steam jet, pocket geyser / sparker, storm buoy |
| 4 ✅ | Alps, Coast, Autumn Forest | Snow hare, tahr / crab, octopus, jellyfish / wasps, weasel | Snow blower, rolling snowball / pincers, pufferfish mine / leaf whirl, beehive |

Spiders can be switched off in the menu (`src/systems/crawlers.ts`): ordinary predators take their place.
