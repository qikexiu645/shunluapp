/* =========================================================
   顺路 · 代拿员账号（管理员开通）
   - 入驻要求：实名认证 + 100 元保证金
   - 状态：正常 / 停用 / 封禁 / 黑名单
   - 严重售后违规可扣保证金、封禁并拉黑
   ========================================================= */
(function () {
  'use strict';

  const KEY = 'shunlu.accounts.v1';
  const ADMIN_PIN = 'XMCU-2026';
  const DEPOSIT = 100;
  const uid = () => 'r_' + Date.now().toString(36).slice(-5) + Math.random().toString(36).slice(2, 5);
  const now = () => Date.now();

  const ID_RE = /^\d{17}[\dXx]$/;

  function maskId(id) {
    const s = String(id || '');
    if (s.length < 8) return s;
    return s.slice(0, 4) + '**********' + s.slice(-4);
  }

  function fresh() {
    const idNumber = '350203200401011234';
    return {
      v: 1,
      accounts: [
        {
          id: 'r_demo',
          code: 'R001',
          name: '陈一鸣',
          realName: '陈一鸣',
          phone: '138 0013 8899',
          idNumber,
          idMasked: maskId(idNumber),
          password: '123456',
          avatar: '🧑‍🎓',
          status: 'active',
          active: true,
          blacklisted: false,
          verified: true,
          verifiedAt: now() - 30 * 86400000,
          deposit: DEPOSIT,
          depositPaid: true,
          depositBalance: DEPOSIT,
          depositHistory: [{ type: 'pay', amount: DEPOSIT, note: '入驻保证金', at: now() - 30 * 86400000 }],
          rating: 4.9,
          orders: 328,
          createdAt: now() - 30 * 86400000
        }
      ]
    };
  }

  function normalize(a) {
    const isDemo = a.id === 'r_demo' || a.code === 'R001';
    if (!a.status) a.status = a.active === false ? 'suspended' : 'active';
    if (a.status === 'blacklisted') a.blacklisted = true;
    a.blacklisted = !!a.blacklisted;
    a.realName = a.realName || (isDemo ? '陈一鸣' : '');
    if (isDemo && !a.idNumber) a.idNumber = '350203200401011234';
    a.idNumber = a.idNumber || '';
    a.idMasked = a.idMasked || maskId(a.idNumber);
    a.verified = typeof a.verified === 'boolean' ? a.verified : !!(a.realName && a.idNumber);
    if (isDemo) a.verified = true;
    a.deposit = Number(a.deposit || (isDemo ? DEPOSIT : 0));
    a.depositPaid = typeof a.depositPaid === 'boolean' ? a.depositPaid : (isDemo || a.deposit >= DEPOSIT);
    if (isDemo && !a.depositPaid) a.depositPaid = true;
    a.depositBalance = Number(a.depositBalance == null ? (a.depositPaid ? DEPOSIT : 0) : a.depositBalance);
    a.depositHistory = Array.isArray(a.depositHistory) ? a.depositHistory : [];
    if (isDemo && !a.depositHistory.length) {
      a.depositHistory.push({ type: 'pay', amount: DEPOSIT, note: '入驻保证金', at: a.createdAt || now() });
    }
    a.active = a.status === 'active';
    a.name = a.name || a.realName || a.code;
    a.banReason = a.banReason || '';
    a.bannedAt = a.bannedAt || null;
    return a;
  }

  function read() {
    let db = null;
    try { db = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { db = null; }
    if (!db || db.v !== 1 || !Array.isArray(db.accounts)) {
      db = fresh();
      try { localStorage.setItem(KEY, JSON.stringify(db)); } catch (e) {}
    }
    db.accounts = db.accounts.map(normalize);
    return db;
  }

  function write(db) {
    try { localStorage.setItem(KEY, JSON.stringify(db)); } catch (e) {}
  }

  const Accounts = {
    ADMIN_PIN,
    DEPOSIT,

    all() {
      return read().accounts.slice().sort((a, b) => String(a.code).localeCompare(String(b.code)));
    },

    byId(id) {
      return read().accounts.find(a => a.id === id) || null;
    },

    byCode(code) {
      const c = String(code || '').trim().toUpperCase();
      return read().accounts.find(a => String(a.code).toUpperCase() === c) || null;
    },

    verifyAdmin(pin) {
      return String(pin || '').trim() === ADMIN_PIN;
    },

    auth(name, phone, password) {
      const n = String(name || '').trim();
      const p = String(phone || '').replace(/\s/g, '');
      const a = read().accounts.find(x => {
        const xn = String(x.realName || x.name || '').trim();
        const xp = String(x.phone || '').replace(/\s/g, '');
        return xn === n && xp === p;
      });
      if (!a) return { ok: false, error: '姓名或手机号不匹配，请确认申请信息' };
      if (a.blacklisted || a.status === 'blacklisted') {
        return { ok: false, error: '账号已被列入黑名单，无法登录' };
      }
      if (a.status === 'banned') {
        return { ok: false, error: '账号已被封禁' + (a.banReason ? '：' + a.banReason : '') };
      }
      if (a.status === 'suspended' || !a.active) {
        return { ok: false, error: '该账号已停用，请联系管理员' };
      }
      if (!a.verified) {
        return { ok: false, error: '账号尚未完成实名认证，请联系管理员' };
      }
      if (String(a.password) !== String(password)) return { ok: false, error: '密码不正确' };
      return { ok: true, account: a };
    },

    create({ name, realName, phone, idNumber, password, depositPaid }) {
      const db = read();
      let seq = 1;
      const used = new Set(db.accounts.map(a => String(a.code).toUpperCase()));
      while (used.has('R' + String(seq).padStart(3, '0'))) seq += 1;

      const real = String(realName || name || '').trim();
      const id = String(idNumber || '').trim().toUpperCase();
      if (!real) return { ok: false, error: '请填写真实姓名' };
      if (String(phone || '').replace(/\s/g, '').length < 11) return { ok: false, error: '请填写 11 位手机号' };
      if (!ID_RE.test(id)) return { ok: false, error: '请填写有效的 18 位身份证号' };

      const paid = !!depositPaid;
      const account = {
        id: uid(),
        code: 'R' + String(seq).padStart(3, '0'),
        name: String(name || real).trim(),
        realName: real,
        phone: String(phone || '').trim(),
        idNumber: id,
        idMasked: maskId(id),
        password: String(password || '123456'),
        avatar: '🧑‍🎓',
        status: 'active',
        active: true,
        blacklisted: false,
        verified: true,
        verifiedAt: now(),
        deposit: paid ? DEPOSIT : 0,
        depositPaid: paid,
        depositBalance: paid ? DEPOSIT : 0,
        depositHistory: paid ? [{ type: 'pay', amount: DEPOSIT, note: '入驻保证金', at: now() }] : [],
        rating: 5.0,
        orders: 0,
        banReason: '',
        bannedAt: null,
        createdAt: now()
      };
      db.accounts.push(account);
      write(db);
      return { ok: true, account };
    },

    createFromApplication({ name, phone, idNumber, password, email }) {
      const db = read();
      let seq = 1;
      const used = new Set(db.accounts.map(a => String(a.code).toUpperCase()));
      while (used.has('R' + String(seq).padStart(3, '0'))) seq += 1;
      const real = String(name || '').trim();
      const id = String(idNumber || '').trim().toUpperCase();
      const p = String(phone || '').replace(/\s/g, '');
      if (!real) return { ok: false, error: '缺少姓名' };
      if (!ID_RE.test(id)) return { ok: false, error: '身份证号无效' };
      if (!/^1\d{10}$/.test(p)) return { ok: false, error: '手机号无效' };
      const dup = db.accounts.find(a =>
        String(a.phone).replace(/\s/g, '') === p && String(a.realName || a.name) === real);
      if (dup) return { ok: false, error: '该姓名与手机号已有账号' };

      const account = {
        id: uid(),
        code: 'R' + String(seq).padStart(3, '0'),
        name: real,
        realName: real,
        phone: p,
        email: String(email || ''),
        idNumber: id,
        idMasked: maskId(id),
        password: String(password || ''),
        avatar: '🧑‍🎓',
        status: 'active',
        active: true,
        blacklisted: false,
        verified: true,
        verifiedAt: now(),
        deposit: 0,
        depositPaid: false,
        depositBalance: 0,
        depositHistory: [],
        rating: 5.0,
        orders: 0,
        banReason: '',
        bannedAt: null,
        createdAt: now()
      };
      db.accounts.push(account);
      write(db);
      return { ok: true, account };
    },

    payDeposit(id) {
      const db = read();
      const a = db.accounts.find(x => x.id === id);
      if (!a) return { ok: false, error: '账号不存在' };
      if (a.blacklisted || a.status === 'blacklisted' || a.status === 'banned') {
        return { ok: false, error: '账号状态异常，无法缴纳保证金' };
      }
      if (a.depositPaid) return { ok: true, account: a };
      a.deposit = DEPOSIT;
      a.depositPaid = true;
      a.depositBalance = DEPOSIT;
      a.depositHistory = a.depositHistory || [];
      a.depositHistory.push({ type: 'pay', amount: DEPOSIT, note: '代拿端缴纳保证金', at: now() });
      write(db);
      return { ok: true, account: a };
    },

    verify(id, { realName, idNumber, depositPaid }) {
      const db = read();
      const a = db.accounts.find(x => x.id === id);
      if (!a) return { ok: false, error: '账号不存在' };
      const real = String(realName || '').trim();
      const nid = String(idNumber || '').trim().toUpperCase();
      if (!real) return { ok: false, error: '请填写真实姓名' };
      if (!ID_RE.test(nid)) return { ok: false, error: '请填写有效的 18 位身份证号' };
      if (!depositPaid && !a.depositPaid) return { ok: false, error: '请确认已收取 100 元保证金' };

      a.realName = real;
      a.idNumber = nid;
      a.idMasked = maskId(nid);
      a.verified = true;
      a.verifiedAt = now();
      if (!a.depositPaid) {
        a.deposit = DEPOSIT;
        a.depositPaid = true;
        a.depositBalance = DEPOSIT;
        a.depositHistory = a.depositHistory || [];
        a.depositHistory.push({ type: 'pay', amount: DEPOSIT, note: '入驻保证金补缴', at: now() });
      }
      write(db);
      return { ok: true, account: a };
    },

    toggle(id) {
      const db = read();
      const a = db.accounts.find(x => x.id === id);
      if (!a) return { ok: false, error: '账号不存在' };
      if (a.blacklisted || a.status === 'blacklisted') return { ok: false, error: '黑名单账号不可直接启用' };
      if (a.status === 'banned') return { ok: false, error: '封禁账号请先解封' };
      a.status = a.status === 'active' ? 'suspended' : 'active';
      a.active = a.status === 'active';
      write(db);
      return { ok: true, account: a };
    },

    ban(id, reason) {
      const db = read();
      const a = db.accounts.find(x => x.id === id);
      if (!a) return { ok: false, error: '账号不存在' };
      a.status = 'banned';
      a.active = false;
      a.blacklisted = false;
      a.banReason = String(reason || '严重服务违规');
      a.bannedAt = now();
      write(db);
      return { ok: true, account: a };
    },

    blacklist(id, reason) {
      const db = read();
      const a = db.accounts.find(x => x.id === id);
      if (!a) return { ok: false, error: '账号不存在' };
      a.status = 'blacklisted';
      a.active = false;
      a.blacklisted = true;
      a.banReason = String(reason || '严重服务违规');
      a.bannedAt = now();
      write(db);
      return { ok: true, account: a };
    },

    unban(id) {
      const db = read();
      const a = db.accounts.find(x => x.id === id);
      if (!a) return { ok: false, error: '账号不存在' };
      if (a.blacklisted || a.status === 'blacklisted') return { ok: false, error: '黑名单账号不可解封' };
      a.status = 'active';
      a.active = true;
      a.banReason = '';
      a.bannedAt = null;
      write(db);
      return { ok: true, account: a };
    },

    deductDeposit(id, amount, note) {
      const db = read();
      const a = db.accounts.find(x => x.id === id);
      if (!a) return { ok: false, error: '账号不存在' };
      const v = Math.round(Number(amount) * 100) / 100;
      if (!v || v <= 0) return { ok: false, error: '扣款金额需大于 0' };
      if (a.depositBalance < v) return { ok: false, error: '保证金余额不足' };
      a.depositBalance = Math.round((a.depositBalance - v) * 100) / 100;
      a.depositHistory = a.depositHistory || [];
      a.depositHistory.push({ type: 'deduct', amount: -v, note: String(note || '售后赔付'), at: now() });
      write(db);
      return { ok: true, account: a, amount: v };
    },

    resetPassword(id, password) {
      const db = read();
      const a = db.accounts.find(x => x.id === id);
      if (!a) return { ok: false, error: '账号不存在' };
      a.password = String(password || '123456');
      write(db);
      return { ok: true, account: a };
    }
  };

  window.ShunluAccounts = Accounts;
})();
