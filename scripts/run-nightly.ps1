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
  # Chạy thủ công (mặc định project fms; project khác: -Project <tên trong projects/>):
  pwsh -File scripts/run-nightly.ps1 -Env test
  pwsh -File scripts/run-nightly.ps1 -Project demo -Env test

  # Đặt lịch Windows Task Scheduler 20:00 mỗi ngày:
  # Program/script: powershell.exe
  # Arguments: -NoProfile -ExecutionPolicy Bypass -File "D:\beelogistics-e2e\scripts\run-nightly.ps1" -Project fms
#>
param(
  [string]$Project = "fms",
  [string]$Env = "test",
  [string]$Grep = "@regression|@smoke",
  [switch]$SkipGitPull,
  [switch]$SkipNpmCi
)

$ErrorActionPreference = "Stop"
$RepoRoot = Resolve-Path (Join-Path $PSScriptRoot "..")
# Từ 12/12: mã lõi ở core/, dữ liệu từng project ở projects/<tên> (file 09). git pull/npm ci chạy ở gốc repo, phần chạy test chạy trong thư mục project.
$ProjDir = Join-Path $RepoRoot "projects/$Project"
if (-not (Test-Path (Join-Path $ProjDir "project.json"))) {
  Write-Error "Không có projects/$Project/project.json"
  exit 2
}
$Bin = Join-Path $RepoRoot "node_modules/.bin"
$Tsx = Join-Path $Bin "tsx"
$Pw = Join-Path $Bin "playwright"
# Đọc package.json của project để biết project có script đăng nhập/sổ dữ liệu riêng không (FMS có, project chỉ cấu hình thì không)
$ProjScripts = @{}
$ProjPkg = Join-Path $ProjDir "package.json"
if (Test-Path $ProjPkg) {
  $pkg = Get-Content $ProjPkg -Raw | ConvertFrom-Json
  if ($pkg.scripts) { $pkg.scripts.PSObject.Properties | ForEach-Object { $ProjScripts[$_.Name] = $_.Value } }
}
Set-Location $RepoRoot

$env:TEST_ENV = $Env
$env:NIGHTLY = "1"
$RunId = "nightly-" + (Get-Date -Format "yyyyMMdd-HHmmss")
$env:RUN_ID = $RunId

Write-Host "=== [$RunId] Starting Nightly Run (PROJECT=$Project, ENV=$Env) ==="

if (-not $SkipGitPull) {
  Write-Host "[1/6] git pull --ff-only"
  git pull --ff-only
}

if (-not $SkipNpmCi) {
  Write-Host "[2/6] npm ci"
  npm ci
  if ($LASTEXITCODE -ne 0 -or -not (Test-Path (Join-Path $RepoRoot "node_modules/@qa/core/package.json"))) {
    Write-Error "npm ci lỗi hoặc thư viện chưa đủ (Workbench còn mở giữ file?). Dừng, không chạy test."
    exit 2
  }
}
# Chuyển file cục bộ kiểu cũ (config/.env.*, .auth, .runner, results) vào projects/<tên> nếu còn; có sao lưu, không ghi đè
& $Tsx core/tools/migrate-layout.ts --to $Project --backup-auto
if ($LASTEXITCODE -ne 0) { Write-Error "Chuyển file cũ lỗi. Dừng."; exit 2 }
Set-Location $ProjDir

# Đọc BASE_URL: config/.env.<Env> được ưu tiên, không có thì lấy baseUrl của môi trường trong project.json
$EnvFile = Join-Path $ProjDir "config/.env.$Env"
$BaseUrl = ""
$ProjCfg = Get-Content (Join-Path $ProjDir "project.json") -Raw | ConvertFrom-Json
if ($ProjCfg.environments -and $ProjCfg.environments.$Env -and $ProjCfg.environments.$Env.baseUrl) { $BaseUrl = $ProjCfg.environments.$Env.baseUrl }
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
  if ($ProjScripts.ContainsKey("dashboard:build")) { npm run -s dashboard:build } else { & $Tsx ../../core/tools/build-dashboard.ts }
  exit 0
}

$Deps = @()
$AuthScripts = @("setup:auth", "setup:auth:sales", "setup:auth:test1") | Where-Object { $ProjScripts.ContainsKey($_) }
if ($AuthScripts) {
  Write-Host "[4/6] Refresh saved auth sessions"
  foreach ($a in $AuthScripts) { npm run -s $a }
  $Deps = @("--no-deps")
} else {
  # Project chỉ có cấu hình: bước đăng nhập chung của lõi chạy như phụ thuộc của Playwright
  Write-Host "[4/6] Đăng nhập chạy cùng Playwright (bước setup của lõi)"
}

Write-Host "[5/6] Run Playwright ($Grep)"
& $Pw test --grep "$Grep" --project=chromium @Deps
$TestExit = $LASTEXITCODE

Write-Host "[6/6] Build Data Ledger & Nightly Dashboard"
if ($ProjScripts.ContainsKey("ledger:scan")) { npm run -s ledger:scan }
if ($ProjScripts.ContainsKey("dashboard:build")) { npm run -s dashboard:build } else { & $Tsx ../../core/tools/build-dashboard.ts }

Write-Host "=== [$RunId] Finished (Playwright exit=$TestExit) ==="
exit $TestExit
