// js/hazards.js
import { CONFIG } from './config.js';

export class HazardManager {
  constructor() {
    this.poisonZones = [];  // { floor, col, row, size, ticksLeft }
    this.traps = [];        // { floor, col, row, active, respawnTimer }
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
      this.traps.push({ floor, col, row, active: true, respawnTimer: 0 });
      return;
    }
  }

  update(gameMap, snakes, safeZone) {
    // Tick down poison zones, respawn expired ones
    for (let i = this.poisonZones.length - 1; i >= 0; i--) {
      this.poisonZones[i].ticksLeft--;
      if (this.poisonZones[i].ticksLeft <= 0) {
        this.poisonZones.splice(i, 1);
      }
    }
    while (this.poisonZones.length < CONFIG.POISON_ZONE_COUNT) {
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
      if (!trap.active) {
        trap.respawnTimer--;
        if (trap.respawnTimer <= 0) {
          trap.active = true;
        }
        continue;
      }
      for (const snake of snakes) {
        if (!snake.alive) continue;
        if (snake.head.floor === trap.floor && snake.head.col === trap.col && snake.head.row === trap.row) {
          snake.frozen = CONFIG.TRAP_FREEZE_TICKS;
          trap.active = false;
          trap.respawnTimer = 24; // 3 seconds before respawn
        }
      }
    }
  }
}
