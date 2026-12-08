// 首頁：成員介紹、社群卡片、開場動畫、捲動淡入
let media = null;

const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];

async function loadData() {
  if (!$('#socialGrid')) return;
  const res = await fetch(`data/content.json?v=${Date.now()}`);
  if (!res.ok) throw new Error('Failed to load data/content.json');
  media = await res.json();
  renderSocial();
  renderTikTok();
  renderBerriz();
}

// 首頁最上方的五人簡表，資料和成員頁共用 data/members.json
async function loadMembers() {
  const grid = $('#homeMembers');
  if (!grid) return;
  const res = await fetch('data/members.json', { cache: 'no-cache' });
  if (!res.ok) throw new Error('Failed to load data/members.json');
  const data = await res.json();
  $('#groupIntro').textContent = data.group.intro;
  grid.innerHTML = data.members.map((m, i) => `
    <a class="home-card" href="members.html#${m.key.toLowerCase()}">
      <span class="home-no">0${i + 1}</span>
      <span class="home-name">${m.key}</span>
      <span class="home-alias">${[m.zh, m.ko].filter(Boolean).map(escapeHtml).join(' · ')}</span>
      <span class="home-fact">${escapeHtml(m.role)}</span>
      <span class="home-fact">${escapeHtml(m.birth)}</span>
      <span class="home-fact">${escapeHtml(m.from)}</span>
      <span class="home-more">MORE →</span>
    </a>`).join('');
}

function renderSocial() {
  const list = media.social || [];
  const grid = $('#socialGrid');
  if (!list.length) { grid.innerHTML = '<p class="social-empty">尚未加入任何 Instagram 帳號。</p>'; return; }
  grid.innerHTML = list.map(p => `
    <div class="social-card social-ig"><blockquote class="instagram-media" data-instgrm-permalink="${p.url}" data-instgrm-version="14"></blockquote></div>`).join('');
  // 官方 widget script 只有在頁面第一次載入時會自動掃描,動態插入的內容要手動再叫一次
  if (window.instgrm && window.instgrm.Embeds) window.instgrm.Embeds.process();
}

/**
 * TikTok 官方 creator embed。
 * 有些帳號（例如官方的 @official_i_dle）關閉了嵌入權限，卡片會一直空白，
 * 那些在 content.json 標 embed:false，改用純連結卡片。
 */
function renderTikTok() {
  const grid = $('#tiktokGrid');
  if (!grid) return;
  const list = media.tiktok || [];
  if (!list.length) { grid.innerHTML = ''; return; }

  grid.innerHTML = list.map(t => {
    const url = `https://www.tiktok.com/@${t.handle}`;
    if (t.embed === false) {
      return `<a class="social-card link-card" href="${url}" target="_blank" rel="noopener">
        <span class="link-title">@${escapeHtml(t.handle)}</span>
        <span class="link-member">${escapeHtml(t.member || '')}</span>
        <span class="link-cta">在 TikTok 開啟 ↗</span>
      </a>`;
    }
    return `<div class="social-card social-tt">
      <blockquote class="tiktok-embed" cite="${url}" data-unique-id="${escapeHtml(t.handle)}" data-embed-type="creator">
        <section><a target="_blank" rel="noopener" href="${url}?refer=creator_embed">@${escapeHtml(t.handle)}</a></section>
      </blockquote>
    </div>`;
  }).join('');

  loadTikTokScript();
}

// Berriz 是需要登入的網頁應用，沒有嵌入元件，用連結卡片帶過去
function renderBerriz() {
  const grid = $('#berrizGrid');
  if (!grid) return;
  const list = media.berriz || [];
  grid.innerHTML = list.map(b => `
    <a class="social-card link-card" href="${b.url}" target="_blank" rel="noopener">
      <span class="link-title">${escapeHtml(b.label)}</span>
      <span class="link-member">${escapeHtml(b.member || '')}</span>
      <span class="link-cta">在 Berriz 開啟 ↗</span>
    </a>`).join('');
}

// embed.js 只會在載入時掃描一次，動態插入的內容要重新掛一次 script
function loadTikTokScript() {
  document.querySelectorAll('script[data-tiktok]').forEach(s => s.remove());
  const s = document.createElement('script');
  s.src = 'https://www.tiktok.com/embed.js';
  s.async = true;
  s.dataset.tiktok = '1';
  document.body.appendChild(s);
}

function escapeHtml(s = '') { return String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#039;'}[c])); }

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
loadData().catch(err => console.error(err));
loadMembers().catch(err => console.error(err));
