// 影音庫：data/archive.json（整理自粉絲試算表）＋ data/custom.json（站長的試算表）
// ＋ data/programs.json（官方節目清單自動同步）
(() => {
  const PAGE_SIZE = 40;
  const NEW_DAYS = 14; // 發布後幾天內顯示「新增」
  const MEMBERS = ['MIYEON', 'MINNIE', 'SOYEON', 'YUQI', 'SHUHUA'];
  const YT = /(?:youtu\.be\/|youtube\.com\/(?:watch\?(?:[^#]*&)?v=|shorts\/|live\/|embed\/))([\w-]{11})/;
  const $ = (s) => document.querySelector(s);
  const esc = (s = '') => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;' }[c]));

  // 連結所屬平台：短標籤給按鈕用，full 給沒有縮圖時的底圖用
  const PLATFORMS = [
    { test: /youtu\.?be/, tag: 'YT', full: 'YouTube' },
    { test: /bilibili|b23\.tv/, tag: 'B站', full: 'bilibili' },
    { test: /weverse\.io/, tag: 'Weverse', full: 'Weverse' },
    { test: /berriz\.in/, tag: 'Berriz', full: 'Berriz' },
  ];
  const platformOf = (url) => PLATFORMS.find(p => p.test.test(url));
  // 以韓國日期計算
  const newSince = new Date(Date.now() + 9 * 3600e3 - NEW_DAYS * 864e5).toISOString().slice(0, 10);

  const state = { c: '', m: '', q: '', year: '', sort: 'new', sub: false, group: true, page: 1 };
  let items = [];
  let categories = [];
  let shown = [];

  // 篩選條件寫進網址，方便分享與返回
  function readUrl() {
    const p = new URLSearchParams(location.search);
    state.c = p.get('c') || '';
    state.m = MEMBERS.includes(p.get('m')) ? p.get('m') : '';
    state.q = p.get('q') || '';
    state.year = /^\d{4}$/.test(p.get('year') || '') ? p.get('year') : '';
    state.sort = p.get('sort') === 'old' ? 'old' : 'new';
    state.sub = p.get('sub') === '1';
    state.group = p.get('group') !== '0'; // 選成員時預設也列出沒標成員的影片
    state.page = Math.max(1, parseInt(p.get('page'), 10) || 1);
  }

  function writeUrl() {
    const p = new URLSearchParams();
    ['c', 'm', 'q', 'year'].forEach(k => state[k] && p.set(k, state[k]));
    if (state.sort === 'old') p.set('sort', 'old');
    if (state.sub) p.set('sub', '1');
    if (!state.group && state.m) p.set('group', '0');
    if (state.page > 1) p.set('page', state.page);
    const s = p.toString();
    history.replaceState(null, '', s ? `?${s}` : location.pathname);
  }

  const idsOf = (it) => it.links.map(l => (l.u.match(YT) || [])[1]).filter(Boolean);

  // 站長試算表新增的項目；網址已經在影音庫裡的不重複放
  function mergeCustom(custom) {
    const known = new Set(items.flatMap(idsOf));
    (custom.items || []).forEach(it => {
      if (!idsOf(it).some(id => known.has(id))) items.push(it);
    });
  }

  // 官方節目清單裡，補上影音庫還沒有的影片（用影片 ID 比對）。
  // skip 是已經用其他連結收錄過的影片。
  function mergePrograms(programs, skip) {
    const known = new Set([...items.flatMap(idsOf), ...Object.keys(skip)]);
    (programs.series || []).forEach(s => {
      s.items.forEach(v => {
        if (!v.publishedAt || known.has(v.videoId)) return;
        // 以韓國日期為準
        const d = new Date(Date.parse(v.publishedAt) + 9 * 3600e3).toISOString().slice(0, 10);
        known.add(v.videoId);
        const ep = v.title.replace(/#HASHTALK/i, '').match(/(?:#|EP\.?\s?)(\d+)/i);
        // MV 和練習室清單沒有指定成員，個人作品從標題開頭的名字判斷
        const artist = s.category === 'official' ? v.title.split(/['‘「『]/)[0].toUpperCase() : '';
        items.push({
          c: s.category, d, s: s.name, k: ep ? `#${ep[1]}` : '', t: v.title, song: '', who: '',
          m: s.members || MEMBERS.filter(m => artist.includes(m)),
          links: [{ n: '官方', u: `https://youtu.be/${v.videoId}` }],
        });
      });
    });
  }

  const hasSub = (it) => it.links.some(l => !l.x && l.n.includes('中字'));

  function filtered(year = state.year) {
    const words = state.q.toLowerCase().split(/\s+/).filter(Boolean);
    const list = items.filter(it => {
      if (state.c && it.c !== state.c) return false;
      if (state.m && !(it.m.includes(state.m) || (state.group && !it.m.length))) return false;
      if (year && !it.d.startsWith(year)) return false;
      if (state.sub && !hasSub(it)) return false;
      return words.every(w => it.hay.includes(w));
    });
    // 沒有日期的一律排最後
    const dir = state.sort === 'old' ? 1 : -1;
    return list.sort((a, b) => (!a.d - !b.d) || a.d.localeCompare(b.d) * dir);
  }

  function countYears(list) {
    const n = {};
    list.forEach(it => { const y = it.d.slice(0, 4); n[y] = (n[y] || 0) + 1; });
    return n;
  }

  function renderTabs() {
    const tab = (key, value, label, n) =>
      `<button type="button" class="filter-btn ${state[key] === value ? 'active' : ''}" data-key="${key}" data-value="${value}" aria-pressed="${state[key] === value}">${esc(label)}${n === undefined ? '' : ` <small>${n}</small>`}</button>`;
    $('#catTabs').innerHTML = tab('c', '', '全部', items.length) +
      categories.map(c => [c, items.filter(it => it.c === c.key).length])
        // 沒有內容的分類先不顯示，有資料就會自動出現
        .filter(([c, n]) => n || state.c === c.key)
        .map(([c, n]) => tab('c', c.key, c.name, n)).join('');
    $('#memberTabs').innerHTML = tab('m', '', 'ALL') + MEMBERS.map(m => tab('m', m, m)).join('');
    $('#groupWrap').hidden = !state.m;
    // 年份的筆數跟著目前的分類、成員、搜尋變動
    const inYear = countYears(filtered(''));
    const years = Object.keys(inYear).filter(Boolean);
    if (state.year && !inYear[state.year]) years.push(state.year);
    $('#yearTabs').innerHTML = tab('year', '', '全部年份') +
      years.sort().reverse().map(y => tab('year', y, y, inYear[y] || 0)).join('');
  }

  function linkHtml(l, i, j) {
    if (l.x) return `<span class="chip dead" title="這個連結已經失效">${esc(l.n)}</span>`;
    const yt = YT.test(l.u);
    const p = platformOf(l.u);
    // 沒有另外取名的連結：Weverse／Berriz 直接寫平台名，其他寫「觀看」
    const plain = l.n === '連結';
    const name = !plain ? l.n : p && p.tag === p.full ? p.full : '觀看';
    const host = p && p.tag !== name ? p.tag : '';
    return `<a class="chip" href="${esc(l.u)}" target="_blank" rel="noopener"${yt ? ` data-play="${i}:${j}"` : ''}>${esc(name)}${host ? `<i>${host}</i>` : ''}</a>`;
  }

  // 抓不到 YouTube 縮圖時，用平台名稱當底圖，點了開原網頁
  function placeholder(it) {
    const l = it.links.find(x => !x.x);
    const p = l && platformOf(l.u);
    if (!l) return '<span>▶</span>';
    return `<a class="thumb-platform${p ? ` is-${p.full.toLowerCase()}` : ''}" href="${esc(l.u)}" target="_blank" rel="noopener" tabindex="-1" aria-hidden="true">${p ? p.full : '▶'}</a>`;
  }

  function renderList() {
    const list = filtered();
    const pages = Math.max(1, Math.ceil(list.length / PAGE_SIZE));
    state.page = Math.min(state.page, pages);
    shown = list.slice((state.page - 1) * PAGE_SIZE, state.page * PAGE_SIZE);
    $('#count').textContent = `${list.length} 筆${pages > 1 ? ` · ${state.page}/${pages}` : ''}`;
    const names = Object.fromEntries(categories.map(c => [c.key, c.name]));

    const inYear = countYears(list);
    let year = null;
    $('#list').innerHTML = shown.length ? shown.map((it, i) => {
      // 換年份時插入年份標題
      const y = it.d.slice(0, 4);
      const head = y === year ? '' : `<h3 class="year-head">${y || '日期未記載'} <small>${inYear[y]} 筆</small></h3>`;
      year = y;
      const title = [it.t, it.song && it.song !== it.t ? it.song : ''].filter(Boolean).join(' — ');
      const meta = [names[it.c], it.s && !/^\d{4}年?$/.test(it.s) && it.s !== names[it.c] ? it.s : '', it.k, it.who].filter(Boolean);
      const ytLink = it.links.find(l => !l.x && YT.test(l.u));
      const thumb = ytLink
        ? `<img loading="lazy" src="https://i.ytimg.com/vi/${ytLink.u.match(YT)[1]}/mqdefault.jpg" alt="">`
        : placeholder(it);
      return `${head}<article class="watch-item">
        <div class="watch-thumb"${ytLink ? ` data-play="${i}:${it.links.indexOf(ytLink)}"` : ''}>${thumb}</div>
        <div class="watch-info">
          <p class="watch-date">${it.d ? it.d.replace(/-/g, '.') : '日期未記載'}${it.d >= newSince ? '<b class="new-badge">新增</b>' : ''}</p>
          <h3>${esc(title || it.s)}</h3>
          <p class="watch-meta">${meta.map(esc).join(' · ')}</p>
          <div class="chips">${it.links.length ? it.links.map((l, j) => linkHtml(l, i, j)).join('') : '<span class="chip none">尚無連結</span>'}</div>
        </div>
      </article>`;
    }).join('') : `<p class="list-empty">${items.length ? '找不到符合的內容，試著放寬條件。' : '影音庫整理中，之後會陸續補上。'}</p>`;

    renderPagination(pages);
    writeUrl();
  }

  function renderPagination(pages) {
    if (pages <= 1) { $('#pagination').innerHTML = ''; return; }
    const set = [...new Set([1, state.page - 2, state.page - 1, state.page, state.page + 1, state.page + 2, pages])]
      .filter(p => p >= 1 && p <= pages).sort((a, b) => a - b);
    const btn = (p, label, off) => `<button type="button" class="page-btn ${p === state.page && !off && label === p ? 'active' : ''}" data-page="${p}" ${off ? 'disabled' : ''}>${label}</button>`;
    $('#pagination').innerHTML = btn(state.page - 1, '‹ PREV', state.page === 1) +
      set.map((p, i) => (i && p - set[i - 1] > 1 ? '<span class="page-gap">…</span>' : '') + btn(p, p)).join('') +
      btn(state.page + 1, 'NEXT ›', state.page === pages);
  }

  function play(key) {
    const [i, j] = key.split(':').map(Number);
    const it = shown[i];
    const l = it.links[j];
    const id = l.u.match(YT)[1];
    const t = l.u.match(/[?&]t=(\d+)/);
    $('#videoFrame').innerHTML = `<iframe src="https://www.youtube-nocookie.com/embed/${id}?autoplay=1${t ? `&start=${t[1]}` : ''}" title="${esc(it.t)}" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen></iframe>`;
    $('#videoMeta').textContent = [it.d, it.t || it.song, l.n === '連結' ? '' : l.n].filter(Boolean).join('  ·  ');
    $('#videoLink').href = l.u;
    $('#videoBox').classList.add('open');
    $('#videoBox').setAttribute('aria-hidden', 'false');
  }

  function closeVideo() {
    $('#videoFrame').innerHTML = '';
    $('#videoBox').classList.remove('open');
    $('#videoBox').setAttribute('aria-hidden', 'true');
  }

  function bind() {
    $('#q').value = state.q;
    $('#sort').value = state.sort;
    $('#sub').checked = state.sub;
    $('#group').checked = state.group;

    const apply = (patch) => { Object.assign(state, { page: 1 }, patch); renderTabs(); renderList(); };
    let timer;
    $('#q').addEventListener('input', e => { clearTimeout(timer); timer = setTimeout(() => apply({ q: e.target.value }), 200); });
    $('#sort').addEventListener('change', e => apply({ sort: e.target.value }));
    $('#sub').addEventListener('change', e => apply({ sub: e.target.checked }));
    $('#group').addEventListener('change', e => apply({ group: e.target.checked }));

    document.addEventListener('click', e => {
      const tab = e.target.closest('[data-key]');
      if (tab) return apply({ [tab.dataset.key]: tab.dataset.value });
      const page = e.target.closest('#pagination [data-page]');
      if (page) {
        apply({ page: Number(page.dataset.page) });
        return $('#count').scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
      const p = e.target.closest('[data-play]');
      // 按住 Ctrl / ⌘ 時照常開新分頁
      if (p && !e.ctrlKey && !e.metaKey && !e.shiftKey) { e.preventDefault(); play(p.dataset.play); }
    });
    $('#videoClose').addEventListener('click', closeVideo);
    $('#videoBox').addEventListener('click', e => { if (e.target.id === 'videoBox') closeVideo(); });
    document.addEventListener('keydown', e => { if (e.key === 'Escape') closeVideo(); });
  }

  async function init() {
    const optional = (file) => fetch(file, { cache: 'no-cache' }).then(r => r.ok ? r.json() : {}).catch(() => ({}));
    const [archive, programs, custom, skip] = await Promise.all([
      fetch('data/archive.json', { cache: 'no-cache' }).then(r => { if (!r.ok) throw new Error('archive.json'); return r.json(); }),
      optional('data/programs.json'),
      optional('data/custom.json'),
      optional('data/skip.json'),
    ]);
    categories = archive.categories;
    items = archive.items;
    mergeCustom(custom);
    mergePrograms(programs, skip);
    const names = Object.fromEntries(categories.map(c => [c.key, c.name]));
    items.forEach(it => {
      it.hay = [it.d, it.d.replace(/-/g, '').slice(2), names[it.c], it.s, it.k, it.t, it.song, it.who, ...it.m].join(' ').toLowerCase();
    });
    $('#note').innerHTML = !items.length ? '' : `影片版權屬原上傳者與權利人；劃掉的連結代表已失效。`;
    readUrl();
    bind();
    renderTabs();
    renderList();
    // 手機上按鈕是一排左右滑動，開啟時先捲到選中的那顆
    document.querySelectorAll('.filters').forEach(row => {
      const on = row.querySelector('.active');
      if (on) row.scrollLeft = on.offsetLeft - row.offsetLeft - 24;
    });
  }

  init().catch(err => {
    console.error(err);
    $('#list').innerHTML = '<p class="list-empty">資料載入失敗。本機預覽請用網頁伺服器開啟，不要直接點兩下 html。</p>';
  });
})();
