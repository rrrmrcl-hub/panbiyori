// =========================================================
// ウィキメディア・コモンズで写真の候補を探すプログラム（手動で使う道具）
// ・data/photo-search.json の検索語で探します
// ・自由に使える条件（CC0・パブリックドメイン・CC BY・CC BY-SA）の写真だけを候補にします
// ・確認用の小さな画像と、撮影者・ライセンス情報を _review/photos/ に保存します
// =========================================================
import { readFile, writeFile, mkdir } from 'node:fs/promises';

const UA = 'PanbiyoriBot/1.0 (https://github.com/rrrmrcl-hub/panbiyori)';
const OK_LICENSE = /^(cc0|public domain|pd|cc by(-sa)? \d)/i;
const strip = (s = '') => s.replace(/<[^>]+>/g, '').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();

const { searches } = JSON.parse(await readFile('data/photo-search.json', 'utf8'));
const out = {};
await mkdir('_review/photos', { recursive: true });

for (const { key, q } of searches) {
  const api = 'https://commons.wikimedia.org/w/api.php?' + new URLSearchParams({
    action: 'query', format: 'json', generator: 'search', gsrnamespace: '6', gsrsearch: `${q} filetype:bitmap`,
    gsrlimit: '12', prop: 'imageinfo', iiprop: 'url|extmetadata|size|mime', iiurlwidth: '480'
  });
  try {
    const res = await fetch(api, { headers: { 'User-Agent': UA } });
    const data = await res.json();
    const pages = Object.values(data.query?.pages || {}).sort((a, b) => a.index - b.index);
    out[key] = [];
    let n = 0;
    for (const p of pages) {
      const ii = p.imageinfo?.[0];
      if (!ii || !/jpeg|png/.test(ii.mime)) continue;
      const m = ii.extmetadata || {};
      const license = strip(m.LicenseShortName?.value);
      if (!OK_LICENSE.test(license)) continue;
      n++;
      const img = await fetch(ii.thumburl, { headers: { 'User-Agent': UA } });
      const file = `_review/photos/${key}-${n}.jpg`;
      await writeFile(file, Buffer.from(await img.arrayBuffer()));
      out[key].push({ n, title: p.title, license, author: strip(m.Artist?.value), credit: strip(m.Credit?.value),
        page: ii.descriptionurl, original: ii.url, width: ii.width, height: ii.height, review: file });
      if (n >= 6) break;
    }
    console.log(`${key}: ${out[key].length} 件`);
  } catch (e) {
    console.log(`${key}: 失敗 ${e.message}`);
    out[key] = { error: e.message };
  }
}
await writeFile('_review/photos/candidates.json', JSON.stringify(out, null, 2) + '\n');
