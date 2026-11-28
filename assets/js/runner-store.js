/* =========================================================
   顺路 · 代拿员端状态层
   - 账号由管理员开通（ShunluAccounts）
   - 可接学生端提交的待接单订单，也可接平台演示单
   - 订单写回学生端共享存储，两个页面实时联动
   ========================================================= */
(function () {
  'use strict';

  const D = window.ShunluData;
  const ACCOUNTS = window.ShunluAccounts;
  const SESSION = 'shunlu.runner.session.v1';
  const DATA = 'shunlu.runner.data.v1';
  const STUDENT = 'shunlu.student.v3';
  const bus = 'BroadcastChannel' in window ? new BroadcastChannel('shunlu-orders') : null;

  const round = n => Math.round((Number(n) + Number.EPSILON) * 100) / 100;
  const uid = p => p + Date.now().toString(36).slice(-5) + Math.random().toString(36).slice(2, 5);
  const now = () => Date.now();
  const pick = arr => arr[Math.floor(Math.random() * arr.length)];

  const RunnerStore = {
    account: null,
    data: null,

    init() {
      const id = localStorage.getItem(SESSION);
      if (id) {
        const a = ACCOUNTS.byId(id);
        if (a && a.active && a.verified) {
          this.account = a;
        } else {
          try { localStorage.removeItem(SESSION); } catch (e) {}
        }
      }
      this.loadData();
      if (this.account && !this.data.pool.length) {
        this.seedPool();
        this.save();
      }
    },

    loadData() {
      const all = (() => {
        try { return JSON.parse(localStorage.getItem(DATA) || '{}') || {}; } catch (e) { return {}; }
      })();
      const base = this.account ? all[this.account.id] : null;
      this.data = base || { online: false, tasks: [], done: [], earnings: 0, pool: [] };
      this.data.tasks = this.data.tasks || [];
      this.data.done = this.data.done || [];
      this.data.pool = this.data.pool || [];
    },

    save() {
      if (!this.account) return;
      let all = {};
      try { all = JSON.parse(localStorage.getItem(DATA) || '{}') || {}; } catch (e) { all = {}; }
      all[this.account.id] = this.data;
      try { localStorage.setItem(DATA, JSON.stringify(all)); } catch (e) {}
    },

    login(name, phone, password) {
      const r = ACCOUNTS.auth(name, phone, password);
      if (!r.ok) return r;
      this.account = r.account;
      try { localStorage.setItem(SESSION, r.account.id); } catch (e) {}
      this.loadData();
      if (!this.data.pool.length) {
        this.seedPool();
        this.save();
      }
      return { ok: true, account: r.account };
    },

    logout() {
      try { localStorage.removeItem(SESSION); } catch (e) {}
      this.account = null;
      this.data = null;
    },

    toggleOnline() {
      if (!this.account) return false;
      if (!this.account.depositPaid) return false;
      this.data.online = !this.data.online;
      this.save();
      return this.data.online;
    },

    payDeposit() {
      if (!this.account) return { ok: false, error: '请先登录' };
      const r = ACCOUNTS.payDeposit(this.account.id);
      if (!r.ok) return r;
      this.account = r.account;
      return { ok: true, account: r.account };
    },

    get online() { return !!(this.data && this.data.online); },
    get tasks() { return this.data ? this.data.tasks : []; },
    get done() { return this.data ? this.data.done : []; },
    get earnings() { return this.data ? this.data.earnings : 0; },

    /* ---------- 学生端订单桥 ---------- */
    readStudent() {
      try { return JSON.parse(localStorage.getItem(STUDENT) || 'null'); } catch (e) { return null; }
    },

    writeStudent(st) {
      try { localStorage.setItem(STUDENT, JSON.stringify(st)); } catch (e) {}
      if (bus) bus.postMessage({ type: 'student-orders', at: now() });
    },

    notifyStudent(st, order, title, body) {
      st.notifications = st.notifications || [];
      st.notifications.unshift({
        id: 'n_' + now().toString(36) + Math.random().toString(36).slice(2, 5),
        type: 'order', title, body, orderId: order.id, at: now(), read: false
      });
      st.notifications = st.notifications.slice(0, 40);
    },

    studentOrders() {
      const st = this.readStudent();
      if (!st || !Array.isArray(st.orders)) return [];
      return st.orders
        .filter(o => o.status === 'pending')
        .sort((a, b) => b.createdAt - a.createdAt)
        .map(o => {
          const m = D.MERCHANTS.find(x => x.id === o.merchantId);
          return {
            id: 's_' + o.id,
            orderId: o.id,
            source: 'student',
            pickup: o.merchantName,
            drop: { building: o.address.building, detail: o.address.detail },
            items: o.items.map(i => ({ name: i.name, emoji: i.emoji, qty: i.qty })),
            fee: o.amounts.fee,
            distance: m ? m.distance : 260,
            minutes: m ? m.eta : 15,
            note: o.remark || '',
            merchantEmoji: o.merchantEmoji,
            customer: o.address.name,
            phone: o.address.phone,
            createdAt: o.createdAt
          };
        });
    },

    available() {
      if (!this.online) return [];
      return this.studentOrders().concat(this.data.pool || []);
    },

    /* ---------- 平台演示单 ---------- */
    makePoolOrder() {
      const m = pick(D.MERCHANTS);
      const b = pick(D.BUILDINGS);
      const dish = pick(m.dishes);
      const distance = 100 + Math.floor(Math.random() * 10) * 55;
      return {
        id: uid('p_'),
        source: 'platform',
        pickup: m.name,
        drop: { building: b.name, detail: b.id === 'b4' ? '3F 自习区' : '楼下取餐点' },
        items: [{ name: dish.name, emoji: dish.emoji, qty: 1 }],
        fee: round(3 + Math.floor(distance / 180) * 0.5),
        distance,
        minutes: 6 + Math.floor(Math.random() * 8),
        note: pick(['顾客备注：到了打电话', '顾客备注：不要敲门', '顾客备注：放取餐点即可', '顾客备注：少辣，谢谢']),
        merchantEmoji: m.emoji,
        customer: '同学',
        phone: '138****' + String(1000 + Math.floor(Math.random() * 8999)),
        createdAt: now()
      };
    },

    seedPool() {
      while (this.data.pool.length < 3) this.data.pool.push(this.makePoolOrder());
    },

    /* ---------- 接单 / 推进 ---------- */
    runnerProfile() {
      const a = this.account;
      return {
        id: a.id,
        name: a.name,
        avatar: a.avatar || '🧑‍🎓',
        phone: a.phone,
        rating: a.rating || 5.0,
        orders: a.orders || 0
      };
    },

    claim(id) {
      if (!this.account) return { ok: false, error: '请先登录' };
      if (!this.account.depositPaid) return { ok: false, error: '请先缴纳 100 元保证金再接单' };
      if (!this.online) return { ok: false, error: '请先上线再接单' };
      const item = this.available().find(x => x.id === id);
      if (!item) return { ok: false, error: '订单已被抢走或已取消' };

      const task = { ...item, step: 0, claimedAt: now() };

      if (item.source === 'student') {
        const st = this.readStudent();
        const o = st && st.orders ? st.orders.find(x => x.id === item.orderId) : null;
        if (!o || o.status !== 'pending') return { ok: false, error: '订单已被取消或已被接走' };
        o.status = 'accepted';
        o.updatedAt = now();
        o.runner = this.runnerProfile();
        o.etaAt = now() + Math.max(8, item.minutes) * 60000;
        o.timeline.push({ key: 'accepted', label: D.TIMELINE_LABELS.accepted, at: now() });
        this.notifyStudent(st, o, '代拿员已接单', this.account.name + ' 已接单，正在赶往商家');
        this.writeStudent(st);
      } else {
        this.data.pool = this.data.pool.filter(p => p.id !== item.id);
        this.seedPool();
      }

      this.data.tasks.unshift(task);
      this.save();
      return { ok: true, task };
    },

    advance(id) {
      const t = this.data.tasks.find(x => x.id === id);
      if (!t) return { ok: false, error: '任务不存在' };
      const step = t.step || 0;
      const nextStep = step + 1;

      if (t.source === 'student') {
        const st = this.readStudent();
        const o = st && st.orders ? st.orders.find(x => x.id === t.orderId) : null;
        if (!o) return { ok: false, error: '学生订单不存在' };
        if (step === 0) {
          o.status = 'purchased';
          o.timeline.push({ key: 'purchased', label: D.TIMELINE_LABELS.purchased, at: now() });
          this.notifyStudent(st, o, '已取餐', this.account.name + ' 已购买并取餐，正在赶来');
        } else if (step === 1) {
          o.status = 'delivering';
          o.timeline.push({ key: 'delivering', label: D.TIMELINE_LABELS.delivering, at: now() });
          this.notifyStudent(st, o, '配送中', '代拿员正在赶来的路上，请留意手机');
        } else {
          o.status = 'arrived';
          o.updatedAt = now();
          o.etaAt = now();
          o.timeline.push({ key: 'arrived', label: D.TIMELINE_LABELS.arrived, at: now() });
          this.notifyStudent(st, o, '已送达', '餐品已送达 ' + o.address.building + '，记得及时取餐');
        }
        o.updatedAt = now();
        this.writeStudent(st);
      }

      t.step = nextStep;

      if (nextStep >= 3) {
        this.data.tasks = this.data.tasks.filter(x => x.id !== id);
        t.doneAt = now();
        this.data.done.unshift(t);
        this.data.earnings = round(this.data.earnings + Number(t.fee || 0));
        this.save();
        return { ok: true, step: nextStep, finished: true, task: t };
      }

      this.save();
      return { ok: true, step: nextStep, finished: false, task: t };
    },

    /* ---------- 收益 ---------- */
    stats() {
      const start = new Date();
      start.setHours(0, 0, 0, 0);
      const today = this.done.filter(t => t.doneAt >= start.getTime());
      return {
        todayEarnings: round(today.reduce((s, t) => s + Number(t.fee || 0), 0)),
        todayCount: today.length,
        totalEarnings: round(this.earnings),
        rating: this.account ? (this.account.rating || 5.0) : 0,
        online: this.online
      };
    },

    withdraw() {
      if (this.earnings < 1) return { ok: false, error: '可提现金额不足 1 元' };
      const amount = round(this.earnings);
      this.data.earnings = 0;
      this.save();
      return { ok: true, amount };
    }
  };

  window.ShunluRunnerStore = RunnerStore;
})();
