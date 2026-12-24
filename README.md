# Kiwi Shooter

**Play:** https://darkforestspicemix.github.io/KiwiShooter/

A top-down browser shooter: a kiwi defends the New Zealand bush from introduced predators (rats, cats, possums, dogs, and a wild boar boss) with a set of weapons and a charged special ability.

## Run it

```bash
npm install
npm run dev      # http://localhost:5173  (add ?play to skip the menu)
npm test         # unit tests for game logic
npm run build    # production build into dist/
```

## Controls (so far)

- **WASD**: move
- **Mouse**: aim
- **Hold left click**: fire
- **1 / 2 / 3** or **mouse wheel**: switch weapon (**4** while you hold a crate weapon)
- **Space**: dodge (short dash; can't be hurt during it)
- **E** or **right click**: Kiwi Call, once its meter is full
- **Esc** or **P**: pause (Q in the pause screen quits to the menu). The game also pauses when the window loses focus
- **M**: sound on/off (remembered)
- **D** in the menu: difficulty (remembered, see below)
- **V** (or the View option in the menu): switch between the 3D view (the default) and the simple classic 2D view (remembered)
- **F** in game: show the frame rate
- **3D quality** (menu): High (shadows, bloom, film grade, sharper) or Low (smoother on slower computers). On very large screens (4K) High lowers its resolution when the frame rate drops, and only if that helps. If it still stays below 26 fps for 5 s, it switches to Low by itself
- **G** in the menu: the **character gallery**: everyone you've met, as a 2D sprite and a 3D model you can turn (drag) and zoom (wheel), with stats, attacks, tips and where they first appear. Characters you haven't met yet are silhouettes.
- **Phones and tablets**: left thumb walks; right thumb drags to aim and fire, or taps to shoot the nearest predator; buttons for dodge, Kiwi Call, the other weapons and pause. Always landscape, also when the phone is held upright. Add the page to the home screen to play it without browser bars. Add `?fps` to the address to see the frame rate.
- **L** in the menu: English or Polish (remembered; the first time it goes by the browser's language)
- **R** on the game-over screen: try again; **E**: carry on at an easier difficulty

If the game is stuck at exactly 30 fps, check the browser first: Chrome's Energy Saver (a leaf icon in the toolbar, on battery) limits every page to 30.

## Difficulty

| | Easy | Medium (default) | Hard |
|---|---|---|---|
| Damage taken | 40% | 65% | 85% |
| Predators per wave | 60% | 75% | 85% |
| Boss health | 35% | 55% | 75% |
| Warning before an attack | 1.5× longer | 1.25× longer | normal |
| Health after a wave | +50 | +35 | +25 |
| If you fall | same wave again | start of the same map | from the very beginning |

The best score is kept separately for each. All the numbers are in `src/config/difficulty.ts`; the percentages are of the base values in `src/config/balance.ts`.

## Weapons

| Key | Weapon | Role |
|---|---|---|
| 1 | Fern Flinger | Fast single shots, long range. Your main weapon. |
| 2 | Kauri Scatter | Short-range fan of 6 seeds with knockback. Clears space when swarmed. |
| 3 | Moa Egg Mortar | Lobbed over obstacles to the crosshair; area damage. Best on packs. |

Every map but the first swaps slots 2 and 3 as well (your upgrades carry over):

| Map | Key | Weapon | Role |
|---|---|---|---|
| Caves | 2 | Echo Blaster | Three rings of sound that go through everyone and bounce off stone. Shakes spiders off the ceiling, dizzy. |
| Caves | 3 | Glow-worm Lantern | Stands where it lands and lures everyone near for 2 s, then bursts. |
| Swamp | 2 | Flax Whip | A very short, wide swing that throws everyone back and **swats enemy shots out of the air**. |
| Swamp | 3 | Mushroom Pot | Bursts, and leaves a cloud of spores for 4 s that hurts and slows whoever stands in it. |
| Desert | 2 | Sand Blaster | A short, wide gust: pushes back, slows, and **blows vipers out of the sand**. |
| Desert | 3 | Sand Vortex | Drags everyone near to its middle for 2 s, then bursts. |
| Volcano | 2 | Flamethrower | A jet of fire for as long as you hold it: short, goes through everyone, slows them and leaves them burning. |
| Volcano | 3 | Lava Ball | Bursts, and leaves a burning pool. Frogs jump over it, salamanders don't mind it. |
| Geyser Fields | 2 | Steam Jet | Blows everyone in front of you far away, and you back a step: hop away while you shoot. |
| Geyser Fields | 3 | Pocket Geyser | Stands where it lands and goes off three times, throwing whoever is on it into the air. |
| Winter Alps | 2 | Snow Blower | A steady gust of snow up close. Whoever is hit slows down, and after nine hits freezes solid in a block of ice for 1.5 s. |
| Winter Alps | 3 | Rolling Snowball | Rolls along the ground and grows, pushing everyone out of the way, then bursts. |
| The Coast | 2 | Pincers | Two claws, short reach. They go straight through shells and spines, and turn crabs on their backs. |
| The Coast | 3 | Pufferfish Mine | Lies in wait for up to 7 s. When someone comes close it blows itself up, bursts, and sends spines in every direction. |
| Autumn Forest | 2 | Leaf Whirl | A slow, wide whirl of leaves: hits again and again, takes the small ones along, makes them dizzy and sweeps up shots. |
| Autumn Forest | 3 | Beehive | Stands there for 3.4 s while its bees go after whoever is near, then bursts. |
| Stormy Fiord | 2 | Sparker | Three sparks that jump from one predator to the next and stop them for a moment. |
| Stormy Fiord | 3 | Storm Buoy | Floats there for almost 3 s, striking everyone near with lightning in turn, then bursts. |

Each weapon keeps its own cooldown, so switching never resets it.

## Predators

Don't like spiders? **Spiders: off** in the menu (**B**) sends rats, possums and dogs in their place (scorpions, big beetles and wasps count as spiders).

| Predator | From wave | Behaviour | How to beat it |
|---|---|---|---|
| Rat | 1 | Fast, weak, arrives in packs | Fern, or Mortar on the pack |
| Cat | 2 | Stalks, crouches (**!**), then pounces where you were | Sidestep during the crouch |
| Possum | 3 | Keeps its distance, strafes, throws pebbles | Use trees and logs as cover, then close in |
| Dog | 4 | Tough, hard to push; charges in a straight line (**!**) | Get a tree between you: it hits the tree and is dazed |
| Stoat | 6 (Alps), 11 (caves, volcano) | Fast, weaves on the way in, comes in packs | Lead your shots, or let them close in and use the Scatter |
| Hedgehog | 6 (Autumn Forest), 11 (coast) | Slow and spiny; curls up when hit (half damage for 1 s) | Keep shooting through the curl, or use the Mortar |
| Skitter | 11 (caves) | A jumping spider. Hops in big packs, but waits at the edge of the mushrooms' light until it dares to rush in | Fight in the light; Echo through the crowd |
| Ambush Spider | 12 (caves) | Creeps along the ceiling (you see its shadow) and drops onto the red circle; spits webs that slow you; climbs up again | Step out of the circle; Echo or Kiwi Call shakes it down dizzy. A dodge tears the web |
| Centipede | 13 (caves) | Seven pieces. Runs rings round you, then lunges (**!**). Shot in the middle, it becomes two; the shorter, the faster | Work from the tail to the head, or lure it to a Lantern |
| Leech | 6 (swamp) | Climbs out of the bog in packs, hangs on to you, sips health and slows you down | One dodge shakes them all off; the Whip sweeps up the rest |
| Monitor Lizard | 7 (swamp) | Waddles up and sweeps its tail all round (red circle), which knocks you flying. Hard to push | Step out of the circle; darts keep working while you back away |
| Basilisk | 8 (swamp) | Runs past, over the bog too, then stops and spits a fan (**!**) | Swat the spit with the Whip; hit it while it catches its breath |
| Rattlesnake | 11 (desert) | Coils, rattles (**!**), and strikes in a straight line, very fast | Step off the line, then hit it while it lies stretched out |
| Sand Viper | 12 (desert) | Follows you under the sand as a moving bump, and bursts out on the red circle | Keep moving; the Sand Blaster or a Kiwi Call blows it out, belly up |
| Scorpion | 13 (desert) | Its claws stop most of what hits it from the front; stings the red circle | Go round it, or hit it while its sting is stuck in the ground |
| Mud Toad | 7 (geysers) | From afar its cheeks puff up (**!**) and the tongue drags you in; from close by the whole toad lands on the red circle | Step sideways when the cheeks puff up; hit it while it lies flat after a flop |
| Dart Frog | 6 (geysers) | Comes in troops, leaps over your shots, and rides geysers straight at you | You can't hit it in the air: wait for the landing, then use the Steam Jet |
| Fire Salamander | 11 (volcano) | Slow. Its throat glows (**!**), then it sweeps a jet of fire after you. Fire and lava do nothing to it | Run round behind it; it turns slowly |
| Bombardier Beetle | 12 (volcano) | Turns its back on you and lets off three boiling puffs (**!**). Beaten, it blows up a second later | Step aside; finish it off among its friends, the bang hurts them more than you |
| Giant Otter | 11 (fiord) | Slides past on its belly (**!**), bounces off trees, stands up and throws a stone | Jump aside, then hit it while it stands there |
| Snow Hare | 6 (Alps) | Zigzags at a distance, turns its back (**!**) and kicks three snowballs that numb the legs, then lies down flat | Step aside when it turns; freeze it with the Snow Blower |
| Tahr | 7 (Alps) | Starts a snowball that grows as it rolls (**!**) and flattens other predators too; up close it rears up and butts | Step off the line, or shoot the ball apart |
| Shore Crab | 11 (coast) | Circles sideways, raises its claws (**!**), dashes in and holds on. Its shell stops more than half of every shot | Pincers or a blast turn it over: its belly takes 1.7×. Dodge to break free |
| Jellyfish | 12 (coast) | Drifts in as a group; stings everyone near while it glows (pink ring) | Shoot from afar, keep out of the rings |
| Octopus | 13 (coast) | Hard to see; shows its colours (**!**) and throws ink (red circle) that leaves a slowing pool; shoots off when hurt | Hit it while it takes aim |
| Wasp | 6 (Autumn Forest) | A swarm circles overhead and dives one by one (**!**) | Shoot the one that stops; the Leaf Whirl sweeps up the rest |
| Weasel | 7 (Autumn Forest) | Dances (**!**), bites three times, rolls out of the way of shots, hides in leaf piles when hurt | Shoot when the dance is over |
| Electric Eel | 12 (fiord) | Travels from puddle to puddle, then gives everything in the red circle a shock (**!**) that numbs your legs. Lightning charges it up | Keep off the puddles and out of the circle; after a shock its battery is flat |
| **Wild Boar** (boss) | 5 | Charges, stomps (red circle), squeals for rats. Enraged below 40% health | Step out of the circle or dodge through it; make it charge into a tree to stun it and deal 1.5× damage |

| **Stoat Warlord** (boss) | 10 | Burrows under the snow (a bump tunnels toward you, a red ring shows where it bursts out), triple lunge, calls stoat packs. Enraged below 40% | Step out of the ring, then hit it while it's dazed after bursting out (1.5× damage). A Kiwi Call digs it out |

| **Giant Hedgehog** (boss) | 15 | Spines weaken shots hitting its face (±45°): half damage on Hard, three quarters on Medium, full on Easy. It turns slowly. Rolls at you, bouncing off rocks up to twice and hitting at most once per roll (barely hurt meanwhile), fires a ring of quills, calls hedgehogs. Enraged below 40% | Hit it from the side or behind, or right after a roll while it's dizzy (1.6× damage) |

| **The Stag** (boss) | 10 | Two or three runs in a row with its antlers down, fans of razor leaves, a bellow that calls rats (who hide in the leaf piles). Enraged below 40% | Stand in front of a tree: its antlers stick in the trunk (1.5× damage) |

| **White Possum** (boss) | 15 | Climbs to the ceiling out of reach, knocks stones loose, then drops on you (red circle); rings of spores with gaps; a screech that calls possums and shrinks your light. Enraged below 40% | Keep moving while it is above, then hit it when it lands dizzy (1.5× damage) |

| **The Goat** (boss) | 15 | Rams in a straight line, leaps onto the red circle, stamps until rocks fall from the sky. Lava doesn't hurt it. Enraged below 40% | Make it ram a rock (stunned, 1.5× damage), or hit it as it catches its breath after a leap |

| **The Ferret** (boss) | 10 | Dives into a geyser; a few near you start to bubble and it shoots out of one of them (red circle where it lands). Quick zigzag dashes, and a "Dook dook!" that calls rats. Enraged below 40% | Keep off the bubbling geysers, then hit it when it lands on its nose (1.5× damage) |

| **The Furious Wallaby** (boss) | 15 | Bounds after you (red circles), stamps rings of water that spread with gaps in them, brings down lightning. Enraged below 40% | Stand in a gap or dodge through the ring; hit it while it catches its breath (1.5× damage). A lightning strike weakens it too |

| **Old Crocodile** (boss) | 10 | Sinks into the mud, comes for you as a wake and breaches on the red circle; sweeps its tail and throws mud; snaps two or three times in a row; calls leeches. Enraged below 40% | Put a tree between you and its jaws: they get stuck in it, and it takes extra damage. The same after a breach |

| **King Cobra** (boss) | 15 | Rears up and spits fans of venom; strikes three or four times in a row at the red circles; rings around you, spitting; calls vipers. Enraged below 40% | Count the strikes: after the last one its nose is in the sand, and it takes extra damage |

Enemies that attack show **!** first, so every hit can be avoided.

## Abilities

- **Dodge (Space):** dashes 140 px where you're moving, or toward the crosshair if standing still. You can't be hurt during the dash. 1.1 s cooldown.
- **Kiwi Call (E / right click):** the meter fills as you deal damage. When full, a shockwave hits everything within 280 px for 25 damage, shoves it away, dazes it for 1.3 s and clears incoming pebbles.

## Chapters, upgrades and the ending

Every 5 waves is a chapter: one map ending in a boss. After the boss (and after every goal reached, see below), **choose 1 of 3 upgrade cards**, then choose a way on: **two portals** open, each to a different map, with a sign that says where it leads and who the boss is. Health, score, Kiwi Call charge and upgrades carry over. Main-weapon upgrades apply to slot 1, whichever weapon is in it. Beat the last chapter's boss to win the **Golden Kiwi**.

| Group | Upgrades |
|---|---|
| Main weapon | Sharper Seeds (+20% damage, ×3) · Quick Draw (+15% fire rate, ×3) · Piercing Shot (+1 enemy, ×2) |
| Second weapon | Fuller Fan (+2 shots at once, ×2) · Big Push (+40% knockback, ×2) |
| Heavy weapon | Cluster Burst (3 extra small blasts) · Quick Lob (−25% cooldown, ×2) |
| Kiwi | Tough Kiwi (+20 max health, ×3) · Double Dash (2 dodge charges) · Loud Call (+25% Kiwi Call charge, ×2) |

A run is three maps long, one from each stage:

| Stage | Waves | Map | Main weapon (slot 1) | Boss |
|---|---|---|---|---|
| 1 | 1–5 | **Native Bush**: trees and logs | Fern Flinger | Wild Boar |
| 2 | 6–10 | **Winter Alps**: snow, **ice** (you slide), **snowdrifts** (cover that breaks when shot), falling snow | **Frost Flinger** (shots slow enemies 40% for 1.2 s) | **Stoat Warlord** |
| 2 | 6–10 | **Autumn Forest**: some predators **hide in the leaf piles** and jump out when you come near; shoot the pile first and they are the ones caught by surprise | **Leaf Blades** (two at once, each cutting through an enemy) | **The Stag** |
| 2 | 6–10 | **Geyser Fields**: ten **geysers** erupt like clockwork, every 8 s (they bubble first), and throw whoever is on them into the air, you included; hot pools and mud slow everyone down | **Mud Popper** (balls that burst and splash) | **The Ferret** |
| 2 | 6–10 | **The Swamp**: **deep bog** slows you down, but nothing that lives there | **Blowgun** (poison: up to three darts add up in one predator) | **Old Crocodile** |
| 3 | 11–15 | **The Coast**: sand, boulders, driftwood, rock pools; every 40 s **the tide** floods the bottom third of the map for 12 s (4 s warning) and everyone in the water moves at 55% | **Pāua Disc** (ricochets off rocks and logs twice) | **Giant Hedgehog** |
| 3 | 11–15 | **Glow-worm Caves**: you see only what is near the kiwi, the lantern mushrooms or your **shots, which light the way**; **stones fall** where a circle appears | **Glow-worm Beam** (sparks jump to two enemies nearby) | **White Possum** |
| 3 | 11–15 | **The Volcano**: **cracks** in the ground glow, fill with lava, then cool; **rocks** fall from the sky. Both hurt predators too | **Ember Blaster** (sets enemies on fire) | **The Goat** |
| 3 | 11–15 | **Stormy Fiord**: **lightning** strikes where a circle appears, and in a **puddle** it reaches the whole puddle, 1.5× as hard. It hurts and dazes predators too | **Surge Cannon** (a wave that rolls through several enemies and pushes them back) | **The Furious Wallaby** |
| 3 | 11–15 | **The Desert**: **quicksand** drags everyone to its middle; now and then a **sandstorm** pushes everyone sideways and hides what is far off | **Cactus Gun** (balls that burst into needles) | **King Cobra** |

Two ways on are drawn from those a map leads to, ones you haven't seen first: the Bush leads to the Alps, the Autumn Forest, the Geyser Fields or the Swamp; the Alps to the Coast, the Volcano, the Fiord or the Desert; the Autumn Forest to the Caves, the Volcano or the Fiord; the Geyser Fields to the Coast, the Caves, the Volcano or the Desert; the Swamp to the Coast, the Caves, the Fiord or the Desert. `?play&chapter=1` to `10` starts on a map (Bush, Alps, Coast, Autumn Forest, Caves, Volcano, Geyser Fields, Fiord, Swamp, Desert).

## Collectibles

One appears every 25–35 s (at most 2 at a time), 250–900 px from the kiwi. Green arrows point to ones off-screen. They blink, then vanish after 15 s.

| Item | Effect |
|---|---|
| Mānuka honey | +30 health (more likely when your health is low) |
| Kiwi feather | +35% Kiwi Call charge |
| Weapon crate (~1 in 5) | A power weapon for 15 s in slot 4, selected automatically: **Hail Gatling** (very fast fire), **Harakeke Boomerang** (out and back through enemies), **Huhu Swarm** (homing beetles). When it runs out you're put back on your previous weapon |

When 3 or fewer predators are left in a wave, arrows at the screen edge point to the ones off-screen.

## Goals and game modes

**Normal**, which is what **PLAY** starts, is five waves on each map with a boss at the end, and nothing else to do. Every wave after a map's first brings an **upgrade card**.

In the **Mixed** mode three of the five waves have a goal instead. Predators keep coming (fewer than in a plain wave) until it is settled. Reach it and you **choose an upgrade card**; miss it and you simply play on without one.

| Goal | What to do | Easy / Medium / Hard |
|---|---|---|
| **Night Foraging** | Carry huhu grubs to your burrow before the time runs out. Five at a time at most; each one slows you down, a hit shakes some loose, and a full load is worth double points. A sign always points the way to the burrow and calls you home when you can carry no more | 12 grubs in 117 s / 16 in 104 s / 20 in 90 s |
| **Most Wanted** | Beat one marked predator before it gets away. A *thief* runs and heals on your honey, a *ghost* vanishes when hurt, a *pack leader* is shielded by its guards | 78 s / 69 s / 60 s |
| **Nest Guard** | Rats, stoats and hedgehogs carry off the three eggs. Stop the thief, then touch the egg to send it home. One egg left at the end is enough | hold for 39 s / 52 s / 65 s |

Gold arrows show where to go, red ones where an egg is being carried off.

**GAME MODES** in the menu has them all: Normal, Mixed, one goal on its own (three rounds on each map of your route), or the **Boss Marathon**: three bosses, two upgrades after each, against the clock. The clock runs only while you fight; on Easy and Medium a fall means the same boss again with the clock still running. Each mode keeps its own best result per difficulty.

**BIOMES** in the menu plays any map by itself: its own predators, weapons and boss, but five waves counted from 1, so it starts as gently as the first map does. Beat the boss and you are done. Every biome keeps its own best score.

For testing: `?play&mode=nest&chapter=2&wave=7` (modes `biome`, `normal`, `campaign` (Mixed), `forage`, `bounty`, `nest`, `bossRush`; leave `mode` out for `normal`).

## How it plays

Predators come in waves. Each wave has more of them, arriving faster and in bigger packs; every 3 waves they get tougher. Clearing a wave gives a score bonus and some health back. Your best score is saved in the browser.

Best with headphones: every sound comes from where it happens, so a growl on the left means a dog winding up on the left.

## Status

| Milestone | Status |
|---|---|
| M0 Setup (Vite, TypeScript, Phaser, Pages deploy) | ✅ |
| M1 Movement, aiming, shooting, camera, obstacles | ✅ |
| M2 First enemy (rats), health, game over | ✅ |
| M3 Waves, score, HUD | ✅ |
| M4 Kauri Scatter + Moa Egg Mortar, weapon switching | ✅ |
| M5 Cat, Possum, Dog | ✅ |
| M6 Kiwi Call special + dodge | ✅ |
| M7 Wild Boar boss | ✅ |
| M8 Polish pass | ✅ |
| M9 Collectibles | ✅ |
| M10 Chapters, upgrade cards, portal, prize screen | ✅ |
| M11 Winter Alps: ice, snowdrifts, stoats, Stoat Warlord, Frost Flinger | ✅ |
| M12 The Coast: tide, boulders, hedgehogs, Giant Hedgehog, Pāua Disc | ✅ |
| G1–G6 3D view, character gallery, 3D maps, performance | ✅ |
| G7 Cinematic overhaul: sculpted models, new light and atmosphere, key art, new UI | ✅ |
| Difficulty levels, spatial sound, 4K performance | ✅ |
| Goals, game modes | ✅ |
| Autumn Forest, Glow-worm Caves, Volcano, and a choice of two portals | ✅ |
| Geyser Fields and Stormy Fiord | ✅ |
| Every map its own predators and weapons: the Caves (skitters, spiders, centipedes, Echo Blaster, Glow-worm Lantern) | ✅ |
| Two new maps: the Swamp (leeches, monitor lizards, basilisks, the Old Crocodile) and the Desert (rattlesnakes, vipers, scorpions, the King Cobra), each with three weapons of its own | ✅ |
| New animals and weapons for the Volcano (fire salamanders, bombardier beetles), the Geyser Fields (mud toads, dart frogs) and the Fiord (electric eels, giant otters) | ✅ |
| New animals and weapons for the Alps (snow hares, tahrs), the Coast (crabs, jellyfish, octopuses) and the Autumn Forest (wasps, weasels) | ✅ |

What's next, and the decisions behind it: [docs/ROADMAP.md](docs/ROADMAP.md).

## Layout

- `src/config/balance.ts`: all gameplay numbers
- `src/scenes/`: Boot (loads pictures, draws the 2D sprites), Menu, Game, Gallery and the overlays
- `src/systems/waves.ts`: difficulty curve and wave loop (no Phaser, fully tested)
- `src/config/modes.ts`: which wave has which goal in each mode, and who is wanted; `src/systems/goals.ts`: the rules of the goals (no Phaser, tested); `src/goals/`: the goals in play, one class each. A goal gives predators errands, puts its things on the map, and says what the HUD and arrows show; the numbers are in `GOALS` in `balance.ts`
- `src/config/chapters.ts`: the maps, their stage and where each leads (`next`)
- `src/hazards/`: what each new map does to those on it (lava cracks, falling rocks, darkness, leaf piles, geysers, lightning), one class each; `src/systems/hazards.ts`: the maths (no Phaser, tested)
- `src/entities/`, `src/weapons/`, `src/systems/`, `src/ui/`. New bosses extend `Boss.ts`: wind up, attack, recover
- `src/view/`: the view layer. `GameScene.snapshot()` describes each frame as plain data, `mapDescription` the static map, and `viewBus` announces short-lived effects (hits, deaths, blasts, warning rings, mortar lobs, shockwaves). `WorldHudCameras` draws the world and the HUD with separate cameras, so another renderer (the 3D view) can take over the world while the HUD and physics stay in Phaser
- `src/view3d/`: the 3D view (Three.js): angled camera following the kiwi, physically based materials, shadows, per-map light. It draws only from the snapshot, the map description and the effect events, so it cannot change gameplay. `assets.ts` downloads the models and textures in `public/art/`; `rigged.ts` moves the characters' skeletons (walking with planted feet, aiming, crouching, leaping, rearing, rolling, falling), with its maths in `motion.ts` (the simple code-built characters in `characters.ts` stand in if a download fails); `sculpted.ts` gives the scenery models their materials; `pbr.ts` holds the materials (characters, leaves, ground), `atmosphere.ts` each map's mood (light, mist, shafts, bloom, colour grade), `scenery.ts` the ground, undergrowth, surrounding forest, ice and water (`water.ts`), and `particles.ts` sparks and smoke. Its canvas sits behind Phaser's transparent canvas; aiming casts a ray from the 3D camera to the ground. The 3D code (with Three.js) is a separate download, fetched only the first time 3D or the gallery is opened (`loader.ts`)
- `src/ui/theme.ts`: the look of everything on screen: type, colours, panels, buttons
- `src/audio/`: `sfx.ts` plays the recordings in `public/audio/` around the kiwi (direction, distance, each map's echo and background), `space.ts` holds the maths
- `tools/audio/`: makes every file in `public/audio/` (`python make.py [names…]`, needs numpy, scipy and ffmpeg). Not needed to run or build the game
- `tools/art/`: how the art is made, see its [README](tools/art/README.md). Not needed to run or build the game
- `tests/`: Vitest tests for pure logic

All art is original and generated by the scripts in `tools/art/`, and every sound is synthesised by the scripts in `tools/audio/`, with no third-party recordings, so there is nothing to license. Fonts: Alfa Slab One, Bebas Neue and Barlow Condensed, all under the SIL Open Font License.
