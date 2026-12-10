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
        return [
            'id' => $this->id,
            'expense_date' => $this->expense_date,
            'type' => ucfirst($this->type),
            'title' => $this->title,
            'category' => $this->category ?? 'Uncategorized',
            'amount' => number_format((float) $this->amount, 2, '.', ''),
        ];
    }
}
