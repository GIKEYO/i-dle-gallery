// 帳號頁：清單在 data/accounts.json，新增帳號只要加一行
(() => {
  const ORDER = ['GROUP', 'MIYEON', 'MINNIE', 'SOYEON', 'YUQI', 'SHUHUA'];
  const SITES = {
    IG: { name: 'Instagram', url: h => `https://www.instagram.com/${h}/` },
    X: { name: 'X', url: h => `https://x.com/${h}` },
  };
  const $ = (s) => document.querySelector(s);
  const buttons = [...document.querySelectorAll('.filter-btn')];
  const esc = (s = '') => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;' }[c]));
  let accounts = [];

  function render(member) {
    buttons.forEach(b => b.classList.toggle('active', b.dataset.member === member));
    const groups = ORDER.filter(m => member === 'ALL' || m === member)
      .map(m => [m, accounts.filter(a => a.member === m && SITES[a.platform])])
      .filter(([, list]) => list.length);
    $('#resultCount').textContent = `${groups.reduce((n, [, l]) => n + l.length, 0)} ACCOUNTS`;
    $('#accountList').innerHTML = groups.length ? groups.map(([m, list]) => `
      <h3 class="account-member">${m}</h3>
      <div class="social-grid">${list.map(a => `
        <a class="social-card link-card account-card" href="${SITES[a.platform].url(encodeURIComponent(a.handle))}" target="_blank" rel="noopener">
          <span class="link-title">@${esc(a.handle)}</span>
          <span class="link-member">${SITES[a.platform].name}</span>
        </a>`).join('')}
      </div>`).join('') : '<p class="list-empty">這位成員還沒有收錄帳號。</p>';
  }

  buttons.forEach(b => b.addEventListener('click', () => render(b.dataset.member)));

  fetch('data/accounts.json', { cache: 'no-cache' })
    .then(r => { if (!r.ok) throw new Error('accounts.json'); return r.json(); })
    .then(data => {
      accounts = data;
      // 成員頁的「看帳號」會帶 ?m=成員 過來
      const wanted = new URLSearchParams(location.search).get('m');
      render(ORDER.includes(wanted) ? wanted : 'ALL');
    })
    .catch(err => { console.error(err); $('#accountList').innerHTML = '<p class="list-empty">帳號清單載入失敗。</p>'; });
})();
