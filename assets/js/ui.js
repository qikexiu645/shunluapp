/* =========================================================
   顺路 · UI 基础组件（图标 / Toast / 弹层 / 确认框）
   ========================================================= */
(function () {
  'use strict';

  const S = () => window.ShunluStore;

  const paths = {
    home: '<path d="M4 10.4 12 4l8 6.4V20a1 1 0 0 1-1 1h-4.3v-6.2H9.3V21H5a1 1 0 0 1-1-1v-9.6Z"/>',
    receipt: '<path d="M6 3h12v18l-2.4-1.7L13 21l-2.6-1.7L8 21l-2-1.7V3Z"/><path d="M9 8.2h6M9 12h6M9 15.8h3.5"/>',
    bag: '<path d="M6.4 8.2h11.2l-1.2 10.2a2 2 0 0 1-2 1.8H9.6a2 2 0 0 1-2-1.8L6.4 8.2Z"/><path d="M9.4 8.2V6.6a2.6 2.6 0 0 1 5.2 0v1.6"/>',
    user: '<circle cx="12" cy="8" r="3.6"/><path d="M4.8 20c.6-3.7 3.5-5.6 7.2-5.6s6.6 1.9 7.2 5.6"/>',
    bell: '<path d="M18 8.8a6 6 0 1 0-12 0c0 5-2 6.2-2 6.2h16s-2-1.2-2-6.2Z"/><path d="M10 18.6a2.2 2.2 0 0 0 4 0"/>',
    chevronRight: '<path d="m9.5 6 6 6-6 6"/>',
    chevronDown: '<path d="m6 9.5 6 6 6-6"/>',
    chevronLeft: '<path d="m14.5 6-6 6 6 6"/>',
    arrowLeft: '<path d="M19 12H5"/><path d="m11 6-6 6 6 6"/>',
    arrowRight: '<path d="M5 12h14"/><path d="m13 6 6 6-6 6"/>',
    plus: '<path d="M12 5.5v13M5.5 12h13"/>',
    minus: '<path d="M5.5 12h13"/>',
    check: '<path d="m5 12.6 4.6 4.6L19 7.4"/>',
    close: '<path d="M6 6l12 12M18 6 6 18"/>',
    clock: '<circle cx="12" cy="12" r="8.4"/><path d="M12 7.6V12l3 1.8"/>',
    pin: '<path d="M19 10.2c0 5.2-7 10.4-7 10.4S5 15.4 5 10.2a7 7 0 1 1 14 0Z"/><circle cx="12" cy="10.2" r="2.5"/>',
    star: '<path d="m12 3.6 2.6 5.4 5.9.8-4.3 4.1 1.1 5.9L12 16.9l-5.3 2.9 1.1-5.9-4.3-4.1 5.9-.8L12 3.6Z" fill="currentColor" stroke="none"/>',
    starLine: '<path d="m12 3.6 2.6 5.4 5.9.8-4.3 4.1 1.1 5.9L12 16.9l-5.3 2.9 1.1-5.9-4.3-4.1 5.9-.8L12 3.6Z"/>',
    phone: '<path d="M6.6 3.4h2.8l1.5 3.9-2 1.4a12.5 12.5 0 0 0 5.7 5.7l1.4-2 3.9 1.5v2.8a2.1 2.1 0 0 1-2.3 2.1A16.8 16.8 0 0 1 4.5 5.7a2.1 2.1 0 0 1 2.1-2.3Z"/>',
    message: '<path d="M20.2 12.2a7.6 7.6 0 0 1-11 6.8L4 20.2l1.2-5A7.6 7.6 0 1 1 20.2 12.2Z"/><path d="M8.6 11.6h.01M12 11.6h.01M15.4 11.6h.01"/>',
    copy: '<rect x="8.5" y="8.5" width="11" height="11" rx="2.6"/><path d="M15.5 5.5a2 2 0 0 0-2-2h-7a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2"/>',
    wallet: '<path d="M4 8.4A2.4 2.4 0 0 1 6.4 6h11.2A2.4 2.4 0 0 1 20 8.4v9.2a2.4 2.4 0 0 1-2.4 2.4H6.4A2.4 2.4 0 0 1 4 17.6V8.4Z"/><path d="M4 9.6h13.2a2.2 2.2 0 0 1 0 4.4H4"/><circle cx="16.4" cy="11.8" r=".9" fill="currentColor" stroke="none"/>',
    ticket: '<path d="M3.6 8.6a2 2 0 0 0 0 4v3.2a2 2 0 0 0 2 2h12.8a2 2 0 0 0 2-2v-3.2a2 2 0 0 1 0-4V6.4a2 2 0 0 0-2-2H5.6a2 2 0 0 0-2 2v2.2Z"/><path d="M13.4 5.2v13.6" stroke-dasharray="2 3.2"/>',
    settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.9-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.9.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.9 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.9l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.9.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.9-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.9V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1Z"/>',
    trash: '<path d="M4.5 6.8h15M9.4 6.8V4.6h5.2v2.2"/><path d="M6.6 6.8 7.5 20a1 1 0 0 0 1 .9h7a1 1 0 0 0 1-.9l.9-13.2"/><path d="M10.2 10.6v6M13.8 10.6v6"/>',
    edit: '<path d="m4.5 19.5.9-4.2L16.2 4.5a2 2 0 0 1 2.8 0l.5.5a2 2 0 0 1 0 2.8L8.7 18.6l-4.2.9Z"/><path d="m14.8 6 3.2 3.2"/>',
    search: '<circle cx="11" cy="11" r="6.6"/><path d="m16 16 4 4"/>',
    info: '<circle cx="12" cy="12" r="8.6"/><path d="M12 11.2v5.2M12 8.1v.01"/>',
    sparkle: '<path d="m12 3.5 1.9 5.2 5.2 1.9-5.2 1.9L12 17.7l-1.9-5.2-5.2-1.9 5.2-1.9L12 3.5Z" fill="currentColor" stroke="none"/><path d="m18.4 15.6.9 2.4 2.4.9-2.4.9-.9 2.4-.9-2.4-2.4-.9 2.4-.9.9-2.4Z" fill="currentColor" stroke="none" opacity=".55"/>',
    route: '<circle cx="6" cy="18" r="2.4"/><circle cx="18" cy="6" r="2.4"/><path d="M8.4 18h3.2a3 3 0 0 0 3-3V9a3 3 0 0 1 3-3" stroke-dasharray="2.4 3"/>',
    shield: '<path d="M12 3.2 5.5 5.6v6.1c0 4.2 2.8 7.4 6.5 8.9 3.7-1.5 6.5-4.7 6.5-8.9V5.6L12 3.2Z"/><path d="m9.2 11.9 2 2 3.7-4"/>',
    heart: '<path d="M12 20s-7.4-4.4-7.4-9.7A4.3 4.3 0 0 1 12 7.2a4.3 4.3 0 0 1 7.4 3.1C19.4 15.6 12 20 12 20Z"/>',
    help: '<circle cx="12" cy="12" r="8.6"/><path d="M9.6 9.4a2.5 2.5 0 0 1 4.8.9c0 1.7-2.4 2-2.4 3.7"/><path d="M12 17.3v.01"/>',
    moon: '<path d="M20 14.2A8.2 8.2 0 0 1 9.8 4 8.4 8.4 0 1 0 20 14.2Z"/>',
    refresh: '<path d="M19.5 12a7.5 7.5 0 1 1-2.2-5.3"/><path d="M19.8 4.5v4.4h-4.4"/>',
    logout: '<path d="M14.5 4.5h3a1.5 1.5 0 0 1 1.5 1.5v12a1.5 1.5 0 0 1-1.5 1.5h-3"/><path d="M10 8.4 6 12l4 3.6M6 12h9"/>',
    flame: '<path d="M12 21c3.6 0 6-2.4 6-5.6 0-4.2-4.2-5.6-3.2-10.4-3 .4-5 3-5 5.4 0 1.2.4 2.2 1 3-1.2-.2-2-1.2-2-2.6-1.2 1.2-2.8 3.2-2.8 5.6C6 18.6 8.4 21 12 21Z"/>',
    shop: '<path d="M4.5 9.6V19a1 1 0 0 0 1 1h13a1 1 0 0 0 1-1V9.6"/><path d="M3.4 9.6 5 4.5h14l1.6 5.1a3 3 0 0 1-5.6 1.4 3 3 0 0 1-5.6 0 3 3 0 0 1-5.6-1.4Z"/>',
    camera: '<rect x="3.5" y="7" width="17" height="12.5" rx="3"/><circle cx="12" cy="13.2" r="3.4"/><path d="M8.8 7l1.1-2h4.2l1.1 2"/>'
  };

  const UI = {
    /* ---------- 图标 ---------- */
    icon(name, cls) {
      const p = paths[name] || '';
      return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" ' +
        'stroke-linecap="round" stroke-linejoin="round" class="ico' + (cls ? ' ' + cls : '') + '" aria-hidden="true">' + p + '</svg>';
    },

    logo: '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true">' +
      '<path d="M6.3 8.4h11.4l-1.1 9.8a2.3 2.3 0 0 1-2.3 2.1H9.7a2.3 2.3 0 0 1-2.3-2.1L6.3 8.4Z" fill="currentColor"/>' +
      '<path d="M9.5 8.4V6.9a2.5 2.5 0 0 1 5 0v1.5" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/>' +
      '</svg>',

    /* ---------- 格式化 ---------- */
    esc(s) {
      return String(s == null ? '' : s)
        .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
    },
    fmt(n) {
      const v = Math.round(Number(n) * 100) / 100;
      return Number.isInteger(v) ? String(v) : v.toFixed(2).replace(/0$/, '');
    },
    money(n) { return '¥' + UI.fmt(n); },
    pad(n) { return String(n).padStart(2, '0'); },
    hhmm(ts) {
      const d = new Date(ts);
      return UI.pad(d.getHours()) + ':' + UI.pad(d.getMinutes());
    },
    dateTime(ts) {
      const d = new Date(ts);
      return (d.getMonth() + 1) + '月' + d.getDate() + '日 ' + UI.hhmm(ts);
    },
    rel(ts) {
      const diff = Date.now() - ts;
      if (diff < 60000) return '刚刚';
      if (diff < 3600000) return Math.floor(diff / 60000) + ' 分钟前';
      if (diff < 86400000) return Math.floor(diff / 3600000) + ' 小时前';
      if (diff < 172800000) return '昨天 ' + UI.hhmm(ts);
      const d = new Date(ts);
      return (d.getMonth() + 1) + '-' + UI.pad(d.getDate());
    },
    mmss(ms) {
      const s = Math.max(0, Math.round(ms / 1000));
      return Math.floor(s / 60) + ':' + UI.pad(s % 60);
    },
    mins(ms) {
      const m = Math.max(0, Math.ceil(ms / 60000));
      return m + ' 分钟';
    },
    greeting() {
      const h = new Date().getHours();
      if (h < 6) return '夜深了';
      if (h < 11) return '早上好';
      if (h < 14) return '上午好';
      if (h < 18) return '下午好';
      return '晚上好';
    },
    stars(n) {
      let out = '';
      for (let i = 1; i <= 5; i++) out += UI.icon('star', i <= n ? 'is-on' : '');
      return '<span class="stars">' + out + '</span>';
    },
    starInline(n) {
      return '<span class="star">' + UI.icon('star') + '<b>' + Number(n).toFixed(1) + '</b></span>';
    },
    pill(status) {
      const s = D().STATUS[status] || { label: status, pill: 'gray' };
      return '<span class="pill-status' + (s.pill ? ' pill-status--' + s.pill : '') + '">' + s.label + '</span>';
    },

    /* ---------- Toast ---------- */
    toast(msg, type) {
      const root = document.getElementById('toastRoot');
      const last = root.lastElementChild;
      if (last && !last.classList.contains('is-out') && last.getAttribute('data-msg') === msg) return;
      const el = document.createElement('div');
      el.className = 'toast' + (type ? ' toast--' + type : '');
      el.setAttribute('data-msg', msg);
      const iconName = type === 'success' ? 'check' : type === 'error' ? 'info' : 'info';
      el.innerHTML = UI.icon(iconName) + '<span>' + UI.esc(msg) + '</span>';
      root.appendChild(el);
      while (root.children.length > 3) root.firstElementChild.remove();
      setTimeout(() => {
        el.classList.add('is-out');
        setTimeout(() => el.remove(), 240);
      }, 1900);
    },

    /* ---------- 成功闪屏 ---------- */
    flash(title, sub) {
      const root = document.getElementById('flashRoot');
      root.innerHTML = '<div class="flash"><div class="flash__ring">' + UI.icon('check') + '</div><strong>' +
        UI.esc(title) + '</strong>' + (sub ? '<span>' + UI.esc(sub) + '</span>' : '') + '</div>';
      root.classList.add('is-on');
      clearTimeout(UI._flashTimer);
      UI._flashTimer = setTimeout(() => { root.classList.remove('is-on'); root.innerHTML = ''; }, 1500);
    },

    /* ---------- 弹层 ---------- */
    sheetKind: null,
    openSheet(opts) {
      const root = document.getElementById('sheetRoot');
      const { title, sub, body, foot, kind } = opts;
      clearTimeout(UI._sheetTimer);
      root.innerHTML =
        '<div class="sheet-backdrop" data-act="close-sheet"></div>' +
        '<section class="sheet" role="dialog" aria-modal="true" aria-label="' + UI.esc(title || '') + '">' +
          '<div class="sheet__grab"></div>' +
          '<header class="sheet__head">' +
            '<div><h3 class="sheet__title">' + (title || '') + '</h3>' +
              (sub ? '<p class="sheet__sub">' + sub + '</p>' : '') + '</div>' +
            '<button class="sheet-close" data-act="close-sheet" aria-label="关闭">' + UI.icon('close') + '</button>' +
          '</header>' +
          '<div class="sheet__body">' + (body || '') + '</div>' +
          (foot ? '<div class="sheet__foot">' + foot + '</div>' : '') +
        '</section>';
      root.classList.add('is-open');
      root.setAttribute('aria-hidden', 'false');
      UI.sheetKind = kind || null;
      requestAnimationFrame(() => root.classList.add('is-ready'));
    },

    closeSheet() {
      const root = document.getElementById('sheetRoot');
      root.classList.remove('is-ready');
      UI.sheetKind = null;
      if (UI._confirm) { const r = UI._confirm; UI._confirm = null; r(false); }
      clearTimeout(UI._sheetTimer);
      UI._sheetTimer = setTimeout(() => {
        root.classList.remove('is-open');
        root.innerHTML = '';
        root.setAttribute('aria-hidden', 'true');
      }, 300);
    },

    isSheetOpen() {
      const root = document.getElementById('sheetRoot');
      return root.classList.contains('is-open');
    },

    /* ---------- 确认框 ---------- */
    confirm({ title, text, ok, cancel, danger }) {
      return new Promise(resolve => {
        UI._confirm = resolve;
        UI.openSheet({
          kind: 'confirm',
          title: title || '确认操作',
          body: '<p class="confirm-text">' + (text || '') + '</p>',
          foot: '<div class="confirm-actions">' +
            '<button class="btn btn--ghost" data-act="confirm-no">' + (cancel || '再想想') + '</button>' +
            '<button class="btn ' + (danger ? 'btn--dark' : 'btn--primary') + '" data-act="confirm-yes">' + (ok || '确认') + '</button>' +
            '</div>'
        });
      });
    },

    /* ---------- 复制 ---------- */
    async copy(text) {
      try {
        if (navigator.clipboard && window.isSecureContext) {
          await navigator.clipboard.writeText(text);
          return true;
        }
      } catch (e) { /* fallthrough */ }
      try {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        const ok = document.execCommand('copy');
        ta.remove();
        return ok;
      } catch (e) { return false; }
    },

    /* ---------- 空状态 ---------- */
    empty(emoji, title, desc) {
      return '<div class="empty"><div class="empty__art">' + emoji + '</div><strong>' + title +
        '</strong><span>' + (desc || '') + '</span></div>';
    }
  };

  function D() { return window.ShunluData; }

  window.ShunluUI = UI;
})();
