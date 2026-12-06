import {createDesignIcon} from 'design-icons';
import {examplePhrases, phraseFilters} from '../src/phrase.mjs';

export function mountBrowseBrief(form, {rows, phraseLabels, onApply}) {
  const field = document.createElement('label');
  field.textContent = 'Filter by neighbourhood, category or opening brief';
  const input = document.createElement('input');
  input.type = 'text';
  input.id = 'browse-brief-input';
  input.name = 'brief';
  input.placeholder = 'e.g. food & drink in Tiong Bahru, plant shop…';
  input.autocomplete = 'off';
  field.append(input);

  const preview = document.createElement('p');
  preview.id = 'browse-brief-preview';
  preview.setAttribute('role', 'status');
  preview.hidden = true;

  function updatePreview() {
    if (!input.value.trim()) {
      preview.textContent = '';
      preview.hidden = true;
      return;
    }
    const parsed = phraseFilters(input.value, phraseLabels);
    const parts = [];
    if (parsed.category) parts.push('Category: ' + parsed.category);
    if (parsed.area) parts.push('Area: ' + parsed.area);
    if (parsed.query) parts.push('Search: ' + parsed.query);
    preview.textContent = parts.join(' · ');
    preview.hidden = !parts.length;
  }
  input.addEventListener('input', updatePreview);

  const prompts = document.createElement('div');
  prompts.className = 'board-discovery-prompts';
  for (const phrase of examplePhrases(rows)) {
    const chip = document.createElement('button');
    chip.type = 'button';
    chip.className = 'agentic-toolbar-item touch-action';
    chip.textContent = phrase;
    chip.addEventListener('click', () => {
      input.value = phrase;
      updatePreview();
      input.focus();
    });
    prompts.append(chip);
  }
  prompts.hidden = !prompts.children.length;

  const actions = document.createElement('div');
  actions.className = 'board-discovery-actions';
  const applyBtn = document.createElement('button');
  applyBtn.type = 'submit';
  applyBtn.className = 'agentic-toolbar-item touch-action';
  applyBtn.append(createDesignIcon('Search'), 'Apply brief');
  actions.append(applyBtn);

  form.addEventListener('submit', event => {
    event.preventDefault();
    onApply(phraseFilters(input.value, phraseLabels));
  });
  form.append(field, prompts, preview, actions);

  return {
    setVisible(visible) { form.hidden = !visible; },
    reset() { input.value = ''; updatePreview(); },
  };
}
