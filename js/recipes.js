/* =========================================================
   パン日和：レシピ・世界のパン図鑑・お気に入り（第4段階）
   ・レシピ一覧（分類で探す）／レシピ詳細（分量を個数に合わせて変える）
   ・わたしのレシピ（自分で書き足すレシピ。IndexedDB の myrecipes に保存）
   ・世界のパン図鑑（地域で探す）／図鑑の詳細
   ・お気に入り（レシピ・世界のパン・読みもの）
   データは js/recipes-data.js と js/zukan-data.js
   ========================================================= */
const PanRecipes = (function () {
  'use strict';
  const U = () => window.PanUI;
  const esc = (s) => U().esc(s == null ? '' : s);
  let urls = [];
  const blobUrl = (b) => { const u = URL.createObjectURL(b); urls.push(u); return u; };
  function cleanup() { urls.forEach((u) => URL.revokeObjectURL(u)); urls = []; }

  // 画面の状態（一覧の絞りこみ、分量の個数）
  const state = { cat: 'all', tab: 'all', area: 'all', kind: 'all', dietType: 'all', favType: 'all', counts: {}, linkCat: 'all' };

  /* ---------- みつけたレシピ（ウェブのレシピへのリンク集。料理名・サイト名・URLだけ） ---------- */
  let links = null;
  async function loadLinks() {
    if (links) return links;
    try { const r = await fetch('data/recipe-links.json', { cache: 'no-cache' }); links = await r.json(); }
    catch (e) { links = { items: [], categories: [] }; }
    return links;
  }
  async function foundBody() {
    const d = await loadLinks();
    const items = (d.items || []).slice().sort((a, b) => (b.addedAt || '').localeCompare(a.addedAt || '') || b.id.localeCompare(a.id));
    const cats = (d.categories || []).filter((c) => items.some((x) => x.cat === c));
    const list = items.filter((x) => state.linkCat === 'all' || x.cat === state.linkCat);
    const isNew = (x) => x.addedAt && (Date.now() - Date.parse(x.addedAt)) < 8 * 86400000;
    return `
      <p class="rc-mini">こむぎ先生が、毎週ウェブで見つけたパンのレシピを紹介します。作り方は元のサイトで見てね。気に入ったら「わたしのレシピ」に書きとめておけます。</p>
      ${cats.length ? `<div class="chips rc-chips" role="group" aria-label="分類で探す">
        <button type="button" class="chip ${state.linkCat === 'all' ? 'is-on' : ''}" data-lcat="all">すべて</button>
        ${cats.map((c) => `<button type="button" class="chip ${state.linkCat === c ? 'is-on' : ''}" data-lcat="${esc(c)}">${esc(c)}</button>`).join('')}</div>` : ''}
      ${list.length ? `<ul class="lk-list">${list.map((x) => `
        <li class="lk-item card">
          <div class="lk-item__head"><span class="lk-item__cat">${esc(x.cat)}</span>${isNew(x) ? '<span class="lk-item__new">NEW</span>' : ''}<small>${esc(x.site)}</small></div>
          <strong class="lk-item__title">${esc(x.title)}</strong>
          <div class="lk-item__btns">
            <a class="btn btn--main" href="${esc(x.url)}" target="_blank" rel="noopener noreferrer">サイトで見る ↗</a>
            <button type="button" class="btn btn--sub" data-copy="${esc(x.id)}">わたしのレシピに書く</button>
          </div>
        </li>`).join('')}</ul>` : '<p class="bubble">まだ見つけたレシピはありません。</p>'}
      ${d.updatedAt ? `<p class="rc-note">最後に集めた日：${esc(d.updatedAt)}。レシピの文章や写真は、それぞれのサイトのものです。</p>` : ''}`;
  }


  const catById = (id) => RECIPE_CATEGORIES.find((c) => c.id === id) || { name: 'そのほか', icon: 'recipe' };
  const recipeById = (id) => RECIPES.find((r) => r.id === id);
  // 日替わり（同じ日は同じものを選ぶ。salt でページごとにずらす）
  const dayIndex = (n, salt = 0) => { const d = new Date(); return (Math.floor((d.getTime() - d.getTimezoneOffset() * 60000) / 86400000) + salt) % n; };
  const todayBox = (title, inner) => `<section class="today-box"><h2 class="today-box__title">${U().icon('star', 'icon--sm')}${title}<small>毎日かわるよ</small></h2>${inner}</section>`;
  const breadById = (id) => ZUKAN.find((b) => b.id === id);

  /* ---------- お気に入り（端末の簡易保存場所。読みものと同じ場所） ---------- */
  const FAV_KEY = 'panbiyori.favorites';
  function loadFavs() { try { return JSON.parse(localStorage.getItem(FAV_KEY)) || []; } catch (e) { return []; } }
  function saveFavs(list) { try { localStorage.setItem(FAV_KEY, JSON.stringify(list)); return true; } catch (e) { return false; } }
  const isFav = (type, id) => loadFavs().some((f) => f.type === type && f.id === id);
  function toggleFav(type, id, info) {
    let list = loadFavs();
    const on = isFav(type, id);
    if (on) list = list.filter((f) => !(f.type === type && f.id === id));
    else list.unshift({ type, id, title: info.title, savedAt: new Date().toISOString() });
    if (!saveFavs(list)) { U().alertBox('この端末では、お気に入りを保存できませんでした。'); return on; }
    U().alertBox(on ? 'お気に入りから外しました。' : 'お気に入りに登録しました！', on ? '' : 'happy');
    return !on;
  }
  function favButton(on) {
    return `<button type="button" class="btn btn--sub btn--fav ${on ? 'is-on' : ''}" id="fav-btn" aria-pressed="${on}">
      ${U().icon('heart', 'icon--sm')}<span>${on ? 'お気に入りに登録済み' : 'お気に入りに登録'}</span></button>`;
  }
  function bindFav(type, id, info) {
    const b = document.getElementById('fav-btn');
    if (!b) return;
    b.addEventListener('click', () => {
      const on = toggleFav(type, id, info);
      b.classList.toggle('is-on', on);
      b.setAttribute('aria-pressed', on);
      b.querySelector('span').textContent = on ? 'お気に入りに登録済み' : 'お気に入りに登録';
    });
  }

  /* ---------- 写真（ウィキメディア・コモンズ）とイラストの表示 ---------- */
  function credit(p) {
    return `写真：<a href="${esc(p.page)}" target="_blank" rel="noopener noreferrer">${esc(p.author || '撮影者不明')}</a>（${esc(p.license)}）／${esc(p.source || 'Wikimedia Commons')}`;
  }
  // 一覧のカード用
  function thumb(photoKey, chara, alt) {
    const p = photoKey && U().photo(photoKey);
    if (p) return `<img class="rc-card__img" src="${p.file}" alt="${esc(alt)}の写真" loading="lazy" decoding="async"><span class="rc-badge">写真</span>`;
    const c = U().charaById(chara || 'komugi');
    return `<span class="rc-card__ill"><img src="${c.img}" alt="" loading="lazy"></span><span class="rc-badge">イラスト</span>`;
  }

  /* ---------- 材料のアイコン（絵文字のイラスト） ---------- */
  const ING_ICONS = [
    [/バター（|^バター|溶かしバター/, '🧈'], [/粉砂糖/, '🍯'], [/粉|ライ麦|全粒/, 'flour'], [/イースト/, '🫧'], [/塩/, '🧂'], [/砂糖|グラニュー|はちみつ/, '🍯'], [/牛乳|バターミルク/, '🥛'],
    [/バター/, '🧈'], [/卵/, '🥚'], [/水/, '💧'], [/オイル|油/, '🫒'], [/チョコ/, '🍫'], [/レーズン|フルーツ/, '🍇'],
    [/シナモン/, 'cinnamon'], [/ごま/, '🌰'], [/チーズ/, '🧀'], [/ウインナー|ハム|ソーセージ/, '🌭'], [/ピーマン/, '🫑'],
    [/コーン/, '🌽'], [/ケチャップ|トマト/, '🍅'], [/あん/, '🫘'], [/かぼちゃ/, '🎃'], [/くるみ|アーモンド|ナッツ/, '🥜'],
    [/ローズマリー|ハーブ/, '🌿'], [/たこ糸/, '🧵']
  ];
  function ingIcon(name) {
    const hit = ING_ICONS.find(([re]) => re.test(name));
    const v = hit ? hit[1] : '🥄';
    return /^[a-z]+$/.test(v) ? `<img class="ing__icon ing__icon--img" src="img/icons/${v}.png" alt="">` : `<span class="ing__icon" aria-hidden="true">${v}</span>`;
  }

  // 分量の表示（個数に合わせて計算）
  function fmtAmount(v, unit) {
    if (v == null || v === '') return '適量';
    if (typeof v === 'string') return esc(v);
    unit = unit || 'g';
    if (unit === 'g' || unit === 'ml') {
      const r = v < 10 ? Math.round(v * 2) / 2 : Math.round(v);
      return `${r}${unit}`;
    }
    // 個・本・枚など：0.5きざみ（1/2）で表示
    const h = Math.round(v * 2) / 2;
    const whole = Math.floor(h), half = h - whole > 0;
    if (whole === 0) return `1/2${unit}`;
    return `${whole}${half ? 'と1/2' : ''}${unit}`;
  }

  /* ---------- 工程のイラスト（シンプルな線の絵） ---------- */
  const D = '#F6DDB0', DS = '#C9955A', B = '#8B5A2B', G = '#DCE8D2', W = '#FFF8EC', P = '#F5C6C0', H = '#FCE1C2';
  const svg = (inner) => `<svg viewBox="0 0 160 100" class="ill" aria-hidden="true" fill="none" stroke="${B}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">${inner}</svg>`;
  const bowl = (x, y, w) => `<path d="M${x} ${y}h${w}a${w / 2} ${w / 2.6} 0 0 1 -${w} 0z" fill="${G}"/>`;
  const dough = (cx, cy, rx, ry) => `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="${D}" stroke="${DS}"/>`;
  const hand = (x, y, r = 0) => `<g transform="translate(${x} ${y}) rotate(${r})"><rect x="-13" y="-9" width="26" height="18" rx="9" fill="${H}" stroke="${DS}"/><path d="M-6 -9v-5M0 -9v-6M6 -9v-5" stroke="${DS}"/></g>`;
  const arrow = (x1, y, x2) => `<path d="M${x1} ${y}H${x2}M${x2 - 6} ${y - 5}l6 5-6 5" stroke="${DS}"/>`;
  const label = (x, y, t) => `<text x="${x}" y="${y}" fill="${B}" stroke="none" font-size="11" font-weight="700" text-anchor="middle">${t}</text>`;
  const ILLUST = {
    mix: svg(`${bowl(30, 52, 100)}<path d="M62 52c6-10 30-10 36 0" fill="${W}" stroke="${DS}"/><path d="M112 14l-22 40" stroke-width="4"/><circle cx="58" cy="30" r="2" fill="${DS}"/><circle cx="72" cy="24" r="2" fill="${DS}"/><circle cx="96" cy="30" r="2" fill="${DS}"/>`),
    knead: svg(`<rect x="14" y="66" width="132" height="14" rx="5" fill="#EBC99A"/>${dough(80, 58, 38, 12)}${hand(66, 44, -12)}${hand(94, 44, 12)}<path d="M40 30c-6 4-6 10 0 14M120 30c6 4 6 10 0 14" stroke="${DS}"/>`),
    ferment: svg(`${bowl(8, 56, 60)}${dough(38, 54, 16, 7)}${label(38, 92, '発酵前')}${arrow(72, 56, 88)}${bowl(92, 56, 60)}${dough(122, 48, 26, 15)}${label(122, 92, '発酵後（約2倍）')}`),
    divide: svg(`<rect x="12" y="62" width="58" height="18" rx="5" fill="${W}"/><rect x="20" y="54" width="42" height="8" rx="3" fill="${G}"/>${dough(41, 46, 16, 9)}<text x="41" y="76" fill="${B}" stroke="none" font-size="10" text-anchor="middle">g</text>${dough(98, 62, 12, 10)}${dough(124, 62, 12, 10)}${dough(111, 40, 12, 10)}`),
    round: svg(`${dough(80, 62, 20, 15)}${hand(80, 34)}<path d="M50 58c-8-14 2-28 14-30M110 58c8-14-2-28-14-30" stroke="${DS}"/><path d="M60 24l4 4-5 3M100 24l-4 4 5 3" stroke="${DS}"/>`),
    roll: svg(`${dough(52, 66, 40, 10)}<rect x="18" y="40" width="70" height="10" rx="5" fill="#EBC99A"/><path d="M12 45h6M88 45h6"/><circle cx="124" cy="60" r="18" fill="${D}" stroke="${DS}"/><path d="M124 60m-4 0a4 4 0 1 0 8 0a9 9 0 1 0 -17 0a13 13 0 1 0 26 0" stroke="${DS}"/>`),
    pan: svg(`<path d="M34 46h92l-8 40H42z" fill="#D9D3CB"/><path d="M42 46c0-18 24-18 25 0M67 46c0-18 25-18 26 0M93 46c0-18 24-18 25 0" fill="${D}" stroke="${DS}"/>`),
    proof: svg(`${dough(50, 66, 18, 11)}${arrow(76, 62, 94)}<ellipse cx="124" cy="60" rx="26" ry="17" fill="${D}" stroke="${DS}"/><ellipse cx="124" cy="62" rx="18" ry="11" stroke="${DS}" stroke-dasharray="3 4"/>${label(124, 94, 'ひとまわり大きく')}`),
    bake: svg(`<rect x="20" y="14" width="120" height="74" rx="10" fill="${W}"/><rect x="32" y="30" width="96" height="46" rx="6" fill="#FBE3C0"/><path d="M46 64c0-14 14-18 34-18s34 4 34 18z" fill="#D9984B" stroke="${B}"/><path d="M50 40c2-4-2-6 0-10M80 38c2-4-2-6 0-10M110 40c2-4-2-6 0-10" stroke="#E07B53"/><circle cx="126" cy="22" r="3" fill="${B}"/>`),
    cool: svg(`<path d="M20 74h120M30 74v10M130 74v10" /><path d="M24 74h112" stroke-dasharray="2 6"/><path d="M44 72c0-18 16-24 36-24s36 6 36 24z" fill="#D9984B"/><path d="M62 30c-4-6 4-8 0-14M80 28c-4-6 4-8 0-14M98 30c-4-6 4-8 0-14" stroke="#B9C9DD"/>`),
    wrap: svg(`<ellipse cx="58" cy="64" rx="34" ry="14" fill="${D}" stroke="${DS}"/><circle cx="58" cy="56" r="12" fill="#7A4B3A" stroke="#5A3528"/>${arrow(98, 58, 114)}<path d="M120 70c0-20 34-20 34 0z" fill="${D}" stroke="${DS}"/><path d="M128 52c6 4 12 4 18 0" stroke="${DS}"/>`),
    flat: svg(`<ellipse cx="80" cy="68" rx="52" ry="14" fill="${D}" stroke="${DS}"/><rect x="40" y="38" width="80" height="11" rx="5.5" fill="#EBC99A"/><path d="M32 43.5h8M120 43.5h8"/><path d="M60 26l-8-6M100 26l8-6" stroke="${DS}"/>`),
    topping: svg(`<ellipse cx="80" cy="62" rx="50" ry="20" fill="${D}" stroke="${DS}"/><ellipse cx="80" cy="60" rx="38" ry="13" fill="#E86F52" stroke="none"/><circle cx="66" cy="58" r="4" fill="#8DBF6A" stroke="none"/><circle cx="90" cy="62" r="4" fill="#F4D35E" stroke="none"/><circle cx="80" cy="54" r="4" fill="#F3B6B0" stroke="none"/><path d="M58 64l8-3M84 52l10 4M70 66l9 1" stroke="#FFF3C9" stroke-width="3"/>`),
    basket: svg(`<path d="M30 46h100c0 26-22 40-50 40S30 72 30 46z" fill="#E9C98B"/><path d="M40 56c26 8 54 8 80 0M48 68c20 6 44 6 64 0" stroke="${DS}"/>${dough(80, 42, 40, 10)}`),
    score: svg(`<path d="M24 76c0-26 26-36 56-36s56 10 56 36z" fill="#E7B877" stroke="${DS}"/><path d="M52 58l14-12M76 58l14-12M100 58l14-12" stroke="${B}" stroke-width="3"/><path d="M124 18l-24 22" stroke-width="3"/><rect x="122" y="10" width="20" height="8" rx="3" transform="rotate(-42 132 14)" fill="#EBC99A"/>`),
    ring: svg(`<circle cx="80" cy="54" r="26" stroke="${DS}" stroke-width="14"/><circle cx="80" cy="54" r="26" stroke="${D}" stroke-width="10"/><path d="M98 34l10-8" stroke="${DS}"/>`),
    boil: svg(`<path d="M26 40h108v40a10 10 0 0 1-10 10H36a10 10 0 0 1-10-10z" fill="#D9D3CB"/><path d="M32 52c8-4 14 4 22 0s14 4 22 0 14 4 22 0 14 4 22 0" stroke="#7FA7C9"/><ellipse cx="80" cy="50" rx="22" ry="7" fill="${D}" stroke="${DS}"/><ellipse cx="80" cy="50" rx="7" ry="2.5" fill="#D9D3CB" stroke="${DS}"/><path d="M60 28c-3-5 3-7 0-12M80 26c-3-5 3-7 0-12M100 28c-3-5 3-7 0-12" stroke="#B9C9DD"/>`),
    chill: svg(`<rect x="46" y="8" width="68" height="86" rx="8" fill="${W}"/><path d="M46 38h68M54 22v8M54 48v10"/><path d="M80 60v22M70 66l20 10M70 76l20-10" stroke="#7FA7C9"/>`),
    fold: svg(`<rect x="16" y="46" width="44" height="34" rx="3" fill="${D}" stroke="${DS}"/><rect x="26" y="54" width="24" height="18" fill="#FBE7A1" stroke="#E3C25A"/>${arrow(66, 62, 82)}<rect x="94" y="64" width="50" height="10" rx="2" fill="${D}" stroke="${DS}"/><rect x="94" y="54" width="50" height="10" rx="2" fill="${D}" stroke="${DS}"/><rect x="94" y="44" width="50" height="10" rx="2" fill="${D}" stroke="${DS}"/>${label(119, 92, '三つ折り')}`),
    dimple: svg(`<rect x="22" y="44" width="116" height="36" rx="10" fill="#EBC28A" stroke="${DS}"/><circle cx="46" cy="56" r="4" fill="${DS}" stroke="none"/><circle cx="72" cy="66" r="4" fill="${DS}" stroke="none"/><circle cx="98" cy="54" r="4" fill="${DS}" stroke="none"/><circle cx="120" cy="66" r="4" fill="${DS}" stroke="none"/><path d="M58 52l6-6M110 60l6-6" stroke="#7DAA5E" stroke-width="3"/>${hand(84, 28, 180)}`),
    stollen: svg(`<path d="M20 74c0-22 30-30 60-30s60 8 60 30z" fill="${D}" stroke="${DS}"/><path d="M40 74c0-14 24-20 50-20s48 6 48 20" stroke="${DS}"/><circle cx="54" cy="64" r="3" fill="#7A4B6A" stroke="none"/><circle cx="96" cy="60" r="3" fill="#7A4B6A" stroke="none"/><circle cx="120" cy="66" r="3" fill="#C24E3A" stroke="none"/>`),
    sugar: svg(`<path d="M24 80c0-22 26-30 56-30s56 8 56 30z" fill="#FFFDF8" stroke="${DS}"/><path d="M66 16h40l-6 12H72z" fill="${W}"/><path d="M86 28v-4"/><circle cx="74" cy="38" r="1.6" fill="${DS}" stroke="none"/><circle cx="86" cy="42" r="1.6" fill="${DS}" stroke="none"/><circle cx="96" cy="36" r="1.6" fill="${DS}" stroke="none"/>`),
    face: svg(`<circle cx="80" cy="54" r="32" fill="#E7B877" stroke="${DS}"/><circle cx="68" cy="50" r="3.5" fill="${B}" stroke="none"/><circle cx="92" cy="50" r="3.5" fill="${B}" stroke="none"/><path d="M72 64c5 5 11 5 16 0"/><circle cx="62" cy="60" r="4" fill="${P}" stroke="none"/><circle cx="98" cy="60" r="4" fill="${P}" stroke="none"/><path d="M128 20l-20 24" stroke-width="6" stroke="#6B4220"/><path d="M108 44l-4 6" stroke-width="3"/>`),
    cut: svg(`<circle cx="70" cy="60" r="28" fill="${D}" stroke="${DS}"/><path d="M70 32v14M44 50l12 5M96 50l-12 5M52 82l9-10M88 82l-9-10" stroke="${B}"/><circle cx="128" cy="30" r="7"/><circle cx="140" cy="44" r="7"/><path d="M122 36l-24 20M134 48l-36 8" stroke-width="3"/>`),
    micro: svg(`<rect x="22" y="18" width="116" height="70" rx="10" fill="${W}"/><rect x="32" y="28" width="72" height="50" rx="6" fill="#EAF1F7"/><rect x="112" y="30" width="16" height="6" rx="2" fill="${G}"/><circle cx="120" cy="50" r="4"/><circle cx="120" cy="64" r="4"/><path d="M50 66h36" stroke="${DS}"/><path d="M54 66c0-10 6-14 14-14s14 4 14 14" fill="${D}" stroke="${DS}"/><path d="M58 44c-2-4 2-6 0-10M68 42c-2-4 2-6 0-10M78 44c-2-4 2-6 0-10" stroke="#B9C9DD"/>`),
    steam: svg(`<path d="M36 46h88v34a8 8 0 0 1-8 8H44a8 8 0 0 1-8-8z" fill="#E9C98B"/><path d="M36 58h88M36 70h88" stroke="${DS}"/><path d="M30 46h100" stroke-width="4"/><circle cx="62" cy="40" r="9" fill="${W}" stroke="${DS}"/><circle cx="98" cy="40" r="9" fill="${W}" stroke="${DS}"/><path d="M56 26c-3-5 3-7 0-12M80 24c-3-5 3-7 0-12M104 26c-3-5 3-7 0-12" stroke="#B9C9DD"/>`),
    fry: svg(`<ellipse cx="72" cy="62" rx="48" ry="16" fill="#D9D3CB"/><ellipse cx="72" cy="58" rx="40" ry="11" fill="#7A7068" stroke="none"/><ellipse cx="72" cy="56" rx="22" ry="7" fill="${D}" stroke="${DS}"/><path d="M118 60l32-10" stroke-width="6" stroke="#6B4220"/><path d="M52 36c-2-4 2-6 0-10M72 34c-2-4 2-6 0-10M92 36c-2-4 2-6 0-10" stroke="#E07B53"/>`),
    tie: svg(`<circle cx="80" cy="56" r="30" fill="#F2B84B" stroke="${DS}"/><path d="M80 26v60M50 56h60M59 35l42 42M101 35L59 77" stroke="#FFF8EC" stroke-width="2"/><circle cx="80" cy="56" r="4" fill="#7DAA5E" stroke="none"/>`)
  };

  /* ---------- 画面：レシピ一覧 ---------- */
  async function renderList() {
    const { app, topBar, charaById, charaImg } = U();
    cleanup();
    topBar('パンのレシピ');
    const mine = state.tab === 'mine';
    const found = state.tab === 'found';
    let body;
    if (found) {
      body = await foundBody();
    } else if (mine) {
      let list = [];
      try { list = await PanDB.listMyRecipes(); } catch (e) { /* 保存場所が使えないときは空 */ }
      const cards = await Promise.all(list.map(async (r) => {
        let img = '';
        if (r.photo) { const p = await PanDB.getPhoto(r.photo); if (p) img = `<img class="rc-card__img" src="${blobUrl(p.thumb)}" alt="">`; }
        if (!img) img = `<span class="rc-card__ill"><img src="img/icons/recipe.png" alt=""></span>`;
        return `<a class="rc-card card" href="#myrecipe-${r.id}"><span class="rc-card__visual">${img}</span>
          <span class="rc-card__body"><span class="rc-card__cat">${esc(catById(r.cat).name)}</span><strong>${esc(r.name)}</strong>
          ${r.level ? U().stars(r.level) : ''}</span></a>`;
      }));
      body = `
        <a class="btn btn--main" href="#myrecipenew">＋ わたしのレシピを書く</a>
        ${cards.length ? `<div class="rc-grid">${cards.join('')}</div>` : `
          <div class="rc-empty card">${U().meru('bread', 'rc-empty__meru', 'hop')}
            <p>おうちのレシピや、本で見つけて自分なりに書きかえたレシピを、ここに残せます。</p></div>`}`;
    } else {
      const list = RECIPES.filter((r) => state.cat === 'all' || r.cat === state.cat);
      body = `
        <div class="chips rc-chips" role="group" aria-label="分類で探す">
          <button type="button" class="chip ${state.cat === 'all' ? 'is-on' : ''}" data-cat="all">すべて</button>
          ${RECIPE_CATEGORIES.map((c) => `<button type="button" class="chip ${state.cat === c.id ? 'is-on' : ''}" data-cat="${c.id}">${esc(c.name)}</button>`).join('')}
        </div>
        <div class="rc-grid">
          ${list.map((r) => `
            <a class="rc-card card" href="#recipe-${r.id}">
              <span class="rc-card__visual">${thumb(r.photo, r.chara, r.name)}</span>
              <span class="rc-card__body"><span class="rc-card__cat">${esc(catById(r.cat).name)}</span>
                <strong>${esc(r.name)}</strong>
                <span class="rc-card__meta">${U().stars(r.level)}<span class="rc-time">⏱ ${esc(r.time.replace(/（.*）/, ''))}</span></span>${r.nutri ? `<span class="rc-card__nutri">${r.nutri.kcal}kcal・糖質${r.nutri.carb}g</span>` : ''}</span>
            </a>`).join('')}
        </div>
        <p class="rc-note">写真はパンのイメージです（このアプリのレシピで焼いたものではありません）。写真がないものはイラストで表示しています。</p>`;
    }
    app.innerHTML = `
      ${topBar('パンのレシピ')}
      <section class="greet greet--page">
        ${charaImg(charaById('shokupan'), 'greet__chara')}
        <div class="bubble"><p>${found ? 'ウェブで見つけた、気になるパンのレシピです。' : mine ? 'あなたのレシピ帳です。書いたレシピも、分量を個数に合わせて計算できますよ。' : '作ってみたいパンをえらんでね。分量は、作りたい個数に合わせて変えられます。'}</p></div>
      </section>
      <div class="seg seg--3" role="tablist">
        ${[['all', 'こむぎ先生'], ['found', 'みつけたレシピ'], ['mine', 'わたしのレシピ']].map(([id, n]) =>
          `<button type="button" class="seg__btn ${state.tab === id ? 'is-on' : ''}" data-tab="${id}" role="tab" aria-selected="${state.tab === id}">${n}</button>`).join('')}
      </div>
      ${state.tab === 'all' ? (() => { const pool = RECIPES.filter((x) => x.cat !== 'diet'); const t = pool[dayIndex(pool.length, 7)];
        return todayBox('今日のピックアップ', `<a class="rc-card rc-card--wide card" href="#recipe-${t.id}"><span class="rc-card__visual">${thumb(t.photo, t.chara, t.name)}</span>
          <span class="rc-card__body"><span class="rc-card__cat">${esc(catById(t.cat).name)}</span><strong>${esc(t.name)}</strong>
          <span class="rc-card__meta">${U().stars(t.level)}<span class="rc-time">⏱ ${esc(t.time.replace(/（.*）/, ''))}</span></span></span></a>`); })() : ''}
      ${body}`;
    app.querySelectorAll('[data-tab]').forEach((b) => b.addEventListener('click', () => { state.tab = b.dataset.tab; renderList(); }));
    app.querySelectorAll('[data-cat]').forEach((b) => b.addEventListener('click', () => { state.cat = b.dataset.cat; renderList(); }));
    app.querySelectorAll('[data-lcat]').forEach((b) => b.addEventListener('click', () => { state.linkCat = b.dataset.lcat; renderList(); }));
    app.querySelectorAll('[data-copy]').forEach((b) => b.addEventListener('click', () => {
      const x = (links.items || []).find((i) => i.id === b.dataset.copy);
      if (!x) return;
      form = { forId: null, data: { ...blankForm(), name: x.title.replace(/（.*?）/g, ''), srcUrl: x.url, srcName: x.site } };
      location.hash = '#myrecipenew';
    }));
  }

  /* ---------- 画面：レシピ詳細（こむぎ先生のレシピ・わたしのレシピ共通） ---------- */
  async function renderDetail(id, mine) {
    const { app, topBar, charaById, charaImg, icon } = U();
    cleanup();
    topBar(mine ? 'わたしのレシピ' : 'パンのレシピ');
    let r = mine ? null : recipeById(id);
    if (mine) { try { r = await PanDB.getMyRecipe(id); } catch (e) { r = null; } }
    if (!r) {
      app.innerHTML = `${topBar('パンのレシピ')}<section class="coming card"><p class="bubble">このレシピは見つかりませんでした。</p>
        <a class="btn btn--main" href="#recipes">レシピの一覧へ</a></section>`;
      return;
    }
    const key = (mine ? 'm:' : '') + r.id;
    const y = r.yield || { n: 1, unit: '個', step: 1 };
    const n = state.counts[key] || y.n;
    const ratio = n / y.n;

    // いちばん上の写真
    let hero;
    if (mine) {
      const p = r.photo && await PanDB.getPhoto(r.photo);
      hero = p ? `<figure class="rc-hero card"><img class="rc-hero__img" src="${blobUrl(p.blob)}" alt="${esc(r.name)}の写真"><span class="badge badge--top">あなたの写真</span></figure>` : '';
    } else {
      const p = r.photo && U().photo(r.photo);
      hero = p
        ? `<figure class="rc-hero card"><img class="rc-hero__img" src="${p.file}" alt="${esc(p.alt)}の写真"><span class="badge badge--top">写真</span>
             <figcaption>イメージ写真です（このレシピで焼いたものではありません）。${credit(p)}</figcaption></figure>`
        : `<figure class="rc-hero rc-hero--ill card">${charaImg(charaById(r.chara || 'komugi'), 'rc-hero__chara')}<span class="badge badge--top badge--illust">イラスト</span>
             <figcaption>このパンの写真は、いま準備中です。</figcaption></figure>`;
    }

    const ingRows = (r.ingredients || []).map((it) => {
      if (!Array.isArray(it)) return `<li class="ing__group">${esc(it.group)}</li>`;
      const [name, amt, unit] = it;
      const v = typeof amt === 'number' && r.scale !== false ? amt * ratio : amt;
      return `<li class="ing">${ingIcon(name)}<span class="ing__name">${esc(name)}</span><span class="ing__amt">${fmtAmount(v, unit)}</span></li>`;
    }).join('');

    // 手順ごとに「この手順で使う材料と分量」を出す（上にスクロールしなくてよいように：依頼者の希望）
    const ingList = [];
    let grp = '';
    (r.ingredients || []).forEach((it) => {
      if (!Array.isArray(it)) { grp = it.group || ''; return; }
      const [name, amt, unit] = it;
      if (!name) return;
      const base = String(name).replace(/（[^）]*）/g, '').trim();
      const v = typeof amt === 'number' && r.scale !== false ? amt * ratio : amt;
      ingList.push({ name, base, grp, amt: fmtAmount(v, unit) });
    });
    const dupBase = (b) => ingList.filter((x) => x.base === b).length > 1;
    const escRe = (t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    // 同じ材料が2つ以上あるとき（生地用とつや出し用など）、手順の文に合うほうを選ぶ
    const firstGrp = ingList.length ? ingList[0].grp : '';
    const grpWords = (g) => String(g || '').split(/[・と（）\sの]/).map((w) => (w.length > 2 ? w.replace(/生地$/, '') : w)).filter((w) => w.length >= 2 && w !== '生地');
    const quals = (x) => ((x.name.match(/（([^）]*)）/) || [])[1] || '').split(/[・、]/).map((q) => q.replace(/(く)?する$|もの$|くらい$/, '').slice(0, 3)).filter((q) => q.length >= 2);
    const lastUsed = {};   // いちばん最近の手順で使った材料（同じ材料が2つあるとき、続けて同じほうを使う）
    const pickOne = (cands, text, ctxGrps) => {
      if (cands.length === 1) return cands[0];
      const byGrp = cands.filter((x) => grpWords(x.grp).some((w) => text.includes(w)));
      if (byGrp.length === 1) return byGrp[0];
      const byQual = cands.filter((x) => quals(x).some((q) => text.includes(q)));
      if (byQual.length === 1) return byQual[0];
      if (/ぬ[りるっれ]|はけ/.test(text)) { const t = cands.find((x) => /つや出し/.test(x.name)); if (t) return t; }
      if (/ふ[りるっ]|打ち粉/.test(text)) { const t = cands.find((x) => /ふる用/.test(x.name)); if (t) return t; }
      if (/まぶ/.test(text)) { const t = cands.find((x) => /まぶす/.test(x.name)); if (t) return t; }
      if (/ゆで|お湯[でにを]わか|お湯で|お湯に/.test(text)) { const t = cands.find((x) => /ゆで|湯/.test(x.name + x.grp)); if (t) return t; }
      const byCtx = cands.filter((x) => ctxGrps.includes(x.grp));
      if (byCtx.length === 1) return byCtx[0];
      const last = lastUsed[cands[0].base];
      if (last && cands.includes(last)) return last;
      return cands.find((x) => !/つや出し|ふる用|まぶす|仕上げ|飾り/.test(x.name + x.grp)) || cands[0];
    };
    const allBases = [...new Set(ingList.map((x) => x.base))].filter(Boolean);
    const formsOf = (base) => {
      const f = [base];
      const cut = base.replace(/の[^の]+$/, '');
      if (cut !== base && !allBases.includes(cut)) f.push(cut);
      const tail = base.replace(/^.*の/, '');
      if (tail !== base && tail.length >= 2 && !allBases.includes(tail)) f.push(tail);
      if (base === '溶き卵') f.push('卵');
      if (/^(黒|白)(いり)?ごま/.test(base)) f.push('ごま');
      if (/^ドライ/.test(base)) f.push(base.replace(/^ドライ/, ''));
      if (/パウダー$/.test(base) && base.length > 5) f.push(base.replace(/パウダー$/, ''));
      if (/.+用./.test(base)) f.push(base.replace(/^.+用/, ''));
      return f;
    };
    const stepIngs = (text) => {
      text = String(text || '');
      let rest = text;
      const hit = [];
      const add = (x) => { if (x && !hit.includes(x)) hit.push(x); };
      // 「すべての材料を混ぜ」と書いた手順は、全部の材料
      if (/すべての材料|材料をすべて/.test(text) && !/の材料をすべて/.test(text)) { ingList.forEach(add); return hit.slice(); }
      // 「パン生地の材料（バター以外）」「上の生地は、材料を…」のような書き方は、そのグループの材料をまとめて
      const gm = text.match(/([^\s、。・「」]+?)の材料(?:（([^）]+)以外）)?/);
      if (gm) {
        const g = gm[1].split(/って|[をはにでと]/).pop();
        const ex = gm[2] ? gm[2].split(/[・、と]/) : [];
        ingList.filter((x) => x.grp && (x.grp.includes(g) || g.includes(x.grp)) && !ex.some((e) => x.base.includes(e))).forEach(add);
        rest = rest.replace(new RegExp(escRe(gm[0]) + '(（[^）]*）)?'), '　');
      }
      [...new Set(ingList.map((x) => x.grp))].filter((g) => g && g.length >= 3 && g !== firstGrp).forEach((g) => {
        const m = text.match(new RegExp(escRe(g) + '[はを、]{1,2}材料'));
        if (m) { ingList.filter((x) => x.grp === g).forEach(add); rest = rest.replace(m[0], '　'); }
      });
      // 1回目：文に出てくる材料の名前を探す（長い名前から）
      const found = [];
      allBases.slice().sort((p, q) => q.length - p.length).forEach((base) => {
        const f = formsOf(base).find((t) => {
          const re = t === '水' ? /(?<!霧)水(?![けっ分が]|をふ)/ : t === '塩' ? /塩(?!を抜|抜|漬|が)/ : new RegExp(escRe(t) + '(?!が|）?をふ|をつけ|（分量外）)');
          return re.test(rest);
        });
        if (!f) return;
        // 「きび砂糖（または砂糖）」のように、ほかの名前で書かれている材料も候補にする
        const cands = ingList.filter((x) => x.base === base || x.name.includes(`または${base}`));
        found.push(cands);
        rest = rest.split(f).join('　');
      });
      // 2回目：迷わず決まった材料のグループを手がかりに、迷うものを選ぶ
      const ctxGrps = [...new Set(found.filter((c) => c.length === 1).map((c) => c[0].grp))].filter((g) => g && g !== firstGrp);
      found.forEach((c) => add(pickOne(c, text, ctxGrps)));
      // 「粉・砂糖…」のように「粉」とだけ書いた手順は、はじめのグループ（生地）の粉
      if (/(^|[、。・をに])粉(類|[・をとに](?!ふ|つけ))/.test(text)) {
        ingList.filter((x) => /粉$/.test(x.base) && x.grp === firstGrp && !/ふる用|まぶす|粉砂糖/.test(x.name)).forEach(add);
      }
      hit.sort((p, q) => ingList.indexOf(p) - ingList.indexOf(q));
      hit.forEach((x) => { lastUsed[x.base] = x; });
      return hit;
    };
    const steps = (r.steps || []).map((s, i) => {
      const used = stepIngs(s.text);
      return `
      <li class="step">
        <span class="step__no">${i + 1}</span>
        ${s.ill && ILLUST[s.ill] ? `<span class="step__ill">${ILLUST[s.ill]}</span>` : ''}
        <p class="step__text">${esc(s.text)}</p>
        ${used.length ? `<ul class="step__ings" aria-label="この手順で使う材料">${used.map((x) => `<li><span>${esc(x.name)}${x.grp && dupBase(x.base) ? `（${esc(x.grp)}）` : ''}</span><b>${x.amt}</b></li>`).join('')}</ul>` : ''}
      </li>`;
    }).join('');

    const listSec = (title, items, cls) => items && items.filter(Boolean).length
      ? `<section class="card rc-sec ${cls}"><h3>${title}</h3><ul>${items.filter(Boolean).map((t) => `<li>${esc(t)}</li>`).join('')}</ul></section>` : '';

    const related = mine ? [] : ZUKAN.filter((b) => b.recipe === r.id);
    const info = [
      ['難易度', r.level ? U().stars(r.level) : ''], ['所要時間', esc(r.time)], ['発酵時間', esc(r.ferment)],
      ['焼成温度', esc(r.bakeTemp)], ['焼成時間', esc(r.bakeTime)]
    ].filter(([, v]) => v);
    const step = y.step || 1;
    const maxN = Math.max(y.n * 3, y.n + 3);

    app.innerHTML = `
      ${topBar(mine ? 'わたしのレシピ' : 'パンのレシピ')}
      <article class="rc-detail">
        ${hero}
        <p class="rc-detail__cat">${esc(catById(r.cat).name)}${r.season ? `・${esc(r.season)}` : ''}</p>
        <h2 class="rc-detail__title">${esc(r.name)}</h2>
        ${r.lead ? `<p class="rc-detail__lead">${esc(r.lead)}</p>` : ''}
        ${info.length ? `<dl class="rc-info card">${info.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>
          ${r.nutri ? `<section class="card rc-sec rc-nutri"><h3>1${esc(y.unit)}あたりの目安</h3>
            <dl class="rc-nutri__grid">
              <div><dt>エネルギー</dt><dd><b>${r.nutri.kcal}</b>kcal</dd></div>
              <div><dt>糖質</dt><dd><b>${r.nutri.carb}</b>g</dd></div>
              <div><dt>たんぱく質</dt><dd><b>${r.nutri.protein}</b>g</dd></div>
              <div><dt>食物繊維</dt><dd><b>${r.nutri.fiber}</b>g</dd></div>
            </dl>
            <p class="rc-nutri__ref">くらべてみよう：ふつうのロールパン1個（30g）は、およそ93kcal・糖質14g</p>
            <p class="rc-mini">日本食品標準成分表（八訂）増補2023年をもとに計算した目安です。使う粉や製品、作る大きさで変わります。甘味料（エリスリトール）は糖質に入れていません。サイリウムは市販品の一般的な値で計算しています。</p>
          </section>` : ''}
          ${r.cat === 'diet' ? `<section class="card rc-sec rc-guide"><h3>時間は目安です</h3><ul>
            <li>電子レンジやオーブン、フライパンの加熱時間は、機種や大きさで変わります。竹串をさして、ぬれた生地がついてこないかで確かめましょう。</li>
            <li>おからパウダーやサイリウムは、水分を吸うまで少し時間がかかります。生地を5分ほど休ませてから形を作りましょう。</li>
          </ul></section>
          <section class="card rc-sec rc-guide rc-guide--safe"><h3>食べる前に</h3><ul>
            <li>大豆・卵・乳などを使います。食物アレルギーのある方は、材料をよく確かめてください。</li>
            <li>食物繊維の多い粉を使っています。食べるときは、お茶や水などの水分もいっしょにとりましょう。</li>
            <li>持病のある方や、お医者さんから食事のことを言われている方は、お医者さんに相談してから取り入れてください。</li>
            <li>焼きたて・蒸したては熱いので、やけどに気をつけてください。</li>
          </ul></section>` : r.ferment || r.bakeTemp || r.bakeTime ? `<p class="rc-mini">発酵…生地をふくらませること／焼成…オーブンで焼くこと</p>
          <section class="card rc-sec rc-guide"><h3>時間は目安です</h3><ul>
            <li>一次発酵は、生地が約2倍にふくらむことを確認しましょう。</li>
            <li>二次発酵は、成形した生地がひとまわり大きくなることを目安にしてください。</li>
            <li>室温や生地の温度によって発酵時間は変わります。時間だけでなく、生地のふくらみ具合を見て判断しましょう。</li>
            <li>焼く時間は、家庭用オーブンの機種や生地の大きさによって変わります。焼き色や火の通り具合を確認してください。</li>
          </ul></section>
          <section class="card rc-sec rc-guide rc-guide--safe"><h3>食べる前に</h3><ul>
            <li>小麦・卵・乳などを使うレシピがあります。食物アレルギーのある方は、材料をよく確かめてください。チョコペンなど市販の材料も、原材料の表示を見ましょう。</li>
            <li>焼きたてのパンや、ジャム・チーズなどの具はとても熱くなっています。やけどをしないよう、十分に冷ましてから食べましょう。ジャムは表面が冷めていても、中が熱いことがあります。</li>
          </ul></section>` : ''}` : ''}

        ${r.komugi ? `<section class="greet">${charaImg(charaById('komugi'), 'greet__chara')}<div class="bubble"><p>${esc(r.komugi)}</p></div></section>` : ''}

        <section class="card rc-sec rc-ing">
          <h3>${icon('star', 'icon--sm')}材料</h3>
          <div class="scaler" role="group" aria-label="作る数">
            <button type="button" class="scaler__btn" data-n="${n - step}" ${n - step < step ? 'disabled' : ''} aria-label="へらす">−</button>
            <span class="scaler__val"><strong>${n}</strong>${esc(y.unit)}分</span>
            <button type="button" class="scaler__btn" data-n="${n + step}" ${n + step > maxN ? 'disabled' : ''} aria-label="ふやす">＋</button>
          </div>
          ${n !== y.n ? `<p class="scaler__note">もとのレシピ（${y.n}${esc(y.unit)}分）の${Math.round(ratio * 100) / 100}倍で計算しています。 <button type="button" class="linkbtn" data-n="${y.n}">もとに戻す</button></p>` : ''}
          ${y.note ? `<p class="scaler__note">${esc(y.note)}${n !== y.n && /型/.test(y.note) ? '。型の数や大きさも合わせてくださいね' : ''}</p>` : ''}
          <ul class="ing-list">${ingRows || '<li class="ing">材料はまだ書かれていません。</li>'}</ul>
          ${n !== y.n ? '<p class="scaler__note">発酵や焼く時間は、大きさが変わると少し変わります。様子を見ながら加減してね。</p>' : ''}
        </section>

        ${steps ? `<section class="card rc-sec"><h3>${icon('book', 'icon--sm')}作り方</h3>
          ${mine ? '' : '<p class="rc-mini">工程の絵はイラストです。</p>'}<ol class="steps">${steps}</ol></section>` : ''}

        ${listSec('こむぎ先生のポイント', r.points, 'rc-sec--point')}
        ${listSec('失敗しやすいところ', r.fails, 'rc-sec--fail')}
        ${listSec('アレンジ', r.arrange, 'rc-sec--arrange')}
        ${r.memo ? `<section class="card rc-sec"><h3>メモ</h3><p class="rc-memo">${esc(r.memo)}</p></section>` : ''}
        ${mine && r.srcUrl ? `<section class="card rc-sec rc-src"><h3>参考にしたレシピ</h3>
          <a class="btn btn--sub" href="${esc(r.srcUrl)}" target="_blank" rel="noopener noreferrer">${esc(r.srcName || '元のページ')}を開く ↗</a>
          <p class="rc-mini">${esc(r.srcUrl)}</p></section>` : ''}

        ${related.length ? `<section class="rc-related"><h3 class="section-title section-title--plain">このパンの仲間（世界のパン図鑑）</h3>
          <div class="rc-grid">${related.map((b) => `<a class="rc-card card" href="#bread-${b.id}"><span class="rc-card__visual">${thumb(b.photo, 'melonpan', b.name)}</span>
            <span class="rc-card__body"><span class="rc-card__cat">${b.flag} ${esc(b.country)}</span><strong>${esc(b.name)}</strong></span></a>`).join('')}</div></section>` : ''}

        <button type="button" class="btn btn--main" id="rc-record">${icon('camera', 'icon--sm')}このパンを作ったら記録する</button>
        ${mine ? '' : favButton(isFav('recipe', r.id))}
        ${mine ? `<a class="btn btn--sub" href="#myrecipeedit-${r.id}">レシピを直す</a>
          <button type="button" class="btn btn--danger-sub" id="rc-delete">このレシピを消す</button>` : ''}
        <a class="btn btn--sub" href="#recipes">レシピの一覧へ</a>
      </article>`;

    app.querySelectorAll('[data-n]').forEach((b) => b.addEventListener('click', () => {
      state.counts[key] = Number(b.dataset.n);
      const y0 = window.scrollY;
      renderDetail(id, mine).then(() => window.scrollTo(0, y0));
    }));
    if (!mine) bindFav('recipe', r.id, { title: r.name });
    document.getElementById('rc-record').addEventListener('click', () => {
      const ingText = (r.ingredients || []).filter(Array.isArray).map(([nm, a, u]) =>
        `${nm} ${fmtAmount(typeof a === 'number' ? a * ratio : a, u)}`).join('、');
      const num = (s) => { const m = String(s || '').match(/\d+/); return m ? m[0] : ''; };
      const tagMap = { 'ハード系パン': 'ハード系' };
      const cn = catById(r.cat).name;
      PanRecords.startFromRecipe({
        name: r.name, recipe: mine ? `わたしのレシピ：${r.name}` : `パン日和のレシピ：${r.name}（${n}${y.unit}分）`,
        ingredients: ingText, ferment: r.ferment || '', temp: num(r.bakeTemp), bakeTime: num(r.bakeTime),
        tags: [tagMap[cn] || cn].filter((t) => t !== '発酵パン' && t !== 'そのほか')
      });
    });
    if (mine) document.getElementById('rc-delete').addEventListener('click', async () => {
      if (!(await PanRecords.confirmBox(`「${r.name}」のレシピを消しますか？ 元に戻せません。`, '消す', true))) return;
      await PanDB.deleteMyRecipe(r.id);
      U().alertBox('レシピを消しました。');
      location.hash = '#recipes';
    });
  }

  /* ---------- 画面：わたしのレシピを書く・直す ---------- */
  let form = null;   // 入力中の内容
  const UNITS = ['g', 'ml', '個', '本', '枚', '大さじ', '小さじ', '適量'];
  const blankForm = () => ({ name: '', cat: 'shokupan', yieldN: 6, yieldUnit: '個', level: 2, time: '', ferment: '', bakeTemp: '', bakeTime: '',
    ings: [{ name: '', amt: '', unit: 'g' }, { name: '', amt: '', unit: 'g' }, { name: '', amt: '', unit: 'g' }], steps: ['', ''], points: '', memo: '', srcUrl: '', srcName: '', photo: null, newPhoto: null });

  async function renderForm(id) {
    const { app, topBar } = U();
    cleanup();
    topBar(id ? 'レシピを直す' : 'わたしのレシピを書く');
    if (!form || form.forId !== (id || null)) {
      let f = blankForm();
      if (id) {
        const r = await PanDB.getMyRecipe(id);
        if (!r) { app.innerHTML = `${topBar('わたしのレシピ')}<p class="bubble">このレシピは見つかりませんでした。</p>`; return; }
        f = { ...f, name: r.name, cat: r.cat, yieldN: r.yield.n, yieldUnit: r.yield.unit, level: r.level || 2, time: r.time || '',
          ferment: r.ferment || '', bakeTemp: r.bakeTemp || '', bakeTime: r.bakeTime || '', points: (r.points || []).join('\n'), memo: r.memo || '', srcUrl: r.srcUrl || '', srcName: r.srcName || '', photo: r.photo || null,
          ings: (r.ingredients || []).filter(Array.isArray).map(([nm, a, u]) => ({ name: nm, amt: a == null ? '' : a, unit: a == null ? '適量' : (u || 'g') })),
          steps: (r.steps || []).map((s) => s.text) };
        if (!f.ings.length) f.ings = blankForm().ings;
        if (!f.steps.length) f.steps = [''];
      }
      form = { forId: id || null, data: f, created: null };
    }
    await drawForm();
  }

  function readForm() {
    const app = U().app, f = form.data;
    const v = (n) => (app.querySelector(`[name="${n}"]`) || {}).value;
    Object.assign(f, { name: v('name').trim(), cat: v('cat'), yieldN: Number(v('yieldN')) || 1, yieldUnit: v('yieldUnit'), time: v('time'),
      ferment: v('ferment'), bakeTemp: v('bakeTemp'), bakeTime: v('bakeTime'), points: v('points'), memo: v('memo'), srcUrl: v('srcUrl').trim(), srcName: v('srcName').trim() });
    f.ings = [...app.querySelectorAll('.mf-ing')].map((row) => ({ name: row.querySelector('[data-f="name"]').value, amt: row.querySelector('[data-f="amt"]').value, unit: row.querySelector('[data-f="unit"]').value }));
    f.steps = [...app.querySelectorAll('[data-step]')].map((t) => t.value);
  }

  async function drawForm() {
    const { app, topBar } = U();
    const f = form.data;
    let photoHtml = '';
    const pid = f.newPhoto || f.photo;
    if (pid) { const p = await PanDB.getPhoto(pid); if (p) photoHtml = `<img class="mf-photo__img" src="${blobUrl(p.thumb)}" alt="">`; }
    app.innerHTML = `
      ${topBar(form.forId ? 'レシピを直す' : 'わたしのレシピを書く')}
      <form class="mf" novalidate>
        <section class="card rec-form__sec">
          <div class="mf-photo">${photoHtml || '<span class="mf-photo__none"><img src="img/icons/camera.png" alt="">完成写真（なくても大丈夫）</span>'}</div>
          <div class="ph-add">
            <label class="btn btn--sub ph-add__btn"><img src="img/icons/camera.png" alt="">カメラで撮る<input type="file" accept="image/*" capture="environment" class="visually-hidden" data-pick></label>
            <label class="btn btn--sub ph-add__btn"><img src="img/icons/photos.png" alt="">アルバムから選ぶ<input type="file" accept="image/*" class="visually-hidden" data-pick></label>
          </div>
        </section>
        <section class="card rec-form__sec">
          <label class="field"><span class="field__label">パンの名前 <em>必須</em></span><input class="input" name="name" value="${esc(f.name)}" placeholder="例：おばあちゃんの食パン"></label>
          <label class="field"><span class="field__label">分類</span>
            <select class="input" name="cat">${RECIPE_CATEGORIES.map((c) => `<option value="${c.id}" ${f.cat === c.id ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select></label>
          <div class="field"><span class="field__label">できあがりの数 <small>（分量の計算に使います）</small></span>
            <div class="mf-yield"><input class="input" type="number" inputmode="numeric" min="1" name="yieldN" value="${esc(f.yieldN)}">
            <select class="input" name="yieldUnit">${['個', '本', '枚', '斤', '台'].map((u) => `<option ${f.yieldUnit === u ? 'selected' : ''}>${u}</option>`).join('')}</select><span>分</span></div></div>
          <div class="field"><span class="field__label">難易度</span>
            <div class="chips">${[[1, 'やさしい'], [2, 'ふつう'], [3, 'じっくり']].map(([lv, t]) => `<button type="button" class="chip ${f.level === lv ? 'is-on' : ''}" data-level="${lv}">${t}</button>`).join('')}</div></div>
        </section>
        <section class="card rec-form__sec">
          <span class="field__label">材料と分量</span>
          <div class="mf-ings">${f.ings.map((it, i) => `
            <div class="mf-ing">
              <input class="input" data-f="name" value="${esc(it.name)}" placeholder="材料名" aria-label="${i + 1}つ目の材料">
              <input class="input" data-f="amt" type="number" inputmode="decimal" step="any" value="${esc(it.amt)}" placeholder="分量" aria-label="分量">
              <select class="input" data-f="unit" aria-label="単位">${UNITS.map((u) => `<option ${it.unit === u ? 'selected' : ''}>${u}</option>`).join('')}</select>
              <button type="button" class="mf-del" data-del-ing="${i}" aria-label="${i + 1}つ目の材料を消す">×</button>
            </div>`).join('')}</div>
          <button type="button" class="btn btn--sub" id="mf-add-ing">＋ 材料を追加</button>
        </section>
        <section class="card rec-form__sec">
          <span class="field__label">作り方</span>
          <ol class="mf-steps">${f.steps.map((s, i) => `
            <li class="mf-step"><span class="step__no">${i + 1}</span><textarea class="input" rows="2" data-step="${i}" placeholder="例：材料を混ぜて10分こねる" aria-label="手順${i + 1}">${esc(s)}</textarea>
              <button type="button" class="mf-del" data-del-step="${i}" aria-label="手順${i + 1}を消す">×</button></li>`).join('')}</ol>
          <button type="button" class="btn btn--sub" id="mf-add-step">＋ 手順を追加</button>
        </section>
        <section class="card rec-form__sec">
          <label class="field"><span class="field__label">所要時間</span><input class="input" name="time" value="${esc(f.time)}" placeholder="例：約3時間"></label>
          <label class="field"><span class="field__label">発酵時間 <small>（生地をふくらませる時間）</small></span><input class="input" name="ferment" value="${esc(f.ferment)}" placeholder="例：一次 60分・二次 40分"></label>
          <div class="field-row">
            <label class="field"><span class="field__label">焼成温度</span><input class="input" name="bakeTemp" value="${esc(f.bakeTemp)}" placeholder="例：180℃"></label>
            <label class="field"><span class="field__label">焼成時間</span><input class="input" name="bakeTime" value="${esc(f.bakeTime)}" placeholder="例：15分"></label>
          </div>
          <label class="field"><span class="field__label">ポイント <small>（1行に1つ）</small></span><textarea class="input" name="points" rows="3">${esc(f.points)}</textarea></label>
          <label class="field"><span class="field__label">メモ</span><textarea class="input" name="memo" rows="3" placeholder="例：〇〇さんに教わった">${esc(f.memo)}</textarea></label>
        </section>
        <section class="card rec-form__sec">
          <span class="field__label">参考にしたレシピ <small>（ウェブで見つけたレシピのとき）</small></span>
          <label class="field"><span class="field__label">ページのアドレス（URL）</span><input class="input" type="url" inputmode="url" name="srcUrl" value="${esc(f.srcUrl)}" placeholder="https://… をここに貼り付け" autocomplete="off"></label>
          <label class="field"><span class="field__label">サイトの名前</span><input class="input" name="srcName" value="${esc(f.srcName)}" placeholder="例：デリッシュキッチン" autocomplete="off"></label>
          <p class="rc-mini">ページのアドレスは、ブラウザの共有ボタンから「コピー」を選ぶと貼り付けられます。ここに書いた内容は、このスマホの中にだけ保存されます。</p>
        </section>
        <button type="submit" class="btn btn--main rec-save">保存する</button>
        <button type="button" class="btn btn--sub" id="mf-cancel">やめる</button>
      </form>`;

    const q = (s) => app.querySelector(s);
    app.querySelectorAll('[data-level]').forEach((b) => b.addEventListener('click', () => { readForm(); f.level = Number(b.dataset.level); drawForm(); }));
    q('#mf-add-ing').addEventListener('click', () => { readForm(); f.ings.push({ name: '', amt: '', unit: 'g' }); drawForm(); });
    q('#mf-add-step').addEventListener('click', () => { readForm(); f.steps.push(''); drawForm(); });
    app.querySelectorAll('[data-del-ing]').forEach((b) => b.addEventListener('click', () => { readForm(); f.ings.splice(Number(b.dataset.delIng), 1); if (!f.ings.length) f.ings.push({ name: '', amt: '', unit: 'g' }); drawForm(); }));
    app.querySelectorAll('[data-del-step]').forEach((b) => b.addEventListener('click', () => { readForm(); f.steps.splice(Number(b.dataset.delStep), 1); if (!f.steps.length) f.steps.push(''); drawForm(); }));
    app.querySelectorAll('[data-pick]').forEach((inp) => inp.addEventListener('change', async () => {
      const file = inp.files && inp.files[0];
      if (!file) return;
      readForm();
      try {
        if (f.newPhoto) await PanDB.deletePhotos([f.newPhoto]);
        f.newPhoto = await PanDB.addPhoto(file);
      } catch (e) { U().alertBox('写真を保存できませんでした。'); }
      drawForm();
    }));
    q('#mf-cancel').addEventListener('click', async () => {
      readForm();
      if (f.name || f.ings.some((x) => x.name) || f.steps.some(Boolean)) {
        if (!(await PanRecords.confirmBox('入力した内容を保存せずに戻りますか？', '戻る'))) return;
      }
      if (f.newPhoto) await PanDB.deletePhotos([f.newPhoto]).catch(() => {});
      const back = form.forId ? `#myrecipe-${form.forId}` : '#recipes';
      form = null;
      location.hash = back;
    });
    q('.mf').addEventListener('submit', async (e) => {
      e.preventDefault();
      readForm();
      if (!f.name) { U().alertBox('パンの名前を入れてくださいね。'); q('[name="name"]').focus(); return; }
      const old = form.forId ? await PanDB.getMyRecipe(form.forId) : null;
      const photo = f.newPhoto || f.photo;
      const rec = {
        ...(old || {}), id: form.forId || undefined, name: f.name, cat: f.cat, level: f.level,
        yield: { n: Math.max(1, Math.round(f.yieldN)), unit: f.yieldUnit, step: 1 },
        time: f.time.trim(), ferment: f.ferment.trim(), bakeTemp: f.bakeTemp.trim(), bakeTime: f.bakeTime.trim(),
        ingredients: f.ings.filter((x) => x.name.trim()).map((x) => [x.name.trim(), x.unit === '適量' || x.amt === '' ? null : Number(x.amt), x.unit === '適量' ? undefined : x.unit]),
        steps: f.steps.map((t) => t.trim()).filter(Boolean).map((t) => ({ text: t })),
        points: f.points.split('\n').map((t) => t.trim()).filter(Boolean), memo: f.memo.trim(), srcUrl: /^https?:\/\//i.test(f.srcUrl) ? f.srcUrl : '', srcName: f.srcName, photo
      };
      try {
        const saved = await PanDB.saveMyRecipe(rec);
        if (old && old.photo && old.photo !== photo) await PanDB.deletePhotos([old.photo]).catch(() => {});
        form = null;
        U().alertBox('レシピを保存しました！', 'happy');
        location.hash = `#myrecipe-${saved.id}`;
      } catch (err) { U().alertBox('保存できませんでした。もう一度ためしてください。'); }
    });
  }


  /* ---------- 画面：ダイエットパン（糖質・カロリーひかえめのレシピ） ---------- */
  function dietCard(r, wide) {
    return `<a class="rc-card card ${wide ? 'rc-card--wide' : ''}" href="#recipe-${r.id}">
      <span class="rc-card__visual">${thumb(r.photo, r.chara, r.name)}</span>
      <span class="rc-card__body"><span class="rc-card__cat">${r.dtype === 'sweet' ? 'おやつ' : '食事パン'}</span>
        <strong>${esc(r.name)}</strong>
        <span class="rc-card__meta">${U().stars(r.level)}<span class="rc-time">⏱ ${esc(r.time.replace(/（.*）/, ''))}</span></span>
        <span class="rc-card__nutri">1${esc(r.yield.unit)} ${r.nutri.kcal}kcal・糖質${r.nutri.carb}g</span></span></a>`;
  }
  async function renderDiet() {
    const { app, topBar, charaById, charaImg } = U();
    cleanup();
    const all = RECIPES.filter((r) => r.cat === 'diet');
    const today = all[dayIndex(all.length, 3)];
    const list = all.filter((r) => state.dietType === 'all' || r.dtype === state.dietType);
    const d = await loadLinks();
    if (location.hash !== '#diet') return;
    const links = (d.items || []).filter((x) => x.cat === 'ダイエット').sort((a, b) => (b.addedAt || '').localeCompare(a.addedAt || ''));
    const isNew = (x) => x.addedAt && (Date.now() - Date.parse(x.addedAt)) < 8 * 86400000;
    app.innerHTML = `
      ${topBar('ダイエットパン')}
      <section class="greet greet--page">
        ${charaImg(charaById('hiyoko'), 'greet__chara')}
        <div class="bubble"><p>おからパウダーや大豆粉、米粉、サイリウムで作る、糖質やカロリーをひかえたパンとおやつだよ。おいしく、むりなく続けようね！</p></div>
      </section>

      ${today ? todayBox('今日のヘルシーレシピ', dietCard(today, true)) : ''}

      <h2 class="section-title section-title--plain">レシピ（${all.length}こ）</h2>
      <div class="chips rc-chips" role="group" aria-label="種類で絞りこむ">
        ${[['all', 'すべて'], ['sweet', 'おやつ'], ['meal', '食事パン']].map(([id, n]) => `<button type="button" class="chip ${state.dietType === id ? 'is-on' : ''}" data-dt="${id}">${n}</button>`).join('')}
      </div>
      <div class="rc-grid">${list.map((r) => dietCard(r)).join('')}</div>
      <p class="rc-note">カロリーや糖質は1個あたりの目安です。日本食品標準成分表（八訂）増補2023年をもとに計算しています。</p>

      <section class="card rc-sec dt-flours">
        <h3>粉と材料のはなし</h3>
        ${DIET_FLOURS.map((f) => `<details class="dt-flour"><summary>${esc(f.name)}</summary><p>${esc(f.text)}</p></details>`).join('')}
      </section>

      <section class="dt-links">
        <h2 class="section-title">${U().icon('book', 'icon--sm')}みつけたダイエットレシピ</h2>
        <p class="rc-mini">ひよこさんとこむぎ先生が、毎週ウェブで見つけたレシピです。作り方は元のサイトで見てね。</p>
        ${links.length ? `<ul class="lk-list">${links.map((x) => `<li class="lk-item card">
          <div class="lk-item__head"><span class="lk-item__cat">ダイエット</span>${isNew(x) ? '<span class="lk-item__new">NEW</span>' : ''}<small>${esc(x.site)}</small></div>
          <a class="lk-item__title" href="${esc(x.url)}" target="_blank" rel="noopener noreferrer">${esc(x.title)} ↗</a></li>`).join('')}</ul>`
          : '<p class="rc-note">もうすぐ届きます。月・水・金曜日に、新しいレシピが増えます。</p>'}
      </section>

      <section class="card rc-sec rc-guide rc-guide--safe"><h3>ダイエットのパンを楽しむときに</h3><ul>
        <li>パンだけを食べるより、野菜やたんぱく質のおかずといっしょに、食事全体のバランスを考えるのが大切です。</li>
        <li>食物繊維の多い粉を使うので、水分もしっかりとりましょう。</li>
        <li>持病のある方や、お医者さんから食事のことを言われている方は、お医者さんに相談してください。</li>
      </ul></section>`;
    app.querySelectorAll('[data-dt]').forEach((b) => b.addEventListener('click', () => { state.dietType = b.dataset.dt; renderDiet(); }));
  }

  /* ---------- 画面：世界のパン図鑑 一覧 ---------- */
  function renderZukan() {
    const { app, topBar, charaById, charaImg } = U();
    cleanup();
    const list = ZUKAN.filter((b) => (state.area === 'all' || b.area === state.area) && (state.kind === 'all' || (b.kind || 'bread') === state.kind))
      .slice().sort((a, b) => (b.addedAt || '').localeCompare(a.addedAt || ''));
    const isNew = (b) => b.addedAt && (Date.now() - Date.parse(b.addedAt)) < 8 * 86400000;
    app.innerHTML = `
      ${topBar('世界のパン図鑑')}
      <section class="greet greet--page">
        ${charaImg(charaById('melonpan'), 'greet__chara')}
        <div class="bubble"><p>世界には、日本ではあまり見かけないパンがたくさん！ 小麦粉で作る料理やお菓子ものっているよ。毎週水曜に、わたしが新しいのを見つけてくるね！</p></div>
      </section>
      ${(() => { const b = ZUKAN[dayIndex(ZUKAN.length, 11)]; return b ? todayBox('今日の世界のパン', `<a class="rc-card rc-card--wide card" href="#bread-${b.id}"><span class="rc-card__visual">${thumb(b.photo, 'melonpan', b.name)}</span>
        <span class="rc-card__body"><span class="rc-card__cat"><span class="flag">${b.flag}</span> ${esc(b.country)}</span><strong>${esc(b.name)}</strong><span class="rc-card__meta">${esc((b.feature || '').slice(0, 34))}…</span></span></a>`) : ''; })()}
      <div class="chips rc-chips" role="group" aria-label="種類で探す">
        <button type="button" class="chip ${state.kind === 'all' ? 'is-on' : ''}" data-kind="all">すべての種類</button>
        ${Object.entries(ZUKAN_KINDS).map(([id, name]) => `<button type="button" class="chip ${state.kind === id ? 'is-on' : ''}" data-kind="${id}">${esc(name)}</button>`).join('')}
      </div>
      <div class="chips rc-chips" role="group" aria-label="地域で探す">
        <button type="button" class="chip ${state.area === 'all' ? 'is-on' : ''}" data-area="all">すべて</button>
        ${ZUKAN_AREAS.map((a) => `<button type="button" class="chip ${state.area === a.id ? 'is-on' : ''}" data-area="${a.id}">${esc(a.name)}</button>`).join('')}
      </div>
      <div class="rc-grid">
        ${list.map((b) => `
          <a class="rc-card card" href="#bread-${b.id}">
            <span class="rc-card__visual">${thumb(b.photo, 'melonpan', b.name)}</span>
            <span class="rc-card__body"><span class="rc-card__cat"><span class="flag">${b.flag}</span> ${esc(b.country)}${isNew(b) ? ' <b class="nw-new">NEW</b>' : ''}</span><strong>${esc(b.name)}</strong></span>
          </a>`).join('')}
      </div>
      ${list.length ? '' : '<p class="rc-note">この組み合わせでは、まだ見つかりません。</p>'}
      <p class="rc-note">写真はウィキメディア・コモンズで、自由に使ってよい条件の実物写真です。撮影者とライセンスは各ページに書いています。</p>`;
    app.querySelectorAll('[data-area]').forEach((b) => b.addEventListener('click', () => { state.area = b.dataset.area; renderZukan(); }));
    app.querySelectorAll('[data-kind]').forEach((b) => b.addEventListener('click', () => { state.kind = b.dataset.kind; renderZukan(); }));
  }

  /* ---------- 画面：世界のパン図鑑 詳細 ---------- */
  function renderBread(id) {
    const { app, topBar, charaById, charaImg, icon } = U();
    cleanup();
    const b = breadById(id);
    if (!b) {
      app.innerHTML = `${topBar('世界のパン図鑑')}<section class="coming card"><p class="bubble">このパンは見つかりませんでした。</p><a class="btn btn--main" href="#world">図鑑の一覧へ</a></section>`;
      return;
    }
    const p = U().photo(b.photo);
    const area = ZUKAN_AREAS.find((a) => a.id === b.area);
    const rec = b.recipe && recipeById(b.recipe);
    const sec = (title, text, cls = '') => `<section class="card rc-sec ${cls}"><h3>${title}</h3><p>${esc(text)}</p></section>`;
    app.innerHTML = `
      ${topBar('世界のパン図鑑')}
      <article class="rc-detail">
        ${p ? `<figure class="rc-hero card"><img class="rc-hero__img" src="${p.file}" alt="${esc(p.alt)}の写真"><span class="badge badge--top">写真</span><figcaption>${credit(p)}</figcaption></figure>`
            : `<figure class="rc-hero rc-hero--ill card">${charaImg(charaById('melonpan'), 'rc-hero__chara')}<span class="badge badge--top">イラスト</span><figcaption>写真を準備中です。</figcaption></figure>`}
        <div class="zk-country"><span class="zk-flag" role="img" aria-label="${esc(b.country)}の国旗">${b.flag}</span>
          <span><strong>${esc(b.country)}</strong><small>${icon('globe', 'icon--sm')}${esc(area ? area.name : '')}</small></span></div>
        <h2 class="rc-detail__title">${esc(b.name)}</h2>
        <p class="zk-orig">${esc(b.orig)}</p>
        <div class="chips zk-tex">${(b.texture || []).map((t) => `<span class="chip is-on">${esc(t)}</span>`).join('')}</div>
        <p class="zk-kind">${esc(ZUKAN_KINDS[b.kind || 'bread'])}${b.how && b.how.length ? `・作り方：${b.how.map(esc).join('／')}` : ''}${b.addedAt ? `・${esc(b.addedAt.slice(5, 7).replace(/^0/, ''))}月${esc(b.addedAt.slice(8, 10).replace(/^0/, ''))}日に図鑑に追加` : ''}</p>
        ${sec((b.kind || 'bread') === 'bread' ? 'どんなパン？' : 'どんなもの？', b.feature)}
        ${sec('味と食感', b.taste)}
        ${sec('おもな材料', b.ingredients)}
        ${sec('歴史と文化', b.history)}
        <section class="greet">${charaImg(charaById('komugi'), 'greet__chara')}<div class="bubble"><p><strong>日本では珍しいポイント</strong><br>${esc(b.rare)}</p></div></section>
        <div id="zk-story"></div>
        ${b.similar ? `<section class="card rc-sec zk-vs"><h3>似ている${(b.kind || 'bread') === 'bread' ? 'パン' : 'もの'}とのちがい</h3>
          <p class="zk-vs__pair"><span>${esc(b.name)}</span><b>VS</b><span>${esc(b.similar.name)}</span></p><p>${esc(b.similar.diff)}</p></section>` : ''}
        ${rec ? `<section class="rc-related"><h3 class="section-title section-title--plain">関連するレシピ</h3>
          <a class="rc-card rc-card--wide card" href="#recipe-${rec.id}"><span class="rc-card__visual">${thumb(rec.photo, rec.chara, rec.name)}</span>
            <span class="rc-card__body"><span class="rc-card__cat">${esc(catById(rec.cat).name)}</span><strong>${esc(rec.name)}</strong><span class="rc-card__meta">${U().stars(rec.level)}<span>作り方の参考になるレシピです</span></span></span></a></section>`
          : `<p class="rc-mini">${(b.kind || 'bread') === 'bread' ? 'このパン' : 'これ'}の作り方は、まだアプリに入っていません。</p>`}
        ${favButton(isFav('bread', b.id))}
        <a class="btn btn--sub" href="#world">図鑑の一覧へ</a>
      </article>`;
    bindFav('bread', b.id, { title: b.name });
    mountStory(b);
  }

  /* ---------- 図鑑の読みもの（data/zukan-story.json：章と参考ページ） ---------- */
  let stories = null;
  async function loadStories() {
    if (stories) return stories;
    try { const r = await fetch('data/zukan-story.json', { cache: 'no-cache' }); stories = r.ok ? await r.json() : {}; }
    catch (e) { stories = {}; }
    return stories;
  }
  async function mountStory(b) {
    const all = await loadStories();
    const el = document.getElementById('zk-story');
    const st = all[b.id];
    if (!el || !st || !(st.sections || []).length) return;
    const { charaById, charaImg } = U();
    el.innerHTML = `
      <section class="zk-story">
        <h3 class="section-title section-title--plain zk-story__title">もっと読む：${esc(b.name)}のおはなし</h3>
        <section class="greet">${charaImg(charaById('campagne'), 'greet__chara')}<div class="bubble"><p>パンの歴史や文化はカンパーニュさんにおまかせ！ 気になるところから読んでね。</p></div></section>
        <nav class="card zk-toc" aria-label="目次"><p class="zk-toc__head">目次</p><ol>
          ${st.sections.map((x, i) => `<li><button type="button" class="zk-toc__link" data-sec="${i}">${esc(x.h)}</button></li>`).join('')}
        </ol></nav>
        ${st.sections.map((x, i) => `<section class="card rc-sec zk-chap" id="zk-sec-${i}"><h3>${esc(x.h)}</h3>${(x.p || []).map((t) => `<p>${esc(t)}</p>`).join('')}</section>`).join('')}
        ${(st.refs || []).length ? `<section class="card rc-sec zk-refs"><h3>参考にしたページ</h3>
          <p class="rc-mini">文章は、これらのページなどを読んで、アプリ用に書きなおしたものです。</p>
          <ul>${st.refs.map((r) => `<li><a href="${esc(r.u)}" target="_blank" rel="noopener noreferrer">${esc(r.t)} ↗</a></li>`).join('')}</ul></section>` : ''}
      </section>`;
    el.querySelectorAll('[data-sec]').forEach((btn) => btn.addEventListener('click', () => {
      const t = document.getElementById('zk-sec-' + btn.dataset.sec);
      if (t) t.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
    }));
  }

  /* ---------- 画面：お気に入り ---------- */
  const FAV_TYPES = { recipe: 'レシピ', bread: '世界のパン', column: '読みもの', suggest: 'パンの提案' };
  function renderFavorites() {
    const { app, topBar, charaById, charaImg } = U();
    cleanup();
    const all = loadFavs().filter((f) => FAV_TYPES[f.type]);
    const list = all.filter((f) => state.favType === 'all' || f.type === state.favType);
    const item = (f) => {
      let href = '#favorites', visual = '', sub = FAV_TYPES[f.type], title = f.title;
      if (f.type === 'recipe') { const r = recipeById(f.id); if (r) { href = `#recipe-${r.id}`; visual = thumb(r.photo, r.chara, r.name); title = r.name; sub += `・${catById(r.cat).name}`; } }
      if (f.type === 'bread') { const b = breadById(f.id); if (b) { href = `#bread-${b.id}`; visual = thumb(b.photo, 'melonpan', b.name); title = b.name; sub += `・${b.flag} ${b.country}`; } }
      if (f.type === 'suggest' && window.PanSuggest) { const c = PanSuggest.lookup(f.id); if (c) { href = `#recipe-${c.recipe}`; visual = thumb(c.photo, c.chara, c.name); title = c.name; if (c.baseName) sub += `・${c.baseName}のアレンジ`; } }
      if (f.type === 'column') { href = `#column-${f.id}`; visual = `<span class="rc-card__ill"><img src="img/icons/note.png" alt=""></span>`; if (f.sourceName) sub += `・${f.sourceName}`; }
      return `<li class="fav-item card">
        <a class="fav-item__link" href="${href}"><span class="fav-item__visual">${visual}</span>
          <span class="fav-item__body"><small>${esc(sub)}</small><strong>${esc(title)}</strong></span></a>
        <button type="button" class="fav-item__off" data-off="${esc(f.type)}|${esc(f.id)}" aria-label="「${esc(title)}」をお気に入りから外す">${U().icon('heart', 'icon--sm')}<span>外す</span></button>
      </li>`;
    };
    app.innerHTML = `
      ${topBar('お気に入り')}
      <section class="greet greet--page">
        ${charaImg(charaById('croissant'), 'greet__chara')}
        <div class="bubble"><p>${all.length ? 'お気に入りに登録したものを、ここにまとめています。' : 'レシピや世界のパン、読みもののページで「お気に入りに登録」を押すと、ここに集まります。'}</p></div>
      </section>
      ${all.length >= 2 ? todayBox('今日はこれをもう一度', `<ul class="fav-list">${item(all[dayIndex(all.length, 5)])}</ul>`) : ''}
      ${all.length ? `
        <div class="chips rc-chips" role="group" aria-label="種類で絞りこむ">
          <button type="button" class="chip ${state.favType === 'all' ? 'is-on' : ''}" data-ft="all">すべて（${all.length}）</button>
          ${Object.entries(FAV_TYPES).filter(([t]) => all.some((f) => f.type === t)).map(([t, n]) => `<button type="button" class="chip ${state.favType === t ? 'is-on' : ''}" data-ft="${t}">${n}（${all.filter((f) => f.type === t).length}）</button>`).join('')}
        </div>
        <ul class="fav-list">${list.map(item).join('')}</ul>`
        : `<div class="rc-empty card">${U().meru('tail', 'rc-empty__meru', 'wag')}<p>まだ何もありません。メルちゃんといっしょに、好きなパンを探しにいこう！</p>
            <a class="btn btn--main" href="#recipes">レシピを見る</a><a class="btn btn--sub" href="#world">世界のパン図鑑を見る</a></div>`}`;
    app.querySelectorAll('[data-ft]').forEach((b) => b.addEventListener('click', () => { state.favType = b.dataset.ft; renderFavorites(); }));
    app.querySelectorAll('[data-off]').forEach((b) => b.addEventListener('click', async () => {
      const [type, id] = b.dataset.off.split('|');
      const f = loadFavs().find((x) => x.type === type && x.id === id);
      if (!(await PanRecords.confirmBox(`「${f ? f.title : ''}」をお気に入りから外しますか？`, '外す'))) return;
      saveFavs(loadFavs().filter((x) => !(x.type === type && x.id === id)));
      if (!loadFavs().some((x) => x.type === state.favType)) state.favType = 'all';
      renderFavorites();
    }));
  }

  return {
    renderList, renderDetail, renderForm, renderZukan, renderBread, renderFavorites, renderDiet,
    leave() { cleanup(); }
  };
})();
