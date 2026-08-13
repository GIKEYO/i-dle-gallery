// 粉絲推薦 X 帳號的表單。送出後寫進試算表的 submissions 分頁等待審核，
// 網站不會讀那個分頁，所以在管理者手動搬進主分頁之前不會出現在圖庫。

const SUBMIT_ENDPOINT = 'https://script.google.com/macros/s/AKfycbztQF4Ku6h3U7gfy-aDgPW9A0fg5155ykX8aQd-1muQlr4PBrhOUn4UCM5xVxZU3Efn1g/exec';

const form = document.getElementById('submitForm');
const msg = document.getElementById('submitMsg');

if (form) {
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = form.querySelector('.submit-btn');
    const data = Object.fromEntries(new FormData(form));

    if (!/^https:\/\/(x\.com|twitter\.com)\/[A-Za-z0-9_]{1,15}\/?$/.test((data.url || '').trim())) {
      show('請填寫 X 帳號主頁網址，例如 https://x.com/帳號', 'err');
      return;
    }

    btn.disabled = true;
    show('送出中…', '');
    try {
      // Apps Script 不處理 CORS preflight，用 text/plain 讓它算「簡單請求」
      const res = await fetch(SUBMIT_ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({ action: 'submit', ...data }),
      });
      const out = await res.json();
      if (!out.ok) throw new Error(out.error || '送出失敗');

      show(out.duplicate ? '這個帳號已經有人推薦過了，謝謝！' : '收到了，感謝推薦！確認後就會加入圖庫。', 'ok');
      form.reset();
    } catch (err) {
      console.error(err);
      show(String(err.message || err), 'err');
    } finally {
      btn.disabled = false;
    }
  });
}

function show(text, kind) {
  msg.textContent = text;
  msg.className = 'submit-msg' + (kind ? ' ' + kind : '');
}
