import type { SettingValues, SettingsSchema } from '../gameSettings';
import { DEFAULT_CONFIG, sanitizeConfig, type SnakeConfig } from './snakeRules';

/** What Snake lets you change. The shared Settings panel, saving and checking all work from this description. */
export const SNAKE_SETTINGS: SettingsSchema = {
  gameId: 'snake',
  groups: [
    {
      title: 'settings.snake.group.play',
      settings: [
        {
          kind: 'choice',
          id: 'mode',
          label: 'settings.snake.mode',
          default: DEFAULT_CONFIG.mode,
          options: [
            { value: 'classic', label: 'settings.snake.mode.classic', help: 'settings.snake.mode.classic.help' },
            { value: 'portal', label: 'settings.snake.mode.portal', help: 'settings.snake.mode.portal.help' },
            { value: 'poison', label: 'settings.snake.mode.poison', help: 'settings.snake.mode.poison.help' },
            { value: 'cheese', label: 'settings.snake.mode.cheese', help: 'settings.snake.mode.cheese.help' },
            { value: 'twin', label: 'settings.snake.mode.twin', help: 'settings.snake.mode.twin.help' },
            { value: 'winged', label: 'settings.snake.mode.winged', help: 'settings.snake.mode.winged.help' },
            { value: 'yinyang', label: 'settings.snake.mode.yinyang', help: 'settings.snake.mode.yinyang.help' },
            { value: 'peaceful', label: 'settings.snake.mode.peaceful', help: 'settings.snake.mode.peaceful.help' },
            { value: 'statue', label: 'settings.snake.mode.statue', help: 'settings.snake.mode.statue.help' },
            { value: 'cactus', label: 'settings.snake.mode.cactus', help: 'settings.snake.mode.cactus.help' },
          ],
        },
        {
          kind: 'choice',
          id: 'speed',
          label: 'settings.snake.speed',
          default: DEFAULT_CONFIG.speed,
          options: [
            { value: 'slow', label: 'settings.snake.speed.slow' },
            { value: 'normal', label: 'settings.snake.speed.normal' },
            { value: 'fast', label: 'settings.snake.speed.fast' },
          ],
        },
        {
          kind: 'choice',
          id: 'board',
          label: 'settings.snake.board',
          default: DEFAULT_CONFIG.board,
          options: [
            { value: 'small', label: 'settings.snake.board.small' },
            { value: 'regular', label: 'settings.snake.board.regular' },
            { value: 'big', label: 'settings.snake.board.big' },
          ],
        },
        {
          kind: 'choice',
          id: 'fruit',
          label: 'settings.snake.fruit',
          default: String(DEFAULT_CONFIG.fruit),
          options: [
            { value: '1', label: 'settings.snake.fruit.1' },
            { value: '3', label: 'settings.snake.fruit.3' },
            { value: '5', label: 'settings.snake.fruit.5' },
          ],
        },
        {
          kind: 'choice',
          id: 'walls',
          label: 'settings.snake.walls',
          default: DEFAULT_CONFIG.walls,
          options: [
            { value: 'solid', label: 'settings.snake.walls.solid', help: 'settings.snake.walls.solid.help' },
            { value: 'wrap', label: 'settings.snake.walls.wrap', help: 'settings.snake.walls.wrap.help' },
          ],
        },
      ],
    },
  ],
};

/** The game settings (strings in the saved form) as a Snake config. */
export function snakeConfigOf(values: SettingValues): SnakeConfig {
  return sanitizeConfig({
    speed: values.speed,
    board: values.board,
    fruit: Number(values.fruit),
    walls: values.walls,
    mode: values.mode,
  });
}

const BEST_KEY = 'snake.best';

/** Best scores, one for each combination of settings (see `configKey`). Kept on this device only. */
export type Bests = Record<string, number>;

export function loadBests(): Bests {
  try {
    const text = window.localStorage.getItem(BEST_KEY);
    const raw: unknown = text ? JSON.parse(text) : {};
    if (typeof raw !== 'object' || raw === null) return {};
    const out: Bests = {};
    for (const [key, value] of Object.entries(raw)) {
      if (typeof value === 'number' && Number.isFinite(value) && value > 0) out[key] = Math.floor(value);
    }
    return out;
  } catch {
    return {};
  }
}

export function saveBests(bests: Bests): void {
  try {
    window.localStorage.setItem(BEST_KEY, JSON.stringify(bests));
  } catch {
    // Storage blocked: the best lasts until the page is closed.
  }
}
