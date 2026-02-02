// js/map.js
import { CONFIG } from './config.js';

export const CELL = {
  EMPTY: 0,
  WALL: 1,
  STAIR_UP: 2,
  STAIR_DOWN: 3,
};

export class GameMap {
  constructor() {
    this.floors = [
      this.createFloor(),
      this.createFloor(),
    ];
    this.stairs = [];
    this.generateStairs();
  }

  createFloor() {
    const grid = [];
    for (let r = 0; r < CONFIG.GRID_ROWS; r++) {
      const row = [];
      for (let c = 0; c < CONFIG.GRID_COLS; c++) {
        if (r === 0 || r === CONFIG.GRID_ROWS - 1 || c === 0 || c === CONFIG.GRID_COLS - 1) {
          row.push(CELL.WALL);
        } else {
          row.push(CELL.EMPTY);
        }
      }
      grid.push(row);
    }
    return grid;
  }

  generateStairs() {
    const used = new Set();
    for (let i = 0; i < CONFIG.STAIR_COUNT; i++) {
      let col0, row0, col1, row1;
      do {
        col0 = 2 + Math.floor(Math.random() * (CONFIG.GRID_COLS - 4));
        row0 = 2 + Math.floor(Math.random() * (CONFIG.GRID_ROWS - 4));
      } while (used.has(`0-${col0}-${row0}`));
      used.add(`0-${col0}-${row0}`);

      do {
        col1 = 2 + Math.floor(Math.random() * (CONFIG.GRID_COLS - 4));
        row1 = 2 + Math.floor(Math.random() * (CONFIG.GRID_ROWS - 4));
      } while (used.has(`1-${col1}-${row1}`));
      used.add(`1-${col1}-${row1}`);

      this.floors[0][row0][col0] = CELL.STAIR_UP;
      this.floors[1][row1][col1] = CELL.STAIR_DOWN;

      this.stairs.push(
        { floor: 0, col: col0, row: row0, pairId: i, targetFloor: 1, targetCol: col1, targetRow: row1 },
        { floor: 1, col: col1, row: row1, pairId: i, targetFloor: 0, targetCol: col0, targetRow: row0 },
      );
    }
  }

  getCell(floor, col, row) {
    if (floor < 0 || floor > 1 || row < 0 || row >= CONFIG.GRID_ROWS || col < 0 || col >= CONFIG.GRID_COLS) {
      return CELL.WALL;
    }
    return this.floors[floor][row][col];
  }

  getStairAt(floor, col, row) {
    return this.stairs.find(s => s.floor === floor && s.col === col && s.row === row) || null;
  }

  isWalkable(floor, col, row) {
    const cell = this.getCell(floor, col, row);
    return cell !== CELL.WALL;
  }

  shrinkZone(currentInset) {
    const row = currentInset;
    const col = currentInset;
    const maxRow = CONFIG.GRID_ROWS - 1 - currentInset;
    const maxCol = CONFIG.GRID_COLS - 1 - currentInset;
    for (let f = 0; f < 2; f++) {
      for (let c = col; c <= maxCol; c++) {
        this.floors[f][row][c] = CELL.WALL;
        this.floors[f][maxRow][c] = CELL.WALL;
      }
      for (let r = row; r <= maxRow; r++) {
        this.floors[f][r][col] = CELL.WALL;
        this.floors[f][r][maxCol] = CELL.WALL;
      }
    }
    // Remove stairs that are now inside walls
    this.stairs = this.stairs.filter(s =>
      s.col > col && s.col < maxCol && s.row > row && s.row < maxRow
    );
  }
}
