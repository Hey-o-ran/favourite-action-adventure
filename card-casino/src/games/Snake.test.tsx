// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import { Snake } from './Snake';
import { TICK_MS } from './snakeRules';

const press = (key: string) => fireEvent.keyDown(window, { key });
const tick = (ms: number) => act(() => void vi.advanceTimersByTime(ms));
const openSettings = () => fireEvent.click(screen.getByRole('button', { name: 'Settings' }));

beforeEach(() => {
  window.localStorage.clear();
  vi.useFakeTimers();
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('Snake', () => {
  it('starts on the start screen with no coins involved', () => {
    render(<Snake />);
    expect(screen.getByText('Score: 0')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Start' })).toBeInTheDocument();
    expect(screen.getByText(/not checked by the server/)).toBeInTheDocument();
  });

  it('crashes into the wall and shows game over', () => {
    render(<Snake />);
    fireEvent.click(screen.getByRole('button', { name: 'Start' }));
    expect(screen.getByRole('button', { name: 'Pause' })).toBeInTheDocument();
    tick(TICK_MS.normal * 25);
    // Random fruit can land on the snake's row and be eaten, so the score is not always 0.
    expect(screen.getByText(/Game over! You scored \d+\./)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Play again' })).toBeInTheDocument();
  });

  it('starts when a direction key is pressed', () => {
    render(<Snake />);
    press('ArrowUp');
    expect(screen.getByRole('button', { name: 'Pause' })).toBeInTheDocument();
  });

  it('pauses and resumes with the pause key, and stops moving while paused', () => {
    render(<Snake />);
    press('ArrowUp');
    press(' ');
    expect(screen.getByText(/Paused\. Press Space/)).toBeInTheDocument();
    tick(TICK_MS.normal * 60);
    expect(screen.queryByText(/Game over/)).not.toBeInTheDocument();
    press(' ');
    expect(screen.getByRole('button', { name: 'Pause' })).toBeInTheDocument();
  });

  it('pauses by itself when the window loses focus, and waits for the player to resume', () => {
    render(<Snake />);
    press('ArrowUp');
    act(() => void window.dispatchEvent(new Event('blur')));
    expect(screen.getByRole('button', { name: 'Resume' })).toBeInTheDocument();
    tick(TICK_MS.normal * 5);
    expect(screen.getByRole('button', { name: 'Resume' })).toBeInTheDocument();
  });

  it('restarts with the restart key', () => {
    render(<Snake />);
    press('ArrowRight');
    tick(TICK_MS.normal * 25);
    expect(screen.getByText(/Game over/)).toBeInTheDocument();
    press('Enter');
    expect(screen.getByRole('button', { name: 'Pause' })).toBeInTheDocument();
  });

  it('keeps the settings locked while a game is running, and opens them between games', () => {
    render(<Snake />);
    openSettings();
    expect(screen.getByRole('radio', { name: /Solid walls/ })).toBeChecked();
    fireEvent.click(screen.getByRole('button', { name: 'Start' }));
    expect(screen.queryByRole('button', { name: 'Settings' })).not.toBeInTheDocument();
    expect(screen.queryByRole('radio', { name: /Solid walls/ })).not.toBeInTheDocument();
    expect(screen.getByText('Settings can be changed between games.')).toBeInTheDocument();
  });

  it('lets the snake wrap around when the walls wrap', () => {
    render(<Snake />);
    openSettings();
    fireEvent.click(screen.getByRole('radio', { name: /Wrap around/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Start' }));
    tick(TICK_MS.normal * 60);
    expect(screen.queryByText(/Game over/)).not.toBeInTheDocument();
  });

  it('draws the extras of each mode on the board, and nothing extra in classic', () => {
    const { container } = render(<Snake />);
    const count = (sel: string) => container.querySelectorAll(sel).length;
    expect(count('.snake-portal, .snake-poison, .snake-cheese')).toBe(0);
    openSettings();
    expect(screen.getByRole('radio', { name: /Classic/ })).toBeChecked();
    fireEvent.click(screen.getByRole('radio', { name: /Portal/ }));
    expect(count('.snake-portal')).toBe(2);
    fireEvent.click(screen.getByRole('radio', { name: /Poison/ }));
    expect(count('.snake-portal')).toBe(0);
    expect(count('.snake-poison')).toBe(2);
    fireEvent.click(screen.getByRole('radio', { name: /Cheese/ }));
    expect(count('.snake-poison')).toBe(0);
    fireEvent.click(screen.getByRole('radio', { name: /Yin Yang/ }));
    expect(count('.snake-mirror-head')).toBe(1);
    expect(count('.snake-mirror')).toBe(2);
    fireEvent.click(screen.getByRole('radio', { name: /Winged/ }));
    expect(count('.snake-wing')).toBe(1);
    fireEvent.click(screen.getByRole('radio', { name: /Classic/ }));
    expect(count('.snake-portal, .snake-poison, .snake-cheese, .snake-mirror, .snake-wing')).toBe(0);
  });

  it('shows the wrapped border in Peaceful whatever the wall setting', () => {
    const { container } = render(<Snake />);
    openSettings();
    expect(container.querySelector('.snake-board.solid')).not.toBeNull();
    fireEvent.click(screen.getByRole('radio', { name: /Peaceful/ }));
    expect(container.querySelector('.snake-board.wrap')).not.toBeNull();
  });

  it('keeps a separate best score for each mode, and the classic best as it was saved before the modes', () => {
    window.localStorage.setItem('snake.best', JSON.stringify({ 'solid-regular-normal-1': 7, 'solid-regular-normal-1-portal': 4 }));
    render(<Snake />);
    expect(screen.getByText('Best: 7')).toBeInTheDocument();
    openSettings();
    fireEvent.click(screen.getByRole('radio', { name: /Portal/ }));
    expect(screen.getByText('Best: 4')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('radio', { name: /Poison/ }));
    expect(screen.getByText('Best: 0')).toBeInTheDocument();
  });

  it('keeps a separate best score for each mix of settings', () => {
    window.localStorage.setItem('snake.best', JSON.stringify({ 'solid-regular-normal-1': 7 }));
    render(<Snake />);
    expect(screen.getByText('Best: 7')).toBeInTheDocument();
    openSettings();
    fireEvent.click(screen.getByRole('radio', { name: /Small/ }));
    expect(screen.getByText('Best: 0')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('radio', { name: /Regular/ }));
    expect(screen.getByText('Best: 7')).toBeInTheDocument();
  });

  it('remembers the chosen settings', () => {
    const { unmount } = render(<Snake />);
    openSettings();
    fireEvent.click(screen.getByRole('radio', { name: /Fast/ }));
    unmount();
    render(<Snake />);
    openSettings();
    expect(screen.getByRole('radio', { name: /Fast/ })).toBeChecked();
  });

  it('turns with the on-screen arrows', () => {
    render(<Snake />);
    fireEvent.click(screen.getByRole('button', { name: 'Up' }));
    expect(screen.getByRole('button', { name: 'Pause' })).toBeInTheDocument();
  });

  describe('keys', () => {
    const openKeys = () => fireEvent.click(screen.getByRole('button', { name: 'Change keys' }));

    it('rebinds an action by pressing the new key, and remembers it', () => {
      render(<Snake />);
      openKeys();
      fireEvent.click(screen.getByRole('button', { name: /Change the key for Pause/ }));
      expect(screen.getByRole('button', { name: /Change the key for Pause/ })).toHaveTextContent('Press a key…');
      press('p');
      expect(screen.getByRole('button', { name: /Change the key for Pause\. Now P/ })).toBeInTheDocument();
      expect(JSON.parse(window.localStorage.getItem('snake.keys')!).pause).toEqual(['p']);
    });

    it('uses the new key in the game, and no longer the old one', () => {
      render(<Snake />);
      openKeys();
      fireEvent.click(screen.getByRole('button', { name: /Change the key for Pause/ }));
      press('p');
      press('ArrowUp');
      press(' ');
      expect(screen.getByRole('button', { name: 'Pause' })).toBeInTheDocument();
      press('p');
      expect(screen.getByRole('button', { name: 'Resume' })).toBeInTheDocument();
    });

    it('cancels with Escape and leaves the key alone', () => {
      render(<Snake />);
      openKeys();
      fireEvent.click(screen.getByRole('button', { name: /Change the key for Pause/ }));
      press('Escape');
      expect(screen.getByRole('button', { name: /Change the key for Pause\. Now Space/ })).toBeInTheDocument();
    });

    it('swaps when the key is taken and the other action would be left with none', () => {
      render(<Snake />);
      openKeys();
      fireEvent.click(screen.getByRole('button', { name: /Change the key for Restart/ }));
      press(' ');
      expect(screen.getByRole('button', { name: /Change the key for Restart\. Now Space/ })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /Change the key for Pause\. Now Enter/ })).toBeInTheDocument();
    });

    it('goes back to the default keys', () => {
      render(<Snake />);
      openKeys();
      fireEvent.click(screen.getByRole('button', { name: /Change the key for Pause/ }));
      press('p');
      fireEvent.click(screen.getByRole('button', { name: 'Reset keys' }));
      expect(screen.getByRole('button', { name: /Change the key for Pause\. Now Space/ })).toBeInTheDocument();
    });

    it('can be opened while paused but not while playing', () => {
      render(<Snake />);
      press('ArrowUp');
      expect(screen.queryByRole('button', { name: 'Change keys' })).not.toBeInTheDocument();
      press(' ');
      expect(screen.getByRole('button', { name: 'Change keys' })).toBeInTheDocument();
    });
  });
});
