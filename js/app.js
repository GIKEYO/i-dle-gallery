const state = { member: 'ALL', introSeen: false, page: 1, dateFrom: '', dateTo: '', source: '' };
let media = null;
let lightboxItem = null;
let lightboxIndex = 0;
// 指定讀 posts 分頁。注意 gviz 在分頁名稱不存在時會靜默回退到第一個分頁，
// 所以 loadData 會檢查欄位是否符合預期。
const SHEET_ID = '16HKKse5bNiwoQ7rG0sM50VkYPOHyO5rM1DlSdWl4WZY';
const SHEET_CSV_URL = `https://docs.google.com/spreadsheets/d/${SHEET_ID}/gviz/tq?tqx=out:csv&sheet=posts`;
// 每頁筆數：圖庫頁一次放比較多，首頁只是精選
const PAGE_SIZE = document.querySelector('.gallery-grid.cols-5') ? 20 : 12;

const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];

// 首頁和圖庫頁共用這支程式，各自只有部分區塊，所以每個 render 前都先確認元素在不在
async function loadData() {
  const needsGallery = !!$('#galleryGrid');
  const needsSocial = !!$('#socialGrid');
  if (!needsGallery && !needsSocial) return;

  const [content, sheetRows] = await Promise.all([
    needsSocial
      ? fetch(`data/content.json?v=${Date.now()}`).then(res => {
          if (!res.ok) throw new Error('Failed to load data/content.json');
          return res.json();
        })
      : Promise.resolve({}),
    needsGallery ? fetchSheetRows(SHEET_CSV_URL) : Promise.resolve([]),
  ]);

  media = content;
  media.items = sheetRows.filter(r => r.type === 'item').map(r => ({
    id: r.id, title: r.title, member: r.member, date: normalizeDate(r.date), source: r.source,
    images: splitImages(r.image), link: r.link || '',
  })).filter(r => r.images.length);

  if (needsGallery) { renderLatest(); renderSources(); }
  if (needsSocial) { renderSocial(); renderTikTok(); renderBerriz(); }
}

/**
 * 統一成 YYYY-MM-DD。
 * Google Sheets 會把日期文字自動轉成日期值，匯出時變成 2026/8/12 這種格式，
 * 直接拿去跟日期選擇器的 YYYY-MM-DD 做字串比較會錯（'/' 的字元碼大於 '-'）。
 */
function normalizeDate(value) {
  const s = String(value || '').trim();
  const m = s.match(/^(\d{4})[/-](\d{1,2})[/-](\d{1,2})/);
  if (!m) return s;
  return `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}`;
}

// 同一則貼文的多張圖用 | 隔開
function splitImages(value) {
  return String(value || '').split('|').map(s => s.trim()).filter(Boolean);
}

async function fetchSheetRows(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error('Failed to load Google Sheet');
  const rows = parseCsv(await res.text());
  // gviz 找不到指定分頁時會回退到第一個分頁，欄位對不上就當作讀錯了
  if (rows.length && !('image' in rows[0] && 'member' in rows[0])) {
    throw new Error('Sheet columns do not look like posts data');
  }
  return rows;
}

function parseCsv(text) {
  const rows = [];
  let row = [], field = '', inQuotes = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (inQuotes) {
      if (c === '"') { if (text[i + 1] === '"') { field += '"'; i++; } else inQuotes = false; }
      else field += c;
    } else if (c === '"') inQuotes = true;
    else if (c === ',') { row.push(field); field = ''; }
    else if (c === '\n') { row.push(field); rows.push(row); row = []; field = ''; }
    else if (c === '\r') { /* skip */ }
    else field += c;
  }
  if (field.length || row.length) { row.push(field); rows.push(row); }
  const header = (rows.shift() || []).map(h => h.trim());
  return rows.filter(r => r.some(v => v.trim())).map(r => {
    const obj = {};
    header.forEach((h, i) => obj[h] = (r[i] || '').trim());
    return obj;
  });
}

// 日期是 YYYY-MM-DD 字串，可以直接比大小
function matchesFilters(x) {
  if (state.member !== 'ALL' && x.member !== state.member) return false;
  if (state.source && x.title !== state.source) return false;
  if (state.dateFrom && x.date < state.dateFrom) return false;
  if (state.dateTo && x.date > state.dateTo) return false;
  return true;
}

function renderLatest() {
  const list = (media.items || []).filter(matchesFilters);
  const pageCount = Math.max(1, Math.ceil(list.length / PAGE_SIZE));
  if (state.page > pageCount) state.page = pageCount;
  const pageList = list.slice((state.page - 1) * PAGE_SIZE, state.page * PAGE_SIZE);

  $('#resultCount').textContent = pageCount > 1
    ? `${list.length} ARCHIVES · ${state.page}/${pageCount}`
    : `${list.length} ARCHIVES`;

  $('#galleryGrid').innerHTML = pageList.length
    ? pageList.map(item => `
    <article class="gallery-card" data-id="${item.id}" tabindex="0">
      <img loading="lazy" src="${item.images[0]}" alt="${escapeHtml(item.title)}">
      <div class="card-overlay">
        <div><div class="card-title">${escapeHtml(item.title)}</div><div class="card-meta">${item.member} · ${item.date}</div></div>
        <span class="source-badge">${item.source}</span>
      </div>
      ${item.images.length > 1 ? `<span class="count-badge">1/${item.images.length}</span>` : ''}
    </article>`).join('')
    : '<p class="grid-empty">這個條件下沒有照片，試著放寬日期或改選其他成員。</p>';

  $$('.gallery-card').forEach(card => {
    const item = pageList.find(x => x.id === card.dataset.id);
    card.addEventListener('click', () => openLightbox(item));
    card.addEventListener('keydown', e => { if (e.key === 'Enter') openLightbox(item); });
  });

  renderPagination(pageCount);
}

// 側欄：依成員列出圖庫收錄了哪些帳號、各有幾則。點帳號可以只看該帳號的貼文。
const MEMBER_ORDER = ['GROUP', 'MIYEON', 'MINNIE', 'SOYEON', 'YUQI', 'SHUHUA'];

function renderSources() {
  const panel = $('#sourceList');
  if (!panel) return;

  // 平台 → 成員 → 帳號 → 則數
  const tree = new Map();
  (media.items || []).forEach(item => {
    const platform = item.source === 'IG' ? 'INSTAGRAM' : item.source;
    if (!tree.has(platform)) tree.set(platform, new Map());
    const members = tree.get(platform);
    if (!members.has(item.member)) members.set(item.member, new Map());
    const accounts = members.get(item.member);
    accounts.set(item.title, (accounts.get(item.title) || 0) + 1);
  });

  const platforms = ['X', 'INSTAGRAM'].filter(p => tree.has(p));
  if (!platforms.length) { panel.innerHTML = '<p class="list-empty">尚無資料</p>'; return; }

  panel.innerHTML = platforms.map(platform => {
    const members = tree.get(platform);
    const order = MEMBER_ORDER.filter(m => members.has(m));
    const platformTotal = order.reduce((sum, m) =>
      sum + [...members.get(m).values()].reduce((a, b) => a + b, 0), 0);

    return `
      <div class="source-platform">
        <p class="platform-name">${platform}<span>${platformTotal}</span></p>
        ${order.map(m => {
          const accounts = [...members.get(m)].sort((a, b) => b[1] - a[1]);
          return `
          <div class="source-group">
            <p class="source-member">${m}</p>
            ${accounts.map(([handle, n]) => `
              <button class="source-item ${state.source === handle ? 'active' : ''}" data-handle="${escapeHtml(handle)}" type="button">
                <span class="source-handle">${escapeHtml(handle)}</span><span class="source-count">${n}</span>
              </button>`).join('')}
          </div>`;
        }).join('')}
      </div>`;
  }).join('');

  $$('#sourceList .source-item').forEach(btn => btn.addEventListener('click', () => {
    // 再點一次同一個帳號就取消篩選
    state.source = state.source === btn.dataset.handle ? '' : btn.dataset.handle;
    state.page = 1;
    renderLatest();
    renderSources();
  }));
}

function renderPagination(pageCount) {
  const nav = $('#pagination');
  if (pageCount <= 1) { nav.innerHTML = ''; return; }
  const pages = pageNumbers(state.page, pageCount);
  nav.innerHTML = [
    `<button class="page-btn" data-page="${state.page - 1}" ${state.page === 1 ? 'disabled' : ''}>‹ PREV</button>`,
    ...pages.map(p => p === '...'
      ? '<span class="page-gap">…</span>'
      : `<button class="page-btn ${p === state.page ? 'active' : ''}" data-page="${p}">${p}</button>`),
    `<button class="page-btn" data-page="${state.page + 1}" ${state.page === pageCount ? 'disabled' : ''}>NEXT ›</button>`,
  ].join('');
  $$('#pagination .page-btn').forEach(btn => btn.addEventListener('click', () => {
    if (btn.disabled) return;
    state.page = Number(btn.dataset.page);
    renderLatest();
    document.getElementById('latest').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }));
}

// 頁數多的時候只顯示目前頁附近的頁碼，中間用 … 省略
function pageNumbers(current, total) {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
  const out = [1];
  const from = Math.max(2, current - 1);
  const to = Math.min(total - 1, current + 1);
  if (from > 2) out.push('...');
  for (let i = from; i <= to; i++) out.push(i);
  if (to < total - 1) out.push('...');
  out.push(total);
  return out;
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

function openLightbox(item) {
  if (!item) return;
  lightboxItem = item;
  lightboxIndex = 0;
  showLightboxImage();
  $('#lightboxMeta').textContent = `${item.title}  ·  ${item.member}  ·  ${item.date}  ·  ${item.source}`;
  const link = $('#lightboxLink');
  if (item.link) { link.href = item.link; link.style.display = ''; }
  else link.style.display = 'none';
  $('#lightbox').classList.add('open');
  $('#lightbox').setAttribute('aria-hidden', 'false');
}

function showLightboxImage() {
  if (!lightboxItem) return;
  const images = lightboxItem.images;
  const multi = images.length > 1;
  $('#lightboxImage').src = images[lightboxIndex];
  $('#lightboxImage').alt = lightboxItem.title;
  $('#lightboxCount').textContent = multi ? `${lightboxIndex + 1} / ${images.length}` : '';
  $('#lightboxPrev').style.display = multi ? '' : 'none';
  $('#lightboxNext').style.display = multi ? '' : 'none';
}

/**
 * 把目前這張圖存成 .jpg。
 * X 的圖片網址可以指定 format=jpg 直接要到 JPEG（顯示時用 webp 比較省流量）；
 * IG 的圖本來就是 JPEG。兩邊都允許 CORS，所以可以抓成 blob 再帶檔名下載。
 */
async function saveCurrentImage() {
  if (!lightboxItem) return;
  const btn = $('#lightboxSave');
  const src = lightboxItem.images[lightboxIndex];
  const jpgUrl = src.replace(/format=\w+/, 'format=jpg');
  const name = `${lightboxItem.title.replace(/^@/, '')}-${lightboxItem.date}-${lightboxIndex + 1}.jpg`;

  btn.disabled = true;
  btn.textContent = 'SAVING…';
  try {
    const res = await fetch(jpgUrl);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const url = URL.createObjectURL(await res.blob());
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    a.click();
    URL.revokeObjectURL(url);
  } catch (err) {
    console.error(err);
    // 抓不到就退回開新分頁，使用者仍可自己另存
    window.open(jpgUrl, '_blank', 'noopener');
  } finally {
    btn.disabled = false;
    btn.textContent = 'SAVE JPG ↓';
  }
}

function stepLightbox(delta) {
  if (!lightboxItem) return;
  const len = lightboxItem.images.length;
  lightboxIndex = (lightboxIndex + delta + len) % len;
  showLightboxImage();
}

function closeLightbox() {
  lightboxItem = null;
  $('#lightbox').classList.remove('open');
  $('#lightbox').setAttribute('aria-hidden', 'true');
}
function escapeHtml(s = '') { return String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#039;'}[c])); }

function setupFilters() {
  $$('.filter-btn').forEach(btn => btn.addEventListener('click', () => {
    $$('.filter-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    state.member = btn.dataset.member;
    state.source = '';   // 換成員時清掉帳號篩選，免得選到互斥的組合變成空白
    state.page = 1;
    renderLatest();
    renderSources();
  }));
}

// 日期區間篩選只有圖庫頁有
function setupDateFilter() {
  const from = $('#dateFrom');
  const to = $('#dateTo');
  const reset = $('#dateReset');
  if (!from || !to) return;

  const apply = () => {
    state.dateFrom = from.value;
    state.dateTo = to.value;
    state.page = 1;
    // 兩邊都填了就互相限制，避免選出空區間
    from.max = to.value || '';
    to.min = from.value || '';
    if (media) renderLatest();
  };

  from.addEventListener('change', apply);
  to.addEventListener('change', apply);
  reset.addEventListener('click', () => {
    from.value = ''; to.value = ''; from.max = ''; to.min = '';
    apply();
  });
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
function setupLightbox() {
  if (!$('#lightbox')) return;
  $('#lightboxClose').addEventListener('click', closeLightbox);
  $('#lightbox').addEventListener('click', e => { if (e.target.id === 'lightbox') closeLightbox(); });
  $('#lightboxSave').addEventListener('click', saveCurrentImage);
  $('#lightboxPrev').addEventListener('click', e => { e.stopPropagation(); stepLightbox(-1); });
  $('#lightboxNext').addEventListener('click', e => { e.stopPropagation(); stepLightbox(1); });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') closeLightbox();
    if (!lightboxItem) return;
    if (e.key === 'ArrowLeft') stepLightbox(-1);
    if (e.key === 'ArrowRight') stepLightbox(1);
  });
}

// 成員頁的「看照片」會帶 ?m=成員 過來
const wanted = new URLSearchParams(location.search).get('m');
if (MEMBER_ORDER.includes(wanted) && $('.filter-btn')) {
  state.member = wanted;
  $$('.filter-btn').forEach(b => b.classList.toggle('active', b.dataset.member === wanted));
}

setupFilters();
setupDateFilter();
setupIntro();
setupReveal();
setupLightbox();
loadData().catch(err => {
  console.error(err);
  const grid = $('#galleryGrid');
  if (grid) grid.innerHTML = `<div style="grid-column:1/-1;padding:2rem;color:#777">Unable to load gallery data.</div>`;
});
