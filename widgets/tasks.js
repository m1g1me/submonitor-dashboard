function createTasksWidget() {
  const element = document.createElement('section');
  element.className = 'tasks';
  element.setAttribute('aria-label', 'ToDo とリマインダー');
  element.innerHTML = `
    <div class="list-heading">
      <h2>ToDo・リマインダー</h2>
      <div class="list-pager" hidden>
      <button type="button" aria-label="前のページ">‹</button>
      <output></output>
      <button type="button" aria-label="次のページ">›</button>
    </div>
    </div>
    <p class="tasks-notion-status" role="status">Notion を確認中</p>
    <ul class="tasks-items" aria-label="ToDo とリマインダー" hidden></ul>
  `;

  const notionStatus = element.querySelector('.tasks-notion-status');
  let disposed = false;
  const storageKey = 'dashboard.chat.reminders';
  const statuses = {
    unconfigured: 'Notion 未設定',
    unauthorized: 'Notion のアクセス権を確認してください',
    'invalid-config': 'Notion の接続設定を確認してください',
    error: 'Notion を取得できません'
  };
  let chatItems = [];
  let notionItems = [];
  let refreshTimer;

  try {
    const saved = JSON.parse(localStorage.getItem(storageKey));
    if (Array.isArray(saved)) chatItems = saved.filter(item => typeof item?.title === 'string');
  } catch {
    // Ignore invalid data saved by an earlier version.
  }

  const showItems = createPagedList(element, ({ source, title, due }) => {
    const row = document.createElement('li');
    const badge = document.createElement('span');
    badge.className = 'tasks-source';
    badge.textContent = source;
    const name = document.createElement('span');
    name.className = 'ellipsis';
    name.textContent = name.title = title;
    row.append(badge, name);
    if (due) {
      const deadline = document.createElement('span');
      deadline.className = 'tasks-due ellipsis';
      deadline.textContent = deadline.title = due;
      row.append(deadline);
    }
    return row;
  });

  function renderItems() {
    showItems([
      ...notionItems.map(item => ({ ...item, source: 'Notion' })),
      ...chatItems.map(item => ({ ...item, source: 'ChatGPT' }))
    ]);
  }

  async function refreshNotion() {
    let result;
    try {
      result = await window.dashboard.notionTodos();
    } catch {
      result = { status: 'error' };
    }
    if (disposed) return;
    notionItems = result.status === 'ok' ? result.tasks : [];
    notionStatus.textContent = result.status === 'ok'
      ? (notionItems.length ? '' : 'Notion に未完了の ToDo はありません')
      : statuses[result.status] ?? statuses.error;
    renderItems();
    refreshTimer = setTimeout(refreshNotion, 5 * 60_000);
  }


  renderItems();
  refreshNotion();
  return {
    element,
    dispose() {
      disposed = true;
      clearTimeout(refreshTimer);
    }
  };
}
