/* =========================================================
   パン日和：パン作りの記録（第2段階）
   ・記録の一覧（写真で見る／日付順／種類別）
   ・新しい記録・編集（写真の撮影・選択・並べ替え・削除）
   ・記録の詳細（写真の拡大、編集、削除）
   ・Instagram 投稿補助（投稿文の案・コピー・写真を共有）
   データの保存は js/db.js（IndexedDB）を使います。
   ========================================================= */
const PanRecords = (function () {
  'use strict';
  const U = () => window.PanUI;           // app.js が用意する表示の道具
  let urls = [];                          // 画面に出した写真のURL（画面を変えるときに片付ける）
  let draft = null;                       // 入力中の記録

  const RECORD_TAGS = ['食パン', '菓子パン', '惣菜パン', 'ハード系', 'ベーグル', 'クロワッサン', '自家製酵母', '米粉パン', '世界のパン', '季節のパン'];

  function cleanupUrls() { urls.forEach((u) => URL.revokeObjectURL(u)); urls = []; }
  function blobUrl(blob) { const u = URL.createObjectURL(blob); urls.push(u); return u; }

  function todayStr() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }
  function fmtDay(s) {
    if (!s) return '';
    const [y, m, d] = s.split('-').map(Number);
    const w = '日月火水木金土'[new Date(y, m - 1, d).getDay()];
    return `${y}年${m}月${d}日（${w}）`;
  }
  const starText = (n) => '★'.repeat(n || 0) + '☆'.repeat(5 - (n || 0));

  async function photoImg(id, cls = '', useThumb = true) {
    const p = await PanDB.getPhoto(id);
    if (!p) return '';
    return `<img class="${cls}" src="${blobUrl(useThumb ? p.thumb : p.blob)}" alt="" data-photo="${id}">`;
  }

  /* ---------- 確認の小窓（「本当に消しますか？」など） ---------- */
  function confirmBox(message, okLabel = 'はい', danger = false) {
    return new Promise((resolve) => {
      const wrap = document.createElement('div');
      wrap.className = 'modal';
      wrap.innerHTML = `
        <div class="modal__box" role="dialog" aria-modal="true" aria-label="確認">
          ${U().meru('surprise', 'modal__meru')}
          <p class="modal__msg">${U().esc(message)}</p>
          <div class="modal__btns">
            <button type="button" class="btn btn--sub" data-a="no">やめる</button>
            <button type="button" class="btn ${danger ? 'btn--danger' : 'btn--main'}" data-a="ok">${U().esc(okLabel)}</button>
          </div>
        </div>`;
      document.body.appendChild(wrap);
      wrap.addEventListener('click', (e) => {
        const a = e.target.closest('[data-a]');
        if (!a && e.target !== wrap) return;
        wrap.remove();
        resolve(a ? a.dataset.a === 'ok' : false);
      });
      wrap.querySelector('[data-a="ok"]').focus();
    });
  }

  /* ---------- 写真の拡大表示 ---------- */
  async function openLightbox(ids, start) {
    let i = start;
    const box = document.createElement('div');
    box.className = 'lightbox';
    document.body.appendChild(box);
    const show = async () => {
      const p = await PanDB.getPhoto(ids[i]);
      const u = p ? URL.createObjectURL(p.blob) : '';
      box.innerHTML = `
        <button type="button" class="lightbox__close" aria-label="閉じる">×</button>
        <img class="lightbox__img" src="${u}" alt="拡大した写真">
        ${ids.length > 1 ? `
          <button type="button" class="lightbox__nav lightbox__nav--prev" aria-label="前の写真">‹</button>
          <button type="button" class="lightbox__nav lightbox__nav--next" aria-label="次の写真">›</button>
          <p class="lightbox__count">${i + 1} / ${ids.length}</p>` : ''}`;
      box.dataset.url = u;
    };
    const close = () => { if (box.dataset.url) URL.revokeObjectURL(box.dataset.url); box.remove(); };
    box.addEventListener('click', async (e) => {
      if (e.target.closest('.lightbox__close') || e.target === box) return close();
      const nav = e.target.closest('.lightbox__nav');
      if (nav) {
        if (box.dataset.url) URL.revokeObjectURL(box.dataset.url);
        i = (i + (nav.classList.contains('lightbox__nav--next') ? 1 : -1) + ids.length) % ids.length;
        await show();
      }
    });
    await show();
  }

  /* =========================================================
     一覧
     ========================================================= */
  let viewMode = 'grid';
  try { viewMode = localStorage.getItem('panbiyori.recordView') || 'grid'; } catch (e) { /* そのまま */ }

  async function renderList() {
    const { app, topBar, esc, meru } = U();
    cleanupUrls();
    topBar('パン作りの記録');
    app.innerHTML = `
      <a class="btn btn--record" href="#recnew">${'<img src="img/icons/camera.png" alt="" class="btn--record__icon">'}<span>＋ パンを記録する</span></a>
      <div class="rec-loading">${meru('run2', 'rec-loading__meru', 'trot')}<p>記録を読み込んでいます…</p></div>`;

    let list;
    try { list = await PanDB.listRecords(); }
    catch (e) {
      app.querySelector('.rec-loading').innerHTML = `<p class="bubble bubble--small">記録を読み込めませんでした。（${esc(e.message)}）</p>`;
      return;
    }

    let body = '';
    if (!list.length) {
      body = `
        <div class="rec-empty card">
          ${meru('lie', 'rec-empty__meru', 'sleep')}
          <p class="bubble bubble--small">まだ記録がありません。パンを焼いたら、写真を撮って「パンを記録する」から残してみましょう。写真と名前だけでも大丈夫ですよ。</p>
        </div>`;
    } else {
      const tabs = [['grid', '写真で見る'], ['date', '日付順'], ['type', '種類別']];
      body = `
        <p class="rec-count">これまでに <strong>${list.length}</strong> 個のパンを記録しました</p>
        <div id="rec-memory"></div>
        <div class="seg" role="tablist" aria-label="表示のしかた">
          ${tabs.map(([k, l]) => `<button type="button" role="tab" class="seg__btn ${viewMode === k ? 'is-on' : ''}" aria-selected="${viewMode === k}" data-view="${k}">${l}</button>`).join('')}
        </div>
        <div id="rec-body"></div>`;
    }
    app.querySelector('.rec-loading').outerHTML = body;
    if (!list.length) return;

    app.querySelectorAll('[data-view]').forEach((b) => b.addEventListener('click', () => {
      viewMode = b.dataset.view;
      try { localStorage.setItem('panbiyori.recordView', viewMode); } catch (e) { /* そのまま */ }
      renderList();
    }));
    // 日替わりの「思い出の1枚」（毎日ちがう記録をひとつ）
    if (list.length >= 2) {
      const d = new Date();
      const day = Math.floor((d.getTime() - d.getTimezoneOffset() * 60000) / 86400000);
      const pick = list[day % list.length];
      const box = document.getElementById('rec-memory');
      if (box) box.innerHTML = `<section class="today-box"><h2 class="today-box__title">思い出の1枚<small>毎日かわるよ</small></h2>
        <a class="rec-row" href="#rec-${pick.id}">${await thumbOf(pick, 'rec-row__img')}
          <span class="rec-row__body"><span class="rec-row__name">${U().esc(pick.name)}</span><span class="rec-row__meta">${fmtDay(pick.date)}に焼いたパン</span></span></a></section>`;
    }
    await fillList(list);
  }

  async function thumbOf(rec, cls) {
    return rec.photos && rec.photos.length
      ? photoImg(rec.photos[0], cls)
      : `<span class="${cls} rec-noimg"><img src="img/icons/shokupan.png" alt=""></span>`;
  }

  async function fillList(list) {
    const { esc } = U();
    const el = document.getElementById('rec-body');
    if (viewMode === 'grid') {
      const cells = await Promise.all(list.map(async (r) => `
        <a class="rec-tile" href="#rec-${r.id}">
          ${await thumbOf(r, 'rec-tile__img')}
          <span class="rec-tile__name">${esc(r.name)}</span>
        </a>`));
      el.innerHTML = `<div class="rec-grid">${cells.join('')}</div>`;
    } else {
      const groups = {};
      for (const r of list) {
        const key = viewMode === 'date' ? r.date.slice(0, 7) : ((r.tags && r.tags[0]) || 'そのほか');
        (groups[key] = groups[key] || []).push(r);
      }
      let keys = Object.keys(groups);
      if (viewMode === 'type') keys.sort((a, b) => (RECORD_TAGS.indexOf(a) + 1 || 99) - (RECORD_TAGS.indexOf(b) + 1 || 99));
      const html = [];
      for (const k of keys) {
        const title = viewMode === 'date' ? `${k.slice(0, 4)}年${Number(k.slice(5))}月` : k;
        const rows = await Promise.all(groups[k].map(async (r) => `
          <a class="rec-row" href="#rec-${r.id}">
            ${await thumbOf(r, 'rec-row__img')}
            <span class="rec-row__body">
              <span class="rec-row__name">${esc(r.name)}</span>
              <span class="rec-row__meta">${fmtDay(r.date)}${r.success ? '　' + starText(r.success) : ''}</span>
            </span>
          </a>`));
        html.push(`<h2 class="rec-group">${esc(title)}<span>${groups[k].length}個</span></h2><div class="rec-rows card">${rows.join('')}</div>`);
      }
      el.innerHTML = html.join('');
    }
  }

  /* =========================================================
     新しい記録・編集
     ========================================================= */
  const EMPTY = { name: '', date: '', photos: [], comment: '', recipe: '', ingredients: '', ferment: '', temp: '', bakeTime: '', success: 0, improve: '', tags: [] };

  async function renderForm(id) {
    const { app, topBar } = U();
    cleanupUrls();
    topBar(id ? '記録を直す' : 'パンを記録する');
    app.innerHTML = `<div class="rec-loading">${U().meru('run2', 'rec-loading__meru', 'trot')}<p>準備しています…</p></div>`;
    if (!draft || draft.forId !== (id || null)) {
      let base = { ...EMPTY, date: todayStr() };
      if (id) {
        const rec = await PanDB.getRecord(id);
        if (!rec) { app.innerHTML = '<p class="bubble">この記録は見つかりませんでした。</p>'; return; }
        base = { ...EMPTY, ...rec };
      }
      draft = { forId: id || null, data: JSON.parse(JSON.stringify(base)), added: [], removed: [] };
    }
    await drawForm();
  }

  async function drawForm() {
    const { app, esc } = U();
    const d = draft.data;
    const thumbs = await Promise.all(d.photos.map(async (pid, i) => `
      <li class="ph">
        ${await photoImg(pid, 'ph__img')}
        ${i === 0 ? '<span class="ph__cover">表紙</span>' : ''}
        <div class="ph__btns">
          <button type="button" class="ph__btn" data-move="${i}:-1" aria-label="${i + 1}枚目を前へ" ${i === 0 ? 'disabled' : ''}>‹</button>
          <button type="button" class="ph__btn ph__btn--del" data-del="${i}" aria-label="${i + 1}枚目を外す">×</button>
          <button type="button" class="ph__btn" data-move="${i}:1" aria-label="${i + 1}枚目を後ろへ" ${i === d.photos.length - 1 ? 'disabled' : ''}>›</button>
        </div>
      </li>`));
    const moreOpen = d.recipe || d.ingredients || d.ferment || d.temp || d.bakeTime || d.improve;

    app.innerHTML = `
      <form class="rec-form" id="rec-form" novalidate>
        <section class="card rec-form__sec">
          <h2 class="rec-form__h">写真</h2>
          ${d.photos.length ? `<ul class="ph-list">${thumbs.join('')}</ul><p class="rec-hint">写真をタップすると大きく見られます。‹ › で順番を変えられ、1枚目が表紙になります。</p>` : '<p class="rec-hint">写真はなくても保存できます。</p>'}
          <div class="ph-add">
            <label class="btn btn--sub ph-add__btn"><img src="img/icons/camera.png" alt="">カメラで撮る
              <input type="file" accept="image/*" capture="environment" class="visually-hidden" data-pick></label>
            <label class="btn btn--sub ph-add__btn"><img src="img/icons/photos.png" alt="">アルバムから選ぶ
              <input type="file" accept="image/*" multiple class="visually-hidden" data-pick></label>
          </div>
          <p class="rec-busy" id="ph-busy" hidden>写真を取り込んでいます…</p>
        </section>

        <section class="card rec-form__sec">
          <label class="field"><span class="field__label">パンの名前 <em>必須</em></span>
            <input class="input" name="name" value="${esc(d.name)}" placeholder="例：ふわふわミルク食パン" autocomplete="off" required></label>
          <label class="field"><span class="field__label">作った日</span>
            <input class="input" type="date" name="date" value="${esc(d.date)}"></label>
          <label class="field"><span class="field__label">コメント</span>
            <textarea class="input" name="comment" rows="3" placeholder="例：湯種で作ったら、いつもよりもっちり！">${esc(d.comment)}</textarea></label>
          <div class="field"><span class="field__label">できばえ</span>
            <div class="stars-input" role="radiogroup" aria-label="できばえ">
              ${[1, 2, 3, 4, 5].map((n) => `<button type="button" class="star ${n <= d.success ? 'is-on' : ''}" data-star="${n}" role="radio" aria-checked="${n === d.success}" aria-label="${n}つ星">★</button>`).join('')}
            </div></div>
          <div class="field"><span class="field__label">パンの種類（いくつでも）</span>
            <div class="chips">
              ${RECORD_TAGS.concat(d.tags.filter((t) => !RECORD_TAGS.includes(t))).map((t) => `<button type="button" class="chip ${d.tags.includes(t) ? 'is-on' : ''}" data-tag="${esc(t)}" aria-pressed="${d.tags.includes(t)}">${esc(t)}</button>`).join('')}
            </div>
            <div class="tag-add"><input class="input" id="tag-new" placeholder="ほかの言葉を追加" autocomplete="off"><button type="button" class="btn btn--sub" id="tag-add">追加</button></div>
          </div>
        </section>

        <details class="card rec-form__sec rec-more" ${moreOpen ? 'open' : ''}>
          <summary>くわしく記録する（なくても大丈夫）</summary>
          <label class="field"><span class="field__label">使ったレシピ</span>
            <input class="input" name="recipe" value="${esc(d.recipe)}" placeholder="例：本の〇ページ、こむぎ先生の食パン"></label>
          <label class="field"><span class="field__label">材料・分量</span>
            <textarea class="input" name="ingredients" rows="4" placeholder="例：強力粉 250g、砂糖 20g、塩 4g …">${esc(d.ingredients)}</textarea></label>
          <label class="field"><span class="field__label">発酵時間 <small>（生地をふくらませた時間）</small></span>
            <input class="input" name="ferment" value="${esc(d.ferment)}" placeholder="例：一次 60分・二次 40分"></label>
          <div class="field-row">
            <label class="field"><span class="field__label">焼成温度 <small>（焼いた温度）</small></span>
              <span class="unit"><input class="input" type="number" inputmode="numeric" name="temp" value="${esc(d.temp)}" placeholder="180">℃</span></label>
            <label class="field"><span class="field__label">焼成時間</span>
              <span class="unit"><input class="input" type="number" inputmode="numeric" name="bakeTime" value="${esc(d.bakeTime)}" placeholder="25">分</span></label>
          </div>
          <label class="field"><span class="field__label">次回の改善点</span>
            <textarea class="input" name="improve" rows="2" placeholder="例：もう少し焼き色をつけたい">${esc(d.improve)}</textarea></label>
        </details>

        <p class="rec-error" id="rec-error" role="alert" hidden></p>
        <button type="submit" class="btn btn--main rec-save">保存する</button>
        <button type="button" class="btn btn--sub" id="rec-cancel">やめる</button>
      </form>`;

    bindForm();
  }

  // 画面の入力内容を draft に写す
  function readInputs() {
    const f = document.getElementById('rec-form');
    if (!f) return;
    ['name', 'date', 'comment', 'recipe', 'ingredients', 'ferment', 'temp', 'bakeTime', 'improve'].forEach((k) => {
      if (f.elements[k]) draft.data[k] = f.elements[k].value;
    });
  }

  function bindForm() {
    const f = document.getElementById('rec-form');
    const d = draft.data;

    f.querySelectorAll('[data-pick]').forEach((inp) => inp.addEventListener('change', async () => {
      const files = [...inp.files];
      if (!files.length) return;
      readInputs();
      const busy = document.getElementById('ph-busy');
      busy.hidden = false;
      try {
        for (const file of files) {
          const pid = await PanDB.addPhoto(file);
          d.photos.push(pid);
          draft.added.push(pid);
        }
      } catch (e) {
        U().alertBox('写真を取り込めませんでした。端末の空き容量を確かめてください。');
      }
      await drawForm();
    }));

    f.querySelectorAll('[data-move]').forEach((b) => b.addEventListener('click', async () => {
      readInputs();
      const [i, dir] = b.dataset.move.split(':').map(Number);
      const j = i + dir;
      [d.photos[i], d.photos[j]] = [d.photos[j], d.photos[i]];
      await drawForm();
    }));
    f.querySelectorAll('[data-del]').forEach((b) => b.addEventListener('click', async () => {
      if (!(await confirmBox('この写真を記録から外しますか？', '外す', true))) return;
      readInputs();
      const [pid] = d.photos.splice(Number(b.dataset.del), 1);
      draft.removed.push(pid);
      await drawForm();
    }));
    f.querySelectorAll('.ph__img').forEach((img, i) => img.addEventListener('click', () => openLightbox(d.photos, i)));

    f.querySelectorAll('[data-star]').forEach((b) => b.addEventListener('click', () => {
      const n = Number(b.dataset.star);
      d.success = d.success === n ? 0 : n;      // 同じ星をもう一度押すと消せる
      f.querySelectorAll('[data-star]').forEach((s) => {
        const on = Number(s.dataset.star) <= d.success;
        s.classList.toggle('is-on', on);
        s.setAttribute('aria-checked', String(Number(s.dataset.star) === d.success));
      });
    }));
    f.querySelectorAll('[data-tag]').forEach((b) => b.addEventListener('click', () => {
      const t = b.dataset.tag;
      d.tags = d.tags.includes(t) ? d.tags.filter((x) => x !== t) : d.tags.concat(t);
      b.classList.toggle('is-on');
      b.setAttribute('aria-pressed', String(d.tags.includes(t)));
    }));
    document.getElementById('tag-add').addEventListener('click', async () => {
      const inp = document.getElementById('tag-new');
      const t = inp.value.trim().replace(/^#/, '');
      if (!t) return;
      readInputs();
      if (!d.tags.includes(t)) d.tags.push(t);
      await drawForm();
    });

    document.getElementById('rec-cancel').addEventListener('click', async () => {
      if (!(await confirmBox('入力した内容を保存せずに戻りますか？', '戻る'))) return;
      const back = draft.forId ? `#rec-${draft.forId}` : '#records';
      await PanDB.deletePhotos(draft.added).catch(() => {});   // 取り込んだだけの写真は片付ける
      draft = null;
      location.hash = back;
    });

    f.addEventListener('submit', async (e) => {
      e.preventDefault();
      readInputs();
      const err = document.getElementById('rec-error');
      if (!d.name.trim()) {
        err.textContent = 'パンの名前を入れてください。';
        err.hidden = false;
        f.elements.name.focus();
        return;
      }
      const btn = f.querySelector('.rec-save');
      btn.disabled = true; btn.textContent = '保存しています…';
      try {
        const data = { ...d, name: d.name.trim() };
        delete data.forId;
        const saved = await PanDB.saveRecord(data);
        await PanDB.deletePhotos(draft.removed).catch(() => {});
        PanDB.persist();
        draft = null;
        U().alertBox('保存しました！', 'wink');
        location.hash = `#rec-${saved.id}`;
      } catch (ex) {
        err.textContent = `保存できませんでした。（${ex.message}）`;
        err.hidden = false;
        btn.disabled = false; btn.textContent = '保存する';
      }
    });
  }

  /* =========================================================
     詳細
     ========================================================= */
  async function renderDetail(id) {
    const { app, topBar, esc, meru } = U();
    cleanupUrls();
    topBar('パンの記録');
    app.innerHTML = `<div class="rec-loading">${meru('run2', 'rec-loading__meru', 'trot')}<p>読み込んでいます…</p></div>`;
    const r = await PanDB.getRecord(id).catch(() => null);
    if (!r) {
      app.innerHTML = `<div class="rec-empty card">${meru('surprise', 'rec-empty__meru')}<p class="bubble bubble--small">この記録は見つかりませんでした。</p></div>
        <a class="btn btn--main" href="#records">記録の一覧へ</a>`;
      return;
    }
    const slides = await Promise.all((r.photos || []).map((pid) => photoImg(pid, 'slide__img', false)));
    const collageThumbs = await Promise.all((r.collages || []).map((pid) => photoImg(pid, 'cl-item__img')));
    const info = [
      ['使ったレシピ', r.recipe], ['材料・分量', r.ingredients], ['発酵時間', r.ferment],
      ['焼成温度', r.temp ? r.temp + '℃' : ''], ['焼成時間', r.bakeTime ? r.bakeTime + '分' : ''], ['次回の改善点', r.improve]
    ].filter(([, v]) => v);

    app.innerHTML = `
      <article class="rec-detail">
        ${slides.length ? `
          <div class="slides" id="slides">${slides.map((s) => `<div class="slide">${s}</div>`).join('')}</div>
          ${slides.length > 1 ? `<p class="slides__count" id="slides-count">1 / ${slides.length}</p>` : ''}
          <p class="rec-hint">写真をタップすると大きく見られます。</p>`
          : `<div class="rec-detail__noimg card">${meru('toast', 'rec-detail__meru')}</div>`}

        <h2 class="rec-detail__name">${esc(r.name)}</h2>
        <p class="rec-detail__date">${fmtDay(r.date)}</p>
        ${r.success ? `<p class="rec-detail__stars" aria-label="できばえ ${r.success} / 5">できばえ <span>${starText(r.success)}</span></p>` : ''}
        ${r.tags && r.tags.length ? `<p class="chips">${r.tags.map((t) => `<span class="chip is-on">${esc(t)}</span>`).join('')}</p>` : ''}
        ${r.comment ? `<p class="bubble rec-detail__comment">${esc(r.comment)}</p>` : ''}

        ${info.length ? `<dl class="card rec-info">${info.map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>` : ''}

        ${(r.photos || []).length ? `
        <section class="card cl-list" aria-labelledby="cl-h">
          <h3 id="cl-h" class="insta__h"><img src="img/icons/photos.png" alt="">コラージュ</h3>
          ${collageThumbs.length ? `<div class="cl-list__grid">${collageThumbs.map((t, i) => `
            <div class="cl-item">
              ${t}
              <div class="cl-item__btns">
                <button type="button" class="ph__btn" data-cl-share="${i}">送る・保存</button>
                <button type="button" class="ph__btn ph__btn--del" data-cl-del="${i}" aria-label="${i + 1}つ目のコラージュを消す">消す</button>
              </div>
            </div>`).join('')}</div>` : '<p class="rec-hint">写真を組み合わせて、かわいいパン日記の画像を作れます。</p>'}
          <a class="btn btn--sub" href="#collage-${r.id}">＋ コラージュを作る</a>
        </section>` : ''}

        ${instaBlock(r)}

        <a class="btn btn--main" href="#recedit-${r.id}">記録を直す</a>
        <button type="button" class="btn btn--danger-sub" id="rec-delete">この記録を消す</button>
        <a class="btn btn--sub" href="#records">記録の一覧へ</a>
      </article>`;

    const ids = r.photos || [];
    app.querySelectorAll('.slide__img').forEach((img, i) => img.addEventListener('click', () => openLightbox(ids, i)));
    const sl = document.getElementById('slides');
    const cnt = document.getElementById('slides-count');
    if (sl && cnt) sl.addEventListener('scroll', () => { cnt.textContent = `${Math.round(sl.scrollLeft / sl.clientWidth) + 1} / ${ids.length}`; }, { passive: true });

    document.getElementById('rec-delete').addEventListener('click', async () => {
      if (!(await confirmBox(`「${r.name}」の記録を消しますか？ 写真も一緒に消え、元に戻せません。`, '消す', true))) return;
      try {
        await PanDB.deleteRecord(r.id);
        U().alertBox('記録を消しました。');
        location.hash = '#records';
      } catch (e) { U().alertBox('消せませんでした。もう一度お試しください。'); }
    });
    app.querySelectorAll('.cl-item__img').forEach((img, i) => img.addEventListener('click', () => openLightbox(r.collages, i)));
    app.querySelectorAll('[data-cl-share]').forEach((b) => b.addEventListener('click', () => shareFiles([r.collages[Number(b.dataset.clShare)]], document.getElementById('insta-msg'))));
    app.querySelectorAll('[data-cl-del]').forEach((b) => b.addEventListener('click', async () => {
      if (!(await confirmBox('このコラージュを消しますか？ 元の写真は残ります。', '消す', true))) return;
      const pid = r.collages[Number(b.dataset.clDel)];
      r.collages = r.collages.filter((x) => x !== pid);
      await PanDB.saveRecord(r);
      await PanDB.deletePhotos([pid]);
      renderDetail(r.id);
    }));
    bindInsta(r);
  }

  /* =========================================================
     Instagram 投稿補助
     ========================================================= */
  function hashTag(s) { return '#' + String(s).replace(/[\s　#＃・.,、。!！?？()（）「」『』【】[\]/／&＆]+/g, ''); }

  function makeCaption(r) {
    const lines = [`${r.name}を焼きました🍞`];
    if (r.comment) lines.push('', r.comment);
    const extra = [];
    if (r.success) extra.push(`できばえ　${starText(r.success)}`);
    if (r.improve) extra.push(`次はもっと：${r.improve}`);
    if (extra.length) lines.push('', ...extra);
    const tags = ['#パン作り', '#手作りパン', '#おうちパン', '#パンのある暮らし', hashTag(r.name)]
      .concat((r.tags || []).map(hashTag));
    lines.push('', [...new Set(tags)].filter((t) => t.length > 1).join(' '));
    return lines.join('\n');
  }

  function instaBlock(r) {
    const { esc, meru } = U();
    return `
      <section class="card insta" aria-labelledby="insta-h">
        <h3 id="insta-h" class="insta__h"><img src="img/icons/photos.png" alt="">Instagramに投稿する</h3>
        <div class="insta__lead">${meru('wink', 'insta__meru')}<p>メルちゃんが投稿文を考えました。自由に書き直してから使ってくださいね。</p></div>
        <label class="field"><span class="field__label">投稿文</span>
          <textarea class="input insta__text" id="insta-text" rows="8">${esc(makeCaption(r))}</textarea></label>
        <ol class="insta__steps">
          <li><button type="button" class="btn btn--main" id="insta-copy">① 投稿文をコピー</button></li>
          ${(r.collages || []).length ? `<li class="insta__pick" role="radiogroup" aria-label="送る画像">
            <label><input type="radio" name="insta-what" value="photos" checked> 撮った写真</label>
            <label><input type="radio" name="insta-what" value="collage"> 最新のコラージュ</label></li>` : ''}
          <li><button type="button" class="btn btn--insta" id="insta-share" ${(r.photos || []).length ? '' : 'disabled'}>② 写真をInstagramへ送る</button>
            ${(r.photos || []).length ? '' : '<span class="rec-hint">写真がある記録で使えます。</span>'}</li>
          <li class="insta__step3">③ 開いた共有画面で「Instagram」を選び、説明文の欄を長押しして「ペースト」すれば完成です。</li>
        </ol>
        <p class="rec-hint" id="insta-msg" role="status"></p>
      </section>`;
  }

  function bindInsta(r) {
    const msg = document.getElementById('insta-msg');
    document.getElementById('insta-copy').addEventListener('click', async () => {
      const text = document.getElementById('insta-text').value;
      try {
        await navigator.clipboard.writeText(text);
        msg.textContent = '投稿文をコピーしました。次は②を押してください。';
      } catch (e) {
        const ta = document.getElementById('insta-text');
        ta.focus(); ta.select();
        msg.textContent = 'コピーできませんでした。投稿文を長押しして「すべてを選択」→「コピー」を選んでください。';
      }
    });
    document.getElementById('insta-share').addEventListener('click', () => {
      const what = document.querySelector('input[name="insta-what"]:checked');
      const ids = what && what.value === 'collage' ? [r.collages[r.collages.length - 1]] : (r.photos || []);
      shareFiles(ids, msg);
    });
  }

  // iPhoneの共有画面を開いて画像を渡す（Instagram・写真に保存・LINEなどを選べる）
  async function shareFiles(ids, msg) {
    try {
      const files = [];
      for (const [i, pid] of ids.entries()) {
        const p = await PanDB.getPhoto(pid);
        if (!p) continue;
        const ext = (p.type.split('/')[1] || 'jpg').replace('jpeg', 'jpg');
        files.push(new File([p.blob], `panbiyori-${i + 1}.${ext}`, { type: p.type }));
      }
      if (navigator.canShare && navigator.canShare({ files })) {
        await navigator.share({ files });
        if (msg) msg.textContent = '共有画面から投稿・保存できたら完成です。おつかれさまでした！';
      } else if (msg) {
        msg.textContent = 'この端末では画像を直接送れません。画像を大きく表示して長押しし「写真に保存」してから、Instagramアプリで投稿してください。';
      }
    } catch (e) {
      if (e && e.name === 'AbortError') return;       // 共有画面を閉じただけ
      if (msg) msg.textContent = '画像を送れませんでした。画像を長押しして保存してから、Instagramアプリで投稿してください。';
    }
  }

  // レシピの画面から「このレシピで作ったパンを記録する」
  function startFromRecipe(prefill) {
    draft = { forId: null, data: { ...JSON.parse(JSON.stringify(EMPTY)), date: todayStr(), ...prefill }, added: [], removed: [] };
    location.hash = '#recnew';
  }

  return {
    renderList, renderForm, renderDetail, startFromRecipe, confirmBox,
    leave() { cleanupUrls(); }
  };
})();
