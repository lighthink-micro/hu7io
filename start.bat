@echo off
echo ============================================
echo   EsportCards — Demarrage du serveur
echo ============================================
echo.
cd /d "%~dp0backend"
echo Installation des dependances...
call npm install
echo.
echo Demarrage du serveur...
call npm run dev
pause
