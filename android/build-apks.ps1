param(
  [string]$ServerUrl = "http://10.0.2.2:3000",
  [ValidateSet("student", "runner", "all")]
  [string]$Target = "all"
)

$ErrorActionPreference = "Stop"
Set-Location -LiteralPath $PSScriptRoot

if (-not $env:JAVA_HOME) {
  Write-Host "未配置 JAVA_HOME。请安装 JDK 17 并设置 JAVA_HOME。" -ForegroundColor Red
  exit 1
}
if (-not $env:ANDROID_HOME -and -not $env:ANDROID_SDK_ROOT) {
  Write-Host "未配置 ANDROID_HOME。请安装 Android SDK 34 / Build-Tools 34。" -ForegroundColor Red
  exit 1
}
$gradle = Get-Command gradle -ErrorAction SilentlyContinue
if (-not $gradle) {
  Write-Host "未找到 gradle。请使用 Android Studio 打开 android 目录，或安装 Gradle 8.x。" -ForegroundColor Red
  exit 1
}

Write-Host "服务端地址: $ServerUrl" -ForegroundColor Cyan
$env:SHUNLU_SERVER_URL = $ServerUrl

if ($Target -eq "student" -or $Target -eq "all") {
  Write-Host "构建学生端..." -ForegroundColor Yellow
  & $gradle.Source :app:assembleStudentDebug "-PSHUNLU_SERVER_URL=$ServerUrl"
}
if ($Target -eq "runner" -or $Target -eq "all") {
  Write-Host "构建代拿员端..." -ForegroundColor Yellow
  & $gradle.Source :app:assembleRunnerDebug "-PSHUNLU_SERVER_URL=$ServerUrl"
}

Write-Host ""
Write-Host "构建完成，APK 位于:" -ForegroundColor Green
Write-Host "  app/build/outputs/apk/student/debug/app-student-debug.apk"
Write-Host "  app/build/outputs/apk/runner/debug/app-runner-debug.apk"
