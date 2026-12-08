import { describe, expect, it } from 'vitest';
import {
  BOARD_DIMS,
  DEFAULT_CONFIG,
  START_LENGTH,
  configKey,
  freeCells,
  newGame,
  sanitizeConfig,
  step,
  swipeDir,
  turn,
  type SnakeState,
} from './snakeRules';

/** A random function that always picks the first free cell, so fruit lands somewhere predictable. */
const first = () => 0;

function game(over: Partial<SnakeState> = {}): SnakeState {
  return { ...newGame(DEFAULT_CONFIG, first), ...over };
}

describe('newGame', () => {
  it('uses the size for the chosen board and starts a three-cell snake heading right', () => {
    const s = newGame({ ...DEFAULT_CONFIG, board: 'small' }, first);
    expect(s.cols).toBe(BOARD_DIMS.small.cols);
    expect(s.rows).toBe(BOARD_DIMS.small.rows);
    expect(s.snake).toHaveLength(START_LENGTH);
    expect(s.snake[0].x).toBeGreaterThan(s.snake[1].x);
    expect(s.dir).toBe('right');
    expect(s.status).toBe('playing');
    expect(s.score).toBe(0);
  });

  it('places exactly the chosen number of fruit on free cells', () => {
    for (const fruit of [1, 3, 5] as const) {
      const s = newGame({ ...DEFAULT_CONFIG, fruit }, Math.random);
      expect(s.fruits).toHaveLength(fruit);
      const all = [...s.snake, ...s.fruits].map((c) => `${c.x},${c.y}`);
      expect(new Set(all).size).toBe(all.length);
    }
  });
});

describe('step', () => {
  it('moves one cell in the current direction and keeps its length', () => {
    const s = game({ fruits: [{ x: 0, y: 0 }] });
    const next = step(s, first);
    expect(next.snake[0]).toEqual({ x: s.snake[0].x + 1, y: s.snake[0].y });
    expect(next.snake).toHaveLength(s.snake.length);
  });

  it('grows by one and scores a point when it eats fruit, then replaces the fruit', () => {
    const head = game().snake[0];
    const s = game({ fruits: [{ x: head.x + 1, y: head.y }] });
    const next = step(s, first);
    expect(next.snake).toHaveLength(s.snake.length + 1);
    expect(next.score).toBe(1);
    expect(next.fruits).toHaveLength(1);
    expect(next.fruits[0]).not.toEqual({ x: head.x + 1, y: head.y });
  });

  it('keeps the fruit count topped up after eating one of several', () => {
    const base = newGame({ ...DEFAULT_CONFIG, fruit: 3 }, first);
    const head = base.snake[0];
    const s = { ...base, fruits: [{ x: head.x + 1, y: head.y }, { x: 0, y: 0 }, { x: 1, y: 0 }] };
    expect(step(s, first).fruits).toHaveLength(3);
  });

  it('ends the game on a wall when walls are solid', () => {
    const s = game({ snake: [{ x: 16, y: 7 }, { x: 15, y: 7 }, { x: 14, y: 7 }] });
    expect(step(s, first).status).toBe('over');
  });

  it('wraps to the other side when walls wrap', () => {
    const s = game({
      walls: 'wrap',
      snake: [{ x: 16, y: 7 }, { x: 15, y: 7 }, { x: 14, y: 7 }],
      fruits: [{ x: 0, y: 0 }],
    });
    const next = step(s, first);
    expect(next.status).toBe('playing');
    expect(next.snake[0]).toEqual({ x: 0, y: 7 });
  });

  it('wraps vertically too', () => {
    const s = game({
      walls: 'wrap',
      dir: 'up',
      snake: [{ x: 5, y: 0 }, { x: 5, y: 1 }, { x: 5, y: 2 }],
      fruits: [{ x: 0, y: 0 }],
    });
    expect(step(s, first).snake[0]).toEqual({ x: 5, y: 14 });
  });

  it('ends the game when the head hits its own body', () => {
    const s = game({
      dir: 'up',
      snake: [
        { x: 5, y: 5 },
        { x: 5, y: 6 },
        { x: 4, y: 6 },
        { x: 4, y: 5 },
        { x: 4, y: 4 },
        { x: 5, y: 4 },
        { x: 6, y: 4 },
      ],
      fruits: [{ x: 0, y: 0 }],
    });
    expect(step(s, first).status).toBe('over');
  });

  it('lets the head move into the cell the tail is leaving', () => {
    // A tight loop: the head moves into the tail's cell, which is empty by the time it arrives.
    const s = game({
      dir: 'left',
      snake: [
        { x: 5, y: 5 },
        { x: 6, y: 5 },
        { x: 6, y: 6 },
        { x: 5, y: 6 },
      ],
      fruits: [{ x: 0, y: 0 }],
    });
    const turned = step(turn(turn(s, 'down'), 'down'), first);
    expect(turned.status).toBe('playing');
  });

  it('does not let the head enter the tail cell when it grows that tick', () => {
    const s = game({
      dir: 'down',
      snake: [
        { x: 5, y: 5 },
        { x: 6, y: 5 },
        { x: 6, y: 6 },
        { x: 5, y: 6 },
      ],
      fruits: [{ x: 5, y: 6 }],
    });
    expect(step(s, first).status).toBe('over');
  });

  it('wins when the snake fills the whole board', () => {
    const base = newGame({ ...DEFAULT_CONFIG, board: 'small' }, first);
    // Fill every cell but one in a snaking path, with the last cell holding the fruit.
    const cells: { x: number; y: number }[] = [];
    for (let y = 0; y < base.rows; y++) {
      const row = Array.from({ length: base.cols }, (_, x) => ({ x, y }));
      cells.push(...(y % 2 === 0 ? row : row.reverse()));
    }
    const fruit = cells[cells.length - 1];
    const snake = cells.slice(0, -1).reverse();
    // Head is at the end of the path, next to the fruit.
    const s: SnakeState = { ...base, snake, dir: 'right', queue: [], fruits: [fruit] };
    const next = step(s, first);
    expect(next.snake).toHaveLength(base.cols * base.rows);
    expect(next.status).toBe('won');
  });

  it('does nothing once the game has ended', () => {
    const s = game({ status: 'over' });
    expect(step(s, first)).toBe(s);
  });
});

describe('turn', () => {
  it('turns on the next step', () => {
    const s = game({ fruits: [{ x: 0, y: 0 }] });
    const next = step(turn(s, 'up'), first);
    expect(next.dir).toBe('up');
    expect(next.snake[0].y).toBe(s.snake[0].y - 1);
  });

  it('ignores a turn straight back and a turn the same way', () => {
    const s = game();
    expect(turn(s, 'left')).toBe(s);
    expect(turn(s, 'right')).toBe(s);
  });

  it('checks a turn against the one already waiting, so two turns in one tick cannot reverse the snake', () => {
    const s = turn(game(), 'up');
    expect(turn(s, 'down')).toBe(s);
    expect(turn(s, 'left').queue).toEqual(['up', 'left']);
  });

  it('keeps only two waiting turns', () => {
    let s = game();
    s = turn(s, 'up');
    s = turn(s, 'left');
    expect(turn(s, 'down')).toBe(s);
  });

  it('ignores turns after the game ends', () => {
    const s = game({ status: 'over' });
    expect(turn(s, 'up')).toBe(s);
  });
});

describe('helpers', () => {
  it('lists the free cells', () => {
    expect(freeCells(2, 2, [{ x: 0, y: 0 }])).toHaveLength(3);
  });

  it('gives each combination of settings its own key', () => {
    const keys = new Set<string>();
    for (const speed of ['slow', 'normal', 'fast'] as const)
      for (const board of ['small', 'regular', 'big'] as const)
        for (const fruit of [1, 3, 5] as const)
          for (const walls of ['solid', 'wrap'] as const) keys.add(configKey({ speed, board, fruit, walls }));
    expect(keys.size).toBe(54);
  });

  it('replaces unknown stored settings with the defaults', () => {
    expect(sanitizeConfig(null)).toEqual(DEFAULT_CONFIG);
    expect(sanitizeConfig({ speed: 'warp', board: 'big', fruit: 4, walls: 'wrap' })).toEqual({
      ...DEFAULT_CONFIG,
      board: 'big',
      walls: 'wrap',
    });
  });

  it('reads a swipe', () => {
    expect(swipeDir(40, 5)).toBe('right');
    expect(swipeDir(-40, 5)).toBe('left');
    expect(swipeDir(5, 40)).toBe('down');
    expect(swipeDir(5, -40)).toBe('up');
    expect(swipeDir(10, 10)).toBeNull();
  });
});
