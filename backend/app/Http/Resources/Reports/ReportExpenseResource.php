<?php

namespace App\Http\Resources\Reports;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class ReportExpenseResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        $amount = number_format((float) $this->amount, 2, '.', '');

        return [
            'id' => $this->id,
            'expense_date' => $this->expense_date,
            'category' => $this->category,
            'debit' => $this->type === 'debit' ? $amount : '0.00',
            'credit' => $this->type === 'credit' ? $amount : '0.00',
            'notes' => $this->notes,
        ];
    }
}
