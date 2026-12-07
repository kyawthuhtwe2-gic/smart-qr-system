<?php

namespace App\Http\Resources;

use App\Models\Invoice;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin Invoice */
class InvoiceResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'sale_id' => $this->sale_id,
            'invoice_number' => $this->invoice_number,
            'issued_at' => $this->issued_at,
            'currency' => $this->currency_snapshot,
            'shop_name' => $this->shop_name_snapshot,
            'shop_address' => $this->shop_address_snapshot,
            'shop_phone' => $this->shop_phone_snapshot,
            'customer_name' => $this->customer_name_snapshot,
            'customer_phone' => $this->customer_phone_snapshot,
            'customer_email' => $this->customer_email_snapshot,
            'logo_snapshot_path' => $this->logo_snapshot_path,
            'payment_status' => $this->payment_status,
            'sale' => new SaleResource($this->whenLoaded('sale')),
            'created_at' => $this->created_at,
        ];
    }
}
