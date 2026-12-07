<?php

namespace App\Services;

use App\Models\Payment;
use App\Models\Sale;
use App\Models\Shop;
use App\Support\Money;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpKernel\Exception\ConflictHttpException;

class PaymentService
{
    /**
     * @param  array<string, mixed>  $data
     * @return array{payment: Payment, created: bool}
     */
    public function create(Shop $shop, Sale $sale, array $data): array
    {
        $sale = $shop->sales()->findOrFail($sale->id);
        $existing = Payment::query()->where('idempotency_key', $data['idempotency_key'])->first();
        if ($existing) {
            return $this->existingPaymentResult($existing, $sale, $data);
        }

        try {
            return DB::transaction(function () use ($shop, $sale, $data): array {
                $sale = $shop->sales()->lockForUpdate()->findOrFail($sale->id);
                $existing = Payment::query()->where('idempotency_key', $data['idempotency_key'])->lockForUpdate()->first();
                if ($existing) {
                    return $this->existingPaymentResult($existing, $sale, $data);
                }

                if ($sale->status !== Sale::STATUS_COMPLETED) {
                    throw new ConflictHttpException('Payments cannot be added to a cancelled sale.');
                }

                $paid = '0.00';
                foreach ($sale->payments()->get(['amount_applied']) as $payment) {
                    $paid = Money::add($paid, (string) $payment->amount_applied);
                }
                $outstanding = Money::subtract((string) $sale->grand_total, $paid);
                if (bccomp($outstanding, '0.00', 2) <= 0) {
                    throw new ConflictHttpException('The sale has no outstanding balance.');
                }

                $method = $data['payment_method'];
                if ($method === Payment::METHOD_CASH) {
                    $tendered = Money::roundToCents((string) $data['tendered_amount']);
                    if (bccomp($tendered, '0.00', 2) <= 0) {
                        throw ValidationException::withMessages(['tendered_amount' => ['The amount must be greater than zero.']]);
                    }

                    $amountApplied = bccomp($tendered, $outstanding, 2) >= 0 ? $outstanding : $tendered;
                    $change = Money::subtract($tendered, $amountApplied);
                    $tenderedAmount = $tendered;
                } else {
                    $amountApplied = Money::roundToCents((string) $data['amount']);
                    if (bccomp($amountApplied, '0.00', 2) <= 0) {
                        throw ValidationException::withMessages(['amount' => ['The amount must be greater than zero.']]);
                    }
                    if (bccomp($amountApplied, $outstanding, 2) > 0) {
                        throw ValidationException::withMessages(['amount' => ['The payment cannot exceed the outstanding balance.']]);
                    }

                    $change = '0.00';
                    $tenderedAmount = null;
                }

                $payment = $sale->payments()->create([
                    'payment_method' => $method,
                    'amount_applied' => $amountApplied,
                    'tendered_amount' => $tenderedAmount,
                    'change_amount' => $change,
                    'idempotency_key' => $data['idempotency_key'],
                    'paid_at' => now(),
                ]);

                $updatedPaid = Money::add($paid, $amountApplied);
                $paymentStatus = bccomp($updatedPaid, (string) $sale->grand_total, 2) >= 0
                    ? Sale::PAYMENT_STATUS_PAID
                    : Sale::PAYMENT_STATUS_PARTIALLY_PAID;
                $sale->update(['payment_status' => $paymentStatus]);
                $sale->invoice()->update(['payment_status' => $paymentStatus]);

                return ['payment' => $payment, 'created' => true];
            });
        } catch (UniqueConstraintViolationException $exception) {
            $existing = Payment::query()->where('idempotency_key', $data['idempotency_key'])->first();
            if ($existing) {
                return $this->existingPaymentResult($existing, $sale, $data);
            }

            throw $exception;
        }
    }

    /**
     * @param  array<string, mixed>  $data
     * @return array{payment: Payment, created: bool}
     */
    private function existingPaymentResult(Payment $payment, Sale $sale, array $data): array
    {
        $amountMatches = $data['payment_method'] === Payment::METHOD_CASH
            ? $payment->tendered_amount === Money::roundToCents((string) $data['tendered_amount'])
            : $payment->amount_applied === Money::roundToCents((string) $data['amount']);

        if (
            $payment->sale_id !== $sale->id
            || $payment->payment_method !== $data['payment_method']
            || ! $amountMatches
        ) {
            throw new ConflictHttpException('The idempotency key has already been used for a different request.');
        }

        return ['payment' => $payment, 'created' => false];
    }
}
