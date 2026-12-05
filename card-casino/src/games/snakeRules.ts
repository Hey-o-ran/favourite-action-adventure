/** Pure rules for Snake. No React and no storage, so every rule can be tested on its own. */

export type Dir = 'up' | 'down' | 'left' | 'right';
export type Speed = 'slow' | 'normal' | 'fast';
export type BoardSize = 'small' | 'regular' | 'big';
export type Walls = 'solid' | 'wrap';
export type FruitCount = 1 | 3 | 5;
export type SnakeStatus = 'playing' | 'over' | 'won';

export interface SnakeConfig {
  speed: Speed;
  board: BoardSize;
  fruit: FruitCount;
  walls: Walls;
}

export interface Cell {
  x: number;
  y: number;
}

export const SPEEDS: readonly Speed[] = ['slow', 'normal', 'fast'];
export const BOARDS: readonly BoardSize[] = ['small', 'regular', 'big'];
export const FRUIT_COUNTS: readonly FruitCount[] = [1, 3, 5];
export const WALL_MODES: readonly Walls[] = ['solid', 'wrap'];

export const DEFAULT_CONFIG: SnakeConfig = { speed: 'normal', board: 'regular', fruit: 1, walls: 'solid' };

/** Columns by rows for each board size. */
export const BOARD_DIMS: Record<BoardSize, { cols: number; rows: number }> = {
  small: { cols: 10, rows: 9 },
  regular: { cols: 17, rows: 15 },
  big: { cols: 24, rows: 21 },
};

/** Milliseconds between moves. */
export const TICK_MS: Record<Speed, number> = { slow: 180, normal: 130, fast: 85 };

export const START_LENGTH = 3;

const DELTA: Record<Dir, Cell> = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
};

const OPPOSITE: Record<Dir, Dir> = { up: 'down', down: 'up', left: 'right', right: 'left' };

/** At most this many turns wait for the next moves, so a quick double tap (up then left) still works. */
const MAX_QUEUED_TURNS = 2;

export interface SnakeState {
  cols: number;
  rows: number;
  walls: Walls;
  fruitTarget: FruitCount;
  /** Head first. */
  snake: Cell[];
  dir: Dir;
  /** Turns the player asked for that have not happened yet. */
  queue: Dir[];
  fruits: Cell[];
  score: number;
  status: SnakeStatus;
}

type Random = () => number;

const same = (a: Cell, b: Cell) => a.x === b.x && a.y === b.y;
const keyOf = (c: Cell) => `${c.x},${c.y}`;

/** Every cell with nothing on it. */
export function freeCells(cols: number, rows: number, taken: readonly Cell[]): Cell[] {
  const used = new Set(taken.map(keyOf));
  const free: Cell[] = [];
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      if (!used.has(`${x},${y}`)) free.push({ x, y });
    }
  }
  return free;
}

/** Adds fruit until there are `target` of them, or there is no room left. */
function topUpFruit(
  cols: number,
  rows: number,
  snake: readonly Cell[],
  fruits: readonly Cell[],
  target: number,
  rand: Random,
): Cell[] {
  const out = [...fruits];
  const free = freeCells(cols, rows, [...snake, ...out]);
  while (out.length < target && free.length > 0) {
    const i = Math.min(free.length - 1, Math.floor(rand() * free.length));
    out.push(free[i]);
    free.splice(i, 1);
  }
  return out;
}

export function newGame(config: SnakeConfig, rand: Random = Math.random): SnakeState {
  const { cols, rows } = BOARD_DIMS[config.board];
  const y = Math.floor(rows / 2);
  const snake: Cell[] = [];
  for (let i = 0; i < START_LENGTH; i++) snake.push({ x: START_LENGTH - 1 - i, y });
  return {
    cols,
    rows,
    walls: config.walls,
    fruitTarget: config.fruit,
    snake,
    dir: 'right',
    queue: [],
    fruits: topUpFruit(cols, rows, snake, [], config.fruit, rand),
    score: 0,
    status: 'playing',
  };
}

/** Asks to turn. A turn straight back on itself, or the same way, is ignored. */
export function turn(state: SnakeState, dir: Dir): SnakeState {
  if (state.status !== 'playing') return state;
  const last = state.queue.length > 0 ? state.queue[state.queue.length - 1] : state.dir;
  if (dir === last || dir === OPPOSITE[last]) return state;
  if (state.queue.length >= MAX_QUEUED_TURNS) return state;
  return { ...state, queue: [...state.queue, dir] };
}

/** Moves the snake one cell. */
export function step(state: SnakeState, rand: Random = Math.random): SnakeState {
  if (state.status !== 'playing') return state;

  const queue = [...state.queue];
  const dir = queue.length > 0 ? queue.shift()! : state.dir;
  const d = DELTA[dir];
  let head: Cell = { x: state.snake[0].x + d.x, y: state.snake[0].y + d.y };

  if (state.walls === 'wrap') {
    head = { x: (head.x + state.cols) % state.cols, y: (head.y + state.rows) % state.rows };
  } else if (head.x < 0 || head.y < 0 || head.x >= state.cols || head.y >= state.rows) {
    return { ...state, dir, queue, status: 'over' };
  }

  const eatenIndex = state.fruits.findIndex((f) => same(f, head));
  const eats = eatenIndex >= 0;
  // The tail moves away this tick unless the snake grows, so the head may move into the tail's cell.
  const body = eats ? state.snake : state.snake.slice(0, -1);
  if (body.some((c) => same(c, head))) {
    return { ...state, dir, queue, status: 'over' };
  }

  const snake = [head, ...(eats ? state.snake : state.snake.slice(0, -1))];
  let fruits = state.fruits;
  let score = state.score;
  if (eats) {
    score += 1;
    fruits = topUpFruit(
      state.cols,
      state.rows,
      snake,
      state.fruits.filter((_, i) => i !== eatenIndex),
      state.fruitTarget,
      rand,
    );
  }

  const won = snake.length === state.cols * state.rows;
  return { ...state, snake, dir, queue, fruits, score, status: won ? 'won' : 'playing' };
}

/** A short text that names one combination of settings, used to keep a best score for each. */
export function configKey(config: SnakeConfig): string {
  return `${config.walls}-${config.board}-${config.speed}-${config.fruit}`;
}

/** Cleans up settings read from storage: anything unknown becomes the default for that setting. */
export function sanitizeConfig(raw: unknown): SnakeConfig {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const pick = <T,>(list: readonly T[], value: unknown, fallback: T): T =>
    list.includes(value as T) ? (value as T) : fallback;
  return {
    speed: pick(SPEEDS, r.speed, DEFAULT_CONFIG.speed),
    board: pick(BOARDS, r.board, DEFAULT_CONFIG.board),
    fruit: pick(FRUIT_COUNTS, r.fruit, DEFAULT_CONFIG.fruit),
    walls: pick(WALL_MODES, r.walls, DEFAULT_CONFIG.walls),
  };
}

/** The way a swipe points, or null if the finger barely moved. */
export function swipeDir(dx: number, dy: number, threshold = 24): Dir | null {
  if (Math.max(Math.abs(dx), Math.abs(dy)) < threshold) return null;
  if (Math.abs(dx) >= Math.abs(dy)) return dx > 0 ? 'right' : 'left';
  return dy > 0 ? 'down' : 'up';
}
