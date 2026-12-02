function createPagedList(section, renderItem) {
  const list = section.querySelector('ul');
  const controls = section.querySelector('.list-pager');
  const previous = controls.querySelector('button:first-child');
  const next = controls.querySelector('button:last-child');
  const counter = controls.querySelector('output');
  const pageSize = 2;
  let items = [];
  let page = 0;

  function render() {
    const pages = Math.max(1, Math.ceil(items.length / pageSize));
    page = Math.min(Math.max(0, page), pages - 1);
    list.replaceChildren(...items.slice(page * pageSize, (page + 1) * pageSize).map(renderItem));
    list.hidden = items.length === 0;
    controls.hidden = pages === 1;
    previous.disabled = page === 0;
    next.disabled = page === pages - 1;
    counter.textContent = `${page + 1}/${pages}`;
  }

  previous.addEventListener('click', () => { page--; render(); });
  next.addEventListener('click', () => { page++; render(); });
  return newItems => { items = newItems; render(); };
}
