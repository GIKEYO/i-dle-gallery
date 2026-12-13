// 讀取站長自己維護的 Google 試算表（整份發布到網路），每個分類一個工作表，輸出 data/custom.json。
// 發布網址放在 GitHub 的隱藏設定 SHEET_CSV_URL（Secret），不寫進專案；沒設定就跳過。
// 工作表名稱就是分類，各工作表的編號在 scripts/sheet-tabs.json。
// 本機測試時 SHEET_CSV_URL 可以設成資料夾路徑，裡面放「工作表名稱.csv」。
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

const TABS = readJson(path.join(__dirname, 'sheet-tabs.json'), {});

// 發布網址可能是 .../pubhtml、.../pub?output=csv 等，統一轉成單一工作表的 CSV 網址
function tabUrl(source, gid) {
  const base = source.split(/[?#]/)[0].replace(/\/pubhtml$/, '/pub');
  return `${base}?gid=${gid}&single=true&output=csv`;
}

async function fetchText(url) {
  // Google 偶爾會暫時回傳錯誤頁（HTML），所以最多試 3 次
  let last = '';
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      // 加一個隨機參數，避免拿到 Google 幾分鐘前的快取
      const res = await fetch(`${url}&_=${Date.now()}`, { signal: AbortSignal.timeout(30000) });
      const text = await res.text();
      const head = text.replace(/^﻿/, '').trimStart();
      if (res.ok && !/^<(!doctype|html)/i.test(head)) return text;
      last = `HTTP ${res.status}，收到的內容開頭是：${head.slice(0, 80).replace(/\s+/g, ' ')}`;
    } catch (err) {
      last = String(err && err.message || err);
    }
    if (attempt < 3) await new Promise(resolve => setTimeout(resolve, attempt * 5000));
  }
  throw new Error(`試了 3 次都讀不到。${last}`);
}

async function loadTab(source, name) {
  if (!/^https?:\/\//i.test(source)) return fs.readFileSync(path.join(source, `${name}.csv`), 'utf8');
  try {
    return await fetchText(tabUrl(source, TABS[name]));
  } catch (err) {
    throw new Error(`「${name}」工作表：${err.message}`);
  }
}

// 連結欄可以寫「名稱 網址」。只寫網址時，名稱用該欄第一列的標題；標題是「連結1」這類就叫「連結」
function parseLink(text, fallback) {
  const m = text.match(/^(.*?)\s*(https?:\/\/\S+)$/);
  return m ? { n: m[1].trim() || fallback, u: m[2] } : null;
}

async function buildTab(name, csv, category, previous) {
  const rows = parseCsv(csv.replace(/^﻿/, ''));
  const header = (rows.shift() || []).map(h => h.trim());
  const idx = (n) => header.indexOf(n);
  // 「備註」右邊的每一欄都是連結欄；沒有「備註」欄時，只認「連結1」這類標題
  const noteAt = idx('備註');
  const linkCols = header.map((h, i) => (noteAt >= 0 ? i > noteAt : /^連結\d*$/.test(h)) ? i : -1).filter(i => i >= 0);
  const labelOf = (i) => /^連結\s*\d*$/.test(header[i]) || !header[i] ? '連結' : header[i];
  if (!linkCols.length || !header.some(h => /^連結\s*\d*$/.test(h))) throw new Error(`「${name}」工作表找不到「連結1」欄位。收到的第一列是：${header.slice(0, 6).join(' / ').slice(0, 80) || '（空的）'}`);

  const seen = new Set();
  const items = [];
  for (const [i, row] of rows.entries()) {
    const get = (n) => idx(n) < 0 ? '' : (row[idx(n)] || '').trim();
    const line = i + 2;
    const skip = (why) => notes.skipped.push(`${name} 第 ${line} 列：${why}`);
    const note = get('備註');
    if (note.startsWith('範例')) continue;
    if (note.includes('隱藏')) continue;

    const cells = linkCols.map(c => [(row[c] || '').trim(), labelOf(c)]).filter(([text]) => text);
    if (!cells.length) {
      if (['日期', '標題', '節目／系列'].some(get)) skip('沒有填連結');
      continue;
    }
    const links = [];
    let bad = '';
    for (const [cell, label] of cells) {
      const link = parseLink(cell, label);
      if (!link) { bad = cell; break; }
      if (!links.some(l => urlKey(l.u) === urlKey(link.u))) links.push(link);
    }
    if (bad) { skip(`連結格式不對（${bad.slice(0, 60)}）`); continue; }

    const key = urlKey(links[0].u);
    if (seen.has(key)) { skip(`和上面的列是同一個網址（${links[0].u}）`); continue; }

    const names = get('成員標籤').toUpperCase().split(/[,，、/\s]+/).filter(n => n && n !== '全團');
    const unknown = names.filter(n => !MEMBERS.includes(n));
    if (unknown.length) { skip(`認不得的成員「${unknown.join('、')}」`); continue; }

    const typedDate = get('日期') ? parseDate(get('日期')) : '';
    if (typedDate === null) { skip(`日期看不懂（${get('日期')}），請寫成 2026-12-09`); continue; }

    let title = get('標題');
    let date = typedDate;
    let auto;
    const id = (links[0].u.match(YT) || [])[1];
    if (id && (!title || !date)) {
      // 抓過的就沿用，只補還缺的
      auto = previous.get(`${category.key}|${key}`)?.auto || {};
      if ((!title && !auto.t) || (!date && !auto.d)) {
        const info = await youtubeInfo(id);
        auto = { t: info.t || auto.t || '', d: info.d || auto.d || '' };
      }
      title = title || auto.t;
      date = date || auto.d;
    }
    if (!title) notes.check.push(`${name} 第 ${line} 列：抓不到標題，暫時用網址當標題`);
    if (!date) notes.check.push(`${name} 第 ${line} 列：沒有日期，會排在影音庫最後面`);

    seen.add(key);
    items.push({
      c: category.key,
      d: date,
      s: get('節目／系列'), k: get('集數'),
      t: title || links[0].u,
      song: get('歌曲'), who: '',
      m: MEMBERS.filter(n => names.includes(n)),
      new: 1,
      links: note.includes('中字') ? links.map((l, n) => n === 0 && l.n === '連結' ? { ...l, n: '中字' } : l) : links,
      ...(auto ? { auto } : {}),
    });
  }
  return items;
}

function report(headline) {
  const section = (name, list) => list.length ? `\n### ${name}\n${list.map(s => `- ${s}`).join('\n')}\n` : '';
  const text = `## 影音庫試算表\n${headline}\n${section('跳過的列', notes.skipped)}${section('請檢查', notes.check)}`;
  console.log(text);
  if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, text);
}

async function main() {
  const source = process.env.SHEET_CSV_URL;
  if (!source) return report('還沒設定試算表網址，跳過。');

  const { categories } = readJson(path.join(ROOT, 'data', 'archive.json'), { categories: [] });
  const previous = new Map(readJson(OUT, { items: [] }).items.map(it => [`${it.c}|${urlKey(it.links[0].u)}`, it]));
  const items = [];
  const counts = [];
  // 只要有一個工作表讀不到就整個放棄，沿用上一次，避免整個分類突然消失
  for (const name of Object.keys(TABS)) {
    const category = categories.find(c => c.name === name);
    if (!category) throw new Error(`影音庫沒有「${name}」這個分類，請檢查 data/archive.json`);
    const got = await buildTab(name, await loadTab(source, name), category, previous);
    items.push(...got);
    counts.push(`${name} ${got.length}`);
  }
  fs.writeFileSync(OUT, JSON.stringify({ items }, null, 1) + '\n', 'utf8');
  report(`共 ${items.length} 筆（${counts.join('、')}），跳過 ${notes.skipped.length} 列。`);
}

// 讀不到試算表時保留上一次的 custom.json
main().catch((err) => report(`⚠️ 讀取失敗，沿用上次的內容：${err.message}`));
