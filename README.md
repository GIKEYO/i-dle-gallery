# i-dle Gallery

A fan-made i-dle visual archive starter built for GitHub Pages.

## Included in V2

- Intro / ENTER animation with session memory
- Responsive masonry-style photo gallery
- Member filtering: ALL / SOYEON / MIYEON / MINNIE / YUQI / SHUHUA / GROUP
- Lightbox photo viewer
- **YouTube 影片自動更新** — GitHub Actions 每 6 小時透過 YouTube 官方 RSS feed 抓頻道最新影片,免 API 金鑰,點縮圖直接站內播放（不跳出去）
- **X / Instagram 貼文嵌入** — 用官方嵌入元件（不是爬蟲）顯示指定貼文的照片/影片,合法且穩定
- Built-in music player with local audio files
- JSON data layer in `data/content.json`
- GitHub Pages-ready static project

## 設定 YouTube 自動更新

1. 找到官方頻道的 Channel ID（不是 handle）：
   - 打開頻道頁面 → 檢視原始碼 → 搜尋 `"channelId"`，或用第三方查詢工具如 https://commentpicker.com/youtube-channel-id.php
2. 打開 `data/content.json`，把 `youtube.channelId` 換成查到的 ID，例如：
   ```json
   "youtube": { "channelId": "UCxxxxxxxxxxxxxxxxxxxxxx" }
   ```
3. 推上 GitHub 後，`.github/workflows/update-youtube.yml` 會每 6 小時自動抓最新影片並 commit 回 `data/content.json`，也可以到 Actions 分頁手動按「Run workflow」立即更新。
4. 想本機手動跑一次：`node scripts/fetch-youtube.mjs`（需要 Node 18 以上）。

## 新增 X / Instagram 貼文

打開 `data/content.json` 的 `social` 陣列，貼上完整貼文網址即可，例如：

```json
"social": [
  { "type": "x", "url": "https://x.com/official_i_dle/status/1234567890", "member": "GROUP" },
  { "type": "instagram", "url": "https://www.instagram.com/p/AbCdEfG/", "member": "SOYEON" }
]
```

網站會用 X / Instagram 官方提供的嵌入元件把該則貼文的照片或影片顯示出來，可直接在站內播放。

> 為什麼不做「自動搜尋抓取全部貼文」？X 和 Instagram 目前都沒有免費、公開的「搜尋最新貼文」API（X 要付費、IG 只開放給自己擁有的帳號），用程式硬爬公開頁面容易違反使用條款也容易被封鎖，所以這裡選擇官方認可、穩定合法的嵌入方式。

## Run locally

Because the site loads JSON with `fetch()`, use a local web server instead of opening `index.html` directly.

```bash
python -m http.server 8080
```

Then open `http://localhost:8080`.

## Deploy to GitHub Pages

1. Create a GitHub repository named `idle-gallery`.
2. Upload all files from this folder.
3. In GitHub: Settings → Pages → Deploy from branch → `main` / root.
4. Open the generated Pages URL.

## Replace media

Edit `data/content.json`.

For local music, place your own files in `assets/music/` and update the `audio` field.

## Next integration layer

The static front-end is intentionally separated from source connectors. The recommended next step is a GitHub Actions job that pulls official/authorized metadata from YouTube, X and Instagram into JSON. Do not commit private cookies, access tokens, or browser session data to the repository.
