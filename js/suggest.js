/* =========================================================
   パン日和：今日のパン提案（第5段階）
   ・こむぎ先生が、季節・行事・はじめて・珍しいパン・アレンジ・家にある材料から提案
   ・AIは使いません（依頼者の決定）。提案はアプリに入れたデータから選びます
   ・将来AIを足すときは getCandidates() に「サーバーから受け取った提案」を加えます
     （APIキーはブラウザに置かず、サーバー側で使う設計にすること）
   ・家族の誕生日は、この端末の簡易保存場所（localStorage）にだけ保存します
   ========================================================= */
const PanSuggest = (function () {
  'use strict';
  const U = () => window.PanUI;
  const esc = (s) => U().esc(s == null ? '' : s);
  const recipeById = (id) => RECIPES.find((r) => r.id === id);

  /* ---------- 季節（その月に提案するレシピ） ---------- */
  const SEASON_MONTHS = {
    campagne: [10, 11, 12, 1, 2, 3], cinbagel: [10, 11, 12, 1, 2], croissant: [11, 12, 1, 2, 3], painchoco: [11, 12, 1, 2, 3],
    overnight: [6, 7, 8, 9], focaccia: [4, 5, 6, 7, 8, 9], pita: [5, 6, 7, 8, 9], stollen: [11, 12], kabocha: [9, 10, 11],
    kuromame: [1], onipan: [1, 2], cocoachoco: [2], sakuraanpan: [2, 3, 4], koinobori: [4, 5], flowerjam: [5], baconepi: [6],
    starcheese: [6, 7], usagi: [9, 10], nekopan: [10], satsumaimo: [9, 10, 11], wreath: [11, 12], cornpan: [6, 7, 8], cinnamonroll: [11, 12, 1, 2]
  };

  /* ---------- 行事（日付は毎年計算。〇月の第〇日曜日なども計算） ---------- */
  const nthWeekday = (y, m, weekday, n) => { const d = new Date(y, m - 1, 1); const add = (weekday - d.getDay() + 7) % 7; return new Date(y, m - 1, 1 + add + (n - 1) * 7); };
  // 節分＝立春の前日。2021〜2057年は4年ごと（2021・2025・2029…）と2058年が2月2日、ほかは2月3日（国立天文台の計算による）
  const setsubunDay = (y) => ((y >= 2021 && y <= 2057 && y % 4 === 1) || y === 2058 ? 2 : 3);
  // 十五夜（旧暦8月15日）は毎年変わる。国立天文台の暦にもとづく日付（2032年より先は表を足すこと）
  const TSUKIMI = { 2025: [10, 6], 2026: [9, 25], 2027: [9, 15], 2028: [10, 3], 2029: [9, 22], 2030: [9, 12], 2031: [10, 1], 2032: [9, 19] };
  const tsukimiDate = (y) => { const t = TSUKIMI[y]; return t ? new Date(y, t[0] - 1, t[1]) : new Date(y, 8, 25); };
  const EVENTS = [
    { id: 'shogatsu', name: 'お正月', date: (y) => new Date(y, 0, 1), before: 6, after: 6, recipe: 'kuromame', msg: '新しい年のはじまりに、おせちの黒豆をパンにしてみませんか。' },
    { id: 'setsubun', name: '節分', date: (y) => new Date(y, 1, setsubunDay(y)), dateLabel: '立春の前の日（2月2日か3日）', before: 10, recipe: 'onipan', msg: '節分には、にこにこ顔の鬼さんパンはいかが。' },
    { id: 'valentine', name: 'バレンタイン', date: (y) => new Date(y, 1, 14), before: 12, recipe: 'cocoachoco', msg: '大切な人に、手作りのチョコパンを。' },
    { id: 'hina', name: 'ひな祭り', date: (y) => new Date(y, 2, 3), before: 12, recipe: 'sakuraanpan', msg: '桜の花をのせた、春らしいあんパンを。' },
    { id: 'kodomo', name: 'こどもの日', date: (y) => new Date(y, 4, 5), before: 12, recipe: 'koinobori', msg: 'こいのぼりのパンで、元気にお祝い。' },
    { id: 'haha', name: '母の日', date: (y) => nthWeekday(y, 5, 0, 2), dateLabel: '5月の第2日曜日', before: 12, recipe: 'flowerjam', msg: 'ありがとうの気持ちを、お花のパンにこめて。' },
    { id: 'chichi', name: '父の日', date: (y) => nthWeekday(y, 6, 0, 3), dateLabel: '6月の第3日曜日', before: 12, recipe: 'baconepi', msg: 'お父さんには、ベーコンエピはいかが。' },
    { id: 'tanabata', name: '七夕', date: (y) => new Date(y, 6, 7), before: 12, recipe: 'starcheese', msg: '願いごとをしながら、お星さまのパンを。' },
    { id: 'keiro', name: '敬老の日', date: (y) => nthWeekday(y, 9, 1, 3), dateLabel: '9月の第3月曜日', before: 10, recipe: 'satsumaimo', msg: 'やわらかいおいものパンを、贈りものに。' },
    { id: 'tsukimi', name: 'お月見（十五夜）', date: (y) => tsukimiDate(y), dateLabel: '', before: 14, after: 1, recipe: 'usagi', msg: '十五夜（中秋の名月）は、年によって9月中ごろから10月はじめごろ。うさぎのパンでお月見を楽しみましょう。' },
    { id: 'meru', name: 'メルちゃんのお誕生日', date: (y) => new Date(y, 9, 23), before: 7, recipe: 'wanchan', meru: true, msg: '10月23日はメルちゃんのお誕生日！ わんちゃんの顔パンで、家族みんなでお祝いしましょう。' },
    { id: 'halloween', name: 'ハロウィン', date: (y) => new Date(y, 9, 31), before: 12, recipe: 'nekopan', msg: 'ハロウィンには、ねこの顔パンを焼いてみませんか。' },
    { id: 'christmas', name: 'クリスマス', date: (y) => new Date(y, 11, 25), before: 24, recipe: 'wreath', msg: 'リースのパンで、テーブルをクリスマスらしく。' }
  ];
  const BDAY_KEY = 'panbiyori.birthdays';
  function loadBdays() { try { return JSON.parse(localStorage.getItem(BDAY_KEY)) || []; } catch (e) { return []; } }
  function saveBdays(l) { try { localStorage.setItem(BDAY_KEY, JSON.stringify(l)); return true; } catch (e) { return false; } }

  const today0 = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d; };
  const dayDiff = (a, b) => Math.round((a - b) / 86400000);
  const md = (d) => `${d.getMonth() + 1}月${d.getDate()}日`;

  // 近い行事（今日から見て、あと何日か）
  function upcomingEvents() {
    const t = today0(), y = t.getFullYear();
    const list = [];
    EVENTS.forEach((e) => {
      [y - 1, y, y + 1].forEach((yy) => {
        const d = e.date(yy); const left = dayDiff(d, t);
        if (left >= -(e.after || 0) && left <= 366) list.push({ ...e, day: d, left, active: left <= e.before });
      });
    });
    loadBdays().forEach((b, i) => {
      [y, y + 1].forEach((yy) => {
        const d = new Date(yy, b.m - 1, b.d); const left = dayDiff(d, t);
        if (left >= 0 && left <= 366) list.push({ id: 'bd' + i, name: `${b.name}のお誕生日`, day: d, left, active: left <= 7, recipe: 'birthday', family: true,
          msg: `${b.name}のお誕生日が近いですね。お祝いのちぎりパンはいかが。` });
      });
    });
    // 同じ行事は、いちばん近い1回だけ
    const seen = new Set();
    return list.sort((a, b) => a.left - b.left).filter((e) => (seen.has(e.id) ? false : (seen.add(e.id), true)));
  }

  /* ---------- アレンジの提案（もとのレシピ＋変えるところ） ---------- */
  const ARRANGES = [
    { id: 'matchamelon', base: 'melonpan', name: '抹茶メロンパン', idea: 'クッキー生地に抹茶を混ぜて、緑色のメロンパンに。', change: 'クッキー生地の薄力粉100gのうち、5gを抹茶にかえます。' },
    { id: 'walnutcampagne', base: 'campagne', name: 'くるみのカンパーニュ', idea: '香ばしいくるみを混ぜこんだ、カリッと楽しいカンパーニュ。', change: 'くるみ40gをフライパンで軽くいり、しっかり冷ましてから、こね終わりに混ぜこみます。' },
    { id: 'raisinloaf', base: 'yamagata', name: 'レーズン山型パン', idea: 'レーズンを巻きこんだ、朝ごはんにうれしい山型パン。', change: 'レーズン60gにお湯をかけてやわらかくし、水けをしっかりふき取って冷ましてから、成形のときに巻きこみます。' },
    { id: 'cheesebagel', base: 'sesamebagel', name: 'チーズベーグル', idea: 'ごまの代わりにチーズを巻きこんだ、もっちりベーグル。', change: 'ごまを入れず、成形でのばした生地に角切りのプロセスチーズ40gをのせて巻きます。' },
    { id: 'chococroissant', base: 'croissant', name: 'チョコクロワッサン', idea: '巻くときにチョコを入れた、おやつのクロワッサン。', change: '三角形の底辺に板チョコをひとかけずつのせてから巻きます。' },
    { id: 'kurianpan', base: 'anpan', name: '栗あんパン', idea: 'あんこに栗の甘露煮をひとつ。秋らしいあんパン。', change: 'あんこで栗の甘露煮を包んでから、パン生地で包みます。' },
    { id: 'hamcheeseroll', base: 'butterroll', name: 'ハムチーズロール', idea: 'バターロールの生地に、ハムとチーズを巻きこみます。', change: 'のばした生地にハム半分とスライスチーズ半分をのせて巻きます。' },
    { id: 'tomatofocaccia', base: 'focaccia', name: 'トマトとオリーブのフォカッチャ', idea: 'ミニトマトとオリーブをのせて、色あざやかに。', change: '指で穴をあけたあと、半分に切ったミニトマトとオリーブを押しこみます。' },
    { id: 'kinakochigiri', base: 'komekochigiri', name: 'きなこのちぎりパン', idea: 'きなこの香ばしさがやさしい、和風のちぎりパン。', change: '粉に、きなこ10gを加えます。生地がかたく感じるときは、牛乳を少しずつ足して調整しましょう。' },
    { id: 'cheesewiener', base: 'wiener', name: 'チーズウインナーロール', idea: 'ウインナーといっしょにチーズを巻いて、とろ〜り。', change: '巻き終わったら、上にピザ用チーズをのせて焼きます。' }
  ];

  /* ---------- 家にある材料 ---------- */
  const PANTRY = [
    { id: 'egg', name: '卵', re: /溶き卵(?!（つや)/ }, { id: 'milk', name: '牛乳', re: /牛乳/ }, { id: 'cheese', name: 'チーズ', re: /チーズ/ },
    { id: 'meat', name: 'ウインナー・ハム・ベーコン', re: /ウインナー|ハム|ベーコン/ }, { id: 'anko', name: 'あんこ', re: /あん/ },
    { id: 'choco', name: 'チョコ・ココア', re: /チョコ|ココア/ }, { id: 'jam', name: 'ジャム', re: /ジャム/ }, { id: 'corn', name: 'コーン', re: /コーン/ },
    { id: 'tuna', name: 'ツナ', re: /ツナ/ }, { id: 'chikuwa', name: 'ちくわ', re: /ちくわ/ }, { id: 'kabocha', name: 'かぼちゃ', re: /かぼちゃ(?!の種)/ },
    { id: 'imo', name: 'さつまいも', re: /さつまいも/ }, { id: 'fruit', name: 'レーズン・ドライフルーツ', re: /レーズン|フルーツ|クランベリー/ },
    { id: 'sesame', name: 'ごま', re: /ごま/ }, { id: 'komeko', name: '米粉', re: /米粉/ }, { id: 'mame', name: '黒豆', re: /黒豆/ },
    { id: 'olive', name: 'オリーブオイル', re: /オリーブオイル/ }, { id: 'ryebread', name: 'ライ麦粉', re: /ライ麦/ }
  ];
  const ingNames = (r) => (r.ingredients || []).filter(Array.isArray).map((x) => x[0]);
  const BASIC = /^(強力粉|薄力粉|砂糖|塩|ドライイースト|水|フランスパン用粉|強力粉（ふる用）)/;
  // 材料の概要（基本の粉・砂糖・塩・イースト・水を除いた主な材料）
  function summary(r) {
    const names = ingNames(r).filter((n) => !BASIC.test(n)).map((n) => n.replace(/（.*?）/g, ''));
    return [...new Set(names)].slice(0, 6).join('・') || '粉・砂糖・塩・イースト・水だけ';
  }

  /* ---------- 提案のもと（将来AIの提案もここに足せる） ---------- */
  function cardFromRecipe(r, kind, extra = {}) {
    return { key: 'r:' + r.id + (extra.tag ? ':' + extra.tag : ''), favId: 'r:' + r.id, kind, recipe: r.id, name: r.name, photo: r.photo, chara: r.chara,
      idea: extra.idea || r.lead, point: extra.point || (r.points && r.points[0]) || '', level: r.level, summary: summary(r), label: extra.label, event: extra.event };
  }
  function cardFromArrange(a) {
    const r = recipeById(a.base);
    return { key: 'a:' + a.id, favId: 'a:' + a.id, kind: 'arrange', recipe: r.id, name: a.name, photo: r.photo, chara: r.chara,
      idea: a.idea, point: `${r.name}のレシピで、${a.change}`, level: r.level, summary: summary(r), label: 'いつものパンのアレンジ', baseName: r.name };
  }
  const KIND_LABEL = { season: '季節のパン', event: '行事のパン', first: 'はじめて挑戦するパン', rare: '珍しいパン', arrange: 'いつものパンのアレンジ', pantry: '家にある材料で' };

  function getCandidates() {
    const m = new Date().getMonth() + 1;
    const ev = upcomingEvents().filter((e) => e.active).map((e) => cardFromRecipe(recipeById(e.recipe), 'event',
      { idea: e.msg, label: e.left === 0 ? `今日は${e.name}` : e.left < 0 ? e.name : `${e.name}まで あと${e.left}日`, tag: e.id, event: e }));
    const season = RECIPES.filter((r) => (SEASON_MONTHS[r.id] || []).includes(m)).map((r) => cardFromRecipe(r, 'season', { label: `${m}月の季節のパン` }));
    const first = RECIPES.filter((r) => r.level === 1).map((r) => cardFromRecipe(r, 'first', { label: 'はじめて挑戦するパン' }));
    const rare = RECIPES.filter((r) => r.cat === 'world').map((r) => cardFromRecipe(r, 'rare', { label: '珍しいパン' }));
    const arrange = ARRANGES.map(cardFromArrange);
    return { ev, season, first, rare, arrange };
  }

  // 「別のパンを提案」用の順番（行事→季節→ほかを日替わりで混ぜる）
  function seededShuffle(list, seed) {
    const a = list.slice(); let s = seed;
    for (let i = a.length - 1; i > 0; i--) { s = (s * 9301 + 49297) % 233280; const j = Math.floor((s / 233280) * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }
  function rotation() {
    const c = getCandidates();
    const t = today0(); const seed = t.getFullYear() * 400 + Math.floor((t - new Date(t.getFullYear(), 0, 0)) / 86400000);
    const rest = seededShuffle([...c.season, ...c.first, ...c.rare, ...c.arrange], seed);
    const seen = new Set();
    return [...c.ev, ...rest].filter((x) => (seen.has(x.key) ? false : (seen.add(x.key), true)));
  }

  /* ---------- 表示 ---------- */
  const state = { idx: 0, tab: 'season', pantry: [] };
  const FAV_KEY = 'panbiyori.favorites';
  const loadFavs = () => { try { return JSON.parse(localStorage.getItem(FAV_KEY)) || []; } catch (e) { return []; } };
  const isFav = (id) => loadFavs().some((f) => f.type === 'suggest' && f.id === id);

  function visual(card, big) {
    const p = card.photo && U().photo(card.photo);
    if (p) return `<img class="${big ? 'sg-main__img' : 'rc-card__img'}" src="${p.file}" alt="${esc(p.alt)}の写真" loading="lazy"><span class="${big ? 'badge badge--top' : 'rc-badge'}">写真</span>`;
    const c = U().charaById(card.chara || 'komugi');
    return `<span class="${big ? 'sg-main__ill' : 'rc-card__ill'}"><img src="${c.img}" alt=""></span><span class="${big ? 'badge badge--top' : 'rc-badge'}">イラスト</span>`;
  }
  function credit(card) {
    const p = card.photo && U().photo(card.photo);
    return p ? `<p class="photo-credit">イメージ写真です。写真：<a href="${esc(p.page)}" target="_blank" rel="noopener noreferrer">${esc(p.author || '撮影者不明')}</a>（${esc(p.license)}）／${esc(p.source || 'Wikimedia Commons')}</p>` : '';
  }
  function smallCard(card) {
    return `<a class="rc-card card" href="#recipe-${card.recipe}"><span class="rc-card__visual">${visual(card)}</span>
      <span class="rc-card__body"><span class="rc-card__cat">${esc(card.label || KIND_LABEL[card.kind])}</span><strong>${esc(card.name)}</strong>
      <span class="rc-card__meta">${U().stars(card.level)}</span></span></a>`;
  }

  function mainCard(card) {
    const fav = isFav(card.favId);
    const meruParty = card.event && card.event.meru;
    return `
      <section class="card sg-main ${meruParty ? 'sg-main--meru' : ''}">
        <div class="sg-main__visual">${visual(card, true)}${meruParty ? U().meru('jump', 'sg-main__meru', 'hop') : U().meru('peek', 'sg-main__meru', 'peek')}</div>
        ${credit(card)}
        <div class="sg-main__body">
          <p class="sg-main__label">${esc(card.label || KIND_LABEL[card.kind])}</p>
          <h2 class="sg-main__name">${esc(card.name)}</h2>
          <p class="sg-main__level">難易度 ${U().stars(card.level)}</p>
          <p class="sg-main__idea">${esc(card.idea)}</p>
          ${card.point ? `<p class="sg-main__point"><strong>${card.kind === 'arrange' ? 'アレンジのしかた' : 'おすすめポイント'}</strong>${esc(card.point)}</p>` : ''}
          <p class="sg-main__ing"><strong>使う材料</strong>${esc(card.summary)}</p>
          <a class="btn btn--main" href="#recipe-${card.recipe}">${U().icon('book', 'icon--sm')}${card.kind === 'arrange' ? `もとのレシピ（${esc(card.baseName)}）を見る` : '詳しいレシピを見る'}</a>
          <div class="sg-main__btns">
            <button type="button" class="btn btn--sub btn--fav ${fav ? 'is-on' : ''}" id="sg-fav" aria-pressed="${fav}">${U().icon('heart', 'icon--sm')}<span>${fav ? '登録済み' : 'お気に入り'}</span></button>
            <button type="button" class="btn btn--sub" id="sg-next">別のパンを提案</button>
          </div>
        </div>
      </section>`;
  }

  function tabBody(c) {
    if (state.tab === 'event') {
      const list = upcomingEvents();
      const bd = loadBdays();
      return `
        <ul class="sg-events">${list.slice(0, 14).map((e) => {
          const r = recipeById(e.recipe);
          return `<li><a class="sg-event card ${e.active ? 'is-near' : ''} ${e.meru ? 'is-meru' : ''}" href="#recipe-${r.id}">
            <span class="sg-event__date">${md(e.day)}<small>${e.left === 0 ? '今日！' : e.left < 0 ? '' : `あと${e.left}日`}</small></span>
            <span class="sg-event__body"><strong>${esc(e.name)}</strong><span>${esc(r.name)}</span></span>
            ${e.meru ? U().meru('happy', 'sg-event__meru') : ''}</a></li>`;
        }).join('')}</ul>
        <section class="card sg-bday">
          <h3>家族の誕生日</h3>
          <p class="rc-mini">登録すると、お誕生日の1週間前から、お祝いのパンを提案します。この端末の中にだけ保存されます。</p>
          ${bd.length ? `<ul class="sg-bday__list">${bd.map((b, i) => `<li><span>${esc(b.name)}</span><span>${b.m}月${b.d}日</span><button type="button" class="linkbtn" data-bdel="${i}">消す</button></li>`).join('')}</ul>` : ''}
          <div class="sg-bday__form">
            <input class="input" id="bd-name" placeholder="名前（例：お父さん）" autocomplete="off">
            <select class="input" id="bd-m" aria-label="月">${Array.from({ length: 12 }, (_, i) => `<option value="${i + 1}">${i + 1}月</option>`).join('')}</select>
            <select class="input" id="bd-d" aria-label="日">${Array.from({ length: 31 }, (_, i) => `<option value="${i + 1}">${i + 1}日</option>`).join('')}</select>
          </div>
          <button type="button" class="btn btn--sub" id="bd-add">＋ 誕生日を登録</button>
        </section>`;
    }
    if (state.tab === 'pantry') {
      const sel = state.pantry;
      const res = sel.length ? RECIPES.map((r) => {
        const names = ingNames(r).join('／');
        const hit = PANTRY.filter((p) => sel.includes(p.id) && p.re.test(names));
        return { r, hit };
      }).filter((x) => x.hit.length).sort((a, b) => b.hit.length - a.hit.length || a.r.level - b.r.level) : [];
      return `
        <section class="greet greet--page sg-bagel">${U().charaImg(U().charaById('bagel'), 'greet__chara')}
          <div class="bubble"><p>家にあるものを押してね（いくつでも）。強力粉・砂糖・塩・ドライイーストは、ある前提で探すよ！</p></div></section>
        <div class="chips sg-pantry">${PANTRY.map((p) => `<button type="button" class="chip ${sel.includes(p.id) ? 'is-on' : ''}" data-pan="${p.id}" aria-pressed="${sel.includes(p.id)}">${esc(p.name)}</button>`).join('')}</div>
        ${!sel.length ? '' : res.length ? `<p class="sg-count">${res.length}個のパンが作れそうです</p><div class="rc-grid">${res.map(({ r, hit }) =>
          smallCard(cardFromRecipe(r, 'pantry', { label: hit.map((h) => h.name).join('・') + 'を使う' }))).join('')}</div>`
          : '<p class="bubble">その組み合わせのレシピは、まだありません。ほかの材料も選んでみてね。</p>'}`;
    }
    const map = { season: c.season, first: c.first, rare: c.rare, arrange: c.arrange };
    const list = map[state.tab] || [];
    if (!list.length) return '<p class="bubble">今の季節にぴったりのパンは、準備中です。</p>';
    if (state.tab === 'arrange') return `<div class="sg-arr">${list.map((a) => `<a class="card sg-arr__item" href="#recipe-${a.recipe}">
      <span class="sg-arr__visual">${visual(a)}</span><span class="sg-arr__body"><small>${esc(a.baseName)}のアレンジ</small><strong>${esc(a.name)}</strong><span>${esc(a.idea)}</span></span></a>`).join('')}</div>`;
    return `<div class="rc-grid">${list.map(smallCard).join('')}</div>`;
  }

  function render() {
    const { app, topBar, charaById, charaImg } = U();
    topBar('今日のパン提案');
    const c = getCandidates();
    const rot = rotation();
    const card = rot[state.idx % rot.length];
    const meruDay = c.ev.find((x) => x.event && x.event.meru && x.event.left === 0);
    const TABS = [['season', '季節'], ['event', '行事'], ['first', 'はじめて'], ['rare', '珍しい'], ['arrange', 'アレンジ'], ['pantry', '家にある材料']];
    app.innerHTML = `
      <section class="greet greet--page">
        ${charaImg(charaById('komugi'), 'greet__chara')}
        <div class="bubble"><p>${meruDay ? '今日はメルちゃんのお誕生日！ おめでとう！' : c.ev.length ? `もうすぐ${esc(c.ev[0].event.name)}ですね。こんなパンはいかが？` : '今日は、こんなパンを焼いてみませんか？'}</p></div>
      </section>
      ${mainCard(card)}
      <h3 class="section-title section-title--plain">ほかの提案をさがす</h3>
      <div class="chips sg-tabs" role="tablist">${TABS.map(([id, n]) => `<button type="button" class="chip ${state.tab === id ? 'is-on' : ''}" data-tab="${id}" role="tab" aria-selected="${state.tab === id}">${n}</button>`).join('')}</div>
      <div id="sg-tab">${tabBody(c)}</div>
      <p class="rc-note">提案は、このアプリに入っているレシピから、こむぎ先生が選んでいます。</p>`;

    document.getElementById('sg-next').addEventListener('click', () => { state.idx++; render(); document.querySelector('.sg-main').scrollIntoView({ block: 'start', behavior: 'smooth' }); });
    document.getElementById('sg-fav').addEventListener('click', () => {
      let list = loadFavs();
      const on = isFav(card.favId);
      if (on) list = list.filter((f) => !(f.type === 'suggest' && f.id === card.favId));
      else list.unshift({ type: 'suggest', id: card.favId, title: card.name, savedAt: new Date().toISOString() });
      try { localStorage.setItem(FAV_KEY, JSON.stringify(list)); U().alertBox(on ? 'お気に入りから外しました。' : 'お気に入りに登録しました！', on ? '' : 'happy'); }
      catch (e) { U().alertBox('この端末では、お気に入りを保存できませんでした。'); }
      const y = window.scrollY; render(); window.scrollTo(0, y);
    });
    app.querySelectorAll('[data-tab]').forEach((b) => b.addEventListener('click', () => { state.tab = b.dataset.tab; const y = window.scrollY; render(); window.scrollTo(0, y); }));
    app.querySelectorAll('[data-pan]').forEach((b) => b.addEventListener('click', () => {
      const id = b.dataset.pan; state.pantry = state.pantry.includes(id) ? state.pantry.filter((x) => x !== id) : [...state.pantry, id];
      const y = window.scrollY; render(); window.scrollTo(0, y);
    }));
    const add = document.getElementById('bd-add');
    if (add) add.addEventListener('click', () => {
      const name = document.getElementById('bd-name').value.trim();
      if (!name) { U().alertBox('名前を入れてくださいね。'); return; }
      const l = loadBdays(); l.push({ name, m: Number(document.getElementById('bd-m').value), d: Number(document.getElementById('bd-d').value) });
      if (saveBdays(l)) U().alertBox('誕生日を登録しました！', 'happy');
      const y = window.scrollY; render(); window.scrollTo(0, y);
    });
    app.querySelectorAll('[data-bdel]').forEach((b) => b.addEventListener('click', async () => {
      const l = loadBdays(); const x = l[Number(b.dataset.bdel)];
      if (!(await PanRecords.confirmBox(`「${x.name}」の誕生日を消しますか？`, '消す', true))) return;
      l.splice(Number(b.dataset.bdel), 1); saveBdays(l);
      const y = window.scrollY; render(); window.scrollTo(0, y);
    }));
  }

  // お気に入り画面で使う（提案の名前とリンク）
  function lookup(favId) {
    const [t, id] = favId.split(':');
    if (t === 'a') { const a = ARRANGES.find((x) => x.id === id); return a && cardFromArrange(a); }
    const r = recipeById(id); return r && cardFromRecipe(r, 'season');
  }

  return { render, lookup, upcomingEvents };
})();
