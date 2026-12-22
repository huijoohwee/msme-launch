import {geoView} from 'geo-views';
import {createDesignIcon} from 'design-icons';
import {createMenuIndicator, menuOptionClassName} from 'menu-owner';

// The product exposes the local directory and Geo's two modern views.
export function mountGeoViewChoices(host, {menu = false, onSelect}) {
  const views = ['offline-directory', '2d-modern', '3d-modern'].map(geoView);
  if (!menu) {
    const select = document.createElement('select');
    select.className = 'agentic-form-control'; select.setAttribute('aria-label', 'Map view');
    for (const view of views) select.add(new Option(view.label, view.id));
    select.addEventListener('change', () => onSelect(select.value)); host.replaceChildren(select);
    return {sync(id, onlineAvailable) {
      select.value = id; select.disabled = !onlineAvailable && id === 'offline-directory';
      for (const option of select.options) option.disabled = option.value !== 'offline-directory' && !onlineAvailable && option.value !== id;
    }};
  }
  const group = document.createElement('div');
  group.setAttribute('role', menu ? 'group' : 'radiogroup');
  group.setAttribute('aria-label', 'Map view');
  const choices = views.map(view => {
    const {id} = view, option = document.createElement('button');
    option.type = 'button'; option.dataset.geoView = id;
    option.setAttribute('role', menu ? 'menuitemradio' : 'radio');
    option.append(createDesignIcon(id === 'offline-directory' ? 'Map' : id === '2d-modern' ? 'Map' : 'Globe2'), view.label);
    option.addEventListener('click', () => onSelect(id));
    group.append(option);
    return option;
  });
  host.replaceChildren(group);
  return {
    sync(id, onlineAvailable) {
      for (const option of choices) {
        const selected = option.dataset.geoView === id;
        option.disabled = option.dataset.geoView !== 'offline-directory' && !onlineAvailable && !selected;
        option.setAttribute('aria-checked', String(selected));
        option.className = menu ? menuOptionClassName(selected) : 'agentic-toolbar-item';
        option.querySelector('.agentic-menu-mark')?.remove();
        if (menu && selected) {
          const mark = createMenuIndicator('check', 'Selected');
          mark.setAttribute('aria-hidden', 'true'); option.append(mark);
        }
      }
    },
  };
}
