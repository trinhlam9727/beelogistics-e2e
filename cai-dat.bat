@echo off
chcp 65001 >nul
setlocal
cd /d "%~dp0"
title Cai dat beelogistics-e2e
echo ==================================================
echo   CÀI ĐẶT MÁY CHẠY TEST (bấm đúp là chạy)
echo ==================================================
echo.

where node >nul 2>nul
if errorlevel 1 (
  echo [1/4] Chưa có Node.js. Thử cài bằng winget...
  where winget >nul 2>nul
  if errorlevel 1 (
    echo Máy không có winget. Mở trang tải Node.js, cài bản LTS rồi bấm đúp lại file này.
    start "" https://nodejs.org/
    pause
    exit /b 1
  )
  winget install -e --id OpenJS.NodeJS.LTS --accept-source-agreements --accept-package-agreements
  echo.
  echo Đã cài Node.js. ĐÓNG cửa sổ này rồi bấm đúp lại cai-dat.bat để tiếp tục.
  pause
  exit /b 0
)
for /f "delims=" %%v in ('node -v') do echo [1/4] Node.js %%v: OK

echo [2/4] Cài thư viện (npm ci), mất vài phút...
call npm ci
if errorlevel 1 (
  echo LỖI khi cài thư viện. Chụp màn hình cửa sổ này gửi Lead QA.
  pause
  exit /b 1
)

echo [3/4] Cài trình duyệt Chromium cho Playwright...
call npx playwright install chromium
if errorlevel 1 (
  echo LỖI khi cài trình duyệt. Kiểm tra mạng rồi chạy lại.
  pause
  exit /b 1
)

where git >nul 2>nul
if not errorlevel 1 (
  git config core.hooksPath .githooks
  echo Đã bật chặn đẩy thẳng lên main cho máy này.
)

echo [4/4] File cấu hình môi trường...
rem Từ 12/12 dữ liệu FMS nằm ở projects\fms: chuyển file cũ (mật khẩu, phiên đăng nhập, PIN, kết quả) sang nếu còn
call npm run -s migrate
set "PROJ=projects\fms"
if exist "%PROJ%\config\.env.test" (
  echo %PROJ%\config\.env.test đã có, giữ nguyên.
) else (
  copy /y "%PROJ%\config\.env.example" "%PROJ%\config\.env.test" >nul
  echo Đã tạo %PROJ%\config\.env.test từ mẫu. Notepad sẽ mở ra: điền BASE_URL và tài khoản, lưu lại rồi đóng.
  echo Không gửi file này cho ai và không đưa lên Git.
  notepad "%PROJ%\config\.env.test"
)

echo.
echo XONG. Bấm đúp mo-workbench.bat để mở Workbench, vào tab "Kiểm tra máy" xem các mục đã xanh chưa.
pause
