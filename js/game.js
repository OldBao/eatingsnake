// js/game.js
import { CONFIG } from './config.js';
import { Renderer } from './renderer.js';
import { GameMap, CELL } from './map.js';
import { Snake, DIR } from './snake.js';
import { updateAI } from './ai.js';

const canvas = document.getElementById('game');
const renderer = new Renderer(canvas);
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

document.addEventListener('keydown', (e) => {
  switch (e.key) {
    case 'ArrowUp':    case 'w': player.setDirection(DIR.UP); break;
    case 'ArrowDown':  case 's': player.setDirection(DIR.DOWN); break;
    case 'ArrowLeft':  case 'a': player.setDirection(DIR.LEFT); break;
    case 'ArrowRight': case 'd': player.setDirection(DIR.RIGHT); break;
  }
});

const AI_COLORS = ['#ff6b6b','#ffd93d','#6bcb77','#a855f7','#fb923c','#f472b6','#38bdf8','#34d399','#facc15'];
const ALL_DIRS = [DIR.UP, DIR.DOWN, DIR.LEFT, DIR.RIGHT];

function spawnAISnakes() {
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

    let col, row;
    let attempts = 0;
    do {
      col = 2 + Math.floor(Math.random() * (CONFIG.GRID_COLS - 4));
      row = 2 + Math.floor(Math.random() * (CONFIG.GRID_ROWS - 4));
      attempts++;
    } while (
      (!gameMap.isWalkable(floor, col, row) ||
       gameMap.getStairAt(floor, col, row) ||
       occupied.has(`${floor}-${col}-${row}`)) &&
      attempts < 200
    );

    occupied.add(`${floor}-${col}-${row}`);

    const snake = new Snake({
      id: i + 1,
      floor,
      col,
      row,
      direction,
      energy,
      color: AI_COLORS[i],
      isPlayer: false,
      aiType: 'dumb',
    });

    // Mark all segments as occupied
    for (const seg of snake.segments) {
      occupied.add(`${seg.floor}-${seg.col}-${seg.row}`);
    }

    aiSnakes.push(snake);
  }
  return aiSnakes;
}

function checkCollisions(snakes) {
  for (const attacker of snakes) {
    if (!attacker.alive) continue;
    const head = attacker.head;

    for (const target of snakes) {
      if (target === attacker || !target.alive) continue;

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

function checkGameState(player, snakes) {
  if (!player.alive) return 'lost';
  if (player.energy >= CONFIG.ENERGY_TARGET) return 'won';
  return 'playing';
}

const snakes = [player, ...spawnAISnakes()];

let lastTick = 0;
const tickInterval = 1000 / CONFIG.TICK_RATE;

function gameLoop(timestamp) {
  if (timestamp - lastTick >= tickInterval) {
    lastTick = timestamp;
    for (const snake of snakes) {
      if (!snake.isPlayer && snake.alive) {
        updateAI(snake, gameMap, snakes);
      }
      snake.move(gameMap);
    }
    checkCollisions(snakes);
    const state = checkGameState(player, snakes);
    if (state === 'lost') {
      console.log('Game Over!');
    }
    if (state === 'won') {
      console.log('You Win!');
    }
  }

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
