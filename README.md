# i-dle Gallery

A fan-made i-dle visual archive starter built for GitHub Pages.

## Included in V2

- Intro / ENTER animation with session memory
- **Videos / Music** — 自訂 YouTube 播放器：側欄歌曲清單、搜尋、上下首、隨機、單曲循環、播完自動下一首。曲目資料由 GitHub Actions 用 YouTube Data API 定期同步
- **Music 自動播放** — 按下 ENTER GALLERY 後 10 秒隨機播放一首（使用者已自行操作播放器時不搶播；被瀏覽器自動播放政策擋下時安靜略過）。延遲時間見 `js/players.js` 的 `MUSIC_AUTOPLAY_DELAY`
- **響應式排版** — 900px / 580px 兩組斷點，畫廊在桌面 5 欄、平板 3 欄、手機 2 欄。viewport 允許使用者自行雙指縮放（`user-scalable=yes`）
- GitHub Pages-ready static project

## 帳號頁（`latest.html`）

只列帳號連結，不放照片。上方「官方帳號」取自 `data/members.json`；下方「粉絲帳號分享」在 `data/accounts.json`，新增帳號就加一行（`platform` 填 `IG` 或 `X`）。

## Videos / Music 播放清單

曲目資料存在 `data/youtube.json`，由 `.github/workflows/update-youtube.yml` 每 6 小時執行 `scripts/fetch-youtube.js` 更新（也可以到 Actions 分頁手動按 Run workflow 立即更新）。

**前置設定**：需要一組 YouTube Data API v3 金鑰，存成 repo 的 Actions secret，名稱 `YOUTUBE_API_KEY`。
金鑰不要寫進程式碼或前端 JS。

**更換播放清單**：改 `scripts/fetch-youtube.js` 開頭 `PLAYLISTS` 裡的 id，或在 workflow 加上環境變數 `YOUTUBE_VIDEOS_PLAYLIST_ID` / `YOUTUBE_MUSIC_PLAYLIST_ID` 覆寫。同時記得更新 `index.html` 裡兩個 `OPEN PLAYLIST` 連結。

目前設定：

| 區塊 | 播放清單 |
|------|---------|
| videos | `PLG8DKAYW6M264immTa4KjaGkYBF1FHJ5X` |
| music | `OLAK5uy_nsqlD2_RJ-HE2rjfygPHv76qT2cGLW_QI` |

> API 免費額度為每天 10,000 單位，抓一次播放清單約 1 單位，每 6 小時跑一次完全用不完。

## 粉絲推薦帳號（審核流程）

`latest.html` 下方的表單會把推薦的 X 帳號寫進試算表的 `submissions` 分頁，狀態是 `pending`。
要收錄就把帳號加進 `data/accounts.json`，再把該列的 `status` 改成 `done` 或刪掉。

## 首頁的成員介紹與作品

文字與帳號都在 `data/members.json`：`instagram` 用官方嵌入卡片（自動顯示最新內容），其他平台（含 TikTok）寫在 `links`。
團體介紹、官方帳號與專輯／單曲列表（`discography`）是同一份檔案的 `group`。

## 影音庫（`watch.html`）

- `data/archive.json`：整理自粉絲製作的《I-DLE 影音整理》試算表，加上從官方頻道補的集數
- `data/programs.json`：GitHub Actions 同步的官方節目清單，頁面只會補上試算表還沒收到的新集數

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

Videos and music come from the YouTube playlist embedded in `index.html` (see above).

## Next integration layer

The static front-end is intentionally separated from source connectors. Do not commit private cookies, access tokens, or browser session data to the repository.
