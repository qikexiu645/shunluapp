/* =========================================================
   顺路 · 页面与交互
   ========================================================= */
(function () {
  'use strict';

  const D = window.ShunluData;
  const S = window.ShunluStore;
  const UI = window.ShunluUI;
  const SUP = window.ShunluSupport;
  const APP = window.ShunluApplications;
  const MAIL = window.ShunluMail;
  const I = UI.icon;
  const esc = UI.esc;
  const fmt = UI.fmt;

  const viewEl = document.getElementById('view');
  const bodyEl = document.getElementById('appBody');
  const tabbarEl = document.getElementById('tabbar');
  const dockEl = document.getElementById('dock');

  const App = {
    route: null,
    lastKey: '',
    cat: 'all',
    ordersTab: 'all',
    query: '',
    hero: 0,
    checkout: null,
    scrollTarget: '',
    pendingCodeTimer: null,
    supportDraft: null,
    applyNoticePassed: false,
    applyNoticeTimer: null,
    reapply: false,
    timers: {},
    busy: false
  };
  window.ShunluApp = App;

  const SUP_CATS = {
    appeal: ['订单判责', '费用争议', '账号处理', '其他'],
    complaint: ['服务态度', '送达超时', '餐品问题', '费用问题', '其他']
  };

  function supportKey() {
    const u = S.user();
    return 'student:' + String((u && u.phone) || 'demo').replace(/\s/g, '');
  }

  function supportUnread() {
    return S.user() ? SUP.unreadFor('student', supportKey()) : 0;
  }

  function supportStatus(t) {
    return SUP.STATUS[t.status] || SUP.STATUS.pending;
  }

  function runnerApplication() {
    const u = S.user();
    return u ? APP.forStudent(u.phone) : null;
  }

  function applyStatusMeta(status) {
    return APP.STATUS[status] || APP.STATUS.pending;
  }

  function runnerDownloadURL() {
    return new URL('runner.html', location.href).href;
  }

  function studentMail() {
    const u = S.user();
    return u ? MAIL.forStudent(u.phone) : [];
  }

  function mailUnread() {
    const u = S.user();
    return u ? MAIL.unreadFor('student', u.phone) : 0;
  }

  const TABS = [
    { id: 'home', label: '首页', icon: 'home', href: '#/home' },
    { id: 'orders', label: '订单', icon: 'receipt', href: '#/orders' },
    { id: 'profile', label: '我的', icon: 'user', href: '#/profile' }
  ];

  /* =========================================================
     工具
     ========================================================= */
  function go(hash) {
    if (location.hash === hash) render();
    else location.hash = hash;
  }

  function stageIndex(status) {
    return status === 'completed' ? 4 : Math.max(0, D.FLOW.indexOf(status));
  }

  function etaHTML(o) {
    if (o.status === 'arrived' || o.status === 'completed' || o.status === 'cancelled') return '';
    return '<b data-eta="' + o.etaAt + '">--:--</b><span>预计 ' + UI.hhmm(o.etaAt) + ' 送达</span>';
  }

  function priceHTML(n) { return '<i>¥</i>' + fmt(n); }

  function merchantCard(m, i) {
    return '<button class="mcard" style="--tint:' + m.tint + ';--i:' + i + '" data-act="go" data-href="#/merchant/' + m.id + '">' +
      '<div class="mcard__thumb">' + m.emoji + '</div>' +
      '<div class="mcard__body">' +
        '<div class="mcard__title"><strong>' + esc(m.name) + '</strong>' +
          (m.badge ? '<span class="badge">' + esc(m.badge) + '</span>' : '') + '</div>' +
        '<div class="mcard__meta"><span class="star">' + I('star') + m.rating + '</span>' +
          '<span>·</span><span>月售 ' + m.sales + '</span><span>·</span><span>' + m.distance + 'm</span></div>' +
        '<div class="mcard__tags">' + m.tags.map(t => '<em>' + esc(t) + '</em>').join('') + '</div>' +
        '<div class="mcard__promo">' + esc(m.promo) + '</div>' +
      '</div>' +
      '<div class="mcard__eta"><b>' + m.eta + '′</b>代拿 ¥' + fmt(m.fee) + '</div>' +
    '</button>';
  }

  function stockOf(dish) {
    const cart = S.state.cart && S.state.cart.items ? S.state.cart.items : {};
    return cart[dish.id] || 0;
  }

  function stepper(merchantId, dish) {
    const qty = stockOf(dish);
    return '<div class="stepper">' +
      (qty > 0 ? '<button class="stepper__btn stepper__btn--minus" data-act="minus" data-m="' + merchantId + '" data-d="' + dish.id + '" aria-label="减少">' + I('minus') + '</button>' +
        '<span class="stepper__qty">' + qty + '</span>' : '') +
      '<button class="stepper__btn stepper__btn--add" data-act="add" data-m="' + merchantId + '" data-d="' + dish.id + '" aria-label="加入购物车">' + I('plus') + '</button>' +
    '</div>';
  }

  /* =========================================================
     登录
     ========================================================= */
  function viewLogin() {
    return '<div class="page login">' +
      '<div class="login__art" aria-hidden="true">' +
        '<span class="login__float login__float--1">🥡</span>' +
        '<span class="login__float login__float--2">🧋</span>' +
        '<span class="login__float login__float--3">🍜</span>' +
      '</div>' +
      '<div class="login__brand">' +
        '<div class="login__logo">' + UI.logo + '</div>' +
        '<h1 class="login__title">顺路<span>CAMPUS ERRAND</span></h1>' +
        '<p class="login__slogan">让顺路，变成顺风。<br>食堂、奶茶、水果，一键代取送到楼下。</p>' +
      '</div>' +
      '<div class="login__feats">' +
        '<span class="login__feat">' + I('clock') + '最快 15 分钟</span>' +
        '<span class="login__feat">' + I('shield') + '学生实名代拿</span>' +
        '<span class="login__feat">' + I('route') + '全程可追踪</span>' +
      '</div>' +
      '<div class="login__form">' +
        '<label class="login__field"><span>+86</span>' +
          '<input id="loginPhone" inputmode="numeric" maxlength="11" autocomplete="tel" placeholder="请输入手机号"></label>' +
        '<label class="login__field"><span>验证码</span>' +
          '<input id="loginCode" inputmode="numeric" maxlength="4" autocomplete="one-time-code" placeholder="演示验证码 1234">' +
          '<button class="login__code" id="codeBtn" type="button" data-act="send-code">获取验证码</button></label>' +
        '<button class="btn btn--primary btn--lg btn--block login__submit" data-act="login-submit">登录 / 注册</button>' +
        '<div class="login__divider">或</div>' +
        '<button class="login__demo" data-act="login-demo">' + I('sparkle') + '一键体验（演示账号）</button>' +
        '<p class="login__hint">演示环境不发送真实短信，验证码填 1234 即可</p>' +
      '</div>' +
      '<p class="login__agree">登录即代表同意 <b>《用户协议》</b> 与 <b>《隐私政策》</b><br>顺路 · 仅服务于本校师生</p>' +
    '</div>';
  }

  /* =========================================================
     首页
     ========================================================= */
  function viewHome() {
    const s = S.state;
    const user = s.user;
    const addr = S.address(s.defaultAddressId);
    const active = S.activeOrders().sort((a, b) => b.createdAt - a.createdAt)[0];
    const unread = S.unreadCount();
    const cat = App.cat;
    const list = D.MERCHANTS.filter(m => cat === 'all' || m.cat === cat);
    const catObj = D.CATEGORIES.find(c => c.id === cat);

    const heroSlides = D.HERO_SLIDES.map((sl, i) =>
      '<div class="hero__slide hero__slide--' + sl.tone + '">' +
        '<div class="hero__copy">' +
          '<div class="hero__eyebrow">' + esc(sl.eyebrow) + '</div>' +
          '<div class="hero__title">' + esc(sl.title) + '</div>' +
          '<div class="hero__desc">' + esc(sl.desc) + '</div>' +
        '</div>' +
        '<span class="hero__emoji">' + sl.emoji + '</span>' +
        '<button class="hero__cta" data-act="hero" data-idx="' + i + '">' + esc(sl.cta) + I('chevronRight') + '</button>' +
      '</div>').join('');

    const activeCard = active ? (() => {
      const idx = stageIndex(active.status);
      const pct = Math.round((idx / (D.FLOW.length - 1)) * 100);
      return '<div class="live">' +
        '<div class="live__top">' +
          '<div class="live__emoji">' + active.merchantEmoji + '</div>' +
          '<div class="live__meta">' +
            '<div class="live__name">' + esc(active.merchantShort) + ' · ' + active.items.reduce((n, i) => n + i.qty, 0) + ' 件</div>' +
            '<div class="live__sub">' + esc(D.STATUS[active.status].desc) + '</div>' +
          '</div>' +
          '<div class="live__eta">' + (active.status === 'arrived'
            ? '<b>已送达</b><span style="font-size:9px;color:var(--ink-3)">记得取餐</span>'
            : active.status === 'pending'
              ? '<b style="font-size:13px">待接单</b><span style="font-size:9px;color:var(--ink-3)">等待代拿员</span>'
              : '<b data-eta="' + active.etaAt + '">--:--</b><span style="font-size:9px;color:var(--ink-3)">预计送达</span>') + '</div>' +
        '</div>' +
        '<div class="live__bar"><span style="width:' + pct + '%"></span></div>' +
        '<div class="live__foot"><span>' + esc(D.STATUS[active.status].label) + ' · 订单 ' + active.no.slice(-6) + '</span>' +
          '<button class="live__link" data-act="go" data-href="#/order/' + active.id + '">查看进度' + I('chevronRight') + '</button></div>' +
      '</div>';
    })() : '';

    const cats = D.CATEGORIES.map(c =>
      '<button class="cat' + (cat === c.id ? ' is-active' : '') + '" data-act="set-cat" data-cat="' + c.id + '">' +
        '<span class="cat__tile">' + c.emoji + '</span><span>' + esc(c.label) + '</span>' +
      '</button>').join('');

    const hot = [];
    D.MERCHANTS.forEach(m => m.dishes.forEach(d => { if (d.hot) hot.push({ m, d }); }));
    const hotCards = hot.slice(0, 7).map(({ m, d }) =>
      '<article class="dish-mini" style="--tint:' + m.tint + '">' +
        '<div class="dish-mini__thumb">' + d.emoji + '</div>' +
        '<strong>' + esc(d.name) + '</strong>' +
        '<p>' + esc(m.short) + '</p>' +
        '<div class="dish-mini__row"><span class="price" style="font-size:14px"><i>¥</i>' + fmt(d.price) + '</span>' +
          '<button class="dish-mini__add" data-act="quick-add" data-m="' + m.id + '" data-d="' + d.id + '" aria-label="加入购物车">' + I('plus') + '</button></div>' +
      '</article>').join('');

    return '<div class="page home">' +
      '<div class="home-top">' +
        '<div class="home-top__row">' +
          '<div class="brandline">' +
            '<span class="brandline__mark">' + UI.logo + '</span>' +
            '<div><div class="brandline__name">顺路</div><div class="brandline__tag">Campus Errand</div></div>' +
          '</div>' +
          '<div class="home-top__actions">' +
            '<button class="icon-btn" data-act="go" data-href="#/search" aria-label="搜索">' + I('search') + '</button>' +
            '<button class="icon-btn" data-act="sheet" data-sheet="notifications" aria-label="消息通知">' + I('bell') +
              (unread ? '<span class="icon-btn__dot"></span>' : '') + '</button>' +
            '<button class="avatar" style="width:36px;height:36px;border-radius:12px;font-size:17px" data-act="go" data-href="#/profile" aria-label="我的">' + (user.avatar || '🐣') + '</button>' +
          '</div>' +
        '</div>' +
        '<button class="address-pill" data-act="sheet" data-sheet="address">' +
          '<span class="address-pill__pin">' + I('pin') + '</span>' +
          '<span class="address-pill__text"><span class="address-pill__label">送到</span>' +
            '<span class="address-pill__value">' + esc(addr ? addr.building + ' · ' + addr.detail : '请添加收货地址') + '</span></span>' +
          '<span class="address-pill__chev">' + I('chevronDown') + '</span>' +
        '</button>' +
        '<div class="greeting">' +
          '<h1>' + UI.greeting() + '，' + esc(user.name) + ' <span style="font-size:22px">👋</span></h1>' +
          '<p>' + (active ? '你有 1 单正在路上，慢慢等就好' : '食堂排队太费时间，让顺路的同学帮你带') + '</p>' +
        '</div>' +
      '</div>' +

      '<section class="hero">' +
        '<div class="hero__viewport">' +
          '<div class="hero__track" id="heroTrack" style="transform:translateX(-' + (App.hero % D.HERO_SLIDES.length) * 100 + '%)">' + heroSlides + '</div>' +
          '<div class="hero__dots">' + D.HERO_SLIDES.map((_, i) =>
            '<span class="hero__dot' + (i === App.hero % D.HERO_SLIDES.length ? ' is-on' : '') + '"></span>').join('') + '</div>' +
        '</div>' +
      '</section>' +

      '<nav class="cats">' + cats + '</nav>' +
      activeCard +

      '<section class="section" id="rec">' +
        '<div class="section__head">' +
          '<div><h2>为你推荐</h2><p>' + (cat === 'all' ? '校园里正在被点单的好店' : catObj.label + ' · ' + list.length + ' 家') + '</p></div>' +
          (cat !== 'all'
            ? '<button class="chip is-brand" data-act="set-cat" data-cat="all">' + esc(catObj.label) + I('close') + '</button>'
            : '<button class="link-btn" data-act="go" data-href="#/search">全部' + I('chevronRight') + '</button>') +
        '</div>' +
        '<div class="mlist">' + list.map(merchantCard).join('') + '</div>' +
      '</section>' +

      '<section class="section">' +
        '<div class="section__head"><div><h2>大家都在点</h2><p>来自校园的实时人气单品</p></div></div>' +
      '</section>' +
      '<div class="hscroll">' + hotCards + '</div>' +
      '<p class="profile__foot">— 顺路 · 让顺路变成顺风 —</p>' +
    '</div>';
  }

  /* =========================================================
     商家详情
     ========================================================= */
  function viewMerchant(m) {
    const fav = S.isFavorite(m.id);
    const cart = S.cartOf(m.id);
    const groups = m.groups.map(g => ({ name: g, dishes: m.dishes.filter(d => d.group === g) })).filter(g => g.dishes.length);
    const idx = D.MERCHANTS.indexOf(m);
    const reviews = [D.REVIEW_POOL[idx % D.REVIEW_POOL.length], D.REVIEW_POOL[(idx + 2) % D.REVIEW_POOL.length], D.REVIEW_POOL[(idx + 4) % D.REVIEW_POOL.length]];

    return '<div class="page merchant">' +
      '<div class="mhero" style="--tint:' + m.tint + '">' +
        '<div class="mhero__nav">' +
          '<button class="icon-btn icon-btn--blur" data-act="go" data-href="#/home" aria-label="返回">' + I('arrowLeft') + '</button>' +
          '<button class="icon-btn icon-btn--blur" data-act="fav" data-id="' + m.id + '" aria-label="收藏">' +
            (fav ? '<span style="color:var(--brand)">' + I('heart') + '</span>' : I('heart')) + '</button>' +
        '</div>' +
        '<span class="mhero__emoji">' + m.emoji + '</span>' +
        '<div class="mhero__body">' +
          '<div class="eyebrow mhero__eyebrow">' + esc(m.catLabel) + ' · 距离 ' + m.distance + 'm</div>' +
          '<h1 class="mhero__name">' + esc(m.name) + '</h1>' +
          '<div class="mhero__meta"><span class="star">' + I('star') + m.rating + '</span><span>月售 ' + m.sales + ' 单</span><span>·</span><span>' + m.eta + ' 分钟</span></div>' +
          '<div class="mhero__tags">' + m.tags.map(t => '<em>' + esc(t) + '</em>').join('') + '</div>' +
        '</div>' +
      '</div>' +
      '<div class="msheet">' +
        '<div class="promo">' + I('ticket') +
          '<span class="promo__text"><b>' + esc(m.promo) + '</b><em>' + esc(m.notice) + '</em></span></div>' +
        '<div class="menu">' +
          groups.map(g =>
            '<div class="menu__group">' +
              '<div class="menu__group-head"><h3>' + esc(g.name) + '</h3><span>' + g.dishes.length + ' 款</span></div>' +
              g.dishes.map(d =>
                '<article class="dish">' +
                  '<div class="dish__main">' +
                    '<div class="dish__title"><strong>' + esc(d.name) + '</strong>' +
                      (d.tags.indexOf('招牌') > -1 ? '<span class="badge">招牌</span>' : '') + '</div>' +
                    '<p class="dish__desc">' + esc(d.desc) + '</p>' +
                    (d.tags.filter(t => t !== '招牌').length
                      ? '<div class="dish__tags">' + d.tags.filter(t => t !== '招牌').map(t =>
                        '<em' + (t === '人气' || t === '新品' ? ' class="is-hot"' : '') + '>' + esc(t) + '</em>').join('') + '</div>'
                      : '') +
                    '<div class="dish__foot">' +
                      '<div><div class="dish__price"><span class="price">' + priceHTML(d.price) + '</span>' +
                        (d.orig ? '<s>¥' + fmt(d.orig) + '</s>' : '') + '</div>' +
                        '<div class="dish__sale">月售 ' + d.sales + '</div></div>' +
                      stepper(m.id, d) +
                    '</div>' +
                  '</div>' +
                  '<div class="dish__thumb">' + d.emoji + '</div>' +
                '</article>').join('') +
            '</div>').join('') +
        '</div>' +
        '<div class="reviews">' +
          '<div class="section__head"><div><h2 style="font-size:16px">食客评价</h2><p>' + reviews.length + ' 条真实评价</p></div>' +
            '<span class="star" style="font-size:11px">' + I('star') + m.rating + '</span></div>' +
          reviews.map(r =>
            '<div class="review">' +
              '<span class="review__ava">' + r.emoji + '</span>' +
              '<div class="review__body">' +
                '<div class="review__top"><strong>' + r.name + '</strong><span>' + r.ago + '</span></div>' +
                '<div class="review__stars">' + '★★★★★'.slice(0, r.stars) + '<span style="color:var(--ink-4)">' + '★★★★★'.slice(0, 5 - r.stars) + '</span></div>' +
                '<p class="review__text">' + esc(r.text) + '</p>' +
              '</div>' +
            '</div>').join('') +
        '</div>' +
        '<p class="profile__foot">— 已经到底啦 —</p>' +
      '</div>' +
    '</div>';
  }

  function dockMerchant(m) {
    const cart = S.cartOf(m.id);
    const count = cart ? cart.items.reduce((n, i) => n + i.qty, 0) : 0;
    const goods = cart ? cart.items.reduce((n, i) => n + i.price * i.qty, 0) : 0;
    return '<div class="cartbar' + (count ? '' : ' cartbar--empty') + '">' +
      '<button class="cartbar__icon" data-act="cart-sheet" aria-label="查看购物车">' + I('bag') +
        (count ? '<span class="cartbar__count">' + count + '</span>' : '') + '</button>' +
      '<div class="cartbar__info">' +
        (count
          ? '<div class="cartbar__price"><i>¥</i>' + fmt(goods) + '</div><div class="cartbar__sub">另需代拿费 ¥' + fmt(m.fee) + ' · 预计 ' + m.eta + ' 分钟</div>'
          : '<div style="font-size:12.5px;font-weight:700">购物车是空的</div><div class="cartbar__sub">先看看招牌菜吧</div>') +
      '</div>' +
      '<button class="cartbar__btn" data-act="checkout" ' + (count ? '' : 'disabled') + '>去结算' + I('arrowRight') + '</button>' +
    '</div>';
  }

  /* =========================================================
     确认订单
     ========================================================= */
  function ensureCheckout() {
    const cart = S.cartOf();
    if (!cart) return null;
    if (!App.checkout) {
      App.checkout = {
        addressId: S.state.defaultAddressId,
        payMethod: 'wechat',
        timeMode: 'asap',
        remark: ''
      };
    }
    if (!App.checkout.addressId) App.checkout.addressId = S.state.defaultAddressId;
    return cart;
  }

  function checkoutTotals() {
    const cart = S.cartOf();
    if (!cart) return null;
    const goods = cart.items.reduce((n, i) => n + i.price * i.qty, 0);
    const fee = cart.merchant.fee;
    const packing = cart.merchant.packing;
    const total = goods + fee + packing;
    return { cart, goods, fee, packing, total };
  }

  function viewCheckout() {
    const cart = ensureCheckout();
    if (!cart) {
      return '<div class="page"><div class="navbar"><button class="icon-btn" data-act="go" data-href="#/home">' + I('arrowLeft') + '</button>' +
        '<span class="navbar__title">确认订单</span><span class="navbar__side"></span></div>' +
        UI.empty('🛒', '购物车空空的', '去首页挑点好吃的吧') +
        '<div style="padding:0 18px"><button class="btn btn--primary btn--block" data-act="go" data-href="#/home">去逛逛</button></div></div>';
    }
    const t = checkoutTotals();
    const addr = S.address(App.checkout.addressId) || {
      building: '请选择收货地址', detail: '点击添加宿舍楼或教学楼', phone: '', tag: '待完善'
    };
    const m = cart.merchant;
    const nowT = Date.now();
    const asapAt = nowT + (m.eta + 5) * 60000;
    const timeOpts = [
      { id: 'asap', label: '尽快送达', sub: UI.hhmm(asapAt) },
      { id: '30', label: '30 分钟后', sub: UI.hhmm(nowT + 30 * 60000) },
      { id: '60', label: '1 小时后', sub: UI.hhmm(nowT + 60 * 60000) }
    ];

    const payMethods = [
      { id: 'balance', name: '余额支付', sub: '可用余额 ¥' + fmt(S.state.wallet.balance), emoji: '💳', tint: 'var(--brand-soft)' },
      { id: 'wechat', name: '微信支付', sub: '推荐使用', emoji: '💚', tint: 'var(--green-soft)' },
      { id: 'alipay', name: '支付宝', sub: '花呗可用', emoji: '💙', tint: 'var(--blue-soft)' }
    ];

    return '<div class="page checkout">' +
      '<div class="navbar">' +
        '<button class="icon-btn" data-act="go" data-href="#/merchant/' + m.id + '" aria-label="返回">' + I('arrowLeft') + '</button>' +
        '<span class="navbar__title">确认订单</span>' +
        '<span class="navbar__side"></span>' +
      '</div>' +

      '<button class="co-address" data-act="sheet" data-sheet="address" data-mode="checkout">' +
        '<div class="co-address__row"><strong>' + esc(addr.building) + '</strong>' +
          '<span class="badge badge--gray">' + esc(addr.tag || '本校') + '</span></div>' +
        '<div class="co-address__detail">' + esc(addr.detail) + '</div>' +
        '<div class="co-address__phone">' + (addr.phone ? esc(addr.phone) + ' · ' : '') + esc(S.user().name) + '</div>' +
        '<span class="co-address__edit">' + I('chevronRight') + '</span>' +
      '</button>' +

      '<div class="co-card">' +
        '<div class="co-row" style="flex-direction:column;align-items:stretch;gap:9px">' +
          '<div class="row-between"><span class="co-row__label" style="font-size:12.5px;color:var(--ink-2);font-weight:500">' + I('clock') + '送达时间</span>' +
            '<span class="tiny muted">' + (App.checkout.timeMode === 'asap' ? '优先派单' : '预约单') + '</span></div>' +
          '<div class="time-chips">' + timeOpts.map(op =>
            '<button class="time-chip' + (App.checkout.timeMode === op.id ? ' is-active' : '') + '" data-act="time-mode" data-mode="' + op.id + '">' +
              '<b>' + op.label + '</b><span>' + op.sub + '</span></button>').join('') + '</div>' +
        '</div>' +
        '<div class="co-row">' +
          '<span class="co-row__label">' + I('shop') + '商家</span>' +
          '<span class="co-row__value" style="font-size:11.5px">' + esc(m.name) + '</span>' +
        '</div>' +
      '</div>' +

      '<div class="co-card">' +
        '<div class="co-items">' + t.cart.items.map(i =>
          '<div class="co-item">' +
            '<span class="co-item__emoji">' + i.emoji + '</span>' +
            '<span class="co-item__name">' + esc(i.name) + '<span>' + esc(i.desc || '') + '</span></span>' +
            '<span class="co-item__qty">×' + i.qty + '</span>' +
            '<span class="co-item__price">¥' + fmt(i.price * i.qty) + '</span>' +
          '</div>').join('') + '</div>' +
        '<div class="co-fees">' +
          '<div class="co-fee"><span>商品小计</span><b>¥' + fmt(t.goods) + '</b></div>' +
          '<div class="co-fee"><span>校园代拿费</span><b>¥' + fmt(t.fee) + '</b></div>' +
          (t.packing ? '<div class="co-fee"><span>打包费</span><b>¥' + fmt(t.packing) + '</b></div>' : '') +
        '</div>' +
      '</div>' +

      '<div class="co-card">' +
        '<div class="co-row" style="padding-top:12px;padding-bottom:12px">' +
          '<span class="co-row__label">' + I('edit') + '备注</span>' +
          '<input id="remarkInput" class="remark-input" placeholder="口味、放置位置等（选填）" maxlength="40" value="' + esc(App.checkout.remark) + '">' +
        '</div>' +
      '</div>' +

      '<div class="co-card">' +
        '<div class="pay-list">' + payMethods.map(p =>
          '<button class="pay' + (App.checkout.payMethod === p.id ? ' is-active' : '') + '" data-act="pay-method" data-method="' + p.id + '">' +
            '<span class="pay__icon" style="background:' + p.tint + '">' + p.emoji + '</span>' +
            '<span class="pay__name">' + p.name + '<small>' + p.sub + '</small></span>' +
            '<span class="radio"></span>' +
          '</button>').join('') + '</div>' +
      '</div>' +

      '<p style="text-align:center;font-size:9.5px;color:var(--ink-4);margin:16px 18px 0;line-height:1.6">下单即视为同意《顺路代拿服务协议》<br>代拿员将在取餐后联系你，请保持手机畅通</p>' +
    '</div>';
  }

  function dockCheckout() {
    const t = checkoutTotals();
    if (!t) return '';
    return '<div class="paybar">' +
      '<div class="paybar__info"><div class="paybar__total"><i>¥</i>' + fmt(t.total) + '</div>' +
        '<div class="paybar__sub">含代拿费 ¥' + fmt(t.fee) + ' · 打包费 ¥' + fmt(t.packing) + '</div></div>' +
      '<button class="btn btn--primary btn--lg" data-act="place-order">提交订单</button>' +
    '</div>';
  }

  /* =========================================================
     订单列表
     ========================================================= */
  function orderCard(o, i) {
    const thumbs = o.items.slice(0, 3).map(it => '<span class="order-card__thumb">' + it.emoji + '</span>').join('');
    const more = o.items.length > 3 ? '<span class="order-card__thumb order-card__thumb--more">+' + (o.items.length - 3) + '</span>' : '';
    const names = o.items.map(it => it.name + '×' + it.qty).join('、');
    return '<article class="order-card" style="--i:' + i + '" data-act="go" data-href="#/order/' + o.id + '">' +
      '<div class="order-card__head">' +
        '<span class="order-card__emoji">' + o.merchantEmoji + '</span>' +
        '<span class="order-card__name">' + esc(o.merchantName) + '</span>' +
        UI.pill(o.status) +
      '</div>' +
      '<div class="order-card__body">' +
        '<div class="order-card__thumbs">' + thumbs + more + '</div>' +
        '<div class="order-card__summary">' +
          '<div class="order-card__items">' + esc(names) + '</div>' +
          '<div class="order-card__time">' + UI.dateTime(o.createdAt) + ' · ' + o.items.reduce((n, it) => n + it.qty, 0) + ' 件</div>' +
        '</div>' +
      '</div>' +
      '<div class="order-card__foot">' +
        '<span class="order-card__total">合计 <b>¥' + fmt(o.amounts.total) + '</b>' +
          (o.refundedTotal ? '<em class="order-card__refund">已退 ¥' + fmt(o.refundedTotal) + '</em>' : '') + '</span>' +
        '<span class="order-card__actions">' + orderActions(o) + '</span>' +
      '</div>' +
    '</article>';
  }

  function orderActions(o) {
    if (o.status === 'pending') {
      return '<button class="btn btn--ghost btn--sm" data-act="cancel-order" data-id="' + o.id + '">取消</button>' +
        '<button class="btn btn--dark btn--sm" data-act="go" data-href="#/order/' + o.id + '">查看进度</button>';
    }
    if (o.status === 'accepted') {
      return '<button class="btn btn--ghost btn--sm" data-act="call-runner" data-id="' + o.id + '">联系代拿</button>' +
        '<button class="btn btn--dark btn--sm" data-act="go" data-href="#/order/' + o.id + '">查看进度</button>';
    }
    if (o.status === 'purchased' || o.status === 'delivering') {
      return '<button class="btn btn--ghost btn--sm" data-act="call-runner" data-id="' + o.id + '">联系代拿</button>' +
        '<button class="btn btn--dark btn--sm" data-act="go" data-href="#/order/' + o.id + '">查看进度</button>';
    }
    if (o.status === 'arrived') {
      return '<button class="btn btn--ghost btn--sm" data-act="go" data-href="#/order/' + o.id + '">查看进度</button>' +
        '<button class="btn btn--primary btn--sm" data-act="confirm-receipt" data-id="' + o.id + '">确认收货</button>';
    }
    if (o.status === 'completed') {
      return (o.rating ? '' : '<button class="btn btn--ghost btn--sm" data-act="rate" data-id="' + o.id + '">评价</button>') +
        '<button class="btn btn--dark btn--sm" data-act="reorder" data-id="' + o.id + '">再来一单</button>';
    }
    return '<button class="btn btn--ghost btn--sm" data-act="reorder" data-id="' + o.id + '">再来一单</button>';
  }

  function viewOrders() {
    const tabs = [
      { id: 'all', label: '全部' }, { id: 'active', label: '进行中' }, { id: 'done', label: '已完成' }
    ];
    const list = S.state.orders.filter(o => {
      if (App.ordersTab === 'active') return S.isActive(o.status);
      if (App.ordersTab === 'done') return o.status === 'completed';
      return true;
    });
    return '<div class="page orders">' +
      '<div class="page-pad" style="padding-top:2px">' +
        '<div class="row-between" style="align-items:flex-end">' +
          '<div><div class="eyebrow">My Orders</div><h1 class="page-title" style="font-size:24px;margin-top:4px">我的订单</h1></div>' +
          '<button class="link-btn" data-act="go" data-href="#/home">继续点单' + I('chevronRight') + '</button>' +
        '</div>' +
      '</div>' +
      '<div class="segmented" style="margin-top:14px">' +
        tabs.map(t => '<button class="' + (App.ordersTab === t.id ? 'is-active' : '') + '" data-act="orders-tab" data-tab="' + t.id + '">' +
          t.label + (t.id === 'active' && S.activeOrders().length ? ' · ' + S.activeOrders().length : '') + '</button>').join('') +
      '</div>' +
      (list.length
        ? list.map(orderCard).join('')
        : UI.empty('🧾', '这里还没有订单', '点一份热乎的，顺路帮你带回宿舍')) +
      (list.length ? '<p class="profile__foot">— 仅展示最近订单 —</p>' : '') +
    '</div>';
  }

  /* =========================================================
     订单详情
     ========================================================= */
  function viewOrderDetail(o) {
    const st = D.STATUS[o.status];
    const idx = stageIndex(o.status);
    const active = S.isActive(o.status);
    const finished = o.status === 'arrived' || o.status === 'completed';
    const step = finished ? 4 : Math.min(4, idx + 1);
    const cancelled = o.status === 'cancelled';
    const stages = ['下单', '接单', '取餐', '途中', '送达'];
    const fill = cancelled ? 0 : Math.min(100, Math.round((step / 4) * 100));

    const track = cancelled ? '' :
      '<div class="track">' +
        '<div class="track__line"><span style="width:' + fill + '%"></span></div>' +
        stages.map((s, i) => {
          const done = finished || i < step;
          const now = !finished && i === step;
          return '<div class="track__node' + (done ? ' is-done' : '') + (now ? ' is-now' : '') + '">' +
            '<span class="track__dot">' + (done ? I('check') : '<i></i>') + '</span>' +
            '<span class="track__label">' + s + '</span></div>';
        }).join('') +
      '</div>';

    const runner = o.runner && !cancelled ?
      '<div class="runner-card">' +
        '<span class="runner-card__ava">' + o.runner.avatar + '</span>' +
        '<span class="runner-card__body">' +
          '<span class="runner-card__name">' + esc(o.runner.name) + '<span class="badge badge--green">顺路代拿员</span></span>' +
          '<span class="runner-card__meta">已接 ' + o.runner.orders + ' 单 · 评分 ' + o.runner.rating.toFixed(1) + ' · 电话 ' + o.runner.phone + '</span>' +
        '</span>' +
        '<span class="runner-card__actions">' +
          '<button class="rc-btn" data-act="call-runner" data-id="' + o.id + '" aria-label="拨打电话">' + I('phone') + '</button>' +
          '<button class="rc-btn rc-btn--alt" data-act="message-runner" data-id="' + o.id + '" aria-label="发消息">' + I('message') + '</button>' +
        '</span>' +
      '</div>' : '';

    const timeline = o.timeline.slice().reverse().map((item, i) => {
      const isNow = i === 0;
      return '<div class="tl-item' + (isNow ? ' is-now' : ' is-done') + '">' +
        '<div class="tl-item__row"><span class="tl-item__label">' + esc(item.label) + '</span>' +
          '<span class="tl-item__time">' + UI.hhmm(item.at) + '</span></div>' +
        (item.note ? '<div class="tl-item__note">' + esc(item.note) + '</div>' : '') +
      '</div>';
    }).join('');

    const review = o.rating ?
      '<div class="detail-card"><div class="detail-card__head"><h3>我的评价</h3><span class="tiny muted">' + UI.dateTime(o.rating.at) + '</span></div>' +
        '<div class="detail-card__body">' +
          '<div class="row-between"><span class="star" style="font-size:12px">' + '★★★★★'.slice(0, o.rating.stars) + '</span>' +
            '<span class="tiny muted">' + (o.rating.tags || []).join(' · ') + '</span></div>' +
          (o.rating.text ? '<p style="font-size:11.5px;color:var(--ink-2);line-height:1.6;margin-top:8px">' + esc(o.rating.text) + '</p>' : '') +
        '</div></div>' : '';

    const afterRows = [];
    (o.refunds || []).forEach(x => afterRows.push({
      icon: 'wallet', tone: 'refund', label: '售后退款', amount: '-' + fmt(x.amount), note: x.reason, at: x.at
    }));
    (o.compensations || []).forEach(x => afterRows.push({
      icon: 'shield', tone: 'comp', label: '客服补偿', amount: '+' + fmt(x.amount), note: x.reason, at: x.at
    }));
    (o.redeliveries || []).forEach(x => afterRows.push({
      icon: 'bag', tone: 'redeliver', label: '补送 / 重做', amount: '', note: x.reason, at: x.at
    }));
    const afterCard = afterRows.length
      ? '<div class="detail-card sup-after-card">' +
          '<div class="detail-card__head"><h3>售后服务</h3><span class="tiny muted">共 ' + afterRows.length + ' 条</span></div>' +
          '<div class="detail-card__body">' + afterRows.map(x =>
            '<div class="sup-after-row">' +
              '<span class="sup-after-row__icon sup-after-row__icon--' + x.tone + '">' + I(x.icon) + '</span>' +
              '<span class="sup-after-row__body"><b>' + x.label + '</b><span>' + esc(x.note || '客服售后处理') + ' · ' + UI.dateTime(x.at) + '</span></span>' +
              (x.amount ? '<em class="sup-after-row__amount is-' + x.tone + '">' + x.amount + '</em>' : '') +
            '</div>').join('') + '</div>' +
        '</div>'
      : '';

    return '<div class="page odetail">' +
      '<div class="navbar">' +
        '<button class="icon-btn" data-act="go" data-href="#/orders" aria-label="返回">' + I('arrowLeft') + '</button>' +
        '<span class="navbar__title">订单详情</span>' +
        '<button class="icon-btn icon-btn--plain" data-act="sheet" data-sheet="help" aria-label="帮助">' + I('help') + '</button>' +
      '</div>' +

      '<div class="ostatus">' +
        '<span class="pill-status' + (st.pill ? ' pill-status--' + st.pill : '') + ' ostatus__badge">' + st.label + '</span>' +
        '<div class="ostatus__eye">Order Status</div>' +
        '<h1>' + st.label + '</h1>' +
        '<p>' + esc(st.desc) + '</p>' +
        (o.status === 'pending'
          ? '<div class="ostatus__cd"><b style="font-size:16px;letter-spacing:0">等待代拿员接单</b><span>预计 ' + UI.hhmm(o.etaAt) + ' 送达</span></div>'
          : active && o.status !== 'arrived'
            ? '<div class="ostatus__cd">' + etaHTML(o) + '</div>'
            : '<div class="ostatus__cd"><b style="font-size:15px;letter-spacing:0">' + esc(o.address.building) + '</b><span>' + esc(o.address.detail) + '</span></div>') +
        track +
      '</div>' +

      runner +

      '<div class="detail-card">' +
        '<div class="detail-card__head"><h3>商品明细</h3>' +
          '<button class="link-btn" data-act="go" data-href="#/merchant/' + o.merchantId + '">店铺' + I('chevronRight') + '</button></div>' +
        '<div class="detail-card__body">' +
          '<div class="co-item" style="padding-bottom:8px"><span class="co-item__emoji">' + o.merchantEmoji + '</span>' +
            '<span class="co-item__name" style="font-weight:800">' + esc(o.merchantName) + '</span></div>' +
          o.items.map(i =>
            '<div class="co-item"><span class="co-item__emoji" style="width:30px;height:30px;font-size:15px">' + i.emoji + '</span>' +
              '<span class="co-item__name">' + esc(i.name) + '</span>' +
              '<span class="co-item__qty">×' + i.qty + '</span>' +
              '<span class="co-item__price">¥' + fmt(i.price * i.qty) + '</span></div>').join('') +
          '<div class="co-fees" style="border-top:1px dashed var(--line-2)">' +
            '<div class="co-fee"><span>商品小计</span><b>¥' + fmt(o.amounts.goods) + '</b></div>' +
            '<div class="co-fee"><span>校园代拿费</span><b>¥' + fmt(o.amounts.fee) + '</b></div>' +
            (o.amounts.packing ? '<div class="co-fee"><span>打包费</span><b>¥' + fmt(o.amounts.packing) + '</b></div>' : '') +
            '<div class="co-fee" style="padding-top:8px;font-size:12px"><span style="color:var(--ink)">实付</span><b style="color:var(--ink);font-size:15px;font-weight:800">¥' + fmt(o.amounts.total) + '</b></div>' +
          '</div>' +
        '</div>' +
      '</div>' +

      '<div class="detail-card">' +
        '<div class="detail-card__head"><h3>订单进度</h3><span class="tiny muted">' + o.timeline.length + ' 个节点</span></div>' +
        '<div class="detail-card__body"><div class="timeline">' + timeline + '</div></div>' +
      '</div>' +

      review +

      '<div class="detail-card">' +
        '<div class="detail-card__head"><h3>订单信息</h3>' +
          '<button class="copy-btn" data-act="copy" data-text="' + o.no + '">' + I('copy') + '复制</button></div>' +
        '<div class="detail-card__body">' +
          '<div class="info-line"><span>订单编号</span><b>' + o.no + '</b></div>' +
          '<div class="info-line"><span>下单时间</span><b>' + UI.dateTime(o.createdAt) + '</b></div>' +
          '<div class="info-line"><span>支付方式</span><b>' + payLabel(o.payMethod) + '</b></div>' +
          '<div class="info-line"><span>配送时间</span><b>' + (o.timeMode === 'asap' ? '尽快送达' : o.timeMode === '30' ? '预约 30 分钟后' : '预约 1 小时后') + '</b></div>' +
          '<div class="info-line"><span>配送方式</span><b>校园顺路代拿</b></div>' +
          '<div class="info-line"><span>送达地址</span><b>' + esc(o.address.building) + ' ' + esc(o.address.detail) + '</b></div>' +
          '<div class="info-line"><span>联系电话</span><b>' + esc(o.address.phone) + '</b></div>' +
          (o.remark ? '<div class="info-line"><span>备注</span><b>' + esc(o.remark) + '</b></div>' : '') +
        '</div>' +
      '</div>' +
      afterCard +
      '<div class="sup-order-entry"><span>对订单有疑问？</span>' +
        '<button class="link-btn" data-act="support-order" data-id="' + o.id + '">申诉 / 投诉' + I('chevronRight') + '</button></div>' +
      '<p class="profile__foot">— 顺路 · 校园代拿 —</p>' +
    '</div>';
  }

  function payLabel(p) {
    return { balance: '余额支付', wechat: '微信支付', alipay: '支付宝' }[p] || '在线支付';
  }

  function dockOrder(o) {
    let actions = '';
    if (o.status === 'pending') {
      actions = '<button class="btn btn--ghost" data-act="cancel-order" data-id="' + o.id + '">取消订单</button>' +
        '<button class="btn btn--primary" data-act="urge" data-id="' + o.id + '">催一下</button>';
    } else if (o.status === 'accepted') {
      actions = '<button class="btn btn--ghost" data-act="urge" data-id="' + o.id + '">催一下</button>' +
        '<button class="btn btn--primary" data-act="call-runner" data-id="' + o.id + '">联系代拿员</button>';
    } else if (o.status === 'purchased' || o.status === 'delivering') {
      actions = '<button class="btn btn--ghost" data-act="urge" data-id="' + o.id + '">催一下</button>' +
        '<button class="btn btn--primary" data-act="call-runner" data-id="' + o.id + '">联系代拿员</button>';
    } else if (o.status === 'arrived') {
      actions = '<button class="btn btn--ghost" data-act="call-runner" data-id="' + o.id + '">联系代拿员</button>' +
        '<button class="btn btn--primary" data-act="confirm-receipt" data-id="' + o.id + '">确认收货</button>';
    } else if (o.status === 'completed') {
      actions = (o.rating ? '' : '<button class="btn btn--ghost" data-act="rate" data-id="' + o.id + '">去评价</button>') +
        '<button class="btn btn--primary" data-act="reorder" data-id="' + o.id + '">再来一单</button>';
    } else {
      actions = '<button class="btn btn--primary" data-act="reorder" data-id="' + o.id + '">再来一单</button>';
    }
    return '<div class="dock--flat odetail__actions">' + actions + '</div>';
  }

  /* =========================================================
     我的
     ========================================================= */
  function viewProfile() {
    const s = S.state;
    const user = s.user;
    const rated = s.orders.filter(o => o.rating).length;
    const supUnread = supportUnread();
    const application = runnerApplication();
    const unreadMail = mailUnread();
    const applySub = application
      ? (application.status === 'approved' ? '已通过 · 可登录代拿端' : application.status === 'pending' ? '审核中 · 结果发送至邮箱' : '未通过 · 可查看原因')
      : '实名申请，审核通过后可接单';
    const phone = (user.phone || '').replace(/^(\d{3})\d{4}(\d{4})$/, '$1 **** $2');
    const dark = s.theme === 'dark';

    const row = (opts) => {
      const right = opts.right != null ? opts.right : I('chevronRight');
      return '<button class="mrow" data-act="' + opts.act + '"' +
        (opts.href ? ' data-href="' + opts.href + '"' : '') +
        (opts.sheet ? ' data-sheet="' + opts.sheet + '"' : '') + '>' +
        '<span class="mrow__icon mrow__icon--' + (opts.tint || 'brand') + '">' + I(opts.icon) + '</span>' +
        '<span class="mrow__text"><strong>' + opts.label + '</strong>' + (opts.sub ? '<span>' + opts.sub + '</span>' : '') + '</span>' +
        '<span class="mrow__right">' + right + '</span>' +
      '</button>';
    };

    return '<div class="page profile">' +
      '<div class="profile-cover" style="padding-top:4px">' +
        '<div class="profile-card">' +
          '<div class="profile-card__row">' +
            '<div class="avatar">' + (user.avatar || '🐣') + '</div>' +
            '<div class="profile-card__id">' +
              '<div class="profile-card__name">' + esc(user.name) + '<span class="badge badge--gold">Lv.3 校园达人</span></div>' +
              '<div class="profile-card__phone">' + (phone || '138 **** 8000') + ' · 已实名</div>' +
            '</div>' +
            '<button class="icon-btn icon-btn--plain profile-card__edit" data-act="sheet" data-sheet="profile-edit" aria-label="编辑资料">' + I('edit') + '</button>' +
          '</div>' +
          '<div class="profile-card__stats">' +
            '<button class="pstat" data-act="go" data-href="#/orders"><b>' + s.orders.length + '</b><span>全部订单</span></button>' +
            '<button class="pstat" data-act="sheet" data-sheet="favorites"><b>' + s.favorites.length + '</b><span>收藏店铺</span></button>' +
            '<button class="pstat" data-act="sheet" data-sheet="reviews"><b>' + rated + '</b><span>我的评价</span></button>' +
          '</div>' +
        '</div>' +
      '</div>' +

      '<div class="wallet">' +
        '<div><div class="wallet__label">我的钱包 · Balance</div>' +
          '<div class="wallet__amount"><i>¥</i>' + fmt(s.wallet.balance) + '</div>' +
          '<div class="wallet__sub">已绑定校园卡 · 余额支付</div></div>' +
        '<div class="wallet__actions">' +
          '<button class="wallet__btn wallet__btn--solid" data-act="sheet" data-sheet="recharge">充值</button>' +
          '<button class="wallet__btn" data-act="sheet" data-sheet="wallet">明细</button>' +
        '</div>' +
      '</div>' +

      '<div class="menu-card" style="margin-top:12px">' +
        row({ act: 'go', href: '#/addresses', icon: 'pin', label: '收货地址', sub: '宿舍楼、教学楼都能送', tint: 'brand' }) +
        row({ act: 'apply-entry', icon: 'bag', label: application ? '代拿员申请' : '成为代拿员', sub: applySub, tint: 'gold',
          right: application && application.status === 'pending' ? '<span class="badge badge--gold">审核中</span>' : undefined }) +
        row({ act: 'go', href: '#/mail', icon: 'message', label: '我的邮箱', sub: '管理员通知与审核结果', tint: 'blue',
          right: unreadMail ? '<span class="badge">' + unreadMail + '</span>' : undefined }) +
        row({ act: 'sheet', sheet: 'reviews', icon: 'star', label: '我的评价', sub: '真实评价帮助更多同学', tint: 'green' }) +
        row({ act: 'sheet', sheet: 'favorites', icon: 'heart', label: '收藏的店铺', tint: 'blue' }) +
      '</div>' +

      '<div class="menu-card" style="margin-top:12px">' +
        row({ act: 'toggle-notify', icon: 'bell', label: '消息通知', tint: 'brand',
          right: '<span class="switch' + (s.prefs.notify ? ' is-brand is-on' : '') + '"></span>' }) +
        row({ act: 'toggle-theme', icon: 'moon', label: '深色模式', tint: 'blue',
          right: '<span class="switch is-brand' + (dark ? ' is-on' : '') + '"></span>' }) +
        row({ act: 'go', href: '#/support', icon: 'help', label: '客服与申诉', tint: 'green', sub: '投诉、申诉与处理进度',
          right: supUnread ? '<span class="badge">' + supUnread + '</span>' : undefined }) +
        row({ act: 'sheet', sheet: 'about', icon: 'info', label: '关于顺路', sub: 'v3.0.0 · 双端系统', tint: 'gold' }) +
      '</div>' +

      '<div style="padding:18px 18px 0">' +
        '<button class="btn btn--ghost btn--block" data-act="logout" style="color:var(--ink-3)">' + I('logout') + '退出登录</button>' +
      '</div>' +
      '<p class="profile__foot">顺路 · 让顺路变成顺风<br>Made for campus life, v3.0.0</p>' +
    '</div>';
  }

  /* =========================================================
     客服中心 · 申诉 / 投诉
     ========================================================= */
  function viewSupport() {
    const tickets = SUP.forUser('student', supportKey());
    const unread = supportUnread();
    const ticketHTML = tickets.length
      ? tickets.map(t => {
          const st = supportStatus(t);
          return '<button class="sup-ticket" data-act="support-open" data-id="' + t.id + '">' +
            '<span class="sup-ticket__icon sup-ticket__icon--' + t.type + '">' + I(t.type === 'appeal' ? 'shield' : 'message') + '</span>' +
            '<span class="sup-ticket__body">' +
              '<span class="sup-ticket__top"><b>' + esc(t.subject) + '</b>' +
                '<em class="sup-status sup-status--' + st.tone + '">' + st.label + '</em></span>' +
              '<span class="sup-ticket__meta">' + esc(t.no) + ' · ' + UI.rel(t.updatedAt) +
                (t.orderNo ? ' · 订单 ' + esc(t.orderNo) : '') + '</span>' +
            '</span>' +
            (t.unreadUser ? '<i class="sup-unread"></i>' : '') +
          '</button>';
        }).join('')
      : '<div class="sup-empty">' +
          '<span class="sup-empty__art">🗂️</span>' +
          '<b>还没有工单</b>' +
          '<p>遇到问题可以提交申诉或投诉，客服会在这里跟进处理。</p>' +
        '</div>';

    return '<div class="page support">' +
      '<div class="navbar">' +
        '<button class="icon-btn" data-act="go" data-href="#/profile" aria-label="返回">' + I('arrowLeft') + '</button>' +
        '<span class="navbar__title">客服中心</span>' +
        '<span class="navbar__side">' + (unread ? '<span class="badge">' + unread + ' 条新回复</span>' : '') + '</span>' +
      '</div>' +

      '<div class="sup-hero">' +
        '<div class="sup-hero__eyebrow">CUSTOMER CARE · 校园客服</div>' +
        '<h1>有问题，<br><span>交给我们。</span></h1>' +
        '<p>订单申诉、服务投诉都会生成工单，处理进度和客服回复都在这里。</p>' +
        '<div class="sup-hero__meta">' +
          '<span><i></i>平均 1 分钟响应</span>' +
          '<span>服务时间 08:00 – 23:30</span>' +
        '</div>' +
      '</div>' +

      '<div class="sup-actions">' +
        '<button class="sup-action sup-action--appeal" data-act="support-new" data-type="appeal">' +
          '<span class="sup-action__icon">' + I('shield') + '</span>' +
          '<span class="sup-action__body"><b>申诉</b><small>对判责、费用或账号处理有异议</small></span>' +
          '<span class="sup-action__chev">' + I('chevronRight') + '</span>' +
        '</button>' +
        '<button class="sup-action sup-action--complaint" data-act="support-new" data-type="complaint">' +
          '<span class="sup-action__icon">' + I('message') + '</span>' +
          '<span class="sup-action__body"><b>投诉</b><small>服务态度、送达超时或餐品问题</small></span>' +
          '<span class="sup-action__chev">' + I('chevronRight') + '</span>' +
        '</button>' +
      '</div>' +

      '<div class="sup-head"><h2>我的工单</h2><span>' + tickets.length + ' 条记录</span></div>' +
      ticketHTML +

      '<div class="sup-head" style="margin-top:18px"><h2>常见问题</h2><span>先看看能不能帮到你</span></div>' +
      '<div class="sup-faq">' + [
        { q: '申诉和投诉有什么区别？', a: '申诉用于对订单判责、费用或账号处理提出异议；投诉用于反馈服务态度、送达超时、餐品问题等体验问题。两者都会进入人工客服工单。' },
        { q: '多久能处理？', a: '客服服务时间内通常 1 分钟内响应，24 小时内给出处理结果。高峰期可能稍有延迟，可在「我的工单」里查看进度。' },
        { q: '可以关联具体订单吗？', a: '可以。在提交工单时选择关联订单，或在订单详情点击「申诉 / 投诉」，客服能更快定位问题。' },
        { q: '对处理结果不满意怎么办？', a: '在工单详情里继续回复即可，工单会重新进入处理中。也可以补充新的说明，客服会再次跟进。' }
      ].map(f =>
        '<div class="faq__item"><div class="faq__q">' + I('info') + '<strong>' + f.q + '</strong></div><p>' + f.a + '</p></div>'
      ).join('') + '</div>' +

      '<p class="profile__foot">— 顺路客服 · 每一单都值得被认真对待 —</p>' +
    '</div>';
  }

  function openSupportForm(type, orderId) {
    const t = type === 'appeal' ? 'appeal' : 'complaint';
    const cats = SUP_CATS[t];
    App.supportDraft = { type: t, category: cats[0], orderId: orderId || '' };
    const user = S.user();
    const recent = S.state.orders.slice(0, 10);
    if (orderId) {
      const linked = S.order(orderId);
      if (linked && !recent.some(o => o.id === linked.id)) recent.unshift(linked);
    }
    const options = '<option value="">不关联订单</option>' + recent.map(o =>
      '<option value="' + o.id + '"' + (o.id === orderId ? ' selected' : '') + '>' +
        esc(o.merchantShort) + ' · ' + esc(o.no.slice(-6)) + ' · ' + D.STATUS[o.status].label +
      '</option>').join('');

    UI.openSheet({
      kind: 'support-form',
      title: t === 'appeal' ? '提交申诉' : '提交投诉',
      sub: t === 'appeal' ? '对订单判责、费用或账号处理提出异议' : '反馈服务体验问题，客服会跟进',
      body: '<div class="sup-form">' +
        '<div class="sup-type-switch">' +
          '<button type="button" class="' + (t === 'appeal' ? 'is-active' : '') + '" data-act="support-type" data-type="appeal">申诉</button>' +
          '<button type="button" class="' + (t === 'complaint' ? 'is-active' : '') + '" data-act="support-type" data-type="complaint">投诉</button>' +
        '</div>' +
        '<div class="sup-form__banner sup-form__banner--' + t + '">' +
          '<span class="sup-form__banner-icon">' + I(t === 'appeal' ? 'shield' : 'message') + '</span>' +
          '<div><b>' + (t === 'appeal' ? '申诉工单' : '投诉工单') + '</b>' +
            '<span>' + (t === 'appeal' ? '客服会核对订单与费用记录' : '客服会联系相关代拿员核实') + '</span></div>' +
        '</div>' +
        '<label class="field"><span>问题分类</span><div class="sup-cats" id="supCats">' +
          cats.map((c, i) => '<button type="button" class="sup-cat' + (i === 0 ? ' is-active' : '') + '" data-act="support-cat" data-cat="' + esc(c) + '">' + esc(c) + '</button>').join('') +
        '</div></label>' +
        '<label class="field"><span>关联订单（选填）</span><select id="supOrder">' + options + '</select></label>' +
        '<label class="field"><span>问题描述</span><textarea id="supDetail" maxlength="300" placeholder="请描述发生了什么、你希望怎么处理（至少 10 个字）"></textarea></label>' +
        '<label class="field"><span>联系电话（选填）</span><input id="supPhone" inputmode="numeric" maxlength="13" value="' + esc((user.phone || '').replace(/\s/g, '')) + '"></label>' +
        '<p class="sup-form__note">' + I('info') + '提交后可在客服中心查看处理进度；补充说明会重新打开工单。</p>' +
      '</div>',
      foot: '<button class="btn btn--primary btn--block" data-act="support-submit">提交' + (t === 'appeal' ? '申诉' : '投诉') + '</button>'
    });
  }

  function submitSupport() {
    const draft = App.supportDraft;
    if (!draft) return;
    const detail = (document.getElementById('supDetail') || {}).value || '';
    const phone = (document.getElementById('supPhone') || {}).value || '';
    const orderId = (document.getElementById('supOrder') || {}).value || '';
    if (detail.trim().length < 10) { UI.toast('请至少填写 10 个字的问题描述', 'error'); return; }
    const o = orderId ? S.order(orderId) : null;
    const r = SUP.create({
      role: 'student',
      userKey: supportKey(),
      userName: S.user().name,
      userPhone: phone || S.user().phone,
      type: draft.type,
      category: draft.category,
      detail,
      orderId: o ? o.id : null,
      orderNo: o ? o.no : '',
      orderLabel: o ? o.merchantShort : ''
    });
    if (!r.ok) { UI.toast(r.error, 'error'); return; }
    App.supportDraft = null;
    UI.closeSheet();
    UI.flash('工单已提交', '客服会在 24 小时内处理');
    if (location.hash.indexOf('#/support') === 0) render();
    else go('#/support');
  }

  function openSupportTicket(id) {
    const t = SUP.get(id);
    if (!t) return;
    SUP.markRead(id, 'user');
    render();
    const st = supportStatus(t);
    const thread = t.replies.map(m =>
      '<div class="sup-msg ' + (m.by === 'user' ? 'is-mine' : 'is-support') + '">' +
        '<div class="sup-msg__meta"><b>' + esc(m.name) + '</b><span>' + UI.dateTime(m.at) + '</span></div>' +
        '<div class="sup-msg__bubble">' + esc(m.text) + '</div>' +
      '</div>').join('');
    UI.openSheet({
      kind: 'support-ticket',
      title: t.subject,
      sub: t.no + ' · ' + st.label,
      body: '<div class="sup-ticket-meta">' +
          '<div><span>类型</span><b>' + SUP.TYPES[t.type].label + '</b></div>' +
          '<div><span>分类</span><b>' + esc(t.category) + '</b></div>' +
          '<div><span>提交时间</span><b>' + UI.dateTime(t.createdAt) + '</b></div>' +
          (t.orderNo ? '<div><span>关联订单</span><b>' + esc(t.orderNo) + '</b></div>' : '') +
        '</div>' +
        '<div class="sup-thread">' + thread + '</div>' +
        (t.status === 'resolved' || t.status === 'closed'
          ? '<p class="sup-ticket-tip">' + I('info') + '如问题仍未解决，继续回复会重新打开工单。</p>'
          : '') +
        '<label class="field" style="margin-top:12px"><span>补充说明</span>' +
          '<textarea id="supTicketReply" maxlength="200" placeholder="补充情况、追问进度，或回复客服"></textarea></label>',
      foot: '<button class="btn btn--primary btn--block" data-act="support-ticket-reply" data-id="' + t.id + '">发送回复</button>'
    });
  }

  function replySupportTicket(id) {
    const el = document.getElementById('supTicketReply');
    const text = el ? el.value : '';
    if (!text.trim()) { UI.toast('请先填写回复内容', 'error'); return; }
    const r = SUP.reply(id, { by: 'user', name: S.user().name, text });
    if (!r.ok) { UI.toast(r.error, 'error'); return; }
    UI.closeSheet();
    render();
    UI.toast('回复已发送，客服会继续跟进', 'success');
  }


  /* =========================================================
     申请成为代拿员
     ========================================================= */
  function openRunnerNotice() {
    clearInterval(App.applyNoticeTimer);
    let left = 10;
    UI.openSheet({
      kind: 'runner-notice',
      title: '代拿员说明',
      sub: '请仔细阅读，10 秒后才能继续',
      body: '<div class="apply-notice">' +
        '<div class="apply-notice__hero"><span>' + I('shield') + '</span><div><b>申请前，请先确认你了解这些规则</b><small>这不是一份“顺手带饭”的兼职，而是一份需要负责的校园服务。</small></div></div>' +
        '<div class="apply-notice__list">' +
          '<div><b>实名与保证金</b><span>申请需填写真实姓名、身份证号、宿舍与联系方式；审核通过后，登录代拿端需缴纳 ¥100 保证金才能接单。</span></div>' +
          '<div><b>接单责任</b><span>接单后请按备注取餐、准时送达；餐品损坏、严重超时或服务态度问题可能产生赔付。</span></div>' +
          '<div><b>售后与违规</b><span>平台可依据售后判责扣除保证金补偿客户；严重违规将封禁账号并列入黑名单。</span></div>' +
          '<div><b>审核与通知</b><span>管理员会在后台审核，结果通过邮件发送到你填写的邮箱。</span></div>' +
        '</div>' +
        '<p class="apply-notice__foot">阅读完成后，按钮会变为可点击状态。</p>' +
      '</div>',
      foot: '<button id="applyNoticeBtn" class="btn btn--primary btn--block" data-act="apply-notice-accept" disabled>请阅读 10s</button>'
    });
    App.applyNoticeTimer = setInterval(() => {
      const btn = document.getElementById('applyNoticeBtn');
      if (!btn) { clearInterval(App.applyNoticeTimer); return; }
      left -= 1;
      if (left > 0) {
        btn.textContent = '请阅读 ' + left + 's';
      } else {
        clearInterval(App.applyNoticeTimer);
        btn.disabled = false;
        btn.textContent = '我已阅读，去申请';
      }
    }, 1000);
  }

  function applyLockView() {
    return '<div class="page apply-page">' +
      '<div class="navbar">' +
        '<button class="icon-btn" data-act="go" data-href="#/profile" aria-label="返回">' + I('arrowLeft') + '</button>' +
        '<span class="navbar__title">成为代拿员</span><span class="navbar__side"></span>' +
      '</div>' +
      '<div class="apply-lock">' +
        '<div class="apply-lock__icon">' + I('bag') + '</div>' +
        '<h1>先看 10 秒说明</h1>' +
        '<p>代拿员需要实名、缴纳保证金，并对每一单负责。阅读说明后才能填写申请。</p>' +
        '<button class="btn btn--primary btn--block" data-act="apply-notice">阅读代拿说明</button>' +
      '</div>' +
    '</div>';
  }

  function applyStatusView(a) {
    const st = applyStatusMeta(a.status);
    const approved = a.status === 'approved';
    const rejected = a.status === 'rejected';
    const emailLine = a.emailSent
      ? '审核结果邮件已发送至 ' + esc(a.email)
      : '审核结果邮件待发送至 ' + esc(a.email);
    const loginURL = runnerDownloadURL();
    return '<div class="page apply-page">' +
      '<div class="navbar">' +
        '<button class="icon-btn" data-act="go" data-href="#/profile" aria-label="返回">' + I('arrowLeft') + '</button>' +
        '<span class="navbar__title">代拿员申请</span><span class="navbar__side"></span>' +
      '</div>' +
      '<div class="apply-status apply-status--' + st.tone + '">' +
        '<div class="apply-status__badge">' + st.label + '</div>' +
        '<h1>' + (approved ? '审核已通过' : rejected ? '这次未通过' : '正在审核中') + '</h1>' +
        '<p>' + (approved ? '你的实名信息已通过审核，登录代拿端后缴纳保证金即可接单。' : rejected ? '管理员已给出审核意见，你可以查看原因后重新申请。' : '管理员会核对你的信息，结果会通过邮件发送。') + '</p>' +
        '<span class="apply-status__email">' + I('message') + emailLine + '</span>' +
      '</div>' +

      '<div class="apply-card">' +
        '<div class="apply-info-row"><span>姓名</span><b>' + esc(a.name) + '</b></div>' +
        '<div class="apply-info-row"><span>宿舍</span><b>' + esc(a.dorm) + '</b></div>' +
        '<div class="apply-info-row"><span>手机号</span><b>' + esc(a.phone) + '</b></div>' +
        '<div class="apply-info-row"><span>邮箱</span><b>' + esc(a.email) + '</b></div>' +
        '<div class="apply-info-row"><span>身份证</span><b>' + esc(a.idMasked) + '</b></div>' +
        (a.referrer ? '<div class="apply-info-row"><span>推荐人</span><b>' + esc(a.referrer) + '</b></div>' : '') +
        '<div class="apply-info-row"><span>申请时间</span><b>' + UI.dateTime(a.createdAt) + '</b></div>' +
        '<div class="apply-info-row apply-info-row--column"><span>申请原因</span><p>' + esc(a.reason) + '</p></div>' +
      '</div>' +

      (approved
        ? '<div class="apply-download">' +
            '<div class="apply-download__head">' + I('bag') + '<div><b>代拿端下载 / 安装地址</b><span>浏览器打开后，可添加到桌面作为 App 使用</span></div></div>' +
            '<div class="apply-download__url">' + esc(loginURL) + '</div>' +
            '<a class="btn btn--primary btn--block" href="' + esc(loginURL) + '" target="_blank" rel="noopener">打开代拿端</a>' +
            '<p class="apply-download__login">登录方式：<b>姓名 + 手机号 + 密码</b><br>账号名固定为 <b>' + esc(a.name) + '</b>；登录后需缴纳 ¥100 保证金才能接单。</p>' +
          '</div>'
        : '') +

      (rejected
        ? '<div class="apply-reject">' +
            '<b>未通过原因</b><p>' + esc(a.rejectReason || '暂不符合入驻条件') + '</p>' +
            '<button class="btn btn--ghost btn--block" data-act="apply-again">修改信息，重新申请</button>' +
          '</div>'
        : '') +

      (a.status === 'pending'
        ? '<p class="profile__foot">— 审核结果会发送到你的邮箱，也可以稍后回来查看 —</p>'
        : '') +
    '</div>';
  }

  function applyFormView() {
    const u = S.user();
    const addr = S.address(S.state.defaultAddressId);
    return '<div class="page apply-page">' +
      '<div class="navbar">' +
        '<button class="icon-btn" data-act="go" data-href="#/profile" aria-label="返回">' + I('arrowLeft') + '</button>' +
        '<span class="navbar__title">申请成为代拿员</span><span class="navbar__side"></span>' +
      '</div>' +
      '<div class="apply-hero">' +
        '<div class="apply-hero__eyebrow">RUNNER APPLICATION</div>' +
        '<h1>把顺路，<br><span>变成一份责任。</span></h1>' +
        '<p>填写实名信息，提交给管理员审核。审核通过后，用姓名 + 手机号 + 密码登录代拿端。</p>' +
      '</div>' +
      '<div class="apply-form">' +
        '<div class="apply-form__note">' + I('info') + '审核结果会发送到邮箱；登录后需缴纳 ¥100 保证金才能接单。</div>' +
        '<label class="field"><span>姓名</span><input id="applyName" maxlength="12" value="' + esc(u.name || '') + '" placeholder="真实姓名"></label>' +
        '<label class="field"><span>宿舍楼栋</span><input id="applyDorm" maxlength="30" value="' + esc(addr ? addr.building + ' · ' + addr.detail : '') + '" placeholder="例如：南苑 3 号楼 512"></label>' +
        '<label class="field"><span>手机号</span><input id="applyPhone" inputmode="numeric" maxlength="11" value="' + esc((u.phone || '').replace(/\s/g, '')) + '" placeholder="11 位手机号"></label>' +
        '<label class="field"><span>邮箱（用于接收审核结果）</span><input id="applyEmail" type="email" maxlength="50" placeholder="例如：name@example.com"></label>' +
        '<label class="field"><span>身份证号</span><input id="applyId" maxlength="18" placeholder="18 位身份证号，用于实名核验"></label>' +
        '<label class="field"><span>推荐人（选填）</span><input id="applyReferrer" maxlength="20" placeholder="同学姓名 / 工号"></label>' +
        '<label class="field"><span>申请原因</span><textarea id="applyReason" maxlength="300" placeholder="为什么想成为代拿员？至少 10 个字"></textarea></label>' +
        '<label class="field"><span>设置登录密码</span><input id="applyPassword" type="password" maxlength="24" placeholder="至少 6 位，审核通过后用于代拿端登录"></label>' +
        '<label class="field"><span>确认密码</span><input id="applyPassword2" type="password" maxlength="24" placeholder="再次输入密码"></label>' +
        '<p class="apply-form__privacy">' + I('shield') + '实名信息仅用于校内身份核验与售后判责，管理员后台会脱敏展示身份证号。</p>' +
        '<button class="btn btn--primary btn--block" data-act="apply-submit">提交申请</button>' +
      '</div>' +
      '<p class="profile__foot">— 提交后可在「我的 → 代拿员申请」查看进度 —</p>' +
    '</div>';
  }

  function viewApply() {
    const a = runnerApplication();
    if (a && !App.reapply) return applyStatusView(a);
    if (!App.applyNoticePassed) return applyLockView();
    return applyFormView();
  }

  function submitRunnerApplication() {
    const val = id => (document.getElementById(id) ? document.getElementById(id).value : '');
    const password = val('applyPassword');
    if (password !== val('applyPassword2')) { UI.toast('两次输入的密码不一致', 'error'); return; }
    const r = APP.submit({
      name: val('applyName'),
      dorm: val('applyDorm'),
      phone: val('applyPhone'),
      email: val('applyEmail'),
      idNumber: val('applyId'),
      referrer: val('applyReferrer'),
      reason: val('applyReason'),
      password
    });
    if (!r.ok) { UI.toast(r.error, 'error'); return; }
    App.reapply = false;
    App.applyNoticePassed = true;
    render();
    UI.flash('申请已提交', '审核结果会发送到你的邮箱');
  }


  /* =========================================================
     站内邮件
     ========================================================= */
  function viewMail() {
    const list = studentMail();
    const unread = mailUnread();
    return '<div class="page mail-page">' +
      '<div class="navbar">' +
        '<button class="icon-btn" data-act="go" data-href="#/profile" aria-label="返回">' + I('arrowLeft') + '</button>' +
        '<span class="navbar__title">我的邮箱</span>' +
        '<span class="navbar__side">' + (unread ? '<span class="badge">' + unread + ' 封未读</span>' : '') + '</span>' +
      '</div>' +
      '<div class="mail-hero">' +
        '<div class="mail-hero__eyebrow">INBOX · 站内邮件</div>' +
        '<h1>来自顺路的<br><span>每一封消息。</span></h1>' +
        '<p>审核结果、账号通知、平台公告都会送到这里。</p>' +
      '</div>' +
      '<div class="mail-head"><h2>收件箱</h2><span>' + list.length + ' 封邮件</span></div>' +
      (list.length ? list.map(m =>
        '<button class="mail-item' + (m.read ? '' : ' is-unread') + '" data-act="mail-open" data-id="' + m.id + '">' +
          '<span class="mail-item__dot"></span>' +
          '<span class="mail-item__body">' +
            '<span class="mail-item__top"><b>' + esc(m.subject) + '</b><em>' + esc(m.category || '通知') + '</em></span>' +
            '<span class="mail-item__from">' + esc(m.sender || '顺路管理员') + ' · ' + UI.rel(m.at) + '</span>' +
            '<span class="mail-item__preview">' + esc(String(m.body || '').replace(/\n/g, ' ').slice(0, 58)) + '</span>' +
          '</span>' + I('chevronRight') +
        '</button>').join('')
        : '<div class="mail-empty">' +
            '<div class="mail-empty__art">📮</div>' +
            '<b>邮箱还是空的</b>' +
            '<p>管理员发送的审核结果和通知会出现在这里。</p>' +
          '</div>') +
      '<p class="profile__foot">— 顺路站内邮件 —</p>' +
    '</div>';
  }

  function openMail(id) {
    const m = MAIL.all().find(x => x.id === id);
    if (!m) return;
    MAIL.markRead(id, 'student');
    render();
    UI.openSheet({
      kind: 'mail',
      title: m.subject,
      sub: esc(m.sender || '顺路管理员') + ' · ' + UI.dateTime(m.at),
      body: '<div class="mail-meta"><span>' + esc(m.category || '通知') + '</span>' +
        (m.recipientKey === '*' ? '<span>全体学生</span>' : '') + '</div>' +
        '<div class="mail-body">' + esc(m.body) + '</div>',
      foot: m.applicationId
        ? '<button class="btn btn--ghost btn--block" data-act="go" data-href="#/apply">查看代拿员申请</button>'
        : ''
    });
  }

  /* =========================================================
     搜索
     ========================================================= */
  function searchResultsHTML() {
    const q = App.query.trim().toLowerCase();
    if (!q) {
      return '<div class="sblock"><div class="sblock__head"><strong>热门搜索</strong><span class="tiny muted">大家都在找</span></div>' +
          '<div class="hot-grid">' + D.HOT_SEARCH.map((h, i) =>
            '<button class="hot-chip' + (i === 0 ? ' is-top' : '') + '" data-act="quick-search" data-q="' + esc(h) + '">' + esc(h) + '</button>').join('') + '</div></div>' +
        (S.state.searchHistory.length
          ? '<div class="sblock"><div class="sblock__head"><strong>最近搜索</strong>' +
            '<button data-act="clear-history">清空</button></div>' +
            '<div class="hot-grid">' + S.state.searchHistory.map(h =>
              '<button class="hot-chip" data-act="quick-search" data-q="' + esc(h) + '">' + esc(h) + '</button>').join('') + '</div></div>'
          : '') +
        '<div class="sblock"><div class="sblock__head"><strong>按分类逛逛</strong></div>' +
          '<div class="hot-grid">' + D.CATEGORIES.filter(c => c.id !== 'all').map(c =>
            '<button class="hot-chip" data-act="search-cat" data-cat="' + c.id + '">' + c.emoji + ' ' + esc(c.label) + '</button>').join('') + '</div></div>';
    }

    const merchants = D.MERCHANTS.filter(m =>
      (m.name + m.short + m.catLabel + m.tags.join('') + m.dishes.map(d => d.name).join('')).toLowerCase().indexOf(q) > -1);
    const dishes = [];
    D.MERCHANTS.forEach(m => m.dishes.forEach(d => {
      if ((d.name + d.desc + d.tags.join('')).toLowerCase().indexOf(q) > -1) dishes.push({ m, d });
    }));

    if (!merchants.length && !dishes.length) {
      return UI.empty('🔍', '没有找到「' + esc(App.query) + '」', '换个关键词试试，比如「香锅」「生椰拿铁」');
    }

    return (merchants.length
      ? '<div class="search-result-head">相关商家 · ' + merchants.length + '</div>' +
        merchants.map(m =>
          '<button class="smerchant" data-act="go" data-href="#/merchant/' + m.id + '">' +
            '<span class="smerchant__thumb">' + m.emoji + '</span>' +
            '<span class="smerchant__body"><strong>' + esc(m.name) + '</strong>' +
              '<span>' + m.rating + ' 分 · ' + m.eta + ' 分钟 · 代拿 ¥' + fmt(m.fee) + '</span></span>' +
            I('chevronRight') +
          '</button>').join('')
      : '') +
      (dishes.length
        ? '<div class="search-result-head">相关菜品 · ' + dishes.length + '</div>' +
          dishes.slice(0, 8).map(({ m, d }) =>
            '<button class="sdish" data-act="go" data-href="#/merchant/' + m.id + '">' +
              '<span class="sdish__emoji">' + d.emoji + '</span>' +
              '<span class="sdish__body"><strong>' + esc(d.name) + '</strong><span>' + esc(m.short) + ' · ¥' + fmt(d.price) + '</span></span>' +
              '<span class="price" style="font-size:13px">¥' + fmt(d.price) + '</span>' +
            '</button>').join('')
        : '');
  }

  function viewSearch() {
    return '<div class="page search-page">' +
      '<div class="search-top">' +
        '<label class="search-field">' + I('search') +
          '<input id="searchInput" placeholder="搜商家、菜品，如「生椰拿铁」" value="' + esc(App.query) + '" autocomplete="off">' +
        '</label>' +
        '<button class="search-cancel" data-act="go" data-href="#/home">取消</button>' +
      '</div>' +
      '<div id="searchResults">' + searchResultsHTML() + '</div>' +
    '</div>';
  }

  /* =========================================================
     地址
     ========================================================= */
  function viewAddresses() {
    const list = S.state.addresses;
    return '<div class="page">' +
      '<div class="navbar">' +
        '<button class="icon-btn" data-act="go" data-href="#/profile" aria-label="返回">' + I('arrowLeft') + '</button>' +
        '<span class="navbar__title">收货地址</span>' +
        '<button class="link-btn" data-act="addr-new">新增</button>' +
      '</div>' +
      '<div style="padding-top:4px">' +
        (list.length ? list.map(a =>
          '<div class="addr-card' + (a.isDefault ? ' is-default' : '') + '">' +
            '<div class="addr-card__row"><strong>' + esc(a.building) + '</strong>' +
              (a.isDefault ? '<span class="badge">默认</span>' : '') +
              '<span class="badge badge--gray">' + esc(a.tag || '其他') + '</span></div>' +
            '<div class="addr-card__detail">' + esc(a.detail) + '</div>' +
            '<div class="addr-card__phone">' + esc(S.user().name) + ' · ' + esc(a.phone) + '</div>' +
            '<div class="addr-card__actions">' +
              '<button class="link-btn" data-act="addr-edit" data-id="' + a.id + '">' + I('edit') + '编辑</button>' +
              '<button class="link-btn" data-act="addr-del" data-id="' + a.id + '">' + I('trash') + '删除</button>' +
              '<span class="addr-card__spacer"></span>' +
              (a.isDefault ? '<span class="tiny muted">当前默认地址</span>'
                : '<button class="link-btn" data-act="addr-default" data-id="' + a.id + '">设为默认</button>') +
            '</div>' +
          '</div>').join('')
          : UI.empty('📍', '还没有收货地址', '添加宿舍楼或教学楼，代拿员就能送到楼下')) +
      '</div>' +
      '<p class="profile__foot">— 支持宿舍、教学楼、图书馆等校内地点 —</p>' +
    '</div>';
  }

  /* =========================================================
     弹层内容
     ========================================================= */
  function openAddressSheet(mode) {
    const s = S.state;
    const selectedId = mode === 'checkout'
      ? (App.checkout && App.checkout.addressId)
      : s.defaultAddressId;
    const body = (s.addresses.length
      ? '<div class="addr-list">' + s.addresses.map(a =>
        '<button class="addr-option' + (a.id === selectedId ? ' is-active' : '') + '" data-act="pick-address" data-id="' + a.id + '" data-mode="' + (mode || 'home') + '">' +
          '<span class="addr-option__main">' +
            '<span class="addr-option__head"><strong>' + esc(a.building) + '</strong>' +
              (a.isDefault ? '<span class="badge">默认</span>' : '') + '</span>' +
            '<span class="addr-option__detail">' + esc(a.detail) + '</span>' +
            '<span class="addr-option__phone">' + esc(a.phone) + '</span></span>' +
          '<span class="' + (a.id === selectedId ? 'radio is-on' : 'radio') + '"></span>' +
        '</button>').join('') + '</div>'
      : '<p class="tiny muted" style="padding:12px 4px">还没有地址，先添加一个吧</p>');
    UI.openSheet({
      kind: 'address',
      title: mode === 'checkout' ? '选择送达地址' : '送到哪里',
      sub: '校内支持宿舍楼下、教学楼门口',
      body,
      foot: '<button class="btn btn--ghost btn--block" data-act="addr-new" data-mode="' + (mode || 'home') + '">' + I('plus') + '新增收货地址</button>'
    });
  }
  function openAddressForm(id) {
    const a = id ? S.state.addresses.find(x => x.id === id) : null;
    UI.openSheet({
      kind: 'address-form',
      title: a ? '编辑收货地址' : '新增收货地址',
      sub: '请填写楼栋与具体位置，方便代拿员送达',
      body: '<div class="addr-form">' +
        '<label class="field"><span>楼栋 / 地点</span><select id="addrBuilding">' +
          D.BUILDINGS.map(b => '<option value="' + b.name + '"' + (a && a.building === b.name ? ' selected' : '') + '>' + b.name + '（' + b.zone + '）</option>').join('') +
        '</select></label>' +
        '<label class="field"><span>详细位置</span><input id="addrDetail" maxlength="30" placeholder="如：512 室 / 楼下取餐点" value="' + esc(a ? a.detail : '') + '"></label>' +
        '<label class="field"><span>联系人手机号</span><input id="addrPhone" inputmode="numeric" maxlength="13" placeholder="用于代拿员联系你" value="' + esc(a ? a.phone : (S.user().phone || '')) + '"></label>' +
        '<label class="field"><span>标签</span><select id="addrTag">' +
          ['宿舍', '教学', '学习', '生活', '其他'].map(t => '<option' + (a && a.tag === t ? ' selected' : '') + '>' + t + '</option>').join('') +
        '</select></label>' +
      '</div>',
      foot: '<button class="btn btn--primary btn--block" data-act="addr-save" data-id="' + (id || '') + '">保存地址</button>'
    });
  }

  function openNotifications() {
    const list = S.state.notifications;
    S.markNotificationsRead();
    UI.openSheet({
      kind: 'notifications',
      title: '消息通知',
      sub: '订单动态与系统消息',
      body: list.length ? list.map(n =>
        '<button class="notif" style="width:100%;text-align:left" data-act="' + (n.orderId ? 'open-order' : 'noop') + '" data-id="' + (n.orderId || '') + '">' +
          '<span class="notif__icon">' + I('receipt') + '</span>' +
          '<span class="notif__body"><span class="notif__title">' + esc(n.title) +
            (!n.read ? '<i class="notif__dot"></i>' : '') + '</span>' +
            '<span class="notif__text">' + esc(n.body) + '</span>' +
            '<span class="notif__time">' + UI.rel(n.at) + '</span></span>' +
        '</button>').join('') : UI.empty('🔔', '暂时没有消息', '订单状态变化会第一时间通知你')
    });
  }

  function openWallet() {
    const w = S.state.wallet;
    UI.openSheet({
      kind: 'wallet',
      title: '钱包明细',
      sub: '余额可用于支付代拿订单',
      body: '<div class="wallet-balance"><span>当前余额</span><b><i>¥</i>' + fmt(w.balance) + '</b></div>' +
        (w.history.length ? w.history.map(h =>
          '<div class="income-row">' +
            '<span class="income-row__emoji">' + (h.amount > 0 ? '💰' : '🧾') + '</span>' +
            '<span class="income-row__body"><b>' + esc(h.title) + '</b><span>' + UI.dateTime(h.at) + '</span></span>' +
            '<span class="income-row__fee" style="color:' + (h.amount > 0 ? 'var(--green)' : 'var(--ink)') + '">' +
              (h.amount > 0 ? '+' : '') + '¥' + fmt(Math.abs(h.amount)) + '</span>' +
          '</div>').join('') : UI.empty('💳', '还没有交易记录', '充值或下单后会显示在这里')),
      foot: '<button class="btn btn--primary btn--block" data-act="sheet" data-sheet="recharge">充值余额</button>'
    });
  }

  function openRecharge() {
    const amounts = [30, 50, 100, 200];
    UI.openSheet({
      kind: 'recharge',
      title: '充值余额',
      sub: '演示环境，点击金额即时到账',
      body: '<div class="recharge-grid">' + amounts.map(v =>
        '<button class="recharge-card" data-act="recharge" data-amount="' + v + '"><b>¥' + v + '</b>' +
          '<span>' + (v >= 100 ? '校园卡快捷充值' : '即时到账') + '</span></button>').join('') + '</div>' +
        '<p class="tiny muted" style="text-align:center;margin-top:14px">充值金额仅用于演示，不涉及真实支付</p>'
    });
  }

  let ratingDraft = { stars: 5, tags: [], text: '' };

  function openRating(orderId) {
    const o = S.order(orderId);
    if (!o) return;
    ratingDraft = { stars: 5, tags: [], text: '' };
    UI.openSheet({
      kind: 'rating',
      title: '评价这一单',
      sub: esc(o.merchantName),
      body: '<div class="rating-hero">' + o.merchantEmoji + '</div>' +
        '<p class="rating-label">这次代拿体验怎么样？</p>' +
        '<div class="rating-stars" id="ratingStars">' + [1, 2, 3, 4, 5].map(n =>
          '<button class="rating-star is-on" data-act="rating-star" data-n="' + n + '">' + I('star') + '</button>').join('') + '</div>' +
        '<div class="rating-tags" id="ratingTags">' + D.RATING_TAGS.map(t =>
          '<button class="rating-tag" data-act="rating-tag" data-tag="' + esc(t) + '">' + esc(t) + '</button>').join('') + '</div>' +
        '<label class="field" style="margin-top:14px"><span>写点什么（选填）</span>' +
          '<textarea id="ratingText" maxlength="80" placeholder="说说代拿员的服务，或给店家的建议"></textarea></label>' +
        '<p class="tiny muted" style="margin-top:10px">你的评价会帮助其他同学，也会被代拿员看到</p>',
      foot: '<button class="btn btn--primary btn--block" data-act="rating-submit" data-id="' + orderId + '">发布评价</button>'
    });
  }

  function openProfileEdit() {
    const u = S.user();
    const avatars = ['🐣', '🐰', '🐻', '🐱', '🦊', '🐼', '🐨', '🐯'];
    ratingDraft.avatar = u.avatar;
    UI.openSheet({
      kind: 'profile-edit',
      title: '编辑资料',
      sub: '头像与昵称会展示给代拿员',
      body: '<div class="avatar-picker" id="avatarPicker">' + avatars.map(a =>
        '<button class="avatar-choice' + (a === u.avatar ? ' is-active' : '') + '" data-act="pick-avatar" data-avatar="' + a + '">' + a + '</button>').join('') + '</div>' +
        '<label class="field" style="margin-top:14px"><span>昵称</span><input id="profileName" maxlength="12" value="' + esc(u.name) + '"></label>' +
        '<label class="field" style="margin-top:10px"><span>手机号</span><input id="profilePhone" inputmode="numeric" maxlength="11" value="' + esc((u.phone || '').replace(/\s/g, '')) + '"></label>',
      foot: '<button class="btn btn--primary btn--block" data-act="profile-save">保存</button>'
    });
  }

  function openFavorites() {
    const list = D.MERCHANTS.filter(m => S.state.favorites.indexOf(m.id) > -1);
    UI.openSheet({
      kind: 'favorites',
      title: '收藏的店铺',
      sub: '常点的店，都在这里',
      body: list.length
        ? list.map(m =>
          '<button class="smerchant" data-act="go" data-href="#/merchant/' + m.id + '">' +
            '<span class="smerchant__thumb">' + m.emoji + '</span>' +
            '<span class="smerchant__body"><strong>' + esc(m.name) + '</strong>' +
              '<span>' + m.rating + ' 分 · ' + m.eta + ' 分钟 · 月售 ' + m.sales + '</span></span>' +
            I('chevronRight') + '</button>').join('')
        : UI.empty('🤍', '还没有收藏', '在商家页点右上角爱心即可收藏')
    });
  }

  function openReviews() {
    const rated = S.state.orders.filter(o => o.rating);
    UI.openSheet({
      kind: 'reviews',
      title: '我的评价',
      sub: '共 ' + rated.length + ' 条',
      body: rated.length ? rated.map(o =>
        '<div class="my-review">' +
          '<div class="row-between"><strong>' + esc(o.merchantShort) + '</strong>' +
            '<span class="star" style="font-size:11px">' + '★★★★★'.slice(0, o.rating.stars) + '</span></div>' +
          '<div class="tiny muted" style="margin-top:3px">' + UI.dateTime(o.rating.at) + ' · ' + (o.rating.tags || []).join(' · ') + '</div>' +
          (o.rating.text ? '<p>' + esc(o.rating.text) + '</p>' : '') +
        '</div>').join('') : UI.empty('✍️', '还没有写过评价', '完成订单后可以评价代拿员与商家')
    });
  }

  function openHelp() {
    const faqs = [
      { q: '代拿费是怎么计算的？', a: '基础代拿费 ¥1.5 起，按距离与楼层微调；下单前会在结算页明确展示，无隐藏费用。' },
      { q: '一般多久能送到？', a: '食堂与周边商家通常 15–25 分钟，晚高峰可能延长。可在订单详情实时查看进度。' },
      { q: '订单可以取消吗？', a: '代拿员接单前可免费取消；接单后如需取消或有异议，请提交申诉。' },
      { q: '申诉和投诉有什么区别？', a: '申诉针对判责、费用或账号处理；投诉针对服务态度、送达超时、餐品问题。两者都会生成人工工单。' }
    ];
    UI.openSheet({
      kind: 'help',
      title: '客服与申诉',
      sub: '提交后会生成工单，可随时查看处理进度',
      body: '<div class="faq">' + faqs.map(f =>
        '<div class="faq__item"><div class="faq__q">' + I('info') + '<strong>' + f.q + '</strong></div><p>' + f.a + '</p></div>').join('') + '</div>' +
        '<p class="tiny muted" style="margin-top:12px">服务时间 08:00 – 23:30 · 校内客服平均 1 分钟响应</p>',
      foot: '<div class="sup-help-actions">' +
        '<button class="btn btn--primary btn--block" data-act="go" data-href="#/support">进入客服中心</button>' +
        '<div class="sup-help-row">' +
          '<button class="btn btn--ghost" data-act="support-new" data-type="appeal">' + I('shield') + '提交申诉</button>' +
          '<button class="btn btn--ghost" data-act="support-new" data-type="complaint">' + I('message') + '提交投诉</button>' +
        '</div>' +
      '</div>'
    });
  }

  function openAbout() {
    UI.openSheet({
      kind: 'about',
      title: '关于顺路',
      body: '<div class="about">' +
        '<div class="about__logo">' + UI.logo + '</div>' +
        '<h3>顺路 · 校园代拿</h3>' +
        '<p>让顺路，变成顺风。<br>连接南北区食堂与校内商家，把排队的时间还给你。</p>' +
        '<div class="about__meta"><span>版本</span><b>v3.0.0 (demo)</b></div>' +
        '<div class="about__meta"><span>服务范围</span><b>本校 · 宿舍 / 教学区</b></div>' +
        '<div class="about__meta"><span>系统构成</span><b>学生端 + 代拿员端</b></div>' +
        '<div class="about__meta"><span>数据存储</span><b>本机浏览器</b></div>' +
        '<p class="tiny muted" style="margin-top:12px">学生端仅提供下单；代拿员账号由管理员在后台开通，使用独立接单端。</p>' +
      '</div>',
      foot: '<button class="btn btn--ghost btn--block" data-act="reset-data" style="color:var(--brand-deep)">重置演示数据</button>'
    });
  }

  function openCartSheet(refresh) {
    const cart = S.cartOf();
    if (!cart) { if (UI.sheetKind === 'cart') UI.closeSheet(); return; }
    const body = cart.items.map(i =>
      '<div class="cart-line">' +
        '<span class="cart-line__emoji">' + i.emoji + '</span>' +
        '<span class="cart-line__body"><b>' + esc(i.name) + '</b><span>¥' + fmt(i.price) + ' / 份</span></span>' +
        '<span class="stepper">' +
          '<button class="stepper__btn stepper__btn--minus" data-act="minus" data-m="' + cart.merchant.id + '" data-d="' + i.id + '">' + I('minus') + '</button>' +
          '<span class="stepper__qty">' + i.qty + '</span>' +
          '<button class="stepper__btn stepper__btn--add" data-act="add" data-m="' + cart.merchant.id + '" data-d="' + i.id + '">' + I('plus') + '</button>' +
        '</span>' +
      '</div>').join('');
    const total = cart.items.reduce((n, i) => n + i.price * i.qty, 0);
    const foot = '<div class="row-between" style="margin-bottom:10px"><span class="tiny muted">商品小计</span>' +
      '<span class="price" style="font-size:20px">¥' + fmt(total) + '</span></div>' +
      '<div style="display:flex;gap:8px"><button class="btn btn--ghost" data-act="clear-cart" style="flex:0 0 92px">清空</button>' +
      '<button class="btn btn--primary" style="flex:1" data-act="checkout">去结算</button></div>';

    if (refresh && UI.sheetKind === 'cart') {
      const bodyEl2 = document.querySelector('.sheet__body');
      const footEl = document.querySelector('.sheet__foot');
      const subEl = document.querySelector('.sheet__sub');
      if (subEl) subEl.textContent = cart.merchant.name + ' · ' + cart.items.reduce((n, i) => n + i.qty, 0) + ' 件';
      if (bodyEl2 && footEl) { bodyEl2.innerHTML = body; footEl.innerHTML = foot; return; }
    }
    UI.openSheet({
      kind: 'cart',
      title: '购物车',
      sub: esc(cart.merchant.name) + ' · ' + cart.items.reduce((n, i) => n + i.qty, 0) + ' 件',
      body, foot
    });
  }

  /* =========================================================
     渲染与路由
     ========================================================= */
  function parseRoute() {
    let h = location.hash.replace(/^#\/?/, '');
    if (!h) h = 'home';
    const parts = h.split('?');
    const seg = parts[0].split('/').filter(Boolean);
    return { name: seg[0] || 'home', id: seg[1] || '', key: seg.join('/') };
  }

  function renderTabs(active, show) {
    if (!show) { tabbarEl.classList.add('is-hidden'); tabbarEl.innerHTML = ''; return; }
    tabbarEl.classList.remove('is-hidden');
    const activeCount = S.activeOrders().length;
    tabbarEl.innerHTML = TABS.map(t =>
      '<button class="tab' + (active === t.id ? ' is-active' : '') + '" data-act="go" data-href="' + t.href + '">' +
        I(t.icon) + '<span>' + t.label + '</span>' +
        (t.id === 'orders' && activeCount ? '<span class="tab__badge">' + activeCount + '</span>' : '') +
      '</button>').join('');
  }

  function paint(html, opts) {
    const same = App.lastKey === opts.key;
    const prevScroll = bodyEl.scrollTop;
    if (!same) {
      const tr = document.getElementById('toastRoot');
      if (tr) tr.innerHTML = '';
    }
    viewEl.innerHTML = html;
    const first = viewEl.firstElementChild;
    if (first && (same || opts.noAnim)) first.classList.add('no-anim');
    bodyEl.scrollTop = same ? prevScroll : 0;
    App.lastKey = opts.key;
    dockEl.className = 'dock' + (opts.dockFlush ? ' dock--flush' : '');
    dockEl.innerHTML = opts.dock || '';
    renderTabs(opts.tab, opts.tabs !== false);
    if (opts.scrollTo) {
      const el = document.getElementById(opts.scrollTo);
      if (el) requestAnimationFrame(() => el.scrollIntoView({ behavior: 'smooth', block: 'start' }));
    }
    if (opts.after) opts.after();
  }

  function render() {
    if (App.busy) return;
    const route = parseRoute();
    App.route = route;
    if (route.name !== 'home') { clearInterval(App.timers.hero); App.timers.hero = null; }

    if (!S.state.user) {
      if (route.name !== 'login') { /* 保持 URL，展示登录页 */ }
      paint(viewLogin(), { key: 'login', tabs: false });
      startHero();
      return;
    }

    if (route.name === 'login') { go('#/home'); return; }

    let html = '', dock = '', tabs = true, tab = null, key = route.key, after = null, scrollTo = '';

    switch (route.name) {
      case 'home': {
        html = viewHome(); tab = 'home'; after = startHero; scrollTo = App.scrollTarget; break;
      }
      case 'merchant': {
        const m = S.merchant(route.id);
        if (!m) { go('#/home'); return; }
        html = viewMerchant(m); tabs = false; dock = dockMerchant(m); tab = 'home'; break;
      }
      case 'checkout': {
        html = viewCheckout(); tabs = false; dock = dockCheckout(); tab = 'home'; break;
      }
      case 'orders': {
        html = viewOrders(); tab = 'orders'; break;
      }
      case 'order': {
        const o = S.order(route.id);
        if (!o) { go('#/orders'); return; }
        html = viewOrderDetail(o); tabs = false; dock = dockOrder(o); tab = 'orders'; break;
      }
      case 'profile': {
        html = viewProfile(); tab = 'profile'; break;
      }
      case 'support': {
        html = viewSupport(); tabs = false; tab = 'profile'; break;
      }
      case 'apply': {
        html = viewApply(); tabs = false; tab = 'profile'; break;
      }
      case 'mail': {
        html = viewMail(); tabs = false; tab = 'profile'; break;
      }
      case 'search': {
        html = viewSearch(); tabs = false; after = () => {
          const inp = document.getElementById('searchInput');
          if (inp && !App.query) { try { inp.focus({ preventScroll: true }); } catch (e) {} }
        }; break;
      }
      case 'addresses': { html = viewAddresses(); tabs = false; tab = 'profile'; break; }
      default: { go('#/home'); return; }
    }

    if (route.name !== 'checkout') App.checkout = null;
    if (route.name !== 'home') App.scrollTarget = '';

    paint(html, { key, dock, tabs, tab, after, scrollTo, dockFlush: route.name === 'checkout' || route.name === 'order' });
    App.scrollTarget = '';
  }

  function startHero() {
    clearInterval(App.timers.hero);
    const track = document.getElementById('heroTrack');
    if (!track) return;
    const slides = track.children.length;
    if (!slides) return;
    App.timers.hero = setInterval(() => {
      App.hero = (App.hero + 1) % slides;
      track.style.transform = 'translateX(-' + App.hero * 100 + '%)';
      document.querySelectorAll('.hero__dot').forEach((d, i) => d.classList.toggle('is-on', i === App.hero));
    }, 4600);
  }

  function refreshLive() {
    document.querySelectorAll('[data-eta]').forEach(el => {
      const left = Number(el.dataset.eta) - Date.now();
      if (left <= 0) { el.textContent = '即将送达'; return; }
      el.textContent = left > 600000 ? Math.ceil(left / 60000) + ' 分钟' : UI.mmss(left);
    });
    const clock = document.getElementById('clock');
    if (clock) clock.textContent = UI.hhmm(Date.now());
  }

  function applyTheme() {
    const t = S.state.theme === 'dark' ? 'dark' : 'light';
    document.documentElement.setAttribute('data-theme', t);
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', t === 'dark' ? '#0E1014' : '#F7F5F1');
  }

  /* =========================================================
     动作
     ========================================================= */
  function toastStock(qty) {
    if (qty === 1) UI.toast('已加入购物车', 'success');
  }

  async function addDish(mId, dId) {
    const res = S.addToCart(mId, dId);
    if (res.conflict) {
      const ok = await UI.confirm({
        title: '换一家点？',
        text: '购物车里还有另一家店的美食，添加后会清空原有购物车。',
        ok: '清空并添加', cancel: '取消'
      });
      if (!ok) return;
      const r2 = S.replaceCart(mId, dId);
      toastStock(r2.qty);
      return;
    }
    if (res.error) { UI.toast(res.error, 'error'); return; }
    toastStock(res.qty);
  }

  function placeOrder() {
    const t = checkoutTotals();
    if (!t) return;
    App.busy = true;
    const res = S.placeOrder({
      payMethod: App.checkout.payMethod,
      remark: (document.getElementById('remarkInput') ? document.getElementById('remarkInput').value : App.checkout.remark) || '',
      timeMode: App.checkout.timeMode,
      addressId: App.checkout.addressId
    });
    App.busy = false;
    if (!res.ok) { UI.toast(res.error, 'error'); return; }
    App.checkout = null;
    UI.flash('下单成功', '正在等待代拿员接单');
    go('#/order/' + res.order.id);
  }

  function cancelOrder(id) {
    const o = S.order(id);
    if (!o) return;
    UI.confirm({
      title: '取消订单',
      text: '取消后款项将原路退回。确定取消吗？',
      ok: '确认取消', cancel: '再想想', danger: true
    }).then(ok => {
      if (!ok) return;
      const r = S.cancelOrder(id, '用户主动取消');
      if (!r.ok) UI.toast(r.error, 'error');
      else UI.toast('订单已取消，款项已退回', 'success');
    });
  }

  function pushSearch(q) {
    const v = String(q || '').trim();
    if (!v) return;
    const hist = S.state.searchHistory.filter(x => x !== v);
    hist.unshift(v);
    S.state.searchHistory = hist.slice(0, 6);
    S.save();
  }

  function openOrder(id) {
    if (!id) return;
    UI.closeSheet();
    go('#/order/' + id);
  }

  /* 事件委托 */
  document.addEventListener('click', async (ev) => {
    const el = ev.target.closest('[data-act]');
    if (!el) return;
    const act = el.getAttribute('data-act');
    const ds = el.dataset;

    try {
      switch (act) {
        case 'noop': break;

        case 'go': {
          UI.closeSheet();
          go(el.getAttribute('data-href'));
          break;
        }
        case 'back': {
          go(el.getAttribute('data-href') || '#/home');
          break;
        }
        case 'close-sheet': UI.closeSheet(); break;
        case 'confirm-yes': { const r = UI._confirm; UI._confirm = null; UI.closeSheet(); if (r) r(true); break; }
        case 'confirm-no': { const r = UI._confirm; UI._confirm = null; UI.closeSheet(); if (r) r(false); break; }

        case 'sheet': {
          const kind = el.getAttribute('data-sheet');
          if (kind === 'address') openAddressSheet(el.getAttribute('data-mode') || 'home');
          else if (kind === 'notifications') openNotifications();
          else if (kind === 'wallet') openWallet();
          else if (kind === 'recharge') openRecharge();
          else if (kind === 'reviews') openReviews();
          else if (kind === 'favorites') openFavorites();
          else if (kind === 'help') openHelp();
          else if (kind === 'about') openAbout();
          else if (kind === 'profile-edit') openProfileEdit();
          else if (kind === 'cart') openCartSheet();
          break;
        }

        /* 登录 */
        case 'send-code': {
          const btn = document.getElementById('codeBtn');
          if (!btn || btn.disabled) break;
          let left = 60;
          btn.disabled = true;
          btn.textContent = left + 's 后重发';
          clearInterval(App.pendingCodeTimer);
          App.pendingCodeTimer = setInterval(() => {
            left -= 1;
            if (left <= 0) {
              clearInterval(App.pendingCodeTimer);
              const b = document.getElementById('codeBtn');
              if (b) { b.disabled = false; b.textContent = '获取验证码'; }
            } else if (btn.isConnected) {
              btn.textContent = left + 's 后重发';
            }
          }, 1000);
          UI.toast('验证码已发送：1234', 'success');
          break;
        }
        case 'login-demo': {
          S.login({ name: '林小满', phone: '13800138000' });
          go('#/home');
          UI.flash('欢迎回来', '小满，今天也要好好吃饭');
          break;
        }
        case 'login-submit': {
          const phone = (document.getElementById('loginPhone') || {}).value || '';
          const code = (document.getElementById('loginCode') || {}).value || '';
          if (!/^1\d{10}$/.test(phone.trim())) { UI.toast('请输入 11 位手机号', 'error'); break; }
          if (code.trim() !== '1234') { UI.toast('验证码不正确，演示验证码为 1234', 'error'); break; }
          S.login({ name: '林小满', phone: phone.trim() });
          go('#/home');
          UI.flash('登录成功', '顺路为你服务');
          break;
        }

        /* 首页 */
        case 'set-cat': {
          const c = ds.cat;
          App.cat = App.cat === c && c !== 'all' ? 'all' : c;
          App.scrollTarget = 'rec';
          render();
          break;
        }
        case 'hero': {
          const idx = Number(ds.idx);
          if (idx === 1) { App.cat = 'all'; }
          else if (idx === 2) { App.cat = 'night'; }
          else { App.cat = 'all'; }
          App.scrollTarget = 'rec';
          render();
          break;
        }
        case 'quick-add': {
          await addDish(ds.m, ds.d);
          break;
        }

        /* 商家 / 购物车 */
        case 'add': {
          await addDish(ds.m, ds.d);
          break;
        }
        case 'minus': {
          S.changeQty(ds.m, ds.d, -1);
          break;
        }
        case 'fav': {
          const on = S.toggleFavorite(ds.id);
          UI.toast(on ? '已收藏这家店' : '已取消收藏');
          break;
        }
        case 'cart-sheet': openCartSheet(); break;
        case 'clear-cart': {
          const ok = await UI.confirm({ title: '清空购物车', text: '清空后需要重新选择菜品。', ok: '清空', cancel: '取消', danger: true });
          if (ok) { S.clearCart(); UI.closeSheet(); UI.toast('购物车已清空'); }
          break;
        }
        case 'checkout': {
          if (!S.cartCount()) { UI.toast('购物车还是空的', 'error'); break; }
          UI.closeSheet();
          go('#/checkout');
          break;
        }

        /* 结算 */
        case 'time-mode': { App.checkout.timeMode = ds.mode; render(); break; }
        case 'pay-method': { App.checkout.payMethod = ds.method; render(); break; }
        case 'place-order': placeOrder(); break;

        /* 地址 */
        case 'pick-address': {
          const id = ds.id;
          if (ds.mode === 'checkout') {
            App.checkout.addressId = id;
            UI.closeSheet();
            render();
          } else {
            S.setDefaultAddress(id);
            UI.closeSheet();
            UI.toast('已切换收货地址', 'success');
            render();
          }
          break;
        }
        case 'addr-new': {
          const mode = el.getAttribute('data-mode');
          openAddressForm();
          App._addrMode = mode;
          break;
        }
        case 'addr-edit': openAddressForm(ds.id); break;
        case 'addr-save': {
          const building = document.getElementById('addrBuilding').value;
          const detail = document.getElementById('addrDetail').value.trim();
          const phone = document.getElementById('addrPhone').value.trim();
          const tag = document.getElementById('addrTag').value;
          if (!detail) { UI.toast('请填写详细位置', 'error'); break; }
          if (!/^[\d\s-]{6,}$/.test(phone)) { UI.toast('请填写正确的手机号', 'error'); break; }
          if (ds.id) S.updateAddress(ds.id, { building, detail, phone, tag });
          else {
            const a = S.addAddress({ building, detail, phone, tag });
            if (App.route.name === 'checkout' && App.checkout) App.checkout.addressId = a.id;
          }
          UI.closeSheet();
          UI.toast('地址已保存', 'success');
          render();
          break;
        }
        case 'addr-del': {
          const ok = await UI.confirm({ title: '删除地址', text: '删除后不可恢复，确定继续吗？', ok: '删除', cancel: '取消', danger: true });
          if (ok) { S.deleteAddress(ds.id); UI.toast('地址已删除'); render(); }
          break;
        }
        case 'addr-default': { S.setDefaultAddress(ds.id); UI.toast('已设为默认地址', 'success'); break; }

        /* 订单 */
        case 'orders-tab': { App.ordersTab = ds.tab; render(); break; }
        case 'cancel-order': cancelOrder(ds.id); break;
        case 'confirm-receipt': {
          const r = S.confirmReceipt(ds.id);
          if (r.ok) { UI.flash('已确认收货', '别忘了给代拿员一个评价'); UI.toast('订单已完成', 'success'); }
          else UI.toast(r.error, 'error');
          break;
        }
        case 'rate': openRating(ds.id); break;
        case 'reorder': {
          const r = S.reorder(ds.id);
          if (!r.ok) { UI.toast(r.error, 'error'); break; }
          go('#/checkout');
          UI.toast('已加入购物车', 'success');
          break;
        }
        case 'call-runner': {
          const o = S.order(ds.id);
          const name = o && o.runner ? o.runner.name + ' ' + o.runner.phone : '代拿员';
          UI.toast('正在呼叫 ' + name + '（演示）', 'success');
          break;
        }
        case 'message-runner': UI.toast('消息已发送：我快到了，请在楼下等我', 'success'); break;
        case 'urge': UI.toast('已提醒代拿员，请耐心等待', 'success'); break;
        case 'copy': {
          const ok = await UI.copy(el.getAttribute('data-text'));
          UI.toast(ok ? '订单号已复制' : '复制失败，请长按选择', ok ? 'success' : 'error');
          break;
        }
        case 'open-order': { openOrder(ds.id); break; }

        /* 评价 */
        case 'rating-star': {
          ratingDraft.stars = Number(ds.n);
          document.querySelectorAll('#ratingStars .rating-star').forEach((s, i) => s.classList.toggle('is-on', i < ratingDraft.stars));
          break;
        }
        case 'rating-tag': {
          const t = ds.tag;
          const idx = ratingDraft.tags.indexOf(t);
          if (idx > -1) ratingDraft.tags.splice(idx, 1); else ratingDraft.tags.push(t);
          el.classList.toggle('is-on');
          break;
        }
        case 'rating-submit': {
          const textEl = document.getElementById('ratingText');
          S.rateOrder(ds.id, { stars: ratingDraft.stars, tags: ratingDraft.tags, text: textEl ? textEl.value.trim() : '' });
          UI.closeSheet();
          UI.flash('评价成功', '感谢你的真实评价');
          break;
        }

        case 'recharge': {
          const amount = Number(ds.amount);
          const r = S.recharge(amount);
          if (!r.ok) { UI.toast(r.error, 'error'); break; }
          UI.closeSheet();
          UI.toast('充值成功 +¥' + fmt(amount), 'success');
          render();
          break;
        }

        /* 我的 */
        case 'toggle-theme': {
          const next = S.state.theme === 'dark' ? 'light' : 'dark';
          S.setTheme(next);
          applyTheme();
          render();
          break;
        }
        case 'toggle-notify': {
          S.state.prefs.notify = !S.state.prefs.notify;
          S.save();
          UI.toast(S.state.prefs.notify ? '已开启消息通知' : '已关闭消息通知');
          render();
          break;
        }
        case 'pick-avatar': {
          document.querySelectorAll('.avatar-choice').forEach(x => x.classList.toggle('is-active', x === el));
          ratingDraft.avatar = ds.avatar;
          break;
        }
        case 'profile-save': {
          const name = document.getElementById('profileName').value.trim();
          const phone = document.getElementById('profilePhone').value.trim();
          if (!name) { UI.toast('昵称不能为空', 'error'); break; }
          S.updateUser({ name, phone, avatar: ratingDraft.avatar || S.user().avatar });
          UI.closeSheet();
          UI.toast('资料已更新', 'success');
          break;
        }
        case 'logout': {
          const ok = await UI.confirm({ title: '退出登录', text: '退出后本机数据仍会保留，下次登录可继续。', ok: '退出', cancel: '取消', danger: true });
          if (!ok) break;
          S.logout();
          go('#/login');
          UI.toast('已退出登录');
          break;
        }
        case 'reset-data': {
          const ok = await UI.confirm({ title: '重置演示数据', text: '所有订单、地址与钱包记录都会被清空，用于重新体验完整流程。', ok: '重置', cancel: '取消', danger: true });
          if (!ok) break;
          S.resetAll();
          applyTheme();
          go('#/login');
          UI.toast('演示数据已重置', 'success');
          break;
        }

        /* 搜索 */
        case 'quick-search': {
          App.query = ds.q;
          pushSearch(ds.q);
          const inp = document.getElementById('searchInput');
          if (inp) inp.value = ds.q;
          document.getElementById('searchResults').innerHTML = searchResultsHTML();
          break;
        }
        case 'search-cat': {
          App.cat = ds.cat;
          App.scrollTarget = 'rec';
          go('#/home');
          break;
        }
        case 'clear-history': {
          S.state.searchHistory = [];
          S.save();
          render();
          break;
        }
        /* 客服 · 申诉 / 投诉 */
        case 'support-new': {
          UI.closeSheet();
          openSupportForm(ds.type || 'complaint');
          break;
        }
        case 'support-order': {
          openSupportForm('appeal', ds.id);
          break;
        }
        case 'support-type': {
          const orderId = App.supportDraft ? App.supportDraft.orderId : '';
          openSupportForm(ds.type, orderId);
          break;
        }
        case 'support-cat': {
          if (App.supportDraft) App.supportDraft.category = ds.cat;
          document.querySelectorAll('[data-act="support-cat"]').forEach(b => {
            b.classList.toggle('is-active', b === el);
          });
          break;
        }
        case 'support-submit': submitSupport(); break;
        case 'support-open': openSupportTicket(ds.id); break;
        case 'support-ticket-reply': replySupportTicket(ds.id); break;
        case 'apply-entry': {
          const a = runnerApplication();
          if (a) go('#/apply');
          else openRunnerNotice();
          break;
        }
        case 'apply-notice': openRunnerNotice(); break;
        case 'apply-notice-accept': {
          clearInterval(App.applyNoticeTimer);
          App.applyNoticePassed = true;
          UI.closeSheet();
          go('#/apply');
          break;
        }
        case 'apply-submit': submitRunnerApplication(); break;
        case 'mail-open': openMail(ds.id); break;
        case 'apply-again': {
          App.reapply = true;
          App.applyNoticePassed = true;
          render();
          break;
        }
        case 'contact-service': go('#/support'); break;

        default: break;
      }
    } catch (err) {
      console.error(err);
      UI.toast('操作失败了，请重试', 'error');
    }
  });

  /* 输入 */
  document.addEventListener('input', (ev) => {
    const t = ev.target;
    if (t.id === 'remarkInput' && App.checkout) App.checkout.remark = t.value;
    if (t.id === 'searchInput') {
      App.query = t.value;
      const box = document.getElementById('searchResults');
      if (box) box.innerHTML = searchResultsHTML();
    }
  });

  document.addEventListener('keydown', (ev) => {
    if (ev.key === 'Escape' && UI.isSheetOpen()) UI.closeSheet();
    if (ev.key === 'Enter' && ev.target.id === 'searchInput') {
      pushSearch(ev.target.value);
      ev.target.blur();
    }
  });

  /* 存储变化：代拿员端接单/配送会更新同一份订单数据 */
  const orderBus = 'BroadcastChannel' in window ? new BroadcastChannel('shunlu-orders') : null;
  if (orderBus) orderBus.onmessage = () => { S.reload(); };
  const supportBus = 'BroadcastChannel' in window ? new BroadcastChannel('shunlu-support') : null;
  if (supportBus) supportBus.onmessage = () => { if (S.user()) render(); };
  const applyBus = 'BroadcastChannel' in window ? new BroadcastChannel('shunlu-applications') : null;
  if (applyBus) applyBus.onmessage = () => { if (S.user()) render(); };
  window.addEventListener('storage', (e) => {
    if (e.key === S.KEY) S.reload();
    else if ((e.key === SUP.KEY || e.key === APP.KEY || e.key === MAIL.KEY) && S.user()) render();
  });

  S.on((type) => {
    if (type === 'theme') { applyTheme(); return; }
    if (type === 'cart' && UI.sheetKind === 'cart') openCartSheet(true);
    render();
  });

  window.addEventListener('hashchange', () => {
    if (UI.isSheetOpen()) UI.closeSheet();
    render();
  });

  /* 启动 */
  S.init();
  applyTheme();
  if (!location.hash) location.hash = '#/home';
  render();
  refreshLive();
  setInterval(refreshLive, 1000);

  /* PWA：仅在 HTTP(S) 下注册，file:// 直接跳过 */
  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
    const registerSW = () => {
      navigator.serviceWorker.register('sw.js').catch(() => { /* 离线缓存失败不影响使用 */ });
    };
    if (document.readyState === 'complete') registerSW();
    else window.addEventListener('load', registerSW);
  }
})();
