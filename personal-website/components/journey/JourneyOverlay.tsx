'use client';

import { createPortal } from 'react-dom';
import { closeBenchJourney } from '../concept/bench/benchStore';
import { Gallery } from '../film/photos/Gallery';

import styles from './Journey.module.css';

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), ' +
  'select:not([disabled]), textarea:not([disabled]), ' +
  '[tabindex]:not([tabindex="-1"])';

/**
 * The overlay owns the body scroll lock exclusively: this flag stops a double
 * mount from double-locking, and a lock already held by someone else (the
 * shared Modal sets the same property) is left exactly as found.
 */
let scrollLocked = false;

/**
 * All of the overlay's mount work in one ref callback with a cleanup — the
 * React 19 replacement for a mount effect. Module-level so its identity is
 * stable and React runs it exactly once per mount.
 *
 * On mount: remember the focused trigger, make the Bench inert for readers
 * and pointers alike, lock body scroll, trap
 * Tab inside the overlay, and move focus onto the dialog itself. The cleanup
 * undoes each one and hands focus back to the trigger.
 */
function mountOverlay(element: HTMLDivElement | null) {
  if (!element) {
    return;
  }

  const trigger =
    document.activeElement instanceof HTMLElement
      ? document.activeElement
      : null;
  const benchRoot = document.querySelector('[data-bench-root]');
  benchRoot?.setAttribute('inert', '');
  document.documentElement.setAttribute('data-journey-open', '');

  const ownsScrollLock =
    !scrollLocked && document.body.style.overflow !== 'hidden';

  if (ownsScrollLock) {
    scrollLocked = true;
    document.body.style.overflow = 'hidden';
  }

  const trapTab = (event: KeyboardEvent) => {
    if (
      event.key !== 'Tab' ||
      !element.isConnected ||
      element.querySelector('dialog[open]')
    ) {
      return;
    }

    const items = Array.from(
      element.querySelectorAll<HTMLElement>(FOCUSABLE),
    ).filter(
      (item) =>
        item.getClientRects().length &&
        getComputedStyle(item).visibility !== 'hidden',
    );

    if (items.length === 0) {
      event.preventDefault();
      element.focus();
      return;
    }

    const active = document.activeElement;
    const wrapFrom = event.shiftKey ? items[0] : items[items.length - 1];

    if (active === wrapFrom || !element.contains(active)) {
      event.preventDefault();
      (event.shiftKey ? items[items.length - 1] : items[0]).focus();
    }
  };

  /*
   * On `document`, not the overlay element: a listener on the element only
   * ever hears keys targeted at its own descendants, so the recapture branch
   * below would never fire. Focus really can fall to <body> mid-journey — a
   * pager button that disables itself while focused drops focus there — and
   * from body a Tab must be pulled back into the dialog, not walk the page.
   */
  document.addEventListener('keydown', trapTab);

  element.focus();

  return () => {
    document.removeEventListener('keydown', trapTab);

    if (ownsScrollLock) {
      scrollLocked = false;
      document.body.style.overflow = '';
    }

    benchRoot?.removeAttribute('inert');
    document.documentElement.removeAttribute('data-journey-open');
    trigger?.focus();
  };
}

/**
 * The Bench's full-viewport journey surface: the same <Gallery /> the direct
 * /journey route renders, portalled to <body> because the bench shell clips
 * overflow. Its opaque surface keeps pointer events away from the bench.
 */
export function JourneyOverlay() {
  return createPortal(
    <div
      aria-label="Tyler’s journey"
      aria-modal="true"
      className={styles.overlay}
      ref={mountOverlay}
      role="dialog"
      tabIndex={-1}
    >
      <Gallery onExit={closeBenchJourney} />
    </div>,
    document.body,
  );
}
