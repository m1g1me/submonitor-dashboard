const MAX_TASKS = 20;

async function getNotionTodos(env = process.env, fetcher = fetch) {
  const token = env.DASHBOARD_NOTION_TOKEN?.trim();
  const id = env.DASHBOARD_NOTION_DATA_SOURCE_ID?.trim();
  if (!token || !id) return { status: 'unconfigured' };
  if (!/^(?:[\da-f]{32}|[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12})$/i.test(id)) {
    return { status: 'invalid-config' };
  }

  const statusProperty = env.DASHBOARD_NOTION_STATUS_PROPERTY?.trim() || 'Status';
  const statusType = env.DASHBOARD_NOTION_STATUS_TYPE?.trim() || 'status';
  const doneValue = env.DASHBOARD_NOTION_DONE_VALUE?.trim() || 'Done';
  const dueProperty = env.DASHBOARD_NOTION_DUE_PROPERTY?.trim() || 'Due';
  const statusFilters = {
    status: { status: { does_not_equal: doneValue } },
    select: { select: { does_not_equal: doneValue } },
    checkbox: { checkbox: { equals: false } }
  };
  if (!Object.hasOwn(statusFilters, statusType)) return { status: 'invalid-config' };

  const tasks = [];
  const signal = AbortSignal.timeout(10_000);
  const filter = {
    or: [
      { property: statusProperty, ...statusFilters[statusType] },
      ...(statusType === 'checkbox' ? [] : [
        { property: statusProperty, [statusType]: { is_empty: true } }
      ])
    ]
  };
  const queryFilter = filter.or.length === 1 ? filter.or[0] : filter;
  let cursor;
  try {
    do {
      const response = await fetcher(`https://api.notion.com/v1/data_sources/${id}/query`, {
        method: 'POST',
        redirect: 'error',
        signal,
        headers: {
          Authorization: 'Bearer ' + token,
          'Notion-Version': '2025-09-03',
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          page_size: MAX_TASKS - tasks.length,
          start_cursor: cursor,
          filter: queryFilter
        })
      });
      if ([401, 403, 404].includes(response.status)) return { status: 'unauthorized' };
      if (response.status === 400) return { status: 'invalid-config' };
      if (!response.ok) return { status: 'error' };

      const page = await response.json();
      for (const result of page.results) {
        if (result.object !== 'page' || result.archived || result.in_trash) continue;
        const properties = result.properties ?? {};
        const title = Object.values(properties).find(property => property.type === 'title');
        const name = title?.title.map(part => part.plain_text).join('').trim();
        tasks.push({
          title: name || '無題のタスク',
          due: properties[dueProperty]?.date?.start?.slice(0, 10) ?? ''
        });
      }
      cursor = page.has_more ? page.next_cursor : undefined;
    } while (cursor && tasks.length < MAX_TASKS);

    tasks.sort((a, b) => (a.due || '9999').localeCompare(b.due || '9999'));
    return { status: 'ok', tasks };
  } catch {
    return { status: 'error' };
  }
}

module.exports = { getNotionTodos };
