// 粉絲推薦帳號的表單。送出後寫進試算表的 submissions 分頁等待審核，
// 管理者把 status 選成 ok 之後才會出現在帳號頁。

// 接受的帳號主頁網址（和 Apps Script 的規則一致）
const ACCOUNT_URL = /^https:\/\/(?:(?:www\.)?(?:x|twitter)\.com\/[A-Za-z0-9_]{1,15}|(?:www\.)?instagram\.com\/[A-Za-z0-9_.]{1,30}|(?:www\.)?tiktok\.com\/@[A-Za-z0-9_.]{1,30}|(?:www\.|m\.)?youtube\.com\/@[^\/\s?#]{1,60})\/?$/;

const form = document.getElementById('submitForm');
const msg = document.getElementById('submitMsg');

if (form) {
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = form.querySelector('.submit-btn');
    const data = Object.fromEntries(new FormData(form));
    // X App 分享出來的網址常帶 ?s=… 之類的尾巴
    data.url = (data.url || '').trim().split('?')[0];

    if (!ACCOUNT_URL.test(data.url)) {
      show('請填寫 X、Instagram、TikTok 或 YouTube 的帳號主頁網址', 'err');
      return;
    }

    btn.disabled = true;
    show('送出中…', '');
    try {
      // Apps Script 的 /exec 會 302 轉址到 googleusercontent.com，而那一段沒有 CORS 標頭，
      // 所以讀不到回應。用 no-cors 送出：請求仍會送達並執行，只是前端拿不到結果。
      // 格式檢查在上面已經做過，後端也會再驗一次，所以這裡直接視為成功。
      await fetch(SHARE_ENDPOINT, {
        method: 'POST',
        mode: 'no-cors',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({ action: 'submit', ...data }),
      });
      show('收到了，感謝推薦！確認後就會加入清單。', 'ok');
      form.reset();
    } catch (err) {
      console.error(err);
      show('送出失敗，請稍後再試。', 'err');
    } finally {
      btn.disabled = false;
    }
  });
}

function show(text, kind) {
  msg.textContent = text;
  msg.className = 'submit-msg' + (kind ? ' ' + kind : '');
}
