import { describe, expect, it } from 'vitest';
import { hasMove, isFree, newBoard, reshuffle, type Tile } from './mahjongRules';

const tile = (id: number, row: number, col: number, layer: number, face: number): Tile => ({ id, row, col, layer, face });

describe('Mahjong solitaire rules', () => {
  it('deals 144 tiles, four of each face, across three layers', () => {
    const board = newBoard(() => 0.5);
    expect(board).toHaveLength(144);
    expect(new Set(board.map(t => t.id)).size).toBe(144);
    expect([0, 1, 2].map(layer => board.filter(t => t.layer === layer).length)).toEqual([96, 32, 16]);
    for (let face = 0; face < 36; face++) expect(board.filter(t => t.face === face)).toHaveLength(4);
  });

  it('blocks covered tiles and tiles with neighbours on both sides', () => {
    const centre = tile(1, 0, 1, 0, 0);
    const left = tile(2, 0, 0, 0, 1);
    const right = tile(3, 0, 2, 0, 2);
    const above = tile(4, 0, 1, 1, 3);
    expect(isFree(centre, [centre, left, right])).toBe(false);
    expect(isFree(centre, [centre, above])).toBe(false);
    expect(isFree(centre, [centre, left])).toBe(true);
  });

  it('only finds a pair if both matching tiles are free', () => {
    const a = tile(1, 0, 0, 0, 2);
    const b = tile(2, 1, 0, 0, 2);
    const covering = tile(3, 0, 0, 1, 3);
    expect(hasMove([a, b])).toBe(true);
    expect(hasMove([a, b, covering])).toBe(false);
  });

  it('reshuffles remaining faces without changing positions or the face counts', () => {
    const board = newBoard(() => 0.3).slice(0, 20);
    const next = reshuffle(board, () => 0.1);
    expect(next.map(({ id, row, col, layer }) => ({ id, row, col, layer }))).toEqual(board.map(({ id, row, col, layer }) => ({ id, row, col, layer })));
    expect(next.map(t => t.face).sort((a, b) => a - b)).toEqual(board.map(t => t.face).sort((a, b) => a - b));
  });
});
