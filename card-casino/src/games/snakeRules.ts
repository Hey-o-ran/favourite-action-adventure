/** Pure rules for Snake. No React and no storage, so every rule can be tested on its own. */

export type Dir = 'up' | 'down' | 'left' | 'right';
export type Speed = 'slow' | 'normal' | 'fast';
export type BoardSize = 'small' | 'regular' | 'big';
export type Walls = 'solid' | 'wrap';
export type FruitCount = 1 | 3 | 5;
export type SnakeStatus = 'playing' | 'over' | 'won';
/** Classic is the plain game. Each other mode adds one thing to the board. */
export type Mode =
  | 'classic'
  | 'portal'
  | 'poison'
  | 'cheese'
  | 'twin'
  | 'winged'
  | 'yinyang'
  | 'peaceful'
  | 'statue'
  | 'cactus';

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
export const MODES: readonly Mode[] = [
  'classic',
  'portal',
  'poison',
  'cheese',
  'twin',
  'winged',
  'yinyang',
  'peaceful',
  'statue',
  'cactus',
];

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
/** Winged: the fruit hops to a next-door cell every this many moves. */
export const WINGED_EVERY = 3;
/** Peaceful: nothing can end the game, so it ends when you have eaten this much fruit. */
export const PEACEFUL_GOAL = 100;
/** Cactus: new cacti are never put this many cells or fewer straight in front of the snake's head. */
export const CACTUS_SAFE_AHEAD = 2;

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
  /** Statue and Cactus: cells that end the game when touched. */
  rocks: Cell[];
  /** Yin Yang: the other snake, head first. It copies your moves the other way round. */
  mirror: Cell[] | null;
  /** Moves made so far. */
  ticks: number;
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
const itemsOf = (
  s: Pick<SnakeState, 'fruits' | 'poison' | 'cheese' | 'portals' | 'rocks' | 'mirror'>,
): Cell[] => [
  ...s.fruits,
  ...s.rocks,
  ...(s.mirror ?? []),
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

  let mirror: Cell[] | null = null;
  if (config.mode === 'yinyang') {
    // The other snake starts at the right-hand edge, two rows down, heading left.
    const my = Math.min(rows - 1, y + 2);
    mirror = Array.from({ length: START_LENGTH }, (_, i) => ({ x: cols - START_LENGTH + i, y: my }));
  }
  const base = { snake, portals, cheese: null as SnakeState['cheese'] };
  const poison =
    config.mode === 'poison'
      ? pickFree(cols, rows, [...snake, ...(portals ?? [])], POISON_COUNT, rand)
      : [];
  const fruits = pickFree(
    cols,
    rows,
    [...snake, ...poison, ...(portals ?? []), ...(mirror ?? [])],
    config.fruit,
    rand,
  );
  return {
    cols,
    rows,
    // Peaceful has no walls to hit: the edges always lead round to the other side.
    walls: config.mode === 'peaceful' ? 'wrap' : config.walls,
    fruitTarget: config.fruit,
    snake: base.snake,
    dir: 'right',
    queue: [],
    fruits,
    mode: config.mode,
    portals: base.portals,
    poison,
    cheese: base.cheese,
    rocks: [],
    mirror,
    ticks: 0,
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

const wrapCell = (c: Cell, cols: number, rows: number): Cell => ({ x: (c.x + cols) % cols, y: (c.y + rows) % rows });
const inside = (c: Cell, cols: number, rows: number) => c.x >= 0 && c.y >= 0 && c.x < cols && c.y < rows;

/** The cell `n` steps from `from` in a direction, wrapping round the edges. */
const ahead = (from: Cell, dir: Dir, n: number, cols: number, rows: number): Cell =>
  wrapCell({ x: from.x + DELTA[dir].x * n, y: from.y + DELTA[dir].y * n }, cols, rows);

/** The way from one cell to the cell next to it, allowing for a step that wraps round an edge. */
function dirBetween(from: Cell, to: Cell): Dir {
  let dx = to.x - from.x;
  let dy = to.y - from.y;
  if (Math.abs(dx) > 1) dx = -Math.sign(dx);
  if (Math.abs(dy) > 1) dy = -Math.sign(dy);
  if (dx === 0 && dy === 0) return 'right';
  if (Math.abs(dx) >= Math.abs(dy)) return dx > 0 ? 'right' : 'left';
  return dy > 0 ? 'down' : 'up';
}

/** Moves the snake one cell. */
export function step(state: SnakeState, rand: Random = Math.random): SnakeState {
  if (state.status !== 'playing') return state;

  const { cols, rows, mode } = state;
  const queue = [...state.queue];
  let dir = queue.length > 0 ? queue.shift()! : state.dir;
  const d = DELTA[dir];
  let head: Cell = { x: state.snake[0].x + d.x, y: state.snake[0].y + d.y };

  if (state.walls === 'wrap') {
    head = wrapCell(head, cols, rows);
  } else if (!inside(head, cols, rows)) {
    return { ...state, dir, queue, status: 'over' };
  }

  // A portal sends the head out of the other one.
  if (state.portals) {
    const [a, b] = state.portals;
    if (same(head, a)) head = { ...b };
    else if (same(head, b)) head = { ...a };
  }

  if (state.rocks.some((r) => same(r, head))) return { ...state, dir, queue, status: 'over' };
  if (state.mirror?.some((m) => same(m, head))) return { ...state, dir, queue, status: 'over' };

  const eatenIndex = state.fruits.findIndex((f) => same(f, head));
  const eatsFruit = eatenIndex >= 0;
  const poisonIndex = state.poison.findIndex((p) => same(p, head));
  const eatsPoison = poisonIndex >= 0;
  const eatsCheese = !!state.cheese && same(state.cheese.cell, head);
  // In Statue the snake does not grow: the cell its tail leaves turns to stone instead.
  const grows = (eatsFruit && mode !== 'statue') || eatsCheese || state.growing > 0;

  // The tail moves away this tick unless the snake grows, so the head may move into the tail's cell.
  const body = grows ? state.snake : state.snake.slice(0, -1);
  if (mode !== 'peaceful' && body.some((c) => same(c, head))) {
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
  let rocks = state.rocks;
  let score = state.score;
  let growing = state.growing > 0 && !eatsFruit && !eatsCheese ? state.growing - 1 : state.growing;
  let fruitEaten = state.fruitEaten;
  let nextQueue = queue;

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
    if (mode === 'statue') rocks = [...rocks, state.snake[state.snake.length - 1]];
    if (mode === 'twin' && snake.length >= 2) {
      // The head and the tail swap places: the snake sets off the other way, from where its tail was.
      snake = [...snake].reverse();
      dir = dirBetween(snake[1], snake[0]);
      nextQueue = [];
    }
  }
  if (eatsPoison) poison = state.poison.filter((_, i) => i !== poisonIndex);

  // Yin Yang: the other snake moves the opposite way, and stays put if that would take it off the board or into itself.
  let mirror = state.mirror;
  if (mirror) {
    const md = DELTA[OPPOSITE[dir]];
    let mh: Cell = { x: mirror[0].x + md.x, y: mirror[0].y + md.y };
    mh = state.walls === 'wrap' ? wrapCell(mh, cols, rows) : mh;
    const blocked =
      !inside(mh, cols, rows) ||
      mirror.slice(0, -1).some((c) => same(c, mh)) ||
      rocks.some((r) => same(r, mh));
    if (!blocked) mirror = [mh, ...mirror.slice(0, -1)];
    // The two snakes must not meet.
    if (snake.some((c) => same(c, mirror![0])) || mirror.some((c) => same(c, snake[0]))) {
      return { ...state, snake, dir, queue: nextQueue, mirror, status: 'over' };
    }
  }

  const ticks = state.ticks + 1;
  const board = () => ({ fruits, poison, cheese, portals: state.portals, rocks, mirror });

  // Winged: the fruit hops to a free cell next door every few moves.
  if (mode === 'winged' && ticks % WINGED_EVERY === 0) {
    fruits = fruits.map((f, i) => {
      const taken = [...snake, ...itemsOf({ ...board(), fruits: fruits.filter((_, j) => j !== i) })];
      const options = (['up', 'down', 'left', 'right'] as Dir[])
        .map((k) => ({ x: f.x + DELTA[k].x, y: f.y + DELTA[k].y }))
        .filter((c) => inside(c, cols, rows) && !taken.some((t) => same(t, c)));
      return options.length > 0 ? options[Math.min(options.length - 1, Math.floor(rand() * options.length))] : f;
    });
  }

  // Put back whatever was eaten, and bring the cheese out after every few fruit.
  const spawn = (kind: 'fruit' | 'poison' | 'rock', keepClear: Cell[] = []) => {
    const taken = [...snake, ...itemsOf(board()), ...keepClear];
    const cell = pickFree(cols, rows, taken, 1, rand)[0];
    if (!cell) return;
    if (kind === 'fruit') fruits = [...fruits, cell];
    else if (kind === 'poison') poison = [...poison, cell];
    else rocks = [...rocks, cell];
  };
  // A new cactus never lands right in front of the snake.
  if (mode === 'cactus' && eatsFruit) {
    const safe = Array.from({ length: CACTUS_SAFE_AHEAD }, (_, i) => ahead(snake[0], dir, i + 1, cols, rows));
    spawn('rock', safe);
  }
  while (fruits.length < state.fruitTarget) {
    const before = fruits.length;
    spawn('fruit');
    if (fruits.length === before) break;
  }
  if (mode === 'poison') {
    while (poison.length < POISON_COUNT) {
      const before = poison.length;
      spawn('poison');
      if (poison.length === before) break;
    }
  }
  if (mode === 'cheese' && eatsFruit && !cheese && fruitEaten % CHEESE_EVERY === 0) {
    const cell = pickFree(cols, rows, [...snake, ...itemsOf(board())], 1, rand)[0];
    if (cell) cheese = { cell, moves: CHEESE_MOVES };
  }

  // Normally you win by filling the board. In Peaceful nothing can end the game, so you win on fruit eaten.
  const won = mode === 'peaceful' ? score >= PEACEFUL_GOAL : snake.length === cols * rows;
  // In Statue the board fills with stone instead: when no fruit can be placed, nothing is left to do.
  const stuck = mode === 'statue' && fruits.length === 0;
  return {
    ...state,
    snake,
    dir,
    queue: nextQueue,
    fruits,
    poison,
    cheese,
    rocks,
    mirror,
    ticks,
    growing,
    fruitEaten,
    score,
    status: won || stuck ? 'won' : 'playing',
  };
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
