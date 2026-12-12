// 用 YouTube Data API v3 抓播放清單內容，存成 data/youtube.json。
// 由 .github/workflows/update-youtube.yml 定期執行，API 金鑰放在 GitHub Secret。

const fs = require('fs');
const path = require('path');

const API_KEY = process.env.YOUTUBE_API_KEY;

// 每個區塊各自的播放清單
const PLAYLISTS = [
  { key: 'videos', id: process.env.YOUTUBE_VIDEOS_PLAYLIST_ID || 'PLG8DKAYW6M264immTa4KjaGkYBF1FHJ5X' },
  { key: 'music',  id: process.env.YOUTUBE_MUSIC_PLAYLIST_ID  || 'OLAK5uy_nsqlD2_RJ-HE2rjfygPHv76qT2cGLW_QI' },
];

// 影音庫（watch.html）用的官方節目清單，輸出到 data/programs.json
const PROGRAMS = [
  { id: 'PLG8DKAYW6M25DujDXo0laGI4O4cM64Tcg', category: 'italk', name: 'I-TALK' },
  { id: 'PLG8DKAYW6M27fw09bLbtGh4x4GDzAXgHZ', category: 'own', name: 'I-LOG' },
  { id: 'PLG8DKAYW6M27QwRH09xiI8Zel7F1pmOS4', category: 'own', name: '#HASHTALK' },
  { id: 'PLG8DKAYW6M27_pBvSg8enr3RVrNlYF_pE', category: 'own', name: 'MY, Talk', members: ['MIYEON'] },
  { id: 'PLG8DKAYW6M24ZmCfDw4ylwX1DVKgVlihO', category: 'own', name: 'LeMINTalk', members: ['MINNIE'] },
  { id: 'PLG8DKAYW6M248qSNgKStucf-EHAk3BfzS', category: 'own', name: 'SONG TALK TALK', members: ['YUQI'] },
  { id: 'PLG8DKAYW6M25M0VNcud-7NEY2fAHakXV0', category: 'own', name: '네맘대로 아이들' },
  { id: 'PLG8DKAYW6M27gAmR3CxzM_MFnL35KNeeR', category: 'own', name: 'Syncopation 巡演幕後' },
  { id: 'PLG8DKAYW6M24BczmcRZjvNniyZsegTw6y', category: 'own', name: '日本巡演 逢い-dle 幕後' },
  { id: 'PLG8DKAYW6M264immTa4KjaGkYBF1FHJ5X', category: 'official', name: 'Music Video' },
  { id: 'PLG8DKAYW6M27vdXN6we4C2q-_1GFjTMVA', category: 'official', name: '練習室 / 舞蹈' },
];

if (!API_KEY) {
  console.error('缺少 YOUTUBE_API_KEY');
  process.exit(1);
}

async function fetchPage(playlistId, pageToken = '') {
  const params = new URLSearchParams({
    part: 'snippet,contentDetails,status',
    maxResults: '50',
    playlistId,
    key: API_KEY,
  });
  if (pageToken) params.set('pageToken', pageToken);

  const res = await fetch(`https://www.googleapis.com/youtube/v3/playlistItems?${params}`);
  const data = await res.json();
  if (!res.ok) throw new Error(data?.error?.message || `YouTube API HTTP ${res.status}`);
  return data;
}

async function fetchPlaylist(playlistId) {
  const items = [];
  let pageToken = '';

  do {
    const data = await fetchPage(playlistId, pageToken);

    for (const item of data.items || []) {
      const videoId = item.contentDetails?.videoId;
      const snippet = item.snippet || {};

      // 已刪除或私人的影片放進來只會變成播不出來的空項目
      if (!videoId) continue;
      if (item.status?.privacyStatus === 'private') continue;
      if (snippet.title === 'Deleted video' || snippet.title === 'Private video') continue;

      items.push({
        videoId,
        title: snippet.title || 'Untitled',
        thumbnail: snippet.thumbnails?.high?.url
                || snippet.thumbnails?.medium?.url
                || snippet.thumbnails?.default?.url
                || `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
        channelTitle: snippet.videoOwnerChannelTitle || '',
        publishedAt: item.contentDetails?.videoPublishedAt || snippet.publishedAt || null,
      });
    }

    pageToken = data.nextPageToken || '';
  } while (pageToken);

  return items;
}

async function main() {
  const output = { updatedAt: new Date().toISOString(), playlists: {} };

  for (const { key, id } of PLAYLISTS) {
    const items = await fetchPlaylist(id);
    output.playlists[key] = { playlistId: id, items };
    console.log(`${key}: ${items.length} 部影片 (${id})`);
  }

  const outPath = path.join(__dirname, '..', 'data', 'youtube.json');
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, JSON.stringify(output, null, 2) + '\n', 'utf8');
  console.log('已寫入 data/youtube.json');

  // 影音庫整理期間暫停同步官方節目清單（要恢復就拿掉下面這行的註解）
  // await writePrograms();
}

// 某個清單失敗時沿用上次的內容，不影響其他清單
async function writePrograms() {
  const file = path.join(__dirname, '..', 'data', 'programs.json');
  let previous = [];
  try { previous = JSON.parse(fs.readFileSync(file, 'utf8')).series || []; } catch {}

  const series = [];
  for (const program of PROGRAMS) {
    try {
      const items = (await fetchPlaylist(program.id))
        .map(({ videoId, title, publishedAt }) => ({ videoId, title, publishedAt }));
      series.push({ ...program, items });
      console.log(`${program.name}: ${items.length} 部影片`);
    } catch (err) {
      console.warn(`${program.name} 抓取失敗：${err.message}`);
      const old = previous.find(s => s.id === program.id);
      if (old) series.push(old);
    }
  }

  fs.writeFileSync(file, JSON.stringify({ updatedAt: new Date().toISOString(), series }) + '\n', 'utf8');
  console.log('已寫入 data/programs.json');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
