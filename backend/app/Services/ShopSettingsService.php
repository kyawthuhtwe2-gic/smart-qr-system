<?php

namespace App\Services;

use App\Models\Shop;
use App\Support\CurrentShop;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Throwable;

class ShopSettingsService
{
    public const LOGO_DIR = 'restaurant';

    public function __construct(private readonly ImageService $images) {}

    public function current(): ?Shop
    {
        return CurrentShop::get();
    }

    /**
     * Update (or, on a fresh install, create) the single shop record.
     * The old logo file is removed only after the database change commits.
     *
     * @param  array<string, mixed>  $data
     */
    public function update(array $data, ?UploadedFile $logo = null, bool $removeLogo = false): Shop
    {
        $shop = CurrentShop::get();
        $oldPath = $shop?->logo;
        $newPath = $logo ? $this->images->store($logo, self::LOGO_DIR) : null;

        try {
            $shop = DB::transaction(function () use ($shop, $data, $newPath, $removeLogo) {
                if ($newPath) {
                    $data['logo'] = $newPath;
                } elseif ($removeLogo) {
                    $data['logo'] = null;
                }

                if ($shop) {
                    $shop->update($data);

                    return $shop;
                }

                return Shop::create($data);
            });
        } catch (Throwable $e) {
            $this->images->delete($newPath, self::LOGO_DIR);

            throw $e;
        }

        if ($oldPath && $oldPath !== $shop->logo) {
            $this->images->delete($oldPath, self::LOGO_DIR);
        }

        return $shop;
    }
}
