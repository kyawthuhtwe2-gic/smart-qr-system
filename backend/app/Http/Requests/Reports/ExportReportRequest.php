<?php

namespace App\Http\Requests\Reports;

use Illuminate\Validation\Rule;

class ExportReportRequest extends ReportFiltersRequest
{
    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return array_merge(parent::rules(), [
            'report' => ['required', Rule::in([
                'sales',
                'daily',
                'weekly',
                'monthly',
                'products',
                'categories',
                'cash',
                'invoices',
                'refunds',
                'stock',
                'purchases',
                'expenses',
                'profit',
            ])],
            'format' => ['required', Rule::in(['xlsx', 'pdf'])],
        ]);
    }
}
