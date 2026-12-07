// =========================================================
// パン日和：新着一覧（システムが集めて、足したもの）
// ・世界のパン図鑑（data/zukan-more.json、毎週水曜に追加）
// ・みつけたレシピ（data/recipe-links.json、毎週日曜に追加）
// ・こむぎ先生のパン読みもの（data/columns.json、2日ごとに集める）
// ・#news：一覧ページ、ホームの #news-home：最新3件
// =========================================================
(function () {
  const U = () => window.PanUI;
  const KINDS = {
    zukan:  { name: '世界のパン図鑑', short: '図鑑', chara: 'melonpan', found: '世界のパンを見つけてきたよ' },
    link:   { name: 'みつけたレシピ', short: 'レシピ', chara: 'komugi', found: 'レシピを見つけてきました' },
    column: { name: 'パン読みもの', short: '読みもの', chara: 'komugi', found: '読みものを届けました' }
  };
  const DAY = 86400000;
  const state = { kind: 'all' };
  let linksData = null;

  async function loadLinks() {
    if (linksData) return linksData;
    try { const r = await fetch('data/recipe-links.json', { cache: 'no-cache' }); linksData = await r.json(); }
    catch (e) { linksData = { items: [] }; }
    return linksData;
  }

  // 3つの集めたものを、ひとつの一覧にまとめる（新しい順）
  async function collect() {
    const out = [];
    const more = (window.ZUKAN_MORE && window.ZUKAN_MORE.items) || [];
    more.forEach((b) => out.push({ kind: 'zukan', date: b.addedAt, title: b.name, sub: `${b.flag} ${b.country}`, flag: b.flag, href: `#bread-${b.id}`, photo: b.photo, key: 'z' + b.id }));
    const links = await loadLinks();
    (links.items || []).forEach((l) => out.push({ kind: 'link', date: l.addedAt, title: l.title, sub: l.site, href: l.url, external: true, key: 'l' + l.id }));
    (U().columns() || []).forEach((c) => out.push({ kind: 'column', date: (c.firstSeen || c.date || '').slice(0, 10), title: c.title, sub: c.sourceName, href: `#column-${c.id}`, key: 'c' + c.id }));
    return out.filter((x) => x.date).sort((a, b) => b.date.localeCompare(a.date));
  }

  const isNew = (x) => (Date.now() - Date.parse(x.date)) < 8 * DAY;
  const md = (iso) => { const d = new Date(iso); return isNaN(d) ? '' : `${d.getMonth() + 1}月${d.getDate()}日`; };

  function item(x) {
    const { esc, charaById } = U();
    const k = KINDS[x.kind];
    const c = charaById(k.chara);
    const attrs = x.external ? ' target="_blank" rel="noopener noreferrer"' : '';
    return `<a class="nw-item" href="${esc(x.href)}"${attrs}>
      <span class="nw-item__who"><img src="${c.img}" alt="" loading="lazy"><span class="nw-item__kind nw-item__kind--${x.kind}">${esc(k.short)}</span></span>
      <span class="nw-item__body"><small class="nw-item__found">${esc(c.name)}が${esc(k.found)}</small><strong>${esc(x.title)}</strong><small>${esc(x.sub || '')}${x.external ? '（ほかのサイトが開きます）' : ''}</small></span>
      <span class="nw-item__date">${isNew(x) ? '<b class="nw-new">NEW</b>' : ''}${md(x.date)}</span>
    </a>`;
  }

  /* ---------- ホームの「仲間たちのけいじばん」（コルクボードに、大きさ・傾きをばらばらに貼る） ---------- */
  // 同じものは毎回同じ傾き・大きさになるよう、名前から数を作る
  const seed = (str) => { let h = 7; for (const ch of String(str)) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return h; };
  const PINS = ['#E07B53', '#5C9BD5', '#8DBF6A', '#B48ACF', '#E8B64C'];
  const NOTE_BG = { link: '#FFF4A8', column: '#FCE6EA', bagel: '#DDEFD9' };
  function fastener(h) {
    return h % 3 === 0
      ? `<span class="bd-tape" style="--r:${(h % 15) - 7}deg;left:${25 + (h % 30)}%"></span>`
      : `<span class="bd-pin" style="--c:${PINS[h % PINS.length]};left:${30 + (h % 40)}%"></span>`;
  }
  function boardItem(x, i) {
    const { esc, charaById } = U();
    const h = seed(x.key || x.title);
    const rot = ((h % 13) - 6) * 0.9;               // -5.4〜5.4度
    const dy = ((h >> 3) % 22) - 8;                // 上下にずらす（少し重なる）
    const dx = ((h >> 6) % 13) - 6;                // 左右にずらす
    const ext = x.external ? ' target="_blank" rel="noopener noreferrer"' : '';
    const p = x.photo && U().photo(x.photo);
    if (x.kind === 'zukan' && p) {
      const big = i === 0;
      const size = big ? 'bd--big' : ['bd--mid', 'bd--small', 'bd--mid'][h % 3];
      return `<a class="bd-item bd-polaroid ${size}" href="${esc(x.href)}" style="--rot:${rot}deg;--dy:${dy}px;--dx:${dx}px">${fastener(h)}
        ${big ? `<span class="bd-who"><img src="${charaById('melonpan').img}" alt="">メロンパンちゃんが<br>見つけてきたよ！</span>` : ''}
        <img class="bd-photo" src="${p.file}" alt="${esc(p.alt)}の写真" loading="lazy">
        <span class="bd-cap">${esc(x.title)} ${x.flag || ''}${isNew(x) ? ' <b class="nw-new">NEW</b>' : ''}</span></a>`;
    }
    const who = x.kind === 'zukan' ? 'melonpan' : 'komugi';
    const head = x.kind === 'link' ? 'レシピを見つけました' : x.kind === 'column' ? '読みものが届きました' : '世界のパンを見つけたよ';
    return `<a class="bd-item bd-note ${x.title.length > 14 ? 'bd--mid' : 'bd--small'}" href="${esc(x.href)}"${ext} style="--rot:${rot}deg;--dy:${dy}px;--dx:${dx}px;--bg:${NOTE_BG[x.kind] || '#FFFDF4'}">${fastener(h)}
      <span class="bd-who"><img src="${charaById(who).img}" alt="">${esc(charaById(who).name)}</span>
      <span class="bd-head">${head}${isNew(x) ? ' <b class="nw-new">NEW</b>' : ''}</span>
      <span class="bd-title">${esc(x.title)}${x.external ? ' ↗' : ''}</span>
      <span class="bd-sub">${esc(x.sub || '')}</span></a>`;
  }
  async function mountHome(el) {
    if (!el) return;
    const { esc, charaById, meru } = U();
    const all = await collect();
    if (!document.body.contains(el)) return;
    // 図鑑は3つ、レシピと読みものは1つずつ（いろいろなものが貼ってあるように）
    const pickK = (k, n) => all.filter((x) => x.kind === k).slice(0, n);
    const zk = pickK('zukan', 3); const lk = pickK('link', 1); const cl = pickK('column', 1);
    const list = [zk[0], lk[0], zk[1], cl[0], zk[2]].filter(Boolean);
    const bagel = charaById('bagel');
    const items = list.map(boardItem);
    // ベーグルくんのメモ（家にある材料で作れるパンをさがす係）を、まん中あたりに
    items.splice(Math.min(2, items.length), 0, `<a class="bd-item bd-note bd--small" href="#suggest" style="--rot:-4deg;--dy:-4px;--dx:3px;--bg:${NOTE_BG.bagel}">${fastener(5)}
      <span class="bd-who"><img src="${bagel.img}" alt="">${esc(bagel.name)}</span>
      <span class="bd-title">冷蔵庫に何がある？</span><span class="bd-sub">家にある材料で作れるパンをさがそう</span></a>`);
    el.innerHTML = `
      <section class="bd-wrap" aria-labelledby="bd-title">
        <h2 id="bd-title" class="bd-label">仲間たちの けいじばん</h2>
        <div class="bd-board">
          ${items.join('')}
          ${meru('peek', 'bd-meru', 'peek')}
        </div>
        <a class="bd-more" href="#news">見つけてきたもの、ぜんぶ見る ›</a>
      </section>`;
  }

  async function render() {
    const { app, topBar, charaById, charaImg, esc } = U();
    app.innerHTML = `${topBar('新着')}<p class="nw-lead">読みこみ中…</p>`;
    const all = await collect();
    if (location.hash !== '#news') return;
    const list = all.filter((x) => state.kind === 'all' || x.kind === state.kind).slice(0, 60);
    // 日付ごとにまとめる
    const groups = [];
    list.forEach((x) => { const g = groups[groups.length - 1]; if (g && g.date === x.date) g.items.push(x); else groups.push({ date: x.date, items: [x] }); });
    app.innerHTML = `
      ${topBar('新着')}
      <section class="greet greet--page">
        ${charaImg(charaById('komugi'), 'greet__chara')}
        <div class="bubble"><p>みんなが見つけてきたものを、新しい順に並べています。メロンパンちゃんは毎週水曜に世界のパンを、わたしは毎週日曜にレシピを、2日ごとに読みものを届けますね。</p></div>
      </section>
      <div class="chips rc-chips" role="group" aria-label="種類で絞りこむ">
        <button type="button" class="chip ${state.kind === 'all' ? 'is-on' : ''}" data-kind="all">すべて</button>
        ${Object.entries(KINDS).map(([id, k]) => `<button type="button" class="chip ${state.kind === id ? 'is-on' : ''}" data-kind="${id}">${esc(k.name)}</button>`).join('')}
      </div>
      ${groups.length ? groups.map((g) => `
        <section class="nw-day">
          <h3 class="nw-day__date">${md(g.date)}</h3>
          <div class="nw-list card">${g.items.map(item).join('')}</div>
        </section>`).join('') : '<p class="nw-lead">まだ新着はありません。</p>'}
      <p class="rc-note">「NEW」は、1週間以内に足されたものです。</p>`;
    app.querySelectorAll('[data-kind]').forEach((b) => b.addEventListener('click', () => { state.kind = b.dataset.kind; render(); }));
  }

  window.PanNews = { render, mountHome };
})();
