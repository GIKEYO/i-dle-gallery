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
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
