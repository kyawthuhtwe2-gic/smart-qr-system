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
                'monthly',
                'products',
                'categories',
                'cash',
                'refunds',
                'stock',
                'purchases',
                'profit',
                'expenses',
            ])],
            'format' => ['required', Rule::in(['xlsx', 'pdf'])],
        ]);
    }
}
