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
