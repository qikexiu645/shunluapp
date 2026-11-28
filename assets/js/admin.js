/* =========================================================
   顺路 · 管理员后台
   ========================================================= */
(function () {
  'use strict';

  const A = window.ShunluAccounts;
  const SUP = window.ShunluSupport;
  const APPLICATIONS = window.ShunluApplications;
  const MAIL = window.ShunluMail;
  const root = document.getElementById('adminRoot');
  const SESSION = 'shunlu.admin.session';
  const state = { ok: sessionStorage.getItem(SESSION) === '1', tab: 'overview', loginMode: 'login', admin: null, ticketId: null, verifyId: null, applicationId: null };

  const esc = (s) => String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');

  function UIrel(t) {
    const ms = Date.now() - Number(t || 0);
    if (ms < 60000) return '刚刚';
    if (ms < 3600000) return Math.floor(ms / 60000) + ' 分钟前';
    if (ms < 86400000) return Math.floor(ms / 3600000) + ' 小时前';
    return new Date(t).toLocaleString('zh-CN', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' });
  }

  const runnerURL = () => new URL('runner.html', location.href).href;

  function toast(msg, type) {
    const old = document.querySelector('.adm-toast');
    if (old) old.remove();
    const el = document.createElement('div');
    el.className = 'adm-toast' + (type === 'error' ? ' is-error' : '');
    el.textContent = msg;
    document.body.appendChild(el);
    setTimeout(() => el.classList.add('is-out'), 2200);
    setTimeout(() => el.remove(), 2500);
  }

  function readJSON(key) {
    try { return JSON.parse(localStorage.getItem(key) || 'null'); } catch (e) { return null; }
  }

  const STUDENT_KEY = 'shunlu.student.v3';
  const orderBus = 'BroadcastChannel' in window ? new BroadcastChannel('shunlu-orders') : null;
  const money = n => Math.round((Number(n) + Number.EPSILON) * 100) / 100;
  const fmt = n => Number(n || 0).toFixed(2).replace(/\.00$/, '');

  function readStudent() {
    return readJSON(STUDENT_KEY);
  }

  function saveStudent(st) {
    try { localStorage.setItem(STUDENT_KEY, JSON.stringify(st)); } catch (e) {}
    if (orderBus) orderBus.postMessage({ type: 'admin-after-sales', at: Date.now() });
  }

  function notifyStudent(st, title, body, orderId) {
    st.notifications = st.notifications || [];
    st.notifications.unshift({
      id: 'n_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5),
      type: 'order', title, body, orderId: orderId || null, at: Date.now(), read: false
    });
    st.notifications = st.notifications.slice(0, 40);
  }

  function studentOrders() {
    const st = readStudent();
    return st && Array.isArray(st.orders) ? st.orders.slice(0, 30) : [];
  }

  function stats() {
    const accounts = A.all();
    const runnerData = readJSON('shunlu.runner.data.v1') || {};
    const activeIds = new Set(accounts.filter(a => a.status === 'active').map(a => a.id));
    const online = Object.entries(runnerData)
      .filter(([id, d]) => activeIds.has(id) && d && d.online).length;
    const student = readJSON('shunlu.student.v3');
    const pending = student && Array.isArray(student.orders)
      ? student.orders.filter(o => o.status === 'pending').length
      : 0;
    return {
      total: accounts.length,
      active: accounts.filter(a => a.active).length,
      online,
      pending,
      tickets: SUP.stats(),
      applications: APPLICATIONS.stats()
    };
  }

  async function adminApi(path, options) {
    const res = await fetch(path, Object.assign({
      headers: { 'Content-Type': 'application/json' }
    }, options || {}));
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || '网络请求失败');
    return data;
  }

  function finishAdminLogin(token, admin) {
    try { localStorage.setItem('shunlu.admin.token', token || ''); } catch (e) {}
    state.ok = true;
    state.admin = admin || null;
    state.tab = 'overview';
    sessionStorage.setItem(SESSION, '1');
    render();
    toast('欢迎回来，' + ((admin && admin.name) || '管理员'), 'success');
  }

  async function serverLogin() {
    const email = document.getElementById('admEmail').value.trim();
    const password = document.getElementById('admPassword').value;
    if (!email || !password) { toast('请填写邮箱和密码', 'error'); return; }
    try {
      const r = await adminApi('/api/admin/login', { method: 'POST', body: JSON.stringify({ email, password }) });
      finishAdminLogin(r.token, r.admin);
    } catch (e) {
      toast(e.message + '，可切换离线演示口令', 'error');
    }
  }

  async function serverRegister() {
    const name = document.getElementById('admRegName').value.trim();
    const email = document.getElementById('admRegEmail').value.trim();
    const password = document.getElementById('admRegPwd').value;
    const invite = document.getElementById('admInvite').value.trim();
    if (!name || !email || !password) { toast('请填写姓名、邮箱和密码', 'error'); return; }
    if (password.length < 8) { toast('密码至少 8 位', 'error'); return; }
    try {
      const r = await adminApi('/api/admin/register', { method: 'POST', body: JSON.stringify({ name, email, password, invite }) });
      finishAdminLogin(r.token, r.admin);
    } catch (e) {
      toast(e.message, 'error');
    }
  }

  function loginHTML() {
    const mode = state.loginMode || 'login';
    const tabs = '<div class="adm-login__tabs">' +
      '<button class="' + (mode === 'login' ? 'is-active' : '') + '" data-a-act="admin-login-mode" data-mode="login">管理员登录</button>' +
      '<button class="' + (mode === 'register' ? 'is-active' : '') + '" data-a-act="admin-login-mode" data-mode="register">注册管理员</button>' +
      '<button class="' + (mode === 'pin' ? 'is-active' : '') + '" data-a-act="admin-login-mode" data-mode="pin">离线演示</button>' +
    '</div>';
    let form = '';
    if (mode === 'register') {
      form = '<label class="adm-field"><span>管理员姓名</span><input id="admRegName" maxlength="12" placeholder="例如：校园运营"></label>' +
        '<label class="adm-field"><span>登录邮箱</span><input id="admRegEmail" type="email" maxlength="50" placeholder="admin@example.com"></label>' +
        '<label class="adm-field"><span>登录密码</span><input id="admRegPwd" type="password" maxlength="32" placeholder="至少 8 位"></label>' +
        '<label class="adm-field"><span>管理员邀请码</span><input id="admInvite" maxlength="30" placeholder="向平台获取邀请码"></label>' +
        '<button class="adm-btn" data-a-act="admin-register">注册并进入后台</button>' +
        '<p class="adm-hint">演示邀请码：<b>XMCU-ADMIN-2026</b></p>';
    } else if (mode === 'pin') {
      form = '<label class="adm-field"><span>管理员口令</span><input id="admPin" type="password" placeholder="请输入管理员口令"></label>' +
        '<button class="adm-btn" data-a-act="login">进入后台</button>' +
        '<p class="adm-hint">演示口令：<b>XMCU-2026</b></p>';
    } else {
      form = '<label class="adm-field"><span>管理员邮箱</span><input id="admEmail" type="email" maxlength="50" placeholder="admin@example.com"></label>' +
        '<label class="adm-field"><span>登录密码</span><input id="admPassword" type="password" maxlength="32" placeholder="输入密码"></label>' +
        '<button class="adm-btn" data-a-act="admin-server-login">登录后台</button>' +
        '<p class="adm-hint">需要先运行 <b>node server/server.js</b> 并注册管理员</p>';
    }
    return '<div class="adm-login">' +
      '<div class="adm-login__card">' +
        '<div class="adm-login__brand"><img src="assets/icon.svg" alt=""><div><b>顺路</b><span>ADMIN CONSOLE</span></div></div>' +
        '<h1>代拿员管理后台</h1>' +
        '<p>网络模式下管理员账号保存在服务器；离线演示模式使用本地口令。</p>' +
        tabs + form +
        '<p class="adm-login__foot">学生端与代拿员端连接同一台服务器，共享订单、工单、邮件和账号数据。</p>' +
      '</div>' +
    '</div>';
  }

  function verifyForm(a) {
    return '<div class="adm-verify">' +
      '<div class="adm-verify__head"><b>补录实名与保证金 · ' + esc(a.code) + '</b>' +
        '<button class="adm-sup-close" data-a-act="verify-cancel" aria-label="关闭">×</button></div>' +
      '<div class="adm-verify__grid">' +
        '<label class="adm-field"><span>真实姓名</span><input id="admVerifyName" maxlength="12" value="' + esc(a.realName || '') + '"></label>' +
        '<label class="adm-field"><span>身份证号</span><input id="admVerifyId" maxlength="18" value="' + esc(a.idNumber || '') + '"></label>' +
      '</div>' +
      '<label class="adm-check"><input type="checkbox" id="admVerifyDeposit"' + (a.depositPaid ? ' checked' : '') + '><span>已收取 <b>¥100</b> 入驻保证金</span></label>' +
      '<button class="adm-btn adm-btn--dark adm-btn--sm" data-a-act="verify-save" data-id="' + a.id + '">保存认证信息</button>' +
    '</div>';
  }

  function accountRow(a) {
    const status = a.status || (a.active ? 'active' : 'suspended');
    const statusMap = {
      active: { label: '正常', cls: 'is-on' },
      suspended: { label: '停用', cls: 'is-off' },
      banned: { label: '封禁', cls: 'is-banned' },
      blacklisted: { label: '黑名单', cls: 'is-black' }
    };
    const sm = statusMap[status] || statusMap.suspended;
    const actions = [];
    if (status === 'banned') actions.push('<button class="adm-btn adm-btn--ghost adm-btn--sm" data-a-act="unban" data-id="' + a.id + '">解除封禁</button>');
    else if (status !== 'blacklisted') actions.push('<button class="adm-btn adm-btn--ghost adm-btn--sm" data-a-act="toggle" data-id="' + a.id + '">' + (status === 'active' ? '停用' : '启用') + '</button>');
    if (!a.verified || !a.depositPaid) actions.push('<button class="adm-btn adm-btn--ghost adm-btn--sm" data-a-act="verify" data-id="' + a.id + '">补录实名</button>');
    actions.push('<button class="adm-btn adm-btn--dark adm-btn--sm" data-a-act="copy" data-id="' + a.id + '">复制开通信息</button>');

    return '<div class="adm-account' + (status === 'blacklisted' ? ' is-blacklisted' : '') + '">' +
      '<div class="adm-account__code">' + esc(a.code) + '</div>' +
      '<div class="adm-account__main">' +
        '<div class="adm-account__name">' + esc(a.realName || a.name) +
          '<span class="adm-badge ' + sm.cls + '">' + sm.label + '</span>' +
          '<span class="adm-badge ' + (a.verified ? 'is-verified' : 'is-off') + '">' + (a.verified ? '已实名' : '待实名') + '</span>' +
          (!a.depositPaid ? '<span class="adm-badge is-off">待缴保证金</span>' : '') + '</div>' +
        '<p>' + esc(a.phone) + ' · 身份证 ' + esc(a.idMasked || '未登记') +
          ' · 保证金 <b class="adm-deposit">¥' + Number(a.depositBalance || 0).toFixed(0) + '</b> / ¥100' +
          ' · 评分 ' + Number(a.rating || 5).toFixed(1) + '</p>' +
        (a.banReason ? '<p class="adm-ban-reason">封禁原因：' + esc(a.banReason) + '</p>' : '') +
      '</div>' +
      '<div class="adm-account__actions">' + actions.join('') + '</div>' +
    '</div>';
  }

  function applicationSection() {
    const apps = APPLICATIONS.all();
    const pending = apps.filter(a => a.status === 'pending').length;
    if (state.applicationId && !APPLICATIONS.get(state.applicationId)) state.applicationId = null;
    if (!state.applicationId && apps.length) {
      const next = apps.find(a => a.status === 'pending') || apps[0];
      state.applicationId = next.id;
    }
    const a = state.applicationId ? APPLICATIONS.get(state.applicationId) : null;
    const statusMeta = (s) => APPLICATIONS.STATUS[s] || APPLICATIONS.STATUS.pending;
    const list = apps.length
      ? apps.map(x => {
          const sm = statusMeta(x.status);
          return '<button class="adm-app-row' + (a && a.id === x.id ? ' is-selected' : '') + '" data-a-act="application-open" data-id="' + x.id + '">' +
            '<span class="adm-app-avatar">' + esc((x.name || '?').slice(0, 1)) + '</span>' +
            '<span class="adm-app-row__body"><b>' + esc(x.name) + ' · ' + esc(x.dorm) + '</b>' +
              '<span>' + esc(x.phone) + ' · ' + esc(x.email) + ' · ' + UIrel(x.createdAt) + '</span></span>' +
            '<span class="adm-app-status adm-app-status--' + sm.tone + '">' + sm.label + '</span>' +
            (x.status === 'pending' ? '<i class="adm-sup-unread"></i>' : '') +
          '</button>';
        }).join('')
      : '<p class="adm-tip">还没有代拿员申请。学生端「我的 → 成为代拿员」提交后会出现在这里。</p>';

    let detail = '<div class="adm-sup-empty"><span>📝</span><b>选择一份申请</b><p>查看学生资料、审核原因，通过后自动开通代拿账号并发送邮件。</p></div>';
    if (a) {
      const sm = statusMeta(a.status);
      const account = a.accountId ? A.byId(a.accountId) : null;
      const mails = MAIL.byApplication(a.id);
      const latest = mails[0];
      const loginURL = runnerURL();
      const emailBox = latest
        ? '<div class="adm-email"><div class="adm-email__head"><b>审核结果邮件</b><span>发往 ' + esc(latest.to) + ' · ' + UIrel(latest.at) + '</span></div>' +
            '<div class="adm-email__subject">' + esc(latest.subject) + '</div>' +
            '<pre class="adm-email__body">' + esc(latest.body) + '</pre></div>'
        : '<p class="adm-tip">还没有发送审核邮件。</p>';

      detail = '<div class="adm-app-detail__head">' +
          '<div><span class="adm-sup-eyebrow">APPLICATION · ' + esc(a.id.slice(-6).toUpperCase()) + '</span>' +
            '<h3>' + esc(a.name) + ' 的代拿员申请</h3>' +
            '<p>' + sm.label + ' · ' + UIrel(a.createdAt) + '</p></div>' +
          '<button class="adm-sup-close" data-a-act="application-close" aria-label="关闭">×</button>' +
        '</div>' +
        '<div class="adm-app-fields">' +
          '<div><span>姓名</span><b>' + esc(a.name) + '</b></div>' +
          '<div><span>宿舍</span><b>' + esc(a.dorm) + '</b></div>' +
          '<div><span>手机号</span><b>' + esc(a.phone) + '</b></div>' +
          '<div><span>邮箱</span><b>' + esc(a.email) + '</b></div>' +
          '<div><span>身份证</span><b>' + esc(a.idMasked) + '</b></div>' +
          '<div><span>推荐人</span><b>' + esc(a.referrer || '无') + '</b></div>' +
        '</div>' +
        '<div class="adm-app-reason"><span>申请原因</span><p>' + esc(a.reason) + '</p></div>' +
        (a.status === 'pending'
          ? '<div class="adm-app-review">' +
              '<label class="adm-field"><span>未通过原因（拒绝时填写）</span><input id="admRejectReason" maxlength="80" placeholder="如：资料不完整 / 暂不招收"></label>' +
              '<div class="adm-app-actions">' +
                '<button class="adm-btn adm-btn--ghost adm-btn--sm" data-a-act="application-reject" data-id="' + a.id + '">不通过</button>' +
                '<button class="adm-btn adm-btn--dark adm-btn--sm" data-a-act="application-approve" data-id="' + a.id + '">通过并开通账号</button>' +
              '</div>' +
            '</div>'
          : (account
              ? '<div class="adm-app-account">' +
                  '<div><span>代拿账号</span><b>' + esc(account.code) + ' · ' + esc(account.realName || account.name) + '</b></div>' +
                  '<div><span>登录方式</span><b>姓名 + 手机号 + 密码</b></div>' +
                  '<div><span>保证金</span><b>' + (account.depositPaid ? '已缴 ¥' + fmt(account.depositBalance) : '待缴 ¥100') + '</b></div>' +
                  '<div><span>账号状态</span><b>' + ({ active: '正常', suspended: '停用', banned: '封禁', blacklisted: '黑名单' }[account.status] || '停用') + '</b></div>' +
                '</div>' +
                '<div class="adm-app-actions">' +
                  '<button class="adm-btn adm-btn--ghost adm-btn--sm" data-a-act="application-copy" data-id="' + a.id + '">复制登录信息</button>' +
                  '<button class="adm-btn adm-btn--ghost adm-btn--sm" data-a-act="application-resend" data-id="' + a.id + '">重新发送邮件</button>' +
                '</div>'
              : '<p class="adm-tip">审核已通过，但账号创建失败，请重新审核或手动开通。</p>')) +
        (a.status === 'rejected'
          ? '<div class="adm-app-reject"><b>未通过原因</b><p>' + esc(a.rejectReason || '暂不符合入驻条件') + '</p></div>' +
            '<div class="adm-app-actions"><button class="adm-btn adm-btn--ghost adm-btn--sm" data-a-act="application-resend" data-id="' + a.id + '">重新发送邮件</button></div>'
          : '') +
        '<div class="adm-app-email">' + emailBox + '</div>' +
        (a.status === 'approved' ? '<div class="adm-app-url">代拿端地址：' + esc(loginURL) + '</div>' : '');
    }

    return '<section class="adm-card adm-apps">' +
      '<div class="adm-card__head"><div><h2>代拿员申请</h2>' +
        '<p>审核学生提交的实名入驻申请，通过后自动开通账号并发送邮件</p></div>' +
        '<span>' + pending + ' 待审核 · ' + apps.length + ' 全部</span></div>' +
      '<div class="adm-sup-layout">' +
        '<div class="adm-sup-list">' + list + '</div>' +
        '<div class="adm-sup-detail">' + detail + '</div>' +
      '</div>' +
    '</section>';
  }

  function sendDecisionEmail(app, account) {
    const approved = app.status === 'approved';
    const loginURL = runnerURL();
    const body = approved
      ? '你好，' + app.name + '：\n\n' +
        '你的代拿员申请已通过审核。\n\n' +
        '登录方式：姓名 + 手机号 + 密码\n' +
        '账号名：' + app.name + '\n' +
        '手机号：' + app.phone + '\n' +
        '密码：申请时设置的密码\n\n' +
        '代拿端下载 / 安装地址：\n' + loginURL + '\n\n' +
        '登录后需缴纳 100 元保证金，才能上线接单。\n' +
        '请遵守接单与售后规则，严重违规会被扣除保证金并封禁、拉黑。\n\n' +
        '顺路 · 校园代拿'
      : '你好，' + app.name + '：\n\n' +
        '很抱歉，你的代拿员申请本次未通过。\n\n' +
        '原因：' + (app.rejectReason || '暂不符合入驻条件') + '\n\n' +
        '你可以修改资料后重新提交申请。\n\n' +
        '顺路 · 校园代拿';
    const mail = MAIL.send({
      to: app.email,
      subject: approved ? '【顺路】代拿员申请已通过' : '【顺路】代拿员申请审核结果',
      body,
      applicationId: app.id,
      type: approved ? 'approved' : 'rejected',
      audience: 'student',
      recipientKey: app.phone,
      recipientName: app.name,
      sender: '顺路管理员',
      category: '审核结果'
    });
    if (mail.ok) APPLICATIONS.markEmail(app.id);
    return mail;
  }

  function approveApplication() {
    const a = APPLICATIONS.get(state.applicationId);
    if (!a) { toast('申请不存在', 'error'); return; }
    if (a.status !== 'pending') { toast('该申请已处理', 'error'); return; }
    const r = A.createFromApplication({
      name: a.name, phone: a.phone, idNumber: a.idNumber, password: a.password, email: a.email
    });
    if (!r.ok) { toast(r.error, 'error'); return; }
    APPLICATIONS.approve(a.id, { accountId: r.account.id, reviewer: '管理员' });
    const updated = APPLICATIONS.get(a.id);
    sendDecisionEmail(updated, r.account);
    MAIL.send({
      to: '站内信',
      subject: '【顺路】代拿员账号已开通',
      body: '你好，' + r.account.name + '：\n\n' +
        '你的代拿员账号已开通。\n\n' +
        '登录方式：姓名 + 手机号 + 密码\n' +
        '账号名：' + r.account.name + '\n' +
        '手机号：' + r.account.phone + '\n\n' +
        '下载 / 安装地址：\n' + runnerURL() + '\n\n' +
        '登录后需缴纳 100 元保证金，才能上线接单。\n\n' +
        '顺路 · 校园代拿',
      audience: 'runner',
      recipientKey: r.account.id,
      recipientName: r.account.name,
      sender: '顺路管理员',
      type: 'welcome',
      category: '系统通知'
    });
    state.applicationId = a.id;
    render();
    toast('已通过审核并发送邮件，账号 ' + r.account.code + ' 已开通', 'success');
  }

  function rejectApplication() {
    const a = APPLICATIONS.get(state.applicationId);
    if (!a) { toast('申请不存在', 'error'); return; }
    if (a.status !== 'pending') { toast('该申请已处理', 'error'); return; }
    const reason = (document.getElementById('admRejectReason').value || '').trim() || '暂不符合入驻条件';
    const r = APPLICATIONS.reject(a.id, { reason, reviewer: '管理员' });
    if (!r.ok) { toast(r.error, 'error'); return; }
    sendDecisionEmail(r.application, null);
    state.applicationId = a.id;
    render();
    toast('已标记未通过，并发送邮件通知', 'success');
  }

  function resendApplicationEmail() {
    const a = APPLICATIONS.get(state.applicationId);
    if (!a) return;
    const account = a.accountId ? A.byId(a.accountId) : null;
    const r = sendDecisionEmail(a, account);
    if (!r.ok) { toast(r.error, 'error'); return; }
    render();
    toast('审核邮件已重新发送（演示发件箱）', 'success');
  }


  function aftersalesPanel(t) {
    const orders = studentOrders();
    const selected = orders.find(o => o.id === t.orderId) || orders[0] || null;
    const remaining = selected
      ? money(Number(selected.amounts.total) - Number(selected.refundedTotal || 0))
      : 0;
    const accounts = A.all();
    const preferredRunner = selected && selected.runner ? selected.runner.id : (accounts[0] ? accounts[0].id : '');
    const statusText = (a) => ({ active: '正常', suspended: '停用', banned: '封禁', blacklisted: '黑名单' }[a.status] || '停用');
    const orderOptions = orders.map(o =>
      '<option value="' + o.id + '"' + (selected && o.id === selected.id ? ' selected' : '') + '>' +
        esc(o.no) + ' · ' + esc(o.merchantShort) + ' · ¥' + fmt(o.amounts.total) +
        (o.runner ? ' · ' + esc(o.runner.name) : ' · 未接单') +
      '</option>').join('');
    const runnerOptions = accounts.map(a =>
      '<option value="' + a.id + '"' + (a.id === preferredRunner ? ' selected' : '') + '>' +
        esc(a.code) + ' ' + esc(a.realName || a.name) + ' · 保证金 ¥' + fmt(a.depositBalance) +
        ' · ' + esc(statusText(a)) +
      '</option>').join('');
    const history = (t.afterSales || []).slice().reverse().map(x => {
      const label = { refund: '售后退款', compensation: '保证金补偿', serious: '严重违规处理', redelivery: '补送 / 重做' }[x.type] || '售后操作';
      return '<div class="adm-afs__item"><b>' + label + (x.amount ? ' ¥' + fmt(x.amount) : '') + '</b>' +
        '<span>' + esc(x.reason || '') + (x.orderNo ? ' · ' + esc(x.orderNo) : '') +
          (x.runnerCode ? ' · ' + esc(x.runnerCode) : '') + '</span>' +
        '<em>' + UIrel(x.at) + '</em></div>';
    }).join('');
    const notes = (t.internalNotes || []).map(n =>
      '<div class="adm-afs__note"><span>' + esc(n.text) + '</span><em>' + UIrel(n.at) + '</em></div>').join('');

    return '<div class="adm-afs">' +
      '<div class="adm-afs__head"><h4>售后服务</h4><span>退款 · 补偿 · 补送 · 违规处理</span></div>' +
      (orders.length
        ? '<label class="adm-field"><span>关联订单</span><select id="admAfsOrder">' + orderOptions + '</select></label>' +
          '<div class="adm-afs__grid">' +
            '<label class="adm-field"><span>退款金额（可退 ¥' + fmt(remaining) + '）</span>' +
              '<input id="admRefundAmt" inputmode="decimal" value="' + (remaining > 0 ? remaining : '') + '" placeholder="0.00"></label>' +
            '<label class="adm-field"><span>售后原因</span><input id="admAfsReason" maxlength="60" placeholder="如：餐品洒漏 / 严重超时"></label>' +
          '</div>' +
          '<div class="adm-afs__actions">' +
            '<button class="adm-btn adm-btn--ghost adm-btn--sm" data-a-act="support-refund">退款给客户</button>' +
            '<button class="adm-btn adm-btn--ghost adm-btn--sm" data-a-act="support-redelivery">补送 / 重做</button>' +
          '</div>' +
          '<div class="adm-afs__divider"></div>' +
          '<div class="adm-afs__grid">' +
            '<label class="adm-field"><span>责任代拿员</span><select id="admRunner">' + runnerOptions + '</select></label>' +
            '<label class="adm-field"><span>扣保证金 / 补偿金额</span><input id="admCompAmt" inputmode="decimal" placeholder="如 50"></label>' +
          '</div>' +
          '<label class="adm-check adm-check--danger"><input type="checkbox" id="admSerious">' +
            '<span>严重违规：扣除保证金并补偿客户，同时封禁账号并拉黑</span></label>' +
          '<button class="adm-btn adm-btn--dark adm-btn--sm" data-a-act="support-compensate">从保证金扣款并补偿</button>'
        : '<p class="adm-tip">学生端还没有可关联的订单，暂时无法执行退款或补偿。</p>') +
      '<div class="adm-afs__divider"></div>' +
      '<label class="adm-field"><span>内部备注（仅管理员可见）</span><textarea id="admNote" rows="2" placeholder="记录沟通、判责或后续跟进"></textarea></label>' +
      '<button class="adm-btn adm-btn--ghost adm-btn--sm" data-a-act="support-note">保存内部备注</button>' +
      (history ? '<div class="adm-afs__history"><h4>售后记录</h4>' + history + '</div>' : '') +
      (notes ? '<div class="adm-afs__history"><h4>内部备注</h4>' + notes + '</div>' : '') +
    '</div>';
  }

  function refundCurrentTicket() {
    const t = SUP.get(state.ticketId);
    if (!t) { toast('工单不存在', 'error'); return; }
    const orderId = document.getElementById('admAfsOrder').value;
    const amount = money(document.getElementById('admRefundAmt').value);
    const reason = document.getElementById('admAfsReason').value.trim() || '客服售后调整';
    const st = readStudent();
    const o = st && st.orders ? st.orders.find(x => x.id === orderId) : null;
    if (!o) { toast('请选择要退款的学生订单', 'error'); return; }
    const already = money(o.refundedTotal || 0);
    const remain = money(Number(o.amounts.total) - already);
    if (!amount || amount <= 0) { toast('请输入退款金额', 'error'); return; }
    if (amount > remain) { toast('退款金额不能超过可退金额 ¥' + fmt(remain), 'error'); return; }

    o.refundedTotal = money(already + amount);
    o.refunds = o.refunds || [];
    o.refunds.push({ amount, reason, at: Date.now(), by: '顺路客服', method: o.payMethod === 'balance' ? '余额' : '原路' });
    if (o.payMethod === 'balance') {
      st.wallet = st.wallet || { balance: 0, history: [] };
      st.wallet.balance = money(Number(st.wallet.balance || 0) + amount);
      st.wallet.history = st.wallet.history || [];
      st.wallet.history.unshift({ id: 'w_' + Date.now().toString(36), amount, title: '售后退款 · ' + o.merchantShort, at: Date.now(), type: 'in' });
    }
    notifyStudent(st, '售后退款到账', '订单 ' + o.no + ' 已退款 ¥' + fmt(amount) + '，' +
      (o.payMethod === 'balance' ? '已退回钱包余额' : '已原路退回'), o.id);
    saveStudent(st);

    SUP.addAfterSale(t.id, { type: 'refund', amount, reason, orderId: o.id, orderNo: o.no });
    SUP.reply(t.id, {
      by: 'support', name: '顺路客服',
      text: '已为订单 ' + o.no + ' 处理退款 ¥' + fmt(amount) + '，' +
        (o.payMethod === 'balance' ? '款项已退回你的钱包余额。' : '款项将原路退回。')
    });
    render();
    toast('已退款 ¥' + fmt(amount) + '，学生端会收到通知', 'success');
  }

  function compensateCurrentTicket() {
    const t = SUP.get(state.ticketId);
    if (!t) { toast('工单不存在', 'error'); return; }
    const orderId = document.getElementById('admAfsOrder').value;
    const runnerId = document.getElementById('admRunner').value;
    const amount = money(document.getElementById('admCompAmt').value);
    const reason = document.getElementById('admAfsReason').value.trim() || '售后补偿';
    const serious = document.getElementById('admSerious').checked;
    const st = readStudent();
    const o = st && st.orders ? st.orders.find(x => x.id === orderId) : null;
    const a = A.byId(runnerId);
    if (!o) { toast('请选择要补偿的学生订单', 'error'); return; }
    if (!a) { toast('请选择责任代拿员', 'error'); return; }
    if (a.blacklisted || a.status === 'blacklisted') { toast('该代拿员已在黑名单中', 'error'); return; }
    if (!amount || amount <= 0) { toast('请输入扣除保证金并补偿的金额', 'error'); return; }
    if (amount > Number(a.depositBalance || 0)) { toast('保证金余额不足，最多可扣 ¥' + fmt(a.depositBalance), 'error'); return; }

    const ded = A.deductDeposit(a.id, amount, '售后补偿 · 工单 ' + t.no + ' · ' + reason);
    if (!ded.ok) { toast(ded.error, 'error'); return; }
    if (serious) A.blacklist(a.id, '严重服务违规 · 工单 ' + t.no + ' · ' + reason);

    st.wallet = st.wallet || { balance: 0, history: [] };
    st.wallet.balance = money(Number(st.wallet.balance || 0) + amount);
    st.wallet.history = st.wallet.history || [];
    st.wallet.history.unshift({ id: 'w_' + Date.now().toString(36), amount, title: '售后补偿 · ' + o.merchantShort, at: Date.now(), type: 'in' });
    o.compensations = o.compensations || [];
    o.compensations.push({ amount, reason, at: Date.now(), runnerCode: a.code, serious });
    notifyStudent(st, '售后补偿到账', '订单 ' + o.no + ' 已补偿 ¥' + fmt(amount) + '，已存入你的钱包余额', o.id);
    saveStudent(st);

    SUP.addAfterSale(t.id, {
      type: serious ? 'serious' : 'compensation',
      amount, reason, orderId: o.id, orderNo: o.no,
      runnerId: a.id, runnerCode: a.code, serious
    });
    SUP.reply(t.id, {
      by: 'support', name: '顺路客服',
      text: serious
        ? '经核实，代拿员存在严重服务违规，已扣除保证金 ¥' + fmt(amount) + ' 补偿给你，并对该账号封禁、列入黑名单。'
        : '已从责任代拿员保证金中扣除 ¥' + fmt(amount) + ' 补偿到你的钱包余额。'
    });
    render();
    toast(serious ? '已扣保证金、补偿客户，并封禁拉黑该代拿员' : '已扣保证金并补偿客户', 'success');
  }

  function redeliverCurrentTicket() {
    const t = SUP.get(state.ticketId);
    if (!t) { toast('工单不存在', 'error'); return; }
    const orderId = document.getElementById('admAfsOrder').value;
    const reason = document.getElementById('admAfsReason').value.trim() || '补送 / 重做';
    const st = readStudent();
    const o = st && st.orders ? st.orders.find(x => x.id === orderId) : null;
    if (!o) { toast('请选择要补送的学生订单', 'error'); return; }
    o.redeliveries = o.redeliveries || [];
    o.redeliveries.push({ reason, at: Date.now() });
    notifyStudent(st, '已安排补送 / 重做', '订单 ' + o.no + ' 已安排补送或重做，请留意后续联系', o.id);
    saveStudent(st);
    SUP.addAfterSale(t.id, { type: 'redelivery', reason, orderId: o.id, orderNo: o.no });
    SUP.reply(t.id, { by: 'support', name: '顺路客服', text: '已为你安排补送 / 重做，请留意后续联系。' });
    render();
    toast('已记录补送 / 重做，并通知学生', 'success');
  }

  function saveInternalNote() {
    const text = document.getElementById('admNote').value;
    const r = SUP.addNote(state.ticketId, text);
    if (!r.ok) { toast(r.error, 'error'); return; }
    render();
    toast('内部备注已保存', 'success');
  }

  function supportSection() {
    const tickets = SUP.all();
    const s = SUP.stats();
    if (state.ticketId && !SUP.get(state.ticketId)) state.ticketId = null;
    const t = state.ticketId ? SUP.get(state.ticketId) : null;
    const list = tickets.length
      ? tickets.map(x => {
          const st = SUP.STATUS[x.status] || SUP.STATUS.pending;
          return '<button class="adm-sup-row' + (t && t.id === x.id ? ' is-selected' : '') + '" data-a-act="support-open" data-id="' + x.id + '">' +
            '<span class="adm-sup-type adm-sup-type--' + x.type + '">' + SUP.TYPES[x.type].label + '</span>' +
            '<span class="adm-sup-row__body"><b>' + esc(x.subject) + '</b>' +
              '<span>' + (x.role === 'runner' ? '代拿员' : '学生') + ' · ' + esc(x.userName) + ' · ' + esc(x.no) + ' · ' + UIrel(x.updatedAt) + '</span></span>' +
            '<span class="adm-sup-row__status adm-sup-row__status--' + st.tone + '">' + st.label + '</span>' +
            (x.unreadSupport ? '<i class="adm-sup-unread"></i>' : '') +
          '</button>';
        }).join('')
      : '<p class="adm-tip">还没有客服工单。学生端或代拿员端提交申诉/投诉后会出现在这里。</p>';

    const detail = t ? (() => {
      const st = SUP.STATUS[t.status] || SUP.STATUS.pending;
      const thread = t.replies.map(m =>
        '<div class="adm-sup-msg ' + (m.by === 'support' ? 'is-support' : 'is-user') + '">' +
          '<div class="adm-sup-msg__meta"><b>' + esc(m.name) + '</b><span>' + UIrel(m.at) + '</span></div>' +
          '<div class="adm-sup-msg__bubble">' + esc(m.text) + '</div>' +
        '</div>').join('');
      return '<div class="adm-sup-detail__head">' +
          '<div><span class="adm-sup-eyebrow">' + esc(t.no) + '</span>' +
            '<h3>' + esc(t.subject) + '</h3>' +
            '<p>' + (t.role === 'runner' ? '代拿员' : '学生') + ' · ' + esc(t.userName) +
              ' · ' + esc(t.userPhone) + ' · ' + UIrel(t.createdAt) + '</p></div>' +
          '<button class="adm-sup-close" data-a-act="support-close" aria-label="关闭详情">×</button>' +
        '</div>' +
        '<div class="adm-sup-meta">' +
          '<span>状态 <b class="adm-sup-row__status adm-sup-row__status--' + st.tone + '">' + st.label + '</b></span>' +
          '<span>分类 <b>' + esc(t.category) + '</b></span>' +
          (t.orderNo ? '<span>关联订单 <b>' + esc(t.orderNo) + '</b></span>' : '') +
        '</div>' +
        '<div class="adm-sup-thread">' + thread + '</div>' +
        '<label class="adm-field" style="margin-top:12px"><span>回复用户</span>' +
          '<textarea id="admSupReply" rows="3" placeholder="输入处理说明，发送后用户端会看到回复"></textarea></label>' +
        '<div class="adm-sup-actions">' +
          '<button class="adm-btn adm-btn--ghost adm-btn--sm" data-a-act="support-resolve" data-id="' + t.id + '">标记已解决</button>' +
          '<button class="adm-btn adm-btn--dark adm-btn--sm" data-a-act="support-reply" data-id="' + t.id + '">发送回复</button>' +
        '</div>' +
        aftersalesPanel(t);
    })() : '<div class="adm-sup-empty">' +
        '<span>💬</span><b>选择一条工单</b><p>在左侧查看用户提交的申诉或投诉，并回复处理。</p></div>';

    return '<section class="adm-card adm-support">' +
      '<div class="adm-card__head"><div><h2>客服工单</h2>' +
        '<p>学生端 / 代拿员端的申诉与投诉统一在这里处理</p></div>' +
        '<span>' + s.pending + ' 待处理 · ' + s.total + ' 全部</span></div>' +
      '<div class="adm-sup-stats">' +
        '<span><b>' + s.pending + '</b>待处理</span>' +
        '<span><b>' + s.processing + '</b>处理中</span>' +
        '<span><b>' + s.resolved + '</b>已解决</span>' +
        '<span><b>' + s.unreadSupport + '</b>未读</span>' +
      '</div>' +
      '<div class="adm-sup-layout">' +
        '<div class="adm-sup-list">' + list + '</div>' +
        '<div class="adm-sup-detail">' + detail + '</div>' +
      '</div>' +
    '</section>';
  }

  function mailSection() {
    const st = readStudent();
    const student = st && st.user ? st.user : null;
    const accounts = A.all();
    const options = [];
    options.push('<option value="all-students">全体学生</option>');
    if (student) {
      options.push('<option value="student:' + esc(String(student.phone).replace(/\s/g, '')) + '">当前学生 · ' + esc(student.name) + ' ' + esc(student.phone) + '</option>');
    }
    options.push('<option value="custom-student">指定手机号（学生）</option>');
    options.push('<option value="all-runners">全体代拿员</option>');
    accounts.forEach(a => {
      options.push('<option value="runner:' + esc(a.id) + '">代拿员 · ' + esc(a.code) + ' ' + esc(a.realName || a.name) + '</option>');
    });
    const mails = MAIL.all();
    const typeLabel = (m) => {
      if (m.type === 'approved' || m.type === 'rejected') return '审核结果';
      if (m.type === 'welcome') return '账号通知';
      return m.category || '管理员消息';
    };
    return '<section class="adm-card adm-mail-card">' +
      '<div class="adm-card__head"><div><h2>站内邮件</h2>' +
        '<p>管理员发送的消息会进入学生端或代拿员端的收件箱</p></div>' +
        '<span>' + mails.length + ' 封已发送</span></div>' +
      '<div class="adm-mail-layout">' +
        '<div class="adm-mail-compose">' +
          '<div class="adm-mail-compose__head"><b>写新邮件</b><span>站内信 · 即时送达</span></div>' +
          '<label class="adm-field"><span>收件人</span><select id="admMailTo">' + options.join('') + '</select></label>' +
          '<label class="adm-field"><span>指定学生手机号（仅“指定手机号”时填写）</span>' +
            '<input id="admMailPhone" maxlength="11" inputmode="numeric" placeholder="例如 13800138000"></label>' +
          '<label class="adm-field"><span>邮件标题</span><input id="admMailSubject" maxlength="40" placeholder="例如：关于代拿员账号开通的通知"></label>' +
          '<label class="adm-field"><span>邮件分类</span><select id="admMailCategory">' +
            '<option>系统通知</option><option>账号通知</option><option>审核结果</option><option>活动通知</option><option>其他</option>' +
          '</select></label>' +
          '<label class="adm-field"><span>正文</span><textarea id="admMailBody" rows="5" placeholder="输入要发送给对方的正文"></textarea></label>' +
          '<button class="adm-btn adm-btn--dark" data-a-act="admin-mail-send">发送站内邮件</button>' +
        '</div>' +
        '<div class="adm-mail-sent">' +
          '<div class="adm-mail-compose__head"><b>已发送</b><span>最近 ' + Math.min(mails.length, 30) + ' 封</span></div>' +
          (mails.length ? mails.slice(0, 30).map(m =>
            '<div class="adm-mail-log">' +
              '<div class="adm-mail-log__top"><b>' + esc(m.subject) + '</b><span>' + esc(typeLabel(m)) + '</span></div>' +
              '<div class="adm-mail-log__meta">发给 ' + esc(m.recipientName || (m.recipientKey === '*' ? (m.audience === 'runner' ? '全体代拿员' : '全体学生') : (m.recipientKey || m.to))) +
                ' · ' + UIrel(m.at) + '</div>' +
              '<div class="adm-mail-log__body">' + esc(String(m.body || '').replace(/\n/g, ' ').slice(0, 80)) + '</div>' +
            '</div>').join('')
            : '<p class="adm-tip">还没有发送过站内邮件。</p>') +
        '</div>' +
      '</div>' +
    '</section>';
  }

  function sendAdminMail() {
    const to = document.getElementById('admMailTo').value;
    const subject = document.getElementById('admMailSubject').value.trim();
    const body = document.getElementById('admMailBody').value.trim();
    const category = document.getElementById('admMailCategory').value;
    if (!subject) { toast('请填写邮件标题', 'error'); return; }
    if (!body) { toast('请填写邮件正文', 'error'); return; }

    let audience = 'student';
    let recipientKey = '*';
    let recipientName = '全体学生';
    let toLabel = '全体学生';

    if (to === 'all-students') {
      audience = 'student'; recipientKey = '*'; recipientName = '全体学生';
    } else if (to === 'custom-student') {
      const phone = document.getElementById('admMailPhone').value.replace(/\s/g, '');
      if (!/^1\d{10}$/.test(phone)) { toast('请填写有效的学生手机号', 'error'); return; }
      audience = 'student'; recipientKey = phone; recipientName = '学生 ' + phone; toLabel = recipientName;
    } else if (to === 'all-runners') {
      audience = 'runner'; recipientKey = '*'; recipientName = '全体代拿员';
    } else if (to.startsWith('student:')) {
      audience = 'student'; recipientKey = to.slice(8); recipientName = recipientKey;
      const st = readStudent();
      if (st && st.user && String(st.user.phone).replace(/\s/g, '') === recipientKey) recipientName = st.user.name;
      toLabel = recipientName;
    } else if (to.startsWith('runner:')) {
      const id = to.slice(7);
      const account = A.byId(id);
      if (!account) { toast('代拿员不存在', 'error'); return; }
      audience = 'runner'; recipientKey = account.id; recipientName = account.realName || account.name;
      toLabel = recipientName;
    }

    const r = MAIL.send({
      to: toLabel,
      subject,
      body,
      audience,
      recipientKey,
      recipientName,
      sender: '顺路管理员',
      type: 'admin',
      category
    });
    if (!r.ok) { toast(r.error, 'error'); return; }
    render();
    toast('邮件已发送给 ' + recipientName, 'success');
  }


  function tabHead(eyebrow, title, desc) {
    return '<section class="adm-page-head">' +
      '<div class="adm-eyebrow">' + eyebrow + '</div>' +
      '<h1>' + title + '</h1>' +
      '<p>' + desc + '</p>' +
    '</section>';
  }

  function overviewTab(st) {
    const apps = st.applications;
    const tickets = st.tickets;
    const accounts = A.all();
    return '<section class="adm-intro">' +
        '<div class="adm-eyebrow">OPERATIONS OVERVIEW</div>' +
        '<h1>运营概览</h1>' +
        '<p>代拿员入驻、账号风控、客服售后与站内消息，按业务分到左侧选项卡中。</p>' +
      '</section>' +
      '<section class="adm-stats">' +
        '<div class="adm-stat"><span>代拿员账号</span><b>' + st.total + '</b></div>' +
        '<div class="adm-stat"><span>在线代拿员</span><b>' + st.online + '</b></div>' +
        '<div class="adm-stat"><span>待接订单</span><b>' + st.pending + '</b></div>' +
        '<div class="adm-stat"><span>已发邮件</span><b>' + MAIL.all().length + '</b></div>' +
      '</section>' +
      '<section class="adm-overview">' +
        '<button class="adm-overview__card" data-a-act="admin-tab" data-tab="applications">' +
          '<span class="adm-overview__eyebrow">APPLICATIONS</span>' +
          '<b>' + apps.pending + '</b><span class="adm-overview__label">待审核申请</span>' +
          '<em>去审核 →</em></button>' +
        '<button class="adm-overview__card" data-a-act="admin-tab" data-tab="support">' +
          '<span class="adm-overview__eyebrow">AFTER SALES</span>' +
          '<b>' + tickets.pending + '</b><span class="adm-overview__label">待处理工单</span>' +
          '<em>去处理 →</em></button>' +
        '<button class="adm-overview__card" data-a-act="admin-tab" data-tab="accounts">' +
          '<span class="adm-overview__eyebrow">RUNNERS</span>' +
          '<b>' + st.active + '</b><span class="adm-overview__label">正常账号 / 共 ' + st.total + '</span>' +
          '<em>管理账号 →</em></button>' +
        '<button class="adm-overview__card" data-a-act="admin-tab" data-tab="mail">' +
          '<span class="adm-overview__eyebrow">INBOX</span>' +
          '<b>' + MAIL.all().length + '</b><span class="adm-overview__label">已发送站内邮件</span>' +
          '<em>写邮件 →</em></button>' +
      '</section>' +
      '<section class="adm-card adm-overview__note">' +
        '<div class="adm-card__head"><h2>今日待办</h2><span>按优先级处理</span></div>' +
        '<div class="adm-overview__todo">' +
          '<div><b>' + apps.pending + '</b><span>份申请等待审核</span></div>' +
          '<div><b>' + tickets.pending + '</b><span>个客服工单等待处理</span></div>' +
          '<div><b>' + accounts.filter(a => !a.depositPaid).length + '</b><span>个账号待缴保证金</span></div>' +
          '<div><b>' + accounts.filter(a => a.blacklisted || a.status === 'blacklisted').length + '</b><span>个黑名单账号</span></div>' +
        '</div>' +
      '</section>';
  }

  function accountsTab() {
    const accounts = A.all();
    return tabHead('RUNNER ACCOUNTS', '代拿员账号', '实名信息、保证金余额、封禁与黑名单都在这里管理。') +
      '<section class="adm-grid">' +
        '<div class="adm-card">' +
          '<div class="adm-card__head"><h2>新建代拿员</h2><span>实名入驻 · 保证金可选</span></div>' +
          '<div class="adm-form">' +
            '<label class="adm-field"><span>真实姓名</span><input id="admName" maxlength="12" placeholder="用于实名认证"></label>' +
            '<label class="adm-field"><span>手机号</span><input id="admPhone" inputmode="numeric" maxlength="13" placeholder="用于联系代拿员"></label>' +
            '<label class="adm-field"><span>身份证号</span><input id="admId" maxlength="18" placeholder="18 位身份证号"></label>' +
            '<label class="adm-field"><span>初始密码</span><input id="admPwd" maxlength="20" value="123456"></label>' +
            '<label class="adm-check"><input type="checkbox" id="admDeposit"><span>已代收 <b>¥100</b> 保证金（可选，未收则由代拿员登录后缴纳）</span></label>' +
            '<button class="adm-btn" data-a-act="create">实名认证并开通账号</button>' +
          '</div>' +
          '<p class="adm-tip">实名信息仅用于校内身份核验；保证金冻结，用于售后赔付与违规扣款。开通后凭姓名 + 手机号 + 密码登录。</p>' +
        '</div>' +
        '<div class="adm-card adm-card--dark">' +
          '<div class="adm-card__head"><h2>代拿员专属 App</h2><span>独立接单端</span></div>' +
          '<div class="adm-app">' +
            '<div class="adm-app__mark"><img src="assets/icon.svg" alt=""></div>' +
            '<div><b>顺路 · 代拿员</b><span>runner.html</span></div>' +
          '</div>' +
          '<p class="adm-app__desc">代拿员打开这个入口，用姓名 + 手机号 + 密码登录；登录后需缴纳保证金才能上线接单。</p>' +
          '<div class="adm-app__url">' + esc(runnerURL()) + '</div>' +
          '<button class="adm-btn adm-btn--light" data-a-act="copy-link">复制专属入口</button>' +
        '</div>' +
      '</section>' +
      '<section class="adm-card adm-list">' +
        '<div class="adm-card__head"><h2>代拿员账号</h2><span>' + accounts.length + ' 个账号 · ' +
          accounts.filter(a => a.blacklisted || a.status === 'blacklisted').length + ' 个黑名单</span></div>' +
        (state.verifyId && A.byId(state.verifyId) ? verifyForm(A.byId(state.verifyId)) : '') +
        (accounts.length ? accounts.map(accountRow).join('') : '<p class="adm-tip">还没有账号，先创建一个。</p>') +
      '</section>';
  }

  function dashHTML() {
    const st = stats();
    const accounts = A.all();
    const tabs = [
      { id: 'overview', label: '概览' },
      { id: 'applications', label: '申请审核', badge: st.applications.pending },
      { id: 'accounts', label: '代拿员', badge: 0 },
      { id: 'support', label: '客服工单', badge: st.tickets.pending },
      { id: 'mail', label: '站内邮件', badge: 0 }
    ];
    if (!tabs.some(t => t.id === state.tab)) state.tab = 'overview';

    let content = '';
    if (state.tab === 'applications') {
      content = tabHead('RUNNER APPLICATIONS', '申请审核', '审核学生提交的实名入驻申请，通过后自动开通账号并发送审核邮件。') + applicationSection();
    } else if (state.tab === 'accounts') {
      content = accountsTab();
    } else if (state.tab === 'support') {
      content = tabHead('CUSTOMER CARE', '客服工单', '处理学生与代拿员的申诉、投诉，并执行退款、补偿与违规处置。') + supportSection();
    } else if (state.tab === 'mail') {
      content = tabHead('INBOX', '站内邮件', '向学生或代拿员发送站内信，审核结果也会自动进入对方收件箱。') + mailSection();
    } else {
      content = overviewTab(st);
    }

    return '<div class="adm-shell">' +
      '<header class="adm-top">' +
        '<div class="adm-brand"><img src="assets/icon.svg" alt=""><div><b>顺路</b><span>代拿员管理后台</span></div></div>' +
        '<div class="adm-top__right"><span class="adm-admin">管理员</span><button class="adm-btn adm-btn--ghost adm-btn--sm" data-a-act="logout">退出</button></div>' +
      '</header>' +
      '<nav class="adm-tabs" aria-label="管理后台功能区">' +
        tabs.map(t => '<button class="adm-tab' + (state.tab === t.id ? ' is-active' : '') + '" data-a-act="admin-tab" data-tab="' + t.id + '">' +
          t.label + (t.badge ? '<i>' + t.badge + '</i>' : '') + '</button>').join('') +
      '</nav>' +
      '<main class="adm-main">' + content +
        '<p class="adm-foot">顺路 · 管理员后台 · 账号与工单为演示实现（localStorage）</p>' +
      '</main>' +
    '</div>';
  }

  function render() {
    root.innerHTML = state.ok ? dashHTML() : loginHTML();
    const pin = document.getElementById('admPin');
    if (pin) pin.focus();
  }

  function copy(text) {
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(text).then(() => toast('已复制', 'success')).catch(() => toast('复制失败', 'error'));
      return;
    }
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
      toast('已复制', 'success');
    } catch (e) { toast('复制失败', 'error'); }
  }

  document.addEventListener('click', async (ev) => {
    const el = ev.target.closest('[data-a-act]');
    if (!el) return;
    const act = el.getAttribute('data-a-act');
    try {
      if (act === 'admin-login-mode') {
        state.loginMode = el.dataset.mode || 'login';
        render();
      } else if (act === 'admin-server-login') {
        await serverLogin();
      } else if (act === 'admin-register') {
        await serverRegister();
      } else if (act === 'login') {
        const pin = document.getElementById('admPin').value;
        if (!A.verifyAdmin(pin)) { toast('管理员口令不正确', 'error'); return; }
        state.ok = true;
        state.tab = 'overview';
        sessionStorage.setItem(SESSION, '1');
        render();
        toast('欢迎回来，管理员', 'success');
      } else if (act === 'logout') {
        const token = localStorage.getItem('shunlu.admin.token') || '';
        if (token && window.ShunluNetwork && window.ShunluNetwork.online) {
          fetch('/api/admin/logout', { method: 'POST', headers: { Authorization: 'Bearer ' + token } }).catch(() => {});
        }
        try { localStorage.removeItem('shunlu.admin.token'); } catch (e) {}
        state.ok = false;
        state.admin = null;
        sessionStorage.removeItem(SESSION);
        render();
      } else if (act === 'admin-tab') {
        state.tab = el.dataset.tab || 'overview';
        render();
      } else if (act === 'admin-mail-send') {
        sendAdminMail();
      } else if (act === 'create') {
        const name = document.getElementById('admName').value.trim();
        const phone = document.getElementById('admPhone').value.trim();
        const idNumber = document.getElementById('admId').value.trim();
        const password = document.getElementById('admPwd').value.trim();
        const depositPaid = document.getElementById('admDeposit').checked;
        if (!name) { toast('请填写真实姓名', 'error'); return; }
        if (!phone) { toast('请填写手机号', 'error'); return; }
        if (!idNumber) { toast('请填写身份证号', 'error'); return; }
        const r = A.create({ name, realName: name, phone, idNumber, password, depositPaid });
        if (!r.ok) { toast(r.error, 'error'); return; }
        render();
        toast('已开通 ' + r.account.code + (depositPaid ? '，保证金已记录' : '，代拿员登录后缴纳保证金'), 'success');
      } else if (act === 'toggle') {
        const r = A.toggle(el.dataset.id);
        if (!r.ok) { toast(r.error, 'error'); return; }
        render();
        toast(r.account.active ? '账号已启用' : '账号已停用', 'success');
      } else if (act === 'unban') {
        const r = A.unban(el.dataset.id);
        if (!r.ok) { toast(r.error, 'error'); return; }
        render();
        toast('账号已解除封禁', 'success');
      } else if (act === 'verify') {
        state.verifyId = el.dataset.id;
        render();
      } else if (act === 'verify-cancel') {
        state.verifyId = null;
        render();
      } else if (act === 'verify-save') {
        const realName = document.getElementById('admVerifyName').value.trim();
        const idNumber = document.getElementById('admVerifyId').value.trim();
        const depositPaid = document.getElementById('admVerifyDeposit').checked;
        const r = A.verify(el.dataset.id, { realName, idNumber, depositPaid });
        if (!r.ok) { toast(r.error, 'error'); return; }
        state.verifyId = null;
        render();
        toast('实名与保证金信息已更新', 'success');
      } else if (act === 'copy') {
        const a = A.byId(el.dataset.id);
        if (!a) return;
        copy('顺路 · 代拿员专属端\n姓名：' + (a.realName || a.name) + '\n手机号：' + a.phone +
          '\n密码：' + a.password +
          '\n专属入口：' + runnerURL());
      } else if (act === 'copy-link') {
        copy(runnerURL());
      } else if (act === 'application-open') {
        state.applicationId = el.dataset.id;
        render();
      } else if (act === 'application-close') {
        state.applicationId = null;
        render();
      } else if (act === 'application-approve') {
        approveApplication();
      } else if (act === 'application-reject') {
        rejectApplication();
      } else if (act === 'application-resend') {
        resendApplicationEmail();
      } else if (act === 'application-copy') {
        const app = APPLICATIONS.get(el.dataset.id);
        const account = app && app.accountId ? A.byId(app.accountId) : null;
        if (!app || !account) { toast('账号不存在', 'error'); return; }
        copy('顺路 · 代拿员登录信息\n姓名：' + (account.realName || account.name) +
          '\n手机号：' + account.phone + '\n密码：' + account.password +
          '\n入口：' + runnerURL());
        toast('登录信息已复制', 'success');
      } else if (act === 'support-open') {
        state.ticketId = el.dataset.id;
        SUP.markRead(el.dataset.id, 'support');
        render();
      } else if (act === 'support-close') {
        state.ticketId = null;
        render();
      } else if (act === 'support-reply') {
        const box = document.getElementById('admSupReply');
        const text = box ? box.value : '';
        const r = SUP.reply(el.dataset.id, { by: 'support', name: '顺路客服', text });
        if (!r.ok) { toast(r.error, 'error'); return; }
        render();
        toast('回复已发送，用户端会看到更新', 'success');
      } else if (act === 'support-resolve') {
        const r = SUP.resolve(el.dataset.id, '顺路客服');
        if (!r.ok) { toast(r.error, 'error'); return; }
        render();
        toast('工单已标记为已解决', 'success');
      } else if (act === 'support-refund') {
        refundCurrentTicket();
      } else if (act === 'support-compensate') {
        compensateCurrentTicket();
      } else if (act === 'support-redelivery') {
        redeliverCurrentTicket();
      } else if (act === 'support-note') {
        saveInternalNote();
      }
    } catch (e) {
      console.error(e);
      toast('操作失败，请重试', 'error');
    }
  });

  document.addEventListener('keydown', (ev) => {
    if (ev.key === 'Enter' && document.getElementById('admPin')) {
      const btn = document.querySelector('[data-a-act="login"]');
      if (btn) btn.click();
    }
  });

  function refreshSupport() {
    if (!state.ok) return;
    if (document.getElementById('admSupReply')) return;
    render();
  }
  window.addEventListener('storage', (e) => {
    if (e.key === SUP.KEY) refreshSupport();
  });
  const supportBus = 'BroadcastChannel' in window ? new BroadcastChannel('shunlu-support') : null;
  if (supportBus) supportBus.onmessage = refreshSupport;

  render();
})();
