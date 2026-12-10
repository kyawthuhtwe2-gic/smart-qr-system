<?php

namespace App\Services;

use App\Models\Refund;
use App\Models\Sale;
use App\Models\Shop;
use App\Models\User;
use App\Support\Money;
use Illuminate\Auth\Access\AuthorizationException;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpKernel\Exception\ConflictHttpException;

class RefundService
{
    /**
     * @param  array<string, mixed>  $data
     * @return array{refund: Refund, created: bool}
     */
    public function create(Shop $shop, Sale $sale, User $user, array $data): array
    {
        if (! $user->canUse('refunds_insert')) {
            throw new AuthorizationException;
        }

        $sale = $shop->sales()->findOrFail($sale->id);
        $existing = Refund::query()->where('idempotency_key', $data['idempotency_key'])->first();
        if ($existing) {
            return $this->existingRefundResult($existing, $sale, $data);
        }

        try {
            return DB::transaction(function () use ($shop, $sale, $user, $data): array {
                $sale = $shop->sales()->lockForUpdate()->findOrFail($sale->id);
                $existing = Refund::query()->where('idempotency_key', $data['idempotency_key'])->lockForUpdate()->first();
                if ($existing) {
                    return $this->existingRefundResult($existing, $sale, $data);
                }

                $payment = $sale->payments()->lockForUpdate()->findOrFail($data['payment_id']);
                $refunded = '0.00';
                foreach ($payment->refunds()->get(['amount']) as $refund) {
                    $refunded = Money::add($refunded, (string) $refund->amount);
                }

                $refundable = Money::subtract((string) $payment->amount_applied, $refunded);
                $amount = Money::roundToCents((string) $data['amount']);
                if (bccomp($amount, $refundable, 2) > 0) {
                    throw ValidationException::withMessages([
                        'amount' => ['The refund cannot exceed the remaining refundable amount.'],
                    ]);
                }

                $refund = $sale->refunds()->create([
                    'payment_id' => $payment->id,
                    'amount' => $amount,
                    'reason' => $data['reason'],
                    'idempotency_key' => $data['idempotency_key'],
                    'processed_by' => $user->id,
                    'refunded_at' => now(),
                ]);

                return ['refund' => $refund, 'created' => true];
            });
        } catch (UniqueConstraintViolationException $exception) {
            $existing = Refund::query()->where('idempotency_key', $data['idempotency_key'])->first();
            if ($existing) {
                return $this->existingRefundResult($existing, $sale, $data);
            }

            throw $exception;
        }
    }

    /**
     * @param  array<string, mixed>  $data
     * @return array{refund: Refund, created: bool}
     */
    private function existingRefundResult(Refund $refund, Sale $sale, array $data): array
    {
        if (
            $refund->sale_id !== $sale->id
            || $refund->payment_id !== (int) $data['payment_id']
            || $refund->amount !== Money::roundToCents((string) $data['amount'])
            || $refund->reason !== $data['reason']
        ) {
            throw new ConflictHttpException('The idempotency key has already been used for a different request.');
        }

        return ['refund' => $refund, 'created' => false];
    }
}
