import {bindDropdownPopup, positionDropdownMenu} from 'menu-owner';

// Anchor every toolbar overlay below the toolbar, including wrapped mobile rows.
export function bindToolbarPopover(trigger, popup, dismiss) {
  const anchor = document.createElement('span'), bar = trigger.closest('nav');
  anchor.className = 'toolbar-menu-anchor'; anchor.setAttribute('aria-hidden', 'true'); document.body.append(anchor);
  const place = () => {
    const bounds = trigger.getBoundingClientRect();
    anchor.style.left = bounds.left + 'px'; anchor.style.width = bounds.width + 'px';
    anchor.style.top = bar.getBoundingClientRect().bottom + 'px';
    positionDropdownMenu(anchor, popup);
  };
  window.addEventListener('resize', place); window.addEventListener('scroll', place, true);
  const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(place);
  observer?.observe(bar); observer?.observe(trigger); observer?.observe(popup);
  place();
  const release = bindDropdownPopup(anchor, popup, dismiss);
  return () => {
    release(); observer?.disconnect(); anchor.remove();
    window.removeEventListener('resize', place); window.removeEventListener('scroll', place, true);
  };
}
