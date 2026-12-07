import { fuseOpts } from '@params';

// PaperMod includes Fuse in the deferred search bundle and preloads this index.
const box = document.getElementById('searchbox');
const input = document.getElementById('searchInput');
const results = document.getElementById('searchResults');
const status = document.getElementById('search-status');
let index;
let timer;

function updateResults() {
  if (!index) return;
  const query = input.value.trim();
  const matches = query ? index.search(query, fuseOpts?.limit ? { limit: fuseOpts.limit } : undefined) : [];
  const rows = matches.map(({ item }) => {
    const row = document.createElement('li');
    const link = document.createElement('a');
    link.href = item.permalink;
    link.textContent = item.title;
    row.append(link);
    return row;
  });
  results.replaceChildren(...rows);
  if (!query) {
    status.textContent = '';
  } else if (matches.length) {
    status.textContent = `找到 ${matches.length} 篇文章。`;
  } else {
    status.textContent = '没有找到相关文章，请换个关键词。';
  }
}

async function loadIndex() {
  box.hidden = false;
  status.textContent = '正在加载搜索索引…';
  input.focus();
  try {
    const response = await fetch('../index.json');
    if (!response.ok) throw new Error('搜索索引请求失败');
    const articles = await response.json();
    if (!Array.isArray(articles)) throw new Error('搜索索引格式错误');
    const options = { keys: ['title', 'permalink', 'summary', 'content'], threshold: 0.4, distance: 100, ignoreLocation: true };
    // Hugo lowercases parameter names. Retain PaperMod's supported Fuse options.
    for (const name of ['keys', 'threshold', 'distance', 'location', 'ignoreLocation', 'isCaseSensitive',
      'includeScore', 'includeMatches', 'minMatchCharLength', 'shouldSort', 'findAllMatches']) {
      const value = fuseOpts?.[name.toLowerCase()];
      if (value !== undefined) options[name] = value;
    }
    index = new Fuse(articles, options);
    clearTimeout(timer);
    updateResults();
  } catch {
    input.readOnly = true;
    status.textContent = '搜索暂时无法使用。请刷新重试，或浏览全部文章。';
  }
}

input.addEventListener('input', () => {
  clearTimeout(timer);
  timer = setTimeout(updateResults, 150);
});

box.addEventListener('keydown', (event) => {
  if (event.isComposing || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
  const active = event.target;
  const row = active.closest('li');
  let target;
  switch (event.key) {
    case 'Escape':
      input.value = '';
      updateResults();
      target = input;
      break;
    case 'ArrowDown':
      target = (active === input ? results.firstElementChild : row?.nextElementSibling)?.firstElementChild;
      break;
    case 'ArrowUp':
      if (row) target = row.previousElementSibling?.firstElementChild ?? input;
      break;
    case 'ArrowRight':
      if (row) active.click();
      return;
  }
  if (target) {
    event.preventDefault();
    target.focus();
  }
});

loadIndex();
