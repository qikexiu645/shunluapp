/* =========================================================
   顺路 · 代拿员端页面
   ========================================================= */
(function () {
  'use strict';

  const D = window.ShunluData;
  const UI = window.ShunluUI;
  const I = UI.icon;
  const A = window.ShunluAccounts;
  const S = window.ShunluRunnerStore;
  const SUP = window.ShunluSupport;
  const MAIL = window.ShunluMail;

  const viewEl = document.getElementById('rView');
  const tabEl = document.getElementById('rTabs');

  const App = {
    tab: 'pool',
    support: null,
    mail: null,
    mailId: null,
    supportType: 'complaint',
    supportCategory: '服务态度',
    supportTicketId: null,
    clockTimer: null,
    refreshTimer: null
  };

  const SUP_CATS = {
    appeal: ['账号与处罚', '订单判责', '收益结算', '其他'],
    complaint: ['同学态度', '等待超时', '取餐问题', '费用争议', '其他']
  };

  function supportKey() {
    return S.account ? 'runner:' + S.account.id : '';
  }

  function runnerMail() {
    return S.account ? MAIL.forRunner(S.account.id) : [];
  }

  function mailUnread() {
    return S.account ? MAIL.unreadFor('runner', S.account.id) : 0;
  }

  function supportUnread() {
    return S.account ? SUP.unreadFor('runner', supportKey()) : 0;
  }

  const TABS = [
    { id: 'pool', label: '接单大厅', icon: 'bag' },
    { id: 'tasks', label: '我的任务', icon: 'receipt' },
    { id: 'income', label: '收益', icon: 'wallet' }
  ];

  const loginHTML = () => '<div class="page r-login">' +
    '<div class="r-login__logo">' + UI.logo + '</div>' +
    '<div class="r-login__eyebrow">CAMPUS RUNNER · 专属接单端</div>' +
    '<h1>代拿员<em>实名审核通过后可登录</em></h1>' +
    '<p class="r-login__desc">使用申请时填写的姓名、手机号和密码登录。<br>登录后需缴纳 100 元保证金才能接单。</p>' +
    '<div class="r-login__card">' +
      '<label class="r-field"><span>姓名</span><input id="rName" autocomplete="name" placeholder="申请时填写的姓名"></label>' +
      '<label class="r-field"><span>手机号</span><input id="rPhone" inputmode="numeric" maxlength="11" autocomplete="tel" placeholder="申请时填写的手机号"></label>' +
      '<label class="r-field"><span>密码</span><input id="rPassword" type="password" autocomplete="current-password" placeholder="申请时设置的密码"></label>' +
      '<button class="r-btn r-btn--block" data-r-act="login">进入代拿端</button>' +
      '<p class="r-login__hint">演示账号：<b>陈一鸣</b> / <b>13800138899</b> / <b>123456</b></p>' +
    '</div>' +
    '<p class="r-login__foot">账号由学生申请、管理员审核开通<br>顺路 · 代拿员专属端</p>' +
  '</div>';

  function stats() {
    return S.stats();
  }

  function appHeader() {
    const a = S.account;
    const st = stats();
    return '<header class="r-top">' +
      '<div class="r-brand"><span class="r-mark">' + UI.logo + '</span>' +
        '<div><b>顺路</b><small>RUNNER CONSOLE</small></div></div>' +
      '<div class="r-top__actions">' +
        '<button class="r-mail-btn" data-r-act="mail" aria-label="站内邮件">' + I('message') +
          (mailUnread() ? '<i>' + mailUnread() + '</i>' : '') + '</button>' +
        '<button class="r-support-btn" data-r-act="support">' + I('help') + '<span>客服</span>' +
          (supportUnread() ? '<i>' + supportUnread() + '</i>' : '') + '</button>' +
        '<button class="r-logout" data-r-act="logout">退出</button>' +
      '</div>' +
    '</header>' +
    '<section class="r-hello">' +
      '<div class="r-hello__row">' +
        '<div><div class="r-hello__eyebrow">RUNNER CONSOLE</div>' +
          '<h1>你好，' + UI.esc(a.name) + '</h1>' +
          '<p>工号 ' + UI.esc(a.code) + ' · 管理员已认证</p></div>' +
        '<div class="r-ava">' + (a.avatar || '🧑‍🎓') + '</div>' +
      '</div>' +
      '<button class="r-online' + (st.online ? ' is-on' : '') + '" data-r-act="toggle-online">' +
        '<span class="r-dot"></span>' +
        '<span>' + (st.online ? '<b>在线接单中</b> · 同学能看到你' : '<b>当前离线</b> · 上线后才能接单') + '</span>' +
        '<span class="r-switch"></span>' +
      '</button>' +
      '<div class="r-trust">' +
        '<span class="r-trust__ok">' + I('check') + ' 已实名</span>' +
        '<span>保证金 ¥' + UI.fmt(a.depositBalance || 0) + '</span>' +
        '<span>账号正常</span>' +
      '</div>' +
    '</section>' +
    '<section class="r-earn">' +
      '<div class="r-earn__top"><span class="r-earn__label">今日收益 · Today</span>' +
        '<button class="r-earn__cash" data-r-act="withdraw">' + I('wallet') + '提现</button></div>' +
      '<div class="r-earn__amount"><i>¥</i>' + UI.fmt(st.todayEarnings) + '</div>' +
      '<div class="r-earn__stats">' +
        '<div><b>' + st.todayCount + ' 单</b><span>今日完成</span></div>' +
        '<div><b>' + st.rating.toFixed(1) + '</b><span>综合评分</span></div>' +
        '<div><b>¥' + UI.fmt(st.totalEarnings) + '</b><span>待提现</span></div>' +
      '</div>' +
    '</section>';
  }

  function empty(emoji, title, desc) {
    return '<div class="r-empty"><div class="r-empty__art">' + emoji + '</div><strong>' + title + '</strong><span>' + desc + '</span></div>';
  }

  function poolCard(o, i) {
    const isStudent = o.source === 'student';
    const count = o.items.reduce((n, x) => n + x.qty, 0);
    return '<article class="r-order" style="--i:' + i + '">' +
      '<div class="r-order__top">' +
        '<div class="r-order__source"><em class="' + (isStudent ? '' : 'is-platform') + '">' + (isStudent ? '同学订单' : '平台派单') + '</em>' +
          '<span>' + UI.hhmm(o.createdAt) + ' · ' + (o.customer || '同学') + '</span></div>' +
        '<div class="r-order__fee"><b><i>¥</i>' + UI.fmt(o.fee) + '</b><span>本单收益</span></div>' +
      '</div>' +
      '<div class="r-route">' +
        '<div class="r-route__rail"><span class="r-route__dot"></span><span class="r-route__dash"></span><span class="r-route__pin"></span></div>' +
        '<div class="r-route__text">' +
          '<div><b>' + UI.esc(o.pickup) + '</b><span>取餐 · 距离你 ' + o.distance + 'm</span></div>' +
          '<div><b>' + UI.esc(o.drop.building) + ' · ' + UI.esc(o.drop.detail) + '</b><span>送达 · 预计 ' + o.minutes + ' 分钟</span></div>' +
        '</div>' +
      '</div>' +
      (o.note ? '<div class="r-order__note">' + UI.esc(o.note) + '</div>' : '') +
      '<div class="r-order__foot">' +
        '<div class="r-chips"><span class="r-chip">' + count + ' 件</span><span class="r-chip">' + o.distance + 'm</span><span class="r-chip">' + o.minutes + ' 分钟</span></div>' +
        '<button class="r-btn r-btn--sm" data-r-act="claim" data-id="' + o.id + '">抢单</button>' +
      '</div>' +
    '</article>';
  }

  function taskCard(t) {
    const step = t.step || 0;
    const labels = ['已接单', '已取餐', '配送中'];
    const btn = ['到店取餐', '开始配送', '确认送达'][Math.min(step, 2)];
    return '<article class="r-task">' +
      '<div class="r-task__head">' +
        '<em>' + UI.esc(t.merchantEmoji || '📦') + '</em>' +
        '<b>' + UI.esc(t.pickup) + ' → ' + UI.esc(t.drop.building) + '</b>' +
        '<span class="r-task__status">' + labels[Math.min(step, 2)] + '</span>' +
      '</div>' +
      '<div class="r-route">' +
        '<div class="r-route__rail"><span class="r-route__dot"></span><span class="r-route__dash"></span><span class="r-route__pin"></span></div>' +
        '<div class="r-route__text">' +
          '<div><b>' + UI.esc(t.pickup) + '</b><span>取餐点</span></div>' +
          '<div><b>' + UI.esc(t.drop.building) + '</b><span>' + UI.esc(t.drop.detail) + '</span></div>' +
        '</div>' +
      '</div>' +
      '<div class="r-steps">' + [0, 1, 2].map(s =>
        '<i class="' + (s <= step ? 'is-done' : '') + '"></i>').join('') + '</div>' +
      '<div class="r-task__meta"><span class="r-chip">' + UI.esc(t.customer || '同学') + '</span><span class="r-chip">' + t.distance + 'm</span><span class="r-chip">收益 ¥' + UI.fmt(t.fee) + '</span></div>' +
      '<div class="r-task__actions">' +
        '<button class="r-btn r-btn--ghost r-icon-btn" data-r-act="call" data-phone="' + UI.esc(t.phone || '') + '" aria-label="联系同学">' + I('phone') + '</button>' +
        '<button class="r-btn r-btn--sm" data-r-act="advance" data-id="' + t.id + '">' + btn + '</button>' +
      '</div>' +
    '</article>';
  }

  function incomeView() {
    const done = S.done;
    return '<div class="r-head"><h2>收益明细</h2><span>已结算 ' + done.length + ' 单</span></div>' +
      (done.length ? '<div class="r-income">' + done.map(t =>
        '<div class="r-income__row">' +
          '<span class="r-income__emoji">' + UI.esc(t.merchantEmoji || '📦') + '</span>' +
          '<span class="r-income__body"><b>' + UI.esc(t.pickup) + ' → ' + UI.esc(t.drop.building) + '</b>' +
            '<span>' + UI.dateTime(t.doneAt) + ' · ' + t.distance + 'm</span></span>' +
          '<span class="r-income__fee">+¥' + UI.fmt(t.fee) + '</span>' +
        '</div>').join('') + '</div>'
        : empty('💰', '还没有收益记录', '完成代拿任务后，收益会实时到账')) +
      '<div class="r-deposit">' +
        '<div class="r-deposit__top"><span>入驻保证金</span><b>¥' + UI.fmt(S.account.depositBalance || 0) + '</b></div>' +
        '<p>已实名 · 保证金冻结中，用于售后赔付。发生严重服务违规时，平台可扣除保证金补偿客户，并封禁、拉黑账号。</p>' +
      '</div>' +
      '<p class="r-note">收益按单结算，满 1 元可提现。账号由管理员开通，提现记录由校园管理员统一核对。</p>';
  }

  function poolView() {
    if (!S.online) {
      return '<div class="r-head"><h2>接单大厅</h2><span>离线</span></div>' +
        empty('🌙', '你当前处于离线状态', '上线后即可看到同学提交的代拿订单') +
        '<div style="padding:0 18px"><button class="r-btn r-btn--block" data-r-act="toggle-online">立即上线</button></div>';
    }
    const list = S.available();
    return '<div class="r-head"><h2>接单大厅</h2><span>' + list.length + ' 单待接 · 实时刷新</span></div>' +
      (list.length ? list.map(poolCard).join('')
        : empty('📭', '暂时没有新单', '保持在线，同学下单后会出现在这里'));
  }

  function tasksView() {
    return '<div class="r-head"><h2>我的任务</h2><span>' + S.tasks.length + ' 单进行中</span></div>' +
      (S.tasks.length ? S.tasks.map(taskCard).join('')
        : empty('🎒', '还没有进行中的任务', '去接单大厅抢一单，开始你的顺路之旅'));
  }

  /* ---------- 客服中心 ---------- */
  function supStatus(t) {
    return SUP.STATUS[t.status] || SUP.STATUS.pending;
  }

  function supportHomeHTML() {
    const tickets = SUP.forUser('runner', supportKey());
    const list = tickets.length
      ? tickets.map(t => {
          const st = supStatus(t);
          return '<button class="r-sup-ticket" data-r-act="support-open" data-id="' + t.id + '">' +
            '<span class="r-sup-ticket__type r-sup-ticket__type--' + t.type + '">' + I(t.type === 'appeal' ? 'shield' : 'message') + '</span>' +
            '<span class="r-sup-ticket__body">' +
              '<b>' + UI.esc(t.subject) + '</b>' +
              '<span>' + UI.esc(t.no) + ' · ' + UI.rel(t.updatedAt) +
                (t.orderNo ? ' · 订单 ' + UI.esc(t.orderNo) : '') + '</span>' +
            '</span>' +
            '<span class="r-sup-status r-sup-status--' + st.tone + '">' + st.label + '</span>' +
            (t.unreadUser ? '<i class="r-sup-dot"></i>' : '') +
          '</button>';
        }).join('')
      : '<div class="r-empty r-sup-empty"><div class="r-empty__art">🗂️</div><strong>还没有工单</strong><span>遇到问题可以提交申诉或投诉，客服会在这里回复你。</span></div>';

    return '<div class="page r-support">' +
      '<div class="r-sup-top">' +
        '<button class="r-icon-btn" data-r-act="support-back" aria-label="返回">' + I('arrowLeft') + '</button>' +
        '<div class="r-sup-top__title"><b>客服中心</b><span>CUSTOMER CARE</span></div>' +
        '<span class="r-sup-badge">RUNNER</span>' +
      '</div>' +
      '<div class="r-sup-hero">' +
        '<div class="r-sup-eyebrow">遇到问题，别一个人扛着</div>' +
        '<h1>申诉 / 投诉<br><span>都能在这里说。</span></h1>' +
        '<p>订单判责、收益结算、同学沟通问题，都会进入人工客服工单。</p>' +
        '<div class="r-sup-meta"><span><i></i>平均 1 分钟响应</span><span>08:00 – 23:30</span></div>' +
      '</div>' +
      '<div class="r-sup-actions">' +
        '<button class="r-sup-action r-sup-action--appeal" data-r-act="support-new" data-type="appeal">' +
          '<span class="r-sup-action__icon">' + I('shield') + '</span>' +
          '<b>申诉</b><span>账号处罚、订单判责、收益结算</span>' + I('chevronRight') +
        '</button>' +
        '<button class="r-sup-action r-sup-action--complaint" data-r-act="support-new" data-type="complaint">' +
          '<span class="r-sup-action__icon">' + I('message') + '</span>' +
          '<b>投诉</b><span>同学态度、等待超时、取餐问题</span>' + I('chevronRight') +
        '</button>' +
      '</div>' +
      '<div class="r-head"><h2>我的工单</h2><span>' + tickets.length + ' 条记录</span></div>' +
      list +
      '<p class="r-note">客服会核对订单与收益记录。提交后可在工单里查看回复，追加说明会重新打开工单。</p>' +
    '</div>';
  }

  function supportFormHTML() {
    const type = App.supportType === 'appeal' ? 'appeal' : 'complaint';
    const cats = SUP_CATS[type];
    if (cats.indexOf(App.supportCategory) < 0) App.supportCategory = cats[0];
    return '<div class="page r-support">' +
      '<div class="r-sup-top">' +
        '<button class="r-icon-btn" data-r-act="support-back" aria-label="返回">' + I('arrowLeft') + '</button>' +
        '<div class="r-sup-top__title"><b>提交' + (type === 'appeal' ? '申诉' : '投诉') + '</b><span>' + (type === 'appeal' ? 'APPEAL' : 'COMPLAINT') + '</span></div>' +
        '<span class="r-sup-badge">' + (type === 'appeal' ? '申诉' : '投诉') + '</span>' +
      '</div>' +
      '<div class="r-sup-form">' +
        '<div class="r-sup-banner r-sup-banner--' + type + '">' +
          '<span>' + I(type === 'appeal' ? 'shield' : 'message') + '</span>' +
          '<div><b>' + (type === 'appeal' ? '申诉工单' : '投诉工单') + '</b>' +
            '<small>' + (type === 'appeal' ? '客服会核对订单、账号与收益记录' : '客服会联系相关同学核实情况') + '</small></div>' +
        '</div>' +
        '<label class="r-sup-field"><span>问题分类</span><div class="r-sup-cats">' +
          cats.map(c => '<button class="r-sup-cat' + (c === App.supportCategory ? ' is-active' : '') + '" data-r-act="support-cat" data-cat="' + UI.esc(c) + '">' + UI.esc(c) + '</button>').join('') +
        '</div></label>' +
        '<label class="r-sup-field"><span>关联订单号（选填）</span><input id="rSupOrder" maxlength="30" placeholder="例如 SL2606011234"></label>' +
        '<label class="r-sup-field"><span>问题描述</span><textarea id="rSupDetail" maxlength="300" placeholder="请描述发生了什么、涉及的订单和你希望怎么处理（至少 10 个字）"></textarea></label>' +
        '<label class="r-sup-field"><span>联系电话（选填）</span><input id="rSupPhone" inputmode="numeric" maxlength="13" value="' + UI.esc((S.account.phone || '').replace(/\s/g, '')) + '"></label>' +
        '<p class="r-sup-form__note">' + I('info') + '提交后会生成工单，客服回复会出现在「客服中心」。</p>' +
        '<button class="r-btn r-btn--block" data-r-act="support-submit" data-type="' + type + '">提交' + (type === 'appeal' ? '申诉' : '投诉') + '</button>' +
      '</div>' +
    '</div>';
  }

  function supportDetailHTML() {
    const t = SUP.get(App.supportTicketId);
    if (!t) return supportHomeHTML();
    const st = supStatus(t);
    const thread = t.replies.map(m =>
      '<div class="r-sup-msg ' + (m.by === 'user' ? 'is-mine' : 'is-support') + '">' +
        '<div class="r-sup-msg__meta"><b>' + UI.esc(m.name) + '</b><span>' + UI.dateTime(m.at) + '</span></div>' +
        '<div class="r-sup-msg__bubble">' + UI.esc(m.text) + '</div>' +
      '</div>').join('');
    return '<div class="page r-support">' +
      '<div class="r-sup-top">' +
        '<button class="r-icon-btn" data-r-act="support-back" aria-label="返回">' + I('arrowLeft') + '</button>' +
        '<div class="r-sup-top__title"><b>' + (t.type === 'appeal' ? '申诉工单' : '投诉工单') + '</b><span>' + UI.esc(t.no) + '</span></div>' +
        '<span class="r-sup-status r-sup-status--' + st.tone + '">' + st.label + '</span>' +
      '</div>' +
      '<div class="r-sup-ticket-head">' +
        '<div class="r-sup-ticket-head__icon">' + I(t.type === 'appeal' ? 'shield' : 'message') + '</div>' +
        '<div><h2>' + UI.esc(t.subject) + '</h2><p>' + UI.esc(t.category) +
          (t.orderNo ? ' · 订单 ' + UI.esc(t.orderNo) : '') + '</p></div>' +
      '</div>' +
      '<div class="r-sup-thread">' + thread + '</div>' +
      '<label class="r-sup-field" style="margin-top:16px"><span>补充说明</span>' +
        '<textarea id="rSupReply" maxlength="200" placeholder="补充情况、追问进度，或回复客服"></textarea></label>' +
      '<button class="r-btn r-btn--block" data-r-act="support-reply" data-id="' + t.id + '">发送回复</button>' +
      '<p class="r-note">' + (t.status === 'resolved' || t.status === 'closed' ? '追加回复会重新打开工单。' : '客服会继续跟进这条工单。') + '</p>' +
    '</div>';
  }

  function supportHTML() {
    if (App.support === 'new') return supportFormHTML();
    if (App.support === 'detail') return supportDetailHTML();
    return supportHomeHTML();
  }

  function depositGateHTML() {
    const a = S.account;
    return '<div class="page r-deposit-gate">' +
      '<div class="r-dg-top">' +
        '<div class="r-brand"><span class="r-mark">' + UI.logo + '</span>' +
          '<div><b>顺路</b><small>RUNNER ONBOARDING</small></div></div>' +
        '<div class="r-top__actions">' +
          '<button class="r-mail-btn" data-r-act="mail" aria-label="站内邮件">' + I('message') +
            (mailUnread() ? '<i>' + mailUnread() + '</i>' : '') + '</button>' +
          '<button class="r-logout" data-r-act="logout">退出</button>' +
        '</div>' +
      '</div>' +
      '<div class="r-dg-card">' +
        '<div class="r-dg-eyebrow">审核已通过 · 还差最后一步</div>' +
        '<h1>缴纳保证金<br><span>才能开始接单。</span></h1>' +
        '<p>' + UI.esc(a.name) + '，你的实名申请已通过。为保证订单服务质量，代拿员需缴纳 <b>¥100</b> 保证金，冻结在账号中，用于售后赔付。</p>' +
        '<div class="r-dg-rules">' +
          '<div><b>01</b><span>准时取餐、按备注送达</span></div>' +
          '<div><b>02</b><span>餐品损坏或严重超时需承担赔付</span></div>' +
          '<div><b>03</b><span>严重违规会扣除保证金并封禁、拉黑</span></div>' +
          '<div><b>04</b><span>保证金余额和扣款记录可在收益页查看</span></div>' +
        '</div>' +
        '<div class="r-dg-amount"><span>入驻保证金</span><b><i>¥</i>100</b></div>' +
        '<button class="r-btn r-btn--block" data-r-act="pay-deposit">缴纳 ¥100 保证金并开始接单</button>' +
        '<p class="r-dg-note">演示环境为模拟支付，点击即视为缴纳成功。真实上线需接入支付与保证金托管。</p>' +
      '</div>' +
    '</div>';
  }


  function runnerMailHTML() {
    const list = runnerMail();
    if (App.mail === 'detail') {
      const m = MAIL.all().find(x => x.id === App.mailId);
      if (!m) { App.mail = 'list'; return runnerMailHTML(); }
      return '<div class="page r-mail">' +
        '<div class="r-mail-top">' +
          '<button class="r-icon-btn" data-r-act="mail-back" aria-label="返回">' + I('arrowLeft') + '</button>' +
          '<div><b>站内邮件</b><span>INBOX</span></div>' +
          '<span class="r-mail-tag">' + UI.esc(m.category || '通知') + '</span>' +
        '</div>' +
        '<article class="r-mail-detail">' +
          '<h1>' + UI.esc(m.subject) + '</h1>' +
          '<div class="r-mail-detail__meta">' + UI.esc(m.sender || '顺路管理员') + ' · ' + UI.dateTime(m.at) + '</div>' +
          '<div class="r-mail-detail__body">' + UI.esc(m.body) + '</div>' +
        '</article>' +
        '<p class="r-foot">顺路 · 站内邮件</p>' +
      '</div>';
    }
    return '<div class="page r-mail">' +
      '<div class="r-mail-top">' +
        '<button class="r-icon-btn" data-r-act="mail-back" aria-label="返回">' + I('arrowLeft') + '</button>' +
        '<div><b>站内邮件</b><span>INBOX</span></div>' +
        '<span class="r-mail-tag">' + list.length + ' 封</span>' +
      '</div>' +
      '<div class="r-mail-hero">' +
        '<div class="r-mail-hero__eyebrow">MESSAGE CENTER</div>' +
        '<h1>平台消息，<br><span>都在这里。</span></h1>' +
        '<p>账号开通、保证金、审核结果和客服通知会送到这里。</p>' +
      '</div>' +
      '<div class="r-head"><h2>收件箱</h2><span>' + list.filter(m => !m.read).length + ' 封未读</span></div>' +
      (list.length ? list.map(m =>
        '<button class="r-mail-item' + (m.read ? '' : ' is-unread') + '" data-r-act="mail-open" data-id="' + m.id + '">' +
          '<span class="r-mail-item__dot"></span>' +
          '<span class="r-mail-item__body">' +
            '<span class="r-mail-item__top"><b>' + UI.esc(m.subject) + '</b><em>' + UI.esc(m.category || '通知') + '</em></span>' +
            '<span class="r-mail-item__from">' + UI.esc(m.sender || '顺路管理员') + ' · ' + UI.rel(m.at) + '</span>' +
            '<span class="r-mail-item__preview">' + UI.esc(String(m.body || '').replace(/\n/g, ' ').slice(0, 52)) + '</span>' +
          '</span>' + I('chevronRight') +
        '</button>').join('')
        : '<div class="r-empty"><div class="r-empty__art">📮</div><strong>邮箱还是空的</strong><span>管理员发送的消息会出现在这里。</span></div>') +
    '</div>';
  }


  function appHTML() {
    let content = '';
    if (App.tab === 'tasks') content = tasksView();
    else if (App.tab === 'income') content = incomeView();
    else content = poolView();

    return '<div class="page r-app">' + appHeader() +
      content +
      '<p class="r-foot">顺路 · 代拿员专属端 · 账号由管理员开通</p>' +
    '</div>';
  }

  function renderTabs() {
    if (!S.account || !S.account.depositPaid || App.support || App.mail) {
      tabEl.classList.remove('is-on');
      tabEl.innerHTML = '';
      return;
    }
    tabEl.classList.add('is-on');
    tabEl.innerHTML = TABS.map(t =>
      '<button class="r-tab' + (App.tab === t.id ? ' is-active' : '') + '" data-r-act="tab" data-tab="' + t.id + '">' +
        I(t.icon) + '<span>' + t.label + '</span></button>').join('');
  }

  function render() {
    const toastRoot = document.getElementById('toastRoot');
    if (toastRoot) toastRoot.innerHTML = '';
    if (!S.account) {
      viewEl.innerHTML = loginHTML();
      renderTabs();
      const params = new URLSearchParams(location.search);
      const name = params.get('name');
      const phone = params.get('phone');
      if (name) { const el = document.getElementById('rName'); if (el) el.value = name; }
      if (phone) { const el = document.getElementById('rPhone'); if (el) el.value = phone; }
      const pwd = document.getElementById('rPassword');
      if (pwd) pwd.focus();
      return;
    }
    if (App.mail) {
      viewEl.innerHTML = runnerMailHTML();
      renderTabs();
      return;
    }
    if (!S.account.depositPaid) {
      viewEl.innerHTML = depositGateHTML();
      renderTabs();
      return;
    }
    if (App.support) {
      viewEl.innerHTML = supportHTML();
      renderTabs();
      return;
    }
    viewEl.innerHTML = appHTML();
    renderTabs();
  }

  /* ---------- actions ---------- */
  function login() {
    const name = document.getElementById('rName').value.trim();
    const phone = document.getElementById('rPhone').value.trim();
    const pwd = document.getElementById('rPassword').value;
    if (!name) { UI.toast('请输入姓名', 'error'); return; }
    if (!phone) { UI.toast('请输入手机号', 'error'); return; }
    if (!pwd) { UI.toast('请输入密码', 'error'); return; }
    const r = S.login(name, phone, pwd);
    if (!r.ok) { UI.toast(r.error, 'error'); return; }
    App.tab = 'pool';
    App.support = null;
    App.mail = null;
    render();
    UI.toast('欢迎回来，' + r.account.name, 'success');
  }

  document.addEventListener('click', (ev) => {
    const el = ev.target.closest('[data-r-act]');
    if (!el) return;
    const act = el.getAttribute('data-r-act');
    try {
      switch (act) {
        case 'login': login(); break;
        case 'logout':
          S.logout();
          App.tab = 'pool';
          App.support = null;
          App.mail = null;
          App.mailId = null;
          render();
          UI.toast('已退出代拿员端');
          break;
        case 'mail': {
          App.mail = 'list';
          App.mailId = null;
          render();
          break;
        }
        case 'mail-back': {
          if (App.mail === 'detail') {
            App.mail = 'list';
            App.mailId = null;
          } else {
            App.mail = null;
          }
          render();
          break;
        }
        case 'mail-open': {
          App.mailId = el.dataset.id;
          MAIL.markRead(el.dataset.id, 'runner');
          App.mail = 'detail';
          render();
          break;
        }
        case 'toggle-online': {
          if (!S.account.depositPaid) { render(); UI.toast('请先缴纳 100 元保证金', 'error'); break; }
          const on = S.toggleOnline();
          render();
          UI.toast(on ? '已上线，开始接单吧' : '已下线，暂停接单', on ? 'success' : undefined);
          break;
        }
        case 'pay-deposit': {
          const r = S.payDeposit();
          if (!r.ok) { UI.toast(r.error, 'error'); break; }
          render();
          UI.flash('保证金已缴纳', '现在可以上线接单了');
          break;
        }
        case 'support': {
          App.support = 'list';
          render();
          break;
        }
        case 'support-back': {
          App.support = (App.support === 'new' || App.support === 'detail') ? 'list' : null;
          render();
          break;
        }
        case 'support-new': {
          App.supportType = el.dataset.type === 'appeal' ? 'appeal' : 'complaint';
          App.supportCategory = SUP_CATS[App.supportType][0];
          App.support = 'new';
          render();
          break;
        }
        case 'support-cat': {
          App.supportCategory = el.dataset.cat;
          document.querySelectorAll('[data-r-act="support-cat"]').forEach(b => {
            b.classList.toggle('is-active', b === el);
          });
          break;
        }
        case 'support-open': {
          App.supportTicketId = el.dataset.id;
          SUP.markRead(el.dataset.id, 'user');
          App.support = 'detail';
          render();
          break;
        }
        case 'support-submit': {
          const detail = document.getElementById('rSupDetail').value;
          const orderNo = document.getElementById('rSupOrder').value.trim();
          const phone = document.getElementById('rSupPhone').value.trim();
          const r = SUP.create({
            role: 'runner',
            userKey: supportKey(),
            userName: S.account.name,
            userPhone: phone || S.account.phone,
            type: el.dataset.type || App.supportType,
            category: App.supportCategory,
            detail,
            orderNo
          });
          if (!r.ok) { UI.toast(r.error, 'error'); break; }
          App.support = 'list';
          render();
          UI.flash('工单已提交', '客服会在 24 小时内回复');
          break;
        }
        case 'support-reply': {
          const text = document.getElementById('rSupReply').value;
          const r = SUP.reply(el.dataset.id, { by: 'user', name: S.account.name, text });
          if (!r.ok) { UI.toast(r.error, 'error'); break; }
          render();
          UI.toast('回复已发送，客服会继续跟进', 'success');
          break;
        }
        case 'tab': {
          App.tab = el.dataset.tab;
          render();
          break;
        }
        case 'claim': {
          const r = S.claim(el.dataset.id);
          if (!r.ok) { UI.toast(r.error, 'error'); break; }
          App.tab = 'tasks';
          render();
          UI.toast('抢单成功，请尽快到店取餐', 'success');
          break;
        }
        case 'advance': {
          const r = S.advance(el.dataset.id);
          if (!r.ok) { UI.toast(r.error, 'error'); break; }
          render();
          if (r.finished) UI.flash('配送完成', '本单收益 +¥' + UI.fmt(r.task.fee));
          else UI.toast(r.step === 1 ? '已取餐，开始配送吧' : '配送中，注意安全', 'success');
          break;
        }
        case 'withdraw': {
          const r = S.withdraw();
          if (!r.ok) { UI.toast(r.error, 'error'); break; }
          render();
          UI.flash('提现申请已提交', '¥' + UI.fmt(r.amount) + ' 将在 1 个工作日内结算');
          break;
        }
        case 'call': {
          const phone = el.getAttribute('data-phone') || '同学';
          UI.toast('正在呼叫 ' + phone + '（演示）', 'success');
          break;
        }
        default: break;
      }
    } catch (e) {
      console.error(e);
      UI.toast('操作失败了，请重试', 'error');
    }
  });

  document.addEventListener('keydown', (ev) => {
    if (ev.key === 'Enter' && document.getElementById('rCode')) login();
  });

  /* 学生端下单 / 取消后，代拿员端刷新 */
  window.addEventListener('storage', (e) => {
    if (e.key === 'shunlu.student.v3') render();
    else if (e.key === SUP.KEY && (!App.support || App.support === 'list')) render();
    else if (e.key === MAIL.KEY && (!App.mail || App.mail === 'list')) render();
  });
  const bus = 'BroadcastChannel' in window ? new BroadcastChannel('shunlu-orders') : null;
  if (bus) bus.onmessage = () => render();
  const supportBus = 'BroadcastChannel' in window ? new BroadcastChannel('shunlu-support') : null;
  if (supportBus) supportBus.onmessage = () => {
    if (!App.support || App.support === 'list') render();
  };
  const mailBus = 'BroadcastChannel' in window ? new BroadcastChannel('shunlu-applications') : null;
  if (mailBus) mailBus.onmessage = () => {
    if (!App.mail || App.mail === 'list') render();
  };

  function tickClock() {
    const el = document.getElementById('rClock');
    if (el) el.textContent = UI.hhmm(Date.now());
  }

  S.init();
  render();
  tickClock();
  setInterval(tickClock, 30000);
  setInterval(() => { if (S.account && !App.support) render(); }, 12000);

  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('sw.js').catch(() => {});
    });
  }
})();
