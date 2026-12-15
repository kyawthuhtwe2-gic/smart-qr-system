@echo off
setlocal EnableExtensions
title Smart QR System - Database Initialize

echo.
echo ========================================
echo   Smart QR System Database Initialize
echo ========================================

cd /d "%~dp0backend"

if not exist "artisan" (
    echo [ERROR] Laravel artisan file not found.
    echo Please check backend folder.
    pause
    exit /b 1
)

rem ---- First run: create .env and ask for the secrets (written to backend\.env, which git ignores) ----
if not exist ".env" (
    echo.
    echo backend\.env not found. Creating it from .env.example
    copy /y ".env.example" ".env" >nul
    if errorlevel 1 goto error

    set "DB_PASS="
    set "MAIN_EMAIL="
    set "MAIN_PASS="
    set /p "DB_PASS=PostgreSQL password for user postgres: "
    set /p "MAIN_EMAIL=Main Admin email: "
    set /p "MAIN_PASS=Main Admin password: "

    if "%DB_PASS%"=="" ( echo [ERROR] DB password is required. & del ".env" & pause & exit /b 1 )
    if "%MAIN_EMAIL%"=="" ( echo [ERROR] Main Admin email is required. & del ".env" & pause & exit /b 1 )
    if "%MAIN_PASS%"=="" ( echo [ERROR] Main Admin password is required. & del ".env" & pause & exit /b 1 )

    powershell -NoProfile -Command "$p='.env'; $c=Get-Content $p; $c=$c -replace '^DB_PASSWORD=.*', ('DB_PASSWORD='+$env:DB_PASS); $c=$c -replace '^MAIN_ADMIN_EMAIL=.*', ('MAIN_ADMIN_EMAIL='+$env:MAIN_EMAIL); $c=$c -replace '^MAIN_ADMIN_PASSWORD=.*', ('MAIN_ADMIN_PASSWORD='+$env:MAIN_PASS); Set-Content $p $c -Encoding ascii"
    if errorlevel 1 goto error

    php artisan key:generate --force
    if errorlevel 1 goto error
)

echo.
echo [1/5] Checking PHP...
php --version
if errorlevel 1 goto error

echo.
echo [2/5] Checking Laravel...
php artisan --version
if errorlevel 1 goto error

echo.
echo [3/5] Clearing configuration and route cache...
php artisan config:clear
php artisan route:clear
if errorlevel 1 goto error

echo.
echo [4/5] Running database migrations...
php artisan migrate --force
if errorlevel 1 goto error

echo.
echo [5/5] Creating Main Admin account...
php artisan db:seed --force
if errorlevel 1 goto error

echo.
echo ========================================
echo   DATABASE INITIALIZATION COMPLETE
echo   Main Admin login: /main-admin/login
echo ========================================
pause
exit /b 0

:error
echo.
echo [ERROR] Database initialization failed.
echo Please check your PHP, .env and database connection.
pause
exit /b 1
