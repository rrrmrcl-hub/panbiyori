/* =========================================================
   パン日和：コラージュ（第3段階）
   記録の写真を組み合わせて「パン日記」の画像を作ります。
   ・形はたて長（4：5）＝ 横1080 × 縦1350 ピクセル
   ・6種類のレイアウト、名前・日付・コメント、背景色、フレーム
   ・飾り（メルちゃん・仲間たち・アイコン・ハートやキラキラ）を置いて動かせる
   ・できた画像は記録に保存し、端末への保存やInstagramへの共有ができる
   ========================================================= */
const PanCollage = (function () {
  'use strict';
  const U = () => window.PanUI;
  const W = 1080, H = 1350, PAD = 44;

  const LAYOUTS = [
    { id: 'one',   name: '1枚',          need: 1 },
    { id: 'two-h', name: '2枚 横並び',   need: 2 },
    { id: 'two-v', name: '2枚 縦並び',   need: 2 },
    { id: 'three', name: '3枚',          need: 3 },
    { id: 'four',  name: '4枚',          need: 4 },
    { id: 'main',  name: 'メイン＋小さな写真', need: 4 }
  ];
  const BG_COLORS = [
    { c: '#FFF8EC', n: 'ミルク' }, { c: '#FBE3DF', n: 'ピンク' }, { c: '#E6EFDD', n: 'セージ' },
    { c: '#FBF0D2', n: 'こむぎ' }, { c: '#FFFFFF', n: 'しろ' }, { c: '#8B5A2B', n: 'パンブラウン' }
  ];
  const FRAMES = [
    { id: 'none', n: 'なし' }, { id: 'round', n: 'まるい角' }, { id: 'stitch', n: 'ステッチ' }, { id: 'tape', n: 'マスキングテープ' }
  ];
  const STICKERS = {
    meru: { n: 'メルちゃん', items: Object.keys(MERU_POSES).map((k) => `img/meru/meru_${k}.png`) },
    friends: { n: '仲間たち', items: ['komugi', 'shokupan', 'croissant', 'melonpan', 'bagel', 'france', 'campagne', 'koneko', 'hiyoko'].map((k) => `img/chara/${k}.png`) },
    icons: { n: 'パン・道具', items: ['shokupan', 'croissant', 'melonpan', 'bagel', 'baguette', 'campagne', 'cinnamon', 'pretzel', 'muffin', 'flour', 'bowl', 'rollingpin', 'mitten', 'oven', 'scale', 'timer', 'komugi-read', 'komugi-good'].map((k) => `img/icons/${k}.png`) },
    shapes: { n: 'ハート・キラキラ', items: ['shape:heart:#F08CA0', 'shape:heart:#E8667E', 'shape:sparkle:#F2C14E', 'shape:star:#F2C14E', 'shape:flower:#F5C6C0', 'shape:dots:#E9C98B'] }
  };

  let st = null;            // 作っているコラージュの状態
  const imgCache = new Map();

  function loadImg(src) {
    if (imgCache.has(src)) return imgCache.get(src);
    const p = new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; });
    imgCache.set(src, p);
    return p;
  }

  /* ---------- レイアウトの計算（写真を置く四角の位置） ---------- */
  function bandHeight() {
    const t = st.text;
    if (!t.showName && !t.showDate && !t.showComment) return 0;
    let h = 40;
    if (t.showName || t.showDate) h += 76;
    if (t.showComment && t.comment.trim()) h += 2 * 50;
    return h;
  }
  function slotRects() {
    const gap = st.frame === 'none' ? 14 : 22;
    const band = bandHeight();
    const x = PAD, y = PAD, w = W - PAD * 2, h = H - PAD * 2 - (band ? band + gap : 0);
    const half = (len) => (len - gap) / 2;
    switch (st.layout) {
      case 'one': return [[x, y, w, h]];
      case 'two-h': return [[x, y, half(w), h], [x + half(w) + gap, y, half(w), h]];
      case 'two-v': return [[x, y, w, half(h)], [x, y + half(h) + gap, w, half(h)]];
      case 'three': { const top = h * 0.58; const bh = h - top - gap; return [[x, y, w, top], [x, y + top + gap, half(w), bh], [x + half(w) + gap, y + top + gap, half(w), bh]]; }
      case 'four': return [[x, y, half(w), half(h)], [x + half(w) + gap, y, half(w), half(h)], [x, y + half(h) + gap, half(w), half(h)], [x + half(w) + gap, y + half(h) + gap, half(w), half(h)]];
      case 'main': { const top = h * 0.7; const sw = (w - gap * 2) / 3; const sh = h - top - gap; return [[x, y, w, top]].concat([0, 1, 2].map((i) => [x + i * (sw + gap), y + top + gap, sw, sh])); }
      default: return [[x, y, w, h]];
    }
  }

  /* ---------- 描く ---------- */
  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }
  function drawCover(ctx, img, x, y, w, h) {
    const s = Math.max(w / img.width, h / img.height);
    const sw = w / s, sh = h / s;
    ctx.drawImage(img, (img.width - sw) / 2, (img.height - sh) / 2, sw, sh, x, y, w, h);
  }
  function drawShape(ctx, shape, color, cx, cy, size) {
    ctx.save(); ctx.translate(cx, cy); ctx.fillStyle = color; ctx.strokeStyle = '#8B5A2B'; ctx.lineWidth = size * 0.04;
    const r = size / 2;
    ctx.beginPath();
    if (shape === 'heart') {
      ctx.moveTo(0, r * 0.75);
      ctx.bezierCurveTo(-r * 1.25, -r * 0.1, -r * 0.55, -r * 1.05, 0, -r * 0.35);
      ctx.bezierCurveTo(r * 0.55, -r * 1.05, r * 1.25, -r * 0.1, 0, r * 0.75);
      ctx.fill(); ctx.stroke();
    } else if (shape === 'sparkle') {
      ctx.moveTo(0, -r); ctx.quadraticCurveTo(r * 0.12, -r * 0.12, r, 0); ctx.quadraticCurveTo(r * 0.12, r * 0.12, 0, r);
      ctx.quadraticCurveTo(-r * 0.12, r * 0.12, -r, 0); ctx.quadraticCurveTo(-r * 0.12, -r * 0.12, 0, -r); ctx.fill();
    } else if (shape === 'star') {
      for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5; const rr = i % 2 ? r * 0.45 : r; ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); }
      ctx.closePath(); ctx.fill(); ctx.stroke();
    } else if (shape === 'flower') {
      for (let i = 0; i < 5; i++) { const a = i * Math.PI * 2 / 5; ctx.moveTo(Math.cos(a) * r * 0.5 + r * 0.42, Math.sin(a) * r * 0.5); ctx.arc(Math.cos(a) * r * 0.5, Math.sin(a) * r * 0.5, r * 0.42, 0, Math.PI * 2); }
      ctx.fill(); ctx.beginPath(); ctx.fillStyle = '#F2C14E'; ctx.arc(0, 0, r * 0.3, 0, Math.PI * 2); ctx.fill();
    } else if (shape === 'dots') {
      [[-0.5, -0.3, 0.22], [0.4, -0.5, 0.15], [0.2, 0.35, 0.26], [-0.45, 0.5, 0.12]].forEach(([dx, dy, rr]) => { ctx.moveTo(dx * r + rr * r, dy * r); ctx.arc(dx * r, dy * r, rr * r, 0, Math.PI * 2); });
      ctx.fill();
    }
    ctx.restore();
  }
  function wrapLines(ctx, text, maxW, maxLines) {
    const lines = []; let cur = '';
    for (const ch of text.replace(/\n/g, ' ')) {
      if (ctx.measureText(cur + ch).width > maxW) { lines.push(cur); cur = ch; if (lines.length === maxLines) break; }
      else cur += ch;
    }
    if (lines.length < maxLines && cur) lines.push(cur);
    if (lines.length === maxLines && lines.join('').length < text.replace(/\n/g, ' ').length) {
      let l = lines[maxLines - 1];
      while (l && ctx.measureText(l + '…').width > maxW) l = l.slice(0, -1);
      lines[maxLines - 1] = l + '…';
    }
    return lines;
  }

  async function draw(ctx, forExport) {
    const dark = st.bg === '#8B5A2B';
    ctx.fillStyle = st.bg; ctx.fillRect(0, 0, W, H);
    const rects = slotRects();
    const radius = st.frame === 'round' ? 34 : st.frame === 'tape' ? 6 : 10;

    for (let i = 0; i < rects.length; i++) {
      const [x, y, w, h] = rects[i];
      const bmp = st.bitmaps[st.slots[i]];
      ctx.save();
      if (st.frame === 'round' || st.frame === 'tape') {
        ctx.fillStyle = '#fff'; roundRect(ctx, x - 10, y - 10, w + 20, h + 20, radius + 8);
        ctx.shadowColor = 'rgba(107,66,32,.18)'; ctx.shadowBlur = 18; ctx.shadowOffsetY = 6; ctx.fill(); ctx.shadowColor = 'transparent';
      }
      roundRect(ctx, x, y, w, h, radius); ctx.clip();
      if (bmp) drawCover(ctx, bmp, x, y, w, h);
      else { ctx.fillStyle = '#EFE3CF'; ctx.fillRect(x, y, w, h); }
      ctx.restore();
      if (!bmp && !forExport) {
        ctx.fillStyle = '#A0866F'; ctx.font = '700 34px "M PLUS Rounded 1c", sans-serif'; ctx.textAlign = 'center';
        ctx.fillText('写真をえらんでね', x + w / 2, y + h / 2);
      }
      if (st.frame === 'stitch') {
        ctx.save(); ctx.setLineDash([14, 10]); ctx.lineWidth = 4; ctx.strokeStyle = dark ? '#FFF8EC' : '#FFFFFF';
        roundRect(ctx, x + 14, y + 14, w - 28, h - 28, radius); ctx.stroke(); ctx.restore();
      }
      if (st.frame === 'tape') {
        const tape = (tx, ty, rot) => { ctx.save(); ctx.translate(tx, ty); ctx.rotate(rot); ctx.fillStyle = 'rgba(245,198,192,.85)'; ctx.fillRect(-60, -18, 120, 36); ctx.restore(); };
        tape(x + 30, y + 6, -0.6); tape(x + w - 30, y + 6, 0.6);
      }
      if (!forExport && st.selSlot === i) {
        ctx.save(); ctx.lineWidth = 8; ctx.strokeStyle = '#E8667E'; roundRect(ctx, x + 4, y + 4, w - 8, h - 8, radius); ctx.stroke(); ctx.restore();
      }
    }

    // 名前・日付・コメントの帯
    const band = bandHeight();
    if (band) {
      const by = H - PAD - band;
      ctx.fillStyle = dark ? 'rgba(255,248,236,.12)' : 'rgba(255,255,255,.78)';
      roundRect(ctx, PAD, by, W - PAD * 2, band, 30); ctx.fill();
      const ink = dark ? '#FFF8EC' : '#6B4220';
      let ty = by + 24;
      ctx.textBaseline = 'top';
      if (st.text.showName || st.text.showDate) {
        if (st.text.showName) {
          ctx.fillStyle = ink; ctx.textAlign = 'left'; ctx.font = '700 58px "M PLUS Rounded 1c", sans-serif';
          const nm = wrapLines(ctx, st.text.name, W - PAD * 2 - 60 - (st.text.showDate ? 300 : 0), 1)[0] || '';
          ctx.fillText(nm, PAD + 34, ty);
        }
        if (st.text.showDate) {
          ctx.fillStyle = dark ? '#E9C98B' : '#A0703F'; ctx.textAlign = 'right'; ctx.font = '700 36px "M PLUS Rounded 1c", sans-serif';
          ctx.fillText(st.text.date, W - PAD - 34, ty + 16);
        }
        ty += 76;
      }
      if (st.text.showComment && st.text.comment.trim()) {
        ctx.fillStyle = ink; ctx.textAlign = 'left'; ctx.font = '500 38px "M PLUS Rounded 1c", sans-serif';
        wrapLines(ctx, st.text.comment.trim(), W - PAD * 2 - 68, 2).forEach((l, i) => ctx.fillText(l, PAD + 34, ty + i * 50));
      }
      ctx.textBaseline = 'alphabetic';
    }

    // 飾り
    for (let i = 0; i < st.stickers.length; i++) {
      const s = st.stickers[i];
      if (s.kind === 'shape') drawShape(ctx, s.shape, s.color, s.x, s.y, s.size);
      else {
        const im = await loadImg(s.src);
        const h2 = s.size * im.height / im.width;
        ctx.drawImage(im, s.x - s.size / 2, s.y - h2 / 2, s.size, h2);
      }
      if (!forExport && st.selSticker === i) {
        const b = stickerBox(s);
        ctx.save(); ctx.setLineDash([12, 8]); ctx.lineWidth = 5; ctx.strokeStyle = '#E8667E'; ctx.strokeRect(b[0], b[1], b[2], b[3]); ctx.restore();
      }
    }
  }

  function stickerBox(s) {
    if (s.kind === 'shape') return [s.x - s.size / 2, s.y - s.size / 2, s.size, s.size];
    const ratio = s.ratio || 1;
    const h = s.size * ratio;
    return [s.x - s.size / 2, s.y - h / 2, s.size, h];
  }

  let drawing = false, again = false;
  async function redraw() {
    if (drawing) { again = true; return; }
    drawing = true;
    const cv = document.getElementById('cl-canvas');
    if (cv) await draw(cv.getContext('2d'), false);
    drawing = false;
    if (again) { again = false; redraw(); }
  }

  /* ---------- 画面 ---------- */
  async function render(recId) {
    const { app, topBar, esc, meru } = U();
    topBar('コラージュを作る');
    app.innerHTML = `<div class="rec-loading">${meru('run2', 'rec-loading__meru', 'trot')}<p>写真を準備しています…</p></div>`;
    const rec = await PanDB.getRecord(recId).catch(() => null);
    if (!rec || !(rec.photos || []).length) {
      app.innerHTML = `<div class="rec-empty card">${meru('surprise', 'rec-empty__meru')}<p class="bubble bubble--small">コラージュには写真が1枚以上必要です。記録に写真を追加してから作ってみてくださいね。</p></div>
        <a class="btn btn--main" href="#rec-${esc(recId)}">記録にもどる</a>`;
      return;
    }
    try { await document.fonts.load('700 58px "M PLUS Rounded 1c"'); await document.fonts.load('500 38px "M PLUS Rounded 1c"'); } catch (e) { /* 読み込めなくても続ける */ }

    const bitmaps = [], thumbs = [];
    for (const pid of rec.photos) {
      const p = await PanDB.getPhoto(pid);
      if (!p) continue;
      try { bitmaps.push(await createImageBitmap(p.blob)); } catch (e) { bitmaps.push(await createImageBitmap(p.thumb)); }
      thumbs.push(URL.createObjectURL(p.thumb));
    }
    const n = bitmaps.length;
    const layout = n >= 4 ? 'four' : n === 3 ? 'three' : n === 2 ? 'two-h' : 'one';
    const [y, m, d] = (rec.date || '').split('-').map(Number);
    st = {
      recId, rec, bitmaps, thumbs, layout, bg: '#FFF8EC', frame: 'round',
      slots: [0, 1, 2, 3].map((i) => i % n), selSlot: -1, selSticker: -1, stickers: [], tab: 'meru',
      text: { showName: true, showDate: true, showComment: !!rec.comment, name: rec.name, date: y ? `${y}.${m}.${d}` : '', comment: rec.comment || '' }
    };
    drawUI();
  }

  function drawUI() {
    const { app, esc, meru } = U();
    const sel = st.selSticker >= 0;
    app.innerHTML = `
      <div class="cl">
        <div class="cl-preview card"><canvas id="cl-canvas" width="${W}" height="${H}" aria-label="コラージュのできあがり見本"></canvas></div>
        <p class="rec-hint">写真の枠をタップして、下の写真をえらぶと入れかわります。飾りは指で動かせます。</p>

        <div class="cl-sticker-tools ${sel ? '' : 'is-hidden'}" id="cl-stools" aria-label="えらんだ飾りの操作">
          <button type="button" class="cl-tool" data-st="smaller">小さく</button>
          <button type="button" class="cl-tool" data-st="bigger">大きく</button>
          <button type="button" class="cl-tool" data-st="front">いちばん前へ</button>
          <button type="button" class="cl-tool cl-tool--del" data-st="delete">はずす</button>
        </div>

        <section class="card cl-sec">
          <h2 class="cl-h">使う写真</h2>
          <div class="cl-photos">${st.thumbs.map((u, i) => `<button type="button" class="cl-photo" data-photo="${i}" aria-label="${i + 1}枚目の写真"><img src="${u}" alt=""></button>`).join('')}</div>
          <p class="rec-hint" id="cl-slot-msg">${st.selSlot >= 0 ? `${st.selSlot + 1}番目の枠をえらんでいます。入れたい写真をタップしてください。` : '写真の枠をタップすると、入れる写真を変えられます。'}</p>
        </section>

        <section class="card cl-sec">
          <h2 class="cl-h">レイアウト</h2>
          <div class="cl-grid3">${LAYOUTS.map((l) => `<button type="button" class="cl-opt ${st.layout === l.id ? 'is-on' : ''}" data-layout="${l.id}" aria-pressed="${st.layout === l.id}">${layoutIcon(l.id)}<span>${l.name}</span></button>`).join('')}</div>
        </section>

        <section class="card cl-sec">
          <h2 class="cl-h">文字</h2>
          <label class="cl-check"><input type="checkbox" data-show="showName" ${st.text.showName ? 'checked' : ''}> パンの名前</label>
          <input class="input" data-text="name" value="${esc(st.text.name)}">
          <label class="cl-check"><input type="checkbox" data-show="showDate" ${st.text.showDate ? 'checked' : ''}> 日付</label>
          <input class="input" data-text="date" value="${esc(st.text.date)}">
          <label class="cl-check"><input type="checkbox" data-show="showComment" ${st.text.showComment ? 'checked' : ''}> コメント（2行まで）</label>
          <textarea class="input" data-text="comment" rows="2">${esc(st.text.comment)}</textarea>
        </section>

        <section class="card cl-sec">
          <h2 class="cl-h">背景の色</h2>
          <div class="cl-colors">${BG_COLORS.map((b) => `<button type="button" class="cl-color ${st.bg === b.c ? 'is-on' : ''}" data-bg="${b.c}" style="background:${b.c}" aria-label="${b.n}" aria-pressed="${st.bg === b.c}"></button>`).join('')}</div>
          <h2 class="cl-h">フレーム</h2>
          <div class="cl-grid2">${FRAMES.map((f) => `<button type="button" class="cl-opt cl-opt--text ${st.frame === f.id ? 'is-on' : ''}" data-frame="${f.id}" aria-pressed="${st.frame === f.id}">${f.n}</button>`).join('')}</div>
        </section>

        <section class="card cl-sec">
          <h2 class="cl-h">飾りをのせる</h2>
          <div class="seg seg--4">${Object.entries(STICKERS).map(([k, v]) => `<button type="button" class="seg__btn ${st.tab === k ? 'is-on' : ''}" data-tab="${k}">${v.n}</button>`).join('')}</div>
          <div class="cl-stickers">${STICKERS[st.tab].items.map((s) => s.startsWith('shape:')
            ? `<button type="button" class="cl-sticker" data-add="${s}" aria-label="飾りを追加">${shapeIcon(s)}</button>`
            : `<button type="button" class="cl-sticker" data-add="${s}" aria-label="飾りを追加"><img src="${s}" alt="" loading="lazy"></button>`).join('')}</div>
          <p class="rec-hint">タップすると真ん中に置かれます。</p>
        </section>

        <div class="cl-save">
          ${meru('chef', 'cl-save__meru')}
          <button type="button" class="btn btn--main" id="cl-save">できあがり！保存する</button>
        </div>
        <a class="btn btn--sub" href="#rec-${esc(st.recId)}">やめて記録にもどる</a>
      </div>`;
    bindUI();
    redraw();
  }

  function layoutIcon(id) {
    const r = (x, y, w, h) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="2"/>`;
    const m = {
      one: r(3, 3, 26, 26), 'two-h': r(3, 3, 12, 26) + r(17, 3, 12, 26), 'two-v': r(3, 3, 26, 12) + r(3, 17, 26, 12),
      three: r(3, 3, 26, 14) + r(3, 19, 12, 10) + r(17, 19, 12, 10), four: r(3, 3, 12, 12) + r(17, 3, 12, 12) + r(3, 17, 12, 12) + r(17, 17, 12, 12),
      main: r(3, 3, 26, 17) + r(3, 22, 7.5, 7) + r(12.25, 22, 7.5, 7) + r(21.5, 22, 7.5, 7)
    };
    return `<svg viewBox="0 0 32 32" class="cl-lay" aria-hidden="true">${m[id]}</svg>`;
  }
  function shapeIcon(s) {
    const [, shape, color] = s.split(':');
    const c = document.createElement('canvas'); c.width = c.height = 96;
    drawShape(c.getContext('2d'), shape, color, 48, 48, 76);
    return `<img src="${c.toDataURL()}" alt="">`;
  }

  function bindUI() {
    const root = U().app;
    const cv = document.getElementById('cl-canvas');

    root.querySelectorAll('[data-layout]').forEach((b) => b.addEventListener('click', () => { st.layout = b.dataset.layout; st.selSlot = -1; drawUI(); }));
    root.querySelectorAll('[data-bg]').forEach((b) => b.addEventListener('click', () => { st.bg = b.dataset.bg; drawUI(); }));
    root.querySelectorAll('[data-frame]').forEach((b) => b.addEventListener('click', () => { st.frame = b.dataset.frame; drawUI(); }));
    root.querySelectorAll('[data-tab]').forEach((b) => b.addEventListener('click', () => { st.tab = b.dataset.tab; drawUI(); }));
    root.querySelectorAll('[data-show]').forEach((c) => c.addEventListener('change', () => { st.text[c.dataset.show] = c.checked; redraw(); }));
    root.querySelectorAll('[data-text]').forEach((c) => c.addEventListener('input', () => { st.text[c.dataset.text] = c.value; redraw(); }));

    root.querySelectorAll('[data-photo]').forEach((b) => b.addEventListener('click', () => {
      const i = Number(b.dataset.photo);
      const slot = st.selSlot >= 0 ? st.selSlot : 0;
      st.slots[slot] = i;
      st.selSlot = -1;
      document.getElementById('cl-slot-msg').textContent = `${slot + 1}番目の枠に${i + 1}枚目の写真を入れました。`;
      redraw();
    }));

    root.querySelectorAll('[data-add]').forEach((b) => b.addEventListener('click', async () => {
      const v = b.dataset.add;
      let s;
      if (v.startsWith('shape:')) { const [, shape, color] = v.split(':'); s = { kind: 'shape', shape, color, x: W / 2, y: H / 2, size: 130 }; }
      else { const im = await loadImg(v); s = { kind: 'img', src: v, x: W / 2, y: H / 2, size: 260, ratio: im.height / im.width }; }
      st.stickers.push(s);
      st.selSticker = st.stickers.length - 1;
      drawUI();
      cv.scrollIntoView ? document.getElementById('cl-canvas').scrollIntoView({ block: 'center', behavior: 'smooth' }) : null;
    }));

    root.querySelectorAll('[data-st]').forEach((b) => b.addEventListener('click', () => {
      const i = st.selSticker; if (i < 0) return;
      const s = st.stickers[i];
      if (b.dataset.st === 'smaller') s.size = Math.max(50, s.size * 0.8);
      if (b.dataset.st === 'bigger') s.size = Math.min(900, s.size * 1.25);
      if (b.dataset.st === 'front') { st.stickers.splice(i, 1); st.stickers.push(s); st.selSticker = st.stickers.length - 1; }
      if (b.dataset.st === 'delete') { st.stickers.splice(i, 1); st.selSticker = -1; document.getElementById('cl-stools').classList.add('is-hidden'); }
      redraw();
    }));

    // 見本の上での操作：飾りを動かす／写真の枠をえらぶ
    const pos = (e) => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) * W / r.width, (e.clientY - r.top) * H / r.height]; };
    let drag = null;
    cv.addEventListener('pointerdown', (e) => {
      const [px, py] = pos(e);
      for (let i = st.stickers.length - 1; i >= 0; i--) {
        const [bx, by, bw, bh] = stickerBox(st.stickers[i]);
        if (px >= bx && px <= bx + bw && py >= by && py <= by + bh) {
          st.selSticker = i; st.selSlot = -1;
          drag = { i, dx: px - st.stickers[i].x, dy: py - st.stickers[i].y };
          cv.setPointerCapture(e.pointerId);
          document.getElementById('cl-stools').classList.remove('is-hidden');
          redraw();
          return;
        }
      }
      st.selSticker = -1;
      document.getElementById('cl-stools').classList.add('is-hidden');
      const rects = slotRects();
      const hit = rects.findIndex(([x, y, w, h]) => px >= x && px <= x + w && py >= y && py <= y + h);
      st.selSlot = hit === st.selSlot ? -1 : hit;
      document.getElementById('cl-slot-msg').textContent = st.selSlot >= 0 ? `${st.selSlot + 1}番目の枠をえらんでいます。入れたい写真をタップしてください。` : '写真の枠をタップすると、入れる写真を変えられます。';
      redraw();
    });
    cv.addEventListener('pointermove', (e) => {
      if (!drag) return;
      e.preventDefault();
      const [px, py] = pos(e);
      const s = st.stickers[drag.i];
      s.x = Math.min(W, Math.max(0, px - drag.dx)); s.y = Math.min(H, Math.max(0, py - drag.dy));
      redraw();
    });
    const end = () => { drag = null; };
    cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end);

    document.getElementById('cl-save').addEventListener('click', save);
  }

  async function save() {
    const btn = document.getElementById('cl-save');
    btn.disabled = true; btn.textContent = '画像を作っています…';
    try {
      const c = document.createElement('canvas'); c.width = W; c.height = H;
      await draw(c.getContext('2d'), true);
      const blob = await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.95));
      const file = new File([blob], 'panbiyori-collage.jpg', { type: 'image/jpeg' });
      const pid = await PanDB.addPhoto(file);
      const rec = await PanDB.getRecord(st.recId);
      rec.collages = (rec.collages || []).concat(pid);
      await PanDB.saveRecord(rec);
      const id = st.recId;
      st.thumbs.forEach((u) => URL.revokeObjectURL(u));
      st = null;
      U().alertBox('コラージュができました！', 'jump');
      location.hash = `#rec-${id}`;
    } catch (e) {
      btn.disabled = false; btn.textContent = 'できあがり！保存する';
      U().alertBox('保存できませんでした。端末の空き容量を確かめてください。');
    }
  }

  return { render, leave() { if (st) { st.thumbs.forEach((u) => URL.revokeObjectURL(u)); st = null; } } };
})();
