
@echo off
setlocal EnableExtensions

rem ============================================
rem Smart QR Restaurant Menu System
rem Local Development Startup
rem Backend:  http://localhost:8000
rem Frontend: http://localhost:5173
rem ============================================

cd /d "%~dp0"

rem Start both applications in separate windows
if /i "%~1"=="backend" goto backend
if /i "%~1"=="frontend" goto frontend

echo.
echo ============================================
echo   Smart QR Restaurant Menu System
echo   Starting Local Development Environment
echo ============================================
echo.

start "Smart QR System - Backend" cmd /k ""%~f0" backend"
start "Smart QR System - Frontend" cmd /k ""%~f0" frontend"

exit /b 0


rem ============================================
rem BACKEND - LARAVEL
rem ============================================

:backend

title Smart QR System - Laravel Backend

cd /d "%~dp0backend"

echo.
echo ============================================
echo   Laravel Backend Startup
echo ============================================
echo.

rem Check PHP
where php >nul 2>&1
if errorlevel 1 (
    echo [ERROR] PHP is not installed or not in PATH.
    pause
    exit /b 1
)

rem Require PHP 8.4.1 or newer
php -r "exit(version_compare(PHP_VERSION, '8.4.1', '>=') ? 0 : 1);"
if errorlevel 1 (
    echo [ERROR] PHP 8.4.1 or newer is required.
    php -v
    pause
    exit /b 1
)

php -v

rem Check Composer
where composer >nul 2>&1
if errorlevel 1 (
    echo [ERROR] Composer is not installed or not in PATH.
    pause
    exit /b 1
)

rem Check environment file
if not exist ".env" (
    echo [ERROR] backend\.env not found.
    echo Create your backend\.env file first.
    pause
    exit /b 1
)

rem Install Composer dependencies
if not exist "vendor\autoload.php" (
    echo.
    echo Installing PHP dependencies...
    call composer install
    if errorlevel 1 (
        echo [ERROR] Composer installation failed.
        pause
        exit /b 1
    )
)

rem Check Laravel application key
findstr /b /c:"APP_KEY=" .env | findstr /v /c:"APP_KEY=$" >nul
if errorlevel 1 (
    echo.
    echo Generating Laravel application key...
    php artisan key:generate
    if errorlevel 1 (
        echo [ERROR] Application key generation failed.
        pause
        exit /b 1
    )
)

rem Create storage link
if not exist "public\storage" (
    echo.
    echo Creating Laravel storage link...
    php artisan storage:link
    if errorlevel 1 (
        echo [ERROR] Storage link creation failed.
        pause
        exit /b 1
    )
)

rem Run database migrations
echo.
echo Running database migrations...
php artisan migrate --force

if errorlevel 1 (
    echo.
    echo [ERROR] Database migration failed.
    echo Check PostgreSQL configuration in backend\.env.
    pause
    exit /b 1
)

echo.
echo ============================================
echo   Backend Started Successfully
echo   http://localhost:8000
echo ============================================
echo.

php artisan serve --host=0.0.0.0 --port=8000

pause
exit /b 0


rem ============================================
rem FRONTEND - REACT + VITE
rem ============================================

:frontend

title Smart QR System - React Frontend

cd /d "%~dp0frontend"

echo.
echo ============================================
echo   React Frontend Startup
echo ============================================
echo.

rem Check Node.js
where node >nul 2>&1
if errorlevel 1 (
    echo [ERROR] Node.js is not installed or not in PATH.
    pause
    exit /b 1
)

rem Check npm
where npm >nul 2>&1
if errorlevel 1 (
    echo [ERROR] npm is not installed or not in PATH.
    pause
    exit /b 1
)

echo Node.js version:
node -v

echo npm version:
call npm -v

rem Install npm dependencies
if not exist "node_modules" (
    echo.
    echo Installing frontend dependencies...
    call npm install

    if errorlevel 1 (
        echo [ERROR] npm installation failed.
        pause
        exit /b 1
    )
)

echo.
echo ============================================
echo   Frontend Started Successfully
echo   http://localhost:5173
echo ============================================
echo.

call npm run dev -- --host 0.0.0.0 --port 5173

pause
exit /b 0
