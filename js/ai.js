// js/ai.js
import { DIR } from './snake.js';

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

function bfs(startFloor, startCol, startRow, targetFloor, targetCol, targetRow, gameMap) {
  const key = (f, c, r) => `${f}-${c}-${r}`;
  const queue = [{ floor: startFloor, col: startCol, row: startRow, firstDir: null }];
  const visited = new Set([key(startFloor, startCol, startRow)]);

  while (queue.length > 0) {
    const cur = queue.shift();
    if (cur.floor === targetFloor && cur.col === targetCol && cur.row === targetRow) {
      return cur.firstDir;
    }

    for (const dir of ALL_DIRS) {
      let nf = cur.floor, nc = cur.col + dir.col, nr = cur.row + dir.row;
      const stair = gameMap.getStairAt(cur.floor, nc, nr);
      if (stair) {
        nf = stair.targetFloor;
        nc = stair.targetCol;
        nr = stair.targetRow;
      }
      if (!gameMap.isWalkable(nf, nc, nr)) continue;
      const k = key(nf, nc, nr);
      if (visited.has(k)) continue;
      visited.add(k);
      queue.push({ floor: nf, col: nc, row: nr, firstDir: cur.firstDir || dir });
    }
  }
  return null;
}

export function smartAI(snake, gameMap, allSnakes, items) {
  const head = snake.head;
  const alive = allSnakes.filter(s => s !== snake && s.alive);

  const prey = alive.filter(s => s.energy < snake.energy);
  const threats = alive.filter(s => s.energy > snake.energy);

  // If a threat is within 5 cells (Manhattan), flee
  for (const t of threats) {
    const th = t.head;
    if (th.floor === head.floor) {
      const dist = Math.abs(th.col - head.col) + Math.abs(th.row - head.row);
      if (dist < 5) {
        const dx = head.col - th.col;
        const dy = head.row - th.row;
        const fleeDir = Math.abs(dx) > Math.abs(dy)
          ? (dx > 0 ? DIR.RIGHT : DIR.LEFT)
          : (dy > 0 ? DIR.DOWN : DIR.UP);
        if (!isOpposite(fleeDir, snake.direction) && canMove(snake, fleeDir, gameMap)) {
          snake.setDirection(fleeDir);
          return;
        }
      }
    }
  }

  // Hunt closest prey using BFS
  if (prey.length > 0) {
    prey.sort((a, b) => {
      const da = Math.abs(a.head.col - head.col) + Math.abs(a.head.row - head.row) + (a.head.floor !== head.floor ? 30 : 0);
      const db = Math.abs(b.head.col - head.col) + Math.abs(b.head.row - head.row) + (b.head.floor !== head.floor ? 30 : 0);
      return da - db;
    });
    const target = prey[0].head;
    const dir = bfs(head.floor, head.col, head.row, target.floor, target.col, target.row, gameMap);
    if (dir && !isOpposite(dir, snake.direction)) {
      snake.setDirection(dir);
      return;
    }
  }

  // Seek nearest food item if no prey nearby
  if (items && items.length > 0) {
    const foods = items.filter(it => it.type === 'food');
    if (foods.length > 0) {
      foods.sort((a, b) => {
        const da = Math.abs(a.col - head.col) + Math.abs(a.row - head.row) + (a.floor !== head.floor ? 30 : 0);
        const db = Math.abs(b.col - head.col) + Math.abs(b.row - head.row) + (b.floor !== head.floor ? 30 : 0);
        return da - db;
      });
      const target = foods[0];
      const dir = bfs(head.floor, head.col, head.row, target.floor, target.col, target.row, gameMap);
      if (dir && !isOpposite(dir, snake.direction)) {
        snake.setDirection(dir);
        return;
      }
    }
  }

  // Fallback to dumb behavior
  dumbAI(snake, gameMap, allSnakes);
}

export function updateAI(snake, gameMap, allSnakes, items, frenzy) {
  if (snake.aiType === 'smart' || frenzy) {
    smartAI(snake, gameMap, allSnakes, items);
  } else {
    dumbAI(snake, gameMap, allSnakes);
  }
}
