<?php

namespace App\Http\Resources;

use App\Models\Shop;
use App\Services\ImageService;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin Shop */
class ShopSettingsResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'name' => $this->name,
            'logo_url' => app(ImageService::class)->url($this->logo),
            'description' => $this->description,
            'address' => $this->address,
            'phone' => $this->phone,
            'currency' => $this->currency,
            'tax_rate' => (int) $this->tax_rate,
            'low_stock_threshold' => (int) $this->low_stock_threshold,
            'is_active' => $this->is_active,
            'package_key' => $this->package_key,
            'package_status' => $this->package_status,
            'package_expires_at' => $this->package_expires_at?->toIso8601String(),
            'updated_at' => $this->updated_at,
        ];
    }
}
