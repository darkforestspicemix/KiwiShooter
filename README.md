# Kiwi Shooter

**Play:** https://darkforestspicemix.github.io/KiwiShooter/

A top-down browser shooter: a kiwi defends the New Zealand bush from introduced predators (rats, cats, possums, dogs, and a wild boar boss) with a set of weapons and a charged special ability.

## Run it

```bash
npm install
npm run dev      # http://localhost:5173
npm test         # unit tests for game logic
npm run build    # production build into dist/
```

## Controls (so far)

- **WASD**: move
- **Mouse**: aim
- **Hold left click**: fire
- **R or click** on the game-over screen: restart

## Status

| Milestone | Status |
|---|---|
| M0 Setup (Vite, TypeScript, Phaser, Pages deploy) | ✅ |
| M1 Movement, aiming, shooting, camera, obstacles | ✅ |
| M2 First enemy (rats), health, game over | ✅ |
| M3 Waves, score, HUD | ⏳ |
| M4 Kauri Scatter + Moa Egg Mortar, weapon switching | ⏳ |
| M5 Cat, Possum, Dog | ⏳ |
| M6 Kiwi Call special + dodge | ⏳ |
| M7 Wild Boar boss | ⏳ |
| M8 Polish pass | ⏳ |

## Layout

- `src/config/balance.ts`: all gameplay numbers
- `src/scenes/`: Boot (placeholder textures), Game
- `src/entities/`, `src/weapons/`, `src/systems/`, `src/ui/`
- `tests/`: Vitest tests for pure logic

All art is drawn in code as placeholders for now.
