import { describe, expect, it } from 'vitest';
import {
  BOARD_DIMS,
  CHEESE_EVERY,
  CHEESE_MOVES,
  CHEESE_POINTS,
  MODES,
  PEACEFUL_GOAL,
  type Mode,
  POISON_COUNT,
  POISON_SHRINK,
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
          for (const walls of ['solid', 'wrap'] as const) for (const mode of MODES) keys.add(configKey({ speed, board, fruit, walls, mode }));
    expect(keys.size).toBe(54 * MODES.length);
  });

  it('keeps the old key for classic, so earlier best scores still count', () => {
    expect(configKey(DEFAULT_CONFIG)).toBe('solid-regular-normal-1');
    expect(configKey({ ...DEFAULT_CONFIG, mode: 'portal' })).toBe('solid-regular-normal-1-portal');
  });

  it('replaces unknown stored settings with the defaults', () => {
    expect(sanitizeConfig(null)).toEqual(DEFAULT_CONFIG);
    expect(sanitizeConfig({ speed: 'warp', board: 'big', fruit: 4, walls: 'wrap', mode: 'lava' })).toEqual({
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

/** A snake that runs along row 3 from x = 4 down to x = 2, heading right, with nothing else on the board. */
const row3 = [
  { x: 4, y: 3 },
  { x: 3, y: 3 },
  { x: 2, y: 3 },
];
const far = { x: 15, y: 13 };
const modeGame = (mode: Mode, over: Partial<SnakeState> = {}): SnakeState => ({
  ...newGame({ ...DEFAULT_CONFIG, mode }, first),
  snake: row3,
  dir: 'right',
  queue: [],
  fruits: [far],
  poison: [],
  cheese: null,
  portals: null,
  rocks: [],
  mirror: null,
  ticks: 0,
  growing: 0,
  fruitEaten: 0,
  ...over,
});

describe('classic mode', () => {
  it('has no portals, poison or cheese', () => {
    const s = newGame(DEFAULT_CONFIG, first);
    expect(s.portals).toBeNull();
    expect(s.poison).toEqual([]);
    expect(s.cheese).toBeNull();
  });
});

describe('portal mode', () => {
  it('starts with two portals that are apart, off the snake and off its row, and away from the fruit', () => {
    for (let i = 0; i < 30; i++) {
      const s = newGame({ ...DEFAULT_CONFIG, mode: 'portal' });
      const [a, b] = s.portals!;
      expect(Math.abs(a.x - b.x) + Math.abs(a.y - b.y)).toBeGreaterThanOrEqual(4);
      const startRow = s.snake[0].y;
      expect(a.y).not.toBe(startRow);
      expect(b.y).not.toBe(startRow);
      const cells = [...s.snake, ...s.fruits, a, b].map((c) => `${c.x},${c.y}`);
      expect(new Set(cells).size).toBe(cells.length);
    }
  });

  it('comes out of the other portal, heading the same way', () => {
    const s = step(modeGame('portal', { portals: [{ x: 5, y: 3 }, { x: 10, y: 8 }] }));
    expect(s.snake[0]).toEqual({ x: 10, y: 8 });
    expect(s.dir).toBe('right');
    expect(s.status).toBe('playing');
    expect(s.snake).toHaveLength(3);
  });

  it('works in both directions', () => {
    const s = step(modeGame('portal', { portals: [{ x: 10, y: 8 }, { x: 5, y: 3 }] }));
    expect(s.snake[0]).toEqual({ x: 10, y: 8 });
  });

  it('ends the game if the snake comes out onto its own body', () => {
    const s = step(
      modeGame('portal', {
        portals: [{ x: 5, y: 3 }, { x: 3, y: 3 }],
      }),
    );
    expect(s.status).toBe('over');
  });

  it('never puts new fruit on a portal', () => {
    const portals: [{ x: number; y: number }, { x: number; y: number }] = [{ x: 0, y: 0 }, { x: 9, y: 8 }];
    const s = step(modeGame('portal', { portals, fruits: [{ x: 5, y: 3 }] }), first);
    expect(s.fruits).toHaveLength(1);
    expect(s.fruits[0]).not.toEqual(portals[0]);
    expect(s.fruits[0]).not.toEqual(portals[1]);
  });
});

describe('poison mode', () => {
  it('starts with the poison apples apart from the snake and the fruit', () => {
    const s = newGame({ ...DEFAULT_CONFIG, mode: 'poison' });
    expect(s.poison).toHaveLength(POISON_COUNT);
    const cells = [...s.snake, ...s.fruits, ...s.poison].map((c) => `${c.x},${c.y}`);
    expect(new Set(cells).size).toBe(cells.length);
  });

  const long = [
    { x: 6, y: 3 },
    { x: 5, y: 3 },
    { x: 4, y: 3 },
    { x: 3, y: 3 },
    { x: 2, y: 3 },
  ];

  it('shortens the snake and gives no points', () => {
    const s = step(modeGame('poison', { snake: long, poison: [{ x: 7, y: 3 }, { x: 12, y: 12 }] }), first);
    expect(s.snake).toHaveLength(long.length - POISON_SHRINK);
    expect(s.snake[0]).toEqual({ x: 7, y: 3 });
    expect(s.score).toBe(0);
    expect(s.status).toBe('playing');
  });

  it('puts the eaten apple back somewhere else', () => {
    const s = step(modeGame('poison', { snake: long, poison: [{ x: 7, y: 3 }, { x: 12, y: 12 }] }), first);
    expect(s.poison).toHaveLength(POISON_COUNT);
    expect(s.poison.some((p) => p.x === 7 && p.y === 3)).toBe(false);
  });

  it('ends the game when the snake is too short to lose the segments', () => {
    const short = [{ x: 4, y: 3 }, { x: 3, y: 3 }];
    const s = step(modeGame('poison', { snake: short, poison: [{ x: 5, y: 3 }, { x: 12, y: 12 }] }));
    expect(s.status).toBe('over');
  });

  it('still lets fruit grow the snake', () => {
    const s = step(modeGame('poison', { poison: [{ x: 12, y: 12 }, { x: 13, y: 12 }], fruits: [{ x: 5, y: 3 }] }), first);
    expect(s.snake).toHaveLength(4);
    expect(s.score).toBe(1);
  });
});

describe('cheese mode', () => {
  it('brings the cheese out after every few fruit, and only one at a time', () => {
    let s = modeGame('cheese', { fruits: [{ x: 5, y: 3 }], fruitEaten: CHEESE_EVERY - 1 });
    s = step(s, first);
    expect(s.cheese).not.toBeNull();
    expect(s.cheese!.moves).toBe(CHEESE_MOVES);
    const cheese = s.cheese!.cell;
    // Eating another fruit while the cheese is out does not bring a second one.
    s = { ...s, fruits: [{ x: s.snake[0].x + 1, y: s.snake[0].y }], fruitEaten: CHEESE_EVERY * 2 - 1 };
    s = step(s, first);
    expect(s.cheese!.cell).toEqual(cheese);
  });

  it('does not bring the cheese out before then', () => {
    const s = step(modeGame('cheese', { fruits: [{ x: 5, y: 3 }], fruitEaten: 0 }), first);
    expect(s.cheese).toBeNull();
  });

  it('is worth extra points and grows the snake by that many segments over the next moves', () => {
    let s = modeGame('cheese', { cheese: { cell: { x: 5, y: 3 }, moves: 10 } });
    s = step(s, first);
    expect(s.score).toBe(CHEESE_POINTS);
    expect(s.cheese).toBeNull();
    expect(s.snake).toHaveLength(4);
    s = step(s, first);
    s = step(s, first);
    expect(s.snake).toHaveLength(3 + CHEESE_POINTS);
    s = step(s, first);
    expect(s.snake).toHaveLength(3 + CHEESE_POINTS);
  });

  it('goes away when its moves run out', () => {
    let s = modeGame('cheese', { cheese: { cell: far, moves: 2 } });
    s = step(s, first);
    expect(s.cheese).not.toBeNull();
    s = step(s, first);
    expect(s.cheese).toBeNull();
  });
});

describe('twin mode', () => {
  it('swaps the head and the tail when it eats, so the snake sets off the other way', () => {
    const s = step(modeGame('twin', { fruits: [{ x: 5, y: 3 }] }), first);
    expect(s.snake).toHaveLength(4);
    expect(s.snake[0]).toEqual({ x: 2, y: 3 });
    expect(s.dir).toBe('left');
    expect(s.queue).toEqual([]);
    expect(s.score).toBe(1);
    expect(s.status).toBe('playing');
  });

  it('does nothing special when it does not eat', () => {
    const s = step(modeGame('twin'), first);
    expect(s.snake[0]).toEqual({ x: 5, y: 3 });
    expect(s.dir).toBe('right');
  });
});

describe('winged mode', () => {
  it('hops each fruit to a cell next door every few moves, and not in between', () => {
    const start = modeGame('winged', { fruits: [{ x: 10, y: 8 }], ticks: 0 });
    const one = step(start, first);
    expect(one.fruits[0]).toEqual({ x: 10, y: 8 });
    const hop = step(modeGame('winged', { fruits: [{ x: 10, y: 8 }], ticks: 2 }), first);
    const f = hop.fruits[0];
    expect(Math.abs(f.x - 10) + Math.abs(f.y - 8)).toBe(1);
  });

  it('never hops onto the snake or off the board', () => {
    for (let i = 0; i < 40; i++) {
      const s = step(modeGame('winged', { fruits: [{ x: 16, y: 14 }], ticks: 2 }));
      const f = s.fruits[0];
      expect(f.x).toBeLessThan(17);
      expect(f.y).toBeLessThan(15);
      expect(s.snake.some((c) => c.x === f.x && c.y === f.y)).toBe(false);
    }
  });
});

describe('yin yang mode', () => {
  it('starts a second snake at the other edge', () => {
    const s = newGame({ ...DEFAULT_CONFIG, mode: 'yinyang' }, first);
    expect(s.mirror).toHaveLength(START_LENGTH);
    const cells = [...s.snake, ...s.mirror!, ...s.fruits].map((c) => c.x + "," + c.y);
    expect(new Set(cells).size).toBe(cells.length);
  });

  it('moves the other snake the opposite way', () => {
    const mirror = [{ x: 10, y: 8 }, { x: 11, y: 8 }, { x: 12, y: 8 }];
    const s = step(modeGame('yinyang', { mirror }), first);
    expect(s.mirror![0]).toEqual({ x: 9, y: 8 });
  });

  it('keeps the other snake in place when it would leave the board', () => {
    const mirror = [{ x: 0, y: 8 }, { x: 1, y: 8 }, { x: 2, y: 8 }];
    const s = step(modeGame('yinyang', { mirror }), first);
    expect(s.mirror).toEqual(mirror);
    expect(s.status).toBe('playing');
  });

  it('ends the game if you run into the other snake', () => {
    const mirror = [{ x: 9, y: 9 }, { x: 5, y: 3 }, { x: 5, y: 4 }];
    expect(step(modeGame('yinyang', { mirror })).status).toBe('over');
  });

  it('ends the game if the other snake runs into you', () => {
    const mirror = [{ x: 7, y: 3 }, { x: 8, y: 3 }, { x: 9, y: 3 }];
    const s = modeGame('yinyang', { mirror, snake: [{ x: 5, y: 3 }, { x: 6, y: 3 }, { x: 7, y: 2 }], dir: 'right' });
    expect(step(s).status).toBe('over');
  });
});

describe('peaceful mode', () => {
  it('always wraps round the edges, whatever the wall setting says', () => {
    expect(newGame({ ...DEFAULT_CONFIG, walls: 'solid', mode: 'peaceful' }, first).walls).toBe('wrap');
    const s = modeGame('peaceful', { walls: 'wrap', snake: [{ x: 16, y: 3 }, { x: 15, y: 3 }, { x: 14, y: 3 }] });
    expect(step(s, first).snake[0]).toEqual({ x: 0, y: 3 });
  });

  it('lets the snake pass through itself', () => {
    const coil = [
      { x: 4, y: 3 },
      { x: 4, y: 4 },
      { x: 5, y: 4 },
      { x: 6, y: 4 },
      { x: 6, y: 3 },
      { x: 5, y: 3 },
      { x: 5, y: 2 },
    ];
    expect(step(modeGame('peaceful', { snake: coil })).status).toBe('playing');
    expect(step(modeGame('classic', { snake: coil })).status).toBe('over');
  });

  it('is won by eating enough fruit', () => {
    const s = step(modeGame('peaceful', { score: PEACEFUL_GOAL - 1, fruits: [{ x: 5, y: 3 }] }), first);
    expect(s.status).toBe('won');
  });
});

describe('statue mode', () => {
  it('leaves a stone where the tail was instead of growing', () => {
    const s = step(modeGame('statue', { fruits: [{ x: 5, y: 3 }] }), first);
    expect(s.snake).toHaveLength(3);
    expect(s.rocks).toEqual([{ x: 2, y: 3 }]);
    expect(s.score).toBe(1);
  });

  it('ends the game on a stone', () => {
    expect(step(modeGame('statue', { rocks: [{ x: 5, y: 3 }] })).status).toBe('over');
  });

  it('never puts fruit on a stone', () => {
    const s = step(modeGame('statue', { rocks: [{ x: 0, y: 0 }], fruits: [{ x: 5, y: 3 }] }), first);
    expect(s.fruits[0]).not.toEqual({ x: 0, y: 0 });
  });
});

describe('cactus mode', () => {
  it('grows a cactus for each fruit eaten, and ends the game on one', () => {
    const s = step(modeGame('cactus', { fruits: [{ x: 5, y: 3 }] }), first);
    expect(s.rocks).toHaveLength(1);
    expect(step(modeGame('cactus', { rocks: [{ x: 5, y: 3 }] })).status).toBe('over');
  });

  it('never plants a cactus right in front of the snake', () => {
    const s = modeGame('cactus', {
      walls: 'wrap',
      snake: [{ x: 14, y: 0 }, { x: 13, y: 0 }, { x: 12, y: 0 }],
      fruits: [{ x: 15, y: 0 }],
    });
    const next = step(s, first);
    expect(next.rocks).toHaveLength(1);
    expect(next.rocks[0]).not.toEqual({ x: 16, y: 0 });
    expect(next.rocks[0]).not.toEqual({ x: 0, y: 0 });
  });
});
