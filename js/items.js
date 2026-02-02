// js/items.js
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
