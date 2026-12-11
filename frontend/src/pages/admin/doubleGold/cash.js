const toCents = (value) => {
  const match = /^\s*(\d{1,10})(?:\.(\d{1,2}))?\s*$/.exec(String(value));
  if (!match) {
    return null;
  }

  return BigInt(match[1]) * 100n + BigInt((match[2] || '').padEnd(2, '0'));
};

export function isCashSufficient(received, total) {
  const receivedCents = toCents(received);
  const totalCents = toCents(total);

  return receivedCents !== null && totalCents !== null && receivedCents >= totalCents;
}

const centsToString = (cents) => `${cents / 100n}.${String(cents % 100n).padStart(2, '0')}`;

/** Parses a rate with up to 4 decimals into integer ten-thousandths, or null when malformed. */
const toRate = (value) => {
  const match = /^\s*(\d{1,3})(?:\.(\d{1,4}))?\s*$/.exec(String(value));
  return match ? BigInt(match[1]) * 10000n + BigInt((match[2] || '').padEnd(4, '0')) : null;
};

/** cents x rate% rounded half-up to whole cents, like the server's Money::percent. */
const percentOf = (cents, rate) => (cents * rate + 500000n) / 1000000n;

/**
 * Previews sale totals the way the server calculates them (bcmath, half-up cents) so the cashier
 * sees the amount to collect before the sale exists. Returns null while an input is invalid.
 * The server stays the source of truth: it recalculates when the sale is created.
 */
export function previewTotals(subtotal, { taxRate, discountType, discountValue }) {
  const subtotalCents = toCents(subtotal);
  const rate = toRate(taxRate);
  if (subtotalCents === null || rate === null || rate > 1000000n) {
    return null;
  }

  let discountCents = 0n;
  if (discountType === 'fixed') {
    discountCents = toCents(discountValue);
  } else if (discountType === 'percent') {
    const discountRate = toRate(discountValue);
    discountCents = discountRate === null || discountRate > 1000000n ? null : percentOf(subtotalCents, discountRate);
  }
  if (discountCents === null || discountCents > subtotalCents) {
    return null;
  }

  const taxable = subtotalCents - discountCents;
  const taxCents = percentOf(taxable, rate);

  return {
    subtotal: centsToString(subtotalCents),
    discount: centsToString(discountCents),
    tax: centsToString(taxCents),
    grandTotal: centsToString(taxable + taxCents),
  };
}

/** Change due for a cash payment, or null while the cash is invalid or short. */
export function changeDue(received, total) {
  const receivedCents = toCents(received);
  const totalCents = toCents(total);
  if (receivedCents === null || totalCents === null || receivedCents < totalCents) {
    return null;
  }

  return centsToString(receivedCents - totalCents);
}

export function newIdempotencyKey() {
  if (globalThis.crypto?.randomUUID) {
    return globalThis.crypto.randomUUID();
  }

  const randomPart = Math.random().toString(36).slice(2);
  return `${Date.now()}-${randomPart}`;
}
