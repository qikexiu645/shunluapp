/* 手工 APK 构建：绕过 Gradle/联网，直接使用 Android SDK build-tools */
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

const root = __dirname;
const sdk = process.env.ANDROID_HOME || process.env.ANDROID_SDK_ROOT || 'C:\\Users\\M\\AppData\\Local\\Android\\Sdk';
const bt = path.join(sdk, 'build-tools', '36.0.0');
const androidJar = path.join(sdk, 'platforms', 'android-37.0', 'android.jar');
const jdk = fs.existsSync('D:\\Android Studio\\jbr\\bin\\javac.exe') ? 'D:\\Android Studio\\jbr' : process.env.JAVA_HOME;
if (!jdk) throw new Error('JDK not found');
const work = path.join(root, '.manual-build');
const dist = path.join(root, 'dist');
fs.mkdirSync(work, { recursive: true });
fs.mkdirSync(dist, { recursive: true });
const keystore = path.join(work, 'debug.keystore');
const env = { ...process.env, JAVA_HOME: jdk, PATH: `${path.join(jdk, 'bin')};${bt};${process.env.PATH || ''}` };

function run(exe, args, cwd, label) {
  const r = spawnSync(exe, args, { cwd: cwd || root, env, stdio: 'inherit', windowsHide: true });
  if (r.error) throw r.error;
  if (r.status !== 0) throw new Error(`${label || exe} failed: ${r.status}`);
}
function runBat(bat, args, cwd, label) {
  run('cmd.exe', ['/c', bat, ...args], cwd, label);
}
function write(file, text) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, text, 'utf8');
}
function build(flavor, packageId, appName, startPage, serverUrl) {
  console.log(`\n=== ${appName} (${packageId}) ===`);
  const tmp = path.join(work, flavor);
  fs.rmSync(tmp, { recursive: true, force: true });
  for (const d of ['res/values', 'res/drawable', 'gen', 'classes', 'dex']) fs.mkdirSync(path.join(tmp, d), { recursive: true });
  fs.copyFileSync(path.join(root, 'app/src/main/res/drawable/ic_launcher.xml'), path.join(tmp, 'res/drawable/ic_launcher.xml'));
  fs.copyFileSync(path.join(root, 'app/src/main/res/values/styles.xml'), path.join(tmp, 'res/values/styles.xml'));
  write(path.join(tmp, 'res/values/strings.xml'), `<resources><string name="app_name">${appName}</string></resources>`);
  write(path.join(tmp, 'AndroidManifest.xml'), `<manifest xmlns:android="http://schemas.android.com/apk/res/android" package="${packageId}">
  <uses-permission android:name="android.permission.INTERNET" />
  <uses-permission android:name="android.permission.ACCESS_NETWORK_STATE" />
  <application android:allowBackup="true" android:icon="@drawable/ic_launcher" android:label="@string/app_name" android:supportsRtl="true" android:usesCleartextTraffic="true" android:theme="@style/AppTheme">
    <activity android:name="com.shunlu.app.MainActivity" android:configChanges="orientation|screenSize|keyboardHidden|screenLayout" android:exported="true" android:windowSoftInputMode="adjustResize">
      <intent-filter><action android:name="android.intent.action.MAIN" /><category android:name="android.intent.category.LAUNCHER" /></intent-filter>
    </activity>
  </application>
</manifest>`);
  write(path.join(tmp, 'AppConfig.java'), `package com.shunlu.app;
public final class AppConfig {
  public static final String SERVER_URL = "${serverUrl}";
  public static final String START_PAGE = "${startPage}";
  private AppConfig() {}
}`);

  const aapt2 = path.join(bt, 'aapt2.exe');
  run(aapt2, ['compile', '--dir', path.join(tmp, 'res'), '-o', path.join(tmp, 'compiled.zip')], tmp, 'aapt2 compile');
  run(aapt2, ['link', '-o', path.join(tmp, 'unsigned.apk'), '-I', androidJar,
    '--manifest', path.join(tmp, 'AndroidManifest.xml'), '--java', path.join(tmp, 'gen'),
    '--min-sdk-version', '24', '--target-sdk-version', '37',
    '--version-code', '1', '--version-name', '3.0.0', path.join(tmp, 'compiled.zip')], tmp, 'aapt2 link');

  const javac = path.join(jdk, 'bin', 'javac.exe');
  run(javac, ['--release', '8', '-classpath', androidJar, '-d', path.join(tmp, 'classes'),
    path.join(tmp, 'AppConfig.java'), path.join(root, 'app/src/main/java/com/shunlu/app/MainActivity.java')], tmp, 'javac');
  const jar = path.join(jdk, 'bin', 'jar.exe');
  run(jar, ['cf', path.join(tmp, 'classes.jar'), '-C', path.join(tmp, 'classes'), '.'], tmp, 'jar classes');
  runBat(path.join(bt, 'd8.bat'), ['--lib', androidJar, '--min-api', '24', '--output', path.join(tmp, 'dex'), path.join(tmp, 'classes.jar')], bt, 'd8');
  run(jar, ['uf', path.join(tmp, 'unsigned.apk'), '-C', path.join(tmp, 'dex'), 'classes.dex'], tmp, 'jar dex');
  run(path.join(bt, 'zipalign.exe'), ['-f', '4', path.join(tmp, 'unsigned.apk'), path.join(tmp, 'aligned.apk')], tmp, 'zipalign');

  if (!fs.existsSync(keystore)) {
    run(path.join(jdk, 'bin', 'keytool.exe'), ['-genkeypair', '-keystore', keystore, '-alias', 'androiddebugkey',
      '-storepass', 'android', '-keypass', 'android', '-keyalg', 'RSA', '-keysize', '2048', '-validity', '10000',
      '-dname', 'CN=Android Debug,O=Android,C=US'], work, 'keytool');
  }
  const out = path.join(dist, `shunlu-${flavor}.apk`);
  runBat(path.join(bt, 'apksigner.bat'), ['sign', '--ks', keystore, '--ks-pass', 'pass:android', '--key-pass', 'pass:android',
    '--out', out, path.join(tmp, 'aligned.apk')], bt, 'apksigner');
  console.log(`-> ${out}`);
}

const serverArg = process.argv.find(x => x.startsWith('--server='));
const targetArg = process.argv.find(x => x.startsWith('--target='));
const serverUrl = serverArg ? serverArg.split('=').slice(1).join('=') : 'http://10.0.2.2:3000';
const target = targetArg ? targetArg.split('=')[1] : 'all';
if (target === 'all' || target === 'student') build('student', 'com.shunlu.student', '顺路学生端', 'index.html', serverUrl);
if (target === 'all' || target === 'runner') build('runner', 'com.shunlu.runner', '顺路代拿员', 'runner.html', serverUrl);
console.log('\nDone. APKs in', dist);
