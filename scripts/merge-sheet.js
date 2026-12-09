// 讀取站長自己維護的 Google 試算表（發布到網路的 CSV），輸出 data/custom.json。
// 網址填在 scripts/sheet-config.json（或環境變數 SHEET_CSV_URL）；沒填就跳過。
// 有問題的列只跳過那一列並寫進 workflow 摘要，這支腳本不會讓整個更新失敗。

const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const OUT = path.join(ROOT, 'data', 'custom.json');
const MEMBERS = ['MIYEON', 'MINNIE', 'SOYEON', 'YUQI', 'SHUHUA'];
const YT = /(?:youtu\.be\/|youtube\.com\/(?:watch\?(?:[^#]*&)?v=|shorts\/|live\/|embed\/))([\w-]{11})/;

const readJson = (file, fallback) => {
  try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return fallback; }
};

const notes = { skipped: [], check: [] };

function parseCsv(text) {
  const rows = [];
  let row = [], cell = '', quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch !== '"') cell += ch;
      else if (text[i + 1] === '"') { cell += '"'; i++; }
      else quoted = false;
    } else if (ch === '"') quoted = true;
    else if (ch === ',') { row.push(cell); cell = ''; }
    else if (ch === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; }
    else if (ch !== '\r') cell += ch;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows;
}

// 同一支影片的不同寫法要視為同一個網址
function urlKey(url) {
  const id = (url.match(YT) || [])[1];
  if (id) return `yt:${id}`;
  try {
    const u = new URL(url);
    const host = u.hostname.replace(/^(www|m)\./, '');
    for (const k of [...u.searchParams.keys()]) {
      const tracking = /^(utm_|share_|spm|vd_source|buvid|si$|from|timestamp|unique_k)/.test(k);
      if (tracking || (host === 'bilibili.com' && k !== 'p')) u.searchParams.delete(k);
    }
    if (u.searchParams.get('p') === '1') u.searchParams.delete('p');
    return `${host}${u.pathname.replace(/\/+$/, '')}${u.search}`;
  } catch {
    return url;
  }
}

// 接受 2026-12-09、2026/12/9、2026.12.9、2026年12月9日、12/9/2026
function parseDate(value) {
  let m = value.match(/^(\d{4})\s*[-/.年]\s*(\d{1,2})\s*[-/.月]\s*(\d{1,2})\s*日?$/);
  let [y, mo, d] = m ? [m[1], m[2], m[3]] : [];
  if (!m) {
    m = value.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
    if (!m) return null;
    [mo, d, y] = [m[1], m[2], m[3]];
  }
  const iso = `${y}-${mo.padStart(2, '0')}-${d.padStart(2, '0')}`;
  const date = new Date(`${iso}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(iso) ? iso : null;
}

// 有 API 金鑰時可拿到標題與日期；沒有時 oEmbed 只拿得到標題
async function youtubeInfo(id) {
  const key = process.env.YOUTUBE_API_KEY;
  try {
    if (key) {
      const res = await fetch(`https://www.googleapis.com/youtube/v3/videos?${new URLSearchParams({ part: 'snippet', id, key })}`);
      const snippet = res.ok && (await res.json()).items?.[0]?.snippet;
      if (snippet) {
        // 以韓國日期為準，和官方清單一致
        const d = new Date(Date.parse(snippet.publishedAt) + 9 * 3600e3).toISOString().slice(0, 10);
        return { t: snippet.title, d };
      }
    }
    const res = await fetch(`https://www.youtube.com/oembed?${new URLSearchParams({ format: 'json', url: `https://youtu.be/${id}` })}`);
    return res.ok ? { t: (await res.json()).title, d: '' } : {};
  } catch {
    return {};
  }
}

async function loadCsv(source) {
  // 本機測試可以直接給 CSV 檔案路徑
  if (!/^https?:\/\//i.test(source)) return fs.readFileSync(source, 'utf8');
  const res = await fetch(source, { signal: AbortSignal.timeout(30000) });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.text();
}

async function build(csv) {
  const rows = parseCsv(csv.replace(/^﻿/, ''));
  const header = (rows.shift() || []).map(h => h.trim());
  const col = Object.fromEntries(['網址', '分類', '成員', '標題', '日期', '備註'].map(n => [n, header.indexOf(n)]));
  if (col['網址'] < 0) throw new Error('找不到「網址」欄位。請確認發布的是「影音新增」這張工作表，格式選 CSV');

  const archive = readJson(path.join(ROOT, 'data', 'archive.json'), { categories: [], items: [] });
  const archived = new Set(archive.items.flatMap(it => it.links.filter(l => !l.x).map(l => urlKey(l.u))));
  const previous = new Map(readJson(OUT, { items: [] }).items.map(it => [urlKey(it.links[0].u), it]));
  const seen = new Set();
  const items = [];

  for (const [i, row] of rows.entries()) {
    const get = (name) => (row[col[name]] || '').trim();
    const line = i + 2;
    const url = get('網址');
    const skip = (why) => notes.skipped.push(`第 ${line} 列：${why}`);

    if (get('備註').startsWith('範例')) continue;
    if (!url) {
      if (['分類', '成員', '標題', '日期'].some(get)) skip('沒有填網址');
      continue;
    }
    if (!/^https?:\/\/[^\s/]+\.[^\s]+$/i.test(url)) { skip(`網址格式不對（${url}）`); continue; }

    const key = urlKey(url);
    if (seen.has(key)) { skip(`和上面的列是同一個網址（${url}）`); continue; }
    if (archived.has(key)) { skip(`影音庫原本就有這個網址（${url}）`); continue; }

    const catName = get('分類');
    const category = archive.categories.find(c => c.name.replace(/\s/g, '').toLowerCase() === catName.replace(/\s/g, '').toLowerCase());
    if (catName && !category) { skip(`沒有「${catName}」這個分類`); continue; }

    const names = get('成員').toUpperCase().split(/[,，、/\s]+/).filter(n => n && n !== '全團');
    const unknown = names.filter(n => !MEMBERS.includes(n));
    if (unknown.length) { skip(`認不得的成員「${unknown.join('、')}」`); continue; }

    const typedDate = get('日期') ? parseDate(get('日期')) : '';
    if (typedDate === null) { skip(`日期看不懂（${get('日期')}），請寫成 2026-12-09`); continue; }

    let title = get('標題');
    let date = typedDate;
    let auto;
    const id = (url.match(YT) || [])[1];
    if (id && (!title || !date)) {
      // 抓過的就沿用，只補還缺的
      auto = previous.get(key)?.auto || {};
      if ((!title && !auto.t) || (!date && !auto.d)) {
        const info = await youtubeInfo(id);
        auto = { t: info.t || auto.t || '', d: info.d || auto.d || '' };
      }
      title = title || auto.t;
      date = date || auto.d;
    }
    if (!title) notes.check.push(`第 ${line} 列：抓不到標題，暫時用網址當標題（${url}）`);
    if (!date) notes.check.push(`第 ${line} 列：沒有日期，會排在影音庫最後面（${url}）`);

    seen.add(key);
    items.push({
      c: category?.key || '',
      d: date,
      s: '', k: '',
      t: title || url,
      song: '', who: '',
      m: MEMBERS.filter(n => names.includes(n)),
      new: 1,
      links: [{ n: get('備註').includes('中字') ? '中字' : '連結', u: url }],
      ...(auto ? { auto } : {}),
    });
  }
  return items;
}

function report(headline) {
  const section = (name, list) => list.length ? `\n### ${name}\n${list.map(s => `- ${s}`).join('\n')}\n` : '';
  const text = `## 影音新增試算表\n${headline}\n${section('跳過的列', notes.skipped)}${section('請檢查', notes.check)}`;
  console.log(text);
  if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, text);
}

async function main() {
  const source = process.env.SHEET_CSV_URL || readJson(path.join(__dirname, 'sheet-config.json'), {}).csvUrl;
  if (!source) return report('還沒設定試算表網址，跳過。');

  const items = await build(await loadCsv(source));
  fs.writeFileSync(OUT, JSON.stringify({ items }, null, 1) + '\n', 'utf8');
  report(`收錄 ${items.length} 筆，跳過 ${notes.skipped.length} 列。`);
}

// 讀不到試算表時保留上一次的 custom.json
main().catch((err) => report(`⚠️ 讀取失敗，沿用上次的內容：${err.message}`));
