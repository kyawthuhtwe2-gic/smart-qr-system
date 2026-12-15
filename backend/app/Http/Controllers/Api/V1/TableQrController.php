<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Resources\ShopTableResource;
use App\Models\ShopTable;
use App\Services\QrCodeService;
use App\Services\TableService;
use App\Support\ApiResponse;
use App\Support\CurrentShop;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Str;

class TableQrController extends Controller
{
    public function __construct(
        private readonly QrCodeService $qr,
        private readonly TableService $tables,
    ) {}

    /**
     * QR preview: public URL plus an SVG image.
     */
    public function show(ShopTable $table): JsonResponse
    {
        Gate::authorize('view', $table);

        return ApiResponse::success([
            'table_id' => $table->id,
            'table_number' => $table->table_number,
            'is_active' => $table->is_active,
            'menu_url' => $table->menuUrl(),
            'qr_svg' => $this->qr->svg($table->menuUrl()),
        ], 'QR code retrieved successfully');
    }

    /**
     * Data for the printable layout: shop name, table number and QR.
     */
    public function printData(ShopTable $table): JsonResponse
    {
        Gate::authorize('view', $table);

        return ApiResponse::success([
            'shop_name' => CurrentShop::get()?->name ?? config('app.name'),
            'table_number' => $table->table_number,
            'menu_url' => $table->menuUrl(),
            'qr_svg' => $this->qr->svg($table->menuUrl(), 400),
        ], 'Print data retrieved successfully');
    }

    public function download(ShopTable $table): Response
    {
        Gate::authorize('view', $table);

        $filename = 'qr-'.(Str::slug($table->table_number) ?: 'table-'.$table->id).'.png';

        return response($this->qr->png($table->menuUrl()), 200, [
            'Content-Type' => 'image/png',
            'Content-Disposition' => 'attachment; filename="'.$filename.'"',
            'Cache-Control' => 'no-store, private',
            'X-Content-Type-Options' => 'nosniff',
        ]);
    }

    public function regenerate(ShopTable $table): JsonResponse
    {
        Gate::authorize('regenerateQr', $table);

        $table = $this->tables->regenerateQr($table);

        return ApiResponse::success(new ShopTableResource($table), 'QR code regenerated. The previous QR code no longer works.');
    }
}
