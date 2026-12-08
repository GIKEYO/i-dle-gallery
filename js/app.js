// 首頁：團體介紹、成員介紹、作品列表、開場動畫、捲動淡入
const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];
const esc = escapeHtml;

function memberHtml(m, i) {
  return `
    <article class="member" id="${m.key.toLowerCase()}">
      <div class="member-ig">${accountsHtml(m)}</div>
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
        </div>
      </div>
    </article>`;
}

function discoHtml({ lang, albums, singles }) {
  return `
    <div class="disco">
      <h3>${esc(lang)}</h3>
      <div>
        <h4>專輯</h4>
        <ol class="album-list">${albums.map(([d, title, type, track]) =>
          `<li><b>${esc(d)}</b><span>${esc(title)}<small>${esc(type)}</small></span><em>${esc(track)}</em></li>`).join('')}</ol>
      </div>
      <div>
        <h4>單曲</h4>
        <ol class="timeline">${singles.map(([y, t]) => `<li><b>${esc(y)}</b><span>${esc(t)}</span></li>`).join('')}</ol>
      </div>
    </div>`;
}

async function loadHome() {
  const list = $('#memberList');
  if (!list) return;
  const res = await fetch('data/members.json', { cache: 'no-cache' });
  if (!res.ok) throw new Error('Failed to load data/members.json');
  const { checked, group, members } = await res.json();

  $('#groupIntro').textContent = group.intro;
  $('#groupFacts').innerHTML = group.facts.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('');
  $('#memberJump').innerHTML = $('#memberTabs').innerHTML = members.map(m => `<a class="filter-btn" href="#${m.key.toLowerCase()}">${m.key}</a>`).join('');
  $('#groupAccounts').innerHTML = accountsHtml(group);
  list.innerHTML = members.map(memberHtml).join('');
  $('#discoList').innerHTML = group.discography.map(discoHtml).join('');
  $('#checked').textContent = `成員與作品資料參考維基百科整理，查核日期 ${checked}。`;
  loadEmbeds();
  // 內容是後來才畫上去的，網址帶 #成員 時要自己捲過去
  if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView({ behavior: 'instant' });
}

// 開場動畫只有首頁有
function setupIntro() {
  const intro = $('#intro');
  const enter = $('#enterBtn');
  if (!intro || !enter) return;
  if (sessionStorage.getItem('idle-gallery-intro')) intro.classList.add('hide');
  enter.addEventListener('click', () => { sessionStorage.setItem('idle-gallery-intro', '1'); intro.classList.add('hide'); });
}

function setupReveal() {
  const obs = new IntersectionObserver(entries => entries.forEach(e => e.isIntersecting && e.target.classList.add('visible')), { threshold: .12 });
  $$('.reveal').forEach(el => obs.observe(el));
}

setupIntro();
setupReveal();
loadHome().catch(err => {
  console.error(err);
  const list = $('#memberList');
  if (list && !list.children.length) list.textContent = '成員資料載入失敗。';
});
