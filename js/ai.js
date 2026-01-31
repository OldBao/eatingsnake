// js/ai.js
import { DIR } from './snake.js';
import { CONFIG } from './config.js';

const ALL_DIRS = [DIR.UP, DIR.DOWN, DIR.LEFT, DIR.RIGHT];

function randomDir() {
  return ALL_DIRS[Math.floor(Math.random() * ALL_DIRS.length)];
}

function isOpposite(d1, d2) {
  return d1.col + d2.col === 0 && d1.row + d2.row === 0;
}

function canMove(snake, dir, gameMap) {
  const head = snake.head;
  const nc = head.col + dir.col;
  const nr = head.row + dir.row;
  return gameMap.isWalkable(head.floor, nc, nr);
}

export function dumbAI(snake, gameMap, _allSnakes) {
  if (Math.random() < 0.2) {
    const dir = randomDir();
    if (!isOpposite(dir, snake.direction) && canMove(snake, dir, gameMap)) {
      snake.setDirection(dir);
      return;
    }
  }
  if (!canMove(snake, snake.direction, gameMap)) {
    const valid = ALL_DIRS.filter(d => !isOpposite(d, snake.direction) && canMove(snake, d, gameMap));
    if (valid.length > 0) {
      snake.setDirection(valid[Math.floor(Math.random() * valid.length)]);
    }
  }
}

export function smartAI(snake, gameMap, allSnakes) {
  // Placeholder — will be implemented in Task 6
  dumbAI(snake, gameMap, allSnakes);
}

export function updateAI(snake, gameMap, allSnakes) {
  if (snake.aiType === 'smart') {
    smartAI(snake, gameMap, allSnakes);
  } else {
    dumbAI(snake, gameMap, allSnakes);
  }
}
