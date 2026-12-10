@echo off
title Raport Online - English Course
cd /d "%~dp0"

where node >nul 2>nul
if errorlevel 1 (
  echo [ERROR] Node.js belum terpasang.
  echo Silakan download dan install dari https://nodejs.org lalu jalankan file ini lagi.
  pause
  exit /b 1
)

echo ================================================
echo   Raport Online - Les Bahasa Inggris
echo ================================================
echo   Halaman siswa : http://localhost:3000
echo   Halaman admin : http://localhost:3000/admin
echo.
echo   Tutup jendela ini atau tekan Ctrl+C untuk berhenti.
echo ================================================
echo.

rem Buka browser otomatis setelah 2 detik
start "" cmd /c "timeout /t 2 /nobreak >nul & start http://localhost:3000"

node server.js

echo.
echo Server berhenti.
pause
