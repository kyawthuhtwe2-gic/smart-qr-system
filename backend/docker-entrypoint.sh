#!/bin/sh
set -e
mkdir -p storage/app/public storage/framework/cache/data storage/framework/sessions storage/framework/views storage/logs
chown -R www-data:www-data storage
[ -e public/storage ] || php artisan storage:link
php artisan migrate --force
exec php artisan serve --host=0.0.0.0 --port="${PORT:-8000}"
