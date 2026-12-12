<#
.SYNOPSIS
  GĐ4.1: Script chạy hồi quy tự động ban đêm (Nightly 20:00) cho beelogistics-e2e.
.DESCRIPTION
  1. Cập nhật code (git pull) và đồng bộ thư viện (npm ci).
  2. Kiểm tra sức khỏe môi trường TEST (BaseURL). Nếu TEST 502/503/524 hoặc sập:
     ghi trạng thái "ENVIRONMENT_ERROR" vào results.json thay vì báo Fail giả.
  3. Đăng nhập làm mới storageState cho các vai trò (ops, sales, test1).
  4. Chạy hồi quy @regression|@smoke (retry=1 theo chế độ NIGHTLY=1).
  5. Quét Sổ dữ liệu (npm run ledger:scan) và dựng Dashboard HTML (npm run dashboard:build).

.EXAMPLE
  # Chạy thủ công:
  pwsh -File scripts/run-nightly.ps1 -Env test

  # Đặt lịch Windows Task Scheduler 20:00 mỗi ngày:
  # Program/script: powershell.exe
  # Arguments: -NoProfile -ExecutionPolicy Bypass -File "D:\Core Logistics\Test\beelogistics-e2e\scripts\run-nightly.ps1"
#>
param(
  [string]$Env = "test",
  [string]$Grep = "@regression|@smoke",
  [switch]$SkipGitPull,
  [switch]$SkipNpmCi
)

$ErrorActionPreference = "Stop"
$RepoRoot = Resolve-Path (Join-Path $PSScriptRoot "..")
# Từ 12/12: mã lõi ở core/, dữ liệu FMS ở projects/fms (file 09). git pull/npm ci chạy ở gốc repo, phần chạy test chạy trong thư mục project.
$ProjDir = Join-Path $RepoRoot "projects/fms"
Set-Location $RepoRoot

$env:TEST_ENV = $Env
$env:NIGHTLY = "1"
$RunId = "nightly-" + (Get-Date -Format "yyyyMMdd-HHmmss")
$env:RUN_ID = $RunId

Write-Host "=== [$RunId] Starting Nightly Run (ENV=$Env) ==="

if (-not $SkipGitPull) {
  Write-Host "[1/6] git pull --ff-only"
  git pull --ff-only
}

if (-not $SkipNpmCi) {
  Write-Host "[2/6] npm ci"
  npm ci
}
# Chuyển file cục bộ kiểu cũ (config/.env.*, .auth, .runner, results) vào projects/fms nếu còn
npx tsx core/tools/migrate-layout.ts --to fms
Set-Location $ProjDir

# Đọc BASE_URL từ config/.env.<Env>
$EnvFile = Join-Path $ProjDir "config/.env.$Env"
$BaseUrl = "https://oxenone-admin.alfinac.com"
if (Test-Path $EnvFile) {
  foreach ($line in Get-Content $EnvFile) {
    if ($line -match '^\s*BASE_URL\s*=\s*(.+)\s*$') {
      $BaseUrl = $Matches[1].Trim().Trim('"').Trim("'")
    }
  }
}

Write-Host "[3/6] Health-check TEST ($BaseUrl)"
$HealthOk = $false
$HealthErr = ""
try {
  $resp = Invoke-WebRequest -Uri $BaseUrl -TimeoutSec 25 -UseBasicParsing
  if ($resp.StatusCode -ge 200 -and $resp.StatusCode -lt 500) {
    $HealthOk = $true
  } else {
    $HealthErr = "HTTP $($resp.StatusCode) tại $BaseUrl"
  }
} catch {
  $HealthErr = $_.Exception.Message
}

if (-not $HealthOk) {
  Write-Warning "Môi trường TEST lỗi ($HealthErr). Ghi ENVIRONMENT_ERROR, không chạy test Fail giả."
  $RunDir = Join-Path $ProjDir "results/$RunId"
  New-Item -ItemType Directory -Force -Path $RunDir | Out-Null
  $ErrJson = @{
    runId = $RunId
    build = $(if ($env:APP_BUILD) { $env:APP_BUILD } else { "unknown" })
    environment = $Env.ToLower()
    environmentStatus = "ENVIRONMENT_ERROR"
    environmentError = "Môi trường lỗi: $HealthErr"
    generatedAt = (Get-Date).ToString("o")
    summary = @{ total = 0; passed = 0; failed = 0; skipped = 0; flaky = 0; durationMs = 0 }
    tests = @()
  } | ConvertTo-Json -Depth 6
  $ErrJson | Out-File -Encoding utf8 (Join-Path $RunDir "results.json")
  $ErrJson | Out-File -Encoding utf8 (Join-Path $ProjDir "results/latest-results.json")
  npm run dashboard:build
  exit 0
}

Write-Host "[4/6] Refresh saved auth sessions"
npm run setup:auth
npm run setup:auth:sales
npm run setup:auth:test1

Write-Host "[5/6] Run Playwright ($Grep)"
npx playwright test --grep "$Grep" --project=chromium --no-deps
$TestExit = $LASTEXITCODE

Write-Host "[6/6] Build Data Ledger & Nightly Dashboard"
npm run ledger:scan
npm run dashboard:build

Write-Host "=== [$RunId] Finished (Playwright exit=$TestExit) ==="
exit $TestExit
