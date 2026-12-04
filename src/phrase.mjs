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

// Up to three example phrases, each a published category and a published area that share a listing.
// The same edition always gives the same examples. No model call, no result counts.
export function examplePhrases(rows, limit = 3) {
  const labels = {categories: [...new Set(rows.map(row => row.category))], areas: [...new Set(rows.map(row => row.area))]};
  const order = (a, b) => a.localeCompare(b, 'en-SG');
  const phrases = [...new Set([...rows].sort((a, b) => order(a.category, b.category) || order(a.area, b.area))
    .map(row => row.category + ' in ' + row.area))];
  return phrases.filter(phrase => {
    const hit = phraseFilters(phrase, labels);
    return hit.category && hit.area && !hit.query;
  }).slice(0, limit);
}
