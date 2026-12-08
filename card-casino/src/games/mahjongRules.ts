export type Tile = { id: number; row: number; col: number; layer: number; face: number };

export function shuffled<T>(items: readonly T[], random = Math.random): T[] {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

/** 144 tiles: 96 at the base, 32 on the second layer, and 16 on the third. */
export function newBoard(random = Math.random): Tile[] {
  const positions: Omit<Tile, 'face'>[] = [];
  for (let row = 0; row < 8; row++) for (let col = 0; col < 12; col++)
    positions.push({ id: positions.length, row, col, layer: 0 });
  for (let row = 2; row < 6; row++) for (let col = 2; col < 10; col++)
    positions.push({ id: positions.length, row, col, layer: 1 });
  for (let row = 3; row < 5; row++) for (let col = 2; col < 10; col++)
    positions.push({ id: positions.length, row, col, layer: 2 });
  const faces = shuffled(Array.from({ length: 144 }, (_, i) => Math.floor(i / 4)), random);
  return positions.map((position, i) => ({ ...position, face: faces[i] }));
}

export function isFree(tile: Tile, tiles: readonly Tile[]): boolean {
  const above = tiles.some(other => other.row === tile.row && other.col === tile.col && other.layer > tile.layer);
  const left = tiles.some(other => other.row === tile.row && other.col === tile.col - 1 && other.layer === tile.layer);
  const right = tiles.some(other => other.row === tile.row && other.col === tile.col + 1 && other.layer === tile.layer);
  return !above && (!left || !right);
}

export function hasMove(tiles: readonly Tile[]): boolean {
  const seen = new Set<number>();
  for (const tile of tiles) if (isFree(tile, tiles)) {
    if (seen.has(tile.face)) return true;
    seen.add(tile.face);
  }
  return false;
}

export function reshuffle(tiles: readonly Tile[], random = Math.random): Tile[] {
  const faces = shuffled(tiles.map(tile => tile.face), random);
  return tiles.map((tile, i) => ({ ...tile, face: faces[i] }));
}
