/**
 * Small DOM helpers shared by the dashboard panels.
 */

export function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

/**
 * Items for a `<dl class="stat-grid">`: a label, a large value, an
 * optional line of detail under it and an optional key for styling.
 *
 * @param {Array<[string, string, string?, string?]>} items
 */
export function statItems(items) {
  return items.map(([term, value, detail, key]) => {
    const item = element('div', 'stat-grid__item');
    if (key) item.dataset.key = key;
    item.append(element('dt', '', term), element('dd', 'stat-grid__value', value));
    if (detail) item.append(element('dd', 'stat-grid__detail', detail));
    return item;
  });
}
