export function isCashSufficient(received, total) {
  const toCents = (value) => {
    const match = /^\s*(\d{1,10})(?:\.(\d{1,2}))?\s*$/.exec(String(value));
    if (!match) {
      return null;
    }

    return BigInt(match[1]) * 100n + BigInt((match[2] || '').padEnd(2, '0'));
  };

  const receivedCents = toCents(received);
  const totalCents = toCents(total);

  return receivedCents !== null && totalCents !== null && receivedCents >= totalCents;
}

export function newIdempotencyKey() {
  if (globalThis.crypto?.randomUUID) {
    return globalThis.crypto.randomUUID();
  }

  const randomPart = Math.random().toString(36).slice(2);
  return `${Date.now()}-${randomPart}`;
}
