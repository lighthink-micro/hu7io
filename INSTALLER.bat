@echo off
setlocal enabledelayedexpansion
title EsportCards - Installation

echo.
echo  =====================================================
echo    ESPORTCARDS - Installation automatique
echo  =====================================================
echo.

:: Check Node.js
node --version >nul 2>&1
if errorlevel 1 (
    echo  [ERREUR] Node.js n'est pas installe !
    echo  Telechargez-le sur https://nodejs.org
    echo.
    pause
    exit /b 1
)
echo  [OK] Node.js detecte

:: Check if .env has been configured
findstr /c:"TON_MOT_DE_PASSE" .env >nul 2>&1
if not errorlevel 1 (
    echo.
    echo  [ATTENTION] Tu dois configurer ton .env d'abord !
    echo.
    echo  Ouvre le fichier .env dans ce dossier
    echo  et remplace TON_MOT_DE_PASSE par ton vrai mot de passe PostgreSQL.
    echo.
    start notepad .env
    echo  Appuie sur une touche une fois .env configure...
    pause >nul
)

echo.
echo  [1/4] Installation des dependances npm...
cd backend
call npm install
if errorlevel 1 ( echo [ERREUR] npm install echoue & pause & exit /b 1 )

echo.
echo  [2/4] Generation du client Prisma...
call npx prisma generate
if errorlevel 1 ( echo [ERREUR] prisma generate echoue & pause & exit /b 1 )

echo.
echo  [3/4] Creation des tables en base de donnees...
call npx prisma migrate dev --name init
if errorlevel 1 (
    echo.
    echo  [ERREUR] La migration a echoue.
    echo  Verifications :
    echo    1. PostgreSQL est-il lance ?
    echo    2. Le mot de passe dans .env est-il correct ?
    echo    3. La base esportcards_db existe-t-elle ?
    echo.
    pause
    exit /b 1
)

echo.
echo  [4/4] Chargement des donnees initiales...
call npm run prisma:seed
if errorlevel 1 ( echo [ATTENTION] Le seed a echoue, mais on continue... )

echo.
echo  =====================================================
echo    Installation terminee avec succes !
echo  =====================================================
echo.
echo  Lancement du serveur...
echo  Ouvre http://localhost:3000 dans ton navigateur
echo.
echo  Comptes demo :
echo    Admin : admin@esportcards.gg / Admin@1234!
echo    Demo  : demo@esportcards.gg  / demo123
echo.
call npm run dev
pause
