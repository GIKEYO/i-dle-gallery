// 成員頁：文字資料在 data/members.json；照片沿用圖庫試算表裡各成員最新的一張
(() => {
  const SHEET_ID = '16HKKse5bNiwoQ7rG0sM50VkYPOHyO5rM1DlSdWl4WZY';
  const SHEET_CSV_URL = `https://docs.google.com/spreadsheets/d/${SHEET_ID}/gviz/tq?tqx=out:csv&sheet=posts`;
  const $ = (s) => document.querySelector(s);
  const esc = (s = '') => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;' }[c]));

  function render(data) {
    $('#groupIntro').textContent = data.group.intro;
    $('#groupFacts').innerHTML = data.group.facts.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('');
    $('#memberJump').innerHTML = data.members.map(m => `<a class="filter-btn" href="#${m.key.toLowerCase()}">${m.key}</a>`).join('');
    $('#memberList').innerHTML = data.members.map((m, i) => `
      <article class="member" id="${m.key.toLowerCase()}">
        <figure class="member-photo" data-member="${m.key}">
          <span class="member-initial">${m.key[0]}</span>
        </figure>
        <div class="member-body">
          <p class="eyebrow">0${i + 1} / ${esc(m.role)}</p>
          <h3>${m.key}</h3>
          <p class="member-names">${[m.zh, m.ko, m.real].filter(Boolean).map(esc).join('　·　')}</p>
          <p class="member-intro">${esc(m.intro)}</p>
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
            <a href="latest.html?m=${m.key}">看照片 →</a>
            <a href="https://www.instagram.com/${encodeURIComponent(m.instagram)}/" target="_blank" rel="noopener">Instagram ↗</a>
          </div>
        </div>
      </article>`).join('');
    $('#albums').innerHTML = data.group.albums.map(([y, a, t]) =>
      `<li><b>${y}</b><span>${esc(a)}</span><em>${esc(t)}</em></li>`).join('');
    $('#checked').textContent = `成員資料參考維基百科整理，查核日期 ${data.checked}。`;
    // 內容是後來才畫上去的，網址帶 #成員 時要自己捲過去
    if (location.hash) document.querySelector(location.hash)?.scrollIntoView({ behavior: 'instant' });
  }

  // 只需要 member / image / link / title 四欄
  function parseCsv(text) {
    const rows = [];
    let row = [], field = '', quoted = false;
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (quoted) {
        if (c === '"') { if (text[i + 1] === '"') { field += '"'; i++; } else quoted = false; }
        else field += c;
      } else if (c === '"') quoted = true;
      else if (c === ',') { row.push(field); field = ''; }
      else if (c === '\n') { row.push(field); rows.push(row); row = []; field = ''; }
      else if (c !== '\r') field += c;
    }
    if (field || row.length) { row.push(field); rows.push(row); }
    const head = (rows.shift() || []).map(h => h.trim());
    return rows.map(r => Object.fromEntries(head.map((h, i) => [h, (r[i] || '').trim()])));
  }

  async function addPhotos() {
    const res = await fetch(SHEET_CSV_URL);
    if (!res.ok) return;
    const rows = parseCsv(await res.text()).filter(r => r.type === 'item' && r.image);
    document.querySelectorAll('.member-photo').forEach(fig => {
      const mine = rows.filter(r => r.member === fig.dataset.member);
      // IG 圖片網址會過期，優先用 X 的
      const pick = mine.find(r => r.image.includes('pbs.twimg.com')) || mine[0];
      if (!pick) return;
      const img = new Image();
      img.alt = fig.dataset.member;
      img.onload = () => {
        fig.innerHTML = '';
        fig.append(img);
        const cap = document.createElement('figcaption');
        cap.innerHTML = pick.link
          ? `照片：<a href="${esc(pick.link)}" target="_blank" rel="noopener">${esc(pick.title)}</a>`
          : `照片：${esc(pick.title)}`;
        fig.append(cap);
      };
      img.src = pick.image.split('|')[0].trim();
    });
  }

  fetch('data/members.json')
    .then(r => r.json())
    .then(data => { render(data); return addPhotos(); })
    .catch(err => { console.error(err); if (!$('#memberList').children.length) $('#memberList').textContent = '成員資料載入失敗。'; });
})();
