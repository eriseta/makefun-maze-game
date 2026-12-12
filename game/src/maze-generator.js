// Procedural maze generation for Lanterndeep.
//
// A maze is carved on a grid of cells with an iterative recursive-backtracker,
// then "braided" a little (a few dead ends are opened into loops) so the player
// has real route choices. The cell grid is expanded into a tile grid where
// every odd/odd tile is a cell floor and the tiles between cells are either
// carved passages or solid rock. All randomness flows from a seeded RNG so a
// level seed always produces the same cave.

export function makeSeededRng(seed) {
  let state = (seed >>> 0) || 1;
  return function nextRandom() {
    state |= 0;
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function shuffleInPlace(items, rng) {
  for (let i = items.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = items[i];
    items[i] = items[j];
    items[j] = tmp;
  }
  return items;
}

const DIRECTIONS = [
  { dx: 1, dy: 0, wall: "east", opposite: "west" },
  { dx: -1, dy: 0, wall: "west", opposite: "east" },
  { dx: 0, dy: 1, wall: "south", opposite: "north" },
  { dx: 0, dy: -1, wall: "north", opposite: "south" },
];

export function generateMaze(cellWidth, cellHeight, rng, braidAmount) {
  const cells = [];
  for (let y = 0; y < cellHeight; y += 1) {
    const row = [];
    for (let x = 0; x < cellWidth; x += 1) {
      row.push({
        x,
        y,
        visited: false,
        walls: { north: true, south: true, east: true, west: true },
      });
    }
    cells.push(row);
  }

  // Iterative depth-first carving: one long winding cave system.
  const stack = [cells[0][0]];
  cells[0][0].visited = true;
  while (stack.length > 0) {
    const current = stack[stack.length - 1];
    const neighbours = [];
    for (const dir of DIRECTIONS) {
      const nx = current.x + dir.dx;
      const ny = current.y + dir.dy;
      if (nx >= 0 && ny >= 0 && nx < cellWidth && ny < cellHeight) {
        const next = cells[ny][nx];
        if (!next.visited) neighbours.push({ dir, next });
      }
    }
    if (neighbours.length === 0) {
      stack.pop();
      continue;
    }
    const { dir, next } = neighbours[Math.floor(rng() * neighbours.length)];
    current.walls[dir.wall] = false;
    next.walls[dir.opposite] = false;
    next.visited = true;
    stack.push(next);
  }

  // Braiding: knock through a few dead-end walls to create loops. Early
  // levels braid more (forgiving), deep levels braid less (every wrong turn
  // is a real detour that burns lantern oil).
  const deadEnds = [];
  for (const row of cells) {
    for (const cell of row) {
      const wallCount = Object.values(cell.walls).filter(Boolean).length;
      if (wallCount === 3) deadEnds.push(cell);
    }
  }
  shuffleInPlace(deadEnds, rng);
  const braidTarget = Math.floor(deadEnds.length * braidAmount);
  for (let i = 0; i < braidTarget; i += 1) {
    const cell = deadEnds[i];
    const closed = DIRECTIONS.filter((dir) => {
      const nx = cell.x + dir.dx;
      const ny = cell.y + dir.dy;
      return (
        cell.walls[dir.wall] &&
        nx >= 0 &&
        ny >= 0 &&
        nx < cellWidth &&
        ny < cellHeight
      );
    });
    if (closed.length === 0) continue;
    const dir = closed[Math.floor(rng() * closed.length)];
    cell.walls[dir.wall] = false;
    cells[cell.y + dir.dy][cell.x + dir.dx].walls[dir.opposite] = false;
  }

  return cells;
}

// Expand cells into a tile grid: 1 = solid rock, 0 = open floor.
export function cellsToTiles(cells) {
  const cellHeight = cells.length;
  const cellWidth = cells[0].length;
  const tileWidth = cellWidth * 2 + 1;
  const tileHeight = cellHeight * 2 + 1;
  const tiles = [];
  for (let y = 0; y < tileHeight; y += 1) {
    tiles.push(new Array(tileWidth).fill(1));
  }
  for (let cy = 0; cy < cellHeight; cy += 1) {
    for (let cx = 0; cx < cellWidth; cx += 1) {
      const cell = cells[cy][cx];
      const tx = cx * 2 + 1;
      const ty = cy * 2 + 1;
      tiles[ty][tx] = 0;
      if (!cell.walls.east) tiles[ty][tx + 1] = 0;
      if (!cell.walls.south) tiles[ty + 1][tx] = 0;
      if (!cell.walls.west) tiles[ty][tx - 1] = 0;
      if (!cell.walls.north) tiles[ty - 1][tx] = 0;
    }
  }
  return tiles;
}

// Breadth-first distances over open tiles from a start tile.
// `blocked` is an optional Set of "x,y" keys treated as solid (locked gate).
export function bfsDistances(tiles, startX, startY, blocked) {
  const height = tiles.length;
  const width = tiles[0].length;
  const dist = [];
  for (let y = 0; y < height; y += 1) dist.push(new Array(width).fill(-1));
  const queue = [{ x: startX, y: startY }];
  dist[startY][startX] = 0;
  let head = 0;
  while (head < queue.length) {
    const { x, y } = queue[head];
    head += 1;
    for (const dir of DIRECTIONS) {
      const nx = x + dir.dx;
      const ny = y + dir.dy;
      if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
      if (dist[ny][nx] !== -1) continue;
      if (tiles[ny][nx] === 1) continue;
      if (blocked && blocked.has(nx + "," + ny)) continue;
      dist[ny][nx] = dist[y][x] + 1;
      queue.push({ x: nx, y: ny });
    }
  }
  return dist;
}

// Shortest open-tile path from start to goal (inclusive), or null.
export function bfsPath(tiles, startX, startY, goalX, goalY, blocked) {
  const height = tiles.length;
  const width = tiles[0].length;
  const cameFrom = new Map();
  const seen = new Set([startX + "," + startY]);
  const queue = [{ x: startX, y: startY }];
  let head = 0;
  while (head < queue.length) {
    const { x, y } = queue[head];
    head += 1;
    if (x === goalX && y === goalY) break;
    for (const dir of DIRECTIONS) {
      const nx = x + dir.dx;
      const ny = y + dir.dy;
      const key = nx + "," + ny;
      if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
      if (seen.has(key)) continue;
      if (tiles[ny][nx] === 1) continue;
      if (blocked && blocked.has(key)) continue;
      seen.add(key);
      cameFrom.set(key, x + "," + y);
      queue.push({ x: nx, y: ny });
    }
  }
  const goalKey = goalX + "," + goalY;
  if (!seen.has(goalKey)) return null;
  const path = [];
  let cursor = goalKey;
  while (cursor) {
    const [x, y] = cursor.split(",").map(Number);
    path.push({ x, y });
    cursor = cameFrom.get(cursor);
  }
  path.reverse();
  return path;
}

// The open tile farthest (by walking distance) from a start tile. Used to put
// the exit portal at the true end of the cave, not just a far corner.
export function farthestOpenTile(tiles, startX, startY, blocked) {
  const dist = bfsDistances(tiles, startX, startY, blocked);
  let best = { x: startX, y: startY, distance: 0 };
  for (let y = 0; y < tiles.length; y += 1) {
    for (let x = 0; x < tiles[0].length; x += 1) {
      if (dist[y][x] > best.distance && x % 2 === 1 && y % 2 === 1) {
        best = { x, y, distance: dist[y][x] };
      }
    }
  }
  return best;
}

// Dead-end cell tiles (exactly one open neighbour), good hiding spots for
// keys, gems and oil flasks: rewarding detours off the solution path.
export function deadEndTiles(tiles) {
  const ends = [];
  for (let y = 1; y < tiles.length - 1; y += 2) {
    for (let x = 1; x < tiles[0].length - 1; x += 2) {
      if (tiles[y][x] !== 0) continue;
      let open = 0;
      for (const dir of DIRECTIONS) {
        if (tiles[y + dir.dy][x + dir.dx] === 0) open += 1;
      }
      if (open === 1) ends.push({ x, y });
    }
  }
  return ends;
}
