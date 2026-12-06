/* =========================================================
   パン日和：画面の切り替えと表示
   URLの「#〇〇」の部分で、どの画面を出すかを決めています。
   ========================================================= */
(function () {
  'use strict';

  const app = document.getElementById('app');

  /* ---------- 小さな道具 ---------- */
  const charaById = (id) => CHARACTERS.find((c) => c.id === id);

  // 文字をHTMLとして安全に表示するための変換
  const esc = (s) => String(s).replace(/[&<>"']/g, (m) => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));

  // メニュー用のアイコン（線で描いたシンプルな絵）
  const ICONS = {
    book: '<path d="M4 6c3-1.5 6-1.5 8 .5 2-2 5-2 8-.5v12c-3-1.5-6-1.5-8 .5-2-2-5-2-8-.5z"/><path d="M12 6.5v12"/>',
    globe: '<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5c2.6 2.6 3.6 5.5 3.6 8.5s-1 5.9-3.6 8.5c-2.6-2.6-3.6-5.5-3.6-8.5s1-5.9 3.6-8.5z"/>',
    bulb: '<path d="M9 17.5h6M10 20.5h4"/><path d="M12 3.5a6 6 0 0 0-3.6 10.8c.7.6 1.1 1.4 1.1 2.2h5c0-.8.4-1.6 1.1-2.2A6 6 0 0 0 12 3.5z"/>',
    camera: '<rect x="3" y="7" width="18" height="13" rx="3"/><path d="M8.5 7l1.5-2.5h4L15.5 7"/><circle cx="12" cy="13.5" r="3.5"/>',
    calendar: '<rect x="3.5" y="5" width="17" height="15.5" rx="3"/><path d="M3.5 10h17M8 3v4M16 3v4"/><path d="M8 14h.01M12 14h.01M16 14h.01M8 17h.01M12 17h.01"/>',
    heart: '<path d="M12 20s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.3a4.3 4.3 0 0 1 7.5 2.5C19.5 15.4 12 20 12 20z"/>',
    home: '<path d="M4 11.5L12 5l8 6.5"/><path d="M6.5 10v9.5h11V10"/>',
    back: '<path d="M14.5 5.5L8 12l6.5 6.5"/>',
    star: '<path d="M12 4l2.4 5 5.4.6-4 3.7 1.1 5.3L12 16l-4.9 2.6 1.1-5.3-4-3.7 5.4-.6z"/>'
  };
  const icon = (name, cls = '') =>
    `<svg class="icon ${cls}" viewBox="0 0 24 24" aria-hidden="true">${ICONS[name]}</svg>`;

  // キャラクター画像（丸枠キャラにも対応）
  const charaImg = (c, cls = '') =>
    `<img class="chara ${c.round ? 'chara--round' : ''} ${cls}" src="${c.img}" alt="${esc(c.name)}" loading="lazy" decoding="async">`;

  // 難易度を★で表示
  const stars = (n) =>
    `<span class="stars" aria-label="難易度 ${n} / 3">${[1, 2, 3].map((i) =>
      `<span class="${i <= n ? 'on' : ''}">★</span>`).join('')}</span>`;

  // 時間帯に合わせたあいさつ
  function greeting() {
    const h = new Date().getHours();
    if (h >= 5 && h < 11) return { hello: 'おはようございます', msg: '今日はどんなパンを焼きましょうか？' };
    if (h >= 11 && h < 17) return { hello: 'こんにちは', msg: 'パン作りにぴったりの、いい日和ですね。' };
    return { hello: 'こんばんは', msg: '明日焼くパンを、ゆっくり考えてみませんか？' };
  }

  // 日替わり：1年の何日目かで、おすすめを順番に入れ替える
  function todaysPick() {
    const now = new Date();
    const start = new Date(now.getFullYear(), 0, 0);
    const day = Math.floor((now - start) / 86400000);
    return DAILY_PICKS[day % DAILY_PICKS.length];
  }

  // 今日の日付（例：12月6日（日））
  function todayLabel() {
    const d = new Date();
    const w = '日月火水木金土'[d.getDay()];
    return `${d.getMonth() + 1}月${d.getDate()}日（${w}）`;
  }

  /* ---------- こむぎ先生のパン読みもの：データ ---------- */
  // 記事一覧は GitHub の自動処理が data/columns.json に保存します。
  // 読み込めないときは、前回読み込んだ内容（端末に保存したもの）を使います。
  const COLUMNS_CACHE = 'panbiyori.columns';
  const FAV_KEY = 'panbiyori.favorites';
  let columns = { updatedAt: null, items: [] };
  let columnsState = 'loading';   // loading / ok / offline

  try { const c = JSON.parse(localStorage.getItem(COLUMNS_CACHE)); if (c && c.items) columns = c; } catch (e) { /* 使えないときは空のまま */ }

  async function loadColumns() {
    try {
      const res = await fetch('data/columns.json', { cache: 'no-cache' });
      if (!res.ok) throw new Error(res.status);
      const data = await res.json();
      columns = data;
      columnsState = 'ok';
      try { localStorage.setItem(COLUMNS_CACHE, JSON.stringify(data)); } catch (e) { /* 保存できなくても表示は続ける */ }
    } catch (e) {
      columnsState = 'offline';
    }
    const page = location.hash.replace(/^#\/?/, '').split(/[-/]/)[0];
    if (!page || page === 'home' || page === 'columns' || page === 'column') route(true);
  }

  // 表示してよい取得元の記事だけ
  const shownColumns = () => (columns.items || []).filter((it) => it.approved);
  const catOf = (it) => COLUMN_CATEGORIES[it.category] || COLUMN_CATEGORIES.other;

  function fmtDate(iso, withTime) {
    if (!iso) return '';
    const d = new Date(iso);
    if (isNaN(d)) return '';
    let t = `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日`;
    if (withTime) t += ` ${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`;
    return t;
  }

  // お気に入り（文字だけの小さなデータなので、端末の簡易保存場所に保存）
  function loadFavs() { try { return JSON.parse(localStorage.getItem(FAV_KEY)) || []; } catch (e) { return []; } }
  function saveFavs(list) { try { localStorage.setItem(FAV_KEY, JSON.stringify(list)); return true; } catch (e) { return false; } }
  const isFav = (type, id) => loadFavs().some((f) => f.type === type && f.id === id);

  function columnCard(it) {
    const cat = catOf(it);
    return `
      <a class="col-card" href="#column-${esc(it.id)}">
        <img class="col-card__icon" src="img/icons/${cat.icon}.png" alt="" loading="lazy" decoding="async">
        <span class="col-card__body">
          <span class="col-card__cat">${esc(cat.name)}</span>
          <span class="col-card__title">${esc(it.title)}</span>
          <span class="col-card__meta">${esc(it.sourceName)}${it.date ? '・' + fmtDate(it.date) : ''}${it.minutes ? `・約${it.minutes}分で読めます` : ''}</span>
        </span>
      </a>`;
  }

  function updatedLine() {
    const t = columns.updatedAt ? `最終更新：${fmtDate(columns.updatedAt, true)}` : 'まだ更新されていません';
    const off = columnsState === 'offline' ? '（通信できないため、前回の内容を表示しています）' : '';
    return `<p class="col-updated">${t}${off}</p>`;
  }

  function columnsEmpty() {
    return `
      <div class="col-empty">
        ${charaImg(charaById('komugi'), 'col-empty__chara')}
        <p class="bubble bubble--small">新しい読みものを準備しています。2日ごとに届くので、楽しみに待っていてくださいね。</p>
      </div>`;
  }

  /* ---------- 画面：ホーム ---------- */
  function renderHome() {
    const g = greeting();
    const pick = todaysPick();
    const pc = charaById(pick.chara);
    const komugi = charaById('komugi');

    app.innerHTML = `
      <header class="hero">
        <img class="hero__logo" src="img/brand/header.png" alt="パン日和（ぱんびより）作る・知る・記録する パン作りがもっと楽しくなるアプリ">
      </header>

      <section class="greet" aria-label="こむぎ先生のあいさつ">
        ${charaImg(komugi, 'greet__chara')}
        <div class="bubble">
          <p class="bubble__date">${todayLabel()}</p>
          <p class="bubble__hello">${g.hello}</p>
          <p>${g.msg}</p>
        </div>
      </section>

      <section class="card pick" aria-labelledby="pick-title">
        <h2 id="pick-title" class="section-title">${icon('star', 'icon--sm')}今日のおすすめ</h2>
        <div class="pick__visual">
          ${charaImg(pc, 'pick__chara')}
          <span class="badge badge--illust">イラスト</span>
        </div>
        <div class="pick__body">
          <h3 class="pick__name">${esc(pick.name)}</h3>
          <p class="pick__level">難易度 ${stars(pick.level)}</p>
          <p>${esc(pick.text)}</p>
          <p class="pick__point"><strong>おすすめポイント</strong>${esc(pick.point)}</p>
          <a class="btn btn--main" href="#recipes">${icon('book', 'icon--sm')}レシピを見る</a>
        </div>
      </section>

      <section class="card cols" aria-labelledby="cols-title">
        <h2 id="cols-title" class="section-title">${icon('book', 'icon--sm')}こむぎ先生のパン読みもの</h2>
        <div class="cols__body">
          ${shownColumns().length
            ? shownColumns().slice(0, 3).map(columnCard).join('')
            : columnsEmpty()}
          ${updatedLine()}
          <a class="btn btn--sub" href="#columns">読みものをもっと見る</a>
        </div>
      </section>

      <nav aria-label="メインメニュー">
        <h2 class="section-title section-title--plain">メニュー</h2>
        <ul class="menu">
          ${MENUS.map((m) => `
            <li>
              <a class="menu__card" href="${m.route}" style="--tint:${m.color}">
                <img class="menu__icon" src="img/icons/${m.icon}.png" alt="" decoding="async">
                <span class="menu__title">${m.title}</span>
                <span class="menu__sub">${m.sub}</span>
              </a>
            </li>`).join('')}
        </ul>
      </nav>

      <section class="friends" aria-labelledby="friends-title">
        <h2 id="friends-title" class="section-title section-title--plain">アプリの仲間たち</h2>
        <div class="friends__row">
          ${CHARACTERS.map((c) => `
            <a class="friends__item" href="#friends-${c.id}">
              ${charaImg(c, 'friends__img')}
              <span>${esc(c.name)}</span>
            </a>`).join('')}
        </div>
        <a class="btn btn--sub" href="#friends">仲間たちを紹介する</a>
      </section>

      <footer class="foot">
        <p>パン日和（ぱんびより）</p>
        <p class="foot__note">イラストはアプリのキャラクターです。実物のパンの写真には「写真」と表示します。</p>
      </footer>
    `;
  }

  /* ---------- 画面の上の帰るバー ---------- */
  function topBar(title) {
    return `
      <header class="topbar">
        <a class="topbar__back" href="#home" aria-label="ホームへ戻る">${icon('back')}<span>ホーム</span></a>
        <h1 class="topbar__title">${esc(title)}</h1>
        <span class="topbar__space"></span>
      </header>`;
  }

  /* ---------- 画面：仲間たち ---------- */
  function renderFriends(focusId) {
    app.innerHTML = `
      ${topBar('アプリの仲間たち')}
      <ul class="friend-list">
        ${CHARACTERS.map((c) => `
          <li id="f-${c.id}" class="card friend ${c.id === focusId ? 'is-focus' : ''}">
            ${charaImg(c, 'friend__img')}
            <div>
              <h2 class="friend__name">${esc(c.name)}${c.main ? '<span class="tag">メイン</span>' : ''}</h2>
              <p class="friend__role">${esc(c.role)}</p>
              <p class="bubble bubble--small">${esc(c.talk)}</p>
            </div>
          </li>`).join('')}
      </ul>`;
    if (focusId) {
      const el = document.getElementById('f-' + focusId);
      if (el) el.scrollIntoView({ block: 'center' });
    }
  }

  /* ---------- 画面：パン読みもの 一覧 ---------- */
  function renderColumns() {
    const list = shownColumns();
    app.innerHTML = `
      ${topBar('こむぎ先生のパン読みもの')}
      <section class="greet greet--page">
        ${charaImg(charaById('komugi'), 'greet__chara')}
        <div class="bubble">
          <p>パンにまつわる読みものを、2日ごとに集めています。気になる記事は、掲載元のサイトで読めますよ。</p>
        </div>
      </section>
      ${updatedLine()}
      <div class="col-list">
        ${list.length ? list.map(columnCard).join('') : columnsEmpty()}
      </div>
      <p class="col-note">記事の文章や写真は、それぞれの掲載元のものです。このアプリでは本文を転載せず、タイトルと掲載元・リンクだけを紹介しています。</p>`;
  }

  /* ---------- 画面：パン読みもの 詳細 ---------- */
  function renderColumn(id) {
    const it = shownColumns().find((c) => c.id === id);
    if (!it) {
      app.innerHTML = `${topBar('パン読みもの')}
        <section class="coming card">${columnsEmpty()}
          <a class="btn btn--main" href="#columns">読みもの一覧へ</a></section>`;
      return;
    }
    const cat = catOf(it);
    const fav = isFav('column', it.id);
    app.innerHTML = `
      ${topBar('パン読みもの')}
      <article class="col-detail">
        <div class="col-detail__visual card">
          <img class="col-detail__icon" src="img/icons/${cat.icon}.png" alt="${esc(cat.name)}のイラスト">
          <span class="badge badge--illust">イラスト</span>
        </div>
        <p class="col-card__cat">${esc(cat.name)}</p>
        <h2 class="col-detail__title">${esc(it.title)}</h2>
        <dl class="col-detail__meta">
          <div><dt>掲載元</dt><dd>${esc(it.sourceName)}</dd></div>
          ${it.date ? `<div><dt>公開日</dt><dd>${fmtDate(it.date)}</dd></div>` : ''}
          ${it.minutes ? `<div><dt>読む時間</dt><dd>約${it.minutes}分</dd></div>` : ''}
        </dl>

        <section class="greet">
          ${charaImg(charaById('komugi'), 'greet__chara')}
          <div class="bubble"><p>${esc(cat.intro)}</p></div>
        </section>

        <section class="card col-tip">
          <h3>${icon('star', 'icon--sm')}こむぎ先生のワンポイント</h3>
          <p>${esc(cat.tip)}</p>
          <p class="col-tip__note">※記事の内容ではなく、パン作りのヒントです。</p>
        </section>

        <a class="btn btn--main" href="${esc(it.url)}" target="_blank" rel="noopener noreferrer">元の記事を読む（${esc(it.sourceName)}）</a>
        <button type="button" class="btn btn--sub btn--fav ${fav ? 'is-on' : ''}" id="fav-btn" aria-pressed="${fav}">
          ${icon('heart', 'icon--sm')}<span>${fav ? 'お気に入りに登録済み' : 'お気に入りに登録'}</span>
        </button>
        <p class="col-note">元の記事は掲載元のサイトで開きます。記事の文章・写真の権利は掲載元にあります。</p>
      </article>`;

    document.getElementById('fav-btn').addEventListener('click', () => {
      let list = loadFavs();
      if (isFav('column', it.id)) list = list.filter((f) => !(f.type === 'column' && f.id === it.id));
      else list.unshift({ type: 'column', id: it.id, title: it.title, url: it.url, sourceName: it.sourceName, savedAt: new Date().toISOString() });
      if (!saveFavs(list)) alertBox('この端末では、お気に入りを保存できませんでした。');
      renderColumn(id);
    });
  }

  function alertBox(msg) {
    const el = document.createElement('div');
    el.className = 'toast';
    el.textContent = msg;
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 3500);
  }

  /* ---------- 画面：まだ作っていない機能（準備中） ---------- */
  const COMING = {
    recipes:   { chara: 'shokupan',  stage: 4, text: '食パン・菓子パン・ベーグルなどのレシピを、写真とイラストで見られるようにします。分量を個数に合わせて変えることもできます。' },
    world:     { chara: 'melonpan',  stage: 4, text: '世界のめずらしいパンを、写真・国旗・地図といっしょに紹介します。国別・種類別に探せます。' },
    suggest:   { chara: 'komugi',    stage: 5, text: '季節のパンや、はじめて挑戦するパンなど、こむぎ先生が新しいパンを提案します。' },
    records:   { chara: 'koneko',    stage: 2, text: '作ったパンを写真とコメントで記録できます。写真と名前だけでも保存できます。' },
    calendar:  { chara: 'campagne',  stage: 6, text: 'パンを作った日をカレンダーでふり返れます。作った日にはパンの写真が表示されます。' },
    favorites: { chara: 'croissant', stage: 4, text: 'お気に入りに登録したレシピや世界のパンを、ここにまとめて表示します。' }
  };

  function renderComing(id) {
    const menu = MENUS.find((m) => m.id === id);
    const info = COMING[id];
    const c = charaById(info.chara);
    app.innerHTML = `
      ${topBar(menu.title)}
      <section class="coming card">
        ${charaImg(c, 'coming__chara')}
        <p class="bubble">${esc(info.text)}</p>
        <p class="coming__note">この画面は<strong>第${info.stage}段階</strong>で作ります。もう少しお待ちくださいね。</p>
        <a class="btn btn--main" href="#home">${icon('home', 'icon--sm')}ホームへ戻る</a>
      </section>`;
  }

  /* ---------- 画面の切り替え（ルーター） ---------- */
  function route(keepScroll) {
    const hash = location.hash.replace(/^#\/?/, '');
    const [page, param] = hash.split(/[-/]/);
    if (!page || page === 'home') renderHome();
    else if (page === 'friends') renderFriends(param);
    else if (page === 'columns') renderColumns();
    else if (page === 'column') renderColumn(param);
    else if (COMING[page]) renderComing(page);
    else renderHome();
    if (keepScroll !== true && (page !== 'friends' || !param)) window.scrollTo(0, 0);
  }

  window.addEventListener('hashchange', () => route());
  route();
  loadColumns();
})();
