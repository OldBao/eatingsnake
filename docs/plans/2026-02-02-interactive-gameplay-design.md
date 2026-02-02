# Interactive Gameplay Overhaul Design

Date: 2026-02-02

## Goal

Transform the static snake arena into a dynamic, event-driven battlefield with collectible items, environmental hazards, timed events, and a shrinking safe zone. Make the game significantly more active and engaging.

## 1. Collectible Items System

3-5 items exist across both floors at any time. When collected, a replacement spawns elsewhere after a short delay.

### Item Types

| Item | Rarity | Effect |
|------|--------|--------|
| Food pellet | Common | +15-25 energy |
| Speed boost | Uncommon | Grants dash ability: press `Shift` to leap 3 cells forward. 8s cooldown, lasts 15s or 3 uses |
| Shield | Rare | Grants invincibility: press `Q` to activate 2s immunity, costs 30 energy. One-time use |
| Energy bomb | Rare | On pickup, all snakes within 4-cell radius lose 25% energy |

### Rendering

- Items are small glowing icons on the grid with distinct shapes per type
- Food: green circle, Speed: yellow lightning bolt, Shield: blue diamond, Bomb: red burst

### AI Interaction

- Smart AI actively seeks food pellets
- Dumb AI picks up food if they walk over it
- Only the player can use activated abilities (speed boost, shield)

## 2. Environmental Hazards & Events

### Persistent Hazards

**Poison zones:**
- 3x3 patches on random floor tiles
- Snakes inside lose 5 energy per tick
- Last 10-15 seconds, then fade and respawn elsewhere
- Rendered as pulsing purple/green tiles

**Trap tiles:**
- Single cells that look like food but freeze snake for 2 ticks when stepped on
- AI can also trigger them

### Timed Events

One event fires every 30-45 seconds. Only one active at a time. Announced with text flash on screen.

| Event | Duration | Effect |
|-------|----------|--------|
| Energy Storm | 10s | All food pellets on map double in value |
| Predator Frenzy | 10s | All AI becomes aggressive (dumb acts smart, smart ignores flee) |
| Stair Collapse | 15s | One random stair pair closes. Snakes on wrong floor are stuck |
| Bounty Hunt | 20s | Strongest AI gets golden glow. Killing it gives 2x energy reward |

### HUD

- Event name + countdown bar when active
- Small event timer shows when next event fires

## 3. Shrinking Safe Zone

### Timeline

- 0-60s: Full 30x30 map available
- After 60s: Border walls creep inward, 1 row/column every 15 seconds on both floors
- Stops shrinking at 15x15 (half original size)

### Mechanics

- Red-tinted danger border pulses for 2 seconds before closing in
- Snakes caught in new wall zone die instantly
- Stairs inside wall zone are destroyed (acts as Stair Collapse)
- Items only spawn in the safe zone

### Effect on Pacing

- Early game: open map, hunt items, grow steadily
- Mid game: events start firing, space shrinks, more encounters
- Late game: tight arena, forced confrontations, pure chaos

## 4. Quality-of-Life Fixes

### Spawn Grace Period
- 3 seconds of immunity at game start
- Player snake flashes during grace period

### Kill Feed
- Small text log in corner showing recent events
- "You ate Snake 4 (+42 energy)", "Snake 7 died in poison zone", "Energy Storm!"
- Each entry fades after 3 seconds

### Bug Fix: Killer Info
- Fix "Eaten by Snake ? (energy: ?)" — `killedBy` not set correctly in all death paths
- Ensure killedBy is populated for: direct kills, equal-energy collisions, AI win by reaching target energy

### Controls Hint
- Show at game start: "WASD/Arrows: move | Space: pause | Shift: dash | Q: shield"
- Fades after 5 seconds

### Death Animation
- Brief "pop" effect: segments scatter outward for 2-3 frames
- Makes kills feel satisfying vs instant disappearing

### Floor Labels
- Change "Floor 1" / "Floor 2" to "Floor 1 (Upstairs)" / "Floor 2 (Downstairs)"

## Architecture Impact

### New Files
- `js/items.js` — Item class, spawn logic, collection detection, rendering
- `js/hazards.js` — Poison zone and trap tile logic
- `js/events.js` — Timed event system, event definitions, zone shrinking

### Modified Files
- `js/config.js` — New constants for items, hazards, events, zone shrinking
- `js/game.js` — Integrate items/hazards/events into game loop, add grace period, fix killedBy bug
- `js/renderer.js` — Draw items, hazards, zone border, kill feed, event HUD, death animation, ability indicator
- `js/snake.js` — Add ability slots (activeAbility, cooldown), freeze state for traps
- `js/ai.js` — Smart AI targets food items, responds to events
- `js/ui.js` — Controls hint overlay
- `js/map.js` — Support dynamic wall changes for zone shrinking

### Implementation Order
1. QoL fixes (grace period, killedBy bug, floor labels, controls hint)
2. Item system (spawning, collection, food pellets)
3. Activated abilities (speed boost, shield on items)
4. Hazards (poison zones, trap tiles)
5. Timed events system
6. Shrinking zone
7. Kill feed and death animation
8. AI improvements (seek food, respond to events)
