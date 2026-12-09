// 留言、回報、影音推薦：寫進試算表的 messages 分頁，只有管理者看得到
(() => {
  const form = document.getElementById('messageForm');
  const msg = document.getElementById('submitMsg');
  const show = (text, kind) => {
    msg.textContent = text;
    msg.className = 'submit-msg' + (kind ? ' ' + kind : '');
  };

  // 推薦影音時網址必填、內容可留空，其他類型相反
  function syncLabels() {
    const video = form.type.value === '推薦影音';
    document.getElementById('urlLabel').textContent = video ? '影片網址' : '相關網址（可留空）';
    document.getElementById('contentLabel').textContent = video ? '說明（可留空）' : '內容';
    show('', '');
  }
  form.type.addEventListener('change', syncLabels);

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(form));
    data.url = data.url.trim();
    const video = data.type === '推薦影音';
    if (data.url && !/^https?:\/\/\S+$/.test(data.url)) return show('網址要以 https:// 開頭', 'err');
    if (video && !data.url) return show('請貼上影片網址', 'err');
    if (!video && !data.content.trim()) return show('請填寫內容', 'err');

    const btn = form.querySelector('.submit-btn');
    btn.disabled = true;
    show('送出中…', '');
    try {
      // Apps Script 轉址後讀不到 POST 回應，用 no-cors 送出；格式已在上面檢查過
      await fetch(SHARE_ENDPOINT, {
        method: 'POST',
        mode: 'no-cors',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({ action: 'message', ...data }),
      });
      form.reset();
      syncLabels();
      show('收到了，謝謝！', 'ok');
    } catch (err) {
      console.error(err);
      show('送出失敗，請稍後再試。', 'err');
    } finally {
      btn.disabled = false;
    }
  });
})();
