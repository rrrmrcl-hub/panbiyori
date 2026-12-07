/* =========================================================
   パン日和：パンカレンダー（第6段階）と データの控え（バックアップ・復元）
   ・カレンダー：作った日にパンの写真、日付を押すとその日の記録、月の一覧と回数
   ・バックアップ：記録・写真（原本と小さい画像）・わたしのレシピ・お気に入り・家族の誕生日を
     1つのJSONファイルに書き出す。戻すときは「今の記録に足す」（依頼者の決定）
   ・1か月以上控えを取っていないとき、ホームでメルちゃんがお知らせ（依頼者の決定）
   ========================================================= */
const PanCalendar = (function () {
  'use strict';
  const U = () => window.PanUI;
  const esc = (s) => U().esc(s == null ? '' : s);
  let urls = [];
  const blobUrl = (b) => { const u = URL.createObjectURL(b); urls.push(u); return u; };
  const cleanup = () => { urls.forEach((u) => URL.revokeObjectURL(u)); urls = []; };
  const pad = (n) => String(n).padStart(2, '0');
  const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

  /* ---------- パンカレンダー ---------- */
  const state = { y: null, m: null, sel: null };
  async function render() {
    const { app, topBar, icon } = U();
    cleanup();
    topBar('パンカレンダー');
    const now = new Date();
    if (state.y == null) { state.y = now.getFullYear(); state.m = now.getMonth() + 1; }
    const { y, m } = state;
    let all = [];
    try { all = await PanDB.listRecords(); } catch (e) { /* 保存場所が使えないとき */ }
    const prefix = `${y}-${pad(m)}-`;
    const month = all.filter((r) => (r.date || '').startsWith(prefix)).sort((a, b) => a.date.localeCompare(b.date));
    const byDay = {};
    month.forEach((r) => { const d = Number(r.date.slice(8, 10)); (byDay[d] = byDay[d] || []).push(r); });
    // 写真の小さい画像
    const thumbs = {};
    await Promise.all(month.map(async (r) => {
      const pid = (r.photos || [])[0];
      if (!pid) return;
      try { const p = await PanDB.getPhoto(pid); if (p) thumbs[r.id] = blobUrl(p.thumb || p.blob); } catch (e) { /* なし */ }
    }));
    const first = new Date(y, m - 1, 1).getDay();
    const days = new Date(y, m, 0).getDate();
    const todayStr = ymd(now);
    const cells = [];
    for (let i = 0; i < first; i++) cells.push('<span class="cal-cell cal-cell--empty"></span>');
    for (let d = 1; d <= days; d++) {
      const recs = byDay[d] || [];
      const t = recs.length && thumbs[recs[0].id];
      const isToday = `${prefix}${pad(d)}` === todayStr;
      const wd = (first + d - 1) % 7;
      cells.push(`<button type="button" class="cal-cell ${recs.length ? 'has-rec' : ''} ${isToday ? 'is-today' : ''} ${state.sel === d ? 'is-sel' : ''} ${wd === 0 ? 'is-sun' : wd === 6 ? 'is-sat' : ''}"
        data-day="${d}" ${recs.length ? '' : 'disabled'} aria-label="${m}月${d}日${recs.length ? `、${recs.length}個の記録` : ''}">
        ${t ? `<img src="${t}" alt="">` : recs.length ? `<img class="cal-cell__icon" src="img/icons/shokupan.png" alt="">` : ''}
        <span class="cal-cell__no">${d}</span>${recs.length > 1 ? `<span class="cal-cell__count">${recs.length}</span>` : ''}</button>`);
    }
    const kinds = new Set(month.map((r) => r.name)).size;
    const selRecs = state.sel ? byDay[state.sel] || [] : [];
    const row = (r) => `<a class="cal-rec card" href="#rec-${r.id}">
      <span class="cal-rec__img">${thumbs[r.id] ? `<img src="${thumbs[r.id]}" alt="">` : '<img src="img/icons/shokupan.png" alt="" class="cal-rec__icon">'}</span>
      <span class="cal-rec__body"><small>${Number(r.date.slice(5, 7))}月${Number(r.date.slice(8, 10))}日</small><strong>${esc(r.name || '名前のないパン')}</strong>
      ${r.success ? `<span class="stars" aria-label="できばえ ${r.success}">${'★'.repeat(r.success)}${'☆'.repeat(5 - r.success)}</span>` : ''}</span></a>`;

    app.innerHTML = `
      <div class="cal-head">
        <button type="button" class="cal-nav" data-mv="-1" aria-label="前の月">‹</button>
        <h2 class="cal-title">${y}年 ${m}月</h2>
        <button type="button" class="cal-nav" data-mv="1" aria-label="次の月">›</button>
      </div>
      <p class="cal-sum">${month.length ? `この月は <strong>${month.length}</strong> 回パンを焼きました（${kinds}種類）` : 'この月は、まだ記録がありません'}</p>
      <div class="cal card">
        <div class="cal-week">${['日', '月', '火', '水', '木', '金', '土'].map((w, i) => `<span class="${i === 0 ? 'is-sun' : i === 6 ? 'is-sat' : ''}">${w}</span>`).join('')}</div>
        <div class="cal-grid">${cells.join('')}</div>
      </div>
      ${state.sel && selRecs.length ? `<section class="cal-day"><h3 class="section-title section-title--plain">${m}月${state.sel}日のパン</h3>${selRecs.map(row).join('')}</section>` : ''}
      ${month.length ? `<section class="cal-month"><h3 class="section-title section-title--plain">${m}月に作ったパン</h3>${month.map(row).join('')}</section>`
        : `<div class="rc-empty card">${U().meru('play', 'rc-empty__meru', 'wiggle')}<p>パンを焼いたら記録してね。カレンダーに写真が並びますよ。</p><a class="btn btn--main" href="#recnew">${icon('camera', 'icon--sm')}パンを記録する</a></div>`}
      ${month.length || !(y === now.getFullYear() && m === now.getMonth() + 1) ? `<button type="button" class="btn btn--sub" id="cal-today">今月にもどる</button>` : ''}`;

    app.querySelectorAll('[data-mv]').forEach((b) => b.addEventListener('click', () => {
      let mm = state.m + Number(b.dataset.mv), yy = state.y;
      if (mm < 1) { mm = 12; yy--; } if (mm > 12) { mm = 1; yy++; }
      state.y = yy; state.m = mm; state.sel = null; render();
    }));
    app.querySelectorAll('[data-day]').forEach((b) => b.addEventListener('click', () => {
      state.sel = Number(b.dataset.day); render().then(() => { const el = document.querySelector('.cal-day'); if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' }); });
    }));
    const tb = document.getElementById('cal-today');
    if (tb) tb.addEventListener('click', () => { state.y = now.getFullYear(); state.m = now.getMonth() + 1; state.sel = null; render(); });
  }

  /* ---------- データの控え（バックアップ・復元） ---------- */
  const LAST_KEY = 'panbiyori.lastBackup';
  const SNOOZE_KEY = 'panbiyori.backupSnooze';
  const LOCAL_KEYS = ['panbiyori.favorites', 'panbiyori.birthdays'];
  const blobToDataURL = (b) => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(b); });
  const dataURLToBlob = (u) => fetch(u).then((r) => r.blob());
  const mb = (n) => (n / 1024 / 1024).toFixed(1);
  const fmtDate = (iso) => { if (!iso) return 'まだ一度も取っていません'; const d = new Date(iso); return `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日`; };

  async function makeBackup(progress) {
    const records = await PanDB.listAll('records');
    const myrecipes = await PanDB.listAll('myrecipes');
    const ids = new Set();
    records.forEach((r) => (r.photos || []).concat(r.collages || []).forEach((p) => ids.add(p)));
    myrecipes.forEach((r) => r.photo && ids.add(r.photo));
    const local = {};
    LOCAL_KEYS.forEach((k) => { try { const v = localStorage.getItem(k); if (v) local[k] = JSON.parse(v); } catch (e) { /* 読めないものは入れない */ } });
    // 大きな文字列を1本にしないよう、部品ごとにつなげて保存する
    const parts = [`{"app":"panbiyori","version":1,"exportedAt":${JSON.stringify(new Date().toISOString())},` +
      `"records":${JSON.stringify(records)},"myrecipes":${JSON.stringify(myrecipes)},"local":${JSON.stringify(local)},"photos":[`];
    let i = 0, n = 0;
    for (const id of ids) {
      i++;
      const p = await PanDB.getPhoto(id);
      if (!p) continue;
      const item = { id: p.id, type: p.type, width: p.width, height: p.height, createdAt: p.createdAt,
        blob: await blobToDataURL(p.blob), thumb: p.thumb ? await blobToDataURL(p.thumb) : null };
      parts.push((n ? ',' : '') + JSON.stringify(item));
      n++;
      if (progress) progress(i, ids.size);
    }
    parts.push(']}');
    const d = new Date();
    const name = `panbiyori-backup-${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}.json`;
    return { file: new File(parts, name, { type: 'application/json' }), counts: { records: records.length, photos: n, myrecipes: myrecipes.length } };
  }

  async function readBackup(file) {
    const text = await file.text();
    let data;
    try { data = JSON.parse(text); } catch (e) { throw new Error('ファイルを読めませんでした。パン日和の控えのファイルか確かめてください。'); }
    if (!data || data.app !== 'panbiyori') throw new Error('パン日和の控えのファイルではないようです。');
    const [recKeys, phKeys, myKeys] = await Promise.all([PanDB.allKeys('records'), PanDB.allKeys('photos'), PanDB.allKeys('myrecipes')]);
    const recs = (data.records || []).filter((r) => r && r.id && !recKeys.has(r.id));
    const mys = (data.myrecipes || []).filter((r) => r && r.id && !myKeys.has(r.id));
    const photos = (data.photos || []).filter((p) => p && p.id && !phKeys.has(p.id));
    return { data, recs, mys, photos };
  }

  async function applyBackup({ data, recs, mys, photos }, progress) {
    // 写真 → 記録・レシピ の順に入れる（写真のない記録ができないように）
    for (let i = 0; i < photos.length; i++) {
      const p = photos[i];
      const blob = await dataURLToBlob(p.blob);
      const thumb = p.thumb ? await dataURLToBlob(p.thumb) : blob;
      await PanDB.putAll('photos', [{ id: p.id, blob, thumb, type: p.type || blob.type, width: p.width || 0, height: p.height || 0, createdAt: p.createdAt || new Date().toISOString() }]);
      if (progress) progress(i + 1, photos.length);
    }
    await PanDB.putAll('records', recs);
    await PanDB.putAll('myrecipes', mys);
    // お気に入り・家族の誕生日は、同じものが重ならないように足す
    const local = data.local || {};
    const merge = (key, same) => {
      if (!Array.isArray(local[key])) return 0;
      let cur = []; try { cur = JSON.parse(localStorage.getItem(key)) || []; } catch (e) { cur = []; }
      const add = local[key].filter((x) => !cur.some((c) => same(c, x)));
      try { localStorage.setItem(key, JSON.stringify(cur.concat(add))); } catch (e) { return 0; }
      return add.length;
    };
    const favs = merge('panbiyori.favorites', (a, b) => a.type === b.type && a.id === b.id);
    const bds = merge('panbiyori.birthdays', (a, b) => a.name === b.name && a.m === b.m && a.d === b.d);
    return { favs, bds };
  }

  let pending = null;   // 読みこんだ控え（確認待ち）
  async function renderBackup() {
    const { app, topBar, icon, charaById, charaImg } = U();
    cleanup();
    topBar('データの控え');
    let counts = { records: 0, myrecipes: 0 };
    try { counts = { records: (await PanDB.listAll('records')).length, myrecipes: (await PanDB.listAll('myrecipes')).length }; } catch (e) { /* なし */ }
    let usage = '';
    try { const u = await PanDB.usage(); if (u && u.usage) usage = `このアプリが使っている容量：約${mb(u.usage)}MB`; } catch (e) { /* なし */ }
    const last = localStorage.getItem(LAST_KEY);

    if (pending) {
      const { recs, mys, photos, data } = pending;
      const fav = ((data.local || {})['panbiyori.favorites'] || []).length;
      app.innerHTML = `
        <section class="greet greet--page">${charaImg(charaById('komugi'), 'greet__chara')}
          <div class="bubble"><p>この控えを、今のスマホのデータに足します。今ある記録は消えません。</p></div></section>
        <section class="card rc-sec">
          <h3>控えの中身</h3>
          <p>控えを作った日：${fmtDate(data.exportedAt)}</p>
          <ul>
            <li>新しく足される記録：<strong>${recs.length}件</strong>（すでにある記録 ${(data.records || []).length - recs.length}件は、重ならないよう飛ばします）</li>
            <li>写真：<strong>${photos.length}枚</strong></li>
            <li>わたしのレシピ：<strong>${mys.length}件</strong></li>
            <li>お気に入り・家族の誕生日：同じものは重ならないように足します（お気に入り ${fav}件）</li>
          </ul>
        </section>
        <p class="bk-progress" id="bk-progress" hidden></p>
        <button type="button" class="btn btn--main" id="bk-apply">足す</button>
        <button type="button" class="btn btn--sub" id="bk-cancel">やめる</button>`;
      document.getElementById('bk-cancel').addEventListener('click', () => { pending = null; renderBackup(); });
      document.getElementById('bk-apply').addEventListener('click', async (e) => {
        e.currentTarget.disabled = true;
        const pr = document.getElementById('bk-progress'); pr.hidden = false; pr.textContent = '戻しています…画面を閉じずにお待ちください';
        try {
          const r = await applyBackup(pending, (i, n) => { pr.textContent = `写真を戻しています… ${i} / ${n}`; });
          pending = null;
          U().alertBox(`控えを戻しました！ 記録${recs.length}件・写真${photos.length}枚${r.favs ? `・お気に入り${r.favs}件` : ''}を足しました。`, 'happy');
          location.hash = '#records';
        } catch (err) {
          pr.textContent = '途中で止まりました。スマホの空き容量が足りないかもしれません。足せたところまでは残っています。';
          e.currentTarget.disabled = false;
        }
      });
      return;
    }

    app.innerHTML = `
      <section class="greet greet--page">${U().meru('basket', 'greet__chara greet__meru', 'hop')}
        <div class="bubble"><p>記録や写真は、このスマホの中に保存されています。スマホを変えたときや、もしものときのために、ときどき「控え」を取っておきましょう。</p></div></section>
      <section class="card rc-sec">
        <h3>${icon('download', 'icon--sm')}控えを取る</h3>
        <p>記録 ${counts.records}件・わたしのレシピ ${counts.myrecipes}件と、その写真・お気に入り・家族の誕生日を、1つのファイルにまとめます。</p>
        <p class="rc-mini">最後に控えを取った日：${fmtDate(last)}${usage ? `<br>${usage}` : ''}</p>
        <button type="button" class="btn btn--main" id="bk-make">控えのファイルを作る</button>
        <p class="bk-progress" id="bk-progress" hidden></p>
        <div id="bk-ready" hidden>
          <p>ファイルができました（<span id="bk-size"></span>）。次のどちらかで保存してください。</p>
          <button type="button" class="btn btn--main" id="bk-share">共有して保存（「ファイルに保存」など）</button>
          <a class="btn btn--sub" id="bk-dl" download>ダウンロードして保存</a>
          <p class="rc-mini">「ファイルに保存」を選ぶと、iPhoneの「ファイル」アプリに残せます。LINEの自分だけのトークやメールに送っておくのも安心です。</p>
        </div>
      </section>
      <section class="card rc-sec">
        <h3>控えから戻す</h3>
        <p>保存しておいた控えのファイルを選ぶと、中身を確かめてから、今のデータに足します。今ある記録は消えません。</p>
        <label class="btn btn--sub">控えのファイルを選ぶ<input type="file" accept=".json,application/json" class="visually-hidden" id="bk-file"></label>
      </section>`;

    let made = null;
    document.getElementById('bk-make').addEventListener('click', async (e) => {
      e.currentTarget.disabled = true;
      const pr = document.getElementById('bk-progress'); pr.hidden = false; pr.textContent = '控えを作っています…';
      try {
        made = await makeBackup((i, n) => { pr.textContent = `写真をまとめています… ${i} / ${n}`; });
        pr.hidden = true;
        document.getElementById('bk-size').textContent = `約${mb(made.file.size)}MB`;
        const a = document.getElementById('bk-dl'); a.href = blobUrl(made.file); a.download = made.file.name;
        document.getElementById('bk-ready').hidden = false;
        const canShare = navigator.canShare && navigator.canShare({ files: [made.file] });
        if (!canShare) document.getElementById('bk-share').hidden = true;
      } catch (err) {
        pr.textContent = '控えを作れませんでした。もう一度ためしてください。';
        e.currentTarget.disabled = false;
      }
    });
    const done = () => { try { localStorage.setItem(LAST_KEY, new Date().toISOString()); localStorage.removeItem(SNOOZE_KEY); } catch (e) { /* なし */ } };
    document.getElementById('bk-share').addEventListener('click', async () => {
      try { await navigator.share({ files: [made.file], title: 'パン日和の控え' }); done(); U().alertBox('控えを保存しました！', 'happy'); }
      catch (err) { if (err && err.name !== 'AbortError') U().alertBox('共有できませんでした。「ダウンロードして保存」をためしてください。'); }
    });
    document.getElementById('bk-dl').addEventListener('click', () => { done(); });
    document.getElementById('bk-file').addEventListener('change', async (e) => {
      const f = e.target.files && e.target.files[0];
      if (!f) return;
      try { pending = await readBackup(f); renderBackup(); }
      catch (err) { U().alertBox(err.message || 'ファイルを読めませんでした。'); }
    });
  }

  // ホームのお知らせ（1か月以上控えを取っていないとき）
  async function reminderHTML() {
    try {
      const recs = await PanDB.listRecords();
      if (!recs.length) return '';
      const now = Date.now();
      const snooze = Number(localStorage.getItem(SNOOZE_KEY) || 0);
      if (snooze > now) return '';
      const last = localStorage.getItem(LAST_KEY);
      const base = last ? Date.parse(last) : Math.min(...recs.map((r) => Date.parse(r.createdAt) || now));
      if (now - base < 30 * 86400000) return '';
      return `<section class="bk-remind card">${U().meru('basket', 'bk-remind__meru', 'hop')}
        <div><p><strong>${last ? 'そろそろ控えを取りませんか？' : '記録の控えを取っておきませんか？'}</strong></p>
        <p>大切な記録と写真を守るために、1か月に1回くらいがおすすめです。</p>
        <div class="bk-remind__btns"><a class="btn btn--main" href="#backup">控えを取る</a><button type="button" class="btn btn--sub" id="bk-snooze">あとで</button></div></div></section>`;
    } catch (e) { return ''; }
  }
  async function mountReminder(el) {
    if (!el) return;
    el.innerHTML = await reminderHTML();
    const b = el.querySelector('#bk-snooze');
    if (b) b.addEventListener('click', () => { try { localStorage.setItem(SNOOZE_KEY, String(Date.now() + 7 * 86400000)); } catch (e) { /* なし */ } el.innerHTML = ''; });
  }

  return { render, renderBackup, mountReminder, leave: cleanup };
})();
