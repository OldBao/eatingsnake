# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Overview

Two-floor competitive snake game. 10 snakes (1 player + 9 AI) battle by energy level. Eat weaker snakes, avoid stronger ones, reach 500 energy to win. HTML5 Canvas + vanilla JS, no dependencies, no build tools.

## Running

Open `index.html` in a browser. Uses ES modules, so requires a local server for some browsers:

```bash
python3 -m http.server 8000
# then open http://localhost:8000
```

## Architecture

Single-page game with ES modules in `js/`:

- **game.js** — Entry point. Phase-based game loop (`start` → `playing` → `won`/`lost`/`paused`), collision detection, win/lose logic, AI snake spawning with configurable smart/dumb ratio.
- **snake.js** — Snake class shared by player and AI. Segments array (index 0 = head), energy-based growth, movement with stair crossing (downstairs costs half energy), self-collision detection.
- **ai.js** — `dumbAI`: random turns + wall avoidance. `smartAI`: BFS pathfinding, hunts weaker snakes, flees stronger ones within 5 Manhattan distance. `updateAI()` dispatches by `snake.aiType`.
- **map.js** — Two-floor 30x30 grid. Wall borders, stair pair generation connecting floors. `getCell()`, `getStairAt()`, `isWalkable()` for querying.
- **renderer.js** — Canvas drawing. Two floors side-by-side, walls, stairs (UP/DN labels), snakes with energy labels and relative danger coloring, HUD, pause overlay.
- **ui.js** — DOM overlays: start screen with smart snake slider, game over/win screens with retry.
- **config.js** — All tunable constants (grid size, energy target, tick rate, stair count, downstairs penalty, etc).

## Key Mechanics

- Energy displayed on snake head. Head touching weaker snake = instant absorb. Head touching stronger = death. Equal energy head-to-head = both die.
- Two floors side-by-side. Going upstairs is free. Going downstairs costs half energy (rounded down).
- Snake body spans both floors during stair transition.
- Smart AI uses BFS across floors; dumb AI wanders randomly. Player configures the mix at start.
