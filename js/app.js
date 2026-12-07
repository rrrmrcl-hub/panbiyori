/* =========================================================
   パン日和：画面の切り替えと表示
   URLの「#〇〇」の部分で、どの画面を出すかを決めています。
   ========================================================= */
(function () {
  'use strict';

  const app = document.getElementById('app');
  const head = document.getElementById('apphead');
  let headTitle = null;   // null のときはホーム（大きいヘッダー）

  /* ---------- 小さな道具 ---------- */
  const charaById = (id) => CHARACTERS.find((c) => c.id === id);

  // 文字をHTMLとして安全に表示するための変換
  const esc = (s) => String(s).replace(/[&<>"']/g, (m) => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));

  // メニュー用のアイコン（線で描いたシンプルな絵）
  const ICONS = {
    download: '<path d="M12 4v11M7 10l5 5 5-5"/><path d="M5 19h14"/>',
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

  // メルちゃん（pose：img/meru/meru_〇〇.png、anim：動き方）
  const meru = (pose, cls = '', anim = '') =>
    `<img class="meru ${anim ? 'meru--' + anim : ''} ${cls}" src="img/meru/meru_${pose}.png" alt="メルちゃん（${esc(MERU_POSES[pose] || '')}）" decoding="async">`;

  // 読みもの用の写真（ウィキメディア・コモンズ。撮影者とライセンスは data/photo-credits.json）
  let photoCredits = {};
  fetch('data/photo-credits.json', { cache: 'no-cache' })
    .then((r) => (r.ok ? r.json() : {}))
    .then((d) => { photoCredits = d || {}; const pg = location.hash.replace(/^#\/?/, '').split(/[-/]/)[0]; if (!pg || pg === 'home' || pg.startsWith('column') || ['recipes', 'recipe', 'world', 'bread', 'favorites', 'suggest', 'calendar', 'backup', 'news', 'diet'].includes(pg)) route(true); })
    .catch(() => {});

  // 図鑑に毎週足すもの（data/zukan-more.json）を ZUKAN に加える
  fetch('data/zukan-more.json', { cache: 'no-cache' })
    .then((r) => (r.ok ? r.json() : { items: [] }))
    .then((d) => {
      (d.items || []).forEach((it) => { if (!ZUKAN.some((b) => b.id === it.id)) ZUKAN.push(it); });
      window.ZUKAN_MORE = d;
      const pg = location.hash.replace(/^#\/?/, '').split(/[-/]/)[0];
      if (['world', 'bread', 'favorites', 'recipe', 'news'].includes(pg) || !pg || pg === 'home') route(true);
    })
    .catch(() => {});

  // 名札付きのキャラ（イラストの名札があればそれを、なければアプリで名札を描く）
  const charaTagged = (c, cls = '') => c.tagImg
    ? `<img class="chara chara--tag ${cls}" src="${c.tagImg}" alt="${esc(c.name)}" loading="lazy" decoding="async">`
    : `<span class="chara-tagged ${cls}">${charaImg(c, 'chara-tagged__img')}<span class="nametag" style="--tag:${c.tagColor || '#FBEFC9'}">${esc(c.name)}</span></span>`;

  // 難易度を★で表示
  // 難易度（★だと評価に見えるので、ことばのラベルで表示：依頼者の希望）
  const LEVELS = { 1: 'やさしい', 2: 'ふつう', 3: 'じっくり' };
  const stars = (n) => `<span class="lv lv--${n}" aria-label="難易度 ${LEVELS[n] || ''}">${LEVELS[n] || ''}</span>`;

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

  // 世界のパンのことば：1年の何日目かで日替わり
  let sayingOffset = 0;
  function sayingIndex() {
    const now = new Date();
    const day = Math.floor((now - new Date(now.getFullYear(), 0, 0)) / 86400000);
    return (day + sayingOffset) % BREAD_SAYINGS.length;
  }
  function sayingHTML(i) {
    const q = BREAD_SAYINGS[i];
    return `
      <p class="saying__label">世界のパンのことば<span class="saying__country">${esc(q.country)}</span></p>
      <p class="saying__ja">「${esc(q.ja)}」</p>
      <p class="saying__orig" lang="${q.lang ? q.lang : q.country === 'ロシア' ? 'ru' : q.country === 'フランス' ? 'fr' : q.country === 'スペイン' ? 'es' : q.country === 'イタリア' ? 'it' : 'en'}">${esc(q.orig)}</p>
      <p class="saying__mean">${esc(q.mean)}</p>`;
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
        ${photoCredits[it.category] || photoCredits.other
          ? `<img class="col-card__photo" src="${(photoCredits[it.category] || photoCredits.other).file}" alt="" loading="lazy" decoding="async">`
          : `<img class="col-card__icon" src="img/icons/${cat.icon}.png" alt="" loading="lazy" decoding="async">`}
        <span class="col-card__body">
          <span class="col-card__cat">${esc(cat.name)}</span>
          <span class="col-card__title">${esc(it.title)}</span>
          <span class="col-card__meta">${esc(it.sourceName)}</span>
          <span class="col-card__meta">${it.date ? '公開 ' + fmtDate(it.date) : ''}${it.minutes ? `・約${it.minutes}分で読めます` : ''}</span>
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
        ${columnsState === 'loading' && !(columns.items || []).length
          ? `${meru('run', 'col-empty__meru', 'trot')}<p class="bubble bubble--small">読みものを取りに行っています…</p>`
          : `${meru('sleep', 'col-empty__meru', 'sleep')}<p class="bubble bubble--small">新しい読みものを準備しています。2日ごとに届くので、メルちゃんとお昼寝しながら待っていてくださいね。</p>`}
      </div>`;
  }

  /* ---------- 画面：ホーム ---------- */
  function renderHome() {
    const g = greeting();
    const pick = todaysPick();
    const pc = charaById(pick.chara);
    const pickPhoto = pick.photo && photoCredits[pick.photo];
    const komugi = charaById('komugi');

    const pickHref = pick.recipe ? '#recipe-' + pick.recipe : '#recipes';
    app.innerHTML = `
      <section class="hello" aria-label="あいさつ">
        ${charaImg(komugi, 'hello__chara')}
        <div><p class="hello__date">${todayLabel()}</p><p class="hello__text">${g.hello}</p></div>
      </section>

      <div id="bk-remind"></div>

      <div id="news-home"></div>

      <a class="rec-cta" href="#recnew">
        <img class="rec-cta__icon" src="img/icons/camera.png" alt="">
        <span><strong>パンを焼いたら記録する</strong><small>写真を1枚とるだけでOK</small></span>
        ${meru('bread', 'rec-cta__meru')}
      </a>

      <section class="card pick2" aria-labelledby="pick-title">
        <a class="pick2__link" href="${pickHref}">
          <span class="pick2__visual">${pickPhoto
            ? `<img src="${pickPhoto.file}" alt="${esc(pickPhoto.alt)}の写真"><span class="rc-badge">写真</span>`
            : `${charaImg(pc, 'pick2__chara')}<span class="rc-badge">イラスト</span>`}</span>
          <span class="pick2__body">
            <span class="pick2__label" id="pick-title">今日のおすすめ</span>
            <strong class="pick2__name">${esc(pick.name)}</strong>
            <span class="pick2__text">${esc(pick.text)}</span>
            <span class="pick2__meta">${stars(pick.level)}<span>レシピを見る ›</span></span>
          </span>
        </a>
        ${pickPhoto ? `<p class="photo-credit">写真：<a href="${esc(pickPhoto.page)}" target="_blank" rel="noopener noreferrer">${esc(pickPhoto.author)}</a>（${esc(pickPhoto.license)}）／${esc(pickPhoto.source)}</p>` : ''}
      </section>

      <div class="meru-lane" aria-label="メルちゃん">
        <p class="meru-lane__say" id="meru-say" aria-live="polite"></p>
        <button type="button" class="meru-lane__runner is-run" id="meru-runner" aria-label="メルちゃんをなでる">
          ${meru('run', 'meru-lane__img')}
        </button>
      </div>

      <nav aria-label="メインメニュー">
        <h2 class="section-title section-title--plain menu-head2">メニュー<span class="menu-head2__paws"><svg class="menu-head2__paw" viewBox="0 0 20 20" aria-hidden="true"><ellipse cx="10" cy="13" rx="5" ry="4"/><circle cx="4" cy="7" r="2.2"/><circle cx="8" cy="4" r="2.2"/><circle cx="12" cy="4" r="2.2"/><circle cx="16" cy="7" r="2.2"/></svg><svg class="menu-head2__paw" viewBox="0 0 20 20" aria-hidden="true"><ellipse cx="10" cy="13" rx="5" ry="4"/><circle cx="4" cy="7" r="2.2"/><circle cx="8" cy="4" r="2.2"/><circle cx="12" cy="4" r="2.2"/><circle cx="16" cy="7" r="2.2"/></svg></span>${meru('jump', 'menu-head2__meru')}</h2>
        <ul class="menu menu--tiles">
          ${MENUS.concat([{ id: 'columns', title: 'パン読みもの', sub: 'こむぎ先生のお話', icon: 'note', color: '#F3EEE6', route: '#columns' }]).map((m) => `
            <li>
              <a class="menu__card" href="${m.route}" style="--tint:${m.color}">
                <img class="menu__icon" src="img/icons/${m.icon}.png" alt="" decoding="async">
                <span><span class="menu__title">${m.title}</span><span class="menu__sub">${m.sub}</span></span>
              </a>
            </li>`).join('')}
        </ul>
      </nav>

      <section class="greet" aria-label="世界のパンのことば">
        ${charaTagged(komugi, 'greet__chara')}
        <div class="bubble saying" id="saying" aria-live="polite">
          ${sayingHTML(sayingIndex())}
          <button type="button" class="saying__next" id="saying-next">ほかのことば ›</button>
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

      <section class="friends" aria-labelledby="friends-title">
        <h2 id="friends-title" class="section-title section-title--plain">アプリの仲間たち</h2>
        <div class="friends__row">
          ${CHARACTERS.map((c) => `
            <a class="friends__item" href="#friends-${c.id}" aria-label="${esc(c.name)}">
              ${charaTagged(c, 'friends__tagged')}
            </a>`).join('')}
        </div>
        <a class="btn btn--sub" href="#friends">仲間たちを紹介する</a>
      </section>

      <a class="foot-backup card" href="#backup">${icon('download', 'icon--sm')}<span><strong>データの控え（バックアップ）</strong><small>記録や写真を守るために、ときどき控えを取りましょう</small></span></a>
      <footer class="foot">
        <p>パン日和（ぱんびより）</p>
        <p class="foot__note">イラストはアプリのキャラクターです。実物のパンの写真には「写真」、記事とは別のイメージ写真には「イメージ写真」と表示します。</p>
      </footer>
    `;
    setupMeruLane();
    PanCalendar.mountReminder(document.getElementById('bk-remind'));
    PanNews.mountHome(document.getElementById('news-home'));
    document.getElementById('saying-next').addEventListener('click', () => {
      sayingOffset++;
      const box = document.getElementById('saying');
      box.querySelectorAll('.saying__label, .saying__ja, .saying__orig, .saying__mean').forEach((el) => el.remove());
      box.insertAdjacentHTML('afterbegin', sayingHTML(sayingIndex()));
    });
  }

  /* ---------- 固定ヘッダー ----------
     ホームでは大きく、それ以外の画面では小さくして、帰るボタンと画面名を並べる */
  function topBar(title) { headTitle = title; return ''; }

  function renderHead() {
    if (headTitle === null) {
      head.className = 'apphead';
      head.innerHTML = `<img class="apphead__img" src="img/brand/header.png" alt="パン日和（ぱんびより）">`;
    } else {
      head.className = 'apphead apphead--small';
      head.innerHTML = `
        <a class="apphead__logo" href="#home"><img class="apphead__img" src="img/brand/header.png" alt="パン日和（ぱんびより）"></a>
        <div class="apphead__bar">
          <a class="apphead__back" href="#home" aria-label="ホームへ戻る">${icon('back')}<span>ホーム</span></a>
          <h1 class="apphead__title">${esc(headTitle)}</h1>
          <span></span>
        </div>`;
    }
  }

  /* ---------- メルちゃん：ホームで駆けてくる ---------- */
  function setupMeruLane() {
    const btn = document.getElementById('meru-runner');
    const say = document.getElementById('meru-say');
    if (!btn) return;
    const img = btn.querySelector('img');
    const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const sit = () => { img.src = 'img/meru/meru_sit.png'; img.alt = 'メルちゃん（にっこりおすわり）'; btn.className = 'meru-lane__runner is-sit'; };
    if (reduce) sit(); else btn.addEventListener('animationend', (e) => { if (e.animationName === 'meru-run-in') sit(); }, { once: false });
    let n = 0;
    btn.addEventListener('click', () => {
      const poses = ['jump', 'happy', 'wink', 'play', 'surprise', 'basket', 'toast', 'chef', 'mix', 'bread'];
      const pose = poses[n % poses.length];
      img.src = `img/meru/meru_${pose}.png`;
      img.alt = `メルちゃん（${MERU_POSES[pose]}）`;
      btn.className = 'meru-lane__runner';
      void btn.offsetWidth;               // 動きをもう一度始めるため
      btn.className = 'meru-lane__runner is-hop';
      say.textContent = MERU_SAYS[n % MERU_SAYS.length];
      say.classList.add('is-show');
      n++;
      // 文字が2行に折れるときは足あとをしまって1行に収める
      requestAnimationFrame(() => { if (h.offsetHeight > 60) h.classList.add('head-deco--tight'); });
    });
  }

  /* ---------- 画面：仲間たち ---------- */
  function renderFriends(focusId) {
    app.innerHTML = `
      ${topBar('アプリの仲間たち')}
      <ul class="friend-list">
        ${CHARACTERS.map((c) => `
          <li id="f-${c.id}" class="card friend ${c.id === focusId ? 'is-focus' : ''}">
            ${charaTagged(c, 'friend__img')}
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
      <p class="col-note">記事の文章や写真は、それぞれの掲載元のものです。このアプリでは本文を転載せず、タイトルと掲載元・リンクだけを紹介しています。一覧の写真は、記事の種類ごとのイメージ写真です。</p>
      <div class="meru-corner">${meru('mix', 'meru-corner__img', 'wiggle')}<span>メルちゃん、ボウルで何してるの…？</span></div>`;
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
    const photo = photoCredits[it.category] || photoCredits.other;
    const fav = isFav('column', it.id);
    app.innerHTML = `
      ${topBar('パン読みもの')}
      <article class="col-detail">
        ${photo
          ? `<figure class="col-photo card">
               <img class="col-photo__img" src="${photo.file}" alt="${esc(photo.alt)}（イメージ写真）">
               <span class="badge">イメージ写真</span>
               <figcaption>記事の写真ではありません。写真：<a href="${esc(photo.page)}" target="_blank" rel="noopener noreferrer">${esc(photo.author)}</a>（${esc(photo.license)}）／${esc(photo.source)}</figcaption>
             </figure>`
          : `<div class="col-detail__visual card">
               <img class="col-detail__icon" src="img/icons/${cat.icon}.png" alt="${esc(cat.name)}のイラスト">
               <span class="badge badge--illust">イラスト</span>
             </div>`}
        <p class="col-card__cat">${esc(cat.name)}</p>
        <h2 class="col-detail__title">${esc(it.title)}</h2>
        <dl class="col-detail__meta">
          <div><dt>掲載元</dt><dd>${esc(it.sourceName)}</dd></div>
          ${it.date ? `<div><dt>公開日</dt><dd>${fmtDate(it.date)}</dd></div>` : ''}
          ${it.firstSeen ? `<div><dt>アプリに届いた日</dt><dd>${fmtDate(it.firstSeen)}</dd></div>` : ''}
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
      else if (list.some((f) => f.type === 'column' && f.id === it.id)) alertBox('お気に入りに登録しました！', 'happy');
      renderColumn(id);
    });
  }

  function alertBox(msg, meruPose) {
    const el = document.createElement('div');
    el.className = 'toast';
    if (meruPose) el.innerHTML = meru(meruPose, 'toast__meru', 'hop');
    el.appendChild(document.createTextNode(msg));
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 3500);
  }

  /* ---------- 画面：まだ作っていない機能（準備中） ---------- */
  const COMING = {
  };

  function renderComing(id) {
    const menu = MENUS.find((m) => m.id === id);
    const info = COMING[id];
    const c = charaById(info.chara);
    app.innerHTML = `
      ${topBar(menu.title)}
      <section class="coming card">
        ${charaImg(c, 'coming__chara')}
        ${meru(info.meru[0], 'coming__meru', info.meru[1])}
        <p class="bubble">${esc(info.text)}</p>
        <p class="coming__note">この画面は<strong>第${info.stage}段階</strong>で作ります。もう少しお待ちくださいね。</p>
        <a class="btn btn--main" href="#home">${icon('home', 'icon--sm')}ホームへ戻る</a>
      </section>`;
  }

  /* ---------- 画面の切り替え（ルーター） ---------- */
  function route(keepScroll) {
    const hash = location.hash.replace(/^#\/?/, '');
    const [page, param] = hash.split(/[-/]/);
    headTitle = null;
    if (!page || page === 'home') renderHome();
    else if (page === 'friends') renderFriends(param);
    else if (page === 'columns') renderColumns();
    else if (page === 'records') PanRecords.renderList();
    else if (page === 'recnew') PanRecords.renderForm();
    else if (page === 'recedit') PanRecords.renderForm(param);
    else if (page === 'rec') PanRecords.renderDetail(param);
    else if (page === 'collage') PanCollage.render(param);
    else if (page === 'column') renderColumn(param);
    else if (page === 'recipes') PanRecipes.renderList();
    else if (page === 'recipe') PanRecipes.renderDetail(param);
    else if (page === 'myrecipe') PanRecipes.renderDetail(param, true);
    else if (page === 'myrecipenew') PanRecipes.renderForm();
    else if (page === 'myrecipeedit') PanRecipes.renderForm(param);
    else if (page === 'world') PanRecipes.renderZukan();
    else if (page === 'bread') PanRecipes.renderBread(param);
    else if (page === 'favorites') PanRecipes.renderFavorites();
    else if (page === 'suggest') PanSuggest.render();
    else if (page === 'calendar') PanCalendar.render();
    else if (page === 'backup') PanCalendar.renderBackup();
    else if (page === 'news') PanNews.render();
    else if (page === 'diet') PanRecipes.renderDiet();
    else if (COMING[page]) renderComing(page);
    else renderHome();
    if (!page || page === 'home' || !['friends', 'columns', 'column', 'records', 'recnew', 'recedit', 'rec', 'collage', 'recipes', 'recipe', 'myrecipe', 'myrecipenew', 'myrecipeedit', 'world', 'bread', 'favorites', 'suggest', 'calendar', 'backup', 'news', 'diet'].concat(Object.keys(COMING)).includes(page)) headTitle = null;
    renderHead();
    if (keepScroll !== true && (page !== 'friends' || !param)) window.scrollTo(0, 0);
  }

  // 見出しの飾り（足あと＋ポーズのちがうメルちゃん。依頼者の決定：案1）
  // 画面に見出しが出たら、上から順にポーズを変えて付ける（あとから出る見出しにも付ける）
  const PAW = '<svg class="menu-head2__paw" viewBox="0 0 20 20" aria-hidden="true"><ellipse cx="10" cy="13" rx="5" ry="4"/><circle cx="4" cy="7" r="2.2"/><circle cx="8" cy="4" r="2.2"/><circle cx="12" cy="4" r="2.2"/><circle cx="16" cy="7" r="2.2"/></svg>';
  const HEAD_POSES = ['play', 'wink', 'happy', 'tail', 'sit', 'bread', 'lie', 'run'];
  function decorateHeads() {
    const heads = app.querySelectorAll('.section-title:not(.menu-head2):not([data-deco]), .today-box__title:not([data-deco])');
    if (!heads.length) return;
    // 画面ごとに始まりのポーズをずらす（どの画面も同じ順にならないように）
    const page = (location.hash.replace(/^#\/?/, '').split(/[-/]/)[0]) || 'home';
    let n = app.querySelectorAll('[data-deco]').length + [...page].reduce((a, ch) => a + ch.charCodeAt(0), 0);
    heads.forEach((h) => {
      h.setAttribute('data-deco', '');
      h.classList.add('head-deco');
      const paws = document.createElement('span');
      paws.className = 'menu-head2__paws';
      paws.innerHTML = PAW + PAW;
      const small = h.querySelector(':scope > small');
      h.insertBefore(paws, small || null);
      h.insertAdjacentHTML('beforeend', meru(HEAD_POSES[n % HEAD_POSES.length], 'head-deco__meru'));
      n++;
      // 文字が2行に折れるときは足あとをしまって1行に収める
      requestAnimationFrame(() => { if (h.offsetHeight > 60) h.classList.add('head-deco--tight'); });
    });
  }
  new MutationObserver(decorateHeads).observe(app, { childList: true, subtree: true });

  // 記録の画面（js/records.js）からも使えるように、表示の道具を渡す
  window.PanUI = { app, esc, icon, meru, topBar, alertBox, charaById, charaImg, stars, photo: (k) => photoCredits[k], columns: () => shownColumns(), fmtDate };

  window.addEventListener('hashchange', () => route());
  route();
  loadColumns();
})();
