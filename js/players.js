// VIDEOS / MUSIC 兩個區塊的自訂 YouTube 播放器。
// 資料來自 data/youtube.json（由 GitHub Actions 用 YouTube Data API 定期更新）。

const YT_DATA_URL = 'data/youtube.json';
const players = [];

class Player {
  constructor(root) {
    this.root = root;
    this.key = root.dataset.player;
    this.tracks = [];
    this.filtered = [];
    this.index = -1;
    this.yt = null;
    this.ready = false;
    this.shuffle = root.dataset.shuffle === 'on';
    this.repeat = false;
    this.noun = this.key === 'music' ? 'songs' : 'videos';

    this.mount = root.querySelector('.yt-mount');
    this.listEl = root.querySelector('.track-list');
    this.countEl = root.querySelector('.list-count');
    this.searchEl = root.querySelector('.list-search');
    this.titleEl = root.querySelector('.now-title');
    this.metaEl = root.querySelector('.now-meta');
    this.indexEl = root.querySelector('.now-index');
    this.playBtn = root.querySelector('.ctrl.play');
    this.shuffleBtn = root.querySelector('.ctrl.shuffle');
    this.repeatBtn = root.querySelector('.ctrl.repeat');

    this.shuffleBtn.classList.toggle('active', this.shuffle);
    this.shuffleBtn.setAttribute('aria-pressed', String(this.shuffle));

    this.bind();
  }

  bind() {
    this.root.querySelector('.ctrl.prev').addEventListener('click', () => this.step(-1));
    this.root.querySelector('.ctrl.next').addEventListener('click', () => this.step(1));

    this.playBtn.addEventListener('click', () => {
      if (!this.ready || this.index < 0) { if (this.tracks.length) this.play(0); return; }
      const state = this.yt.getPlayerState();
      if (state === YT.PlayerState.PLAYING) this.yt.pauseVideo();
      else this.yt.playVideo();
    });

    this.shuffleBtn.addEventListener('click', () => {
      this.shuffle = !this.shuffle;
      this.shuffleBtn.classList.toggle('active', this.shuffle);
      this.shuffleBtn.setAttribute('aria-pressed', String(this.shuffle));
    });

    this.repeatBtn.addEventListener('click', () => {
      this.repeat = !this.repeat;
      this.repeatBtn.classList.toggle('active', this.repeat);
      this.repeatBtn.setAttribute('aria-pressed', String(this.repeat));
    });

    this.searchEl.addEventListener('input', (e) => {
      const q = e.target.value.trim().toLowerCase();
      this.filtered = q
        ? this.tracks.filter(t => (t.title || '').toLowerCase().includes(q))
        : this.tracks.slice();
      this.renderList();
    });
  }

  setTracks(tracks) {
    this.tracks = tracks;
    this.filtered = tracks.slice();
    this.countEl.textContent = `${tracks.length} ${this.noun}`;
    this.renderList();
  }

  renderList() {
    if (!this.tracks.length) {
      this.listEl.innerHTML = '<p class="list-empty">尚未同步播放清單資料。<br><small>到 GitHub Actions 執行 Update YouTube Playlists。</small></p>';
      return;
    }
    if (!this.filtered.length) {
      this.listEl.innerHTML = '<p class="list-empty">找不到符合的項目</p>';
      return;
    }
    this.listEl.innerHTML = this.filtered.map((t) => {
      const i = this.tracks.indexOf(t);
      return `
        <button class="track ${i === this.index ? 'active' : ''}" data-index="${i}" type="button">
          <span class="track-no">${String(i + 1).padStart(2, '0')}</span>
          <img loading="lazy" src="${t.thumbnail}" alt="">
          <span class="track-title">${escapeHtml(t.title)}</span>
        </button>`;
    }).join('');

    this.listEl.querySelectorAll('.track').forEach(btn => {
      btn.addEventListener('click', () => this.play(Number(btn.dataset.index)));
    });
  }

  play(i) {
    const track = this.tracks[i];
    if (!track) return;
    this.index = i;
    this.indexEl.textContent = String(i + 1).padStart(2, '0');
    this.titleEl.textContent = track.title;
    this.metaEl.textContent = track.channelTitle || '';
    this.renderList();

    if (this.ready) this.yt.loadVideoById(track.videoId);
    else this.pending = track.videoId;
  }

  step(delta) {
    if (!this.tracks.length) return;
    if (this.shuffle && delta > 0) {
      let next = this.index;
      while (this.tracks.length > 1 && next === this.index) {
        next = Math.floor(Math.random() * this.tracks.length);
      }
      this.play(next);
      return;
    }
    const len = this.tracks.length;
    this.play((this.index + delta + len) % len);
  }

  updatePlayIcon() {
    if (!this.ready) return;
    this.playBtn.textContent = this.yt.getPlayerState() === YT.PlayerState.PLAYING ? '❚❚' : '▶';
  }

  initYouTube() {
    this.yt = new YT.Player(this.mount, {
      videoId: '',
      playerVars: { autoplay: 0, controls: 1, rel: 0, modestbranding: 1, playsinline: 1 },
      events: {
        onReady: () => {
          this.ready = true;
          if (this.pending) { this.yt.loadVideoById(this.pending); this.pending = null; }
        },
        onStateChange: (e) => {
          this.updatePlayIcon();
          if (e.data === YT.PlayerState.ENDED) {
            if (this.repeat && this.index >= 0) this.play(this.index);
            else this.step(1);
          }
        },
      },
    });
  }
}

function escapeHtml(s = '') {
  return String(s).replace(/[&<>"']/g, c => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#039;' }[c]));
}

async function loadPlayers() {
  document.querySelectorAll('.player').forEach(el => players.push(new Player(el)));
  if (!players.length) return;

  let data;
  try {
    const res = await fetch(`${YT_DATA_URL}?v=${Date.now()}`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    data = await res.json();
  } catch (err) {
    console.error('無法載入 data/youtube.json', err);
    players.forEach(p => p.setTracks([]));
    return;
  }

  players.forEach(p => {
    const items = data.playlists?.[p.key]?.items || [];
    p.setTracks(items.filter(x => x.videoId));
  });
}

// YouTube IFrame API 載入完成後才能建立播放器
window.onYouTubeIframeAPIReady = function () {
  players.forEach(p => p.initYouTube());
};

loadPlayers();
