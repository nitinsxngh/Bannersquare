import type { Advertisement } from './ads';

type Tile = { column: number; row: number; columns: number; rows: number; role?: 'top' | 'second' | 'third' };
export type BoardPlacement = { ad: Advertisement; x: number; y: number; width: number; height: number; pixelSize: number; role?: Tile['role'] };
type GridChoice = { columns: number; rows: number; cells: number; score: number };

function cellDemand(count: number) {
  if (count <= 0) return 0;
  if (count <= 2) return count;
  // The top three get 3x3, 2x2, and 2x2 tiles. Ranks 4–7 get 2x1 tiles.
  if (count === 3) return 21;
  return 17 + Math.min(4, Math.max(0, count - 3)) * 2 + Math.max(0, count - 7);
}

function chooseGrid(width: number, height: number, demand: number): GridChoice {
  if (demand < 3) return width >= height
    ? { columns: demand, rows: 1, cells: demand, score: 0 }
    : { columns: 1, rows: demand, cells: demand, score: 0 };
  const targetAspect = width / height;
  let best: GridChoice | undefined;
  for (let columns = 3; columns <= 18; columns++) {
    for (let rows = 3; rows <= 18; rows++) {
      const cells = columns * rows;
      if (cells < demand || cells > demand + 5) continue;
      if (demand >= 17 && Math.max(columns, rows) < 7) continue;
      const cellAspect = targetAspect * rows / columns;
      const aspectError = Math.abs(Math.log(cellAspect));
      const capacityPenalty = (cells - demand) * 0.06;
      const sizePenalty = Math.abs(columns - 9) * 0.001;
      const score = aspectError + capacityPenalty + sizePenalty;
      if (!best || score < best.score) best = { columns, rows, cells, score };
    }
  }
  return best ?? { columns: Math.max(3, Math.ceil(Math.sqrt(demand * targetAspect))), rows: Math.max(3, Math.ceil(demand / Math.max(3, Math.ceil(Math.sqrt(demand * targetAspect))))), cells: demand, score: 0 };
}

function isFree(occupied: boolean[][], column: number, row: number, columns: number, rows: number) {
  for (let y = row; y < row + rows; y++) {
    for (let x = column; x < column + columns; x++) if (occupied[y]?.[x] !== false) return false;
  }
  return true;
}

function occupy(occupied: boolean[][], tile: Pick<Tile, 'column' | 'row' | 'columns' | 'rows'>) {
  for (let y = tile.row; y < tile.row + tile.rows; y++) {
    for (let x = tile.column; x < tile.column + tile.columns; x++) occupied[y][x] = true;
  }
}

function findFreeRegion(occupied: boolean[][], columns: number, rows: number, tileColumns: number, tileRows: number, preferred?: { column: number; row: number }) {
  const candidates: Array<{ column: number; row: number; distance: number }> = [];
  for (let row = 0; row <= rows - tileRows; row++) {
    for (let column = 0; column <= columns - tileColumns; column++) {
      if (!isFree(occupied, column, row, tileColumns, tileRows)) continue;
      const centerColumn = column + tileColumns / 2;
      const centerRow = row + tileRows / 2;
      const distance = preferred ? Math.abs(centerColumn - preferred.column) + Math.abs(centerRow - preferred.row) : row * 0.001 + column * 0.0001;
      candidates.push({ column, row, distance });
    }
  }
  candidates.sort((a, b) => a.distance - b.distance || a.row - b.row || a.column - b.column);
  return candidates[0];
}

export function createBoardLayout(width: number, height: number, ads: Advertisement[]): BoardPlacement[] {
  // ResizeObserver can report a zero-sized board while a page is entering the
  // viewport (notably during browser restore and responsive emulation). Avoid
  // feeding NaN aspect ratios into the packing pass, which would drop every
  // placement and leave the board looking empty.
  const safeWidth = Number.isFinite(width) && width > 0 ? width : 1600;
  const safeHeight = Number.isFinite(height) && height > 0 ? height : 900;
  const rankedAds = [...ads]
    .sort((a, b) => b.voteCount - a.voteCount || a.launchRank - b.launchRank || a.id.localeCompare(b.id))
    .slice(0, 30);
  if (!rankedAds.length) return [];

  const demand = cellDemand(rankedAds.length);
  const grid = chooseGrid(safeWidth, safeHeight, demand);
  const occupied = Array.from({ length: grid.rows }, () => Array<boolean>(grid.columns).fill(false));
  const tiles: Tile[] = [];
  const center = { column: grid.columns / 2, row: grid.rows / 2 };

  if (rankedAds.length <= 2) {
    const tileColumns = rankedAds.length === 1 ? grid.columns : grid.columns >= grid.rows ? Math.floor(grid.columns / 2) : grid.columns;
    const tileRows = rankedAds.length === 1 ? grid.rows : grid.columns >= grid.rows ? grid.rows : Math.floor(grid.rows / 2);
    for (let index = 0; index < rankedAds.length; index++) {
      const tile = { column: index === 0 ? 0 : tileColumns, row: index === 0 ? 0 : tileRows, columns: tileColumns, rows: tileRows, role: index === 0 ? 'top' as const : 'second' as const };
      tiles.push(tile);
    }
  }

  if (rankedAds.length === 3 && grid.columns >= grid.rows && grid.columns >= 7 && grid.rows >= 3) {
    const hero = { column: Math.floor((grid.columns - 3) / 2), row: 0, columns: 3, rows: grid.rows, role: 'top' as const };
    const second = { column: 0, row: 0, columns: 2, rows: grid.rows, role: 'second' as const };
    const third = { column: grid.columns - 2, row: 0, columns: 2, rows: grid.rows, role: 'third' as const };
    occupy(occupied, hero); occupy(occupied, second); occupy(occupied, third);
    tiles.push(hero, second, third);
  } else if (rankedAds.length === 3 && grid.rows > grid.columns && grid.rows >= 7 && grid.columns >= 3) {
    const hero = { column: 0, row: Math.floor((grid.rows - 3) / 2), columns: grid.columns, rows: 3, role: 'top' as const };
    const second = { column: 0, row: 0, columns: grid.columns, rows: 2, role: 'second' as const };
    const third = { column: 0, row: grid.rows - 2, columns: grid.columns, rows: 2, role: 'third' as const };
    occupy(occupied, hero); occupy(occupied, second); occupy(occupied, third);
    tiles.push(hero, second, third);
  } else if (rankedAds.length >= 3 && grid.columns >= grid.rows && grid.columns >= 7 && grid.rows >= 3) {
    const hero = { column: Math.floor((grid.columns - 3) / 2), row: Math.floor((grid.rows - 3) / 2), columns: 3, rows: 3, role: 'top' as const };
    occupy(occupied, hero);
    tiles.push(hero);
    const second = { column: hero.column - 2, row: hero.row, columns: 2, rows: 2, role: 'second' as const };
    const third = { column: hero.column + 3, row: hero.row, columns: 2, rows: 2, role: 'third' as const };
    if (isFree(occupied, second.column, second.row, second.columns, second.rows) && isFree(occupied, third.column, third.row, third.columns, third.rows)) {
      occupy(occupied, second); occupy(occupied, third); tiles.push(second, third);
    }
  } else if (rankedAds.length >= 3 && grid.rows >= 7 && grid.columns >= 5) {
    const hero = { column: Math.floor((grid.columns - 3) / 2), row: Math.floor((grid.rows - 3) / 2), columns: 3, rows: 3, role: 'top' as const };
    occupy(occupied, hero);
    tiles.push(hero);
    const second = { column: hero.column, row: hero.row - 2, columns: 2, rows: 2, role: 'second' as const };
    const third = { column: hero.column + 1, row: hero.row + 3, columns: 2, rows: 2, role: 'third' as const };
    if (isFree(occupied, second.column, second.row, second.columns, second.rows) && isFree(occupied, third.column, third.row, third.columns, third.rows)) {
      occupy(occupied, second); occupy(occupied, third); tiles.push(second, third);
    }
  }

  let extraCells = grid.cells - demand;
  for (let index = tiles.length; index < rankedAds.length; index++) {
    let columns = index < 7 && rankedAds.length >= 4 ? 2 : 1;
    let rows = 1;
    if (index === 3 && columns === 2 && extraCells >= 2) { rows = 2; extraCells -= 2; }
    if (index >= 7 && extraCells >= 3) { columns = 2; rows = 2; extraCells -= 3; }
    else if (index >= 7 && extraCells >= 1) { columns = 2; rows = 1; extraCells -= 1; }
    let region = findFreeRegion(occupied, grid.columns, grid.rows, columns, rows, center);
    if (!region && columns > 1) { columns = 1; region = findFreeRegion(occupied, grid.columns, grid.rows, 1, 1, center); }
    if (!region) continue;
    const role = index === 0 ? 'top' : index === 1 ? 'second' : index === 2 ? 'third' : undefined;
    const tile = { ...region, columns, rows, ...(role ? { role } : {}) } as Tile;
    occupy(occupied, tile);
    tiles.push(tile);
  }

  return tiles.slice(0, rankedAds.length).map((tile, index) => {
    const tileWidth = tile.columns * safeWidth / grid.columns;
    const tileHeight = tile.rows * safeHeight / grid.rows;
    return {
      ad: rankedAds[index],
      x: tile.column * safeWidth / grid.columns,
      y: tile.row * safeHeight / grid.rows,
      width: tileWidth,
      height: tileHeight,
      pixelSize: Math.min(tileWidth, tileHeight),
      role: tile.role,
    };
  });
}
