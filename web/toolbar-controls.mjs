import {enhanceSelect} from 'dropdown-owner';
import {MENU_CLASS_NAME, menuOptionClassName, createMenuIndicator} from 'menu-owner';
import {createDesignIcon} from 'design-icons';
import {mountToolbarMultiSelect} from './toolbar-multi-select.mjs';
import {bindToolbarPopover} from './toolbar-popover.mjs';

// Map options share the same controls and state as the map session.
export function setMapOptionChecked(control, checked) {
  const attribute = control.getAttribute('role') === 'menuitemcheckbox' ? 'aria-checked' : 'aria-pressed';
  control.setAttribute(attribute, String(checked));
  if (attribute === 'aria-checked') {
    control.className = menuOptionClassName(checked);
    control.querySelector('.agentic-menu-mark')?.remove();
    if (checked) {
      const mark = createMenuIndicator('check', 'Selected');
      mark.setAttribute('aria-hidden', 'true'); control.append(mark);
    }
  }
}
export function mountMapFilterOptions(options) {
  for (const id of ['map-area-filter', 'map-badges-toggle']) {
    const control = document.getElementById(id);
    control.className = menuOptionClassName(false);
    control.setAttribute('role', 'menuitemcheckbox');
    const checked = control.getAttribute('aria-pressed') === 'true';
    control.removeAttribute('aria-pressed'); setMapOptionChecked(control, checked);
    options.append(control);
  }
}

function mountPopup(trigger, popup, {onOpen, onClose, focus, recoverFocus} = {}) {
  let release;
  function close(restoreFocus = false) {
    release?.(); release = undefined; popup.hidden = true; onClose?.();
    trigger.setAttribute('aria-expanded', 'false'); trigger.removeAttribute('aria-controls');
    if (restoreFocus && trigger.isConnected) trigger.focus({preventScroll:true});
  }
  function open() {
    if (!popup.hidden) return;
    popup.hidden = false; onOpen?.();
    trigger.setAttribute('aria-expanded', 'true'); trigger.setAttribute('aria-controls', popup.id);
    release = bindToolbarPopover(trigger, popup, close);
  }
  trigger.addEventListener('click', event => {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    if (popup.hidden) { open(); focus?.(); } else close(true);
  });
  popup.addEventListener('focusout', () => setTimeout(() => {
    // Switching travel modes can remove the focused control during rendering.
    if (!popup.hidden && document.activeElement === document.body && recoverFocus) { recoverFocus(); return; }
    if (!popup.hidden && !popup.contains(document.activeElement) && document.activeElement !== trigger) close();
  }, 0));
  return {open, close};
}

function mountMapPopup() {
  const mapTrigger = document.getElementById('browse-map');
  mapTrigger.setAttribute('aria-expanded', 'false'); mapTrigger.setAttribute('aria-haspopup', 'menu'); mapTrigger.append(createDesignIcon('ChevronDown'));
  mapTrigger.addEventListener('click', event => {
    if (!document.getElementById('map-dock').hidden && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) event.preventDefault();
  });
  const mapPopup = document.createElement('section'); mapPopup.id = 'map-options-popup';
  mapPopup.className = MENU_CLASS_NAME + ' agentic-menu-popup map-options-popup';
  mapPopup.setAttribute('role', 'menu'); mapPopup.setAttribute('aria-label', 'Map options');
  mapPopup.hidden = true; mapPopup.textContent = 'Loading map controls…'; document.body.append(mapPopup);
  mountPopup(mapTrigger, mapPopup, {
    focus: () => mapPopup.querySelector('button:not(:disabled)')?.focus({preventScroll:true}),
  });
}
function mountShortlistPopup() {
  const shortlist = document.getElementById('shortlist'), shortlistTrigger = document.getElementById('shortlist-toggle');
  const shortlistPopup = document.createElement('section');
  shortlistPopup.id = 'shortlist-popup'; shortlistPopup.className = MENU_CLASS_NAME + ' agentic-menu-popup shortlist-popup';
  shortlistPopup.setAttribute('role', 'region'); shortlistPopup.setAttribute('aria-label', 'Shortlist');
  shortlistPopup.hidden = true; shortlistPopup.append(shortlist); document.body.append(shortlistPopup);
  shortlistTrigger.hidden = false;
  mountPopup(shortlistTrigger, shortlistPopup, {onOpen: () => { shortlist.open = true; }, focus: () => shortlist.querySelector('summary').focus()});
}
// The original selects and search input remain the authoritative filter controls.
export function mountToolbarControls(searchTrigger, search, fields, travel, travelAvailable, onMalaysia, onSingapore, onOverview) {
  const nav = searchTrigger.closest('nav');
  nav.dataset.venueNavigation = '';
  const travelTrigger = document.getElementById('travel-toggle');
  const controls = fields.map(field => mountToolbarMultiSelect(travelTrigger, {...field, onMalaysia:field.select.id === 'area' ? onMalaysia : null, onSingapore:field.select.id === 'area' ? onSingapore : null, onOverview:field.select.id === 'area' ? onOverview : null}));

  const travelPopup = document.createElement('section');
  travelPopup.id = 'travel-popup'; travelPopup.className = MENU_CLASS_NAME + ' agentic-menu-popup travel-popup';
  travelPopup.setAttribute('role', 'region'); travelPopup.setAttribute('aria-label', 'Travel time controls');
  travelPopup.hidden = true; travelPopup.append(travel); document.body.append(travelPopup);
  travelTrigger.hidden = !travelAvailable;
  const travelControl = mountPopup(travelTrigger, travelPopup, {
    onOpen: () => { const details = travel.querySelector('.reach-settings'); if (details) details.open = true; },
    focus: () => travel.querySelector('.reach-settings > summary')?.focus({preventScroll:true}),
    recoverFocus: () => travel.querySelector('.reach-settings > summary')?.focus({preventScroll:true}),
  });
  travelPopup.addEventListener('keydown', event => {
    if (event.key === 'Escape' && event.target.matches('input, textarea, select')) { event.preventDefault(); event.stopPropagation(); travelControl.close(true); }
  });

  const field = search.closest('label'), label = field.textContent.trim();
  search.setAttribute('aria-label', label);
  for (const node of [...field.childNodes]) if (node.nodeType === Node.TEXT_NODE) node.remove();
  const popup = document.createElement('section');
  popup.id = 'venue-search-popup'; popup.className = MENU_CLASS_NAME + ' agentic-menu-popup venue-search-popup';
  popup.setAttribute('role', 'search'); popup.setAttribute('aria-label', 'Venue search');
  popup.hidden = true; popup.append(field); document.body.append(popup);
  searchTrigger.hidden = false;
  const nativeFocus = search.focus.bind(search);
  const searchPopup = mountPopup(searchTrigger, popup, {
    onOpen: () => search.setAttribute('data-selection-target', 'venues.search'),
    onClose: () => search.removeAttribute('data-selection-target'),
    focus: () => nativeFocus(),
  });
  search.focus = options => { searchPopup.open(); nativeFocus(options); };
  search.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !event.isComposing) { event.preventDefault(); event.stopPropagation(); searchPopup.close(true); }
  });
  const refresh = () => searchTrigger.toggleAttribute('data-active', Boolean(search.value));
  search.addEventListener('input', refresh); refresh();
  const bar = document.querySelector('.app-bar');
  const updateOffset = () => document.documentElement.style.setProperty('--app-bar-height', bar.offsetHeight + 'px');
  if (typeof ResizeObserver !== 'undefined') new ResizeObserver(updateOffset).observe(bar);
  else window.addEventListener('resize', updateOffset);
  updateOffset();
  return [...controls, {refresh}, {refresh: () => travelTrigger.toggleAttribute('data-active', Boolean(document.getElementById('travel-enabled')?.checked))}];
}

export function mountBrowseFilters({review, state, mapSession, render, reachPanel, hasCoordinates}) {
  const $ = id => document.getElementById(id);
  mountMapPopup(); mountShortlistPopup();
  const controls = (review ? ['sort'] : ['category', 'sort']).map(id => enhanceSelect($(id)));
  const onMalaysia = (area, district, constituency) => {
    if (!state.mapMode) { location.hash = 'map'; render(); }
    void mapSession().focusMalaysia(area, district, constituency);
  };
  const onSingapore = (name, region) => mapSession().focusSingapore(name, region);
  const onOverview = name => {
    if (!state.mapMode) { location.hash = 'map'; render(); }
    void mapSession().focusOverview(name);
  };
  if (!review) controls.push(mountToolbarMultiSelect($('travel-toggle'), {
    label:'Area', icon:'Pin', select:$('area'), onMalaysia, onSingapore, onOverview, single:true,
  }));
  else controls.push(...mountToolbarControls($('venue-search-toggle'), $('search'), [
    {label:'Area', icon:'Pin', select:$('area'), planning:review.planningAreas},
    {label:'Category', icon:'LayoutGrid', select:$('category')},
  ], reachPanel, hasCoordinates, onMalaysia, onSingapore, onOverview));
  return controls;
}
