// js/events.js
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
