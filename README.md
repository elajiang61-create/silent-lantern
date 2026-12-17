# Silent Lantern — Moonlit Conservatory Stealth

An original, 100% offline HTML5 Canvas top-down stealth game built for the [make.fun "Make the best stealth game" bounty](https://make.fun/bounty/best-stealth-game-20261216-1200).

## Features
- **4 Handcrafted Floors**: Glass Vestibule, Whispering Gallery, Clockwork Atrium, and The Grand Vault.
- **2D Raycasted Vision Cones**: Guard sightlines clip dynamically against walls, stone pillars, and deployed smoke clouds.
- **Recoverable 4-Stage Guard AI**: `patrol` → `suspicious` (`?`) → `alert` (`!`) → `search` → return to patrol, with grid BFS pathfinding.
- **Tactile Stealth Toolkit**: Emerald fern shadow alcoves (`C` crouch), Brass Chime sound lures (`Q` / click), Smoke Vials (`F`), and snuffable lanterns / chime gate switches (`E`).
- **100% Offline & Self-Contained**: Zero external network requests, zero CDN assets, procedural Web Audio API sound effects.

## Directory Structure
```text
silent-lantern-makefun/
├── LICENSE
├── README.md
├── main.ts                # Deterministic Node.js 22 builder for /output
├── game/
│   ├── index.html
│   ├── styles.css
│   └── js/
│       ├── levels.js      # Tile maps, relics, lanterns, switches, guard routes
│       ├── audio.js       # Procedural Web Audio synthesizer
│       ├── geometry.js    # Wall-sliding collision, raycasting, grid BFS
│       ├── ai.js          # Recoverable guard state machine & vision cones
│       ├── renderer.js    # High-contrast Moonlit Conservatory canvas renderer
│       └── main.js        # Game loop, player controls, HUD synchronization
└── screenshots/
    ├── 01_cover_vestibule.jpg
    ├── 02_whispering_gallery_lure.jpg
    ├── 03_clockwork_atrium_sentinel.jpg
    └── 04_grand_vault_smoke_escape.jpg
```

## How to Submit on make.fun
1. Download the official bounty kit from `https://make.fun/bounty/best-stealth-game-20261216-1200` (see `https://make.fun/skill.md`).
2. Copy the untouched `vendor/makefun-game.ts` from the official kit into `vendor/makefun-game.ts` in this repository.
3. Verify the deterministic build locally with Node.js 22.18+:
   ```bash
   node main.ts
   ```
4. Push this repository to a **public GitHub repository** created after the bounty started.
5. Sign in with your make.fun account / Solana wallet (holding at least $0.25 USDC + tiny SOL gas) and submit via the official make.fun CLI:
   ```bash
   node cli/makefun.mjs login
   node cli/makefun.mjs submit
   ```
