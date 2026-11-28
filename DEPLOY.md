# 部署到 GitHub 与公网

## 结论

**GitHub 可以托管源码和 APK，但 GitHub Pages 不能代替这个项目的公网后端。**

原因：

- 这个项目的管理员注册/登录、订单、客服工单、站内邮件、保证金都依赖 `server/server.js`；
- GitHub Pages 只能运行静态 HTML/CSS/JS，不能运行 Node；
- 浏览器 `localStorage` 是每台设备独立的，GitHub Pages 上学生端、代拿员端、管理端无法共享数据；
- 管理员的密码哈希、token、JSON 数据也需要一个持续运行且可写的服务端。

所以：

- **只公开源码 / 发布 APK**：GitHub 完全够用；
- **要三端公网同步**：需要把 Node 后端部署到 Render、Railway、Fly.io 等支持常驻 Node 的平台，GitHub 只作为代码仓库。

---

## 一、把项目放到 GitHub

在项目根目录执行：

```powershell
cd shunlu-app

git init
git add .
git commit -m "feat: 顺路校园代拿三端系统 v3.0.0"
git branch -M main
git remote add origin https://github.com/<你的用户名>/<仓库名>.git
git push -u origin main
```

`.gitignore` 已排除：

- `server/data/*.json`：管理员密码哈希、订单/学生数据
- `android/.gradle`、`.idea`、`local.properties`
- 临时构建目录

不要把这些数据提交到公开仓库。

### 发布 APK

GitHub 仓库页面 → Releases → Draft a new release：

- Tag：`v3.0.0`
- 上传：
  - `android/dist/shunlu-student.apk`
  - `android/dist/shunlu-runner.apk`
- 发布后得到公开下载链接

APK 不一定要提交进仓库，放 Releases 更合适。

---

## 二、部署 Node 后端

以下任选一个。它们都支持 Dockerfile。

### 方案 A：Render（推荐，步骤最少）

1. GitHub 推送完成后，在 Render 新建 **Web Service**；
2. 连接这个 GitHub 仓库；
3. Render 会自动识别 `Dockerfile` 或 `render.yaml`；
4. 设置环境变量：
   - `ADMIN_INVITE`：管理员注册邀请码，不要用默认值
5. 添加 Persistent Disk：
   - Mount Path：`/app/server/data`
   - Size：1 GB
6. 部署完成后得到：

```text
https://<service-name>.onrender.com
```

`render.yaml` 已使用 `starter` 计划和 1GB 磁盘；免费实例没有持久磁盘，重启后管理员/订单数据会丢失。

如果只是临时演示，可以把 `render.yaml` 里的 `plan` 改成 `free` 并删除 `disk`，但要接受数据重置。

### 方案 B：Railway

1. 新建 Project → Deploy from GitHub repo；
2. Railway 读取 `railway.json` 和 `Dockerfile`；
3. 添加 Volume：
   - Mount Path：`/app/server/data`
4. 设置环境变量 `ADMIN_INVITE`；
5. 生成公网域名。

### 方案 C：Fly.io

```powershell
fly launch
fly volumes create shunlu_data --size 1
fly secrets set ADMIN_INVITE=你的邀请码
fly deploy
```

`fly.toml` 已配置 3000 端口和 `/app/server/data` 挂载点。

修改 `fly.toml` 里的 `app` 名称，避免和已有应用冲突。

---

## 三、部署后配置三端

假设公网地址是：

```text
https://shunlu.onrender.com
```

浏览器打开：

```text
https://shunlu.onrender.com/admin
```

管理员注册邀请码使用部署时设置的 `ADMIN_INVITE`。

APK 首次启动弹窗填写：

```text
https://shunlu.onrender.com
```

不需要重新打包 APK，服务器地址会在首次启动时保存。

学生端：

```text
https://shunlu.onrender.com/student
```

代拿员端：

```text
https://shunlu.onrender.com/runner
```

---

## 四、GitHub Pages 能做什么

可以用 GitHub Pages 放：

- 项目介绍页
- APK 下载页
- 截图和 README

但不能放：

- 管理员注册/登录后端
- 共享订单
- 客服工单
- 站内邮件
- 保证金数据

如果只把 `index.html` / `runner.html` / `admin.html` 放 GitHub Pages，三端只会读写各自浏览器的 `localStorage`，无法互相通信。

---

## 五、公开部署前必须注意

当前 `server/server.js` 是演示后端：

- `/api/state` 没有细粒度鉴权，知道地址的人可以读写共享数据；
- 数据存在 JSON 文件，不适合高并发；
- 管理端注册邀请码是固定环境变量；
- HTTP 局域网模式在公网应改为 HTTPS（Render/Railway/Fly 默认提供 HTTPS）；
- APK 目前是调试签名。

如果要做真实校园生产环境，建议：

1. 把 JSON 换 PostgreSQL / MySQL；
2. `/api/state` 改成按资源鉴权的 API；
3. 学生、代拿员、管理员分角色 token；
4. 管理员注册改为邀请审批 / 学校账号登录；
5. APK 使用正式签名并上架/企业分发；
6. 增加隐私政策、实名信息加密和日志审计。

公共演示可以先用 Render/Railway，但不要把真实学生手机号、身份证号、地址放进公开演示库。
