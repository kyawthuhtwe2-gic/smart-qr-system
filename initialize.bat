
@echo off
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

if not exist ".env" (
    echo [ERROR] backend\.env not found.
    echo Please create and configure .env first.
    pause
    exit /b 1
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
echo [3/5] Clearing configuration...
php artisan config:clear
if errorlevel 1 goto error

echo.
echo [4/5] Running database migrations...
php artisan migrate --force
if errorlevel 1 goto error

echo.
echo [5/5] Initializing database data...
php artisan db:seed --force
if errorlevel 1 goto error

echo.
echo ========================================
echo   DATABASE INITIALIZATION COMPLETE
echo ========================================
pause
exit /b 0

:error
echo.
echo [ERROR] Database initialization failed.
echo Please check your PHP, .env and database connection.
pause
exit /b 1
