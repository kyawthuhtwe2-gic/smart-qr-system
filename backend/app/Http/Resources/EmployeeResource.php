<?php

namespace App\Http\Resources;

use App\Models\Employee;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin Employee */
class EmployeeResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'name' => $this->name,
            'permissions' => $this->permissions ?? [],
            'phone' => $this->phone,
            'notes' => $this->notes,
            'email' => $this->user?->email,
            'is_active' => $this->is_active,
            'sales_count' => $this->whenCounted('sales'),
            'created_at' => $this->created_at,
        ];
    }
}
