// Instagram / TikTok 官方嵌入卡片與其他帳號連結
const escapeHtml = (s = '') => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;' }[c]));

// 嵌入被瀏覽器擋掉時，blockquote 裡的文字連結仍然可以點
function accountsHtml({ instagram, tiktok, links = [] }) {
  const ig = `https://www.instagram.com/${encodeURIComponent(instagram)}/`;
  const tt = tiktok ? `https://www.tiktok.com/@${encodeURIComponent(tiktok)}` : '';
  return `
    <blockquote class="instagram-media" data-instgrm-permalink="${ig}" data-instgrm-version="14">
      <a href="${ig}" target="_blank" rel="noopener">@${escapeHtml(instagram)} 的 Instagram ↗</a>
    </blockquote>
    ${tt ? `<blockquote class="tiktok-embed" cite="${tt}" data-unique-id="${escapeHtml(tiktok)}" data-embed-type="creator">
      <section><a href="${tt}" target="_blank" rel="noopener">@${escapeHtml(tiktok)} 的 TikTok ↗</a></section>
    </blockquote>` : ''}
    <div class="account-links">${links.map(l => `
      <a href="${escapeHtml(l.url)}" target="_blank" rel="noopener"><b>${escapeHtml(l.site)}</b><span>${escapeHtml(l.name)}</span><i>↗</i></a>`).join('')}
    </div>`;
}

// 卡片畫好後才載入官方 script，它們載入時會掃描頁面上的 blockquote
function loadEmbeds() {
  const scripts = ['https://www.instagram.com/embed.js'];
  if (document.querySelector('.tiktok-embed')) scripts.push('https://www.tiktok.com/embed.js');
  scripts.forEach(src => {
    const s = document.createElement('script');
    s.src = src;
    s.async = true;
    document.body.appendChild(s);
  });
}
