/* =========================================================
   顺路 · 网络同步适配层
   - 有 /api/state 时：启动拉取共享数据，localStorage 写入自动同步
   - 没有后端时：静默退回本地 localStorage 模式
   - 由 Android WebView / 浏览器加载同一台服务器时使用
   ========================================================= */
(function () {
  'use strict';

  const SYNC_KEYS = [
    'shunlu.student.v3',
    'shunlu.accounts.v1',
    'shunlu.support.v1',
    'shunlu.applications.v1',
    'shunlu.mail.v1',
    'shunlu.runner.data.v1'
  ];
  const KEY_SET = new Set(SYNC_KEYS);
  const API = (localStorage.getItem('shunlu.apiBase') || window.SHUNLU_API_BASE || '').replace(/\/$/, '');
  const originalSet = Storage.prototype.setItem;
  let applying = false;
  let online = false;
  const timers = {};

  function readLocal(key) {
    try { return localStorage.getItem(key); } catch (e) { return null; }
  }

  function applyRemote(state) {
    applying = true;
    SYNC_KEYS.forEach(key => {
      if (!Object.prototype.hasOwnProperty.call(state, key)) return;
      const next = JSON.stringify(state[key]);
      const prev = readLocal(key);
      if (prev === next) return;
      originalSet.call(localStorage, key, next);
      try {
        window.dispatchEvent(new StorageEvent('storage', { key, newValue: next, oldValue: prev, storageArea: localStorage }));
      } catch (e) { /* 旧 WebView 不支持时不影响下次刷新 */ }
    });
    applying = false;
  }

  function pushKey(key, value) {
    if (!online || applying) return;
    clearTimeout(timers[key]);
    timers[key] = setTimeout(() => {
      try {
        const parsed = JSON.parse(value);
        fetch(API + '/api/state/' + encodeURIComponent(key), {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ value: parsed })
        }).catch(() => {});
      } catch (e) {}
    }, 220);
  }

  // 启动时同步读取共享数据，保证 store.init 拿到的是服务端快照
  if (/^https?:$/.test(location.protocol)) {
    try {
      const xhr = new XMLHttpRequest();
      xhr.open('GET', API + '/api/state', false);
      xhr.send(null);
      if (xhr.status === 200) {
        const state = JSON.parse(xhr.responseText || '{}');
        online = true;
        if (state && typeof state === 'object') applyRemote(state);
        // 服务端还没有数据时，用当前设备的数据初始化
        SYNC_KEYS.forEach(key => {
          const value = readLocal(key);
          if (value && !Object.prototype.hasOwnProperty.call(state, key)) {
            try {
              const parsed = JSON.parse(value);
              fetch(API + '/api/state/' + encodeURIComponent(key), {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ value: parsed })
              }).catch(() => {});
            } catch (e) {}
          }
        });
      }
    } catch (e) {
      online = false;
    }
  }

  Storage.prototype.setItem = function (key, value) {
    originalSet.call(this, key, value);
    if (KEY_SET.has(key)) pushKey(key, value);
  };

  // 轮询服务端，把管理员或其他设备的修改带回来
  if (online) {
    setInterval(() => {
      if (document.hidden) return;
      fetch(API + '/api/state', { cache: 'no-store' })
        .then(r => r.ok ? r.json() : null)
        .then(state => { if (state) applyRemote(state); })
        .catch(() => {});
    }, 5000);
  }

  window.ShunluNetwork = {
    online,
    apiBase: API,
    syncKeys: SYNC_KEYS.slice(),
    refresh() {
      if (!online) return Promise.resolve(false);
      return fetch(API + '/api/state', { cache: 'no-store' })
        .then(r => r.ok ? r.json() : null)
        .then(state => { if (state) { applyRemote(state); return true; } return false; });
    }
  };
})();
