rem Initialize Database Data
echo.
echo ========================================
echo Initializing Database Data...
echo ========================================

docker compose exec -T backend php artisan db:seed --force

if errorlevel 1 (
    echo [ERROR] Database seeding failed.
    exit /b 1
)

echo [SUCCESS] Database data initialized.