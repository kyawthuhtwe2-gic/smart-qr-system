<?php

namespace App\Console\Commands;

use App\Models\Item;
use App\Models\StockMovement;
use Illuminate\Console\Attributes\Description;
use Illuminate\Console\Attributes\Signature;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;

#[Signature('sales:purge {--restore-stock : Put sold quantities back into stock} {--force : Skip the confirmation question} {--preview : Only show what would be deleted}')]
#[Description('Delete every sale, payment, refund and invoice (irreversible)')]
class PurgeSalesData extends Command
{
    public function handle(): int
    {
        $counts = [
            'refunds' => DB::table('refunds')->count(),
            'invoices' => DB::table('invoices')->count(),
            'payments' => DB::table('payments')->count(),
            'sale items' => DB::table('sale_items')->count(),
            'sales' => DB::table('sales')->count(),
        ];

        $database = config('database.connections.'.config('database.default').'.host') ?: config('database.connections.'.config('database.default').'.database');
        $this->warn("Database: {$database}");
        foreach ($counts as $label => $count) {
            $this->line(sprintf('  %-11s %d', $label, $count));
        }

        if (array_sum($counts) === 0) {
            $this->info('Nothing to delete.');

            return self::SUCCESS;
        }

        if ($this->option('preview')) {
            return self::SUCCESS;
        }

        if (! $this->option('force') && ! $this->confirm('Permanently delete all of the above?', false)) {
            $this->line('Cancelled. Nothing was deleted.');

            return self::FAILURE;
        }

        DB::transaction(function (): void {
            if ($this->option('restore-stock')) {
                $sold = StockMovement::query()
                    ->where('type', StockMovement::TYPE_SALE)
                    ->selectRaw('item_id, SUM(quantity_change) as change')
                    ->groupBy('item_id')
                    ->pluck('change', 'item_id');

                foreach ($sold as $itemId => $change) {
                    // quantity_change is negative for sales, so subtracting adds the stock back.
                    Item::query()->whereKey($itemId)->update(['stock_quantity' => DB::raw('stock_quantity - ('.(int) $change.')')]);
                }
            }

            // Children first: every one of these references sales with restrictOnDelete.
            DB::table('refunds')->delete();
            DB::table('invoices')->delete();
            DB::table('payments')->delete();
            DB::table('stock_movements')->where('type', StockMovement::TYPE_SALE)->delete();
            DB::table('sale_items')->delete();
            DB::table('sales')->delete();
        });

        $this->info('All sales, payments, refunds and invoices were deleted.'.($this->option('restore-stock') ? ' Sold stock was put back.' : ' Stock quantities were not changed.'));

        return self::SUCCESS;
    }
}
