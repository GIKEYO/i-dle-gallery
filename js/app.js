const state = { member: 'ALL', introSeen: false, page: 1 };
let media = null;
let lightboxItem = null;
let lightboxIndex = 0;
const SHEET_CSV_URL = 'https://docs.google.com/spreadsheets/d/16HKKse5bNiwoQ7rG0sM50VkYPOHyO5rM1DlSdWl4WZY/export?format=csv';
const PAGE_SIZE = 12;

const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];

async function loadData() {
  const [content, sheetRows] = await Promise.all([
    fetch(`data/content.json?v=${Date.now()}`).then(res => {
      if (!res.ok) throw new Error('Failed to load data/content.json');
      return res.json();
    }),
    fetchSheetRows(SHEET_CSV_URL),
  ]);
  media = content;
  media.items = sheetRows.filter(r => r.type === 'item').map(r => ({
    id: r.id, title: r.title, member: r.member, date: r.date, source: r.source,
    images: splitImages(r.image), link: r.link || '',
  })).filter(r => r.images.length);
  renderLatest();
  renderSocial();
}

// 同一則貼文的多張圖用 | 隔開
function splitImages(value) {
  return String(value || '').split('|').map(s => s.trim()).filter(Boolean);
}

async function fetchSheetRows(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error('Failed to load Google Sheet');
  return parseCsv(await res.text());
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

function renderLatest() {
  const list = (media.items || []).filter(x => state.member === 'ALL' || x.member === state.member);
  const pageCount = Math.max(1, Math.ceil(list.length / PAGE_SIZE));
  if (state.page > pageCount) state.page = pageCount;
  const pageList = list.slice((state.page - 1) * PAGE_SIZE, state.page * PAGE_SIZE);

  $('#resultCount').textContent = pageCount > 1
    ? `${list.length} ARCHIVES · ${state.page}/${pageCount}`
    : `${list.length} ARCHIVES`;

  $('#galleryGrid').innerHTML = pageList.map(item => `
    <article class="gallery-card" data-id="${item.id}" tabindex="0">
      <img loading="lazy" src="${item.images[0]}" alt="${escapeHtml(item.title)}">
      <div class="card-overlay">
        <div><div class="card-title">${escapeHtml(item.title)}</div><div class="card-meta">${item.member} · ${item.date}</div></div>
        <span class="source-badge">${item.source}</span>
      </div>
      ${item.images.length > 1 ? `<span class="count-badge">1/${item.images.length}</span>` : ''}
    </article>`).join('');

  $$('.gallery-card').forEach(card => {
    const item = pageList.find(x => x.id === card.dataset.id);
    card.addEventListener('click', () => openLightbox(item));
    card.addEventListener('keydown', e => { if (e.key === 'Enter') openLightbox(item); });
  });

  renderPagination(pageCount);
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
    state.page = 1;
    renderLatest();
  }));
}

function setupIntro() {
  const intro = $('#intro');
  const enter = $('#enterBtn');
  const seen = sessionStorage.getItem('idle-gallery-intro');
  if (seen) intro.classList.add('hide');
  enter.addEventListener('click', () => { sessionStorage.setItem('idle-gallery-intro', '1'); intro.classList.add('hide'); });
}
function setupReveal() {
  const obs = new IntersectionObserver(entries => entries.forEach(e => e.isIntersecting && e.target.classList.add('visible')), { threshold: .12 });
  $$('.reveal').forEach(el => obs.observe(el));
}
setupFilters();
setupIntro();
setupReveal();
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
loadData().catch(err => { console.error(err); $('#galleryGrid').innerHTML = `<div style="grid-column:1/-1;padding:2rem;color:#777">Unable to load gallery data.</div>`; });
