<?php

namespace App\Models;

use App\Models\Concerns\BelongsToCurrentShop;
use Database\Factories\ExpenseFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

#[Fillable(['shop_id', 'type', 'category', 'amount', 'expense_date', 'notes', 'created_by'])]
class Expense extends Model
{
    /** @use HasFactory<ExpenseFactory> */
    use BelongsToCurrentShop, HasFactory;

    /** Money out (reduces profit). */
    public const TYPE_DEBIT = 'debit';

    /** Money in (increases profit). */
    public const TYPE_CREDIT = 'credit';

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'expense_date' => 'date:Y-m-d',
            'amount' => 'decimal:2',
        ];
    }
}
