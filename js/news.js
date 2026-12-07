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
    zukan:  { name: '世界のパン図鑑', short: '図鑑', icon: '🌍' },
    link:   { name: 'みつけたレシピ', short: 'レシピ', icon: '🔗' },
    column: { name: 'パン読みもの', short: '読みもの', icon: '📖' }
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
    more.forEach((b) => out.push({ kind: 'zukan', date: b.addedAt, title: b.name, sub: `${b.flag} ${b.country}`, href: `#bread-${b.id}` }));
    const links = await loadLinks();
    (links.items || []).forEach((l) => out.push({ kind: 'link', date: l.addedAt, title: l.title, sub: l.site, href: l.url, external: true }));
    (U().columns() || []).forEach((c) => out.push({ kind: 'column', date: (c.firstSeen || c.date || '').slice(0, 10), title: c.title, sub: c.sourceName, href: `#column-${c.id}` }));
    return out.filter((x) => x.date).sort((a, b) => b.date.localeCompare(a.date));
  }

  const isNew = (x) => (Date.now() - Date.parse(x.date)) < 8 * DAY;
  const md = (iso) => { const d = new Date(iso); return isNaN(d) ? '' : `${d.getMonth() + 1}月${d.getDate()}日`; };

  function item(x) {
    const { esc } = U();
    const k = KINDS[x.kind];
    const attrs = x.external ? ' target="_blank" rel="noopener noreferrer"' : '';
    return `<a class="nw-item" href="${esc(x.href)}"${attrs}>
      <span class="nw-item__kind nw-item__kind--${x.kind}">${k.icon} ${esc(k.short)}</span>
      <span class="nw-item__body"><strong>${esc(x.title)}</strong><small>${esc(x.sub || '')}${x.external ? '（ほかのサイトが開きます）' : ''}</small></span>
      <span class="nw-item__date">${isNew(x) ? '<b class="nw-new">NEW</b>' : ''}${md(x.date)}</span>
    </a>`;
  }

  async function mountHome(el) {
    if (!el) return;
    const { icon } = U();
    const list = (await collect()).slice(0, 3);
    if (!list.length || !document.body.contains(el)) return;
    el.innerHTML = `
      <section class="card nw-home" aria-labelledby="nw-home-title">
        <h2 id="nw-home-title" class="section-title">${icon('star', 'icon--sm')}新着</h2>
        <div class="nw-home__body">
          <p class="nw-lead">アプリが自動で集めて、足したものです。</p>
          <div class="nw-list">${list.map(item).join('')}</div>
          <a class="btn btn--sub" href="#news">新着をもっと見る</a>
        </div>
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
        <div class="bubble"><p>アプリが自動で集めて足したものを、新しい順に並べています。図鑑は毎週水曜、みつけたレシピは毎週日曜、読みものは2日ごとに届きます。</p></div>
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
