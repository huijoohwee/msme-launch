import {createMenuIndicator, createMenuSection, MENU_CLASS_NAME, menuOptionClassName} from 'menu-owner';
import {createDesignIcon} from 'design-icons';
import {readFilter, setFilter} from './filter-values.mjs';
import {bindToolbarPopover} from './toolbar-popover.mjs';

// Shared menu behavior with the native multiple select as the only filter state.
export function mountToolbarMultiSelect(searchTrigger, {label, icon, select, planning, onMalaysia, onSingapore, onOverview, single = false}) {
  const field = select.closest('label');
  for (const node of [...field.childNodes]) if (node.nodeType === Node.TEXT_NODE) node.remove();
  field.classList.add('toolbar-filter-field'); searchTrigger.before(field);
  const initial = select.value;
  select.multiple = !single; select.classList.add('agentic-select-source'); select.tabIndex = -1;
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
  if (single) text.className = 'agentic-menu-label';
  const chevron = createMenuIndicator('chevron', 'Show choices'), compact = matchMedia('(max-width:600px)');
  const syncChevron = () => chevron.toggleAttribute('hidden', compact.matches);
  compact.addEventListener('change', syncChevron); syncChevron();
  trigger.append(createDesignIcon(icon), text);
  if (!single) trigger.append(chevron);
  select.after(trigger);
  let menu = null, release, showAllPlanning = false, showMalaysia = false;
  let malaysiaStates, malaysiaError = false, overview = 'Singapore';
  const expandedStates = new Set(), expandedDun = new Set();
  function close(focus = false) {
    release?.(); release = undefined; menu?.remove(); menu = null;
    trigger.setAttribute('aria-expanded', 'false'); trigger.removeAttribute('aria-controls');
    if (focus && trigger.isConnected) trigger.focus({preventScroll:true});
  }
  function refresh() {
    const value = readFilter(select), values = Array.isArray(value) ? value : value ? [value] : [];
    if (values.length) overview = null;
    trigger.toggleAttribute('data-active', values.length > 0 || Boolean(overview && overview !== 'Singapore'));
    if (single) text.textContent = !values.length && overview && overview !== 'Singapore'
      ? overview : select.selectedOptions[0]?.label ?? label;
    trigger.setAttribute('aria-label', label + (!single && values.length ? ': ' + values.join(', ') : ''));
    trigger.title = label + ': ' + (values.join(', ') || 'All');
    if (!menu) return;
    for (const choice of menu.querySelectorAll('[role="menuitemcheckbox"], [role="menuitemradio"], [data-overview]')) {
      const checked = choice.dataset.overview ? choice.dataset.overview === overview : choice.hasAttribute('data-planning-toggle') ? showAllPlanning : choice.value ? values.includes(choice.value) : !values.length;
      if (choice.dataset.overview) choice.setAttribute('aria-current', String(checked));
      else choice.setAttribute('aria-checked', String(checked));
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
      function action(name, tag, activate, parent = options, description = '') {
        const item = document.createElement('li'), choice = document.createElement('button');
        const title = document.createElement('span');
        item.setAttribute('role', 'none'); choice.type = 'button'; choice.tabIndex = -1;
        choice.setAttribute('role', 'menuitem'); choice.setAttribute('aria-label', name);
        choice.className = menuOptionClassName(false) + ' touch-action';
        title.className = 'agentic-menu-label'; title.textContent = name + (description ? ' · ' + description : ''); choice.append(title);
        if (description) choice.setAttribute('aria-description', description);
        if (tag) {
          const badge = document.createElement('span'); badge.className = 'planning-area-tag';
          badge.textContent = tag; choice.append(badge);
        }
        choice.addEventListener('click', activate); item.append(choice); parent.append(item);
        return choice;
      }
      if (onOverview) {
        for (const [name, label] of [['Singapore','Singapore (Default)'], ['West Malaysia','West Malaysia'], ['East Malaysia','East Malaysia']]) {
          const choice = action(label, '', () => {
            setFilter(select, '');
            select.dispatchEvent(new Event('input', {bubbles:true}));
            select.dispatchEvent(new Event('change', {bubbles:true}));
            overview = name; refresh(); onOverview(name); close(true);
          });
          choice.dataset.overview = name;
          choice.append(createMenuIndicator('check', 'Selected'));
        }
      }
      const chooseMalaysia = (...args) => { overview = null; onMalaysia?.(...args); };
      if (onMalaysia) {
        const country = createMenuSection({id:menu.id + '-malaysia', label:'Malaysia', description:'Adm 0', expanded:showMalaysia,
          onExpandedChange: expanded => { showMalaysia = expanded; if (expanded) void fillMalaysia(); }});
        options.append(country.element);
        function renderMalaysia() {
          country.group.replaceChildren();
          action('All Malaysia', '', () => { chooseMalaysia(); close(true); }, country.group);
          for (const [index, state] of [...malaysiaStates].sort((a,b) => a.name.localeCompare(b.name)).entries()) {
            const section = createMenuSection({id:menu.id + '-malaysia-state-' + index, label:state.name,
              description:'Adm 1', expanded:expandedStates.has(state.name),
              onExpandedChange: expanded => expanded ? expandedStates.add(state.name) : expandedStates.delete(state.name)});
            action('All ' + state.name, '', () => { chooseMalaysia(state.name); close(true); }, section.group);
            for (const district of state.districts) action(district.name, '', () => {
              chooseMalaysia(state.name, district.name); close(true);
            }, section.group, 'Adm 2');
            {
              let loaded = false, loading = false;
              const dun = createMenuSection({id:menu.id + '-malaysia-dun-' + index, label:'DUN constituencies',
                description:'Adm 3', expanded:expandedDun.has(state.name),
                onExpandedChange: expanded => {
                  if (expanded) { expandedDun.add(state.name); void fillDun(); }
                  else expandedDun.delete(state.name);
                }});
              async function fillDun() {
                if (loaded || loading) return;
                loading = true;
                try {
                  const {loadMalaysiaConstituencies} = await import('./malaysia-areas.mjs');
                  const {features} = await loadMalaysiaConstituencies(state.name);
                  if (!dun.element.isConnected) return;
                  dun.group.replaceChildren();
                  for (const {properties:{name}} of features) action(name, '', () => {
                    chooseMalaysia(state.name, null, name); close(true);
                  }, dun.group);
                  if (!features.length) {
                    const note = document.createElement('li');
                    note.textContent = 'No state assembly constituencies';
                    dun.group.append(note);
                  }
                  loaded = true;
                } catch (error) {
                  console.error('Malaysia constituencies unavailable', error);
                  if (dun.element.isConnected) {
                    dun.group.replaceChildren();
                    action('Retry DUN constituencies', '', () => { void fillDun(); }, dun.group);
                  }
                } finally { loading = false; }
              }
              section.group.append(dun.element);
              if (expandedDun.has(state.name)) queueMicrotask(() => { void fillDun(); });
            }
            country.group.append(section.element);
          }
        }
        async function fillMalaysia() {
          if (!malaysiaStates) {
            const opened = menu;
            try { malaysiaStates = (await import('./malaysia-areas.mjs')).malaysiaStates; malaysiaError = false; }
            catch (error) { console.error('Malaysia areas unavailable', error); malaysiaError = true; }
            if (menu !== opened || !country.element.isConnected) return;
          }
          if (malaysiaError) {
            country.group.replaceChildren();
            action('Retry Malaysia areas', '', () => { void fillMalaysia(); }, country.group);
          } else renderMalaysia();
        }
        if (showMalaysia) queueMicrotask(() => { if (country.element.isConnected) void fillMalaysia(); });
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
        choice.setAttribute('role', single ? 'menuitemradio' : 'menuitemcheckbox'); choice.setAttribute('aria-label', option.label); choice.disabled = option.disabled;
        if (option.value && planning?.length) choice.setAttribute('aria-description', (option.dataset.region || 'Region unavailable') + (option.dataset.noVenues ? ', no venues' : ''));
        title.className = 'agentic-menu-label'; title.textContent = option.label; choice.append(title);
        if (option.value && planning?.length) {
          const tag = document.createElement('span'); tag.className = 'planning-area-tag'; tag.textContent = option.dataset.region || 'Region unavailable'; choice.append(tag);
          if (option.dataset.noVenues) { const empty = document.createElement('span'); empty.className = 'planning-area-tag'; empty.textContent = 'No venues'; choice.append(empty); }
        }
        choice.append(createMenuIndicator('check', 'Selected'));
        choice.addEventListener('click', () => {
          overview = option.value ? null : 'Singapore';
          onSingapore?.(option.value, option.dataset.region);
          if (single) {
            setFilter(select, option.value);
            select.dispatchEvent(new Event('input', {bubbles:true}));
            select.dispatchEvent(new Event('change', {bubbles:true}));
            if (!option.value) onOverview?.('Singapore');
            close(true); return;
          }
          const current = readFilter(select), values = new Set(Array.isArray(current) ? current : current ? [current] : []);
          if (!option.value) values.clear(); else if (values.has(option.value)) values.delete(option.value); else values.add(option.value);
          setFilter(select, [...values]);
          select.dispatchEvent(new Event('input', {bubbles:true}));
          select.dispatchEvent(new Event('change', {bubbles:true}));
          if (!option.value) onOverview?.('Singapore');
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
