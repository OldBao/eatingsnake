// js/game.js
import { CONFIG } from './config.js';
import { Renderer } from './renderer.js';
import { GameMap, CELL } from './map.js';
import { Snake, DIR } from './snake.js';
import { updateAI } from './ai.js';
import { setupUI, showEndScreen } from './ui.js';
import { ItemManager } from './items.js';
import { HazardManager } from './hazards.js';
import { EventManager } from './events.js';

const canvas = document.getElementById('game');
const renderer = new Renderer(canvas);

const AI_COLORS = ['#ff6b6b','#ffd93d','#6bcb77','#a855f7','#fb923c','#f472b6','#38bdf8','#34d399','#facc15'];
const ALL_DIRS = [DIR.UP, DIR.DOWN, DIR.LEFT, DIR.RIGHT];

let gameState = {
  phase: 'start', // 'start' | 'playing' | 'paused' | 'won' | 'lost'
  gameMap: null,
  player: null,
  snakes: [],
  killedBy: null,
};

function initGame(smartCount) {
  const gameMap = new GameMap();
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

  const aiSnakes = spawnAISnakes(gameMap, player, smartCount);
  const snakes = [player, ...aiSnakes];

  const itemManager = new ItemManager();
  itemManager.initItems(gameMap, snakes, CONFIG.ITEM_MAX_COUNT);

  const hazardManager = new HazardManager();
  hazardManager.init(gameMap, snakes);

  const eventManager = new EventManager();

  gameState = {
    phase: 'playing',
    gameMap,
    player,
    snakes,
    killedBy: null,
    graceTicks: CONFIG.GRACE_PERIOD_TICKS,
    startTime: Date.now(),
    itemManager,
    hazardManager,
    eventManager,
    zoneTick: 0,
    zoneInset: 1, // starts at 1 since border walls already exist
    killFeed: [],
    deathAnims: [],
  };
}

function spawnAISnakes(gameMap, player, smartCount) {
  const aiSnakes = [];
  const occupied = new Set();

  // Mark player segments as occupied
  for (const seg of player.segments) {
    occupied.add(`${seg.floor}-${seg.col}-${seg.row}`);
  }

  for (let i = 0; i < 9; i++) {
    const floor = i < 5 ? 0 : 1;
    const energy = CONFIG.AI_ENERGY_MIN + Math.floor(Math.random() * (CONFIG.AI_ENERGY_MAX - CONFIG.AI_ENERGY_MIN + 1));
    const direction = ALL_DIRS[Math.floor(Math.random() * ALL_DIRS.length)];

    let col, row, snake;
    let attempts = 0;
    let valid = false;
    do {
      col = 2 + Math.floor(Math.random() * (CONFIG.GRID_COLS - 4));
      row = 2 + Math.floor(Math.random() * (CONFIG.GRID_ROWS - 4));
      attempts++;

      if (!gameMap.isWalkable(floor, col, row) ||
          gameMap.getStairAt(floor, col, row) ||
          occupied.has(`${floor}-${col}-${row}`)) {
        continue;
      }

      // Create tentative snake and verify ALL segments are valid
      snake = new Snake({
        id: i + 1,
        floor,
        col,
        row,
        direction,
        energy,
        color: AI_COLORS[i],
        isPlayer: false,
        aiType: i < smartCount ? 'smart' : 'dumb',
      });

      valid = snake.segments.every(seg =>
        gameMap.isWalkable(seg.floor, seg.col, seg.row) &&
        !gameMap.getStairAt(seg.floor, seg.col, seg.row) &&
        !occupied.has(`${seg.floor}-${seg.col}-${seg.row}`)
      );
    } while (!valid && attempts < 200);

    if (!valid) continue; // skip this snake if no valid position found

    // Mark all segments as occupied
    for (const seg of snake.segments) {
      occupied.add(`${seg.floor}-${seg.col}-${seg.row}`);
    }

    aiSnakes.push(snake);
  }
  return aiSnakes;
}

// Keyboard input
document.addEventListener('keydown', (e) => {
  if (e.key === ' ') {
    if (gameState.phase === 'playing') gameState.phase = 'paused';
    else if (gameState.phase === 'paused') gameState.phase = 'playing';
    return;
  }
  if (gameState.phase !== 'playing') return;
  const { player } = gameState;
  switch (e.key) {
    case 'ArrowUp':    case 'w': player.setDirection(DIR.UP); break;
    case 'ArrowDown':  case 's': player.setDirection(DIR.DOWN); break;
    case 'ArrowLeft':  case 'a': player.setDirection(DIR.LEFT); break;
    case 'ArrowRight': case 'd': player.setDirection(DIR.RIGHT); break;
    case 'Shift': if (player.ability?.type === 'speed') player.activateDash(gameState.gameMap); break;
    case 'q': case 'Q': if (player.ability?.type === 'shield') player.activateShield(); break;
  }
});

function recordDeath(deadSnake, killerName, energyGained) {
  gameState.deathAnims.push({
    segments: deadSnake.segments.map(s => ({ ...s })),
    color: deadSnake.color,
    frame: 0,
  });
  const deadName = deadSnake.isPlayer ? 'You' : `Snake ${deadSnake.id}`;
  const text = energyGained > 0
    ? `${killerName} ate ${deadName} (+${energyGained})`
    : `${deadName} died`;
  gameState.killFeed.push({ text, time: Date.now() });
  if (gameState.killFeed.length > CONFIG.KILL_FEED_MAX) {
    gameState.killFeed.shift();
  }
}

function checkCollisions() {
  const { snakes } = gameState;
  const graceActive = gameState.graceTicks > 0;
  for (const attacker of snakes) {
    if (!attacker.alive) continue;
    const head = attacker.head;

    for (const target of snakes) {
      if (target === attacker || !target.alive) continue;
      if (graceActive && (attacker.isPlayer || target.isPlayer)) continue;
      if (attacker.isPlayer && attacker.shieldActive) continue;
      if (target.isPlayer && target.shieldActive) continue;

      for (const seg of target.segments) {
        if (seg.floor === head.floor && seg.col === head.col && seg.row === head.row) {
          if (attacker.energy > target.energy) {
            const bountyId = gameState.eventManager.getBountyId();
            const bountyBonus = (bountyId != null && target.id === bountyId) ? target.energy : 0;
            const gained = target.energy + bountyBonus;
            attacker.energy += gained;
            if (target.isPlayer) {
              gameState.killedBy = { id: attacker.id, energy: attacker.energy, color: attacker.color };
            }
            target.alive = false;
            const killerName = attacker.isPlayer ? 'You' : `Snake ${attacker.id}`;
            recordDeath(target, killerName, gained);
          } else if (attacker.energy < target.energy) {
            target.energy += attacker.energy;
            if (attacker.isPlayer) {
              gameState.killedBy = { id: target.id, energy: target.energy, color: target.color };
            }
            attacker.alive = false;
            const killerName = target.isPlayer ? 'You' : `Snake ${target.id}`;
            recordDeath(attacker, killerName, attacker.energy);
          } else {
            const isHeadToHead = (seg === target.segments[0]);
            if (isHeadToHead) {
              const prevEnergy = attacker.energy;
              attacker.energy = Math.floor(attacker.energy * 0.5);
              target.energy = Math.floor(target.energy * 0.5);
              if (attacker.energy <= 0) {
                if (attacker.isPlayer) gameState.killedBy = { id: target.id, energy: prevEnergy, color: target.color };
                attacker.alive = false;
                recordDeath(attacker, `Snake ${target.id}`, 0);
              }
              if (target.energy <= 0) {
                if (target.isPlayer) gameState.killedBy = { id: attacker.id, energy: prevEnergy, color: attacker.color };
                target.alive = false;
                recordDeath(target, `Snake ${attacker.id}`, 0);
              }
            }
          }
          break;
        }
      }
    }
  }
}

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

let lastTick = 0;
const tickInterval = 1000 / CONFIG.TICK_RATE;

function gameLoop(timestamp) {
  const { phase, gameMap, player, snakes } = gameState;

  if (phase === 'playing' && timestamp - lastTick >= tickInterval) {
    lastTick = timestamp;
    for (const snake of snakes) {
      if (!snake.isPlayer && snake.alive) {
        updateAI(snake, gameMap, snakes, gameState.itemManager.items, gameState.eventManager.isPredatorFrenzy());
      }
      snake.move(gameMap);
    }
    if (gameState.graceTicks > 0) gameState.graceTicks--;
    checkCollisions();
    for (const snake of snakes) {
      if (snake.alive) snake.tickAbility();
    }
    const collected = gameState.itemManager.checkCollection(gameState.snakes);
    const isStorm = gameState.eventManager.isEnergyStorm();
    for (const { snake, item } of collected) {
      if (item.type === 'food') {
        snake.energy += isStorm ? item.value * 2 : item.value;
      } else if (item.type === 'speed' && snake.isPlayer) {
        snake.ability = { type: 'speed', usesLeft: CONFIG.ABILITY_DASH_MAX_USES, cooldown: 0, duration: CONFIG.ABILITY_DASH_DURATION_TICKS };
      } else if (item.type === 'shield' && snake.isPlayer) {
        snake.ability = { type: 'shield', usesLeft: 1, cooldown: 0, duration: 0 };
      } else if (item.type === 'bomb') {
        for (const s of gameState.snakes) {
          if (s === snake || !s.alive) continue;
          const dist = Math.abs(s.head.col - snake.head.col) + Math.abs(s.head.row - snake.head.row);
          if (s.head.floor === snake.head.floor && dist <= CONFIG.ABILITY_BOMB_RADIUS) {
            s.energy = Math.floor(s.energy * (1 - CONFIG.ABILITY_BOMB_DAMAGE));
            if (s.energy <= 0) s.alive = false;
          }
        }
      }
    }
    // Zone shrinking
    gameState.zoneTick++;
    const maxInset = Math.floor((CONFIG.GRID_COLS - CONFIG.ZONE_MIN_SIZE) / 2);
    if (gameState.zoneTick >= CONFIG.ZONE_GRACE_TICKS && gameState.zoneInset < maxInset) {
      const ticksSinceGrace = gameState.zoneTick - CONFIG.ZONE_GRACE_TICKS;
      if (ticksSinceGrace > 0 && ticksSinceGrace % CONFIG.ZONE_SHRINK_INTERVAL_TICKS === 0) {
        gameState.gameMap.shrinkZone(gameState.zoneInset);
        gameState.zoneInset++;
        // Kill snakes whose head is now in a wall
        for (const s of gameState.snakes) {
          if (!s.alive) continue;
          if (!gameState.gameMap.isWalkable(s.head.floor, s.head.col, s.head.row)) {
            s.alive = false;
            recordDeath(s, 'Zone', 0);
          }
        }
      }
    }
    const safeZone = {
      minCol: gameState.zoneInset,
      maxCol: CONFIG.GRID_COLS - 1 - gameState.zoneInset,
      minRow: gameState.zoneInset,
      maxRow: CONFIG.GRID_ROWS - 1 - gameState.zoneInset,
    };
    gameState.itemManager.update(gameState.gameMap, gameState.snakes, safeZone);
    gameState.hazardManager.update(gameState.gameMap, gameState.snakes, safeZone);
    gameState.eventManager.update(gameState.gameMap, gameState.snakes);
    const state = checkGameState();
    if (state === 'lost') {
      gameState.phase = 'lost';
      const kb = gameState.killedBy;
      showEndScreen('Game Over!', `Eaten by Snake ${kb ? kb.id : '?'} (energy: ${kb ? kb.energy : '?'})`, '#ff6b6b', restartGame);
    }
    if (state === 'won') {
      gameState.phase = 'won';
      showEndScreen('You Win!', `You reached ${CONFIG.ENERGY_TARGET} energy!`, '#6bcb77', restartGame);
    }
  }

  // Always render (except on start screen)
  if (phase !== 'start') {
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
    renderer.drawHazards(gameState.hazardManager.poisonZones, gameState.hazardManager.traps);
    renderer.drawItems(gameState.itemManager.items);
    const graceActive = gameState.graceTicks > 0;
    for (const snake of snakes) {
      if (snake.alive) renderer.drawSnake(snake, player.energy, graceActive);
    }
    renderer.drawHUD(player.energy, snakes.filter(s => s.alive).length, player.ability);
    if (player.shieldActive) renderer.drawShieldEffect(player);
    renderer.drawZoneWarning(gameState.zoneInset, gameState.zoneTick);
    renderer.drawBountyGlow(snakes, gameState.eventManager.getBountyId());
    renderer.drawEventBanner(gameState.eventManager.currentEvent);
    // Death animations
    for (let i = gameState.deathAnims.length - 1; i >= 0; i--) {
      const anim = gameState.deathAnims[i];
      renderer.drawDeathAnim(anim);
      anim.frame++;
      if (anim.frame >= CONFIG.DEATH_ANIM_FRAMES) {
        gameState.deathAnims.splice(i, 1);
      }
    }
    // Kill feed
    const now = Date.now();
    gameState.killFeed = gameState.killFeed.filter(e => now - e.time < CONFIG.KILL_FEED_DURATION_MS);
    renderer.drawKillFeed(gameState.killFeed);
    renderer.drawControlsHint(Date.now() - gameState.startTime);

    if (phase === 'paused') {
      renderer.ctx.fillStyle = 'rgba(0,0,0,0.5)';
      renderer.ctx.fillRect(0, 0, canvas.width, canvas.height);
      renderer.ctx.fillStyle = '#fff';
      renderer.ctx.font = 'bold 40px monospace';
      renderer.ctx.textAlign = 'center';
      renderer.ctx.fillText('PAUSED', canvas.width / 2, canvas.height / 2);
      renderer.ctx.textAlign = 'start';
    }
  }

  requestAnimationFrame(gameLoop);
}

function restartGame() {
  document.getElementById('start-screen').style.display = 'flex';
  gameState.phase = 'start';
}

// Init
setupUI((smartCount) => {
  initGame(smartCount);
  lastTick = 0;
});
requestAnimationFrame(gameLoop);
