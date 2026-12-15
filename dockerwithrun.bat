@echo off
rem Runs the whole app (PostgreSQL + backend + frontend) in Docker.
rem Usage: dockerwithrun.bat          -> build and start (foreground logs)
rem        dockerwithrun.bat detach   -> build and start in background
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

if /i "%~1"=="stop"  ( docker compose stop & exit /b %errorlevel% )
if /i "%~1"=="down"  ( docker compose down & exit /b %errorlevel% )
if /i "%~1"=="reset" ( docker compose down -v & exit /b %errorlevel% )
if /i "%~1"=="logs"  ( docker compose logs -f & exit /b %errorlevel% )

if not exist "backend\.env" (
    echo [ERROR] backend\.env not found. Create it with APP_KEY, DB_PASSWORD and MAIN_ADMIN_PASSWORD set.
    exit /b 1
)

rem Root .env feeds docker-compose.yml. Build it from backend\.env DB_PASSWORD if missing.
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

if /i "%~1"=="detach" (
    docker compose up --build -d
    if errorlevel 1 exit /b 1
    echo.
    echo Frontend: http://localhost:5173
    echo Backend : http://localhost:8000
    exit /b 0
)

echo Frontend: http://localhost:5173
echo Backend : http://localhost:8000
docker compose up --build
exit /b %errorlevel%
