# i-dle Gallery

A fan-made i-dle visual archive starter built for GitHub Pages.

## Included in V2

- Intro / ENTER animation with session memory
- Responsive masonry-style photo gallery，每頁 12 筆並附分頁
- Member filtering: ALL / GROUP / MIYEON / MINNIE / SOYEON / YUQI / SHUHUA
- Lightbox photo viewer — 多張圖的貼文可左右切換（也支援鍵盤 ←→），並附原貼文連結
- **Videos** — embeds a YouTube playlist directly (native YouTube player UI includes the playlist sidebar to pick any video)
- **Music** — embeds the same YouTube playlist with `shuffle=1` for random playback
- **X / Instagram 嵌入** — X 用官方 timeline widget 顯示該帳號的即時貼文；Instagram 用官方 embed.js 顯示個人檔案卡片，皆為官方嵌入元件，合法且穩定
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

## 更換影片 / 音樂播放清單

打開 `index.html`，搜尋 `list=PLG8DKAYW6M264immTa4KjaGkYBF1FHJ5X`（Videos 與 Music 區塊各出現一次），換成你要的 YouTube 播放清單 ID 即可。

## 新增 X / Instagram 帳號

打開 `data/content.json` 的 `social` 陣列，貼上帳號主頁網址即可，例如：

```json
"social": [
  { "type": "x", "url": "https://x.com/official_i_dle", "member": "GROUP" },
  { "type": "instagram", "url": "https://www.instagram.com/i_dle_official/", "member": "GROUP" }
]
```

X 會顯示該帳號的即時貼文時間軸，Instagram 會顯示個人檔案預覽卡片。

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
