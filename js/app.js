const state = { member: 'ALL', introSeen: false };
let media = null;
const SHEET_CSV_URL = 'https://docs.google.com/spreadsheets/d/16HKKse5bNiwoQ7rG0sM50VkYPOHyO5rM1DlSdWl4WZY/export?format=csv';

const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];

async function loadData() {
  const [content, sheetRows] = await Promise.all([
    fetch('data/content.json').then(res => {
      if (!res.ok) throw new Error('Failed to load data/content.json');
      return res.json();
    }),
    fetchSheetRows(SHEET_CSV_URL),
  ]);
  media = content;
  media.items = sheetRows.filter(r => r.type === 'item').map(r => ({
    id: r.id, title: r.title, member: r.member, date: r.date, source: r.source, image: r.image,
  }));
  media.photos = sheetRows.filter(r => r.type === 'photo').map(r => ({ title: r.title, image: r.image }));
  renderLatest();
  renderPhotos();
  renderSocial();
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
  $('#resultCount').textContent = `${list.length} ARCHIVES`;
  $('#galleryGrid').innerHTML = list.map(item => `
    <article class="gallery-card" data-id="${item.id}" tabindex="0">
      <img loading="lazy" src="${item.image}" alt="${escapeHtml(item.title)}">
      <div class="card-overlay">
        <div><div class="card-title">${escapeHtml(item.title)}</div><div class="card-meta">${item.member} · ${item.date}</div></div>
        <span class="source-badge">${item.source}</span>
      </div>
    </article>`).join('');
  $$('.gallery-card').forEach(card => {
    const item = list.find(x => x.id === card.dataset.id);
    card.addEventListener('click', () => openLightbox(item));
    card.addEventListener('keydown', e => { if (e.key === 'Enter') openLightbox(item); });
  });
}

function renderPhotos() {
  $('#photoStrip').innerHTML = (media.photos || []).slice(0, 5).map(item => `
    <div class="photo-thumb" title="${escapeHtml(item.title)}"><img loading="lazy" src="${item.image}" alt="${escapeHtml(item.title)}"></div>`).join('');
}

function renderSocial() {
  const list = media.social || [];
  const grid = $('#socialGrid');
  if (!list.length) { grid.innerHTML = '<p class="social-empty">尚未加入任何 X / Instagram 網址。</p>'; return; }
  grid.innerHTML = list.map(p => {
    if (p.type === 'x') {
      return `<div class="social-card social-x"><a class="twitter-timeline" data-theme="dark" data-height="420" href="${p.url}">Tweets by ${escapeHtml(p.member || '')}</a></div>`;
    }
    if (p.type === 'instagram') {
      return `<div class="social-card social-ig"><blockquote class="instagram-media" data-instgrm-permalink="${p.url}" data-instgrm-version="14"></blockquote></div>`;
    }
    return '';
  }).join('');
  // 官方 widget script 只有在頁面第一次載入時會自動掃描,動態插入的內容要手動再叫一次
  if (window.twttr && window.twttr.widgets) window.twttr.widgets.load(grid);
  if (window.instgrm && window.instgrm.Embeds) window.instgrm.Embeds.process();
}

function openLightbox(item) {
  if (!item) return;
  $('#lightboxImage').src = item.image;
  $('#lightboxImage').alt = item.title;
  $('#lightboxMeta').textContent = `${item.title}  ·  ${item.member}  ·  ${item.date}  ·  ${item.source}`;
  $('#lightbox').classList.add('open');
  $('#lightbox').setAttribute('aria-hidden', 'false');
}
function closeLightbox() {
  $('#lightbox').classList.remove('open');
  $('#lightbox').setAttribute('aria-hidden', 'true');
}
function escapeHtml(s = '') { return String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#039;'}[c])); }

function setupFilters() {
  $$('.filter-btn').forEach(btn => btn.addEventListener('click', () => {
    $$('.filter-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    state.member = btn.dataset.member;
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
document.addEventListener('keydown', e => { if (e.key === 'Escape') closeLightbox(); });
loadData().catch(err => { console.error(err); $('#galleryGrid').innerHTML = `<div style="grid-column:1/-1;padding:2rem;color:#777">Unable to load gallery data.</div>`; });
