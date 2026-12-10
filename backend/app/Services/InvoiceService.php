<?php

namespace App\Services;

use App\Models\Invoice;
use App\Models\Sale;
use App\Models\Shop;
use App\Models\User;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use RuntimeException;
use Symfony\Component\HttpKernel\Exception\ConflictHttpException;

class InvoiceService
{
    public function __construct(private readonly ImageService $images) {}

    /**
     * @return array{invoice: Invoice, created: bool}
     */
    public function issue(Shop $shop, Sale $sale): array
    {
        $sale = $shop->sales()->findOrFail($sale->id);
        $existing = Invoice::query()->where('sale_id', $sale->id)->first();
        if ($existing) {
            return ['invoice' => $existing->load(['sale.saleItems', 'sale.payments']), 'created' => false];
        }

        $logoSnapshotPath = null;
        try {
            $result = DB::transaction(function () use ($shop, $sale, &$logoSnapshotPath): array {
                $shop = Shop::query()->lockForUpdate()->findOrFail($shop->id);
                $sale = $shop->sales()->lockForUpdate()->findOrFail($sale->id);

                $existing = Invoice::query()->where('sale_id', $sale->id)->lockForUpdate()->first();
                if ($existing) {
                    return ['invoice' => $existing->load(['sale.saleItems', 'sale.payments']), 'created' => false];
                }

                if ($sale->status !== Sale::STATUS_COMPLETED) {
                    throw new ConflictHttpException('Invoices can only be issued for completed sales.');
                }

                $logoSnapshotPath = $this->snapshotLogo($shop->logo);
                $invoice = Invoice::query()->create([
                    'sale_id' => $sale->id,
                    'invoice_number' => sprintf('INV-%s-%08d', now()->format('Ymd'), $sale->id),
                    'issued_at' => today()->toDateString(),
                    'currency_snapshot' => $shop->currency,
                    'shop_name_snapshot' => $shop->name,
                    'shop_address_snapshot' => $shop->address,
                    'shop_phone_snapshot' => $shop->phone,
                    'customer_name_snapshot' => $sale->customer_name_snapshot,
                    'customer_phone_snapshot' => $sale->customer_phone_snapshot,
                    'customer_email_snapshot' => $sale->customer_email_snapshot,
                    'logo_snapshot_path' => $logoSnapshotPath,
                    'payment_status' => $sale->payment_status,
                ]);

                return ['invoice' => $invoice->load(['sale.saleItems', 'sale.payments']), 'created' => true];
            });

            if (! $result['created'] && $logoSnapshotPath) {
                Storage::disk('local')->delete($logoSnapshotPath);
            }

            return $result;
        } catch (UniqueConstraintViolationException $exception) {
            if ($logoSnapshotPath) {
                Storage::disk('local')->delete($logoSnapshotPath);
            }

            $existing = Invoice::query()->where('sale_id', $sale->id)->first();
            if ($existing) {
                return ['invoice' => $existing->load(['sale.saleItems', 'sale.payments']), 'created' => false];
            }

            throw $exception;
        } catch (\Throwable $exception) {
            if ($logoSnapshotPath) {
                Storage::disk('local')->delete($logoSnapshotPath);
            }

            throw $exception;
        }
    }

    /**
     * @param  array<string, mixed>  $filters
     */
    public function paginate(Shop $shop, array $filters, ?User $viewer = null): LengthAwarePaginator
    {
        $query = Invoice::query()
            ->whereHas('sale', fn ($query) => $query->where('shop_id', $shop->id)
                ->when($viewer?->seesOwnSalesOnly(), fn ($sales) => $sales->where('employee_id', $viewer->employee?->id)));

        if (filled($filters['search'] ?? null)) {
            $term = '%'.addcslashes(trim($filters['search']), '%_\\').'%';
            $query->where(function ($query) use ($term): void {
                $query->whereLike('invoice_number', $term)
                    ->orWhereLike('customer_name_snapshot', $term);
            });
        }

        if (filled($filters['payment_status'] ?? null)) {
            $query->where('payment_status', $filters['payment_status']);
        }

        $query->orderBy($filters['sort_by'] ?? 'id', $filters['sort_dir'] ?? 'desc');

        if (($filters['sort_by'] ?? 'id') !== 'id') {
            $query->orderByDesc('id');
        }

        return $query->paginate($filters['per_page'] ?? 15);
    }

    public function find(Shop $shop, int $invoiceId, ?User $viewer = null): Invoice
    {
        return Invoice::query()
            ->whereHas('sale', fn ($query) => $query->where('shop_id', $shop->id)
                ->when($viewer?->seesOwnSalesOnly(), fn ($sales) => $sales->where('employee_id', $viewer->employee?->id)))
            ->with(['sale.saleItems', 'sale.payments'])
            ->findOrFail($invoiceId);
    }

    private function snapshotLogo(?string $logoPath): ?string
    {
        if (blank($logoPath)) {
            return null;
        }

        $image = $this->images->read($logoPath);
        if ($image === null) {
            throw new RuntimeException('The shop logo could not be copied into the invoice snapshot.');
        }

        $extension = match ($image['mime']) {
            'image/jpeg' => 'jpg',
            'image/png' => 'png',
            'image/webp' => 'webp',
            default => 'img',
        };
        $path = 'invoice-logos/'.Str::uuid()->toString().'.'.$extension;

        if (! Storage::disk('local')->put($path, $image['body'])) {
            throw new RuntimeException('The invoice logo snapshot could not be stored.');
        }

        return $path;
    }
}
