# i-dle Gallery

A fan-made i-dle visual archive starter built for GitHub Pages.

## Included in V2

- Intro / ENTER animation with session memory
- Responsive masonry-style photo gallery，每頁 12 筆並附分頁
- Member filtering: ALL / GROUP / MIYEON / MINNIE / SOYEON / YUQI / SHUHUA
- Lightbox photo viewer — 多張圖的貼文可左右切換（也支援鍵盤 ←→），並附原貼文連結
- **SAVE JPG** — 燈箱可直接下載目前這張圖。畫面顯示用 webp（省流量），下載時改要 `format=jpg` 拿真正的 JPEG，檔名自動帶來源帳號與日期
- **Videos / Music** — 自訂 YouTube 播放器：側欄歌曲清單、搜尋、上下首、隨機、單曲循環、播完自動下一首。曲目資料由 GitHub Actions 用 YouTube Data API 定期同步
- **Music 自動播放** — 按下 ENTER GALLERY 後 10 秒隨機播放一首（使用者已自行操作播放器時不搶播；被瀏覽器自動播放政策擋下時安靜略過）。延遲時間見 `js/players.js` 的 `MUSIC_AUTOPLAY_DELAY`
- **Social 區塊** — 分成 Instagram / TikTok / Berriz 三塊。前兩者用官方 embed.js 顯示個人檔案卡片；TikTok 有些帳號關閉了嵌入權限（例如官方的 @official_i_dle），在 `content.json` 標 `"embed": false` 就會改用連結卡片，不會留一塊空白。Berriz 是需登入的網頁應用，沒有嵌入元件，固定用連結卡片
- **響應式排版** — 900px / 580px 兩組斷點，畫廊在桌面 5 欄、平板 3 欄、手機 2 欄。viewport 允許使用者自行雙指縮放（`user-scalable=yes`）
- **獨立圖庫頁 `latest.html`** — 5 欄排版、每頁 20 筆，可依成員與**自訂日期區間**篩選（兩者可並用），並附粉絲推薦帳號的表單
- **畫廊資料來源是 Google Sheet**，不用改程式碼、不用推 GitHub 就能新增照片（見下方說明）
- Social 帳號設定在 `data/content.json`
- GitHub Pages-ready static project

## 新增照片

畫廊資料來自 Google Sheet，網址寫在 `js/app.js` 開頭的 `SHEET_CSV_URL`。

1. 打開該試算表（連結見 `SHEET_CSV_URL` 所指的 spreadsheet ID）
2. 新增一列，欄位：
   - `type`：固定填 `item`
   - `id`：隨意不重複的編號
   - `title`：來源帳號，例如 `@lovememore_my`
   - `member`：GROUP / MIYEON / MINNIE / SOYEON / YUQI / SHUHUA
   - `date`：`YYYY-MM-DD`，網站依此新到舊排序
   - `source`：`X` 或 `IG`
   - `image`：圖片網址（必填）。同一則貼文有多張圖時用 `|` 隔開，網站會合併成一張卡片
   - `link`：原貼文網址，燈箱下方的「VIEW POST」會連過去
3. 存檔後重新整理網站就會看到新照片，不用改程式碼或推送 GitHub

> 試算表的共用權限必須設成「知道連結的任何人 / 檢視者」，網站才能讀取到資料。

### 用程式寫入試算表

專案另外附了一份 Apps Script（綁在同一份試算表），部署成網頁應用程式後可以用 POST 寫入：

```json
{ "secret": "...", "mode": "replace", "rows": [ { "type": "item", "id": "...", ... } ] }
```

會自動補齊標題列、依 `image` 第一張圖去除重複、寫入後依日期排序。
帶 `"mode": "replace"` 會先清空既有資料整批換新，不帶則是只附加新資料。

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

`latest.html` 下方的表單會把推薦的 X 帳號寫進**同一份試算表的 `submissions` 分頁**，狀態一律是 `pending`。

網站永遠不會讀 `submissions` 分頁，所以在你手動處理之前不會出現在圖庫。審核流程：

1. 打開試算表的 `submissions` 分頁看有沒有新的 pending
2. 覺得可以收錄的話，用瀏覽器去那個帳號收集照片，再寫進主分頁
3. 把該列的 `status` 改成 `done` 或直接刪掉

表單本身已有的防護：只接受 `https://x.com/帳號` 格式（單則貼文網址、IG 網址都會擋）、同帳號重複投稿只記一次、蜜罐欄位擋機器人。

## 新增 Instagram 帳號

打開 `data/content.json` 的 `social` 陣列，貼上帳號主頁網址即可，例如：

```json
"social": [
  { "type": "instagram", "url": "https://www.instagram.com/i_dle_official/", "member": "GROUP" }
]
```

會顯示該帳號的個人檔案預覽卡片。

TikTok 帳號則加在同一份檔案的 `tiktok` 陣列：

```json
"tiktok": [
  { "handle": "noodle.zip_offical", "member": "MIYEON" },
  { "handle": "official_i_dle", "member": "GROUP", "embed": false }
]
```

`embed: false` 代表該帳號不支援嵌入，會改用連結卡片。

Berriz 則加在 `berriz` 陣列：

```json
"berriz": [
  { "label": "i-dle", "member": "GROUP", "url": "https://berriz.in/zh-Hans/i-dle/" }
]
```

## 成員介紹（`members.html`）

文字資料在 `data/members.json`；照片自動取圖庫試算表裡該成員最新的一張。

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

Gallery photos come from the Google Sheet — see "新增照片" above. Social accounts are in `data/content.json`. Videos and music come from the YouTube playlist embedded in `index.html` (see above).

## Next integration layer

The static front-end is intentionally separated from source connectors. Do not commit private cookies, access tokens, or browser session data to the repository.
