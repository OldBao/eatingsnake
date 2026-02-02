# Interactive Gameplay Overhaul — Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Add collectible items, environmental hazards, timed events, a shrinking safe zone, and QoL polish to the two-floor competitive snake game.

**Architecture:** Event-driven systems layered onto the existing game loop. New modules (items, hazards, events) each export an `update()` and `draw()` function called from `game.js` and `renderer.js`. The shrinking zone modifies the existing `GameMap` walls in-place. No build tools, no dependencies — vanilla JS ES modules only.

**Tech Stack:** HTML5 Canvas, vanilla JS (ES modules), no test framework (manual browser testing — verify each step by playing the game at `http://localhost:8000`)

**Working directory:** `/Users/andy.zhanggx/projects/eatingsnake/.worktrees/feature-brainstorm`

**Testing approach:** This is a browser game with no test framework. After each task, serve with `python3 -m http.server 8000` and verify behavior manually in the browser. The plan specifies what to check visually for each task.

---

### Task 1: QoL — Fix killedBy bug and improve floor labels

**Files:**
- Modify: `js/game.js:192-220` (checkCollisions — fix killedBy for all death paths)
- Modify: `js/game.js:223-234` (checkGameState — set killedBy before returning 'lost')
- Modify: `js/renderer.js:60-63` (drawGrid — update floor label text)

**Step 1: Fix killedBy in checkCollisions**

In `js/game.js`, the equal-energy head-to-head case at line 206-214 sets `killedBy` but uses `target.energy` after it was already halved. Also, when attacker is weaker (line 198-201), `killedBy` is set but the `id` field references `target.id` which may be a respawned snake with id=0. Fix by capturing info before mutation:

```js
// In checkCollisions, replace lines 192-220 with:
function checkCollisions() {
  const { snakes } = gameState;
  for (const attacker of snakes) {
    if (!attacker.alive) continue;
    const head = attacker.head;

    for (const target of snakes) {
      if (target === attacker || !target.alive) continue;

      for (const seg of target.segments) {
        if (seg.floor === head.floor && seg.col === head.col && seg.row === head.row) {
          if (attacker.energy > target.energy) {
            attacker.energy += target.energy;
            if (target.isPlayer) {
              gameState.killedBy = { id: attacker.id, energy: attacker.energy, color: attacker.color };
            }
            target.alive = false;
          } else if (attacker.energy < target.energy) {
            target.energy += attacker.energy;
            if (attacker.isPlayer) {
              gameState.killedBy = { id: target.id, energy: target.energy, color: target.color };
            }
            attacker.alive = false;
          } else {
            const isHeadToHead = (seg === target.segments[0]);
            if (isHeadToHead) {
              const prevEnergy = attacker.energy;
              attacker.energy = Math.floor(attacker.energy * 0.5);
              target.energy = Math.floor(target.energy * 0.5);
              if (attacker.energy <= 0) {
                if (attacker.isPlayer) gameState.killedBy = { id: target.id, energy: prevEnergy, color: target.color };
                attacker.alive = false;
              }
              if (target.energy <= 0) {
                if (target.isPlayer) gameState.killedBy = { id: attacker.id, energy: prevEnergy, color: attacker.color };
                target.alive = false;
              }
            }
          }
          break;
        }
      }
    }
  }
}
```

**Step 2: Fix killedBy in checkGameState**

In `js/game.js` `checkGameState()`, the AI-wins-by-energy path already sets killedBy. Verify it includes `color`:

```js
function checkGameState() {
  const { player, snakes } = gameState;
  if (!player.alive) return 'lost';
  if (player.energy >= CONFIG.ENERGY_TARGET) return 'won';
  const winner = snakes.find(s => !s.isPlayer && s.alive && s.energy >= CONFIG.ENERGY_TARGET);
  if (winner) {
    gameState.killedBy = { id: winner.id, energy: winner.energy, color: winner.color };
    return 'lost';
  }
  return 'playing';
}
```

**Step 3: Update floor labels**

In `js/renderer.js` line 62, change:
```js
this.ctx.fillText(f === 0 ? 'Floor 1' : 'Floor 2', origin.x + 5, origin.y + 18);
```
to:
```js
this.ctx.fillText(f === 0 ? 'Floor 1 (Up)' : 'Floor 2 (Down)', origin.x + 5, origin.y + 18);
```

**Step 4: Verify in browser**

- Start game, die to a snake → Game Over message should show correct snake ID and energy (not "?")
- Floor labels should read "Floor 1 (Up)" and "Floor 2 (Down)"

**Step 5: Commit**

```bash
git add js/game.js js/renderer.js
git commit -m "fix: correct killedBy tracking and improve floor labels"
```

---

### Task 2: QoL — Spawn grace period and controls hint

**Files:**
- Modify: `js/config.js` (add GRACE_PERIOD_TICKS, CONTROLS_HINT_MS)
- Modify: `js/game.js` (add graceTicks counter, skip damage during grace)
- Modify: `js/renderer.js` (flash player during grace, draw controls hint)

**Step 1: Add config constants**

In `js/config.js`, add to CONFIG:
```js
GRACE_PERIOD_TICKS: 9,    // 3 seconds at TICK_RATE=3
CONTROLS_HINT_MS: 5000,   // show controls for 5 seconds
```

**Step 2: Add grace period to game state and collision logic**

In `js/game.js`, add `graceTicks` and `startTime` to `gameState`. In `initGame()`, set `graceTicks: CONFIG.GRACE_PERIOD_TICKS` and `startTime: Date.now()`. In the game loop, decrement `graceTicks` each tick. In `checkCollisions()`, skip damage to/from player while `gameState.graceTicks > 0`.

**Step 3: Flash player during grace in renderer**

In `js/renderer.js` `drawSnake()`, accept a `graceActive` parameter. When `graceActive && snake.isPlayer`, toggle `globalAlpha` between 0.3 and 1.0 using `Date.now() % 400 < 200`.

**Step 4: Draw controls hint**

In `js/renderer.js`, add `drawControlsHint(elapsed)` method. If `elapsed < CONFIG.CONTROLS_HINT_MS`, draw semi-transparent box at bottom center with text "WASD/Arrows: move | Space: pause". Fade out in last 1000ms using alpha.

Call from game loop, passing `Date.now() - gameState.startTime`.

**Step 5: Verify in browser**

- Start game → player snake should flash for ~3 seconds
- Controls hint visible at bottom, fades after 5 seconds
- During grace period, running into a stronger snake should not kill you

**Step 6: Commit**

```bash
git add js/config.js js/game.js js/renderer.js
git commit -m "feat: add spawn grace period and controls hint"
```

---

### Task 3: Item system — spawning and food pellets

**Files:**
- Create: `js/items.js` (Item class, spawn logic, collection)
- Modify: `js/config.js` (item constants)
- Modify: `js/game.js` (integrate items into game loop)
- Modify: `js/renderer.js` (draw items)

**Step 1: Add item config**

In `js/config.js`, add:
```js
ITEM_MAX_COUNT: 5,
ITEM_RESPAWN_TICKS: 6,       // 2 seconds at tick rate 3
ITEM_FOOD_ENERGY_MIN: 15,
ITEM_FOOD_ENERGY_MAX: 25,
ITEM_FOOD_WEIGHT: 6,         // spawn weight (higher = more common)
ITEM_SPEED_WEIGHT: 2,
ITEM_SHIELD_WEIGHT: 1,
ITEM_BOMB_WEIGHT: 1,
```

**Step 2: Create js/items.js**

```js
import { CONFIG } from './config.js';

const ITEM_TYPES = [
  { type: 'food', weight: CONFIG.ITEM_FOOD_WEIGHT },
  { type: 'speed', weight: CONFIG.ITEM_SPEED_WEIGHT },
  { type: 'shield', weight: CONFIG.ITEM_SHIELD_WEIGHT },
  { type: 'bomb', weight: CONFIG.ITEM_BOMB_WEIGHT },
];

function weightedRandom() {
  const total = ITEM_TYPES.reduce((s, t) => s + t.weight, 0);
  let r = Math.random() * total;
  for (const t of ITEM_TYPES) {
    r -= t.weight;
    if (r <= 0) return t.type;
  }
  return 'food';
}

export class ItemManager {
  constructor() {
    this.items = [];
    this.respawnTimer = 0;
  }

  spawnItem(gameMap, snakes, safeZone) {
    if (this.items.length >= CONFIG.ITEM_MAX_COUNT) return;
    const occupied = new Set();
    for (const s of snakes) {
      if (!s.alive) continue;
      for (const seg of s.segments) occupied.add(`${seg.floor}-${seg.col}-${seg.row}`);
    }
    for (const item of this.items) occupied.add(`${item.floor}-${item.col}-${item.row}`);

    const minC = safeZone ? safeZone.minCol : 1;
    const maxC = safeZone ? safeZone.maxCol : CONFIG.GRID_COLS - 2;
    const minR = safeZone ? safeZone.minRow : 1;
    const maxR = safeZone ? safeZone.maxRow : CONFIG.GRID_ROWS - 2;

    let attempts = 0;
    while (attempts < 100) {
      const floor = Math.random() < 0.5 ? 0 : 1;
      const col = minC + Math.floor(Math.random() * (maxC - minC + 1));
      const row = minR + Math.floor(Math.random() * (maxR - minR + 1));
      attempts++;
      if (!gameMap.isWalkable(floor, col, row)) continue;
      if (gameMap.getStairAt(floor, col, row)) continue;
      if (occupied.has(`${floor}-${col}-${row}`)) continue;

      const type = weightedRandom();
      let value = 0;
      if (type === 'food') {
        value = CONFIG.ITEM_FOOD_ENERGY_MIN +
          Math.floor(Math.random() * (CONFIG.ITEM_FOOD_ENERGY_MAX - CONFIG.ITEM_FOOD_ENERGY_MIN + 1));
      }
      this.items.push({ type, floor, col, row, value });
      return;
    }
  }

  update(gameMap, snakes, safeZone) {
    // Try to maintain ITEM_MAX_COUNT items
    if (this.items.length < CONFIG.ITEM_MAX_COUNT) {
      this.respawnTimer++;
      if (this.respawnTimer >= CONFIG.ITEM_RESPAWN_TICKS) {
        this.respawnTimer = 0;
        this.spawnItem(gameMap, snakes, safeZone);
      }
    }
  }

  checkCollection(snakes) {
    const collected = [];
    for (const snake of snakes) {
      if (!snake.alive) continue;
      const head = snake.head;
      const idx = this.items.findIndex(
        it => it.floor === head.floor && it.col === head.col && it.row === head.row
      );
      if (idx !== -1) {
        const item = this.items.splice(idx, 1)[0];
        collected.push({ snake, item });
      }
    }
    return collected;
  }

  initItems(gameMap, snakes, count) {
    for (let i = 0; i < count; i++) {
      this.spawnItem(gameMap, snakes, null);
    }
  }
}
```

**Step 3: Integrate into game.js**

Import `ItemManager`. In `initGame()`, create `itemManager = new ItemManager()` and call `itemManager.initItems(gameMap, snakes, CONFIG.ITEM_MAX_COUNT)`. Store in gameState.

In game loop after `checkCollisions()`:
```js
const collected = gameState.itemManager.checkCollection(gameState.snakes);
for (const { snake, item } of collected) {
  if (item.type === 'food') {
    snake.energy += item.value;
  }
  // other types handled in later tasks
}
gameState.itemManager.update(gameState.gameMap, gameState.snakes, null);
```

**Step 4: Draw items in renderer**

Add `drawItems(items)` method to `Renderer`:
- Food: filled green circle (radius = cs * 0.3)
- Speed: yellow triangle / lightning shape
- Shield: blue diamond
- Bomb: red circle with lines radiating out

Each item gets a small glow effect (globalAlpha=0.3 circle behind it).

Call from game loop after drawing snakes.

**Step 5: Verify in browser**

- Items appear on both floors
- Walking over a food pellet increases energy
- New items spawn after collection
- 4 distinct item types visible

**Step 6: Commit**

```bash
git add js/items.js js/config.js js/game.js js/renderer.js
git commit -m "feat: add item system with food pellets"
```

---

### Task 4: Activated abilities — speed boost and shield

**Files:**
- Modify: `js/snake.js` (add ability slot, cooldown, frozen state)
- Modify: `js/game.js` (handle ability key input, process ability effects, handle bomb/shield/speed on collection)
- Modify: `js/renderer.js` (draw ability indicator on HUD, draw shield effect)
- Modify: `js/config.js` (ability constants)

**Step 1: Add ability config**

In `js/config.js`:
```js
ABILITY_DASH_DISTANCE: 3,
ABILITY_DASH_COOLDOWN_TICKS: 24,  // 8 seconds
ABILITY_DASH_DURATION_TICKS: 45,  // 15 seconds
ABILITY_DASH_MAX_USES: 3,
ABILITY_SHIELD_DURATION_TICKS: 6, // 2 seconds
ABILITY_SHIELD_COST: 30,
ABILITY_BOMB_RADIUS: 4,
ABILITY_BOMB_DAMAGE: 0.25,        // 25% energy loss
```

**Step 2: Add ability state to Snake**

In `js/snake.js`, add to constructor:
```js
this.ability = null;       // { type: 'speed'|'shield', usesLeft, cooldown, duration }
this.shieldActive = false;
this.frozen = 0;           // ticks remaining frozen (for traps, Task 6)
```

Add methods:
```js
activateDash(gameMap) {
  if (!this.ability || this.ability.type !== 'speed') return false;
  if (this.ability.cooldown > 0 || this.ability.usesLeft <= 0) return false;
  // Move forward ABILITY_DASH_DISTANCE cells
  for (let i = 0; i < CONFIG.ABILITY_DASH_DISTANCE; i++) {
    const head = this.head;
    let nf = head.floor, nc = head.col + this.direction.col, nr = head.row + this.direction.row;
    const stair = gameMap.getStairAt(nf, nc, nr);
    if (stair) { nf = stair.targetFloor; nc = stair.targetCol; nr = stair.targetRow; }
    if (!gameMap.isWalkable(nf, nc, nr)) break;
    this.segments.unshift({ floor: nf, col: nc, row: nr });
  }
  this.ability.usesLeft--;
  this.ability.cooldown = CONFIG.ABILITY_DASH_COOLDOWN_TICKS;
  if (this.ability.usesLeft <= 0) this.ability = null;
  return true;
}

activateShield() {
  if (!this.ability || this.ability.type !== 'shield') return false;
  if (this.energy < CONFIG.ABILITY_SHIELD_COST) return false;
  this.energy -= CONFIG.ABILITY_SHIELD_COST;
  this.shieldActive = true;
  this.ability = { ...this.ability, duration: CONFIG.ABILITY_SHIELD_DURATION_TICKS };
  return true;
}

tickAbility() {
  if (this.ability && this.ability.cooldown > 0) this.ability.cooldown--;
  if (this.ability && this.ability.type === 'speed') {
    this.ability.duration--;
    if (this.ability.duration <= 0) this.ability = null;
  }
  if (this.shieldActive && this.ability) {
    this.ability.duration--;
    if (this.ability.duration <= 0) {
      this.shieldActive = false;
      this.ability = null;
    }
  }
  if (this.frozen > 0) this.frozen--;
}
```

**Step 3: Handle input and collection in game.js**

Add keydown handlers for Shift (dash) and Q (shield):
```js
case 'Shift': if (player.ability?.type === 'speed') player.activateDash(gameState.gameMap); break;
case 'q': case 'Q': if (player.ability?.type === 'shield') player.activateShield(); break;
```

In the collection handler, add:
```js
if (item.type === 'speed' && snake.isPlayer) {
  snake.ability = { type: 'speed', usesLeft: CONFIG.ABILITY_DASH_MAX_USES, cooldown: 0, duration: CONFIG.ABILITY_DASH_DURATION_TICKS };
}
if (item.type === 'shield' && snake.isPlayer) {
  snake.ability = { type: 'shield', usesLeft: 1, cooldown: 0, duration: 0 };
}
if (item.type === 'bomb') {
  // Damage all snakes within radius
  for (const s of gameState.snakes) {
    if (s === snake || !s.alive) continue;
    const dist = Math.abs(s.head.col - snake.head.col) + Math.abs(s.head.row - snake.head.row);
    if (s.head.floor === snake.head.floor && dist <= CONFIG.ABILITY_BOMB_RADIUS) {
      s.energy = Math.floor(s.energy * (1 - CONFIG.ABILITY_BOMB_DAMAGE));
      if (s.energy <= 0) s.alive = false;
    }
  }
}
```

In game loop, call `snake.tickAbility()` each tick for all snakes. In `checkCollisions`, skip damage to player if `player.shieldActive`.

**Step 4: Draw ability HUD**

In `renderer.js`, add `drawAbilityHUD(ability)` that renders in the top-right: ability icon, uses remaining, cooldown bar. Draw a blue shield circle around player when `shieldActive`.

Update controls hint to include "Shift: dash | Q: shield".

**Step 5: Verify in browser**

- Pick up speed item → HUD shows dash ability → Shift dashes 3 cells forward
- Pick up shield → Q activates blue shield → immune for 2 seconds
- Pick up bomb → nearby snakes lose energy
- Cooldown bar works for dash

**Step 6: Commit**

```bash
git add js/snake.js js/game.js js/renderer.js js/config.js
git commit -m "feat: add speed boost, shield, and energy bomb abilities"
```

---

### Task 5: Smart AI seeks food items

**Files:**
- Modify: `js/ai.js` (smart AI considers items when no nearby prey)

**Step 1: Update smartAI to seek items**

In `js/ai.js`, import nothing new — pass `items` array as parameter to `updateAI` and `smartAI`.

In `smartAI()`, after the prey-hunting block and before the dumb fallback, add food-seeking:

```js
// Seek nearest food item if no prey nearby
if (items && items.length > 0) {
  const foods = items.filter(it => it.type === 'food');
  if (foods.length > 0) {
    foods.sort((a, b) => {
      const da = Math.abs(a.col - head.col) + Math.abs(a.row - head.row) + (a.floor !== head.floor ? 30 : 0);
      const db = Math.abs(b.col - head.col) + Math.abs(b.row - head.row) + (b.floor !== head.floor ? 30 : 0);
      return da - db;
    });
    const target = foods[0];
    const dir = bfs(head.floor, head.col, head.row, target.floor, target.col, target.row, gameMap);
    if (dir && !isOpposite(dir, snake.direction)) {
      snake.setDirection(dir);
      return;
    }
  }
}
```

Update `updateAI` signature to accept items, pass from game.js.

**Step 2: Verify in browser**

- Smart AI snakes should navigate toward food pellets when no weaker snake is nearby

**Step 3: Commit**

```bash
git add js/ai.js js/game.js
git commit -m "feat: smart AI seeks food items"
```

---

### Task 6: Hazards — poison zones and trap tiles

**Files:**
- Create: `js/hazards.js` (HazardManager class)
- Modify: `js/config.js` (hazard constants)
- Modify: `js/game.js` (integrate hazards)
- Modify: `js/renderer.js` (draw hazards)
- Modify: `js/snake.js` (respect frozen state in move())

**Step 1: Add hazard config**

```js
POISON_ZONE_COUNT: 2,
POISON_ZONE_SIZE: 3,
POISON_DAMAGE_PER_TICK: 5,
POISON_DURATION_TICKS: 36,       // ~12 seconds
POISON_RESPAWN_DELAY_TICKS: 15,  // 5 seconds
TRAP_COUNT: 3,
TRAP_FREEZE_TICKS: 2,
```

**Step 2: Create js/hazards.js**

```js
import { CONFIG } from './config.js';

export class HazardManager {
  constructor() {
    this.poisonZones = [];  // { floor, col, row, size, ticksLeft }
    this.traps = [];        // { floor, col, row, active }
  }

  init(gameMap, snakes) {
    for (let i = 0; i < CONFIG.POISON_ZONE_COUNT; i++) {
      this.spawnPoison(gameMap, snakes, null);
    }
    for (let i = 0; i < CONFIG.TRAP_COUNT; i++) {
      this.spawnTrap(gameMap, snakes, null);
    }
  }

  spawnPoison(gameMap, snakes, safeZone) {
    const minC = safeZone ? safeZone.minCol : 2;
    const maxC = safeZone ? safeZone.maxCol : CONFIG.GRID_COLS - 2 - CONFIG.POISON_ZONE_SIZE;
    const minR = safeZone ? safeZone.minRow : 2;
    const maxR = safeZone ? safeZone.maxRow : CONFIG.GRID_ROWS - 2 - CONFIG.POISON_ZONE_SIZE;
    let attempts = 0;
    while (attempts < 50) {
      const floor = Math.random() < 0.5 ? 0 : 1;
      const col = minC + Math.floor(Math.random() * (maxC - minC + 1));
      const row = minR + Math.floor(Math.random() * (maxR - minR + 1));
      attempts++;
      if (!gameMap.isWalkable(floor, col, row)) continue;
      this.poisonZones.push({ floor, col, row, size: CONFIG.POISON_ZONE_SIZE, ticksLeft: CONFIG.POISON_DURATION_TICKS });
      return;
    }
  }

  spawnTrap(gameMap, snakes, safeZone) {
    const minC = safeZone ? safeZone.minCol : 1;
    const maxC = safeZone ? safeZone.maxCol : CONFIG.GRID_COLS - 2;
    const minR = safeZone ? safeZone.minRow : 1;
    const maxR = safeZone ? safeZone.maxRow : CONFIG.GRID_ROWS - 2;
    let attempts = 0;
    while (attempts < 50) {
      const floor = Math.random() < 0.5 ? 0 : 1;
      const col = minC + Math.floor(Math.random() * (maxC - minC + 1));
      const row = minR + Math.floor(Math.random() * (maxR - minR + 1));
      attempts++;
      if (!gameMap.isWalkable(floor, col, row)) continue;
      this.traps.push({ floor, col, row, active: true });
      return;
    }
  }

  update(gameMap, snakes, safeZone) {
    // Tick down poison zones, respawn expired ones
    for (let i = this.poisonZones.length - 1; i >= 0; i--) {
      this.poisonZones[i].ticksLeft--;
      if (this.poisonZones[i].ticksLeft <= 0) {
        this.poisonZones.splice(i, 1);
        // Delayed respawn handled by checking count
      }
    }
    if (this.poisonZones.length < CONFIG.POISON_ZONE_COUNT) {
      this.spawnPoison(gameMap, snakes, safeZone);
    }

    // Apply poison damage
    for (const zone of this.poisonZones) {
      for (const snake of snakes) {
        if (!snake.alive) continue;
        const h = snake.head;
        if (h.floor === zone.floor &&
            h.col >= zone.col && h.col < zone.col + zone.size &&
            h.row >= zone.row && h.row < zone.row + zone.size) {
          snake.energy -= CONFIG.POISON_DAMAGE_PER_TICK;
          if (snake.energy <= 0) snake.alive = false;
        }
      }
    }

    // Check trap collisions
    for (const trap of this.traps) {
      if (!trap.active) continue;
      for (const snake of snakes) {
        if (!snake.alive) continue;
        if (snake.head.floor === trap.floor && snake.head.col === trap.col && snake.head.row === trap.row) {
          snake.frozen = CONFIG.TRAP_FREEZE_TICKS;
          trap.active = false;
          // Respawn trap elsewhere after a delay (just spawn immediately for simplicity)
          setTimeout(() => { trap.active = false; }, 3000);
          this.spawnTrap(gameMap, snakes, safeZone);
        }
      }
    }

    // Clean up inactive traps
    this.traps = this.traps.filter(t => t.active);
  }
}
```

**Step 3: Respect frozen in snake.js**

In `Snake.move()`, at the top after the `!this.alive` check:
```js
if (this.frozen > 0) return;
```

**Step 4: Integrate into game.js**

Import `HazardManager`. Create in `initGame()`, call `hazardManager.init()`. In game loop, call `hazardManager.update()` each tick.

**Step 5: Draw hazards in renderer**

Add `drawHazards(poisonZones, traps)`:
- Poison: semi-transparent purple 3x3 patch with pulsing alpha
- Traps: small orange circle that looks like food (deceptive)

**Step 6: Verify in browser**

- Purple poison zones visible, entering one drains energy
- Trap tiles freeze snake for 2 ticks when stepped on
- Zones respawn after expiry

**Step 7: Commit**

```bash
git add js/hazards.js js/config.js js/game.js js/renderer.js js/snake.js
git commit -m "feat: add poison zones and trap tiles"
```

---

### Task 7: Timed events system

**Files:**
- Create: `js/events.js` (EventManager class)
- Modify: `js/config.js` (event timing)
- Modify: `js/game.js` (integrate events, apply effects)
- Modify: `js/renderer.js` (draw event banner and timer)

**Step 1: Add event config**

```js
EVENT_INTERVAL_TICKS_MIN: 90,   // 30 seconds
EVENT_INTERVAL_TICKS_MAX: 135,  // 45 seconds
EVENT_ENERGY_STORM_TICKS: 30,   // 10 seconds
EVENT_PREDATOR_FRENZY_TICKS: 30,
EVENT_STAIR_COLLAPSE_TICKS: 45, // 15 seconds
EVENT_BOUNTY_HUNT_TICKS: 60,    // 20 seconds
```

**Step 2: Create js/events.js**

```js
import { CONFIG } from './config.js';

const EVENT_TYPES = [
  { type: 'energy_storm', duration: CONFIG.EVENT_ENERGY_STORM_TICKS, label: 'Energy Storm!', color: '#ffd93d' },
  { type: 'predator_frenzy', duration: CONFIG.EVENT_PREDATOR_FRENZY_TICKS, label: 'Predator Frenzy!', color: '#ff6b6b' },
  { type: 'stair_collapse', duration: CONFIG.EVENT_STAIR_COLLAPSE_TICKS, label: 'Stair Collapse!', color: '#a855f7' },
  { type: 'bounty_hunt', duration: CONFIG.EVENT_BOUNTY_HUNT_TICKS, label: 'Bounty Hunt!', color: '#fb923c' },
];

export class EventManager {
  constructor() {
    this.currentEvent = null;    // { type, label, color, ticksLeft, data }
    this.nextEventIn = this.randomInterval();
  }

  randomInterval() {
    return CONFIG.EVENT_INTERVAL_TICKS_MIN +
      Math.floor(Math.random() * (CONFIG.EVENT_INTERVAL_TICKS_MAX - CONFIG.EVENT_INTERVAL_TICKS_MIN + 1));
  }

  update(gameMap, snakes) {
    if (this.currentEvent) {
      this.currentEvent.ticksLeft--;
      if (this.currentEvent.ticksLeft <= 0) {
        this.endEvent(gameMap);
        this.currentEvent = null;
        this.nextEventIn = this.randomInterval();
      }
    } else {
      this.nextEventIn--;
      if (this.nextEventIn <= 0) {
        this.startEvent(gameMap, snakes);
      }
    }
  }

  startEvent(gameMap, snakes) {
    const def = EVENT_TYPES[Math.floor(Math.random() * EVENT_TYPES.length)];
    this.currentEvent = { ...def, ticksLeft: def.duration, data: {} };

    if (def.type === 'stair_collapse' && gameMap.stairs.length >= 2) {
      const pairId = Math.floor(Math.random() * CONFIG.STAIR_COUNT);
      this.currentEvent.data.collapsedPairId = pairId;
      this.currentEvent.data.savedStairs = gameMap.stairs.filter(s => s.pairId === pairId);
      gameMap.stairs = gameMap.stairs.filter(s => s.pairId !== pairId);
    }

    if (def.type === 'bounty_hunt') {
      const aiAlive = snakes.filter(s => !s.isPlayer && s.alive);
      if (aiAlive.length > 0) {
        aiAlive.sort((a, b) => b.energy - a.energy);
        this.currentEvent.data.bountyId = aiAlive[0].id;
      }
    }
  }

  endEvent(gameMap) {
    if (this.currentEvent.type === 'stair_collapse' && this.currentEvent.data.savedStairs) {
      gameMap.stairs.push(...this.currentEvent.data.savedStairs);
    }
  }

  isEnergyStorm() {
    return this.currentEvent?.type === 'energy_storm';
  }

  isPredatorFrenzy() {
    return this.currentEvent?.type === 'predator_frenzy';
  }

  getBountyId() {
    return this.currentEvent?.type === 'bounty_hunt' ? this.currentEvent.data.bountyId : null;
  }
}
```

**Step 3: Integrate into game.js**

- Import `EventManager`, create in `initGame()`
- Call `eventManager.update()` each tick
- When food collected during `isEnergyStorm()`, double the energy value
- Pass `isPredatorFrenzy()` to AI: dumb AI acts as smart during frenzy
- When killing the bounty target, give 2x energy reward

**Step 4: Integrate into ai.js**

Add `frenzy` parameter to `updateAI`. When frenzy is true, call `smartAI` for all snakes regardless of aiType.

**Step 5: Draw event UI in renderer**

Add `drawEventBanner(event)`: centered text with event label and color, plus countdown bar beneath it. Also draw golden glow on bounty target snake.

**Step 6: Verify in browser**

- Events fire every 30-45 seconds
- Energy Storm doubles food values
- Predator Frenzy makes all AI aggressive
- Stair Collapse removes a stair pair temporarily
- Bounty Hunt highlights strongest AI with golden glow

**Step 7: Commit**

```bash
git add js/events.js js/config.js js/game.js js/ai.js js/renderer.js
git commit -m "feat: add timed event system with 4 event types"
```

---

### Task 8: Shrinking safe zone

**Files:**
- Modify: `js/map.js` (add shrinkZone method)
- Modify: `js/config.js` (zone constants)
- Modify: `js/game.js` (zone timer, call shrink, pass safeZone to items/hazards)
- Modify: `js/renderer.js` (draw danger border with warning pulse)

**Step 1: Add zone config**

```js
ZONE_GRACE_TICKS: 180,           // 60 seconds before shrinking starts
ZONE_SHRINK_INTERVAL_TICKS: 45,  // 15 seconds between shrinks
ZONE_MIN_SIZE: 15,               // stop shrinking at 15x15
ZONE_WARNING_TICKS: 6,           // 2-second warning pulse before shrink
```

**Step 2: Add shrinkZone to GameMap**

In `js/map.js`, add:
```js
shrinkZone(currentInset) {
  // Convert border cells to walls at the given inset depth
  const row = currentInset;
  const col = currentInset;
  const maxRow = CONFIG.GRID_ROWS - 1 - currentInset;
  const maxCol = CONFIG.GRID_COLS - 1 - currentInset;
  for (let f = 0; f < 2; f++) {
    for (let c = col; c <= maxCol; c++) {
      this.floors[f][row][c] = CELL.WALL;
      this.floors[f][maxRow][c] = CELL.WALL;
    }
    for (let r = row; r <= maxRow; r++) {
      this.floors[f][r][col] = CELL.WALL;
      this.floors[f][r][maxCol] = CELL.WALL;
    }
  }
  // Remove stairs that are now inside walls
  this.stairs = this.stairs.filter(s =>
    s.col > col && s.col < maxCol && s.row > row && s.row < maxRow
  );
}
```

**Step 3: Integrate zone into game.js**

Add to gameState: `zoneTick: 0`, `zoneInset: 1` (starts at 1 since border walls already exist).

Each tick, increment `zoneTick`. When `zoneTick >= ZONE_GRACE_TICKS`:
- Every `ZONE_SHRINK_INTERVAL_TICKS`, call `gameMap.shrinkZone(zoneInset++)` if inset < `(GRID_COLS - ZONE_MIN_SIZE) / 2`
- Kill any snake whose head is now inside a wall
- Pass safeZone bounds to `itemManager.update()` and `hazardManager.update()`

**Step 4: Draw zone warning in renderer**

Add `drawZoneWarning(zoneInset, ticksUntilShrink)`:
- When `ticksUntilShrink <= ZONE_WARNING_TICKS`, draw the next shrink row/col as pulsing red overlay
- Draw a subtle red border at the current zone edge

**Step 5: Verify in browser**

- First 60 seconds: no shrinking
- After 60s: walls close in every 15 seconds with red warning pulse
- Snakes in the new wall zone die
- Shrinking stops at 15x15
- Items and hazards only spawn in safe zone

**Step 6: Commit**

```bash
git add js/map.js js/config.js js/game.js js/renderer.js
git commit -m "feat: add shrinking safe zone with warning pulse"
```

---

### Task 9: Kill feed and death animation

**Files:**
- Modify: `js/game.js` (emit kill feed entries, track death animations)
- Modify: `js/renderer.js` (draw kill feed, draw death pop effect)
- Modify: `js/config.js` (kill feed constants)

**Step 1: Add config**

```js
KILL_FEED_MAX: 5,
KILL_FEED_DURATION_MS: 3000,
DEATH_ANIM_FRAMES: 8,
```

**Step 2: Add kill feed to game state**

Add `killFeed: []` to gameState. After any kill in `checkCollisions()` and hazard deaths, push:
```js
gameState.killFeed.push({ text: 'You ate Snake 4 (+42)', time: Date.now() });
```

Similarly for event kills: "Snake 7 died in poison", "Energy Storm!", etc.

**Step 3: Add death animation tracking**

When a snake dies, instead of just setting `alive = false`, push to a `deathAnims` array:
```js
gameState.deathAnims.push({
  segments: [...snake.segments],
  color: snake.color,
  frame: 0,
});
```

Each render frame, increment `frame`. When `frame >= DEATH_ANIM_FRAMES`, remove.

**Step 4: Draw kill feed in renderer**

Add `drawKillFeed(feed)`: right-aligned text stack in the top-right corner. Each entry has white text on semi-transparent dark background. Fade out based on age.

**Step 5: Draw death animation**

Add `drawDeathAnim(anim)`: each segment moves outward from center by `frame * 2` pixels, shrinking and fading.

**Step 6: Verify in browser**

- Kill events appear in top-right and fade after 3 seconds
- When a snake dies, segments pop outward briefly before disappearing
- Event announcements appear in the feed

**Step 7: Commit**

```bash
git add js/game.js js/renderer.js js/config.js
git commit -m "feat: add kill feed and death animation"
```

---

## Summary

| Task | Description | New Files | Modified Files |
|------|-------------|-----------|----------------|
| 1 | Fix killedBy bug, floor labels | — | game.js, renderer.js |
| 2 | Grace period, controls hint | — | config.js, game.js, renderer.js |
| 3 | Item system + food pellets | items.js | config.js, game.js, renderer.js |
| 4 | Abilities (dash, shield, bomb) | — | snake.js, config.js, game.js, renderer.js |
| 5 | AI seeks food | — | ai.js, game.js |
| 6 | Poison zones, trap tiles | hazards.js | config.js, game.js, renderer.js, snake.js |
| 7 | Timed events (4 types) | events.js | config.js, game.js, ai.js, renderer.js |
| 8 | Shrinking safe zone | — | map.js, config.js, game.js, renderer.js |
| 9 | Kill feed, death animation | — | config.js, game.js, renderer.js |
