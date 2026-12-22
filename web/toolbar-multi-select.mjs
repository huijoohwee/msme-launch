import {createMenuIndicator, MENU_CLASS_NAME, menuOptionClassName} from 'menu-owner';
import {createDesignIcon} from 'design-icons';
import {readFilter, setFilter} from './filter-values.mjs';
import {bindToolbarPopover} from './toolbar-popover.mjs';

// Shared menu behavior with the native multiple select as the only filter state.
export function mountToolbarMultiSelect(searchTrigger, {label, icon, select, planning, onMalaysia}) {
  const field = select.closest('label');
  for (const node of [...field.childNodes]) if (node.nodeType === Node.TEXT_NODE) node.remove();
  field.classList.add('toolbar-filter-field'); searchTrigger.before(field);
  const initial = select.value;
  select.multiple = true; select.classList.add('agentic-select-source'); select.tabIndex = -1;
  select.setAttribute('aria-hidden', 'true');
  if (planning?.length) {
    const existing = new Map([...select.options].map(option => [option.value, option]));
    for (const {name, region} of planning) {
      let option = existing.get(name);
      if (!option) { option = new Option(name, name); option.dataset.noVenues = 'true'; select.add(option); }
      option.dataset.region = region;
    }
    for (const option of [...select.options].filter(option => option.value).sort((a,b) => a.label.localeCompare(b.label))) select.append(option);
    setFilter(select, initial);
  }
  const trigger = document.createElement('button'), text = document.createElement('span');
  trigger.type = 'button'; trigger.className = 'agentic-toolbar-item toolbar-filter-control';
  trigger.dataset.filterControl = select.id;
  trigger.setAttribute('aria-haspopup', 'menu'); trigger.setAttribute('aria-expanded', 'false');
  text.textContent = label; text.setAttribute('aria-hidden', 'true');
  const chevron = createMenuIndicator('chevron', 'Show choices'), compact = matchMedia('(max-width:600px)');
  const syncChevron = () => chevron.toggleAttribute('hidden', compact.matches);
  compact.addEventListener('change', syncChevron); syncChevron();
  trigger.append(createDesignIcon(icon), text, chevron);
  select.after(trigger);
  let menu = null, release, showAllPlanning = false, showMalaysia = false;
  let malaysiaStates, malaysiaState = null, malaysiaError = false;
  function close(focus = false) {
    release?.(); release = undefined; menu?.remove(); menu = null;
    trigger.setAttribute('aria-expanded', 'false'); trigger.removeAttribute('aria-controls');
    if (focus && trigger.isConnected) trigger.focus({preventScroll:true});
  }
  function refresh() {
    const value = readFilter(select), values = Array.isArray(value) ? value : value ? [value] : [];
    trigger.toggleAttribute('data-active', values.length > 0);
    trigger.setAttribute('aria-label', label + (values.length ? ': ' + values.join(', ') : ''));
    trigger.title = label + ': ' + (values.join(', ') || 'All');
    if (!menu) return;
    for (const choice of menu.querySelectorAll('[role="menuitemcheckbox"]')) {
      const checked = choice.hasAttribute('data-planning-toggle') ? showAllPlanning : choice.value ? values.includes(choice.value) : !values.length;
      choice.setAttribute('aria-checked', String(checked));
      choice.className = menuOptionClassName(checked) + ' touch-action';
      choice.querySelector('.agentic-menu-mark').style.visibility = checked ? 'visible' : 'hidden';
    }
  }
  function open() {
    if (menu) { close(); return; }
    menu = document.createElement('menu'); menu.id = 'toolbar-' + select.id + '-menu';
    menu.className = MENU_CLASS_NAME + ' agentic-menu-popup' + (planning?.length ? ' toolbar-area-menu' : '');
    menu.setAttribute('role', 'menu'); menu.setAttribute('aria-label', label);
    const container = document.createElement('li'), options = document.createElement('ul');
    container.setAttribute('role', 'none'); options.className = 'toolbar-multi-options'; options.setAttribute('role', 'none');
    function populate() {
      options.replaceChildren();
      function action(name, tag, activate, attributes = {}) {
        const item = document.createElement('li'), choice = document.createElement('button');
        const title = document.createElement('span');
        item.setAttribute('role', 'none'); choice.type = 'button'; choice.tabIndex = -1;
        choice.setAttribute('role', 'menuitem'); choice.setAttribute('aria-label', name);
        choice.className = menuOptionClassName(false) + ' touch-action';
        title.className = 'agentic-menu-label'; title.textContent = name; choice.append(title);
        for (const [key, value] of Object.entries(attributes)) choice.setAttribute(key, value);
        if (tag) {
          const badge = document.createElement('span'); badge.className = 'planning-area-tag';
          badge.textContent = tag; choice.append(badge);
        }
        choice.addEventListener('click', activate); item.append(choice); options.append(item);
        return choice;
      }
      if (onMalaysia) {
        action('Malaysia', 'States and districts', async () => {
          showMalaysia = !showMalaysia; malaysiaState = null;
          if (showMalaysia && !malaysiaStates) {
            const opened = menu;
            try { malaysiaStates = (await import('./malaysia-explorer.mjs')).malaysiaStates; }
            catch (error) { console.error('Malaysia areas unavailable', error); malaysiaError = true; }
            if (menu !== opened) return;
          }
          populate(); refresh(); options.querySelector('[data-malaysia-toggle]')?.focus({preventScroll:true});
        }, {'data-malaysia-toggle':'', 'aria-expanded':String(showMalaysia)});
        if (showMalaysia && malaysiaError) action('Retry Malaysia areas', '', () => {
          malaysiaError = false; showMalaysia = false; options.querySelector('[data-malaysia-toggle]')?.click();
        });
        if (showMalaysia && malaysiaStates) {
          action('All Malaysia', '', () => { malaysiaState = null; onMalaysia(); close(true); });
          const selected = malaysiaStates.find(item => item.name === malaysiaState);
          if (selected) {
            action('Back to Malaysia states', '', () => {
              malaysiaState = null; populate(); refresh();
              options.querySelector('[data-malaysia-toggle]')?.focus({preventScroll:true});
            });
            for (const district of selected.districts) action(district.name, selected.name, () => {
              onMalaysia(selected.name, district.name); close(true);
            });
          } else {
            for (const state of [...malaysiaStates].sort((a,b) => a.name.localeCompare(b.name))) {
              action(state.name, 'State or territory', () => {
                malaysiaState = state.name; onMalaysia(state.name); populate(); refresh();
                options.querySelector('[data-malaysia-toggle]')?.focus({preventScroll:true});
              });
            }
          }
        }
      }
      if (planning?.length) {
        const row = document.createElement('li'), toggle = document.createElement('button'), title = document.createElement('span');
        row.setAttribute('role', 'none'); toggle.type = 'button'; toggle.tabIndex = -1;
        toggle.dataset.planningToggle = ''; toggle.setAttribute('role', 'menuitemcheckbox'); toggle.setAttribute('aria-label', 'Show all planning areas');
        title.className = 'agentic-menu-label'; title.textContent = 'Show all planning areas';
        toggle.append(title, createMenuIndicator('check', 'Selected'));
        toggle.addEventListener('click', () => { showAllPlanning = !showAllPlanning; populate(); refresh(); options.querySelector('[data-planning-toggle]')?.focus({preventScroll:true}); });
        row.append(toggle); options.append(row);
      }
      for (const option of select.options) {
        if (option.hidden || (option.dataset.noVenues && !showAllPlanning && !option.selected)) continue;
        const item = document.createElement('li'), choice = document.createElement('button'), title = document.createElement('span');
        item.setAttribute('role', 'none'); choice.type = 'button'; choice.tabIndex = -1; choice.value = option.value;
        choice.setAttribute('role', 'menuitemcheckbox'); choice.setAttribute('aria-label', option.label); choice.disabled = option.disabled;
        if (option.value && planning?.length) choice.setAttribute('aria-description', (option.dataset.region || 'Region unavailable') + (option.dataset.noVenues ? ', no venues' : ''));
        title.className = 'agentic-menu-label'; title.textContent = option.label; choice.append(title);
        if (option.value && planning?.length) {
          const tag = document.createElement('span'); tag.className = 'planning-area-tag'; tag.textContent = option.dataset.region || 'Region unavailable'; choice.append(tag);
          if (option.dataset.noVenues) { const empty = document.createElement('span'); empty.className = 'planning-area-tag'; empty.textContent = 'No venues'; choice.append(empty); }
        }
        choice.append(createMenuIndicator('check', 'Selected'));
        choice.addEventListener('click', () => {
          const current = readFilter(select), values = new Set(Array.isArray(current) ? current : current ? [current] : []);
          if (!option.value) values.clear(); else if (values.has(option.value)) values.delete(option.value); else values.add(option.value);
          setFilter(select, [...values]);
          select.dispatchEvent(new Event('input', {bubbles:true}));
          select.dispatchEvent(new Event('change', {bubbles:true}));
          refresh();
        });
        item.append(choice); options.append(item);
      }
    }
    populate();
    container.append(options); menu.append(container); document.body.append(menu); refresh();
    trigger.setAttribute('aria-expanded', 'true'); trigger.setAttribute('aria-controls', menu.id);
    release = bindToolbarPopover(trigger, menu, close);
  }
  trigger.addEventListener('click', open);
  trigger.addEventListener('keydown', event => {
    if (!menu && ['ArrowDown','ArrowUp','Home','End'].includes(event.key)) { event.preventDefault(); open(); }
  });
  select.addEventListener('change', refresh); refresh();
  return {refresh};
}
