param([int]$Port = 5173)

Set-Location -LiteralPath $PSScriptRoot
Write-Host ""
Write-Host "  顺路 · 校园代拿（双端）" -ForegroundColor Yellow
Write-Host "  学生端：   http://localhost:$Port/index.html" -ForegroundColor Cyan
Write-Host "  代拿员端： http://localhost:$Port/runner.html" -ForegroundColor Green
Write-Host "  管理员：   http://localhost:$Port/admin.html" -ForegroundColor DarkYellow
Write-Host "  按 Ctrl+C 停止" -ForegroundColor DarkGray
Write-Host ""

python -m http.server $Port
