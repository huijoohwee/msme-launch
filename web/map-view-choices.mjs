import {geoView} from 'geo-views';
import {createDesignIcon} from 'design-icons';
import {createMenuIndicator, menuOptionClassName} from 'menu-owner';

// The product exposes the local directory and Geo's two modern views.
export function mountGeoViewChoices(host, {onSelect}) {
  const group = document.createElement('div');
  group.setAttribute('role', 'group');
  group.setAttribute('aria-label', 'Map view');
  const choices = ['offline-directory', '2d-modern', '3d-modern'].map(geoView).map(view => {
    const {id} = view, option = document.createElement('button');
    option.type = 'button'; option.dataset.geoView = id;
    option.setAttribute('role', 'menuitemradio');
    option.append(createDesignIcon(id === '3d-modern' ? 'Globe2' : 'Map'), view.label);
    // Choosing an online view contacts another host, so the choice says so (ML-F26). The Info tab has the full note.
    if (id !== 'offline-directory') {
      const host = document.createElement('span');
      host.className = 'agentic-menu-section-description'; host.dataset.host = new URL(view.styleUrl).hostname;
      option.append(host);
      option.setAttribute('aria-label', view.label); option.setAttribute('aria-describedby', 'online-map-note');
    }
    option.addEventListener('click', () => onSelect(id));
    group.append(option);
    return option;
  });
  host.replaceChildren(group);
  return {
    /** A reason stops the reader from choosing an online view, and says why. */
    sync(id, reason) {
      for (const option of choices) {
        const selected = option.dataset.geoView === id;
        option.disabled = option.dataset.geoView !== 'offline-directory' && Boolean(reason) && !selected;
        const note = option.querySelector('[data-host]');
        if (note) note.textContent = reason || 'Loads from ' + note.dataset.host;
        option.setAttribute('aria-checked', String(selected));
        option.className = menuOptionClassName(selected);
        option.querySelector('.agentic-menu-mark')?.remove();
        if (selected) {
          const mark = createMenuIndicator('check', 'Selected');
          mark.setAttribute('aria-hidden', 'true'); option.append(mark);
        }
      }
    },
  };
}
