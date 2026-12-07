<?php

namespace App\Console\Commands;

use App\Models\Shop;
use Illuminate\Console\Command;

class SetShopPackageCommand extends Command
{
    protected $signature = 'shop:package {package? : gold or double_gold; defaults to SHOP_PACKAGE_KEY}';

    protected $description = 'Set the package for the single shop';

    public function handle(): int
    {
        $package = $this->argument('package') ?? config('shop.default_package', Shop::PACKAGE_GOLD);
        $allowedPackages = [Shop::PACKAGE_GOLD, Shop::PACKAGE_DOUBLE_GOLD];

        if (! in_array($package, $allowedPackages, true)) {
            $this->error('Package must be gold or double_gold.');

            return self::FAILURE;
        }

        $shop = Shop::current();
        if (! $shop) {
            $this->error('No shop exists. Save shop settings before assigning a package.');

            return self::FAILURE;
        }

        $shop->forceFill(['package_key' => $package])->save();
        $this->info("Shop package set to [{$package}].");

        return self::SUCCESS;
    }
}
