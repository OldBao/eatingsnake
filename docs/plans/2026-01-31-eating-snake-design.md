# Eating Snake — Game Design

## Concept

A competitive snake game where 10 snakes (1 player + 9 AI) battle on a two-floor grid map. Each snake displays its energy number. Eat weaker snakes to absorb their energy; touch a stronger snake and you die. Reach 500 energy to win.

## Core Mechanics

- **Starting state:** Player starts at energy 60. 9 AI snakes start with randomized energy (30–90 range, configurable).
- **Eating:** Your snake head contacts any part of a weaker snake (lower energy) → instant absorb. The eaten snake disappears, you gain all its energy.
- **Death:** Your snake head contacts any part of a stronger snake → game over.
- **Equal energy:** Head-to-head = both die. Head-to-body = pass through (no effect).
- **Growth:** Snakes grow longer as energy increases (1 body segment per 20 energy).
- **Win condition:** Reach 500 energy.
- **No respawn:** Once a snake is eaten, it's gone.

## Two-Floor Map & Stairs

- Two floors rendered **side-by-side** (Floor 1 left, Floor 2 right), both always visible.
- Each floor: 30x30 grid, surrounded by walls.
- 2–3 staircase tiles per floor, visually matched to their counterpart on the other floor.
- **Going upstairs:** Free, no energy cost.
- **Going downstairs:** Lose half your current energy (rounded down). Lost energy disappears. Applies to AI snakes too.
- **Gradual crossing:** Snake body can span both floors during stair transition (head on new floor, tail trailing on old floor).

## AI Behavior

- **Dumb snakes:** Move in current direction, random turns periodically. Basic wall avoidance. No awareness of other snakes' energy.
- **Smart snakes:** Pathfinding to hunt weaker snakes. Flee from stronger snakes when nearby. Strategic stair usage — avoid going downstairs unless necessary (energy cost). Aware of energy comparisons.
- **Configurable:** Player sets how many of the 9 AI snakes are smart vs dumb before starting (e.g., "3 smart, 6 dumb").

## Tech Stack

- **HTML5 Canvas + vanilla JavaScript**, no framework.
- Single `index.html` entry point, modular JS files:
  - `game.js` — Game loop, state management, win/lose logic
  - `snake.js` — Snake class (player and AI), energy, growth, movement
  - `ai.js` — AI behavior (dumb and smart strategies)
  - `map.js` — Grid, walls, stair positions, two-floor layout
  - `renderer.js` — Canvas drawing, dual-floor layout, energy labels
  - `input.js` — Keyboard input handling
  - `config.js` — Configurable values (grid size, energy target, smart/dumb ratio, starting energy)
- **Game loop:** `requestAnimationFrame` with fixed tick rate (~8 moves/second).
- **No build tools** — open `index.html` in browser to play.

## UI Flow

- **Start screen:** Title, config options (smart/dumb snake count), "Start Game" button.
- **In-game HUD:** Current energy, energy target (500), snakes remaining.
- **Game over:** "You were eaten by Snake X (energy: Y)" + Retry button.
- **Win screen:** "You reached 500 energy!" + Play Again button.
- **Pause:** Spacebar to pause/resume.
