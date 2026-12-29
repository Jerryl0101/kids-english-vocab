// sync.js — 雲端存檔：輸入同一組存檔碼的裝置，自動同步 localStorage 裡 kev- 開頭的進度。
// 放在每一頁的 <head>，要比頁面自己的程式早載入。
// 每個 key 記下最後修改時間（kev-sync-meta），同步時新的蓋舊的；
// 怪獸圖鑑、經驗值、遊玩天數改成合併（取較大值／聯集），兩台都玩過也不會掉進度。
// 沒設定存檔碼就完全不連網，跟以前一樣只存在這台裝置。
(() => {
  const API = 'https://kids-vocab-beige.vercel.app/api/save';
  const CODE = 'kev-sync-code', META = 'kev-sync-meta', LAST = 'kev-sync-last', RELOADED = 'kev-sync-reloaded';
  const ls = window.localStorage;
  const rawSet = Storage.prototype.setItem;
  const synced = (k) => k.startsWith('kev-') && !k.startsWith('kev-sync-');
  const readJSON = (k, d) => { try { return JSON.parse(ls.getItem(k)) ?? d; } catch { return d; } };
  const getMeta = () => readJSON(META, {});
  const setMeta = (m) => rawSet.call(ls, META, JSON.stringify(m));
  const code = () => ls.getItem(CODE);

  // 記錄每個進度 key 的修改時間；玩的時候最多每分鐘上傳一次，離開頁面或切到別的 App 時立刻上傳
  let applying = false, timer = null, lastPush = 0;
  Storage.prototype.setItem = function (k, v) {
    rawSet.call(this, k, v);
    if (this === ls && !applying && synced(String(k))) {
      const m = getMeta(); m[k] = Date.now(); setMeta(m);
      if (code() && !timer) timer = setTimeout(() => { timer = null; sync(false); }, Math.max(5000, 60000 - (Date.now() - lastPush)));
    }
  };

  const snapshot = () => {
    const m = getMeta(), out = {};
    for (let i = 0; i < ls.length; i++) { const k = ls.key(i); if (synced(k)) out[k] = { v: ls.getItem(k), t: m[k] || 0 }; }
    return out;
  };

  let busy = false, status = '';
  async function sync(reloadOnChange, keepalive = false) {
    if (!code() || busy) return;
    busy = true; lastPush = Date.now();
    try {
      const res = await fetch(API, { method: 'POST', keepalive, headers: { 'content-type': 'application/json' }, body: JSON.stringify({ code: code(), data: snapshot() }) });
      if (!res.ok) throw new Error(res.status);
      const { data } = await res.json();
      let changed = false; const m = getMeta();
      applying = true;
      for (const [k, e] of Object.entries(data || {})) {
        if (!synced(k) || typeof e?.v !== 'string') continue;
        if (ls.getItem(k) !== e.v) { rawSet.call(ls, k, e.v); changed = true; }
        m[k] = e.t;
      }
      applying = false;
      setMeta(m);
      rawSet.call(ls, LAST, String(Date.now()));
      status = '';
      // 頁面一打開時拿到別台裝置的進度 → 重新整理一次，讓遊戲讀到新資料
      if (changed && reloadOnChange && !sessionStorage.getItem(RELOADED)) { sessionStorage.setItem(RELOADED, '1'); location.reload(); return; }
      if (!changed) sessionStorage.removeItem(RELOADED);
    } catch { applying = false; status = '暫時連不上，等一下會再試'; }
    finally { busy = false; render(); }
  }

  if (code()) sync(true);
  document.addEventListener('visibilitychange', () => { if (!code()) return; document.visibilityState === 'hidden' ? sync(false, true) : sync(true); });

  // ── 首頁的雲端存檔卡（只有頁面上有 #syncBox 才顯示）──
  const ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const newCode = () => Array.from(crypto.getRandomValues(new Uint8Array(6)), (b) => ABC[b % ABC.length]).join('');
  const fmt = (c) => c.slice(0, 3) + '-' + c.slice(3);
  let mode = '';

  function render() {
    const box = document.getElementById('syncBox');
    if (!box) return;
    const c = code(), last = Number(ls.getItem(LAST) || 0);
    const btn = 'px-4 py-2 rounded-full font-bold text-sm';
    if (c) {
      const when = last ? new Date(last).toLocaleString('zh-TW', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false }) : '還沒同步';
      box.innerHTML = `<div class="font-bold text-slate-700">☁️ 雲端存檔碼 <span class="font-mono text-lg tracking-widest text-sky-600">${fmt(c)}</span></div>
        <div class="text-xs text-slate-500 mt-1">${status || '上次同步：' + when}・換平板或手機時輸入這組碼就能接著玩</div>
        <div class="flex gap-2 justify-center mt-3"><button data-act="now" class="${btn} bg-sky-500 text-white">立即同步</button><button data-act="off" class="${btn} bg-slate-100 text-slate-500">這台不再同步</button></div>`;
    } else if (mode === 'join') {
      box.innerHTML = `<div class="font-bold text-slate-700">輸入另一台裝置上的存檔碼</div>
        <input id="syncInput" maxlength="7" autocomplete="off" class="mt-2 w-40 text-center font-mono text-xl tracking-widest uppercase border-2 border-sky-300 rounded-xl py-1" placeholder="ABC-123">
        <div class="text-xs text-rose-500 mt-1 min-h-4">${status}</div>
        <div class="flex gap-2 justify-center mt-2"><button data-act="join-go" class="${btn} bg-sky-500 text-white">確定</button><button data-act="back" class="${btn} bg-slate-100 text-slate-500">取消</button></div>`;
      document.getElementById('syncInput').focus();
    } else {
      box.innerHTML = `<div class="font-bold text-slate-700">☁️ 雲端存檔</div>
        <div class="text-xs text-slate-500 mt-1">平板、手機輪流玩，怪獸和進度都能帶著走</div>
        <div class="text-xs text-rose-500 min-h-4">${status}</div>
        <div class="flex gap-2 justify-center mt-2"><button data-act="new" class="${btn} bg-sky-500 text-white">建立存檔碼</button><button data-act="join" class="${btn} bg-white border-2 border-sky-300 text-sky-600">我已經有存檔碼</button></div>`;
    }
  }

  document.addEventListener('click', async (ev) => {
    const act = ev.target.closest?.('#syncBox [data-act]')?.dataset.act;
    if (!act) return;
    status = '';
    if (act === 'now') return sync(true);
    if (act === 'off') { if (confirm('這台裝置不再同步？（進度還是會留在這台）')) { ls.removeItem(CODE); ls.removeItem(LAST); } return render(); }
    if (act === 'join' || act === 'back') { mode = act === 'join' ? 'join' : ''; return render(); }
    if (act === 'new') {
      const c = newCode();
      const m = getMeta(), now = Date.now();
      for (const k of Object.keys(snapshot())) m[k] = now;   // 這台的進度當作最新的
      setMeta(m);
      rawSet.call(ls, CODE, c);
      return sync(false);
    }
    if (act === 'join-go') {
      const c = (document.getElementById('syncInput').value || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
      if (c.length !== 6) { status = '存檔碼是 6 個英文字母或數字'; return render(); }
      try {
        const r = await (await fetch(`${API}?code=${c}`)).json();
        if (!r.exists) { status = '找不到這個存檔碼，再檢查一次'; return render(); }
      } catch { status = '暫時連不上，等一下再試'; return render(); }
      mode = '';
      rawSet.call(ls, CODE, c);
      return sync(true);
    }
  });
  document.addEventListener('keydown', (ev) => { if (ev.key === 'Enter' && ev.target.id === 'syncInput') document.querySelector('#syncBox [data-act="join-go"]').click(); });
  document.addEventListener('DOMContentLoaded', render);
})();
