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
    <button type="button" class="tasks-import-button">ChatGPT 取り込み</button>
    <dialog aria-label="ChatGPT 会話を取り込む">
      <h3>ChatGPT 会話を取り込む</h3>
      <label>エクスポートした会話の JSON
        <input class="tasks-import" type="file" accept=".json,application/json">
      </label>
      <p class="tasks-chat-status" role="status"></p>
      <footer>
        <button type="button" class="tasks-clear">候補を消去</button>
        <form method="dialog"><button>閉じる</button></form>
      </footer>
    </dialog>
  `;

  const dialog = element.querySelector('dialog');
  const notionStatus = element.querySelector('.tasks-notion-status');
  const chatStatus = element.querySelector('.tasks-chat-status');
  const input = element.querySelector('.tasks-import');
  const clear = element.querySelector('.tasks-clear');
  const listeners = new AbortController();
  const storageKey = 'dashboard.chat.reminders';
  const statuses = {
    unconfigured: 'Notion 未設定',
    unauthorized: 'Notion のアクセス権を確認してください',
    'invalid-config': 'Notion の接続設定を確認してください',
    error: 'Notion を取得できません'
  };
  let chatItems = [];
  let notionItems = [];
  let importVersion = 0;
  let refreshTimer;

  try {
    const saved = JSON.parse(localStorage.getItem(storageKey));
    if (Array.isArray(saved)) chatItems = saved.filter(item => typeof item?.title === 'string');
  } catch {
    chatStatus.textContent = '保存済みの候補を読み込めません';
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
    if (listeners.signal.aborted) return;
    notionItems = result.status === 'ok' ? result.tasks : [];
    notionStatus.textContent = result.status === 'ok'
      ? (notionItems.length ? '' : 'Notion に未完了の ToDo はありません')
      : statuses[result.status] ?? statuses.error;
    renderItems();
    refreshTimer = setTimeout(refreshNotion, 5 * 60_000);
  }

  element.querySelector('.tasks-import-button').addEventListener('click', () => dialog.showModal(), { signal: listeners.signal });

  input.addEventListener('change', async () => {
    const file = input.files[0];
    input.value = '';
    if (!file) return;
    const version = ++importVersion;
    if (file.size > 64 * 1024 * 1024) {
      chatStatus.textContent = '64 MB 以下の会話 JSON を選んでください';
      return;
    }
    chatStatus.textContent = '会話を確認中';
    try {
      const text = await file.text();
      if (listeners.signal.aborted || version !== importVersion) return;
      const items = extractChatReminders(JSON.parse(text.replace(/^\uFEFF/, '')));
      localStorage.setItem(storageKey, JSON.stringify(items));
      chatItems = items;
      chatStatus.textContent = items.length ? `ChatGPT の候補 ${items.length}件` : 'リマインダー候補が見つかりません';
      renderItems();
    } catch {
      if (!listeners.signal.aborted && version === importVersion) {
        chatStatus.textContent = '会話 JSON を読み込めません';
      }
    }
  }, { signal: listeners.signal });

  clear.addEventListener('click', () => {
    importVersion++;
    localStorage.removeItem(storageKey);
    chatItems = [];
    chatStatus.textContent = 'ChatGPT の候補を消去しました';
    renderItems();
  }, { signal: listeners.signal });

  renderItems();
  refreshNotion();
  return {
    element,
    dispose() {
      listeners.abort();
      clearTimeout(refreshTimer);
    }
  };
}
