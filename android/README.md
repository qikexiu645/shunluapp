# 顺路 APK 构建与安装

本项目使用原生 Android WebView 包装同一台网络后端，已经产出两个 APK：

| APK | 包名 | 文件 |
| --- | --- | --- |
| 顺路学生端 | `com.shunlu.student` | `dist/shunlu-student.apk` |
| 顺路代拿员 | `com.shunlu.runner` | `dist/shunlu-runner.apk` |

两者连接同一个 `server/server.js` 后端，共享账号、订单、客服工单、站内邮件和保证金数据。APK 使用调试证书签名，可直接侧载安装。

## 一、先启动网络后端

```powershell
cd shunlu-app
powershell -ExecutionPolicy Bypass -File .\server\start-server.ps1
# 或： node server/server.js
```

终端会输出本机地址和局域网地址，例如：

```text
本机:   http://localhost:3000
局域网: http://192.168.1.23:3000
```

管理员注册邀请码：`XMCU-ADMIN-2026`

## 二、安装 APK

```powershell
adb install -r android\dist\shunlu-student.apk
adb install -r android\dist\shunlu-runner.apk
```

也可以把 APK 发到手机，开启“允许安装未知来源应用”后点击安装。

### 首次打开填写服务器地址

APK 第一次启动会弹出「连接顺路服务器」：

- 真机填写电脑局域网地址：`192.168.1.23:3000`
- Android 模拟器填写：`10.0.2.2:3000`
- 必须保证手机和电脑同一 Wi-Fi，电脑防火墙允许 3000 端口

地址会保存在应用内。填错了可以清除应用数据后重新打开。

> APK 内置的默认地址是 `http://10.0.2.2:3000`，用于模拟器；真机在首次启动弹窗中改成电脑局域网 IP 即可。

## 三、重新构建 APK

### 方式 A：离线手工构建（当前环境可用）

本机 Gradle 下载被网络阻断，所以提供了不依赖 Gradle 的构建脚本，直接使用本机 Android SDK：

```powershell
cd android
node build-apks.js --server=http://10.0.2.2:3000
```

默认使用：

- JDK：`D:\Android Studio\jbr`
- SDK：`C:\Users\M\AppData\Local\Android\Sdk`
- Build-Tools：`36.0.0`
- Platform：`android-37.0`

输出：

```text
dist/shunlu-student.apk
dist/shunlu-runner.apk
```

`--server=` 可以改成局域网地址；APK 首次启动仍可用弹窗覆盖。

### 方式 B：Android Studio / Gradle

如果 Gradle 能正常联网，也可以用 Android Studio 打开 `android` 目录，选择 `studentDebug` / `runnerDebug` 构建。

当前 Android Studio 报错 `Could not install Gradle distribution ... UnknownHostException: services.gradle.org` 是 Gradle 分发下载被网络拦截，不是项目代码错误。可以直接使用上面的 `build-apks.js` 绕过。

## 四、验证与说明

已验证：

- `aapt2 dump badging`：包名、应用名、启动 Activity、权限正确
- `apksigner verify`：APK Signature Scheme v2 / v3 通过
- 学生端 APK 启动页为 `index.html`
- 代拿员端 APK 启动页为 `runner.html`

当前没有连接 Android 真机/模拟器，因此未做安装后的点击回归；安装后如遇到服务器地址填写错误，清除应用数据即可重新输入。

## 五、生产注意事项

- 当前使用 HTTP 局域网地址，Manifest 开启了 `usesCleartextTraffic`；正式上线应改 HTTPS；
- 使用调试签名，适合内测；上架应用商店需要正式签名和隐私政策；
- 后端是 JSON 文件存储，正式上线需数据库、接口鉴权和权限控制；
- WebView 壳不包含原生推送、定位、相机能力，后续如需可再接入。
