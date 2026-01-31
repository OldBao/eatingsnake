// js/game.js
import { CONFIG } from './config.js';
import { Renderer } from './renderer.js';
import { GameMap, CELL } from './map.js';
import { Snake, DIR } from './snake.js';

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

const snakes = [player];

let lastTick = 0;
const tickInterval = 1000 / CONFIG.TICK_RATE;

function gameLoop(timestamp) {
  if (timestamp - lastTick >= tickInterval) {
    lastTick = timestamp;
    for (const snake of snakes) {
      snake.move(gameMap);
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
