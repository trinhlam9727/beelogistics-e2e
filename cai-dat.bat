@echo off
chcp 65001 >nul
setlocal
cd /d "%~dp0"
title Cai dat QA Workbench
rem Bộ cài dùng chung cho mọi project trong projects\ (file 09, PR A).
rem Cách dùng: bấm đúp (project fms), hoặc chạy "cai-dat.bat <tên project>".
rem Luật (G-30): bước nào lỗi là DỪNG HẲN, không đi tiếp; gọi thẳng node_modules\.bin để khỏi bị hỏi cài bản khác.
set "PROJ=%~1"
rem Q-GATE: chế độ không hỏi (CI, máy kiểm tự động): thêm /ci, ví dụ "cai-dat.bat demo /ci". Không dừng chờ phím, không mở Notepad/trình duyệt.
set "QA_CI="
if /i "%~1"=="/ci" set "PROJ=%~2"
if /i "%~1"=="/ci" set "QA_CI=1"
if /i "%~2"=="/ci" set "QA_CI=1"
if "%PROJ%"=="" set "PROJ=%QA_PROJECT%"
if "%PROJ%"=="" set "PROJ=fms"
echo ==================================================
echo   CÀI ĐẶT MÁY CHẠY TEST - project %PROJ%
echo ==================================================
echo.

if not exist "projects\%PROJ%\project.json" goto :no_project

where node >nul 2>nul
if errorlevel 1 goto :no_node
for /f "delims=" %%v in ('node -v') do echo [1/5] Node.js %%v: OK

echo [2/5] Kiểm máy có đang mở Workbench hay đang chạy test không...
:busy_loop
node scripts\kiem-may-ban.js
if not errorlevel 1 goto :not_busy
echo.
if defined QA_CI goto :busy_ci
echo Đóng Workbench / đợi lượt chạy xong, rồi bấm phím bất kỳ để kiểm lại. Muốn thoát: đóng cửa sổ này.
pause >nul
goto :busy_loop
:not_busy

echo [3/5] Cài thư viện (npm ci), mất vài phút...
call npm ci
if errorlevel 1 goto :npm_failed
rem npm ci có lúc báo EPERM mà vẫn trả mã 0: kiểm từng thứ bắt buộc phải có sau khi cài
if not exist "node_modules\@playwright\test\package.json" goto :npm_broken
if not exist "node_modules\.bin\playwright.cmd" goto :npm_broken
if not exist "node_modules\.bin\tsx.cmd" goto :npm_broken
if not exist "node_modules\@qa\core\package.json" goto :npm_broken

echo [4/5] Cài trình duyệt Chromium cho Playwright...
call "node_modules\.bin\playwright.cmd" install chromium
if errorlevel 1 goto :browser_failed

where git >nul 2>nul
if not errorlevel 1 (
  git config core.hooksPath .githooks
  rem G-35: Windows khong giu quyen chay file; khong coi doi quyen la doi file (core\bin\qa.js)
  git config core.fileMode false
  echo Đã bật chặn đẩy thẳng lên main cho máy này.
)

echo [5/5] File cấu hình môi trường...
rem Chuyển file cũ (mật khẩu, phiên đăng nhập, PIN, kết quả) ở gốc repo vào projects\%PROJ% nếu còn.
rem Không ghi đè file đã có ở chỗ mới; bản cũ được sao lưu ra thư mục "-sao-luu-" cạnh repo trước khi chuyển.
call "node_modules\.bin\tsx.cmd" core\tools\migrate-layout.ts --to %PROJ% --backup-auto
if errorlevel 1 goto :migrate_failed
set "ENVF=projects\%PROJ%\config\.env.test"
if exist "%ENVF%" goto :env_ok
if not exist "projects\%PROJ%\config\.env.example" goto :env_form
if not exist "projects\%PROJ%\config" mkdir "projects\%PROJ%\config"
copy /y "projects\%PROJ%\config\.env.example" "%ENVF%" >nul
if defined QA_CI goto :done
echo Đã tạo %ENVF% từ mẫu. Notepad sẽ mở ra: điền BASE_URL và tài khoản, lưu lại rồi đóng.
echo Không gửi file này cho ai và không đưa lên Git.
notepad "%ENVF%"
goto :done
:env_ok
echo %ENVF% đã có, giữ nguyên.
goto :done
:env_form
echo Chưa có %ENVF%: điền địa chỉ và tài khoản ở trang "Kiểm tra máy" của Workbench.

:done
echo.
echo XONG. Bấm đúp mo-workbench.bat để mở Workbench, vào "Kiểm tra máy" xem các mục đã xanh chưa.
if not defined QA_CI pause
exit /b 0

:busy_ci
echo LỖI: máy đang mở Workbench hoặc đang chạy test (chế độ /ci không chờ).
exit /b 1
:no_project
echo LỖI: không có projects\%PROJ%\project.json. Kiểm tên project (ví dụ: cai-dat.bat fms).
if not defined QA_CI pause
exit /b 1
:no_node
echo Chưa có Node.js. Thử cài bằng winget...
where winget >nul 2>nul
if errorlevel 1 (
  echo Máy không có winget. Mở trang tải Node.js, cài bản LTS rồi bấm đúp lại file này.
  start "" https://nodejs.org/
  if not defined QA_CI pause
  exit /b 1
)
winget install -e --id OpenJS.NodeJS.LTS --accept-source-agreements --accept-package-agreements
echo.
echo Đã cài Node.js. ĐÓNG cửa sổ này rồi bấm đúp lại cai-dat.bat để tiếp tục.
if not defined QA_CI pause
exit /b 0
:npm_failed
echo.
echo LỖI khi cài thư viện (npm ci). ĐÃ DỪNG, chưa làm bước nào sau.
echo Thường do Workbench hoặc Node còn chạy và giữ file. Đóng Workbench, mở Task Manager,
echo End task mọi "Node.js JavaScript Runtime", rồi bấm đúp lại cai-dat.bat.
echo Nếu vẫn lỗi: chụp màn hình cửa sổ này gửi Lead QA.
if not defined QA_CI pause
exit /b 1
:npm_broken
echo.
echo LỖI: npm ci chạy xong nhưng thư viện chưa đủ (thường do có file bị khoá lúc cài). ĐÃ DỪNG.
echo Đóng Workbench, End task mọi "Node.js JavaScript Runtime" trong Task Manager, rồi bấm đúp lại cai-dat.bat.
echo Nếu cửa sổ nào hỏi "Need to install ... Ok to proceed?" thì gõ n, KHÔNG gõ y.
if not defined QA_CI pause
exit /b 1
:browser_failed
echo.
echo LỖI khi cài trình duyệt Chromium. ĐÃ DỪNG. Kiểm tra mạng rồi bấm đúp lại cai-dat.bat.
if not defined QA_CI pause
exit /b 1
:migrate_failed
echo.
echo LỖI khi chuyển file cũ vào projects\%PROJ%. ĐÃ DỪNG, chưa tạo file mật khẩu mới.
echo File cũ vẫn ở nguyên chỗ. Chụp màn hình cửa sổ này gửi Lead QA.
if not defined QA_CI pause
exit /b 1
