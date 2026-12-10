import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent } from 'react';
import { useI18n, type MessageKey } from '../i18n';
import { useGameSettings } from '../gameSettings';
import { SettingsPanel } from '../components/SettingsPanel';
import {
  ACTIONS,
  DEFAULT_BINDINGS,
  actionForKey,
  keyLabel,
  loadBindings,
  normalizeKey,
  rebind,
  saveBindings,
  type Action,
  type Bindings,
} from './snakeKeys';
import { TICK_MS, configKey, newGame, step, swipeDir, turn, type Dir, type SnakeState } from './snakeRules';
import { SNAKE_SETTINGS, loadBests, saveBests, snakeConfigOf, type Bests } from './snakeSettings';

type Phase = 'ready' | 'playing' | 'paused' | 'over' | 'won';

const DIRS: readonly Dir[] = ['up', 'left', 'down', 'right'];
const ARROWS: Record<Dir, string> = { up: '▲', left: '◀', down: '▼', right: '▶' };

/** Snake is free to play: no coins, and scores stay on this device (nothing here is checked by the server). */
export function Snake() {
  const { t } = useI18n();
  const { values, set: setSetting, reset: resetSettings } = useGameSettings(SNAKE_SETTINGS);
  const config = useMemo(() => snakeConfigOf(values), [values]);
  const key = configKey(config);

  const [bindings, setBindings] = useState<Bindings>(loadBindings);
  const [phase, setPhase] = useState<Phase>('ready');
  const [state, setState] = useState<SnakeState>(() => newGame(config));
  const [bests, setBests] = useState<Bests>(loadBests);
  const [newBest, setNewBest] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [showKeys, setShowKeys] = useState(false);
  const [capturing, setCapturing] = useState<Action | null>(null);
  const swipeStart = useRef<{ x: number; y: number } | null>(null);

  const idle = phase === 'ready' || phase === 'over' || phase === 'won';

  // Settings can only change while no game is running, so a change always starts from a fresh board.
  const lastKey = useRef(key);
  useEffect(() => {
    if (lastKey.current === key) return;
    lastKey.current = key;
    setState(newGame(config));
    setPhase('ready');
    setNewBest(false);
  }, [key, config]);

  const begin = useCallback(
    (first?: Dir) => {
      const fresh = newGame(config);
      setState(first ? turn(fresh, first) : fresh);
      setNewBest(false);
      setShowSettings(false);
      setPhase('playing');
    },
    [config],
  );

  // Move the snake.
  useEffect(() => {
    if (phase !== 'playing') return;
    const id = window.setInterval(() => setState((s) => step(s)), TICK_MS[config.speed]);
    return () => window.clearInterval(id);
  }, [phase, config.speed]);

  // The game ended: show how, and keep the best score for these settings.
  useEffect(() => {
    if (phase !== 'playing' || state.status === 'playing') return;
    setPhase(state.status);
    if (state.score > (bests[key] ?? 0)) {
      const next = { ...bests, [key]: state.score };
      setBests(next);
      saveBests(next);
      setNewBest(true);
    }
  }, [phase, state.status, state.score, bests, key]);

  // Leaving the tab or window pauses the game. The player resumes it themselves.
  useEffect(() => {
    if (phase !== 'playing') return;
    const pause = () => setPhase('paused');
    const onVisibility = () => {
      if (document.hidden) pause();
    };
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('blur', pause);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('blur', pause);
    };
  }, [phase]);

  useEffect(() => {
    if (phase === 'playing') setCapturing(null);
  }, [phase]);

  const run = useCallback(
    (action: Action) => {
      if (action === 'restart') return begin();
      if (action === 'pause') return setPhase((p) => (p === 'playing' ? 'paused' : p === 'paused' ? 'playing' : p));
      if (phase === 'ready') return begin(action);
      if (phase === 'playing') setState((s) => turn(s, action));
    },
    [begin, phase],
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (capturing) {
        e.preventDefault();
        if (e.key === 'Escape') return setCapturing(null);
        if (normalizeKey(e.key) === null) return;
        // Let go of the button so the same key press cannot also click it.
        (document.activeElement as HTMLElement | null)?.blur();
        const next = rebind(bindings, capturing, e.key);
        setBindings(next);
        saveBindings(next);
        setCapturing(null);
        return;
      }
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;
      // On a focused button, Space and Enter press that button instead.
      if ((tag === 'BUTTON' || tag === 'A') && (e.key === ' ' || e.key === 'Enter')) return;
      const action = actionForKey(bindings, e.key);
      if (!action) return;
      e.preventDefault();
      if (e.repeat && (action === 'pause' || action === 'restart')) return;
      run(action);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [bindings, capturing, run]);

  const onPointerDown = (e: PointerEvent) => {
    swipeStart.current = { x: e.clientX, y: e.clientY };
  };
  const onPointerMove = (e: PointerEvent) => {
    const start = swipeStart.current;
    if (!start) return;
    const dir = swipeDir(e.clientX - start.x, e.clientY - start.y);
    if (!dir) return;
    swipeStart.current = { x: e.clientX, y: e.clientY };
    run(dir);
  };
  const endSwipe = () => {
    swipeStart.current = null;
  };

  const best = Math.max(bests[key] ?? 0, state.score);
  const labels = (a: Action) => bindings[a].map(keyLabel).join(' / ');
  const message =
    phase === 'ready'
      ? t('snake.goal')
      : phase === 'paused'
        ? t('snake.paused', { key: labels('pause') })
        : phase === 'over'
          ? t('snake.over', { score: state.score })
          : phase === 'won'
            ? t('snake.won', { score: state.score })
            : t('snake.goal');

  return (
    <div className="snake">
      <div className="snake-hud">
        <span>{t('snake.score', { n: state.score })}</span>
        <span>{t('snake.best', { n: best })}</span>
      </div>

      <div
        className={`snake-board ${state.walls}`}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endSwipe}
        onPointerCancel={endSwipe}
        onPointerLeave={endSwipe}
      >
        <svg
          viewBox={`0 0 ${state.cols} ${state.rows}`}
          role="img"
          aria-label={t('snake.board.label', { score: state.score })}
        >
          <defs>
            <pattern id="snake-grid" width="2" height="2" patternUnits="userSpaceOnUse">
              <rect width="1" height="1" className="snake-tile-a" />
              <rect x="1" y="1" width="1" height="1" className="snake-tile-a" />
              <rect x="1" width="1" height="1" className="snake-tile-b" />
              <rect y="1" width="1" height="1" className="snake-tile-b" />
            </pattern>
          </defs>
          <rect width={state.cols} height={state.rows} fill="url(#snake-grid)" />
          {state.portals?.map((p, i) => (
            <g key={`p${i}`} className={`snake-portal snake-portal-${i}`}>
              <circle cx={p.x + 0.5} cy={p.y + 0.5} r={0.42} />
              <circle cx={p.x + 0.5} cy={p.y + 0.5} r={0.2} />
            </g>
          ))}
          {state.poison.map((p) => (
            <g key={`x${p.x},${p.y}`} className="snake-poison">
              <circle cx={p.x + 0.5} cy={p.y + 0.5} r={0.38} />
              <path d={`M${p.x + 0.33} ${p.y + 0.33}L${p.x + 0.67} ${p.y + 0.67}M${p.x + 0.67} ${p.y + 0.33}L${p.x + 0.33} ${p.y + 0.67}`} />
            </g>
          ))}
          {state.cheese && (
            <path
              className={`snake-cheese${state.cheese.moves <= 10 ? ' fading' : ''}`}
              d={`M${state.cheese.cell.x + 0.08} ${state.cheese.cell.y + 0.8}L${state.cheese.cell.x + 0.92} ${state.cheese.cell.y + 0.8}L${state.cheese.cell.x + 0.92} ${state.cheese.cell.y + 0.3}Z`}
            />
          )}
          {state.rocks.map((r) =>
            state.mode === 'cactus' ? (
              <path
                key={`r${r.x},${r.y}`}
                className="snake-cactus"
                d={`M${r.x + 0.5} ${r.y + 0.1}V${r.y + 0.9}M${r.x + 0.1} ${r.y + 0.5}H${r.x + 0.9}M${r.x + 0.22} ${r.y + 0.22}L${r.x + 0.78} ${r.y + 0.78}M${r.x + 0.78} ${r.y + 0.22}L${r.x + 0.22} ${r.y + 0.78}`}
              />
            ) : (
              <rect
                key={`r${r.x},${r.y}`}
                className="snake-stone"
                x={r.x + 0.06}
                y={r.y + 0.06}
                width={0.88}
                height={0.88}
                rx={0.12}
              />
            ),
          )}
          {state.mirror?.map((c, i) => (
            <rect
              key={`m${i}`}
              className={i === 0 ? 'snake-mirror-head' : 'snake-mirror'}
              x={c.x + 0.04}
              y={c.y + 0.04}
              width={0.92}
              height={0.92}
              rx={0.25}
            />
          ))}
          {state.fruits.map((f) => (
            <g key={`f${f.x},${f.y}`}>
              <circle className="snake-fruit" cx={f.x + 0.5} cy={f.y + 0.5} r={0.38} />
              {state.mode === 'winged' && (
                <path className="snake-wing" d={`M${f.x + 0.12} ${f.y + 0.5}Q${f.x - 0.05} ${f.y + 0.1} ${f.x + 0.3} ${f.y + 0.3}M${f.x + 0.88} ${f.y + 0.5}Q${f.x + 1.05} ${f.y + 0.1} ${f.x + 0.7} ${f.y + 0.3}`} />
              )}
            </g>
          ))}
          {state.snake.map((c, i) => (
            <rect
              key={`s${i}`}
              className={i === 0 ? 'snake-head' : 'snake-body'}
              x={c.x + 0.04}
              y={c.y + 0.04}
              width={0.92}
              height={0.92}
              rx={0.25}
            />
          ))}
        </svg>
      </div>

      <p className="snake-status" role="status">
        {message}
        {newBest && phase !== 'ready' && <strong> {t('snake.newBest')}</strong>}
      </p>

      <div className="actions snake-actions">
        {phase === 'ready' && (
          <button className="primary" onClick={() => begin()}>
            {t('snake.start')}
          </button>
        )}
        {phase === 'playing' && <button onClick={() => run('pause')}>{t('snake.pause')}</button>}
        {phase === 'paused' && (
          <button className="primary" onClick={() => run('pause')}>
            {t('snake.resume')}
          </button>
        )}
        {(phase === 'playing' || phase === 'paused') && <button onClick={() => begin()}>{t('snake.restart')}</button>}
        {(phase === 'over' || phase === 'won') && (
          <button className="primary" onClick={() => begin()}>
            {t('snake.playAgain')}
          </button>
        )}
        {idle && (
          <button aria-expanded={showSettings} onClick={() => setShowSettings((s) => !s)}>
            {t(showSettings ? 'settings.hide' : 'settings.show')}
          </button>
        )}
        {phase !== 'playing' && (
          <button aria-expanded={showKeys} onClick={() => setShowKeys((s) => !s)}>
            {t(showKeys ? 'snake.keys.hide' : 'snake.keys.show')}
          </button>
        )}
      </div>

      <div className="snake-dpad" role="group" aria-label={t('snake.dpad.label')}>
        {DIRS.map((dir) => (
          <button
            key={dir}
            className={`snake-dpad-${dir}`}
            aria-label={t(`snake.dpad.${dir}` as MessageKey)}
            onClick={() => run(dir)}
          >
            {ARROWS[dir]}
          </button>
        ))}
      </div>

      {showSettings && idle && (
        <SettingsPanel schema={SNAKE_SETTINGS} values={values} onChange={setSetting} onReset={resetSettings} />
      )}

      {showKeys && phase !== 'playing' && (
        <div className="settings snake-keys" role="group" aria-label={t('snake.keys.title')}>
          <h3>{t('snake.keys.title')}</h3>
          <ul>
            {ACTIONS.map((action) => (
              <li key={action}>
                <span>{t(`snake.keys.action.${action}` as MessageKey)}</span>
                <button
                  aria-pressed={capturing === action}
                  aria-label={t('snake.keys.change', {
                    action: t(`snake.keys.action.${action}` as MessageKey),
                    keys: labels(action),
                  })}
                  onClick={() => setCapturing((c) => (c === action ? null : action))}
                >
                  {capturing === action ? t('snake.keys.press') : labels(action)}
                </button>
              </li>
            ))}
          </ul>
          <p className="settings-foot">
            <span>{capturing ? t('snake.keys.cancel') : t('snake.keys.note')}</span>
            <button
              onClick={() => {
                setBindings(DEFAULT_BINDINGS);
                saveBindings(DEFAULT_BINDINGS);
                setCapturing(null);
              }}
            >
              {t('snake.keys.reset')}
            </button>
          </p>
        </div>
      )}

      <p className="hint">
        {t('snake.controlsHint', {
          up: labels('up'),
          down: labels('down'),
          left: labels('left'),
          right: labels('right'),
          pause: labels('pause'),
          restart: labels('restart'),
        })}
      </p>
      <p className="hint">{idle ? t('snake.note') : t('snake.settingsLocked')}</p>
    </div>
  );
}
