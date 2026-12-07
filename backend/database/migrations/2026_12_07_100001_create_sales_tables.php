<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('sales', function (Blueprint $table) {
            $table->id();
            $table->foreignId('shop_id')->constrained()->restrictOnDelete();
            $table->string('idempotency_key', 100)->unique();
            $table->string('status', 20)->default('completed');
            $table->string('payment_status', 20)->default('unpaid');
            $table->decimal('subtotal', 12, 2);
            $table->string('discount_type', 16)->default('none');
            $table->decimal('discount_value', 12, 4)->default('0.0000');
            $table->decimal('discount_amount', 12, 2)->default('0.00');
            $table->decimal('tax_rate', 7, 4)->default('0.0000');
            $table->decimal('tax_amount', 12, 2)->default('0.00');
            $table->decimal('grand_total', 12, 2);
            $table->string('customer_name_snapshot')->nullable();
            $table->string('customer_phone_snapshot', 50)->nullable();
            $table->string('customer_email_snapshot')->nullable();
            $table->timestamp('completed_at')->nullable();
            $table->timestamp('cancelled_at')->nullable();
            $table->timestamps();

            $table->index(['shop_id', 'completed_at']);
            $table->index(['shop_id', 'status', 'payment_status']);
        });

        Schema::create('sale_items', function (Blueprint $table) {
            $table->id();
            $table->foreignId('sale_id')->constrained()->restrictOnDelete();
            $table->foreignId('item_id')->nullable()->constrained('items')->nullOnDelete();
            $table->foreignId('category_id')->nullable()->constrained()->nullOnDelete();
            $table->string('product_name_snapshot');
            $table->string('category_name_snapshot')->nullable();
            $table->decimal('unit_price_snapshot', 12, 2);
            $table->unsignedInteger('quantity');
            $table->decimal('line_total', 12, 2);
            $table->timestamps();

            $table->index('sale_id');
            $table->index('item_id');
            $table->index('category_id');
        });

        Schema::create('payments', function (Blueprint $table) {
            $table->id();
            $table->foreignId('sale_id')->constrained()->restrictOnDelete();
            $table->string('payment_method', 20);
            $table->decimal('amount_applied', 12, 2);
            $table->decimal('tendered_amount', 12, 2)->nullable();
            $table->decimal('change_amount', 12, 2)->default('0.00');
            $table->string('idempotency_key', 100)->unique();
            $table->timestamp('paid_at');
            $table->timestamps();

            $table->index(['sale_id', 'paid_at']);
            $table->index(['payment_method', 'paid_at']);
            $table->unique(['id', 'sale_id']);
        });

        Schema::create('invoices', function (Blueprint $table) {
            $table->id();
            $table->foreignId('sale_id')->unique()->constrained()->restrictOnDelete();
            $table->string('invoice_number', 64)->unique();
            $table->date('issued_at');
            $table->string('currency_snapshot', 10);
            $table->string('shop_name_snapshot');
            $table->string('shop_address_snapshot')->nullable();
            $table->string('shop_phone_snapshot', 50)->nullable();
            $table->string('customer_name_snapshot')->nullable();
            $table->string('customer_phone_snapshot', 50)->nullable();
            $table->string('customer_email_snapshot')->nullable();
            $table->string('logo_snapshot_path', 2048)->nullable();
            $table->string('payment_status', 20)->default('unpaid');
            $table->timestamps();

            $table->index(['issued_at', 'payment_status']);
        });

        Schema::create('refunds', function (Blueprint $table) {
            $table->id();
            $table->foreignId('sale_id')->constrained()->restrictOnDelete();
            $table->unsignedBigInteger('payment_id');
            $table->decimal('amount', 12, 2);
            $table->text('reason');
            $table->string('idempotency_key', 100)->unique();
            $table->foreignId('processed_by')->constrained('users')->restrictOnDelete();
            $table->timestamp('refunded_at');
            $table->timestamps();

            $table->index(['sale_id', 'refunded_at']);
            $table->index('payment_id');
            $table->foreign(['payment_id', 'sale_id'])
                ->references(['id', 'sale_id'])
                ->on('payments')
                ->restrictOnDelete();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('refunds');
        Schema::dropIfExists('invoices');
        Schema::dropIfExists('payments');
        Schema::dropIfExists('sale_items');
        Schema::dropIfExists('sales');
    }
};
