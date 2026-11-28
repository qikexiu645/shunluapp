/* =========================================================
   顺路 · 学生端状态与业务逻辑
   - 只负责下单、地址、钱包、订单、评价
   - 不含优惠券、不含代拿员接单逻辑
   - 代拿员端通过共享 localStorage 读取/更新订单
   ========================================================= */
(function () {
  'use strict';

  const D = window.ShunluData;
  const KEY = 'shunlu.student.v3';
  const ACTIVE = ['pending', 'accepted', 'purchased', 'delivering', 'arrived'];

  const round = n => Math.round((Number(n) + Number.EPSILON) * 100) / 100;
  const uid = p => p + Date.now().toString(36).slice(-5) + Math.random().toString(36).slice(2, 6);
  const now = () => Date.now();

  const Store = {
    KEY,
    state: null,
    _subs: [],

    init() {
      let saved = null;
      try { saved = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { saved = null; }
      this.state = (saved && saved.v === 3) ? saved : this.defaults();
      this.state.v = 3;
      if (!Array.isArray(this.state.addresses)) this.state.addresses = this.seedAddresses();
      // 菜单更新后，丢弃引用了已下架菜品的旧购物车
      if (this.state.cart) {
        const cartMerchant = this.merchant(this.state.cart.merchantId);
        const cartItems = this.state.cart.items || {};
        if (!cartMerchant || Object.keys(cartItems).some(id => !cartMerchant.dishes.some(d => d.id === id))) {
          this.state.cart = null;
        }
      }
      this.save();
    },

    defaults() {
      return {
        v: 3,
        user: null,
        theme: 'light',
        addresses: this.seedAddresses(),
        defaultAddressId: 'a1',
        cart: null,
        orders: [],
        favorites: ['m4', 'm7'],
        notifications: [],
        wallet: { balance: 0, history: [] },
        searchHistory: [],
        prefs: { notify: true }
      };
    },

    seedAddresses() {
      return [
        { id: 'a1', building: '南苑 3 号楼', detail: '512 室 · 送到楼下', phone: '138 0013 8000', tag: '宿舍', isDefault: true },
        { id: 'a2', building: '图书馆 3F', detail: '自习区 B 区靠窗', phone: '138 0013 8000', tag: '学习', isDefault: false }
      ];
    },

    save() {
      try { localStorage.setItem(KEY, JSON.stringify(this.state)); } catch (e) { /* 忽略隐私模式写入失败 */ }
    },

    /* 代拿员端在其他页面修改订单后，学生端重新读取 */
    reload() {
      try {
        const saved = JSON.parse(localStorage.getItem(KEY) || 'null');
        if (saved && saved.v === 3) {
          this.state = saved;
          this.emit('change');
        }
      } catch (e) { /* ignore */ }
    },

    on(fn) { this._subs.push(fn); return () => { this._subs = this._subs.filter(f => f !== fn); }; },
    emit(type) { this._subs.forEach(fn => { try { fn(type); } catch (e) { console.error(e); } }); },

    /* ---------- 基础查询 ---------- */
    merchant(id) { return D.MERCHANTS.find(m => m.id === id) || null; },
    dish(merchantId, dishId) {
      const m = this.merchant(merchantId);
      return m ? m.dishes.find(d => d.id === dishId) || null : null;
    },
    address(id) {
      const s = this.state;
      return s.addresses.find(a => a.id === id) || s.addresses.find(a => a.id === s.defaultAddressId) || s.addresses[0] || null;
    },
    user() { return this.state.user; },
    isActive(status) { return ACTIVE.indexOf(status) > -1; },
    activeOrders() { return this.state.orders.filter(o => this.isActive(o.status)); },
    unreadCount() { return this.state.notifications.filter(n => !n.read).length; },

    /* ---------- 登录 / 用户 ---------- */
    login({ name, phone, avatar } = {}) {
      const isFirst = this.state.orders.length === 0;
      this.state.user = {
        name: name || '林小满',
        phone: phone || '13800138000',
        avatar: avatar || '🐣',
        joinedAt: now()
      };
      if (isFirst) this.seedContent();
      this.save();
      this.emit('change');
      return this.state.user;
    },

    updateUser(patch) {
      this.state.user = { ...this.state.user, ...patch };
      this.save();
      this.emit('change');
    },

    logout() {
      this.state.user = null;
      this.state.cart = null;
      this.save();
      this.emit('change');
    },

    resetAll() {
      try { localStorage.removeItem(KEY); } catch (e) {}
      this.state = this.defaults();
      this.save();
      this.emit('change');
    },

    setTheme(theme) {
      this.state.theme = theme;
      this.save();
      this.emit('theme');
    },

    /* ---------- 地址 ---------- */
    addAddress({ building, detail, phone, tag }) {
      const a = {
        id: uid('a_'), building, detail, phone,
        tag: tag || '其他',
        isDefault: this.state.addresses.length === 0
      };
      this.state.addresses.push(a);
      if (a.isDefault) this.state.defaultAddressId = a.id;
      this.save(); this.emit('change');
      return a;
    },

    updateAddress(id, patch) {
      const a = this.state.addresses.find(x => x.id === id);
      if (!a) return;
      Object.assign(a, patch);
      this.save(); this.emit('change');
    },

    deleteAddress(id) {
      this.state.addresses = this.state.addresses.filter(a => a.id !== id);
      if (this.state.defaultAddressId === id) {
        this.state.defaultAddressId = this.state.addresses[0] ? this.state.addresses[0].id : null;
      }
      this.save(); this.emit('change');
    },

    setDefaultAddress(id) {
      this.state.addresses.forEach(a => { a.isDefault = a.id === id; });
      this.state.defaultAddressId = id;
      this.save(); this.emit('change');
    },

    /* ---------- 购物车 ---------- */
    cartOf(merchantId) {
      const cart = this.state.cart;
      if (!cart || (merchantId && cart.merchantId !== merchantId)) return null;
      const m = this.merchant(cart.merchantId);
      if (!m) return null;
      const items = [];
      Object.keys(cart.items).forEach(dishId => {
        const d = this.dish(m.id, dishId);
        if (d && cart.items[dishId] > 0) items.push({ ...d, qty: cart.items[dishId] });
      });
      return { merchant: m, items };
    },

    cartCount() {
      const cart = this.state.cart;
      if (!cart) return 0;
      return Object.keys(cart.items).reduce((s, k) => s + cart.items[k], 0);
    },

    cartGoods() {
      const c = this.cartOf();
      return c ? round(c.items.reduce((s, i) => s + i.price * i.qty, 0)) : 0;
    },

    addToCart(merchantId, dishId) {
      const cart = this.state.cart;
      if (cart && cart.merchantId !== merchantId) return { conflict: true };
      const m = this.merchant(merchantId);
      if (!m || !this.dish(merchantId, dishId)) return { error: '菜品不存在' };
      if (!this.state.cart) this.state.cart = { merchantId, items: {} };
      const items = this.state.cart.items;
      items[dishId] = (items[dishId] || 0) + 1;
      this.save(); this.emit('cart');
      return { ok: true, qty: items[dishId] };
    },

    replaceCart(merchantId, dishId) {
      this.state.cart = { merchantId, items: {} };
      this.state.cart.items[dishId] = 1;
      this.save(); this.emit('cart');
      return { ok: true, qty: 1 };
    },

    changeQty(merchantId, dishId, delta) {
      const cart = this.state.cart;
      if (!cart || cart.merchantId !== merchantId) return;
      const qty = Math.max(0, (cart.items[dishId] || 0) + delta);
      if (qty === 0) delete cart.items[dishId]; else cart.items[dishId] = qty;
      if (!Object.keys(cart.items).length) this.state.cart = null;
      this.save(); this.emit('cart');
    },

    clearCart() {
      this.state.cart = null;
      this.save(); this.emit('cart');
    },

    /* ---------- 订单 ---------- */
    makeNo(t) {
      const d = new Date(t);
      const p = n => String(n).padStart(2, '0');
      return 'SL' + String(d.getFullYear()).slice(2) + p(d.getMonth() + 1) + p(d.getDate()) +
        String(Math.floor(Math.random() * 9000) + 1000);
    },

    snapshot(merchant, items) {
      return items.map(i => {
        const d = merchant.dishes.find(x => x.id === i.id);
        return { id: d.id, name: d.name, desc: d.desc, price: d.price, emoji: d.emoji, qty: i.qty };
      });
    },

    buildOrder(opts) {
      const { merchant, items, address, status = 'pending', placedAt = now(),
        payMethod = 'wechat', remark = '', timeMode = 'asap', runner = null } = opts;
      const goods = round(items.reduce((s, i) => s + i.price * i.qty, 0));
      const fee = round(merchant.fee);
      const packing = round(merchant.packing);
      const total = round(goods + fee + packing);
      return {
        id: uid('o_'),
        no: this.makeNo(placedAt),
        merchantId: merchant.id,
        merchantName: merchant.name,
        merchantShort: merchant.short,
        merchantEmoji: merchant.emoji,
        items,
        address: {
          building: address.building,
          detail: address.detail,
          phone: address.phone,
          name: (this.state.user && this.state.user.name) || '同学'
        },
        amounts: { goods, fee, packing, total },
        remark,
        timeMode,
        payMethod,
        status,
        createdAt: placedAt,
        updatedAt: placedAt,
        etaAt: placedAt + (merchant.eta + 8) * 60000,
        runner,
        timeline: [{ key: 'pending', label: D.TIMELINE_LABELS.pending, at: placedAt }],
        rating: null
      };
    },

    placeOrder({ payMethod, remark, timeMode, addressId }) {
      const cart = this.cartOf();
      if (!cart || !cart.items.length) return { ok: false, error: '购物车是空的' };
      const address = this.address(addressId);
      if (!address) return { ok: false, error: '请先添加收货地址' };

      const goods = round(cart.items.reduce((s, i) => s + i.price * i.qty, 0));
      const total = round(goods + cart.merchant.fee + cart.merchant.packing);

      if (payMethod === 'balance' && this.state.wallet.balance < total) {
        return { ok: false, error: '余额不足，请先充值或更换支付方式' };
      }

      const order = this.buildOrder({
        merchant: cart.merchant,
        items: cart.items.map(i => ({ id: i.id, name: i.name, desc: i.desc, price: i.price, emoji: i.emoji, qty: i.qty })),
        address, payMethod, remark, timeMode: timeMode || 'asap'
      });
      order.amounts.total = total;

      if (payMethod === 'balance') {
        this.state.wallet.balance = round(this.state.wallet.balance - total);
        this.state.wallet.history.unshift({
          id: uid('w_'), amount: -total, title: '代拿订单 · ' + cart.merchant.short,
          at: now(), type: 'out'
        });
      }

      this.state.orders.unshift(order);
      this.state.cart = null;
      this.notify('order', '订单已提交', '正在等待代拿员接单，预计 ' + cart.merchant.eta + ' 分钟送达', order.id);
      this.save(); this.emit('change');
      return { ok: true, order };
    },

    order(id) { return this.state.orders.find(o => o.id === id) || null; },

    cancelOrder(id, reason) {
      const o = this.order(id);
      if (!o) return { ok: false, error: '订单不存在' };
      if (o.status !== 'pending') return { ok: false, error: '代拿员已接单，无法取消，请联系客服' };
      o.status = 'cancelled';
      o.updatedAt = now();
      o.cancelReason = reason || '用户主动取消';
      o.timeline.push({ key: 'cancelled', label: D.TIMELINE_LABELS.cancelled, at: now(), note: o.cancelReason });
      if (o.payMethod === 'balance') {
        this.state.wallet.balance = round(this.state.wallet.balance + o.amounts.total);
        this.state.wallet.history.unshift({
          id: uid('w_'), amount: o.amounts.total, title: '订单取消退款', at: now(), type: 'in'
        });
      }
      this.notify('order', '订单已取消', '款项已原路退回，期待下次为你服务', o.id);
      this.save(); this.emit('change');
      return { ok: true };
    },

    confirmReceipt(id) {
      const o = this.order(id);
      if (!o || o.status !== 'arrived') return { ok: false, error: '当前状态无法确认收货' };
      o.status = 'completed';
      o.updatedAt = now();
      o.timeline.push({ key: 'completed', label: D.TIMELINE_LABELS.completed, at: now() });
      this.notify('order', '订单已完成', '感谢使用顺路，期待下次为你服务', o.id);
      this.save(); this.emit('change');
      return { ok: true };
    },

    rateOrder(id, { stars, tags, text }) {
      const o = this.order(id);
      if (!o) return;
      o.rating = { stars, tags: tags || [], text: text || '', at: now() };
      if (o.status === 'arrived') this.confirmReceipt(id);
      this.notify('order', '评价成功', '感谢你的评价，我们会继续把每一单送好', o.id);
      this.save(); this.emit('change');
    },

    reorder(id) {
      const o = this.order(id);
      if (!o) return { ok: false, error: '订单不存在' };
      const m = this.merchant(o.merchantId);
      if (!m) return { ok: false, error: '商家已休息' };
      const items = {};
      o.items.forEach(i => { items[i.id] = i.qty; });
      this.state.cart = { merchantId: m.id, items };
      this.save(); this.emit('change');
      return { ok: true };
    },

    /* ---------- 收藏 ---------- */
    isFavorite(id) { return this.state.favorites.indexOf(id) > -1; },
    toggleFavorite(id) {
      const i = this.state.favorites.indexOf(id);
      if (i > -1) this.state.favorites.splice(i, 1); else this.state.favorites.push(id);
      this.save(); this.emit('change');
      return this.state.favorites.indexOf(id) > -1;
    },

    /* ---------- 通知 ---------- */
    notify(type, title, body, orderId) {
      this.state.notifications.unshift({
        id: uid('n_'), type, title, body, orderId: orderId || null, at: now(), read: false
      });
      this.state.notifications = this.state.notifications.slice(0, 40);
    },

    markNotificationsRead() {
      let changed = false;
      this.state.notifications.forEach(n => { if (!n.read) { n.read = true; changed = true; } });
      if (changed) { this.save(); this.emit('change'); }
    },

    /* ---------- 钱包 ---------- */
    recharge(amount, title) {
      const v = round(Number(amount));
      if (!v || v <= 0) return { ok: false, error: '充值金额需大于 0' };
      this.state.wallet.balance = round(this.state.wallet.balance + v);
      this.state.wallet.history.unshift({
        id: uid('w_'), amount: v, title: title || '余额充值', at: now(), type: 'in'
      });
      this.save(); this.emit('change');
      return { ok: true };
    },

    /* ---------- 演示数据 ---------- */
    seedContent() {
      const address = this.address(this.state.defaultAddressId) || this.state.addresses[0] ||
        { building: '南苑 3 号楼', detail: '512 室 · 送到楼下', phone: '138 0013 8000', tag: '宿舍' };

      this.state.wallet = {
        balance: 126,
        history: [
          { id: uid('w_'), amount: 150, title: '余额充值', at: now() - 3 * 86400000, type: 'in' },
          { id: uid('w_'), amount: 10, title: '新生礼金', at: now() - 3 * 86400000 + 60000, type: 'in' },
          { id: uid('w_'), amount: -34, title: '代拿订单 · 白鹭食堂', at: now() - 2 * 86400000, type: 'out' }
        ]
      };

      /* 已完成、已评价：白鹭食堂 */
      const m1 = this.merchant('m1');
      const o1 = this.buildOrder({
        merchant: m1,
        items: this.snapshot(m1, [{ id: 'd101', qty: 1 }, { id: 'd105', qty: 1 }, { id: 'd106', qty: 1 }]),
        address,
        status: 'completed',
        placedAt: now() - 2 * 86400000 - 3 * 3600000,
        payMethod: 'balance',
        remark: '微辣，米饭多一点'
      });
      o1.timeline = [
        { key: 'pending', label: D.TIMELINE_LABELS.pending, at: o1.createdAt },
        { key: 'accepted', label: D.TIMELINE_LABELS.accepted, at: o1.createdAt + 5 * 60000 },
        { key: 'purchased', label: D.TIMELINE_LABELS.purchased, at: o1.createdAt + 14 * 60000 },
        { key: 'delivering', label: D.TIMELINE_LABELS.delivering, at: o1.createdAt + 18 * 60000 },
        { key: 'arrived', label: D.TIMELINE_LABELS.arrived, at: o1.createdAt + 26 * 60000 },
        { key: 'completed', label: D.TIMELINE_LABELS.completed, at: o1.createdAt + 31 * 60000 }
      ];
      o1.etaAt = o1.createdAt + 26 * 60000;
      o1.rating = { stars: 5, tags: ['准时送达', '包装完好'], text: '代拿小哥很准时，沙茶面还是热的，好评！', at: o1.createdAt + 32 * 60000 };

      /* 已完成、未评价：树下咖啡 */
      const m4 = this.merchant('m4');
      const o2 = this.buildOrder({
        merchant: m4,
        items: this.snapshot(m4, [{ id: 'd401', qty: 2 }, { id: 'd405', qty: 1 }]),
        address,
        status: 'completed',
        placedAt: now() - 86400000 - 2 * 3600000,
        payMethod: 'wechat',
        remark: '一杯去冰，谢谢'
      });
      o2.timeline = [
        { key: 'pending', label: D.TIMELINE_LABELS.pending, at: o2.createdAt },
        { key: 'accepted', label: D.TIMELINE_LABELS.accepted, at: o2.createdAt + 3 * 60000 },
        { key: 'purchased', label: D.TIMELINE_LABELS.purchased, at: o2.createdAt + 9 * 60000 },
        { key: 'delivering', label: D.TIMELINE_LABELS.delivering, at: o2.createdAt + 12 * 60000 },
        { key: 'arrived', label: D.TIMELINE_LABELS.arrived, at: o2.createdAt + 24 * 60000 },
        { key: 'completed', label: D.TIMELINE_LABELS.completed, at: o2.createdAt + 28 * 60000 }
      ];
      o2.etaAt = o2.createdAt + 24 * 60000;

      /* 待接单：留给代拿员端接单，演示两端联动 */
      const m2 = this.merchant('m2');
      const o3 = this.buildOrder({
        merchant: m2,
        items: this.snapshot(m2, [{ id: 'd201', qty: 1 }, { id: 'd203', qty: 1 }]),
        address,
        status: 'pending',
        placedAt: now() - 2 * 60000,
        payMethod: 'wechat',
        remark: '大盘鸡微辣，谢谢'
      });
      o3.etaAt = now() + 18 * 60000;

      this.state.orders = [o3, o1, o2];

      this.state.notifications = [
        { id: uid('n_'), type: 'order', title: '订单已提交', body: '凤凰餐厅订单已提交，正在等待代拿员接单', orderId: o3.id, at: now() - 2 * 60000, read: false },
        { id: uid('n_'), type: 'order', title: '订单已完成', body: '感谢使用顺路，记得给代拿员一个评价', orderId: o2.id, at: now() - 86400000, read: true },
        { id: uid('n_'), type: 'system', title: '欢迎来到顺路', body: '南北区食堂都能代拿，下单后等待代拿员接单', orderId: null, at: now() - 3 * 86400000, read: true }
      ];
    }
  };

  window.ShunluStore = Store;
})();
