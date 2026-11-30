
@echo off
rem Runs the whole app (MySQL + backend + frontend) in Docker.
rem Usage: dockerwithrun.bat          -> build, start, seed admin, show logs
rem        dockerwithrun.bat detach   -> build, start, seed admin in background
rem        dockerwithrun.bat stop     -> stop containers
rem        dockerwithrun.bat down     -> stop and remove containers (keeps DB volume)
rem        dockerwithrun.bat reset    -> stop and remove containers AND volumes (wipes DB)
rem        dockerwithrun.bat logs     -> follow logs

setlocal EnableDelayedExpansion
cd /d "%~dp0"

where docker >nul 2>&1
if errorlevel 1 (
    echo [ERROR] Docker not found. Install Docker Desktop and start it.
    exit /b 1
)

docker info >nul 2>&1
if errorlevel 1 (
    echo [ERROR] Docker daemon not running. Start Docker Desktop first.
    exit /b 1
)

if /i "%~1"=="stop" (
    docker compose stop
    exit /b !errorlevel!
)

if /i "%~1"=="down" (
    docker compose down
    exit /b !errorlevel!
)

if /i "%~1"=="reset" (
    docker compose down -v
    exit /b !errorlevel!
)

if /i "%~1"=="logs" (
    docker compose logs -f
    exit /b !errorlevel!
)

if not exist "backend\.env" (
    echo [ERROR] backend\.env not found.
    exit /b 1
)

rem Root .env feeds Docker Compose.
rem Create it from backend\.env DB_PASSWORD if missing.
if not exist ".env" (
    set "DBPASS="
    for /f "usebackq tokens=1,* delims==" %%A in ("backend\.env") do (
        if /i "%%A"=="DB_PASSWORD" set "DBPASS=%%B"
    )

    if not defined DBPASS (
        echo [ERROR] DB_PASSWORD not set in backend\.env.
        exit /b 1
    )

    echo Creating root .env from backend\.env...
    > ".env" echo DB_PASSWORD=!DBPASS!
)

echo.
echo ========================================
echo Starting Smart QR Restaurant Menu System
echo ========================================

docker compose up --build -d
if errorlevel 1 (
    echo [ERROR] Docker startup failed.
    exit /b 1
)

echo.
echo Waiting for MySQL connection...

set "DB_READY="

for /l %%I in (1,1,30) do (
    docker compose exec -T backend php artisan db:show --database=mysql >nul 2>&1

    if not errorlevel 1 (
        set "DB_READY=1"
        goto :initialize_admin
    )

    echo Waiting... %%I/30
    timeout /t 2 /nobreak >nul
)

echo [ERROR] Database connection failed after waiting.
exit /b 1

:initialize_admin

echo.
echo ========================================
echo Initializing Admin Account
echo ========================================

docker compose exec -T backend php artisan db:seed --class=AdminSeeder --force

if errorlevel 1 (
    echo [ERROR] AdminSeeder failed.
    exit /b 1
)

echo.
echo [SUCCESS] AdminSeeder completed.
echo.
echo Frontend: http://localhost:5173
echo Backend : http://localhost:8000
echo.

if /i "%~1"=="detach" (
    echo Application is running in background.
    exit /b 0
)

docker compose logs -f
