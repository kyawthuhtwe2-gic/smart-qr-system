<?php

namespace App\Models\Concerns;

use App\Support\CurrentShop;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;

trait BelongsToCurrentShop
{
    protected static function bootBelongsToCurrentShop(): void
    {
        static::addGlobalScope('current_shop', function (Builder $builder): void {
            $shopId = CurrentShop::get()?->getKey();
            $column = $builder->getModel()->qualifyColumn('shop_id');

            if ($shopId === null) {
                $builder->whereNull($column);

                return;
            }

            $builder->where($column, $shopId);
        });

        static::creating(function (Model $model): void {
            $shopId = CurrentShop::get()?->getKey();

            if ($shopId !== null && $model->getAttribute('shop_id') === null) {
                $model->setAttribute('shop_id', $shopId);
            }
        });
    }
}
