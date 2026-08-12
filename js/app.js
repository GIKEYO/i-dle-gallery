const state = { member: 'ALL', introSeen: false };
let media = null;
let tracks = [];
let currentTrack = 0;

const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];

async function loadData() {
  const res = await fetch('data/content.json');
  if (!res.ok) throw new Error('Failed to load data/content.json');
  media = await res.json();
  tracks = media.music || [];
  renderLatest();
  renderPhotos();
  renderVideos();
  renderSocial();
  renderTracks();
  loadTrack(0, false);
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

function renderVideos() {
  const list = media.videos || [];
  $('#videoGrid').innerHTML = list.map(v => `
    <article class="video-card" data-id="${v.id}" tabindex="0">
      <div class="video-thumb"><img loading="lazy" src="${v.thumbnail}" alt="${escapeHtml(v.title)}"><div class="play-overlay"><span class="play-circle">▶</span></div></div>
      <div class="video-info"><strong>${escapeHtml(v.title)}</strong><p>YouTube · ${v.date}</p></div>
    </article>`).join('');
  $$('.video-card').forEach(card => {
    const v = list.find(x => x.id === card.dataset.id);
    card.addEventListener('click', () => openVideoModal(v));
    card.addEventListener('keydown', e => { if (e.key === 'Enter') openVideoModal(v); });
  });
}

function renderSocial() {
  const list = media.social || [];
  const grid = $('#socialGrid');
  if (!list.length) { grid.innerHTML = '<p class="social-empty">尚未加入任何 X / Instagram 貼文網址。</p>'; return; }
  grid.innerHTML = list.map(p => {
    if (p.type === 'x') {
      return `<div class="social-card social-x"><blockquote class="twitter-tweet" data-theme="dark"><a href="${p.url}"></a></blockquote></div>`;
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

function openVideoModal(v) {
  if (!v) return;
  $('#videoModalFrame').innerHTML = `<iframe src="https://www.youtube.com/embed/${v.videoId}?autoplay=1&rel=0" title="${escapeHtml(v.title)}" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen></iframe>`;
  $('#videoModal').classList.add('open');
  $('#videoModal').setAttribute('aria-hidden', 'false');
}
function closeVideoModal() {
  $('#videoModalFrame').innerHTML = '';
  $('#videoModal').classList.remove('open');
  $('#videoModal').setAttribute('aria-hidden', 'true');
}

function renderTracks() {
  $('#trackList').innerHTML = tracks.map((t, i) => `
    <div class="track-item ${i === currentTrack ? 'active' : ''}" data-index="${i}">
      <strong>${escapeHtml(t.title)}</strong><span>${escapeHtml(t.artist)}</span>
    </div>`).join('');
  $$('.track-item').forEach(el => el.addEventListener('click', () => loadTrack(Number(el.dataset.index), true)));
}

function loadTrack(index, autoplay = false) {
  if (!tracks.length) return;
  currentTrack = (index + tracks.length) % tracks.length;
  const t = tracks[currentTrack];
  const audio = $('#audio');
  audio.src = t.audio;
  $('#trackTitle').textContent = t.title;
  $('#trackArtist').textContent = t.artist;
  $('#playerArt').innerHTML = `<span>${escapeHtml(t.art)}</span>`;
  $$('.track-item').forEach((el, i) => el.classList.toggle('active', i === currentTrack));
  audio.load();
  if (autoplay) audio.play().catch(() => {});
  updatePlayIcon();
}

function updatePlayIcon() { $('#playBtn').textContent = $('#audio').paused ? '▶' : 'Ⅱ'; }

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

function setupPlayer() {
  const audio = $('#audio');
  $('#playBtn').addEventListener('click', () => audio.paused ? audio.play().catch(() => {}) : audio.pause());
  $('#prevBtn').addEventListener('click', () => loadTrack(currentTrack - 1, true));
  $('#nextBtn').addEventListener('click', () => loadTrack(currentTrack + 1, true));
  audio.addEventListener('play', updatePlayIcon);
  audio.addEventListener('pause', updatePlayIcon);
  audio.addEventListener('loadedmetadata', () => $('#duration').textContent = formatTime(audio.duration));
  audio.addEventListener('timeupdate', () => {
    $('#currentTime').textContent = formatTime(audio.currentTime);
    $('#progress').value = audio.duration ? (audio.currentTime / audio.duration) * 100 : 0;
  });
  audio.addEventListener('ended', () => loadTrack(currentTrack + 1, true));
  $('#progress').addEventListener('input', e => { if (audio.duration) audio.currentTime = audio.duration * (Number(e.target.value) / 100); });
}
function formatTime(v) { if (!Number.isFinite(v)) return '0:00'; const m = Math.floor(v / 60); const s = Math.floor(v % 60).toString().padStart(2,'0'); return `${m}:${s}`; }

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
function setupSoundToggle() {
  $('#soundToggle').addEventListener('click', () => {
    const audio = $('#audio');
    audio.muted = !audio.muted;
    $('#soundToggle').textContent = audio.muted ? '×' : '♫';
  });
}

setupFilters();
setupPlayer();
setupIntro();
setupReveal();
setupSoundToggle();
$('#lightboxClose').addEventListener('click', closeLightbox);
$('#lightbox').addEventListener('click', e => { if (e.target.id === 'lightbox') closeLightbox(); });
$('#videoModalClose').addEventListener('click', closeVideoModal);
$('#videoModal').addEventListener('click', e => { if (e.target.id === 'videoModal') closeVideoModal(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape') { closeLightbox(); closeVideoModal(); } });
loadData().catch(err => { console.error(err); $('#galleryGrid').innerHTML = `<div style="grid-column:1/-1;padding:2rem;color:#777">Unable to load gallery data.</div>`; });
