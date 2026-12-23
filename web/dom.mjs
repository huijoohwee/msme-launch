export const $ = id => document.getElementById(id);
export const el = (tag, text, cls) => {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  if (cls) node.className = cls;
  return node;
};
export const link = (title, href, cls) => Object.assign(el('a', title, cls), {href});
export const button = (title, cls, action) => {
  const node = el('button', title, cls); node.type = 'button'; node.addEventListener('click', action); return node;
};
