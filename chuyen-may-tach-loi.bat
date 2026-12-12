@echo off
chcp 65001 >nul
setlocal
cd /d "%~dp0"
title Chuyen may sang ban tach loi
rem Xem docs\automation-plan\11-chuyen-may-tach-loi.md. Mặc định CHỈ KIỂM, không đổi gì.
where node >nul 2>nul
if errorlevel 1 (
  echo Chưa có Node.js. Bấm đúp cai-dat.bat trước.
  pause
  exit /b 1
)
if not exist "scripts\chuyen-may-tach-loi.js" (
  echo Thiếu scripts\chuyen-may-tach-loi.js. Làm theo bước 1 trong hướng dẫn chuyển máy.
  pause
  exit /b 1
)
if /i "%~1"=="--quay-lai" goto :restore
echo Gõ Enter để KIỂM MÁY (không đổi gì). Gõ QL rồi Enter để QUAY LẠI bản sao lưu gần nhất.
set "MENU="
set /p "MENU=Chọn: "
if /i "%MENU%"=="QL" goto :restore
node scripts\chuyen-may-tach-loi.js
set "RC=%ERRORLEVEL%"
echo.
if not "%RC%"=="0" goto :end
echo Kiểm xong (chưa đổi gì). Muốn chạy thật thì gõ CO rồi Enter, muốn dừng thì đóng cửa sổ.
set /p "ANS=Chạy thật? "
if /i not "%ANS%"=="CO" goto :end
node scripts\chuyen-may-tach-loi.js --chay --yes
echo.
echo Đã chạy xong (đọc kết quả ở trên).
goto :end
:restore
if "%~2"=="" node scripts\chuyen-may-tach-loi.js --quay-lai
if not "%~2"=="" node scripts\chuyen-may-tach-loi.js --quay-lai "%~2"
:end
pause
