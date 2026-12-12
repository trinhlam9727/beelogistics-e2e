@echo off
chcp 65001 >nul
setlocal
cd /d "%~dp0"
title QA Workbench - dong cua so nay la tat Workbench
rem Mở Workbench cho một project trong projects\ (mặc định fms): mo-workbench.bat [tên project]
set "PROJ=%~1"
rem Q-GATE: chế độ không hỏi (CI, máy kiểm tự động): thêm /ci, ví dụ "mo-workbench.bat demo /ci". Không mở trình duyệt, không chờ phím:
rem bật Workbench, chờ trang trả về được, rồi tắt.
set "QA_CI="
if /i "%~1"=="/ci" set "PROJ=%~2"
if /i "%~1"=="/ci" set "QA_CI=1"
if /i "%~2"=="/ci" set "QA_CI=1"
if "%PROJ%"=="" set "PROJ=%QA_PROJECT%"
if "%PROJ%"=="" set "PROJ=fms"
where node >nul 2>nul
if errorlevel 1 goto :need_install
if not exist "projects\%PROJ%\project.json" goto :no_project
rem Bản tách lõi cần liên kết @qa/core: máy vừa kéo bản mới mà chưa cài lại thì chưa có (G-29)
if not exist "node_modules\@playwright\test\package.json" goto :need_install
if not exist "node_modules\@qa\core\package.json" goto :need_install
if not exist "node_modules\.bin\tsx.cmd" goto :need_install

node scripts\kiem-may-ban.js >nul
if errorlevel 1 if defined QA_CI goto :busy_ci
if errorlevel 1 (
  echo Workbench đã đang mở. Mở trình duyệt vào trang Workbench...
  start "" "http://127.0.0.1:3000/workbench"
  exit /b 0
)

rem Chuyển file cũ (mật khẩu, phiên đăng nhập, PIN, kết quả) ở gốc repo vào projects\%PROJ%, có sao lưu, không ghi đè
call "node_modules\.bin\tsx.cmd" core\tools\migrate-layout.ts --to %PROJ% --backup-auto
if errorlevel 1 goto :migrate_failed
if defined QA_CI goto :ci_check

echo Đang mở QA Workbench (project %PROJ%) tại http://127.0.0.1:3000/workbench
echo Giữ cửa sổ này mở trong lúc dùng. Đóng cửa sổ là tắt Workbench.
start "" powershell -NoProfile -WindowStyle Hidden -Command "Start-Sleep 4; Start-Process 'http://127.0.0.1:3000/workbench#health'"
cd /d "projects\%PROJ%"
call "..\..\node_modules\.bin\tsx.cmd" ..\..\core\server.ts
if not defined QA_CI pause
exit /b 0

:ci_check
node scripts\kiem-workbench.js %PROJ%
if errorlevel 1 exit /b 1
exit /b 0

:busy_ci
echo LỖI: máy đang mở Workbench hoặc đang chạy test (chế độ /ci không chờ).
exit /b 1
:need_install
echo Máy chưa cài xong thư viện cho bản mới (hoặc vừa kéo bản mới về).
echo Đóng cửa sổ này rồi bấm đúp cai-dat.bat trước.
if not defined QA_CI pause
exit /b 1
:no_project
echo LỖI: không có projects\%PROJ%\project.json. Kiểm tên project (ví dụ: mo-workbench.bat fms).
if not defined QA_CI pause
exit /b 1
:migrate_failed
echo LỖI khi chuyển file cũ vào projects\%PROJ%. File cũ vẫn ở nguyên chỗ. Chụp màn hình gửi Lead QA.
if not defined QA_CI pause
exit /b 1
