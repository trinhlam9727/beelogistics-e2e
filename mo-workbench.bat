@echo off
chcp 65001 >nul
setlocal
cd /d "%~dp0"
title QA Workbench - dong cua so nay la tat Workbench
where node >nul 2>nul
if errorlevel 1 (
  echo Chưa có Node.js. Bấm đúp cai-dat.bat trước.
  pause
  exit /b 1
)
if not exist "node_modules\@playwright\test" (
  echo Chưa cài thư viện. Bấm đúp cai-dat.bat trước.
  pause
  exit /b 1
)
echo Đang mở QA Workbench tại http://127.0.0.1:3000/workbench
echo Giữ cửa sổ này mở trong lúc dùng. Đóng cửa sổ là tắt Workbench.
start "" powershell -NoProfile -WindowStyle Hidden -Command "Start-Sleep 4; Start-Process 'http://127.0.0.1:3000/workbench#health'"
call npm run workbench
pause
