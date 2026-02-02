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
    this.aiType = aiType;
    this.alive = true;
    this.direction = direction;
    this.nextDirection = direction;
    this.ability = null;       // { type: 'speed'|'shield', usesLeft, cooldown, duration }
    this.shieldActive = false;
    this.frozen = 0;           // ticks remaining frozen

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
    if (dir.col + this.direction.col === 0 && dir.row + this.direction.row === 0) return;
    this.nextDirection = dir;
  }

  move(gameMap) {
    if (!this.alive) return;
    if (this.frozen > 0) return;

    this.direction = this.nextDirection;
    const head = this.head;
    let newFloor = head.floor;
    let newCol = head.col + this.direction.col;
    let newRow = head.row + this.direction.row;

    const stair = gameMap.getStairAt(newFloor, newCol, newRow);
    if (stair) {
      const goingDown = stair.targetFloor < stair.floor;
      if (goingDown) {
        this.energy = Math.floor(this.energy * (1 - CONFIG.DOWNSTAIRS_PENALTY));
      }
      newFloor = stair.targetFloor;
      newCol = stair.targetCol;
      newRow = stair.targetRow;
    }

    if (!gameMap.isWalkable(newFloor, newCol, newRow)) {
      this.alive = false;
      return;
    }

    // Self-collision: check if new head hits own body
    // (excluding tail segment that will be removed this tick)
    const targetLen = this.calcSegmentCount();
    const bodyToCheck = this.segments.slice(0, Math.min(this.segments.length, targetLen) - 1);
    if (bodyToCheck.some(s => s.floor === newFloor && s.col === newCol && s.row === newRow)) {
      this.alive = false;
      return;
    }

    this.segments.unshift({ floor: newFloor, col: newCol, row: newRow });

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

  activateDash(gameMap) {
    if (!this.ability || this.ability.type !== 'speed') return false;
    if (this.ability.cooldown > 0 || this.ability.usesLeft <= 0) return false;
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
}
