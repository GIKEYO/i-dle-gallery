// 自動抓取 YouTube 頻道最新影片
// 用的是 YouTube 官方公開提供的頻道 RSS feed,完全免費、不需要 API 金鑰、不會違反使用條款。
// https://www.youtube.com/feeds/videos.xml?channel_id=CHANNEL_ID
//
// 執行方式: node scripts/fetch-youtube.mjs
// (GitHub Actions 會自動排程執行,見 .github/workflows/update-youtube.yml)

import { readFile, writeFile } from 'node:fs/promises';

const DATA_PATH = new URL('../data/content.json', import.meta.url);
const MAX_VIDEOS = 12;

async function main() {
  const raw = await readFile(DATA_PATH, 'utf-8');
  const data = JSON.parse(raw);

  const channelId = data.youtube?.channelId;
  if (!channelId || channelId.startsWith('REPLACE_WITH')) {
    console.log('尚未設定 youtube.channelId,略過更新。請編輯 data/content.json 填入頻道 ID。');
    return;
  }

  const feedUrl = `https://www.youtube.com/feeds/videos.xml?channel_id=${encodeURIComponent(channelId)}`;
  const res = await fetch(feedUrl);
  if (!res.ok) {
    throw new Error(`抓取 RSS 失敗: ${res.status} ${res.statusText}`);
  }
  const xml = await res.text();

  const entries = [...xml.matchAll(/<entry>([\s\S]*?)<\/entry>/g)].map((m) => m[1]);
  if (!entries.length) {
    console.log('RSS feed 沒有回傳任何影片項目,請確認 channelId 是否正確。');
    return;
  }

  const videos = entries.slice(0, MAX_VIDEOS).map((entry) => {
    const videoId = pick(entry, /<yt:videoId>(.*?)<\/yt:videoId>/);
    const title = decodeEntities(pick(entry, /<title>(.*?)<\/title>/));
    const published = pick(entry, /<published>(.*?)<\/published>/);
    const date = published ? published.slice(0, 10) : '';
    return {
      id: `yt-${videoId}`,
      videoId,
      title,
      date,
      thumbnail: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
    };
  }).filter((v) => v.videoId);

  data.videos = videos;

  await writeFile(DATA_PATH, JSON.stringify(data, null, 2) + '\n', 'utf-8');
  console.log(`已更新 ${videos.length} 部影片到 data/content.json`);
}

function pick(str, regex) {
  const m = str.match(regex);
  return m ? m[1].trim() : '';
}

function decodeEntities(str) {
  return str
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
