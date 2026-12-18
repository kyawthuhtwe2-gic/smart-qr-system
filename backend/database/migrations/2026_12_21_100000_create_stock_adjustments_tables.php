<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('stock_adjustments', function (Blueprint $table) {
            $table->id();
            $table->foreignId('shop_id')->nullable()->constrained()->cascadeOnDelete();
            $table->date('adjusted_at');
            $table->string('reason', 500);
            $table->integer('net_change')->default(0);
            $table->string('idempotency_key', 100)->unique();
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();

            $table->index(['adjusted_at', 'id']);
        });

        Schema::create('stock_adjustment_items', function (Blueprint $table) {
            $table->id();
            $table->foreignId('shop_id')->nullable()->constrained()->cascadeOnDelete();
            $table->foreignId('stock_adjustment_id')->constrained()->cascadeOnDelete();
            $table->foreignId('item_id')->constrained()->restrictOnDelete();
            $table->unsignedInteger('quantity_before');
            $table->integer('quantity_change');
            $table->unsignedInteger('quantity_after');
            $table->timestamps();
        });

        Schema::table('stock_movements', function (Blueprint $table) {
            $table->foreignId('stock_adjustment_id')->nullable()->after('sale_id')->constrained()->nullOnDelete();
        });

        $this->backfillExistingAdjustments();
    }

    public function down(): void
    {
        Schema::table('stock_movements', function (Blueprint $table) {
            $table->dropConstrainedForeignId('stock_adjustment_id');
        });

        Schema::dropIfExists('stock_adjustment_items');
        Schema::dropIfExists('stock_adjustments');
    }

    /** Each manual adjustment recorded before this change becomes a one-line adjustment. */
    private function backfillExistingAdjustments(): void
    {
        DB::table('stock_movements')
            ->where('type', 'adjustment')
            ->whereNull('stock_adjustment_id')
            ->orderBy('id')
            ->each(function (object $movement): void {
                $adjustmentId = DB::table('stock_adjustments')->insertGetId([
                    'shop_id' => $movement->shop_id,
                    'adjusted_at' => substr((string) $movement->created_at, 0, 10),
                    'reason' => $movement->note ?: 'Stock adjustment',
                    'net_change' => $movement->quantity_change,
                    'idempotency_key' => 'legacy-adjustment-'.$movement->id,
                    'created_by' => $movement->created_by,
                    'created_at' => $movement->created_at,
                    'updated_at' => $movement->updated_at,
                ]);

                DB::table('stock_adjustment_items')->insert([
                    'shop_id' => $movement->shop_id,
                    'stock_adjustment_id' => $adjustmentId,
                    'item_id' => $movement->item_id,
                    'quantity_before' => max(0, $movement->quantity_after - $movement->quantity_change),
                    'quantity_change' => $movement->quantity_change,
                    'quantity_after' => $movement->quantity_after,
                    'created_at' => $movement->created_at,
                    'updated_at' => $movement->updated_at,
                ]);

                DB::table('stock_movements')->where('id', $movement->id)->update(['stock_adjustment_id' => $adjustmentId]);
            });
    }
};
