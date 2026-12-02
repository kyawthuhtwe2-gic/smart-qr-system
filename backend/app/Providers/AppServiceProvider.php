<?php

namespace App\Providers;

use Illuminate\Auth\Notifications\ResetPassword;
use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        //
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        ResetPassword::createUrlUsing(fn ($user, string $token) => rtrim(config('app.frontend_url'), '/').'/reset-password?token='.$token.'&email='.urlencode($user->getEmailForPasswordReset()));

        $this->configureRateLimiting();
    }

    /**
     * Limits come from config/rate_limits.php (env-overridable). Authenticated
     * routes key on user id, anonymous routes on client IP.
     */
    private function configureRateLimiting(): void
    {
        $max = fn (string $key): int => (int) config("rate_limits.$key");
        $identity = fn (Request $request): string => (string) ($request->user()?->getAuthIdentifier() ?? $request->ip());

        RateLimiter::for('global', fn (Request $request) => Limit::perMinute($max('global'))->by('ip:'.$request->ip()));

        RateLimiter::for('api', fn (Request $request) => Limit::perMinute($max('api'))->by('api:'.$identity($request)));

        // Per IP+email stops password guessing; per IP stops spraying many emails.
        RateLimiter::for('login', fn (Request $request) => [
            Limit::perMinute($max('login'))->by($request->ip().'|'.sha1(strtolower(mb_substr((string) $request->input('email'), 0, 255)))),
            Limit::perMinute($max('login_per_ip'))->by('login-ip:'.$request->ip()),
        ]);

        RateLimiter::for('password-reset', fn (Request $request) => Limit::perMinute($max('password_reset'))->by($request->ip()));

        RateLimiter::for('public-menu', fn (Request $request) => Limit::perMinute($max('public_menu'))->by($request->ip()));

        RateLimiter::for('uploads', fn (Request $request) => Limit::perMinute($max('uploads'))->by('upload:'.$identity($request)));

        RateLimiter::for('heavy', fn (Request $request) => Limit::perMinute($max('heavy'))->by('heavy:'.$identity($request)));
    }
}
