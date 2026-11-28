/* =========================================================
   顺路 · 客服工单（学生端 / 代拿员端共用）
   - 申诉 appeal / 投诉 complaint
   - 工单进度、双方回复、未读状态
   - 管理员后台统一处理
   ========================================================= */
(function () {
  'use strict';

  const KEY = 'shunlu.support.v1';
  const bus = 'BroadcastChannel' in window ? new BroadcastChannel('shunlu-support') : null;
  const uid = p => p + Date.now().toString(36).slice(-5) + Math.random().toString(36).slice(2, 6);
  const now = () => Date.now();

  const TYPES = {
    appeal: { label: '申诉', desc: '对判责、费用或账号处理有异议' },
    complaint: { label: '投诉', desc: '服务态度、送达超时或餐品问题' }
  };

  const STATUS = {
    pending: { label: '待处理', tone: 'pending' },
    processing: { label: '处理中', tone: 'processing' },
    resolved: { label: '已解决', tone: 'resolved' },
    closed: { label: '已关闭', tone: 'closed' }
  };

  function defaults() {
    return { v: 1, tickets: [] };
  }

  function read() {
    let db = null;
    try { db = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { db = null; }
    if (!db || db.v !== 1 || !Array.isArray(db.tickets)) db = defaults();
    db.tickets.forEach(t => {
      if (!Array.isArray(t.afterSales)) t.afterSales = [];
      if (!Array.isArray(t.internalNotes)) t.internalNotes = [];
    });
    return db;
  }

  function write(db) {
    try { localStorage.setItem(KEY, JSON.stringify(db)); } catch (e) {}
    if (bus) bus.postMessage({ type: 'support-changed', at: now() });
  }

  function makeNo() {
    const d = new Date();
    const p = n => String(n).padStart(2, '0');
    const prefix = 'CS' + String(d.getFullYear()).slice(2) + p(d.getMonth() + 1) + p(d.getDate());
    const count = read().tickets.filter(t => String(t.no).indexOf(prefix) === 0).length + 1;
    return prefix + '-' + String(count).padStart(3, '0');
  }

  const Support = {
    KEY, TYPES, STATUS,

    all() {
      return read().tickets.slice().sort((a, b) => b.updatedAt - a.updatedAt);
    },

    get(id) {
      return read().tickets.find(t => t.id === id) || null;
    },

    forUser(role, userKey) {
      return this.all().filter(t => t.role === role && t.userKey === userKey);
    },

    unreadFor(role, userKey) {
      return this.forUser(role, userKey).filter(t => t.unreadUser).length;
    },

    create(opts) {
      const {
        role, userKey, userName, userPhone,
        type = 'complaint', category = '其他', detail = '',
        orderId = null, orderNo = '', orderLabel = ''
      } = opts || {};

      if (!role || !userKey) return { ok: false, error: '缺少用户信息' };
      if (!String(detail).trim() || String(detail).trim().length < 10) {
        return { ok: false, error: '请至少填写 10 个字的问题描述' };
      }

      const normalizedType = type === 'appeal' ? 'appeal' : 'complaint';
      const t = now();
      const db = read();
      const ticket = {
        id: uid('t_'),
        no: makeNo(),
        role,
        userKey,
        userName: String(userName || '用户'),
        userPhone: String(userPhone || ''),
        type: normalizedType,
        category: String(category || '其他'),
        subject: TYPES[normalizedType].label + ' · ' + String(category || '其他'),
        detail: String(detail).trim(),
        orderId: orderId || null,
        orderNo: String(orderNo || ''),
        orderLabel: String(orderLabel || ''),
        status: 'pending',
        createdAt: t,
        updatedAt: t,
        unreadUser: false,
        unreadSupport: true,
        afterSales: [],
        internalNotes: [],
        replies: [
          { id: uid('m_'), by: 'user', name: String(userName || '用户'), text: String(detail).trim(), at: t },
          {
            id: uid('m_'), by: 'support', name: '顺路客服',
            text: '已收到你的' + TYPES[normalizedType].label + '，工单已进入人工处理。我们会在 24 小时内回复，请留意客服中心。',
            at: t + 1, auto: true
          }
        ]
      };
      db.tickets.unshift(ticket);
      write(db);
      return { ok: true, ticket };
    },

    reply(id, { by, name, text }) {
      const db = read();
      const t = db.tickets.find(x => x.id === id);
      if (!t) return { ok: false, error: '工单不存在' };
      const body = String(text || '').trim();
      if (!body) return { ok: false, error: '请填写回复内容' };

      const bySupport = by === 'support';
      t.replies.push({
        id: uid('m_'),
        by: bySupport ? 'support' : 'user',
        name: name || (bySupport ? '顺路客服' : t.userName),
        text: body,
        at: now()
      });
      t.updatedAt = now();
      if (bySupport) {
        t.status = 'processing';
        t.unreadUser = true;
        t.unreadSupport = false;
      } else {
        if (t.status === 'resolved' || t.status === 'closed') t.status = 'processing';
        t.unreadSupport = true;
        t.unreadUser = false;
      }
      write(db);
      return { ok: true, ticket: t };
    },

    resolve(id, byName) {
      const db = read();
      const t = db.tickets.find(x => x.id === id);
      if (!t) return { ok: false, error: '工单不存在' };
      t.status = 'resolved';
      t.updatedAt = now();
      t.unreadUser = true;
      t.unreadSupport = false;
      t.replies.push({
        id: uid('m_'), by: 'support', name: byName || '顺路客服',
        text: '客服已将工单标记为已解决。如仍有问题，可以继续回复补充。',
        at: now()
      });
      write(db);
      return { ok: true, ticket: t };
    },

    markRead(id, by) {
      const db = read();
      const t = db.tickets.find(x => x.id === id);
      if (!t) return;
      const field = by === 'support' ? 'unreadSupport' : 'unreadUser';
      if (t[field]) {
        t[field] = false;
        write(db);
      }
    },

    addAfterSale(id, record) {
      const db = read();
      const t = db.tickets.find(x => x.id === id);
      if (!t) return { ok: false, error: '工单不存在' };
      t.afterSales = t.afterSales || [];
      t.afterSales.push({ id: uid('as_'), at: now(), by: '顺路客服', ...record });
      t.updatedAt = now();
      t.unreadSupport = false;
      write(db);
      return { ok: true, ticket: t };
    },

    addNote(id, text) {
      const body = String(text || '').trim();
      if (!body) return { ok: false, error: '请填写内部备注' };
      const db = read();
      const t = db.tickets.find(x => x.id === id);
      if (!t) return { ok: false, error: '工单不存在' };
      t.internalNotes = t.internalNotes || [];
      t.internalNotes.push({ id: uid('note_'), text: body, at: now(), by: '管理员' });
      t.updatedAt = now();
      write(db);
      return { ok: true, ticket: t };
    },

    stats() {
      const all = this.all();
      return {
        total: all.length,
        pending: all.filter(t => t.status === 'pending').length,
        processing: all.filter(t => t.status === 'processing').length,
        resolved: all.filter(t => t.status === 'resolved').length,
        closed: all.filter(t => t.status === 'closed').length,
        unreadSupport: all.filter(t => t.unreadSupport).length
      };
    }
  };

  window.ShunluSupport = Support;
})();
