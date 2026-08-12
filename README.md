# i-dle Gallery

A fan-made i-dle visual archive starter built for GitHub Pages.

## Included in V2

- Intro / ENTER animation with session memory
- Responsive masonry-style photo gallery
- Member filtering: ALL / SOYEON / MIYEON / MINNIE / YUQI / SHUHUA / GROUP
- Lightbox photo viewer
- **Videos** — embeds a YouTube playlist directly (native YouTube player UI includes the playlist sidebar to pick any video)
- **Music** — embeds the same YouTube playlist with `shuffle=1` for random playback
- **X / Instagram 嵌入** — X 用官方 timeline widget 顯示該帳號的即時貼文；Instagram 用官方 embed.js 顯示個人檔案卡片，皆為官方嵌入元件，合法且穩定
- JSON data layer in `data/content.json`
- GitHub Pages-ready static project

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

Edit `data/content.json` for photos and social accounts. Videos and music come from the YouTube playlist embedded in `index.html` (see above).

## Next integration layer

The static front-end is intentionally separated from source connectors. Do not commit private cookies, access tokens, or browser session data to the repository.
