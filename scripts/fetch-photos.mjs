// =========================================================
// 選んだ写真をウィキメディア・コモンズから取り込むプログラム
// ・data/photos.json に書いた写真を、横1280ピクセルの大きさで img/photos/ に保存します
//   （大きさの調整はコモンズ側が行ったものをそのまま使い、こちらで再圧縮はしません）
// ・撮影者・ライセンス・元ページを data/photo-credits.json に書き出します
// =========================================================
import { readFile, writeFile, mkdir } from 'node:fs/promises';

const UA = 'PanbiyoriBot/1.0 (https://github.com/rrrmrcl-hub/panbiyori)';
const strip = (s = '') => s.replace(/<[^>]+>/g, '').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
const { photos } = JSON.parse(await readFile('data/photos.json', 'utf8'));
await mkdir('img/photos', { recursive: true });
const credits = {};
// コモンズが混みあって「少し待って」の画面（HTML）を返したときは、待ってから最大5回やり直します
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
async function getJson(url) {
  for (let i = 1; ; i++) {
    const res = await fetch(url, { headers: { 'User-Agent': UA } });
    const text = await res.text();
    try { return JSON.parse(text); } catch (e) {
      if (i >= 5) throw new Error(`コモンズから読めませんでした（${res.status}）`);
      console.log(`… 混みあっているので ${i * 10} 秒待ちます（${res.status}）`);
      await wait(i * 10000);
    }
  }
}

for (const p of photos) {
  const api = 'https://commons.wikimedia.org/w/api.php?' + new URLSearchParams({
    action: 'query', format: 'json', titles: p.title, prop: 'imageinfo', iiprop: 'url|extmetadata|mime', iiurlwidth: '1280'
  });
  const data = await getJson(api);
  await wait(300);
  const page = Object.values(data.query.pages)[0];
  const ii = page.imageinfo?.[0];
  if (!ii) { console.log(`× ${p.key}: 見つかりません ${p.title}`); continue; }
  const m = ii.extmetadata || {};
  const ext = ii.mime === 'image/png' ? 'png' : 'jpg';
  const file = `img/photos/${p.key}.${ext}`;
  const img = await fetch(ii.thumburl || ii.url, { headers: { 'User-Agent': UA } });
  await writeFile(file, Buffer.from(await img.arrayBuffer()));
  credits[p.key] = {
    file, alt: p.alt, title: p.title.replace(/^File:/, ''),
    author: strip(m.Artist?.value) || strip(m.Credit?.value) || '不明',
    license: strip(m.LicenseShortName?.value), licenseUrl: strip(m.LicenseUrl?.value),
    page: ii.descriptionurl, source: 'ウィキメディア・コモンズ'
  };
  console.log(`◯ ${p.key}: ${credits[p.key].license} / ${credits[p.key].author}`);
}
await writeFile('data/photo-credits.json', JSON.stringify(credits, null, 2) + '\n');
