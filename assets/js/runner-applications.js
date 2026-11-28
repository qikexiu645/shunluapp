/* =========================================================
   顺路 · 代拿员申请与审核邮件
   - 学生提交实名/宿舍/联系方式/推荐人/原因
   - 管理员审核，结果写入邮件发件箱
   - 通过后自动开通账号（姓名 + 手机号 + 密码）
   ========================================================= */
(function () {
  'use strict';

  const APP_KEY = 'shunlu.applications.v1';
  const MAIL_KEY = 'shunlu.mail.v1';
  const bus = 'BroadcastChannel' in window ? new BroadcastChannel('shunlu-applications') : null;
  const uid = p => p + Date.now().toString(36).slice(-5) + Math.random().toString(36).slice(2, 6);
  const now = () => Date.now();

  const ID_RE = /^\d{17}[\dXx]$/;
  const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  function maskId(id) {
    const s = String(id || '');
    if (s.length < 8) return s;
    return s.slice(0, 4) + '**********' + s.slice(-4);
  }

  function readApps() {
    let db = null;
    try { db = JSON.parse(localStorage.getItem(APP_KEY) || 'null'); } catch (e) { db = null; }
    if (!db || db.v !== 1 || !Array.isArray(db.applications)) db = { v: 1, applications: [] };
    return db;
  }

  function writeApps(db) {
    try { localStorage.setItem(APP_KEY, JSON.stringify(db)); } catch (e) {}
    if (bus) bus.postMessage({ type: 'applications-changed', at: now() });
  }

  function readMail() {
    let db = null;
    try { db = JSON.parse(localStorage.getItem(MAIL_KEY) || 'null'); } catch (e) { db = null; }
    if (!db || db.v !== 1 || !Array.isArray(db.mail)) db = { v: 1, mail: [] };
    return db;
  }

  function writeMail(db) {
    try { localStorage.setItem(MAIL_KEY, JSON.stringify(db)); } catch (e) {}
    if (bus) bus.postMessage({ type: 'mail-sent', at: now() });
  }

  const Mail = {
    KEY: MAIL_KEY,

    send({ to, subject, body, applicationId, type, audience, recipientKey, recipientName, sender, category, read }) {
      if (!subject || !body) return { ok: false, error: '请填写邮件标题和正文' };
      if (!audience || !recipientKey) return { ok: false, error: '请选择收件人' };
      const db = readMail();
      const mail = {
        id: uid('m_'),
        to: to || '站内信',
        subject: String(subject),
        body: String(body),
        applicationId: applicationId || null,
        type: type || 'message',
        audience,
        recipientKey: String(recipientKey),
        recipientName: String(recipientName || ''),
        sender: String(sender || '顺路管理员'),
        category: String(category || (type === 'approved' || type === 'rejected' ? '审核结果' : '管理员消息')),
        read: !!read,
        readAt: null,
        at: now(),
        status: 'sent'
      };
      db.mail.unshift(mail);
      db.mail = db.mail.slice(0, 200);
      writeMail(db);
      return { ok: true, mail };
    },

    all() {
      return readMail().mail.slice().sort((a, b) => b.at - a.at);
    },

    forStudent(phone) {
      const p = String(phone || '').replace(/\s/g, '');
      return this.all().filter(m => m.audience === 'student' &&
        (m.recipientKey === p || m.recipientKey === '*'));
    },

    forRunner(accountId) {
      return this.all().filter(m => m.audience === 'runner' &&
        (m.recipientKey === accountId || m.recipientKey === '*'));
    },

    unreadFor(role, key) {
      const list = role === 'runner' ? this.forRunner(key) : this.forStudent(key);
      return list.filter(m => !m.read).length;
    },

    markRead(id, role) {
      const db = readMail();
      const m = db.mail.find(x => x.id === id);
      if (!m) return;
      if (!m.audience) {
        m.audience = role === 'runner' ? 'runner' : 'student';
      }
      if (!m.read) {
        m.read = true;
        m.readAt = now();
        writeMail(db);
      }
    },

    byApplication(id) {
      return this.all().filter(m => m.applicationId === id);
    }
  };

  const Applications = {
    KEY: APP_KEY,
    STATUS: {
      pending: { label: '待审核', tone: 'pending' },
      approved: { label: '已通过', tone: 'approved' },
      rejected: { label: '未通过', tone: 'rejected' }
    },

    all() {
      return readApps().applications.slice().sort((a, b) => b.createdAt - a.createdAt);
    },

    get(id) {
      return readApps().applications.find(a => a.id === id) || null;
    },

    forStudent(phone) {
      const p = String(phone || '').replace(/\s/g, '');
      return this.all().filter(a => String(a.phone).replace(/\s/g, '') === p)[0] || null;
    },

    submit({ name, dorm, phone, email, idNumber, referrer, reason, password }) {
      const n = String(name || '').trim();
      const d = String(dorm || '').trim();
      const p = String(phone || '').replace(/\s/g, '');
      const em = String(email || '').trim();
      const id = String(idNumber || '').trim().toUpperCase();
      const rs = String(reason || '').trim();
      const pwd = String(password || '');

      if (!n) return { ok: false, error: '请填写姓名' };
      if (!d) return { ok: false, error: '请填写宿舍楼栋' };
      if (!/^1\d{10}$/.test(p)) return { ok: false, error: '请填写 11 位手机号' };
      if (!EMAIL_RE.test(em)) return { ok: false, error: '请填写有效邮箱，用于接收审核结果' };
      if (!ID_RE.test(id)) return { ok: false, error: '请填写有效的 18 位身份证号' };
      if (rs.length < 10) return { ok: false, error: '申请原因至少填写 10 个字' };
      if (pwd.length < 6) return { ok: false, error: '登录密码至少 6 位' };

      const db = readApps();
      const exists = db.applications.find(a =>
        String(a.phone).replace(/\s/g, '') === p && (a.status === 'pending' || a.status === 'approved'));
      if (exists) {
        return { ok: false, error: exists.status === 'approved' ? '该手机号已通过审核，可直接登录代拿端' : '该手机号已有待审核申请' };
      }

      const app = {
        id: uid('ap_'),
        name: n,
        dorm: d,
        phone: p,
        email: em,
        idNumber: id,
        idMasked: maskId(id),
        referrer: String(referrer || '').trim(),
        reason: rs,
        password: pwd,
        status: 'pending',
        createdAt: now(),
        updatedAt: now(),
        reviewer: '',
        reviewedAt: null,
        rejectReason: '',
        accountId: null,
        emailSent: false,
        emailAt: null
      };
      db.applications.unshift(app);
      writeApps(db);
      return { ok: true, application: app };
    },

    approve(id, { accountId, reviewer }) {
      const db = readApps();
      const a = db.applications.find(x => x.id === id);
      if (!a) return { ok: false, error: '申请不存在' };
      if (a.status !== 'pending') return { ok: false, error: '该申请已处理' };
      a.status = 'approved';
      a.accountId = accountId || null;
      a.reviewer = reviewer || '管理员';
      a.reviewedAt = now();
      a.updatedAt = now();
      a.emailSent = false;
      a.rejectReason = '';
      writeApps(db);
      return { ok: true, application: a };
    },

    reject(id, { reason, reviewer }) {
      const db = readApps();
      const a = db.applications.find(x => x.id === id);
      if (!a) return { ok: false, error: '申请不存在' };
      if (a.status !== 'pending') return { ok: false, error: '该申请已处理' };
      a.status = 'rejected';
      a.reviewer = reviewer || '管理员';
      a.reviewedAt = now();
      a.updatedAt = now();
      a.rejectReason = String(reason || '暂不符合入驻条件').trim();
      a.emailSent = false;
      writeApps(db);
      return { ok: true, application: a };
    },

    markEmail(id) {
      const db = readApps();
      const a = db.applications.find(x => x.id === id);
      if (!a) return;
      a.emailSent = true;
      a.emailAt = now();
      a.updatedAt = now();
      writeApps(db);
    },

    stats() {
      const all = this.all();
      return {
        total: all.length,
        pending: all.filter(a => a.status === 'pending').length,
        approved: all.filter(a => a.status === 'approved').length,
        rejected: all.filter(a => a.status === 'rejected').length
      };
    }
  };

  window.ShunluApplications = Applications;
  window.ShunluMail = Mail;
})();
