/** Pure rules for Snake. No React and no storage, so every rule can be tested on its own. */

export type Dir = 'up' | 'down' | 'left' | 'right';
export type Speed = 'slow' | 'normal' | 'fast';
export type BoardSize = 'small' | 'regular' | 'big';
export type Walls = 'solid' | 'wrap';
export type FruitCount = 1 | 3 | 5;
export type SnakeStatus = 'playing' | 'over' | 'won';
/** Classic is the plain game. Each other mode adds one thing to the board. */
export type Mode = 'classic' | 'portal' | 'poison' | 'cheese';

export interface SnakeConfig {
  speed: Speed;
  board: BoardSize;
  fruit: FruitCount;
  walls: Walls;
  mode: Mode;
}

export interface Cell {
  x: number;
  y: number;
}

export const SPEEDS: readonly Speed[] = ['slow', 'normal', 'fast'];
export const BOARDS: readonly BoardSize[] = ['small', 'regular', 'big'];
export const FRUIT_COUNTS: readonly FruitCount[] = [1, 3, 5];
export const WALL_MODES: readonly Walls[] = ['solid', 'wrap'];
export const MODES: readonly Mode[] = ['classic', 'portal', 'poison', 'cheese'];

export const DEFAULT_CONFIG: SnakeConfig = { speed: 'normal', board: 'regular', fruit: 1, walls: 'solid', mode: 'classic' };

/** Columns by rows for each board size. */
export const BOARD_DIMS: Record<BoardSize, { cols: number; rows: number }> = {
  small: { cols: 10, rows: 9 },
  regular: { cols: 17, rows: 15 },
  big: { cols: 24, rows: 21 },
};

/** Milliseconds between moves. */
export const TICK_MS: Record<Speed, number> = { slow: 180, normal: 130, fast: 85 };

export const START_LENGTH = 3;

/** Poison: how many poison apples are on the board, and how many segments one takes away. */
export const POISON_COUNT = 2;
export const POISON_SHRINK = 2;
/** Cheese: it shows up after every this many fruit, lasts this many moves, and is worth this many points. */
export const CHEESE_EVERY = 4;
export const CHEESE_MOVES = 40;
export const CHEESE_POINTS = 3;
/** Portal: the two portals start at least this far apart (counting steps along the grid). */
export const PORTAL_GAP = 4;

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
  mode: Mode;
  /** Portal mode: the two ends. Going into one comes out of the other, still heading the same way. */
  portals: [Cell, Cell] | null;
  /** Poison mode: apples that shorten the snake. */
  poison: Cell[];
  /** Cheese mode: the cheese and how many moves it has left, or null when there is none. */
  cheese: { cell: Cell; moves: number } | null;
  /** Segments still to grow, from cheese. */
  growing: number;
  /** Fruit eaten so far, which decides when the cheese shows up. */
  fruitEaten: number;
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

/** Picks `count` cells at random from the free ones, leaving out `avoid`. */
function pickFree(
  cols: number,
  rows: number,
  taken: readonly Cell[],
  count: number,
  rand: Random,
): Cell[] {
  const free = freeCells(cols, rows, taken);
  const out: Cell[] = [];
  while (out.length < count && free.length > 0) {
    const i = Math.min(free.length - 1, Math.floor(rand() * free.length));
    out.push(free[i]);
    free.splice(i, 1);
  }
  return out;
}

/** Everything on the board that is not the snake. */
const itemsOf = (s: Pick<SnakeState, 'fruits' | 'poison' | 'cheese' | 'portals'>): Cell[] => [
  ...s.fruits,
  ...s.poison,
  ...(s.cheese ? [s.cheese.cell] : []),
  ...(s.portals ?? []),
];

export function newGame(config: SnakeConfig, rand: Random = Math.random): SnakeState {
  const { cols, rows } = BOARD_DIMS[config.board];
  const y = Math.floor(rows / 2);
  const snake: Cell[] = [];
  for (let i = 0; i < START_LENGTH; i++) snake.push({ x: START_LENGTH - 1 - i, y });

  let portals: [Cell, Cell] | null = null;
  if (config.mode === 'portal') {
    // Keep the snake's row clear so a portal is never right in front of it at the start.
    const rowCells = Array.from({ length: cols }, (_, x) => ({ x, y }));
    const first = pickFree(cols, rows, [...snake, ...rowCells], 1, rand)[0];
    const far = freeCells(cols, rows, [...snake, ...rowCells, first]).filter(
      (c) => Math.abs(c.x - first.x) + Math.abs(c.y - first.y) >= PORTAL_GAP,
    );
    const second = far[Math.min(far.length - 1, Math.floor(rand() * far.length))];
    portals = [first, second];
  }

  const base = { snake, portals, cheese: null as SnakeState['cheese'] };
  const poison =
    config.mode === 'poison'
      ? pickFree(cols, rows, [...snake, ...(portals ?? [])], POISON_COUNT, rand)
      : [];
  const fruits = pickFree(cols, rows, [...snake, ...poison, ...(portals ?? [])], config.fruit, rand);
  return {
    cols,
    rows,
    walls: config.walls,
    fruitTarget: config.fruit,
    snake: base.snake,
    dir: 'right',
    queue: [],
    fruits,
    mode: config.mode,
    portals: base.portals,
    poison,
    cheese: base.cheese,
    growing: 0,
    fruitEaten: 0,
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

  // A portal sends the head out of the other one.
  if (state.portals) {
    const [a, b] = state.portals;
    if (same(head, a)) head = { ...b };
    else if (same(head, b)) head = { ...a };
  }

  const eatenIndex = state.fruits.findIndex((f) => same(f, head));
  const eatsFruit = eatenIndex >= 0;
  const poisonIndex = state.poison.findIndex((p) => same(p, head));
  const eatsPoison = poisonIndex >= 0;
  const eatsCheese = !!state.cheese && same(state.cheese.cell, head);
  const grows = eatsFruit || eatsCheese || state.growing > 0;

  // The tail moves away this tick unless the snake grows, so the head may move into the tail's cell.
  const body = grows ? state.snake : state.snake.slice(0, -1);
  if (body.some((c) => same(c, head))) {
    return { ...state, dir, queue, status: 'over' };
  }
  // Poison takes segments off the tail. A snake that is too short to lose them is poisoned for good.
  if (eatsPoison && state.snake.length <= POISON_SHRINK) {
    return { ...state, dir, queue, status: 'over' };
  }

  let snake = [head, ...body];
  if (eatsPoison) snake = snake.slice(0, Math.max(1, state.snake.length - POISON_SHRINK));

  let fruits = state.fruits;
  let poison = state.poison;
  let cheese = state.cheese;
  let score = state.score;
  let growing = state.growing > 0 && !eatsFruit && !eatsCheese ? state.growing - 1 : state.growing;
  let fruitEaten = state.fruitEaten;

  // Cheese runs out of moves.
  if (cheese && !eatsCheese) cheese = cheese.moves > 1 ? { ...cheese, moves: cheese.moves - 1 } : null;

  if (eatsCheese) {
    score += CHEESE_POINTS;
    growing += CHEESE_POINTS - 1;
    cheese = null;
  }
  if (eatsFruit) {
    score += 1;
    fruitEaten += 1;
    fruits = state.fruits.filter((_, i) => i !== eatenIndex);
  }
  if (eatsPoison) poison = state.poison.filter((_, i) => i !== poisonIndex);

  // Put back whatever was eaten, and bring the cheese out after every few fruit.
  const spawn = (kind: 'fruit' | 'poison') => {
    const taken = [...snake, ...itemsOf({ fruits, poison, cheese, portals: state.portals })];
    const cell = pickFree(state.cols, state.rows, taken, 1, rand)[0];
    if (!cell) return;
    if (kind === 'fruit') fruits = [...fruits, cell];
    else poison = [...poison, cell];
  };
  while (fruits.length < state.fruitTarget && fruits.length < state.cols * state.rows - snake.length - poison.length) {
    const before = fruits.length;
    spawn('fruit');
    if (fruits.length === before) break;
  }
  if (state.mode === 'poison') {
    while (poison.length < POISON_COUNT) {
      const before = poison.length;
      spawn('poison');
      if (poison.length === before) break;
    }
  }
  if (state.mode === 'cheese' && eatsFruit && !cheese && fruitEaten % CHEESE_EVERY === 0) {
    const cell = pickFree(state.cols, state.rows, [...snake, ...itemsOf({ fruits, poison, cheese, portals: state.portals })], 1, rand)[0];
    if (cell) cheese = { cell, moves: CHEESE_MOVES };
  }

  const won = snake.length === state.cols * state.rows;
  return { ...state, snake, dir, queue, fruits, poison, cheese, growing, fruitEaten, score, status: won ? 'won' : 'playing' };
}

/** A short text that names one combination of settings, used to keep a best score for each. */
export function configKey(config: SnakeConfig): string {
  const base = `${config.walls}-${config.board}-${config.speed}-${config.fruit}`;
  // Classic keeps the key it always had, so the best scores saved before the modes existed still count.
  return config.mode === 'classic' ? base : `${base}-${config.mode}`;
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
    mode: pick(MODES, r.mode, DEFAULT_CONFIG.mode),
  };
}

/** The way a swipe points, or null if the finger barely moved. */
export function swipeDir(dx: number, dy: number, threshold = 24): Dir | null {
  if (Math.max(Math.abs(dx), Math.abs(dy)) < threshold) return null;
  if (Math.abs(dx) >= Math.abs(dy)) return dx > 0 ? 'right' : 'left';
  return dy > 0 ? 'down' : 'up';
}
