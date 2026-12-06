// =========================================================
// こむぎ先生のパン読みもの：記事を集めるプログラム
//
// GitHub Actions（GitHubの自動処理）が2日ごとに動かします。
// ・data/sources.json に書いた取得元の RSS（新着記事の一覧）を読みます
// ・記事の「タイトル・URL・公開日・掲載元」だけを保存します
//   （本文はコピーしません。読了時間の目安を出すために文字数だけ数えます）
// ・取得に失敗した取得元は、前回までの記事をそのまま残します
// ・結果は data/columns.json（記事一覧）と data/update-log.json（更新記録）に書きます
//
// 外部のライブラリは使わず、Node.js だけで動きます。
// =========================================================
import { readFile, writeFile } from 'node:fs/promises';

const SOURCES_FILE = 'data/sources.json';
const COLUMNS_FILE = 'data/columns.json';
const LOG_FILE = 'data/update-log.json';

const INTERVAL_HOURS = 48;       // 更新の間隔
const MAX_ITEMS = 300;           // 保存しておく記事の最大数（新着がなくても過去の記事を残す）
const MAX_PER_SOURCE = 15;       // 1回で1つの取得元から取り込む最大数
const TIMEOUT_MS = 20000;        // 1回の通信を待つ最大時間
const USER_AGENT = 'PanbiyoriBot/1.0 (+https://github.com/rrrmrcl-hub/panbiyori)';

// 記事の種類（タイトルなどに含まれる言葉で分類します）
const CATEGORIES = [
  { id: 'season',    words: ['季節', 'クリスマス', 'シュトレン', 'パネトーネ', '桜', 'さくら', '春', '夏', '秋', '冬', '旬', 'お正月', 'ハロウィン'] },
  { id: 'yeast',     words: ['発酵', '酵母', 'イースト', 'ルヴァン', 'サワー種', '自家製酵母', '天然酵母', 'パン種'] },
  { id: 'material',  words: ['小麦', '強力粉', '準強力粉', '米粉', 'ライ麦', '全粒粉', '材料', 'バター', '粉'] },
  { id: 'history',   words: ['歴史', '由来', '起源', '発祥', '伝統', '誕生'] },
  { id: 'world',     words: ['世界', 'フランス', 'ドイツ', 'イタリア', 'イギリス', '北欧', 'トルコ', '海外', '各国', '文化'] },
  { id: 'interview', words: ['職人', 'インタビュー', 'シェフ', '店主', 'パン屋', 'ベーカリー', 'ブーランジェ'] },
  { id: 'rare',      words: ['珍しい', 'めずらしい', 'ご当地', '話題', '新食感', '初めて'] },
  { id: 'tech',      words: ['成形', 'こね', '捏ね', '焼成', '技術', '工程', 'コツ', '温度', '生地', 'クープ'] }
];

// ---------- 小さな道具 ----------
const now = new Date();

async function readJson(path, fallback) {
  try { return JSON.parse(await readFile(path, 'utf8')); }
  catch { return fallback; }
}

async function fetchText(url) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(url, {
      headers: { 'User-Agent': USER_AGENT, 'Accept': 'application/rss+xml, application/atom+xml, application/xml, text/xml, text/html;q=0.8, */*;q=0.5' },
      redirect: 'follow',
      signal: ctrl.signal
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return { text: await res.text(), finalUrl: res.url };
  } catch (e) {
    throw new Error(e.name === 'AbortError' ? '時間切れ（応答なし）' : e.message);
  } finally {
    clearTimeout(timer);
  }
}

// XMLの中の特別な書き方（CDATAや &amp; など）を普通の文字に戻す
function clean(s = '') {
  return s
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim();
}

function tag(block, names) {
  for (const name of names) {
    const m = block.match(new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)</${name}>`, 'i'));
    if (m) return m[1];
  }
  return '';
}

function absolute(href, base) {
  try { return new URL(href, base).href; } catch { return ''; }
}

// ページの中から RSS の場所を探す（<link rel="alternate" type="application/rss+xml">）
function discoverFeeds(html, base) {
  const found = [];
  for (const m of html.matchAll(/<link\b[^>]*>/gi)) {
    const t = m[0];
    if (!/rel=["']?alternate/i.test(t)) continue;
    if (!/type=["']?application\/(rss|atom)\+xml/i.test(t)) continue;
    const href = t.match(/href=["']([^"']+)["']/i);
    if (href) found.push(absolute(href[1], base));
  }
  return [...new Set(found)].filter(Boolean);
}

// RSS / Atom の記事を読み取る
function parseFeed(xml, base) {
  const items = [];
  const blocks = [...xml.matchAll(/<item\b[\s\S]*?<\/item>/gi), ...xml.matchAll(/<entry\b[\s\S]*?<\/entry>/gi)].map((m) => m[0]);
  for (const b of blocks) {
    const title = clean(tag(b, ['title']));
    let link = clean(tag(b, ['link']));
    if (!link) {
      const alt = b.match(/<link\b[^>]*rel=["']alternate["'][^>]*>/i) || b.match(/<link\b[^>]*href=[^>]*>/i);
      const href = alt && alt[0].match(/href=["']([^"']+)["']/i);
      if (href) link = href[1];
    }
    link = absolute(link, base);
    const dateRaw = clean(tag(b, ['pubDate', 'published', 'dc:date', 'updated']));
    const date = dateRaw && !isNaN(new Date(dateRaw)) ? new Date(dateRaw).toISOString() : null;
    // 本文は保存しない。分類と読了時間の目安のためだけに使う
    const body = clean(tag(b, ['content:encoded', 'content', 'description', 'summary']));
    const cats = clean([...b.matchAll(/<category\b[^>]*>([\s\S]*?)<\/category>/gi)].map((m) => m[1]).join(' '));
    if (title && /^https?:/.test(link)) items.push({ title, link, date, body, cats });
  }
  return items;
}

// robots.txt（サイトの持ち主が決めた「自動で読みに来るプログラム」へのルール）を確かめる
const robotsCache = new Map();
async function robotsAllows(url) {
  const u = new URL(url);
  if (!robotsCache.has(u.origin)) {
    let rules = [];
    try {
      const { text } = await fetchText(u.origin + '/robots.txt');
      let applies = false, inGroup = false;
      for (const raw of text.split(/\r?\n/)) {
        const line = raw.replace(/#.*/, '').trim();
        const m = line.match(/^([A-Za-z-]+)\s*:\s*(.*)$/);
        if (!m) continue;
        const key = m[1].toLowerCase(), val = m[2].trim();
        if (key === 'user-agent') {
          if (!inGroup) applies = false;
          inGroup = true;
          if (val === '*' || /panbiyori/i.test(val)) applies = true;
        } else {
          inGroup = false;
          if (applies && (key === 'disallow' || key === 'allow') && val) rules.push({ allow: key === 'allow', path: val });
        }
      }
    } catch { rules = []; }   // robots.txt がないときは制限なし
    robotsCache.set(u.origin, rules);
  }
  const path = u.pathname + u.search;
  let best = null;
  for (const r of robotsCache.get(u.origin)) {
    const pat = r.path.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\\\$$/, '$');
    if (new RegExp('^' + pat).test(path) && (!best || r.path.length > best.path.length)) best = r;
  }
  return !best || best.allow;
}

// タイトル → 記事のカテゴリー → 本文の順に見て、最初に当てはまった種類にする
function categorize(...texts) {
  for (const text of texts) {
    for (const c of CATEGORIES) if (c.words.some((w) => text.includes(w))) return c.id;
  }
  return 'other';
}

// 日本語はおよそ1分間に500文字読めるとして計算（本文が十分長いときだけ）
function readingMinutes(body) {
  const len = body.replace(/\s/g, '').length;
  if (len < 400) return null;
  return Math.max(1, Math.round(len / 500));
}

function makeId(url) {
  let h = 0;
  for (const ch of url) h = (h * 31 + ch.codePointAt(0)) >>> 0;
  return 'c' + h.toString(36);
}

// ---------- 本体 ----------
async function main() {
  const force = process.env.FORCE === '1';
  const config = await readJson(SOURCES_FILE, { sources: [] });
  const store = await readJson(COLUMNS_FILE, { updatedAt: null, items: [] });
  const log = await readJson(LOG_FILE, { lastRun: null, lastSuccess: null, sources: [], history: [] });

  // 前回の成功から48時間たっていなければ何もしない（手動・設定変更のときは必ず実行）
  if (!force && log.lastSuccess) {
    const hours = (now - new Date(log.lastSuccess)) / 3600000;
    if (hours < INTERVAL_HOURS - 1) {
      console.log(`前回の更新から ${hours.toFixed(1)} 時間なので、今回はお休みします。`);
      return;
    }
  }

  const known = new Map(store.items.map((it) => [it.url, it]));
  const results = [];
  let okCount = 0;
  let added = 0;

  for (const src of config.sources) {
    const r = { id: src.id, name: src.name, approved: !!src.approved, status: 'error', feed: src.feed || '', found: 0, matched: 0, added: 0, error: '' };
    try {
      let feedUrl = src.feed;
      if (!feedUrl) {
        if (!(await robotsAllows(src.site))) throw new Error('サイトのルール（robots.txt）で自動取得が禁止されています');
        const page = await fetchText(src.site);
        const feeds = discoverFeeds(page.text, page.finalUrl);
        r.discovered = feeds;
        if (!feeds.length) throw new Error('ページの中にRSSが見つかりませんでした');
        feedUrl = feeds[0];
        r.feed = feedUrl;
      }
      if (!(await robotsAllows(feedUrl))) throw new Error('サイトのルール（robots.txt）で自動取得が禁止されています');
      const { text, finalUrl } = await fetchText(feedUrl);
      const items = parseFeed(text, finalUrl);
      if (!items.length) throw new Error('RSSの中に記事が見つかりませんでした');
      r.found = items.length;

      const kw = src.keywords || [];
      const picked = items
        .filter((it) => !kw.length || kw.some((w) => (it.title + ' ' + it.cats + ' ' + it.body).includes(w)))
        .filter((it) => !(src.exclude || []).some((p) => new RegExp(p).test(it.title + ' ' + it.cats)))
        .slice(0, MAX_PER_SOURCE);
      r.matched = picked.length;

      for (const it of picked) {
        const prev = known.get(it.link);
        const entry = {
          id: makeId(it.link),
          title: it.title,
          url: it.link,
          source: src.id,
          sourceName: src.name,
          date: it.date,
          minutes: readingMinutes(it.body),
          category: categorize(it.title, it.cats, it.body.slice(0, 600)),
          approved: !!src.approved,
          firstSeen: prev ? prev.firstSeen : now.toISOString()
        };
        if (!prev) { added++; r.added++; }
        known.set(it.link, entry);
      }
      r.status = 'ok';
      okCount++;
    } catch (e) {
      r.error = e.message;
    }
    // 取得元の「使ってよい」設定や除外ルールが変わったときも、前回の記事に反映する
    for (const [url, it] of known) {
      if (it.source !== src.id) continue;
      if ((src.exclude || []).some((p) => new RegExp(p).test(it.title))) { known.delete(url); continue; }
      known.set(url, { ...it, approved: !!src.approved, sourceName: src.name });
    }
    results.push(r);
    console.log(`${r.status === 'ok' ? '◯' : '×'} ${src.name}：記事${r.found}件／対象${r.matched}件／新着${r.added}件 ${r.error}`);
  }

  // 一覧に載っていない取得元（削除した取得元）の記事は外す
  const ids = new Set(config.sources.map((s) => s.id));
  const items = [...known.values()]
    .filter((it) => ids.has(it.source))
    .sort((a, b) => (b.date || b.firstSeen).localeCompare(a.date || a.firstSeen))
    .slice(0, MAX_ITEMS);

  const success = okCount > 0;
  if (success) {
    await writeFile(COLUMNS_FILE, JSON.stringify({ updatedAt: now.toISOString(), items }, null, 2) + '\n');
  }

  log.lastRun = now.toISOString();
  if (success) log.lastSuccess = now.toISOString();
  log.result = success ? (okCount === config.sources.length ? 'すべて成功' : '一部失敗') : 'すべて失敗（前回の記事を表示し続けます）';
  log.sources = results;
  log.history = [{ at: now.toISOString(), result: log.result, added, ok: okCount, total: config.sources.length }, ...(log.history || [])].slice(0, 30);
  await writeFile(LOG_FILE, JSON.stringify(log, null, 2) + '\n');

  console.log(`結果：${log.result}（新着 ${added} 件）`);
}

main().catch((e) => {
  console.error('予期しないエラー：', e);
  process.exit(1);
});
