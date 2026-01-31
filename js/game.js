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
