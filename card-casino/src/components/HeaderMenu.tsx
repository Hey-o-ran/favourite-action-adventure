import { Fragment, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

export interface MenuItem {
  id: string;
  label: string;
  onSelect: () => void;
  /** True for the page you're on, which is marked for screen readers. */
  current?: boolean;
  /** Makes this a choice among several (like a language), and says whether it is the chosen one. */
  checked?: boolean;
  /** Not available yet: shown dimmed, still reachable by keyboard, and pressing it does nothing (the menu stays open). */
  disabled?: boolean;
  /** A small heading shown above this item, to start a new group. */
  heading?: string;
}

/**
 * A Menu button that opens a page of the header actions over the whole screen. The app stays mounted underneath,
 * so an unfinished hand isn't lost.
 */
export function HeaderMenu({ items, menuLabel = 'Menu', closeLabel = 'Close' }: { items: MenuItem[]; menuLabel?: string; closeLabel?: string }) {
  const [open, setOpen] = useState(false);
  const page = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    // Start on the first item, so the keyboard works straight away.
    page.current?.querySelector<HTMLElement>('[role^="menuitem"]')?.focus();
    // Only the menu page scrolls while it is open.
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = overflow; };
  }, [open]);

  const close = (refocus: boolean) => {
    setOpen(false);
    if (refocus) button.current?.focus();
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (!open) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      close(true);
      return;
    }
    // Tab stays on the menu page instead of reaching the controls hidden behind it.
    if (e.key === 'Tab') {
      const buttons = [...(page.current?.querySelectorAll<HTMLElement>('button') ?? [])];
      const edge = buttons[e.shiftKey ? 0 : buttons.length - 1];
      if (document.activeElement === edge) {
        e.preventDefault();
        buttons[e.shiftKey ? buttons.length - 1 : 0]?.focus();
      }
      return;
    }
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    e.preventDefault();
    const list = [...(page.current?.querySelectorAll<HTMLElement>('[role^="menuitem"]') ?? [])];
    const at = list.indexOf(document.activeElement as HTMLElement);
    const next = e.key === 'ArrowDown' ? (at + 1) % list.length : (at - 1 + list.length) % list.length;
    list[next]?.focus();
  };

  return (
    <div className="menu" onKeyDown={onKeyDown}>
      <button ref={button} className="menu-button" aria-haspopup="dialog" aria-expanded={open} onClick={() => setOpen(true)}>
        <span aria-hidden="true">☰</span> {menuLabel}
      </button>
      {open && createPortal(
        <div className="menu-page" role="dialog" aria-modal="true" aria-label={menuLabel} ref={page}>
          <div className="menu-page-inner">
            <div className="menu-page-top">
              <h2>{menuLabel}</h2>
              <button onClick={() => close(true)}><span aria-hidden="true">✕</span> {closeLabel}</button>
            </div>
            <div className="menu-list" role="menu" aria-label={menuLabel}>
              {items.map((item) => (
                <Fragment key={item.id}>
                  {item.heading && (
                    <div className="menu-heading" role="presentation">
                      {item.heading}
                    </div>
                  )}
                  <button
                    role={item.checked === undefined ? 'menuitem' : 'menuitemradio'}
                    aria-checked={item.checked}
                    aria-current={item.current ? 'page' : undefined}
                    aria-disabled={item.disabled ? true : undefined}
                    className={[item.checked && 'checked', item.disabled && 'unavailable'].filter(Boolean).join(' ') || undefined}
                    onClick={() => {
                      if (item.disabled) return;
                      close(false);
                      item.onSelect();
                    }}
                  >
                    {item.label}
                  </button>
                </Fragment>
              ))}
            </div>
          </div>
        </div>,
        document.body,
      )}
    </div>
  );
}
