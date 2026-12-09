@echo off
setlocal EnableExtensions
rem ============================================================
rem Deletes ALL sales, payments, refunds and invoices.
rem This cannot be undone. It runs against the database in backend\.env.
rem
rem Usage: delete-sales-data.bat                  -> delete, stock unchanged
rem        delete-sales-data.bat restore-stock    -> delete and put sold stock back
rem ============================================================
cd /d "%~dp0backend"

if not exist ".env" (
    echo [ERROR] backend\.env not found.
    exit /b 1
)

where php >nul 2>&1
if errorlevel 1 (
    echo [ERROR] php not found in PATH.
    exit /b 1
)

set "EXTRA="
if /i "%~1"=="restore-stock" set "EXTRA=--restore-stock"

echo.
echo WARNING: this permanently deletes every sale, payment, refund and invoice.
echo The database is the one set in backend\.env.
echo.

rem Show what would be deleted, then make the user type DELETE.
php artisan sales:purge %EXTRA% --preview --no-interaction
if errorlevel 1 exit /b 1

echo.
set "ANSWER="
set /p "ANSWER=Type DELETE to continue: "
if not "%ANSWER%"=="DELETE" (
    echo Cancelled. Nothing was deleted.
    exit /b 1
)

php artisan sales:purge %EXTRA% --force
exit /b %errorlevel%
