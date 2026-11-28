param([int]$Port = 3000)

Set-Location -LiteralPath (Split-Path -Parent $PSScriptRoot)
$env:PORT = $Port
Write-Host ""
Write-Host "  顺路 · 网络后端" -ForegroundColor Yellow
Write-Host "  学生端: http://localhost:$Port/student" -ForegroundColor Cyan
Write-Host "  代拿端: http://localhost:$Port/runner" -ForegroundColor Green
Write-Host "  管理员: http://localhost:$Port/admin" -ForegroundColor DarkYellow
Write-Host "  管理员邀请码: XMCU-ADMIN-2026" -ForegroundColor DarkGray
Write-Host "  按 Ctrl+C 停止" -ForegroundColor DarkGray
Write-Host ""
node server/server.js
