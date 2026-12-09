// 帳號頁：上方官方帳號取自 data/members.json（和首頁同一份），下方粉絲帳號在 data/accounts.json
(() => {
  const ORDER = ['GROUP', 'MIYEON', 'MINNIE', 'SOYEON', 'YUQI', 'SHUHUA'];
  const SITES = {
    IG: { name: 'Instagram', url: h => `https://www.instagram.com/${h}/` },
    X: { name: 'X', url: h => `https://x.com/${h}` },
    TikTok: { name: 'TikTok', url: h => `https://www.tiktok.com/@${h}` },
    YouTube: { name: 'YouTube', url: h => `https://www.youtube.com/@${h}` },
  };
  const $ = (s) => document.querySelector(s);
  const buttons = [...document.querySelectorAll('.filter-btn[data-member]')];
  const esc = (s = '') => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;' }[c]));
  let official = [];
  let fans = [];
  let current = 'ALL';

  const fanCard = (a) => ({
    member: a.member, handle: a.handle, title: `@${a.handle}`, site: SITES[a.platform].name,
    url: SITES[a.platform].url(encodeURIComponent(a.handle)),
  });

  // 試算表核准的推薦帳號，接在固定清單後面；讀不到就維持原清單
  function loadShared() {
    if (!SHARE_ENDPOINT) return;
    fetch(SHARE_ENDPOINT)
      .then(r => r.json())
      .then(list => {
        const key = (a) => `${a.site || SITES[a.platform].name}/${a.handle}`.toLowerCase();
        const seen = new Set(fans.map(key));
        list.filter(a => SITES[a.platform] && a.handle && !seen.has(key(a)))
          .forEach(a => { seen.add(key(a)); fans.push(fanCard(a)); });
        render(current);
      })
      .catch(err => console.error(err));
  }

  const card = (url, title, site) => `
    <a class="social-card link-card account-card" href="${esc(url)}" target="_blank" rel="noopener">
      <span class="link-title">${esc(title)}</span>
      <span class="link-member">${esc(site)}</span>
    </a>`;

  // 依成員分組；沒有帳號的成員不顯示標題
  function block(title, list, member) {
    const groups = ORDER.filter(m => member === 'ALL' || m === member)
      .map(m => [m, list.filter(a => a.member === m)])
      .filter(([, items]) => items.length);
    const html = `<h3 class="account-section">${title}</h3>` + (groups.length ? groups.map(([m, items]) => `
      <h4 class="account-member">${m}</h4>
      <div class="social-grid">${items.map(a => card(a.url, a.title, a.site)).join('')}</div>`).join('')
      : '<p class="list-empty">還沒有收錄帳號，歡迎在下方推薦。</p>');
    return { html, count: groups.reduce((n, [, items]) => n + items.length, 0) };
  }

  function render(member) {
    current = member;
    buttons.forEach(b => b.classList.toggle('active', b.dataset.member === member));
    const blocks = [block('官方帳號', official, member), block('粉絲帳號分享', fans, member)];
    $('#resultCount').textContent = `${blocks.reduce((n, b) => n + b.count, 0)} ACCOUNTS`;
    $('#accountList').innerHTML = blocks.map(b => b.html).join('');
    // 清單是載入後才畫上去的，帶 #submit 進來時要重新捲到表單
    if (location.hash === '#submit') $('#submit').scrollIntoView({ behavior: 'instant' });
  }

  buttons.forEach(b => b.addEventListener('click', () => render(b.dataset.member)));

  const load = (file) => fetch(file, { cache: 'no-cache' })
    .then(r => { if (!r.ok) throw new Error(file); return r.json(); });

  Promise.all([load('data/members.json'), load('data/accounts.json')])
    .then(([data, shared]) => {
      official = [{ key: 'GROUP', ...data.group }, ...data.members].flatMap(m => [
        { member: m.key, title: `@${m.instagram}`, site: 'Instagram', url: SITES.IG.url(m.instagram) },
        ...m.links.map(l => ({ member: m.key, title: l.name, site: l.site, url: l.url })),
      ]);
      fans = shared.filter(a => SITES[a.platform]).map(fanCard);
      // 首頁成員介紹的「看帳號」會帶 ?m=成員 過來
      const wanted = new URLSearchParams(location.search).get('m');
      render(ORDER.includes(wanted) ? wanted : 'ALL');
      loadShared();
    })
    .catch(err => { console.error(err); $('#accountList').innerHTML = '<p class="list-empty">帳號清單載入失敗。</p>'; });
})();
