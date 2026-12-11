// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import '@testing-library/jest-dom/vitest';
import { HeaderMenu, type MenuItem } from './HeaderMenu';

afterEach(() => cleanup());

const items = (onSelect = vi.fn()): MenuItem[] => [
  { id: 'a', label: 'First', onSelect },
  { id: 'b', label: 'Second', onSelect, current: true },
  { id: 'c', label: 'Third', onSelect },
];

const menuButton = () => screen.getByRole('button', { name: /menu/i });

describe('header menu', () => {
  it('starts closed, and opens a list of every item', async () => {
    const user = userEvent.setup();
    render(<HeaderMenu items={items()} />);
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
    expect(menuButton()).toHaveAttribute('aria-expanded', 'false');

    await user.click(menuButton());
    expect(menuButton()).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getAllByRole('menuitem').map((i) => i.textContent)).toEqual(['First', 'Second', 'Third']);
  });

  it('marks the page you are on', async () => {
    const user = userEvent.setup();
    render(<HeaderMenu items={items()} />);
    await user.click(menuButton());
    expect(screen.getByRole('menuitem', { name: 'Second' })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('menuitem', { name: 'First' })).not.toHaveAttribute('aria-current');
  });

  it('runs the item you pick and then closes', async () => {
    const onSelect = vi.fn();
    const user = userEvent.setup();
    render(<HeaderMenu items={items(onSelect)} />);
    await user.click(menuButton());
    await user.click(screen.getByRole('menuitem', { name: 'Third' }));
    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
  });

  it('shows an item that is not available yet as dimmed, and pressing it does nothing', async () => {
    const onSelect = vi.fn();
    const user = userEvent.setup();
    render(<HeaderMenu items={[...items(), { id: 'soon', label: 'Coming soon', onSelect, disabled: true }]} />);
    await user.click(menuButton());
    const soon = screen.getByRole('menuitem', { name: 'Coming soon' });
    expect(soon).toHaveAttribute('aria-disabled', 'true');
    expect(soon).toHaveClass('unavailable');
    await user.click(soon);
    expect(onSelect).not.toHaveBeenCalled();
    expect(screen.getByRole('menu')).toBeInTheDocument(); // the menu stays open
    expect(screen.getByRole('menuitem', { name: 'First' })).not.toHaveAttribute('aria-disabled');
  });

  it('still lets the keyboard reach an item that is not available yet', async () => {
    const user = userEvent.setup();
    render(<HeaderMenu items={[{ id: 'a', label: 'First', onSelect: vi.fn() }, { id: 'soon', label: 'Coming soon', onSelect: vi.fn(), disabled: true }]} />);
    await user.click(menuButton());
    await user.keyboard('{ArrowDown}');
    expect(screen.getByRole('menuitem', { name: 'Coming soon' })).toHaveFocus(); // so a screen reader can say it is unavailable
    await user.keyboard('{Enter}');
    expect(screen.getByRole('menu')).toBeInTheDocument();
  });

  it('opens as a page of its own with a button to close it', async () => {
    const user = userEvent.setup();
    render(<HeaderMenu items={items()} />);
    await user.click(menuButton());
    expect(screen.getByRole('dialog', { name: 'Menu' })).toHaveAttribute('aria-modal', 'true');
    await user.click(screen.getByRole('button', { name: 'Close' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(menuButton()).toHaveFocus();
  });

  it('keeps Tab on the menu page', async () => {
    const user = userEvent.setup();
    render(<HeaderMenu items={items()} />);
    await user.click(menuButton());
    screen.getByRole('menuitem', { name: 'Third' }).focus();
    await user.tab();
    expect(screen.getByRole('button', { name: 'Close' })).toHaveFocus();
    await user.tab({ shift: true });
    expect(screen.getByRole('menuitem', { name: 'Third' })).toHaveFocus();
  });

  it('stays open when you press inside it, between items', async () => {
    const user = userEvent.setup();
    render(<HeaderMenu items={items()} />);
    await user.click(menuButton());
    await user.click(screen.getByRole('menu'));
    expect(screen.getByRole('menu')).toBeInTheDocument();
  });

  it('works from the keyboard: starts on the first item, arrows move, Escape closes and returns to the button', async () => {
    const user = userEvent.setup();
    render(<HeaderMenu items={items()} />);
    await user.click(menuButton());
    expect(screen.getByRole('menuitem', { name: 'First' })).toHaveFocus();

    await user.keyboard('{ArrowDown}');
    expect(screen.getByRole('menuitem', { name: 'Second' })).toHaveFocus();
    await user.keyboard('{ArrowUp}{ArrowUp}');
    expect(screen.getByRole('menuitem', { name: 'Third' })).toHaveFocus(); // wraps round

    await user.keyboard('{Escape}');
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
    expect(menuButton()).toHaveFocus();
  });
});
