// 成員頁：文字在 data/members.json；右側用 Instagram 官方嵌入卡片，會自動顯示最新貼文
(() => {
  const $ = (s) => document.querySelector(s);
  const esc = (s = '') => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;' }[c]));

  function render(data) {
    $('#groupIntro').textContent = data.group.intro;
    $('#groupFacts').innerHTML = data.group.facts.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('');
    $('#memberJump').innerHTML = data.members.map(m => `<a class="filter-btn" href="#${m.key.toLowerCase()}">${m.key}</a>`).join('');
    $('#memberList').innerHTML = data.members.map((m, i) => `
      <article class="member" id="${m.key.toLowerCase()}">
        <div class="member-ig">
          <blockquote class="instagram-media" data-instgrm-permalink="https://www.instagram.com/${encodeURIComponent(m.instagram)}/" data-instgrm-version="14">
            <a href="https://www.instagram.com/${encodeURIComponent(m.instagram)}/" target="_blank" rel="noopener">@${esc(m.instagram)} 的 Instagram ↗</a>
          </blockquote>
        </div>
        <div class="member-body">
          <p class="eyebrow">0${i + 1} / ${esc(m.role)}</p>
          <h3>${m.key}</h3>
          <p class="member-names">${[m.zh, m.ko, m.real].filter(Boolean).map(esc).join('　·　')}</p>
          <dl class="member-facts">
            <div><dt>生日</dt><dd>${esc(m.birth)}</dd></div>
            <div><dt>出身</dt><dd>${esc(m.from)}</dd></div>
          </dl>
          <h4>SOLO</h4>
          <ul class="timeline">${m.solo.map(([y, t]) => `<li><b>${esc(y)}</b><span>${esc(t)}</span></li>`).join('')}</ul>
          <h4>其他活動</h4>
          <ul class="member-more">${m.more.map(t => `<li>${esc(t)}</li>`).join('')}</ul>
          <div class="member-links">
            <a href="watch.html?m=${m.key}">看影音 →</a>
            <a href="latest.html?m=${m.key}">看帳號 →</a>
            <a href="https://www.instagram.com/${encodeURIComponent(m.instagram)}/" target="_blank" rel="noopener">Instagram ↗</a>
          </div>
        </div>
      </article>`).join('');
    $('#albums').innerHTML = data.group.albums.map(([y, a, t]) =>
      `<li><b>${y}</b><span>${esc(a)}</span><em>${esc(t)}</em></li>`).join('');
    $('#checked').textContent = `成員資料參考維基百科整理，查核日期 ${data.checked}。`;
    // 卡片畫好後才載入 embed.js，它會掃描頁面上的 blockquote；被擋掉時保留上面的文字連結
    const script = document.createElement('script');
    script.src = 'https://www.instagram.com/embed.js';
    script.async = true;
    document.body.appendChild(script);
    // 內容是後來才畫上去的，網址帶 #成員 時要自己捲過去
    if (location.hash) document.querySelector(location.hash)?.scrollIntoView({ behavior: 'instant' });
  }

  fetch('data/members.json')
    .then(r => r.json())
    .then(render)
    .catch(err => { console.error(err); if (!$('#memberList').children.length) $('#memberList').textContent = '成員資料載入失敗。'; });
})();
