// Turns a typed phrase into the existing category and area filters.
// A category or area counts only when its words match a published label exactly (case-insensitive).
// Words that match no label stay in the query for name search. No model call.
const connectors = new Set(['in', 'at', 'near', 'for']);
const lower = text => text.toLocaleLowerCase('en-SG');

export function phraseFilters(text, {categories = [], areas = []} = {}) {
  const words = String(text ?? '').trim().split(/\s+/).filter(Boolean);
  const folded = words.map(lower);
  // Longest labels first, so "Tiong Bahru" wins over a shorter label inside it.
  const labels = [
    ...categories.map(label => ({kind: 'category', label})),
    ...areas.map(label => ({kind: 'area', label})),
  ].map(item => ({...item, parts: lower(item.label).trim().split(/\s+/)}))
    .sort((a, b) => b.parts.length - a.parts.length);
  const filters = {};
  const used = new Array(words.length).fill(false);
  for (let i = 0; i < words.length;) {
    const hit = labels.find(item => !filters[item.kind] && item.parts.every((part, k) => folded[i + k] === part));
    if (!hit) { i += 1; continue; }
    filters[hit.kind] = hit.label;
    used.fill(true, i, i + hit.parts.length);
    i += hit.parts.length;
  }
  // A connector such as "in" goes only when it sits beside a matched label.
  const query = words.filter((word, i) => !used[i] &&
    !(connectors.has(folded[i]) && ((i > 0 && used[i - 1]) || (used[i + 1]))));
  return {category: filters.category ?? '', area: filters.area ?? '', query: query.join(' ')};
}
