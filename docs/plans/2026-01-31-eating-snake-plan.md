# Eating Snake Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Build a two-floor competitive snake game where 10 snakes battle by energy level, playable in the browser.

**Architecture:** Single-page HTML5 Canvas game with modular vanilla JS. Game loop runs at fixed tick rate via requestAnimationFrame. All state lives in a central Game object that owns the map, snakes, and game phase. Renderer reads state and draws both floors side-by-side on one canvas.

**Tech Stack:** HTML5 Canvas, vanilla JavaScript (ES modules), no build tools, no dependencies.

**Design doc:** `docs/plans/2026-01-31-eating-snake-design.md`

---

### Task 1: Project Skeleton & Canvas Setup

**Files:**
- Create: `index.html`
- Create: `js/config.js`
- Create: `js/renderer.js`
- Create: `js/game.js`

**Step 1: Create config.js with all game constants**

```javascript
// js/config.js
export const CONFIG = {
  GRID_COLS: 30,
  GRID_ROWS: 30,
  CELL_SIZE: 16,
  FLOOR_GAP: 40,          // pixel gap between the two floors
  TICK_RATE: 8,            // moves per second
  PLAYER_START_ENERGY: 60,
  AI_ENERGY_MIN: 30,
  AI_ENERGY_MAX: 90,
  ENERGY_TARGET: 500,
  ENERGY_PER_SEGMENT: 20,  // 1 body segment per this much energy
  TOTAL_SNAKES: 10,
  STAIR_COUNT: 3,          // stairs per floor
  DOWNSTAIRS_PENALTY: 0.5, // lose this fraction of energy going downstairs
};
```

**Step 2: Create index.html with canvas and module script**

```html
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>Eating Snake</title>
  <style>
    body { margin: 0; background: #1a1a2e; display: flex; justify-content: center; align-items: center; height: 100vh; font-family: monospace; }
    canvas { border: 1px solid #333; }
  </style>
</head>
<body>
  <canvas id="game"></canvas>
  <script type="module" src="js/game.js"></script>
</body>
</html>
```

**Step 3: Create renderer.js — draw empty two-floor grid**

```javascript
// js/renderer.js
import { CONFIG } from './config.js';

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    const floorW = CONFIG.GRID_COLS * CONFIG.CELL_SIZE;
    const floorH = CONFIG.GRID_ROWS * CONFIG.CELL_SIZE;
    canvas.width = floorW * 2 + CONFIG.FLOOR_GAP;
    canvas.height = floorH + 60; // 60px for HUD at top
    this.floorW = floorW;
    this.floorH = floorH;
    this.hudH = 60;
  }

  clear() {
    this.ctx.fillStyle = '#1a1a2e';
    this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
  }

  getFloorOrigin(floor) {
    const x = floor === 0 ? 0 : this.floorW + CONFIG.FLOOR_GAP;
    return { x, y: this.hudH };
  }

  drawGrid() {
    for (let f = 0; f < 2; f++) {
      const origin = this.getFloorOrigin(f);
      // Floor background
      this.ctx.fillStyle = f === 0 ? '#16213e' : '#1a1a2e';
      this.ctx.fillRect(origin.x, origin.y, this.floorW, this.floorH);
      // Grid lines
      this.ctx.strokeStyle = '#ffffff10';
      this.ctx.lineWidth = 0.5;
      for (let c = 0; c <= CONFIG.GRID_COLS; c++) {
        const x = origin.x + c * CONFIG.CELL_SIZE;
        this.ctx.beginPath();
        this.ctx.moveTo(x, origin.y);
        this.ctx.lineTo(x, origin.y + this.floorH);
        this.ctx.stroke();
      }
      for (let r = 0; r <= CONFIG.GRID_ROWS; r++) {
        const y = origin.y + r * CONFIG.CELL_SIZE;
        this.ctx.beginPath();
        this.ctx.moveTo(origin.x, y);
        this.ctx.lineTo(origin.x + this.floorW, y);
        this.ctx.stroke();
      }
      // Floor label
      this.ctx.fillStyle = '#ffffff80';
      this.ctx.font = '12px monospace';
      this.ctx.fillText(f === 0 ? 'Floor 1' : 'Floor 2', origin.x + 5, origin.y + 15);
    }
  }

  drawHUD(playerEnergy, snakesRemaining) {
    this.ctx.fillStyle = '#e0e0e0';
    this.ctx.font = 'bold 16px monospace';
    this.ctx.fillText(`Energy: ${playerEnergy} / ${CONFIG.ENERGY_TARGET}`, 10, 25);
    this.ctx.fillText(`Snakes: ${snakesRemaining}`, 10, 45);
  }

  drawStairs(stairs) {
    // stairs: array of { floor, col, row, pairId }
    const colors = ['#ff6b6b', '#ffd93d', '#6bcb77'];
    for (const s of stairs) {
      const origin = this.getFloorOrigin(s.floor);
      const x = origin.x + s.col * CONFIG.CELL_SIZE;
      const y = origin.y + s.row * CONFIG.CELL_SIZE;
      this.ctx.fillStyle = colors[s.pairId % colors.length];
      this.ctx.globalAlpha = 0.4;
      this.ctx.fillRect(x, y, CONFIG.CELL_SIZE, CONFIG.CELL_SIZE);
      this.ctx.globalAlpha = 1;
      this.ctx.fillStyle = colors[s.pairId % colors.length];
      this.ctx.font = '10px monospace';
      this.ctx.fillText('S', x + 4, y + 12);
    }
  }

  drawSnake(snake) {
    const cs = CONFIG.CELL_SIZE;
    // Draw body segments
    for (let i = 1; i < snake.segments.length; i++) {
      const seg = snake.segments[i];
      const origin = this.getFloorOrigin(seg.floor);
      this.ctx.fillStyle = snake.color + '99';
      this.ctx.fillRect(origin.x + seg.col * cs + 1, origin.y + seg.row * cs + 1, cs - 2, cs - 2);
    }
    // Draw head
    const head = snake.segments[0];
    const origin = this.getFloorOrigin(head.floor);
    this.ctx.fillStyle = snake.color;
    this.ctx.fillRect(origin.x + head.col * cs + 1, origin.y + head.row * cs + 1, cs - 2, cs - 2);
    // Energy label on head
    this.ctx.fillStyle = '#000';
    this.ctx.font = 'bold 9px monospace';
    const text = String(snake.energy);
    this.ctx.fillText(text, origin.x + head.col * cs + 2, origin.y + head.row * cs + 12);
  }
}
```

**Step 4: Create game.js — minimal game loop drawing empty grid**

```javascript
// js/game.js
import { CONFIG } from './config.js';
import { Renderer } from './renderer.js';

const canvas = document.getElementById('game');
const renderer = new Renderer(canvas);

function gameLoop() {
  renderer.clear();
  renderer.drawGrid();
  renderer.drawHUD(CONFIG.PLAYER_START_ENERGY, CONFIG.TOTAL_SNAKES);
  requestAnimationFrame(gameLoop);
}

gameLoop();
```

**Step 5: Verify — open index.html in browser**

Expected: Dark background, two 30x30 grids side-by-side labeled "Floor 1" and "Floor 2", HUD showing "Energy: 60 / 500" and "Snakes: 10".

**Step 6: Commit**

```bash
git add index.html js/
git commit -m "feat: project skeleton with two-floor grid rendering"
```

---

### Task 2: Map with Walls and Stairs

**Files:**
- Create: `js/map.js`
- Modify: `js/game.js`

**Step 1: Create map.js — grid with walls and stair generation**

```javascript
// js/map.js
import { CONFIG } from './config.js';

// Cell types
export const CELL = {
  EMPTY: 0,
  WALL: 1,
  STAIR_UP: 2,   // goes to floor above (free)
  STAIR_DOWN: 3, // goes to floor below (costs energy)
};

export class GameMap {
  constructor() {
    // Two floors, each a 2D array
    this.floors = [
      this.createFloor(),
      this.createFloor(),
    ];
    this.stairs = []; // { floor, col, row, pairId, targetFloor, targetCol, targetRow }
    this.generateStairs();
  }

  createFloor() {
    const grid = [];
    for (let r = 0; r < CONFIG.GRID_ROWS; r++) {
      const row = [];
      for (let c = 0; c < CONFIG.GRID_COLS; c++) {
        // Walls on border
        if (r === 0 || r === CONFIG.GRID_ROWS - 1 || c === 0 || c === CONFIG.GRID_COLS - 1) {
          row.push(CELL.WALL);
        } else {
          row.push(CELL.EMPTY);
        }
      }
      grid.push(row);
    }
    return grid;
  }

  generateStairs() {
    // Place STAIR_COUNT pairs of stairs connecting floor 0 and floor 1
    const used = new Set();
    for (let i = 0; i < CONFIG.STAIR_COUNT; i++) {
      // Random position on floor 0 (avoid walls and used cells)
      let col0, row0, col1, row1;
      do {
        col0 = 2 + Math.floor(Math.random() * (CONFIG.GRID_COLS - 4));
        row0 = 2 + Math.floor(Math.random() * (CONFIG.GRID_ROWS - 4));
      } while (used.has(`0-${col0}-${row0}`));
      used.add(`0-${col0}-${row0}`);

      do {
        col1 = 2 + Math.floor(Math.random() * (CONFIG.GRID_COLS - 4));
        row1 = 2 + Math.floor(Math.random() * (CONFIG.GRID_ROWS - 4));
      } while (used.has(`1-${col1}-${row1}`));
      used.add(`1-${col1}-${row1}`);

      // Floor 0 stair goes UP to floor 1
      this.floors[0][row0][col0] = CELL.STAIR_UP;
      // Floor 1 stair goes DOWN to floor 0
      this.floors[1][row1][col1] = CELL.STAIR_DOWN;

      this.stairs.push(
        { floor: 0, col: col0, row: row0, pairId: i, targetFloor: 1, targetCol: col1, targetRow: row1 },
        { floor: 1, col: col1, row: row1, pairId: i, targetFloor: 0, targetCol: col0, targetRow: row0 },
      );
    }
  }

  getCell(floor, col, row) {
    if (floor < 0 || floor > 1 || row < 0 || row >= CONFIG.GRID_ROWS || col < 0 || col >= CONFIG.GRID_COLS) {
      return CELL.WALL;
    }
    return this.floors[floor][row][col];
  }

  getStairAt(floor, col, row) {
    return this.stairs.find(s => s.floor === floor && s.col === col && s.row === row) || null;
  }

  isWalkable(floor, col, row) {
    const cell = this.getCell(floor, col, row);
    return cell !== CELL.WALL;
  }
}
```

**Step 2: Integrate map into game.js — draw walls and stairs**

Replace `game.js` with:

```javascript
// js/game.js
import { CONFIG } from './config.js';
import { Renderer } from './renderer.js';
import { GameMap, CELL } from './map.js';

const canvas = document.getElementById('game');
const renderer = new Renderer(canvas);
const gameMap = new GameMap();

function gameLoop() {
  renderer.clear();
  renderer.drawGrid();
  // Draw walls
  const cs = CONFIG.CELL_SIZE;
  for (let f = 0; f < 2; f++) {
    const origin = renderer.getFloorOrigin(f);
    for (let r = 0; r < CONFIG.GRID_ROWS; r++) {
      for (let c = 0; c < CONFIG.GRID_COLS; c++) {
        if (gameMap.getCell(f, c, r) === CELL.WALL) {
          renderer.ctx.fillStyle = '#333355';
          renderer.ctx.fillRect(origin.x + c * cs, origin.y + r * cs, cs, cs);
        }
      }
    }
  }
  renderer.drawStairs(gameMap.stairs);
  renderer.drawHUD(CONFIG.PLAYER_START_ENERGY, CONFIG.TOTAL_SNAKES);
  requestAnimationFrame(gameLoop);
}

gameLoop();
```

**Step 3: Verify — open index.html**

Expected: Two grids with visible wall borders and 3 colored stair markers on each floor.

**Step 4: Commit**

```bash
git add js/map.js js/game.js
git commit -m "feat: add map with wall borders and stair pairs"
```

---

### Task 3: Snake Class with Movement

**Files:**
- Create: `js/snake.js`
- Modify: `js/game.js`

**Step 1: Create snake.js — Snake class with segments, energy, movement**

```javascript
// js/snake.js
import { CONFIG } from './config.js';

export const DIR = {
  UP: { col: 0, row: -1 },
  DOWN: { col: 0, row: 1 },
  LEFT: { col: -1, row: 0 },
  RIGHT: { col: 1, row: 0 },
};

export class Snake {
  constructor({ id, floor, col, row, direction, energy, color, isPlayer = false, aiType = 'dumb' }) {
    this.id = id;
    this.energy = energy;
    this.color = color;
    this.isPlayer = isPlayer;
    this.aiType = aiType;    // 'dumb' | 'smart'
    this.alive = true;
    this.direction = direction;
    this.nextDirection = direction; // buffered input

    // Segments: index 0 = head
    const segCount = this.calcSegmentCount();
    this.segments = [];
    const oppDir = { col: -direction.col, row: -direction.row };
    for (let i = 0; i < segCount; i++) {
      this.segments.push({
        floor,
        col: col + oppDir.col * i,
        row: row + oppDir.row * i,
      });
    }
  }

  calcSegmentCount() {
    return Math.max(3, Math.floor(this.energy / CONFIG.ENERGY_PER_SEGMENT));
  }

  get head() {
    return this.segments[0];
  }

  setDirection(dir) {
    // Prevent 180-degree reversal
    if (dir.col + this.direction.col === 0 && dir.row + this.direction.row === 0) return;
    this.nextDirection = dir;
  }

  move(gameMap) {
    if (!this.alive) return;

    this.direction = this.nextDirection;
    const head = this.head;
    let newFloor = head.floor;
    let newCol = head.col + this.direction.col;
    let newRow = head.row + this.direction.row;

    // Check for stair at new position
    const stair = gameMap.getStairAt(newFloor, newCol, newRow);
    if (stair) {
      // Move to the other floor
      const goingDown = stair.targetFloor < stair.floor;
      if (goingDown) {
        this.energy = Math.floor(this.energy * (1 - CONFIG.DOWNSTAIRS_PENALTY));
      }
      newFloor = stair.targetFloor;
      newCol = stair.targetCol;
      newRow = stair.targetRow;
    }

    // Wall collision = death
    if (!gameMap.isWalkable(newFloor, newCol, newRow)) {
      this.alive = false;
      return;
    }

    // Add new head
    this.segments.unshift({ floor: newFloor, col: newCol, row: newRow });

    // Trim tail to match energy-based length
    const targetLen = this.calcSegmentCount();
    while (this.segments.length > targetLen) {
      this.segments.pop();
    }
  }

  occupies(floor, col, row) {
    return this.segments.some(s => s.floor === floor && s.col === col && s.row === row);
  }

  headAt(floor, col, row) {
    const h = this.head;
    return h.floor === floor && h.col === col && h.row === row;
  }
}
```

**Step 2: Update game.js — create player snake and move on tick**

Replace `game.js` to add a player snake with movement:

```javascript
// js/game.js
import { CONFIG } from './config.js';
import { Renderer } from './renderer.js';
import { GameMap, CELL } from './map.js';
import { Snake, DIR } from './snake.js';

const canvas = document.getElementById('game');
const renderer = new Renderer(canvas);
const gameMap = new GameMap();

// Create player snake in center of floor 0
const player = new Snake({
  id: 0,
  floor: 0,
  col: Math.floor(CONFIG.GRID_COLS / 2),
  row: Math.floor(CONFIG.GRID_ROWS / 2),
  direction: DIR.RIGHT,
  energy: CONFIG.PLAYER_START_ENERGY,
  color: '#4fc3f7',
  isPlayer: true,
});

// Input handling
document.addEventListener('keydown', (e) => {
  switch (e.key) {
    case 'ArrowUp':    case 'w': player.setDirection(DIR.UP); break;
    case 'ArrowDown':  case 's': player.setDirection(DIR.DOWN); break;
    case 'ArrowLeft':  case 'a': player.setDirection(DIR.LEFT); break;
    case 'ArrowRight': case 'd': player.setDirection(DIR.RIGHT); break;
  }
});

const snakes = [player];

let lastTick = 0;
const tickInterval = 1000 / CONFIG.TICK_RATE;

function gameLoop(timestamp) {
  if (timestamp - lastTick >= tickInterval) {
    lastTick = timestamp;
    // Move all snakes
    for (const snake of snakes) {
      snake.move(gameMap);
    }
  }

  // Render
  renderer.clear();
  renderer.drawGrid();
  const cs = CONFIG.CELL_SIZE;
  for (let f = 0; f < 2; f++) {
    const origin = renderer.getFloorOrigin(f);
    for (let r = 0; r < CONFIG.GRID_ROWS; r++) {
      for (let c = 0; c < CONFIG.GRID_COLS; c++) {
        if (gameMap.getCell(f, c, r) === CELL.WALL) {
          renderer.ctx.fillStyle = '#333355';
          renderer.ctx.fillRect(origin.x + c * cs, origin.y + r * cs, cs, cs);
        }
      }
    }
  }
  renderer.drawStairs(gameMap.stairs);
  for (const snake of snakes) {
    if (snake.alive) renderer.drawSnake(snake);
  }
  renderer.drawHUD(player.energy, snakes.filter(s => s.alive).length);
  requestAnimationFrame(gameLoop);
}

requestAnimationFrame(gameLoop);
```

**Step 3: Verify — open index.html**

Expected: Blue player snake on Floor 1, moves with arrow keys / WASD. Can use stairs to move between floors. Dies on wall contact.

**Step 4: Commit**

```bash
git add js/snake.js js/game.js
git commit -m "feat: add player snake with movement and stair crossing"
```

---

### Task 4: AI Snakes — Dumb Behavior

**Files:**
- Create: `js/ai.js`
- Modify: `js/game.js`

**Step 1: Create ai.js — dumb AI: random turns, wall avoidance**

```javascript
// js/ai.js
import { DIR } from './snake.js';
import { CONFIG } from './config.js';

const ALL_DIRS = [DIR.UP, DIR.DOWN, DIR.LEFT, DIR.RIGHT];

function randomDir() {
  return ALL_DIRS[Math.floor(Math.random() * ALL_DIRS.length)];
}

function isOpposite(d1, d2) {
  return d1.col + d2.col === 0 && d1.row + d2.row === 0;
}

function canMove(snake, dir, gameMap) {
  const head = snake.head;
  const nc = head.col + dir.col;
  const nr = head.row + dir.row;
  return gameMap.isWalkable(head.floor, nc, nr);
}

export function dumbAI(snake, gameMap, _allSnakes) {
  // Random turn ~20% of the time
  if (Math.random() < 0.2) {
    const dir = randomDir();
    if (!isOpposite(dir, snake.direction) && canMove(snake, dir, gameMap)) {
      snake.setDirection(dir);
      return;
    }
  }

  // If current direction hits a wall, pick a valid random direction
  if (!canMove(snake, snake.direction, gameMap)) {
    const valid = ALL_DIRS.filter(d => !isOpposite(d, snake.direction) && canMove(snake, d, gameMap));
    if (valid.length > 0) {
      snake.setDirection(valid[Math.floor(Math.random() * valid.length)]);
    }
  }
}

export function smartAI(snake, gameMap, allSnakes) {
  // Placeholder — will be implemented in Task 5
  dumbAI(snake, gameMap, allSnakes);
}

export function updateAI(snake, gameMap, allSnakes) {
  if (snake.aiType === 'smart') {
    smartAI(snake, gameMap, allSnakes);
  } else {
    dumbAI(snake, gameMap, allSnakes);
  }
}
```

**Step 2: Update game.js — spawn 9 AI snakes, run AI each tick**

Add AI snake spawning and AI update calls to game.js. Spawn snakes at random valid positions on both floors with randomized energy. Use `updateAI()` before each snake's `move()`.

Key additions:
- `spawnAISnakes()` function that creates 9 snakes with random positions/energy
- Colors array for AI snakes: `['#ff6b6b','#ffd93d','#6bcb77','#a855f7','#fb923c','#f472b6','#38bdf8','#34d399','#facc15']`
- AI type assignment based on config (first N are smart, rest dumb)
- Call `updateAI(snake, gameMap, snakes)` before `snake.move()` for non-player snakes

**Step 3: Verify — open index.html**

Expected: 10 snakes total visible across both floors. AI snakes move randomly, avoid walls. Player can move among them.

**Step 4: Commit**

```bash
git add js/ai.js js/game.js
git commit -m "feat: add 9 AI snakes with dumb movement behavior"
```

---

### Task 5: Collision Detection & Eating

**Files:**
- Modify: `js/game.js`

**Step 1: Add collision detection after all snakes move**

After all snakes have moved in a tick, check every pair of snakes:

```javascript
function checkCollisions(snakes) {
  for (const attacker of snakes) {
    if (!attacker.alive) continue;
    const head = attacker.head;

    for (const target of snakes) {
      if (target === attacker || !target.alive) continue;

      // Check if attacker head occupies any target segment
      for (const seg of target.segments) {
        if (seg.floor === head.floor && seg.col === head.col && seg.row === head.row) {
          if (attacker.energy > target.energy) {
            // Eat: absorb energy
            attacker.energy += target.energy;
            target.alive = false;
          } else if (attacker.energy < target.energy) {
            // Die
            attacker.alive = false;
          } else {
            // Equal energy: head-to-head = both die, head-to-body = ignore
            const isHeadToHead = (seg === target.segments[0]);
            if (isHeadToHead) {
              attacker.alive = false;
              target.alive = false;
            }
          }
          break;
        }
      }
    }
  }
}
```

**Step 2: Add win/lose checks**

```javascript
function checkGameState(player, snakes) {
  if (!player.alive) return 'lost';
  if (player.energy >= CONFIG.ENERGY_TARGET) return 'won';
  return 'playing';
}
```

**Step 3: Integrate into game loop — call checkCollisions and checkGameState after movement**

**Step 4: Verify — open index.html**

Expected: Snakes eat smaller snakes on contact (they disappear, eater's energy increases). Player dies when touching larger snake. Win message at 500 energy.

**Step 5: Commit**

```bash
git add js/game.js
git commit -m "feat: add collision detection, eating, win/lose logic"
```

---

### Task 6: Smart AI — Pathfinding and Strategy

**Files:**
- Modify: `js/ai.js`

**Step 1: Implement BFS pathfinding**

```javascript
function bfs(startFloor, startCol, startRow, targetFloor, targetCol, targetRow, gameMap) {
  // BFS on the grid, treating stair tiles as connections between floors
  // Returns the first direction to move, or null if no path
  const key = (f, c, r) => `${f}-${c}-${r}`;
  const queue = [{ floor: startFloor, col: startCol, row: startRow, firstDir: null }];
  const visited = new Set([key(startFloor, startCol, startRow)]);

  while (queue.length > 0) {
    const cur = queue.shift();
    if (cur.floor === targetFloor && cur.col === targetCol && cur.row === targetRow) {
      return cur.firstDir;
    }

    for (const dir of ALL_DIRS) {
      let nf = cur.floor, nc = cur.col + dir.col, nr = cur.row + dir.row;
      // Check stair
      const stair = gameMap.getStairAt(cur.floor, nc, nr);
      if (stair) {
        nf = stair.targetFloor;
        nc = stair.targetCol;
        nr = stair.targetRow;
      }
      if (!gameMap.isWalkable(nf, nc, nr)) continue;
      const k = key(nf, nc, nr);
      if (visited.has(k)) continue;
      visited.add(k);
      queue.push({ floor: nf, col: nc, row: nr, firstDir: cur.firstDir || dir });
    }
  }
  return null;
}
```

**Step 2: Implement smartAI — hunt weaker, flee stronger**

```javascript
export function smartAI(snake, gameMap, allSnakes) {
  const head = snake.head;
  const alive = allSnakes.filter(s => s !== snake && s.alive);

  // Find closest weaker snake (prey)
  const prey = alive.filter(s => s.energy < snake.energy);
  // Find closest stronger snake (threat)
  const threats = alive.filter(s => s.energy > snake.energy);

  // If a threat is within 5 cells (Manhattan), flee
  for (const t of threats) {
    const th = t.head;
    if (th.floor === head.floor) {
      const dist = Math.abs(th.col - head.col) + Math.abs(th.row - head.row);
      if (dist < 5) {
        // Flee: move opposite direction from threat
        const dx = head.col - th.col;
        const dy = head.row - th.row;
        const fleeDir = Math.abs(dx) > Math.abs(dy)
          ? (dx > 0 ? DIR.RIGHT : DIR.LEFT)
          : (dy > 0 ? DIR.DOWN : DIR.UP);
        if (!isOpposite(fleeDir, snake.direction) && canMove(snake, fleeDir, gameMap)) {
          snake.setDirection(fleeDir);
          return;
        }
      }
    }
  }

  // Hunt closest prey using BFS
  if (prey.length > 0) {
    // Sort by Manhattan distance (approximate, cross-floor gets +30 penalty)
    prey.sort((a, b) => {
      const da = Math.abs(a.head.col - head.col) + Math.abs(a.head.row - head.row) + (a.head.floor !== head.floor ? 30 : 0);
      const db = Math.abs(b.head.col - head.col) + Math.abs(b.head.row - head.row) + (b.head.floor !== head.floor ? 30 : 0);
      return da - db;
    });
    const target = prey[0].head;
    const dir = bfs(head.floor, head.col, head.row, target.floor, target.col, target.row, gameMap);
    if (dir && !isOpposite(dir, snake.direction)) {
      snake.setDirection(dir);
      return;
    }
  }

  // Fallback to dumb behavior
  dumbAI(snake, gameMap, allSnakes);
}
```

**Step 3: Verify — open index.html**

Expected: Smart AI snakes actively chase weaker snakes and flee from stronger ones. Dumb snakes still wander randomly.

**Step 4: Commit**

```bash
git add js/ai.js
git commit -m "feat: add smart AI with BFS pathfinding, hunt/flee behavior"
```

---

### Task 7: Start Screen & Configuration

**Files:**
- Create: `js/ui.js`
- Modify: `index.html`
- Modify: `js/game.js`

**Step 1: Create ui.js — start screen with config form**

Build a start screen overlay with:
- Game title: "Eating Snake"
- Slider or number input: "Smart snakes: 3" (range 0–9)
- "Start Game" button
- The overlay hides and game starts when button is clicked

**Step 2: Update index.html — add overlay div**

```html
<div id="start-screen">
  <h1>Eating Snake</h1>
  <div>
    <label>Smart snakes: <input type="range" id="smart-count" min="0" max="9" value="3">
    <span id="smart-label">3</span></label>
  </div>
  <button id="start-btn">Start Game</button>
</div>
```

Style the overlay to cover the canvas with dark semi-transparent background.

**Step 3: Update game.js — wait for start, read config**

Game loop doesn't start until "Start Game" is clicked. Read smart count from the slider and pass to snake spawning.

**Step 4: Verify — open index.html**

Expected: Start screen appears. Slider adjusts smart snake count. Clicking "Start Game" hides overlay and begins gameplay.

**Step 5: Commit**

```bash
git add js/ui.js index.html js/game.js
git commit -m "feat: add start screen with smart/dumb snake configuration"
```

---

### Task 8: Game Over & Win Screens

**Files:**
- Modify: `js/ui.js`
- Modify: `js/game.js`

**Step 1: Add game-over overlay**

When player dies, show overlay: "Game Over! Eaten by Snake X (energy: Y)" with "Retry" button.

**Step 2: Add win overlay**

When player reaches 500 energy, show: "You Win! Reached 500 energy!" with "Play Again" button.

**Step 3: Add pause**

Spacebar toggles pause. Show "PAUSED" text on canvas when paused.

**Step 4: Retry/Play Again resets game state and shows start screen**

**Step 5: Verify — open index.html**

Expected: Game over screen on death. Win screen at 500 energy. Spacebar pauses. Retry returns to start screen.

**Step 6: Commit**

```bash
git add js/ui.js js/game.js
git commit -m "feat: add game over, win screens, and pause functionality"
```

---

### Task 9: Self-Collision & Polish

**Files:**
- Modify: `js/snake.js`
- Modify: `js/renderer.js`
- Modify: `js/game.js`

**Step 1: Add self-collision — snake dies if head hits own body**

In the move method or collision check, if the snake's new head position overlaps any of its own body segments, it dies.

**Step 2: Prevent AI snakes from spawning on top of each other**

Spawning logic checks that no two snakes start on overlapping cells.

**Step 3: Visual polish**

- Smooth color coding: weaker snakes appear greener, stronger appear redder relative to player
- Stair labels show "UP" or "DOWN" instead of just "S"
- Animate energy number size change when absorbing

**Step 4: Verify — full playthrough**

Play a complete game: start, eat weaker snakes, avoid stronger ones, use stairs, reach 500 or die.

**Step 5: Commit**

```bash
git add js/snake.js js/renderer.js js/game.js
git commit -m "feat: add self-collision, spawn safety, and visual polish"
```

---

### Task 10: CLAUDE.md

**Files:**
- Create: `CLAUDE.md`

**Step 1: Write CLAUDE.md**

```markdown
# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Overview

Two-floor competitive snake game. HTML5 Canvas + vanilla JS, no build tools.

## Running

Open `index.html` in a browser. No server needed (uses ES modules, works in modern browsers via file:// or any local server).

If using a local server: `python3 -m http.server 8000` then open `http://localhost:8000`.

## Architecture

Single-page game with ES modules in `js/`:

- **game.js** — Entry point. Game loop (requestAnimationFrame + fixed tick rate), state orchestration, collision detection, win/lose logic.
- **snake.js** — Snake class used by both player and AI. Handles segments, energy, growth, movement, stair crossing with energy penalty.
- **ai.js** — AI behaviors. `dumbAI` = random movement with wall avoidance. `smartAI` = BFS pathfinding, hunts weaker snakes, flees stronger ones. `updateAI()` dispatches based on snake.aiType.
- **map.js** — Two-floor grid. Wall borders, stair pair generation. Stair tiles connect floors (up = free, down = half energy cost).
- **renderer.js** — Canvas drawing. Two floors side-by-side, grid, walls, stairs, snakes with energy labels, HUD.
- **ui.js** — DOM overlays for start screen (config), game over, win screen, pause.
- **config.js** — All tunable constants (grid size, energy target, tick rate, stair count, etc).

## Key Mechanics

- Snakes display energy on head. Head touching weaker snake = instant absorb. Head touching stronger = death.
- Two floors rendered side-by-side. Stairs connect them. Going downstairs costs half energy.
- Snake body can span both floors during stair transition.
- AI: configurable mix of dumb (random) and smart (pathfinding) snakes.
```

**Step 2: Commit**

```bash
git add CLAUDE.md
git commit -m "docs: add CLAUDE.md with project guidance"
```

---

## Summary

| Task | What it builds | Key files |
|------|---------------|-----------|
| 1 | Project skeleton, canvas, two-floor grid | index.html, config.js, renderer.js, game.js |
| 2 | Map with walls and stair pairs | map.js |
| 3 | Snake class with movement & stair crossing | snake.js |
| 4 | 9 AI snakes with dumb behavior | ai.js |
| 5 | Collision detection, eating, win/lose | game.js |
| 6 | Smart AI with BFS pathfinding | ai.js |
| 7 | Start screen with config | ui.js, index.html |
| 8 | Game over, win, pause screens | ui.js |
| 9 | Self-collision, spawn safety, polish | snake.js, renderer.js |
| 10 | CLAUDE.md | CLAUDE.md |
