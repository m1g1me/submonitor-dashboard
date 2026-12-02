function extractChatReminders(conversations) {
  if (!Array.isArray(conversations)) throw new TypeError('Expected an array of conversations');
  const recent = conversations.filter(chat => chat?.mapping && typeof chat.mapping === 'object')
    .sort((a, b) => (b.update_time ?? b.create_time ?? 0) - (a.update_time ?? a.create_time ?? 0))
    .slice(0, 10);
  if (conversations.length && !recent.length) throw new TypeError('No ChatGPT conversations found');

  const items = new Map();
  for (const chat of recent) {
    const visited = new Set();
    for (let id = chat.current_node; id && !visited.has(id) && items.size < 20;) {
      visited.add(id);
      const node = Object.hasOwn(chat.mapping, id) ? chat.mapping[id] : null;
      const message = node?.message;
      id = node?.parent;
      if (!['user', 'assistant'].includes(message?.author?.role)) continue;

      for (const part of message.content?.parts ?? []) {
        if (typeof part !== 'string') continue;
        const lines = part.split(/\r?\n/);
        let inFence = false;
        for (const line of lines) {
          if (/^\s*(?:```|~~~)/.test(line)) {
            inFence = !inFence;
            continue;
          }
          if (inFence) continue;
          const text = line.trim().replace(/^[*•-]\s+|^\d+[.)]\s+/, '');
          const explicit = /^(?:(?:todo|reminder|リマインダー?|やること)\s*[:：]|\[ \])\s*(.+)$/i.exec(text);
          const deadline = /(?:\d{4}[-/]\d{1,2}[-/]\d{1,2}|(?:\d{4}年)?\d{1,2}月\d{1,2}日|(?:今日|明日|明後日|今週|来週)(?:の?[月火水木金土日]曜(?:日)?)?)(?=\s*(?:まで|締切)|[\s、。)]|$)|\b\d{4}-\d{2}-\d{2}\b/u.exec(text);
          if (!explicit && !(deadline && /までに|締切|提出|対応|連絡|支払|予約|\bdue\b|\bdeadline\b/i.test(text))) continue;
          const title = (explicit?.[1] ?? text).replace(/[*_]/g, '').trim().slice(0, 120);
          if (!title || items.has(title)) continue;

          const date = deadline?.[0] ?? '';
          const timestamp = message.create_time ?? chat.create_time;
          const dateForRelative = date && /[今明来]/.test(date) && Number.isFinite(timestamp)
            ? new Date(timestamp * 1000).toLocaleDateString('ja-JP') : '';
          items.set(title, {
            title,
            due: dateForRelative ? `${date}（会話日 ${dateForRelative}）` : date
          });
          if (items.size === 20) return [...items.values()];
        }
      }
    }
  }
  return [...items.values()];
}
