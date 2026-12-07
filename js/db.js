/* =========================================================
   パン日和：端末の中にデータを保存するしくみ（IndexedDB）
   IndexedDB は、写真のような大きなデータも保存できる
   ブラウザの中の保存場所です。

   ・records … パンの記録（名前・日付・コメントなど）
   ・photos  … 写真（原本と、一覧用の小さい画像）
   写真は localStorage には入れません（容量が小さいため）。
   ========================================================= */
const PanDB = (function () {
  'use strict';
  const DB_NAME = 'panbiyori';
  const DB_VERSION = 2;   // 2：自分のレシピ（myrecipes）を追加
  let dbPromise = null;

  function open() {
    if (dbPromise) return dbPromise;
    dbPromise = new Promise((resolve, reject) => {
      if (!('indexedDB' in window)) { reject(new Error('この端末では保存の機能が使えません')); return; }
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains('records')) {
          const s = db.createObjectStore('records', { keyPath: 'id' });
          s.createIndex('date', 'date');
        }
        if (!db.objectStoreNames.contains('photos')) db.createObjectStore('photos', { keyPath: 'id' });
        if (!db.objectStoreNames.contains('myrecipes')) db.createObjectStore('myrecipes', { keyPath: 'id' });
      };
      req.onsuccess = () => { const db = req.result; db.onversionchange = () => db.close(); resolve(db); };
      req.onerror = () => reject(req.error || new Error('保存場所を開けませんでした'));
    });
    return dbPromise;
  }

  // 1回の読み書きをまとめて行う小さな道具
  async function tx(stores, mode, fn) {
    const db = await open();
    return new Promise((resolve, reject) => {
      const t = db.transaction(stores, mode);
      let result;
      Promise.resolve(fn(t)).then((r) => { result = r; }).catch(reject);
      t.oncomplete = () => resolve(result);
      t.onerror = () => reject(t.error || new Error('保存に失敗しました'));
      t.onabort = () => reject(t.error || new Error('保存が中断されました（容量が足りない可能性があります）'));
    });
  }
  const req2p = (r) => new Promise((res, rej) => { r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });

  const newId = (prefix) => prefix + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

  // 一覧用の小さい画像を作る（原本はそのまま保存し、こちらは表示を軽くするためだけに使う）
  async function makeThumb(blob, size = 480) {
    try {
      const bmp = await createImageBitmap(blob);
      const scale = Math.min(1, size / Math.max(bmp.width, bmp.height));
      const w = Math.round(bmp.width * scale), h = Math.round(bmp.height * scale);
      const c = document.createElement('canvas');
      c.width = w; c.height = h;
      c.getContext('2d').drawImage(bmp, 0, 0, w, h);
      const thumb = await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.88));
      return { thumb, width: bmp.width, height: bmp.height };
    } catch (e) {
      return { thumb: blob, width: 0, height: 0 };   // 作れないときは原本を使う
    }
  }

  return {
    newId,

    async addPhoto(file) {
      const id = newId('p');
      const { thumb, width, height } = await makeThumb(file);
      const photo = { id, blob: file, thumb, type: file.type || 'image/jpeg', width, height, createdAt: new Date().toISOString() };
      await tx(['photos'], 'readwrite', (t) => t.objectStore('photos').put(photo));
      return id;
    },

    async getPhoto(id) {
      return tx(['photos'], 'readonly', (t) => req2p(t.objectStore('photos').get(id)));
    },

    async deletePhotos(ids) {
      if (!ids.length) return;
      return tx(['photos'], 'readwrite', (t) => { const s = t.objectStore('photos'); ids.forEach((id) => s.delete(id)); });
    },

    async saveRecord(rec) {
      const now = new Date().toISOString();
      const data = { ...rec, id: rec.id || newId('r'), createdAt: rec.createdAt || now, updatedAt: now };
      await tx(['records'], 'readwrite', (t) => t.objectStore('records').put(data));
      return data;
    },

    async getRecord(id) {
      return tx(['records'], 'readonly', (t) => req2p(t.objectStore('records').get(id)));
    },

    async listRecords() {
      const list = await tx(['records'], 'readonly', (t) => req2p(t.objectStore('records').getAll()));
      return (list || []).sort((a, b) => (b.date + b.createdAt).localeCompare(a.date + a.createdAt));
    },

    // 記録を消すときは、その記録の写真も一緒に消す
    async deleteRecord(id) {
      const rec = await this.getRecord(id);
      await tx(['records', 'photos'], 'readwrite', (t) => {
        t.objectStore('records').delete(id);
        (rec && rec.photos || []).concat(rec && rec.collages || []).forEach((p) => t.objectStore('photos').delete(p));
      });
    },

    // 自分のレシピ（写真はphotosに保存し、idだけを持つ）
    async saveMyRecipe(r) {
      const now = new Date().toISOString();
      const data = { ...r, id: r.id || newId('m'), createdAt: r.createdAt || now, updatedAt: now };
      await tx(['myrecipes'], 'readwrite', (t) => t.objectStore('myrecipes').put(data));
      return data;
    },
    async getMyRecipe(id) {
      return tx(['myrecipes'], 'readonly', (t) => req2p(t.objectStore('myrecipes').get(id)));
    },
    async listMyRecipes() {
      const list = await tx(['myrecipes'], 'readonly', (t) => req2p(t.objectStore('myrecipes').getAll()));
      return (list || []).sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || ''));
    },
    async deleteMyRecipe(id) {
      const r = await this.getMyRecipe(id);
      await tx(['myrecipes', 'photos'], 'readwrite', (t) => {
        t.objectStore('myrecipes').delete(id);
        if (r && r.photo) t.objectStore('photos').delete(r.photo);
      });
    },

    // 端末の空き容量の目安（わかる端末だけ）
    async usage() {
      try { return navigator.storage && navigator.storage.estimate ? await navigator.storage.estimate() : null; }
      catch (e) { return null; }
    },

    // バックアップ用：ある保管場所の中身をぜんぶ取り出す／そのまま入れる
    async listAll(store) {
      return tx([store], 'readonly', (t) => req2p(t.objectStore(store).getAll())).then((l) => l || []);
    },
    async allKeys(store) {
      return tx([store], 'readonly', (t) => req2p(t.objectStore(store).getAllKeys())).then((l) => new Set(l || []));
    },
    async putAll(store, items) {
      if (!items.length) return;
      return tx([store], 'readwrite', (t) => { const s = t.objectStore(store); items.forEach((x) => s.put(x)); });
    },

    // 写真が消されにくくなるようブラウザにお願いする（対応している端末だけ）
    async persist() {
      try { return navigator.storage && navigator.storage.persist ? await navigator.storage.persist() : false; }
      catch (e) { return false; }
    }
  };
})();
