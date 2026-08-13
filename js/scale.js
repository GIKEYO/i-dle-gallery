// 整頁等比縮放：所有裝置都渲染同一份桌面版面（見 #scaleRoot 的固定寬度，
// css/main.css），再用 CSS transform 依視窗寬度縮放，取代響應式重排版。
// 使用者仍可用瀏覽器/手機的縮放手勢再放大細節。

const DESIGN_WIDTH = 1512;

function applyScale() {
  const root = document.getElementById('scaleRoot');
  if (!root) return;

  const scale = window.innerWidth / DESIGN_WIDTH;
  root.style.transform = `scale(${scale})`;

  // scaleRoot 是 position:absolute，不佔文件流，所以要自己把 body 撐到
  // 縮放後的高度，捲動範圍才會正確。offsetHeight 拿的是縮放前的版面高度。
  document.body.style.height = `${root.offsetHeight * scale}px`;
}

let resizeTimer;
window.addEventListener('resize', () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(applyScale, 80);
});

applyScale();
// 字型、圖片載入完可能讓內容變高，載入後再校正一次高度
window.addEventListener('load', applyScale);
